import * as THREE from 'three';
import { canonicalFaction } from './factions.js';
import { createTurretModel } from './turretModels.js';
import { hashString } from './random.js';
import { systemStarProfile } from './spaceLighting.js';

// Pigments are sRGB. Three multiplies these linearized factors by the original
// albedo maps, retaining the panel lines, dirt and local contrast at every mip.
function finishes(name, plate, secondary, belt, marking) {
    return [1, .78].map(value => ({name, key: name + value, plate, secondary, belt, marking, value}));
}
export const STATION_FINISHES = {
    concord: finishes('Naval', 0x193967, 0xc6e5ff, 0x224c87, 0x93cfff),
    alliance: finishes('League', 0xc2b477, 0xe4d7a3, 0x9a945c, 0xff741b),
    independents: finishes('Freeport', 0xf1e8cb, 0x127d82, 0x176469, 0xd78449),
    pirates: finishes('Red Talon', 0x88233e, 0xb85355, 0x581e32, 0xce7458),
};
const serviceCoats = {
    industrial: {plate: 0xa4b0b4, secondary: 0xc8c5bc, belt: 0x697e90, marking: 0xffcf19},
    research: {plate: 0xbec5c5, secondary: 0xcaccce, belt: 0x96b8c3, marking: 0x14bac9},
};
const serviceFinishes = {};
for (const [service, coat] of Object.entries(serviceCoats)) {
    serviceFinishes[service] = {};
    for (const [faction, variants] of Object.entries(STATION_FINISHES)) {
        serviceFinishes[service][faction] = variants.map(base => ({
            ...base, ...coat, key: service + base.key,
            // The operator owns the structural ribs. Work bays carry the
            // service colour on their rails and pressure collars.
            rib: faction === 'independents' ? base.belt : base.plate,
            rail: coat.marking,
            frame: service === 'industrial' ? coat.marking : coat.belt,
        }));
    }
}
const typeFinishes = {
    'generic-observatory': 'research', 'generic-quarantine': 'research',
    'generic-refinery': 'industrial', 'generic-gasworks': 'industrial', torchwell: 'industrial',
};

// The broadest surfaces differ by hull. These are the exterior material names
// from the shipping GLBs, including their shared atlas and untextured sections.
const paintRoles = new Map();
function assignRole(role, names) {
    for (const name of names) paintRoles.set(name, role);
}
assignRole('plate', ['armor', 'linen', 'sill', 'ceramic armor', 'service lining', 'Unmoored smoke gray armor',
    'Unmoored weathered copper', 'argent · hull', 'torchwell · hull']);
assignRole('secondary', ['pale armor', 'porcelain', 'armor trim', 'clean transfer enamel',
    'Carrier · fitted service panels', 'argent · armor', 'torchwell · armor']);
assignRole('belt', ['mechanics', 'gunmetal', 'gunmetal trim', 'basalt frame', 'painted aqua', 'argent · metal',
    'torchwell · metal', 'Exposed titanium']);
assignRole('frame', ['frame']);
assignRole('rib', ['girder web', 'sleeves', 'instrument steel', 'quarry steel', 'mill steel',
    'brushed fittings', 'anodised joint', 'argent · copper', 'torchwell · copper']);
assignRole('rail', ['galvanized rail', 'hydraulic enamel', 'pressure copper', 'copper conduit',
    'Copper edge rails', 'warning ochre']);
assignRole('marking', ['oxide stripe', 'utility ochre', 'argent · ochre', 'torchwell · ochre']);

export function stationFinishIndex(id, worldSeed) {
    return hashString(`${id}:${worldSeed ?? ''}`) & 1;
}

export function stationFinish(faction, selection = 0, template) {
    const allegiance = canonicalFaction(faction);
    const palettes = serviceFinishes[typeFinishes[template]] ?? STATION_FINISHES;
    return (palettes[allegiance] ?? palettes.independents)[selection & 1];
}

// Mix the coating for the local star. Under Redwake's red dwarf the same
// neutral panel reflects several times more red than blue. A partial white
// balance keeps the pigment readable while preserving the local light and shade.
const paintBalances = new Map();
const sampleLight = new THREE.Color();
function paintBalance(systemId) {
    const profile = systemStarProfile(systemId);
    let balance = paintBalances.get(profile);
    if (balance) return balance;
    const [sky, , skyPower] = profile.hemisphere;
    const [key, keyPower] = profile.key;
    balance = new THREE.Color(key).multiplyScalar(keyPower * .5);
    balance.add(sampleLight.setHex(sky).multiplyScalar(skyPower * .5));
    balance.add(sampleLight.setHex(profile.fill[0]).multiplyScalar(profile.fill[1]));
    const mean = balance.r * .2126 + balance.g * .7152 + balance.b * .0722;
    balance.setRGB((mean / balance.r) ** .8, (mean / balance.g) ** .8, (mean / balance.b) ** .8);
    paintBalances.set(profile, balance);
    return balance;
}

// Linear albedo corresponding to 80% sRGB value. Limit the pigment before
// the texture and lighting stages so grime and specular highlights still read.
const offWhite = new THREE.Color(0xcccccc).r;

function paintMaterial(material, scheme, balance) {
    if (!material?.color || material.transparent || material.polygonOffset || material.emissiveMap
        || material.emissive?.getHex()
        || (material.userData.stationPaint === scheme.key && material.userData.stationPaintBalance === balance)) return;
    const role = paintRoles.get(material.name);
    if (!role) return;
    const pigment = scheme[role] ?? (role === 'rail' ? scheme.marking : scheme.secondary);
    const state = material.userData;
    const color = material.color;
    // Retain authored differences in brightness between fittings assigned the
    // same paint. Cache the original value so reapplying a finish cannot compound it.
    state.stationPaintValue ??= .72 + .36 * Math.sqrt(.2126 * color.r + .7152 * color.g + .0722 * color.b);
    color.setHex(pigment);
    const pale = Math.min(color.r, color.g, color.b) >= .35;
    color.multiply(balance).multiplyScalar(state.stationPaintValue * scheme.value);
    const peak = Math.max(color.r, color.g, color.b);
    if (pale && peak > offWhite) color.multiplyScalar(offWhite / peak);
    // Pigment covers the bare metal. The original ORM map still supplies
    // spatial variation, and the base alloy still shows on unpainted hardware.
    if (material.isMeshStandardMaterial) {
        material.metalness = Math.min(material.metalness, .32);
        material.roughness = Math.max(material.roughness, .62);
    }
    state.stationPaint = scheme.key;
    state.stationPaintBalance = balance;
}

export function paintStation(station, scheme, systemId) {
    const balance = paintBalance(systemId);
    station.traverse(node => {
        if (!node.isMesh) return;
        if (Array.isArray(node.material)) {
            for (const material of node.material) paintMaterial(material, scheme, balance);
        } else paintMaterial(node.material, scheme, balance);
    });
}

let freightGeometry;
const frameGeometry = new THREE.BoxGeometry();
frameGeometry.userData.shared = true;

// The original trade-port container cross-section, reused at every size with
// one corrugated body and shared steel framing.
function cargoGeometry() {
    if (freightGeometry) return freightGeometry;
    const section = new THREE.Shape();
    for (const side of [1, -1]) for (let i = 0; i <= 12; i++) {
        const x = side * (.50 - (i % 2) * .032);
        const y = side * (i / 12 - .5);
        if (section.curves.length === 0 && side === 1 && i === 0) section.moveTo(x, y);
        else section.lineTo(x, y);
    }
    section.closePath();
    freightGeometry = new THREE.ExtrudeGeometry(section, { depth: 1, bevelEnabled: false, curveSegments: 1 });
    freightGeometry.rotateX(-Math.PI / 2);
    // Recess the painted shell inside the full-size steel caps and posts.
    // At full socket size its roof and floor exactly duplicate both caps.
    freightGeometry.scale(.98, .84, .98);
    freightGeometry.translate(0, .08, 0);
    freightGeometry.userData.shared = true;
    return freightGeometry;
}

const cargoColors = [0x526f75, 0x985942, 0xa49a7a, 0x53625d];
const section = (x, y, z, w, h, d) =>
    new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
const freightFrame = [
    section(0,.05,0,1,.1,1), section(0,.95,0,1,.1,1),
    ...[-1,1].flatMap(x => [-1,1].map(z => section(x*.475,.5,z*.477,.062,.8,.055))),
    section(-.13,.51,.493,.019,.71,.016), section(.13,.51,.493,.019,.71,.016),
];

function batches(label, geometry, material, matrices) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    mesh.name = label;
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    return mesh;
}

export function addStationDressing(station, faction, selection = 0, seed = 0, template, systemId) {
    const old = station.getObjectByName('station fittings');
    if (old) return old;
    const scheme = stationFinish(faction, selection, template);
    paintStation(station, scheme, systemId);
    station.updateMatrixWorld(true);
    const toStation = station.matrixWorld.clone().invert();
    const cargo = [], turrets = [];
    station.traverse(node => {
        const prop = node.userData.stationProp;
        if (!prop) return;
        const frame = new THREE.Matrix4().multiplyMatrices(toStation, node.matrixWorld);
        if (node.name.startsWith('socket_cargo_')) cargo.push(frame.scale(new THREE.Vector3(prop.width, prop.height, prop.depth)));
        else if (node.name.startsWith('socket_turret_')) turrets.push({ frame, width: prop.footprint });
    });
    const fittings = new THREE.Group();
    fittings.name = 'station fittings';
    fittings.userData.stationFinish = scheme.name;
    if (cargo.length) {
        const shells = batches('Corrugated freight containers', cargoGeometry(),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .78, metalness: .25 }), cargo);
        const color = new THREE.Color();
        cargo.forEach((_, i) => shells.setColorAt(i, color.setHex(cargoColors[(i + seed) % cargoColors.length])));
        fittings.add(shells, batches('Freight container frames', frameGeometry,
            new THREE.MeshStandardMaterial({ color: 0x3f494e, roughness: .72, metalness: .38 }),
            cargo.flatMap(matrix => freightFrame.map(frame => matrix.clone().multiply(frame)))));
    }
    if (turrets.length) {
        const template = createTurretModel('pdc', 'S');
        template.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(template);
        const width = bounds.max.x - bounds.min.x;
        template.traverse(part => {
            if (!part.isMesh) return;
            const material = part.material.clone();
            material.userData.shared = false;
            material.color.lerp(new THREE.Color(scheme.belt), .22);
            fittings.add(batches('Station point-defence mount', part.geometry, material, turrets.map(socket => {
                const scale = socket.width / width;
                return socket.frame.clone().multiply(section(0, -bounds.min.y * scale, 0, scale, scale, scale))
                    .multiply(part.matrixWorld);
            })));
        });
    }
    station.add(fittings);
    return fittings;
}
