import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {orbitalBands,paleRingInnerRadius} from './paleRingBands.js';
import {rockSurfaceMaps} from './asteroidSurface.js';
import {iceBodyGeometry} from './paleIceGeometry.js';
import {iceSurfaceTexture,iceSurfaceVertex,iceSurfaceFragment} from './paleIcePaint.js';
import {paleRingMist} from './paleRingMist.js';
import {seededRandom} from './random.js';
import {markAttributeSpan} from './renderWork.js';

// Optical-depth slices give translucent material an actual depth test against
// hulls, weapons and Cantle on both flight depth paths. Their combined optical
// depth is independent of the number of slices. Nearby material resolves into
// individual bodies before a slice crosses the pilot.
export function createOrbitalRing(host, field, sunPosition, touchDevice) {
    const root=new THREE.Group(), inner=paleRingInnerRadius(host), outer=field.ringOuterRadius;
    const pale=field.id==='pale-rings', style=orbitalBands[field.id];
    const samples=2048, profile=new Uint8ClampedArray(samples*4);
    const depths=Float32Array.from({length:samples},(_,i)=>style.depth((i+.5)/samples));
    for(let i=0;i<samples;i++){
        // Filter the same radial samples for grazing views and close dust.
        // Reuse the broad density for the shadow cast on the host.
        let sum=0, mid=0;
        for(let tap=-6;tap<=6;tap++){
            const weight=7-Math.abs(tap);
            sum+=weight*(depths[i+Math.round(tap*.008*samples)]??0);
            mid+=weight*(depths[i+Math.round(tap*.0016*samples)]??0);
        }
        profile[i*4]=127*depths[i];
        profile[i*4+1]=165*sum/49;
        profile[i*4+2]=127*mid/49;
        profile[i*4+3]=155*mid/49;
    }
    const bands=new THREE.DataTexture(new Uint8Array(profile.buffer),samples,1);
    bands.magFilter=THREE.LinearFilter;
    bands.generateMipmaps=true;
    bands.minFilter=THREE.LinearMipmapLinearFilter;
    bands.needsUpdate=true;
    root.name=field.name;
    const sun=new THREE.Vector3(...sunPosition);
    if(pale)sun.sub(new THREE.Vector3(...host.position));
    const uniforms={
        rockDust:{value:pale?0:1},heightSpread:{value:1},nearMix:{value:0},minerals:{value:pale?iceSurfaceTexture():rockSurfaceMaps().detail},depthScale:{value:1}, bands:{value:bands}, limits:{value:new THREE.Vector2(inner,outer)},
        sun:{value:sun.normalize()}, tilt:{value:style.tilt??0},
        shade:{value:new THREE.Vector3(...style.shade)}, lightTint:{value:new THREE.Vector3(...style.light)},
        mistTint:{value:new THREE.Vector3(...style.mist)}, scatterTint:{value:new THREE.Vector3(...(pale?[.63,.82,.92]:style.light))},
        glintTint:{value:new THREE.Vector3(...(pale?[.76,.89,1]:style.light))},
        hostRadius:{value:host.radius}, shadowWidth:{value:field.id==='ringflame:crucible-rings'?.018:.055},
        eye:{value:new THREE.Vector3()}, clock:{value:0},
    };
    root.shadowProfile={map:uniforms.bands,normal:{value:new THREE.Vector3(0,1,0)},
        span:{value:new THREE.Vector2(inner/host.radius,host.radius/(outer-inner))}};
    const density=`
        uniform sampler2D bands;
        uniform vec2 limits;
        uniform float tilt;
        float planeY(vec2 p){
            return tilt*p.y*sign(limits.x+limits.y-2.*length(p));
        }
        float depthAt(vec2 p) {
            float u=(length(p)-limits.x)/(limits.y-limits.x);
            return texture2D(bands,vec2(clamp(u,0.,1.),.5)).r*2.;
        }`;
    const material=createFlightEffectMaterial({uniforms,transparent:true,side:THREE.DoubleSide,
        forceSinglePass:true,depthWrite:false,
        vertexShader:`varying vec3 here; varying float weight;
            attribute float layerWeight,layerOffset;uniform float heightSpread;
            void main(){here=position;here.y+=layerOffset*(heightSpread-1.);weight=layerWeight;gl_Position=projectionMatrix*modelViewMatrix*vec4(here,1.);}`,
        fragmentShader:density+`
            uniform vec3 eye,sun,shade,lightTint;
            uniform float depthScale,nearMix,hostRadius,shadowWidth,rockDust;
            uniform sampler2D minerals;
            varying vec3 here; varying float weight;
            void main(){
                vec3 ray=here-eye;float d=length(ray);ray/=max(1.,d);
                float grazing=abs(ray.y);
                if(d<=170.)discard;
                float ripple=18.*sin(here.z*.00051+here.x*.00013)+9.*sin(here.z*.00131);
                float u=(length(here.xz)+ripple-limits.x)/(limits.y-limits.x);
                vec3 profile=texture2D(bands,vec2(clamp(u,0.,1.),.5)).rgb;
                // At a shallow viewing angle only broad bands can be resolved.
                // Keep their divisions visible beyond a few hundred units.
                float resolved=smoothstep(.017,.13,grazing);
                float tau=mix(profile.g*1.54,profile.r*2.,resolved);
                if(nearMix>.001){
                    vec2 flow=vec2((length(here.xz)-limits.x)*.00032,here.z*.00010);
                    vec3 mineral=texture2D(minerals,flow).rgb;
                    float fleck=mix(mineral.b,mineral.r,rockDust);
                    float dust=mix(profile.g*1.54,profile.b*2.,smoothstep(.035,.32,grazing));
                    tau=mix(tau,dust*(.24+.78*smoothstep(.22,.75,fleck)),nearMix);
                }
                // Distant layers retain a silhouette even exactly edge-on.
                float fade=smoothstep(170.,620.,d)*mix(1.,smoothstep(.002,.085,grazing),nearMix);
                // Leave nearby ships and cover legible through the denser
                // rock belts. Mist and individual grains fill the foreground.
                fade*=mix(1.,.51*smoothstep(320.,3600.,d),rockDust*nearMix);
                float sheet=mix(1.,smoothstep(45.,245.,abs(eye.y-planeY(eye.xz))),nearMix);
                float a=sheet*(1.-exp(-tau*weight*depthScale*fade/max(.25,grazing)));
                if(a<.002)discard;
                float along=dot(here,sun);
                float shadow=along<0.?smoothstep(1.-shadowWidth,1.+shadowWidth,length(here-along*sun)/hostRadius):1.;
                float light=.51+.26*step(0.,-ray.y*sun.y)+.65*pow(max(0.,dot(ray,sun)),6.);
                vec3 ice=mix(shade,lightTint,min(1.,tau));
                gl_FragColor=vec4(ice*light*mix(.28,1.,shadow),a);
            }`});
    material.map=bands; // Owned by this location and released with its meshes.
    const positions=[],weights=[],indices=[],offsetsY=[];
    for(const [height,weight] of [[0,.4],[-62,.23],[62,.23],[-140,.07],[140,.07]]) {
        // Cistern's two strands cross at the flyable arc. Split their
        // geometry in the clear division so their inclinations can oppose.
        const mid=(inner+outer)/2;
        const strips=style.tilt?[[inner,mid,style.tilt],[mid,outer,-style.tilt]]:[[inner,outer,0]];
        for(const [a,b,slope] of strips){
            const start=weights.length;
            for(let i=0;i<=192;i++){
                const angle=i*Math.PI/96;
                for(const r of [a,b]){
                    const z=r*Math.sin(angle);
                    positions.push(r*Math.cos(angle),height+slope*z,z);weights.push(weight);offsetsY.push(height);
                }
                const j=start+i*2;
                if(i<192)indices.push(j,j+1,j+2,j+2,j+1,j+3);
            }
        }
    }
    const slice=indices.length/5;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('layerOffset',new THREE.Float32BufferAttribute(offsetsY,1));
    geo.setAttribute('layerWeight',new THREE.Float32BufferAttribute(weights,1));geo.setIndex(indices);
    const haze=new THREE.Mesh(geo,material);haze.renderOrder=-2;root.add(haze);

    // Recycle a tile in the orbital plane on the GPU. Fade out at the tile
    // boundary before wrapping. The CPU selects visible seeds in their original order.
    const wrap=`uniform vec3 eye; uniform float clock;
        vec2 tile(vec2 seed,float span){
            vec2 tangent=vec2(-eye.z,eye.x)/max(1.,length(eye.xz));
            return mod(seed+tangent*mod(clock,65536.)*.9-eye.xz+span*.5,span)-span*.5+eye.xz;
        }`;
    const rng=seededRandom(pale?'cantle crushed ice':field.id);
    const ice=createFlightEffectMaterial({uniforms,defines:{...(touchDevice?{ICE_COMPACT:1}:{}),...(!pale?{RING_FLECK:1}:{})},
        vertexShader:density+wrap+iceSurfaceVertex+`
            attribute float tileSpan;
            void main(){
                vec3 center=instanceMatrix[3].xyz;
                center.xz=tile(center.xz*(tileSpan/3600.),tileSpan);
                center.y+=planeY(center.xz);
                float tau=depthAt(center.xz);
                float range=length(center-eye);
                float scale=smoothstep(.01,.44,tau)*(1.-smoothstep(tileSpan*.37,tileSpan*.49,range));
                mat3 basis=mat3(instanceMatrix);
                vec3 p=center+basis*position*scale;
                setIceSurface(basis,eye-p);
                gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
            }`,fragmentShader:iceSurfaceFragment});
    // The global asteroid material owns the rock tile for the other belts.
    if(pale)ice.map=uniforms.minerals.value;
    const part=new THREE.Object3D(), sphere=new THREE.Sphere();
    const hostCentre=new THREE.Vector3(...host.position);
    function debris(variant,detail,count,minimum,span,tileSpan){
        const geometry=iceBodyGeometry(variant,detail);
        geometry.setAttribute('tileSpan',new THREE.BufferAttribute(
            new Float32Array(geometry.attributes.position.count).fill(tileSpan),1));
        const mesh=new THREE.InstancedMesh(geometry,ice,count);
        const radii=new Float32Array(count);
        geometry.computeBoundingSphere();
        const radius=geometry.boundingSphere.radius+geometry.boundingSphere.center.length();
        for(let i=0;i<count;i++){
            part.position.set(rng()*3600,(rng()-rng())*220,rng()*3600);
            const size=minimum+span*rng()**2;
            // Stubby aggregates, slivers and occasional spalled plates.
            const shape=i%9;
            part.scale.set(size*(shape===2?2.1:.7+rng()*.58),
                size*(shape===1?.26:.59+rng()*.48),size*(.78+rng()*.48));
            part.rotation.set(rng()*6,rng()*6,rng()*6);
            part.updateMatrix();mesh.setMatrixAt(i,part.matrix);
            radii[i]=radius*Math.max(part.scale.x,part.scale.y,part.scale.z)+2;
        }
        const seeds=mesh.instanceMatrix.array.slice();
        const slots=new Int32Array(count);
        for(let i=0;i<count;i++)slots[i]=i;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        // Keep the shader's original coordinates and transforms. Submit the
        // immutable seeds whose wrapped body can actually intersect the view.
        function select(limit,frustum,eye,driftX,driftZ){
            let used=0,firstChanged=count,lastChanged=0;
            const half=tileSpan*.5, far=tileSpan*.49+2;
            for(let i=0;i<limit;i++){
                const m=i*16;
                if(frustum){
                    const dx=seeds[m+12]*(tileSpan/3600)+driftX-eye.x;
                    const dz=seeds[m+14]*(tileSpan/3600)+driftZ-eye.z;
                    const x=dx-tileSpan*Math.floor((dx+half)/tileSpan);
                    const z=dz-tileSpan*Math.floor((dz+half)/tileSpan);
                    const offset=style.tilt?(eye.z+z)*style.tilt*Math.sign(inner+outer-2*Math.hypot(eye.x+x,eye.z+z)):0;
                    const dy=seeds[m+13]+offset-eye.y;
                    // At the wrapping seam the shader has already shrunk every
                    // triangle to a point. The margin covers GPU float rounding.
                    if(x*x+dy*dy+z*z>far*far)continue;
                    sphere.center.set(eye.x+x,seeds[m+13]+offset,eye.z+z).add(hostCentre);
                    sphere.radius=radii[i];
                    if(!frustum.intersectsSphere(sphere))continue;
                }
                if(slots[used]!==i){
                    slots[used]=i;
                    for(let k=0;k<16;k++)mesh.instanceMatrix.array[used*16+k]=seeds[m+k];
                    firstChanged=Math.min(firstChanged,used);lastChanged=used+1;
                }
                used++;
            }
            mesh.count=used;
            if(lastChanged>firstChanged)markAttributeSpan(mesh.instanceMatrix,firstChanged*16,lastChanged*16);
        }
        mesh.frustumCulled=false;root.add(mesh);return {mesh,select};
    }
    const chips=debris(2,0,touchDevice?255:1050,.24,2.4,1160);
    const chunks=debris(4,1,touchDevice?65:250,2.4,6.8,2680);

    // Debris shed from the ridge. This cluster stays at its real orbital
    // coordinates when the camera moves, including across recycling tiles.
    let fragments;
    if(pale){
        fragments=new THREE.InstancedMesh(iceBodyGeometry(3,2),paleBergMaterial(sunPosition,host.position),30);
        for(let i=0;i<fragments.count;i++){
            const t=rng(), size=2.2+8.6*rng()**2;
            part.position.set(field.orbitRadius+780+145*t+(rng()-.5)*95,
                38+(rng()-.5)*80,720-130*t+(rng()-.5)*100);
            part.scale.set(size*(i%5===0?1.82:1.04),size*(i%6===0?.34:.86),size);
            part.rotation.set(rng()*6,rng()*6,rng()*6);part.updateMatrix();fragments.setMatrixAt(i,part.matrix);
        }
        fragments.computeBoundingSphere();root.add(fragments);
    }
    const mist=paleRingMist(uniforms,touchDevice);root.add(mist);
    const grains=new THREE.BufferGeometry(), offsets=new Float32Array(560*3);
    for(let i=0;i<offsets.length;i++)offsets[i]=rng()*96;
    grains.setAttribute('position',new THREE.BufferAttribute(offsets,3));
    const frost=new THREE.Points(grains,createFlightEffectMaterial({uniforms,transparent:true,depthWrite:false,
        vertexShader:density+wrap+`uniform vec3 sun;varying float alpha;
            void main(){vec3 p=mod(position-eye+48.,96.)-48.;
                float dist=length(p);vec3 world=p+eye;
                float sparkle=pow(.5+.5*sin(dot(position,vec3(.73,.41,.29))+clock*.75+dot(p/max(1.,dist),sun)*4.),8.);
                alpha=(.42+1.9*sparkle)*min(1.,depthAt(world.xz))*(1.-smoothstep(75.,255.,abs(world.y-planeY(world.xz))))
                    *(1.-smoothstep(28.,47.,dist))*smoothstep(1.,5.,dist);
                gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
                gl_PointSize=clamp((31.+28.*sparkle)/max(1.,dist),1.,3.);
            }`,fragmentShader:`uniform vec3 glintTint;varying float alpha;void main(){
                gl_FragColor=vec4(glintTint,alpha*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`}));
    frost.frustumCulled=false;root.add(frost);
    root.traverse(mesh=>{mesh.raycast=()=>{};});

    root.userData.update=(camera,time,quality,adaptiveScale,frustum)=>{
        const low=quality==='low', economical=touchDevice || quality==='auto' && adaptiveScale<.85;
        const eye=uniforms.eye.value.copy(camera).sub(hostCentre), radius=Math.hypot(eye.x,eye.z);
        const localY=eye.y-(style.tilt??0)*eye.z*Math.sign(inner+outer-2*radius);
        const height=Math.abs(localY);
        uniforms.clock.value=time;
        chunks.mesh.visible=height<2010 && radius>inner-1800 && radius<outer+1800;
        chips.mesh.visible=chunks.mesh.visible;
        if(chunks.mesh.visible){
            const drift=(time%65536)*.9/Math.max(1,radius);
            const dx=-eye.z*drift,dz=eye.x*drift;
            chips.select(touchDevice?(low?135:255):(low?260:economical?440:1050),frustum,eye,dx,dz);
            chunks.select(touchDevice?(low?35:65):(low?65:economical?110:250),frustum,eye,dx,dz);
        }
        // Mist fills the nearby volume. The distant sheet reappears as soon
        // as a climb gives the pilot a view of its broad face.
        const altitude=THREE.MathUtils.smoothstep(height,470,3400);
        const outside=Math.max(inner-radius,radius-outer,0);
        const nearMix=(1-altitude)*(1-THREE.MathUtils.smoothstep(outside,1000,7000));
        uniforms.nearMix.value=nearMix;
        haze.visible=nearMix<.999 || height>45;
        mist.visible=nearMix>.001;
        mist.position.copy(eye);
        if(fragments)fragments.visible=chunks.mesh.visible && eye.distanceToSquared(fragments.boundingSphere.center)<3600*3600;
        const layers=low?2:economical||!pale?3:5;
        // Inside the mist, the broad dust bands need only one distant
        // sample on economical settings. Separate their heights gradually
        // on the climb, preserving the integrated optical depth.
        const separate=low||economical?THREE.MathUtils.smoothstep(height,620,1300):1;
        const spread=pale?separate:Math.max(separate,1-nearMix)*(1-THREE.MathUtils.smoothstep(height,3400,5500));
        uniforms.heightSpread.value=spread;
        if(spread===0){
            geo.setDrawRange(0,slice);
            uniforms.depthScale.value=1/.4;
        }else{
            geo.setDrawRange(low?slice:0,layers*slice);
            uniforms.depthScale.value=low?1/.46:layers===3?1/.86:1;
        }
        frost.visible=height<280 && radius>inner-48 && radius<outer+48;
        grains.setDrawRange(0,touchDevice?(low?96:156):(low?240:560));
    };
    return root;
}

export function paleBergMaterial(sunPosition,hostPosition) {
    const minerals=iceSurfaceTexture();
    const material=createFlightEffectMaterial({
        uniforms:{minerals:{value:minerals},sun:{value:new THREE.Vector3(...sunPosition).sub(new THREE.Vector3(...hostPosition)).normalize()}},
        vertexShader:iceSurfaceVertex+`
            void main(){
                vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
                setIceSurface(mat3(instanceMatrix),cameraPosition-world.xyz);
                gl_Position=projectionMatrix*viewMatrix*world;
            }`,
        fragmentShader:iceSurfaceFragment,
    });
    material.map=minerals;
    return material;
}
