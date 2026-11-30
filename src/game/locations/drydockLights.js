import * as T from 'three';
import {lampsAt,beamLength,beamSlope,beamAcross,beamDown} from './drydockLayout.js';

function glints(list){
    const geometry=new T.BufferGeometry(),positions=[],colors=[],sizes=[];
    const c=new T.Color();
    for(const p of list){
        positions.push(p.x,p.y,p.z);c.setHex(p.color);colors.push(c.r,c.g,c.b);sizes.push(p.scale);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('lampSize',new T.Float32BufferAttribute(sizes,1));
    return new T.Points(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
        vertexShader:`attribute float lampSize; varying vec3 tint;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
            gl_PointSize=clamp(1250.*lampSize/max(1.,-p.z),2.,42.);tint=color;}`,
        fragmentShader:`varying vec3 tint; void main(){float r=length(gl_PointCoord-.5)*2.;
            float a=exp(-r*r*5.)*(1.-smoothstep(.75,1.,r));
            gl_FragColor=vec4(mix(tint,vec3(1.),.85*exp(-r*r*62.)),a);
            #include <colorspace_fragment>
        }`}));
}

function sodiumCones(phone){
    const geo=new T.ConeGeometry(beamLength*beamSlope,beamLength,phone?12:24);
    geo.translate(0,-beamLength/2,0);
    // Integrate density along the ray up to its exit from the finite cone.
    // Back faces cover eyes inside the volume as well as exterior views.
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
        vertexShader:`varying vec3 eye;varying vec3 surface;
        void main(){mat4 mv=modelViewMatrix*instanceMatrix;surface=position;
            eye=transpose(mat3(mv))*(-mv[3].xyz);gl_Position=projectionMatrix*mv*vec4(position,1.);}`,
        fragmentShader:`varying vec3 eye;varying vec3 surface;
        void main(){
            vec3 dir=normalize(surface-eye);
            float run=min(distance(surface,eye),${beamLength.toFixed(1)}*1.12);
            float glow=0.;
            for(int i=0;i<8;i++){
                vec3 p=surface-dir*run*(float(i)+.5)/8.;
                float along=-p.y/${beamLength.toFixed(1)};
                float radius=max(1.,-p.y*${beamSlope.toFixed(2)});
                float core=1.-smoothstep(.05,1.,length(p.xz)/radius);
                glow+=core*smoothstep(0.,.04,along)*(1.-smoothstep(.2,1.,along));
            }
            gl_FragColor=vec4(1.,.52,.17,min(.48,glow*run*.00063));
            #include <colorspace_fragment>
        }`});
    const mesh=new T.InstancedMesh(geo,mat,lampsAt.length*2);
    const pose=new T.Object3D(),axis=new T.Vector3(),down=new T.Vector3(0,-1,0);
    let i=0;
    for(const z of lampsAt)for(const side of [-1,1]){
        pose.position.set(side*315,249,z);
        pose.quaternion.setFromUnitVectors(down,axis.set(-side*beamAcross,-beamDown,0));pose.updateMatrix();
        mesh.setMatrixAt(i++,pose.matrix);
    }
    mesh.raycast=()=>{};return mesh;
}

function welders(phone){
    const geo=new T.BufferGeometry(),p=[],v=[],seeds=[],lines=phone?8:16;
    for(let station=0;station<4;station++)for(let j=0;j<lines;j++){
        const x=station%2?-(station===3?149:163):164,z=-150+station*232;
        const angle=j*2.39996+station, speed=5+(j*7%13);
        for(let tip=0;tip<=1;tip++){
            p.push(x,39+station%2*4,z);
            v.push(Math.cos(angle)*speed,4+j%8,Math.sin(angle)*speed);
            seeds.push(j/lines,tip,station);
        }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('flight',new T.Float32BufferAttribute(v,3));
    geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));geo.computeBoundingSphere();geo.boundingSphere.radius+=25;
    const mat=new T.ShaderMaterial({uniforms:{clock:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`attribute vec3 flight;attribute vec3 seed;uniform float clock;varying float heat;
        void main(){float age=fract(clock*1.1+seed.x+seed.z*.23);
        float t=max(0.,age-seed.y*.12);vec3 p=position+flight*t;p.y-=7.*t*t;
        heat=(1.-age)*smoothstep(-.4,.4,sin(clock*7.1+seed.z)*.6+sin(clock*18.+seed.z*3.1)*.4);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader:`varying float heat;void main(){gl_FragColor=vec4(mix(vec3(1.,.31,.05),vec3(.67,.89,1.),heat),heat);
        #include <colorspace_fragment>
        }`});
    return new T.LineSegments(geo,mat);
}

export function addYardLights(root,cranes,lamps,phone){
    const sparks=welders(phone);
    root.add(sodiumCones(phone),glints(lamps),sparks);
    const beacons=cranes.map((crane,i)=>{
        const pivot=new T.Group();pivot.position.set(i?92:-92,276,i?375:-390);crane.add(pivot);
        const lens=new T.Mesh(new T.CylinderGeometry(3,4,6,8),new T.MeshBasicMaterial({color:0xff9a27}));
        const reflector=new T.Mesh(new T.BoxGeometry(6.5,6.6,3),new T.MeshLambertMaterial({color:0x493423}));
        reflector.position.z=-1.65;pivot.add(lens,reflector,glints([{x:0,y:0,z:3.2,color:0xff901c,scale:12}]));
        // A rotating pair of short amber fans makes the warning legible from a distance.
        const fan=new T.Mesh(new T.ConeGeometry(7,48,8,1,true),new T.MeshBasicMaterial({color:0xffa326,
            transparent:true,opacity:.13,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
        fan.rotation.x=-Math.PI/2;fan.position.z=24;pivot.add(fan);
        return pivot;
    });
    return {beacons,animate(time){sparks.material.uniforms.clock.value=time;}};
}
