// Steam, stack smoke and flare fire over a port. Each plume is a short column
// of soft puffs that rise, spread and thin on the graphics card. A puff is
// invisible at both ends of its life, so no column ever visibly restarts.
import * as THREE from 'three';
import {NOISE_GLSL,CURVE} from './descentScenery.js';

const PUFFS=14;
export class DescentPlumes{
    constructor(shared){
        // Premultiplied: steam covers what is behind it, fire only adds light.
        this.material=new THREE.ShaderMaterial({uniforms:shared,transparent:true,depthWrite:false,premultipliedAlpha:true,toneMapped:false,fog:false,
            blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
            vertexShader:`
            attribute vec3 at,wind;attribute vec4 life,tint;uniform vec3 uShip,uSun,uRayleigh,uDust,uAir;uniform float uTime;
            varying vec2 vLane;varying vec4 vTint;varying vec3 vSeed;varying float vClear;
            float filmDepth(float z){return z<60.?z:60.*(1.+.13*log(z/60.));}
            void main(){
                // life: phase, puffs a second, first and last radius.
                float age=fract(life.x+uTime*life.y);
                vec3 p=at+wind*age*vec3(age,1.,age)-uShip,q=p-cameraPosition;
                p.y-=.5*${CURVE.toFixed(8)}*dot(q.xz,q.xz);
                float size=mix(life.z,life.w,sqrt(age));
                vTint=vec4(tint.rgb,smoothstep(0.,.10,age)*pow(1.-age,1.35));vSeed=vec3(life.x*7.13,age*.35,tint.w);
                float thick=exp(-max(0.,uShip.y+cameraPosition.y+q.y*.5)/uAir.x)*mix(.22,1.,smoothstep(15.,260.,length(q)));
                vClear=exp(-dot(uRayleigh+uDust*.55,vec3(.33))*length(q)*thick*.75);
                vLane=position.xy;
                vec4 view=viewMatrix*vec4(p,1.);view.xy+=position.xy*size;gl_Position=projectionMatrix*view;
                float z=filmDepth(max(.2,-view.z));gl_Position.z=(projectionMatrix[3][2]/z-projectionMatrix[2][2])*gl_Position.w;
            }`,fragmentShader:`
            precision highp float;varying vec2 vLane;varying vec4 vTint;varying vec3 vSeed;varying float vClear;
            uniform vec3 uGroundSun,uGroundSky,uSun;${NOISE_GLSL}
            void main(){
                float r=length(vLane);if(r>1.)discard;
                float curl=grain(vLane*.055+vSeed.xy,0.)*.62+grain(vLane*.17-vSeed.yx,0.)*.38;
                float body=smoothstep(.0,.42,(1.-r)*(.55+curl)-.16)*vTint.a;
                if(body<.004)discard;
                if(vSeed.z>.5){
                    // Burning gas: white at the tip of the stack, then deep orange.
                    float heat=1.-vSeed.y/.35;
                    gl_FragColor=vec4(mix(vTint.rgb,vec3(1.,.82,.48),heat*heat)*body*(.35+2.1*heat*heat)*vClear,0.);
                    return;
                }
                vec3 star=mat3(viewMatrix)*uSun;
                float lit=clamp(.46+.5*dot(vec3(vLane,sqrt(max(0.,1.-r*r))),star)+(curl-.5)*.7,0.,1.);
                float alpha=body*.62*vClear;
                gl_FragColor=vec4(vTint.rgb*(uGroundSun*.34*floor(lit*5.+.5)/5.+uGroundSky*.8)*alpha,alpha);
            }`});
    }
    configure(plumes){
        this.clear();if(!plumes.length)return null;
        const n=plumes.length*PUFFS,at=new Float32Array(n*3),wind=new Float32Array(n*3),life=new Float32Array(n*4),tint=new Float32Array(n*4),c=new THREE.Color();
        plumes.forEach(({at:p,rise=14,drift=[0,0],rate=.16,size=[.7,4],colour=0xffffff,fire=false},k)=>{
            c.setHex(colour);
            for(let i=0;i<PUFFS;i++){
                const j=k*PUFFS+i;
                at.set(p,j*3);wind.set([drift[0],rise,drift[1]],j*3);
                life.set([(i/PUFFS+k*.37)%1,rate,...size],j*4);tint.set([c.r,c.g,c.b,fire?1:0],j*4);
            }
        });
        const g=new THREE.InstancedBufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
        for(const [name,data,size] of [['at',at,3],['wind',wind,3],['life',life,4],['tint',tint,4]])g.setAttribute(name,new THREE.InstancedBufferAttribute(data,size));
        g.instanceCount=n;this.mesh=new THREE.Mesh(g,this.material);this.mesh.name='Descent port plumes';
        this.mesh.renderOrder=3;this.mesh.frustumCulled=false;return this.mesh;
    }
    clear(){if(!this.mesh)return;this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh=undefined;}
    dispose(){this.clear();this.material.dispose();}
}
