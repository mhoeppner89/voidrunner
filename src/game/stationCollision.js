import * as THREE from '../../vendor/three.module.min.js';

// Static station surfaces, before docked ships, lights and traffic are added.
// Keep concave hangar mouths and gaps; a station-wide box/sphere fills them in.
function* stationColliderBuild(model, origin) {
    model.updateMatrixWorld(true);
    let vertexCount = 0;
    const point = new THREE.Vector3();
    const instanceMatrix = new THREE.Matrix4();
    const meshes = [];
    model.traverse(mesh => { if (mesh.isMesh && mesh.visible) meshes.push(mesh); });
    for (const mesh of meshes) {
        const g = mesh.geometry;
        if (g?.attributes.position) vertexCount += 9 * Math.floor((g.index?.count ?? g.attributes.position.count) / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
    }
    const vertices = new Float64Array(vertexCount);
    let next = 0;
    for (const mesh of meshes) {
        const positions = mesh.geometry?.attributes.position;
        if (!positions) continue;
        const indices = mesh.geometry.index;
        const count = indices?.count ?? positions.count;
        for (let instance = 0; instance < (mesh.isInstancedMesh ? mesh.count : 1); instance++) {
            let transform = mesh.matrixWorld;
            if (mesh.isInstancedMesh) {
                mesh.getMatrixAt(instance, instanceMatrix);
                transform = instanceMatrix.premultiply(mesh.matrixWorld);
            }
            for (let i = 0; i + 2 < count; i += 3) {
                for (let j = 0; j < 3; j++) {
                    point.fromBufferAttribute(positions, indices ? indices.getX(i + j) : i + j).applyMatrix4(transform);
                    vertices[next++] = point.x; vertices[next++] = point.y; vertices[next++] = point.z;
                }
                if (i % 3072 === 3069) yield;
            }
            if (mesh.isInstancedMesh) yield;
        }
    }
    const order = new Uint32Array(vertices.length / 9);
    for (let i=0; i<order.length; i++) order[i]=i;
    const scratch = new Uint32Array(order.length);
    const nodes = [];
    function* branch(first, last) {
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let i = first; i < last; i++) {
            for (let j = 0; j < 9; j++) {
                const axis = j % 3, value = vertices[order[i] * 9 + j];
                min[axis] = Math.min(min[axis], value); max[axis] = Math.max(max[axis], value);
            }
            if ((i - first) % 1024 === 1023) yield;
        }
        const index = nodes.length, node = {min, max, first, last, left:-1, right:-1};
        nodes.push(node);
        if (last - first > 12) {
            const span = max.map((v,i) => v - min[i]);
            const axis = span.indexOf(Math.max(...span));
            const centroid = i => vertices[i*9+axis] + vertices[i*9+3+axis] + vertices[i*9+6+axis];
            // Native sort on a whole station can outlast the frame budget.
            // Sort short runs, then stably merge them in the same centroid order.
            const run = 256;
            for (let i=first; i<last; i+=run) {
                order.subarray(i,Math.min(last,i+run)).sort((a,b)=>centroid(a)-centroid(b));
                if (last-first>run) yield;
            }
            for (let width=run; width<last-first; width*=2) {
                for (let i=first; i<last; i+=width*2) {
                    const mid=Math.min(i+width,last), end=Math.min(mid+width,last);
                    let a=i, b=mid;
                    for (let j=i; j<end; j++) {
                        scratch[j] = a<mid && (b===end || centroid(order[a])<=centroid(order[b])) ? order[a++] : order[b++];
                        if ((j-i)%1024===1023) yield;
                    }
                    order.set(scratch.subarray(i,end),i);
                }
            }
            const middle = (first + last) >> 1;
            node.left = yield* branch(first,middle); node.right = yield* branch(middle,last);
        }
        return index;
    }
    if (order.length) yield* branch(0,order.length);
    return {origin:[...origin],vertices,order,nodes,stack:new Uint32Array(nodes.length)};
}

// Tests/tools can build immediately. Flight streaming uses the identical
// triangles and BVH, divided into short tasks instead of blocking input.
export function buildStationCollider(model, origin) {
    const build = stationColliderBuild(model, origin);
    let next; do { next = build.next(); } while (!next.done);
    return next.value;
}
const yieldMainThread = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
export async function buildStationColliderAsync(model, origin, {budgetMs = 3, yieldTask = yieldMainThread, shouldCancel = () => false} = {}) {
    const build = stationColliderBuild(model, origin);
    let deadline = performance.now() + budgetMs;
    while (!shouldCancel()) {
        const next = build.next();
        if (next.done) return next.value;
        if (performance.now() >= deadline) {
            await yieldTask();
            deadline = performance.now() + budgetMs;
        }
    }
    build.return();
    return null;
}

const triangle = new THREE.Triangle();
const closest = new THREE.Vector3(), zero = new THREE.Vector3();
const normal = new THREE.Vector3(), rotation = new THREE.Quaternion();
const unitHullPoint = (point,hull) => point.set(point.x/hull[0],point.y/hull[1],point.z/hull[2]);

// Transform nearby triangles into the oriented hull's unit-sphere frame.
// Closest-point testing catches faces AND edges without filling empty interiors.
// BVH traversal and contact work reuse storage; no per-step vectors/arrays.
export function hullVsStation(position, hull, inverse, collider, contact) {
    if (!collider?.nodes.length) return false;
    const x=position.x-collider.origin[0], y=position.y-collider.origin[1], z=position.z-collider.origin[2];
    const reach=Math.max(hull[0],hull[1],hull[2]), {vertices,order,nodes,stack}=collider;
    let pending=1, hit=false, deepest=0; stack[0]=0;
    rotation.copy(inverse).invert();
    while (pending) {
        const node=nodes[stack[--pending]], {min,max}=node;
        if(x+reach<min[0] || x-reach>max[0] || y+reach<min[1] || y-reach>max[1] || z+reach<min[2] || z-reach>max[2]) continue;
        if(node.left>=0) {stack[pending++]=node.left;stack[pending++]=node.right;continue;}
        for(let i=node.first;i<node.last;i++) {
            const offset=order[i]*9;
            triangle.a.set(vertices[offset]-x,vertices[offset+1]-y,vertices[offset+2]-z).applyQuaternion(inverse);
            triangle.b.set(vertices[offset+3]-x,vertices[offset+4]-y,vertices[offset+5]-z).applyQuaternion(inverse);
            triangle.c.set(vertices[offset+6]-x,vertices[offset+7]-y,vertices[offset+8]-z).applyQuaternion(inverse);
            unitHullPoint(triangle.a,hull);unitHullPoint(triangle.b,hull);unitHullPoint(triangle.c,hull);
            // Degenerate decorative faces have no collision surface.
            triangle.getNormal(normal);
            if(normal.lengthSq()<1e-12) continue;
            triangle.closestPointToPoint(zero,closest);
            const distance=closest.length();
            if(distance>=1) continue;
            if(distance>1e-8) normal.copy(closest).multiplyScalar(-1/distance);
            normal.set(normal.x/hull[0],normal.y/hull[1],normal.z/hull[2]);
            const gradient=normal.length();
            const push=(1-distance)/gradient+.08;
            if(push<=deepest) continue;
            normal.multiplyScalar(1/gradient).applyQuaternion(rotation);
            contact.x=normal.x;contact.y=normal.y;contact.z=normal.z;contact.push=push;
            deepest=push;hit=true;
        }
    }
    return hit;
}

const sightRay = new THREE.Ray(), sightBox = new THREE.Box3();
const sightPoint = new THREE.Vector3(), sightEnd = new THREE.Vector3();

// Use the contact BVH for shots and sight lines too. A single bound across a
// depot and its apron would block the whole shuttle lane between the meshes.
export function segmentStationHit(start, end, collider, anyHit = false) {
    if (!collider?.nodes?.length) return;
    const {vertices, order, nodes, stack, origin} = collider;
    const from = sightRay.origin.fromArray(origin).negate().add(start);
    sightEnd.fromArray(origin).negate().add(end);
    const length = sightRay.direction.subVectors(sightEnd, from).length();
    if (length < 1e-8) return;
    sightRay.direction.multiplyScalar(1 / length);
    let pending = 1, nearest = Infinity;
    stack[0] = 0;
    while (pending) {
        const node = nodes[stack[--pending]];
        sightBox.min.fromArray(node.min);
        sightBox.max.fromArray(node.max);
        if (!sightBox.containsPoint(from) && (!sightRay.intersectBox(sightBox, sightPoint)
            || from.distanceToSquared(sightPoint) > Math.min(nearest, length * length))) continue;
        if (node.left >= 0) {
            stack[pending++] = node.left;
            stack[pending++] = node.right;
            continue;
        }
        for (let i=node.first; i<node.last; i++) {
            const index = order[i] * 9;
            triangle.a.fromArray(vertices, index);
            triangle.b.fromArray(vertices, index + 3);
            triangle.c.fromArray(vertices, index + 6);
            if (!sightRay.intersectTriangle(triangle.a, triangle.b, triangle.c, false, sightPoint)) continue;
            const distance = from.distanceToSquared(sightPoint);
            if (distance > length * length) continue;
            if (anyHit) return Math.sqrt(distance) / length;
            nearest = Math.min(nearest, distance);
        }
    }
    if (nearest < Infinity) return Math.sqrt(nearest) / length;
}
