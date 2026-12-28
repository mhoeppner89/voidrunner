import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {FINITE_COLOUR_GLSL,VIEW_DISTANCE_GLSL} from './pixelResolve.js';

// Bend the coordinates of the existing HDR resolve, including depth, edge ink
// and bloom. The mesh interpolates the ray map. No extra scene or colour copy.
export function createWarpLens() {
    return {
        // Concentrate rings at the critical radius instead of processing
        // small triangles in the quiet corners of the viewport.
        grid:new THREE.RingGeometry(0,1,56,22),
        uniforms:{warp:{value:new THREE.Vector4()},wave:{value:new THREE.Vector4()}},
        vertexShader:`
            uniform vec4 warp, wave;
            varying vec2 vUv;
            varying vec3 shift, light;
            void main(){
                gl_Position=vec4(position.xy,0.,1.);
                vUv=uv;shift=vec3(1.);light=vec3(0.);
                if(warp.x<=0.)return;
                float gain=warp.x, time=warp.y;
                float k=length(position.xy);
                vec2 n=position.xy/max(k,.0001);
                // Fold a narrow band of rays back round the expanding wavefront.
                // Taper displacement to zero at the actual viewport boundary.
                float tremor=sin(dot(n,vec2(4.,2.))+time)*.012+
                              sin(dot(n,vec2(3.,-6.))-time*.7)*.006;
                float rimRadius=warp.w*(1.+tremor);
                float r=k<.5 ? rimRadius*(1.-(1.-2.*k)*(1.-2.*k))
                    :rimRadius+(.26+1.78*max(0.,2.*k-1.))*(2.*k-1.);
                // The last annulus covers every aspect ratio, including
                // ultra-wide screens, and has no displacement at either edge.
                if(k>.999)r=max(r,warp.z+1.);
                vec2 p=n*r/vec2(warp.z,1.);
                gl_Position.xy=p;
                vUv=.5+.5*p;
                float edge=r-rimRadius;
                float film=1./(1.+85.*edge*edge);
                float cap=1.-smoothstep(-.28,.12,edge);
                float ripple=r-wave.x;
                float crest=wave.y/(1.+78.*ripple*ripple);
                float weight=1.-smoothstep(.72,1.,max(abs(p.x),abs(p.y)));
                float bend=cap*(.82-.23*r+.12*sin(6.*r-time))-.80*film+.19*crest;
                // The blue and red images of the band roll back on themselves
                // at the limb. Keep the centre locked on the flight vector.
                if(weight>0.)vUv+=p*(.5*gain*bend*weight);
                // A thin warm outer reflection and a blue inner caustic.
                float blue=1./(1.+1700.*edge*edge);
                float red=1./(1.+1900.*(edge-.032)*(edge-.032));
                float glow=.6+.4*sin(dot(n,vec2(5.,-3.))+time*.5);
                vec3 rim=(vec3(.025,.079,.17)*blue+vec3(.097,.037,.023)*red)*glow;
                vec3 front=vec3(.93,1.28,1.67)*(1.12-.21*r);
                vec3 tint=mix(vec3(.91,.58,.54),front,cap);
                shift=mix(shift,tint,gain);
                light=gain*(rim+vec3(.009,.02,.036)*film+crest*vec3(.065,.14,.22));
                if(wave.z>0.)light=light.bgr;
            }`,
    };
}
export function updateWarp(lens, state, progress, age, aspect, reduced) {
    const charge=state==='spooling', collapse=state==='drop'||state==='interrupt';
    const p=Number.isFinite(progress)?THREE.MathUtils.clamp(progress,0,1):0;
    const strength=charge?THREE.MathUtils.smoothstep(p,.04,1):collapse?THREE.MathUtils.smoothstep(p,reduced?.55:0,1)
        :state==='active'?1:state==='gate'?Math.sin(p*Math.PI):0;
    const time=Number.isFinite(age)?Math.max(0,age):0;
    const shock=state==='active'?Math.min(1,time/.38):collapse?1-p:1;
    const radius=charge?.11+.86*p:collapse?.22+.75*p:.97;
    lens.uniforms.warp.value.set(strength*(reduced?.26:1),time*(reduced?.1:1.55),aspect,radius);
    lens.uniforms.wave.value.set(collapse?1.6*p:shock*1.65,reduced?0:Math.sin(Math.PI*shock),state==='interrupt'?1:0,0);
}

// The drive steers along the ship's -Z axis. Recycle a hollow column in
// that frame, before HDR resolve, so the lens folds the trails with the sky.
// The GPU owns all positions. The inner dust and outer stars share one draw.
export function createWarpStreaks(touch) {
    // Instance small groups instead of hundreds of four-vertex batches.
    // Rotating and staggering each group removes visible repetition.
    const groups=touch?8:12, size=28;
    const geometry=new THREE.InstancedBufferGeometry();
    const points=[],indices=[],seeds=[],turns=[];
    let bits=9817;
    const rand=()=>((bits=Math.imul(bits,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<size;i++){
        const angle=i*2.39996323, radius=23+100*Math.sqrt(rand());
        const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius,phase=rand(),dust=rand();
        const j=i*4;
        points.push(-1,0,0, 1,0,0, -1,1,0, 1,1,0);
        indices.push(j,j+1,j+2,j+2,j+1,j+3);
        for(let v=0;v<4;v++)seeds.push(x,y,phase,dust);
    }
    for(let i=0;i<groups;i++){
        const angle=i*1.73014;
        turns.push(Math.cos(angle),Math.sin(angle),rand(),rand());
    }
    geometry.setIndex(indices);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute('dustPoint',new THREE.Float32BufferAttribute(seeds,4));
    geometry.setAttribute('turn',new THREE.InstancedBufferAttribute(new Float32Array(turns),4));
    geometry.instanceCount=groups;
    const material=createFlightEffectMaterial({
        uniforms:{flow:{value:new THREE.Vector4()}},transparent:true,depthWrite:false,
        blending:THREE.AdditiveBlending,toneMapped:false,
        vertexShader:`
            attribute vec4 dustPoint,turn;
            uniform vec4 flow;
            varying vec2 uvTrail;
            varying vec3 energy;
            void main(){
                vec4 seed=vec4(mat2(turn.x,turn.y,-turn.y,turn.x)*dustPoint.xy,fract(dustPoint.zw+turn.zw));
                float z=fract(seed.z-flow.x)*196.-32.;
                float dust=seed.w, depth=clamp(z/164.,0.,1.);
                vec2 normal=normalize(seed.xy), across=vec2(-normal.y,normal.x);
                float width=(.12+.26*dust*dust)*(.66+depth);
                float stretch=flow.y*(.33+.67*dust)*(34.-20.*depth);
                float spread=flow.w*(seed.z-.5);
                vec2 xy=seed.xy+width*position.x*across;
                xy+=spread*(normal*28.+across*(16.+position.y*37.));
                vec3 p=vec3(xy,-z-position.y*(width*3.+stretch));
                gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
                uvTrail=position.xy;
                float fade=smoothstep(-30.,6.,z)*(1.-smoothstep(122.,164.,z));
                energy=vec3(fade*flow.z*(.28+1.25*dust*dust),min(1.,stretch),flow.w);
            }`,
        fragmentShader:`
            varying vec2 uvTrail;
            varying vec3 energy;
            void main(){
                float t=uvTrail.y, width=1.-abs(uvTrail.x);
                float tail=1.-t, head=1.-smoothstep(.0,.28,t);
                float light=width*width*tail*(.62+head*1.65)*smoothstep(.0,.085,t);
                float tear=mix(1.,smoothstep(.17,.22,abs(t-.46)),energy.z);
                vec3 tint=mix(vec3(.48,.78,1.3),vec3(1.,.51,.24),energy.y*t*t);
                gl_FragColor=vec4(tint,energy.x*light*tear);
            }`,
    });
    const field=new THREE.Mesh(geometry,material);
    field.name='warp-streaks';
    field.frustumCulled=field.visible=false;
    field.raycast=()=>{};
    return field;
}

export function updateWarpStreaks(field,camera,state,p,age,dt,reduced) {
    const charge=state==='spooling', active=state==='active', broken=state==='interrupt';
    const flow=field.material.uniforms.flow.value;
    field.visible=charge||active||broken||state==='drop';
    if(!field.visible){flow.set(0,0,0,0);return;}
    const jump=active?THREE.MathUtils.smoothstep(age,0,.115):0;
    const flash=active?Math.sin(Math.PI*Math.min(1,age/.38)):0;
    const tear=broken?THREE.MathUtils.smoothstep(1-p,0,.28):0;
    const speed=(charge?.13*p*p:active?.13+.87*jump:broken?p*p*p:p*p)*(field.userData.speed??1);
    const light=charge?THREE.MathUtils.smoothstep(p,.04,.68):active?1:THREE.MathUtils.smoothstep(p,broken?.27:0,.86);
    field.position.copy(camera.position);
    if(charge||active||!flow.z)field.quaternion.copy(camera.quaternion);
    const motion=reduced?.22:1;
    flow.set((flow.x+dt*speed*motion*.79)%1,speed*motion*(1.+.82*flash),
        light*(reduced?.34:1.+.82*flash),tear*motion);
}

// A small world-space refraction and flash. The hull's shared launch/fade
// owns motion. No camera or screen-space trail follows an off-screen ship.
export function jumpRipple(color, depth) {
    const material=new THREE.ShaderMaterial({
        uniforms:{tint:{value:new THREE.Color(color)},phase:{value:0},gain:{value:0},sky:{value:null},hasSky:{value:false},
            sceneDepth:depth ?? {value:null},uNearFar:{value:new THREE.Vector2()}},
        transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
        vertexShader:`
            varying vec2 p, depthFade;
            varying vec3 ray;
            void main(){
                p=position.xy*2.;
                vec4 center=modelViewMatrix[3];
                float size=length(modelMatrix[0].xyz);
                depthFade=vec2(-center.z,size*.25);
                center.xy+=position.xy*size;
                ray=center.xyz*mat3(viewMatrix);
                gl_Position=projectionMatrix*center;
            }`,
        fragmentShader:`
            uniform vec3 tint;
            uniform samplerCube sky;
            uniform bool hasSky;
            uniform float phase, gain;
            uniform sampler2D sceneDepth;
            uniform vec2 uNearFar;
            varying vec2 p, depthFade;
            varying vec3 ray;
            ${FINITE_COLOUR_GLSL}
            ${VIEW_DISTANCE_GLSL}
            void main(){
                float r=length(p), d=r-(.12+.78*phase);
                if(gain<=0. || r>=1.)discard;
                // Soften the last half-radius in front of rock or plating.
                // A surface between the pilot and the flash still blocks it.
                float gap=viewDistance(texelFetch(sceneDepth,ivec2(gl_FragCoord.xy),0).r)-depthFade.x;
                if(gap<=0.)discard;
                float visibility=smoothstep(0.,depthFade.y,gap);
                float lens=1./(1.+700.*d*d);
                float flash=1./(1.+100.*r*r);
                // Short rays inside the same billboard and draw as the ripple.
                float flick=1./(1.+1500.*p.y*p.y);
                vec3 glow=tint*(lens*.38+flash*3.+flick*(1.-phase)*.7);
                if(hasSky){
                    vec3 bent=ray/max(length(ray),.001)+vec3(p*.85,0.)*mat3(viewMatrix)*lens;
                    glow+=textureCube(sky,bent).rgb*lens*2.;
                }
                gl_FragColor=vec4(finiteColour(glow),gain*visibility*(1.-smoothstep(.8,1.,r)));
            }`,
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(),material);
    mesh.onBeforeRender=(_,scene,camera)=>material.uniforms.uNearFar.value.set(camera.near,camera.far);
    mesh.raycast=()=>{};
    return mesh;
}
