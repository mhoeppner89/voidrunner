import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,PerspectiveCamera,Scene,Triangle,Vector3} from 'three';
import {Look} from '../../src/game/opusHelixKit.js';
import {buildPort} from '../../src/game/opusHelixPort.js';
import {buildMarket} from '../../src/game/opusHelixMarket.js';
import {buildBar} from '../../src/game/opusHelixBar.js';
import {portPeople,marketPeople,porterTrip,samplePerson,legPose,tugX,TUG_Z} from '../../src/game/helixMotion.js';

// Check the actual merged room triangles, including thin guard rails that
// don't contribute to the lighting volume. Bucket them by square metre.
function clearance(geometry){
    const tri=new Triangle(),bounds=new Box3(),grid=new Map();
    const positions=geometry.attributes.position,indices=geometry.index.array;
    function read(i){
        tri.setFromAttributeAndIndices(positions,indices[i],indices[i+1],indices[i+2]);
    }
    for(let i=0;i<indices.length;i+=3){
        read(i);
        bounds.setFromPoints([tri.a,tri.b,tri.c]);
        if(bounds.min.y>27||bounds.max.y<.04)continue;
        for(let z=Math.floor(bounds.min.z);z<=bounds.max.z;z++)
            for(let x=Math.floor(bounds.min.x);x<=bounds.max.x;x++){
                const key=x+z*1000;
                if(!grid.has(key))grid.set(key,[]);
                grid.get(key).push(i);
            }
    }
    return (x,y,z,rx,height,rz,label)=>{
        bounds.min.set(x-rx,y,z-rz);
        bounds.max.set(x+rx,y+height,z+rz);
        for(let a=Math.floor(x-rx);a<=x+rx;a++)
            for(let b=Math.floor(z-rz);b<=z+rz;b++)
                for(const i of grid.get(a+b*1000)??[]){
                    read(i);
                    if(bounds.intersectsTriangle(tri))assert.fail(`${label} intersects scenery at ${x},${y},${z}`);
                }
    };
}

for(const [name,build,people] of [
    ['concourse',buildPort,portPeople()],['market',buildMarket,marketPeople()],['bar',buildBar,[porterTrip]]
])test('Helix '+name+' routes clear furniture and other people',()=>{
    const scene=new Scene(),look=new Look();
    const room=build({scene,camera:new PerspectiveCamera(),look,people:['crew','mara-vek','rin-vek','stock-traffic','lane-patron']});
    const clear=clearance(scene.getObjectByName('architecture').geometry);
    const radius=name==='bar'?.26:.41;
    const pose={},prev={};
    for(const [index,person] of people.entries()){
        const end=person.airlock?76:person.route?62:0;
        for(let t=0;t<=end;t+=.05){
            samplePerson(person,t,pose);
            // The stair treads project into the ankle box as the walker descends.
            const stair=person.airlock&&pose.z> -3.76&&pose.z< -2.25;
            clear(pose.x,pose.y+(stair?.21:.06),pose.z,radius,name==='bar'?1.06:1.85,radius,'actor '+index);
            if(person.airlock){
                const depth=(pose.x+11.3)*Math.sin(.6)+(pose.z+5.6)*Math.cos(.6);
                if(Math.abs(depth-.48)<.6)assert.equal(pose.door,1,'door clear before crossing');
                if(depth>3)assert.equal(pose.door,0,'airlock closes behind passenger');
            }
            if(t>0&&pose.booking===prev.booking){
                const delta=pose.yaw-prev.yaw;
                assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.27,'turn in place without snapping');
                assert.ok(Math.hypot(pose.x-prev.x,pose.z-prev.z)<.07,'no lateral jump');
            }
            Object.assign(prev,pose);
        }
    }
    const cast=scene.children.filter(o=>o.name==='helix-actor').map(({position:p})=>({x:p.x,y:p.y,z:p.z,yaw:0}));
    assert.ok(cast.length>=3);
    const all=[...people,...cast],poses=all.map(()=>({}));
    for(let t=0;t<90;t+=.1){
        for(let i=0;i<all.length;i++){
            const a=poses[i];
            samplePerson(all[i],t,a);
            for(let j=0;j<i&&j<people.length;j++){
                const b=poses[j];
                if(Math.abs(a.y-b.y)>1.9)continue;
                assert.ok((a.x-b.x)**2+(a.z-b.z)**2>.83**2,`actors ${i} and ${j} at ${t}s`);
            }
        }
    }
    const payload=scene.getObjectByName(name==='bar'?'drinks-tray':'delivered-freight');
    const at=t=>{room.update(t);return payload.getWorldPosition(new Vector3());};
    const start=at(0),placed=at(18);
    assert.ok(start.distanceTo(placed)>2,'cargo reaches a different location');
    assert.ok(placed.distanceTo(at(95))<1e-5,'finished delivery stays put');
    if(name==='concourse'){
        const machines=scene.children.filter(o=>o.name==='lift'||o.name==='drone'||o.name==='gantry');
        assert.equal(machines.length,7);
        for(let t=0;t<56;t+=.15){
            room.update(t);
            const x=tugX(t);
            for(const pedestrian of people){
                samplePerson(pedestrian,t,pose);
                assert.ok(Math.abs(pose.x-(x-1))>3.8||Math.abs(pose.z-TUG_Z)>1.16,'tug crossing is clear');
            }
            clear(x-1,.04,TUG_Z,3.39,1.8,.74,'tug');
            for(const m of machines){
                const {x,y,z}=m.position;
                if(m.name==='lift')clear(x,y-1.19,z,.95,2.72,.95,m.name);
                if(m.name==='drone')clear(x,y-.22,z,.82,.59,.82,m.name);
                if(m.name==='gantry')clear(x,y-6.32,z,1.4,6.69,.93,m.name);
            }
        }
    }
    room.dispose?.();room.mirror.dispose();look.dispose();
});

test('Helix boots stay planted during the support phase',()=>{
    let z,lift;
    const instance={setXYZW(i,reach,y){z=reach;lift=y;}};
    for(let i=0;i<=50;i++){
        const phase=i/100;
        legPose(instance,0,phase,1,0,0);
        assert.equal(lift,0);
        assert.ok(Math.abs(z+phase*1.16-.29)<1e-6);
    }
    legPose(instance,0,.75,1,0,0);
    assert.ok(lift>.1);
});

test('Helix bar hands stay on the furniture and the glass reaches Rin’s lips',()=>{
    const scene=new Scene(),look=new Look();
    const room=buildBar({scene,camera:new PerspectiveCamera(),look,people:['mara-vek','rin-vek','crew']});
    const head=scene.getObjectByName('rin-vek-head'),cup=scene.getObjectByName('rin-glass');
    const lip=new Vector3(),rim=new Vector3(),v=new Vector3();
    const actors=scene.children.filter(o=>o.name==='helix-actor');
    const patrons=actors.filter(o=>o.position.y===-.4);
    assert.equal(patrons.length,3);
    const hands=patrons.map(o=>o.getObjectByName(o.getObjectByName('docker-head')?'right-hand':'left-hand'));
    const rin=actors.find(o=>o.getObjectByName('rin-vek-head'));
    const support=rin.getObjectByName('left-hand');
    const sleeve=rin.getObjectByName('right-sleeve').geometry.attributes.position;
    const fans=patrons.map(o=>o.getObjectByName('held-cards'));
    const local=new Matrix4();
    function lowest(mesh,table){
        const points=mesh.geometry.attributes.position;
        let y=Infinity;
        for(let i=0;i<points.count;i++){
            v.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld);
            if(table)assert.ok(Math.hypot(v.x+1.607,v.z-2.623)>.05,'clear of bottle');
            y=Math.min(y,v.y);
        }
        return y;
    }
    let near=Infinity,far=0;
    for(let i=0;i<100;i++){
        room.update(i*.2);
        scene.updateMatrixWorld(true);
        // The elbow and forearm below the shoulder stay on Rin's right
        // in torso space, including while she tips the glass.
        for(let j=0;j<sleeve.count;j++){
            if(sleeve.getY(j)<1.36)assert.ok(sleeve.getX(j)<-.05,'elbow pulled across chest');
        }
        for(const cards of fans){
            const grip=cards.parent;
            assert.match(grip.name,/^(right|left)-hand$/);
            local.copy(cards.matrixWorld).invert().multiply(grip.matrixWorld);
            const points=grip.geometry.attributes.position;
            let thumb=false,fingers=false;
            for(let j=0;j<points.count;j++){
                v.fromBufferAttribute(points,j).applyMatrix4(local);
                if(v.y>.016&&Math.abs(v.x)<.04){
                    if(v.z<0&&v.z>-.008)thumb=true;
                    if(v.z>.009&&v.z<.019)fingers=true;
                }
            }
            assert.ok(thumb&&fingers,'grip both sides above the bottom edge of the cards');
        }
        const y=lowest(support,false);
        assert.ok(y>=1.078&&y<1.097,'palm on the bar at '+y);
        for(const hand of hands){
            const h=lowest(hand,true);
            assert.ok(h>=.74&&h<.775,'fingers on felt at '+h);
        }
        lip.set(0,-.067,.096).applyMatrix4(head.matrixWorld);
        rim.set(0,.051,-.041).applyMatrix4(cup.matrixWorld);
        near=Math.min(near,rim.distanceTo(lip));far=Math.max(far,rim.distanceTo(lip));
    }
    assert.ok(near<.003&&far>.25,'lift, sip and lower');
    room.mirror.dispose();look.dispose();
});

test('Helix shoppers tap the glass and clear both angled screens',()=>{
    const scene=new Scene(),look=new Look();
    const room=buildMarket({scene,camera:new PerspectiveCamera(),look});
    // Screen frames in world space, including the raised face of each panel.
    const panels=[
        new Matrix4().makeRotationY(.46).setPosition(-5.95,0,-1.6)
            .multiply(new Matrix4().makeRotationX(-.56).setPosition(.72,1.28,.29)),
        new Matrix4().makeRotationY(-.65).setPosition(4.35,1.12,.72)
            .multiply(new Matrix4().makeRotationX(-.8))
    ];
    const point=new Vector3(),transform=new Matrix4();
    const checks=['crew','lane-patron'].map((id,i)=>{
        const actor=scene.children.find(o=>o.getObjectByName(id+'-head'));
        const basis=panels[i].invert();
        return {actor,basis,width:i?.44:.27,height:i?.245:.16,touched:false};
    });
    for(let i=0;i<120;i++){
        room.update(i*.1);
        scene.updateMatrixWorld(true);
        for(const target of checks){
            for(const side of ['left','right']){
                const mesh=target.actor.getObjectByName(side+'-hand');
                transform.multiplyMatrices(target.basis,mesh.matrixWorld);
                const points=mesh.geometry.attributes.position;
                for(let j=0;j<points.count;j++){
                    point.fromBufferAttribute(points,j).applyMatrix4(transform);
                    const x=Math.abs(point.x)-target.width,y=Math.abs(point.y)-target.height;
                    if(x>.07||y>.07)continue;
                    assert.ok(point.z>=.064,`hand inside terminal at ${i*.1}s, z=${point.z}`);
                    if(side==='right'&&x<=0&&y<=0&&point.z<.071)target.touched=true;
                }
            }
        }
    }
    assert.ok(checks.every(c=>c.touched),'both customers touch the active display');
    room.mirror.dispose();look.dispose();
});
