import {createFlightEffectMaterial} from './flightDepth.js';
import { stationFallbackData } from './stationFallbackData.js';
import * as THREE from '../../vendor/three.module.min.js';
import { SHIPS } from './data.js';
export { shipTopDownProfile } from './shipTopDownProfile.js';
const keyOf = (x, y, z) => `${x},${y},${z}`;
const FACE_DEFS = [
    {
        direction: [1, 0, 0],
        normal: [1, 0, 0],
        corners: [
            [1, -1, -1],
            [1, 1, -1],
            [1, 1, 1],
            [1, -1, 1],
        ],
    },
    {
        direction: [-1, 0, 0],
        normal: [-1, 0, 0],
        corners: [
            [-1, -1, 1],
            [-1, 1, 1],
            [-1, 1, -1],
            [-1, -1, -1],
        ],
    },
    {
        direction: [0, 1, 0],
        normal: [0, 1, 0],
        corners: [
            [-1, 1, -1],
            [-1, 1, 1],
            [1, 1, 1],
            [1, 1, -1],
        ],
    },
    {
        direction: [0, -1, 0],
        normal: [0, -1, 0],
        corners: [
            [-1, -1, 1],
            [-1, -1, -1],
            [1, -1, -1],
            [1, -1, 1],
        ],
    },
    {
        direction: [0, 0, 1],
        normal: [0, 0, 1],
        corners: [
            [-1, -1, 1],
            [1, -1, 1],
            [1, 1, 1],
            [-1, 1, 1],
        ],
    },
    {
        direction: [0, 0, -1],
        normal: [0, 0, -1],
        corners: [
            [1, -1, -1],
            [-1, -1, -1],
            [-1, 1, -1],
            [1, 1, -1],
        ],
    },
];
const coordinateShade = (x, y, z) => {
    const value = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return value - Math.floor(value);
};
export class VoxelGrid {
    cells = new Map();
    set(x, y, z, material) {
        this.cells.set(keyOf(Math.round(x), Math.round(y), Math.round(z)), material);
    }
    get(x, y, z) {
        return this.cells.get(keyOf(x, y, z));
    }
    fillBox(x0, x1, y0, y1, z0, z1, material) {
        const minX = Math.min(Math.round(x0), Math.round(x1));
        const maxX = Math.max(Math.round(x0), Math.round(x1));
        const minY = Math.min(Math.round(y0), Math.round(y1));
        const maxY = Math.max(Math.round(y0), Math.round(y1));
        const minZ = Math.min(Math.round(z0), Math.round(z1));
        const maxZ = Math.max(Math.round(z0), Math.round(z1));
        for (let x = minX; x <= maxX; x += 1) {
            for (let y = minY; y <= maxY; y += 1) {
                for (let z = minZ; z <= maxZ; z += 1)
                    this.set(x, y, z, material);
            }
        }
    }
    fillCylinderX(x0, x1, radius, material, cy = 0, cz = 0) {
        const r = Math.max(1, Math.round(radius));
        for (let x = Math.round(Math.min(x0, x1)); x <= Math.round(Math.max(x0, x1)); x += 1) {
            for (let y = -r; y <= r; y += 1) {
                for (let z = -r; z <= r; z += 1) {
                    if (y * y + z * z <= radius * radius)
                        this.set(x, cy + y, cz + z, material);
                }
            }
        }
    }
    fillCylinderZ(z0, z1, radius, material, cx = 0, cy = 0) {
        const r = Math.max(1, Math.round(radius));
        for (let z = Math.round(Math.min(z0, z1)); z <= Math.round(Math.max(z0, z1)); z += 1) {
            for (let x = -r; x <= r; x += 1) {
                for (let y = -r; y <= r; y += 1) {
                    if (x * x + y * y <= radius * radius)
                        this.set(cx + x, cy + y, z, material);
                }
            }
        }
    }
    fillRingX(x0, x1, majorRadius, tubeRadius, material) {
        const outer = Math.ceil(majorRadius + tubeRadius);
        for (let x = Math.round(Math.min(x0, x1)); x <= Math.round(Math.max(x0, x1)); x += 1) {
            for (let y = -outer; y <= outer; y += 1) {
                for (let z = -outer; z <= outer; z += 1) {
                    const radial = Math.hypot(y, z);
                    if (Math.abs(radial - majorRadius) <= tubeRadius)
                        this.set(x, y, z, material);
                }
            }
        }
    }
    line(start, end, radius, material) {
        const dx = end[0] - start[0];
        const dy = end[1] - start[1];
        const dz = end[2] - start[2];
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 1.2));
        const r = Math.max(0, Math.round(radius));
        for (let index = 0; index <= steps; index += 1) {
            const t = index / steps;
            const x = Math.round(start[0] + dx * t);
            const y = Math.round(start[1] + dy * t);
            const z = Math.round(start[2] + dz * t);
            this.fillBox(x - r, x + r, y - r, y + r, z - r, z + r, material);
        }
    }
    exposedCells(materials) {
        const cells=[];
        let faces=0;
        for(const [key,material] of this.cells){
            const paint=materials.indexOf(material);
            if(paint<0)continue;
            const [x,y,z]=key.split(',').map(Number);
            let mask=0;
            for(let i=0;i<FACE_DEFS.length;i++){
                const [dx,dy,dz]=FACE_DEFS[i].direction;
                if(!this.get(x+dx,y+dy,z+dz)){mask|=1<<i;faces++;}
            }
            if(mask)cells.push(x,y,z,paint,mask);
        }
        return {cells,faces,materials};
    }
    buildGeometry(unit,palette,materials){
        return voxelGeometry(this.exposedCells([...materials]),unit,palette);
    }
}
function voxelGeometry({cells,faces,materials},unit,palette){
    const positions=new Float32Array(faces*12),normals=new Float32Array(faces*12),colors=new Float32Array(faces*12);
    const indices=faces*4>=65536?new Uint32Array(faces*6):new Uint16Array(faces*6);
    const baseColors=materials.map(material=>new THREE.Color(palette[material])),base=new THREE.Color(),half=unit*.5;
    let offset=0,index=0;
    for(let i=0;i<cells.length;i+=5){
        const x=cells[i],y=cells[i+1],z=cells[i+2],paint=cells[i+3],mask=cells[i+4];
        const shade=(coordinateShade(x,y,z)-.5)*(materials[paint]==='dark'?.09:.055);
        base.copy(baseColors[paint]).offsetHSL(0,0,shade);
        for(let side=0;side<FACE_DEFS.length;side++){
            if(!(mask&(1<<side)))continue;
            const face=FACE_DEFS[side],vertex=offset/3;
            for(const corner of face.corners){
                positions[offset]=x*unit+corner[0]*half;positions[offset+1]=y*unit+corner[1]*half;positions[offset+2]=z*unit+corner[2]*half;
                normals[offset]=face.normal[0];normals[offset+1]=face.normal[1];normals[offset+2]=face.normal[2];
                colors[offset]=base.r;colors[offset+1]=base.g;colors[offset+2]=base.b;
                offset+=3;
            }
            indices[index++]=vertex;indices[index++]=vertex+1;indices[index++]=vertex+2;
            indices[index++]=vertex;indices[index++]=vertex+2;indices[index++]=vertex+3;
        }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geometry.setIndex(new THREE.BufferAttribute(indices,1));
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    return geometry;
}
const fillTaperedBody = (grid, z0, z1, profile, material) => {
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    const length = Math.max(1, maxZ - minZ);
    for (let z = minZ; z <= maxZ; z += 1) {
        const t = (z - minZ) / length;
        const { width, height } = profile(t);
        grid.fillBox(-Math.round(width), Math.round(width), -Math.round(height), Math.round(height), z, z, material);
    }
};
const markCanopy = (grid, x0, x1, z0, z1, y) => {
    for (let z = z0; z <= z1; z += 1) {
        const inset = z === z0 || z === z1 ? 1 : 0;
        grid.fillBox(x0 + inset, x1 - inset, y, y, z, z, 'canopy');
    }
};
// Helpers for the RGO-style redesign pass.
// `addStripe` paints a thin emissive stripe along a span of z cells — useful
// for engine manifolds and hull trim. seed pushes a hue via accent/warning.
const addStripe = (grid, y, z0, z1, material) => {
    grid.fillBox(-1, 1, y, y, z0, z1, material);
};
// Antennas / stabilizer fins: thin greebling that makes the silhouette
// readable from a distance. `width` is the run along z, `wing` is the
// outward offset on the +x / -x side.
const addFin = (grid, side, anchorX, tipX, y, z0, z1, material = 'dark') => {
    for (let z = z0; z <= z1; z += 1) {
        const t = (z - z0) / Math.max(1, z1 - z0);
        const x = Math.round(anchorX + (tipX - anchorX) * t);
        const thickness = Math.max(0, Math.round((1 - t) * 1.5));
        if (thickness === 0) {
            grid.set(x * side, y, z, material);
        }
        else {
            grid.fillBox(x * side, x * side, y - thickness, y + thickness, z, z, material);
        }
    }
};
// Wing-tip nav lights: a single red/green emissive voxel at every wingtip —
// RGO ships always have these and they're the cheapest "this is a real ship"
// cue you can add.
const addNavLights = (grid, lights) => {
    for (const [x, y, z, kind] of lights) {
        if (kind === 'red') grid.set(x, y, z, 'warning');
        else if (kind === 'green') grid.set(x, y, z, 'accent');
        else grid.set(x, y, z, 'window');
    }
};
// Long engine plume cap: a trailing emissive beacon inside a darker skirt,
// for "this fighter just lit its afterburner" look.
const addEnginePlume = (grid, x, y, nose, tail, material = 'engine') => {
    grid.fillBox(x, x, y - 1, y + 1, nose, tail, 'dark');
    grid.fillBox(x, x, y, y, nose + 1, tail - 1, material);
};
const buildKestrel = () => {
    const grid = new VoxelGrid();
    // Sharper, longer nose + broader swept wings — a more chiseled
    // RGO-style silhouette than the older stubby-arrow version.
    fillTaperedBody(grid, -28, 18, (t) => ({
        width: t < 0.18 ? 0.5 + t * 9 : t < 0.74 ? 3.4 : 2.7 - (t - 0.74) * 2.8,
        height: t < 0.22 ? 0.6 + t * 4 : 1.7,
    }), 'hull');
    // Long belly spine (gives the ship a snaky read from the side).
    grid.fillBox(-2, 2, -2, 0, -4, 17, 'dark');
    addStripe(grid, 1, -4, 17, 'accent');
    // Swept wings — wider on the aft half where the engines flare.
    for (let z = -4; z <= 11; z += 1) {
        const span = Math.round(4 + (z + 4) * 0.72);
        const inner = Math.max(3, Math.round(4 - (z + 4) * 0.06));
        grid.fillBox(-span, -inner, 0, 1, z, z, 'hull');
        grid.fillBox(inner, span, 0, 1, z, z, 'hull');
        // Per-wing-tip nav light, alternating red/green for the silhouette read.
        if (z % 4 === 0) {
            grid.set(-span, 1, z, z % 8 === 0 ? 'warning' : 'accent');
            grid.set(span, 1, z, z % 8 === 0 ? 'accent' : 'warning');
        }
    }
    // Wingtip extensions (small fins that bow outward past the wing).
    addFin(grid, -1, 4, 12, 0, 4, 12, 'hull');
    addFin(grid, 1, 4, 12, 0, 4, 12, 'hull');
    // Twin engine cluster (was buried deep before; now reads as a thruster
    // block with a glowing cap).
    grid.fillBox(-3, -1, -1, 1, 12, 19, 'dark');
    grid.fillBox(1, 3, -1, 1, 12, 19, 'dark');
    addEnginePlume(grid, -2, 0, 19, 23, 'engine');
    addEnginePlume(grid, 2, 0, 19, 23, 'engine');
    // Forward-swept antennas on the spine.
    grid.line([0, 2, -8], [0, 4, -16], 0, 'dark');
    grid.line([0, 2, -8], [1, 5, -18], 0, 'dark');
    // Cockpit with a tinted upper canopy.
    markCanopy(grid, -1, 1, -14, -7, 2);
    addStripe(grid, 3, -14, -7, 'warning');
    // Belly warning stripe.
    addStripe(grid, -2, -2, 16, 'window');
    return {
        grid,
        unit: 0.235,
        enginePorts: [[-2, 0, 23.7], [2, 0, 23.7]],
    };
};
const buildTalon = () => {
    const grid = new VoxelGrid();
    // Bigger, more aggressive wing plan; pirate alloy has darker shards
    // embedded in the hull seams.
    fillTaperedBody(grid, -22, 19, (t) => ({
        width: t < 0.22 ? 1 + t * 9 : t < 0.72 ? 4.0 : 3.8 - (t - 0.72) * 6,
        height: t < 0.28 ? 0.7 + t * 4 : 1.7,
    }), 'hull');
    // Asymmetric damage: left wing has a notched-out chunk from the front.
    grid.fillBox(-3, -3, 0, 1, -12, -7, 'dark');
    // Belly spike for the RGO asymmetric silhouette.
    grid.fillBox(-2, 2, -3, -3, -8, 12, 'dark');
    addStripe(grid, -4, -6, 12, 'warning');
    // Razor wings with negative sweep at the tips (folds inward).
    for (let z = -10; z <= 12; z += 1) {
        const centerBias = 1 - Math.abs(z + 1) / 14;
        const span = Math.max(5, Math.round(10 + centerBias * 10));
        const inner = z < -3 ? 2 : 3;
        grid.fillBox(-span, -inner, 0, 1, z, z, z < -6 ? 'dark' : 'hull');
        grid.fillBox(inner, span, 0, 1, z, z, z < -6 ? 'dark' : 'hull');
        if (z % 3 === 0) {
            grid.set(-span, 1, z, 'accent');
            grid.set(span, 1, z, 'accent');
        }
    }
    // Wingtip dagger-fin extensions.
    addFin(grid, -1, 10, 16, 0, -2, 14, 'dark');
    addFin(grid, 1, 10, 16, 0, -2, 14, 'dark');
    // Twin engine cluster with longer plumes (hostile ships run hotter).
    grid.fillBox(-7, -4, -1, 1, 13, 19, 'dark');
    grid.fillBox(4, 7, -1, 1, 13, 19, 'dark');
    addEnginePlume(grid, -5.5, 0, 19, 24, 'engine');
    addEnginePlume(grid, 5.5, 0, 19, 24, 'engine');
    // Side-mounted gun pods.
    grid.fillBox(-9, -8, 0, 0, 4, 10, 'dark');
    grid.fillBox(8, 9, 0, 0, 4, 10, 'dark');
    grid.fillBox(-9, -9, 0, 0, 6, 8, 'warning');
    grid.fillBox(9, 9, 0, 0, 6, 8, 'warning');
    // Forward antenna pair.
    grid.line([-2, 2, -8], [-3, 5, -16], 0, 'dark');
    grid.line([2, 2, -8], [3, 5, -16], 0, 'dark');
    markCanopy(grid, -2, 2, -11, -3, 2);
    addStripe(grid, 3, -11, -3, 'warning');
    return {
        grid,
        unit: 0.24,
        enginePorts: [[-5.5, 0, 24.7], [5.5, 0, 24.7]],
    };
};
const buildWarden = () => {
    const grid = new VoxelGrid();
    fillTaperedBody(grid, -22, 21, (t) => ({
        width: t < 0.16 ? 1.4 + t * 22 : t < 0.78 ? 5.2 : 4.8 - (t - 0.78) * 7,
        height: t < 0.2 ? 1 + t * 8 : 2.7,
    }), 'hull');
    // Belly spine + carbon streaks.
    grid.fillBox(-4, 4, -3, 1, -2, 19, 'dark');
    addStripe(grid, 2, -2, 19, 'accent');
    // Wider sweep wings with strong nav lights.
    grid.fillBox(-13, -4, -1, 1, -3, 13, 'hull');
    grid.fillBox(4, 13, -1, 1, -3, 13, 'hull');
    addNavLights(grid, [[-13, 1, 4, 'green'], [13, 1, 4, 'red'], [-13, 1, 10, 'green'], [13, 1, 10, 'red']]);
    // Aft flank thrusters that come out of the wing shoulders.
    grid.fillBox(-12, -9, -2, 2, 6, 15, 'dark');
    grid.fillBox(9, 12, -2, 2, 6, 15, 'dark');
    grid.fillBox(-6, -4, 2, 7, 11, 19, 'dark');
    grid.fillBox(4, 6, 2, 7, 11, 19, 'dark');
    // Four-engine cluster with extra-long plumes (Concord patrol has the
    // largest engine bay of any escort).
    for (const [x, y, z0, z1] of [[-8, 0, 14, 21], [-3, 0, 14, 21], [3, 0, 14, 21], [8, 0, 21, 25]]) {
        addEnginePlume(grid, x, y, z0, z1, 'engine');
    }
    // Tail fins flanking the engine block.
    addFin(grid, -1, 4, 10, 1, 14, 20, 'dark');
    addFin(grid, 1, 4, 10, 1, 14, 20, 'dark');
    // Top antenna array + radar dish.
    markCanopy(grid, -2, 2, -10, -3, 3);
    grid.line([0, 3, -8], [0, 6, -14], 0, 'dark');
    grid.set(0, 6, -14, 'window');
    grid.fillBox(-1, 1, 3, 3, 1, 7, 'window');
    return {
        grid,
        unit: 0.245,
        enginePorts: [[-8, 0, 25.7], [-3, 0, 25.7], [3, 0, 25.7], [8, 0, 25.7]],
    };
};
const buildProspector = () => {
    const grid = new VoxelGrid();
    fillTaperedBody(grid, -19, 18, (t) => ({
        width: t < 0.22 ? 1.2 + t * 14 : t < 0.74 ? 4.5 : 4.4 - (t - 0.74) * 6,
        height: t < 0.22 ? 0.8 + t * 6 : 2.4,
    }), 'hull');
    grid.fillBox(-3, 3, -3, 2, -2, 17, 'dark');
    // Twin retractable mining arms (asymmetric: one tucked, one extended).
    for (const [side, extended] of [[-1, false], [1, true]]) {
        const x0 = side < 0 ? -11 : 7;
        const x1 = side < 0 ? -7 : 11;
        grid.fillBox(x0, x1, -3, 3, -3, 17, 'hull');
        grid.fillBox(x0, x1, -1, 1, 2, 7, 'accent');
        // Drill head always visible at the end of each arm.
        grid.fillBox(side * 12 - 1, side * 12 + 1, -2, 2, extended ? 2 : -2, 8, 'dark');
        grid.fillBox(side * 12, side * 12, -1, 1, extended ? -3 : 0, extended ? 0 : 4, 'warning');
        // Tether cable running belly->drill.
        grid.line([side * 5, -1, -12], [side * 7, -1, extended ? -25 : -22], 1, 'dark');
        grid.line([side * 7, -1, extended ? -25 : -22], [side * 7, -1, extended ? -30 : -27], 0, 'warning');
        // Engine cluster placed aft of the drill arm position.
        grid.fillBox(side * 9 - 1, side * 9 + 1, -2, 2, 13, 21, 'dark');
        addEnginePlume(grid, side * 9, 0, 21, 25, 'engine');
    }
    // Forward surveyor antenna.
    grid.line([0, 3, -10], [0, 6, -16], 0, 'dark');
    grid.set(0, 6, -16, 'accent');
    markCanopy(grid, -2, 2, -11, -4, 3);
    grid.fillBox(-1, 1, 2, 2, 0, 8, 'window');
    return {
        grid,
        unit: 0.24,
        enginePorts: [[-9, 0, 25.7], [9, 0, 25.7]],
    };
};
const buildLancer = () => {
    const grid = new VoxelGrid();
    // Razor-thin interceptor: longer nose + tail-stinger for the bounty hunter.
    fillTaperedBody(grid, -30, 19, (t) => ({
        width: t < 0.3 ? 0.5 + t * 8 : t < 0.7 ? 3.2 : 3.0 - (t - 0.7) * 4.2,
        height: t < 0.3 ? 0.5 + t * 4 : 1.5,
    }), 'hull');
    grid.fillBox(-2, 2, -2, 1, -6, 18, 'dark');
    // Razor delta wings — narrower but longer, with negative sweeps.
    for (let z = -10; z <= 13; z += 1) {
        const t = (z + 10) / 23;
        const span = Math.round(3 + t * 14);
        grid.fillBox(-span, -2, 0, 1, z, z, 'hull');
        grid.fillBox(2, span, 0, 1, z, z, 'hull');
        if (z % 4 === 0) {
            grid.set(-span, 1, z, 'warning');
            grid.set(span, 1, z, 'warning');
        }
    }
    // Twin forward-swept canards.
    for (const side of [-1, 1]) {
        grid.fillBox(side * 7 - 1, side * 7 + 1, -1, 0, -24, -10, 'dark');
        grid.fillBox(side * 12 - 1, side * 12 + 1, -1, 0, -19, -6, 'dark');
        grid.set(side * 12, 0, -19, 'accent');
    }
    // Three-engine cluster (the ripcord thrust to outrun police).
    for (const x of [-4, 0, 4]) {
        grid.fillBox(x - 1, x + 1, -1, 1, 13, 22, 'dark');
        addEnginePlume(grid, x, 0, 22, 27, 'engine');
    }
    // Dorsal spine antenna.
    markCanopy(grid, -1, 1, -16, -9, 2);
    addStripe(grid, 3, -16, -9, 'warning');
    grid.line([0, 4, -6], [0, 7, -10], 0, 'dark');
    return {
        grid,
        unit: 0.23,
        enginePorts: [[-4, 0, 27.7], [0, 0, 27.7], [4, 0, 27.7]],
    };
};
const buildAtlasFreighter = () => {
    const grid = new VoxelGrid();
    // Long central spine.
    grid.fillBox(-3, 3, -3, 3, -38, 38, 'dark');
    fillTaperedBody(grid, -42, -22, (t) => ({ width: 1 + t * 7, height: 1 + t * 3 }), 'hull');
    grid.fillBox(-6, 6, -4, 4, -27, -12, 'hull');
    grid.fillBox(-4, 4, 4, 8, -32, -19, 'dark');
    markCanopy(grid, -3, 3, -32, -23, 9);
    addStripe(grid, 10, -32, -23, 'warning');
    // Four cargo pods (two per side) instead of three — bigger silhouette
    // for the long-haul hauler.
    const cargoZ = [-12, -2, 10, 22];
    for (const z of cargoZ) {
        for (const side of [-1, 1]) {
            const cx = side * 14;
            const podHeight = Math.abs(z) > 10 ? 6 : 5;
            grid.fillBox(cx - 7, cx + 7, -podHeight, podHeight, z - 6, z + 6, 'hull');
            // Window strips on the pod so it reads as occupied.
            grid.fillBox(cx - 6, cx + 6, -1, 1, z - 5, z + 5, 'window');
            grid.fillBox(cx - 2, cx + 2, -podHeight - 1, -podHeight - 1, z - 4, z + 4, 'dark');
            // Connector strut from spine to pod.
            grid.line([side * 4, 0, z], [side * 7, 0, z], 1, 'dark');
            grid.set(side * 7, 0, z, 'accent');
        }
    }
    // Industrial radiator vents under the belly between cargo pods.
    for (const z of [-7, 5, 17]) {
        grid.fillBox(-2, 2, -5, -5, z - 1, z + 1, 'warning');
    }
    // Aft engine housing — wider than before.
    grid.fillBox(-12, 12, -5, 5, 33, 42, 'dark');
    addStripe(grid, 6, 33, 42, 'window');
    for (const x of [-9, -3, 3, 9]) {
        grid.fillBox(x - 2, x + 2, -3, 3, 36, 46, 'dark');
        addEnginePlume(grid, x, 0, 46, 52, 'engine');
    }
    // Dorsal antenna + long-running lights.
    addStripe(grid, 5, -32, 30, 'window');
    grid.line([0, 9, -28], [0, 14, -38], 0, 'dark');
    grid.set(0, 14, -38, 'warning');
    // Wing-tip nav lights.
    addNavLights(grid, [[-16, 7, -4, 'green'], [16, 7, -4, 'red'], [-16, 7, 24, 'green'], [16, 7, 24, 'red'], [-16, 7, 12, 'green'], [16, 7, 12, 'red']]);
    return {
        grid,
        unit: 0.35,
        enginePorts: [[-9, 0, 52.8], [-3, 0, 52.8], [3, 0, 52.8], [9, 0, 52.8]],
    };
};
const SHIP_BUILDERS = {
    blade:buildLancer, speedster:buildTalon, legionary:buildLancer, andromeda:buildWarden, torsas:buildKestrel, astra:buildKestrel,
    kestrel: buildKestrel,
    talon: buildTalon,
    demon: buildTalon,
    mule: buildAtlasFreighter,
    scrapper: buildTalon,
    warden: buildWarden,
    prospector: buildProspector,
    lancer: buildLancer,
    'atlas-freighter': buildAtlasFreighter,
};
export const shipVariantForRole = (role) => {
    switch (role) {
        case 'trader':
            return 'atlas-freighter';
        case 'miner':
            return 'prospector';
        case 'patrol':
            return 'warden';
        case 'pirate':
            return 'scrapper';
        case 'bounty':
            return 'lancer';
        case 'escort':
            return 'kestrel';
    }
};
// The player's purchasable hulls map onto the shared voxel builders so the
// cockpit schematic can draw the same silhouette the hangar renders in 3D.
export const playerShipVariant = (shipId) => SHIPS[shipId]?.variant ?? 'kestrel';
export const paletteForFaction = (faction, hostile) => {
    if (hostile) {
        return {
            hull: 0x71443d,
            dark: 0x241818,
            accent: 0xc84b35,
            canopy: 0xff6a45,
            engine: 0xff7a3f,
            warning: 0xf0b24d,
            window: 0xffb359,
        };
    }
    switch (faction) {
        case 'alliance': return {hull:0xd0d1c1,dark:0x25313b,accent:0xe5bb47,canopy:0x142330,engine:0x81dafa,warning:0xffbb55,window:0xb5e9ff};
        case 'concord':
            return {
                hull: 0x839ba4,
                dark: 0x26333a,
                accent: 0x68c6e4,
                canopy: 0x7fe5f3,
                engine: 0x6ad9f1,
                warning: 0xe7794a,
                window: 0x9be9ef,
            };
        case 'independents': return {hull:0x93999d,dark:0x293239,accent:0xb5a481,canopy:0x65c0d0,engine:0x6ad9f1,warning:0xdf7140,window:0x98d7e4};
        case 'pirates':
            return {
                hull: 0x71443d,
                dark: 0x241818,
                accent: 0xc84b35,
                canopy: 0xff6a45,
                engine: 0xff7a3f,
                warning: 0xf0b24d,
                window: 0xffb359,
            };
        // The player's showroom paint: a neutral slate-and-amber livery that
        // reads as "your ship" without borrowing any faction's colors.
        case 'player':
            return {
                hull: 0x8a97a0,
                dark: 0x2a3238,
                accent: 0xe0a63f,
                canopy: 0x8ee0ef,
                engine: 0x7fd4ea,
                warning: 0xe7794a,
                window: 0xb4e6ee,
            };
    }
};
const createStationPaintTexture = (palette, seed) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    const base = new THREE.Color(palette.hull);
    const dark = new THREE.Color(palette.dark);
    const accent = new THREE.Color(palette.accent ?? palette.engine ?? 0xffffff);
    const baseHex = `#${base.getHexString()}`;
    const darkHex = `#${dark.getHexString()}`;
    const accentRgb = `${Math.round(accent.r * 255)}, ${Math.round(accent.g * 255)}, ${Math.round(accent.b * 255)}`;
    context.fillStyle = baseHex;
    context.fillRect(0, 0, 256, 256);
    // Pixelated noise so the painted hull reads as greebled sheet metal
    // rather than a plastic monotone.
    const rng = mulberry32(`${seed}:paint`);
    for (let y = 0; y < 256; y += 4) {
        for (let x = 0; x < 256; x += 4) {
            const variance = (rng() - 0.5) * 0.22;
            const row = base.clone().offsetHSL((rng() - 0.5) * 0.012, 0, variance);
            context.fillStyle = `#${row.getHexString()}`;
            context.fillRect(x, y, 4, 4);
        }
    }
    // Panel grid: every 64u a darker seam, every 32u a rivet row.
    context.strokeStyle = `rgba(${accentRgb}, 0.12)`;
    context.lineWidth = 2;
    for (let x = 0; x < 256; x += 64) {
        context.beginPath(); context.moveTo(x + 0.5, 0); context.lineTo(x + 0.5, 256); context.stroke();
    }
    for (let y = 0; y < 256; y += 64) {
        context.beginPath(); context.moveTo(0, y + 0.5); context.lineTo(256, y + 0.5); context.stroke();
    }
    context.strokeStyle = `rgba(0,0,0,0.6)`;
    context.lineWidth = 1;
    for (let x = 32; x < 256; x += 32) {
        context.beginPath(); context.moveTo(x + 0.5, 0); context.lineTo(x + 0.5, 256); context.stroke();
    }
    for (let y = 32; y < 256; y += 32) {
        context.beginPath(); context.moveTo(0, y + 0.5); context.lineTo(256, y + 0.5); context.stroke();
    }
    // Subtle rivets at panel intersections.
    context.fillStyle = darkHex;
    for (let y = 64; y < 256; y += 64) {
        for (let x = 64; x < 256; x += 64) {
            context.fillRect(x - 2, y - 2, 4, 4);
        }
    }
    // A handful of dark "weathering" streaks so the paint isn't sterile.
    context.fillStyle = `rgba(0,0,0,0.18)`;
    for (let i = 0; i < 12; i += 1) {
        const x = Math.floor(rng() * 240);
        const y = Math.floor(rng() * 240);
        context.fillRect(x, y, 6 + Math.floor(rng() * 14), 1);
    }
    // Bright accent chevrons at random — same accent color as the windows
    // so the hulls feel like they belong to the same colour family.
    context.fillStyle = `rgba(${accentRgb}, 0.9)`;
    for (let i = 0; i < 4; i += 1) {
        const x = Math.floor(rng() * 200);
        const y = Math.floor(rng() * 220);
        context.fillRect(x, y, 12, 2);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestMipmapNearestFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3.5, 3.5);
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
};
// Tiny mulberry32 keyed by string so the station paint variations stay
// deterministic for a given seed.
const mulberry32 = (seedString) => {
    let h = 1779033703 ^ seedString.length;
    for (let i = 0; i < seedString.length; i += 1) {
        h = Math.imul(h ^ seedString.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};
const createVoxelMeshes = (hullGeometry, glowGeometry, unit, palette, roughness, metalness, hullMap = null) => {
    const group = new THREE.Group();
    // Glossy painted metal: a clearcoat over a faceted hull so the low-poly ship
    // catches the environment map and reads like a Rebel Galaxy Outlaw hull rather
    // than flat matte voxels. Stations may pass a hullMap so the paint panel
    // texture gets multiplied with the per-vertex faction color.
    const hullMaterial = new THREE.MeshPhysicalMaterial({
        map: hullMap,
        vertexColors: true,
        roughness,
        metalness,
        flatShading: true,
        emissive: 0x020303,
        emissiveIntensity: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.85,
    });
    const glowMaterial = new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: false,
    });
    const hull = new THREE.Mesh(hullGeometry, hullMaterial);
    hull.name = 'voxel-hull';
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.name = 'voxel-glow';
    // Fresnel rim: an inflated copy of the hull that glows at grazing angles.
    // Two-tone: sun-facing edges pick up a sodium-orange tint, shadow-facing
    // edges pick up cool cobalt, and the mid-band carries the faction accent.
    // This is the *distinct* Rebel Galaxy Outlaw silhouette cue — a single
    // neon accent alone reads flat.
    const sunColor = new THREE.Color(0xffb070);
    const shadowColor = new THREE.Color(0x4d6fa0);
    const rimMaterial = createFlightEffectMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(palette.accent ?? palette.engine ?? 0x6ad9f1) },
            uSun: { value: sunColor },
            uShadow: { value: shadowColor },
            uIntensity: { value: 0.95 },
        },
        vertexShader: `
            varying vec3 vNormal;
            varying vec3 vView;
            varying vec3 vWorldNormal;
            void main() {
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vec4 mv = viewMatrix * worldPos;
                vNormal = normalize(mat3(modelMatrix) * normal);
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                vView = normalize(cameraPosition - worldPos.xyz);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uSun;
            uniform vec3 uShadow;
            uniform float uIntensity;
            varying vec3 vNormal;
            varying vec3 vView;
            varying vec3 vWorldNormal;
            void main() {
                vec3 n = normalize(vWorldNormal);
                vec3 v = normalize(vView);
                float facing = clamp(dot(n, v), 0.0, 1.0);
                float fresnel = pow(1.0 - facing, 2.4);
                // Faction tint when looking at the ship dead-on, sun where the
                // sun would hit the curve, cool on the back side.
                vec3 col = mix(uShadow, uColor, smoothstep(0.05, 0.55, facing));
                col = mix(col, uSun, smoothstep(0.45, 0.95, facing) * 0.85);
                gl_FragColor = vec4(col * fresnel * uIntensity, fresnel);
            }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
    });
    const rimGeometry = hullGeometry.clone();
    const inset = unit * 0.55;
    const rimPos = rimGeometry.getAttribute('position');
    const rimNorm = rimGeometry.getAttribute('normal');
    for (let index = 0; index < rimPos.count; index += 1) {
        rimPos.setXYZ(index, rimPos.getX(index) + rimNorm.getX(index) * inset, rimPos.getY(index) + rimNorm.getY(index) * inset, rimPos.getZ(index) + rimNorm.getZ(index) * inset);
    }
    rimPos.needsUpdate = true;
    rimGeometry.computeBoundingSphere();
    const rim = new THREE.Mesh(rimGeometry, rimMaterial);
    rim.name = 'hull-rim';
    rim.renderOrder = 2;
    group.add(hull, glow, rim);
    group.userData.rimMaterial = rimMaterial;
    return { group, hullMaterial, glowMaterial, rimMaterial };
};
// Models with different identities or paint can use the same authored voxel
// hull. Retain its exposed cells, without holding any materials or GPU buffers.
const shipSurfaces=new WeakMap();
export const createVoxelShipModel = (variant, palette) => {
    const builder=SHIP_BUILDERS[variant];
    let blueprint=shipSurfaces.get(builder);
    if(!blueprint){
        const {grid,unit,enginePorts}=builder();
        blueprint={unit,enginePorts,hull:grid.exposedCells(['hull','dark','accent']),
            glow:grid.exposedCells(['canopy','engine','warning','window'])};
        // These authored coordinates are integral and fit in sixteen bits.
        blueprint.hull.cells=Int16Array.from(blueprint.hull.cells);
        blueprint.glow.cells=Int16Array.from(blueprint.glow.cells);
        shipSurfaces.set(builder,blueprint);
    }
    const {group,hullMaterial,glowMaterial,rimMaterial}=createVoxelMeshes(
        voxelGeometry(blueprint.hull,blueprint.unit,palette),voxelGeometry(blueprint.glow,blueprint.unit,palette),
        blueprint.unit,palette,.42,.25);
    group.name = `voxel-ship-${variant}`;
    group.userData.baseScale = 1;
    group.userData.variant = variant;
    return {
        group,
        variant,
        enginePorts: blueprint.enginePorts.map(([x, y, z]) => new THREE.Vector3(x * blueprint.unit, y * blueprint.unit, z * blueprint.unit)),
        hullMaterial,
        glowMaterial,
        rimMaterial,
    };
};

// The bake preserves each exposed voxel face and paint boundary, including the
// rotating ring. Expand rectangles straight into uploadable typed arrays.
function stationGeometry(encoded, unit, colors) {
    const bytes = atob(encoded), quads = bytes.length / 6;
    const positions = new Float32Array(quads * 12), normals = new Float32Array(quads * 12);
    const paint = new Float32Array(quads * 12);
    const IndexArray = quads * 4 <= 65536 ? Uint16Array : Uint32Array;
    const indices = new IndexArray(quads * 6);
    for (let quad = 0; quad < quads; quad++) {
        const at = quad * 6, flag = bytes.charCodeAt(at), face = FACE_DEFS[flag >> 3];
        const axis = Math.floor((flag >> 3) / 2), u = (axis + 1) % 3, v = (axis + 2) % 3;
        const color = colors[flag & 7];
        for (let j = 0; j < 4; j++) {
            const offset = 12 * quad + 3 * j, corner = face.corners[j];
            for (let k = 0; k < 3; k++) {
                const span = k === u ? bytes.charCodeAt(at + 4) : k === v ? bytes.charCodeAt(at + 5) : 1;
                positions[offset + k] = (bytes.charCodeAt(at + 1 + k) - 128 + (corner[k] > 0 ? span - 0.5 : -0.5)) * unit;
                normals[offset + k] = face.normal[k];
            }
            color.toArray(paint, offset);
        }
        const vertex = quad * 4;
        indices.set([vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3], quad * 6);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
}

export function createVoxelStationModel(id) {
    const {unit, palette, parts} = stationFallbackData[id];
    const colors = Object.values(palette).map(value => new THREE.Color(value));
    const texture = createStationPaintTexture(palette, id + '-station');
    const root = new THREE.Group();
    root.name = id + '-voxel-station';
    for (let i = 0; i < parts.length; i++) {
        const [hull, glow] = parts[i].map(encoded => stationGeometry(encoded, unit, colors));
        const roughness = id === 'rook' ? 0.74 : i ? 0.68 : 0.62;
        const part = createVoxelMeshes(hull, glow, unit, palette, roughness, id === 'helix' && i === 0 ? 0.55 : 0.5, texture).group;
        if (i) { part.name = 'rotor'; part.userData.rotationAxis = 'x'; }
        root.add(part);
    }
    return root;
}
