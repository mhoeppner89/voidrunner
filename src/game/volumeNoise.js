import * as THREE from 'three';

// Tileable 3D noise for the volume renderer, generated on the GPU once per
// renderer: one draw per slice into a 3D render target, nothing downloaded.
//   shape (64³): r = Perlin-Worley billows, g/b/a = Worley octaves 4/8/16
//   detail (32³): r/g/b = Worley octaves 2/4/8, a = ridged Perlin filaments
// Each channel is stretched from its measured spread to the full 0..1 range.
export const NOISE_GLSL = `
uvec3 pcg3(uvec3 v){
 v=v*1664525u+1013904223u;
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 v^=v>>16u;
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 return v;
}
vec3 hash3(ivec3 c,int period,uint salt){
 ivec3 w=((c%period)+period)%period;
 return vec3(pcg3(uvec3(w)+uvec3(salt,salt*7u,salt*13u)))*(1./4294967295.);
}
// Distance to the nearest feature point, wrapped to 'cells' per tile.
float worley(vec3 p,int cells,uint salt){
 vec3 q=p*float(cells);ivec3 c=ivec3(floor(q));vec3 f=fract(q);
 float best=1.;
 for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec3 o=ivec3(x,y,z);
  vec3 d=vec3(o)+hash3(c+o,cells,salt)-f;
  best=min(best,dot(d,d));
 }
 return 1.-clamp(sqrt(best),0.,1.);
}
float worleyFbm(vec3 p,int cells,uint salt){
 return worley(p,cells,salt)*.625+worley(p,cells*2,salt+1u)*.25+worley(p,cells*4,salt+2u)*.125;
}
float gradient(vec3 p,int period,uint salt){
 vec3 q=p*float(period);ivec3 c=ivec3(floor(q));vec3 f=fract(q);
 vec3 u=f*f*f*(f*(f*6.-15.)+10.);
 float n[8];
 for(int i=0;i<8;i++){
  ivec3 o=ivec3(i&1,(i>>1)&1,(i>>2)&1);
  vec3 g=normalize(hash3(c+o,period,salt)*2.-1.+1e-4);
  n[i]=dot(g,f-vec3(o));
 }
 return mix(mix(mix(n[0],n[1],u.x),mix(n[2],n[3],u.x),u.y),mix(mix(n[4],n[5],u.x),mix(n[6],n[7],u.x),u.y),u.z);
}
float perlinFbm(vec3 p,int period,uint salt){
 float sum=0.,amp=.5;
 for(int i=0;i<4;i++){sum+=gradient(p,period<<i,salt+uint(i))*amp;amp*=.5;}
 return sum*.5+.5;
}
float remapNoise(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
// Stretch a channel from its measured spread to the full byte range.
float spread(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}
`;

const vertexShader = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';

// The same generator runs to completion on an immediate entry. During a
// normal approach it returns the quad for shader warmup, then yields with
// the previous render target restored every eight layers.
export function* drawVolumeLayers(renderer, target, material) {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    try {
        yield {quad, camera, target};
        for (let z = 0; z < target.depth;) {
            const previous = renderer.getRenderTarget();
            try {
                const end = Math.min(z + 8, target.depth);
                while (z < end) {
                    material.uniforms.layer.value = z;
                    renderer.setRenderTarget(target, z++);
                    renderer.render(quad, camera);
                }
            } finally { renderer.setRenderTarget(previous); }
            if (z < target.depth) yield;
        }
    } finally { quad.geometry.dispose(); }
}

function* bake(renderer, size, body) {
    const target = new THREE.WebGL3DRenderTarget(size, size, size, {depthBuffer: false, stencilBuffer: false});
    const texture = target.texture;
    texture.format = THREE.RGBAFormat;
    texture.type = THREE.UnsignedByteType;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
    texture.generateMipmaps = false;
    const material = new THREE.ShaderMaterial({
        uniforms: {layer: {value: 0}, size: {value: size}},
        vertexShader,
        fragmentShader: `precision highp float;precision highp int;
        uniform float layer,size;
        ${NOISE_GLSL}
        void main(){
         vec3 p=vec3(gl_FragCoord.xy,layer+.5)/size;
         ${body}
        }`,
        depthTest: false, depthWrite: false,
    });
    try {
        yield* drawVolumeLayers(renderer, target, material);
        return target;
    } catch (error) {
        target.dispose();
        throw error;
    } finally { material.dispose(); }
}

// Both storm and nebula share one bake. Either can finish in-flight work
// immediately, without restarting it or publishing incomplete textures.
const cache = new WeakMap();
export function* volumeNoise(renderer) {
    let entry = cache.get(renderer);
    if (!entry) {
        entry = {work: bakeNoise(renderer)};
        cache.set(renderer, entry);
    }
    while (!entry.noise) {
        let step;
        try { step = entry.work.next(); }
        catch (error) { cache.delete(renderer); throw error; }
        if (!step.done) yield step.value;
        else {
            entry.noise = step.value;
            entry.work = null;
        }
    }
    return entry.noise;
}

function* bakeNoise(renderer) {
    const shape = yield* bake(renderer, 64, `
     float w=worleyFbm(p,4,11u);
     float pf=perlinFbm(p,4,3u);
     // Billowy Perlin-Worley: Perlin dilated by inverted Worley cells.
     float pw=clamp(remapNoise(pf,w-1.,1.,0.,1.),0.,1.);
     gl_FragColor=vec4(spread(pw,.55,.78),spread(w,.22,.76),spread(worleyFbm(p,8,21u),.22,.76),spread(worleyFbm(p,16,31u),.22,.76));`);
    const detail = yield* bake(renderer, 32, `
     float ridge=1.-abs(gradient(p,4,41u)*2.+gradient(p,8,42u));
     gl_FragColor=vec4(spread(worleyFbm(p,2,51u),.22,.74),spread(worleyFbm(p,4,61u),.22,.74),spread(worleyFbm(p,8,71u),.22,.74),clamp(ridge,0.,1.));`);
    return {shape: shape.texture, detail: detail.texture, targets: [shape, detail]};
}
