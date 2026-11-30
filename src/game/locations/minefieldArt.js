import * as T from 'three';
import {anchors,mines,driftStart} from './minefieldLayout.js';
import {makeCasingPaint,surfaceBatch} from './minefieldPaint.js';
import {dressWardline} from './minefieldWrecks.js';
import {createMineSignals} from './minefieldSignals.js';

function casing(phone){
    const skin=surfaceBatch(),segments=phone?10:16;
    skin.add(new T.SphereGeometry(8,segments,phone?6:10),0xffffff);
    const metal=(geo,color)=>skin.add(geo,color,'metal');
    for(const y of [-1.25,1.25]){
        metal(new T.CylinderGeometry(8.06,8.06,.28,segments).translate(0,y,0),0x6b7064);
    }
    const up=new T.Vector3(0,1,0),dir=new T.Vector3(),rot=new T.Quaternion();
    const spikes=[[1,.22,.12],[-1,.12,-.14],[.12,.05,-1],[-.15,.85,.4],[.12,-.84,.5],[.12,-.8,-.52]];
    for(const axis of spikes){
        dir.fromArray(axis).normalize();rot.setFromUnitVectors(up,dir);
        metal(new T.CylinderGeometry(1.05,2,1.3,6).translate(0,7.8,0).applyQuaternion(rot),0x787462);
        metal(new T.ConeGeometry(1.12,6,phone?3:5).translate(0,10.9,0).applyQuaternion(rot),0x98998a);
    }
    // Panel-facing lens socket, top marker socket and crimped cable lug.
    metal(new T.CylinderGeometry(2.2,2.7,1.6,8).rotateX(Math.PI/2).translate(0,0,7.85),0x252f35);
    metal(new T.CylinderGeometry(2.65,3.55,1.1,8).translate(0,7.7,0),0x8a7858);
    metal(new T.CylinderGeometry(1.4,1.05,2.3,6).translate(0,-8.2,0),0x595c53);
    return skin.geometry();
}

// A casing covers only a few pixels in the far belt. Keep the same wrap,
// outline and live lamp there; reserve fittings and bevels for a close pass.
function distantCasing(){
    const skin=surfaceBatch();
    skin.add(new T.SphereGeometry(8,8,4),0xffffff);
    const up=new T.Vector3(0,1,0),v=new T.Vector3(),q=new T.Quaternion();
    for(const axis of [[1,.22,.12],[-1,.12,-.14],[.12,.05,-1],[-.15,.85,.4],[.12,-.84,.5],[.12,-.8,-.52]]){
        v.fromArray(axis).normalize();q.setFromUnitVectors(up,v);
        skin.add(new T.ConeGeometry(1.25,7,3,1,true).translate(0,10,0).applyQuaternion(q),0x8e958b,'metal');
    }
    return skin.geometry();
}

function cables(group){
    const wire=new T.InstancedMesh(new T.CylinderGeometry(.18,.18,1,3,1,true),
        new T.MeshBasicMaterial({color:0x545851}),driftStart);
    const buoy=new T.InstancedMesh(new T.CylinderGeometry(2.9,4.5,6.5,6),
        new T.MeshStandardMaterial({color:0x454c46,roughness:.92}),anchors.length);
    const pose=new T.Object3D(),a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0);
    const frames=new Float32Array(driftStart*16);
    for(const [j,g] of anchors.entries()){
        b.fromArray(g.position);pose.position.copy(b);pose.quaternion.identity();pose.scale.setScalar(1);
        pose.updateMatrix();buoy.setMatrixAt(j,pose.matrix);
        for(let i=g.first;i<g.first+g.count;i++){
            a.fromArray(mines[i]);a.y-=8;
            pose.position.copy(a).lerp(b,.5);a.sub(b);pose.scale.set(1,a.length(),1);
            pose.quaternion.setFromUnitVectors(up,a.normalize());pose.updateMatrix();
            pose.matrix.toArray(frames,i*16);wire.setMatrixAt(i,pose.matrix);
        }
    }
    group.add(wire,buoy);
    const zero=new T.Matrix4().makeScale(0,0,0);
    return (i,spent)=>{
        if(i>=driftStart)return;
        wire.setMatrixAt(i,spent?zero:pose.matrix.fromArray(frames,i*16));wire.instanceMatrix.needsUpdate=true;
    };
}

export function createMinefieldArt(group,phone){
    const transform=new T.Object3D(),clock={value:0},map=makeCasingPaint();
    const paint=new T.MeshStandardMaterial({map,vertexColors:true,metalness:.22,roughness:.8});
    paint.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float wardSide;\n'+shader.vertexShader.replace('#include <uv_vertex>',
            '#include <uv_vertex>\nvMapUv.x=.5*(vMapUv.x+wardSide);');
    };
    const body=new T.InstancedMesh(distantCasing(),paint,mines.length);
    const detail=new T.InstancedMesh(casing(phone),paint,mines.length);
    for(const mesh of [body,detail]){
        const side=new Float32Array(mines.length);
        for(let i=0;i<side.length;i++)side[i]=i%2;
        mesh.geometry.setAttribute('wardSide',new T.InstancedBufferAttribute(side,1));
        mesh.boundingSphere=new T.Sphere(new T.Vector3(),2650);
    }
    const detailSide=detail.geometry.attributes.wardSide;
    const slot=new Int16Array(mines.length).fill(-1),poses=new Float32Array(mines.length*16);
    const zero=new T.Matrix4().makeScale(0,0,0),matrix=new T.Matrix4(),lastEye=new T.Vector3(Infinity,0,0);
    detail.count=0;let lodAt=-Infinity;
    const glow=new T.MeshBasicMaterial({color:0xffffff});
    glow.onBeforeCompile=shader=>{
        shader.uniforms.wardTime=clock;
        shader.vertexShader='attribute float wardRate; varying float wardPulse; varying float lensFacet; uniform float wardTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nlensFacet=abs(dot(normal,normalize(vec3(-.2,.8,.55))));wardPulse=smoothstep(-.05,.72,sin(wardTime*wardRate+float(gl_InstanceID)*.9));');
        shader.fragmentShader='varying float wardPulse; varying float lensFacet;\n'+shader.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(.21,.006,.003),vec3(2.9,.095,.025),wardPulse)*(.68+.74*lensFacet)+vec3(.11,.04,.021)*pow(lensFacet,6.);');
    };
    const lenses=surfaceBatch();
    lenses.add(new T.OctahedronGeometry(1).scale(2.45,1.65,2.45).translate(0,8.45,0),0xffffff);
    lenses.add(new T.OctahedronGeometry(1).scale(1.65,1.65,.8).translate(0,0,8.7),0xffffff);
    const cap=lenses.geometry(),rates=new T.InstancedBufferAttribute(new Float32Array(mines.length).fill(2.7),1);
    cap.setAttribute('wardRate',rates);
    const lamps=new T.InstancedMesh(cap,glow,mines.length);
    const setCable=cables(group),signals=createMineSignals(group,clock),hidden=new Uint8Array(mines.length);
    function setMine(i,spent,armed,x=mines[i][0],y=mines[i][1],z=mines[i][2],fuseEnd=0,duration=1.85){
        transform.position.set(x,y,z);transform.scale.setScalar(spent?0:1);
        transform.rotation.set(.13*Math.sin(i),i*1.7,.15*Math.cos(i));
        transform.updateMatrix();
        transform.matrix.toArray(poses,i*16);
        if(slot[i]>=0){detail.setMatrixAt(slot[i],transform.matrix);detail.instanceMatrix.needsUpdate=true;}
        else body.setMatrixAt(i,transform.matrix);
        lamps.setMatrixAt(i,transform.matrix);
        body.instanceMatrix.needsUpdate=lamps.instanceMatrix.needsUpdate=true;
        const rate=armed?21:Math.fround(2.7);
        if(rates.getX(i)!==rate){rates.setX(i,rate);rates.needsUpdate=true;}
        if(Boolean(hidden[i])!==spent){hidden[i]=spent?1:0;setCable(i,spent);}
        signals.arm(i,armed&&!spent,x,y,z,fuseEnd,duration);
    }
    for(let i=0;i<mines.length;i++)setMine(i,false,false);
    group.add(body,detail,lamps);
    dressWardline(group,clock,phone);
    function update(now,eye){
        signals.update(now);
        const moved=lastEye.distanceToSquared(eye);
        if(moved>24**2||now<lodAt||now-lodAt>.5){
            const x=eye.x-group.position.x,y=eye.y-group.position.y,z=eye.z-group.position.z;
            detail.count=0;
            for(let i=0;i<mines.length;i++){
                const base=i*16,dx=poses[base+12]-x,dy=poses[base+13]-y,dz=poses[base+14]-z;
                const near=!hidden[i]&&dx*dx+dy*dy+dz*dz<(phone?175:320)**2;
                if(near){
                    if(slot[i]<0)body.setMatrixAt(i,zero);
                    slot[i]=detail.count++;detail.setMatrixAt(slot[i],matrix.fromArray(poses,base));detailSide.setX(slot[i],i%2);
                }else if(slot[i]>=0){
                    slot[i]=-1;body.setMatrixAt(i,matrix.fromArray(poses,base));
                }
            }
            detailSide.needsUpdate=detail.instanceMatrix.needsUpdate=body.instanceMatrix.needsUpdate=true;
            lastEye.copy(eye);lodAt=now;
        }
    }
    return {setMine,blast:signals.blast,reset:signals.reset,update};
}
