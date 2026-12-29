import {dist2,km} from './driftRules.js';

export function nearestSite(chart,position){
    let best,range=Infinity;
    for(const site of chart.sites){
        const d=dist2(site.position,position);
        if(d<range){range=d;best=site;}
    }
    return best;
}

export function pathLength(points){
    let d=0;
    for(let i=1;i<points.length;i++)d+=km(points[i-1],points[i]);
    return d;
}

function onLeg(a,b,position) {
    const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
    const x=position[0]-a[0], y=position[1]-a[1], z=position[2]-a[2];
    const along=x*dx+y*dy+z*dz, lengthSq=dx*dx+dy*dy+dz*dz;
    return lengthSq>0 && along>=0 && along<=lengthSq && x*x+y*y+z*z-along*along/lengthSq<=80**2;
}

// A pilot may leave a plotted route to fight or take a shortcut. Only
// rejoin at an actual passage, on a later leg, or inside the destination
// area. Proximity on the flat chart alone is insufficient in a wreck.
export function rejoinLeg(points,leg,position) {
    if (leg>=points.length-1 || dist2(position,points[leg])<=230**2
        || onLeg(points[leg-1],points[leg],position)) return leg;
    for (let i=points.length-1;i>leg;i--) {
        const a=points[i-1], b=points[i];
        if (dist2(position,b)<=(i===points.length-1?480**2:120**2) || onLeg(a,b,position)) return i;
    }
    return leg;
}

// One immutable public chart per fitting. The gate schedule and private
// discoveries never enter this graph. A gate can start or end a course,
// but going through one to reach another wreck could end a pilot's raid.
const graphs = new WeakMap();
const discoveries = new WeakMap();

const isFix=id=>id==='bay' || typeof id==='string' && id.startsWith('fix-');

// Private fixes and emergency exits are endpoints. Cache only the two
// branches actually in use, never all permutations of a pilot's discoveries.
function recordedExit(chart,exit){
    let known=discoveries.get(chart);
    if(!known)discoveries.set(chart,known=new Map());
    if(!known.has(exit.id)){
        known.set(exit.id,{...chart,recorded:exit.id,routes:chart.routes.concat(exit.lanes)});
    }
    return known.get(exit.id);
}
// Two legs can share a mouth outside a bay. Treat it as a junction so a
// connecting flight never doubles back into the bay. A ring approach stays
// private to its lane. It cannot become a shortcut through a live gate.
function graph(chart) {
    if (graphs.has(chart)) return graphs.get(chart);
    const nodes=new Map();
    let edgeId=0;
    function node(id,position,gate=false) {
        if(!nodes.has(id))nodes.set(id,{id,position,gate,edges:[]});
        return nodes.get(id);
    }
    for(const s of chart.sites)node(s.id,s.position);
    for(const {from,to,points,covered} of chart.routes) {
        let a=node(from,points[0],true);
        const end=node(to,points.at(-1),true);
        for(let i=1;i<points.length;i++){
            const p=points[i];
            const key=end.gate && !isFix(end.id) && i===points.length-2 ? Symbol() : p.map(Math.round).join();
            const b=i===points.length-1 ? end : node(key,p);
            if(a===b)continue;
            // Preserve a symmetric tie break when two paths round to
            // exactly the same kilometre on the wire chart.
            edgeId++;
            const distance=km(a.position,b.position)+edgeId*1e-8;
            a.edges.push({to:b,distance,covered});
            b.edges.push({to:a,distance,covered});
            a=b;
        }
    }
    graphs.set(chart,nodes);
    return nodes;
}

// Shortest paths back from this destination, once per immutable chart.
// Double the cost of exposed legs when comparing sheltered approaches.
// A straight-line detour limit would cut through closed hulls on a raid
// with narrow breaks, particularly when approaching a private exit.
function paths(goal,sheltered) {
    const key=sheltered?'sheltered':'fast';
    if(goal[key])return goal[key];
    const tree=goal[key]=new Map([[goal,{cost:0,distance:0,open:0}]]);
    const queue=new Set([goal]);
    while(queue.size) {
        let current,low=Infinity;
        for(const candidate of queue) {
            const {cost}=tree.get(candidate);
            if(cost<low){current=candidate;low=cost;}
        }
        queue.delete(current);
        const path=tree.get(current);
        for(const edge of current.edges) {
            const next=edge.to;
            const distance=path.distance+edge.distance,open=path.open+(edge.covered?0:edge.distance);
            const cost=distance+(sheltered?open:0);
            if(cost >= (tree.get(next)?.cost??Infinity))continue;
            tree.set(next,{distance,open,cost,via:current});
            if(!next.gate)queue.add(next);
        }
    }
    return tree;
}

export function courseTo(chart,position,destination,covered=false,knownGates) {
    // When leaving an emergency ring, take its protected side passage back
    // out too. A pilot who found it might not have a key to use it.
    let departure,nearest=1450**2;
    if(knownGates)for(const g of knownGates){
        if(!g.lanes || g.id===destination.id)continue;
        const d=dist2(position,g.position);
        if(d<nearest){nearest=d;departure=g;}
    }
    if(departure)chart=recordedExit(chart,departure);
    if(destination.lanes && chart.recorded!==destination.id)chart=recordedExit(chart,destination);
    const direct = {points:[position,destination.position]};
    // A tug fix is approximate. Use the lanes to the surrounding pocket,
    // with an unmarked search area for the final approach.
    if(destination.id==='tug'){
        const pocket=nearestSite(chart,destination.position);
        if(pocket && dist2(pocket.position,destination.position)<420**2 && dist2(position,pocket.position)>500**2){
            const route=courseTo(chart,position,pocket,covered);
            route.points.push(destination.position);
            return route;
        }
    }
    const nodes = graph(chart), goal = nodes.get(destination.id);
    if (!goal) return direct; // an uncharted fix
    // The departure point is deliberately far from all loot. Stay in
    // the cleared corridor until its first junction, even if a closer
    // exit lies on the other side of a wall of armoured plates.
    const entry=chart.entry;
    if(entry && dist2(position,entry.aim)>170**2){
        const {aim,position:origin}=entry;
        const length=Math.sqrt(dist2(origin,aim));
        if(Math.sqrt(dist2(position,origin))+Math.sqrt(dist2(position,aim))<length+16){
            const mouth=nearestSite(chart,aim);
            if(mouth && dist2(mouth.position,aim)<4){
                if(mouth.id===destination.id)return direct;
                const route=courseTo(chart,mouth.position,destination,covered);
                route.points.unshift(position);
                return route;
            }
        }
    }
    let start, range=1450**2;
    for(const node of nodes.values()){
        const d=dist2(position,node.position);
        if(d<range){range=d;start=node;}
    }
    if(!start || start===goal)return direct;
    const fast=paths(goal,false),safe=paths(goal,true);
    const shortest=fast.get(start),longer=safe.get(start);
    const straight=Math.sqrt(dist2(position,destination.position));
    const privateLeg=isFix(start.id) || isFix(goal.id);
    if(!shortest || (!privateLeg && range<4 && shortest.distance>straight*3.5))return direct;
    const choice=longer.distance>shortest.distance+.5 && longer.distance<=shortest.distance*1.7
        && longer.distance<straight*(chart.recorded?2.75:1.99);
    const selected=covered && choice ? safe : fast;
    const points=[position];
    if((!start.gate && range>115**2) || (isFix(start.id) && range>45**2))points.push(start.position);
    for(let n=selected.get(start).via;n!==goal;n=selected.get(n).via)points.push(n.position);
    points.push(destination.position);
    return {points,choice,covered:choice?covered:shortest.open===0};
}

// Validate the graph pilots actually receive. Include both directions of
// both discoveries without exposing their approaches on the shared chart.
export function connectedChart(layout) {
    const chart={sites:layout.sites,routes:layout.routes.map(r=>({...r,points:r.points.map(p=>p.map(Math.round))}))};
    const publicGraph=graph(chart);
    const all=[...layout.sites,...layout.gates];
    function within(nodes,from,to,limit) {
        const path=paths(nodes.get(to.id),false).get(nodes.get(from.id));
        return path && path.distance<Math.sqrt(dist2(from.position,to.position))*limit;
    }
    for(let i=1;i<all.length;i++)for(let j=0;j<i;j++){
        if(!within(publicGraph,all[i],all[j],1.99))return false;
    }
    for(const exit of layout.slips){
        const nodes=graph(recordedExit(chart,exit));
        for(const from of all)if(!within(nodes,from,exit,2.7))return false;
    }
    const [a,b]=layout.slips;
    return within(graph(recordedExit(recordedExit(chart,a),b)),a,b,3.35);
}
