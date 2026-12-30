import { Squadron } from './squadron.js';
import { QUICK_RESPAWN_SECONDS } from './matchRoles.js';
import {resetReceiver,stepReceivers,shotEmission} from './matchSensors.js';
import { createDriftLayout, DRIFT_CENTER, DRIFT_RADIUS } from './driftLayout.js';
import { Drift } from './drift.js';
import { BlackBox, extractionRoute } from './blackBox.js';
import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { arenaSite } from '../arenaSites.js';
import { advanceCoverSearches, interruptFieldTactic } from '../combatTactics.js';
import { SHIPS } from '../data.js';
import { advanceFieldRoadmap } from '../fieldRoadmap.js';
import { registerHitReaction } from '../flightDynamics.js';
import { DEPLOYMENT_SECONDS } from '../jumpArrival.js';
import { seededRandom } from '../random.js';
import { SHIP_COLLIDERS, shipVsObstacle, shipVsShip } from '../shipCollision.js';
import { GRAVEYARD_MODEL_COLLIDER_MAX_RADIUS } from '../worldData.js';
import { applyPilotWeaponHit } from './combatDamage.js';
import { BOT_REFIT_SECONDS, MatchBot, MatchBotEnvironment, refitMatchBot } from './matchBots.js';
import { createMatchCombat, initPilotCombat, stepMatchCombat } from './matchCombat.js';
import { stepPilotFlight } from './pilotFlight.js';
import { acceptPilotInput, createPilotInput, takePilotActions } from './pilotInput.js';

import { ARENA_LIMIT, MATCH_STEP } from './matchTiming.js';
export { ARENA_LIMIT, MATCH_STEP };
export const DEPLOYMENT_TICKS = Math.round(DEPLOYMENT_SECONDS / MATCH_STEP);
const FIELD_REACH = Math.max(380, Math.ceil(GRAVEYARD_MODEL_COLLIDER_MAX_RADIUS + 4));
const FORWARD = new Vector3(0, 0, -1);
const ENVIRONMENT = Object.freeze({});
const SPAWN_COVER_RANGE = 1050;
const SPAWN_ENEMY_GAP = 430;
const SPAWN_WEAPON_RANGE = 650;
const SPAWN_WING_DISTANCE = 270;

function contactRadius(actor) {
    return (SHIP_COLLIDERS[actor.variant] ?? SHIP_COLLIDERS.kestrel).contactRadius * (actor.scale ?? 1);
}

export class MatchWorld {
    constructor(match, session, onEvents, publish, onRelaunch) {
        this.match = match;
        this.session = session;
        this.onEvents = onEvents;
        this.onRelaunch = onRelaunch;
        this.publish = publish;
        this.tick = 0;
        this.accumulator = 0;
        this.inputs = new Map();
        this.absent=new Map();
        this.bots = new Map();
        this.pendingRespawns = new Map();
        this.rosterDirty = false;
        this.site = arenaSite(match.settings.siteId);
        this.center = new Vector3().fromArray(match.drift ? DRIFT_CENTER : session.save.player.position);
        this.limit = match.drift ? DRIFT_RADIUS : ARENA_LIMIT;
        this.position = new Vector3();
        this.otherPosition = new Vector3();
        this.velocity = new Vector3();
        this.rotation = new Quaternion();
        this.otherRotation = new Quaternion();
        this.normal = new Vector3();
        this.contact = {};
        this.events = [];
        this.squadron = new Squadron(this);
        this._stepActions = new Map();
        this._stepActors = [];
        this._liveActors = [];
        this.spawnRandom = seededRandom(`${match.seed}:${match.round}:${match.settings.siteId}`);
        this.lastSpawn = new Map();
        this.lastDeath = new Map();
        this.combat = createMatchCombat({
            seed: match.seed,
            terrainHit: (from, to) => this.site.instanceId ? session.firstObstacleHitInfo(from, to) : undefined,
            // An absent human may be flying under bot control. Use the actual roster.
            isBot: id => Boolean(match.players.get(id)?.bot),
            canHit: (shooter, target) => match.canDamage(shooter.id, target.id),
        });
        if (match.drift) {
            this.drift = this.combat.drift = new Drift(this,createDriftLayout(this));
        } else this.spawnOptions = this.makeSpawnOptions();
        if(match.settings.mode==='blackbox'){
            const route=extractionRoute(this);
            if(route)this.box=this.combat.box=new BlackBox(this,route);
        }
    }

    makeSpawnOptions() {
        const { center, session } = this;
        const entries = (session.arenaStage?.entries ?? []).map(entry => new Vector3().fromArray(entry.position));
        const options = [center.clone(), ...entries];
        for (const radius of [350, 550, 800, 1050, 1300]) {
            const offset = this.spawnRandom() * Math.PI * 2;
            for (let i = 0; i < 12; i++) {
                const angle = offset + i * Math.PI / 6;
                const elevation = (i % 3 - 1) * .24 + (this.spawnRandom() - .5) * .16;
                const radial = new Vector3(Math.cos(angle) * radius, elevation * radius, Math.sin(angle) * radius);
                if (session.arenaLandscape?.up) {
                    radial.y += .10 * radius;
                    radial.applyQuaternion(session.arenaLandscape.rotation);
                }
                options.push(radial.add(center));
            }
        }
        return options;
    }

    chooseSpawn(actor) {
        if(this.drift) {
            const start=this.drift.startFor(actor);
            return start && new Vector3().fromArray(start.position);
        }
        const others = this.actors().filter(other => other.id !== actor.id && this.inputs.has(other.id));
        const allies = [], enemies = [];
        const radius = contactRadius(actor);
        for (const other of others) {
            const position = new Vector3().fromArray(other.position);
            const projected = position.clone().addScaledVector(new Vector3().fromArray(other.velocity), .75);
            const pilot = { position, projected, gap: radius + contactRadius(other) + 32 };
            (actor.team && actor.team === other.team ? allies : enemies).push(pilot);
        }
        const avoidSpawn = this.lastSpawn.get(actor.id);
        const avoidDeath = this.lastDeath.get(actor.id);
        const occupied = [...allies, ...enemies];
        let bestCandidate;
        let bestDanger = Infinity;
        let best = -Infinity;
        const obstacles = this.site.instanceId ? this.session.activeFieldObstacles(this.site.instanceId) : [];
        const blocked = (from, to) => this.site.instanceId && this.session.lineBlocked(from, to);
        for (const candidate of this.spawnOptions) {
            const centerDistance = candidate.distanceTo(this.center);
            if (centerDistance > ARENA_LIMIT - Math.max(80, radius)) continue;
            if (occupied.some(pilot => candidate.distanceToSquared(pilot.position) < pilot.gap ** 2)) continue;
            if (!this.session.siteSpotClear(this.site, candidate, obstacles, Math.max(36, radius + 12))) continue;

            let nearestEnemy = Infinity, nearestVisible = Infinity;
            for (const enemy of enemies) {
                const distance = candidate.distanceTo(enemy.position);
                nearestEnemy = Math.min(nearestEnemy, distance, candidate.distanceTo(enemy.projected));
                if (distance <= SPAWN_COVER_RANGE && !blocked(enemy.position, candidate))
                    nearestVisible = Math.min(nearestVisible, distance);
            }
            // An ally or a recent-spawn preference cannot draw a pilot into a
            // worse threat band. Cover matters even when distances are similar.
            const danger = nearestEnemy < SPAWN_ENEMY_GAP ? 2 : nearestVisible < SPAWN_WEAPON_RANGE ? 1 : 0;
            if (danger > bestDanger) continue;
            const wingDistance = Math.min(...allies.map(ally => candidate.distanceTo(ally.position)));
            const score = Math.min(nearestEnemy, 950) * .42 + Math.min(nearestVisible, SPAWN_COVER_RANGE) * .35
                - (allies.length ? Math.abs(Math.min(wingDistance, 1600) - SPAWN_WING_DISTANCE) * .36 : 0)
                - Math.abs(centerDistance - 590) * .20
                - (avoidSpawn ? Math.max(0, 520 - candidate.distanceTo(avoidSpawn)) * .58 : 0)
                - (avoidDeath ? Math.max(0, 520 - candidate.distanceTo(avoidDeath)) * .45 : 0)
                + this.spawnRandom() * 95;
            if (danger < bestDanger || score > best) {
                bestCandidate = candidate;
                bestDanger = danger;
                best = score;
            }
        }
        return bestCandidate;
    }

    spawn(actor, point = this.chooseSpawn(actor)) {
        if (!point) return false;
        this.lastSpawn.set(actor.id, point);
        point.toArray(actor.position);
        if(this.drift)this.normal.fromArray(this.drift.startFor(actor).aim).sub(point);
        else this.normal.copy(this.center).sub(point);
        const surface = this.session.arenaLandscape;
        if (surface?.up) {
            if (this.normal.lengthSq() < 1) this.normal.copy(FORWARD).applyQuaternion(surface.rotation);
            this.rotation.setFromRotationMatrix(new Matrix4().lookAt(point, this.otherPosition.copy(point).add(this.normal), surface.up));
        } else {
            if (this.normal.lengthSq() < 1) this.normal.copy(FORWARD);
            this.rotation.setFromUnitVectors(FORWARD, this.normal.normalize());
        }
        this.rotation.toArray(actor.rotation);
        actor.scale = 1;
        actor.faction = actor.team || actor.id;
        actor.speed = actor.stats.maxSpeed;
        actor.afterburnSpeed = actor.stats.afterburnSpeed;
        actor.maxHull = actor.stats.hull;
        actor.maxShield = actor.stats.shield;
        actor.deployUntilTick = this.tick + DEPLOYMENT_TICKS;
        initPilotCombat(actor);
        resetReceiver(actor,Boolean(this.drift));
        const bot = this.match.players.get(actor.id)?.bot ?? this.absent.get(actor.id)?.bot;
        if (bot) {
            this.botEnvironment ??= new MatchBotEnvironment(this);
            this.bots.set(actor.id, new MatchBot(actor, bot, `${this.match.seed}:${this.match.round}`, this.limit));
        }
        // Continue rejecting stale packets across respawns and accept input
        // only with the life number of this actor.
        actor.damageLog=new Map();
        this.inputs.set(actor.id, createPilotInput());
        return true;
    }

    actors() {
        return [...this.match.players.values()].filter(pilot => pilot.alive && pilot.actor).map(pilot => pilot.actor);
    }

    handoff(id,away,lastSequence){
        const pilot=this.match.players.get(id);
        if(!pilot?.connected || pilot.bot || pilot.away===away)return;
        pilot.away=away;
        const actor=pilot.actor;
        if(away){
            const bot={characterId:'latch',difficulty:'veteran'};
            this.absent.set(id,{bot,expires:this.tick+60*60});
            if(actor){
                this.botEnvironment??=new MatchBotEnvironment(this);
                this.bots.set(id,new MatchBot(actor,bot,this.match.seed,this.limit));
            }
        }else{
            this.absent.delete(id);
            if(actor){
                interruptFieldTactic(this.botEnvironment,actor);
                // Late unordered steering from before a phone went to sleep
                // cannot retake the controls after the reliable handoff.
                const input=createPilotInput();
                input.sequence=Math.max(this.inputs.get(id)?.sequence ?? -1,
                    Number.isSafeInteger(lastSequence) ? lastSequence : -1);
                this.inputs.set(id,input);
                this.bots.delete(id);
            }
            if (!this.match.quick) this.pendingRespawns.delete(id);
        }
        this.rosterDirty=true;
    }

    receiveInput(id, packet) {
        const actor = this.match.players.get(id)?.actor;
        const input = this.inputs.get(id);
        if (!input || !actor || this.tick < actor.deployUntilTick || this.bots.has(id) || packet?.life !== actor.life) return;
        acceptPilotInput(input, packet, this.tick);
    }

    advance(seconds) {
        if (this.match.phase !== 'playing' || !(seconds > 0) || !Number.isFinite(seconds)) return;
        const previousBatch = Math.floor(this.tick / 3);
        const initialDeployment = this.tick < DEPLOYMENT_TICKS;
        const deploymentTime = initialDeployment ? (DEPLOYMENT_TICKS - this.tick) * MATCH_STEP - this.accumulator : 0;
        this.accumulator = Math.min(this.accumulator + (this.box ? seconds : Math.min(seconds, this.match.remainingSeconds)), MATCH_STEP * 6);
        while (this.accumulator >= MATCH_STEP && this.match.phase === 'playing') {
            this.accumulator -= MATCH_STEP;
            this.step();
        }
        const clockSeconds = initialDeployment ? Math.min(seconds, MATCH_STEP * 6) - deploymentTime : seconds;
        const ended = this.match.phase==='ended' || this.tick >= DEPLOYMENT_TICKS && clockSeconds > 1e-8 && this.match.tick(clockSeconds);
        if (ended || Math.floor(this.tick / 3) !== previousBatch) {
            this.flushEvents();
            const force = ended || this.rosterDirty;
            this.rosterDirty = false;
            this.publish(force);
        }
    }

    step() {
        this.tick++;
        const time = this.tick * MATCH_STEP;
        this.session.save.world.time = time;
        this.session.renderer.updateWorld(MATCH_STEP);
        for(const [id,seat] of this.absent)if(this.tick>=seat.expires){
            this.handoff(id,false);
            this.drift?.depart(id);
            this.match.removePlayer(id);
            this.rosterDirty=true;
            if(this.match.phase!=='playing')return;
        }
        if (this.pendingRespawns.size) this.relaunchPilots(time);
        // The spawn point reserves space during deployment. Its pilot only
        // joins the targeting, hit tests and movement once the jump ends.
        const actors = this._stepActors;
        actors.length = 0;
        for (const pilot of this.match.players.values()) {
            const actor = pilot.alive && pilot.actor;
            if (actor && this.tick > actor.deployUntilTick) actors.push(actor);
        }
        if (this.squadron.calls.size) this.squadron.step();
        if (this.bots.size) {
            this.botEnvironment.ships = actors;
            if (this.site.instanceId) advanceFieldRoadmap(this.session, 2);
            advanceCoverSearches(this.botEnvironment);
        }
        const actions = this._stepActions;
        actions.clear();
        for (let i = 0; i < actors.length; i++) {
            const actor = actors[i];
            const input = this.inputs.get(actor.id);
            if (!input) continue;
            const command = this.bots.get(actor.id)?.actions(this.botEnvironment, time, MATCH_STEP) ?? takePilotActions(input, this.tick);
            if (command.afterburner && this.box?.state.carrier === actor.id) command.afterburner = false;
            actions.set(actor.id, command);
            stepPilotFlight(actor, actor.stats, command, MATCH_STEP, !!this.drift);
            this.resolveTerrain(actor, time);
        }
        this.resolveShipContacts(actors, time);
        stepReceivers(this,actors,actions,time,MATCH_STEP);
        const liveActors = this._liveActors;
        liveActors.length = 0;
        for (let i = 0; i < actors.length; i++) {
            if (actors[i].hull > 0) liveActors.push(actors[i]);
        }
        const events = stepMatchCombat(this.combat, liveActors, actions, time, MATCH_STEP);
        for (const event of events) {
            shotEmission(this,event);
            const bot = event.type === 'hit' && this.bots.get(event.targetId)?.actor;
            if (bot && !event.killed && event.ownerId) {
                bot.combatThreatId = event.ownerId;
                bot.combatThreatUntil = time + 2;
                registerHitReaction(bot, time, event.shield + event.hull);
            }
            if(event.type==='hit')this.noteHit(event);
            if (event.killed) this.recordDeath(event.targetId, event.ownerId, event.targetLife, event.ownerLife,event.weaponId);
            this.events.push(event);
        }
        this.box?.step(actors);
        this.drift?.step(actors);
    }

    flushEvents() {
        if (!this.events.length) return;
        const events = this.events.splice(0);
        this.onEvents(events);
    }

    noteHit(event){
        const victim=this.match.players.get(event.targetId)?.actor;
        const shooter=this.match.players.get(event.ownerId);
        if(!victim || !shooter || (victim.team && victim.team===shooter.team))return;
        victim.damageLog.set(shooter.id,{tick:this.tick,life:event.ownerLife});
    }

    radio(id, reply) {
        this.squadron.send(id, reply);
    }

    recordDeath(victimId, killerId, victimLife, killerLife,weaponId) {
        const victim=this.match.players.get(victimId);
        const log=victim?.actor?.damageLog;
        if(!log)return;
        // The last enemy to land a hit may earn points for a crash. Keep the
        // actual cause even when nobody earns points (e.g. friendly fire).
        const source=this.match.players.get(killerId);
        if(!killerId){
            let recent=this.tick-300;
            for(const [id,hit] of log)if(hit.tick>=recent && this.match.players.get(id)?.connected){
                recent=hit.tick;killerId=id;killerLife=hit.life;
            }
        }
        const beforeLoss=victim.credits;
        const result = this.match.recordDeath(victimId, killerId, { victimLife, killerLife, round: this.match.round });
        if (!result?.ok) return;
        const killer=this.match.players.get(result.killerId);
        victim.loss={killer:source?.name,weaponId,payout:result.credits-beforeLoss,
            friendly:!!(source && source!==victim && source.team && source.team===victim.team)};
        if(killer?.team){
            for(const wing of this.match.connectedPlayers()){
                if(wing===killer||wing.team!==killer.team)continue;
                const assist=this.tick-log.get(wing.id)?.tick<=480;
                const save=wing.actor && wing.actor.hull<wing.actor.stats.hull*.4 && this.tick-wing.actor.damageLog.get(victimId)?.tick<=240;
                if(assist)wing.assists++;
                if(save)killer.saves++;
                if(assist||save)this.events.push({type:'support',assist,save,ownerId:killer.id,wingId:wing.id});
            }
        }
        this.box?.drop(result.actor);
        this.drift?.destroyed(victim,result.actor);
        this.inputs.delete(victimId);
        const automated = this.bots.delete(victimId);
        if (automated) interruptFieldTactic(this.botEnvironment, result.actor);
        if (this.match.quick || (automated && !this.drift)) {
            const delay = this.match.quick ? QUICK_RESPAWN_SECONDS : BOT_REFIT_SECONDS;
            this.pendingRespawns.set(victimId, { due: this.tick * MATCH_STEP + delay });
        }
        this.lastDeath.set(victimId, new Vector3().fromArray(result.actor.position));
        this.events.push({
            type: 'death', targetId: victimId, ownerId: result.killerId, points: result.points,
            credits: result.credits, position: [...result.actor.position],
            variant: result.actor.variant, rotation: [...result.actor.rotation], velocity: [...result.actor.velocity],
        });
    }

    relaunchPilots(time) {
        for (const [id, respawn] of this.pendingRespawns) {
            if (time < respawn.due) continue;
            const pilot = this.match.players.get(id);
            if (!(this.match.quick || pilot?.bot || pilot?.away) || !this.match.canRespawn(pilot)) {
                this.pendingRespawns.delete(id);
                continue;
            }
            if (!this.match.quick && !respawn.refitted) {
                if(pilot.bot)refitMatchBot(this.match, pilot);
                respawn.refitted = true;
            }
            const point = this.chooseSpawn({ id, team: pilot.team, variant: SHIPS[pilot.shipId].variant });
            if (!point) {
                respawn.due = time + .5;
                continue;
            }
            this.spawn(this.match.respawn(id).actor, point);
            if (!pilot.bot) this.onRelaunch?.(id);
            this.pendingRespawns.delete(id);
            this.rosterDirty = true;
        }
    }

    resolveTerrain(actor, time) {
        const { position, velocity, rotation, normal, contact } = this;
        position.fromArray(actor.position);
        velocity.fromArray(actor.velocity);
        rotation.fromArray(actor.rotation);
        let damage = 0;
        if (this.site.instanceId) {
            const reach = contactRadius(actor);
            this.session.forEachHullObstacle(position, FIELD_REACH + reach, reach, obstacle => {
                if (!shipVsObstacle(position, rotation, actor.variant, actor.scale, obstacle, contact)) return;
                normal.set(contact.x, contact.y, contact.z);
                if (actor.fieldNav) {
                    actor.combatBumpAt = time;
                    actor.fieldNav.contactNormal.copy(normal);
                }
                position.addScaledVector(normal, contact.push + .04);
                const inward = -velocity.dot(normal);
                if (inward > 0) velocity.addScaledVector(normal, inward * 1.5);
                damage = Math.max(damage, Math.min(actor.stats.hull / 4, (inward - 3) * 1.65));
            });
        }
        if (this.drift) damage = Math.max(damage,this.drift.contact(position,velocity,contactRadius(actor),normal));
        normal.copy(position).sub(this.center);
        const distance = normal.length();
        if (distance > this.limit) {
            normal.multiplyScalar(1 / distance);
            position.addScaledVector(normal, this.limit - distance);
            velocity.addScaledVector(normal, -Math.max(0, velocity.dot(normal)) * 1.5);
        }
        position.toArray(actor.position);
        velocity.toArray(actor.velocity);
        if (damage > 0) this.collisionDamage(actor, damage, null, time);
    }

    resolveShipContacts(actors, time) {
        const { position, otherPosition, rotation, otherRotation, normal, contact } = this;
        for (let i = 0; i < actors.length; i++) {
            const a = actors[i];
            if (a.hull <= 0) continue;
            for (let j = i + 1; j < actors.length; j++) {
                const b = actors[j];
                if (a.hull <= 0 || b.hull <= 0) continue;
                position.fromArray(a.position);
                otherPosition.fromArray(b.position);
                if (position.distanceToSquared(otherPosition) > (contactRadius(a) + contactRadius(b)) ** 2) continue;
                rotation.fromArray(a.rotation);
                otherRotation.fromArray(b.rotation);
                if (!shipVsShip(position, rotation, a.variant, a.scale, otherPosition, otherRotation, b.variant, b.scale, contact)) continue;
                normal.set(contact.x, contact.y, contact.z);
                const separation = contact.push * .5 + .04;
                position.addScaledVector(normal, separation).toArray(a.position);
                otherPosition.addScaledVector(normal, -separation).toArray(b.position);
                const closing = this.velocity.fromArray(b.velocity).sub(this.otherPosition.fromArray(a.velocity)).dot(normal);
                if (closing <= 0) continue;
                this.velocity.fromArray(a.velocity).addScaledVector(normal, closing * .65).toArray(a.velocity);
                this.velocity.fromArray(b.velocity).addScaledVector(normal, -closing * .65).toArray(b.velocity);
                if (closing > 6) {
                    const damage = (closing - 6) * .85;
                    if (this.match.canDamage(a.id, b.id) === true) {
                        this.collisionDamage(a, Math.min(damage, a.stats.hull / 4), b.id, time);
                        this.collisionDamage(b, Math.min(damage, b.stats.hull / 4), a.id, time);
                    }
                }
            }
        }
    }

    fieldHit(actor, damage, cause, origin) {
        const pilot=this.match.players.get(actor.id);
        if(!pilot?.alive || pilot.actor!==actor)return;
        const applied=applyPilotWeaponHit(actor,damage,ENVIRONMENT,this.tick*MATCH_STEP);
        this.events.push({type:'hit',targetId:actor.id,position:[...actor.position],cause,
            origin,collapsed:applied.shield>0 && actor.shield<=0,...applied});
        if(applied.killed)this.recordDeath(actor.id,null,actor.life);
    }

    collisionDamage(actor, damage, ownerId, time) {
        const applied = applyPilotWeaponHit(actor, damage, ENVIRONMENT, time);
        this.events.push({ type: 'hit', targetId: actor.id, ownerId, position: [...actor.position], collision:true, collapsed:applied.shield>0 && actor.shield<=0, ...applied });
        if (applied.killed) this.recordDeath(actor.id, ownerId);
    }

    snapshot() {
        const actors = this.actors().map(actor => {
            const pilot = this.match.players.get(actor.id);
            const mountId = actor.activeLauncherMountId;
            const rack = actor.launcherMagazines[mountId];
            return {
                id: actor.id, name: pilot.name, team: pilot.team, life: actor.life,
                ack:this.inputs.get(actor.id)?.sequence, cm:actor.countermeasureCooldown,
                deployTicks: Math.max(0, actor.deployUntilTick - this.tick),
                justDeployed: this.tick - actor.deployUntilTick < 6,
                shipId: actor.shipId, variant: actor.variant, scale: actor.scale,
                position: [...actor.position], rotation: [...actor.rotation],
                velocity: [...actor.velocity], angularVelocity: [...actor.angularVelocity],
                throttle: actor.throttle, afterburning: actor.afterburning, dark:actor.dark,
                shield: actor.shield, maxShield: actor.stats.shield, hull: actor.hull, maxHull: actor.stats.hull,
                energy: actor.energy, weaponId: actor.weaponId, group: actor.activeGroup, missiles: actor.missiles,
                targetId: actor.targetId, lockProgress: actor.lockProgress ?? 0,
                rack: rack ? { mountId, rounds: rack.rounds, ready: actor.rackReady } : undefined,
            };
        });
        const projectiles = this.combat.projectiles.map(shot => ({
            id: shot.id, ownerId: shot.ownerId, targetId: shot.targetId, kind: shot.kind,
            weaponId: shot.weaponId, launcherId: shot.launcherId, position: Array.from(shot.position),
            velocity: Array.from(shot.velocity), life: shot.life, tint: shot.tint, salvo: shot.salvo, lostTrack: shot.lostTrack,
        }));
        return { tick: this.tick, box:this.box && {...this.box.state,route:this.box.route,scores:{...this.match.deliveries}}, remainingSeconds: this.match.remainingSeconds, actors, projectiles };
    }

    fittingFor(id) {
        const actor = this.match.players.get(id)?.actor;
        if (!actor) return;
        const fit = {life:actor.life,outfitting:actor.outfitting};
        // A pilot can plot before reaching the first marked wreck. Send
        // their own entry lane, never the positions of the other spawns.
        if(this.drift)fit.chart={...this.drift.chart,entry:this.drift.startFor(actor)};
        return fit;
    }
}
