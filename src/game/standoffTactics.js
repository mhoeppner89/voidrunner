import * as THREE from '../../vendor/three.module.min.js';
import {combatTargetEligible,lessonOpponent} from './combatTargeting.js';
import {corridorClear} from './fieldRoadmap.js';
import {sightBlocked} from './locations/thunderheadWeather.js';
import {weaponRange} from './weapons.js';

// A pilot parked in a hangar or a torn hull can shoot everything that enters
// the opening. Trained fighters stop flying down that barrel. They find the
// lanes that lead out of it, work them from gun range and keep sliding across
// the opening, each on a bearing of their own.
//
// Everything follows from sightings: the lanes surround the last seen
// position, and the pilots leave once they look in and find nobody.
const STILL_SPEED = 12, MOVED = 30, STILL_TIME = 1.5;
const RADII = [390, 290, 200];
const BEARINGS = [];
for (let i = 0; i < 96; i++) {
    const y = 1 - (i + .5) / 48, ring = Math.sqrt(1 - y * y), angle = i * Math.PI * (3 - Math.sqrt(5));
    BEARINGS.push(new THREE.Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring));
}
const SCAN_PER_STEP = 6;
// More open than this is an ordinary dogfight around cover.
const CONFINED = .45;
const LEG = 5, SLIDE = 4, HIDDEN_LIMIT = 9;
// Sightings this close together describe the same hiding place.
const LAST_FIX = 60;

const position = new THREE.Vector3(), point = new THREE.Vector3(), radial = new THREE.Vector3();
const best = new THREE.Vector3(), other = new THREE.Vector3(), travel = new THREE.Vector3();
const still = new THREE.Vector3();

const eligible = (session, ship) => session.activeInstanceId && ship.hostile && ship.targetId === 'player' && ship.combatFit?.weapons?.length && ship.pilot?.tier !== 'novice'
    && !ship.capitalClass && !lessonOpponent(ship) && !ship.fleeing && !ship.race && combatTargetEligible(ship)
    && !session.arena?.observer;

// One record per session: only the pilot is besieged this way.
const surveyOf = session => session.standoffSurvey ??= {center: new THREE.Vector3(), radii: new Uint16Array(BEARINGS.length), cursor: 0, open: 0, since: 0, seenAt: -Infinity, askedAt: -Infinity, scannedAt: -1, field: undefined, confined: false};

function restart(survey, session, center, now) {
    survey.center.copy(center);
    survey.field = session.activeInstanceId;
    survey.since = now;
    survey.cursor = survey.open = 0;
    survey.confined = false;
}

// A few rays per step, whoever asks. True once every bearing is known.
function scan(survey, session, ship, now) {
    if (survey.cursor < BEARINGS.length && survey.scannedAt !== now) {
        survey.scannedAt = now;
        for (let n = 0; n < SCAN_PER_STEP && survey.cursor < BEARINGS.length; n++) {
            const i = survey.cursor++;
            let clear = 0;
            for (const radius of RADII) {
                point.copy(survey.center).addScaledVector(BEARINGS[i], radius);
                if (sightBlocked(session, point, survey.center, ship.id)) continue;
                clear = radius;
                break;
            }
            survey.radii[i] = clear;
            if (clear) survey.open++;
        }
    }
    return survey.cursor === BEARINGS.length;
}

// Share one survey of the opening between every pilot attacking it.
export function observeCamper(session, ship, plan, target, now) {
    if (!eligible(session, ship) || !plan.visible) return;
    const survey = surveyOf(session);
    const moving = plan.targetVelocity.lengthSq() > STILL_SPEED ** 2;
    if (moving || survey.field !== session.activeInstanceId || survey.center.distanceToSquared(target) > MOVED ** 2) {
        restart(survey, session, target, now);
        survey.seenAt = now;
        ship.standoff = undefined;
        return;
    }
    survey.seenAt = now;
    if (now - survey.since < STILL_TIME) return;
    survey.confined = scan(survey, session, ship, now) && survey.open > 0 && survey.open < BEARINGS.length * CONFINED;
    if (survey.confined && !ship.standoff) ship.standoff = {record: survey, post: new THREE.Vector3(), direction: new THREE.Vector3(), index: -1, until: 0, retryAt: 0, refused: new Uint8Array(BEARINGS.length)};
}

// A searcher that cannot see the last known spot flies to a place that looks
// into it, instead of at the wall in front of it. Returns nothing once the
// spot is in view: the ordinary approach takes over from there.
export function lookInPost(session, ship, now) {
    const {search} = ship;
    if (search.kind !== 'hostile' || search.squadTargetId || !session.activeInstanceId || !ship.combatFit || ship.capitalClass || lessonOpponent(ship)) return;
    position.fromArray(ship.position);
    other.fromArray(search.anchor);
    const look = search.look ??= {checkAt: 0, blocked: true, index: -1, post: undefined, moves: 0, refused: undefined, nearest: Infinity, improvedAt: now};
    if (now >= look.checkAt) {
        look.checkAt = now + .2;
        look.blocked = sightBlocked(session, position, other, ship.id);
    }
    if (!look.blocked || look.moves > 3) return look.post = undefined;
    const survey = surveyOf(session);
    if (survey.field !== session.activeInstanceId || survey.center.distanceToSquared(other) > LAST_FIX ** 2) {
        // The flight is working a different spot. Leave its survey alone.
        if (now - survey.seenAt < 1 || now - survey.askedAt < 1) return;
        restart(survey, session, other, now);
    }
    survey.askedAt = now;
    if (!scan(survey, session, ship, now) || !survey.open) return;
    if (look.post) {
        const distance = position.distanceTo(best.fromArray(look.post));
        if (distance < look.nearest - 1) { look.nearest = distance; look.improvedAt = now; }
        if (distance > 25 && now - look.improvedAt < 4) return look.post;
        look.refused[look.index] = 1;
    }
    look.post = undefined;
    look.refused ??= new Uint8Array(BEARINGS.length);
    let chosen = -1, detour = -1;
    for (let tries = 0; tries < 4; tries++) {
        let bestScore = Infinity;
        chosen = -1;
        for (let i = 0; i < BEARINGS.length; i++) {
            if (!survey.radii[i] || look.refused[i]) continue;
            point.copy(survey.center).addScaledVector(BEARINGS[i], survey.radii[i]);
            let score = point.distanceTo(position);
            for (const mate of session.ships) {
                const lane = mate !== ship && mate.hull > 0 && mate.search?.look;
                if (lane && lane.post && lane.index >= 0) score += Math.max(0, BEARINGS[lane.index].dot(BEARINGS[i]) - .7) * 600;
            }
            if (score < bestScore) { bestScore = score; chosen = i; }
        }
        if (chosen < 0) break;
        // Prefer a lane in plain reach to a nearer one behind the wreck.
        point.copy(survey.center).addScaledVector(BEARINGS[chosen], survey.radii[chosen]);
        if (!sightBlocked(session, position, point, ship.id)) break;
        if (detour < 0) detour = chosen;
        look.refused[chosen] = 2;
        chosen = -1;
    }
    for (let i = 0; i < BEARINGS.length; i++) if (look.refused[i] === 2) look.refused[i] = 0;
    if (chosen < 0) chosen = detour;
    if (chosen < 0) { look.moves = 9; return; }
    // The hull needs room at the post and at the head of the lane.
    best.copy(survey.center).addScaledVector(BEARINGS[chosen], survey.radii[chosen]);
    if (!corridorClear(session, best, point.copy(best).addScaledVector(BEARINGS[chosen], -60))) {
        look.refused[chosen] = 1;
        return;
    }
    look.index = chosen;
    look.moves++;
    look.nearest = Infinity;
    look.improvedAt = now;
    search.approachDeadline = Math.max(search.approachDeadline ?? 0, now + 12);
    return look.post = best.toArray();
}

function gunReach(ship) {
    let reach = 0;
    for (const weapon of ship.combatFit.weaponDefinitions ?? []) if (weapon) reach = Math.max(reach, weaponRange(weapon));
    return reach || ship.fireRange || 0;
}

// The next firing position: a clear lane at gun range, reached across the
// opening rather than through it, away from the pilots already working it.
function choosePost(session, ship, state, plan, now) {
    const {record} = state, reach = gunReach(ship) * .9;
    let bestScore = Infinity, chosen = -1;
    for (let tries = 0; tries < 3; tries++) {
        bestScore = Infinity;
        chosen = -1;
        for (let i = 0; i < BEARINGS.length; i++) {
            const radius = Math.min(record.radii[i], reach);
            if (!radius || i === state.index || state.refused[i]) continue;
            point.copy(record.center).addScaledVector(BEARINGS[i], radius);
            const distance = point.distanceTo(position);
            let score = distance / ship.speed + (distance < 70 ? 3 : 0) + (reach - radius) / 60;
            score += Math.max(0, plan.targetNose.dot(BEARINGS[i]) - .8) * 6;
            // Carry the present momentum into the next leg.
            if (distance > 1) score += 1.5 * (1 - point.sub(position).dot(travel) / (distance * Math.max(ship.speed, travel.length())));
            for (const mate of session.ships) {
                if (mate === ship || mate.hull <= 0 || mate.standoff?.record !== record || mate.standoff.index < 0 || now > mate.standoff.until + 1) continue;
                score += Math.max(0, BEARINGS[mate.standoff.index].dot(BEARINGS[i]) - .8) * 12;
            }
            if (score < bestScore) { bestScore = score; chosen = i; best.copy(point); }
        }
        if (chosen < 0) { state.refused.fill(0); return false; }
        if (corridorClear(session, position, best)) break;
        state.refused[chosen] = 1;
        chosen = -1;
    }
    if (chosen < 0) return false;
    state.index = chosen;
    state.refused.fill(0);
    state.post.copy(best);
    state.direction.copy(best).sub(position);
    state.until = now + Math.min(LEG + 3, state.direction.length() / ship.speed + 2);
    state.direction.normalize();
    return true;
}

// Fly the current leg. `slide` coasts with the guns on the target instead.
export function flyStandoff(session, ship, now) {
    const state = ship.standoff, plan = ship.combatPlan;
    if (!state) return;
    if (!state.record.confined || !eligible(session, ship)) { ship.standoff = undefined; return; }
    if (plan.recovery?.active || ship.fieldTactic?.kind) return;
    position.fromArray(ship.position);
    travel.fromArray(ship.velocity);
    // With the opening in view and clean momentum, coast and bring the guns
    // round. Power the next leg once the view, the range or the speed is gone.
    const speed = travel.length(), distance = position.distanceTo(state.record.center);
    const closing = travel.dot(point.subVectors(state.record.center, position)) / Math.max(1, distance);
    const coasting = plan.visible && speed > ship.speed * (state.slide ? .25 : .4) && distance < gunReach(ship)
        && distance - closing * 1.5 > 90 && !ship.fieldNav?.active && !(ship.fieldNav?.speedLimit <= speed);
    if (!coasting || now > (state.slideUntil ?? 0) + 1.2) state.slideUntil = coasting ? now + SLIDE : -Infinity;
    state.slide = coasting && now < state.slideUntil;
    radial.subVectors(state.post, position);
    const passed = radial.dot(state.direction) < Math.max(20, speed * .4);
    if (state.index < 0 || passed || now > state.until) {
        if (now >= state.retryAt && !choosePost(session, ship, state, plan, now)) { state.index = -1; state.retryAt = now + .4; }
        if (state.index < 0) {
            // No free leg. Keep working the opening on clean momentum, or back
            // out along this lane rather than fly on into the mouth of it.
            if (coasting) {
                state.slide = true;
                state.heading = radial.copy(travel).divideScalar(speed);
                state.post.copy(position).addScaledVector(radial, 120);
            } else if (plan.visible && distance < gunReach(ship) * .6) {
                state.heading = radial.subVectors(position, state.record.center).divideScalar(distance);
                state.post.copy(position).addScaledVector(radial, 120);
            } else return;
            return state;
        }
        radial.subVectors(state.post, position);
    }
    state.heading = radial.normalize();
    return state;
}

// Sliding past the edge of the opening breaks contact on purpose. Finish the
// leg from the last sighting. The guns stay cold until the sensors reacquire.
export function continueStandoff(session, ship, dt) {
    const state = ship.standoff;
    if (!state) return false;
    const now = session.save.world.time, {record} = state;
    if (!record.confined || !eligible(session, ship) || now - record.seenAt > HIDDEN_LIMIT) {
        ship.standoff = undefined;
        return false;
    }
    if (session.shipTracksPlayer(ship)) { state.lookedAt = undefined; return false; }
    position.fromArray(ship.position);
    if (!sightBlocked(session, position, record.center, ship.id)) {
        // Allow the sensors a moment to resolve a hull at the marked spot.
        state.lookedAt ??= now;
        if (now - state.lookedAt > 1.5) { record.confined = false; ship.standoff = undefined; return false; }
    } else state.lookedAt = undefined;
    ship.recoveryTargetHidden = true;
    try { session.updateAttackAI(ship, other.copy(record.center), still, dt); }
    finally { ship.recoveryTargetHidden = false; }
    return true;
}
