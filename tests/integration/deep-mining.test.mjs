import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {career} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {LOCATIONS} from '../../src/game/data.js';
import {SHARDBELT_PASSAGES,generateShardbeltDeposits} from '../../src/game/asteroidFieldLayout.js';
import {generateAsteroidField,generateRegionalAsteroidField,miningNodes,asteroidCollisionMesh,asteroidCollisionRadius} from '../../src/game/worldData.js';
import {CRUCIBLE,west,east} from '../../src/game/locations/crucibleLayout.js';
import {corridorClear} from '../../src/game/fieldRoadmap.js';
import {fieldLanes} from '../../src/game/fieldLanes.js';

const ICE='keelworks:outer-ice-belt', KESTREL='kestrel-gap:kestrel-belt';
const vec=p=>new Vector3(...p);
const origin=id=>vec(LOCATIONS[id].position);

test('Crown seams preserve every original deposit, claim quantity and race obstacle',()=>{
    for(const seed of [175,718,941]) {
        const original=generateShardbeltDeposits(seed), field=generateAsteroidField(seed);
        assert.deepEqual(generateAsteroidField(seed,{},[],false),original);
        assert.deepEqual(field.map(({richGold,...rest})=>rest),original);
        const rich=field.filter(n=>n.richGold);
        assert.equal(rich.length,4);
        for(const n of rich) {
            assert.ok(!n.moving && n.richGold>=3 && vec(n.position).distanceTo(origin('shardbelt'))<900);
        }
        const changes=generateAsteroidField(seed,{[rich[0].id]:0},[rich[0].id]);
        assert.deepEqual(changes.filter(n=>n.richGold).map(n=>n.id),rich.map(n=>n.id));
        assert.ok(changes.find(n=>n.id===rich[0].id && n.scanned && n.remaining===0));
    }
});

test('both extraction lanes, the incident pocket and mine galleries remain open with the career terrain',()=>{
    for (const seed of [175,718,941]) {
        const s=career(createNewSave(seed,{tutorial:false})),p=s.save.player;
        p.dockedAt=undefined;
        for (const id of [ICE,KESTREL,CRUCIBLE]) {
            const site=LOCATIONS[id],o=origin(id);
            p.systemId=site.systemId;
            p.position=o.toArray();
            s.updateActiveInstance(true);
            assert.equal(s.activeInstanceId,id);
            const rocks=s.regionalFields.get(id);
            assert.ok(rocks.length<180 && rocks.every(n=>!n.moving));
            const arena=generateRegionalAsteroidField(seed,id,true,s.save.world);
            assert.ok(!arena.some(n=>n.resource));
            if(id===CRUCIBLE)assert.equal(arena.length,0);
            for(const n of rocks) {
                const reach=asteroidCollisionMesh(n).maxReach;
                assert.ok(reach<880 && vec(n.position).distanceTo(o)+reach<site.radius,n.id);
            }
            // The surveyed corridor contains working buoys at its edges.
            const obstacles=s.activeFieldObstacles().filter(o=>!o.id?.startsWith('field-exit-'));
            assert.ok(s.entryPositionClear(o.clone().add(new Vector3(0,0,id===CRUCIBLE?2150:2600)),obstacles,280,false),id);
            assert.equal(fieldLanes(id).length,2);
            for (const {position,axis:direction} of fieldLanes(id)) {
                const axis=vec(direction);
                for(let d=vec(position).distanceTo(o)-100; d<site.radius; d+=50) {
                    const point=o.clone().addScaledVector(axis,d);
                    assert.ok(s.entryPositionClear(point,obstacles,180,false),id+' at '+d);
                }
                assert.equal(s.nearestInstance(o.clone().addScaledVector(axis,site.radius+250).toArray()),id);
            }
            s.ensureObstacleGrid();
            const grid=s.obstacleGrid;
            s.save.world.time+=1;
            s.ensureObstacleGrid();
            assert.equal(s.obstacleGrid,grid);
            if(id===CRUCIBLE)for(const route of [east,west])for(let i=1;i<route.length;i++)
                assert.ok(corridorClear(s,vec(route[i-1]).add(o),vec(route[i]).add(o)));
        }
    }
});

function approach(id,n) {
    const o=origin(id),end=vec(n.position);
    if(id===CRUCIBLE)return vec((n.id.endsWith('-west')?west:east)[2]).add(o);
    if(id!=='shardbelt')return o.setZ(end.z);
    const stations=SHARDBELT_PASSAGES.flatMap(p=>p.points).filter(p=>Math.hypot(...p)<950);
    return stations.map(p=>vec(p).add(o)).sort((a,b)=>a.distanceTo(end)-b.distanceTo(end))[0];
}

test('a starter ship can reach, lock, scan and mine the gold seams with one drone and keep depletion on reload',async()=>{
    for(const id of ['shardbelt',CRUCIBLE,ICE,KESTREL]) {
        const s=career(createNewSave(718,{tutorial:false})),p=s.save.player;
        await s.launch();
        s.ships.length=0;
        p.systemId=LOCATIONS[id].systemId;
        p.navTargetId=id;
        p.position=origin(id).toArray();
        p.velocity.fill(0);
        p.throttle=0;
        s.updateActiveInstance(true);
        const rich=miningNodes(s).filter(n=>n.richGold);
        assert.ok(rich.length>=2,id);
        for (const n of rich) {
            const start=approach(id,n),end=vec(n.position),dir=end.clone().sub(start).normalize();
            p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),dir).toArray();
            assert.equal(s.lineBlocked(start,end,n.id),false,n.id);
            const length=Math.max(0,start.distanceTo(end)-asteroidCollisionRadius(n)-55);
            for (let i=0;i<=12;i++) {
                const point=start.clone().addScaledVector(dir,length*i/12),before=point.clone();
                s.resolvePlayerCollisions(point,new Vector3());
                assert.ok(point.distanceTo(before)<.001,n.id);
                p.position=point.toArray();
            }
            s.selectTarget('asteroid',n.id,'visual');
            assert.equal(s.getTargetRef()?.id,n.id);
            s.scanCooldown=0;
            s.scanTarget();
            assert.ok(n.scanned && s.save.world.scannedNodes.includes(n.id));
            assert.ok(s.miningDroneActionState().ok,n.id);
        }
        const n=rich.at(-1),stock=n.remaining;
        assert.ok(s.toggleMiningDrones().ok);
        for(let i=0;i<5400 && p.cargo.ore!==stock;i++) {
            s.save.world.time+=1/60;
            s.updateMiningDrones(1/60);
        }
        assert.equal(p.cargo.ore,stock,id);
        assert.equal(p.cargo.gold,n.richGold,id);
        assert.equal(s.save.world.depletedAsteroids[n.id],0);
        const resumed=career(hydrateSave(JSON.parse(JSON.stringify(s.save))));
        resumed.updateActiveInstance(true);
        const spent=miningNodes(resumed).find(a=>a.id===n.id);
        assert.ok(spent.scanned && spent.remaining===0);
        assert.deepEqual(spent.position,n.position);
        resumed.selectTarget('asteroid',n.id,'visual');
        assert.notEqual(resumed.getTargetRef()?.id,n.id);
        assert.equal(resumed.save.player.cargo.gold,n.richGold);
    }
});

test('the Keelworks ice shelves mask both pilots equally and lose that protection above the slot',()=>{
    const s=career(createNewSave(718,{tutorial:false})),p=s.save.player;
    p.systemId=LOCATIONS[ICE].systemId;
    delete p.dockedAt;
    p.position=origin(ICE).toArray();
    s.updateActiveInstance(true);
    assert.equal(s.activeInstanceId,ICE);
    const ship={position:p.position,velocity:[0,0,0],dark:true,variant:'wayfarer',driveHeat:0,emissionHeat:0};
    const returns=height=>{
        p.position[1]=LOCATIONS[ICE].position[1]+height;
        return [s.playerPhysicalSignatureRange(),s.shipSignature(ship)];
    };
    const middle=returns(0), part=returns(1100), above=returns(2500), outside=returns(8000);
    for(let i=0;i<2;i++) {
        assert.ok(middle[i]<part[i] && part[i]<above[i]);
        assert.ok(Math.abs(middle[i]/outside[i]-.64)<1e-6);
        assert.ok(Math.abs(above[i]/outside[i]-.84)<1e-6);
    }
});
