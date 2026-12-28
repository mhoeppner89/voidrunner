import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { squad } from '../helpers/squad.mjs';
import { shipVsObstacle, SHIP_COLLIDERS } from '../../src/game/shipCollision.js';
import { playerShipVariant } from '../../src/game/voxelModels.js';
import { npcShipScaleForVariant } from '../../src/game/render.js';

for(const id of ['host','p1'])test('disabled '+id+' settles against the real Shardbelt surface and can relaunch',()=>{
    for(const speed of [80,165,330]){
        const {s,place}=squad();
        const rock=s.asteroids.filter(a=>a.radius>30&&a.radius<120).sort((a,b)=>b.radius-a.radius)[0];
        const [x,y,z]=rock.position,r=rock.collisionRadius??rock.radius;
        const down=s.squad.byId.get(id),other=s.squad.seats.find(seat=>seat!==down),ship=down.ship;
        place(other.ship,[x+320,y,z]);
        place(ship,[x+Math.min(speed/.6-r*.2,r+40),y,z],[0,0,0,1],[-speed,0,0]);
        // The helper normally keeps the lead outside the field. Both pilots
        // must be in the belt for this rock to be a real collision surface.
        s.updateActiveInstance(true);
        assert.equal(s.activeInstanceId,'shardbelt');
        const origin=new Vector3(x+r+40,y,z),center=new Vector3(x,y,z);
        const hit=s.firstObstacleHitInfo(origin,center);
        assert.equal(hit.obstacle.id,rock.id);
        const surface=origin.lerp(center,hit.t);
        s.knockOut(id);
        for(let i=0;i<600;i++)s.step();
        assert.equal(s.activeInstanceId,'shardbelt');
        assert.equal(ship.poweredDown,true);
        assert.equal(ship.hull,1);
        assert.equal(Math.hypot(...ship.velocity),0);
        const p=new Vector3(...ship.position),q=new Quaternion(...ship.rotation);
        const variant=id==='host'?playerShipVariant(ship.shipId):ship.variant;
        const scale=id==='host'?s.playerHullScale():npcShipScaleForVariant(variant);
        assert.ok(p.x>surface.x&&p.distanceTo(surface)<SHIP_COLLIDERS[variant].contactRadius*scale+1);
        assert.equal(shipVsObstacle(p,q,variant,scale,hit.obstacle,{}),false);
        place(other.ship,[x+180,y,z]);
        for(let i=0;i<239;i++)s.step();
        assert.equal(down.rescue,239);
        s.step();
        assert.equal(ship.poweredDown,false);
        const restored=ship.hull;
        for(let i=0;i<10;i++)s.step();
        assert.equal(ship.hull,restored,'no immediate terrain hit on recovery');
    }
});

test('a rock breaks a rescue link and four clear seconds are required again',()=>{
    const {s,place,guest}=squad();
    const rock=s.asteroids.find(a=>!a.moving&&a.radius>15&&a.radius<38&&s.nearestInstance(a.position)==='shardbelt');
    const [x,y,z]=rock.position;
    place(guest.ship,[x+65,y,z]);
    place(s.save.player,[x+125,y,z]);
    s.updateActiveInstance(true);
    s.knockOut(guest.id);
    for(let i=0;i<120;i++)s.step();
    assert.equal(guest.rescue,120);
    place(s.save.player,[x-65,y,z]);
    assert.equal(s.firstObstacleHitInfo(new Vector3(...s.save.player.position),new Vector3(...guest.ship.position)).obstacle.id,rock.id);
    for(let i=0;i<250;i++)s.step();
    assert.equal(guest.ship.poweredDown,true);
    assert.equal(guest.rescue,0);
    assert.equal(guest.rescuer,undefined);
    place(s.save.player,[x+125,y,z]);
    for(let i=0;i<239;i++)s.step();
    assert.equal(guest.rescue,239);
    s.step();
    assert.equal(guest.ship.poweredDown,false);
});

for (const id of ['host','p1']) test('a disabled '+id+' can drift through an active wreck field without a second knockout',()=>{
    const {s,at,opponent,place}=squad();
    const seat=s.squad.byId.get(id);
    s.explodeShip(opponent(at(0,0,-80)));
    assert.ok(s.coverSections.length>0);
    const piece=s.coverSections[0];
    const {x,y,z}=piece.position;
    place(seat.ship,[x,y,z],[0,0,0,1],[0,0,-80]);
    s.knockOut(id);
    const start=[...seat.ship.position];
    for(let i=0;i<6;i++)s.step();
    assert.ok(seat.ship.poweredDown);
    assert.equal(seat.ship.hull,1);
    assert.ok([...seat.ship.position,...seat.ship.velocity].every(Number.isFinite));
    assert.notDeepEqual(seat.ship.position,start);
    assert.equal(seat.save.arenaRun.knockouts,1);
});
