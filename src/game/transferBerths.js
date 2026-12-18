import { LOCATIONS } from './data.js';
import { stationBerth, stationVisualSurfaceRadius } from './stationTraffic.js';
import { stationRotatePoint, stationYaw } from './stationOrientation.js';

// These are exterior service approaches. A station keeps its player pad and
// each cargo class has its own lane, above the station's horizontal hangars.
const serviceBearing = {utility: -1.25, cargo: -.18, tanker: 1.05, passenger: 2.25, capital: -2.58, pad: 0};
// Complete the last half unit on the deck before unloading or turning away.
export function settleOnPad(ship, point) {
    if (!point || Math.hypot(ship.position[0]-point[0],ship.position[1]-point[1],ship.position[2]-point[2]) > .5) return false;
    for (let i=0;i<3;i++) ship.position[i] = point[i];
    ship.velocity.fill(0);
    return true;
}
const unit = vector => {
    const length = Math.hypot(...vector) || 1;
    return vector.map(value => value / length);
};
const offset = (point, direction, distance) => point.map((value, axis) => value + direction[axis] * distance);

// Outside the bay a courier can leave on a tangent. Keep the entire
// transfer lane on the open side of any planet its straight extension meets.
function clearBearing(location, gate, outward, length) {
    for (const body of Object.values(LOCATIONS)) {
        if (body.systemId !== location.systemId || body.kind !== 'planet' || body.surfaceHostId) continue;
        const radial = gate.map((n,i) => n - body.position[i]);
        const inward = -radial.reduce((sum,n,i) => sum + n*outward[i], 0);
        const closest = Math.max(0, Math.min(2800, inward));
        if (Math.hypot(...offset(radial,outward,closest)) >= body.radius + length*.65) continue;
        const normal = unit(radial);
        outward = unit(offset(outward,normal,Math.max(0,inward / Math.hypot(...radial)) + .25));
    }
    return outward;
}

export function getTransferApproach(location, berthClass, hullLength = 0) {
    if (!location || !(berthClass in serviceBearing)) return undefined;
    const bearing = serviceBearing[berthClass] + stationYaw(location.id);
    const cliffTransfer = location.id === 'blackglass' && berthClass !== 'pad';
    if (location.kind === 'planet' || cliffTransfer) {
        const normal = cliffTransfer ? stationRotatePoint(location.id,[0,0,1]) : location.surfaceNormal ?? [0, 1, 0];
        // Small transports descend directly to the real pad. Keep the centre
        // of the landed hull above the deck, including room for its turn.
        if (location.surfaceHostId && berthClass === 'pad')
            return {position:offset(location.position,normal,hullLength / 2 + 8),fixture:location.position,outward:normal,surfacePad:true};
        // Tangents separate orbital lifts over the same surface site. A remote
        // transfer is high enough for the arriving ship to turn clear of ground.
        const tangent = Math.hypot(normal[0],normal[2]) < 1e-8 ? [1,0,0] : unit([normal[2],0,-normal[0]]);
        const cross = [normal[1]*tangent[2]-normal[2]*tangent[1], normal[2]*tangent[0]-normal[0]*tangent[2], normal[0]*tangent[1]-normal[1]*tangent[0]];
        const side = tangent.map((v, i) => v * Math.cos(bearing) + cross[i] * Math.sin(bearing));
        const apron = berthClass === 'pad';
        // The lifts sit outside landing clearance and off the radial glide.
        // Each transfer lane runs farther outward from there.
        const hub = location.surfaceHostId
            ? offset(offset(location.position,normal,location.dockRadius + 300),side,900)
            : offset(offset(location.position,normal,location.radius + (apron ? 36 : 900)),side,apron ? 70 : 450);
        const outward = unit(side.map((v,i) => v + normal[i] * .25));
        return {position: offset(hub, outward, hullLength / 2 + 12), fixture: hub, outward};
    }
    if (berthClass === 'pad') {
        const berth = stationBerth(location.id, 0, Math.max(3, hullLength * .16));
        if (berth) {
            const outward = unit(berth.gate.map((value, axis) => value - (berth.throat ?? berth.pad)[axis]));
            return {position: berth.pad, fixture: berth.pad, outward:clearBearing(location,berth.gate,outward,hullLength), gate: berth.gate, throat: berth.throat};
        }
    }
    let outward = unit([Math.sin(bearing), .67, Math.cos(bearing)]);
    const anchor = LOCATIONS[location.placement?.anchorId];
    if (anchor && location.placement.kind === 'asteroid-attached') {
        const normal = unit(location.position.map((n,i) => n - anchor.position[i]));
        // Approach a quay fixed to rock from its open hemisphere. Preserve the
        // separate lateral bearings for cranes, couplings and the rescue collar.
        const radial = outward.reduce((sum,n,i) => sum + n * normal[i],0);
        outward = unit(outward.map((n,i) => n + Math.max(0,.5-radial) * normal[i]));
    }
    outward = clearBearing(location,location.position,outward,hullLength);
    const hub = offset(location.position, outward, stationVisualSurfaceRadius(location.id) + 45 + hullLength);
    return {position: offset(hub, outward, hullLength / 2 + 16), fixture: hub, outward};
}
