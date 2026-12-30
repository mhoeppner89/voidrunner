// These are physical places. The course computer, local chart, beacons
// and collision grid all use the same positions, including on a reload.
import {Vector3, Quaternion, Euler} from '../../vendor/three.module.min.js';
import {LOCATIONS} from './data.js';
import {beaconBoxes} from './beaconLayout.js';
import {REGIONAL_MINING_EXITS} from './deepMining.js';
import {MOURNING_EXITS} from './mourningCorridors.js';

// Even a full burn in an Iris with the off-the-shelf Speed Booster
// takes over two minutes. Better tuned engines still earn their advantage.
export const FIELD_FRINGE = 20_400;
export const BUOY_CHARGE = 8, BUOY_WINDOW = 20;
const named = {
    service: ['Flight Deck Service','Hangarwartung'],
    north: ['North Crossing','Nordpassage'],
    southeast: ['South Cut','Südrinne'],
    hollow: ['Cruiser Hollow','Kreuzermulde'],
    chimney: ['Upper Chimney','Oberer Schacht'],
    vent: ['Lower Vent','Unterer Schacht'],
    foundry: ['Smelter Run','Hüttenstraße'],
    kiln: ['Ash Channel','Ascherinne'],
    shelf: ['Ice Shelf','Eiskante'],
    rift: ['Blue Rift','Blaue Spalte'],
    spur: ['Haul Road','Erzroute'],
    lee: ['Leeward Gap','Leepassage'],
};
function lane(field, id, local, secluded = false, direction = local) {
    const axis = new Vector3(...direction).normalize();
    const origin = new Vector3(...LOCATIONS[field].position).add(new Vector3(...local));
    const grave = field === 'mourning-line', crown = field === 'shardbelt';
    const start = grave && !secluded ? -900 : 0;
    const length = secluded ? 200 : grave ? 1340 : crown ? 310 : 850;
    const width = crown ? 140 : secluded ? 200 : 165;
    const position = origin.addScaledVector(axis,start).toArray();
    const marks = [];
    {
        const across = new Vector3(0,1,0).cross(axis).normalize();
        const q = new Quaternion().setFromUnitVectors(new Vector3(0,0,1),axis);
        // Each pair leaves a gap wider than a fully loaded industrial ship.
        // A forgotten service buoy marks a sheltered gap, without a
        // transmitting partner. Its hull remains solid before discovery.
        for (const step of secluded ? [length*.5] : [0, length * .64]) for (const sign of secluded ? [1] : [-1,1]) {
            const point = origin.clone().addScaledVector(axis,step).addScaledVector(across,sign*90);
            marks.push({position:point.toArray(),quaternion:q});
        }
    }
    // Inbound jumps settle between the two mast pairs, facing the core.
    const arrival=origin.clone().addScaledVector(axis,length*.42).toArray();
    return {field, id:'field-exit-'+id, name:named[id], position, axis:axis.toArray(), length, width, secluded, marks,arrival};
}

function regional(id, main, hidden) {
    const [regular, gap] = REGIONAL_MINING_EXITS[id];
    return [lane(id, main, regular), lane(id, hidden, gap, true)];
}
const routes = new Map([
    ['mourning-line', MOURNING_EXITS.map(e => lane('mourning-line',e.id,e.local,e.secluded,e.axis))],
    ['shardbelt', [lane('shardbelt','chimney',[147,1335,821]), lane('shardbelt','vent',[-320,-1240,860],true)]],
    ['coppercut:crucible', regional('coppercut:crucible','foundry','kiln')],
    ['keelworks:outer-ice-belt', regional('keelworks:outer-ice-belt','shelf','rift')],
    ['kestrel-gap:kestrel-belt', regional('kestrel-gap:kestrel-belt','spur','lee')],
]);
const empty = Object.freeze([]);
export const fieldLanes = field => routes.get(field) ?? empty;

// Swept capsule, including both ends. The distance is to usable space,
// so a pilot never has to hunt for a particular invisible point.
export function laneDistance(p,lane) {
    const dx=p[0]-lane.position[0],dy=p[1]-lane.position[1],dz=p[2]-lane.position[2];
    const a=lane.axis;
    const f=Math.max(0,Math.min(lane.length,dx*a[0]+dy*a[1]+dz*a[2]));
    return Math.max(0,Math.hypot(dx-a[0]*f,dy-a[1]*f,dz-a[2]*f)-lane.width);
}

// Keep only the actual metal solid. Stamps on obstacles belong to one
// session and must never leak across the static chart or multiplayer.
export function beaconObstacles(field) {
    const parts=[];
    for (const route of fieldLanes(field)) for (const {position,quaternion} of route.marks) {
        for (const [cx,cy,cz,w,h,d,pitch=0] of beaconBoxes('Nav')) {
            const center=new Vector3(cx,cy,cz).applyQuaternion(quaternion).add(new Vector3(...position));
            const q=quaternion.clone().multiply(new Quaternion().setFromEuler(new Euler(pitch,0,0)));
            const radius=Math.hypot(w,h,d)/2;
            parts.push({id:route.id+'-mast-'+parts.length,x:center.x,y:center.y,z:center.z,
                radius,losRadius:radius,collisionRadius:radius,maxReach:radius,shape:'box',
                box:{hx:w/2,hy:h/2,hz:d/2,qx:q.x,qy:q.y,qz:q.z,qw:q.w}});
        }
    }
    return parts;
}
