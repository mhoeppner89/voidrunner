// Geometry only. No pilots, renderer, simulation or files. For speed the
// default omits loose fragments, so incidental cover cannot mask a bad
// pocket. --full also builds the seeded debris and sweeps every flight lane.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { Vector3 } from 'three';
import { generateGraveyardPieces } from '../../../src/game/worldData.js';
import { corridorClear } from '../../../src/game/fieldRoadmap.js';
import { DRIFT_CENTER, DRIFT_RADIUS, prepareDriftField } from '../../../src/game/multiplayer/driftLayout.js';
import { DriftBay } from '../../../src/game/multiplayer/driftBay.js';
import { MatchField } from '../../../src/game/multiplayer/matchField.js';
import { courseTo } from '../../../src/game/multiplayer/driftCourse.js';
import { dist2 } from '../../../src/game/multiplayer/driftRules.js';

const {values}=parseArgs({options:{
    seeds:{type:'string',default:'2000'},first:{type:'string',default:'0'},
    round:{type:'string',default:'1'},full:{type:'boolean'},
}});
const n=Number(values.seeds),first=Number(values.first),round=Number(values.round);
assert([first,n,round].every(Number.isSafeInteger) && first>=0 && n>0 && round>0);
const vec=p=>new Vector3(...p);
const shapes=new Set(), connections=new Set(), times=[];
let space=Infinity,loot=Infinity,nearestGate=Infinity,clear=0,privateLegs=0,mostBytes=0;
const clock=performance.now();
for(let seed=first;seed<first+n;seed++) {
    const source={graveyard:values.full?generateGraveyardPieces(seed):[],wreckNodes:[]};
    const t=performance.now();
    const layout=prepareDriftField(source,{seed,round});
    times.push(performance.now()-t);
    const {starts,sites,routes,gates,slips}=layout;
    assert.ok(source.driftField.wrecks,seed+' fell back to practice');
    const host=new MatchField({...source,asteroids:[],regional:[],derelicts:[],
        instanceId:'mourning-line',systemId:'helios-verge',position:DRIFT_CENTER});
    const exits=[...gates,...slips];
    const slots=sites.flatMap(s=>s.slots);
    const seat=starts.slice(0,4);
    for(const [i,s] of starts.entries()){
        assert.ok(dist2(s.position,DRIFT_CENTER)<(DRIFT_RADIUS-250)**2,seed+' outside');
        assert.ok(corridorClear(host,vec(s.position),vec(s.aim)),seed+' departure '+i);
        for(let j=0;j<i;j++){
            const p=starts[j].position;
            assert.ok(host.lineBlocked(vec(s.position),vec(p)),seed+' visible '+i+' '+j);
            assert.ok(dist2(p,s.position)>=1750**2,seed+' spawn gap');
        }
    }
    for(const [i,s] of seat.entries()){
        for(const target of seat.slice(0,i))space=Math.min(space,dist2(s.position,target.position));
        for(const slot of slots)loot=Math.min(loot,dist2(s.position,slot));
        for(const g of exits)nearestGate=Math.min(nearestGate,dist2(s.position,g.position));
    }
    assert.ok(space>=3200**2 && loot>=1200**2 && nearestGate>=1750**2,seed+' distribution');
    for(const slip of slips)assert.ok(host.lineBlocked(vec(DRIFT_CENTER),vec(slip.position)),seed+' exposed '+slip.id);
    for(const s of sites){
        const {position,normal}=s.passage;
        const end=vec(position).addScaledVector(vec(normal),270);
        assert.equal(host.lineBlocked(vec(s.position),end),s.access==='sealed',seed+' access '+s.id);
        for(const g of exits)for(const slot of s.slots)assert.ok(dist2(slot,g.position)>1800**2,seed+' loot by gate');
    }
    const graph={sites,routes:routes.map(r=>({...r,points:r.points.map(p=>p.map(Math.round))}))};
    const all=[...sites,...exits];
    for(const a of all)for(const b of all)if(a!==b){
        const course=courseTo(graph,a.position,b,false,slips);
        assert.ok(course.points.length>2,seed+' missing '+a.id+' to '+b.id);
        clear++;
    }
    const fixes=[layout.compartment,...sites.map(s=>s.anchor)].map(frame=>({
        id:frame.lanes[0].to,position:frame.approach,lanes:frame.lanes,
    }));
    mostBytes=Math.max(mostBytes,JSON.stringify(fixes).length);
    const bay=new DriftBay(layout.compartment);
    for(const fix of fixes){
        const {from,points}=fix.lanes[0];
        const start=sites.find(s=>s.id===from);
        for(let i=1;i<points.length;i++){
            const a=vec(points[i-1]),b=vec(points[i]);
            assert.ok(!bay.blocks(a,b) && corridorClear(host,a,b),seed+' approach '+fix.id);
            privateLegs++;
        }
        assert.ok(courseTo(graph,start.position,fix).points.length>2,seed+' to '+fix.id);
        assert.ok(courseTo(graph,fix.position,start,false,fixes).points.length>2,seed+' from '+fix.id);
        clear+=2;
    }
    if(values.full){
        for(const {points} of [...graph.routes,...slips.flatMap(s=>s.lanes)])for(let i=1;i<points.length;i++){
            assert.ok(corridorClear(host,vec(points[i-1]),vec(points[i])),seed+' blocked '+points[i]);
        }
    }
    shapes.add(sites.map((s,i)=>Math.round(Math.sqrt(dist2(s.position,sites[(i+1)%sites.length].position)))).join());
    connections.add(routes.map(r=>r.from+'-'+r.to).sort().join());
}
times.sort((a,b)=>a-b);
console.log(JSON.stringify({first,seeds:n,round,full:!!values.full,distinctShapes:shapes.size,distinctNetworks:connections.size,
    courses:clear,privateLegs,mostBytes,minRival:Math.sqrt(space)|0,minLoot:Math.sqrt(loot)|0,minGate:Math.sqrt(nearestGate)|0,
    setupMs:[.5,.95,.99].map(q=>Number(times[Math.floor(n*q)].toFixed(2))),
    elapsedSeconds:Number(((performance.now()-clock)/1000).toFixed(2))},null,2));
