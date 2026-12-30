// The flight computer can follow the known bends of a bore or a wreck.
// Only build a course on an explicit chart/drive command. There is no
// autopilot here, and being off course never changes where a jump is legal.
import {Vector3} from 'three';
import {LOCATIONS} from './data.js';
import {MOURNING_RUNS} from './mourningCorridors.js';
import {SHARDBELT_PASSAGES} from './asteroidRoutes.js';
import {CRUCIBLE, main, east, west, galleryBypass} from './locations/crucibleLayout.js';
import {corridorClear} from './fieldRoadmap.js';
import {distanceSq} from './sensors.js';
import {FIELD_FRINGE} from './fieldLanes.js';

const charts = new Map();
const vec = point => new Vector3(...point);
const chartOrigin = field => LOCATIONS[field].position;
// Adjacent samples in a surveyed passage are joined. Shared endpoints are
// the only places where turning into another passage is assumed possible.
function chart(field) {
    if (charts.has(field)) return charts.get(field);
    const runs = field==='mourning-line' ? MOURNING_RUNS.map(r=>r.points)
        : field==='shardbelt' ? SHARDBELT_PASSAGES.map(r=>r.points.filter((p,i)=>!(i%2)))
        : field===CRUCIBLE ? [main,west,east,galleryBypass]
        : [[[0,0,-4100],[0,0,-2000],[0,0,0],[0,0,2000],[0,0,4100]]];
    const nodes=[], edges=[], ids=new Map();
    function node(p) {
        const key=p.join(',');
        if (ids.has(key)) return ids.get(key);
        const id=nodes.length;
        ids.set(key,id);
        nodes.push(vec(p).add(vec(chartOrigin(field))));
        edges.push([]);
        return id;
    }
    for (const run of runs) {
        let prev;
        for (const p of run) {
            const id=node(p);
            if (prev!==undefined && prev!==id) {
                edges[id].push(prev);
                edges[prev].push(id);
            }
            prev=id;
        }
    }
    const result={nodes,edges};
    charts.set(field,result);
    return result;
}

// A direct bearing is ideal in open space. At a wall, try joining the
// nearest visible passage, checking actual geometry on both entry and exit.
// A failed solve leaves the pilot free to choose a different exit.
export function departureCourse(session, lane) {
    const pos=vec(session.save.player.position), goal=vec(lane.position);
    if (corridorClear(session,pos,goal)) return [lane.position];
    const {nodes,edges}=chart(lane.field);
    const rank = p => nodes.map((node,id)=>({id,d:node.distanceTo(p)})).sort((a,b)=>a.d-b.d);
    const connect = p => {
        const matches=[];
        for (const {id,d} of rank(p)) {
            if (matches.length>=3) break;
            if (d<8 || corridorClear(session,p,nodes[id])) matches.push({id,d});
        }
        return matches;
    };
    const roots=connect(pos), ends=connect(goal);
    if (!roots.length || !ends.length) return null;
    const cost=new Float64Array(nodes.length).fill(Infinity);
    const prev=new Int16Array(nodes.length).fill(-1);
    const done=new Uint8Array(nodes.length);
    for (const {id,d} of roots) cost[id]=d;
    let best=-1, shortest=Infinity;
    for (;;) {
        let id=-1, distance=shortest;
        for (let i=0;i<cost.length;i++) if (!done[i] && cost[i]<distance) {
            id=i;
            distance=cost[i];
        }
        if (id===-1) break;
        done[id]=1;
        for (const exit of ends) if (id===exit.id && distance+exit.d<shortest) {
            shortest=distance+exit.d;
            best=id;
        }
        for (const other of edges[id]) {
            if (done[other]) continue;
            const score=distance+nodes[id].distanceTo(nodes[other]);
            if (score>=cost[other] || !corridorClear(session,nodes[id],nodes[other])) continue;
            cost[other]=score;
            prev[other]=id;
        }
    }
    if (best<0) return null;
    const route=[lane.position];
    for (let id=best;id!==-1;id=prev[id]) route.unshift(nodes[id].toArray());
    // String-pull only across real, clear flight paths. A moving obstruction
    // can still intervene, so each handoff is checked in flight.
    const short=[];
    let from=pos;
    for (let i=0;i<route.length;i++) {
        let j=route.length-1;
        while (j>i && !corridorClear(session,from,vec(route[j]))) j--;
        short.push(route[j]);
        from=vec(route[j]);
        i=j;
    }
    return short;
}

export function followBend(session,course) {
    const p=session.save.player.position;
    if (course.index+1>=course.path.length || distanceSq(p,course.path[course.index])>140**2) return;
    if (session.save.world.time<course.checkAt) return;
    course.checkAt=session.save.world.time+.12;
    if (corridorClear(session,vec(p),vec(course.path[course.index+1]))) course.index++;
}

export function rimBearing(session,field) {
    const p=vec(session.save.player.position);
    const location=LOCATIONS[field], center=vec(location.position);
    const out=p.clone().sub(center);
    if (out.lengthSq()<1) out.set(0,1,0);
    out.normalize();
    // Try the closest edge first. A ship inside rock may have to emerge
    // through a bore, so the direct rim is only offered on a clear bearing.
    const lateral=out.clone().cross(Math.abs(out.y)<.8 ? new Vector3(0,1,0) : new Vector3(1,0,0)).normalize();
    const up=lateral.clone().cross(out);
    for (const side of [null,up,lateral,up.clone().negate(),lateral.clone().negate()]) {
        const direction=out.clone();
        if (side) direction.addScaledVector(side,.62).normalize();
        const point=center.clone().addScaledVector(direction,location.radius+FIELD_FRINGE+65);
        if (corridorClear(session,p,point)) return {id:'field-exit-rim', field, name:['Open space','Freier Raum'],
            rim:true, position:point.toArray()};
    }
}
