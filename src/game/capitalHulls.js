import * as THREE from '../../vendor/three.module.min.js';
import { FRIGATE_MOUNTS } from './frigateMounts.js';
import { CRUISER_MOUNTS } from './cruiserModelData.js';
import { TRAFFIC_HULLS } from './corvetteMounts.js';
import { t } from './i18n.js';

export const FRIGATE_EXTENTS = [37.46, 44.92, 112.9];

// Place the sightline on the visible assembly, clear of its mounting surface.
// Frigate sockets are normalized to hull extents. Other hulls use flight units.
function markerLift(mount, frigate, radius) {
    if (mount.kind === 'engine' && mount.halfLength) return mount.halfLength;
    if (typeof mount.size === 'number') return mount.size * .75;
    if (mount.visualScale) return mount.visualScale;
    if (frigate && (mount.kind === 'generator' || mount.kind === 'torpedo')) return (mount.hitOffset ?? 3) + 1;
    if (frigate && mount.size) return radius * .65;
    return .12;
}

function define(sockets, readout, extents) {
    const counts = {};
    const mounts = sockets.map((socket, index) => {
        const { kind } = socket;
        const serial = counts[kind] = (counts[kind] ?? 0) + 1;
        const hull = socket.hull ?? (kind === 'battery' ? 100 : 65);
        const radius = socket.radius ?? (kind === 'battery' ? 6.2 : 4);
        const labelKey = socket.label === 'MAIN BATTERY' || socket.label === 'PDC'
            ? kind.toUpperCase() + ' ' + serial : socket.label;
        const normal = socket.normal ?? [0, 1, 2].map(a => a === (socket.axis ?? 2) ? socket.side ?? 1 : 0);
        const localPosition = socket.position.map((n, axis) => n * (extents?.[axis] ?? 1));
        const deckSystem = extents && (kind === 'generator' || kind === 'torpedo');
        const offset = socket.hitCenterOffset ?? (deckSystem ? [0, socket.side * (socket.hitOffset ?? 3), 0] : [0, 0, 0]);
        const hitCenter = localPosition.map((n, axis) => n + offset[axis]);
        const lift = socket.markerLift ?? markerLift(socket, extents, radius);
        const markerPosition = localPosition.map((n, axis) => n + normal[axis] * lift);
        // The Barrage's fire-control dish cycles first, then shields, then
        // engines (owner): socket order in corvetteMounts.js sets the cycle.
        const targetable = kind === 'dish' || kind === 'emitter' || kind === 'generator' || kind === 'engine' || kind === 'bay';
        const compact = kind === 'pod' ? 'POD ' + serial : kind === 'dish' ? 'FIRE CONTROL' : kind === 'emitter' ? 'ECM' : targetable ? (kind === 'generator' ? 'SHIELD ' : kind === 'bay' ? 'BAY ' : 'ENGINE ') + serial : undefined;
        return { ...socket, index, hull, radius, labelKey, compact, normal, localPosition, hitCenter, markerPosition, targetable };
    });
    const engines = mounts.filter(m => m.kind === 'engine');
    const weapons = mounts.filter(m => ['battery', 'pdc', 'laser', 'broadside'].includes(m.kind));
    // Bound the exposed sockets as well as the collision mesh. A rotating
    // broadside keeps its existing exact barrel test.
    let mountReach = 0;
    for (const m of mounts) {
        if (m.barrels) { mountReach = Infinity; break; }
        const reach = m.hitShape === 'cylinder' ? Math.hypot(m.hitRadius, m.hitHalfLength)
            : m.hitHalfExtents ? Math.hypot(...m.hitHalfExtents) : m.radius;
        mountReach = Math.max(mountReach, Math.hypot(...m.hitCenter) + reach);
    }
    return { mounts, engines, weapons, readout, mountReach };
}

export const CAPITAL_HULLS = {
    'concord-frigate': define(FRIGATE_MOUNTS, 'BATTERIES {guns}/4 · PDC {pdc}/4', FRIGATE_EXTENTS),
    'concord-cruiser': define(CRUISER_MOUNTS, 'BATTERIES {guns}/4 · PDC {pdc}/6'),
    ...Object.fromEntries(Object.entries(TRAFFIC_HULLS).map(([id,spec])=>[id,define(spec.mounts,spec.readout)])),
};

// Only the courier's aft starboard pod is a selectable mission target.
// Ordinary Njords keep their existing subsystem cycle.
export const COURIER_BAY = CAPITAL_HULLS.drover.mounts.find(m=>m.node==='pod_5');
export function courierBay(ship) {
    if(ship?.storyRole==='courier' && ship.capitalMountHull[COURIER_BAY.index]>0)return COURIER_BAY;
}
export function selectableMount(ship,mount) {
    return mount?.targetable || (mount===COURIER_BAY && !!courierBay(ship));
}

// Earlier Heimdall checkpoints stored one dorsal laser in slot five.
export function restoreHeimdallLasers(ship) {
    if (ship.variant !== 'siege') return;
    if (ship.capitalMountHull?.length === 6) ship.capitalMountHull.push(ship.capitalMountHull[5]);
    const turrets = ship.combatFit?.turrets;
    if (turrets?.length === 6) turrets.push(turrets[5]);
}

const scaledHulls = new WeakMap();
const classDefaults = { frigate: CAPITAL_HULLS['concord-frigate'], cruiser: CAPITAL_HULLS['concord-cruiser'] };
export function capitalHull(ship) {
    // Some older frigate and cruiser fixtures have only the class identifier.
    const base=CAPITAL_HULLS[ship.variant] ?? classDefaults[ship.capitalClass];
    const factor=ship.squadArmour;
    if(!base || !factor || factor===1)return base;
    // The squad multiplier affects damage, repair ceilings and target readouts.
    // Authored mount geometry and the solo hull must remain immutable.
    let scaled=scaledHulls.get(base);
    if(!scaled)scaledHulls.set(base,scaled=new Map());
    if(!scaled.has(factor)){
        const mounts=base.mounts.map(m=>({...m,hull:m.hull*factor}));
        scaled.set(factor,{...base,mounts,engines:base.engines.map(m=>mounts[m.index]),weapons:base.weapons.map(m=>mounts[m.index])});
    }
    return scaled.get(factor);
}

const rotation = new THREE.Quaternion(), origin = new THREE.Vector3();
export function capitalMountPosition(ship, index, out) {
    return out.fromArray(capitalHull(ship).mounts[index].localPosition)
        .applyQuaternion(rotation.fromArray(ship.rotation)).add(origin.fromArray(ship.position));
}

export function capitalReadout(ship) {
    const hull = capitalHull(ship), counts = { guns: 0, pdc: 0, turrets: 0, pods: 0, stacks: 0, bays: 0, racks: 0 };
    for (const m of hull.mounts) {
        if (ship.capitalMountHull[m.index] <= 0) continue;
        if (m.kind === 'battery' || m.kind === 'broadside') counts.guns++;
        if (m.kind === 'pdc') counts.pdc++;
        if (m.kind === 'pdc' || m.kind === 'laser') counts.turrets++;
        if (m.kind === 'stack') counts.stacks++;
        if (m.kind === 'bay') counts.bays++;
        if (m.kind === 'pod') counts.pods++;
        if (m.kind === 'rack') counts.racks++;
    }
    return t(hull.readout, counts);
}
