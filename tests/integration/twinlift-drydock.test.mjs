import test from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { fieldWorld } from '../helpers/field-world.mjs';
import { DRYDOCK, dockLight, dockLockDistance } from '../../src/game/locations/drydockLayout.js';
import { advanceDock } from '../../src/game/locations/drydock.js';
import { advanceFieldRoadmap, planCombatRoute, corridorClear } from '../../src/game/fieldRoadmap.js';
import { updateShipAI } from '../../src/game/shipAI.js';
import { registerCombatShieldHit } from '../../src/game/combatResources.js';
import { LOCATIONS } from '../../src/game/data.js';

test('Twinlift lattice openings and moving plates use physical firing lines', () => {
    const s = fieldWorld();
    s.stageArenaSite('twinlift-drydock');
    const center = new Vector3(...LOCATIONS[DRYDOCK].position);
    const at = (x,y,z) => new Vector3(x,y,z).add(center);
    assert.ok(s.firstObstacleHitInfo(at(380,-12,0),at(250,-12,0)), 'catwalk stops the round');
    assert.ok(!s.firstObstacleHitInfo(at(380,45,0),at(250,45,0)), 'adjacent bay passes it');
    const plate = s.drydock.moving[0].at(-1);
    const a = new Vector3(plate.x-100,plate.y,plate.z), b = a.clone();
    b.x += 200;
    assert.equal(s.firstObstacleHitInfo(a,b)?.obstacle,plate);
    for (let i=0;i<32*60;i++) {
        advanceDock(s,1/60);
        s.save.world.time += 1/60;
    }
    assert.ok(!s.firstObstacleHitInfo(a,b), 'plate clears its old crossing');
    a.z=b.z=plate.z;
    assert.equal(s.firstObstacleHitInfo(a,b)?.obstacle,plate, 'new crossing is solid');

    while (!s.fieldRoadmap.ready) advanceFieldRoadmap(s,20);
    const start=at(-510,25,-280), target=at(0,25,215);
    const route=planCombatRoute(s,{id:'patrol'},start,target,110);
    assert.ok(route?.length);
    let previous=start;
    for(const point of route){
        const next=new Vector3(...point);
        assert.ok(corridorClear(s,previous,next));
        previous=next;
    }
    assert.ok(previous.distanceTo(target)<=110);
});

test('the construction berth issues each career salvage pallet once', () => {
    const s=fieldWorld();
    s.arena=undefined;
    s.save.player.systemId='keelworks';
    s.save.player.position=[...LOCATIONS[DRYDOCK].position];
    s.updateActiveInstance(true);
    assert.equal(s.activeInstanceId,DRYDOCK);
    const pallets=s.wreckNodes.filter(n=>n.instanceId===DRYDOCK);
    assert.equal(pallets.length,2);
    delete s.save.world.combatWrecks[pallets[0].id];
    s.wreckNodes.splice(s.wreckNodes.indexOf(pallets[0]),1);
    s.updateActiveInstance(true);
    assert.equal(s.wreckNodes.filter(n=>n.instanceId===DRYDOCK).length,1);
});

function yardWithFighter(tier, fighter, pilot) {
    const s=fieldWorld();
    s.stageArenaSite('twinlift-drydock');
    const origin=LOCATIONS[DRYDOCK].position;
    const at=(x,y,z)=>[x+origin[0],y+origin[1],z+origin[2]];
    s.tmpRadarPos=new Vector3();s.tmpRadarPlayer=new Vector3();
    s.tmpCollide=new Vector3();s.tmpEuler=new Euler();
    s.save.player.position=at(...pilot);
    const ship=s.spawnShip('pirate',at(...fighter),undefined,undefined,{tier,temperament:'steady'},{hullId:'talon'});
    Object.assign(ship,{targetId:'player',hostile:true,playerAwareness:1});
    ship.combatFit.turrets=[];ship.combatFit.missiles=0;
    s.npcFlightStats(ship);
    return {s,ship,at};
}

test('the floodlight reveals dark contacts at range and a rib shadow sends the ace to the last sighting',()=>{
    const {s,ship,at}=yardWithFighter('ace',[210,1800,330],[210,223,330]);
    s.save.player.transponder=false;
    assert.equal(dockLight(s,s.save.player.position),1);
    s.updateSensorAwareness(ship,1/60);
    assert.ok(s.shipTracksPlayer(ship));
    assert.ok(s.canSee(ship.position,s.save.player.position,true));
    ship.dark=true;ship.position=at(210,223,330);s.save.player.position=at(210,1800,330);
    s.updateSensorAwareness(ship,1/60);
    assert.ok(s.canTargetShip(ship));
    assert.ok(dockLockDistance(s,ship.position,1250)<1000);
    ship.position=at(205,46,730);
    s.save.player.transponder=true;
    s.save.player.position=at(0,30,710);
    s.updateSensorAwareness(ship,1/60);
    s.updateSearchAI(ship,1/60);
    const sighting=[...s.save.player.position];
    s.save.player.position=at(0,30,590);
    s.updateSensorAwareness(ship,1/60);
    assert.ok(!s.shipTracksPlayer(ship));
    s.announceSearchStart=()=>{};
    assert.ok(s.updateSearchAI(ship,1/60));
    assert.deepEqual(ship.search.anchor,sighting);
    ship.search.phase='sweep';ship.search.sweepUntil=s.save.world.time+10;
    s.updateSearchAI(ship,1/60);
    assert.deepEqual(ship.destination,at(212,206,670));
    ship.position=at(0,30,690);
    s.updateSensorAwareness(ship,1/60);
    assert.ok(s.shipTracksPlayer(ship),'close visual reacquisition in the ribs');
});

test('a damaged veteran flies under the keel and holds shield cover',()=>{
    const {s,ship}=yardWithFighter('veteran',[185,-115,400],[255,-116,720]);
    Object.assign(ship,{velocity:[-14,0,0],shield:0,shieldDelay:4.5});
    ship.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(-1,0,0)).toArray();
    registerCombatShieldHit(ship);
    for(let i=0;i<180&&!ship.fieldTactic?.confirmed;i++){
        s.save.world.time=i/60;
        updateShipAI(s,ship,1/60);s.resolveNpcCollisions(ship);
    }
    assert.equal(ship.fieldTactic?.kind,'cover');
    assert.ok(ship.fieldTactic.confirmed);
    assert.equal(dockLight(s,ship.position),-1);
    assert.ok(!s.lineBlocked(new Vector3(...ship.position),new Vector3(...s.save.player.position)),
        'the hull shadow protects the pilot even across a physically clear firing line');
});

test('the career yard watch keeps one Tacita on a distant patrol and honours its loss',async()=>{
    const {stageMarchTraffic}=await import('../../src/game/marchTraffic.js');
    const s=fieldWorld();
    s.arena=undefined;s.save.player.systemId='keelworks';
    s.save.player.position=[...LOCATIONS[DRYDOCK].position];
    s.updateActiveInstance(true);
    stageMarchTraffic(s);
    const guards=()=>s.ships.filter(ship=>ship.variant==='picket');
    const [ship]=guards();
    assert.equal(ship?.faction,'concord');
    assert.equal(ship.task.kind,'patrol');
    assert.ok(ship.task.points.every(p=>p[1]-s.save.player.position[1]>450));
    s.save.world.time+=5;stageMarchTraffic(s);
    assert.deepEqual(guards(),[ship]);
    s.ships=s.ships.filter(s=>s!==ship);
    (s.save.world.capitalTraffic??={})[ship.capitalSpawnKey]={retired:true,sailingDeparture:0};
    s.save.world.time+=5;stageMarchTraffic(s);
    assert.equal(guards().length,0);
});
