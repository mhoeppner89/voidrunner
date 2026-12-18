import {Quaternion, Vector3} from '../../vendor/three.module.min.js';

export const GATE_APERTURE = .515;
export const GATE_SECTORS = 24;
export const GATE_INNER = .557, GATE_OUTER = .755, GATE_DEPTH = .145;
const axis = new Vector3(0,0,1);

export function gateNormal(gate, out) {
    out.fromArray(gate.position);
    return out.lengthSq()<.0001 ? out.copy(axis) : out.normalize();
}

export function gateOrientation(gate) {
    return new Quaternion().setFromUnitVectors(axis,gateNormal(gate,new Vector3()));
}

// In this frame -Z is through the aperture. An approach from inside the
// system uses the other face. Flip around local Y to keep the pylons aligned.
const oppositeFace = new Quaternion(0,1,0,0);
export function gateTravelFrame(gate, sign = -1) {
    const frame = gateOrientation(gate);
    return sign > 0 ? frame.multiply(oppositeFace) : frame;
}

// Carry the whole movement segment through the plane, including overshoot,
// lateral drift and cockpit roll. Angular rates are already ship-local.
export function transferGatePose(player, from, to, entrySign) {
    const turn = gateTravelFrame(to).multiply(gateTravelFrame(from,entrySign).invert());
    const origin = new Vector3(...from.position), exit = new Vector3(...to.position);
    const v = new Vector3(), q = new Quaternion();
    function transfer(position, rotation) {
        v.fromArray(position).sub(origin).applyQuaternion(turn).add(exit).toArray(position);
        q.fromArray(rotation).premultiply(turn).normalize().toArray(rotation);
    }
    transfer(player.position,player.rotation);
    if (player.prevPosition && player.prevRotation) transfer(player.prevPosition,player.prevRotation);
    v.fromArray(player.velocity).applyQuaternion(turn).toArray(player.velocity);
}

// Use the same tangent/radial/axial frame as jumpGate.part. Each piece
// enters the ordinary centre and ray grids with its own enclosing radius.
// Objects carry query stamps and must belong to just one session.
export function gateObstacles(gate) {
    const pieces = [];
    if (gate.kind!=='jump-point' || gate.discoveryRouteId) return pieces;
    const frame = gateOrientation(gate), scale = gate.radius;
    const center = new Vector3(...gate.position), p = new Vector3(), q = new Quaternion();
    function part(angle, inner, outer, halfWidth, halfDepth) {
        const r = (inner+outer)*.5*scale;
        p.set(Math.cos(angle)*r,Math.sin(angle)*r,0).applyQuaternion(frame).add(center);
        q.setFromAxisAngle(axis,angle-Math.PI/2).premultiply(frame);
        const hx = halfWidth*scale, hy = (outer-inner)*.5*scale, hz = halfDepth*scale;
        const radius = Math.hypot(hx,hy,hz);
        pieces.push({id:gate.id+'-section-'+pieces.length,gateId:gate.id,
            x:p.x,y:p.y,z:p.z,radius,collisionRadius:radius,losRadius:radius,
            box:{hx,hy,hz,qx:q.x,qy:q.y,qz:q.z,qw:q.w}});
    }
    const step = 2*Math.PI/GATE_SECTORS, tangent = Math.tan(step/2), rail = GATE_OUTER+.042;
    for (let i=0;i<GATE_SECTORS;i++) {
        // Overlap at the joints even at the outer rail. Caps rise above
        // both faces. Keep the thinner swept charge rail clear of the bore.
        part(i*step,GATE_INNER-.017,rail,rail*tangent,GATE_DEPTH/2+.03);
        part(i*step,.517,GATE_INNER,GATE_INNER*tangent,.0575);
    }
    for (let i=0;i<4;i++) {
        const a = i*Math.PI/2+Math.PI/4;
        part(a,GATE_OUTER,.835,.10,.10);       // neck and rails
        part(a,.826,1.073,.13,.151);    // power plant and conduits
        part(a,1.073,1.168,.07,.095);   // outer spine
    }
    return pieces;
}

// A long hull fits nose first. Its transverse corners, not its length,
// determine whether it can take a gate at all.
export function fitsGate(gate, extents, scale = 1) {
    return Math.hypot(extents[0],extents[1])*scale < gate.radius*GATE_APERTURE;
}

// Commit to an axial run from the nearer face. Traffic on a scheduled
// approach is already lined up. A fleeing convoy first turns in open space.
export function gateRun(gate, position, aligned = false) {
    const direction = gateNormal(gate,new Vector3());
    const center = new Vector3(...gate.position);
    const delta = new Vector3(...position).sub(center);
    if (delta.dot(direction)>0) direction.negate();
    return {id:gate.id, direction:direction.toArray(), along:delta.dot(direction), aligned,
        entry:center.clone().addScaledVector(direction,-520).toArray(),
        exit:center.addScaledVector(direction,aligned ? 300 : 60).toArray()};
}

// Return the next waypoint, or nothing after a real crossing. A miss
// outside the opening sends the pilot back to the approach.
export function gateWaypoint(run, gate, position) {
    const d=run.direction, c=gate.position;
    const x=position[0]-c[0], y=position[1]-c[1], z=position[2]-c[2];
    const previous=run.along, along=run.along=x*d[0]+y*d[1]+z*d[2];
    const lateralSq=x*x+y*y+z*z-along*along;
    if (run.aligned && previous<0 && along>=0) {
        if (lateralSq<(gate.radius*GATE_APERTURE)**2) return;
        run.aligned=false;
    }
    if (!run.aligned && lateralSq<24**2 && along<-400) run.aligned=true;
    return run.aligned ? run.exit : run.entry;
}
