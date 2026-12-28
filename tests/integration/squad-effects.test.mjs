import test from 'node:test';
import assert from 'node:assert/strict';
import { SpaceRenderer } from '../../src/game/render.js';
import { Vector3, Quaternion, Scene } from 'three';
import { squad } from '../helpers/squad.mjs';
import { SquadEffects } from '../../src/game/multiplayer/squadEffects.js';
import { SquadSimulation, squadSnapshot } from '../../src/game/multiplayer/squadSimulation.js';
import { advanceCover } from '../../src/game/wreckCover.js';
import { updateMissileWarning } from '../../src/game/weaponFlight.js';
import { capitalHull } from '../../src/game/capitalHulls.js';

function view(ships=[]){
    const rendered=[];
    const flight={effects:new SquadEffects(),shipsById:new Map(ships.map(s=>[s.id,s])),projectiles:new Map(),
        session:{save:{player:{position:[0,0,0]}},ships,projectiles:[],renderer:{
            spawnShipWreck:(ship,variant,scale,parts)=>rendered.push(parts),
            showTurret:(key,p,d)=>rendered.push([key,p.clone(),d.clone()]),
            showDisabledCapitalMount:(key,p)=>rendered.push([key,p.clone()]),
            showCapitalCharge:(key,p)=>rendered.push([key,p.clone()]),
        }}};
    return {flight,rendered,apply(events){
        for(const e of JSON.parse(JSON.stringify(events)))flight.effects.receive(flight,e);
        flight.effects.update(flight);
    }};
}

test('live co-op breakup matches host cover through drift, a ram, retirement and a new view',()=>{
    const {s,at,opponent}=squad(),foe=opponent(at(0,0,-80));
    let msg;
    const sim=new SquadSimulation(data=>msg=data);
    sim.session=s;
    const v=view();
    let interrupted=0;
    v.flight.session.ui={commsMessage:{speakerId:foe.id},clearPilotLine(){interrupted++;}};
    s.explodeShip(foe);
    sim.snapshot();
    assert.ok(s.coverSections.length>0);
    v.apply(msg.events);
    assert.equal(interrupted,1);
    assert.equal(v.rendered[0].length,s.coverSections.length);
    const compare=(v)=>{
        const parts=v.rendered[0].filter(b=>!b.retired);
        assert.equal(parts.length,s.coverSections.length);
        for(let i=0;i<parts.length;i++){
            const a=parts[i],b=s.coverSections[i];
            assert.equal(a.id,b.id);
            assert.equal(a.radius,b.radius);
            assert.ok(a.position.distanceTo(b.position)<.001);
            assert.ok(a.rotation.angleTo(b.rotation)<.001);
        }
    };
    compare(v);
    s.activeInstanceId=undefined;
    for(let i=1;i<=180;i++){
        s.tick=i;
        advanceCover(s,1/60,0);
        if(i%3)continue;
        sim.snapshot();
        assert.equal(msg.events.some(e=>e.type==='wreck'),false,'no pose traffic during unimpeded drift');
        v.flight.effects.sample(v.flight,i);
    }
    compare(v);
    s.coverSections[0].velocity.x+=25;
    s.coverSections[0].position.x+=1;
    const removed=s.coverSections.pop();
    removed.retired=true;
    sim.snapshot();
    // Deliver the reliable collision six ticks behind the motion stream.
    for(let i=0;i<6;i++){s.tick++;advanceCover(s,1/60,0);}
    v.flight.effects.sample(v.flight,s.tick);
    v.apply(msg.events);
    assert.ok(v.rendered[0].at(-1).retired);
    compare(v);
    sim.writers.clear();sim.snapshot();
    v.apply(msg.events);
    assert.equal(v.rendered.length,1);
    const w=view();w.apply(msg.events);compare(w);
    const cold=view();
    const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{effects:[],scene:new Scene(),shipMeshes:new Map()});
    cold.flight.session.renderer=renderer;
    cold.apply(msg.events);
    renderer.syncCover(1,1/60);
    assert.equal(renderer.coverVisuals.size,s.coverSections.length);
    assert.ok(renderer.effects.every(e=>!e.object.visible),'no fresh blast on wake');
    for(const body of s.coverSections){
        const mesh=renderer.scene.getObjectByName(body.id);
        assert.ok(mesh.position.distanceTo(body.position)<.001);
        assert.ok(mesh.quaternion.angleTo(body.rotation)<.001);
        assert.equal(mesh.geometry.attributes.position.array.length,body.meshVerts.length);
    }
});

test('capital hardware rotates with its hull, frozen lance remains fixed and disabled turrets replace live guns',()=>{
    const {s,opponent,at}=squad(),foe=opponent(at(0,0,-800),{spec:{capital:true,hullId:'barge'}});
    const rack=capitalHull(foe).mounts.find(m=>m.partBit===1);
    foe.capitalMountHull[rack.index]=0;
    s.corvetteSubsystemDestroyed(foe,rack.index);
    const actor=squadSnapshot(s).actors.find(a=>a.id===foe.id);
    assert.equal(actor.damageMask,1);
    const v=view([actor]),events=[];
    const p=new Vector3(...foe.position).add(new Vector3(1,0,0)),q=new Quaternion();
    s.renderer.showTurret('gun',p,new Vector3(0,0,-1),'S','laser',q,1,0,1,1,foe,0);
    s.renderer.showCapitalCharge('frozen',p,.5,foe,0xffffff,false);
    s.squad.writeEffects(false,events);
    actor.rotation=[0,1,0,0];actor.position=[3,0,0];
    v.apply(events);
    v.flight.effects.sample(v.flight,0);
    assert.equal(actor.collisionVariant,'barge-pods-1');
    assert.deepEqual(v.rendered[0][1].toArray(),[2,0,0]);
    assert.equal(v.rendered[0][2].z,1);
    assert.ok(v.rendered[1][1].distanceTo(p)<.01);
    s.tick=6;
    s.renderer.showDisabledCapitalMount('gun',p,q,foe,0);
    events.length=0;s.squad.writeEffects(false,events);
    v.apply(events);v.flight.effects.sample(v.flight,6);
    assert.equal(v.rendered.length,3);
    assert.equal(v.rendered[2].length,2);
});

test('Barrage rockets restore shared BREAK and finite trails when events precede poses and after re-lead',()=>{
    const {s}=squad(),v=view(),events=[];
    const volley={interceptTime:3,cueAt:1.6};
    for(let n=1;n<=2;n++){
        const shot={id:'p-'+n,life:1.5,flightTime:3,salvo:1,flakVolley:volley,launcherId:'flak',kind:'missile',targetId:'player',slot:n-1};
        s.projectiles.push(shot);
        const guest={...shot,flightTime:undefined,flakVolley:undefined};
        v.flight.session.projectiles.push(guest);
        v.flight.projectiles.set(shot.id,guest);
    }
    s.squad.writeEffects(false,events);v.apply(events);
    const shots=v.flight.session.projectiles;
    assert.equal(shots[0].flightTime-shots[0].life,1.5);
    assert.equal(shots[0].flakVolley,shots[1].flakVolley);
    const audio={},store={pos:new Float32Array(6),vel:new Float32Array(6)};
    const warn=()=>updateMissileWarning(audio,shots,store,{position:[0,0,0],velocity:[0,0,0]});
    warn();assert.equal(audio.missileBreak,true);
    s.projectiles[0].flightTime=3.1;
    events.length=0;s.squad.writeEffects(false,events);assert.equal(events.length,1);
    v.apply(events);assert.equal(shots[0].flightTime,3.1);
    warn();assert.equal(audio.missileBreak,false);
});
