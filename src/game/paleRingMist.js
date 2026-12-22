import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';

// Integrate the nearby dust along view rays. Each vertex samples the vertical
// density and broad radial bands at five distances. Interpolate across small
// angular cells instead of marching rays for every screen pixel.
export function paleRingMist(uniforms,touchDevice) {
    const geometry=new THREE.SphereGeometry(6000,touchDevice?36:64,touchDevice?26:36);
    const point=new THREE.Vector3(),position=geometry.attributes.position;
    for(let i=0;i<position.count;i++) {
        point.fromBufferAttribute(position,i).normalize();
        const y=Math.sign(point.y)*point.y*point.y;
        const horizontal=Math.hypot(point.x,point.z);
        const scale=horizontal?Math.sqrt(Math.max(0,1-y*y))/horizontal:0;
        position.setXYZ(i,6000*point.x*scale,6000*y,6000*point.z*scale);
    }
    const material=createFlightEffectMaterial({
        uniforms,side:THREE.BackSide,transparent:true,depthWrite:false,
        vertexShader:`
            uniform sampler2D bands;uniform vec2 limits;uniform vec3 sun,eye;
            uniform float nearMix,tilt,hostRadius,shadowWidth;uniform vec3 mistTint,scatterTint;
            varying vec4 mist;
            float density(vec3 p) {
                float radius=(length(p.xz)-limits.x)/(limits.y-limits.x);
                float band=texture2D(bands,vec2(clamp(radius,0.,1.),.5)).g;
                float plume=.86+.14*sin(p.z*.00078+sin(p.x*.00089));
                float plane=tilt*p.z*sign(.5-radius);
                float h=(p.y-plane)/(124.+76.*band);
                return band*plume*exp(-h*h);
            }
            void main(){
                vec3 ray=normalize(position);
                float tau=.065*density(eye+ray*270.)+.13*density(eye+ray*820.)
                    +.21*density(eye+ray*1640.)+.36*density(eye+ray*2980.)+.54*density(eye+ray*5000.);
                float forward=pow(max(0.,dot(ray,sun)),6.);
                vec3 colour=mix(mistTint,scatterTint,forward);
                float along=dot(eye,sun);
                if(along<0.)colour*=mix(.24,1.,smoothstep(1.-shadowWidth,1.+shadowWidth,length(eye-along*sun)/hostRadius));
                mist=vec4(colour,nearMix*(1.-exp(-tau*1.83)));
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`varying vec4 mist;void main(){gl_FragColor=mist;}`,
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.renderOrder=-1;mesh.frustumCulled=false;
    return mesh;
}
