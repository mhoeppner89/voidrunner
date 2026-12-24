import * as T from 'three';
import {volumeNoise} from '../volumeNoise.js';
import {clouds,cells,lifts} from './thunderheadLayout.js';

// Thunderhead's sky as one volume. Every bank, tower and horizon storm is
// stamped into a warped 3D grid around the deck: fine voxels in the arena,
// coarse ones at the horizon (w = d / (|d| + L) per axis). A GPU bake stores
// the base density with the optical depth towards the sun and towards the
// open sky above, so the march gets soft self-shadowing for free. The three
// moving storm cells are added analytically while marching.
const GRID = {
    centre: [0, 80, 0],
    scale: [2500, 1600, 2500],
    min: [-12000, -330, -12000],
    max: [12000, 5000, 12000],
};
const toW = (v, axis) => {
    const d = v - GRID.centre[axis];
    return d / (Math.abs(d) + GRID.scale[axis]);
};
const W_MIN = GRID.min.map(toW), W_MAX = GRID.max.map(toW);
// Extinction per unit at full density. Inside a dense core a hull 100 units
// away keeps about a sixth of its light; a whole bank reads as solid.
const SIGMA = .018;
const TAU_MAX = 24;
// Sun optical depth per unit of baked density, relative to SIGMA.
const SHADOW_DEPTH = .95;
// Upper winds shear the towers and stretch the anvils downwind.
const WIND = [.94, 0, .34];

// Ellipsoids in local deck units: centre, radii, density and the height
// (in unit radii) below which the base is cut flat; a positive height cuts
// the top instead.
function shapes(rng) {
    const list = [];
    const add = (c, r, density = 1, base = -.45) => list.push({c, r, density, base});
    for (const [x, y, z, rx, ry, rz] of clouds) {
        add([x, y - ry * .14, z], [rx * .9, ry * .66, rz * .9], 1, -.55);
        // Cauliflower heads climb from the shoulders to the crown.
        for (let i = 0; i < 9; i++) {
            const a = i * 2.4 + rng() * .8, lift = i / 8, w = .5 - .24 * lift + rng() * .08, out = .55 - .32 * lift;
            add([x + rx * Math.cos(a) * out, y + ry * (.02 + .66 * lift + rng() * .1), z + rz * Math.sin(a) * out],
                [rx * w, ry * (w + .12), rz * w], .95, -.65);
        }
        // Loose fragments at flight height give the banks scale in passing.
        for (let i = 0; i < 3; i++) {
            const a = rng() * 6.28, size = 45 + rng() * 80;
            add([x + rx * Math.cos(a) * (.85 + .45 * rng()), y + ry * (rng() - .6), z + rz * Math.sin(a) * (.85 + .45 * rng())],
                [size, size * .5, size * .8], .8, -1.5);
        }
    }
    // Rising wisps above each lift.
    for (const [x, , z, r] of lifts)
        for (let i = 0; i < 4; i++) add([x + Math.cos(i * 1.7) * r * .5, -120 + i * 130, z + Math.sin(i * 1.7) * r * .5], [r * .7, 70, r * .7], .45, -1.5);
    // A rising tower of lumps, leaning downwind, narrowing towards the crown.
    const tower = (x, z, width, height, lumps, floor = -260) => {
        let y = floor + width * .25, r = width;
        add([x, floor + width * .32, z], [width * 1.15, width * .42, width * 1.05], 1, -.75);
        for (let i = 0; i < lumps; i++) {
            const f = i / Math.max(1, lumps - 1), lean = f * f * height * .12;
            const a = rng() * 6.28, jitter = r * .22;
            r = width * (.95 - .42 * f) * (.85 + rng() * .3);
            add([x + WIND[0] * lean + Math.cos(a) * jitter, y, z + WIND[2] * lean + Math.sin(a) * jitter],
                [r, r * (.8 + rng() * .25), r * (.9 + rng() * .2)], .95, -.7);
            y += (height - width * .25) / lumps;
        }
        return [x + WIND[0] * height * .12, y, z + WIND[2] * height * .12, r];
    };
    // The horizon: congestus towers ringing the arena.
    for (let i = 0; i < 30; i++) {
        const a = i * 2.39996 + rng() * .4, r = 3000 + rng() * 6500;
        const w = 380 + rng() * 520 + r * .03, h = 500 + rng() * 1500;
        tower(Math.cos(a) * r, Math.sin(a) * r, w, h, 3 + Math.floor(h / 450));
    }
    // Full cumulonimbus: a broad foot, a column into the tropopause and an
    // anvil sheared downwind, flat on top, with an overshooting dome above
    // the updraft.
    for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + .5 + rng() * .35, r = 6800 + rng() * 4200, w = 1250 + rng() * 650;
        const [x, , z] = tower(Math.cos(a) * r, Math.sin(a) * r, w, 3700, 7);
        add([x, 3900, z], [w * .75, 520, w * .7], .9, -.6);
        for (let k = 0; k < 3; k++) {
            const reach = w * (.3 + k * 1.05), span = w * (1.3 + k * .55);
            add([x + WIND[0] * reach, 4350 - k * 60, z + WIND[2] * reach], [span * 1.1, 620 - k * 90, span], .9 - k * .1, .25);
        }
        add([x - WIND[0] * w * .15, 4720, z - WIND[2] * w * .15], [w * .42, 260, w * .4], .85, -.5);
    }
    return list;
}

const WARP_GLSL = `
uniform vec3 uGridCentre,uGridScale,uWMin,uWSpan;
vec3 gridUVW(vec3 p){vec3 d=p-uGridCentre;return (d/(abs(d)+uGridScale)-uWMin)/uWSpan;}
vec3 gridWorld(vec3 uvw){vec3 w=uWMin+uvw*uWSpan;return uGridCentre+uGridScale*w/(1.-abs(w));}
`;

function gridUniforms() {
    return {
        uGridCentre: {value: new T.Vector3(...GRID.centre)},
        uGridScale: {value: new T.Vector3(...GRID.scale)},
        uWMin: {value: new T.Vector3(...W_MIN)},
        uWSpan: {value: new T.Vector3(W_MAX[0] - W_MIN[0], W_MAX[1] - W_MIN[1], W_MAX[2] - W_MIN[2])},
    };
}

function make3D(size) {
    const target = new T.WebGL3DRenderTarget(size[0], size[1], size[2], {depthBuffer: false, stencilBuffer: false});
    const texture = target.texture;
    texture.format = T.RGBAFormat;
    texture.type = T.UnsignedByteType;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.wrapS = texture.wrapT = texture.wrapR = T.ClampToEdgeWrapping;
    texture.generateMipmaps = false;
    return target;
}

function runLayers(renderer, target, material) {
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    for (let z = 0; z < target.depth; z++) {
        material.uniforms.layer.value = z;
        renderer.setRenderTarget(target, z);
        renderer.render(quad, camera);
    }
    quad.geometry.dispose();
}

function bakeField(renderer, list, sun, phone) {
    const size = phone ? [128, 64, 128] : [192, 96, 192];
    const data = new Float32Array(list.length * 8);
    list.forEach(({c, r, density, base}, i) => data.set([c[0], c[1], c[2], density, r[0], r[1], r[2], base], i * 8));
    const shapesTexture = new T.DataTexture(data, list.length * 2, 1, T.RGBAFormat, T.FloatType);
    shapesTexture.needsUpdate = true;
    const common = {layer: {value: 0}, uSize: {value: new T.Vector3(...size)}, ...gridUniforms()};
    const header = `precision highp float;uniform float layer;uniform vec3 uSize;${WARP_GLSL}
        vec3 voxelWorld(){return gridWorld(vec3(gl_FragCoord.xy,layer+.5)/uSize);}`;
    const vertexShader = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
    const density = make3D(size), light = make3D(size), field = make3D(size);
    const densityMaterial = new T.ShaderMaterial({
        uniforms: {...common, uShapes: {value: shapesTexture}, uCount: {value: list.length}},
        vertexShader,
        fragmentShader: `${header}
        uniform highp sampler2D uShapes;uniform int uCount;
        void main(){
         vec3 p=voxelWorld();
         float keep=1.;
         for(int i=0;i<512;i++){
          if(i>=uCount)break;
          vec4 a=texelFetch(uShapes,ivec2(i*2,0),0),b=texelFetch(uShapes,ivec2(i*2+1,0),0);
          vec3 l=(p-a.xyz)/b.xyz;
          float r2=dot(l,l);
          if(r2>=1.)continue;
          // Soft union; flat bases where convection begins, flat tops
          // (positive cut) where an anvil meets the tropopause.
          float q=(1.-r2)*(b.w<0.?smoothstep(b.w-.22,b.w+.04,l.y):1.-smoothstep(b.w-.04,b.w+.22,l.y));
          keep*=1.-clamp(q*a.w*1.35,0.,1.);
         }
         gl_FragColor=vec4(1.-keep,0.,0.,1.);
        }`,
        depthTest: false, depthWrite: false,
    });
    const lightMaterial = new T.ShaderMaterial({
        uniforms: {...common, uDensity: {value: density.texture}, uSun: {value: sun}},
        vertexShader,
        fragmentShader: `${header}
        precision highp sampler3D;
        uniform sampler3D uDensity;uniform vec3 uSun;
        float sampleDensity(vec3 p){
         vec3 uvw=gridUVW(p);
         if(any(lessThan(uvw,vec3(0.)))||any(greaterThan(uvw,vec3(1.))))return 0.;
         // Erosion removes the soft outer shell, so it casts no shadow.
         return clamp((texture(uDensity,uvw).r-.3)/.7,0.,1.);
        }
        void main(){
         vec3 p=voxelWorld();
         // Optical depth to the sun and to the open sky, in growing steps.
         float sun=0.,len=14.;vec3 q=p;
         for(int i=0;i<26;i++){q+=uSun*len*.5;sun+=sampleDensity(q)*len;q+=uSun*len*.5;len*=1.2;}
         float sky=0.;len=20.;q=p;
         for(int i=0;i<12;i++){q.y+=len*.5;sky+=sampleDensity(q)*len;q.y+=len*.5;len*=1.3;}
         float k=${(SIGMA * SHADOW_DEPTH).toFixed(5)}/${TAU_MAX.toFixed(1)};
         gl_FragColor=vec4(texture(uDensity,vec3(gl_FragCoord.xy,layer+.5)/uSize).r,
          sqrt(clamp(sun*k,0.,1.)),sqrt(clamp(sky*k,0.,1.)),1.);
        }`,
        depthTest: false, depthWrite: false,
    });
    // A 3×3×3 blur gives the baked shadows a penumbra a few voxels wide.
    const blurMaterial = new T.ShaderMaterial({
        uniforms: {...common, uLight: {value: light.texture}},
        vertexShader,
        fragmentShader: `${header}
        precision highp sampler3D;
        uniform sampler3D uLight;
        void main(){
         vec3 uvw=vec3(gl_FragCoord.xy,layer+.5)/uSize;
         vec4 centre=texture(uLight,uvw);
         vec2 sum=vec2(0.);
         for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)
          sum+=texture(uLight,uvw+vec3(x,y,z)*1.5/uSize).gb;
         gl_FragColor=vec4(centre.r,sum/27.,1.);
        }`,
        depthTest: false, depthWrite: false,
    });
    const previous = renderer.getRenderTarget();
    runLayers(renderer, density, densityMaterial);
    runLayers(renderer, light, lightMaterial);
    runLayers(renderer, field, blurMaterial);
    renderer.setRenderTarget(previous);
    for (const item of [densityMaterial, lightMaterial, blurMaterial, shapesTexture, density, light]) item.dispose();
    return field;
}

const MARCH_GLSL = `
precision highp sampler3D;
uniform sampler3D uField,uShape,uDetail;
uniform vec3 uEyeLocal,uSun,uSunColor,uSkyColor,uGroundColor,uHaze,uHazeSun,uStormColor;
uniform vec4 uCellA[3],uCellB[3],uLights[3];
uniform float uTime;
${WARP_GLSL}
float remap(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
float hg(float c,float g){float g2=g*g;return (1.-g2)/(12.566*pow(1.+g2-2.*g*c,1.5));}
vec2 boxHit(vec3 ro,vec3 rd,vec3 lo,vec3 hi){
 vec3 inv=1./rd,a=(lo-ro)*inv,b=(hi-ro)*inv;
 vec3 n=min(a,b),f=max(a,b);
 return vec2(max(max(n.x,n.y),n.z),min(min(f.x,f.y),f.z));
}
float ellipsoid(vec3 p,vec3 c,vec3 r){vec3 l=(p-c)/r;return max(0.,1.-dot(l,l));}
// The cloud sea: Bellows' deck, curving away towards its horizon.
float seaTop(vec2 q){
 float wave=sin(q.y*.0037+1.6*sin(q.x*.0014))*.62+sin(q.y*.006-q.x*.002)*.38;
 float swell=texture(uShape,vec3(q/2600.,.37)).r;
 return -352.-dot(q,q)/62000.+44.*wave+110.*(swell-.5);
}
// Sea coverage from the depth below its top: a dense floor under a band the
// billows carve.
float seaCover(float depth){return clamp((depth+70.)/120.,0.,1.);}
// Storm cells: rain curtain, dark shelf, tower and anvil above the flight band.
// Returns cloud density in x, rain in y and how far the storm darkens it in z.
vec3 stormDensity(vec3 p){
 vec3 sum=vec3(0.);
 for(int i=0;i<3;i++){
  vec4 a=uCellA[i],b=uCellB[i];
  if(b.w<.5)continue;
  vec2 d=p.xz-a.xy;
  if(dot(d,d)>pow(b.x*3.6+300.,2.))continue;
  float rain=ellipsoid(p,vec3(a.x,40.,a.y),vec3(a.z*.95,290.,a.w*.95));
  float shelf=ellipsoid(p,vec3(a.x,540.,a.y),vec3(b.x*1.25,190.,b.y*1.25));
  float tower=ellipsoid(p,vec3(a.x+(p.y-700.)*.12,1500.,a.y),vec3(b.x*1.15,1000.,b.y*1.15));
  tower*=smoothstep(0.,.3,1.-abs((p.y-1500.)/1000.));
  float anvil=ellipsoid(p,vec3(a.x+b.x*1.,2550.,a.y+b.y*.35),vec3(b.x*2.5,260.,b.y*2.1))*step(p.y,2640.);
  sum.x=max(sum.x,max(max(shelf,tower),anvil));
  sum.y=max(sum.y,rain);
  sum.z=max(sum.z,max(shelf,tower*(1.-smoothstep(700.,1900.,p.y))));
 }
 return sum;
}
// Coverage eroded into billows: Perlin-Worley lobes cut the silhouette and
// finer Worley cells fray the bases and round the crowns.
float erode(float cov,vec3 p,float near){
 vec3 drift=p+vec3(uTime*6.,-uTime*1.5,uTime*2.);
 vec4 s=texture(uShape,drift/1050.);
 float billow=s.r*.38+s.g*.24+s.b*.24+s.a*.14;
 float d=clamp(remap(cov,1.-billow*mix(1.,.45,smoothstep(3200.,4300.,p.y)),1.,0.,1.),0.,1.);
 if(d>0.&&near>0.){
  vec4 dn=texture(uDetail,drift/210.);
  float dfbm=dn.r*.625+dn.g*.25+dn.b*.125;
  float top=clamp((p.y+250.)/900.,0.,1.);
  d=clamp(remap(d,mix(1.-dfbm,dfbm,top)*.38*near,1.,0.,1.),0.,1.);
 }
 // Firm the eroded edge so towers read as solid, not as fog.
 return min(1.,d*1.6);
}
float coverage(vec3 p){
 vec3 uvw=gridUVW(p);
 float bank=uvw.y<0.?0.:texture(uField,uvw).r;
 return max(bank,seaCover(seaTop(p.xz)-p.y));
}
vec4 marchVolume(vec3 eyeWorld,vec3 rd,float tMax,float jitter){
 vec3 ro=uEyeLocal;
 vec2 span=boxHit(ro,rd,vec3(${GRID.min[0]}.,-4200.,${GRID.min[2]}.),vec3(${GRID.max.join('.,')}.));
 float t0=max(span.x,0.),t1=min(span.y,tMax);
 if(t1<=t0)return vec4(0.,0.,0.,1.);
 float cosA=dot(rd,uSun);
 // Strong forward lobe for silver linings, a weaker back lobe for the glow
 // on the faces turned to the sun.
 // Multiple scattering in octaves: each one sees less extinction, carries
 // less energy and scatters less forward (Wrenninge).
 float ph0=mix(hg(cosA,.62),hg(cosA,-.2),.3),ph1=hg(cosA,.31),ph2=hg(cosA,.15),ph3=1./12.566;
 float airPhase=hg(cosA,.76)*.7+.05;
 vec3 haze=mix(uHaze,uHazeSun,pow(max(cosA,0.),5.));
 vec3 colour=vec3(0.);float trans=1.,skipped=0.,depthSum=0.,depthWeight=0.;
 float t=t0;
 {vec3 d=abs(ro+rd*t0-uGridCentre);vec3 w=d/(d+uGridScale);
  t+=jitter*max(STEP_SCALE*dot(abs(rd),uGridScale*uWSpan/(uSize3*(1.-w)*(1.-w))),t0*.005+5.);}
 for(int i=0;i<STEPS;i++){
  if(t>=t1||trans<.01)break;
  vec3 p=ro+rd*t;
  vec3 uvw=gridUVW(p);
  vec4 f=texture(uField,uvw);
  if(uvw.y<0.)f.r=0.;
  // Voxel size from the grid warp keeps steps proportional to detail.
  vec3 w=abs((p-uGridCentre)/(abs(p-uGridCentre)+uGridScale));
  vec3 vox=uGridScale*uWSpan/(uSize3*(1.-w)*(1.-w));
  float ds=max(STEP_SCALE*dot(abs(rd),vox),t*.005+5.);
  vec3 storm=stormDensity(p);
  float seaDepth=seaTop(p.xz)-p.y;
  float sea=seaCover(seaDepth);
  float bank=max(f.r,storm.x);
  float cov=max(bank,sea);
  float near=1.-smoothstep(2600.,5200.,t);
  float density=0.,rain=0.;
  if(cov>.003){
   // Back up after a long empty stride so every ray meets the edge at a
   // similar point; otherwise the stride pattern draws contours.
   if(skipped>0.){t=max(t0,t-skipped*.75);skipped=0.;continue;}
   density=erode(cov,p,near);ds=min(ds,30.+t*.012);
  }else{ds*=2.;skipped=ds;}
  if(storm.y>0.){
   float streak=texture(uDetail,vec3(p.x/110.,p.y/1400.+uTime*.55,p.z/110.)).g;
   rain=storm.y*smoothstep(.35,.8,streak)*.22;
  }
  float shade=exp(-storm.z*3.);
  float sigma=density*${SIGMA.toFixed(4)}+rain*${(SIGMA * .25).toFixed(4)};
  if(sigma>1e-6){
   float seaW=smoothstep(-.08,.08,sea-bank);
   // Sun: the banks between here and the sun from the bake, the sea's own
   // depth along the low sun, and short taps that shade each billow.
   float tauSun=f.g*f.g*${TAU_MAX.toFixed(1)};
   #if LIGHT_TAPS>0
   vec3 q=p+uSun*28.;
   float tap=erode(coverage(q),q,near)*28.;
   q=p+uSun*95.;
   tap+=erode(coverage(q),q,0.)*67.;
   tauSun+=tap*${(SIGMA * 1.1).toFixed(4)};
   tauSun+=seaW*${(SIGMA * .4).toFixed(4)}*max(seaTop(q.xz)-q.y+60.,0.)/max(uSun.y,.1);
   #else
   tauSun+=${(SIGMA * .45).toFixed(4)}*max(seaDepth+50.,0.)/max(uSun.y,.1);
   #endif
   float sunLit=(exp(-tauSun)*ph0+exp(-tauSun*.45)*.55*ph1+exp(-tauSun*.2)*.3*ph2+exp(-tauSun*.09)*.17*ph3)*shade;
   // Faces that see the open sky take its violet; buried folds go dark.
   float skyTau=f.b*f.b;
   if(seaW>.01){
    // The sea sees the banks above it as a soft occlusion, not a stencil.
    float soft=0.;
    for(int k=0;k<4;k++){vec2 o=vec2(k==0?110.:k==1?-110.:0.,k==2?110.:k==3?-110.:0.);
     vec4 g=texture(uField,gridUVW(p+vec3(o.x,0.,o.y)));soft+=g.b*g.b;}
    skyTau=mix(skyTau,soft*.125,seaW);
   }
   float skyVis=exp(-skyTau*${(TAU_MAX * .8).toFixed(1)}-max(seaDepth,0.)*seaW*${(SIGMA * .5).toFixed(4)});
   float height=clamp((p.y+380.)/1500.,0.,1.);
   vec3 ambient=mix(uGroundColor,uSkyColor,.35+.65*height)*(.03+.34*skyVis);
   // In-scatter probability: light escapes from deep inside a billow, so
   // thin crevices between billows and the frayed bases read darker.
   float rise=clamp((p.y+300.)/1100.,0.,1.);
   float inScatter=.12+.88*pow(clamp(density,0.,1.),mix(.9,.35,rise));
   vec3 light=uSunColor*sunLit*SUN_POWER*inScatter+ambient*mix(.55,1.,inScatter);
   // Storm cores stay dark and violet; lightning lights them from inside.
   light=mix(light,uStormColor*(.3+.7*skyVis),clamp(storm.z*2.,0.,.85));
   if(rain>0.)light=mix(light,uStormColor*1.2+ambient*.4,rain/(density+rain+1e-4));
   for(int k=0;k<3;k++){
    if(uLights[k].w==0.)continue;
    vec3 d=p-uLights[k].xyz;
    float r2=dot(d,d);
    // In-cloud glow, dimmed by the gas between the channel and this point.
    light+=vec3(.6,.58,1.)*uLights[k].w*1.3/(1.+r2/(70.*70.))*exp(-sqrt(r2)/170.);
   }
   light=mix(light,haze,1.-exp(-t/HAZE_RANGE));
   float e=exp(-sigma*ds);
   colour+=trans*light*(1.-e);
   depthSum+=t*trans*(1.-e);depthWeight+=trans*(1.-e);
   trans*=e;
  }
  // Shafts: sunlit haze between the towers, darkened in their shadows.
  float air=.00003*(1.-smoothstep(2000.,5000.,t))*step(p.y,1800.)*step(seaDepth,0.);
  if(air>0.){
   float lit=exp(-f.g*f.g*${TAU_MAX.toFixed(1)})*shade;
   colour+=trans*uSunColor*(lit-.3)*airPhase*air*ds*4.;
   trans*=exp(-air*ds*.2);
  }
  t+=ds;
 }
 if(depthWeight>.03)volumeDistance=depthSum/depthWeight;
 return vec4(colour,trans);
}`;

export function createThunderheadVolume({sun, phone, seed}) {
    const list = shapes(seed);
    const cellA = cells.map(() => new T.Vector4()), cellB = cells.map(() => new T.Vector4());
    const lights = cells.map(() => new T.Vector4());
    const size = phone ? [128, 64, 128] : [192, 96, 192];
    const uniforms = {
        uField: {value: null}, uShape: {value: null}, uDetail: {value: null},
        uEyeLocal: {value: new T.Vector3()}, uSun: {value: sun},
        uSunColor: {value: new T.Color(1., .5, .25)}, uSkyColor: {value: new T.Color(.2, .27, .68)},
        uGroundColor: {value: new T.Color(.5, .3, .3)}, uHaze: {value: new T.Color(.47, .32, .34)},
        uHazeSun: {value: new T.Color(.92, .52, .26)}, uStormColor: {value: new T.Color(.1, .09, .17)},
        uCellA: {value: cellA}, uCellB: {value: cellB}, uLights: {value: lights}, uTime: {value: 0},
        uSize3: {value: new T.Vector3(...size)},
        ...gridUniforms(),
    };
    const provider = {
        ready: false, uniforms, lights,
        defines: {STEPS: phone ? 64 : 120, STEP_SCALE: (phone ? 1.25 : .8).toFixed(2), LIGHT_TAPS: phone ? 0 : 1,
            SUN_POWER: '12.', HAZE_RANGE: '15000.'},
        glsl: `uniform vec3 uSize3;${MARCH_GLSL}`,
        origin: new T.Vector3(),
        prepare(renderer) {
            if (provider.ready) return;
            const noise = volumeNoise(renderer);
            uniforms.uShape.value = noise.shape;
            uniforms.uDetail.value = noise.detail;
            provider.field = bakeField(renderer, list, sun, phone);
            uniforms.uField.value = provider.field.texture;
            provider.ready = true;
        },
        update(camera) {
            uniforms.uEyeLocal.value.setFromMatrixPosition(camera.matrixWorld).sub(provider.origin);
        },
        // Live cell centres and curtain sizes from the weather state.
        setCells(state, time) {
            uniforms.uTime.value = time;
            for (let i = 0; i < cells.length; i++) {
                const shape = state?.cells[i]?.centre;
                if (!shape) { cellB[i].w = 0; continue; }
                cellA[i].set(shape[0], shape[2], shape[3], shape[5]);
                cellB[i].set(cells[i][2] * .8, cells[i][3] * .8, i, 1);
            }
        },
        dispose() { provider.field?.dispose(); },
    };
    return provider;
}
