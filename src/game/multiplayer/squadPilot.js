// Live control of one Squadron Run fighter on the host's GameSession.
//
// The flight object inherits the session, so the ordinary player code (weapon
// groups, locks, launchers, devices, collisions) runs unchanged against the
// pilot's own save, clocks and scratch vectors. World queries, spawns and damage
// go back to the real session under the ship's id. The ship stays the source of
// truth: each step reads it, flies it and writes it back.
import { Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { FieldCollision } from '../fieldCollision.js';
import { FlareSalvo, FLARE_LIFE, updateCountermeasures } from '../countermeasures.js';
import { clearTacticalDevices, updateTacticalDevices } from '../tacticalDevices.js';
import { combatTargetEligible } from '../combatTargeting.js';
import { spendEnergy } from '../combatResources.js';
import { driveStats } from '../weaponDamage.js';
import { createEnemyLoadout } from '../enemyLoadouts.js';
import { HULL_HARDPOINTS, loadoutFor } from '../outfitting.js';
import { getPdcDefenseChannel } from '../pdcFireControl.js';
import { npcShipScaleForVariant } from '../render.js';
import { addEmissionHeat, stepDriveHeat, stepEmissionHeat } from '../sensors.js';
import { shipVsObstacle } from '../shipCollision.js';
import { SHIP_MOUNT_ANCHORS } from '../shipMounts.js';
import { shipModel } from '../shipInstances.js';
import { getEffectiveShipStats } from '../shipStats.js';
import { updateAutomaticTurrets } from '../turrets.js';
import { WEAPONS, launcherMagazineEntries, normalizeLauncherMagazines, syncLauncherMissileTotal } from '../weapons.js';
import { WRECK_IMPACT } from '../wreckCover.js';
import { burstMine } from '../locations/minefield.js';
import { stepPilotFlight } from './pilotFlight.js';

const SHIELD_DELAY = 5.2;
const MAX_LAG_STEPS = 9;
const POSE_SAMPLES = MAX_LAG_STEPS + 1;
// A ship that moved further than this inside the lag window has jumped.
const POSE_LIMIT = 90;
const DEVICE_SERIALS = 1e6;
const VECTORS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6',
    'Collide', 'RadarPlayer', 'RadarPos', 'PlayerGunMuzzle'];
const QUATERNIONS = ['Q', 'Q2', 'PlayerOrientation'];
// Gun and launcher reports are heard in the world. Cockpit cues stay silent on
// the host, whose own instruments use the same sounds.
const WORLD_SOUNDS = new Set([...Object.values(WEAPONS).map(weapon => weapon.audioKey), 'missile', 'beam', 'pdc', 'flare-dispense']);
const WIRE_FIELDS = ['afterburning', 'turretRuntime', 'snaredUntil', 'disruptedUntil', 'disruptionRecoveryUntil', 'prevPosition', 'prevRotation'];

const position = new Vector3(), velocity = new Vector3(), offset = new Vector3(), rotation = new Quaternion();
const noop = () => {};
const copy = (to, from) => { for (let i = 0; i < from.length; i++) to[i] = from[i]; };

// The host draws a friendly beam in the pilot's colours, not in enemy red.
const friendlyBeams = new WeakMap();
function friendlyBeam(weapon) {
    if (weapon.kind !== 'beam' || weapon.tint) return weapon;
    let beam = friendlyBeams.get(weapon);
    if (!beam) friendlyBeams.set(weapon, beam = { ...weapon, tint: 0x7cffff });
    return beam;
}

// Guest pilots -------------------------------------------------------------

function fitCombat(ship, save, stats) {
    const p = save.player, fit = loadoutFor(p), combat = createEnemyLoadout(ship, 0, fit);
    combat.stats = stats;
    combat.resources = { ...stats };
    combat.crewBays = [];
    for (const [index, bay] of (fit.droneBays ?? []).entries()) {
        const unit = p.droneFleet?.unitsById[bay.unitIds[0]];
        if (bay.mode !== 'mining' && unit?.type === bay.mode && unit.hull > 0) combat.crewBays.push({ index, unit });
    }
    combat.droneTypes = combat.crewBays.map(bay => bay.unit.type);
    return combat;
}

export function createSquadPilot(session, ship, save) {
    const p = save.player, stats = getEffectiveShipStats(p);
    normalizeLauncherMagazines(p, { legacyMissiles: p.missiles });
    p.mode = 'combat';
    p.ammo ??= {};
    p.currentTargetId = undefined;
    p.dockedAt = undefined;
    for (const key of WIRE_FIELDS) delete p[key];

    const cap = (value, max) => Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : max;
    ship.hullId = shipModel(p.shipId);
    ship.combatFit = fitCombat(ship, save, stats);
    ship.maxHull = stats.hull;
    ship.maxShield = stats.shield;
    ship.hull = Math.max(1, cap(p.hull, stats.hull));
    ship.shield = cap(p.shield, stats.shield);
    ship.energy = cap(p.energy, stats.energyCapacity);
    ship.speed = stats.maxSpeed;
    ship.afterburnSpeed = stats.afterburnSpeed;
    ship.ammo = p.ammo;
    ship.targetId = undefined;

    // The shared stores must exist on the session before a flight inherits them.
    session.critShotCounts ??= {};
    getPdcDefenseChannel(session, ship.id);
    queueHits(session);
    const flights = session.squadFlights ??= new Map();
    for (const [id, flight] of flights) if (id === ship.id || !session.ships.includes(flight.ship)) flights.delete(id);
    session.squadSerial = (session.squadSerial ?? 0) + 1;
    const flight = createFlight(session, ship, save, stats);
    flights.set(ship.id, flight);
    flight.syncWeaponProjection();
    copy(p.position, ship.position);
    copy(p.rotation, ship.rotation);
    copy(p.velocity, ship.velocity);
    p.angularVelocity.fill(0);
    pushMagazines(flight);
    publish(flight);
    return { ship, save, flight };
}

function createFlight(session, ship, save, stats) {
    const p = save.player, flight = Object.create(session);
    const scale = npcShipScaleForVariant(ship.variant);
    const settings = { ...session.save.settings, easyMode: false, targetTracking: false, flightAssist: true, aimAssist: 'standard' };
    const effect = name => (...args) => session.renderer[name]?.(...args);
    const shotId = mountId => String(mountId).startsWith(ship.id) ? mountId : `${ship.id}:${mountId}`;
    for (const name of VECTORS) flight['tmp' + name] = new Vector3();
    for (const name of QUATERNIONS) flight['tmp' + name] = new Quaternion();

    Object.assign(flight, {
        ship, guestShipId: ship.id, deviceSerial: session.squadSerial * DEVICE_SERIALS,
        save: Object.create(session.save, { player: { value: p }, settings: { value: settings } }),
        // Pilot clocks and instruments. Every one needs its own entry, or the
        // inherited code would read and extend the host's.
        gunCooldown: 0, collisionMessageCooldown: 0, gunFairStart: 0, gunFairNext: 0, mountFireAt: {}, launcherReadyAt: {},
        groupFireAt: undefined, groupFireHull: undefined, firedGunSounds: [], scatterSeed: undefined, scatterRandom: undefined,
        rackLocks: new Map(), rackProgress: 0, rackReady: false, capitalSubtarget: undefined, fireControlTrack: undefined,
        precisionAim: { projectileTarget: undefined }, miningMissileHeld: false, lockOccludedUntil: undefined, guestLockFix: [0,0,0],
        lostTargetId: undefined, lostTargetWasHostile: false, targetReacquireAfter: 0, targetCycle: undefined, targetClipUntil: 0,
        monitorStatus: '', monitorStatusTone: undefined, monitorStatusUntil: 0, ownMonitorStatus: '', ownMonitorSummary: '',
        ownMonitorStatusUntil: 0, capacitorFeedbackAt: -Infinity, activeGroupEmpty: false, utilityActive: false, utilityReadout: '',
        lastPlayerGunMark: undefined, lastPlayerGunAt: undefined, lastPlayerGunRange: undefined, lastWingFire: undefined,
        flareSalvo: new FlareSalvo(), tacticalDevices: undefined, collisionShipQuat: new Quaternion(), collisionShipQuatInv: new Quaternion(),
        tmpCollisionContact: { x: 0, y: 0, z: 0, push: 0 }, capitalTargetPoint: new Vector3(), capitalTargetTuple: [],
        // Career state that a combat pilot never has.
        autopilot: false, afterburning: false, hyperdriveFx: 'none', hyperdriveWaypoint: undefined, playerDocking: undefined,
        galaxyJump: null, activeRace: null, raceBraking: false, storyGroup: undefined, tutorialFleet: undefined, flightCase: undefined,
        departureClearance: undefined, stationLandingBeaconId: undefined, stationLandingClearanceId: undefined, deathTimer: 0,
        haptics: undefined, ui: { pushEvent: noop, pushSensor: noop, showToast: noop },

        renderer: {
            get stationColliders() { return session.renderer.stationColliders; },
            get depotColliders() { return session.renderer.depotColliders; },
            setTarget: noop, setUtilityBeam: noop, spawnMuzzleFlash: effect('spawnMuzzleFlash'), spawnImpact: effect('spawnImpact'),
            spawnExplosion: effect('spawnExplosion'), spawnFlakBurst: effect('spawnFlakBurst'),
            showTurret(id, at, aim, size, kind, turn, side, pedestal, hullScale, axis, actor, index) {
                session.renderer.showTurret?.(id, at, aim, size, kind, turn, side, pedestal, hullScale, axis, ship, index);
            },
            showFlareSalvo: salvo => session.renderer.showFlareSalvo?.(salvo, ship),
        },
        audio: { play: sound, playCockpit: sound, playAtDirection: noop },
        playWorldSound: (...args) => session.playWorldSound(...args),
        noteDevice: note => session.squad?.noteDevice?.(ship.squadId, note),
        persistSave: () => true, persistWeaponConfiguration: () => true, handleTutorialEvent: noop, updateTurrets: noop,

        playerStats: () => driveStats(p, stats, session.save.world.time),
        playerHullScale: () => scale,
        playerHullExtents: () => session.npcHullExtents(ship),
        playerTracksShip: () => true,
        shipTracksPlayer: enemy => enemy.decoyed === undefined || enemy.decoyed !== flight.tacticalDevices?.decoySerial,
        addPlayerEmission(amount) { ship.emissionHeat = addEmissionHeat(ship.emissionHeat, amount); },
        mountedGunAnchor(player, index, orientation, at, out) {
            return out.fromArray(SHIP_MOUNT_ANCHORS[ship.hullId]?.guns?.[index] ?? [0, 0, -2.5]).multiplyScalar(scale).applyQuaternion(orientation).add(at);
        },

        spawnGunProjectile: (owner, weapon, start, direction, motion, targetId, mountId) =>
            session.spawnGunProjectile(ship.id, friendlyBeam(weapon), start, direction, motion, targetId, shotId(mountId)),
        fireBeam: (owner, weapon, start, direction, beamId) =>
            session.fireBeam(ship.id, friendlyBeam(weapon), start, direction, shotId(beamId)),
        fireMissile(guidedOnly) { return launch(flight, guidedOnly, scale); },
        damageShip: (target, amount, attackerId, ...rest) =>
            session.damageShip(target, amount, attackerId === 'player' ? ship.id : attackerId, ...rest),
        damagePlayer(amount, source, feedback, weapon, at, origin, attackerId) {
            const combat = source === 'blast damage';
            session.damageShip(ship, amount, attackerId ?? 'environment', at, weapon, origin, combat);
            pullVitals(flight);
        },
        // Called by the session for each hit on this ship: the pilot's shield
        // delay, and a boost that ends under fire like the host's own.
        struck(amount, weapon) {
            if (!(amount > 0) || session.save.world.time - flight.steppedAt > .05) return;
            if (weapon !== WRECK_IMPACT) ship.shieldDelay = SHIELD_DELAY;
            flight.addPlayerEmission(Math.min(180, 22 + amount * 3.2));
            const limit = flight.playerStats().maxSpeed * 1.05, speed = Math.hypot(...ship.velocity);
            if (!flight.stepping && speed > limit) for (let i = 0; i < 3; i++) ship.velocity[i] *= limit / speed;
        },
        // Charges, a flying decoy and burning flares outlive a lost connection.
        tickDevices(dt) {
            if (!session.ships.includes(ship)) { session.squadFlights.delete(ship.id); return; }
            pull(flight);
            if (ship.poweredDown) stand(flight);
            if (ship.hull > 0 && !ship.poweredDown) updateCountermeasures(flight, dt);
            else if (flight.flareSalvo.age < FLARE_LIFE) flight.flareSalvo.advance(dt);
            updateTacticalDevices(flight, dt);
        },
    });
    // Obstacle queries stamp the shared grid, so they always run on the session.
    for (const name of Object.getOwnPropertyNames(FieldCollision.prototype))
        if (name !== 'constructor') flight[name] = (...args) => session[name](...args);
    const contact = flight.tmpCollisionContact;
    flight.forEachHullObstacle = (at, margin, reach, callback) => session.forEachHullObstacle(at, margin, reach, obstacle => {
        if (obstacle.shape !== 'mine') return callback(obstacle);
        if (shipVsObstacle(at, flight.collisionShipQuat, ship.variant, scale, obstacle, contact)) burstMine(session, obstacle, 'collision');
    });
    // Counters are shared: a private copy would hand out the same id twice.
    for (const name of ['projectileCounter', 'entityCounter'])
        Object.defineProperty(flight, name, { get: () => session[name], set: value => { session[name] = value; } });

    // Turrets see the host as a friendly hull in the line of fire.
    flight.turrets = {
        session: Object.create(flight, { save: { value: session.save } }),
        control: { target: undefined },
        actor: Object.create(ship, {
            shipId: { value: p.shipId }, outfitting: { get: () => p.outfitting }, turretsHeld: { get: () => p.turretsHeld },
            energy: { get: () => p.energy, set: value => { p.energy = value; } },
            turretRuntime: { value: [], writable: true }, turretClocks: { value: undefined },
        }),
    };
    flight.controls = { pitch: 0, yaw: 0, roll: 0, throttleDelta: 0, throttleSet: undefined, afterburner: false, flightAssist: true };
    flight.edges = {};
    flight.steppedAt = -Infinity;
    flight.publishedTarget = undefined;
    flight.energyAt = ship.energy;
    return flight;

    function sound(id, level = .7) {
        if (WORLD_SOUNDS.has(id)) session.playWorldSound(id, Math.min(.6, level), ...ship.position);
    }
}

// Ship and pilot record ----------------------------------------------------

function pullVitals(flight) {
    const { ship } = flight, p = flight.save.player;
    p.hull = ship.hull;
    p.shield = ship.shield;
}

function pull(flight) {
    const { ship } = flight, p = flight.save.player, weather = flight.deckWeather;
    copy(p.position, ship.position);
    copy(p.velocity, ship.velocity);
    copy(p.rotation, ship.rotation);
    const spin = ship.flightAngularVelocity;
    if (spin) spin.toArray(p.angularVelocity);
    pullVitals(flight);
    p.energy = flight.energyAt = ship.energy;
    p.snaredUntil = ship.snaredUntil;
    p.disruptedUntil = ship.disruptedUntil;
    p.disruptionRecoveryUntil = ship.disruptionRecoveryUntil;
    if (weather) weather.blackouts.set(p, weather.blackouts.get(ship) ?? 0);
}

// The stand-in pilot fires the same guns and racks while the seat is empty.
function pullWeapons(flight) {
    const { ship } = flight, p = flight.save.player, fit = ship.combatFit, spec = HULL_HARDPOINTS[ship.hullId];
    for (const [i, gun] of fit.gunIndices.entries()) {
        const id = spec.guns[gun].id;
        if (fit.fireAt[i] > (flight.mountFireAt[id] ?? 0)) flight.mountFireAt[id] = fit.fireAt[i];
    }
    for (const rack of fit.racks ?? []) {
        const magazine = p.launcherMagazines[spec.launchers[rack.index].id];
        if (magazine) magazine.rounds = rack.missiles;
    }
    syncLauncherMissileTotal(p);
}

function pushMagazines(flight) {
    const { ship } = flight, p = flight.save.player, fit = ship.combatFit, spec = HULL_HARDPOINTS[ship.hullId];
    for (const [i, gun] of fit.gunIndices.entries()) fit.fireAt[i] = flight.mountFireAt[spec.guns[gun].id] ?? 0;
    for (const rack of fit.racks ?? []) rack.missiles = p.launcherMagazines[spec.launchers[rack.index].id]?.rounds ?? 0;
    fit.missiles = p.missiles;
}

function pushPose(flight) {
    const { ship } = flight, p = flight.save.player;
    copy(ship.position, p.position);
    copy(ship.velocity, p.velocity);
    copy(ship.rotation, p.rotation);
    (ship.flightAngularVelocity ??= new Vector3()).fromArray(p.angularVelocity);
}

// Refunds land on the ship while the guns fire. Charge only what was drawn, and
// through spendEnergy, so the full-capacitor shield bonus sees every draw.
function settleEnergy(flight) {
    const { ship } = flight, p = flight.save.player, drawn = flight.energyAt - p.energy;
    if (drawn > 0) spendEnergy(ship, Math.min(drawn, ship.energy));
    else ship.energy = Math.min(ship.combatFit.stats.energyCapacity, ship.energy - drawn);
    p.energy = flight.energyAt = ship.energy;
}

function publish(flight) {
    const { ship } = flight, p = flight.save.player, id = p.currentTargetId;
    ship.targetId = flight.publishedTarget = id;
    ship.targetPart = id && flight.capitalSubtarget?.id === id ? flight.capitalSubtarget.index : undefined;
    ship.rackProgress = flight.rackProgress;
    ship.throttle = p.throttle;
    ship.burning = flight.afterburning;
    copy(ship.angularVelocity ??= [0, 0, 0], p.angularVelocity);
    ship.weaponId = p.weaponId;
    ship.fireGroup = flight.activeFireGroup();
    ship.launcherMountId = p.activeLauncherMountId;
    ship.missiles = p.missiles;
}

// A knock-out can land in the middle of the pilot's own step. The session has
// already switched the ship off, so drop the instruments with it. A rescued
// pilot starts without a lock.
function stand(flight) {
    const { ship } = flight, p = flight.save.player;
    p.currentTargetId = ship.targetId = flight.publishedTarget = undefined;
    ship.targetPart = flight.capitalSubtarget = undefined;
    ship.rackProgress = flight.rackProgress = 0;
    flight.rackReady = false;
    ship.burning = flight.afterburning = p.afterburning = false;
    ship.throttle = p.throttle = 0;
    ship.energy = p.energy = flight.energyAt = 0;
    flight.rackLocks.clear();
}

// Targets ------------------------------------------------------------------

const shipById = (session, id) => id === undefined ? undefined : session.ships.find(ship => ship.id === id);
const enemy = ship => Boolean(ship && (ship.hostile || ship.arenaRunEnemy));

// The occlusion clock lives on the target and belongs to the host's lock. Lend
// the pilot's own clock to the shared lock code and put the host's back.
function withLock(flight, target, action) {
    if (!target) return action();
    const host = target.playerLockOccludedUntil;
    target.playerLockOccludedUntil = flight.lockOccludedUntil;
    try { return action(); } finally {
        flight.lockOccludedUntil = target.playerLockOccludedUntil;
        target.playerLockOccludedUntil = host;
    }
}

function selectTarget(flight, id) {
    const p = flight.save.player;
    if (id === null) { flight.clearTarget(); return; }
    if (id === p.currentTargetId || id === flight.ship.id) return;
    const ship = shipById(flight, id);
    if (ship) {
        if (ship.hull <= 0 || ship.jumpPursuit) return;
        const range = flight.lockTrackedRange(ship);
        if (offset.fromArray(ship.position).distanceToSquared(position.fromArray(p.position)) > range * range) return;
        flight.lockOccludedUntil = undefined;
        withLock(flight, ship, () => flight.applyTarget({ kind: 'ship', id, position: ship.position, name: ship.name }));
        return;
    }
    const unit = flight.targetableRepairDrone(id);
    if (unit) flight.applyTarget(flight.droneContact(unit));
}

// Launchers ----------------------------------------------------------------

function launch(flight, guidedOnly, scale) {
    const { ship } = flight, p = flight.save.player, session = Object.getPrototypeOf(flight);
    const target = shipById(session, p.currentTargetId);
    const charge = p.launcherMagazines[p.activeLauncherMountId]?.launcherId === 'prox';
    if (target && !enemy(target) && !charge) {
        // Never arm a guided round against the pilot's own side.
        flight.audio.playCockpit('rackDenied');
        return;
    }
    const first = session.projectiles.length;
    withLock(flight, target, () => flight.fireMountedMissiles(guidedOnly));
    if (session.projectiles.length === first) return;
    rotation.fromArray(p.rotation);
    const anchors = SHIP_MOUNT_ANCHORS[ship.hullId]?.launchers, mounts = HULL_HARDPOINTS[ship.hullId].launchers;
    for (let i = first; i < session.projectiles.length; i++) {
        const round = session.projectiles[i], anchor = anchors?.[mounts.findIndex(mount => mount.id === round.mountId)] ?? [0, -.6, -1.8];
        round.ownerId = ship.id;
        round.faction = ship.faction;
        // The visible hull is larger than the pilot's cockpit scale.
        session.projStore.getPos(round.slot, position).add(offset.fromArray(anchor).multiplyScalar(scale - 1).applyQuaternion(rotation));
        session.projStore.setPosV(round.slot, position);
        session.projStore.snapshot(round.slot);
    }
}

// Lag compensation ---------------------------------------------------------

// Poses of every opponent at the start of the last steps, shared by all pilots.
const histories = new WeakMap();

function recordPoses(session, dt) {
    const now = session.save.world.time;
    let history = histories.get(session);
    if (!history) histories.set(session, history = { at: -Infinity, serial: 0, tracks: new WeakMap() });
    if (history.at === now) return history;
    history.serial += now - history.at > 1.5 * dt ? 2 : 1;
    history.at = now;
    for (const ship of session.ships) {
        if (!enemy(ship) || ship.hull <= 0 || ship.jumpPursuit) continue;
        let track = history.tracks.get(ship);
        if (!track) history.tracks.set(ship, track = { serial: 0, count: 0, head: -1, poses: Array.from({ length: POSE_SAMPLES }, () => new Float64Array(10)), now: new Float64Array(10) });
        if (track.serial !== history.serial - 1) track.count = 0;
        track.serial = history.serial;
        track.head = (track.head + 1) % POSE_SAMPLES;
        track.count = Math.min(POSE_SAMPLES, track.count + 1);
        const pose = track.poses[track.head];
        pose.set(ship.prevPosition ?? ship.position, 0);
        pose.set(ship.prevRotation ?? ship.rotation, 3);
        pose.set(ship.velocity, 7);
    }
    return history;
}

function writePose(ship, pose) {
    for (let i = 0; i < 3; i++) { ship.position[i] = pose[i]; ship.velocity[i] = pose[i + 7]; }
    for (let i = 0; i < 4; i++) ship.rotation[i] = pose[i + 3];
}

function rewindable(session, history) {
    const list = [];
    for (const ship of session.ships) {
        const track = history.tracks.get(ship);
        if (!track || track.serial !== history.serial || ship.hull <= 0) continue;
        track.now.set(ship.position, 0);
        track.now.set(ship.rotation, 3);
        track.now.set(ship.velocity, 7);
        const oldest = track.poses[(track.head - track.count + 1 + POSE_SAMPLES) % POSE_SAMPLES];
        if (Math.hypot(oldest[0] - track.now[0], oldest[1] - track.now[1], oldest[2] - track.now[2]) < POSE_LIMIT) list.push({ ship, track });
    }
    return list;
}

function poseShips(list, stepsAgo) {
    for (const { ship, track } of list) {
        const back = Math.min(stepsAgo, track.count);
        writePose(ship, back ? track.poses[(track.head - back + 1 + POSE_SAMPLES) % POSE_SAMPLES] : track.now);
    }
}

// While ships stand in a recorded pose their hits wait here. One permanent hook:
// adding and deleting it per shot would slow every property of the session.
function queueHits(session) {
    if (Object.hasOwn(session, 'squadHits')) return;
    session.squadHits = undefined;
    const { damageShip } = session;
    session.damageShip = function (ship, amount, attackerId, at, weapon, origin, combat) {
        if (!session.squadHits) return damageShip.call(session, ship, amount, attackerId, at, weapon, origin, combat);
        session.squadHits.push({ ship, amount, attackerId, weapon, combat, at: at && hullLocal(ship, at), origin: origin && hullLocal(ship, origin) });
    };
}

const past = new Quaternion();
const hullLocal = (ship, at) => new Vector3(at.x ?? at[0], at.y ?? at[1], at.z ?? at[2])
    .sub(offset.fromArray(ship.position)).applyQuaternion(past.fromArray(ship.rotation).invert());
const hullWorld = (ship, local) => local.applyQuaternion(past.fromArray(ship.rotation)).add(offset.fromArray(ship.position));

// Fire into the scene the pilot saw, then bring the fresh rounds up to date
// against the same recorded poses. Hits land once the ships are back in place,
// so wrecks, loot and system damage use the present hull.
function fireWithLag(flight, session, actions, dt, steps) {
    const list = rewindable(session, recordPoses(session, dt)), hits = session.squadHits = [], first = session.projectiles.length;
    try {
        poseShips(list, steps);
        flight.updatePlayerWeapons(dt, actions);
        const shots = session.projectiles.slice(first);
        for (let step = steps - 1; shots.length && step >= 0; step--) {
            poseShips(list, step);
            session.advanceProjectiles(dt, shots);
        }
        for (const shot of shots) session.projStore.snapshot(shot.slot);
    } finally {
        poseShips(list, 0);
        session.squadHits = undefined;
    }
    for (const { ship, amount, attackerId, at, weapon, origin, combat } of hits)
        if (ship.hull > 0) session.damageShip(ship, amount, attackerId, at && hullWorld(ship, at).toArray(), weapon, origin && hullWorld(ship, origin), combat);
}

// One fixed step -----------------------------------------------------------

function fly(flight, actions, dt) {
    const p = flight.save.player, { controls } = flight;
    for (const key of ['pitch', 'yaw', 'roll', 'throttleDelta']) controls[key] = actions[key] ?? 0;
    controls.afterburner = Boolean(actions.afterburner);
    controls.flightAssist = flight.save.settings.flightAssist;
    stepPilotFlight(p, flight.playerStats(), controls, dt);
    flight.afterburning = p.afterburning;
    position.fromArray(p.position);
    velocity.fromArray(p.velocity);
    flight.resolvePlayerCollisions(position, velocity);
    if ([position.x, position.y, position.z, velocity.x, velocity.y, velocity.z].every(Number.isFinite)) {
        position.toArray(p.position);
        velocity.toArray(p.velocity);
    } else {
        copy(p.position, flight.ship.position);
        p.velocity.fill(0);
    }
}

export function stepSquadPilot(session, pilot, actions, dt) {
    const { ship, flight } = pilot, p = pilot.save.player, { settings } = flight.save, { edges } = flight;
    if (ship.hull <= 0 || ship.poweredDown) return;
    // A wing order without a target holds fire, and opponents pass over a ship
    // that holds fire. A pilot in the seat is always part of the fight.
    ship.holdFire = ship.pursuitHoldFire = false;
    recordPoses(session, dt);
    pull(flight);
    pullWeapons(flight);
    flight.steppedAt = session.save.world.time;
    flight.stepping = true;
    flight.gunCooldown -= dt;
    flight.collisionMessageCooldown -= dt;
    settings.flightAssist = actions.flightAssist !== false;
    settings.aimAssist = actions.aimAssist === 'enhanced' ? 'enhanced' : actions.aimAssist === false || actions.aimAssist === 'off' ? 'off' : 'standard';
    try {
        // A stand-in may have changed the lock since the last piloted step.
        if (ship.targetId !== flight.publishedTarget) selectTarget(flight, ship.targetId ?? null);
        if (actions.targetId !== undefined) selectTarget(flight, actions.targetId);
        edges.throttleSet = actions.throttleSet;
        edges.capitalSubtarget = actions.subTarget;
        edges.weaponSelect = actions.weaponSelect;
        edges.weaponCycle = actions.weaponCycle;
        edges.launcherCycle = actions.launcherCycle;
        edges.missile = actions.missile;
        edges.device = actions.device;
        edges.dropCharge = actions.proximity;
        const shield = p.shield;
        flight.handleActions(edges);
        if (p.shield > shield) ship.shield = Math.min(ship.maxShield, ship.shield + p.shield - shield);

        fly(flight, actions, dt);
        pushPose(flight);
        settleEnergy(flight);
        ship.emissionHeat = stepEmissionHeat(ship.emissionHeat ?? 0, dt);
        ship.driveHeat = stepDriveHeat(ship.driveHeat, Math.hypot(...p.velocity) / Math.max(1, ship.speed), flight.afterburning, dt);
        if (ship.hull <= 0 || ship.poweredDown) return;

        const locked = shipById(session, p.currentTargetId ?? flight.lostTargetId);
        withLock(flight, locked, () => {
            flight.updatePlayerRackLocks(dt);
            flight.maintainTargetLock();
            flight.updateFireControl();
        });
        const target = shipById(session, p.currentTargetId), hostile = flight.lockOccludedUntil===undefined && enemy(target) && combatTargetEligible(target);
        flight.precisionAim.projectileTarget = hostile && settings.aimAssist === 'enhanced' ? target.id : undefined;
        const lag = actions.fire && flight.gunCooldown <= 0 ? Math.min(MAX_LAG_STEPS, Math.round((actions.lagSeconds || 0) / dt)) : 0;
        if (lag > 0) fireWithLag(flight, session, actions, dt, lag);
        else flight.updatePlayerWeapons(dt, actions);
        const { turrets } = flight;
        turrets.control.target = hostile && target.hull > 0 ? target : undefined;
        updateAutomaticTurrets(turrets.session, turrets.actor, ship.id, dt, turrets.control);
        settleEnergy(flight);
    } finally {
        flight.stepping = false;
        pushMagazines(flight);
        if (ship.poweredDown) stand(flight);
        else publish(flight);
    }
}

// Bring the pilot's record up to date for reports and the next round. Only
// plain data stays on it.
export function syncSquadPilot(pilot) {
    const { flight, save } = pilot, p = save.player;
    pull(flight);
    pullWeapons(flight);
    for (const key of WIRE_FIELDS) delete p[key];
    return p;
}

// Between rounds: take the ship's devices out of the field and forget it.
export function releaseSquadPilot(session, pilot) {
    clearTacticalDevices(pilot.flight);
    if (session.squadFlights?.get(pilot.ship.id) === pilot.flight) session.squadFlights.delete(pilot.ship.id);
}
