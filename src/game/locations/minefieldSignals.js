import * as T from 'three';
import {createShockRing} from '../impactFx.js';
import {surfaceBatch} from './minefieldPaint.js';
import {mines,blastRadius} from './minefieldLayout.js';

export function createMineSignals(group,clock){
    const hoops=surfaceBatch();
    // Two tilted arcs make the radius visible even when the pilot is already
    // inside it. The gaps leave room to read a pursuing ship through the cue.
    for(const [inner,outer,color] of [[.958,.971,0x762f35],[.971,.985,0xfa6e65],[.985,.99,0xffc7a6],[.99,1,0x84323a]]){
        hoops.add(new T.RingGeometry(inner,outer,72).rotateX(.96),color);
    }
    for(let i=0;i<4;i++){
        hoops.add(new T.RingGeometry(.988,1,14,1,i*Math.PI/2,.99).rotateY(1.02).rotateZ(.47),0xff8b72);
    }
    const rings=new T.InstancedMesh(hoops.geometry(),new T.MeshBasicMaterial({vertexColors:true,
        side:T.DoubleSide,transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false}),mines.length);
    rings.count=0;rings.frustumCulled=false;rings.visible=false;rings.renderOrder=1;group.add(rings);
    const ids=new Int16Array(mines.length),slots=new Int16Array(mines.length).fill(-1);
    const positions=new Float32Array(mines.length*3),ends=new Float64Array(mines.length),durations=new Float32Array(mines.length);
    const pose=new T.Object3D(),color=new T.Color(),waves=[];
    let next=0;
    function arm(id,active,x,y,z,end,duration){
        let slot=slots[id];
        if(!active){
            if(slot<0)return;
            const last=ids[--rings.count];ids[slot]=last;slots[last]=slot;slots[id]=-1;
            rings.visible=rings.count>0;return;
        }
        if(slot<0){slot=slots[id]=rings.count++;ids[slot]=id;rings.visible=true;}
        positions[id*3]=x;positions[id*3+1]=y;positions[id*3+2]=z;
        ends[id]=end;durations[id]=duration;
    }
    function blast(x,y,z,now,radius){
        let wave=waves[next];
        if(!wave){
            wave=createShockRing({radius,life:.52,thickness:.042,hex:0xffbb87,opacity:.72});
            waves[next]=wave;group.add(wave.object);
        }
        next=(next+1)%12;
        wave.object.position.set(x,y,z);
        wave.started=now;wave.object.visible=true;wave.object.material.uniforms.time.value=0;
    }
    function update(now){
        clock.value=now;
        for(let i=0;i<rings.count;i++){
            const id=ids[i],t=1-T.MathUtils.clamp((ends[id]-now)/durations[id],0,1);
            const size=10+(blastRadius-10)*t;
            pose.position.fromArray(positions,id*3);pose.scale.setScalar(size);
            pose.rotation.y=id*.91;pose.updateMatrix();rings.setMatrixAt(i,pose.matrix);
            rings.setColorAt(i,color.setScalar(.52+.48*Math.sin(t*21)**2));
        }
        if(rings.count){rings.instanceMatrix.needsUpdate=true;rings.instanceColor.needsUpdate=true;}
        for(const wave of waves){
            const age=now-wave.started;
            wave.object.visible=age>=0&&age<wave.life;
            if(wave.object.visible)wave.object.material.uniforms.time.value=age;
        }
    }
    function reset(){
        rings.count=0;rings.visible=false;slots.fill(-1);
        for(const wave of waves){wave.started=-Infinity;wave.object.visible=false;}
    }
    return {arm,blast,update,reset};
}
