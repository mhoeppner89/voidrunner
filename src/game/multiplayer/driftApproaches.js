import { center, DRIFT_RADIUS, intersects, up, vec } from './driftGeometry.js';

// Add a private branch only after the public network and every bank of
// armour are fixed. Fit the branch through those same solids. Loose pieces
// are fitted last, including their full motion over a raid.
const clearance=40;
const offsets=[340,730,1280,1840];
const inside=p=>p.distanceToSquared(center)<(DRIFT_RADIUS-55)**2;
function branch(field,site,anchor,id) {
    const target=vec(anchor.position).addScaledVector(vec(anchor.normal),180);
    // A bend is at most the largest lateral offset beyond its chord.
    const reach=clearance+offsets.at(-1)+Math.max(target.distanceTo(site.p),...site.ports.map(p=>p.distanceTo(site.p)));
    const obstacles=field.bodies.filter(b=>b.position.distanceToSquared(site.p)<(b.radius+reach)**2);
    function clear(a,b,skip) {
        for(const o of obstacles)if(o!==skip && intersects(a,b,o,clearance))return false;
        return true;
    }
    const closest=(a,b)=>a.distanceTo(site.p)+a.distanceTo(target)-b.distanceTo(site.p)-b.distanceTo(target);
    const ports=site.ports.filter(p=>clear(site.p,p,site.body)).sort(closest);
    let path;
    for(const port of ports)if(clear(port,target)){
        path=[site.p,port,target];
        break;
    }
    // A site on the opposite side of a hull may need to turn around
    // corners of the broadside. Try small deviations first, then reach
    // farther around it in a different plane.
    if(!path)for(const radius of offsets){
        let best=Infinity;
        for(const port of ports){
            const axis=target.clone().sub(port).normalize();
            const radial=axis.clone().cross(up).setLength(radius);
            for(let i=0;i<12;i++){
                radial.applyAxisAngle(axis,2.39996323);
                const a=port.clone().lerp(target,.27).add(radial);
                if(!inside(a) || !clear(port,a))continue;
                const b=port.clone().lerp(target,.73).add(radial);
                const direct=clear(a,target);
                if(!direct && (!inside(b) || !clear(a,b) || !clear(b,target)))continue;
                const d=site.p.distanceTo(port)+port.distanceTo(a)+(direct?a.distanceTo(target):a.distanceTo(b)+b.distanceTo(target));
                if(d<best){
                    best=d;
                    path=direct?[site.p,port,a,target]:[site.p,port,a,b,target];
                }
                break;
            }
        }
        if(path)break;
    }
    if(!path)return false;
    for(let i=1;i<path.length;i++)field.lanes.push({a:path[i-1],b:path[i],r:53});
    anchor.approach=target.toArray();
    const points=path.map((p,i)=>i===path.length-1 ? anchor.approach : i ? p.toArray().map(Math.round) : p.toArray());
    anchor.lanes=[{from:site.id,to:id,points,covered:false}];
    return true;
}

export function approachLanes(field){
    // For ordinary flights the entire work area was kept free. For the
    // final approach allow entry until the hardware's physical clearance.
    field.bodies=field.bodies.filter(o=>!o.standoff);
    for(const o of field.bodies)if(o.hardware)o.radius=o.hardware;
    for(const site of field.sites)if(!branch(field,site,site.anchor,'fix-'+site.id))return false;
    return branch(field,field.sites[0],field.layout.compartment,'bay');
}
