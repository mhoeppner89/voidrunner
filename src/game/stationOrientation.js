import { STATION_TEMPLATES,stationModelId } from './stationTemplates.js';
import { SECTOR_LOCATIONS } from './sectorLocations.js';
import { MARCH_LOCATIONS } from './heliosMarch.js';

// Authored station front is +Z in the runtime. Yaw faces the populated part
// of each system, with level decks; shared by geometry, berths and films.
const portHeadings = {};
const authored = {...MARCH_LOCATIONS, ...SECTOR_LOCATIONS};
for (const port of Object.values(authored)) {
    const host = authored[port.placement?.anchorId];
    if (port.kind !== 'station' || !host) continue;
    // Face the exterior approach away from the planet or rock formation.
    const outward=STATION_TEMPLATES[stationModelId(port)]?.bays[0].outward ?? [0,0,1];
    const approach=Math.atan2(port.position[0]-host.position[0],port.position[2]-host.position[2]);
    portHeadings[port.id] = (approach - Math.atan2(outward[0],outward[2])) * 180 / Math.PI;
}
export const STATION_YAW_DEGREES = Object.freeze({
    ...portHeadings,
    helix:355, rook:203, haven:129, 'league-yard':262, cinderfall:325,
    cairn:135, argent:214, 'gatehouse-twelve':99, blackglass:88,
    cinder:290, torchwell:229, nacre:314, shepherd:154,
    'sentinel-anchorage':134, 'ember-quarry':244, 'verdant-reserve':115, 'crosswind-exchange':228,
    'farwatch-observatory':340, 'anvil-assembly-yard':234, 'torchline-gasworks':20, 'lumen-promenade':65,
    'cipher-relay':177, 'sable-stockade':247, 'vireo-quarantine-annex':356,
    'bulwark-garrison':14,
    'breakwater-bastion':110, 'slatefall-quarry':245, 'morrow-gardens':265, 'spindle-exchange':25,
    'parallax-observatory':35, 'keelworks-yard':135, 'coldtrap-gasworks':330, 'lantern-promenade':180,
    'needlepoint-relay':210, 'ironlock-stockade':295, 'lazaret-annex':230, 'wardline-garrison':215,
    // Third layouts
    'wardstone-keep': 345,
    'coppercut-quarry': 240,
    'saffron-orchard': 60,
    'aperture-exchange': 86,
    'sidereal-laboratory': 310,
    'twinlift-drydock': 0,
    'ringflame-works': 305,
    'horizon-terraces': 110,
    'tripoint-relay': 60,
    'saltvault-stockade': 285,
    'triskel-annex': 50,
    'resolute-garrison': 295,
    // Aim the bay across the local routes, with the host near the canopy edge.
    'weir-exchange': 237.5104,
    'march-crosswind-exchange': 89.6598,
    'march-lantern-promenade': 330.3665,
    'turntable-mooring': 173.9061,
    'march-needlepoint-relay': 149.1909,
    'march-breakwater-bastion': 196.6901,
    'march-resolute-garrison': 101.7004,
    'dovetail-cooperative-plant': 293.0003,
    'sawline-depot': 189,
    'march-horizon-terraces': 153.7165,
    'drifthead-terminal': 144.7751,
    'kestrel-shelter': 122.0738,
    'march-cipher-relay': 264.4349,
    'argent-argent': 163.6529,
    'foundry-exchange': 110.2554,
    'anvil-anvil-assembly-yard': 23.5651,
    'stringer-freight-pier': 98.1027,
    'bulwark-sentinel-anchorage': 3,
    'bulwark-bulwark-garrison': 59.0362,
    'keelworks-keelworks-yard': 122.7487,
    'keelworks-twinlift-drydock': 0,
    'spindle-spindle-exchange': 39.8637,
    'bonded-pier': 355.9264,
    'wardline-wardline-garrison': 242.1301,
    'oath-quay': 93.3402,
    'glass-wash-clinic': 77.6335,
    'ash-register-vault': 278.3097,
    'highglass-gallery': 59.2231,
    'verdant-verdant-reserve': 240,
    'millpond-storage': 206.6882,
    'morrow-morrow-gardens': 44.7106,
    'morrow-saffron-orchard': 111,
    'vireo-vireo-quarantine-annex': 249.9454,
    'shorecall-clinic': 262.0251,
    'lumen-lumen-promenade': 288.8014,
    'rivet-yard': 101.5651,
    'towline-exchange': 86.1986,
    'harrow-range-office': 337.3925,
    'injector-bank': 232.9831,
    'braidwater-locks': 64.6013,
    'common-tank-pier': 336.8344,
    'beacon-hold': 245.5377,
    'reserve-collar': 52.4531,
    'unmoored-assembly': 161.5651,
    'whitewater-loadout': 95.5782,
    'farwatch-farwatch-observatory': 82.3393,
    'parallax-parallax-observatory': 90.2242,
    'sidereal-sidereal-laboratory': 292.5085,
    'last-light-observatory': 321.2894,
    'tripoint-tripoint-relay': 163.9749,
    'handshake-pier': 174.4623,
    'triskel-triskel-annex': 183.8014,
    'clean-berth': 340.0256,
    'lazaret-lazaret-annex': 182.9872,
    'wardstone-wardstone-keep': 197.3669,
    'baseline-depot': 111.4182,
    'ember-drift-ember-quarry': 200.8973,
    'slatefall-slatefall-quarry': 252.1446,
    'claim-step': 208.9987,
    'coppercut-coppercut-quarry': 137.0378,
    'torchline-torchline-gasworks': 144.2564,
    'ringflame-ringflame-works': 145.5538,
    'ringflame-coldtrap-gasworks': 20.3099,
    'saltvault-saltvault-stockade': 254.1986,
    'ironlock-ironlock-stockade': 13.8882,
    'sable-cut-sable-stockade': 65.1468,
    'hushstep-torchwell': 73.3978,
});
export const stationYaw = id => (STATION_YAW_DEGREES[id] ?? 0) * Math.PI / 180;
// Cold-path transform of a point about the location anchor. Inverse is used
// for parked-ship clearance in the authored station frame.
export function stationRotatePoint(id, point, origin=[0,0,0], inverse=false) {
    const yaw=stationYaw(id)*(inverse?-1:1),c=Math.cos(yaw),s=Math.sin(yaw),x=point[0]-origin[0],z=point[2]-origin[2];
    return [origin[0]+x*c+z*s,point[1],origin[2]+z*c-x*s];
}
