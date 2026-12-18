import { Matrix4, Quaternion, Vector3 } from 'three';
import { LOCATIONS } from './data.js';
import { TRANSFER_MOUNTS } from './transferMounts.js';
import { stationBerth, stationModelOffsetZ, stationVisualSurfaceRadius } from './stationTraffic.js';
import { stationRotatePoint, stationYaw } from './stationOrientation.js';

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

const up = new Vector3(0,1,0);
const broadside = new Quaternion().setFromAxisAngle(up,-Math.PI/2);
const vector = values => new Vector3(...values);
function basis(outward, normal) {
    const z=vector(outward), x=vector(normal).cross(z).normalize();
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z));
}

// The depot's Y axis points away from the surface. The two end berths
// face apart. Azure also uses a third socket on the front of the hub.
export function lighterApron(location) {
    const normal=vector(location.surfaceNormal??[0,1,0]);
    const rotation=new Quaternion().setFromUnitVectors(up,normal);
    const position=new Vector3(-26,2.1,14).applyQuaternion(rotation).add(vector(location.position));
    if(!location.surfaceHostId)position.addScaledVector(normal,location.radius);
    return {position,rotation};
}

export function freightDepot(location) {
    const normal=location.surfaceNormal ?? [0,1,0];
    const tangent=Math.hypot(normal[0],normal[2]) < 1e-8 ? [1,0,0] : unit([normal[2],0,-normal[0]]);
    const side=vector(tangent).applyAxisAngle(vector(normal),-.18).toArray();
    const height=location.surfaceHostId ? location.dockRadius+300 : location.radius+900;
    const center=offset(offset(location.position,normal,height),side,location.surfaceHostId ? 930 : 510);
    return {center,normal,side,rotation:basis(side,normal)};
}

// Moor on the port side. A ship slides in and backs clear before turning.
// Model-space X runs along the pier, Y across decks and Z towards the ship.
// The boarding-end coordinates below use the liner GLBs' socket_dock nodes.
// Local centre of the ship, then the measured Z of the hull at each shoe.
// Z includes conservative cell clearance for the rigid hull. The soft seal
// and replaceable receiving pads bridge that last gap, never the metalwork.
const seats = {
    theia:[21.943,13.301,39,24.06], 'theia-alpha':[19.29,12.559,45.65,22.61], 'theia-beta':[1.758,14.43,36.78,22.62],
    ran:[0,-5.813,47.325,27.17], 'ran-alpha':[2.714,-2.357,63.4,26.97], 'ran-beta':[0,-6.052,35.62,26.97],
    dvergr:[6.548,4.172,41.123,27.28,29.11], 'dvergr-alpha':[-15.381,2.602,29.413,27.29,27.28],
    'dvergr-beta':[-6.81,6.716,45.151,27.28,29.6], khepri:[-2.333,5,40.588,27.3,27.28],
    'khepri-alpha':[4.976,5,36.68,27.28,28.28], 'khepri-beta':[0,7.429,40.046,27.28,28.06],
    daedalus:[17.405,2.769,41.854,27.28,27.28], 'daedalus-alpha':[-11.143,5,43.786,27.28,27.62],
    'daedalus-beta':[8.143,-.976,39.9,27.28,27.28], astra:[0,5,34.4,28,28],
    caravan:[3,5.22,42.515,26.02,26.68,25.76], skidbladnir:[0,.324,39.976,26.83,26.76,26.83],
    'concord-frigate':[42.804,24.686,63.143,25.76,27.53,26.92],
    'concord-cruiser':[50.771,-33.632,149.733,26.76,26.76,26.76],
    'concord-carrier':[41.588,123.258,346.36,27.76,27.76,27.76],
    'concord-battleship':[313.952,203.655,384.134,26.76,27.65,28.42],
};
// A bridge or antenna can be over twenty metres taller than the working
// cargo deck. Centre the sled over the open bays and keep that superstructure
// beyond the tracks. Positions were swept against the shipping colliders.
const holds={
    aegir:[0,-4], 'aegir-alpha':[-10,-5], 'aegir-beta':[0,-9],
    portunus:[-10,-2], 'portunus-alpha':[-10,-3], 'portunus-beta':[0,2],
    mule:[0,-1], drover:[-10,0],
};
export function mooringSeat(variant, type, extent) {
    if (seats[variant]) return seats[variant];
    if (type==='cargo') {
        const [x,y]=holds[variant]??[0,3-extent[1]];
        return [x,y,12+extent[0]];
    }
    return [0,5,27.5+extent[0]];
}

export function mooringShoes(variant,type) {
    const seat=seats[variant];
    if(!seat)return [];
    const [x,y,z]=seat;
    const contacts=type==='capital' ? [[-30,6.85,25.25,5.1],[0,5.22,25.15,5],[30,6.85,25.25,5.1]]
        : type==='utility' ? [[-12,4.9,26.82,2.8],[12,4.9,26.82,2.8]]
        : type==='passenger' ? [[0,7.3,21,3.8]] : [[0,-1.15,26.5,2.4]];
    return contacts.map(([u,v,face,width],i)=>({
        position:[face-z,v-y,x-u],depth:seat[3+i]-face+.35,width,
    }));
}

// Distances in metres from the flat hull plate to the receiving crosshead,
// across the four chords, and from the crosshead to the fixture origin.
// The utility yoke straddles the crew cabin. Tankers bear on the aft sill.
const supports = {
    utility:   {length:19, width:5,   inset:18},
    cargo:     {length:26, width:6.6, inset:20},
    tanker:    {length:25, width:6.2, inset:17},
    passenger: {length:23, width:5.6, inset:10},
    capital:   {length:29, width:7.6, inset:12},
};

function stationTransfer(location, type, socket, hullLength) {
    const id=location.id, scale=stationVisualSurfaceRadius(id)/100;
    const [x,y,z,nx,ny,nz]=socket;
    const foot=stationRotatePoint(id,[x*scale,y*scale,z*scale+stationModelOffsetZ(id)]);
    const outward=unit(stationRotatePoint(id,[nx,ny,nz]));
    const normal=Math.abs(ny)>.999 ? stationRotatePoint(id,[0,0,1]) : [0,1,0];
    const {length,width,inset}=supports[type];
    const mount=foot.map((value,i)=>value+location.position[i]);
    const fixture=offset(mount,outward,length+inset);
    return {position:offset(fixture,outward,hullLength/2+12),fixture,outward,rotation:basis(outward,normal),
        mount, length, width:location.radius<250 ? Math.min(width,6.6) : width};
}

export function getTransferApproach(location, berthClass, hullLength = 0) {
    if (!location || (berthClass!=='pad' && !Object.hasOwn(supports,berthClass))) return;
    if (location.kind === 'planet') {
        const {center,normal,side,rotation} = freightDepot(location);
        if (berthClass === 'pad') {
            if (location.surfaceHostId)
                return {position:offset(location.position,normal,hullLength / 2 + 8),fixture:location.position,outward:normal,surfacePad:true};
            const fixture=offset(offset(location.position,normal,location.radius+36),side,70);
            return {position:offset(fixture,normal,hullLength/2+12),fixture,outward:normal};
        }
        const index=(location.berthClasses??[]).filter(type=>type!=='pad').indexOf(berthClass);
        const outward=index<0 || index===2 ? side : new Vector3(index?-1:1,0,0).applyQuaternion(rotation).toArray();
        const fixture=offset(center,outward,index===2 ? 55 : 44);
        return {position:offset(fixture,outward,hullLength/2+12),fixture,outward,rotation:basis(outward,normal)};
    }
    if (berthClass === 'pad') {
        const berth = stationBerth(location.id, 0, Math.max(3, hullLength * .16));
        if (berth) {
            const outward = unit(berth.gate.map((value, axis) => value - (berth.throat ?? berth.pad)[axis]));
            return {position: berth.pad, fixture: berth.pad, outward:clearBearing(location,berth.gate,outward,hullLength), gate: berth.gate, throat: berth.throat};
        }
    }
    const socket=TRANSFER_MOUNTS[location.id]?.[berthClass];
    if(socket)return stationTransfer(location,berthClass,socket,hullLength);
}

// Patrols stay in their original remote staging area, outside the transfer
// lanes. Even a station without a capital berth may send out a patrol.
export function stationPatrolStart(location,hullLength) {
    const bearing = -2.58 + stationYaw(location.id);
    let outward = unit([Math.sin(bearing), .67, Math.cos(bearing)]);
    const anchor = LOCATIONS[location.placement?.anchorId];
    if (anchor && location.placement.kind === 'asteroid-attached') {
        const normal = unit(location.position.map((n,i) => n - anchor.position[i]));
        // Stage on the open side of an asteroid quay.
        const radial = outward.reduce((sum,n,i) => sum + n * normal[i],0);
        outward = unit(outward.map((n,i) => n + Math.max(0,.5-radial) * normal[i]));
    }
    const origin=offset(location.position,stationRotatePoint(location.id,[0,0,1]),stationModelOffsetZ(location.id));
    if(location.id==='blackglass') outward=unit(stationRotatePoint(location.id,[.55,.72,1]));
    outward = clearBearing(location,origin,outward,200);
    return {position:offset(origin,outward,stationVisualSurfaceRadius(location.id)+607+1.5*hullLength),outward};
}

export function broadsideApproach(berth, variant, type, extent) {
    const point=vector(mooringSeat(variant,type,extent)).applyQuaternion(berth.rotation).add(vector(berth.fixture));
    return {...berth, type, position:point.toArray(), facing:berth.rotation.clone().multiply(broadside).toArray()};
}
