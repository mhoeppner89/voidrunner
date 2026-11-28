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

const armor = /^(armor|linen|ceramic armor|service lining)$/i;
const secondaryArmor = /^(pale armor|porcelain|armor trim)$/i;
const belts = /^(gunmetal|painted aqua|basalt frame|frame|quarry steel)$/i;
const stripes = /^(oxide stripe|utility ochre|station ochre|ochre)$/i;

export function stationFinishIndex(id, worldSeed) {
    // Keep the finish consistent across flights, saves and docking films.
    return hashString(`${id}:${worldSeed ?? ''}`) & 1;
}

export function stationFinish(faction, selection = 0) {
    const variants = STATION_FINISHES[canonicalFaction(faction)] ?? STATION_FINISHES.independents;
    return variants[selection % variants.length] ?? variants[0];
}

export function paintStation(station, scheme) {
    const materials = new Set();
    station.traverse(node => { if (node.isMesh) materials.add(node.material); });
    const tint = new THREE.Color();
    for (const material of materials) {
        const tone = armor.test(material.name) ? scheme.plate : secondaryArmor.test(material.name) ? scheme.secondary
            : belts.test(material.name) ? scheme.belt : stripes.test(material.name) ? scheme.marking : null;
        if (tone === null) continue;
        // Keep the value differences between neighboring plates and every
        // seam in the authored atlas. Glass, ore and plants carry their own finishes.
        material.userData.stationBaseColor ??= material.color.toArray();
        material.color.fromArray(material.userData.stationBaseColor).lerp(tint.setHex(tone), .55);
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

export function addStationDressing(station, faction, selection = 0, seed = 0) {
    const old = station.getObjectByName('station fittings');
    if (old) return old;
    const scheme = stationFinish(faction, selection);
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
