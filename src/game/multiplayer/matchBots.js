import {botSenses} from './matchSensors.js';
import {dockConceals} from '../locations/drydockLayout.js';
import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { aceManeuver, maneuverBank, maneuverHeading, maneuverSpeed } from '../aceManeuvers.js';
import { selectCombatFocus } from '../combatAwareness.js';
import { combatThrottle, combatTrackingRate, holdingFiringWindow, observeIncomingFire, updateCombatIntent } from '../combatPiloting.js';
import { combatPursuitDirection, friendlyFiringLaneBlocked, planCombatFlight } from '../combatPlanning.js';
import { flyFieldTactic, interruptFieldTactic } from '../combatTactics.js';
import { SHIPS } from '../data.js';
import { fieldCombatSteering } from '../fieldCombatNav.js';
import { combatRouteWaypoint } from '../fieldRoadmap.js';
import { flightTurnAxes } from '../flightDynamics.js';
import { applyNpcTurnLead, npcGunneryProfile, npcTrackedVelocity } from '../npcGunnery.js';
import { HULL_HARDPOINTS, LOADOUT_KEYS } from '../outfitting.js';
import { judgmentSpeed, pilotJudgment } from '../pilotJudgment.js';
import { rollPilot } from '../pilots.js';
import { seededRandom } from '../random.js';
import { shipVsObstacle } from '../shipCollision.js';
import { terrainCombatManeuver } from '../terrainManeuvers.js';
import { relativeIntercept } from '../weaponFlight.js';
import { mountedGunEntries, weaponRange } from '../weapons.js';
import { BOT_CHARACTERS } from './botProfiles.js';
import { hullExtents } from './matchProjectiles.js';

export const BOT_REFIT_SECONDS = 3;
const FORWARD = new Vector3(0, 0, -1);
const UP = new Vector3(0, 1, 0);
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const SEARCH_SECONDS = 8;
const SCAN_INTERVAL = { novice: .3, veteran: .2, ace: .1 };

// One role upgrade per new hull, then save for the next hull. At Tier 3
// fill out the rest of the role's fit using the same shop as human pilots.
export function refitMatchBot(match, pilot) {
    const shop = match.shopFor(pilot.id);
    if (!pilot.bot || !shop) return;
    const profile = BOT_CHARACTERS[pilot.bot.characterId];
    const tier = SHIPS[pilot.shipId].tier;
    const next = shop.hulls.find(hull => hull.id === profile.hulls[tier - 1]);
    const mounts = HULL_HARDPOINTS[pilot.shipId];
    const hasBoughtGear = LOADOUT_KEYS.some(slot => mounts[slot].some(mount => pilot.paidMounts.has(mount.id)));
    if (next && hasBoughtGear) {
        if (next.affordable) match.buyHull(pilot.id, next.id);
        return;
    }
    const fit = pilot.outfitting.loadouts[pilot.shipId];
    for (const baseId of profile.equipment) {
        const item = shop.equipment.find(offer => offer.baseId === baseId && offer.affordable);
        if (!item || LOADOUT_KEYS.some(slot => fit[slot].includes(item.id))) continue;
        const mount = item.slots.find(slot => !slot.itemId) ?? item.slots[0];
        if (match.buyEquipment(pilot.id, item.id, mount.slot, mount.index).ok) return;
    }
    if (next?.affordable) match.buyHull(pilot.id, next.id);
}

// The shared NPC planners see the authoritative match actors. The rendered
// session's player and contacts may be interpolated copies of those actors.
export class MatchBotEnvironment {
    constructor(world) {
        this.world = world;
        this.scene = world.session;
        this.activeInstanceId = world.site.instanceId;
        this.save = { world: this.scene.save.world, player: { hull: 0, dockedAt: true } };
        this.projectiles = world.combat.projectiles;
        this.ships = [];
    }

    lineBlocked(from, to, id) { return Boolean(this.activeInstanceId && this.scene.lineBlocked(from, to, id)); }
    npcHullExtents(actor) { return hullExtents(actor); }
    activeDockObstacle() { return undefined; }
    get largeSteeringObstacles() { return this.scene.largeSteeringObstacles; }
    get obstacleQueryStamp() { return this.scene.obstacleQueryStamp; }
    get drydock() { return this.scene.drydock; }
    get fieldRoadmap() { return this.scene.fieldRoadmap; }
    set fieldRoadmap(map) { this.scene.fieldRoadmap = map; }
    forEachObstacleInBox(...args) { return this.scene.forEachObstacleInBox(...args); }
    activeFieldObstacles(id) { return this.scene.activeFieldObstacles(id); }

    npcDepartureClear(ship, position, nav) {
        nav.q.fromArray(ship.rotation);
        return !nav.obstacles.some(obstacle => shipVsObstacle(position, nav.q, ship.variant, ship.scale, obstacle, nav.departureContact));
    }

    findCoverPoint() { return undefined; }
    tacticalBark() {}
    updateTravelAI(ship, dt, destination, speed) {
        ship.botTravelGoal = destination;
        ship.botTravelSpeed = speed;
    }

    projectileCanHitShip(projectile, ship) {
        return this.world.match.canDamage(projectile.ownerId, ship.id);
    }
}

export class MatchBot {
    constructor(actor, bot, seed, arenaLimit) {
        this.actor = actor;
        const profile = BOT_CHARACTERS[bot.characterId];
        actor.aiRng = seededRandom(`${seed}:${actor.id}:${actor.life}`);
        actor.pilot = rollPilot(actor.aiRng, 0, actor.faction, { tier: bot.difficulty, temperament: profile.temperament });
        this.arenaLimit = arenaLimit;
        const guns = mountedGunEntries(actor).filter(gun => actor.activeGroup === 'ALL' || gun.group === actor.activeGroup);
        this.guns = guns;
        actor.combatFit = {
            stats: actor.stats, profile, weapons: guns.map(gun => gun.weapon.id),
            weaponDefinitions: guns.map(gun => gun.weapon), fireAt: guns.map(() => 0),
        };
        this.nextScan = 0;
        this.seenAt = -Infinity;
        this.target = null;
        this.aimPoint = [0, 0, 0];
        this.trackVelocity = [0, 0, 0];
        this.lastSeen = new Vector3();
        this.position = new Vector3();
        this.velocity = new Vector3();
        this.targetVelocity = new Vector3();
        this.bearing = new Vector3();
        this.aim = new Vector3();
        this.heading = new Vector3();
        this.travel = new Vector3();
        this.nose = new Vector3();
        this.end = new Vector3();
        this.goal = new Vector3();
        this.navHeading = new Vector3();
        this.passSide = new Vector3();
        this.passUntil = 0;
        this.side = new Vector3();
        this.up = new Vector3();
        this.angular = new Vector3();
        this.axes = new Vector3();
        this.pose = new Quaternion();
        this.desiredPose = new Quaternion();
        this.rollPose = new Quaternion();
        this.basis = new Matrix4();
        this.command = { aimAssist: false, gunAim: this.aim };
    }

    acquireTarget(env, time) {
        const { actor, position, end } = this;
        const current = this.target;
        const covering = actor.coverId && actor.markUntil > time && env.ships.find(a => a.id === actor.coverId);
        let target = null, best = Infinity, assigned = false;
        for (const other of env.ships) {
            if (actor.receiver && !botSenses(actor,other))continue;
            if (other === actor || other.faction === actor.faction || other.hull <= 0) continue;
            if (env.world.drift?.traffic.get(actor.id)?.pact(other.id)) continue;
            end.fromArray(other.position);
            const distance = position.distanceTo(end);
            // Defend against a visible pursuer or a recent attacker from this life.
            // A radio order never bypasses the bot's own sight and sensor checks.
            const hit = covering && covering.damageLog.get(other.id);
            const requested = actor.markUntil > time && (actor.markId === other.id ||
                covering && (other.targetId === covering.id || hit?.life === other.life && env.world.tick - hit.tick < 240));
            const priority = requested || env.world.box?.state.carrier === other.id;
            const cost = distance - (priority?3000:0) - (other === current ? 150 : 0) - (other.id === actor.combatThreatId && time < actor.combatThreatUntil ? 100 : 0);
            if (cost >= best || dockConceals(env,end,position) || env.lineBlocked(position, end, actor.id)) continue;
            target = other;
            assigned = !!requested;
            best = cost;
        }
        actor.targetId = target?.id ?? current?.id ?? null;
        this.onAssignment = assigned;
        actor.patrolMemoryActive = !target;
        if (target) {
            if (!assigned) selectCombatFocus(env, actor);
            const focus = env.ships.find(other => other.id === actor.targetId && other.hull > 0);
            this.target = focus && (!actor.receiver || botSenses(actor,focus)) && (focus === target || !dockConceals(env,focus.position,actor.position) && !env.lineBlocked(position, end.fromArray(focus.position), actor.id)) ? focus : target;
            actor.targetId = this.target.id;
            if (this.target !== current) this.clearTactic(env);
            this.lastSeen.fromArray(this.target.position);
            this.seenAt = time;
        } else if (!current || current.hull <= 0 || !env.ships.includes(current) || time - this.seenAt >= SEARCH_SECONDS) {
            // Repeated empty scans must not reset a regroup or cover route.
            if (current) this.clearTactic(env);
            this.target = null;
            actor.targetId = null;
        }
        this.nextScan = time + SCAN_INTERVAL[actor.pilot.tier];
    }

    clearTactic(env) {
        const { actor } = this;
        interruptFieldTactic(env, actor);
        actor.combatRoute = undefined;
        actor.aceClearanceAt = 0;
        actor.aceMove = undefined;
        actor.gunDecisionTarget = undefined;
        if (actor.combatPlan) actor.combatPlan.targetId = undefined;
        if (actor.gunAim) actor.gunAim.visible = false;
    }

    // At rest next to a pallet we can pivot without flying at it. A safe
    // travel bearing can point well past the clamps. Check the actual hull
    // halfway through the turn and at the firing angle before using it.
    faceClamp(nav, clamp) {
        const {actor,position,nose,end,pose,desiredPose,rollPose} = this;
        end.fromArray(clamp.position).sub(position).normalize();
        if (nav?.noExit) return;
        if (nav?.obstacles.length && nose.dot(end)<.9999) {
            desiredPose.setFromUnitVectors(nose,end).multiply(pose);
            rollPose.copy(pose).slerp(desiredPose,.5);
            for (const obstacle of nav.obstacles) {
                if (shipVsObstacle(position,rollPose,actor.variant,actor.scale,obstacle,nav.departureContact)
                    || shipVsObstacle(position,desiredPose,actor.variant,actor.scale,obstacle,nav.departureContact)) return;
            }
        }
        this.heading.copy(end);
    }

    // A hull wedged in a wreck bay has no exit with the usual margin, and the
    // steering then holds still. After three seconds creep along the longest
    // clear line instead. Contacts still count.
    easeOut(env, time, dt, currentSpeed, nav, blocker, advancing) {
        if (time < this.easeUntil) return true;
        // Two ships can brake to a standstill facing each other. In that
        // case pull aside promptly instead of waiting for the other pilot.
        // A planned turn can also pin the throttle at zero even when the
        // planner has a route. A deliberate hold at a cache or gate is fine.
        const pinned = nav.noExit || advancing && nav.speedLimit < 3 || blocker;
        this.wedged = pinned && currentSpeed < 3 ? (this.wedged ?? 0) + dt : 0;
        if (this.wedged < (blocker ? .5 : 3)) return false;
        this.wedged = 0;
        const { position, nose, end, side } = this;
        let best = 0;
        for (let i = 0; i < 26; i++) {
            const y = 1 - (2 * i + 1) / 26, r = Math.sqrt(1 - y * y), turn = i * 2.39996;
            side.set(Math.cos(turn) * r, y, Math.sin(turn) * r);
            if (blocker && side.dot(end.fromArray(blocker.position).sub(position)) > 0) continue;
            let clear = 0;
            for (const reach of [30, 80, 180]) {
                if (env.lineBlocked(position, end.copy(position).addScaledVector(side, reach), this.actor.id)) break;
                clear = reach;
            }
            const score = clear && clear + nose.dot(side) * 20;
            if (score <= best) continue;
            best = score;
            (this.wayOut ??= new Vector3()).copy(side);
        }
        if (!best) return false;
        this.easeUntil = time + 5;
        return true;
    }

    actions(env, time, dt) {
        const { actor, command, pose, nose, position, velocity, heading, goal, travel, end } = this;
        const stats = actor.stats;
        nose.copy(FORWARD).applyQuaternion(pose.fromArray(actor.rotation));
        position.fromArray(actor.position);
        velocity.fromArray(actor.velocity);
        const currentSpeed = velocity.length();
        travel.copy(currentSpeed > 0 ? velocity : nose).normalize();
        observeIncomingFire(env, actor);
        if (time >= this.nextScan || this.target && (this.target.hull <= 0 || !env.ships.includes(this.target))) this.acquireTarget(env, time);
        const target = this.target;
        actor.targetId = target?.id ?? null;
        const visible = target && (!actor.receiver || botSenses(actor,target)) && !actor.patrolMemoryActive && !env.lineBlocked(position, end.fromArray(target.position), actor.id);
        actor.patrolMemoryActive = !visible;
        if (visible) {
            this.lastSeen.copy(end);
            this.seenAt = time;
        }
        command.targetId = visible ? target.id : null;
        command.gunAim=this.aim;
        command.fire = false;
        command.missile = false;
        let speed = stats.maxSpeed, burn = false, assisted = true, bank = 0, track = false;
        let move, nav, settling;
        actor.botTravelGoal = null;
        const box=env.world.box;
        const assigned = actor.markUntil > time && box?.state.carrier !== actor.id;
        let objective = !assigned && box?.goal(actor,env.ships,goal);
        const raid=env.world.drift?.traffic.get(actor.id);
        if(env.world.drift)objective=env.world.drift.goal(actor,goal,target,command);
        if (assigned && actor.coverId && !(this.onAssignment && visible)) {
            const friend=env.ships.find(a=>a.id===actor.coverId);
            if(friend && position.distanceToSquared(end.fromArray(friend.position))>380**2)objective=goal.copy(end);
        }
        if(objective){
            const distance=position.distanceTo(goal);
            heading.copy(goal).sub(position).normalize();
            const route=env.activeInstanceId && combatRouteWaypoint(env,actor,position,goal,80,this.navHeading);
            if(route){goal.copy(route);heading.copy(goal).sub(position).normalize();}
            speed=Math.min(stats.maxSpeed,Math.max(35,Math.sqrt(stats.acceleration*distance)));
            burn=!route && distance>450 && heading.dot(nose)>.91;
            if(env.world.drift){
                const hold=raid?.hold??0;
                if(distance<250+hold && !route)speed=Math.min(speed,Math.max(0,distance-5-hold)*.8);
                if(raid)speed=Math.min(speed,stats.maxSpeed*raid.pace);
                // Turn on the spot beside salvage. Braking on the way there kept a
                // hull circling between two rocks.
                if(heading.dot(nose)<.6 && distance<400 && !route)speed=Math.min(speed,stats.maxSpeed*.32);
                // A pilot under pursuit also burns the long legs of a detour.
                if(raid?.running && route && actor.combatRoute.leg>260 && heading.dot(nose)>.91)burn=true;
                // Talons cruise dark on routine patrol. A public gate call
                // gives away the exit for thirty seconds. Burn down the long
                // approach in plain sight, never through an obstacle.
                if(actor.team==='talons'){
                    const intercept=raid?.priority===3 && raid.leg===0 && env.world.tick<raid.until;
                    burn=intercept && (!route || actor.combatRoute.leg>500) && distance>550
                        && heading.dot(nose)>.94 && actor.energy>actor.stats.energyCapacity*.18;
                    if(burn)speed=stats.afterburnSpeed;
                }else if(raid){
                    // A scavenger cruises dark until pursued. On a clear escape
                    // leg it needs actual boost speed, not a hot engine at cruise.
                    burn=burn && raid.running && actor.energy>0;
                    if(burn)speed=stats.afterburnSpeed;
                }
                // Ordinary shots along the nose, like a pilot at a clamp.
                if(raid?.clamp && !route){
                    settling=currentSpeed<3 && speed<3;
                    if(nose.dot(heading)>raid.clampCone){
                        command.fire=true;
                        command.targetId=null;
                        command.gunAim=null;
                    }
                }
            }
            if(!assigned && !route && box?.state.sealed && distance<500 && nose.dot(heading)>.996){
                command.fire=true;
                command.targetId=null;
                command.gunAim=null;
            }
        } else if (target && (!target.dark || visible) && flyFieldTactic(env, actor, dt)) {
            const point = actor.botTravelGoal;
            if (point.isVector3) goal.copy(point); else goal.fromArray(point);
            heading.copy(goal).sub(position).normalize();
            const stoppingSpeed = Math.sqrt(2 * stats.acceleration * Math.max(0, position.distanceTo(goal) - 25));
            speed = Math.min(actor.botTravelSpeed, stoppingSpeed);
        } else if (target) {
            const { bearing, lastSeen, targetVelocity, aim, guns } = this;
            bearing.copy(lastSeen).sub(position);
            const distance = bearing.length();
            if (distance > .001) bearing.divideScalar(distance); else bearing.copy(nose);
            if (visible) targetVelocity.fromArray(target.velocity); else targetVelocity.set(0, 0, 0);
            const closing = velocity.dot(bearing) - targetVelocity.dot(bearing);
            const fit = actor.combatFit;
            let index = guns.findIndex((gun, i) => time >= fit.fireAt[i] && distance < weaponRange(gun.weapon)
                && (!gun.weapon.ammoId || actor.ammo[gun.weapon.ammoId] > 0));
            if (index < 0) index = guns.length ? 0 : -1;
            const gun = guns[index], weapon = gun?.weapon;
            actor.fireRange = weapon ? weaponRange(weapon) : 0;
            actor.combatWeaponIndex = index;
            aim.copy(bearing);
            let canIntercept = true;
            if (weapon?.kind !== 'beam' && weapon?.speed) {
                const tracked = npcTrackedVelocity(actor, targetVelocity, end);
                const intercept = relativeIntercept(position, lastSeen.toArray(this.aimPoint), actor.velocity,
                    tracked.toArray(this.trackVelocity), weapon.speed, aim);
                canIntercept = intercept <= weapon.life;
                if (Number.isFinite(intercept) && visible) {
                    // Predict the opponent's motion while fully compensating for inherited drift.
                    aim.addScaledVector(tracked, intercept * (npcGunneryProfile(actor).lead - 1));
                    applyNpcTurnLead(actor, aim, intercept, time);
                    aim.normalize();
                } else aim.copy(bearing);
            }

            const plan = planCombatFlight(env, actor, lastSeen, targetVelocity, aim, distance, closing);
            updateCombatIntent(actor, time, distance, closing);
            const missileBreak = time < (actor.missileBreakUntil ?? 0) && !plan.recovery.active;
            goal.copy(lastSeen);
            if (missileBreak) heading.copy(actor.missileBreak);
            else if (plan.recovery.active) heading.copy(plan.recovery.direction);
            else if (plan.crossfire?.active) heading.copy(plan.crossfire.direction);
            else if (actor.combatIntent === 'reposition' && time < plan.passUntil) heading.copy(plan.passDirection);
            else if (actor.combatIntent === 'reposition' && time < plan.reapproachUntil) heading.copy(plan.reapproach);
            else if (actor.combatIntent === 'evade' && plan.escape.lengthSq() > 0) heading.copy(plan.escape);
            else if (!visible && distance < 90) {
                const sweep = (time - this.seenAt) * 1.4;
                heading.set(Math.cos(sweep), Math.sin(sweep * 1.6) * .35, Math.sin(sweep)).normalize();
                goal.copy(position).addScaledVector(heading, 200);
            } else if (visible) combatPursuitDirection(actor, lastSeen, aim, distance, heading);
            else heading.copy(bearing);

            const committed = visible && holdingFiringWindow(actor, time) && actor.combatIntent === 'hunt';
            if (committed && !missileBreak && !plan.crossfire?.active) heading.copy(aim);
            const escaping = missileBreak || plan.recovery.active || plan.crossfire?.active;
            if (escaping) goal.copy(position).addScaledVector(heading, 400);
            const route = env.activeInstanceId && !escaping && !plan.finishing
                ? combatRouteWaypoint(env, actor, position, goal, clamp(actor.fireRange * .9, 250, 700), this.navHeading)
                : undefined;
            if (route) {
                goal.copy(route);
                heading.copy(goal).sub(position).normalize();
            }
            const judgment = env.activeInstanceId && pilotJudgment(actor, time, heading, distance, closing);
            const terrainMove = !route && !missileBreak && !judgment && env.activeInstanceId
                && terrainCombatManeuver(env, actor, lastSeen, aim, heading);
            if (terrainMove) {
                goal.copy(terrainMove.waypoint);
                if (terrainMove.started === time) actor.fieldNav.until = actor.fieldNav.nextPlan = 0;
            }
            if (env.activeInstanceId) nav = fieldCombatSteering(env, actor, goal, heading, dt, heading, !route && Boolean(visible));

            if (visible && !route && !missileBreak && !plan.recovery.active && !judgment && !terrainMove) {
                if (time >= (actor.aceClearanceAt ?? 0)) {
                    actor.aceClearanceAt = time + .2;
                    actor.acePathClear = !env.lineBlocked(position, end.copy(position).addScaledVector(velocity, 1.8), actor.id);
                }
                const safe = (!nav || nav.safeForManeuver) && actor.acePathClear;
                move = aceManeuver(actor, time, distance, nose.dot(bearing), travel.dot(bearing), plan.preferredRange,
                    safe, Boolean(nav?.obstacles.length), nose.dot(aim), nose.dot(travel), closing);
                if (move) {
                    const candidate = maneuverHeading(move, time, aim, distance, plan.preferredRange, this.navHeading);
                    if (time >= actor.aceManeuverClearanceAt) {
                        actor.aceManeuverClearanceAt = time + .2;
                        actor.aceManeuverPathClear = !env.lineBlocked(position, end.copy(position).addScaledVector(candidate, Math.max(100, currentSpeed * 1.25)), actor.id);
                    }
                    if (actor.aceManeuverPathClear) {
                        heading.copy(candidate);
                        bank = maneuverBank(move, time);
                    } else {
                        aceManeuver(actor, time, distance, 0, 0, plan.preferredRange, false);
                        move = undefined;
                    }
                }
            }
            const canBoost = !nav || nav.canBoost;
            const firingPass = visible && (weapon?.id === 'gauss' || weapon?.id === 'mortar') && canIntercept
                && distance < actor.fireRange && nose.dot(aim) > .998 && actor.energy >= weapon.energyCost && time >= fit.fireAt[index];
            speed = combatThrottle(actor, time, distance, closing, targetVelocity.dot(bearing), nose.dot(bearing),
                plan.preferredRange, canBoost, nose.angleTo(heading), firingPass);
            burn = actor.burning;
            if (canBoost && (missileBreak || move?.kind === 'boost-reversal' || move?.kind === 'immelmann')) {
                burn = true;
                speed = stats.afterburnSpeed;
            }
            const maneuverThrottle = maneuverSpeed(move, time, speed, stats.maxSpeed);
            if (maneuverThrottle < speed) burn = false;
            speed = judgmentSpeed(judgment, time, maneuverThrottle, stats.maxSpeed);
            if (judgment?.kind === 'late-brake' || judgment?.kind === 'hesitate') burn = false;
            if (terrainMove) {
                speed = Math.min(speed, stats.maxSpeed * terrainMove.speedFactor);
                burn = burn && terrainMove.canBoost;
                bank += terrainMove.bank;
            }
            const flankShot = visible && time < (actor.flankShotUntil ?? 0) && actor.targetId === actor.flankShotTarget
                && !missileBreak && !route && nav?.safeForManeuver;
            if (flankShot) heading.copy(aim);
            const reversalAge = move && (time - move.started) / (move.durationScale ?? 1);
            if (flankShot || move?.kind === 'drift-pass' || move?.kind === 'boost-reversal' && reversalAge >= .65 && reversalAge < 2.4
                || committed && !judgment && !terrainMove && !plan.overshoot && (!nav || nav.safeForManeuver)
                    && Math.abs(velocity.dot(bearing)) < currentSpeed * .85) {
                assisted = false;
                speed = 0;
                burn = false;
            }
            const attack = visible && !route && !missileBreak && !plan.recovery.active && !actor.fieldTactic?.kind;
            command.fire = Boolean(attack && gun && canIntercept && distance < actor.fireRange
                && time >= (actor.energyRecoverUntil ?? 0)
                && nose.dot(aim) > .92
                && !env.lineBlocked(position, end.copy(position).addScaledVector(aim, distance), actor.id)
                && !friendlyFiringLaneBlocked(env, actor, position, aim, distance));
            command.gunIndex = gun?.index;
            command.missile = Boolean(attack && actor.lockProgress >= 1 && distance > 80 && nose.dot(bearing) > .9
                && !friendlyFiringLaneBlocked(env, actor, position, bearing, distance));
            track = visible && !nav?.active && !route && !missileBreak && !move && !terrainMove && !judgment
                && actor.combatIntent === 'hunt';
        } else if(actor.receiver?.warning?.until>time){
            // A sweep is a direction to investigate, never a firing target.
            heading.fromArray(actor.receiver.warning.direction);
            goal.copy(position).addScaledVector(heading,800);
            speed *= .7;
        } else {
            // The centre can be on the other side of a carrier or canyon.
            // Regroup along a hull-clear route without revealing any enemies.
            goal.copy(env.world.center);
            const route=env.activeInstanceId && combatRouteWaypoint(env,actor,position,goal,180,this.navHeading);
            if (route) goal.copy(route);
            heading.copy(goal).sub(position).normalize();
            speed *= .7;
        }

        // Enforce the same arena perimeter even during a break or search.
        const inward = end.copy(env.world.center).sub(position);
        if (inward.lengthSq() > (this.arenaLimit - 210) ** 2 && heading.dot(inward.normalize()) < .2) {
            heading.copy(inward);
            goal.copy(env.world.center);
            nav = undefined;
            command.fire = command.missile = false;
            burn = false;
            assisted = true;
            track = false;
            speed = stats.maxSpeed * .8;
        }
        if (env.activeInstanceId && !nav) nav = fieldCombatSteering(env, actor, goal, heading, dt, heading, false);
        const advancing = speed > 8;
        if (nav) {
            speed = Math.min(speed, nav.speedLimit);
            burn = burn && nav.canBoost;
            bank += nav.bank;
        }
        if (settling) this.faceClamp(nav,raid.clamp);
        // A runner can brake at the ring, or cross a pursuit between two
        // other ships. Reserve stopping room on converging paths only. The
        // pilot can still fire, and can complete a clear crossing pass.
        let blocker;
        if (raid && actor.receiver.tracks.size) {
            for (const other of env.ships) {
                if (other === actor || other.hull <= 0 || !actor.receiver.tracks.has(other.id)) continue;
                end.fromArray(other.position).sub(position);
                const rangeSq = end.lengthSq();
                if (rangeSq > 190*190 || rangeSq < .0001) continue;
                const range = Math.sqrt(rangeSq);
                end.multiplyScalar(1/range);
                if (nose.dot(end) < .55) continue;
                const drift = this.side.fromArray(other.velocity);
                const radial = drift.dot(end);
                const closing = velocity.dot(end) - radial;
                const lateralSq = velocity.distanceToSquared(drift) - closing*closing;
                const approach = Math.max(closing, stats.maxSpeed*.6);
                if (lateralSq*rangeSq >= 32*32*approach*approach) continue;
                // Braking alone leaves us in the path of an oncoming ship.
                // Keep the side we're already passing on, or break right
                // when exactly head-on. Only attempt this in clear space.
                if (radial < -10 && range < closing*2.1 && time >= this.passUntil && nav?.safeForManeuver) {
                    const pass = this.passSide.copy(velocity).sub(drift).addScaledVector(end,-closing);
                    if (pass.lengthSq() < 9) pass.crossVectors(end,UP);
                    if (pass.lengthSq() > .001 && !env.lineBlocked(position,
                        this.up.copy(position).addScaledVector(pass.normalize(),130),actor.id)) this.passUntil = time+2;
                }
                const margin = Math.sqrt(1.5 * stats.acceleration * Math.max(0,range-32));
                const safe = Math.max(0,radial+margin);
                if (safe < 3 && range < 45 && drift.lengthSq() < 36) blocker = other;
                if (safe < speed || closing > margin && !assisted) {
                    speed = Math.min(speed,safe);
                    burn = false;
                    assisted = true;
                }
            }
        }
        if (time < this.passUntil && nav?.safeForManeuver && !blocker) {
            heading.copy(this.passSide);
            speed = nose.dot(heading) > .6 ? Math.min(stats.maxSpeed*.75,nav.speedLimit) : 0;
            burn = track = false;
            assisted = true;
        }
        if (raid && nav && this.easeOut(env, time, dt, currentSpeed, nav, blocker, advancing)) {
            heading.copy(this.wayOut);
            speed = nose.dot(heading) > .9 ? 12 : 0;
            burn = track = false;
            assisted = true;
        }
        if (heading.lengthSq() < 1e-6) heading.copy(nose);
        const turnSign = Math.sign(this.side.crossVectors(heading, nose).y);
        bank += turnSign * Math.min(1.2, nose.angleTo(heading)) * .45;
        this.side.crossVectors(heading, UP);
        if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0); else this.side.normalize();
        this.up.crossVectors(this.side, heading).normalize();
        this.desiredPose.setFromRotationMatrix(this.basis.makeBasis(this.side, this.up, end.copy(heading).negate()));
        this.desiredPose.multiply(this.rollPose.setFromAxisAngle(FORWARD, bank));
        const tracking = track ? combatTrackingRate(actor, pose, this.desiredPose, dt) : undefined;
        if (!track && actor.flightTracking) {
            actor.flightTracking.previous.copy(this.desiredPose);
            actor.flightTracking.world.set(0, 0, 0);
        }
        flightTurnAxes(pose, this.angular.fromArray(actor.angularVelocity), this.desiredPose, stats, assisted, burn,
            tracking, actor.pilot.tier === 'ace' ? 3.6 : 1, this.axes);
        command.pitch = clamp(this.axes.x, -1, 1);
        command.yaw = clamp(-this.axes.y, -1, 1);
        command.roll = clamp(-this.axes.z, -1, 1);
        command.afterburner = actor.burning = Boolean(burn);
        const ceiling = burn && actor.energy > 0 && currentSpeed >= stats.maxSpeed * .9 ? stats.afterburnSpeed : stats.maxSpeed;
        command.throttleSet = clamp(speed / ceiling, 0, 1);
        command.flightAssist = assisted;
        return command;
    }
}
