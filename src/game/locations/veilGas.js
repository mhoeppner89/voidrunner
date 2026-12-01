import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {radius,eyeRadius,lanes} from './veil.js';

const vertex=`
    varying vec2 tex; varying vec3 local,norm,sight;
    void main(){
        tex=uv;local=position;norm=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);sight=-p.xyz;
        gl_Position=projectionMatrix*p;
    }`;
const varyings='varying vec2 tex; varying vec3 local,norm,sight;';
const finish='#include <colorspace_fragment>\n}';
function translucent(uniforms,fragmentShader,side=T.FrontSide){
    const material=createFlightEffectMaterial({uniforms,vertexShader:vertex,fragmentShader,
        transparent:true,depthWrite:false,side});
    material.forceSinglePass=true;
    return material;
}

// The same painted flow is viewed at three depths. The wide overlap blends
// the panorama's two ends; poles settle into the surrounding gas colour.
const paintShader=`
    uniform sampler2D paint;
    vec3 painted(vec2 uv){
        float u=fract(uv.x);
        vec3 c=texture2D(paint,vec2(.09+.91*u,uv.y)).rgb;
        if(u>.90)c=mix(c,texture2D(paint,vec2((u-.90)*.90,uv.y)).rgb,smoothstep(.90,1.,u));
        return mix(vec3(.016,.017,.041),c,smoothstep(.0,.11,min(uv.y,1.-uv.y)));
    }`;
function paintedShell(root,geometry,uniforms,fragment,order){
    const mat=translucent(uniforms,varyings+paintShader+fragment+finish);
    const mesh=new T.Mesh(geometry,mat);
    mesh.renderOrder=order;root.add(mesh);return mesh;
}

// A repeating 32³ scalar field keeps the dust round when seen end-on and
// continuous when the camera crosses a lane. Filtering is done by the GPU.
function smokeTexture(){
    const n=32,data=new Uint8Array(n*n*n);
    for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const a=x*2*Math.PI/n,b=y*2*Math.PI/n,c=z*2*Math.PI/n;
        const warp=.82*Math.sin(b+c)+.53*Math.cos(a*2-c);
        const fold=Math.sin(a*2+Math.cos(b-c)+warp)*.29+Math.cos(b*2+c+warp)*.23
            +Math.sin(c*3+.9*Math.sin(a+b))*.16+Math.sin(4*a-3*b+2*c+2*warp)*.12
            +Math.cos(6*c+2*b-4*a+2.6*warp)*.08+Math.sin(7*a+4*b-3*c+warp)*.05;
        data[(z*n+y)*n+x]=128+125*fold;
    }
    const texture=new T.Data3DTexture(data,n,n,n);
    texture.format=T.RedFormat;texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping;
    texture.magFilter=texture.minFilter=T.LinearFilter;texture.unpackAlignment=1;texture.needsUpdate=true;
    return texture;
}
function makeDust(root,texture,flashPosition,flash){
    return lanes.map((lane,index)=>{
        const localEye={value:new T.Vector3()},light={value:new T.Vector3(index?.7:-.6,.65,.3).normalize()};
        const mat=translucent({smoke:{value:texture},eye:localEye,lit:light,seed:{value:index*1.73},flashPosition,flash,
            size:{value:new T.Vector3(lane.rx,lane.ry,lane.rz)},origin:{value:new T.Vector3(lane.x,lane.y,lane.z)}},
        varyings+`
        uniform highp sampler3D smoke;
        uniform vec3 eye,lit,size,origin,flashPosition;
        uniform float seed,flash;
        void main(){
            vec3 ray=normalize(local*1.62-eye);
            float along=max(0.,-dot(eye,ray));
            vec3 q=eye+along*ray;
            float radius=length(q);
            // Integrate a front fold and a deeper cavity on the actual chord.
            // Their separation changes continuously as the observer crosses it.
            float axis=-dot(eye,ray);
            vec3 perpendicular=eye+ray*axis;
            float halfChord=sqrt(max(0.,1.45-dot(perpendicular,perpendicular)));
            float nearT=max(0.,axis-halfChord),farT=max(0.,axis+halfChord);
            vec3 front=eye+ray*mix(nearT,farT,.22);
            vec3 back=eye+ray*mix(nearT,farT,.79);
            // The projected column carries a cool shadow, a second lit fold
            // and backscatter at its broken edge, all in lane coordinates.
            vec3 scale=vec3(.37,.45,.86),offset=vec3(seed,.23,.6);
            vec3 uvw=front*scale+offset;
            float plume=texture(smoke,uvw).r;
            float fold=texture(smoke,back*scale*2.35+offset+plume*.27).r;
            float grain=texture(smoke,uvw*5.2+fold*.21).r;
            float edge=1.09+.62*(plume-.5)+.28*(fold-.5)+.115*(grain-.5);
            float column=edge-radius;
            float density=smoothstep(-.21,.22,column);
            float lip=exp(-19.*abs(column-.025))*(.30+.7*fold);
            float facing=.48+.52*dot(normalize(front+.001),lit);
            float ridge=pow(clamp(.5+2.8*(plume-.5)+1.4*(fold-.5),0.,1.),2.);
            vec3 shadow=mix(vec3(.004,.008,.017),vec3(.088,.11,.14),ridge*(.32+.68*facing));
            shadow+=mix(vec3(.10,.24,.25),vec3(.29,.15,.20),smoothstep(.2,.8,fold))*lip*(.5+.7*facing);
            float filigree=smoothstep(.42,.73,grain)*smoothstep(.41,.70,plume);
            shadow+=vec3(.046,.070,.075)*filigree*(.3+.7*facing);
            float litGas=max(0.,1.-length(origin+front*size-flashPosition)/650.);
            gl_FragColor=vec4(shadow+vec3(.19,.43,.65)*flash*litGas*litGas,clamp(density*(1.-exp(-(farT-nearT)*(.68+1.55*fold)))+.18*lip,0.,.97));
        `+finish);
        // Keep the density texture reachable by the renderer's disposal pass.
        if(index===0)mat.map=texture;
        const mesh=new T.Mesh(new T.SphereGeometry(1,32,20),mat);
        mesh.scale.set(lane.rx*1.62,lane.ry*1.62,lane.rz*1.62);
        mesh.position.set(lane.x,lane.y,lane.z);root.add(mesh);
        return {lane,localEye,mesh};
    });
}

export function createVeilGas(root,phone){
    const loader=new T.TextureLoader();
    let loaded;
    const ready=new Promise(resolve=>{loaded=resolve;});
    const atlas=loader.load(new URL('../../../assets/textures/locations/veil-gas.webp',import.meta.url).href,loaded,undefined,()=>loaded(null));
    atlas.colorSpace=T.SRGBColorSpace;
    const paint={value:atlas},eyeClear={value:0},outside={value:0},flash={value:0},flashPosition={value:new T.Vector3()};
    const wallGlow={value:.3};
    const outer=paintedShell(root,new T.SphereGeometry(radius,56,30),{paint,eyeClear,outside},`
        uniform float eyeClear,outside;
        void main(){
            vec3 c=painted(tex+vec2(-.35,0.));
            float depth=smoothstep(.012,.22,dot(c,vec3(.25,.55,.20)));
            float alpha=mix(.88+.115*depth,.095+.49*depth,eyeClear);
            float limb=abs(dot(normalize(norm),normalize(sight)));
            alpha*=mix(1.,smoothstep(.02,.77,limb+.26*(depth-.45)),outside);
            gl_FragColor=vec4(c*.81+vec3(.006,.009,.017),alpha);
        `,-4);
    outer.material.map=atlas;
    const wallGeo=new T.SphereGeometry(1,52,30),verts=wallGeo.attributes.position;
    for(let i=0;i<verts.count;i++){
        const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i);
        const distance=eyeRadius+50+18*Math.sin(x*5+y*3)*Math.cos(3*z-y);
        verts.setXYZ(i,x*distance,y*distance,z*distance);
    }
    const wall=paintedShell(root,wallGeo,{paint,wallGlow,flash,flashPosition},`
        uniform vec3 flashPosition; uniform float wallGlow,flash;
        void main(){
            vec3 n=normalize(local);
            vec3 c=painted(tex+vec2(.14,-.035));
            float density=smoothstep(.028,.28,dot(c,vec3(.26,.55,.19)));
            float bank=1.-smoothstep(.22,.80,abs(n.y+.35*n.z+.24*sin(4.*n.x)));
            float beacon=pow(max(0.,dot(n,normalize(vec3(.4,.1,.8)))),13.)*wallGlow;
            float litGas=max(0.,1.-length(local-flashPosition)/600.);
            vec3 col=c*1.15+vec3(.03,.049,.069)+vec3(.25,.14,.045)*beacon+vec3(.12,.28,.46)*flash*litGas;
            gl_FragColor=vec4(col,bank*(.028+.52*density));
        `,-2);
    // A ribbon of painted vapour in each quadrant. These are local,
    // individually bounded cards with open sight lines between them.
    const banks=[];
    for(const [x,y,z,angle,tilt,width,height,u,v] of [
        [-550,175,-680,.5,-.21,1000,335,.31,.48],[645,120,360,-.85,.35,930,320,.71,.40],
        [-315,-250,510,.72,-.3,800,285,.49,.59],[360,280,-660,-.6,.22,910,300,.81,.62],
        [-1050,25,130,1.2,.37,920,300,.21,.53],[65,-310,-660,-.1,-.28,680,255,.62,.56]
    ].slice(0,phone?4:6)){
        const fade={value:1};
        const mat=translucent({paint,fade,patch:{value:new T.Vector2(u,v)},flash,glow:{value:0}},varyings+`
            uniform sampler2D paint;uniform vec2 patch;uniform float fade,flash,glow;
            void main(){
                vec2 p=tex*2.-1.;vec3 c=texture2D(paint,patch+p*vec2(.18,.16)).rgb;
                float plume=dot(c,vec3(.24,.56,.20));
                float strand=p.y-.25*sin(3.1*p.x)-.24*p.x;
                float edge=1.-smoothstep(.20,1.,abs(strand)+.64*p.x*p.x);
                float alpha=edge*fade*smoothstep(.008,.22,plume)*.50;
                gl_FragColor=vec4(c*1.21+vec3(.023,.037,.048)+vec3(.14,.37,.57)*flash*glow,alpha);
            `+finish,T.DoubleSide);
        const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);mesh.position.set(x,y,z);
        mesh.rotation.set(.16,angle,tilt,'YXZ');root.add(mesh);banks.push(mesh);
    }
    const dust=makeDust(root,smokeTexture(),flashPosition,flash);
    return {ready,update(p,r,glow,lightPos,lightAmount){
        outside.value=r>radius?1:0;eyeClear.value=1-T.MathUtils.smoothstep(r,eyeRadius-8,eyeRadius+95);
        outer.material.side=r<radius?T.BackSide:T.FrontSide;
        wall.material.side=T.DoubleSide;wallGlow.value=glow;
        flash.value=lightAmount;flashPosition.value.copy(lightPos);
        for(const mesh of banks){
            mesh.material.uniforms.fade.value=T.MathUtils.smoothstep(p.distanceTo(mesh.position),32,190);
            mesh.material.uniforms.glow.value=Math.max(0,1-lightPos.distanceTo(mesh.position)/920);
        }
        for(const {lane,localEye,mesh} of dust){
            localEye.value.set((p.x-lane.x)/lane.rx,(p.y-lane.y)/lane.ry,(p.z-lane.z)/lane.rz);
            mesh.material.side=localEye.value.lengthSq()<1.62**2?T.BackSide:T.FrontSide;
        }
    }};
}
