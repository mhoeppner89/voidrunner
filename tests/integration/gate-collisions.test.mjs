import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion, Vector3} from 'three';
import {career} from '../helpers/crew.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {fitsGate, gateObstacles, gateOrientation} from '../../src/game/gateGeometry.js';
import {forecastGateSailing, makeTimetable, stageMarchTraffic} from '../../src/game/marchTraffic.js';
import {advanceFieldRoadmap} from '../../src/game/fieldRoadmap.js';

const gate = LOCATIONS['meridian-verge-point'], dt=1/60;
const center = new Vector3(...gate.position), axis = center.clone().normalize();
const frame = gateOrientation(gate), forward = new Vector3(0,0,-1);
const point = (r,z,a=0) => new Vector3(Math.cos(a)*r*gate.radius,Math.sin(a)*r*gate.radius,z)
    .applyQuaternion(frame).add(center);
const relative = position => new Vector3(...position).sub(center);
function flight() {
    const s=career();
    Object.assign(s.save.player,{dockedAt:undefined,systemId:gate.systemId,navTargetId:gate.id,
        position:point(1.7,-700).toArray(),velocity:[0,0,0],throttle:0});
    s.updateActiveInstance(true);
    return s;
}

test('every visible gate fits the numeric grid and ungated passages stay empty',()=>{
    const s=flight();
    for (const location of Object.values(LOCATIONS)) {
        if (location.kind!=='jump-point') continue;
        const pieces=gateObstacles(location);
        assert.equal(pieces.length===0,!!location.discoveryRouteId,location.id);
        for (const o of pieces) for (const sign of [-1,1]) {
            const cell=n=>Math.floor((n+sign*o.radius)/s.obstacleCellSize);
            assert.equal(typeof s.cellKey(cell(o.x),cell(o.y),cell(o.z)),'number');
            assert.ok(o.radius<180,'each piece fits the steering query margin');
        }
    }
    for (const variant of ['drover','caravan']) assert.ok(fitsGate(gate,s.npcHullExtents({variant})));
    for (const variant of ['concord-cruiser','concord-carrier','concord-battleship'])
        assert.ok(!fitsGate(gate,s.npcHullExtents({variant})));
});

test('sight and swept projectiles share the open aperture, armour, seams and power plants outside the active instance',()=>{
    const s=flight();
    assert.notEqual(s.activeInstanceId,gate.id);
    for(let i=0;i<48;i++){
        const angle=i*Math.PI/24;
        assert.equal(s.lineBlocked(point(.5149,-100,angle),point(.5149,100,angle)),false);
        assert.equal(s.lineBlocked(point(.66,-100,angle),point(.66,100,angle)),true);
    }
    assert.equal(s.lineBlocked(point(.94,-100),point(.94,100)),false);
    assert.equal(s.lineBlocked(point(.94,-100,Math.PI/4),point(.94,100,Math.PI/4)),true);
    for(const kind of ['laser','missile','torpedo'])for(const r of [0,.66]){
        const slot=s.projStore.alloc();
        s.projStore.setPosV(slot,point(r,-100));
        s.projStore.setVelV(slot,axis.clone().multiplyScalar(12000));
        const shot={slot,kind,ownerId:'player',damage:10,life:2};
        s.projectiles.push(shot);
        s.updateProjectiles(dt);
        assert.equal(shot.life===0,r>0,kind);
        s.projectiles.length=0;
        s.projStore.free(slot);
    }
});

test('a long ray can reach a remote gate without extending unrelated field queries',()=>{
    const s=flight();
    const start=point(.66,-100000);
    const rock={id:'local',x:start.x+100,y:start.y,z:start.z,radius:5,losRadius:5};
    // Replace Meridian's inspection lane so the rock is the only local field.
    s.marchFixtureSystem=gate.systemId;
    s.marchFixtureObstacles=[rock];
    s.obstacleGridBuiltAt=-Infinity;
    s.ensureObstacleGrid();
    assert.equal(s.firstObstacleHitInfo(start,point(.66,100)).obstacle.gateId,gate.id);
    let lookups=0;
    const key=s.cellKey;
    s.cellKey=(x,y,z)=>{lookups++;return key(x,y,z);};
    s.forEachObstacleAlongSegment(start,point(.66,-5000),()=>{});
    assert.ok(lookups<20,'a flight short of the gate leaves the local grid promptly');
});

test('a player flies through the bore but rebounds off the ring with damage and delayed recharge',()=>{
    const s=flight(), p=s.save.player;
    p.rotation=new Quaternion().setFromUnitVectors(forward,axis).toArray();
    const before=p.shield;
    const pos=s.tmpA, v=s.tmpB.copy(axis).multiplyScalar(30);
    for(let z=-90;z<=90;z++){
        pos.copy(point(0,z));
        s.resolvePlayerCollisions(pos,v);
        assert.ok(pos.distanceTo(point(0,z))<1e-6);
    }
    assert.equal(p.shield,before);
    pos.copy(point(.66,-90));
    for(let i=0;i<180 && v.dot(axis)>0;i++){
        pos.addScaledVector(v,dt);
        s.resolvePlayerCollisions(pos,v);
    }
    assert.ok(v.dot(axis)<0 && pos.distanceTo(point(.66,-50))<20);
    assert.ok(p.shield<before && s.playerShieldDelay>0);
});

test('a pursuing fighter clears the ring and reaches the far side without a terrain collision',()=>{
    const s=flight(), target=point(.66,400), ship=s.spawnShip('pirate',point(.66,-450).toArray(),
        undefined,undefined,{tier:'veteran',temperament:'steady'},{placed:true});
    const p=s.save.player;
    p.position=target.toArray();
    s.updateActiveInstance(true);
    ship.targetId='player';
    ship.rotation=new Quaternion().setFromUnitVectors(forward,axis).toArray();
    ship.velocity=axis.clone().multiplyScalar(55).toArray();
    s.fireNpcGun=()=>{};
    const obstacles=gateObstacles(gate), stationary=new Vector3();
    let crossed=false;
    for(let i=0;i<1800;i++){
        s.save.world.time+=dt;
        if(s.fieldRoadmap && !s.fieldRoadmap.ready)advanceFieldRoadmap(s,Infinity);
        s.updateAttackAI(ship,target,stationary,dt);
        s.resolveNpcCollisions(ship);
        assert.ok(s.entryPositionClear(new Vector3(...ship.position),obstacles,1));
        if(relative(ship.position).dot(axis)>75){crossed=true;break;}
    }
    assert.equal(ship.combatBumpAt,undefined);
    assert.ok(crossed);
});

test('a gate forecast reads the arrival lane without staging ships or changing the save',()=>{
    const s=flight(), world=s.save.world;
    world.seed=3463409564;
    world.time=23;
    s.save.player.position=[...gate.position];
    const before=JSON.stringify(s.save);
    const forecast=forecastGateSailing(world,gate,world.time);
    assert.equal(forecast.lead,'aegir-beta');
    assert.equal(JSON.stringify(s.save),before);
    assert.equal(s.ships.length,0);
    assert.equal(forecastGateSailing(world,LOCATIONS[gate.destinationLocationId],world.time),undefined);
    stageMarchTraffic(s);
    assert.deepEqual(s.ships.map(ship=>ship.variant),[forecast.lead,...forecast.escorts.map(v=>v.hullId)]);
    world.marchTrafficCalls=[s.ships[0].schedule.token];
    assert.notEqual(forecastGateSailing(world,gate,world.time)?.lead,forecast.lead);
});

test('a prepared gate timetable honours later departures, live history and the current world seed',()=>{
    for (const changeSeed of [false,true]) {
        const s=flight(), world=s.save.world;
        s.save.player.position=[...gate.position];
        world.seed=3463409564;
        const expected=forecastGateSailing(world,gate,23);
        assert.equal(expected.lead,'aegir-beta');
        if(changeSeed) world.seed++;
        world.time=172;
        const fresh=flight();
        fresh.save.player.position=[...gate.position];
        Object.assign(fresh.save.world,{seed:world.seed,time:world.time});
        stageMarchTraffic(fresh);
        stageMarchTraffic(s);
        assert.deepEqual(s.marchTraffic.calls,fresh.marchTraffic.calls);
        const schedule=ship=>[ship.variant,ship.schedule?.token];
        assert.deepEqual(s.ships.map(schedule),fresh.ships.map(schedule));
    }
});

test('only a closing gate approach forecasts the civilian ship and its scheduled escorts',()=>{
    const s=flight(), origin=LOCATIONS[gate.destinationLocationId], loads=[];
    s.save.world.seed=3463409564;
    s.save.world.time=19;
    const p=s.save.player;
    p.systemId=origin.systemId;
    s.armedJumpPointId=origin.id;
    s.renderer.prepareGateTraffic=(id,variants)=>loads.push([id,variants]);
    const position=new Vector3(...origin.position), normal=s.jumpPointNormal(origin).clone();
    const tick=(from,to)=>{
        p.prevPosition=position.clone().addScaledVector(normal,from).toArray();
        s.checkArmedGalaxyGateCrossing(position.clone().addScaledVector(normal,to));
    };
    tick(149,150);
    assert.deepEqual(loads,[]);
    tick(150,400);
    tick(151,150);
    tick(150,149);
    assert.deepEqual(loads,[[origin.id,['aegir-beta','lancer','legionary']]]);
    assert.equal(s.ships.length,0);
});

test('scheduled Njord and its escorts fly through the aperture in both directions before leaving',()=>{
    for (const incoming of [true,false]) {
        const s=flight();
        const call=makeTimetable(gate.systemId,s.save.world.seed).find(c=>c.id===gate.id && c.incoming===incoming && c.service.hullId==='drover');
        s.marchTraffic={systemId:gate.systemId,calls:[call],last:new Map(),loading:new Set(),next:0};
        s.save.world.time=call.phase+.1;
        stageMarchTraffic(s);
        const [lead,...escorts]=s.ships;
        assert.equal(lead.variant,'drover');
        assert.equal(escorts.length,2);
        const sign=incoming?1:-1, crossed=new Set();
        for(const actor of s.ships)assert.ok(relative(actor.position).dot(axis)*sign<0);
        for(let i=0;i<60*75;i++){
            s.save.world.time+=dt;
            s.updateShips(dt);
            s.resolveShipContacts();
            for(const actor of s.ships){
                if(crossed.has(actor))continue;
                const offset=relative(actor.position);
                if(offset.dot(axis)*sign>=0){
                    assert.ok(offset.cross(axis).length()<(actor===lead?12:gate.radius*.515),actor.variant);
                    crossed.add(actor);
                }else assert.ok(actor.hull>0,'no early departure');
            }
            if(incoming?s.ships.every(h=>h.hull<0):crossed.size===s.ships.length)break;
        }
        assert.equal(crossed.size,3);
        assert.ok(s.ships.every(h=>h.combatBumpAt===undefined && (h.hull<0)===incoming));
    }
});

test('an NPC forced into the armour rebounds and takes environmental damage',()=>{
    const s=flight(), ship=s.spawnShip('patrol',point(.66,-80).toArray(),undefined,undefined,undefined,{placed:true});
    ship.rotation=new Quaternion().setFromUnitVectors(forward,axis).toArray();
    ship.velocity=axis.clone().multiplyScalar(30).toArray();
    const shield=ship.shield;
    for(let i=0;i<100 && !ship.shieldDelay;i++){
        new Vector3(...ship.position).addScaledVector(axis,.5).toArray(ship.position);
        s.resolveNpcCollisions(ship);
    }
    assert.ok(new Vector3(...ship.velocity).dot(axis)<0);
    assert.ok(ship.shield<shield && ship.shieldDelay>0);
});

test('a fleeing Brigid turns onto the gate axis from an oblique approach',()=>{
    const s=flight(), ship=s.spawnCorvette('caravan',point(1.45,-300).toArray());
    ship.convoyPort=gate.id;
    ship.convoyEscape=gate.position;
    for(let i=0;i<120*60 && ship.hull>0;i++){
        s.save.world.time+=dt;
        s.updateShips(dt);
    }
    assert.ok(ship.hull<0);
    assert.equal(ship.combatBumpAt,undefined);
    assert.ok(relative(ship.position).dot(axis)>=0 && relative(ship.position).cross(axis).length()<20);
});
