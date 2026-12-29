import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Euler, Line3, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { fieldWorld } from '../helpers/field-world.mjs';
import { corridorClear, requestFieldRoadmap } from '../../src/game/fieldRoadmap.js';
import { hullVsAsteroid } from '../../src/game/hullCollision.js';
import { GRAVEYARD_MODEL_COLLIDERS, graveyardCollidersFor, GRAVEYARD_MODEL_WRECKS, generateGraveyardPieces, generateWreckNodes } from '../../src/game/worldData.js';
import { MatchField } from '../../src/game/multiplayer/matchField.js';
import { matchFieldData } from '../../src/game/multiplayer/matchFieldData.js';
import { DRIFT_CENTER, DRIFT_RADIUS, createDriftLayout, prepareDriftField } from '../../src/game/multiplayer/driftLayout.js';
import { courseTo, pathLength } from '../../src/game/multiplayer/driftCourse.js';
import { RAID_MINUTES, WORK_RANGE } from '../../src/game/multiplayer/driftRules.js';
import { createCollisionWreck } from '../../src/game/graveyardArt.js';
import { FieldHorizon } from '../../src/game/fieldHorizon.js';
import { wreckDressingPlacements } from '../../src/game/wreckDressing.js';
import { assembleDrift, FRIGATE_HALF, HULLS } from '../../src/game/multiplayer/driftAssembly.js';
import { wreckMotions } from '../../src/game/multiplayer/driftGeometry.js';
import { chartPins, driftDebrief } from '../../src/game/multiplayer/driftChartView.js';
import { DriftBay } from '../../src/game/multiplayer/driftBay.js';

test('small charts keep all touch targets separate, including exits reported in reverse order',()=>{
    for(const seed of [1,37,122,274,346,718]){
        const {sites,gates,slips}=createDriftLayout({match:{seed,round:1}});
        const chart={center:DRIFT_CENTER,sites};
        for(const [w,h,width,height] of [[640,320,313,188],[667,375,340,243],[864,380,476,248],[1366,768,646,578]]){
            const original=chartPins(chart,gates,w,h);
            const first=chartPins(chart,[...gates,slips[1]],w,h);
            const both=chartPins(chart,[...gates,...slips],w,h);
            for(const [id,p] of original)assert.deepEqual(first.get(id),p);
            for(const [id,p] of first)assert.deepEqual(both.get(id),p);
            assert.equal(both.size,13);
            const points=[...both.values()];
            for(let i=1;i<points.length;i++)for(let j=0;j<i;j++){
                const dx=Math.abs(points[i][0]-points[j][0])*width/1000;
                const dy=Math.abs(points[i][1]-points[j][1])*height/1000;
                assert.ok(dx>=(w<=900?39:48) || dy>=(w<=900?36:45),[seed,w,h,i,j]);
            }
        }
    }
});

test('a loss at a charging exit names that exit and keeps its letter on the trace',()=>{
    const {sites,gates}=createDriftLayout({match:{seed:80}});
    const near=gates.find(g=>g.id==='B');
    const chart={center:DRIFT_CENTER,sites};
    const drift={chart,sector:{gates},me:{position:near.position},remaining:703,trail:[sites[0].position],finds:[]};
    const render=()=>driftDebrief({signals:{drift}},{outcome:'destroyed',intel:[]},{html:s=>s,matchClock:s=>s});
    assert.match(render(),/record-gate lost">B/);
    assert.match(render(),/(?:Near Gate|Bei Tor) B/);
    drift.me.position=sites[0].position;
    assert.doesNotMatch(render(),/record-gate lost/);
});

const vec = a => new Vector3(...a);
const dist = (a,b) => vec(a).distanceTo(vec(b));
const nearest = (a,list) => Math.min(...list.map(b => dist(a,b)));
const at = (p,d,km) => vec(p).addScaledVector(vec(d),km);
const lines = route => route.points.slice(1).map((b,i) => new Line3(vec(route.points[i]),vec(b)));
const length = route => lines(route).reduce((n,line) => n + line.distance(),0);

function field(seed,practice=false,round=1) {
    const match={seed,round,settings:{driftPractice:practice}};
    const session = {
        save:{player:{position:DRIFT_CENTER,systemId:'helios-verge'}}, activeInstanceId:'mourning-line',
        graveyard:generateGraveyardPieces(seed), wreckNodes:[],
    };
    const t = performance.now();
    prepareDriftField(session,match);
    const setup = performance.now()-t;
    const host = new MatchField(matchFieldData(session));
    return {host, layout:createDriftLayout({session:host,match}), setup};
}

test('Drift installs matching visible and physical wreckage once on the flight, worker and standalone host', () => {
    const seed = 718, guest = fieldWorld(seed,{arena:true});
    guest.wreckNodes = generateWreckNodes(seed,{});
    const old = guest.graveyard;
    const finishes = new Set(old.map(p => p.kind+':'+p.finish));
    prepareDriftField(guest,{seed});
    guest.stageArenaSite('mourning-carrier',false);
    assert.ok(old.every(piece => !piece.id.startsWith('drift-')));
    assert.equal(guest.wreckNodes.length,0);
    const added = guest.graveyard.filter(p => p.id.startsWith('drift-'));
    assert.ok(added.length > 0 && added.length < 400);
    assert.ok(added.every(p => p.render!==false && p.collidable!==false && !p.moving && finishes.has(p.kind+':'+p.finish)));
    const copy = new MatchField(structuredClone(matchFieldData(guest)));
    const before = copy.graveyard;
    const chart = createDriftLayout({session:copy,match:{seed}});
    assert.equal(before,copy.graveyard);
    const standalone = fieldWorld(seed,{arena:true});
    standalone.stageArenaSite('mourning-carrier',false);
    assert.deepEqual(createDriftLayout({session:standalone,match:{seed}}),chart);
    const bodies = s => s.activeFieldObstacles().map(o => [o.id,o.x,o.y,o.z,o.radius,o.box,o.meshIndices?.length]);
    assert.deepEqual(bodies(copy),bodies(guest));
    assert.deepEqual(bodies(standalone),bodies(copy));
    assert.deepEqual(new Set(copy.activeFieldObstacles().map(o => o.modelWreckId).filter(Boolean)),
        new Set(GRAVEYARD_MODEL_WRECKS.map(w => w.id)));
    // A real projectile and the receiver must both hit the same overlapping armour.
    const [a,b] = chart.starts.map(t => vec(t.position));
    const impact = copy.firstObstacleHitInfo(a,b);
    assert.match(impact.obstacle.id,/^drift-pocket-/);
    for (const s of [guest,standalone]) {
        assert.ok(s.lineBlocked(a,b));
        assert.equal(s.firstObstacleHitInfo(a,b).obstacle.id,impact.obstacle.id);
    }
});

test('100 seeded raids keep rivals concealed and every approach open through the last second', t => {
    const seats = new Set(), timings = [];
    let rival = Infinity, first = Infinity, farthest = 0, toExit = Infinity, toLoot = Infinity;
    for (const seed of [175,718,941,...Array.from({length:97},(_,i) => i)]) {
        const {host, layout:{starts,gates,slips,sites,routes,compartment}, setup} = field(seed);
        timings.push(setup);
        const exits = [...gates,...slips];
        const loot = sites.flatMap(s => s.slots);
        seats.add(starts[0].position.join());
        assert.equal(starts.length,8);
        for (const [i,{position,aim}] of starts.entries()) {
            assert.ok(dist(position,DRIFT_CENTER)<DRIFT_RADIUS-250);
            assert.ok(corridorClear(host,vec(position),vec(aim)),seed+' launch '+i);
            for (let j=0; j<i; j++) {
                const other = starts[j].position;
                assert.ok(host.lineBlocked(vec(position),vec(other)),seed+' visible '+i+' / '+j);
                assert.ok(dist(position,other)>=1750);
                if (i<4) rival = Math.min(rival,dist(position,other));
            }
            if (i<4) {
                // A solo scavenger chooses the closest site on the chart.
                // It must see the same clear departure as a human pilot.
                assert.equal(dist(position,aim),nearest(position,sites.map(s => s.position)));
                first = Math.min(first,nearest(position,loot));
                farthest = Math.max(farthest,nearest(position,sites.map(s => s.slots[0])));
                toExit = Math.min(toExit,nearest(position,exits.map(e => e.position)));
            }
        }
        for (const gate of exits) {
            assert.ok(Math.abs(vec(gate.axis).length()-1)<1e-8);
            toLoot = Math.min(toLoot,nearest(gate.position,loot));
        }
        for (const slip of slips) assert.ok(host.lineBlocked(vec(DRIFT_CENTER),vec(slip.position)));
        for (const seconds of [0,RAID_MINUTES*60]) {
            if (seconds) {
                host.renderer.updateWorld(seconds);
                host.save.world.time = seconds;
            }
            for (const {id,position,slots} of sites) for (const slot of slots) {
                assert.ok(corridorClear(host,vec(position),vec(slot)),seed+' cache '+id);
            }
            for (const {position,axis,id} of exits) {
                assert.ok(corridorClear(host,at(position,axis,-375),at(position,axis,375)),seed+' exit '+id);
            }
            const approaches=[compartment,...sites.map(s=>s.anchor)].flatMap(frame=>frame.lanes);
            for (const route of [...routes,...slips.flatMap(s=>s.lanes),...approaches]) for (const {start,end} of lines(route)) {
                assert.ok(corridorClear(host,start,end),seed+' '+route.from+' to '+route.to+' at '+seconds);
            }
        }
    }
    assert.equal(seats.size,100);
    assert.ok(rival>=3200 && first>=1200 && farthest<=2200 && toExit>=1750 && toLoot>=1800);
    timings.sort((a,b) => a-b);
    t.diagnostic('Rivals, first loot (min/max), nearest exit, gate to loot in km ' +
        [rival,first,farthest,toExit,toLoot].map(Math.round).join(', ')+'. Additional field setup p50/p95 '+
        [timings[49],timings[94]].map(n => n.toFixed(2)).join('/')+' ms.');
});

// Sweep a sphere along each segment at intervals shorter than its radius.
// Unlike a single ray this catches thin corners between the eight wing rays.
function clearance(host) {
    const obs = host.activeFieldObstacles(), q = new Quaternion();
    const scratch = new Float32Array(Math.max(...obs.map(o => o.meshVerts?.length ?? 0)));
    return (a,b,radius) => {
        const hull = [radius,radius,radius], point = new Vector3(), contact = {};
        const steps = Math.max(1,Math.ceil(a.distanceTo(b)/12));
        for (let i=0; i<=steps; i++) {
            point.lerpVectors(a,b,i/steps);
            for (const o of obs) if (hullVsAsteroid(point,hull,q,q,o,scratch,contact)) return o.id;
        }
    };
}

test('flyable lanes, vertical escapes, loading positions and two-sided gates have room for a hull', () => {
    const {host,layout:{starts,sites,gates,slips,routes,escapes}} = field(175);
    const collision = clearance(host);
    const paths = [...routes,...slips.flatMap(s=>s.lanes)].flatMap(lines).concat(starts.map(s => new Line3(vec(s.position),vec(s.aim))));
    for (const {start,end} of paths) {
        assert.ok(start.distanceTo(vec(DRIFT_CENTER))<DRIFT_RADIUS && end.distanceTo(vec(DRIFT_CENTER))<DRIFT_RADIUS);
        assert.equal(collision(start,end,32),undefined);
    }
    assert.equal(escapes.length,2);
    for (const [a,b] of escapes) {
        assert.ok(dist(a,b)>599);
        assert.equal(collision(vec(a),vec(b),32),undefined);
    }
    for (const [index,{id,position,slots}] of sites.entries()) {
        assert.ok(slots.length>=3);
        assert.ok(routes.some(r => r.from===id || r.to===id));
        for (const [i,p] of slots.entries()) {
            assert.ok(nearest(p,slots.filter(x => x!==p))>=75);
            const radius = index>=4 && i===2 ? 48 : 17;
            assert.equal(collision(vec(p),vec(position),radius+16),undefined,id+' approach '+i);
            if (!i) continue; // loose cargo has no solid hull
            const work = vec(p).lerp(vec(position),95/dist(p,position));
            assert.ok(work.distanceTo(vec(p))<WORK_RANGE);
            assert.equal(collision(work,work,55),undefined,id+' turning room '+i);
            for (const line of paths) {
                assert.ok(line.closestPointToPoint(vec(p),true,new Vector3()).distanceTo(vec(p))>radius+32,id+' hardware blocks route');
            }
        }
    }
    assert.deepEqual(gates.map(g => g.id),['A','B','C']);
    assert.deepEqual(slips.map(g => g.id),['D','E']);
    for (const {position,axis,id} of [...gates,...slips]) {
        const a = at(position,axis,-375), b = at(position,axis,375);
        assert.ok(a.distanceTo(vec(DRIFT_CENTER))<DRIFT_RADIUS && b.distanceTo(vec(DRIFT_CENTER))<DRIFT_RADIUS);
        // The visible rim and its emitter housings reach 151 km.
        assert.equal(collision(a,b,155),undefined,id+' aperture');
        const tangent = vec(axis).cross(new Vector3(0,1,0)).normalize();
        let shelter = 0;
        for (let i=0; i<16; i++) {
            const p = vec(position).addScaledVector(tangent.clone().applyAxisAngle(vec(axis),i*Math.PI/8),330);
            if (host.lineBlocked(p,vec(position)) && !collision(p,p,40)) shelter++;
        }
        assert.ok(shelter>=2,id+' lacks nearby shelter');
    }
});

// Equal distance samples prevent a long detour from looking better just
// because it has more waypoints. Sample all directions, including above
// and below the plate edges, at a constant 800 km detection distance.
function concealment(host,route) {
    const samples = 100, bearings = 24, size = length(route);
    let offset = 0, n = 0, blocked = 0;
    for (const line of lines(route)) {
        const len = line.distance();
        while ((n+.5)*size/samples < offset+len) {
            const p = line.at(((n+.5)*size/samples-offset)/len,new Vector3());
            for (let i=0; i<bearings; i++) {
                const y = 1-2*(i+.5)/bearings, r = Math.sqrt(1-y*y), angle = i*2.39996323;
                const eye = new Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r).multiplyScalar(800).add(p);
                if (host.lineBlocked(eye,p)) blocked++;
            }
            n++;
        }
        offset += len;
    }
    return blocked/(samples*bearings);
}

test('real armour and hulls conceal the longer crossing on each of the three main routes', t => {
    const {host,layout:{routes}} = field(941);
    for (const [from,to] of [['carrier','battleship'],['carrier','east'],['battleship','west']]) {
        const pair = routes.filter(r => r.from===from && r.to===to);
        const open = pair.find(r => !r.covered), cover = pair.find(r => r.covered);
        assert.ok(length(cover)>length(open)*1.15);
        const fast = concealment(host,open), hidden = concealment(host,cover);
        t.diagnostic(from+' to '+to+', open and covered '+[length(open),length(cover)].map(Math.round).join('/')+
            ' km, blocked sightlines '+[fast,hidden].map(x => Math.round(100*x)+'%').join('/')+'.');
        assert.ok(hidden>fast+(to==='battleship' ? .20 : .08));
    }
});

test('three sites reach each public gate, with a choice of approaches from two of them', t => {
    const {host,layout:{sites,routes,gates,slips}} = field(718);
    for (const slip of slips) {
        assert.ok(!routes.some(r => r.from===slip.id || r.to===slip.id ||
            r.points.some(p => dist(p,slip.position)<1)));
    }
    for (const gate of gates) {
        const inbound = routes.filter(r => r.to===gate.id);
        const origins = new Set(inbound.map(r => r.from));
        assert.ok(origins.size>=3);
        for (const r of inbound) {
            assert.deepEqual(r.points[0],sites.find(s => s.id===r.from).position);
            assert.deepEqual(r.points.at(-1),gate.position);
            assert.ok(dist(r.points.at(-2),gate.position)>375);
            const axis = vec(r.points.at(-2)).sub(vec(gate.position)).normalize();
            assert.ok(axis.dot(vec(gate.axis))>.999);
        }
        let pairs = 0;
        for (const from of origins) {
            const open = inbound.find(r => r.from===from && !r.covered);
            const covered = inbound.find(r => r.from===from && r.covered);
            if (!open || !covered) continue;
            pairs++;
            const fast = concealment(host,open), hidden = concealment(host,covered);
            t.diagnostic(from+' to '+gate.id+', open and covered '+[length(open),length(covered)].map(Math.round).join('/')+
                ' km, blocked sightlines '+[fast,hidden].map(x => Math.round(100*x)+'%').join('/')+'.');
            assert.ok(length(covered)>length(open)*1.05);
            assert.ok(hidden>fast+.10);
        }
        assert.ok(pairs>=2,gate.id);
    }
});

test('courses on the rounded public chart connect every site and gate without crossing an intermediate gate', () => {
    const {host,layout:{sites,routes,gates,slips}} = field(718);
    const chart = {sites:sites.map(({id,position}) => ({id,position})),
        routes:routes.map(r => ({...r,points:r.points.map(p => p.map(Math.round))}))};
    const original = structuredClone(chart);
    const all = [...chart.sites,...gates];
    for (const start of all) for (const end of all) {
        if (start===end) continue;
        const fast = courseTo(chart,start.position,end);
        const safe = courseTo(chart,start.position,end,true);
        const label = start.id+' to '+end.id;
        assert.equal(fast.choice,safe.choice,label);
        if (fast.choice) {
            assert.ok(!fast.covered && safe.covered,label);
            assert.ok(pathLength(safe.points)>pathLength(fast.points),label);
        }
        for (const route of [fast,safe]) {
            const {points} = route;
            assert.equal(points[0],start.position);
            assert.equal(points.at(-1),end.position);
            assert.ok(points.length>2 && pathLength(points)<=dist(start.position,end.position)*2,label);
            assert.equal(new Set(points.map(p => p.join())).size,points.length,label+' doubles back');
            assert.ok(!points.slice(1,-1).some(p => gates.some(g => dist(g.position,p)<1)),label);
            const reverse = courseTo(chart,end.position,start,route.covered).points.reverse();
            assert.deepEqual(reverse,points,label);
            for (const {start:a,end:b} of lines(route)) assert.ok(corridorClear(host,a,b),label);
        }
    }
    const [carrier] = sites;
    assert.ok(all.some(s=>courseTo(chart,s.position,gates[0]).choice));
    const departing = at(gates[0].position,gates[0].axis,180).toArray();
    const outbound = courseTo(chart,departing,carrier);
    assert.ok(outbound.points.length>2 && dist(outbound.points[1],gates[0].position)>375);
    for (const slip of slips) {
        for(const start of all) for(const covered of [true,false]){
            const route=courseTo(chart,start.position,slip,covered);
            const label=start.id+' to exit '+slip.id;
            assert.ok(route.points.length>2,label);
            assert.equal(route.points.at(-1),slip.position);
            for(const {start:a,end:b} of lines(route))assert.ok(corridorClear(host,a,b),label);
        }
        for(const end of [...all,...slips]){
            if(end===slip)continue;
            const outbound=courseTo(chart,slip.position,end,false,slips);
            const label=slip.id+' back to '+end.id;
            assert.ok(outbound.points.length>2,label);
            for(const {start:a,end:b} of lines(outbound))assert.ok(corridorClear(host,a,b),label);
        }
        // A private flight plan must never change the shared chart.
        const {id,position}=slip;
        assert.deepEqual(courseTo(chart,carrier.position,{id,position},true),{points:[carrier.position,position]});
    }
    assert.deepEqual(chart,original);
});

test('off-chart flights, excessive detours and gate shortcuts leave pilots a direct bearing', () => {
    const a = {id:'start',position:[0,0,0]}, b = {id:'goal',position:[1000,0,0]};
    const detour = {id:'far',position:[500,3000,0]};
    const routes = [a,b].flatMap(site => [
        {from:site.id,to:'far',points:[site.position,detour.position]},
        {from:site.id,to:'A',points:[site.position,[500,0,0]]},
    ]);
    const chart = {sites:[a,b,detour],routes};
    for (const pos of [a.position,[0,0,5000]]) {
        assert.deepEqual(courseTo(chart,pos,b,true),{points:[pos,b.position]});
    }
});

test('every local wreck module contains its actual steel and leaves its listed doors navigable',()=>{
    const {host,layout}=field(718);
    const obstacles=host.activeFieldObstacles(),owner=new Map();
    for(const piece of host.graveyard){
        if(piece.interiorPart || piece.id.startsWith('structure-'))owner.set(piece.id,piece.attachedWreckId);
    }
    const p=new Vector3(), q=new Quaternion();
    for(const wreck of host.driftField.wrecks) {
        const name=Object.keys(HULLS).find(id=>'concord-'+HULLS[id].name+'-wreck'===wreck.id);
        const site=layout.sites.find(s=>s.id===name);
        const origin=site?vec(site.position):vec(wreck.local).add(vec(DRIFT_CENTER));
        const half=wreck.class==='frigate'?FRIGATE_HALF:[32,22,28];
        const config=HULLS[name] ?? {min:half.map(v=>-v),max:half};
        const bounds=new Box3(vec(config.min),vec(config.max));
        const turn=new Quaternion().setFromEuler(new Euler(...wreck.rotation)),inverse=turn.clone().invert();
        const bodies=obstacles.filter(o=>(o.modelWreckId??owner.get(o.id))===wreck.id);
        assert.ok(bodies.length>0,wreck.id);
        for(const o of bodies){
            const {qx,qy,qz,qw}=o.box;
            q.set(qx,qy,qz,qw);
            const offset=new Vector3(o.x,o.y,o.z).sub(origin);
            for(let i=0;i<o.meshVerts.length;i+=3){
                p.fromArray(o.meshVerts,i).applyQuaternion(q).add(offset).applyQuaternion(inverse);
                assert.ok(bounds.containsPoint(p),o.id);
            }
        }
        if(!site)continue;
        // A 39-unit sphere every 12 covers a 38-unit swept radius,
        // sufficient for a 32-unit hull after rounding in all three axes.
        const collision=clearance({activeFieldObstacles:()=>bodies});
        for(const port of config.ports) {
            const end=vec(port).applyQuaternion(turn).add(origin);
            assert.equal(collision(origin,end,39),undefined,name+' port '+port);
            for(const slot of site.slots.slice(1)){
                const d=new Line3(origin,end).closestPointToPoint(vec(slot),true,p).distanceTo(vec(slot));
                assert.ok(d>=53,name+' slot by '+port);
            }
        }
    }
});

test('proxies, distant hulls, ruptures, equipment and navigation follow the same transformed model',()=>{
    const {host,layout}=field(941);
    const {wrecks}=host.driftField;
    const colliders=graveyardCollidersFor(wrecks), motions=wreckMotions(wrecks);
    const horizon=new FieldHorizon({children:[{material:new MeshStandardMaterial()}]},[],wrecks);
    const roadmap=requestFieldRoadmap(host,layout.sites[0].position,true);
    const nominal=wreckDressingPlacements(), shifted=wreckDressingPlacements(wrecks);
    assert.ok(shifted.length && shifted.length===nominal.length);
    for(const [i,mark] of shifted.entries()){
        const before=new Vector3().setFromMatrixPosition(nominal[i].matrix).add(vec(DRIFT_CENTER));
        const after=new Vector3().setFromMatrixPosition(mark.matrix).add(vec(DRIFT_CENTER));
        assert.ok(dist(after.toArray(),motions.get(mark.wreck).point(before.toArray()))<1e-6);
    }
    for(const w of wrecks){
        const origin=vec(w.local).add(vec(DRIFT_CENTER));
        assert.ok(horizon.field.wrecks.get(w.id).bounds.center.distanceTo(origin)<1e-6);
        const proxy=createCollisionWreck(w,DRIFT_CENTER,colliders,null);
        assert.ok(proxy.position.distanceTo(origin)<1e-6);
        proxy.updateMatrixWorld();
        const vertices=proxy.children[0].geometry.attributes.position;
        let offset=0;
        for(const c of colliders.filter(c=>c.modelWreckId===w.id)){
            const original=GRAVEYARD_MODEL_COLLIDERS.find(o=>o.id===c.id);
            assert.equal(c.meshVerts,original.meshVerts);
            assert.equal(c.meshIndices,original.meshIndices);
            assert.ok(dist(c.position,motions.get(w.id).point(original.position))<1e-6);
            const rendered=new Vector3().fromBufferAttribute(vertices,offset).applyMatrix4(proxy.matrixWorld);
            const physical=new Vector3().fromArray(c.meshVerts).applyQuaternion(new Quaternion(...c.quaternion)).add(vec(c.position));
            assert.ok(rendered.distanceTo(physical)<.001,c.id);
            offset+=c.meshVerts.length/3;
        }
        assert.equal(vertices.count,offset);
        if(!w.interior)continue;
        const bay=vec(w.interior.center).multiplyScalar(w.scale).applyQuaternion(proxy.quaternion).add(origin);
        assert.ok(nearest(bay.toArray(),layout.sites.map(s=>s.position))<1e-6);
        assert.ok(roadmap.portals.some(chain=>nearest(bay.toArray(),chain)<56));
    }
});

test('rematches change relative distances, rotations, access, flight choices and gate mouths while practice keeps its old chart',()=>{
    const {layout:practice,host:old}=field(175,true);
    assert.equal(old.driftField.wrecks,undefined);
    assert.ok(old.graveyard.filter(p=>p.id.startsWith('drift-')).length<250);
    const reserve=assembleDrift(practice,'drift-reserve');
    assert.ok(reserve?.layout.compartment.lanes.length);
    assert.ok(reserve.layout.sites.every(s=>s.anchor.lanes.length));
    assert.deepEqual(practice,createDriftLayout({match:{seed:175,round:8,settings:{driftPractice:true}}}));
    const fixed=practice.routes.find(r=>r.from==='carrier'&&r.to==='battleship'&&r.covered);
    const clear=clearance(old);
    for(const [i,d] of [[4,[-1,0,0]],[4,[0,1,0]],[7,[0,-1,0]]]){
        assert.equal(clear(vec(fixed.points[i]),at(fixed.points[i],d,600),32),undefined);
    }
    const oldVia=courseTo(practice,practice.sites[1].position,practice.gates[0]);
    assert.ok(oldVia.choice && oldVia.points.some(p=>dist(p,practice.sites[0].position)<1));
    const networks=new Set(), ranges=[], turns=[], doors=new Set();
    for(let round=1;round<=12;round++){
        const match={seed:175,round};
        const session={graveyard:[],wreckNodes:[]};
        const layout=prepareDriftField(session,match);
        assert.deepEqual(layout,createDriftLayout({match}));
        const {sites,starts,gates,slips,routes}=layout;
        for(const s of sites){
            assert.equal(s.slots.length,3);
            doors.add(s.access);
        }
        assert.equal(new Set(sites.map(s=>s.access)).size,3);
        networks.add(routes.map(r=>r.from+'-'+r.to).sort().join());
        ranges.push([dist(sites[0].position,sites[1].position),dist(sites[0].position,sites[4].position),
            dist(starts[0].position,starts[1].position),...[...gates,...slips].map(g=>dist(g.position,sites[2].position))]);
        const [battle,carrier]=session.driftField.wrecks;
        const axis=w=>new Vector3(1,0,0).applyEuler(new Euler(...w.rotation));
        turns.push(axis(battle).dot(axis(carrier)));
    }
    const spread=ns=>Math.max(...ns)-Math.min(...ns);
    for(const i of ranges[0].keys())assert.ok(spread(ranges.map(a=>a[i]))>600,'range '+i);
    assert.ok(spread(turns)>1.3);
    assert.ok(networks.size>=10);
    assert.deepEqual([...doors].sort(),['damaged','intact','sealed']);
});

test('auxiliary doors change physical access while incident sockets and the bay remain clear',()=>{
    for(const seed of [175,718,941]){
        const {host,layout}=field(seed);
        const collision=clearance(host);
        for(const s of layout.sites) {
            const {position,normal}=s.passage;
            const a=vec(s.position), b=at(position,normal,270);
            const door=host.firstObstacleHitInfo(a,b);
            if(s.access==='sealed')assert.equal(door?.obstacle.id,'drift-bay-'+s.id+'-door');
            else {
                assert.equal(door,undefined);
                assert.equal(collision(a,b,32),undefined,s.id+' secondary passage');
            }
            const anchor=s.anchor;
            assert.equal(collision(vec(anchor.position),at(anchor.position,anchor.normal,260),120),undefined,s.id+' anchor');
        }
        const {position,normal,side}=layout.compartment;
        assert.ok(Math.abs(vec(normal).dot(vec(side)))<1e-7);
        assert.equal(collision(vec(position),at(position,normal,390),80),undefined);
        for(const d of [-60,-24,0,65,115]){
            const p=at(position,side,d);
            assert.equal(collision(p,p.clone().addScaledVector(vec(normal),60),24),undefined);
        }
        const door=new DriftBay(layout.compartment);
        const approach=vec(door.point(-24,0,360)),prize=vec(door.point(-24,0,-44));
        assert.ok(door.blocks(approach,prize));
        door.move({open:true},0);
        assert.ok(!door.blocks(approach,prize));
        assert.equal(collision(approach,prize,23),undefined);
        for(const r of [...layout.routes,...layout.slips.flatMap(s=>s.lanes)])for(const line of lines(r)){
            assert.ok(!door.blocks(line.start,line.end));
        }
    }
});

test('disclosed fixes and the bay use reversible private branches with the steel and door in place',()=>{
    for(const seed of [175,718,941,9401]){
        const {layout,host}=field(seed);
        const {sites,slips,gates,routes,compartment}=layout;
        const chart={sites:sites.map(({id,position})=>({id,position})),
            routes:routes.map(r=>({...r,points:r.points.map(p=>p.map(Math.round))}))};
        const original=structuredClone(chart),collision=clearance(host);
        const door=host.driftBay=new DriftBay(compartment);
        const fix=(id,site,frame)=>({id,site,position:frame.approach,lanes:frame.lanes,frame});
        const fixes=[fix('bay','carrier',compartment),...sites.map(s=>fix('fix-'+s.id,s.id,s.anchor))];
        const known=[...gates,...slips,...fixes];
        for(const target of fixes){
            const {id,site,frame,position,lanes}=target;
            assert.equal(lanes.length,1);
            const [r]=lanes;
            const source=sites.find(s=>s.id===site);
            assert.equal(r.from,site);
            assert.equal(r.to,id);
            assert.deepEqual(r.points[0],source.position);
            assert.deepEqual(r.points.at(-1),position);
            assert.ok(dist(position,at(frame.position,frame.normal,180).toArray())<1e-6);
            const departure=courseTo(chart,position,source,false,known);
            assert.equal(departure.points.at(-1),source.position);
            assert.ok(departure.points.length>2);
            for(const line of lines(r)) {
                assert.equal(collision(line.start,line.end,32),undefined,id+' approach');
                assert.ok(corridorClear(host,line.start,line.end),id+' clearance');
                assert.ok(!door.blocks(line.start,line.end),id+' crosses closed door');
                for(const other of fixes){
                    const p=vec(other.frame.position);
                    assert.ok(line.closestPointToPoint(p,true,new Vector3()).distanceTo(p)>(other.id==='bay'?130:35)+32,id+' clips '+other.id);
                }
            }
            // Every ordered pair, including slip to fix and fix to fix.
            for(const start of [...chart.sites,...known])if(start!==target) {
                for(const covered of [false,true]){
                    const inbound=courseTo(chart,start.position,target,covered,known);
                    const outbound=courseTo(chart,position,start,covered,known);
                    for(const path of [inbound,outbound]){
                        assert.ok(path.points.length>2,seed+' '+start.id+' / '+id);
                        for(const {start:a,end:b} of lines(path)){
                            assert.ok(corridorClear(host,a,b),seed+' '+start.id+' / '+id);
                        }
                    }
                    assert.equal(inbound.points.at(-1),position);
                    assert.equal(outbound.points.at(-1),start.position);
                }
            }
            assert.deepEqual(courseTo(chart,source.position,{id,position}),{points:[source.position,position]});
        }
        assert.deepEqual(chart,original);
    }
});
