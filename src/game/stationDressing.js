import * as THREE from 'three';
import { canonicalFaction } from './factions.js';
import { createTurretModel } from './turretModels.js';
import { hashString } from './random.js';

// Hull paint is applied once when a model loads. The two finishes differ in
// weathering while keeping the operator's colours recognizable at a distance.
function finishes(name, plate, secondary, belt, marking) {
    return [.94, .80].map(coverage => ({name, key: name + coverage, plate, secondary, belt, marking, coverage}));
}
export const STATION_FINISHES = {
    concord: finishes('Naval', 0x223c62, 0xc5d8e7, 0x293746, 0x91b8d2),
    alliance: finishes('League', 0xb5a27e, 0xd2c5a2, 0x665e4a, 0xe87c36),
    independents: finishes('Freeport', 0xe4dcc5, 0x487c7f, 0x285859, 0xbc794b),
    pirates: finishes('Red Talon', 0x773a41, 0x995655, 0x473f42, 0x98423d),
    research: finishes('Survey', 0xd7e1df, 0xeaf1ed, 0x6e858b, 0x3cb7c5),
    industrial: finishes('Industrial', 0x788188, 0xa3adb0, 0x4c5357, 0xe6ba3e),
};
const typeFinishes = {
    'generic-observatory': 'research', 'generic-quarantine': 'research',
    'generic-refinery': 'industrial', 'generic-gasworks': 'industrial', torchwell: 'industrial',
};
const armor = /^(armor|linen|ceramic armor|service lining|Unmoored smoke gray armor|(?:argent|torchwell) · hull)$/i;
const panels = /^(pale armor|porcelain|armor trim|clean transfer enamel|(?:argent|torchwell) · armor)$/i;
const belts = /^(gunmetal|painted aqua|basalt frame|frame|quarry steel|mill steel)$/i;
const stripes = /^(oxide stripe|utility ochre|station ochre|ochre|(?:argent|torchwell) · ochre)$/i;

export function stationFinishIndex(id, worldSeed) {
    return hashString(`${id}:${worldSeed ?? ''}`) & 1;
}

export function stationFinish(faction, selection = 0, template) {
    const key = typeFinishes[template] ?? canonicalFaction(faction);
    return (STATION_FINISHES[key] ?? STATION_FINISHES.independents)[selection & 1];
}

const tint = new THREE.Color();
function paintMaterial(material, scheme) {
    if (!material?.color || material.userData.stationPaint === scheme.key) return;
    const name = material.name;
    const tone = armor.test(name) ? scheme.plate : panels.test(name) ? scheme.secondary
        : belts.test(name) ? scheme.belt : stripes.test(name) ? scheme.marking : undefined;
    if (tone === undefined) return;
    const state = material.userData;
    state.stationBaseR ??= material.color.r;
    state.stationBaseG ??= material.color.g;
    state.stationBaseB ??= material.color.b;
    material.color.setRGB(state.stationBaseR, state.stationBaseG, state.stationBaseB).lerp(tint.setHex(tone), scheme.coverage);
    state.stationPaint = scheme.key;
}

export function paintStation(station, scheme) {
    station.traverse(node => {
        if (!node.isMesh) return;
        if (Array.isArray(node.material)) {
            for (const material of node.material) paintMaterial(material, scheme);
        } else paintMaterial(node.material, scheme);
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

export function addStationDressing(station, faction, selection = 0, seed = 0, template) {
    const old = station.getObjectByName('station fittings');
    if (old) return old;
    const scheme = stationFinish(faction, selection, template);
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
