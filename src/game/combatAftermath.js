// What the survivors do once an ordinary fight is over. Each pilot takes a
// breath, then does the first thing on a short list that makes sense from the
// cockpit: get a failing ship out, pick up a friend's pod, look over a wreck,
// close up on the leader. After that the pilot's own task carries on.
//
// The layer sits below combat, search and every order (shipAI.js calls it only
// when a pilot has no target), flies through the normal travel controller and
// never edits a task or a destination. Scripted actors never enter it. Pilots
// act on what they can see. The player's bounty, pod and salvage stay theirs.
import {Vector3, Quaternion} from 'three';
import {hashString} from './random.js';
import {LOCATIONS} from './data.js';
import {independentFlight} from './pilotLog.js';
import {sightBlocked} from './locations/thunderheadWeather.js';
import {escapePodExpired} from './careerEjection.js';
import {rememberPilot} from './careerMemory.js';
import {pickupReady} from './pickupLaunch.js';

const MEMORY = 45;        // seconds a finished fight still counts
const SIGHT = 900;        // how far a pilot spots a pod or a wreck
const TOTAL = 75, BACKUP_TOTAL = 40;
const FRESH = 120;        // age in seconds of a wreck worth a look
const POD_TIME = 30, LOOK_TIME = 34, REGROUP_TIME = 26;
const REEL = 12;
const BEAM = 0x74d5c4;

// Jobs, stories, convoys, fleets and services keep their own endings.
const SCRIPTED = ['missionId', 'encounterId', 'nestId', 'fleetId', 'storyRole', 'storyPersonId', 'storyWing', 'storyDocking',
    'crewPilot', 'returningCaptain', 'regularShip', 'rival', 'rivalDeparted', 'capitalClass', 'capitalSpawnKey', 'frigateEncounterId',
    'launchOwner', 'carrierLaunch', 'distressActor', 'distressEventId', 'distressEscort', 'explorationGroup', 'relayPatrol',
    'silentPatrol', 'stalking', 'memoryHunter', 'schedule', 'stationDock', 'stationQueue', 'lighter', 'race', 'jumpPursuit',
    'escortRun', 'convoyEscape', 'escortWarrant', 'tutorialCompanion', 'tutorialEnemy', 'tutorialEncounter', 'tutorialPatrol',
    'surveyFlyby', 'unmarked', 'mug', 'pendingMug', 'pendingMugLeaderId', 'arrest', 'arrestedBy', 'inspection', 'search', 'squadId',
    'derelict', 'poweredDown', 'surrendered', 'captured', 'fleeing', 'standingDown', 'breakOffAt'];
const GRADE = {novice: 0, veteran: 1, ace: 2};
const BREAKING_POINT = {timid: .5, steady: .35, flamboyant: .3, aggressive: .2};

const here = new Vector3(), goal = new Vector3(), away = new Vector3(), other = new Vector3(), side = new Vector3(),
    beamFrom = new Vector3(), beamTo = new Vector3(), pull = new Vector3(), turn = new Quaternion();

const civil = ship => ship.role === 'trader' || ship.role === 'miner';
const distanceSq = (a, b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
const lastFight = ship => Math.max(ship.lastCombatShotAt ?? -Infinity, (ship.combatThreatUntil ?? -Infinity) - 2);
const working = (ship, now) => ship.aftermath?.phase && now - ship.aftermath.tickAt < 1;
const place = (thing, out) => thing.position.isVector3 ? out.copy(thing.position) : out.fromArray(thing.position);
const reach = (session, ship) => {
    const half = session.npcHullExtents(ship);
    return Math.max(half[0], half[1], half[2]);
};

function quiet(session) {
    const {player} = session.save;
    return !(session.arena || session.squad || session.activeRace || player.raceReturn || session.waveOwner || session.liveFleet
        || session.storyGroup?.length || !independentFlight(session.save));
}
function free(session, ship) {
    if (!ship.pilot || !(ship.hull > 0)) return false;
    for (const key of SCRIPTED) if (ship[key]) return false;
    return !session.hyperdriveInterceptIds?.has(ship.id) && Boolean(session.npcFlightStats(ship));
}
const sees = (session, ship, point, range = SIGHT) => here.fromArray(ship.position).distanceToSquared(point) < range * range
    && !sightBlocked(session, here, point, ship.id);

// One pilot per job. A claim lapses with the pilot who made it.
function claimant(session, id) {
    const holder = session.aftermathClaims?.get(id);
    if (holder && holder.hull > 0 && holder.aftermath?.goalId === id && working(holder, session.save.world.time)) return holder;
    session.aftermathClaims?.delete(id);
}
function claim(session, ship, plan, id) {
    plan.goalId = id;
    (session.aftermathClaims ??= new Map()).set(id, ship);
}
function release(session, ship, plan) {
    if (session.aftermathClaims?.get(plan.goalId) === ship) session.aftermathClaims.delete(plan.goalId);
    plan.goalId = plan.pod = plan.wreck = plan.lead = undefined;
}

// The pilot always has first refusal: a lock, a close pass or a clear run at
// the thing is enough for everybody else to hold off.
function playersOwn(session, id, point) {
    const player = session.save.player;
    if (player.currentTargetId === id) return true;
    if (player.dockedAt || !(player.hull > 0)) return false;
    pull.copy(point).sub(other.fromArray(player.position));
    const distance = pull.length();
    if (distance < 160) return true;
    const speed = other.fromArray(player.velocity).length();
    return distance < 700 && speed > 15 && other.dot(pull) > .94 * speed * distance;
}

function wouldCollect(ship, pod) {
    if (pod.source !== 'escapePod' || !(pod.life > 0) || !pod.faction || pod.tutorialLoot || pod.distressEventId
        || pod.bonus > 0 && pod.playerClaim) return false;
    // Comrades, and for lawful pilots any innocent crew.
    return pod.faction === ship.faction || ship.faction !== 'pirates' && pod.faction !== 'pirates';
}

// Leave the pod to a fit comrade who is plainly nearer and still deciding.
function nearerMate(session, ship, point, distance) {
    for (const mate of session.ships) {
        if (mate === ship || mate.faction !== ship.faction || mate.aftermath?.phase !== 'settle'
            || !working(mate, session.save.world.time) || failing(mate)) continue;
        if (Math.sqrt(other.fromArray(mate.position).distanceToSquared(point)) < distance * .6) return true;
    }
    return false;
}

function failing(ship) {
    const limit = BREAKING_POINT[ship.pilot.temperament] ?? BREAKING_POINT.steady;
    return ship.crippled || ship.gunsDamaged || ship.hull < ship.maxHull * limit;
}

function begin(session, ship, plan, phase, seconds) {
    const now = session.save.world.time;
    plan.phase = phase;
    plan.step = 0;
    plan.until = Math.min(now + seconds, Math.max(now + 2, plan.deadline));
    plan.heldFor = 0;
    return true;
}

function choosePod(session, ship, plan) {
    let best, bestDistance = SIGHT, pending = false;
    for (const pod of session.pickups) {
        if (!wouldCollect(ship, pod) || pod.id === plan.skipId || claimant(session, pod.id)) continue;
        session.pickupStore.getPos(pod.slot, goal);
        const distance = here.fromArray(ship.position).distanceTo(goal);
        if (distance >= bestDistance || !sees(session, ship, goal)) continue;
        if (!pickupReady(pod) || nearerMate(session, ship, goal, distance)) { pending = true; continue; }
        if (playersOwn(session, pod.id, goal)) continue;
        best = pod;
        bestDistance = distance;
    }
    if (best) {
        plan.pod = best;
        plan.blocked = false;
        claim(session, ship, plan, best.id);
        return begin(session, ship, plan, 'rescue', POD_TIME);
    }
    return pending && begin(session, ship, plan, 'settle', 1);
}

function chooseWreck(session, ship, plan) {
    let best, bestDistance = SIGHT;
    const consider = (thing, id, age) => {
        if (!(age < FRESH) || claimant(session, id)) return;
        place(thing, goal);
        const distance = here.fromArray(ship.position).distanceTo(goal);
        if (distance >= bestDistance || playersOwn(session, id, goal)) return;
        // Solid sections block their own centre. Look for the near face.
        goal.lerp(here, Math.min(1, (thing.radius ?? 0) * 2.2 / Math.max(1, distance)));
        if (!sees(session, ship, goal)) return;
        best = thing;
        bestDistance = distance;
    };
    for (const hull of session.ships) if (hull.derelict && hull.hull > 0) consider(hull, hull.id, hull.derelictAge);
    if (!best) for (const body of session.coverSections ?? []) consider(body, body.id, body.age);
    if (!best) return false;
    plan.looked = true;
    plan.wreck = best;
    claim(session, ship, plan, best.id);
    // Stand off on the near side first, then drift round to the flank.
    away.fromArray(ship.position).sub(place(best, goal));
    if (away.lengthSq() < 1) away.set(0, 0, 1);
    away.normalize().toArray(plan.bearing);
    side.set(0, 1, 0).cross(away);
    if (side.lengthSq() < .01) side.set(1, 0, 0);
    side.normalize().multiplyScalar(plan.roll < .5 ? 1 : -1).addScaledVector(away, .25).normalize().toArray(plan.flank);
    return begin(session, ship, plan, 'inspect', LOOK_TIME);
}

function chooseFormation(session, ship, plan) {
    let lead = ship, mates = 0;
    const rank = actor => (GRADE[actor.pilot?.tier] ?? 0) * 2 + actor.hull / actor.maxHull;
    for (const mate of session.ships) {
        if (mate === ship || mate.faction !== ship.faction || civil(mate) || !(mate.hull > 0)
            || !working(mate, session.save.world.time) || mate.aftermath.phase === 'withdraw') continue;
        if (distanceSq(mate.position, ship.position) > 1400**2) continue;
        mates++;
        if (mate.aftermath.phase === 'regroup' && mate.aftermath.lead === mate) { lead = mate; break; }
        if (rank(mate) > rank(lead) || rank(mate) === rank(lead) && mate.id < lead.id) lead = mate;
    }
    if (!mates) return false;
    let taken = 0;
    for (const mate of session.ships) if (mate !== ship && mate.aftermath?.lead === lead && mate !== lead) taken++;
    plan.grouped = true;
    begin(session, ship, plan, 'regroup', lead === ship ? REGROUP_TIME * .6 : REGROUP_TIME);
    plan.lead = lead;
    plan.slot = (taken % 2 ? -1 : 1) * (1 + Math.floor(taken / 2));
    return true;
}

function chooseExit(session, ship, plan) {
    // Friendly pilots limp toward the nearest port. Others open the range.
    away.fromArray(ship.position).sub(other.fromArray(plan.site));
    if (ship.faction !== 'pirates') {
        let nearest = 9000;
        for (const id of session.currentDockLocationIds?.() ?? []) {
            goal.fromArray(LOCATIONS[id].position).sub(here.fromArray(ship.position));
            const distance = goal.length();
            if (distance < nearest && distance > 400) { nearest = distance; away.copy(goal); }
        }
    } else if (ship.hostile) away.fromArray(ship.position).sub(other.fromArray(session.save.player.position));
    if (away.lengthSq() < 1) away.set(0, 0, -1).applyQuaternion(turn.fromArray(ship.rotation));
    away.normalize().multiplyScalar(2400).add(here.fromArray(ship.position)).toArray(plan.point);
    return begin(session, ship, plan, 'withdraw', 24);
}

function decide(session, ship, plan) {
    release(session, ship, plan);
    const now = session.save.world.time;
    if (now >= plan.deadline) return false;
    if (civil(ship)) return !failing(ship) && !plan.pods && choosePod(session, ship, plan);
    if (!ship.backup && failing(ship)) return chooseExit(session, ship, plan);
    // Somebody nearby is still shooting. Stay loose and keep looking.
    for (const mate of session.ships) {
        if (mate !== ship && mate.hull > 0 && mate.faction === ship.faction && mate.targetId && now - lastFight(mate) < 4
            && distanceSq(mate.position, ship.position) < 1400**2) return begin(session, ship, plan, 'settle', 2);
    }
    if (failing(ship)) return false;
    if (plan.pods < 2 && choosePod(session, ship, plan)) return true;
    if (!plan.looked && ship.pilot.temperament !== 'timid' && chooseWreck(session, ship, plan)) return true;
    return !plan.grouped && chooseFormation(session, ship, plan);
}

function start(session, ship, fought) {
    const now = session.save.world.time, roll = hashString(`${ship.id}:${Math.floor(fought)}`) % 997 / 997;
    const plan = ship.aftermath ??= {point: [0,0,0], bearing: [0,0,0], flank: [0,0,0], site: [0,0,0], beam: 'rescue-' + ship.id};
    release(session, ship, plan);
    Object.assign(plan, {fought, roll, pods: 0, looked: false, grouped: false, skipId: undefined, formedAt: undefined, checkAt: 0, tickAt: now,
        deadline: now + (ship.backup ? BACKUP_TOTAL : TOTAL)});
    for (let i = 0; i < 3; i++) {
        plan.site[i] = ship.position[i];
        plan.point[i] = ship.position[i] + ship.velocity[i] * 3;
    }
    begin(session, ship, plan, 'settle', 2 + 2.5 * roll);
    return plan;
}

function finish(session, ship, plan) {
    release(session, ship, plan);
    plan.phase = undefined;
    return false;
}

// Fly to a point and stop there. Zero speed holds station with the nose on it.
const fly = (session, ship, dt, point, speed) => { session.updateTravelAI(ship, dt, point, speed); return true; };
const standOff = (session, ship, bearing, gap, out) => place(ship.aftermath.wreck, goal)
    .addScaledVector(away.fromArray(bearing), gap).toArray(out);

function rescue(session, ship, plan, dt, now) {
    const pod = plan.pod, store = session.pickupStore;
    if (!(pod.life > 0)) return false;
    // The crew inside can hear their ride coming.
    pod.life = Math.max(pod.life, 3);
    store.getPos(pod.slot, goal);
    if (plan.checking) {
        plan.blocked = playersOwn(session, pod.id, goal);
        // An approaching pilot gets the pod. Watch over it until they have it.
        if (plan.blocked) {
            plan.heldFor += .25;
            if (plan.heldFor > 10) { plan.skipId = pod.id; return false; }
        }
    }
    const half = session.npcHullExtents(ship), size = Math.max(half[0], half[1], half[2]);
    here.fromArray(ship.position);
    const distance = here.distanceTo(goal), stand = size + 26;
    if (plan.blocked) {
        plan.step = 0;
        goal.toArray(plan.point);
        return fly(session, ship, dt, plan.point, 0);
    }
    if (!plan.step) {
        const slow = Math.hypot(ship.velocity[0], ship.velocity[1], ship.velocity[2]) < 16;
        if (distance < stand + 24 && slow && !sightBlocked(session, here, goal, ship.id)) plan.step = 1;
        away.subVectors(here, goal).setLength(stand).add(goal).toArray(plan.point);
        return fly(session, ship, dt, distance < stand ? goal.toArray(plan.point) : plan.point, distance < stand ? 0 : ship.speed * .85);
    }
    // Alongside: draw the pod in on a tractor beam and take the pilot aboard.
    pull.subVectors(here, goal);
    const speed = Math.min(REEL, 3 + distance * .3);
    store.setVelV(pod.slot, pull.setLength(speed));
    beamFrom.set(0, -half[1] * .5, 0).applyQuaternion(turn.fromArray(ship.rotation)).add(here);
    session.renderer?.showCombatBeam?.(plan.beam, beamFrom, beamTo.copy(goal), BEAM);
    if (distance < Math.max(2.5, half[1] * .7 + 1)) {
        pod.life = 0;
        escapePodExpired(session, pod, true);
        plan.pods++;
        session.persistSave?.();
        return false;
    }
    goal.toArray(plan.point);
    fly(session, ship, dt, plan.point, 0);
    return true;
}

function inspect(session, ship, plan, dt, now) {
    const wreck = plan.wreck;
    if (wreck.retired || wreck.derelict && !(wreck.hull > 0)) return false;
    if (plan.checking && playersOwn(session, wreck.id, place(wreck, goal))) return false;
    const gap = reach(session, ship) + (wreck.radius ?? reach(session, wreck)) + 42;
    const watching = plan.step % 2 === 1;
    if (watching) {
        place(wreck, goal).toArray(plan.point);
        if (now >= plan.watchUntil) {
            if (plan.step === 3) return false;
            plan.step++;
        }
        return fly(session, ship, dt, plan.point, 0);
    }
    standOff(session, ship, plan.step ? plan.flank : plan.bearing, gap, plan.point);
    if (distanceSq(plan.point, ship.position) < 26**2) {
        plan.step++;
        plan.watchUntil = now + 2.5 + plan.roll * 2;
    }
    return fly(session, ship, dt, plan.point, ship.speed * (plan.step ? .3 : .6));
}

function regroup(session, ship, plan, dt, now) {
    const lead = plan.lead;
    if (lead === ship) {
        // Hold over the spot until the others have closed up.
        for (const mate of session.ships)
            if (mate !== ship && mate.aftermath?.lead === ship && mate.aftermath.formedAt < now - 3) return false;
        return fly(session, ship, dt, plan.site, ship.speed * .3);
    }
    if (!(lead.hull > 0) || lead.derelict || lead.targetId || lead.breakOffAt || lead.stationDock) return false;
    goal.set(plan.slot * 48, 8, 46 * Math.abs(plan.slot)).applyQuaternion(turn.fromArray(lead.rotation))
        .add(other.fromArray(lead.position)).toArray(plan.point);
    const gap = Math.sqrt(distanceSq(plan.point, ship.position));
    if (gap < 40) plan.formedAt ??= now;
    const pace = Math.hypot(lead.velocity[0], lead.velocity[1], lead.velocity[2]);
    return fly(session, ship, dt, plan.point, Math.min(ship.speed, pace + gap * .4));
}

function withdraw(session, ship, plan, dt, now) {
    // Fly clear before spooling. Everybody in view sees the ship go.
    if (now >= plan.until - 1 || distanceSq(ship.position, plan.site) > 700**2) {
        if (ship.faction === 'pirates' && ship.playerHullDamage >= ship.maxHull * .5) rememberPilot(session, ship, 'fled');
        ship.breakOffAt = now + 1.5;
        ship.holdFire = true;
    }
    return fly(session, ship, dt, plan.point, ship.speed);
}

const PHASES = {rescue, inspect, regroup, withdraw,
    settle: (session, ship, plan, dt) => fly(session, ship, dt, plan.point, ship.speed * .35)};

// Returns true when this layer flew the ship for the step.
export function flyAftermath(session, ship, dt) {
    const now = session.save.world.time;
    let plan = ship.aftermath;
    if (ship.breakOffAt && plan?.phase === 'withdraw') return fly(session, ship, dt, plan.point, ship.speed);
    if (plan?.phase && now - plan.tickAt > .5) finish(session, ship, plan); // a new fight came first
    if (!plan?.phase) {
        const fought = lastFight(ship);
        if (!(now - fought < MEMORY) || ship.combatThreatUntil > now || fought <= (plan?.fought ?? -Infinity)) return false;
        if (!free(session, ship) || !quiet(session)) return false;
        plan = start(session, ship, fought);
    }
    plan.tickAt = now;
    plan.checking = now >= plan.checkAt;
    if (plan.checking) {
        plan.checkAt = now + .25;
        if (!free(session, ship) || !quiet(session)) return finish(session, ship, plan);
    }
    // Reinforcements stay until the job in hand is done, then jump home.
    if (ship.backup && session.backupClearAt && (plan.phase === 'rescue' || plan.phase === 'inspect'))
        session.backupClearAt = Math.max(session.backupClearAt, now + 2);
    if (now < plan.until && PHASES[plan.phase](session, ship, plan, dt, now)) return true;
    if (plan.phase === 'withdraw') return true;
    if (plan.phase === 'rescue' && plan.pod?.life > 0) plan.skipId = plan.pod.id;
    if (!decide(session, ship, plan)) return finish(session, ship, plan);
    return fly(session, ship, dt, plan.point, 0);
}
