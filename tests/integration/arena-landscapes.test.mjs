import test from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { fieldWorld } from '../helpers/field-world.mjs';
import { GameSession } from '../../src/game/game.js';
import { arenaSite } from '../../src/game/arenaSites.js';
import { RUN_WAVES } from '../../src/game/arenaRun.js';
import { ENTRY_CLEARANCE } from '../../src/game/arenaStaging.js';
import { arenaLandscape, landscapePoint } from '../../src/game/locations/arenaLandscape.js';
import { createArenaScenery } from '../../src/game/locations/arenaScenery.js';
import { basinHeight } from '../../src/game/locations/ternBasin.js';
import { matchFieldData } from '../../src/game/multiplayer/matchFieldData.js';
import { MatchField } from '../../src/game/multiplayer/matchField.js';
import { steerToward } from '../../src/game/npcNav.js';
import { shipVsObstacle } from '../../src/game/shipCollision.js';

const levels = [[2,'shattered-array'],[10,'azure-dawn'],[13,'keytail-wake'],[20,'cinder-strait'],[21,'lockwheel'],[11,'tern-basin'],[17,'outer-fork'],[22,'the-kiln'],[24,'breaker-yard']];
function world(seed) {
    const s = fieldWorld(seed,{arena:true});
    s.activeDockObstacle = GameSession.prototype.activeDockObstacle;
    s.arena = {};
    return s;
}

test('every intended landscape entry survives clearance and the LAN host rebuilds the same cover', () => {
    for (const seed of [175,718,941]) {
        const s = world(seed);
        for (const [level,id] of levels) {
            assert.equal(RUN_WAVES[level-1].site,id);
            s.stageArenaSite(id,false);
            const layout=s.arenaLandscape, solids=s.activeFieldObstacles();
            const p=layout.pilot, pilot=landscapePoint(layout,p);
            const data=matchFieldData(s);
            assert.equal(data.landscapeSite,id);
            assert.equal(data.terrain,undefined);
            assert.equal(data.regional.length===0,Boolean(layout.replacesField || layout.globe));
            const host=new MatchField(structuredClone(data));
            const rebuilt=host.activeFieldObstacles();
            assert.deepEqual(rebuilt.map(o=>o.id),solids.map(o=>o.id));
            for (const entry of [...layout.front,...layout.flank]) {
                const point=landscapePoint(layout,entry);
                for (const [scene,obstacles] of [[s,solids],[host,rebuilt]]) {
                    assert.ok(scene.siteSpotClear(arenaSite(id),point,obstacles,ENTRY_CLEARANCE),id+' @ '+entry);
                }
                assert.ok(s.arenaStage.entries.some(e=>point.distanceTo(new Vector3(...e.position))<.001));
                assert.equal(host.lineBlocked(pilot,point),s.lineBlocked(pilot,point));
            }
            s.ensureObstacleGrid();
            const grid=s.obstacleSegmentGrid;
            s.save.world.time+=.51;
            s.ensureObstacleGrid();
            assert.equal(s.obstacleSegmentGrid,grid,'static field keeps its grid');
        }
        s.stageArenaSite('verge-lanes',false);
        assert.equal(s.arenaLandscape,undefined);
        assert.equal(s.activeInstanceId,undefined);
    }
});

test('the planet and comet block shots and spawns without indexing a whole globe',()=>{
    const s=world(718);
    for(const id of ['azure-dawn','keytail-wake']){
        s.stageArenaSite(id,false);
        const l=s.arenaLandscape, center=new Vector3().copy(l.globe), p=landscapePoint(l,l.pilot);
        const axis=p.clone().sub(center).normalize();
        const above=center.clone().addScaledVector(axis,l.globe.radius+70);
        const below=center.clone().addScaledVector(axis,l.globe.radius-70);
        const host=new MatchField(structuredClone(matchFieldData(s)));
        for(const field of [s,host]){
            assert.ok(field.lineBlocked(above,below));
            assert.ok(!field.siteSpotClear(arenaSite(id),below,field.activeFieldObstacles(),10));
            assert.ok(field.siteSpotClear(arenaSite(id),above,field.activeFieldObstacles(),10));
            assert.ok(field.obstacleSegmentGrid.size<1000);
        }
    }
});

test('Outer Fork leaves space beside the leader while preserving the rescue route in career', () => {
    const id='kestrel-gap:outer-fork', career=fieldWorld(718), arena=world(718);
    const cliffs = session => session.regionalFields.get(id).filter(n=>n.id.includes('-cliff-'));
    const a=cliffs(arena), c=cliffs(career);
    assert.equal(a.length,12);
    for (let i=0;i<c.length;i++) {
        assert.equal(a[i].id,c[i].id);
        assert.deepEqual(a[i].position.slice(1),c[i].position.slice(1));
        if (i<2 || i>=c.length-2) assert.equal(a[i].position[0],c[i].position[0]);
    }
    assert.equal(c[5].position[0]-c[4].position[0],1270);
    arena.stageArenaSite('outer-fork');
    const point = new Vector3().fromArray(arena.arenaStage.entries[0].position);
    const obstacles=arena.activeFieldObstacles();
    for(const offset of [-60,0,60])
        assert.ok(arena.entryPositionClear(point.clone().add(new Vector3(offset,0,0)),obstacles,ENTRY_CLEARANCE));
});

test('the lunar surface stops rays and hulls at the drawn slope and leaves low passes open', () => {
    const s=world(718);
    s.stageArenaSite('tern-basin',false);
    const l=s.arenaLandscape, obstacles=s.activeFieldObstacles(), at=point=>landscapePoint(l,point);
    const host=new MatchField(structuredClone(matchFieldData(s)));
    const scenery=createArenaScenery(l);
    const terrain=scenery.getObjectByName('tern-regolith').geometry;
    const patch=terrain.attributes.position;
    const width=Math.sqrt(patch.count), border=(width-l.cells-1)/2;
    for(let i=0;i<=l.cells;i++)for(let j=0;j<=l.cells;j++) {
        const k=(i+border)+(j+border)*width;
        assert.equal(patch.getY(k),l.heights[i+j*(l.cells+1)]);
    }
    const dish=l.boxes.findIndex(box=>box.kind==='dish');
    const reflector=scenery.getObjectByName('tern-radio-reflector').geometry;
    assert.equal(reflector.attributes.position.array,l.obstacles[dish].meshVerts);
    assert.equal(reflector.index.array,l.obstacles[dish].meshIndices);
    for(const scene of [s,host]) {
        for(const [x,z] of [[97,33],[-70,23],[-332,-319],[578,27]]) {
            const h=basinHeight(l,x,z);
            const hit=scene.firstObstacleHitInfo(at([x,h+270,z]),at([x,h-50,z]));
            assert.ok(hit.obstacle.crust);
            assert.ok(Math.abs(hit.t-270/320)<1e-5);
            assert.ok(shipVsObstacle(at([x,h,z]),l.rotation,'talon',1,hit.obstacle,{}));
            assert.ok(!scene.entryPositionClear(at([x,h-40,z]),obstacles,12));
        }
        const low=(x,z)=>at([x,basinHeight(l,x,z)+55,z]);
        assert.ok(scene.entryPositionClear(low(-70,23),obstacles,36),'open space within a tile box');
        assert.ok(!scene.entryPositionClear(low(97,33),obstacles,36),'nearby steep slope');
        const farSide=at([0,-2*l.radius,0]);
        const out=farSide.clone().addScaledVector(l.up,-60), inside=farSide.clone().addScaledVector(l.up,10);
        assert.ok(scene.lineBlocked(out,inside));
        assert.ok(!scene.emptyFlightCorridor(out,inside,5));
        assert.ok(scene.firstObstacleHitInfo(out,inside).obstacle.globe);
        let globe=false;
        scene.forEachHullObstacle(farSide,380,15,o=>{ if(o.globe)globe=true; });
        assert.ok(globe);
        assert.ok(scene.obstacleSegmentGrid.size < 2000);
        for(const bucket of scene.obstacleSegmentGrid.values())assert.ok(!bucket.some(o=>o.globe));
    }
    s.save.player.position=at([0,9000,0]).toArray();
    assert.equal(s.nearestInstance(s.save.player),l.id);
});

test('the travel route grid follows the local crater and finds a way past the central ridge', () => {
    const s=world(718);
    s.stageArenaSite('tern-basin',false);
    const l=s.arenaLandscape;
    const a=landscapePoint(l,[210,140,455]), b=landscapePoint(l,[210,140,-625]);
    assert.ok(s.lineBlocked(a,b));
    const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(a,b,l.up));
    const ship={position:a.toArray(),rotation:rotation.toArray(),velocity:[0,0,0],variant:'talon'};
    steerToward(s,ship,b,{speed:80,route:true,marginMul:1},new Vector3());
    assert.ok(s.routeGrid.cell<=80);
    assert.ok(ship.navRoute?.length>1);
});

test('custom Arena scenery stays in four static draws with under 12,000 triangles per site', () => {
    for (const [,id] of [...levels,[1,'verge-lanes'],[5,'redwake-belt'],[6,'foundry-lanes']]) {
        const layout=arenaLandscape(arenaSite(id));
        const root=createArenaScenery(layout);
        if (!root) {assert.ok(['fork','kiln','dawn'].includes(layout.stage));continue;}
        let draws=0, triangles=0;
        root.traverse(o=>{
            if(!o.isMesh)return;
            draws++;
            triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1);
            assert.equal(o.material.transparent,false);
        });
        assert.ok(draws<=4 && draws>0,id+' draws '+draws);
        assert.ok(triangles<12000,id+' triangles '+triangles);
    }
});

test('freight fixtures stay within the physical cover used by pilots and the LAN host',()=>{
    for(const id of ['foundry-lanes','redwake-belt','lockwheel']){
        const layout=arenaLandscape(arenaSite(id)),root=createArenaScenery(layout);
        const point=new Vector3(),local=new Vector3();
        const bounds=layout.boxes.map(box=>({
            center:new Vector3(...box.position),
            inverse:new Quaternion().setFromEuler(new Euler(...box.rotation)).invert(),
            half:new Vector3(...box.size).multiplyScalar(.5).addScalar(.001)
        }));
        for(const mesh of root.children){
            const pos=mesh.geometry.attributes.position;
            for(let i=0;i<pos.count;i++){
                point.fromBufferAttribute(pos,i);
                const inside=bounds.some(({center,inverse,half})=>{
                    local.copy(point).sub(center).applyQuaternion(inverse);
                    return Math.abs(local.x)<=half.x&&Math.abs(local.y)<=half.y&&Math.abs(local.z)<=half.z;
                });
                if(!inside)assert.fail(id+' outside cover at '+point.toArray());
            }
        }
    }
});

test('Verge stays open, the belt fixtures have matching LAN cover and the finale opens in sight',()=>{
    for (const seed of [175,718,941]) {
        const s=world(seed);
        const verge=s.stageArenaSite('verge-lanes');
        assert.equal(matchFieldData(s).landscapeSite,undefined);
        assert.equal(s.activeFieldObstacles().length,0);
        const first=new Vector3(...s.arenaSiteEntry(0).position).sub(verge.position);
        assert.deepEqual(first.toArray(),[0,30,-1000]);
        for (const id of ['redwake-belt','foundry-lanes']) {
            const pose=s.stageArenaSite(id);
            const layout=s.arenaLandscape;
            assert.equal(s.arenaBackdrop,undefined);
            const host=new MatchField(structuredClone(matchFieldData(s)));
            for(const box of layout.boxes) {
                const center=landscapePoint(layout,box.position);
                for(const scene of [s,host])assert.ok(scene.lineBlocked(pose.position,center),id+' solid rig');
            }
            const point=new Vector3(...s.arenaSiteEntry(0).position);
            assert.equal(s.lineBlocked(pose.position,point),id==='redwake-belt');
            assert.ok(point.sub(pose.position).normalize().dot(pose.forward)>.8);
        }
        const rim=s.stageArenaSite('shardbelt-rim');
        const arrival=new Vector3(...s.arenaSiteEntry(0).position);
        assert.ok(s.entryPositionClear(arrival,s.activeFieldObstacles(),140));
        assert.ok(!s.lineBlocked(rim.position,arrival));
        assert.ok(arrival.sub(rim.position).normalize().dot(rim.forward)>.97);
    }
});
