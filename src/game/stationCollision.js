import * as THREE from '../../vendor/three.module.min.js';

// Keep the hot scan outside the generator. Only the six final bounds of
// each slice have to survive a yield, even for the largest carrier docks.
function expandStationBounds(vertices, order, first, last, min, max) {
    let x0=min[0], y0=min[1], z0=min[2], x1=max[0], y1=max[1], z1=max[2];
    for (let i=first; i<last; i++) {
        const offset=order[i]*9;
        for (let j=offset; j<offset+9; j+=3) {
            const x=vertices[j], y=vertices[j+1], z=vertices[j+2];
            x0=Math.min(x0,x); y0=Math.min(y0,y); z0=Math.min(z0,z);
            x1=Math.max(x1,x); y1=Math.max(y1,y); z1=Math.max(z1,z);
        }
    }
    min[0]=x0; min[1]=y0; min[2]=z0;
    max[0]=x1; max[1]=y1; max[2]=z1;
}

// Keep the triangle and merge loops outside generator suspension points.
// This also shares a single transform budget across many small fixtures.
function copyStationVertices(vertices,next,positions,indices,transform,point,first,last) {
    for(let i=first;i<last;i++){
        point.fromBufferAttribute(positions,indices?indices.getX(i):i).applyMatrix4(transform);
        vertices[next++]=point.x;vertices[next++]=point.y;vertices[next++]=point.z;
    }
    return next;
}

function sortBlock(order,centers,vertices,first,last,axis) {
    for(let i=first;i<last;i++){
        const face=order[i],k=face*9+axis;
        const center=centers[face]=vertices[k]+vertices[k+3]+vertices[k+6];
        let pos=i;
        while(pos>first && centers[order[pos-1]]>center) {
            order[pos]=order[pos-1];
            pos--;
        }
        order[pos]=face;
    }
}

function mergeFaces(src,dst,centers,mid,end,first,last,left) {
    // All earlier output in this pair came from the left or right run.
    let right=mid+(first-left);
    for(let i=first;i<last;i++) {
        dst[i]=left<mid && (right===end || centers[src[left]]<=centers[src[right]]) ? src[left++] : src[right++];
    }
    return left;
}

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
    let next = 0, batchLeft = 3072;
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
            const end=count-count%3;
            for(let first=0;first<end;) {
                const last=Math.min(first+batchLeft,end);
                next=copyStationVertices(vertices,next,positions,indices,transform,point,first,last);
                batchLeft-=last-first;
                if(!batchLeft){batchLeft=3072;yield;}
                first=last;
            }
        }
    }
    const order = new Uint32Array(vertices.length / 9);
    for (let i=0; i<order.length; i++) order[i]=i;
    const scratch = new Uint32Array(order.length);
    const centers = new Float64Array(order.length);
    const nodes = [];
    // Carry the budget down the tree so a whole subtree of short runs
    // cannot evade the streaming deadline.
    let remaining = 1024;

    // Keep ties in the parent's order. On a shared edge two triangles can
    // have the same penetration, and contact resolution prefers the first.
    // Avoid native sort callbacks on each split, and yield even on large decks.
    function* sortFaces(first, last, axis) {
        const run = 16;
        for (let i=first; i<last; i+=run) {
            const end=Math.min(i+run,last);
            sortBlock(order,centers,vertices,i,end,axis);
            remaining-=end-i;
            if (remaining<=0) { remaining=1024; yield; }
        }
        let src=order, dst=scratch;
        for (let width=run; width<last-first; width*=2) {
            for (let i=first; i<last; i+=width*2) {
                const mid=Math.min(i+width,last), end=Math.min(mid+width,last);
                let left=i;
                for(let start=i;start<end;){
                    const stop=Math.min(end,start+remaining);
                    left=mergeFaces(src,dst,centers,mid,end,start,stop,left);
                    remaining-=stop-start;
                    if(!remaining){remaining=1024;yield;}
                    start=stop;
                }
            }
            const tmp=src; src=dst; dst=tmp;
        }
        if (src!==order) {
            if (last-first<256) {
                for (let i=first; i<last; i++) order[i]=src[i];
            } else order.set(src.subarray(first,last),first);
        }
    }
    function* branch(first, last, parentAxis) {
        const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
        for (let i=first; i<last;) {
            const end=Math.min(last,i+remaining);
            expandStationBounds(vertices,order,i,end,min,max);
            remaining-=end-i;
            i=end;
            if (remaining===0) { remaining=1024; yield; }
        }
        const index=nodes.length, node={min, max, first,last,left:-1,right:-1};
        nodes.push(node);
        if (last-first>12) {
            const dx=max[0]-min[0], dy=max[1]-min[1], dz=max[2]-min[2];
            const axis=dx>=dy && dx>=dz ? 0 : dy>=dz ? 1 : 2;
            if (axis!==parentAxis) yield* sortFaces(first,last,axis);
            const middle=(first+last)>>1;
            node.left=yield* branch(first,middle,axis);
            node.right=yield* branch(middle,last,axis);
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
