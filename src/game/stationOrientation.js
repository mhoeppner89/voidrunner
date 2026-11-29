// Authored station front is +Z in the runtime. Yaw faces the populated part
// of each system, with level decks; shared by geometry, berths and films.
export const STATION_YAW_DEGREES = Object.freeze({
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
});
export const stationYaw = id => (STATION_YAW_DEGREES[id] ?? 0) * Math.PI / 180;
// Cold-path transform of a point about the location anchor. Inverse is used
// for parked-ship clearance in the authored station frame.
export function stationRotatePoint(id, point, origin=[0,0,0], inverse=false) {
    const yaw=stationYaw(id)*(inverse?-1:1),c=Math.cos(yaw),s=Math.sin(yaw),x=point[0]-origin[0],z=point[2]-origin[2];
    return [origin[0]+x*c+z*s,point[1],origin[2]+z*c-x*s];
}
