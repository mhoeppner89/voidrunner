import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {paleRingDepth,paleRingInnerRadius} from './paleRingBands.js';
import {seededRandom} from './random.js';

// Optical-depth slices give translucent material an actual depth test against
// hulls, weapons and Cantle on both flight depth paths. Their combined optical
// depth is independent of the number of slices. Nearby material resolves into
// individual bodies before a slice crosses the pilot.
export function createPaleRing(host, field, sunPosition, touchDevice) {
    const root=new THREE.Group(), inner=paleRingInnerRadius(host), outer=field.ringOuterRadius;
    const profile=new Uint8Array(2048);
    for(let i=0;i<profile.length;i++)profile[i]=Math.round(127*paleRingDepth((i+.5)/profile.length));
    const bands=new THREE.DataTexture(profile,profile.length,1,THREE.RedFormat);
    bands.magFilter=bands.minFilter=THREE.LinearFilter;
    bands.needsUpdate=true;
    const uniforms={
        depthScale:{value:1}, bands:{value:bands}, limits:{value:new THREE.Vector2(inner,outer)},
        sun:{value:new THREE.Vector3(...sunPosition).sub(new THREE.Vector3(...host.position)).normalize()},
        eye:{value:new THREE.Vector3()}, clock:{value:0},
    };
    const density=`
        uniform sampler2D bands;
        uniform vec2 limits;
        float depthAt(vec2 p) {
            float u=(length(p)-limits.x)/(limits.y-limits.x);
            return texture2D(bands,vec2(clamp(u,0.,1.),.5)).r*2.;
        }`;
    const material=createFlightEffectMaterial({uniforms,transparent:true,side:THREE.DoubleSide,
        forceSinglePass:true,depthWrite:false,
        vertexShader:`varying vec3 here; varying float weight;
            attribute float layerWeight;
            void main(){here=position;weight=layerWeight;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:density+`
            uniform vec3 eye,sun;uniform float depthScale;
            varying vec3 here; varying float weight;
            void main(){
                vec3 ray=here-eye;float d=length(ray);ray/=max(1.,d);
                float grazing=abs(ray.y);
                if(d<=480. || grazing<=.001)discard;
                float ripple=18.*sin(here.z*.00051+here.x*.00013)+9.*sin(here.z*.00131);
                float tau=depthAt(here.xz+normalize(here.xz)*ripple);
                float fade=smoothstep(480.,6800.,d)*smoothstep(.001,.065,grazing);
                float a=1.-exp(-tau*weight*depthScale*fade/max(.22,grazing));
                if(a<.002)discard;
                float along=dot(here,sun);
                float shadow=along<0.?smoothstep(.94,1.05,length(here-along*sun)/${host.radius.toFixed(1)}):1.;
                float light=.51+.26*step(0.,-ray.y*sun.y)+.65*pow(max(0.,dot(ray,sun)),6.);
                vec3 ice=mix(vec3(.32,.48,.60),vec3(.85,.91,.92),min(1.,tau));
                gl_FragColor=vec4(ice*light*mix(.28,1.,shadow),a);
            }`});
    material.map=bands; // Owned by this location and released with its meshes.
    const positions=[],weights=[],indices=[];
    for(const [height,weight] of [[0,.4],[-62,.23],[62,.23],[-140,.07],[140,.07]]) {
        const start=weights.length;
        for(let i=0;i<=192;i++){
            const angle=i*Math.PI/96;
            for(const r of [inner,outer]) {
                positions.push(r*Math.cos(angle),height,r*Math.sin(angle));weights.push(weight);
            }
            const j=start+i*2;
            if(i<192)indices.push(j,j+1,j+2,j+2,j+1,j+3);
        }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('layerWeight',new THREE.Float32BufferAttribute(weights,1));geo.setIndex(indices);
    const haze=new THREE.Mesh(geo,material);haze.renderOrder=-2;root.add(haze);

    // Recycle a tile in the orbital plane on the GPU. Fade out at the tile
    // boundary before wrapping. Instance matrices never change after upload.
    const wrap=`uniform vec3 eye; uniform float clock;
        vec2 tile(vec2 seed,float span){
            vec2 tangent=vec2(-eye.z,eye.x)/max(1.,length(eye.xz));
            return mod(seed+tangent*mod(clock,65536.)*.9-eye.xz+span*.5,span)-span*.5+eye.xz;
        }`;
    const rng=seededRandom('cantle crushed ice');
    const ice=createFlightEffectMaterial({uniforms,
        vertexShader:density+wrap+`
            uniform vec3 sun; varying vec3 paint;
            void main(){
                vec3 center=instanceMatrix[3].xyz;
                center.xz=tile(center.xz,3600.);
                float tau=depthAt(center.xz);
                float range=length(center-eye);
                float scale=smoothstep(0.,.48,tau)*(1.-smoothstep(1350.,1780.,range));
                vec3 p=center+mat3(instanceMatrix)*position*scale;
                vec3 n=normalize(mat3(instanceMatrix)*normal);
                vec3 view=normalize(eye-p);
                float facet=max(0.,dot(n,sun)),glint=pow(max(0.,dot(n,normalize(sun+view))),18.);
                paint=mix(vec3(.12,.27,.39),vec3(.83,.94,1.),.13+.87*facet)+glint*.96;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
            }`,fragmentShader:`varying vec3 paint;void main(){gl_FragColor=vec4(paint,1.);}`});
    const chunks=new THREE.InstancedMesh(touchDevice ? new THREE.OctahedronGeometry(1) : new THREE.IcosahedronGeometry(1),ice,touchDevice ? 440 : 1800);
    const part=new THREE.Object3D();
    for(let i=0;i<chunks.count;i++){
        part.position.set(rng()*3600,(rng()-rng())*220,rng()*3600);
        const size=.25+8*rng()**2;
        part.scale.set(size*(.6+rng()),size*(.32+.6*rng()),size);
        part.rotation.set(rng()*6,rng()*6,rng()*6);part.updateMatrix();chunks.setMatrixAt(i,part.matrix);
    }
    chunks.frustumCulled=false;root.add(chunks);

    const grains=new THREE.BufferGeometry(), offsets=new Float32Array(400*3);
    for(let i=0;i<offsets.length;i++)offsets[i]=rng()*96;
    grains.setAttribute('position',new THREE.BufferAttribute(offsets,3));
    const frost=new THREE.Points(grains,createFlightEffectMaterial({uniforms,transparent:true,depthWrite:false,
        vertexShader:density+wrap+`varying float alpha;
            void main(){vec3 p=mod(position-eye+48.,96.)-48.;
                float dist=length(p);vec3 world=p+eye;
                alpha=.68*min(1.,depthAt(world.xz))*(1.-smoothstep(45.,230.,abs(world.y)))
                    *(1.-smoothstep(28.,47.,dist))*smoothstep(1.,5.,dist);
                gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
                gl_PointSize=clamp(28./max(1.,dist),1.,3.);
            }`,fragmentShader:`varying float alpha;void main(){
                gl_FragColor=vec4(.76,.89,1.,alpha*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`}));
    frost.frustumCulled=false;root.add(frost);
    root.traverse(mesh=>{mesh.raycast=()=>{};});
    const center=new THREE.Vector3(...host.position);
    root.userData.update=(camera,time,quality,adaptiveScale)=>{
        const low=quality==='low', economical=touchDevice || quality==='auto' && adaptiveScale<.85;
        const eye=uniforms.eye.value.copy(camera).sub(center), radius=Math.hypot(eye.x,eye.z);
        uniforms.clock.value=time;
        chunks.visible=Math.abs(eye.y)<2010 && radius>inner-1800 && radius<outer+1800;
        chunks.count=touchDevice?(low?240:440):(low?480:economical?820:1800);
        const layers=low?2:economical?3:5;
        geo.setDrawRange(low?192*6:0,layers*192*6);
        uniforms.depthScale.value=low?1/.46:layers===3?1/.86:1;
        frost.visible=Math.abs(eye.y)<280 && radius>inner-48 && radius<outer+48;
        grains.setDrawRange(0,touchDevice?(low?64:112):(low?180:400));
    };
    return root;
}

// Paint ice in fracture coordinates. The original belt rocks carry warm
// mineral colours; their shared collision geometry also fits a cold fracture.
export function paleBergMaterial(sunPosition,hostPosition) {
    return createFlightEffectMaterial({
        uniforms:{sun:{value:new THREE.Vector3(...sunPosition).sub(new THREE.Vector3(...hostPosition)).normalize()}},
        vertexShader:`varying vec3 local,normalWorld,view;
            void main(){
                local=position;
                mat3 basis=mat3(instanceMatrix);
                normalWorld=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
                vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
                view=cameraPosition-world.xyz;
                gl_Position=projectionMatrix*viewMatrix*world;
            }`,
        fragmentShader:`varying vec3 local,normalWorld,view;uniform vec3 sun;
            void main(){
                vec3 n=normalize(normalWorld),v=normalize(view);
                float lambert=max(0.,dot(n,sun));
                float rim=pow(1.-abs(dot(n,v)),2.);
                float stratum=local.y*9.+local.z*2.+.27*sin(local.x*8.+local.z*3.);
                float vein=smoothstep(.70,.95,sin(stratum*5.))*(1.-smoothstep(.08,.5,fwidth(stratum)));
                float frost=.34+.31*n.y+.13*sin(stratum)+.12*vein;
                vec3 ice=mix(vec3(.12,.29,.43),vec3(.71,.85,.91),clamp(frost,0.,1.));
                gl_FragColor=vec4(ice*(.56+.86*lambert)+vec3(.14,.26,.33)*rim
                    +.71*pow(max(0.,dot(n,normalize(sun+v))),23.),1.);
            }`,
    });
}
