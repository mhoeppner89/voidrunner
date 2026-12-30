import * as THREE from '../../vendor/three.module.min.js';
import { LOCATIONS } from './data.js';
import {gateObstacles} from './gateGeometry.js';
import { clamp } from './random.js';
import { segmentStationHit } from './stationCollision.js';
import { segmentMeshHit } from './meshQueries.js';
import { addOrderedObstacle, removeObstacleFromCell, addObstacleToSegmentGrid, hullObstacleReach, indexObstacleCells, visitObstacleCells } from './obstacleQueries.js';
import { asteroidCollisionMesh, ASTEROID_COLLISION_FACTOR, graveyardCollisionMesh, wreckNodeCollisionMesh, GRAVEYARD_GEOMETRY_PROFILES, graveyardCollidersFor } from './worldData.js';
import {finishStartupWork, yieldStartup} from './startupWork.js';
import { getAsteroidTerrain, prepareAsteroidTerrain } from './asteroidTerrain.js';
import { shardbeltSolidDistance } from './asteroidFieldLayout.js';
import { CRUCIBLE, rockDistance } from './locations/crucibleLayout.js';
import { mineState } from './locations/crucibleFlight.js';
import { DRYDOCK } from './locations/drydockLayout.js';
import { createDockState } from './locations/drydock.js';
import { FIELD as WARDLINE_FIELD } from './locations/minefieldLayout.js';
import { beaconObstacles, fieldLanes, FIELD_FRINGE } from './fieldLanes.js';
import { fieldFringe, FRINGE_FIELDS } from './fieldFringe.js';
import { marchSiteObstacles } from './marchSiteFixtures.js';
import { dustBlocks } from './locations/veil.js';
import { basinClear } from './locations/ternBasin.js';

// Allocation-free segment/sphere intersection: scalar math only, no Vector3
// temporaries, because this runs over hundreds of field obstacles per frame.
export const segmentSphereHit = (start, end, center, radius) => {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dz = end.z - start.z;
    const ox = start.x - center.x;
    const oy = start.y - center.y;
    const oz = start.z - center.z;
    const a = dx * dx + dy * dy + dz * dz;
    if (a < 1e-8)
        return undefined;
    const b = 2 * (ox * dx + oy * dy + oz * dz);
    const c = ox * ox + oy * oy + oz * oz - radius * radius;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0)
        return undefined;
    const root = Math.sqrt(discriminant);
    const t1 = (-b - root) / (2 * a);
    const t2 = (-b + root) / (2 * a);
    if (t1 >= 0 && t1 <= 1)
        return t1;
    if (t2 >= 0 && t2 <= 1)
        return t2;
    return undefined;
};
// Allocation-free segment/OBB intersection for laser and hyperdrive line of
// sight. Graveyard pieces are rotated boxes; a bounding sphere can miss a flat
// face at its corners or make the beam pass through visible debris. The box
// half-extents mirror the rendered piece exactly, so the padding is only a tiny
// epsilon — enough to keep a muzzle resting on a face from self-hitting, not
// an inflation that blocks shots in empty space next to the debris.
const segmentBoxHit = (start, end, obstacle, padding = 0.05) => {
    const box = obstacle.box;
    const qx = box.qx;
    const qy = box.qy;
    const qz = box.qz;
    const qw = box.qw;
    const m00 = 1 - 2 * (qy * qy + qz * qz);
    const m01 = 2 * (qx * qy - qz * qw);
    const m02 = 2 * (qx * qz + qy * qw);
    const m10 = 2 * (qx * qy + qz * qw);
    const m11 = 1 - 2 * (qx * qx + qz * qz);
    const m12 = 2 * (qy * qz - qx * qw);
    const m20 = 2 * (qx * qz - qy * qw);
    const m21 = 2 * (qy * qz + qx * qw);
    const m22 = 1 - 2 * (qx * qx + qy * qy);
    const startX = start.x - obstacle.x;
    const startY = start.y - obstacle.y;
    const startZ = start.z - obstacle.z;
    const endX = end.x - obstacle.x;
    const endY = end.y - obstacle.y;
    const endZ = end.z - obstacle.z;
    const sx = m00 * startX + m10 * startY + m20 * startZ;
    const sy = m01 * startX + m11 * startY + m21 * startZ;
    const sz = m02 * startX + m12 * startY + m22 * startZ;
    const ex = m00 * endX + m10 * endY + m20 * endZ;
    const ey = m01 * endX + m11 * endY + m21 * endZ;
    const ez = m02 * endX + m12 * endY + m22 * endZ;
    const dx = ex - sx;
    const dy = ey - sy;
    const dz = ez - sz;
    const hx = box.hx + padding;
    const hy = box.hy + padding;
    const hz = box.hz + padding;
    // A projectile that starts inside a piece is already past that blocker;
    // ignore the exit face so a muzzle touching debris does not self-hit.
    if (Math.abs(sx) <= hx && Math.abs(sy) <= hy && Math.abs(sz) <= hz)
        return undefined;
    let near = 0;
    let far = 1;
    if (Math.abs(dx) < 1e-8) {
        if (sx < -hx || sx > hx)
            return undefined;
    }
    else {
        let t1 = (-hx - sx) / dx;
        let t2 = (hx - sx) / dx;
        if (t1 > t2) {
            const swap = t1;
            t1 = t2;
            t2 = swap;
        }
        near = Math.max(near, t1);
        far = Math.min(far, t2);
        if (near > far)
            return undefined;
    }
    if (Math.abs(dy) < 1e-8) {
        if (sy < -hy || sy > hy)
            return undefined;
    }
    else {
        let t1 = (-hy - sy) / dy;
        let t2 = (hy - sy) / dy;
        if (t1 > t2) {
            const swap = t1;
            t1 = t2;
            t2 = swap;
        }
        near = Math.max(near, t1);
        far = Math.min(far, t2);
        if (near > far)
            return undefined;
    }
    if (Math.abs(dz) < 1e-8) {
        if (sz < -hz || sz > hz)
            return undefined;
    }
    else {
        let t1 = (-hz - sz) / dz;
        let t2 = (hz - sz) / dz;
        if (t1 > t2) {
            const swap = t1;
            t1 = t2;
            t2 = swap;
        }
        near = Math.max(near, t1);
        far = Math.min(far, t2);
        if (near > far)
            return undefined;
    }
    return near >= 0 && near <= 1 ? near : undefined;
};
const segmentRadialBandAt = (s0, s1, d0, d1, t, innerSq, outerSq) => {
    const first = s0 + d0 * t;
    const second = s1 + d1 * t;
    const radiusSq = first * first + second * second;
    return radiusSq >= innerSq && radiusSq <= outerSq;
};
const segmentRadialBandRoot = (s0, s1, d0, d1, coefficientA, coefficientB, coefficientC, targetSq, t0, t1, innerSq, outerSq) => {
    if (Math.abs(coefficientA) < 1e-10)
        return undefined;
    const discriminant = coefficientB * coefficientB - 4 * coefficientA * (coefficientC - targetSq);
    if (discriminant < 0)
        return undefined;
    const root = Math.sqrt(discriminant);
    const first = (-coefficientB - root) / (2 * coefficientA);
    const second = (-coefficientB + root) / (2 * coefficientA);
    if (first >= t0 && first <= t1 && segmentRadialBandAt(s0, s1, d0, d1, first, innerSq, outerSq))
        return first;
    if (second >= t0 && second <= t1 && segmentRadialBandAt(s0, s1, d0, d1, second, innerSq, outerSq))
        return second;
    return undefined;
};
const segmentEngineShellAt = (sx, sy, sz, dx, dy, dz, t, radiusCenter, radiusSlope, halfHeight, padding) => {
    const y = sy + dy * t;
    if (y < -halfHeight - padding || y > halfHeight + padding)
        return false;
    const surfaceY = clamp(y, -halfHeight, halfHeight);
    const radius = radiusCenter + radiusSlope * surfaceY;
    return Math.abs(Math.hypot(sx + dx * t, sz + dz * t) - radius) <= padding;
};
const segmentEngineShellRoot = (sx, sy, sz, dx, dy, dz, radiusCenter, radiusSlope, halfHeight, padding, offset, t0, t1) => {
    const radiusAtStart = radiusCenter + radiusSlope * sy + offset;
    const radiusDelta = radiusSlope * dy;
    const coefficientA = dx * dx + dz * dz - radiusDelta * radiusDelta;
    const coefficientB = 2 * (sx * dx + sz * dz - radiusAtStart * radiusDelta);
    const coefficientC = sx * sx + sz * sz - radiusAtStart * radiusAtStart;
    if (Math.abs(coefficientA) < 1e-10) {
        if (Math.abs(coefficientB) < 1e-10)
            return undefined;
        const root = -coefficientC / coefficientB;
        return root >= t0 && root <= t1 && segmentEngineShellAt(sx, sy, sz, dx, dy, dz, root, radiusCenter, radiusSlope, halfHeight, padding) ? root : undefined;
    }
    const discriminant = coefficientB * coefficientB - 4 * coefficientA * coefficientC;
    if (discriminant < 0)
        return undefined;
    const root = Math.sqrt(discriminant);
    const first = (-coefficientB - root) / (2 * coefficientA);
    const second = (-coefficientB + root) / (2 * coefficientA);
    if (first >= t0 && first <= t1 && segmentEngineShellAt(sx, sy, sz, dx, dy, dz, first, radiusCenter, radiusSlope, halfHeight, padding))
        return first;
    if (second >= t0 && second <= t1 && segmentEngineShellAt(sx, sy, sz, dx, dy, dz, second, radiusCenter, radiusSlope, halfHeight, padding))
        return second;
    return undefined;
};
// A distant gate or discovery site must not extend every local DDA walk.
// Keep its buckets in the shared grid, but only walk past the field bounds
// when the segment approaches the site (including outer plants and a
// cell of margin for the steering rays).
function segmentNearSite(sites,start,dx,dy,dz,size) {
    const lengthSq=dx*dx+dy*dy+dz*dz;
    for (let i=0;i<sites.length;i++) {
        const site=sites[i], p=site.position;
        const x=p[0]-start.x, y=p[1]-start.y, z=p[2]-start.z;
        const t=lengthSq ? clamp((x*dx+y*dy+z*dz)/lengthSq,0,1) : 0;
        const reach=site.radius*1.2+size;
        if ((x-t*dx)**2+(y-t*dy)**2+(z-t*dz)**2<=reach*reach) return true;
    }
    return false;
}

// Both endpoints must lie beyond the same face to reject the whole segment.
// For a moving wreck use the face's old position at the start of the sweep.
function outsideSegmentBounds(start, end, body, from) {
    const r = body.losRadius + .0001;
    return (start.x > from.x + r && end.x > body.x + r) || (start.x < from.x - r && end.x < body.x - r)
        || (start.z > from.z + r && end.z > body.z + r) || (start.z < from.z - r && end.z < body.z - r)
        || (start.y > from.y + r && end.y > body.y + r) || (start.y < from.y - r && end.y < body.y - r);
}

// These moving sections stay out of the segment grid. Filter them before
// the ray walk so static terrain never pays for a debris test.
function visitCover(session, callback, steering, start, end, sweep) {
    const sections=session.coverSections;
    if (!sections || session.ignoreCover) return;
    for(let i=0;i<sections.length;i++){
        const body=sections[i];
        if (steering && body.smallDebris) continue;
        // Exact rays alone can reject disjoint bounds here. Navigation
        // visitors still need nearby pieces to plan a full-width corridor.
        // For moving cover use the OLD centre at the start of the sweep.
        if(sweep!==undefined){
            const from=sweep&&body.cover?body.prevPosition:body;
            if(from && outsideSegmentBounds(start,end,body,from))continue;
        }
        if (callback(body) === true) return true;
    }
}

// Keep one visitor per session for the many visibility and projectile
// segments cast on each fixed step. A reported impact must still outlive it.
function createSegmentQuery(session) {
    const query = { start: undefined, end: undefined, ignoreId: undefined, anyHit: false,
        sweepCover: false, visibilityOnly: false, best: undefined, obstacle: undefined };
    query.visit = obstacle => {
        const { start, end, ignoreId, anyHit, sweepCover, visibilityOnly, best } = query;
        if (anyHit && best !== undefined) return true;
        if (obstacle.id === ignoreId) return;
        let hit;
        if (obstacle.shape === 'ring') {
            hit = obstacle.meshVerts ? segmentMeshHit(start, end, obstacle, anyHit) : session.segmentRingHit(start, end, obstacle);
        } else if (obstacle.shape === 'engine') {
            hit = obstacle.meshVerts ? segmentMeshHit(start, end, obstacle, anyHit) : session.segmentEngineHit(start, end, obstacle);
        } else if (obstacle.meshVerts) {
            // Use the rock's actual surface, not its enclosing box. For a
            // drifting wreck, sweep in its frame so it can intercept a round.
            const from = sweepCover && obstacle.cover
                ? (session.coverSweepStart ??= new THREE.Vector3()).copy(start).sub(obstacle.prevPosition).add(obstacle.position) : start;
            hit = segmentMeshHit(from, end, obstacle, anyHit, undefined, visibilityOnly);
        } else if (obstacle.box) {
            const from = sweepCover && obstacle.deltaZ ? (session.dockSweepStart ??= new THREE.Vector3()).copy(start) : start;
            if (from !== start) from.z += obstacle.deltaZ;
            hit = segmentBoxHit(from, end, obstacle);
        } else {
            const sx = start.x - obstacle.x, sy = start.y - obstacle.y, sz = start.z - obstacle.z;
            const clearance = obstacle.losRadius + 1.5;
            if (!obstacle.globe && sx * sx + sy * sy + sz * sz < clearance * clearance) return;
            hit = segmentSphereHit(start, end, obstacle, obstacle.losRadius);
        }
        if (hit !== undefined && (best === undefined || hit < best)) {
            query.best = hit;
            query.obstacle = obstacle;
            if (anyHit) return true;
        }
    };
    return query;
}

const FRINGE_REACH_SQ = 7000 ** 2;

// The flight session and the headless LAN authority use identical field queries.
export class FieldCollision {
    asteroidFieldObstacles(nodes = []) {
        return nodes.map(node => this.asteroidFieldObstacle(node));
    }
    asteroidFieldObstacle(node) {
        // The player's hard collision AND line of sight both test the
        // rock's ACTUAL deformed-icosahedron mesh (obstacle.shape =
        // 'asteroid', meshVerts/meshIndices from worldData) so a bump
        // lands on the visible surface from any angle, dents included,
        // and a beam is blocked only where rock is drawn. The box
        // survives for spawn clearance, where a conservative corner
        // reach is intentional.
        // The bounding sphere remains the spatial-grid/avoidance radius.
        const hx = node.radius * node.scale[0] * ASTEROID_COLLISION_FACTOR;
        const hy = node.radius * node.scale[1] * ASTEROID_COLLISION_FACTOR;
        const hz = node.radius * node.scale[2] * ASTEROID_COLLISION_FACTOR;
        const collisionMesh = asteroidCollisionMesh(node);
        const rotation = node.rotation ?? [0, 0, 0];
        const q = (this.tmpFieldQuaternion ??= new THREE.Quaternion()).setFromEuler((this.tmpFieldEuler ??= new THREE.Euler()).set(rotation[0], rotation[1], rotation[2], 'XYZ'));
        // Steering/avoidance treats the rock as a sphere of its widest
        // axis (same reach as the old radius × max-scale), while LOS and
        // the spatial grid use the full corner reach of the box so a
        // rotated rock never lets a beam slip past a visible corner.
        const widest = Math.max(hx, hy, hz);
        const cornerReach = Math.hypot(hx, hy, hz);
        return {
            id: node.id,
            x: node.position[0],
            y: node.position[1],
            z: node.position[2],
            radius: widest,
            losRadius: cornerReach,
            collisionRadius: widest,
            shape: 'asteroid',
            meshVerts: collisionMesh.verts,
            meshIndices: collisionMesh.indices,
            minReach: collisionMesh.minReach,
            maxReach: collisionMesh.maxReach,
            box: { hx, hy, hz, qx: q.x, qy: q.y, qz: q.z, qw: q.w },
        };
    }
    graveyardPieceObstacle(piece) {
        const [hx, hy, hz] = piece.halfExtents;
        const q = (this.tmpFieldQuaternion ??= new THREE.Quaternion()).setFromEuler((this.tmpFieldEuler ??= new THREE.Euler()).set(...piece.rotation, 'XYZ'));
        const analyticalShape = piece.kind === 'ring' || piece.kind === 'engine' ? piece.kind : undefined;
        const collisionMesh = graveyardCollisionMesh(piece);
        const obstacle = {
            id: piece.id,
            x: piece.position[0],
            y: piece.position[1],
            z: piece.position[2],
            radius: collisionMesh.radius,
            maxReach: collisionMesh.radius,
            losRadius: collisionMesh.radius,
            collisionRadius: collisionMesh.radius,
            shape: analyticalShape ?? 'debris-mesh',
            scale: piece.scale,
            box: { hx, hy, hz, qx: q.x, qy: q.y, qz: q.z, qw: q.w },
        };
        obstacle.meshVerts = collisionMesh.verts;
        obstacle.meshIndices = collisionMesh.indices;
        obstacle.minReach = collisionMesh.minReach;
        return obstacle;
    }
    addSalvageObstacles(obstacles,instanceId){
        for (const node of this.wreckNodes) {
            if (node.combatLoot || (node.instanceId ?? 'mourning-line')!==instanceId)
                continue;
            const collisionMesh = wreckNodeCollisionMesh(node);
            const q = (this.tmpFieldQuaternion ??= new THREE.Quaternion()).setFromEuler((this.tmpFieldEuler ??= new THREE.Euler()).set(...node.rotation, 'XYZ'));
            const [hx, hy, hz] = collisionMesh.halfExtents;
            obstacles.push({
                id: node.id,
                x: node.position[0],
                y: node.position[1],
                z: node.position[2],
                radius: collisionMesh.radius,
                losRadius: collisionMesh.radius,
                collisionRadius: collisionMesh.radius,
                maxReach: collisionMesh.radius,
                shape: 'wreck-node-mesh',
                meshVerts: collisionMesh.verts,
                meshIndices: collisionMesh.indices,
                minReach: collisionMesh.minReach,
                box: { hx, hy, hz, qx: q.x, qy: q.y, qz: q.z, qw: q.w },
            });
        }
    }
    fringeObstacles(instanceId) {
        const pieces = fieldFringe(instanceId);
        if (!pieces.length) return pieces;
        // The layout is shared; query stamps belong to this session's grid.
        this.fringeSolids ??= new Map();
        let solids = this.fringeSolids.get(instanceId);
        if (!solids) {
            solids = pieces.map(piece => Object.assign(piece.kind ? this.graveyardPieceObstacle(piece) : this.asteroidFieldObstacle(piece), {fringe: true}));
            this.fringeSolids.set(instanceId, solids);
        }
        return solids;
    }
    // The field whose outskirts a ship in open space, or at a port among them,
    // is about to meet. Other fields refresh their own drifting rocks, and
    // every outskirt stays clear of them. A running drive never loads debris
    // on its way past.
    nearbyFringe() {
        const active = this.activeInstanceId, site = LOCATIONS[active], p = this.save.player.position;
        if (this.autopilot && this.hyperdriveFx !== 'spooling' || site?.kind === 'field' || site?.kind === 'graveyard' || site?.kind === 'rings'
            || this.regionalFields?.has(active) || this.regionalFields?.has(site?.anchorId)) return this.nearFringe = undefined;
        for (const id of FRINGE_FIELDS) {
            const field = LOCATIONS[id];
            if (field.systemId !== this.save.player.systemId) continue;
            const c = field.position, reach = field.radius + FIELD_FRINGE + (this.nearFringe === id ? 4000 : 3000);
            if ((p[0]-c[0])**2 + (p[1]-c[1])**2 + (p[2]-c[2])**2 < reach*reach) return this.nearFringe = id;
        }
        return this.nearFringe = undefined;
    }
    activeFieldObstacles(instanceId = this.activeInstanceId, looseRocks, steering = false, wholeSystem = false) {
        const derelicts = [];
        if (instanceId === this.activeInstanceId && this.coverSections) {
            for (const body of this.coverSections) if (!steering || !body.smallDebris) derelicts.push(body);
        }
        const systemId = this.save.player.systemId;
        if (this.marchFixtureSystem !== systemId) {
            this.marchFixtureSystem = systemId;
            this.marchFixtureObstacles = marchSiteObstacles(systemId);
        }
        // Index every physical gate, even with no active instance (the
        // relay and scheduled traffic are outside the 700-unit gate zone).
        // Keep remote gates out of the local routing lattice: spanning a
        // whole system would coarsen it enough to erase narrow passages.
        if (systemId && (!this.arena || LOCATIONS[instanceId]?.kind==='jump-point')) {
            if (this.gateSystem !== systemId) {
                this.gateSystem = systemId;
                this.gateFields = [];
                for (const gate of Object.values(LOCATIONS)) {
                    if (gate.systemId !== systemId || gate.kind !== 'jump-point' || gate.discoveryRouteId) continue;
                    this.gateFields.push({gate, pieces:gateObstacles(gate)});
                }
            }
            const origin = LOCATIONS[instanceId]?.position ?? this.save.player.position;
            for (const {gate,pieces} of this.gateFields) {
                const p = gate.position;
                if (wholeSystem || origin && (origin[0]-p[0])**2+(origin[1]-p[1])**2+(origin[2]-p[2])**2 < 8000**2)
                    derelicts.push(...pieces);
            }
        }
        if (this.mailSolids && !this.arena) {
            const p = LOCATIONS[instanceId]?.position ?? this.save.player.position;
            for (const o of this.mailSolids) if (o.systemId === systemId &&
                (wholeSystem || (p[0]-o.x)**2 + (p[1]-o.y)**2 + (p[2]-o.z)**2 < 8000**2)) derelicts.push(o);
        }
        if (this.marchFixtureObstacles?.length) derelicts.push(...this.marchFixtureObstacles);
        if (this.careerFields && fieldLanes(instanceId).length) {
            this.exitMasts ??= new Map();
            if (!this.exitMasts.has(instanceId)) this.exitMasts.set(instanceId, beaconObstacles(instanceId));
            derelicts.push(...this.exitMasts.get(instanceId));
        }
        // The grid holds the whole outskirts. Lists for spawns and local routes
        // only need the pilot's surroundings, and the coarse NPC route grid
        // must not stretch across them.
        if (this.careerFields && !steering) {
            const p = this.save.player.position;
            const outskirts = instanceId === this.activeInstanceId ? this.nearbyFringe() ?? instanceId : instanceId;
            for (const o of this.fringeObstacles(outskirts))
                if (wholeSystem || (o.x-p[0])**2 + (o.y-p[1])**2 + (o.z-p[2])**2 < FRINGE_REACH_SQ) derelicts.push(o);
        }
        for(const entry of this.renderer?.derelictCollisionObstacles?.values()??[])if(entry.systemId===systemId)derelicts.push(...entry.obstacles);
        if (instanceId === 'shardbelt') {
            // Geometry is shared; query stamps belong to this session's grid.
            this.asteroidTerrainObstacles ??= getAsteroidTerrain().obstacles.map(obstacle => ({ ...obstacle }));
            return [...(looseRocks??this.asteroidFieldObstacles(this.asteroids)), ...this.asteroidTerrainObstacles,...derelicts];
        }
        if(instanceId===CRUCIBLE){
            this.crucible ??= mineState(LOCATIONS[instanceId].position);
            const obstacles=[...this.crucible.obstacles,...this.asteroidFieldObstacles(this.regionalFields?.get(instanceId)),...derelicts];
            this.addSalvageObstacles(obstacles,instanceId);
            return obstacles;
        }
        if (instanceId === DRYDOCK) {
            this.drydock ??= createDockState(LOCATIONS[DRYDOCK].position);
            return [...this.drydock.obstacles,...derelicts];
        }
        if(instanceId===WARDLINE_FIELD && this.minefield)return [...this.minefield.obstacles.filter(o=>!o.spent),...derelicts];
        const layout = this.arenaLandscape;
        if (layout && layout.id === instanceId) {
            derelicts.push(...layout.obstacles);
            if (layout.replacesField) return derelicts;
        }
        const regionalField = this.regionalFields?.get(instanceId) ?? this.regionalFields?.get(LOCATIONS[instanceId]?.anchorId);
        if (regionalField)
            return [...this.asteroidFieldObstacles(regionalField),...derelicts];
        if (instanceId === 'mourning-line') {
            const obstacles = this.graveyard.filter(piece => piece.collidable !== false)
                .map(piece => this.graveyardPieceObstacle(piece));
            for (const collider of graveyardCollidersFor(this.driftField?.wrecks)) {
                const [hx, hy, hz] = collider.halfExtents;
                const [qx, qy, qz, qw] = collider.quaternion;
                obstacles.push({
                    id: collider.id,
                    modelWreckId: collider.modelWreckId,
                    sectionName: collider.sectionName,
                    x: collider.position[0],
                    y: collider.position[1],
                    z: collider.position[2],
                    radius: collider.collisionRadius,
                    losRadius: collider.collisionRadius,
                    collisionRadius: collider.collisionRadius,
                    maxReach: collider.collisionRadius,
                    shape: 'wreck-mesh',
                    meshVerts: collider.meshVerts,
                    meshIndices: collider.meshIndices,
                    minReach: collider.minReach,
                    surfaceOnly: collider.surfaceOnly,
                    box: { hx, hy, hz, qx, qy, qz, qw },
                });
            }
            this.addSalvageObstacles(obstacles,instanceId);
            return [...obstacles,...derelicts];
        }
        return derelicts;
    }
    entryPositionClear(position, obstacles, clearance = this.playerSpawnClearance(), includesTerrain) {
        const basin = this.arenaLandscape;
        if (basin?.tiles) {
            // The crust is a thin triangle sheet. Points below it, even those
            // deeper than the closest tile's bounds, cannot be spawn points.
            const p=(this.basinPoint ??= new THREE.Vector3()).copy(position).sub(basin.origin).applyQuaternion(basin.inverse);
            if (!basinClear(basin,p,clearance)) return false;
        }
        if(this.activeInstanceId===CRUCIBLE && this.crucible){
            const o=this.crucible.origin;
            if(rockDistance(position.x-o[0],position.y-o[1],position.z-o[2])<clearance+12)return false;
        }
        // Class fields initialize these in the real constructor, but headless
        // harnesses build sessions via Object.create — keep the box path robust
        // to whatever the caller left on the instance.
        if (!(this.tmpEntryInverseQuaternion instanceof THREE.Quaternion))
            this.tmpEntryInverseQuaternion = new THREE.Quaternion();
        this.tmpEntryLocal ??= new THREE.Vector3();
        const clearanceSq = clearance * clearance;
        const padding = Math.abs(clearance) + 1e-6;
        for (const obstacle of obstacles) {
            // Fixed hardware may follow the terrain. Row queries that omit
            // the terrain pass this flag explicitly from their full list.
            if (includesTerrain===undefined && obstacle.terrain) includesTerrain=true;
            if (obstacle.crust && basin?.globe) continue;
            if(obstacle.mineSurface && this.activeInstanceId===CRUCIBLE)continue;
            const ox = position.x - obstacle.x;
            const oy = position.y - obstacle.y;
            const oz = position.z - obstacle.z;
            if (obstacle.box) {
                const box = obstacle.box;
                // The sum bounds the projection of all three half-extents onto
                // any world axis, even for a thin wreck rotated across the path.
                const reach = box.hx + box.hy + box.hz + padding;
                if (Math.abs(ox) > reach || Math.abs(oy) > reach || Math.abs(oz) > reach)
                    continue;
                this.tmpEntryInverseQuaternion.set(box.qx, box.qy, box.qz, box.qw).invert();
                this.tmpEntryLocal.set(ox, oy, oz).applyQuaternion(this.tmpEntryInverseQuaternion);
                const closestX = clamp(this.tmpEntryLocal.x, -box.hx, box.hx);
                const closestY = clamp(this.tmpEntryLocal.y, -box.hy, box.hy);
                const closestZ = clamp(this.tmpEntryLocal.z, -box.hz, box.hz);
                const dx = this.tmpEntryLocal.x - closestX;
                const dy = this.tmpEntryLocal.y - closestY;
                const dz = this.tmpEntryLocal.z - closestZ;
                if (dx * dx + dy * dy + dz * dz < clearanceSq)
                    return false;
            }
            else {
                const minimum = obstacle.collisionRadius + clearance;
                if (ox * ox + oy * oy + oz * oz < minimum * minimum)
                    return false;
            }
        }
        if (includesTerrain) {
            const origin = LOCATIONS.shardbelt.position;
            return shardbeltSolidDistance(position.x-origin[0],position.y-origin[1],position.z-origin[2],clearance) >= clearance;
        }
        return true;
    }
    ensureObstacleGrid() {
        const now = this.save.world.time;
        const revision = this.renderer?.staticObstacleRevision ?? 0;
        const outskirts = this.careerFields ? this.nearbyFringe() : undefined;
        const sameField = this.obstacleGrid && this.obstacleGridInstance === this.activeInstanceId && this.obstacleGridFringe === outskirts
            && this.obstacleGridRevision === revision && this.obstacleGridSystem === this.save.player?.systemId;
        const changedCover = this.coverGridDirty;
        if (sameField && !changedCover && now - this.obstacleGridBuiltAt < 0.5) return;
        // Gates and discovery fixtures in open space have no drifting entries.
        // Explicit invalidation and newly arrived cover still rebuild it.
        if (sameField && !changedCover && this.fixedSpaceObstacles && !this.coverSections?.length &&
            Number.isFinite(this.obstacleGridBuiltAt)) return;

        const size = this.obstacleCellSize;
        const systemId = this.save.player?.systemId;
        // Only loose deposits and drifting debris move after generation. Explicit
        // invalidation (including damaged salvage) still rebuilds every bucket.
        const shardbelt = this.activeInstanceId === 'shardbelt';
        const mourning = this.activeInstanceId === 'mourning-line';
        const paleRings = this.activeInstanceId === 'pale-rings';
        const drydock = this.activeInstanceId === DRYDOCK;
        if (drydock) this.drydock ??= createDockState(LOCATIONS[DRYDOCK].position);
        // The large shelves and arches never drift. Keep their grid between
        // refreshes, just like the stationary walls of the crusher.
        // Nor do the outskirts of a field met in open space.
        const fixed = this.activeInstanceId===CRUCIBLE || this.arenaLandscape || outskirts ||
            this.activeInstanceId==='keelworks:outer-ice-belt' || this.activeInstanceId==='kestrel-gap:kestrel-belt';
        const nodes = fixed ? (this.staticFieldNodes ??= []) : drydock ? this.drydock.obstacles : shardbelt ? this.asteroids : mourning ? this.graveyard : paleRings ? this.regionalFields?.get('pale-rings') : undefined;
        const wreckNodes = mourning ? this.wreckNodes : undefined;
        const drift = this.fieldGridDrift;
        if (sameField && drift && drift.nodes === nodes && drift.count === nodes.length
            && drift.wreckNodes === wreckNodes && drift.wreckCount === wreckNodes?.length
            && drift.size === size && drift.systemId === systemId && Number.isFinite(this.obstacleGridBuiltAt)
            && (!changedCover || drift.coverTail !== undefined)) {
            if (changedCover) this.replaceCoverTail(drift, size);
            this.refreshDriftingObstacles(drift, size, changedCover);
            this.widenForFringe();
            this.coverGridDirty = false;
            this.obstacleGridBuiltAt = now;
            return;
        }
        const warm = this.approachGrid;
        if (shardbelt && warm) this.approachGrid = undefined;
        if (!sameField && shardbelt && warm?.state && warm.nodes === nodes && warm.count === nodes.length &&
            warm.size === size && warm.revision === revision && warm.systemId === systemId && !this.coverSections?.length) {
            Object.assign(this,warm.state);
            // Loose deposits keep moving during the spool. Use their entry pose
            // and preserve the original order in every shared bucket.
            this.refreshDriftingObstacles(this.fieldGridDrift,size);
        } else {
            Object.assign(this,finishStartupWork(this.buildObstacleGrid(this.activeInstanceId,nodes,wreckNodes,size,systemId)));
        }
        this.widenForFringe();
        this.coverGridDirty = false;
        this.obstacleGridInstance = this.activeInstanceId;
        this.obstacleGridFringe = outskirts;
        this.obstacleGridRevision = revision;
        this.obstacleGridSystem = systemId;
        this.obstacleGridBuiltAt = now;
    }
    // The few huge pieces outside a field need wide avoidance queries. Keep
    // the narrow ones for flights through the dense core.
    widenForFringe() {
        const drift = this.fieldGridDrift, site = LOCATIONS[this.activeInstanceId];
        if (!drift?.fringeReach || !site) return;
        drift.coreReach ??= drift.maxReach;
        const p = this.save.player.position, c = site.position, near = site.radius - 1800;
        const outside = (p[0]-c[0])**2 + (p[1]-c[1])**2 + (p[2]-c[2])**2 > near*near;
        drift.maxReach = outside ? Math.max(drift.coreReach, drift.fringeReach) : drift.coreReach;
    }
    async prepareShardbeltGrid() {
        if (this.activeInstanceId === 'shardbelt' || !this.asteroids || this.approachGrid ||
            this.activeFieldObstacles!==FieldCollision.prototype.activeFieldObstacles) return;
        const nodes=this.asteroids, size=this.obstacleCellSize, systemId=this.save.player.systemId;
        const warm=this.approachGrid={nodes,count:nodes.length,size,systemId,revision:this.renderer?.staticObstacleRevision??0};
        try {
            if (!this.asteroidTerrainObstacles) await prepareAsteroidTerrain(2,true);
            const work=this.buildObstacleGrid('shardbelt',nodes,undefined,size,systemId);
            while (this.approachGrid===warm && this.active && this.autopilot && this.activeInstanceId!=='shardbelt') {
                const end=performance.now()+2;
                do {
                    const step=work.next();
                    if (step.done) { warm.state=step.value; return; }
                } while (performance.now()<end);
                await yieldStartup();
            }
        } finally {
            if (this.approachGrid===warm && !warm.state) this.approachGrid=undefined;
        }
    }
    *buildObstacleGrid(instanceId,nodes,wreckNodes,size,systemId) {
        const shardbelt=instanceId==='shardbelt', mourning=instanceId==='mourning-line';
        const drydock=instanceId===DRYDOCK, paleRings=instanceId==='pale-rings';
        const grid = new Map();
        const segmentGrid = new Map();
        const segmentBounds = {grid:segmentGrid, minX:Infinity, maxX:-Infinity,
            minY:Infinity, maxY:-Infinity, minZ:Infinity, maxZ:-Infinity};
        const large = [];
        let looseRocks;
        if (shardbelt && this.activeFieldObstacles===FieldCollision.prototype.activeFieldObstacles) {
            looseRocks=[];
            for (const node of nodes??[]) {
                looseRocks.push(this.asteroidFieldObstacle(node));
                if (looseRocks.length%32===0) yield;
            }
        }
        const obstacles = this.activeFieldObstacles(instanceId,looseRocks,false,true);
        const remoteSites = segmentBounds.remoteSites = this.gateFields?.map(f=>f.gate) ?? [];
        // Each cluster has a conservative sphere enclosing its actual parts.
        // Keep hundreds of relay boxes out of the per-ray broad phase.
        for (const o of obstacles) if (o.mail && !remoteSites.includes(o.siteBounds)) remoteSites.push(o.siteBounds);
        const canRefresh = nodes && this.activeFieldObstacles === FieldCollision.prototype.activeFieldObstacles;
        const drift = canRefresh ? {
            nodes, count: nodes.length, wreckNodes, wreckCount: wreckNodes?.length, size, systemId,
            makeObstacle: drydock ? node => node : shardbelt || paleRings ? this.asteroidFieldObstacle : this.graveyardPieceObstacle,
            entries: [], maxReach: 0,
        } : null;
        // activeFieldObstacles emits the field's collidable pieces first,
        // followed by fixed terrain, wreck sections and salvage contacts.
        const sources = canRefresh && mourning ? nodes.filter(piece => piece.collidable !== false) : nodes;
        for (let order = 0; order < obstacles.length; order++) {
            if (order && order % 32 === 0) yield;
            const obstacle = obstacles[order];
            // A whole moon spans hundreds of thousands of cells. Test the one
            // analytic sphere directly and index only its local relief.
            if (obstacle.globe) continue;
            if (canRefresh) {
                obstacle._gridOrder = order;
                // The collision mesh of a loose deposit can extend past its
                // authored steering radius. Terrain and derelict radii already
                // enclose their vertices. Keep an enclosing field-wide bound.
                const reach = Math.max(obstacle.radius, obstacle.maxReach ?? obstacle.losRadius);
                if (obstacle.cover) drift.terrainReach ??= drift.maxReach;
                if (obstacle.fringe) drift.fringeReach = Math.max(drift.fringeReach ?? 0, reach);
                else drift.maxReach = Math.max(drift.maxReach, reach);
            }
            // Keep the center-cell index for physical collision and steering
            // queries. Their box padding already accounts for obstacle radius,
            // and retaining this index keeps manual controls on the old exact
            // candidate set.
            const centerKey = this.cellKey(Math.floor(obstacle.x / size), Math.floor(obstacle.y / size), Math.floor(obstacle.z / size));
            let centerBucket = grid.get(centerKey);
            if (!centerBucket) {
                centerBucket = [];
                grid.set(centerKey, centerBucket);
            }
            centerBucket.push(obstacle);
            // Index an obstacle in every cell its bounding sphere touches. The
            // old query checked all 26 neighboring cells for every DDA step;
            // that was cheap in open space but became a repeated Map lookup
            // storm along weapon lines through the dense wreck field. Boxes use
            // their full corner reach so rotated rocks never let a beam slip
            // past a visible corner.
            const movingNode = canRefresh && (obstacle.cover ? obstacle : sources[order]?.moving ? sources[order] : undefined);
            // A centre-cell query can miss the plating of a large wreck
            // even with the normal local steering padding.
            const largeIndex = obstacle.radius > (shardbelt ? 240 : 180)
                ? large.push(obstacle) - 1 : -1;
            const keys = movingNode ? [] : undefined;
            if(!obstacle.cover)addObstacleToSegmentGrid(segmentGrid, obstacle, size, this.cellKey, keys, false,
                obstacle.gateId || obstacle.mail ? undefined : segmentBounds);
            if (movingNode)
                drift.entries.push({ node: movingNode, obstacle, centerKey, keys, largeIndex });
        }
        // In the Arena belt, live cover follows all terrain. Preserve the
        // dense terrain index on a kill only when nothing follows the cover.
        if (drift && shardbelt && this.arena && instanceId === this.activeInstanceId &&
            obstacles.length === nodes.length + this.asteroidTerrainObstacles.length + (this.coverSections?.length ?? 0)) {
            drift.terrainReach ??= drift.maxReach;
            drift.coverTail = nodes.length + this.asteroidTerrainObstacles.length;
        }
        const fixedSpaceObstacles = !nodes && obstacles.length>0 && obstacles.every(o=>o.gateId || o.mail);
        return {gridObstacleList:obstacles, fixedSpaceObstacles, obstacleGrid:grid, fieldGridDrift:drift,
            obstacleSegmentBounds:segmentBounds, largeSteeringObstacles:large,
            obstacleBoxIndex:indexObstacleCells(grid,size), obstacleSegmentGrid:segmentGrid};
    }
    replaceCoverTail(drift, size) {
        // Segment queries already visit live cover separately. Reinsert the
        // centre cells in roster order and refresh loose rock poses as on a
        // full rebuild. The caller rebuilds the ordered box index once.
        while (drift.entries.at(-1)?.obstacle.cover) {
            const entry = drift.entries.pop();
            removeObstacleFromCell(this.obstacleGrid, entry.centerKey, entry.obstacle);
            if (entry.largeIndex >= 0) this.largeSteeringObstacles.pop();
        }
        drift.maxReach = drift.terrainReach;
        this.gridObstacleList.length = drift.coverTail;
        for (const obstacle of this.coverSections) {
            obstacle._gridOrder = this.gridObstacleList.length;
            this.gridObstacleList.push(obstacle);
            const centerKey = this.cellKey(Math.floor(obstacle.x / size), Math.floor(obstacle.y / size), Math.floor(obstacle.z / size));
            addOrderedObstacle(this.obstacleGrid, centerKey, obstacle);
            const largeIndex = obstacle.radius > 240 ? this.largeSteeringObstacles.push(obstacle) - 1 : -1;
            drift.entries.push({node:obstacle, obstacle, centerKey, keys:[], largeIndex});
            drift.maxReach = Math.max(drift.maxReach, obstacle.radius);
        }
    }
    refreshDriftingObstacles(drift, size, centerCellsChanged = false) {
        for (const entry of drift.entries) {
            const before = entry.obstacle;
            const after = before.cover ? before : drift.makeObstacle.call(this, entry.node);
            after._gridOrder = before._gridOrder;
            this.gridObstacleList[after._gridOrder] = after;
            // Keep previously returned snapshots valid for pilots that hold
            // their local obstacle list until their next planning tick.
            const key = this.cellKey(Math.floor(after.x / size), Math.floor(after.y / size), Math.floor(after.z / size));
            if (key === entry.centerKey) {
                const bucket = this.obstacleGrid.get(key);
                bucket[bucket.indexOf(before)] = after;
                if(after!==before && hullObstacleReach(after)>hullObstacleReach(before))centerCellsChanged=true;
            } else {
                removeObstacleFromCell(this.obstacleGrid, entry.centerKey, before);
                addOrderedObstacle(this.obstacleGrid, key, after);
                entry.centerKey = key;
                centerCellsChanged = true;
            }
            for (const oldKey of entry.keys) removeObstacleFromCell(this.obstacleSegmentGrid, oldKey, before);
            entry.keys.length = 0;
            if(!after.cover)addObstacleToSegmentGrid(this.obstacleSegmentGrid, after, size, this.cellKey, entry.keys, true, this.obstacleSegmentBounds);
            if (entry.largeIndex >= 0) this.largeSteeringObstacles[entry.largeIndex] = after;
            entry.obstacle = after;
        }
        if (centerCellsChanged) this.obstacleBoxIndex = indexObstacleCells(this.obstacleGrid, size);
    }
    cellKey(cx, cy, cz) {
        // Three 13-bit coordinates fit exactly in a Number (39 bits). The
        // previous 12-bit stride aliased cells separated by 4096 in Y/Z.
        // Keep a collision-free fallback for very long debug/observer routes.
        if (cx < -4096 || cx >= 4096 || cy < -4096 || cy >= 4096 || cz < -4096 || cz >= 4096)
            return `${cx},${cy},${cz}`;
        return (cx + 4096) * 67108864 + (cy + 4096) * 8192 + (cz + 4096);
    }
    forEachHullObstacle(position, margin, hullReach, callback) {
        const {x, y, z} = position;
        // These grids hold immutable position snapshots until their next
        // refresh. Drydock platforms move live between grid updates.
        const id=this.activeInstanceId;
        if ((id==='shardbelt'||id==='mourning-line'||id==='pale-rings') && this.forEachObstacleInBox === FieldCollision.prototype.forEachObstacleInBox) {
            this.ensureObstacleGrid();
            const drift = this.fieldGridDrift;
            if (drift) {
                const size = this.obstacleCellSize, reach = hullReach + 0.01;
                visitObstacleCells(this.obstacleBoxIndex, Math.floor((x-margin)/size), Math.floor((y-margin)/size),
                    Math.floor((z-margin)/size), Math.floor((x+margin)/size), Math.floor((y+margin)/size),
                    Math.floor((z+margin)/size), ++this.obstacleQueryStamp, callback, undefined, position, reach);
                return;
            }
        }
        this.forEachObstacleInBox(x-margin,y-margin,z-margin,x+margin,y+margin,z+margin,callback);
    }
    forEachObstacleInBox(minX, minY, minZ, maxX, maxY, maxZ, callback) {
        this.ensureObstacleGrid();
        const globe = this.arenaLandscape?.globe;
        if (globe) {
            const x=globe.x-clamp(globe.x,minX,maxX), y=globe.y-clamp(globe.y,minY,maxY), z=globe.z-clamp(globe.z,minZ,maxZ);
            if (x*x+y*y+z*z <= globe.radius*globe.radius && callback(globe) === true) return true;
        }
        if (this.obstacleGrid.size === 0)
            return;
        const stamp = ++this.obstacleQueryStamp;
        const size = this.obstacleCellSize;
        const cx0 = Math.floor(minX / size);
        const cy0 = Math.floor(minY / size);
        const cz0 = Math.floor(minZ / size);
        const cx1 = Math.floor(maxX / size);
        const cy1 = Math.floor(maxY / size);
        const cz1 = Math.floor(maxZ / size);
        if (this.obstacleBoxIndex?.grid === this.obstacleGrid) {
            visitObstacleCells(this.obstacleBoxIndex, cx0, cy0, cz0, cx1, cy1, cz1, stamp, callback);
            return;
        }
        // Preserve direct-grid fixtures and callers that replace the map.
        for (let cx = cx0; cx <= cx1; cx += 1) {
            for (let cy = cy0; cy <= cy1; cy += 1) {
                for (let cz = cz0; cz <= cz1; cz += 1) {
                    const bucket = this.obstacleGrid.get(this.cellKey(cx, cy, cz));
                    if (!bucket)
                        continue;
                    for (const obstacle of bucket) {
                        if (obstacle._queryStamp === stamp)
                            continue;
                        obstacle._queryStamp = stamp;
                        callback(obstacle);
                    }
                }
            }
        }
    }
    forEachObstacleAlongSegment(start, end, callback, steering = false, sweepCover) {
        // Walk the grid along the segment instead of iterating its whole bounding
        // box. A hyperdrive vector can span a whole sector (~100k units), so the
        // box version touches tens of millions of cells and freezes the frame;
        // this DDA visits only the cells the ray actually crosses. Obstacles are
        // pre-indexed into every cell their bounding sphere touches, so no
        // neighboring-cell fan-out is needed here.
        this.ensureObstacleGrid();
        // Test live wreck transforms even between grid refreshes.
        if (visitCover(this, callback, steering, start, end, sweepCover)) return true;
        const globe = this.arenaLandscape?.globe;
        if (globe && callback(globe) === true) return true;
        if (this.obstacleSegmentGrid.size === 0)
            return;
        const stamp = ++this.obstacleQueryStamp;
        const size = this.obstacleCellSize;
        let cx = Math.floor(start.x / size);
        let cy = Math.floor(start.y / size);
        let cz = Math.floor(start.z / size);
        const ex = Math.floor(end.x / size);
        const ey = Math.floor(end.y / size);
        const ez = Math.floor(end.z / size);
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const dz = end.z - start.z;
        // A trader's destination can be thousands of empty cells beyond the
        // active field. Skip disjoint segments. For a departure, retain one
        // whole cell past the outermost bucket to cover roundoff at ties.
        let stop = 1;
        const bounds = this.obstacleSegmentBounds;
        if (bounds?.grid === this.obstacleSegmentGrid && !(bounds.remoteSites?.length &&
            (ex<bounds.minX || ex>bounds.maxX || ey<bounds.minY || ey>bounds.maxY || ez<bounds.minZ || ez>bounds.maxZ) &&
            segmentNearSite(bounds.remoteSites,start,dx,dy,dz,size))) {
            if (Math.max(cx,ex) < bounds.minX - 1 || Math.min(cx,ex) > bounds.maxX + 1
                || Math.max(cy,ey) < bounds.minY - 1 || Math.min(cy,ey) > bounds.maxY + 1
                || Math.max(cz,ez) < bounds.minZ - 1 || Math.min(cz,ez) > bounds.maxZ + 1) return;
            if (ex > bounds.maxX && dx > 0) stop = Math.min(stop, ((bounds.maxX + 2)*size - start.x)/dx);
            if (ex < bounds.minX && dx < 0) stop = Math.min(stop, ((bounds.minX - 1)*size - start.x)/dx);
            if (ey > bounds.maxY && dy > 0) stop = Math.min(stop, ((bounds.maxY + 2)*size - start.y)/dy);
            if (ey < bounds.minY && dy < 0) stop = Math.min(stop, ((bounds.minY - 1)*size - start.y)/dy);
            if (ez > bounds.maxZ && dz > 0) stop = Math.min(stop, ((bounds.maxZ + 2)*size - start.z)/dz);
            if (ez < bounds.minZ && dz < 0) stop = Math.min(stop, ((bounds.minZ - 1)*size - start.z)/dz);
        }
        const stepX = dx >= 0 ? 1 : -1;
        const stepY = dy >= 0 ? 1 : -1;
        const stepZ = dz >= 0 ? 1 : -1;
        const tDeltaX = dx !== 0 ? Math.abs(size / dx) : Infinity;
        const tDeltaY = dy !== 0 ? Math.abs(size / dy) : Infinity;
        const tDeltaZ = dz !== 0 ? Math.abs(size / dz) : Infinity;
        let tMaxX = dx !== 0 ? ((stepX > 0 ? (cx + 1) * size : cx * size) - start.x) / dx : Infinity;
        let tMaxY = dy !== 0 ? ((stepY > 0 ? (cy + 1) * size : cy * size) - start.y) / dy : Infinity;
        let tMaxZ = dz !== 0 ? ((stepZ > 0 ? (cz + 1) * size : cz * size) - start.z) / dz : Infinity;
        for (;;) {
            const bucket = this.obstacleSegmentGrid.get(this.cellKey(cx, cy, cz));
            if (bucket) {
                for(let i=0;i<bucket.length;i++){
                    const obstacle=bucket[i];
                    if (obstacle._queryStamp === stamp) continue;
                    obstacle._queryStamp = stamp;
                    // A short shot often shares a grid cell with many rocks
                    // it cannot reach. Keep the whole cell for steering probes.
                    if (sweepCover !== undefined && obstacle.meshVerts && outsideSegmentBounds(start, end, obstacle, obstacle)) continue;
                    if (callback(obstacle) === true) return true;
                }
            }
            if (cx === ex && cy === ey && cz === ez) return;
            // Never step an axis whose plane crossing lies beyond the ray's end
            // (tMax > 1): a ray landing exactly on a grid corner ties all three
            // tMax values at the endpoint, and stepping past it overshoots the
            // target cell forever (the DDA then grinds to its guard and eats
            // ~200k grid lookups per query — the player parked at the world
            // origin hits this constantly). Ties step X first.
            if (tMaxX <= tMaxY && tMaxX <= tMaxZ && tMaxX <= stop) {
                cx += stepX;
                tMaxX += tDeltaX;
            }
            else if (tMaxY <= tMaxZ && tMaxY <= stop) {
                cy += stepY;
                tMaxY += tDeltaY;
            }
            else if (tMaxZ <= stop) {
                cz += stepZ;
                tMaxZ += tDeltaZ;
            }
            else
                break;
        }
    }
    setSegmentShapeEndpoints(start, end, obstacle) {
        const box = obstacle.box;
        const scaleX = Math.max(0.001, obstacle.scale[0]);
        const scaleY = Math.max(0.001, obstacle.scale[1]);
        const scaleZ = Math.max(0.001, obstacle.scale[2]);
        const qx = box.qx;
        const qy = box.qy;
        const qz = box.qz;
        const qw = box.qw;
        const m00 = 1 - 2 * (qy * qy + qz * qz);
        const m01 = 2 * (qx * qy - qz * qw);
        const m02 = 2 * (qx * qz + qy * qw);
        const m10 = 2 * (qx * qy + qz * qw);
        const m11 = 1 - 2 * (qx * qx + qz * qz);
        const m12 = 2 * (qy * qz - qx * qw);
        const m20 = 2 * (qx * qz - qy * qw);
        const m21 = 2 * (qy * qz + qx * qw);
        const m22 = 1 - 2 * (qx * qx + qy * qy);
        const startX = start.x - obstacle.x;
        const startY = start.y - obstacle.y;
        const startZ = start.z - obstacle.z;
        const endX = end.x - obstacle.x;
        const endY = end.y - obstacle.y;
        const endZ = end.z - obstacle.z;
        this.tmpF.set((m00 * startX + m10 * startY + m20 * startZ) / scaleX, (m01 * startX + m11 * startY + m21 * startZ) / scaleY, (m02 * startX + m12 * startY + m22 * startZ) / scaleZ);
        this.tmpG.set((m00 * endX + m10 * endY + m20 * endZ) / scaleX, (m01 * endX + m11 * endY + m21 * endZ) / scaleY, (m02 * endX + m12 * endY + m22 * endZ) / scaleZ);
    }
    segmentRingHit(start, end, obstacle, padding = 1.5) {
        this.setSegmentShapeEndpoints(start, end, obstacle);
        const sx = this.tmpF.x;
        const sy = this.tmpF.y;
        const sz = this.tmpF.z;
        const dx = this.tmpG.x - sx;
        const dy = this.tmpG.y - sy;
        const dz = this.tmpG.z - sz;
        const scale = Math.min(obstacle.scale[0], obstacle.scale[1], obstacle.scale[2]);
        const localPadding = padding / Math.max(0.001, scale);
        let t0 = 0;
        let t1 = 1;
        const profile = GRAVEYARD_GEOMETRY_PROFILES.ring;
        const axialLimit = profile.tubeRadius + localPadding;
        if (Math.abs(dz) < 1e-10) {
            if (sz < -axialLimit || sz > axialLimit)
                return undefined;
        }
        else {
            let near = (-axialLimit - sz) / dz;
            let far = (axialLimit - sz) / dz;
            if (near > far) {
                const swap = near;
                near = far;
                far = swap;
            }
            t0 = Math.max(t0, near);
            t1 = Math.min(t1, far);
            if (t0 > t1)
                return undefined;
        }
        const inner = Math.max(0, profile.majorRadius - profile.tubeRadius - localPadding);
        const outer = profile.majorRadius + profile.tubeRadius + localPadding;
        const innerSq = inner * inner;
        const outerSq = outer * outer;
        const atStart = segmentRadialBandAt(sx, sy, dx, dy, t0, innerSq, outerSq);
        if (t0 <= 1e-6 && atStart)
            return undefined;
        if (atStart)
            return t0;
        if (segmentRadialBandAt(sx, sy, dx, dy, t1, innerSq, outerSq))
            return t1;
        const coefficientA = dx * dx + dy * dy;
        const coefficientB = 2 * (sx * dx + sy * dy);
        const coefficientC = sx * sx + sy * sy;
        const innerHit = segmentRadialBandRoot(sx, sy, dx, dy, coefficientA, coefficientB, coefficientC, innerSq, t0, t1, innerSq, outerSq);
        const outerHit = segmentRadialBandRoot(sx, sy, dx, dy, coefficientA, coefficientB, coefficientC, outerSq, t0, t1, innerSq, outerSq);
        if (innerHit === undefined)
            return outerHit;
        if (outerHit === undefined)
            return innerHit;
        return Math.min(innerHit, outerHit);
    }
    segmentEngineHit(start, end, obstacle, padding = 1.5) {
        this.setSegmentShapeEndpoints(start, end, obstacle);
        const sx = this.tmpF.x;
        const sy = this.tmpF.y;
        const sz = this.tmpF.z;
        const dx = this.tmpG.x - sx;
        const dy = this.tmpG.y - sy;
        const dz = this.tmpG.z - sz;
        const scale = Math.min(obstacle.scale[0], obstacle.scale[1], obstacle.scale[2]);
        const localPadding = padding / Math.max(0.001, scale);
        const profile = GRAVEYARD_GEOMETRY_PROFILES.engine;
        let t0 = 0;
        let t1 = 1;
        const yLimit = profile.halfHeight + localPadding;
        if (Math.abs(dy) < 1e-10) {
            if (sy < -yLimit || sy > yLimit)
                return undefined;
        }
        else {
            let near = (-yLimit - sy) / dy;
            let far = (yLimit - sy) / dy;
            if (near > far) {
                const swap = near;
                near = far;
                far = swap;
            }
            t0 = Math.max(t0, near);
            t1 = Math.min(t1, far);
            if (t0 > t1)
                return undefined;
        }
        const radiusCenter = (profile.radiusBottom + profile.radiusTop) * 0.5;
        const radiusSlope = (profile.radiusTop - profile.radiusBottom) / (profile.halfHeight * 2);
        const atStart = segmentEngineShellAt(sx, sy, sz, dx, dy, dz, t0, radiusCenter, radiusSlope, profile.halfHeight, localPadding);
        if (t0 <= 1e-6 && atStart)
            return undefined;
        if (atStart)
            return t0;
        if (segmentEngineShellAt(sx, sy, sz, dx, dy, dz, t1, radiusCenter, radiusSlope, profile.halfHeight, localPadding))
            return t1;
        const innerHit = segmentEngineShellRoot(sx, sy, sz, dx, dy, dz, radiusCenter, radiusSlope, profile.halfHeight, localPadding, -localPadding, t0, t1);
        const outerHit = segmentEngineShellRoot(sx, sy, sz, dx, dy, dz, radiusCenter, radiusSlope, profile.halfHeight, localPadding, localPadding, t0, t1);
        if (innerHit === undefined)
            return outerHit;
        if (outerHit === undefined)
            return innerHit;
        return Math.min(innerHit, outerHit);
    }
    // The roadmap tests nine parallel rays per edge. An empty swept corridor
    // clears all nine with one grid query. Near a possible hit the original
    // individual rays still decide, including at the edge of a drifting rock.
    emptyFlightCorridor(start, end, margin) {
        const globe = this.arenaLandscape?.globe;
        if (globe && segmentSphereHit(start,end,globe,globe.radius+margin) !== undefined) return false;
        if (this.lineBlocked !== FieldCollision.prototype.lineBlocked || this.activeDockObstacle() ||
            (!this.ignoreCover && this.coverSections?.length)) return false;
        this.ensureObstacleGrid();
        const grid = this.obstacleSegmentGrid, size = this.obstacleCellSize;
        const x0 = Math.floor((Math.min(start.x, end.x) - margin) / size), x1 = Math.floor((Math.max(start.x, end.x) + margin) / size);
        const y0 = Math.floor((Math.min(start.y, end.y) - margin) / size), y1 = Math.floor((Math.max(start.y, end.y) + margin) / size);
        const z0 = Math.floor((Math.min(start.z, end.z) - margin) / size), z1 = Math.floor((Math.max(start.z, end.z) + margin) / size);
        if (!((x1-x0+1)*(y1-y0+1)*(z1-z0+1) <= 48)) return false;
        const dx = end.x-start.x, dy = end.y-start.y, dz = end.z-start.z;
        const lengthSq = dx*dx + dy*dy + dz*dz;
        const stamp = ++this.obstacleQueryStamp;
        for (let x=x0; x<=x1; x++) for (let y=y0; y<=y1; y++) for (let z=z0; z<=z1; z++) {
            const bucket = grid.get(this.cellKey(x,y,z));
            if (!bucket) continue;
            for (const obstacle of bucket) {
                if (obstacle._queryStamp === stamp) continue;
                obstacle._queryStamp = stamp;
                if (!obstacle.meshVerts) return false;
                const ox = obstacle.x-start.x, oy = obstacle.y-start.y, oz = obstacle.z-start.z;
                const t = lengthSq ? Math.max(0, Math.min(1, (ox*dx+oy*dy+oz*dz)/lengthSq)) : 0;
                const reach = obstacle.losRadius + margin;
                if (!((ox-t*dx)**2 + (oy-t*dy)**2 + (oz-t*dz)**2 > reach*reach)) return false;
            }
        }
        return true;
    }
    lineBlocked(start, end, ignoreId, solidsOnly=false, steering=false) {
        if(this.driftBay && ignoreId!=='bay-carrier' && this.driftBay.blocks(start,end))return true;
        if(!solidsOnly && this.save?.player?.systemId==='sidereal' && dustBlocks(start,end))return true;
        return this.firstObstacleHitInfo(start, end, ignoreId, true, false, steering ? 'steering' : 'sight') !== undefined;
    }
    // The line-test entry point: returns the nearest obstacle hit's parameter
    // t along the segment (or undefined). Callers that need to know WHAT was
    // hit (projectile impact flavour) use firstObstacleHitInfo instead.
    firstObstacleHit(start, end, ignoreId) {
        return this.firstObstacleHitInfo(start, end, ignoreId)?.t;
    }
    firstObstacleHitInfo(start, end, ignoreId, anyHit = false, sweepCover = false, lineTest) {
        const visibilityOnly = Boolean(lineTest);
        const steering = lineTest === 'steering';
        // All grid and cover visits are synchronous. Lend the visitor to this
        // query only, so a nested segment gets its own inputs and result.
        const query = this.segmentQuery ?? createSegmentQuery(this);
        this.segmentQuery = undefined;
        query.start = start;
        query.end = end;
        query.ignoreId = ignoreId;
        query.anyHit = anyHit;
        query.sweepCover = sweepCover;
        query.visibilityOnly = visibilityOnly;
        const test = query.visit;
        const dock = this.activeDockObstacle();
        if (dock){
            test(dock);
            if (dock.id !== ignoreId && dock.stationCollider && !(anyHit && query.best !== undefined)) {
                const hit = segmentStationHit(start, end, dock.stationCollider, anyHit);
                if (hit !== undefined && (query.best === undefined || hit < query.best)) {
                    query.best = hit;
                    query.obstacle = dock;
                }
            }
            visitCover(this, test, steering, start, end, sweepCover);
        }else
            this.forEachObstacleAlongSegment(start, end, test, steering, sweepCover);
        let best = query.best, bestObstacle = query.obstacle;
        query.start = query.end = query.obstacle = query.best = query.ignoreId = undefined;
        this.segmentQuery = query;
        // Surface depots sit beyond the active pad, out in open space.
        if (!this.arena && (dock || !this.activeInstanceId) && this.renderer?.depotColliders instanceof Map) {
            for (const [id, surface] of this.renderer.depotColliders) {
                if (anyHit && best !== undefined) break;
                const port = LOCATIONS[id];
                if (id === ignoreId || port.systemId !== this.save.player.systemId) continue;
                const hit = segmentStationHit(start, end, surface, anyHit);
                if (hit !== undefined && (best === undefined || hit < best)) {
                    best = hit;
                    bestObstacle = port;
                }
            }
        }
        if (visibilityOnly) return best;
        return best === undefined ? undefined : { t: best, obstacle: bestObstacle };
    }
}
