import test from 'node:test';
import {readFileSync} from 'node:fs';
import {withCastAssets} from '../helpers/port-cast.mjs';
import assert from 'node:assert/strict';
import {Matrix4,PerspectiveCamera,Scene,Vector3} from 'three';
import {Look} from '../../src/game/opusHelixKit.js';
import {buildPort} from '../../src/game/opusHelixPort.js';
import {buildMarket} from '../../src/game/opusHelixMarket.js';
import {barRoster,barFigure,regulars} from '../../src/game/barCustomers.js';
import {CAST,regularId} from '../../src/game/barRegulars.js';
import {buildBar} from '../../src/game/opusHelixBar.js';
import {portPeople,marketPeople,porterTrip,samplePerson,legPose,tugX,TUG_Z} from '../../src/game/helixMotion.js';
import {clearance} from '../helpers/room-clearance.mjs';

for(const [name,build,people] of [
    ['concourse',buildPort,portPeople()],['market',buildMarket,marketPeople()],['bar',buildBar,[porterTrip]]
])test('Helix '+name+' routes clear furniture and other people',()=>{
    const scene=new Scene(),look=new Look();
    const room=build({scene,camera:new PerspectiveCamera(),look,people:['crew','mara-vek','rin-vek','stock-traffic','lane-patron']});
    // Lighting can blend between vertices, material IDs cannot. In
    // particular a sleeve must never shade as leather between cloth and skin.
    scene.traverse(mesh=>{
        const surface=mesh.geometry?.attributes.aM;
        if(!surface||!mesh.geometry.index)return;
        const indices=mesh.geometry.index.array;
        for(let i=0;i<indices.length;i+=3){
            const kind=surface.getX(indices[i]);
            if(surface.getX(indices[i+1])!==kind||surface.getX(indices[i+2])!==kind)
                assert.fail('mixed material IDs in '+mesh.name+' at index '+i);
        }
    });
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

// Exercise both dealers, both opponents and all four third-seat rigs.
import {loadCast} from '../../src/game/portCast/opus/rider.js';
import {loadHeads} from '../../src/game/portCast/opus/head.js';
const portCast=await withCastAssets(loadCast);
const data=readFileSync(new URL('../../src/game/portCast/opus/heads.bin',import.meta.url));
const lipVertex=(await withCastAssets(loadHeads)).source.indexOf(data.readInt16LE(8));
assert.ok(lipVertex>=0);
test('Helix portraits keep the amber lenses on Mara and the respirator on Kit',()=>{
    const look=new Look({lowPower:true});
    for(const id of ['rin-vek','mara-vek',...CAST.map(regularId)]){
        const person=regulars.find(guest=>guest.id===id)??id;
        const model=portCast(person);
        const actor=barFigure(look,typeof person==='string'?person:{...person},{model,move(){}});
        const lenses=actor.head.getObjectByName('amber-lenses');
        assert.equal(!!lenses,id==='mara-vek');
        assert.equal(typeof actor.updateLids==='function',id!=='regular-kit');
        if(lenses){
            assert.equal(lenses.parent,actor.head);
            assert.ok(lenses.material.transparent&&!lenses.material.depthWrite);
        }
        actor.update(1,true);
        actor.update(1.3,true);
        actor.root.traverse(node=>{
            const points=node.geometry?.attributes.position;
            if(points)assert.ok(points.array.every(Number.isFinite),id+' has invalid vertices');
        });
    }
    look.dispose();
});

for(const [visit,wardrobe] of [[0],[3],[7],[9],[0,portCast],[3,portCast],[7,portCast],[9,portCast]])test('Helix card grips, palms and Rin’s glass on visit '+visit+(wardrobe?' with port cast':''),()=>{
    const scene=new Scene(),look=new Look();
    const people=['mara-vek','rin-vek'];
    const room=buildBar({scene,camera:new PerspectiveCamera(),look,people,wardrobe,seats:barRoster('helix',people,visit,2)});
    const head=scene.getObjectByName('rin-vek-head'),cup=scene.getObjectByName('rin-glass');
    const lip=new Vector3(),rim=new Vector3(),v=new Vector3();
    const actors=scene.children.filter(o=>o.name==='helix-actor');
    const patrons=actors.filter(o=>o.position.y===-.4);
    assert.equal(patrons.length,3);
    const hands=patrons.map(o=>o.getObjectByName(o.getObjectByName('held-cards').parent.name==='left-hand'?'right-hand':'left-hand'));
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
    const axis=new Vector3(),forearm=new Vector3();
    const lipIndex=lipVertex;
    let near=Infinity,far=0;
    for(let i=0;i<100;i++){
        room.update(i*.2);
        scene.updateMatrixWorld(true);
        // The elbow and forearm below the shoulder stay on Rin's right
        // in torso space, including while she tips the glass.
        for(let j=0;j<sleeve.count;j++){
            if(sleeve.getY(j)<1.36)assert.ok(sleeve.getX(j)<-.05,'elbow pulled across chest');
        }
        if(wardrobe){
            for(const arm of [room.rin.left,room.rin.right]){
                if(arm===room.rin.left)axis.set(0,1,0);
                else axis.set(.026,.019,.082);
                axis.applyQuaternion(arm.hand.quaternion);
                forearm.subVectors(arm.W,arm.E);
                assert.ok(axis.angleTo(forearm)<Math.PI/3,'Rin bent her wrist too far at '+i*.2);
            }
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
            assert.ok(wardrobe?Math.abs(h-.746)<.002:h>=.74&&h<.775,'fingers on felt at '+h);
        }
        if(wardrobe)lip.fromBufferAttribute(head.geometry.attributes.position,lipIndex);
        else lip.set(0,-.067,.096);
        lip.applyMatrix4(head.matrixWorld);
        // Find the closest point on the circular rim even if the glass
        // turns in her hand.
        rim.copy(lip).applyMatrix4(local.copy(cup.matrixWorld).invert());
        rim.y=0;
        rim.setLength(.041).setY(.051).applyMatrix4(cup.matrixWorld);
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
        new Matrix4().makeRotationY(-.65).setPosition(2.29,1.12,3.55)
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

for(const wardrobe of [undefined,portCast])test('Busy Helix shift — an arrival plants each step and Rin finishes drinking before turning'+(wardrobe?' with port cast':''),()=>{
    const scene=new Scene(),look=new Look({lowPower:true});
    const room=buildBar({scene,camera:new PerspectiveCamera(),look,wardrobe,people:['crew','mara-vek','rin-vek']});
    const visitor=scene.children.find(o=>o.userData.arrival);
    const clear=clearance(scene.getObjectByName('architecture').geometry);
    const boots=visitor.children.filter(o=>o.name==='boot');
    assert.equal(boots.length,2);
    const last=boots.map(()=>new Vector3()),now=new Vector3(),tip=new Vector3();
    const support=room.rin.left.hand;
    const chips=scene.getObjectByName('dealer-stake');
    const dealer=scene.children.find(o=>o.position.x===-2.42);
    const hand=dealer.getObjectByName('left-hand');
    function lowest(mesh){
        const points=mesh.geometry.attributes.position;
        let y=Infinity;
        for(let i=0;i<points.count;i++)
            y=Math.min(y,tip.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld).y);
        return y;
    }
    const start=visitor.position.z;
    for(let i=0;i<=260;i++){
        const t=i/20;
        room.update(t,t>10?'rin-vek':null);
        scene.updateMatrixWorld(true);
        const {x,z}=visitor.position;
        clear(x,.10,z,.25,1.67,.24,'arriving pilot');
        let planted=false;
        for(const [j,boot] of boots.entries()){
            const y=lowest(boot);
            assert.ok(y>=-.0001,'sole through deck at '+t);
            now.setFromMatrixPosition(boot.matrixWorld);
            if(y<.0001&&now.distanceTo(last[j])<.0001)planted=true;
            last[j].copy(now);
        }
        if(i)assert.ok(planted,'no planted boot at '+t);
        assert.ok(Math.abs(lowest(support)-1.08)<.003,'hand left counter at '+t);
        if(t>=2.42&&t<=3.35){
            const vertices=hand.geometry.attributes.position;
            let gap=Infinity;
            for(let j=0;j<vertices.count;j++){
                tip.fromBufferAttribute(vertices,j).applyMatrix4(hand.matrixWorld);
                if(tip.y<.783)gap=Math.min(gap,Math.hypot(tip.x-chips.position.x,tip.z-chips.position.z)-.022);
            }
            assert.ok(Math.abs(gap)<(wardrobe?.002:.009),'dealer lost the chips at '+t);
        }
        if(t>10&&t<11.4)assert.ok(room.rin.sip>.99&&room.rin.look<.01);
    }
    assert.ok(room.rin.look>.99&&room.rin.sip===0);
    const stop=visitor.position.z;
    assert.ok(start-stop>4);
    room.update(90);
    assert.equal(visitor.position.z,stop);
    room.update(0);
    room.update(7,'rin-vek');
    room.update(10,'rin-vek');
    assert.equal(room.rin.sip,0,'skip drink if already facing player');
    room.mirror.dispose();look.dispose();
});


test('Helix cast — tablet faces the reader and fingers touch the screen without crossing it',()=>{
    const scene=new Scene(),look=new Look();
    const room=buildBar({scene,camera:new PerspectiveCamera(),look,wardrobe:portCast,people:['crew']});
    const slate=scene.getObjectByName('crew-slate'),tip=new Vector3(),local=new Matrix4();
    for(const t of [0,.8,1.66,4,9.5,10,16]){
        room.update(t);
        scene.updateMatrixWorld(true);
        assert.ok(tip.set(0,0,1).applyQuaternion(slate.quaternion).z<0);
        for(const side of ['left','right']){
            const mesh=slate.parent.getObjectByName(side+'-hand'),pts=mesh.geometry.attributes.position;
            local.copy(slate.matrixWorld).invert().multiply(mesh.matrixWorld);
            let z=Infinity,gap=Infinity;
            for(let j=0;j<pts.count;j++){
                tip.fromBufferAttribute(pts,j).applyMatrix4(local);
                const x=Math.abs(tip.x),y=Math.abs(tip.y);
                if(x<.11&&y<.078)z=Math.min(z,tip.z);
                gap=Math.min(gap,Math.max(x-.125,y-.09,Math.abs(tip.z)-.008),
                    Math.max(x-.135,y-.015,Math.abs(tip.z-.008)-.006),
                    Math.max(x-.111,y-.078,Math.abs(tip.z-.011)-.0025));
            }
            assert.ok(gap>=-.0001,'fingers through tablet at '+t);
            if(side==='left')assert.ok(gap<.001,'supporting hand lost contact at '+t);
            else if(t===0||t===4||t===16)assert.ok(z>.04,'finger above display');
            else assert.ok(Math.abs(z-.0135)<.001,'finger on display at '+t);
        }
    }
    room.mirror.dispose();look.dispose();
});
