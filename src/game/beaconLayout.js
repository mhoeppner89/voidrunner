import * as THREE from '../../vendor/three.module.min.js';
import {LOCATIONS, locationIdsForSystem} from './data.js';

// Keep these ids explicit. A discovery fix can be a piece of equipment in
// its own right, whereas a range or a cradle still needs its approach mark.
const hardware = {
    'meridian:old-relay':'OldRelay',
    'sidereal:timing-buoy-one':'Relay', 'sidereal:timing-buoy-two':'Relay',
    'sidereal:failed-clock':'Relay', 'triskel:sample-buoy':'Relay',
    'longwatch:cusp-receiver':'Relay', 'tripoint:receiving-arms':'Relay',
    'parallax:skein-reflector':'Relay',
    'farwatch:dead-transit-pass':'Relay', 'needlepoint:blind-vault':'Relay',
    'kestrel-gap:distress-relay-1':'Pod', 'kestrel-gap:distress-relay-2':'Pod',
    'harrowbank:instrument-pod':'Pod', 'ironlock:distress-pod':'Pod',
    'keelworks:transfer-recorder':'Pod', 'dovetail:foundry-recorder':'Pod',
    'wardline:picket-recorder':'Pod',
};
export const beaconKind = id => hardware[id] ?? 'Nav';
const sky = new THREE.Vector3(0,0,1);
const north = new THREE.Vector3(0,1,0);
const trim = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.32);

// The dish can only tip a little before hitting the drum. Station-keep the
// whole buoy at a fixed attitude and let the yoke finish the acquisition.
// Scenery and collision use this same attitude, including at a low gate.
export function relayAttitude(location) {
    let gate, nearest = Infinity;
    const [x,y,z] = location.position;
    for (const id of locationIdsForSystem(location.systemId)) {
        const site = LOCATIONS[id];
        if (site.kind !== 'jump-point' || site.discoveryRouteId) continue;
        const p = site.position;
        const d = (p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2;
        if (d && d < nearest) { gate = p; nearest = d; }
    }
    if (!gate) return;
    const axis = new THREE.Vector3(gate[0]-x,gate[1]-y,gate[2]-z).normalize();
    // Keep the hatch on the near side of the system plane. Shortest-arc
    // alignment alone leaves the panels edge-on near a downward bearing.
    const across = axis.clone().cross(Math.abs(axis.z) < .95 ? sky : north).normalize();
    const front = across.clone().cross(axis);
    const basis = new THREE.Matrix4().makeBasis(across,axis,front);
    return new THREE.Quaternion().setFromRotationMatrix(basis).multiply(trim);
}

// Centre, full extents and optional pitch in the model's local frame.
// Leave the space either side of the mast and between the panels open.
const pod = [[0,0,0,20,4.2,4.2],[0,2.95,0,2,2,2]];
const relay = [
    [0,0,0,11,10,11], [-10.5,0,0,9,5,.38],[10.5,0,0,9,5,.38],
    [0,-14,0,.72,18,.72],[0,6.65,0,3.2,3.3,2],
    [0,9.89,.61,10.4,1.32,10.4,.32],[0,10.62,.85,13.4,.51,13.4,.32],
];
const nav = [[0,-15,0,8,6,8],[0,0,0,2.34,24,2.34],[0,14,0,4.66,4,4.5],
    [-5.67,-1,0,7,4,.28,-.54],[5.67,-1,0,7,4,.28,-.54]];
const recorder = [[0,0,0,6,4,4]];
export const beaconBoxes = kind => kind === 'Pod' ? pod : kind === 'Recorder' ? recorder : kind === 'Nav' ? nav : relay;
