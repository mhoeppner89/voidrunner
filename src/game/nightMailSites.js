// Fixed in the same frame as the real scenery. The carrier safe sits beside
// the through lane, not at a generic point above the centre of the field.
import { LOCATIONS } from './data.js';
import { graveyardModelPoint } from './graveyardLayout.js';
import { LARKSPUR_SOLIDS } from './larkspurShape.js';

const add = (a, b) => a.map((v, i) => v + b[i]);
const cairn = add(LOCATIONS.cairn.position, [1950, 900, 250]);
const lab = add(LOCATIONS['crosswind:tern'].position, [3600, -1800, -6650]);
export const carrierPoint = point => add(LOCATIONS['mourning-line'].position, graveyardModelPoint('concord-carrier-wreck', point));
const safe = carrierPoint([.19, -.065, .044]);
// The carrier opens overhead. The axial ends both contain intact bulkheads.
// The bearing points at the safe, while the drive drops above the breach.
const mouth = carrierPoint([.17, .585, .125]);
const facing = mouth.map((v, i) => v - safe[i]);
const direction = facing.map(v => v / Math.hypot(...facing));
const home = 'helios-verge';
const labSystem = 'crosswind';

// A bearing is a physical contact, never a new entry in the permanent atlas.
// 'label' is the name after the pilot has identified it.
export const MAIL_SITES = {
    pipit: { id: 'mail-pipit', systemId: home, anchor: 'cairn', position: cairn, detect: 2450, reach: 145,
        label: ['Kurier Pipit', 'Courier Pipit'], signal: ['Notsender', 'Emergency beacon'] },
    pallet: { id: 'mail-pallet', systemId: home, anchor: 'cairn', position: add(cairn, [141, -46, 109]), detect: 575, reach: 80,
        label: ['Pipit · Fracht', 'Pipit · cargo'], signal: ['Frachtpalette', 'Cargo pallet'] },
    lab: { id: 'mail-lab', systemId: labSystem, anchor: 'crosswind:tern', position: add(lab, [38, -20, 0]), detect: 4800, reach: 85,
        surfaceArrival: add(lab, [0,0,-570]), surfaceNormal: [0,0,-1],
        label: ['Larkspur · Relais', 'Larkspur · relay'], signal: ['Funksternwarte', 'Radio observatory'] },
    safe: { id: 'mail-safe', systemId: home, anchor: 'mourning-line', position: safe, detect: 1100, reach: 78,
        surfaceArrival: mouth, surfaceNormal: direction,
        label: ['Träger · Archiv', 'Carrier · archive'], signal: ['Datentresor', 'Data safe'] },
};
export const MAIL_LIST = Object.entries(MAIL_SITES).map(([key, site]) => Object.assign(site, { key }));
const hardware = (id, kind, systemId, position, radius, axis) => ({ id, kind, systemId, position, radius, axis });
export const MAIL_HARDWARE = [
    hardware('mail-pipit', 'freighter', home, cairn, 48, [-.77, .17, -.61]),
    hardware('mail-debris', 'wreckage', home, add(cairn, [81, -28, 54]), 27, [.56, -.62, .53]),
    hardware('mail-pallet', 'pallet', home, MAIL_SITES.pallet.position, 12, [.5, .15, .81]),
    hardware('mail-safe', 'vault', home, safe, 17, facing),
    { ...hardware('mail-larkspur', 'larkspur', labSystem, lab, 0, [0, 0, 1]), side: [1, 0, 0] },
    hardware('mail-lab', 'relay', labSystem, MAIL_SITES.lab.position, 16, [0, 0, 1]),
];

// Build separate obstacle records per session. Query stamps on the spatial
// index are mutable, even though the actual placements never move.
export function mailObstacles() {
    const pieces = [];
    const yard = {position:cairn,radius:0}, observatory = {position:lab,radius:0}, carrier = {position:safe,radius:0};
    function obstacle(id, systemId, [x, y, z], radius, box) {
        const siteBounds = systemId === labSystem ? observatory : id === MAIL_SITES.safe.id ? carrier : yard;
        const p = siteBounds.position;
        siteBounds.radius = Math.max(siteBounds.radius, Math.hypot(x-p[0],y-p[1],z-p[2])+radius);
        pieces.push({ id, systemId, siteBounds, x, y, z, radius, collisionRadius: radius, maxReach: radius, losRadius: radius,
            shape: box ? 'box' : 'sphere', box, mail: true });
    }
    for (const o of MAIL_HARDWARE) if (o.radius) obstacle(o.id, o.systemId, o.position, o.radius);
    LARKSPUR_SOLIDS.forEach(({ low, high, reflector }, i) => {
        const [hx, hy, hz] = high.map((v, k) => (v - low[k]) * .5);
        const center = add(lab, high.map((v, k) => (v + low[k]) * .5));
        obstacle('larkspur-' + i, labSystem, center, Math.hypot(hx, hy, hz), { hx, hy, hz, qx: 0, qy: 0, qz: 0, qw: 1, reflector });
    });
    return pieces;
}
