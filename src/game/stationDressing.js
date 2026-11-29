import * as THREE from 'three';
import { canonicalFaction } from './factions.js';
import { createTurretModel } from './turretModels.js';
import { hashString } from './random.js';

// The panel atlas, glazing and work lights are shared by every finish.
export const STATION_FINISHES = {
    concord: [
        { name: 'Naval', plate: 0xbcc7d5, secondary: 0xd7dde3, belt: 0x3e5777, marking: 0xc6a366, roughness: 0 },
        { name: 'Fleet', plate: 0x849bb7, secondary: 0x778fb0, belt: 0x304868, marking: 0xb49355, roughness: .07 },
    ],
    alliance: [
        { name: 'Frontier', plate: 0xaebda9, secondary: 0xc8cebc, belt: 0x3e6456, marking: 0xd89a52, roughness: 0 },
        { name: 'Foundry', plate: 0x91a18a, secondary: 0x839673, belt: 0x59634d, marking: 0xbd7344, roughness: .09 },
    ],
    independents: [
        { name: 'Freeport', plate: 0xd1c8b5, secondary: 0xdfd2b9, belt: 0x4c7475, marking: 0xb87848, roughness: .03 },
        { name: 'Freight', plate: 0xaabec5, secondary: 0x80a0ae, belt: 0x466272, marking: 0xc99656, roughness: .08 },
    ],
    pirates: [
        { name: 'Red Talon', plate: 0x969392, secondary: 0x985e5a, belt: 0x633d41, marking: 0xb34b3d, roughness: .02 },
        { name: 'Salvaged', plate: 0xb3a08a, secondary: 0xc8b59e, belt: 0x554b51, marking: 0x8b4848, roughness: .13 },
    ],
};

const TEMPLATE_FINISHES = {
    'generic-observatory': {
        faction: 'alliance',
        finishes: [
            { name: 'Survey Service', plate: 0xcbc4a9, secondary: 0xe6dcc0, belt: 0x284a3d, marking: 0xc3a165 },
            { name: 'Field Maintenance', plate: 0x828b67, secondary: 0xa4b094, belt: 0x494e36, marking: 0xbe7145 },
        ],
    },
    'generic-shipyard': {
        faction: 'concord',
        finishes: [
            { name: 'Fleet Yard', plate: 0xa1b2bf, secondary: 0xcbd1d0, belt: 0x304b64, marking: 0xbda065 },
            { name: 'Refit Yard', plate: 0x3c5772, secondary: 0x78899a, belt: 0x383d41, marking: 0xb8693e },
        ],
    },
    'generic-gasworks': {
        faction: 'pirates',
        finishes: [
            { name: 'Oxide Works', plate: 0x994334, secondary: 0x4c4946, belt: 0x6f2925, marking: 0xbb6141 },
            { name: 'Salvage Refit', plate: 0xb5a38c, secondary: 0xd3c4a6, belt: 0x50443d, marking: 0xa66b62 },
        ],
    },
    'generic-resort': {
        faction: 'independents',
        finishes: [
            { name: 'Glass Garden', plate: 0xd8c6ab, secondary: 0xeee5d0, belt: 0x4e706b, marking: 0xba9063, light: 0x48d9ad },
            { name: 'Night Market', plate: 0x65778e, secondary: 0xa4a3bb, belt: 0x423e56, marking: 0x9b7181, light: 0xc47be5 },
        ],
    },
    'generic-data-relay': {
        faction: 'independents',
        finishes: [
            { name: 'Courier Exchange', plate: 0xcab99c, secondary: 0xe6dbc0, belt: 0x355c60, marking: 0x407b78 },
            { name: 'Night Circuit', plate: 0x515a83, secondary: 0xa5afc1, belt: 0x30364e, marking: 0x8798b4 },
        ],
    },
    'generic-stockade': {
        faction: 'pirates',
        finishes: [
            { name: 'Black Warrant', plate: 0x656469, secondary: 0x89514c, belt: 0x37383b, marking: 0xa14c43 },
            { name: 'Prison Transfer', plate: 0xb0a390, secondary: 0xc1967c, belt: 0x463e3d, marking: 0xb17055 },
        ],
    },
    'generic-quarantine': {
        faction: 'alliance',
        finishes: [
            { name: 'Clinical Service', plate: 0xb5ccc6, secondary: 0xe2e9df, belt: 0x4c7771, marking: 0x518e85 },
            { name: 'Field Isolation', plate: 0x47605d, secondary: 0x778f80, belt: 0x343f41, marking: 0x91aa87 },
        ],
    },
    'generic-garrison': {
        faction: 'concord',
        finishes: [
            { name: 'Fleet Command', plate: 0xa3b6cb, secondary: 0xcdd7dc, belt: 0x304660, marking: 0x8eaac1 },
            { name: 'Border Service', plate: 0x445466, secondary: 0x73818a, belt: 0x343a40, marking: 0xa77c53, stencil: 0xd3b380 },
        ],
    },
};

const armor = /^(armor|linen|ceramic armor|service lining)$/i;
const secondaryArmor = /^(pale armor|porcelain|armor trim)$/i;
const belts = /^(gunmetal|painted aqua|basalt frame|frame|quarry steel)$/i;
const stripes = /^(oxide stripe|utility ochre|station ochre|ochre)$/i;
const promenadeLighting = /^(promenade accent|resort neon)$/i;

export function stationFinishIndex(id, worldSeed) {
    // Keep the finish consistent across flights, saves and docking films.
    return hashString(`${id}:${worldSeed ?? ''}`) & 1;
}

export function stationFinish(faction, selection = 0, template) {
    const allegiance = canonicalFaction(faction);
    const variants = STATION_FINISHES[allegiance] ?? STATION_FINISHES.independents;
    const index = selection % variants.length;
    const base = variants[index] ?? variants[0];
    const themed = TEMPLATE_FINISHES[template];
    return themed?.faction === allegiance && themed.finishes[index]
        ? { ...base, paintCoverage: .84, ...themed.finishes[index] } : base;
}

export function paintStation(station, scheme) {
    const materials = new Set();
    station.traverse(node => { if (node.isMesh) materials.add(node.material); });
    const tint = new THREE.Color();
    for (const material of materials) {
        if (scheme.light && promenadeLighting.test(material.name)) {
            material.color.setHex(scheme.light);
            material.emissive?.setHex(scheme.light);
            continue;
        }
        const tone = armor.test(material.name) ? scheme.plate : secondaryArmor.test(material.name) ? scheme.secondary
            : belts.test(material.name) ? scheme.belt : stripes.test(material.name) ? scheme.marking
            : material.name === 'ceramic stencil' ? scheme.stencil ?? null : null;
        if (tone === null) continue;
        // Keep the value differences between neighboring plates and every
        // seam in the authored atlas. Glass, ore and plants carry their own finishes.
        material.userData.stationBaseColor ??= material.color.toArray();
        material.color.fromArray(material.userData.stationBaseColor).lerp(tint.setHex(tone), scheme.paintCoverage ?? .55);
        if (material.isMeshStandardMaterial) {
            material.userData.stationBaseRoughness ??= material.roughness;
            material.roughness = Math.min(1, material.userData.stationBaseRoughness + scheme.roughness);
        }
    }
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
    freightGeometry.userData.shared = true;
    return freightGeometry;
}

const cargoColors = [0x526f75, 0x985942, 0xa49a7a, 0x53625d];
const section = (x, y, z, w, h, d) =>
    new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
const freightFrame = [
    section(0,.05,0,1,.1,1), section(0,.95,0,1,.1,1),
    ...[-1,1].flatMap(x => [-1,1].map(z => section(x*.475,.5,z*.477,.062,1,.055))),
    section(-.13,.51,.503,.019,.71,.016), section(.13,.51,.503,.019,.71,.016),
];

function batches(label, geometry, material, matrices) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    mesh.name = label;
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    return mesh;
}

export function addStationDressing(station, faction, selection = 0, seed = 0, template, location) {
    const old = station.getObjectByName('station fittings');
    if (old) return old;
    const scheme = {...stationFinish(faction, selection, template)};
    if (location?.visual?.finish) {
        const accent=new THREE.Color(location.accent).getHex(), base=new THREE.Color(location.secondary).getHex();
        Object.assign(scheme, {name:location.visual.finish, plate:base, secondary:accent, belt:base, marking:accent,
            paintCoverage:.82, stencil:accent, light:accent});
    }
    paintStation(station, scheme);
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
