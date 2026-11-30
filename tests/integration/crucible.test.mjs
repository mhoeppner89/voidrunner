import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.min.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {CRUCIBLE,heads,west,east} from '../../src/game/locations/crucibleLayout.js';
import {tickMine,mineEscape,mineWarrantPosition} from '../../src/game/locations/crucibleFlight.js';
import {advanceFieldRoadmap,corridorClear,planCombatRoute} from '../../src/game/fieldRoadmap.js';
import {segmentShipColliderHit} from '../../src/game/shipCollision.js';
import {generateMissionOffers} from '../../src/game/missions.js';

test('Crucible galleries are hull-wide checked corridors around solid pillars',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const point=p=>new T.Vector3(...s.crucible.origin).add(new T.Vector3(...p));
    while(!s.fieldRoadmap.ready)advanceFieldRoadmap(s,100);
    for(const chain of [west,east]){
        for(let i=1;i<chain.length;i++)
            assert.ok(corridorClear(s,point(chain[i-1]),point(chain[i])));
        const start=point(chain[1]),goal=point(chain.at(-1));
        assert.ok(s.lineBlocked(start,goal));
        const route=planCombatRoute(s,{id:'courier'},start,goal,90);
        assert.ok(route?.length>=2);
        // Each solution must go around the pillar on its own gallery's side.
        assert.ok(route.some(p=>(p[0]-s.crucible.origin[0])*Math.sign(chain[1][0])>400));
    }
    for(const entrance of [[0,0,1570],[145,0,-1500]]){
        const pilot=point(entrance),guard=mineWarrantPosition(s,pilot,new T.Vector3());
        assert.ok(guard);
        assert.ok(s.entryPositionClear(guard,s.crucible.obstacles,36));
        assert.ok(!s.lineBlocked(pilot,guard));
    }
    const cut=s.firstObstacleHitInfo(point([0,0,600]),point([540,0,600]));
    assert.ok(cut.obstacle.mineSurface);
    assert.ok(s.fieldRoadmap.portals.length>=3);
});

test('a drill warns for two seconds before its sweep damages pilot and NPC hulls',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const mine=s.crucible,head=heads[0],origin=mine.origin;
    const player=s.save.player, ship={hull:50,velocity:[0,0,0],variant:"kestrel",rotation:[0,0,0,1]};
    const hit=(a,b,n,extents,padding)=>segmentShipColliderHit(a,b,n.position,n.rotation,n.variant,1,padding);
    player.position=origin.map((v,i)=>v+head[i]+(i===0?45:0));
    ship.position=[...player.position];s.ships=[ship];
    let klaxons=0,pilotDamage=0,npcDamage=0;
    s.playWorldSound=id=>{assert.equal(id,'mineKlaxon');klaxons++;};
    s.damagePlayer=n=>pilotDamage+=n;s.damageShip=(_,n)=>npcDamage+=n;
    for(let i=0;i<119;i++)tickMine(s,1/60,hit);
    assert.equal(klaxons,1);assert.equal(npcDamage+pilotDamage,0);
    assert.ok(mineEscape(mine,ship,new T.Vector3()));
    for(let i=0;i<182;i++)tickMine(s,1/60,hit);
    assert.ok(pilotDamage>0&&npcDamage>0);
    assert.equal(mine.moving[1].box.qy,Math.sin(mine.time*.045/2));
});

test('Coppercut recovery board identifies the spindle inside the mine',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const claim=generateMissionOffers('coppercut-coppercut-quarry',s.save).find(m=>m.kind==='salvage');
    assert.equal(claim?.targetZone,CRUCIBLE);
    assert.equal(claim.targetNodeId,'crucible-drive-spindle');
});
