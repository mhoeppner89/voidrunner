// Exact triangle queries with a cached, conservative bounding-volume hierarchy.
// Vertices and indices are immutable collision geometry in worldData. Rotation
// and translation stay per-query, so drifting obstacles reuse the hierarchy.
// Weak keys release it with the geometry; editing geometry in place requires
// invalidateMeshQueryCache(vertices). No rendering or collision surface changes.
import {invalidateSurfaceMeshIndex, prepareSurfaceMeshIndex, rayPadding} from './surfaceMeshCandidates.js';

const trees = new WeakMap();
const LEAF_TRIANGLES = 12;

export function invalidateMeshQueryCache(vertices) {
    trees.delete(vertices);
    invalidateSurfaceMeshIndex(vertices);
}

// Cold-start warmup for baked ship surfaces; no BVH construction in combat.
export function prepareMeshQueryIndex(vertices, indices) {
    return meshTree(vertices, indices);
}

function meshTree(vertices, indices, stats) {
    let byIndex = trees.get(vertices);
    if (!byIndex) trees.set(vertices, byIndex = new WeakMap());
    let tree = byIndex.get(indices);
    if (!tree) {
        tree = buildMeshTree(vertices, indices);
        byIndex.set(indices, tree);
        if (stats) { stats.treeBuilds = (stats.treeBuilds ?? 0) + 1; stats.treeNodes = (stats.treeNodes ?? 0) + tree.length; }
    }
    return tree;
}

function buildMeshTree(vertices, indices) {
    const tree = [];
    // Contiguous leaves retain authored triangle order, including ties. Build
    // bounds bottom-up once; no sorting or query-time traversal stack is needed.
    function build(first, end) {
        const node = { minX: Infinity, minY: Infinity, minZ: Infinity,
            maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity,
            first, end, leaf: end - first <= LEAF_TRIANGLES * 3, skip: 0, pad: 0.0 };
        tree.push(node);
        if (node.leaf) {
            for (let i = first; i < end; i++) {
                const offset = indices[i] * 3;
                node.minX = Math.min(node.minX, vertices[offset]);
                node.minY = Math.min(node.minY, vertices[offset + 1]);
                node.minZ = Math.min(node.minZ, vertices[offset + 2]);
                node.maxX = Math.max(node.maxX, vertices[offset]);
                node.maxY = Math.max(node.maxY, vertices[offset + 1]);
                node.maxZ = Math.max(node.maxZ, vertices[offset + 2]);
            }
        } else {
            const middle = first + Math.floor((end - first) / 6) * 3;
            const left = build(first, middle), right = build(middle, end);
            node.minX = Math.min(left.minX, right.minX);
            node.minY = Math.min(left.minY, right.minY);
            node.minZ = Math.min(left.minZ, right.minZ);
            node.maxX = Math.max(left.maxX, right.maxX);
            node.maxY = Math.max(left.maxY, right.maxY);
            node.maxZ = Math.max(left.maxZ, right.maxZ);
        }
        node.pad = rayPadding(node);
        node.skip = tree.length;
        return node;
    }
    build(0, indices.length);
    return tree;
}

function intersectsBounds(node, sx, sy, sz, dx, dy, dz, limit, extra = 0) {
    // Expand conservatively for roundoff at shared edges and zero-width faces.
    // A box can admit extra triangles, but only the unchanged exact test hits.
    const pad = node.pad + extra;
    let near = 0, far = limit + 1e-9;
    if (dx === 0) {
        if (sx < node.minX - pad || sx > node.maxX + pad) return false;
    } else {
        let a = (node.minX - pad - sx) / dx, b = (node.maxX + pad - sx) / dx;
        if (a > b) { const swap = a; a = b; b = swap; }
        near = Math.max(near, a); far = Math.min(far, b);
        if (near > far) return false;
    }
    if (dy === 0) {
        if (sy < node.minY - pad || sy > node.maxY + pad) return false;
    } else {
        let a = (node.minY - pad - sy) / dy, b = (node.maxY + pad - sy) / dy;
        if (a > b) { const swap = a; a = b; b = swap; }
        near = Math.max(near, a); far = Math.min(far, b);
        if (near > far) return false;
    }
    if (dz === 0) {
        if (sz < node.minZ - pad || sz > node.maxZ + pad) return false;
    } else {
        let a = (node.minZ - pad - sz) / dz, b = (node.maxZ + pad - sz) / dz;
        if (a > b) { const swap = a; a = b; b = swap; }
        near = Math.max(near, a); far = Math.min(far, b);
        if (near > far) return false;
    }
    return true;
}

// A Shardbelt tile is axis-aligned. Walk its spatial tree once for the
// whole swept hull. Each wing ray then tests just these leaves, shortening
// its exact segment after each hit as before.
export function terrainSweep(tile, x, y, z, direction, limit, reach, scratch) {
    const tree = prepareSurfaceMeshIndex(tile.meshVerts, tile.meshIndices);
    const sweep = scratch.tileSweep ??= {nodes:[], count:0, order:null};
    sweep.count = 0;
    sweep.order = tree.order;
    for (let i=0; i<tree.nodes.length;) {
        const node = tree.nodes[i];
        if (!intersectsBounds(node,x,y,z,direction.x,direction.y,direction.z,limit,reach)) {
            i = node.skip;
            continue;
        }
        if (node.leaf) sweep.nodes[sweep.count++] = node;
        i++;
    }
    return sweep;
}

export function terrainRayHit(start, end, tile, sweep) {
    const x = start.x - tile.x, y = start.y - tile.y, z = start.z - tile.z;
    if (x === 0 && y === 0 && z === 0) return undefined; // zero minReach
    return localMeshHit(tile.meshVerts, tile.meshIndices, x, y, z,
        (end.x - tile.x) - x, (end.y - tile.y) - y, (end.z - tile.z) - z,
        false, undefined, sweep);
}

// Wreck interior placement needs the exact Three.js surface point, including
// its edge handling. Share the broad phase with weapon rays, visiting the
// surviving ranges in the same order as the original full mesh scan.
export function visitRayTriangleRanges(vertices, indices, ray, limit, visit) {
    const tree = meshTree(vertices, indices);
    const {origin: o, direction: d} = ray;
    for (let i = 0; i < tree.length;) {
        const node = tree[i];
        if (!intersectsBounds(node, o.x, o.y, o.z, d.x, d.y, d.z, limit)) {
            i = node.skip;
            continue;
        }
        if (node.leaf) visit(node.first, node.end, ray);
        i++;
    }
}

// Allocation-free after cache warm-up: segment/mesh intersection for laser and beam line of sight
// against asteroids. The rock's deformed-icosahedron collision mesh (shared
// with the renderer and hard collision) is the exact visible surface, so a
// shot is blocked only where rock is actually drawn — the old enclosing OBB
// stuck out past the silhouette at its corners (up to ~1.56× on a round rock)
// and ate shots in open space. The segment is transformed into the rock's
// local frame (translate + inverse rotation), then Möller–Trumbore tests each
// triangle; t is preserved by the rigid transform.
export const segmentMeshHit = (start, end, obstacle, anyHit = false, stats, unordered = false) => {
    if (!obstacle.meshVerts || !obstacle.meshIndices)
        return undefined;
    // Cheap reject: the segment must pass within the rock's bounding reach
    // (losRadius is the OBB corner reach, which contains the whole mesh).
    // Use the closest-approach distance, NOT segmentSphereHit: that helper
    // returns undefined when BOTH endpoints are inside the sphere (both roots
    // fall outside [0, 1]) — exactly the case once a projectile's step-start
    // enters the rock's envelope. Treating that as a miss culled every shot
    // from the moment it entered the bounding reach (~3.4x the visible
    // surface along a diagonal) and let bolts sail clean through the rock.
    const ocx = start.x - obstacle.x;
    const ocy = start.y - obstacle.y;
    const ocz = start.z - obstacle.z;
    const sdx = end.x - start.x;
    const sdy = end.y - start.y;
    const sdz = end.z - start.z;
    const segLenSq = sdx * sdx + sdy * sdy + sdz * sdz;
    let closestSq;
    if (segLenSq < 1e-12) {
        closestSq = ocx * ocx + ocy * ocy + ocz * ocz;
    }
    else {
        const tc = Math.max(0, Math.min(1, -(ocx * sdx + ocy * sdy + ocz * sdz) / segLenSq));
        const ccx = ocx + sdx * tc;
        const ccy = ocy + sdy * tc;
        const ccz = ocz + sdz * tc;
        closestSq = ccx * ccx + ccy * ccy + ccz * ccz;
    }
    if (closestSq > obstacle.losRadius * obstacle.losRadius)
        return undefined;
    return hitInsideBounds(start,end,obstacle,anyHit,stats,unordered);
};

// Keep the common miss path small. A single light or visibility ray can
// reject hundreds of casters before any local-space work is needed.
function hitInsideBounds(start,end,obstacle,anyHit,stats,unordered){
    const mesh = obstacle.meshVerts, indices = obstacle.meshIndices;
    const ocx = start.x - obstacle.x;
    const ocy = start.y - obstacle.y;
    const ocz = start.z - obstacle.z;
    const box = obstacle.box;
    const qx = box.qx;
    const qy = box.qy;
    const qz = box.qz;
    const qw = box.qw;
    // World -> rock-local rotation (the same matrix segmentBoxHit builds).
    const m00 = 1 - 2 * (qy * qy + qz * qz);
    const m01 = 2 * (qx * qy - qz * qw);
    const m02 = 2 * (qx * qz + qy * qw);
    const m10 = 2 * (qx * qy + qz * qw);
    const m11 = 1 - 2 * (qx * qx + qz * qz);
    const m12 = 2 * (qy * qz - qx * qw);
    const m20 = 2 * (qx * qz - qy * qw);
    const m21 = 2 * (qy * qz + qx * qw);
    const m22 = 1 - 2 * (qx * qx + qy * qy);
    const sx = m00 * ocx + m10 * ocy + m20 * ocz;
    const sy = m01 * ocx + m11 * ocy + m21 * ocz;
    const sz = m02 * ocx + m12 * ocy + m22 * ocz;
    const ex = m00 * (end.x - obstacle.x) + m10 * (end.y - obstacle.y) + m20 * (end.z - obstacle.z);
    const ey = m01 * (end.x - obstacle.x) + m11 * (end.y - obstacle.y) + m21 * (end.z - obstacle.z);
    const ez = m02 * (end.x - obstacle.x) + m12 * (end.y - obstacle.y) + m22 * (end.z - obstacle.z);
    const dx = ex - sx;
    const dy = ey - sy;
    const dz = ez - sz;
    // A projectile starting inside the rock's envelope is already past the
    // blocker (a muzzle touching rock must not self-hit). The envelope is the
    // rock's INSCRIBED sphere (minReach), NOT the oriented box: the box's
    // corner reach overhangs the visible surface by up to ~2x along diagonals
    // (half-extents are 0.9x the mesh axes, but hypot(hx,hy,hz) spans the
    // corners), so a box test declared approaching shots "already past" once
    // their step-start entered the overhang and let them sail through the
    // rock. Any point within minReach is provably inside the closed mesh;
    // points beyond it are still tested against the real surface.
    if (Number.isFinite(obstacle.minReach) && ocx * ocx + ocy * ocy + ocz * ocz <= obstacle.minReach * obstacle.minReach)
        return undefined;
    // Surface contacts, shots and visibility rays share one spatial index.
    // Ordered first-hit queries still return the first authored face.
    const spatial = (obstacle.shape === 'wreck-mesh' || obstacle.terrain) && obstacle.surfaceOnly && indices.length > LEAF_TRIANGLES * 3
        ? prepareSurfaceMeshIndex(mesh, indices) : undefined;
    return localMeshHit(mesh, indices, sx, sy, sz, dx, dy, dz, anyHit, stats, spatial, anyHit && !unordered && !!spatial);
}

function localMeshHit(mesh, indices, sx, sy, sz, dx, dy, dz, anyHit, stats, spatial, authored = false) {
    // Tiny colliders cost less to scan directly than to walk a hierarchy.
    const tree = spatial?.nodes ?? (indices.length > LEAF_TRIANGLES * 3 ? meshTree(mesh, indices, stats) : null);
    let best, firstFace = indices.length, limit = 1;
    const count = spatial?.count ?? tree?.length ?? 1;
    for (let nodeIndex = 0; nodeIndex < count;) {
        const node = tree?.[nodeIndex];
        if (node) {
            if (stats) stats.boundsTests = (stats.boundsTests ?? 0) + 1;
            if (!intersectsBounds(node, sx, sy, sz, dx, dy, dz, limit)) {
                nodeIndex = spatial?.count !== undefined ? nodeIndex+1 : node.skip;
                continue;
            }
            nodeIndex++;
            if (!node.leaf) continue;
        } else nodeIndex++;
        const stride = spatial ? 1 : 3;
        for (let i = node?.first ?? 0, end = node?.end ?? indices.length; i < end; i += stride) {
            const t = spatial ? spatial.order[i] : i;
            if (stats) stats.triangleTests = (stats.triangleTests ?? 0) + 1;
            const i0 = indices[t] * 3;
            const i1 = indices[t + 1] * 3;
            const i2 = indices[t + 2] * 3;
            const ax = mesh[i0];
            const ay = mesh[i0 + 1];
            const az = mesh[i0 + 2];
            const bx = mesh[i1];
            const by = mesh[i1 + 1];
            const bz = mesh[i1 + 2];
            const cx = mesh[i2];
            const cy = mesh[i2 + 1];
            const cz = mesh[i2 + 2];
            const e1x = bx - ax;
            const e1y = by - ay;
            const e1z = bz - az;
            const e2x = cx - ax;
            const e2y = cy - ay;
            const e2z = cz - az;
            const hx = dy * e2z - dz * e2y;
            const hy = dz * e2x - dx * e2z;
            const hz = dx * e2y - dy * e2x;
            const det = e1x * hx + e1y * hy + e1z * hz;
            if (det > -1e-9 && det < 1e-9)
                continue;
            const invDet = 1 / det;
            const ox = sx - ax;
            const oy = sy - ay;
            const oz = sz - az;
            const u = invDet * (ox * hx + oy * hy + oz * hz);
            if (u < 0 || u > 1)
                continue;
            // Möller–Trumbore: q = s × e1 (not e2), and t = f * (e2 · q). The two
            // are easy to swap, and doing so both misses real surface hits and
            // fabricates phantom ones.
            const qx2 = oy * e1z - oz * e1y;
            const qy2 = oz * e1x - ox * e1z;
            const qz2 = ox * e1y - oy * e1x;
            const v = invDet * (dx * qx2 + dy * qy2 + dz * qz2);
            if (v < 0 || u + v > 1)
                continue;
            const tt = invDet * (e2x * qx2 + e2y * qy2 + e2z * qz2);
            if (tt >= 0 && tt <= 1) {
                if (authored) {
                    // A more distant triangle can have an earlier offset.
                    // Leave the ray at full length until all leaves are tested.
                    if (t < firstFace) { firstFace = t; best = tt; }
                } else if (anyHit) return tt;
                else if (best === undefined || tt < best) best = limit = tt;
            }
        }
    }
    return best;
}
