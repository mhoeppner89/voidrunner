import { QUICK_RESPAWN_SECONDS } from './matchRoles.js';
import {confirmImpact, recordImpact, shieldCollapse} from '../combatFeedback.js';
import { matchPaint } from './matchPaint.js';
import { FlightSignals, LocalTurn } from './flightSignals.js';
import { FlareSalvo } from '../countermeasures.js';
import { hullExtents } from './matchProjectiles.js';
import { Vector3, Quaternion } from 'three';
import { SHIP_MOUNT_ANCHORS } from '../shipMounts.js';
import { arenaSite } from '../arenaSites.js';
import { SHIPS } from '../data.js';
import { coastInput } from '../flightDynamics.js';
import { FrameBudget } from '../frameBudget.js';
import { t } from '../i18n.js';
import { LAUNCHERS, WEAPONS, mountedGunEntries } from '../weapons.js';
import { updateMissileWarning } from '../weaponFlight.js';
import { observeFireControl } from '../fireControl.js';
import { MotionClock, MotionTrack } from './motion.js';
import { ARENA_LIMIT, MATCH_STEP } from './matchTiming.js';
import { createPilotFitting } from './pilotFitting.js';
import { matchClock } from './multiplayerView.js';

const RADAR_CONTACTS = new Set(['friendly','hostile','unknown','unresolved','formation','echo','intercept','missile','drift']);
const INPUT_EDGE_KEYS = ['throttleSet', 'weaponSelect', 'weaponCycle', 'launcherCycle', 'missile', 'radarPulse', 'transponder'];
const EVENT_POSITION = new Vector3();
const MUZZLE_ROTATION = new Quaternion();
const BEAM_END = new Vector3();

function factionFor(actor, team) {
    return team && actor?.team === team ? 'concord' : 'pirates';
}

export class MatchFlight {
    constructor(controller) {
        this.controller = controller;
        this.pendingActions = {};
        this.nextInputAt = 0;
        this.lastEdge = -1;
        this.sequence = 0;
        this.projectiles = new Map();
        this.projectileStamp = 0;
        this.shipsById = new Map();
        this.trackPool = [];
        this.matchTick = -1;
        this.clock = new MotionClock(controller.host);
        this.audioFlight = {combatCue: 'multi'};
        this.fittingLife = 0;
        // A finish is fixed for the round, even across a purchase or handoff.
        // Motion packets need no paint data. Bots keep their faction colours.
        this.liveries = new Map();
        this.botIds = new Set();
        for (const pilot of controller.state?.players ?? []) {
            if (pilot.bot) this.botIds.add(pilot.id);
            else this.liveries.set(pilot.id, matchPaint(pilot.paint));
        }
    }

    // The roster is known before the first live snapshot. Prepare each visible
    // finish once, including the faction paint used by bots.
    warmupActors() {
        const team = this.controller.localPilot()?.team;
        const actors = new Map();
        for (const pilot of this.controller.state.players) {
            const hullId = pilot.shipId ?? pilot.starterShipId;
            const variant = SHIPS[hullId]?.variant;
            if (!variant) continue;
            const faction = factionFor(pilot, team);
            // Bot paint can be chosen from the pilot ID by the renderer.
            const key = variant + '/' + faction + '/' + (pilot.bot ? 'bot-' + pilot.id : pilot.paint ?? 0);
            if (actors.has(key)) continue;
            actors.set(key, {
                id: pilot.id, variant, hullId, faction, team: pilot.team,
                matchPilot: true, livery: this.liveries.get(pilot.id),
                role: faction === 'pirates' ? 'pirate' : 'patrol', turretKinds: [],
                position: [0,0,0], rotation: [0,0,0,1], velocity: [0,0,0],
            });
        }
        return [...actors.values()];
    }

    attach(session) {
        this.session = session;
        this.turn=new LocalTurn();
        this.signals=new FlightSignals(session);
        this.center = [...session.save.player.position];
        session.save.player.mode = 'combat';
        const drift=this.controller.state?.settings?.mode==='drift';
        session.save.player.transponder = !drift;
        if(drift && this.controller.DriftFlight)this.signals.drift=new this.controller.DriftFlight(session);
    }

    clearControls() {
        this.session?.input?.onBlur?.();
        this.pendingActions={};
        this.firing=this.steering=this.boost=false;
        this.lastEdge=-1;
        this.nextInputAt=0;
    }

    resumeMotion() {
        this.clearControls();
        this.clock=new MotionClock();
        this.turn=new LocalTurn();
        this.predicted=undefined;
        this.session.lastFrame=performance.now();
    }

    setFitting(fit) {
        this.fit = fit;
        if(fit.chart)this.center=fit.chart.center;
    }

    selectTarget(id) {
        const ship = this.session?.ships.find(entry => entry.id === id && entry.hull > 0);
        if (ship) {
            if(this.signals.drift)this.signals.drift.selectedId=undefined;
            this.pendingActions.targetId = id;
        }
    }

    acquireTrack() {
        return this.trackPool.length ? this.trackPool.pop() : new MotionTrack();
    }

    releaseTrack(track) {
        if (!track) return;
        track.clear();
        if (this.trackPool.length < 256) this.trackPool.push(track);
    }

    advanceWorld(snapshot,previousTick) {
        this.session.save.world.time = snapshot.tick * MATCH_STEP;
        this.session.renderer.updateWorld(Math.max(0, snapshot.tick - Math.max(0, previousTick)) * MATCH_STEP);
    }

    updateSnapshot(snapshot, time) {
        const { session, controller } = this;
        if (!session || snapshot.tick <= this.matchTick) return;
        const previousTick = this.matchTick;
        this.matchTick = snapshot.tick;
        const restart = this.clock.receive(snapshot.tick,time);
        this.advanceWorld(snapshot,previousTick);
        controller.remainingSeconds = snapshot.remainingSeconds;
        const actors = snapshot.actors;
        const localId = controller.localId;
        let me;
        for (let i = 0; i < actors.length; i++) {
            if (actors[i].id === localId) { me = actors[i]; break; }
        }
        const enteredJump = me?.deployTicks > 0 && me.life !== this.me?.life;
        const exitedJump = me && me.life === this.me?.life && this.me.deployTicks > 0 && me.deployTicks === 0;
        if (exitedJump) session.finishDeployment();
        if (restart || this.me?.life !== me?.life || exitedJump) this.cameraTrack?.clear();
        if (me) (this.cameraTrack ??= new MotionTrack()).push(snapshot.tick,me);
        this.me = me;
        this.updateLocalPilot(me);
        const sensor=snapshot.sensor;
        if(sensor){
            const world=session.save.world;
            if(sensor.readyAt>world.time && sensor.readyAt!==world.pulseReadyAt)session.audio.play('scan',.7);
            if(sensor.warning && sensor.warning.until!==session.radarWarning?.until){
                session.audio.play('radar-jam',.45);
                session.setMonitorStatus(t('RADAR SWEEP DETECTED'),2200);
            }
            world.pulseReadyAt=sensor.readyAt;
            world.pulseExposure=sensor.pulseExposure;
            session.radarWarning=sensor.warning;
            session.pulseEchoes=sensor.echoes;
            session.formationReturns=sensor.returns;
            session.formationExposure=sensor.exposure;
        }
        this.signals.update(snapshot.box,snapshot.tick);
        this.signals.updateCalls(snapshot.calls,me);
        this.signals.drift?.update(controller,snapshot.tick,me);
        if(me && this.fittingLife===me.life)this.turn.reconcile(me,session.playerStats(),time);
        const oldShips = this.oldShips ??= new Map();
        const ships = session.ships;
        for (let i = 0; i < ships.length; i++) oldShips.set(ships[i].id, ships[i]);
        const shipsById = this.shipsById;
        shipsById.clear();
        const team = controller.localPilot()?.team;
        let shipCount = 0;
        for (let i = 0; i < actors.length; i++) {
            const actor = actors[i];
            if (actor.id === localId || actor.deployTicks > 0) continue;
            const previous = oldShips.get(actor.id);
            const livePrevious = previous?.life === actor.life ? previous : undefined;
            const hostile = !team || team !== actor.team;
            const ap = actor.position, ar = actor.rotation;
            let ship;
            if (livePrevious) {
                oldShips.delete(actor.id);
                const track = livePrevious.track ?? this.acquireTrack();
                if (restart) track.clear();
                track.push(snapshot.tick, actor);
                const pos = livePrevious.position, rot = livePrevious.rotation;
                Object.assign(livePrevious, actor);
                livePrevious.position = pos;
                livePrevious.rotation = rot;
                pos[0] = ap[0]; pos[1] = ap[1]; pos[2] = ap[2];
                rot[0] = ar[0]; rot[1] = ar[1]; rot[2] = ar[2]; rot[3] = ar[3];
                livePrevious.track = track;
                livePrevious.identifiedByPlayer = actor.identifiedByPlayer ?? true;
                livePrevious.scanned = actor.scanned ?? true;
                livePrevious.role = hostile ? 'pirate' : 'patrol';
                livePrevious.hostile = hostile;
                livePrevious.faction = factionFor(actor, team);
                livePrevious.arenaFriendlyObjective = !hostile;
                livePrevious.engineThrust = actor.throttle;
                livePrevious.burning = actor.afterburning;
                // Missing optional fields in a wire snapshot clear the previous values.
                livePrevious.targetId = actor.targetId;
                livePrevious.rack = actor.rack;
                livePrevious.ack = actor.ack;
                livePrevious.angularVelocity = actor.angularVelocity;
                livePrevious.cm = actor.cm;
                livePrevious.energy = actor.energy;
                livePrevious.missiles = actor.missiles;
                livePrevious.weaponId = actor.weaponId;
                livePrevious.group = actor.group;
                livePrevious.lockProgress = actor.lockProgress ?? 0;
                ship = livePrevious;
            } else {
                const track = this.acquireTrack();
                track.push(snapshot.tick, actor);
                ship = {
                    ...actor, matchPilot: true, matchBot: this.botIds.has(actor.id), livery: this.liveries.get(actor.id),
                    identifiedByPlayer: actor.identifiedByPlayer ?? true, scanned: actor.scanned ?? true,
                    role: hostile ? 'pirate' : 'patrol', hostile, faction: factionFor(actor, team),
                    arenaFriendlyObjective: !hostile, playerSensorAwareness: 1,
                    jumpArrivalAt: actor.justDeployed ? snapshot.tick * MATCH_STEP : undefined,
                    engineThrust: actor.throttle, burning: actor.afterburning,
                    track, position: [ap[0], ap[1], ap[2]], rotation: [ar[0], ar[1], ar[2], ar[3]],
                    lastSeenPosition: undefined,
                    lastSeenAt: undefined,
                };
            }
            ships[shipCount++] = ship;
            shipsById.set(actor.id, ship);
        }
        ships.length = shipCount;
        // Only new authoritative velocities count as observations. Render
        // interpolation and repeated display frames must not change the fit.
        const tracked = me && !me.deployTicks && shipsById.get(me.targetId);
        observeFireControl(session, tracked, tracked && session.playerStats().fireControlTier, session.save.world.time);
        for (const removed of oldShips.values()) this.releaseTrack(removed.track);
        oldShips.clear();
        this.updateProjectiles(snapshot.projectiles,restart);
        return enteredJump || exitedJump;
    }

    updateLocalPilot(me) {
        const { session } = this;
        const player = session.save.player;
        if (!me) {
            this.pendingActions = {};
            player.hull = 0;
            player.currentTargetId = undefined;
            session.afterburning = false;
            return;
        }
        const newLife = this.fittingLife !== me.life;
        if (newLife && this.fit?.life === me.life) {
            session.renderer.endPilotLoss?.();
            const fitting = createPilotFitting(me.shipId, this.fit.outfitting);
            if (fitting) {
                Object.assign(player, fitting.player);
                player.shipPaints = { [me.shipId]: this.liveries.get(me.id) ?? 'original' };
                this.fittingLife = me.life;
                this.controller.loss = session.impactLog = undefined;
                session.shieldBreakFeedbackAt = session.targetShieldFeedbackAt = undefined;
                this.guns = mountedGunEntries(player);
                this.predicted = undefined;
                this.nextCue = 0;
                session._statsDirty = true;
                session.ui.setCockpitShip(me.shipId);
            }
        }
        // The ship may appear in a snapshot just before its reliable fit.
        if (this.fittingLife !== me.life) return;
        player.prevPosition.set(newLife ? me.position : player.position);
        player.prevRotation.set(newLife ? me.rotation : player.rotation);
        const mp = me.position, mr = me.rotation;
        if (player.position) {
            player.position[0] = mp[0]; player.position[1] = mp[1]; player.position[2] = mp[2];
        } else player.position = [mp[0], mp[1], mp[2]];
        if (player.rotation) {
            player.rotation[0] = mr[0]; player.rotation[1] = mr[1]; player.rotation[2] = mr[2]; player.rotation[3] = mr[3];
        } else player.rotation = [mr[0], mr[1], mr[2], mr[3]];
        player.countermeasureCooldown = me.cm ?? 0;
        player.velocity = me.velocity;
        player.angularVelocity = me.angularVelocity;
        player.transponder = !me.dark;
        player.throttle = me.throttle;
        player.hull = me.hull;
        player.shield = me.shield;
        player.energy = me.energy;
        player.missiles = me.missiles;
        player.currentTargetId = me.targetId ?? undefined;
        player.credits = this.controller.localPilot()?.credits ?? 0;
        player.mode = 'combat';
        const groups = player.outfitting.loadouts[player.shipId].fireGroups;
        if (me.group) groups.activeGroup = me.group;
        if (me.rack && player.launcherMagazines[me.rack.mountId]) {
            player.activeLauncherMountId = me.rack.mountId;
            player.launcherMagazines[me.rack.mountId].rounds = me.rack.rounds;
        }
        session.rackProgress = me.lockProgress;
        session.rackReady = me.rack?.ready === true;
        session.afterburning = me.afterburning;
        session.renderer.setTarget?.(player.currentTargetId);
    }

    updateProjectiles(shots,restart) {
        const { controller, session, projectiles } = this;
        const store = session.projStore;
        const list = session.projectiles;
        const localId = controller.localId;
        const shipsById = this.shipsById;
        const seenTick = ++this.projectileStamp;
        let localTeam;
        let count = 0;
        for (let i = 0; i < shots.length; i++) {
            const shot = shots[i];
            let entry = projectiles.get(shot.id);
            if (entry) {
                store.snapshot(entry.slot);
                if (!entry.track) entry.track = this.acquireTrack();
                else if (restart) entry.track.clear();
            } else {
                const own = shot.ownerId === localId;
                const owner = own ? undefined : shipsById.get(shot.ownerId);
                if (!own && localTeam === undefined) localTeam = controller.localPilot()?.team ?? null;
                entry = {
                    id: shot.id, slot: store.alloc(), kind: shot.kind, launcherId: shot.launcherId, tint: shot.tint,
                    ownerId: own ? 'player' : shot.ownerId,
                    faction: own ? 'player' : factionFor(owner, localTeam),
                    hitWeapon: LAUNCHERS[shot.launcherId] ?? WEAPONS[shot.weaponId],
                    salvo: shot.salvo,
                    track: this.acquireTrack(),
                    seenTick: 0,
                };
                projectiles.set(shot.id, entry);
            }
            entry.seenTick = seenTick;
            entry.track.push(this.matchTick, shot);
            const p = shot.position, v = shot.velocity;
            store.setPos(entry.slot, p[0], p[1], p[2]);
            store.setVel(entry.slot, v[0], v[1], v[2]);
            if (entry.life === undefined) store.snapshot(entry.slot);
            entry.life = shot.life;
            entry.targetId = shot.targetId === localId ? 'player' : shot.targetId;
            entry.lostTrack = shot.lostTrack;
            list[count++] = entry;
        }
        list.length = count;
        if (projectiles.size > count) {
            for (const [id, old] of projectiles) {
                if (old.seenTick === seenTick) continue;
                store.free(old.slot);
                this.releaseTrack(old.track);
                projectiles.delete(id);
            }
        }
    }

    // `nearest` asks for the closest opponent and never for a component of one.
    targets(nearest) { return this.session.ships; }

    cycleTarget(nearest) {
        const { session } = this;
        const player = session.save.player;
        const distance = ship => Math.hypot(...ship.position.map((value, index) => value - player.position[index]));
        const candidates = this.targets(nearest).filter(ship => ship.hull > 0 && distance(ship) <= session.playerStats().radarRange * 1.45);
        candidates.sort((a, b) => Number(b.hostile) - Number(a.hostile) || distance(a) - distance(b));
        const drift=this.signals?.drift;
        if(nearest){
            if(!candidates[0]?.hostile)return session.setMonitorStatus?.(t('NO HOSTILE IN SENSOR RANGE'));
            if(drift)drift.selectedId=undefined;
            this.pendingActions.targetId=candidates[0].id;
            return;
        }
        const ships=candidates.length;
        if(drift?.contacts)candidates.push(...drift.contacts);
        if (!candidates.length) return;
        const current=drift?.selectedId ?? this.pendingActions.targetId ?? player.currentTargetId;
        const index = (candidates.findIndex(c => c.id === current)+1)%candidates.length;
        if(index>=ships)return drift.select(candidates[index],this);
        if(drift)drift.selectedId=undefined;
        this.pendingActions.targetId=candidates[index].id;
    }

    frame(session, now) {
        if (this.session !== session || this.controller.suspended || this.controller.waitingFrame!=null) return;
        const workStart = performance.now();
        const dt = Math.max(0, Math.min(.1, (now - session.lastFrame) / 1000));
        session.lastFrame = now;
        const modal = session.ui.isModalOpen;
        session.input.setGamepadBlocked(modal || session.ui.controller?.blocksFlight || !this.me);
        const actions = session.input.getActions(false, true);
        const drift=this.signals?.drift;
        if (actions.pause || (!modal && this.me && (actions.shipMenu || actions.map || actions.controllerDisconnected || drift && actions.jettison)))
            this.controller.flightMenu(actions.pause||actions.controllerDisconnected?'options':actions.map?'course':'hold');
        const flying = this.controller.live && this.me && !(this.me.deployTicks > 0)
            && !session.ui.isModalOpen && document.hasFocus();
        if(!flying)drift?.control.cancel();
        if (flying) {
            session.ui.updateCockpitKit(dt, actions);
            if(drift){
                if(coastInput(drift.coasting,actions)!==Boolean(drift.coasting))this.toggleCoast();
                if(actions.device)drift.useTool(this.controller);
                if(actions.navNext)drift.cycleCourse();
                drift.interact(this.controller,actions,now);
            }else if(actions.autopilot && this.me.team){
                this.controller.radio(this.signals.reply(this.me));
            }
            if(this.signals.box?.carrier===this.me.id)actions.afterburner=false;
            actions.flightAssist=!drift?.coasting && session.save.settings.flightAssist;
            session.precisionAim.update(session, actions, dt);
            actions.enhancedAim = session.precisionAim.projectileTarget !== undefined;
            this.turn.draw(session.save.player,session.playerStats(),actions,now,dt);
        }
        if (this.me?.deployTicks > 0) this.pendingActions = {};
        else if (this.controller.live && this.me) this.sendInput(flying ? actions : {}, session.save.settings, now);
        if (this.matchTick < 0) return;
        this.fan?.advance(dt);
        this.updateAudio(dt);
        // Input (including local turn prediction) stays at display cadence.
        // Only sample the other poses on frames we're actually going to draw.
        const revision = session.renderer.renderRevision ?? 0;
        let drew = false;
        const budget = session.renderBudget ??= new FrameBudget();
        if (session.ui.isModalOpen) {
            budget.reset();
            if (session.lastRenderRevision !== revision) session.syncRender(0, now);
        } else {
            const touch = session.renderer.touchDevice;
            const mode = session.save.settings.powerMode;
            const renderDt = budget.take(now, budget.target(mode, touch));
            if (renderDt !== null) {
                drew = true;
                this.sampleMotion(now);
                session.syncRender(renderDt, now);
            }
            if (mode === 'auto') budget.observe(now, performance.now() - workStart, renderDt !== null, touch);
        }
        const loss = session.renderer.pilotLoss;
        if (drew && loss?.outside && loss.age > 1 && this.controller.localPilot()?.roleId) {
            const shell = session.renderer.shell;
            const status = this.relaunchStatus(now);
            if (shell && shell.dataset.relaunch !== status) shell.dataset.relaunch = status;
        }
        const showSignals = !session.ui.isModalOpen && !this.me?.deployTicks && !!this.me;
        if (drew || this.showSignals !== showSignals) this.signals.display(this.me,showSignals);
        this.showSignals = showSignals;
        session.lastRenderRevision = revision;
    }

    sampleMotion(now) {
        const tick = this.clock.read(now);
        this.signals?.drift?.animate(tick);
        const {session} = this;
        if (this.me && this.fittingLife === this.me.life)
            this.cameraTrack.sample(tick, session.save.player.position);
        for (const ship of session.ships) ship.track.sample(tick,ship.position,0,ship.rotation);
        for (const shot of session.projectiles) shot.track.sample(tick,session.projStore.pos,3*shot.slot);
        // These are already interpolated. The match worker retains every
        // authoritative position, hit decision and sensor test.
        session.simAccumulator = MATCH_STEP;
    }

    toggleCoast() {
        const drift=this.signals?.drift;
        if(!drift)return;
        drift.coasting=!drift.coasting;
        if(drift.coasting)this.pendingActions.throttleSet=0;
        this.nextInputAt=0;
    }

    sendInput(actions, settings, now) {
        const flightAssist=this.signals?.drift?.coasting?false:settings.flightAssist;
        if (actions.targetNext || actions.targetNearestHostile) this.cycleTarget(actions.targetNearestHostile);
        const edges = this.pendingActions;
        for (let i = 0; i < INPUT_EDGE_KEYS.length; i++) {
            const key = INPUT_EDGE_KEYS[i];
            const val = actions[key];
            if (val !== undefined && val !== false && (key === 'throttleSet' || val)) edges[key] = val;
        }
        const trigger=!!actions.fire!==!!this.firing;
        this.firing=!!actions.fire;
        const steering=!!(actions.pitch || actions.yaw || actions.roll);
        const change=steering!==!!this.steering || !!actions.afterburner!==!!this.boost;
        this.steering=steering;
        this.boost=!!actions.afterburner;
        let hasEdge = false, immediate = trigger;
        for (const key in edges) {
            hasEdge = true;
            if (key !== 'throttleSet') immediate = true;
        }
        if(now+.5<this.nextInputAt && !immediate && !change)return;
        // Only anticipate the first muzzle flash. Fire rate, rounds, hits and
        // energy come from the host. A matching echo still paints the beam.
        if (trigger && this.firing && now >= this.nextCue && !edges.weaponSelect && !edges.weaponCycle) {
            const gun = this.guns?.find(g => g.weaponId === this.me.weaponId);
            const player = this.session.save.player;
            const anchor = SHIP_MOUNT_ANCHORS[player.shipId]?.guns[gun?.index];
            if (anchor && this.me.energy >= gun.weapon.energyCost) {
                const muzzle = EVENT_POSITION.fromArray(anchor).multiplyScalar(this.me.scale ?? 1)
                    .applyQuaternion(MUZZLE_ROTATION.fromArray(player.rotation)).add(BEAM_END.fromArray(player.position));
                this.session.renderer.spawnMuzzleFlash(muzzle.x, muzzle.y, muzzle.z);
                this.session.audio.play(gun.weapon.audioKey ?? (gun.weapon.kind === 'beam' ? 'beam' : 'laser'), .75);
                this.nextCue = now + gun.weapon.cooldown * 1000;
                this.predicted = { mount:gun.mount.id, until:now + 220 };
            }
        }
        // Follow the display phase instead of rounding every 33.33 ms
        // deadline up to the next refresh on 60, 90 and 120 Hz phones.
        const interval=1000/30;
        if(now+.5>=this.nextInputAt)
            this.nextInputAt=(now-this.nextInputAt<interval ? this.nextInputAt : now)+interval;
        if (hasEdge) this.pendingActions = {};
        const packet = hasEdge ? {
            life: this.me.life, sequence: this.sequence++, ...edges,
            pitch: actions.pitch, yaw: actions.yaw, roll: actions.roll, throttleDelta: actions.throttleDelta,
            fire: actions.fire, afterburner: actions.afterburner, flightAssist,
            aimAssist: actions.enhancedAim ? 'enhanced' : settings.aimAssist !== 'off' && settings.aimAssist !== false,
        } : {
            life: this.me.life, sequence: this.sequence++,
            pitch: actions.pitch, yaw: actions.yaw, roll: actions.roll, throttleDelta: actions.throttleDelta,
            fire: actions.fire, afterburner: actions.afterburner, flightAssist,
            aimAssist: actions.enhancedAim ? 'enhanced' : settings.aimAssist !== 'off' && settings.aimAssist !== false,
        };
        this.turn?.sent(packet,now);
        // A later held sample must never overtake a reliable tap, release,
        // target or throttle setting. Resume disposable packets after its ack.
        if(trigger || hasEdge)this.lastEdge=packet.sequence;
        this.controller.sendInput(packet,this.lastEdge>(this.me.ack??-1));
    }

    updateAudio(dt) {
        const { session, audioFlight } = this;
        const player = session.save.player;
        const stats = session.playerStats();
        const alive = player.hull > 0;
        updateMissileWarning(audioFlight, alive ? session.projectiles : null, session.projStore, player, session.audio.outputLatency?.() ?? 0);
        if (audioFlight.missileBreak) session.ui.flashBreakCue?.();
        const pv = player.velocity;
        audioFlight.speed = Math.min(1.4, Math.hypot(pv[0], pv[1], pv[2]) / Math.max(1, stats.maxSpeed));
        audioFlight.hyper = this.me?.deployTicks > 0;
        audioFlight.shield = player.shield / Math.max(1, stats.shield);
        let hostileLock = 0, hostileCount = 0;
        const ships = session.ships;
        const localId = this.controller.localId;
        for (let i = 0; i < ships.length; i++) {
            const ship = ships[i];
            if (!ship.hostile) continue;
            hostileCount++;
            if ((ship.lockTargetId ?? ship.targetId) === localId && ship.lockProgress > hostileLock)
                hostileLock = ship.lockProgress;
        }
        audioFlight.lockState = audioFlight.trackingMissile ? 'missile' : hostileLock === 1 ? 'locked' : hostileLock > 0 ? 'acquiring' : 'off';
        session.ui.cockpitArtwork?.setHardware(audioFlight.lockState, !this.me?.dark, true, alive && !session.ui.isModalOpen);
        session.audio.update(dt, alive ? player.throttle : 0, alive && session.afterburning, 1 - player.hull / Math.max(1, stats.hull),
            hostileCount, arenaSite(this.controller.state.settings.siteId).environment, 0, audioFlight);
    }

    presentEvents(events) {
        const session = this.session;
        if (!session) return;
        for (const event of events) {
            if(!event.position){this.signals.receive(event,this.controller);continue;}
            const [x, y, z] = event.position;
            const own = event.ownerId === this.controller.localId;
            const weapon = WEAPONS[event.weaponId] ?? LAUNCHERS[event.weaponId];
            if(event.type==='flare'){
                const fan=this.fan??=new FlareSalvo();
                fan.fire(event);
                session.renderer.showFlareSalvo(fan);
                if(own)session.audio.playCockpit?.('flare-dispense');
            }else if (event.type === 'death') {
                const local = event.targetId === this.controller.localId;
                const victim = local ? this.me : session.ships.find(ship => ship.id === event.targetId);
                const pilot = this.controller.state.players.find(entry => entry.id === event.targetId);
                const ship = {
                    id: event.targetId, matchPilot: true, livery: this.liveries.get(event.targetId), variant: event.variant ?? victim?.variant,
                    faction: local ? 'player' : factionFor(pilot, this.controller.localPilot()?.team),
                    position: event.position, rotation: event.rotation ?? victim?.rotation,
                    velocity: event.velocity ?? victim?.velocity,
                };
                if (!local || !session.renderer.beginPilotLoss?.(session,ship,true)) {
                    const explosion = session.renderer.spawnExplosion(ship.position, !own, 1.35, ship.velocity);
                    explosion.followObject = session.renderer.spawnPilotWreck(ship, 1.35);
                    session.playWorldSound('explosion', 1, x, y, z);
                }
                session.cockpitFlash('blast',event.position,1.35);
                if(local)this.controller.lossAt=performance.now();
                if (own && event.points) session.setOwnMonitorStatus(t('+{points} POINTS', { points: event.points }), 2400);
            } else if (event.type==='rupture' && event.position) {
                session.renderer.spawnExplosion(event.position,true,2.4);
                session.playWorldSound('explosion',.95,...event.position);
            } else if (event.type === 'beam' || event.type === 'shot') {
                if (event.type === 'beam' && event.end) {
                    session.renderer.showCombatBeam(`${event.ownerId}:${event.mountId}`, EVENT_POSITION.set(x, y, z),
                        BEAM_END.fromArray(event.end), own ? 0x7cffff : 0xff7050, own ? session.save.player : undefined);
                }
                if (own && WEAPONS[event.weaponId]) {
                    const now = performance.now();
                    this.nextCue = now + weapon.cooldown * 1000;
                    if (this.predicted?.mount === event.mountId && now <= this.predicted.until) {
                        this.predicted = undefined;
                        continue;
                    }
                }
                session.renderer.spawnMuzzleFlash(x, y, z);
                const sound = weapon?.audioKey ?? (event.type === 'beam' ? 'beam' : LAUNCHERS[event.weaponId] ? 'missile' : 'laser');
                if (own) session.audio.play(sound, .75);
                else session.playWorldSound(sound, .7, x, y, z);
            } else if (event.type === 'impact') {
                if(!session.ships.some(s=>s.id===event.targetId) && event.targetId!==this.controller.localId)
                    session.renderer.spawnImpact(event.position, 0xffc36a, Boolean(LAUNCHERS[event.weaponId]));
            } else if (event.type === 'hit' && event.targetId === this.controller.localId) {
                const from = session.ships.find(a=>a.id===event.ownerId)?.position ?? event.origin;
                if(event.hull)session.cockpitHullHit(event.hull,event.position,from);
                if(event.shield)session.cockpitFlash('shield',from??event.position,event.shield);
                if(event.cause==='sentry')session.setOwnMonitorStatus(t('SENTRY HIT'),1300);
                if(event.disrupted)session.setOwnMonitorStatus(t('WEAPONS DISRUPTED'),1500);
                const amount = event.shield + event.hull;
                session.kickCamera((amount - 6) / 34);
                const collapsed = event.collapsed && shieldCollapse(session,true);
                if (collapsed) session.audio.playCockpit('shieldBreak',1);
                if (!collapsed || event.hull) session.audio.playCockpit(event.hull ? 'hit' : 'shield',.85);
                const beam=weapon?.kind==='beam';
                if(beam || amount>1.5)session.haptics?.pulse(beam?40:Math.min(160,45+amount*2),event.hull ? .65 : .3,.5,beam?1:2,beam?0:Math.min(90,18+amount*2));
                const cause = event.collision ? 'collision' : LAUNCHERS[event.weaponId] ? 'missile strike' : 'weapons fire';
                const loss = recordImpact(session,event.shield,event.hull,cause,weapon,event.ownerId,event.killed);
                if (loss) {
                    if(event.cause==='sentry'||event.cause==='radiation')loss.kind=event.cause;
                    loss.attacker = this.controller.state.players.find(p=>p.id===event.ownerId)?.name ?? loss.attacker;
                    this.controller.loss = loss;
                }
            }else if(event.type==='hit'){
                const victim=session.ships.find(a=>a.id===event.targetId);
                const origin=own?session.save.player.position:session.ships.find(a=>a.id===event.ownerId)?.position;
                if(victim && weapon)session.renderer.weaponImpact(victim,hullExtents(victim),event.position,origin,weapon,weapon.tint??0xffbd63,!!LAUNCHERS[event.weaponId]);
                if (own && event.collapsed && !event.killed && event.targetId === session.save.player.currentTargetId)
                    shieldCollapse(session,false);
                if (own && !event.collision) confirmImpact(session,event.hull,weapon);
            }
        }
    }

    relaunchStatus(now) {
        const seconds = Math.ceil(QUICK_RESPAWN_SECONDS - (now - this.controller.lossAt) / 1000);
        return seconds > 0 ? t('RELAUNCH IN {seconds} S', { seconds }) : t('RELAUNCHING');
    }

    decorateHud(model) {
        const { controller, session } = this;
        const site = arenaSite(controller.state.settings.siteId);
        const player = session.save.player;
        model.multiplayer = true;
        const pilot = controller.localPilot();
        if (pilot?.roleId && !pilot.alive) {
            model.ownMonitorStatus = this.relaunchStatus(performance.now());
        }
        const team=pilot?.team;
        const box=this.signals.box;
        if(this.signals.drift)this.signals.drift.hud(model,matchClock(controller.remainingSeconds));
        else if(team){
            if (this.me) this.signals.decorateWing(model,this.me,this.shipsById);
            model.wingCall=this.me && this.signals.button(this.me,this.shipsById.get(player.currentTargetId));
            const totals=controller.state.standings.teams;
            const score=team=>box?.scores[team]??totals.find(a=>a.id===team)?.score??0;
            const ours=score(team),theirs=score(team==='red'?'blue':'red');
            model.ownMonitorStatus ||= (box ? t('BOX') : matchClock(controller.remainingSeconds))+' · '+ours+' / '+theirs;
        }
        model.zone = this.signals.drift?t('The Drift'):t(site.name);
        model.navName = this.signals.drift?.destinationName??model.zone;
        model.navDistance = this.signals.drift?model.target?.distance??0:0;
        model.hyperdriveReady = false;
        model.hyperdriveStatus = undefined;
        model.contacts = model.contacts.filter(contact => RADAR_CONTACTS.has(contact.type) || contact.surveyed);
        if (model.target?.kind === 'ship') {
            const target = this.shipsById.get(player.currentTargetId) ?? session.ships.find(ship => ship.id === player.currentTargetId);
            if (target?.identifiedByPlayer) {
                model.target.subtitle = SHIPS[target.shipId]?.name ?? '';
                model.target.readout = this.signals.drift ? t(target.team==='talons'?'Red Talons':target.team==='crew'?'Crew':'Rival') : target.team ? t(target.team === 'red' ? 'Red team' : 'Blue team').toUpperCase() : t('OPPONENT');
            }
        }
        const mark=this.signals.assignment ?? this.signals.teamMark;
        if (mark?.target && mark.target===player.currentTargetId && model.target?.kind==='ship')
            model.target.readout=t('FOCUS FIRE');
        const pp = player.position, cc = this.center;
        const distance = Math.hypot(pp[0] - cc[0], pp[1] - cc[1], pp[2] - cc[2]);
        const time = matchClock(controller.remainingSeconds);
        const points = controller.localPilot()?.score ?? 0;
        model.ownMonitorStatus ||= distance > (this.fit?.chart?.limit??ARENA_LIMIT) - 150
            ? t('ARENA EDGE · {time}', { time }) : t('{time} · {points} PTS', { time, points });
    }
}
