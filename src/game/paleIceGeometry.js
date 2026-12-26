import * as THREE from '../../vendor/three.module.min.js';

const clamp = x => Math.max(0, Math.min(1, x));
const gaussian = x => Math.exp(-x * x);

// A rounded block with a broken shoulder, a recessed bedding plane and a
// rubble toe. Weld the sample directions so chipped faces share their normals.
// The same indexed vertices go into the field's solid collision mesh.
export function iceBodyGeometry(variant, detail) {
    const source = new THREE.IcosahedronGeometry(1, detail);
    const directions = source.attributes.position;
    const vertices = [], indices = [], geology = [];
    const welded = new Map(), phase = variant * 2.17;
    for (let i = 0; i < directions.count; i++) {
        const x = directions.getX(i), y = directions.getY(i), z = directions.getZ(i);
        const key = [x, y, z].map(v => Math.round(v * 100000)).join(',');
        let index = welded.get(key);
        if (index === undefined) {
            index = vertices.length / 3;
            welded.set(key, index);
            const bedding = y + .19*x - .12*z + .085*Math.sin(4*z + phase);
            const face = .74 / Math.sqrt(Math.sqrt(x*x*x*x + y*y*y*y + z*z*z*z));
            const lump = .095*Math.sin(3*x + 4*z + phase)*Math.cos(3*y - phase)
                + .048*Math.sin(7*y - 3*x + 5*z + phase);
            const fault = x*.84 - y*.35 + z*.44 + .23*Math.cos(phase) + .055*Math.sin(6*z);
            const ravine = .19 * gaussian(fault/.15) * clamp(.56 + y + .42*z);
            const notch = gaussian((bedding+.12)*7) * (.12 + .19*clamp(.6 + x - z));
            const ledge = .10 * gaussian((bedding-.16)*5);
            const toe = .085 * gaussian((bedding+.46)*5);
            const crag = .038*Math.sin(9*x + 2*z + phase)*Math.cos(6*y - 3*z);
            const radius = face + lump + crag - notch - ravine + ledge + toe;
            vertices.push(x*radius + .065*y*y, y*radius, z*radius + .06*x*y);
            geology.push(clamp((notch+ravine)*3.2), clamp(.55 + 1.4*bedding), clamp(.5 + lump*2.9));
        }
        indices.push(index);
    }
    source.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('geology', new THREE.Float32BufferAttribute(geology, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
}

const bergMeshes=[];
export function* preparePaleBergMeshes() {
    // The ridge uses three detailed silhouettes. Ordinary bergs share four
    // cheaper meshes, including the drifting fragments. A crossing or a
    // physics query may finish the same array between two warmup slices.
    while(bergMeshes.length<7){
        const variant=bergMeshes.length;
        const geometry = variant < 4 ? iceBodyGeometry(variant, 2) : iceBodyGeometry(variant*2 - 4, 6);
        geometry.userData.shared = true;
        bergMeshes.push({geometry, positions:geometry.attributes.position.array, indices:geometry.index.array});
        yield;
    }
    return bergMeshes;
}
export function getPaleBergMeshes() {
    if(bergMeshes.length<7)for(const _ of preparePaleBergMeshes()){ /* finish synchronously */ }
    return bergMeshes;
}
