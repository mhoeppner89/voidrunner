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
    helix:355, rook:203, haven:129, 'league-yard':253, cinderfall:325,
    cairn:135, argent:214, 'gatehouse-twelve':54, blackglass:88,
    cinder:320, torchwell:229, nacre:317, shepherd:172,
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
    'aperture-exchange': 335,
    'sidereal-laboratory': 310,
    'twinlift-drydock': 0,
    'ringflame-works': 305,
    'horizon-terraces': 110,
    'tripoint-relay': 60,
    'saltvault-stockade': 285,
    'triskel-annex': 50,
    'resolute-garrison': 295,
});
export const stationYaw = id => (STATION_YAW_DEGREES[id] ?? 0) * Math.PI / 180;
// Cold-path transform of a point about the location anchor. Inverse is used
// for parked-ship clearance in the authored station frame.
export function stationRotatePoint(id, point, origin=[0,0,0], inverse=false) {
    const yaw=stationYaw(id)*(inverse?-1:1),c=Math.cos(yaw),s=Math.sin(yaw),x=point[0]-origin[0],z=point[2]-origin[2];
    return [origin[0]+x*c+z*s,point[1],origin[2]+z*c-x*s];
}
