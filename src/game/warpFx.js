import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {FINITE_COLOUR_GLSL} from './pixelResolve.js';

// Bend the coordinates of the existing HDR resolve, including depth, edge ink
// and bloom. The mesh interpolates the ray map. No extra scene or colour copy.
export function createWarpLens() {
    return {
        // Concentrate rings at the critical radius instead of processing
        // small triangles in the quiet corners of the viewport.
        grid:new THREE.RingGeometry(0,1,80,30),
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
                    :rimRadius+(.44+1.6*max(0.,2.*k-1.))*(2.*k-1.);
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

// A small world-space refraction and flash. The hull's shared launch/fade
// owns motion. No camera or screen-space trail follows an off-screen ship.
export function jumpRipple(color) {
    const material=createFlightEffectMaterial({
        uniforms:{tint:{value:new THREE.Color(color)},phase:{value:0},gain:{value:0},sky:{value:null},hasSky:{value:false}},
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
        vertexShader:`
            varying vec2 p;
            varying vec3 ray;
            void main(){
                p=position.xy*2.;
                vec4 center=modelViewMatrix[3];
                float size=length(modelMatrix[0].xyz);
                center.xy+=position.xy*size;
                ray=center.xyz*mat3(viewMatrix);
                gl_Position=projectionMatrix*center;
            }`,
        fragmentShader:`
            uniform vec3 tint;
            uniform samplerCube sky;
            uniform bool hasSky;
            uniform float phase, gain;
            varying vec2 p;
            varying vec3 ray;
            ${FINITE_COLOUR_GLSL}
            void main(){
                float r=length(p), d=r-(.12+.78*phase);
                float lens=1./(1.+700.*d*d);
                float flash=1./(1.+100.*r*r);
                vec3 glow=tint*(lens*.38+flash*3.);
                if(hasSky){
                    vec3 bent=ray/max(length(ray),.001)+vec3(p*.85,0.)*mat3(viewMatrix)*lens;
                    glow+=textureCube(sky,bent).rgb*lens*2.;
                }
                gl_FragColor=vec4(finiteColour(glow),gain*(1.-smoothstep(.8,1.,r)));
            }`,
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(),material);
    mesh.raycast=()=>{};
    return mesh;
}
