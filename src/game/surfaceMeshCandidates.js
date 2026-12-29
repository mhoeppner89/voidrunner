// Conservative local-space BVH for surface-only hull collision queries.
// Original exact hull-space triangle tests remain in hullCollision.js.
const trees = new WeakMap();
const workspaces = new WeakMap();
const LEAF_TRIANGLES = 12;

// Immutable local-space bounds. Compute the tolerance once, including for
// flat faces where two adjacent triangles can meet at a rounded coordinate.
export function rayPadding(node) {
    return 1e-7 * Math.max(1, Math.abs(node.minX), Math.abs(node.maxX),
        Math.abs(node.minY), Math.abs(node.maxY), Math.abs(node.minZ), Math.abs(node.maxZ));
}

export function invalidateSurfaceMeshIndex(vertices) { trees.delete(vertices); }

export function prepareSurfaceMeshIndex(vertices, indices) {
    let byIndices = trees.get(vertices);
    if (!byIndices) trees.set(vertices, byIndices = new WeakMap());
    let tree = byIndices.get(indices);
    if (!tree) {
        tree = buildSurfaceMeshIndex(vertices, indices);
        byIndices.set(indices, tree);
    }
    return tree;
}

// Keep the hot bounds scan outside the recursive split. Large parent
// surfaces and tiny leaves then use the same compiled loop.
function surfaceNode(order, bounds, first, end) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let n = first; n < end; n++) {
        const at = order[n] * 2;
        minX = Math.min(minX, bounds[at]);
        minY = Math.min(minY, bounds[at + 1]);
        minZ = Math.min(minZ, bounds[at + 2]);
        maxX = Math.max(maxX, bounds[at + 3]);
        maxY = Math.max(maxY, bounds[at + 4]);
        maxZ = Math.max(maxZ, bounds[at + 5]);
    }
    const node = { minX, minY, minZ, maxX, maxY, maxZ,
        first, end, leaf: end - first <= LEAF_TRIANGLES, skip: 0, pad: 0 };
    node.pad = rayPadding(node);
    return node;
}

// Keep builder closures and their captured buffers off the query path.
function buildSurfaceMeshIndex(vertices, indices) {
    const count = indices.length / 3;
    if (!Number.isInteger(count)) throw new RangeError('Triangle index count must be divisible by three.');
    const order = new Uint32Array(count);
    const bounds = new Float64Array(count * 6);
    for (let n = 0; n < count; n++) {
        order[n] = n * 3;
        const out = n * 6;
        const a = indices[n * 3] * 3, b = indices[n * 3 + 1] * 3, c = indices[n * 3 + 2] * 3;
        for (let axis = 0; axis < 3; axis++) {
            const x = vertices[a + axis], y = vertices[b + axis], z = vertices[c + axis];
            bounds[out + axis] = Math.min(x, y, z);
            bounds[out + axis + 3] = Math.max(x, y, z);
        }
    }
    const nodes = [];
    // Splitting needs just the median, not a full sort at every level.
    // Triangle offsets break ties, so both child sets and leaf order match
    // the original sorted tree even for coincident faces.
    function centre(index, axis) {
        const offset = 2*index + axis;
        return bounds[offset] + bounds[offset + 3];
    }
    function partition(first, end, middle, axis) {
        let lo = first, hi = end - 1, budget = 2 * Math.ceil(Math.log2(end - first));
        while (lo < hi) {
            // Bound the cost even for adversarially ordered meshes.
            if (--budget === 0) { order.subarray(lo, hi + 1).sort((a,b) => centre(a, axis) - centre(b, axis) || a - b); return; }
            const pivot = order[(lo + hi) >>> 1], coordinate = centre(pivot, axis);
            let left = lo, right = hi;
            while (left <= right) {
                while ((centre(order[left], axis) - coordinate || order[left] - pivot) < 0) left++;
                while ((centre(order[right], axis) - coordinate || order[right] - pivot) > 0) right--;
                if (left <= right) {
                    const tmp = order[left]; order[left++] = order[right]; order[right--] = tmp;
                }
            }
            if (middle <= right) hi = right;
            else if (middle >= left) lo = left;
            else return;
        }
    }
    function build(first, end, parentAxis) {
        const node = surfaceNode(order, bounds, first, end);
        nodes.push(node);
        if (!node.leaf) {
            const x = node.maxX - node.minX, y = node.maxY - node.minY, z = node.maxZ - node.minZ;
            const axis = y > x ? (z > y ? 2 : 1) : (z > x ? 2 : 0);
            // Cold build only: reorder triangle references, never source buffers.
            const middle = first + Math.floor((end - first) / 2);
            partition(first, end, middle, axis);
            build(first, middle, axis); build(middle, end, axis);
        } else if (parentAxis !== undefined) {
            // At most twelve offsets. Sort directly in the parent buffer
            // without a typed-array view and a native sort for every leaf.
            for (let i = first + 1; i < end; i++) {
                const value = order[i], coordinate = centre(value, parentAxis);
                let j = i;
                while (j > first && (centre(order[j - 1], parentAxis) - coordinate || order[j - 1] - value) > 0) {
                    order[j] = order[j - 1];
                    j--;
                }
                order[j] = value;
            }
        }
        node.skip = nodes.length;
    }
    if (count) build(0, count);
    const root=nodes[0];
    // An origin-centred sphere permits a cheap world-space miss before any
    // inverse rotation. Include off-centre geometry as well as ordinary rocks.
    const radius=root?Math.hypot(Math.max(Math.abs(root.minX),Math.abs(root.maxX)),Math.max(Math.abs(root.minY),Math.abs(root.maxY)),Math.max(Math.abs(root.minZ),Math.abs(root.maxZ))):0;
    return { nodes, order, radius };
}

/**
 * Returns a reused workspace, valid until the next call with this scratch.
 * Undefined means use the original full scan (solid meshes / invalid inputs).
 * All three hull extents must be positive and obstacle.box must be unit rotation,
 * as required by the original collider. Geometry changes require invalidation.
 */
export function surfaceMeshCandidates(pos, hull, obstacle, scratch) {
    if (!obstacle.surfaceOnly) return undefined;
    const vertices = obstacle.meshVerts, indices = obstacle.meshIndices;
    if (!vertices || !indices || !obstacle.box) return undefined;
    const radius = Math.max(hull[0], hull[1], hull[2]);
    if (!Number.isFinite(radius) || Math.min(hull[0], hull[1], hull[2]) <= 0) return undefined;
    const box = obstacle.box;
    const qx = -box.qx, qy = -box.qy, qz = -box.qz, qw = box.qw;
    const x = pos.x - obstacle.x, y = pos.y - obstacle.y, z = pos.z - obstacle.z;
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    const cx = x + qw * tx + qy * tz - qz * ty;
    const cy = y + qw * ty + qz * tx - qx * tz;
    const cz = z + qw * tz + qx * ty - qy * tx;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)) return undefined;
    // A cube around the hull's enclosing sphere is conservative under rotation.
    // Pad for boundary arithmetic and the Float32 scratch used by the old path.
    const pad = 1e-5 * Math.max(1, radius, Math.abs(cx), Math.abs(cy), Math.abs(cz));
    const reach = radius + pad;
    const minX = cx - reach, minY = cy - reach, minZ = cz - reach;
    const maxX = cx + reach, maxY = cy + reach, maxZ = cz + reach;
    const tree = prepareSurfaceMeshIndex(vertices, indices);
    let work = workspaces.get(scratch);
    const vertexCount = vertices.length / 3, triangleCount = indices.length / 3;
    if (!work || work.marks.length < vertexCount || work.triangles.length < triangleCount) {
        // Never shrink either capacity: alternating indexed/non-indexed meshes
        // can otherwise cause a fresh allocation on every collision query.
        const vertexCapacity = Math.max(vertexCount, work?.marks.length ?? 0);
        const triangleCapacity = Math.max(triangleCount, work?.triangles.length ?? 0);
        work = { vertices: new Uint32Array(vertexCapacity), marks: new Uint32Array(vertexCapacity),
            triangles: new Uint32Array(triangleCapacity), vertexCount: 0, triangleCount: 0,
            epoch: 0, boundsTests: 0 };
        workspaces.set(scratch, work);
    }
    work.vertexCount = 0; work.triangleCount = 0; work.boundsTests = 0;
    work.epoch = (work.epoch + 1) >>> 0;
    if (!work.epoch) { work.marks.fill(0); work.epoch = 1; }
    for (let at = 0; at < tree.nodes.length;) {
        const node = tree.nodes[at];
        work.boundsTests++;
        if (node.maxX < minX || node.minX > maxX || node.maxY < minY
            || node.minY > maxY || node.maxZ < minZ || node.minZ > maxZ) {
            at = node.skip; continue;
        }
        at++;
        if (!node.leaf) continue;
        for (let n = node.first; n < node.end; n++) {
            const t = tree.order[n];
            work.triangles[work.triangleCount++] = t;
            for (let j = 0; j < 3; j++) {
                const vertex = indices[t + j];
                if (work.marks[vertex] === work.epoch) continue;
                work.marks[vertex] = work.epoch;
                work.vertices[work.vertexCount++] = vertex;
            }
        }
    }
    return work;
}
