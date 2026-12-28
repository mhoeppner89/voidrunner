import {spendEnergy} from './combatResources.js';
import {groupRadio} from './combatRadio.js';
import {advanceFleet, assignFleet, checkpointFleet, defeated, departFleet, fleetHulls, fleetPlan, startFleet} from './careerFleet.js';
import {routePirateHulls, clearDistressInbound, forcePending, routeRoster} from './distressWaves.js';
import {careerLootTier, strengthenHostileFighter} from './careerDanger.js';
import {driveRecoveryRemaining, hostileEntry} from './combatTravel.js';
import {t} from './i18n.js';
import {protectConvoy} from './marketEvents.js';
import {recordDeed} from './worldDeeds.js';
import {SKIRMISH_THANKS} from './routeRadio.js';
import {restoreFighterDrive} from './weaponFlight.js';
// Recurring distress encounters: scheduling, actors, assistance and the
// exactly-once settlement of each event.
//
// The encounter is deliberately cheap when nobody is near it: a signal is a
// single save record, actors only spawn once the player resolves the contact,
// and all checks run at 2 Hz. One unresolved encounter exists at a time.
import * as THREE from '../../vendor/three.module.min.js';
import {combatWreckNode} from './careerLoot.js';
import {placeWreck} from './lootSeparation.js';
import {LOCATIONS, marketLocationIdsForSystem} from './data.js';
import {activateMission, dangerPay} from './missions.js';
import {recordSortieCredit} from './careerMetrics.js';
import {cargoFree, liveBid} from './economy.js';
import {isTutorialGuided} from './tutorialCampaign.js';
import {shipVsObstacle} from './shipCollision.js';
import {clamp, formatCredits, seededRandom} from './random.js';
import {
    recorderLeadText, routeTerms,
    DISTRESS_ANSWER_RANGE, DISTRESS_BEACON_FAIL_RANGE, DISTRESS_BEACON_RANGE, DISTRESS_DISCOVER_RANGE,
    DISTRESS_ESCORT_BURST, DISTRESS_ESCORT_CLEAN_BONUS, DISTRESS_ESCORT_HALF_WIDTH, DISTRESS_ESCORT_LAG,
    DISTRESS_ESCORT_RANGE, DISTRESS_ESCORT_JOIN_RANGE, DISTRESS_ESCORT_SPINUP, DISTRESS_FIRST_MAX, DISTRESS_FIRST_MIN,
    DISTRESS_GAP_MAX, DISTRESS_GAP_MIN, DISTRESS_REPAIR_RANGE, DISTRESS_RETALIATION_TIME,
    DISTRESS_REWARD_PER_SURVIVOR, DISTRESS_SIGNAL_MAX_DISTANCE, DISTRESS_SIGNAL_MIN_DISTANCE,
    DISTRESS_SIGNAL_TIMEOUT, DISTRESS_TYPE_COOLDOWN,
    DISTRESS_INTERCEPT_COUNT, DISTRESS_TRANSFER_RANGE, DISTRESS_TRANSFER_SPEED, DISTRESS_WORK_SECONDS, DISTRESS_VARIANTS, createDistressRecord,
    distressEnding, distressIntercept, distressLabel, distressObjective, distressOpenLine, distressPickupLine, distressRoster,
    distressSetup, distressText, distressVariant, normalizeDistress,
} from './distressData.js';
import {helpedCaptains, situationHail, situationOf} from './distressSituations.js';
import {
    chooseSituation, closeSituation, convoyMessage, convoyReward, deliverRelief, discoverSituation, pinSituation, restoreSituationShip,
    situationDefeat, situationHit, situationLoot, situationPeople, situationResult, situationTarget, startPrize, stepSituation, supportReward, tickSituation,
} from './distressScenes.js';

const SECTOR_RANGE=8000;
const near = (a, b, radius) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= radius;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// Distance from a point to a polyline, clamped to the first and last segment.
// The escort corridor is a swept tube around these segments rather than a row
// of checkpoint spheres, so cutting a corner is not free.
const routeScratch = {index: 0, distance: Infinity, t: 0};
function routeProgress(route, point) {
    // One shared result: this runs twice per 60 Hz step while an escort is
    // active, and a fresh {index,distance,t} object would be pure GC churn.
    const best = routeScratch;
    best.index = 0;
    best.distance = Infinity;
    best.t = 0;
    for (let index = 0; index < route.length - 1; index++) {
        const a = route[index], b = route[index + 1];
        const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
        const lengthSq = abx * abx + aby * aby + abz * abz || 1;
        let t = ((point[0] - a[0]) * abx + (point[1] - a[1]) * aby + (point[2] - a[2]) * abz) / lengthSq;
        t = Math.max(0, Math.min(1, t));
        const dx = point[0] - (a[0] + abx * t), dy = point[1] - (a[1] + aby * t), dz = point[2] - (a[2] + abz * t);
        const off = Math.hypot(dx, dy, dz);
        if (off < best.distance) {
            best.index = index;
            best.distance = off;
            best.t = t;
        }
    }
    return best;
}
const ESCORT_TRAIL_POINTS = 900;
const offset = (point, delta, yaw = 0) => {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    return [point[0] + delta[0] * cos + delta[2] * sin, point[1] + delta[1], point[2] - delta[0] * sin + delta[2] * cos];
};
const activeState = session => session.save?.world?.distress?.active;
const nowOf = session => Number(session.save?.world?.time) || 0;
const eventWrecks = (session, active) => Object.values(session.save.world.combatWrecks ?? {}).filter(entry => entry.distressEventId === active.id);
const eventShip = (session, active, key) => session.ships.find(ship => ship.distressEventId === active.id && ship.distressActor === key);
const liveEventShips = (session, active, filter = () => true) => session.ships.filter(ship => ship.distressEventId === active.id && ship.hull > 0 && filter(ship));
const outOfFight = ship => !ship || ship.hull <= 0 || ship.surrendered === true || ship.captured === true || ship.poweredDown === true;
const eventRaiders = (session, active) => session.ships.filter(ship => ship.distressEventId === active.id && ship.distressRole === 'pirate' && !outOfFight(ship) && !ship.breakOffAt);

function archive(session, active, outcome, reward, details = {}) {
    const data = session.save.world.distress;
    const lead = active.variant === 'recorder' && active.progress.recovered ? {
        port: active.progress.port, goods: distressSetup(active.variant, active.setup).commodity,
        price: active.progress.price, seenAt: active.createdAt,
    } : undefined;
    data.history.unshift({...(lead ? {lead} : {}), id: active.id, variant: active.variant, setup: active.setup, outcome, at: nowOf(session), reward: Math.max(0, Math.round(reward)), ...details});
    data.history = data.history.slice(0, 8);
}

function pay(session, active, reward) {
    if (active.progress?.betrayed) return 0;
    if (active.settlement.state === 'paid') return 0;
    const amount = Math.max(0, Math.round(Number(reward) || 0));
    if (amount > 0) {
        session.save.player.credits = Math.max(0, Number(session.save.player.credits) || 0) + amount;
        recordSortieCredit(session.save, amount, 'rescues');
        session.setOwnMonitorStatus?.(`+${formatCredits(amount)}`, 3400);
        session.audio?.play?.('purchase');
    }
    active.settlement.state = amount > 0 ? 'paid' : active.settlement.state;
    active.settlement.reward = amount;
    active.settlement.paidAt = nowOf(session);
    return amount;
}

function leaveActors(session, active) {
    const now = nowOf(session);
    for (const ship of session.ships) {
        if (ship.distressEventId !== active.id) continue;
        if (ship.distressVariant === 'sighting') ship.bountyValue = 0;
        ship.distressLeaving = true;
        ship.distressLeaveAt = now + 30;
        ship.distressUntil = 0;
        ship.hostile = false;
        ship.authorizedTarget = false;
        ship.targetId = undefined;
        ship.distressTargetId = undefined;
        ship.distressAggroTargetId = undefined;
        ship.distressAggroUntil = 0;
        ship.standingDown = true;
        ship.poweredDown = false;
        // Survivors leave under their own power instead of blinking out while
        // the player watches; the sweep retires them once they are clear.
        const away = [ship.position[0] - active.position[0], 160, ship.position[2] - active.position[2]];
        const length = Math.hypot(away[0], away[2]) || 1;
        ship.destination = [ship.position[0] + away[0] / length * 5000, ship.position[1] + 160, ship.position[2] + away[2] / length * 5000];
        ship.task = undefined;
    }
}

// Encounter props leave with the event. A wreck's derelict stays as scenery,
// but locked claim wrecks and abandoned jettisoned containers must not linger
// as an unmarked, endlessly lootable freebie.
function clearDistressProps(session, active) {
    for (const [id, wreck] of Object.entries(session.save.world.combatWrecks ?? {})) {
        if (wreck.distressEventId !== active.id) continue;
        if ((active.variant === 'wreck' || active.variant === 'recorder' && active.progress.recovered) && wreck.derelict) continue;
        // A transport lost to the solar front stays as a salvage scene: the
        // failure has to leave something in the world, not just a log line.
        if (wreck.distressPersistent) continue;
        delete session.save.world.combatWrecks[id];
        const index = session.wreckNodes?.findIndex(node => node.id === id) ?? -1;
        if (index >= 0) session.wreckNodes.splice(index, 1);
        session.renderer?.removeCombatLootNode?.(id);
        if (session.save.player?.currentTargetId === id) session.save.player.currentTargetId = undefined;
    }
}

function disposeEncounter(session, active, {outcome, reward = 0, message, farewell, tone = 'success', crew} = {}) {
    if (!active || !session.save.world.distress.active || session.save.world.distress.active.id !== active.id) return;
    // The event was the player's selected contact; a finished event must not
    // leave a dead id selected on the map, radar or target panel.
    if (session.save.player?.currentTargetId === active.id) session.save.player.currentTargetId = undefined;
    const amount = pay(session, active, reward);
    // Older disputes may already have paid an advance.
    const paid = Math.max(amount, active.settlement.state === 'paid' ? Number(active.settlement.reward) || 0 : 0);
    if (outcome === 'rescued' && active.variant === 'convoy') {
        recordDeed(session, 'rescue', active.caller);
        protectConvoy(session.save);
    }
    // Read the ending and the survivors while the ships and props still exist.
    const situation = situationOf(active), ending = situationResult(active, outcome, session.save);
    const rescued = active.progress?.betrayed ? [] : [...situationPeople(active),
        ...helpedCaptains(active, outcome, crew ?? liveEventShips(session, active, ship => ship.distressRole !== 'pirate' && !ship.hostile))];
    const details = {...(situation ? {situation} : {}), ...(ending ? {ending} : {}), ...(rescued.length ? {rescued} : {})};
    archive(session, active, outcome, paid, details);
    closeSituation(session, active, ending);
    // The objective monitor was showing this encounter; clear it rather than
    // leaving a finished rescue on the cockpit glass.
    session.setMonitorStatus?.('', 0);
    clearDistressInbound(session);
    if(active.force?.scale==='fleet')departFleet(session,active.force);
    else leaveActors(session, active);
    clearDistressProps(session, active);
    session.save.world.distress.active = null;
    session.save.world.distress.nextAt = nowOf(session) + DISTRESS_GAP_MIN + seededRandom(`${active.seed}:gap:${active.id}`)() * (DISTRESS_GAP_MAX - DISTRESS_GAP_MIN);
    if (message) session.ui?.pushEvent?.(distressText(message), tone, 5600, t('DISTRESS UPDATE'));
    if (farewell && session.playStoryLine) {
        const portrait = session.encounterPortraitForSpeaker?.(active.caller, undefined, active);
        // A baited call ends on the same channel it started: the voice that
        // lured the pilot in does not get a friendly send-off.
        session.playStoryLine(active.caller, distressText(farewell), active.variant === 'trap' ? 'hostile' : 'friendly', 6500, undefined, portrait,active.variant==='trap'?'stock-false-distress':'stock-distress');
    }
    reportOutcome(session, session.save.world.distress.history[0], active.caller, active.systemId, active.position);
    session.persistSave?.();
}

// One report for each finished call, after payment and the journal entry.
function reportOutcome(session, entry, caller, systemId, position) {
    if (!session.onDistressOutcome) return;
    const locationId = marketLocationIdsForSystem(systemId)
        .sort((a, b) => distance(position, LOCATIONS[a].position) - distance(position, LOCATIONS[b].position))[0];
    if (locationId) entry.port=locationId;
    session.onDistressOutcome({id: entry.id, variant: entry.variant, setup: entry.setup, situation: entry.situation, outcome: entry.outcome,
        ending: entry.ending, caller, systemId, locationId, reward: entry.reward, at: entry.at, rescued: (entry.rescued ?? []).map(person => ({...person}))});
}

export const DistressMethods = {
    initializeDistress() {
        if (this.arena) return;
        const data = normalizeDistress(this.save.world);
        // Repair old saves that were towed home while an encounter remained
        // active. Only use a recorded loss from after this signal began.
        const lastSortie=this.save.world.sortieHistory?.at(-1);
        if(this.save.player.dockedAt&&data.active&&lastSortie?.completedAt>=data.active.createdAt&&lastSortie.events?.some(event=>event.kind==='finished-loss'||event.kind==='finished-tutorial-recovery'))
            disposeEncounter(this,data.active,{outcome:'lost'});
        if (!data.active && data.nextAt <= 0) {
            const rng = seededRandom(`${this.save.world.seed}:distress:first:${Math.floor(nowOf(this))}`);
            data.nextAt = nowOf(this) + DISTRESS_FIRST_MIN + rng() * (DISTRESS_FIRST_MAX - DISTRESS_FIRST_MIN);
        }
        this.distressTickAt = 0;
        this.distressPickupAt = null;
        this.restoreDistressPickup = data.active?.progress.pickup ? data.active.id : undefined;
    },

    distressEligible() {
        if (this.arena || this.activeRace || this.save.player?.raceReturn) return false;
        if (this.save.player?.dockedAt || this.save.player?.hull <= 0) return false;
        if (this.playerDocking || this.galaxyJump) return false;
        if (isTutorialGuided(this.save)) return false;
        return true;
    },

    // Is there room for a new call right now? Autopilot is deliberately absent:
    // calls are picked up mid-hyperdrive, so the drive must not disqualify them.
    distressSectorBusy({cruiseIntercept=false}={}) {
        if (this.regularFight?.()) return true;
        if (this.raidReserve || this.waveOwner || this.warrantVisit?.() || !this.distressEligible() || this.activeFrigateEncounterNearby?.()) return true;
        if (this.ui?.adventure || this.ui?.isModalOpen) return true;
        // A scheduled intercept can be hundreds of thousands of units from
        // the last fight while its rockets are still alive at the departure site.
        const player = this.save.player.position;
        if (!cruiseIntercept && this.save.world.time < this.lastCombatAt + 9) return true;
        if (this.projectiles?.some(shot => shot.life > 0 && shot.targetId === 'player' &&
            (!cruiseIntercept || this.projStore.getPos(shot.slot,this.tmpP0).distanceToSquared(this.tmpP1.fromArray(player)) <= SECTOR_RANGE**2))) return true;
        if (this.activeMug?.() || this.hyperdriveEncounterAt != null || this.missionCommsActive?.()) return true;
        if (['available', 'fighting'].includes(this.save.world.exploration?.finale)
            && this.ships.some(ship => ship.explorationGroup === 'salvagers' && ship.hull > 0)) return true;
        if (this.ships.some(ship => ship.hull > 0 && !ship.captured && !ship.surrendered &&
            (ship.jumpPursuit || ship.inspection || ship.pendingMug || ship.search ||
                (ship.hostile || ship.missionId && !ship.distressLeaving) && near(ship.position, player, SECTOR_RANGE)))) return true;
        return false;
    },

    prepareRouteCall(active) {
        const region=this.careerRegionAt(active.position),tier=careerLootTier(region);
        active.force=active.variant==='skirmish' && tier>1 ? fleetPlan(active.id,active.seed,region)
            : {drawVersion:5,tier,pirates:0,concord:0,work:0};
        const setup = distressSetup(active.variant, active.setup);
        if (!setup.radio) return true;
        const {player, world} = this.save;
        const p = active.progress;
        const ports = marketLocationIdsForSystem(active.systemId)
            .sort((a,b) => distance(active.position, LOCATIONS[a].position) - distance(active.position, LOCATIONS[b].position));
        p.origin = ports[0];
        if (active.variant === 'handoff') {
            p.port = ports.find(id => this.denUnlockedAt(id));
            if (!p.port) return false;
            p.origin = ports.find(id => id !== p.port) ?? p.port;
            p.rank = player.guildRank.syndicate ?? 0;
        } else if (active.variant === 'sighting') {
            p.rank = player.guildRank.bounty;
            if (!p.origin) return false;
            p.hullId = routeTerms(active, this.save, {issue: true}).hullId;
        } else if (active.variant === 'recorder') {
            const rng = seededRandom(active.seed + ':recorder');
            p.ambush = rng() < .2;
            // Keep the actual bid from the day the distress signal was heard.
            // A later market tick cannot rewrite a recording.
            p.port = ports.filter(id => world.market[id]?.[setup.commodity])
                .sort((a,b) => liveBid(world,b,setup.commodity) - liveBid(world,a,setup.commodity))[0];
            if (!p.port) return false;
            p.price = liveBid(world, p.port, setup.commodity);
        }
        return true;
    },

    readDistressRecorder(active) {
        const p = active.progress;
        if (p.recovered || activeState(this) !== active) return;
        p.recovered = true;
        const goods = distressSetup(active.variant, active.setup).commodity;
        const lead = {port: p.port, goods, price: p.price, seenAt: active.createdAt};
        const intel = this.save.world.marketIntel[lead.port] ??= {};
        const previous = intel[goods];
        if (!(previous?.seenAt > lead.seenAt))
            intel[goods] = {price: lead.price, previousPrice: previous?.price ?? null, seenAt: lead.seenAt, source: 'recorder'};
        this.ui?.logCommsLine?.(active.caller, recorderLeadText(lead, nowOf(this)), 'neutral');
        if (p.ambush) this.exposeDistressTrap(active, nowOf(this));
        else this.finishDistress(active, 'recorded');
    },

    joinSkirmish(active, side) {
        if (active.phase !== 'discovered' || !['concord', 'pirates'].includes(side)) return false;
        const ships = liveEventShips(this, active, ship => !outOfFight(ship));
        if (new Set(ships.map(h=>h.faction)).size !== 2) return false;
        active.phase = 'involved';
        active.involvedAt = nowOf(this);
        active.progress.side = side;
        const rep = this.save.player.reputation;
        for (const faction of ['concord','pirates'])
            rep[faction] = clamp(rep[faction] + (faction === side ? 2 : -4), -100, 100);
        for (const ship of ships) if (ship.faction !== side) this.stageHunterGroup(ship, [], {opening:false});
        this.retargetDistress(active);
        this.snapshotDistressActors(active);
        this.persistSave?.();
        return true;
    },

    updateRouteCall(active, now) {
        const p = active.progress;
        if (active.variant === 'recorder') {
            const wreck = this.save.world.combatWrecks?.['wreck-distress-' + active.id];
            if (wreck?.scanned && !p.recovered) return this.readDistressRecorder(active);
            if (p.exposed) return this.resolveDistressTrap(active, now);
        } else if (active.variant === 'skirmish') {
            const fighters = liveEventShips(this, active, ship => !outOfFight(ship));
            const f=active.force, fleet=f?.scale==='fleet';
            const beaten = faction => fleet ? defeated(this,f,faction==='pirates'?f.attackers:f.defenders)
                : !forcePending(active,faction) && !fighters.some(h=>h.faction === faction);
            if (beaten('pirates') || beaten('concord')) {
                const winner = fighters.find(h=>!beaten(h.faction));
                if (!winner || winner.faction !== p.side) return this.finishDistress(active, p.side ? 'failed' : 'declined');
                this.sayPilotLine(winner, SKIRMISH_THANKS[p.side], {tier: 'tactical'});
                const reward = Math.round((fleet ? (f.tier===3?3000:1500) : 750) * dangerPay(this.careerRegionAt(active.position).danger));
                return this.finishDistress(active, 'won', {reward});
            }
        } else if (active.variant === 'sighting' && active.phase === 'involved') {
            const mark = eventShip(this, active, 'mark');
            if (p.defeated) return this.finishDistress(active, p.claimed ? 'claimed' : 'failed');
            if (mark && distance(mark.position, this.save.player.position) > 4000)
                return this.finishDistress(active, 'withdrawn');
        } else if (active.variant === 'handoff' && !liveEventShips(this, active).length) {
            return this.finishDistress(active, 'failed');
        }
        if ((active.force?.scale!=='fleet' || !p.side) && now - (active.involvedAt || active.discoveredAt) >= 180 || distance(active.position, this.save.player.position) > 8000)
            this.finishDistress(active, 'withdrawn');
    },

    distressPreloadHulls(active) {
        const hulls = new Set(distressRoster(active.variant, active.setup).map(entry => entry.hullId).filter(Boolean));
        const setup = distressSetup(active.variant, active.setup);
        if (active.variant === 'sighting') {
            hulls.add(routeTerms(active, this.save).hullId);
            if (active.force || setup.escortCount) hulls.add('scrapper');
        }
        if(active.force?.scale==='fleet'){
            for(const id of fleetHulls(active.force))hulls.add(id);
        }else if (active.force) {
            const mark=active.variant==='sighting'?routeTerms(active,this.save):undefined;
            for(const id of routePirateHulls(active,mark))hulls.add(id);
        }
        if (setup?.wreck?.derelict) hulls.add(setup.wreck.derelict);
        this.renderer?.preloadGlbShips?.([...hulls], {encounter:true});
    },

    // Pick a point 3,000–10,000 km along the current shipping vector. That is
    // beyond discovery range, so the contact stays a signal until the player
    // jumps; a local hyperdrive waypoint still reaches it. Candidate points
    // are collision-checked with the encounter hull envelope.
    distressSignalPosition(rng) {
        const player = this.save.player.position;
        const nav = LOCATIONS[this.save.player.navTargetId];
        let direction;
        if (nav?.systemId === this.save.player.systemId) {
            direction = [nav.position[0] - player[0], nav.position[1] - player[1], nav.position[2] - player[2]];
        }
        else {
            const rotation = this.save.player.rotation ?? [0, 0, 0, 1];
            const x = rotation[0], y = rotation[1], z = rotation[2], w = rotation[3];
            direction = [-2 * (x * z + w * y), 0, -(1 - 2 * (x * x + y * y))];
        }
        const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
        direction = direction.map(entry => entry / length);
        // Keep lateral offsets perpendicular to the shipping vector so the
        // final point is exactly the rolled distance from the player.
        const reference = Math.abs(direction[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
        let side = [
            direction[1] * reference[2] - direction[2] * reference[1],
            direction[2] * reference[0] - direction[0] * reference[2],
            direction[0] * reference[1] - direction[1] * reference[0],
        ];
        const sideLength = Math.hypot(side[0], side[1], side[2]) || 1;
        side = side.map(entry => entry / sideLength);
        let up = [
            direction[1] * side[2] - direction[2] * side[1],
            direction[2] * side[0] - direction[0] * side[2],
            direction[0] * side[1] - direction[1] * side[0],
        ];
        const upLength = Math.hypot(up[0], up[1], up[2]) || 1;
        up = up.map(entry => entry / upLength);
        const distance = DISTRESS_SIGNAL_MIN_DISTANCE + rng() * (DISTRESS_SIGNAL_MAX_DISTANCE - DISTRESS_SIGNAL_MIN_DISTANCE);
        for (let attempt = 0; attempt < 14; attempt++) {
            // A widening cone around the shipping vector, always at the rolled distance.
            const spread = Math.min(.5, .12 + attempt * .045);
            const lateral = (rng() * 2 - 1) * spread;
            const vertical = (rng() * 2 - 1) * spread * .5;
            const vector = [
                direction[0] + side[0] * lateral + up[0] * vertical,
                direction[1] + side[1] * lateral + up[1] * vertical,
                direction[2] + side[2] * lateral + up[2] * vertical,
            ];
            const reach = Math.hypot(vector[0], vector[1], vector[2]) || 1;
            const point = [
                player[0] + vector[0] / reach * distance,
                player[1] + vector[1] / reach * distance,
                player[2] + vector[2] / reach * distance,
            ];
            if (this.distressPointClear(point)) return point;
        }
        return undefined;
    },

    distressPointClear(point) {
        const obstacles = this.activeFieldObstacles?.() ?? [];
        if (!obstacles.length) return true;
        const position = this.distressPointScratch ??= new THREE.Vector3();
        const rotation = this.distressQuatScratch ??= new THREE.Quaternion();
        const contact = this.distressContactScratch ??= {};
        position.set(point[0], point[1], point[2]);
        rotation.identity();
        for (const obstacle of obstacles) {
            contact.hit = false;
            if (shipVsObstacle(position, rotation, 'mule', 2.4, obstacle, contact)) return false;
        }
        return true;
    },

    pickDistressVariant(rng) {
        const data = this.save.world.distress;
        // lastVariants is newest-first; avoid the last two calls, not the
        // oldest entries still retained in the three-slot ring.
        const avoid = new Set((data.lastVariants ?? []).slice(0, 2));
        const now = nowOf(this);
        const ports = marketLocationIdsForSystem(this.save.player.systemId);
        const pool = DISTRESS_VARIANTS.filter(({id}) => !avoid.has(id)
            && (id !== 'handoff' || ports.some(port => this.denUnlockedAt(port)))
            && (ports.length || !['sighting', 'recorder'].includes(id))
            && now - (data.offeredAt?.[id] ?? -Infinity) >= DISTRESS_TYPE_COOLDOWN);
        if (!pool.length) return undefined;
        const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
        let roll = rng() * total;
        for (const entry of pool) {
            roll -= entry.weight;
            if (roll <= 0) return entry.id;
        }
        return pool[pool.length - 1].id;
    },

    // Is a call owed to this pilot, and can the sector take one?
    distressPickupDue() {
        // Recovery holds new radio calls but must not prevent a saved story
        // battle from rebuilding its ships in an otherwise clear sector.
        if (driveRecoveryRemaining(this) > 0 || this.distressSectorBusy()) return false;
        // Read-only check on purpose: normalizing here would replace the save's
        // distress object on every look, invalidating references held by the
        // caller (and by the leg that scheduled the pickup).
        const data = this.save.world.distress;
        if (data?.active) return false;
        return nowOf(this) >= Math.max(0, Number(data?.nextAt) || 0);
    },

    // A distress call is picked up on a hyperdrive leg, not while flying a
    // sector: the drive listens on the emergency band. The leg schedules the
    // moment (see toggleHyperdrive), this opens the call itself as a card that
    // pauses the flight: follow the bearing (drop out of the drive) or keep
    // flying. Nothing spawns in the world until the pilot decides.
    beginDistressPickup() {
        if (this.save.world.distress?.active || driveRecoveryRemaining(this) > 0 || this.distressSectorBusy()) return false;
        const data = normalizeDistress(this.save.world);
        const now = nowOf(this);
        const rng = seededRandom(`${this.save.world.seed}:distress:${data.counter + 1}:${Math.floor(now)}`);
        const variant = this.pickDistressVariant(rng);
        if (!variant) return false;
        // Alternate the callers of a category: the same setup twice in a row
        // reads as one repeated script rather than two different ships.
        const setups = distressVariant(variant).setups.length;
        let setupIndex = Math.floor(rng() * setups);
        if (setups > 1 && setupIndex === data.lastSetups?.[variant])
            setupIndex = (setupIndex + 1) % setups;
        const seed = Math.floor(rng() * 0x7fffffff) || 1;
        const position = this.distressSignalPosition(rng);
        if (!position) return false;
        // The trap's bait is drawn here. A genuine call ignores it and speaks
        // its own lines, which is why a real crew always names its trouble.
        const intercept = Math.floor(rng() * DISTRESS_INTERCEPT_COUNT);
        const active = createDistressRecord({
            counter: data.counter + 1, variant, setup: setupIndex, seed, position, intercept,
            systemId: this.save.player.systemId, instanceId: this.activeInstanceId,
            now, caller: undefined, vessel: undefined,
        });
        if (!this.prepareRouteCall(active)) return false;
        pinSituation(this, active, now);
        data.lastSetups[variant] = setupIndex;
        data.offeredAt[variant] = now;
        active.progress.pickup = true;
        active.progress.pickupAt = now;
        data.counter += 1;
        data.active = active;
        data.nextAt = 0;
        data.lastVariants = [variant, ...(data.lastVariants ?? []).filter(entry => entry !== variant)].slice(0, 3);
        this.distressPreloadHulls(active);
        // The card is the call: opening it pauses the flight, so the pilot
        // reads the transmission before the drive carries them past it. No
        // portrait — a face would identify the caller before the ship arrives.
        this.ui?.showStoryLine?.(active.caller, distressPickupLine(active), 'neutral', active.id);
        this.audio?.play?.('alert');
        this.persistSave?.();
        return true;
    },

    // The pickup card is the only way in. Closing it without choosing keeps the
    // drive running, so the call is passed rather than left hanging in the
    // journal as an unreachable signal.
    distressPickupOpen() {
        const active = this.save.world.distress?.active;
        return Boolean(active?.progress?.pickup && this.ui?.adventure?.conversationId === active.id);
    },

    followDistressPickup(active) {
        if (!active?.progress?.pickup) return false;
        active.progress.pickup = false;
        active.progress.pickupAt = 0;
        // The transmission has been read: the card that opens on arrival must
        // continue the scene, not replay the same mayday.
        active.progress.pickupFollowed = true;
        active.progress.lastProgressAt = nowOf(this);
        active.nextReminderAt = nowOf(this) + 90;
        // Leaving the leg is the acceptance: the ship drops out where it is,
        // the bearing goes on the board and the pilot jumps the rest of the way.
        this.disengageHyperdrive();
        this.save.player.currentTargetId = active.id;
        this.updateAssetWarmup?.(true);
        this.setDistressMonitor(active);
        if (distressSetup(active.variant, active.setup).radio) {
            this.persistSave?.();
            return true;
        }
        this.setHyperdriveStatus?.(distressText(['PEILUNG ÜBERNOMMEN · LOG SIEHT DEN KURS', 'BEARING TAKEN · JOURNAL HAS THE COURSE']), 4200, t('BEARING TAKEN'));
        this.ui?.pushSensor?.(distressText(['Notrufkoordinaten gespeichert.', 'Distress coordinates logged.']), 'info', 5600, t('BEARING TAKEN'));
        this.ui?.pushEvent?.(distressText([`Notruf aufgenommen · ${active.caller}`, `Distress call logged · ${active.caller}`]), 'warning', 5200, t('DISTRESS CALL'));
        this.persistSave?.();
        return true;
    },

    passDistressPickup(active) {
        const data = this.save.world.distress;
        if (!active || data?.active?.id !== active.id) return false;
        data.active = null;
        data.nextAt = nowOf(this) + DISTRESS_GAP_MIN + seededRandom(`${active.seed}:gap:${active.id}`)() * (DISTRESS_GAP_MAX - DISTRESS_GAP_MIN);
        this.setDistressMonitor?.(null);
        this.persistSave?.();
        return true;
    },

    updateDistress() {
        const now = nowOf(this);
        // The leg's pickup timer only means anything while the drive runs; a
        // dropped or finished leg must not fire the call later.
        if (this.distressPickupAt !== null && this.distressPickupAt !== undefined) {
            if (!this.autopilot || this.galaxyJump) this.distressPickupAt = null;
            else if (now >= this.distressPickupAt) {
                this.distressPickupAt = null;
                this.beginDistressPickup();
                return;
            }
        }
        if (!this.distressEligible()) return;
        if (now < (this.distressTickAt ?? 0)) return;
        this.distressTickAt = now + 0.5;
        const data = this.save.world.distress ?? normalizeDistress(this.save.world);
        this.sweepDistressLeavers(now);
        const active = data.active;
        // A call can fall due mid-leg. Retry on the first quiet stretch.
        if (!active) {
            if (this.autopilot && !this.distressEscapeLeg && this.distressPickupAt == null
                && now >= data.nextAt && this.hyperdriveFx === 'active') this.beginDistressPickup();
            return;
        }
        if (active.progress?.pickup) {
            // A saved panel has no DOM after reload. Offer the same choice
            // once on a clear channel before treating dismissal as a pass.
            if (this.restoreDistressPickup === active.id) {
                if (this.distressSectorBusy()) return;
                this.restoreDistressPickup = undefined;
                this.ui?.showStoryLine?.(active.caller, distressPickupLine(active), 'neutral', active.id);
                return;
            }
            // The sim is frozen while the card is open, so reaching this line
            // means the panel was closed: the call was passed.
            if (!this.distressPickupOpen()) this.passDistressPickup(active);
            return;
        }
        if (active.systemId !== this.save.player.systemId
            || (active.instanceId && this.activeInstanceId && active.instanceId !== this.activeInstanceId)) {
            if (now - active.createdAt > 30) this.abandonDistress(active, 'withdrawn');
            return;
        }
        // An unanswered signal eventually fades, freeing the single active
        // slot. There is no reputation penalty for letting it go.
        if (active.phase === 'signal') {
            if (now - active.createdAt > DISTRESS_SIGNAL_TIMEOUT) {
                this.abandonDistress(active, 'declined');
                return;
            }
            // Flying into sensor range resolves the contact; the player still
            // chooses whether to answer, fight, help or leave.
            if (distance(active.position, this.save.player.position) <= DISTRESS_DISCOVER_RANGE)
                this.discoverDistress(active, now);
        }
        this.snapshotDistressActors(active);
        this.updateDistressActors(active, now);
        if (data.active?.id === active.id) this.maybeBriefDistress(active, now);
        if (data.active?.id === active.id) this.updateDistressObjective(active, now);
        if (data.active?.id === active.id) this.updateDistressReminder(active, now);
        // Objectives live on the cockpit monitor for ten minutes at a time;
        // refresh them while the encounter is still running so a long repair
        // or salvage does not leave the pilot without a goal.
        if (data.active?.id === active.id && active.phase !== 'signal' && now >= (active.nextMonitorAt ?? 0)) {
            active.nextMonitorAt = now + 300;
            this.setDistressMonitor(active);
        }
    },

    sweepDistressLeavers(now) {
        const player = this.save.player.position;
        let changed = false;
        for (let index = this.ships.length - 1; index >= 0; index--) {
            const ship = this.ships[index];
            if (!ship.distressLeaving) continue;
            if (ship.hull <= 0) continue;
            if (now >= (ship.distressLeaveAt ?? 0) || !near(ship.position, player, 6500)) {
                this.ships.splice(index, 1);
                changed = true;
            }
        }
        if (changed) this.renderer?.syncShips?.(this.ships);
    },

    snapshotDistressActors(active) {
        if (!active) return;
        if(active.force?.scale==='fleet')return checkpointFleet(this,active.force);
        for (const ship of this.ships) {
            if (ship.distressEventId !== active.id || !ship.distressActor) continue;
            this.snapshotDistressActor(active, ship);
        }
    },

    snapshotDistressActor(active, ship) {
        const snapshot = {
            key: ship.distressActor,
            gunWear: ship.gunWear, gunsDamaged: ship.gunsDamaged,
            snaredUntil: ship.snaredUntil, driveWear: ship.driveWear,
            crippled: ship.crippled,
            role: ship.distressRole ?? ship.role,
            hullId: ship.hullId ?? ship.variant,
            name: ship.name,
            faction: ship.faction,
            hull: Math.max(0, ship.hull),
            shield: Math.max(0, ship.shield),
            maxHull: ship.maxHull,
            position: [...ship.position],
            rotation: [...ship.rotation],
            velocity: [...ship.velocity],
            destroyed: ship.hull <= 0 || ship.captured === true || Boolean(ship.breakOffAt),
            surrendered: Boolean(ship.surrendered && !ship.fleeing),
        };
        // A collision can displace the waiting freighter. Keep the journal,
        // radio range and return waypoint on the same ship as the handover.
        if (active.variant === 'jettison' && ship.distressNeutral) active.position = snapshot.position;
        const index = active.actors.findIndex(actor => actor.key === snapshot.key);
        if (index < 0) active.actors.push(snapshot);
        else active.actors[index] = snapshot;
    },

    stageDistressHunters(active, lead, escorts = [], restoring = false) {
        // Several route events stage one ship at a time. Only the first
        // hostile entry of the call can hold the drive, even across a save.
        const opening = !restoring && !active.progress.intercepted && active.variant !== 'skirmish';
        this.stageHunterGroup(lead, escorts, {opening, restoring});
        if (opening && lead.hostile) active.progress.intercepted = true;
    },

    spawnDistressActors(active, now, {raidersOnly = false} = {}) {
        if(active.force?.scale==='fleet'){
            const f=active.force,choice=active.progress.side;
            if(!startFleet(this,f,active.position,choice))return null;
            advanceFleet(this,f,choice);
            return liveEventShips(this,active);
        }
        const yaw = seededRandom(`${active.seed}:roster:${active.id}`)() * Math.PI * 2;
        let roster = distressRoster(active.variant, active.setup);
        const setup = distressSetup(active.variant, active.setup);
        const spawned = [];
        if (active.variant === 'recorder' && !active.progress.exposed) return spawned;
        let warrant;
        if (active.variant === 'sighting') {
            if (active.phase !== 'involved' || active.progress.defeated) return spawned;
            warrant = routeTerms(active, this.save);
            if (!active.force) roster.push({key: 'mark', role: 'bounty', name: warrant.targetName, hullId: warrant.hullId,
                faction: 'pirates', offset: [650, 90, 0]});
            if (!active.force && warrant.escortCount) roster.push({key: 'wing', role: 'escort', hullId: 'scrapper',
                faction: 'pirates', offset: [730, 110, 60]});
        }
        if (active.force) {
            roster = routeRoster(this,active,roster,now,warrant);
            if (!roster) return null;
        }
        // Keep saved poses. Route groups have already checked every slot.
        if (setup.radio && (!active.force || active.variant === 'handoff')) {
            for (const entry of roster) {
                if (eventShip(this, active, entry.key) || active.actors.some(actor => actor.key === entry.key)) continue;
                const point = offset(warrant ? this.save.player.position : active.position, entry.offset, yaw);
                const options = {required:true,clearance:35,maxAngle:30};
                const clear = entry.faction === 'pirates' ? hostileEntry(this,point,options)
                    : this.visibleSpawnPosition(new THREE.Vector3(...point),options);
                if (!clear) return null;
                const position = clear.toArray();
                if (roster.some(other => other.point && near(other.point, position, 45))) return null;
                entry.point = position;
            }
        }
        for (const entry of roster) {
            if (raidersOnly && entry.role !== 'pirate') continue;
            if (!active.force && !raidersOnly && active.variant === 'wreck' && entry.role === 'pirate') continue;
            // A trap's raiders stay dark until the deception is exposed; the
            // merchant's calm voice is the only contact the player gets.
            if (!raidersOnly && active.variant === 'trap' && !active.progress?.exposed && entry.role === 'pirate') continue;
            if (this.ships.some(ship => ship.distressEventId === active.id && ship.distressActor === entry.key && ship.hull >= 0)) continue;
            const legacyAlias = active.legacy === 'lantern' && entry.role === 'pirate' ? `raider-${entry.key.split('-').at(-1)}` : entry.key;
            const snapshot = active.actors.find(actor => actor.key === entry.key || actor.key === legacyAlias);
            if (snapshot?.destroyed) continue;
            // Old calls use their authored offsets. New groups arrive at
            // prechecked points and reloads keep their saved positions.
            let point = snapshot?.position ?? entry.point ?? offset(active.position, entry.offset, yaw);
            if (!snapshot && !entry.point && entry.role === 'pirate' && this.visibleSpawnPosition) {
                const at = hostileEntry(this,point,{maxAngle:30,required:true}) ?? hostileEntry(this,point,{required:true});
                if (!at) return null;
                point = at.toArray();
            }
            const voiceGroup = active.variant === 'trap' ? 'stock-false-distress'
                : entry.faction === 'pirates' || entry.role === 'patrol' ? undefined
                    : active.variant === 'convoy' ? 'stock-convoy' : 'stock-distress';
            const hostileAtEntry = active.variant === 'skirmish'
                ? Boolean(active.progress.side && active.progress.side !== entry.faction)
                : !!warrant || entry.role === 'pirate';
            const options={placed:true,snareTier:active.force?.tier,snareSeed:active.id+':'+entry.key,
                snareLead:entry.key==='mark' || entry.snareLead===true};
            const ship = entry.key === 'mark' ? this.spawnWarrantTarget(warrant, new THREE.Vector3(...point),undefined,options)
                : this.spawnShip(entry.role, [...point], `distress-${active.id}`, snapshot?.name ?? entry.name,
                    {tier: entry.grade ?? 'veteran', temperament: 'steady'}, {hullId:entry.hullId, faction:entry.faction, voiceGroup,...options,hostile:hostileAtEntry});
            ship.distressActor = entry.key;
            ship.distressEventId = active.id;
            ship.distressVariant = active.variant;
            ship.distressRole = warrant ? 'pirate' : entry.role;
            ship.distressNeutral = entry.neutral === true;
            ship.distressRepairEligible = entry.neutral === true;
            ship.distressTargetId = undefined;
            ship.dark = false;
            ship.mugCapable = false;
            ship.playerIdentified = true;
            ship.playerAwareness = 1;
            ship.playerSensorAwareness = 1;
            ship.cargo = {};
            // Only the crew in trouble carries a distress beacon; raiders do
            // not masquerade as another call once the fight is running.
            ship.distressUntil = entry.neutral ? now + 900 : 0;
            ship.bountyValue = entry.key === 'mark' ? warrant.reward : 0;
            // These crews are already in trouble when the call goes out. A
            // damaged starting hull is what makes parts, a repair drone or a
            // slow crew repair meaningful, instead of a full-health ship that
            // resolves the objective the moment it spawns.
            if (!snapshot && entry.neutral) {
                const hullFraction = active.variant === 'disabled' ? Math.max(.12, (setup?.repairTarget ?? .6) - .22)
                    : active.variant === 'debris' ? .55
                        : active.variant === 'power' ? .7
                            : active.variant === 'jettison' ? .82
                                : 1;
                if (hullFraction < 1) ship.hull = Math.max(1, Math.round(ship.maxHull * hullFraction));
            }
            if (snapshot && !snapshot.destroyed) {
                restoreFighterDrive(ship, snapshot);
                ship.hull = Math.min(ship.maxHull, Math.max(1, snapshot.hull));
                ship.shield = Math.min(ship.maxShield, Math.max(0, snapshot.shield ?? 0));
                if (snapshot.rotation?.length === 4) ship.rotation = [...snapshot.rotation];
                if (snapshot.velocity?.length === 3) ship.velocity = [...snapshot.velocity];
                if (snapshot.surrendered || snapshot.poweredDown || snapshot.captured) {
                    snapshot.destroyed=true;
                    this.migrateDerelict(ship,snapshot.captured);
                    continue;
                }
            }
            const hostile = ship.distressRole === 'pirate' && (active.variant !== 'trap' || active.progress?.exposed === true);
            ship.hostile = hostile;
            ship.authorizedTarget = hostile;
            if (entry.neutral) {
                ship.hostile = false;
                ship.authorizedTarget = false;
                ship.standingDown = true;
                ship.poweredDown = false;
                // An escorting transport is flown by the breadcrumb trail, not
                // by a fixed escape destination; the trail seeds on the next
                // simulation step.
                ship.destination = [...ship.position];
            }
            if (entry.disguise && !active.progress?.exposed) {
                ship.hostile = false;
                ship.authorizedTarget = false;
                ship.standingDown = true;
                ship.destination = [...ship.position];
            }
            if (active.variant === 'debris' && entry.neutral) {
                active.progress.escortHull = Math.max(0, Math.min(1, ship.hull / Math.max(1, ship.maxHull)));
                if (active.progress.method === 'escape') {
                    // A reload respawns the neutral crew; the escort flag has
                    // to override the parked hold or the transport never moves.
                    ship.standingDown = false;
                    ship.poweredDown = false;
                    ship.distressEscort = true;
                    ship.distressFollowDistance = DISTRESS_ESCORT_LAG;
                    ship.distressTrail = new Float32Array(ESCORT_TRAIL_POINTS * 3);
                    ship.distressTrailDist = new Float32Array(ESCORT_TRAIL_POINTS);
                    ship.distressTrailHead = 0;
                    ship.distressTrailCount = 0;
                    ship.distressTrailNextAt = 0;
                    ship.distressStraySince = 0;
                    ship.distressStrayHitAt = 0;
                }
            }
            if (active.variant === 'trap' && entry.role === 'pirate' && !active.progress?.exposed) {
                ship.poweredDown = true;
                ship.standingDown = true;
                ship.hostile = false;
                ship.authorizedTarget = false;
                ship.velocity.fill(0);
            }
            if (active.variant === 'convoy' && entry.role === 'pirate') {
                ship.hostile = true;
                ship.authorizedTarget = true;
                ship.poweredDown = false;
                ship.standingDown = false;
            }
            if (active.variant === 'dispute' && entry.neutral) {
                ship.hostile = false;
                ship.authorizedTarget = false;
                ship.standingDown = true;
                ship.destination = [...ship.position];
                // A taken side keeps fighting across a reload: the crew the
                // pilot backed stays calm, the other claimant is the enemy.
                if (active.progress?.sided) {
                    const rivalKey = setup.rival;
                    const strangerKey = roster.find(actor => actor.key !== rivalKey)?.key;
                    const enemyKey = active.progress.side === 'side-a' ? rivalKey : strangerKey;
                    if (entry.key === enemyKey && !snapshot?.surrendered) {
                        ship.hostile = true;
                        ship.authorizedTarget = true;
                        ship.standingDown = false;
                        ship.poweredDown = false;
                        ship.distressTargetId = 'player';
                    }
                }
            }
            if (entry.flank) ship.attackRole='flank';
            if (snapshot) ship.jumpArrivalAt = undefined;
            if (entry.jump) {
                ship.careerJump = true;
                if (hostileAtEntry && (active.variant !== 'convoy' || active.phase === 'involved')) this.stageDistressHunters(active,ship);
            }
            if (!active.force && !snapshot && !warrant && ship.hostile && entry.role === 'pirate'
                && active.variant !== 'convoy' && !ship.poweredDown) this.stageDistressHunters(active,ship);
            restoreSituationShip(this, active, ship);
            if (entry.jump) this.snapshotDistressActor(active,ship);
            spawned.push(ship);
        }
        const raiders = spawned.filter(ship => ship.distressRole === 'pirate');
        if (raiders.length > 1) groupRadio(raiders);
        if (!active.force && warrant && spawned.length) {
            const mark = eventShip(this, active, 'mark');
            if (mark && !outOfFight(mark)) {
                const restored = active.actors.some(actor => actor.key === 'mark');
                this.stageDistressHunters(active,mark, spawned.filter(ship => ship !== mark && !outOfFight(ship)), restored);
            }
        }
        return spawned;
    },

    // Convoy victims should already be trading fire when the player resolves
    // the contact, and they run for open space instead of waiting to die.
    distressPrefight(active) {
        if (active.variant !== 'convoy' || active.progress.prefight) return;
        active.progress.prefight = true;
        const rng = seededRandom(`${active.seed}:prefight`);
        const raiders = liveEventShips(this, active, ship => ship.distressRole === 'pirate');
        const victims = liveEventShips(this, active, ship => ship.distressRole !== 'pirate');
        for (const victim of victims) {
            victim.hull = Math.max(1, Math.round(victim.maxHull * (.62 + rng() * .2)));
            victim.shield = 0;
            victim.shieldDelay = 3;
            victim.lastAttackerHitAt = nowOf(this);
            const flee = [0, 0, 0];
            const away = raiders[0] ?? {position: active.position};
            for (let axis = 0; axis < 3; axis++) flee[axis] = victim.position[axis] - away.position[axis];
            const length = Math.hypot(...flee) || 1;
            victim.destination = [victim.position[0] + flee[0] / length * 3200, victim.position[1] + 180, victim.position[2] + flee[2] / length * 3200];
            victim.standingDown = false;
            victim.poweredDown = false;
            victim.task = undefined;
        }
        this.retargetDistress(active);
    },

    retargetDistress(active) {
        if(active.force?.scale==='fleet')return assignFleet(this,active.force,active.progress.side);
        const live = liveEventShips(this, active);
        const now = nowOf(this);
        if (active.variant === 'sighting') return;
        if (active.variant === 'skirmish') {
            for (const ship of live) {
                if (outOfFight(ship)) continue;
                const foe = live.find(other => other.faction !== ship.faction && !outOfFight(other));
                ship.hostile = Boolean(active.progress.side && active.progress.side !== ship.faction);
                if (ship.hostile) strengthenHostileFighter(ship);
                ship.authorizedTarget = ship.hostile;
                // One wingman crosses the pilot's view to pressure a visible
                // ally. The lead still takes the player on directly.
                const cross=ship.hostile && ship.attackRole==='flank' && foe && this.canTargetShip(foe);
                ship.distressTargetId = ship.hostile && !cross ? 'player' : foe?.id;
                ship.targetId = ship.distressTargetId;
            }
            return;
        }
        const victims = live.filter(ship => ship.distressRole !== 'pirate');
        const raiders = live.filter(ship => ship.distressRole === 'pirate');
        const raiderCount = raiders.length;
        let raiderIndex = 0;
        // Prospectors run from the nearest raider. The flee vector is a travel
        // destination, so it survives the same AI path as ordinary traffic.
        if (active.variant === 'convoy') {
            for (const ship of victims) {
                if (ship.distressFleeSet) continue;
                ship.distressFleeSet = true;
                const threat = raiders[0] ?? {position: active.position};
                const away = [ship.position[0] - threat.position[0], 0, ship.position[2] - threat.position[2]];
                const length = Math.hypot(away[0], away[2]) || 1;
                ship.destination = [ship.position[0] + away[0] / length * 3200, ship.position[1] + 180, ship.position[2] + away[2] / length * 3200];
                ship.standingDown = false;
                ship.poweredDown = false;
                ship.distressTargetId = undefined;
            }
        }
        for (const ship of live) {
            if (outOfFight(ship)) continue;
            if (ship.distressRole !== 'pirate') {
                if (active.variant === 'dispute' && (ship.hostile || ship.distressAlly)) continue;
                ship.distressTargetId = undefined;
                ship.targetId = undefined;
                continue;
            }
            // A raider that was shot holds its attacker instead of the victim
            // assigned below. Without this override the periodic retarget
            // silently put it back on the convoy, so player fire was ignored.
            if (ship.distressAggroTargetId) {
                if (ship.distressAggroUntil > now) {
                    const target = ship.distressAggroTargetId === 'player'
                        ? this.save.player
                        : this.ships.find(entry => entry.id === ship.distressAggroTargetId && entry.hull > 0 && !entry.surrendered);
                    if (target && !target.dockedAt && target.hull > 0) {
                        ship.distressTargetId = ship.distressAggroTargetId;
                        continue;
                    }
                }
                ship.distressAggroTargetId = undefined;
                ship.distressAggroUntil = 0;
            }
            if (active.variant === 'trap' && !active.progress?.exposed) {
                ship.distressTargetId = undefined;
                continue;
            }
            if (situationTarget(this, active, ship)) continue;
            if (active.phase === 'involved' && (active.variant !== 'convoy' || active.force)) {
                ship.distressTargetId = 'player';
                continue;
            }
            if (active.variant === 'convoy' && victims.length) {
                ship.distressTargetId = victims[raiderIndex % victims.length].id;
                raiderIndex++;
                continue;
            }
            ship.distressTargetId = active.phase === 'involved' || active.variant === 'wreck' || active.variant === 'trap' ? 'player' : undefined;
            if (raiderCount === 0) ship.distressTargetId = undefined;
        }
    },

    distressCombatTarget(ship) {
        if (!ship.distressActor) return undefined;
        const active = activeState(this);
        if (!active || active.id !== ship.distressEventId) return null;
        if (outOfFight(ship)) return null;
        // A sighting uses the same visibility, search and pursuit as board warrants.
        if (active.variant === 'sighting' || active.force && ship.distressTargetId === 'player') return undefined;
        if (ship.distressRole !== 'pirate' && active.variant !== 'skirmish' && !ship.distressAlly) {
            // A claimant that was attacked after the pilot took a side is a
            // normal hostile and uses the shared target acquisition.
            return ship.hostile && ship.distressTargetId === 'player' ? undefined : null;
        }
        const id = ship.distressTargetId;
        if (!id) return null;
        const actor = id === 'player' ? this.save.player : this.ships.find(entry => entry.id === id && entry.hull > 0 && !entry.surrendered);
        if (!actor || actor.dockedAt) {
            ship.targetId = undefined;
            return null;
        }
        ship.targetId = id;
        ship.npcTargetReason = 'distress';
        this.distressTargetScratch ??= {position: new THREE.Vector3(), velocity: new THREE.Vector3()};
        const target = this.distressTargetScratch;
        target.position.fromArray(actor.position);
        target.velocity.fromArray(actor.velocity ?? [0, 0, 0]);
        return target;
    },

    onDistressActorHit(ship, attackerId, amount) {
        if (!ship.distressActor || amount <= 0) return;
        const active = activeState(this);
        if (!active || active.id !== ship.distressEventId) return;
        const now = nowOf(this);
        active.progress.lastProgressAt = now;
        if (active.variant === 'skirmish') {
            if (attackerId === 'player') {
                if (!active.progress.side) this.joinSkirmish(active, ship.faction === 'pirates' ? 'concord' : 'pirates');
                else if (active.progress.side === ship.faction) this.finishDistress(active, 'betrayed');
            }
            return;
        }
        // Raiders can turn on a third party that joins the fight. A trap
        // stays inert until the pilot exposes the ambush.
        if (ship.distressRole === 'pirate' && !ship.surrendered && !ship.captured
            && !(active.variant === 'trap' && !active.progress?.exposed)) {
            const attacker = attackerId === 'player'
                ? this.save.player
                : this.ships.find(entry => entry.id === attackerId && entry.hull > 0 && !entry.surrendered);
            const sameEncounter = attacker?.distressEventId === active.id;
            if (attacker && !attacker.dockedAt && !sameEncounter) {
                const targetId = attackerId === 'player' ? 'player' : attacker.id;
                ship.distressAggroTargetId = targetId;
                ship.distressAggroUntil = now + DISTRESS_RETALIATION_TIME;
                ship.distressTargetId = targetId;
                ship.targetId = targetId;
                ship.npcTargetReason = 'distress';
                ship.hostile = true;
                ship.authorizedTarget = true;
                ship.standingDown = false;
                ship.poweredDown = false;
            }
        }
        if (attackerId !== 'player') return;
        // The claimant the pilot did not back is a legitimate target after a
        // side was taken; hitting the supported crew still breaks the deal.
        const sidedEnemy = active.variant === 'dispute' && active.progress?.sided === true &&
            (active.progress.side==='side-a') === (ship.distressActor===distressSetup(active.variant,active.setup).rival);
        if (ship.distressRole !== 'pirate' && !sidedEnemy) {
            if (active.variant === 'trap' && ship.distressActor === distressSetup(active.variant, active.setup).actors.find(entry => entry.disguise)?.key) {
                this.exposeDistressTrap(active, now);
                return;
            }
            if (situationHit(this, active, ship)) return;
            // Reclaim any advance on a legacy dispute.
            if (active.settlement.state === 'paid' && active.settlement.reward > 0) {
                const clawback = active.settlement.reward;
                this.save.player.credits = Math.max(0, (Number(this.save.player.credits) || 0) - clawback);
                active.settlement.reward = 0;
            }
            active.progress.betrayed = true;
            active.settlement.state = 'forfeited';
            this.ui?.pushEvent?.(distressText(['Sie haben den Funk gekappt. Die Zahlung ist weg.', 'They have cut the channel. The payment is gone.']), 'danger', 5600, t('PAYMENT LOST'));
            this.abandonDistress(active, 'betrayed');
            return;
        }
        if (active.variant === 'convoy' && active.phase !== 'involved') {
            for (const h of eventRaiders(this,active)) this.stageDistressHunters(active,h);
            active.choices.help = 'accepted';
            active.phase = 'involved';
            active.involvedAt = now;
            active.deadline = now + 240;
            this.retargetDistress(active);
            this.setDistressMonitor(active);
            const pay = formatCredits(distressSetup(active.variant, active.setup).reward);
            this.ui?.pushEvent?.(distressText([`Du bist im Kampf · ${pay} pro Schiff, das durchkommt.`, `You are in the fight · ${pay} per ship that makes it out.`]), 'warning', 5600, t('ESCORT ENGAGED'));
        }
    },

    onDistressActorDefeated(ship, attackerId) {
        if (!ship.distressActor) return;
        const active = activeState(this);
        if (!active || active.id !== ship.distressEventId) return;
        if(active.force?.scale==='fleet')return;
        if (active.variant === 'sighting' && ship.distressActor === 'mark') {
            active.progress.defeated = true;
            active.progress.claimed = attackerId === 'player';
        }
        situationDefeat(this, active, ship);
        this.snapshotDistressActor(active, ship);
        this.setDistressMonitor(active);
        this.persistSave?.();
    },

    // Called by the ordinary salvage path when a container or wreck entry tied
    // to this event enters the hold. Keeps the cockpit objective live without
    // polluting the collection code with distress-specific rules.
    onDistressLoot(wreck) {
        const active = activeState(this);
        if (!active || !wreck || wreck.distressEventId !== active.id) return;
        if (active.variant === 'recorder') return this.readDistressRecorder(active);
        active.progress.lastProgressAt = nowOf(this);
        situationLoot(this, active);
        this.setDistressMonitor(active);
        this.persistSave?.();
    },

    setDistressMonitor(active) {
        if (active && distressSetup(active.variant, active.setup)?.radio && active.progress.method !== 'take-cargo') return;
        if (!active) {
            this.setMonitorStatus?.('', 0);
            return;
        }
        this.setMonitorStatus?.(distressText(distressObjective(active, this.save)), 600000);
    },

    updateDistressReminder(active, now) {
        if (distressSetup(active.variant, active.setup).radio) return;
        if (!active.nextReminderAt) {
            active.nextReminderAt = now + 90;
            return;
        }
        if (now < active.nextReminderAt) return;
        if (now - (active.progress.lastProgressAt ?? now) < 60) return;
        this.ui?.pushSensor?.(distressText([`Erinnerung · ${distressText(distressObjective(active, this.save))}`, `Reminder · ${distressText(distressObjective(active, this.save))}`]), 'info', 5600, t('DISTRESS UPDATE'));
        active.nextReminderAt = now + 90;
    },

    discoverDistress(active, now) {
        if (active.phase !== 'signal') return;
        active.phase = 'discovered';
        active.discoveredAt = now;
        active.progress.lastProgressAt = now;
        active.nextReminderAt = now + 90;
        const setup = distressSetup(active.variant, active.setup);
        // The seeded exit heading is shared by the local pocket's gap and the
        // projected route, so the corridor always leaves through open space.
        if (active.force && ['convoy','skirmish'].includes(active.variant)) active.force.start = now;
        if (active.variant === 'debris' && !active.progress.exitYaw)
            active.progress.exitYaw = seededRandom(`${active.seed}:debris-exit:${active.id}`)() * Math.PI * 2;
        if (active.variant === 'recorder') {
            const point = this.visibleSpawnPosition(new THREE.Vector3(...active.position), {required: true, clearance: 50, maxAngle: 30});
            if (!point) {
                active.phase = 'signal';
                return;
            }
            active.position = point.toArray();
            this.addDistressWreck(active, setup);
        }
        else if (active.variant === 'wreck') {
            if (!discoverSituation(this, active, now)) {
                this.addDistressWreck(active, setup);
                this.addDistressSurvivorPods(active, now);
            }
            if (setup.wreck?.attackers) {
                active.progress.ambushAt = now + 6;
                if (active.force) active.force.start = active.progress.ambushAt;
            }
        }
        else if (active.variant === 'jettison') this.addDistressContainers(active);
        else if (active.variant === 'dispute') {
            this.addDistressWreck(active, {...setup, wreck: {name: setup.wreckName, derelict: 'atlas-freighter', cargo: [{commodity: 'electronics', quantity: 1}], locked: true}});
            this.spawnDistressActors(active, now);
        }
        else if (!this.spawnDistressActors(active, now)) {
            active.phase = 'signal';
            return;
        }
        if (active.variant !== 'wreck') discoverSituation(this, active, now);
        if (active.variant === 'convoy') this.distressPrefight(active);
        this.retargetDistress(active);
        if (active.variant === 'wreck' && setup.recorder) {
            const portrait = this.encounterPortraitForSpeaker?.(active.caller, undefined, active);
            this.ui?.showStoryLine?.(active.caller, distressText(setup.recorder), 'neutral', undefined, portrait?.faction, portrait?.portraitIndex);
        }
        if (setup.radio) {
            this.snapshotDistressActors(active);
            this.persistSave?.();
            return;
        }
        this.ui?.pushEvent?.(distressText([`Funkkontakt · ${active.caller}`, `Comms contact · ${active.caller}`]), 'info', 5200, t('COMMS CONTACT'));
        this.setDistressMonitor(active);
        this.audio?.play?.('alert');
        this.persistSave?.();
    },

    addDistressWreck(active, setup) {
        const wreck = setup.wreck;
        if (!wreck) return;
        const id = `wreck-distress-${active.id}`;
        this.save.world.combatWrecks ??= {};
        if (this.save.world.combatWrecks[id]) return;
        const contents = (wreck.cargo ?? []).map((entry, index) => ({
            id: `distress-cargo-${active.id}-${index}`,
            kind: 'cargo',
            commodity: entry.commodity,
            quantity: entry.quantity,
        }));
        const record = {
            id,
            name: wreck.name,
            position: [...active.position],
            radius: 7,
            velocity: [0, 0, 0],
            systemId: active.systemId,
            instanceId: active.instanceId,
            sensorRange: 650,
            scanned: false,
            locked: Boolean(wreck.locked),
            derelict: wreck.derelict ?? 'atlas-freighter',
            distressEventId: active.id,
            contents,
        };
        this.save.world.combatWrecks[id] = record;
        const node = combatWreckNode(record, active);
        if (this.wreckNodes && !this.wreckNodes.some(entry => entry.id === id)) this.wreckNodes.push(node);
        this.renderer?.addCombatLootNode?.(node);
        this.renderer?.preloadGlbShips?.([record.derelict], {encounter:true});
    },

    addDistressContainers(active) {
        const setup = distressSetup(active.variant, active.setup);
        this.save.world.combatWrecks ??= {};
        this.wreckNodes ??= [];
        let serial = 0;
        for (const container of setup.containers ?? []) {
            for (let unit = 0; unit < container.quantity; unit++) {
                const id = `wreck-distress-${active.id}-c${serial++}`;
                if (this.save.world.combatWrecks[id]) continue;
                const record = {
                    id,
                    name: `${active.caller} · ${distressText(['Frachtcontainer', 'cargo container'])}`,
                    position: offset(active.position, [(serial - 2) * 26, (serial % 2 ? 12 : -8), (serial % 3) * 22]),
                    radius: 3,
                    velocity: [0, 0, 0],
                    systemId: active.systemId,
                    instanceId: active.instanceId,
                    sensorRange: 650,
                    scanned: false,
                    distressEventId: active.id,
                    contents: [{id: `distress-cargo-${active.id}-${serial}`, kind: 'cargo', commodity: container.commodity, quantity: 1}],
                };
                placeWreck(this,record);
                this.save.world.combatWrecks[id] = record;
                const node = combatWreckNode(record);
                this.wreckNodes.push(node);
                this.renderer?.addCombatLootNode?.(node);
            }
        }
    },

    addDistressSurvivorPods(active, now) {
        if (!this.spawnPickup) return;
        const setup = distressSetup(active.variant, active.setup);
        const total = setup.wreck?.survivors ?? 0;
        if (!total) return;
        const live = this.pickups.filter(pickup => pickup.distressEventId === active.id && pickup.life > 0).length;
        const missing = total - active.survivors.rescued - live;
        for (let index = 0; index < missing; index++) {
            const pickup = this.spawnPickup('medicine', offset(active.position, [60 + index * 40, 20, -40 - index * 30]), 'distress', 1);
            pickup.distressSurvivor = true;
            pickup.distressEventId = active.id;
            pickup.life = 900;
        }
        if (missing > 0) this.audio?.play?.('warning');
    },

    beginDistressWork(active, method, now) {
        active.phase = 'involved';
        active.involvedAt = now;
        active.progress.method = method;
        active.progress.lastProgressAt = now;
        if (active.force && method !== 'take-cargo' && seededRandom(active.seed+':interruption')() < 1/3)
            active.force.start = now + 4;
        this.setDistressMonitor(active);
        this.persistSave?.();
        return {ok:true};
    },

    // Transfers advance alongside the caller, stop under fire, and resume
    // without charging the pilot a second time after a fight or reload.
    updateDistressWork(active, now) {
        const {player} = this.save, {force,progress} = active;
        const ship = liveEventShips(this,active,h=>h.distressNeutral)[0];
        if (!ship) return this.abandonDistress(active,'failed');
        if (now - active.involvedAt > 900) return this.abandonDistress(active,'withdrawn');
        if (!near(player.position,ship.position,DISTRESS_TRANSFER_RANGE)
            || Math.hypot(...player.velocity) > DISTRESS_TRANSFER_SPEED
            || eventRaiders(this,active).length) return;
        force.work = Math.min(DISTRESS_WORK_SECONDS,force.work+.5);
        this.setDistressMonitor(active);
        if (force.work < DISTRESS_WORK_SECONDS || forcePending(active)) return;
        const setup = distressSetup(active.variant,active.setup);
        if (active.variant === 'handoff') {
            const offer = routeTerms(active,this.save);
            if (!offer || !this.denUnlockedAt(offer.destination) || !activateMission(this.save,offer).ok)
                return this.abandonDistress(active,'failed');
            return this.finishDistress(active,'accepted');
        }
        if (active.variant === 'disabled') {
            ship.hull = Math.max(ship.hull,ship.maxHull*setup.repairTarget);
            return this.finishDistress(active,'repaired',{reward:setup.payment,
                ...distressEnding(active,'repaired',{reward:formatCredits(setup.payment)})});
        }
        const gift = progress.method === 'donate', reward = gift ? 0 : setup.payment;
        this.finishDistress(active,'supplied',{reward,
            ...distressEnding(active,gift?'suppliedGift':'supplied',{energy:setup.energy,reward:formatCredits(reward)})});
    },

    updateDistressActors(active, now) {
        // A signal is only a saved coordinate plus its comms line. Nothing is
        // simulated or spawned until the player answers and resolves contact.
        if (active.phase === 'signal') return;
        // A reload restores every survivor and raider that was still alive.
        // Destroyed snapshots are skipped, so no enemy comes back and no
        // survivor is duplicated.
        if (!this.spawnDistressActors(active, now)) {
            if (now - active.discoveredAt > 180) this.finishDistress(active, 'withdrawn');
            return;
        }
        if (active.force && ['parts','transfer','donate','take-cargo'].includes(active.progress.method)) {
            this.retargetDistress(active);
            return this.updateDistressWork(active,now);
        }
        if (distressSetup(active.variant, active.setup).radio) {
            this.retargetDistress(active);
            return this.updateRouteCall(active, now);
        }
        // A migrated Lantern rescue (or a save made between contact and the
        // first combat tick) still opens with ships already trading fire.
        if (active.variant === 'convoy' && !active.progress?.prefight) this.distressPrefight(active);
        this.retargetDistress(active);
        if (tickSituation(this, active, now)) return;
        if (active.variant === 'wreck') {
            if (active.survivors.rescued < active.survivors.total) this.addDistressSurvivorPods(active, now);
            const setup = distressSetup(active.variant, active.setup);
            if (setup.wreck?.attackers && active.progress.ambushAt && now >= active.progress.ambushAt && !active.progress.ambushSpawned) {
                active.progress.ambushSpawned = true;
                const spawned = active.force ? eventRaiders(this,active) : this.spawnDistressActors(active, now, {raidersOnly: true});
                for (const ship of spawned) {
                    ship.hostile = true;
                    ship.authorizedTarget = true;
                    ship.distressTargetId = 'player';
                }
                if (spawned.length) {
                    this.ui?.pushSensor?.(distressText(['Die Schiffe sind zurück. Sie haben dich gesehen.', 'The ships are back. They have seen you.']), 'danger', 5200, t('SHIPS RETURNING'));
                    this.audio?.play?.('threat');
                }
            }
        }
        if (active.variant === 'trap' && active.progress.exposed === true) {
            this.retargetDistress(active);
        }
        if (active.variant === 'trap') {
            if (!active.progress.scanRevealed) {
                const spotted = this.ships.find(ship => ship.distressEventId === active.id && ship.distressRole !== 'pirate' && ship.scanned);
                if (spotted) {
                    active.progress.scanRevealed = true;
                    active.progress.lastProgressAt = now;
                    const setup = distressSetup(active.variant, active.setup);
                    this.ui?.pushSensor?.(distressText([`Scan · ${distressText(setup.clue)}`, `Scan · ${distressText(setup.clue)}`]), 'warning', 6200, t('SCAN RESULT'));
                }
            }
        }
        if (active.variant === 'disabled') {
            const setup = distressSetup(active.variant, active.setup);
            const target = liveEventShips(this, active, ship => ship.distressRole !== 'pirate')[0];
            if (target && active.progress.method === 'crew') {
                const proportion = target.hull / Math.max(1, target.maxHull);
                if (near(target.position, this.save.player.position, DISTRESS_REPAIR_RANGE) && !this.ships.some(ship => ship.hull > 0 && ship.hostile && near(ship.position, target.position, 1800))) {
                    target.hull = Math.min(target.maxHull, target.hull + .7);
                    active.progress.lastProgressAt = now;
                    this.audio?.play?.('repair', .4);
                }
                if (proportion >= setup.repairTarget && !forcePending(active) && !eventRaiders(this,active).length) {
                    this.finishDistress(active, 'repaired', {
                        reward: setup.payment,
                        ...distressEnding(active, 'repaired', {reward: formatCredits(setup.payment)}),
                    });
                    return;
                }
            }
            if (target && target.hull <= 0) this.abandonDistress(active, 'failed');
            if (now - active.createdAt > 1200) this.abandonDistress(active, 'withdrawn');
            return;
        }
        if (active.variant === 'convoy') {
            // Ejected pilots count as cleared, exactly like
            // the ones the pilot shot down.
            const raiders = eventRaiders(this, active);
            const victims = liveEventShips(this, active, ship => ship.distressRole !== 'pirate');
            if (active.phase === 'involved' && !forcePending(active) && raiders.length === 0 && victims.length > 0) {
                const setup = distressSetup(active.variant, active.setup);
                const reward = convoyReward(active, this.save, victims.length * setup.reward);
                const ending = distressEnding(active, 'rescued', {reward: formatCredits(reward)});
                // Nobody says "both made it" over a lost freighter.
                if (victims.length < setup.victims) ending.farewell = undefined;
                ending.message = convoyMessage(active, this.save, reward) ?? ending.message;
                this.finishDistress(active, 'rescued', {reward, ...ending});
                return;
            }
            if (victims.length === 0) {
                this.abandonDistress(active, 'failed', [`Das Signal des Konvois ist abgerissen.`, `The convoy signal has been lost.`]);
                return;
            }
            if (active.phase === 'involved' && active.deadline && now >= active.deadline) {
                this.abandonDistress(active, 'failed', [`Der Konvoi konnte nicht gehalten werden.`, `The convoy could not be held.`]);
                return;
            }
            if (now - active.createdAt > 900) this.abandonDistress(active, 'failed');
            return;
        }
        if (active.variant === 'wreck') {
            const raiders = eventRaiders(this, active);
            const wrecks = eventWrecks(this, active).filter(wreck => wreck.contents?.length);
            // Survivor pods stay collectible after the wreck is stripped; the
            // event itself closes once the manifest and any ambushers are done.
            if (!forcePending(active) && raiders.length === 0 && wrecks.length === 0) {
                this.finishDistress(active, 'salvaged', {reward: 0, ...distressEnding(active, 'salvaged')});
                return;
            }
            if (now - active.createdAt > 1200) this.abandonDistress(active, 'withdrawn');
            return;
        }
        if (active.variant === 'trap') return this.resolveDistressTrap(active, now);
        if (active.variant === 'power') {
            if (now - active.createdAt > 900) this.abandonDistress(active, 'declined');
            return;
        }
        if (active.variant === 'debris') {
            const ship = liveEventShips(this, active, entry => entry.distressRole !== 'pirate')[0];
            if (!ship) {
                this.abandonDistress(active, 'failed');
                return;
            }
            // The escort run itself advances every simulation step (trail,
            // corridor damage, storm clock and jump) in updateDistressEscort.
            // This 2 Hz branch only owns the parked signal timeout, so it must
            // not re-issue a destination or finish on proximity.
            if (active.progress.method !== 'escape' && now - active.createdAt > 900) this.abandonDistress(active, 'withdrawn');
            return;
        }
        if (active.variant === 'jettison') {
            const remaining = eventWrecks(this, active).reduce((sum, wreck) => sum + (wreck.contents?.length ?? 0), 0);
            if (active.phase === 'involved' && !active.progress.keep && !active.progress.returnClear
                && !forcePending(active) && !eventRaiders(this,active).length) {
                active.progress.returnClear = true;
                this.setDistressMonitor(active);
            }
            if (remaining === 0 && active.progress.keep) {
                this.finishDistress(active, 'salvaged', {reward: 0, ...distressEnding(active, 'kept')});
                return;
            }
            if (now - active.createdAt > 1200) this.abandonDistress(active, 'withdrawn');
            return;
        }
        if (active.variant === 'dispute') {
            const setup = distressSetup(active.variant, active.setup);
            const rivalKey = setup.rival;
            const strangerKey = distressRoster(active.variant, active.setup).find(actor => actor.key !== rivalKey)?.key;
            const supportedKey = active.progress.side === 'side-a' ? strangerKey : rivalKey;
            const enemyKey = active.progress.side === 'side-a' ? rivalKey : strangerKey;
            const supported = eventShip(this, active, supportedKey);
            const enemy = eventShip(this, active, enemyKey);
            if (active.progress.sided && (!supported || supported.hull <= 0)) {
                this.abandonDistress(active, 'failed', ['Die unterstützte Crew ist ausgefallen.', 'The crew you backed is down.']);
                return;
            }
            if (active.progress.sided && !forcePending(active) && !eventRaiders(this,active).length && (outOfFight(enemy) || distance(enemy.position, active.position) > 9000)) {
                const reward = supportReward(active, setup.support);
                this.finishDistress(active, 'settled', {reward, ...distressEnding(active, 'settledSupport', {winner: supported?.name ?? active.caller})});
                return;
            }
            if (now - active.createdAt > 900) this.abandonDistress(active, 'withdrawn');
        }
    },

    // One objective gate per variant. Kept out of updateDistressActors so the
    // actor lifecycle stays readable and each branch can persist exactly once.
    updateDistressObjective(active, now) {
        if (active.variant === 'disabled' && active.phase === 'involved' && active.progress.method === 'drone') {
            const setup = distressSetup(active.variant, active.setup);
            const target = liveEventShips(this, active, ship => ship.distressRole !== 'pirate')[0];
            if (target && !forcePending(active) && !eventRaiders(this,active).length && target.hull / Math.max(1, target.maxHull) >= setup.repairTarget) {
                this.finishDistress(active, 'repaired', {
                    reward: setup.payment,
                    ...distressEnding(active, 'repaired', {reward: formatCredits(setup.payment)}),
                });
            }
        }
    },

    finishDistress(active, outcome, {reward = 0, message, farewell, tone, crew} = {}) {
        disposeEncounter(this, active, {outcome, reward, message, farewell, tone, crew});
        this.distressTickAt = 0;
    },

    abandonDistress(active, outcome = 'withdrawn', message) {
        disposeEncounter(this, active, {
            outcome,
            reward: 0,
            message: distressSetup(active.variant, active.setup).radio ? undefined : message ?? (outcome === 'declined'
                ? ['Der Notruf bleibt unbeantwortet.', 'The distress call goes unanswered.']
                : ['Der Kontakt ist abgebrochen.', 'The contact has gone quiet.']),
            farewell: undefined,
            tone: 'info',
        });
        this.distressTickAt = 0;
    },

    resolveDistressTrap(active, now) {
        if (!active.progress.exposed) {
            if (now - active.createdAt > 900) this.abandonDistress(active, 'withdrawn');
            return;
        }
        if (!forcePending(active) && !eventRaiders(this, active).length) {
            const ending = active.variant === 'trap' ? distressEnding(active, 'foughtOff') : {};
            this.finishDistress(active, 'fought-off', ending);
        } else if (now - active.createdAt > 600) this.abandonDistress(active, 'withdrawn');
    },

    exposeDistressTrap(active, now) {
        if (active.progress.exposed) return;
        active.progress.exposed = true;
        active.progress.scanRevealed = true;
        active.progress.lastProgressAt = now;
        active.phase = 'involved';
        active.involvedAt = now;
        const setup = distressSetup(active.variant, active.setup);
        if (active.force) active.force.start = now;
        this.spawnDistressActors(active, now, {raidersOnly: true});
        for (const ship of this.ships) {
            if (ship.distressEventId !== active.id) continue;
            if (ship.distressRole === 'pirate') {
                ship.poweredDown = false;
                ship.standingDown = false;
                ship.hostile = true;
                ship.authorizedTarget = true;
                ship.distressTargetId = 'player';
            }
        }
        const portrait = this.encounterPortraitForSpeaker?.(active.caller, undefined, active);
        if (active.variant === 'recorder') {
            this.snapshotDistressActors(active);
            this.persistSave?.();
            return;
        }
        this.ui?.showStoryLine?.(active.caller, distressText(['Kluger Pilot. Zu klug.', 'Clever pilot. Too clever.']), 'hostile', undefined, portrait?.faction, portrait?.portraitIndex);
        if (situationOf(active)) startPrize(this, active, now);
        else this.ui?.pushSensor?.(distressText(setup.clue), 'danger', 6200, t('DISTRESS CLUE'));
        this.setDistressMonitor(active);
        this.persistSave?.();
    },

    distressHasRepairDrone() {
        const units = this.save.player?.droneFleet?.unitsById ?? {};
        return Object.values(units).some(unit => unit.type === 'repair' && unit.hull > 0 && unit.state !== 'destroyed');
    },

    distressJournalAction(action) {
        if (this.save.player.dockedAt) return false;
        const active = activeState(this);
        if (!active) return false;
        if (action === 'navigate') {
            if (active.systemId !== this.save.player.systemId) {
                const plotted = this.plotSystemRoute?.(active.systemId);
                if (plotted) this.ui?.hideShipMenu?.();
                return Boolean(plotted);
            }
            this.save.player.currentTargetId = active.id;
            this.ui?.hideShipMenu?.();
            this.updateAssetWarmup?.(true);
            return true;
        }
        if (action !== 'answer') return false;
        if (active.systemId !== this.save.player.systemId) return false;
        const gap = distance(active.position, this.save.player.position);
        if (gap > DISTRESS_ANSWER_RANGE) {
            this.setMonitorStatus?.(distressText([`Signal zu schwach · komm auf ${Math.round(DISTRESS_ANSWER_RANGE)} km ran`, `Signal too weak · get within ${Math.round(DISTRESS_ANSWER_RANGE)} km`]), 4200);
            this.ui?.pushSensor?.(distressText(['Signal zu schwach.', 'Signal too weak.']), 'info', 4200, t('WEAK SIGNAL'));
            return false;
        }
        if (active.phase === 'signal') this.discoverDistress(active, nowOf(this));
        this.hailDistress(active);
        this.ui?.hideShipMenu?.();
        return true;
    },

    hailDistress(active) {
        active.nextReminderAt = nowOf(this) + 90;
        const portrait = this.encounterPortraitForSpeaker?.(active.caller, active.id, active);
        const speaker = distressSetup(active.variant, active.setup).radio ? 'stock-distress' : undefined;
        const evidence = situationHail(active);
        if (evidence) this.ui?.showStoryLine?.(evidence.name, distressText(evidence.text), 'neutral', active.id);
        else this.ui?.showStoryLine?.(active.caller, distressOpenLine(active), 'neutral', active.id, portrait?.faction, portrait?.portraitIndex, speaker);
        this.persistSave?.();
    },

    // Every distress event introduces itself before it starts: once the pilot
    // flies into comms range the channel opens with the scenario card and its
    // choices — accept the escort, answer the wreck, scan the trap, agree a
    // power transfer. One auto-hail per decision; closing the panel without
    // deciding leaves the journal action live for a pilot who wants it back.
    // A panel already open, a docked hull or an unrelated firefight defers the
    // hail to a later tick instead of burning it.
    maybeBriefDistress(active, now) {
        // Recovering the cargo and clearing the last wave can happen in
        // either order. The return is a second decision, independent of the
        // arrival briefing. Later leaves the conversation in the journal.
        const returning = active.variant === 'jettison' && active.phase === 'involved';
        if (returning) {
            if (active.progress.keep || !active.progress.returnClear || active.progress.returnHailed
                || eventWrecks(this,active).some(w => w.contents.length)
                || !distressSetup(active.variant,active.setup).containers.every(e => (this.save.player.cargo[e.commodity] ?? 0) >= e.quantity)) return;
        } else if (active.phase !== 'discovered' || active.progress?.method || active.progress?.briefedAt) return;
        if (this.ui?.adventure || this.missionCommsActive?.()) return;
        if (this.save.player.dockedAt || this.playerDocking || this.galaxyJump || this.autopilot) return;
        // Power and repair handovers only work inside their own envelope, so the
        // card waits until the pilot is close enough to act on it. This is the
        // cheapest gate, so it runs before the roster and ship scans.
        const range = returning || active.variant === 'power' ? DISTRESS_TRANSFER_RANGE
            : active.variant === 'disabled' ? DISTRESS_REPAIR_RANGE
                : DISTRESS_ANSWER_RANGE;
        if (distance(active.position, this.save.player.position) > range) return;
        // Someone has to be on the other end. Wreck signals are recorded
        // messages with no hull to talk to, so only variants that roster a
        // caller require a live one. An unrelated hostile contact means the
        // pilot is busy; the briefing waits.
        const speakers = distressRoster(active.variant, active.setup).filter(entry => entry.role !== 'pirate');
        if (speakers.length && !liveEventShips(this, active, entry => entry.distressRole !== 'pirate').length) return;
        if (this.ships.some(ship => ship.hull > 0 && ship.hostile && !ship.distressActor && near(ship.position, this.save.player.position, 2400))) return;
        // World time can legitimately be 0, so the "already briefed" stamp
        // needs an epsilon to stay truthy on a fresh session.
        if (returning) active.progress.returnHailed = true;
        else active.progress.briefedAt = now + 1e-6;
        this.hailDistress(active);
    },

    chooseDistress(choice) {
        const data = this.save.world.distress;
        const active = data?.active;
        if (!active || !this.distressEligible()) return {ok: false};
        const setup = distressSetup(active.variant, active.setup);
        const now = nowOf(this);
        const gap = distance(active.position, this.save.player.position);
        const finish = (outcome, options) => {
            this.finishDistress(active, outcome, options);
            return {ok: true};
        };
        const keepOpen = () => ({ok: true});
        if (situationOf(active) && gap <= DISTRESS_ANSWER_RANGE) {
            const result = chooseSituation(this, active, choice, now);
            if (result) return result;
        }
        if (active.phase === 'involved' && ['transfer','donate','parts','crew','drone','recover','escape','side-a','side-b','negotiate'].includes(choice)) return {ok:false};
        switch (choice) {
            // The hyperdrive pickup card: leave the leg for the bearing, or
            // stay on course and let the call go.
            case 'follow': {
                if (!active.progress?.pickup) return {ok: false};
                this.followDistressPickup(active);
                return {ok: true};
            }
            case 'pass': {
                if (!active.progress?.pickup) return {ok: false};
                this.passDistressPickup(active);
                return {ok: true};
            }
            case 'concord':
            case 'pirates':
            case 'take-cargo':
            case 'inspect':
            case 'chase': {
                if (active.phase !== 'discovered' || gap > DISTRESS_ANSWER_RANGE) return {ok: false};
                if (active.variant === 'skirmish' && ['concord', 'pirates'].includes(choice))
                    return {ok: this.joinSkirmish(active, choice)};
                if (choice === 'take-cargo' && active.variant === 'handoff') {
                    const offer = routeTerms(active, this.save);
                    if (!offer || !this.denUnlockedAt(offer.destination) || !liveEventShips(this, active).length) return {ok: false};
                    if (active.force) {
                        if (cargoFree(this.save.player)<offer.quantity || this.save.player.credits<offer.deposit || this.save.activeMissions.length>=6) return {ok:false};
                        return this.beginDistressWork(active,choice,now);
                    }
                    const result = activateMission(this.save, offer);
                    if (result.ok) this.finishDistress(active, 'accepted');
                    return result;
                }
                if (choice === 'inspect' && active.variant === 'recorder') {
                    this.save.player.currentTargetId = 'wreck-distress-' + active.id;
                } else if (choice === 'chase' && active.variant === 'sighting') {
                    active.phase = 'involved';
                    if (active.force) active.force.start = now;
                    if (!this.spawnDistressActors(active, now)) {
                        active.phase = 'discovered';
                        return {ok: false};
                    }
                    this.retargetDistress(active);
                    this.save.player.currentTargetId = active.id;
                    this.snapshotDistressActors(active);
                } else return {ok: false};
                active.phase = 'involved';
                active.involvedAt = now;
                this.persistSave?.();
                return keepOpen();
            }
            case 'help': {
                if (active.variant !== 'convoy' || active.progress.betrayed) return {ok: false};
                if (active.phase === 'signal') this.discoverDistress(active, now);
                active.choices.help = 'accepted';
                for (const h of eventRaiders(this,active)) this.stageDistressHunters(active,h);
                active.phase = 'involved';
                active.involvedAt = now;
                active.deadline = now + 240;
                active.progress.lastProgressAt = now;
                this.retargetDistress(active);
                this.setDistressMonitor(active);
                this.playDistressLine(active, ['Wir haben dich. Halte sie von uns fern!', 'We have you. Keep them off us!']);
                this.persistSave?.();
                return keepOpen();
            }
            case 'decline': {
                this.abandonDistress(active, 'declined');
                return {ok: true};
            }
            case 'accept': {
                if (active.variant !== 'wreck') return {ok: false};
                active.phase = 'involved';
                active.involvedAt = now;
                active.choices.help = 'accepted';
                active.progress.lastProgressAt = now;
                this.setDistressMonitor(active);
                this.playDistressLine(active, ['Die Fracht liegt im Wrack. Nimm, was du tragen kannst.', 'The cargo is in the wreck. Take what you can carry.']);
                this.persistSave?.();
                return keepOpen();
            }
            case 'scan':
            case 'expose': {
                if (active.variant !== 'trap') return {ok: false};
                if (choice === 'expose' && gap > DISTRESS_ANSWER_RANGE) return {ok: false};
                this.exposeDistressTrap(active, now);
                this.playDistressLine(active, ['Du hättest weiterfliegen sollen.', 'You should have kept flying.']);
                return keepOpen();
            }
            case 'fight': {
                if (active.variant !== 'trap') return {ok: false};
                this.exposeDistressTrap(active, now);
                return keepOpen();
            }
            case 'transfer':
            case 'donate': {
                if (active.variant !== 'power') return {ok: false};
                const speed = Math.hypot(...(this.save.player.velocity ?? [0, 0, 0]));
                if (gap > DISTRESS_TRANSFER_RANGE || speed > DISTRESS_TRANSFER_SPEED) {
                    this.setMonitorStatus?.(distressText(['Zu weit oder zu schnell · komm ran und drossel.', 'Too far or too fast · close in and slow down.']), 4600);
                    return {ok: false};
                }
                if ((this.save.player.energy ?? 0) < setup.energy) {
                    this.setMonitorStatus?.(distressText(['Nicht genug Energie für den Transfer.', 'Not enough energy for the transfer.']), 4200);
                    return {ok: false};
                }
                spendEnergy(this.save.player, setup.energy);
                if (active.force) return this.beginDistressWork(active,choice,now);
                const reward = choice === 'donate' ? 0 : setup.payment;
                finish('supplied', {
                    reward,
                    ...distressEnding(active, choice === 'donate' ? 'suppliedGift' : 'supplied', {energy: setup.energy, reward: formatCredits(reward)}),
                });
                return {ok: true};
            }
            case 'parts': {
                if (active.variant !== 'disabled') return {ok: false};
                const have = Number(this.save.player.cargo?.machinery ?? 0);
                if (have < setup.parts) {
                    this.setMonitorStatus?.(distressText([`${setup.parts}× Maschinenteile benötigt.`, `${setup.parts}× machinery parts required.`]), 4200);
                    return {ok: false};
                }
                this.save.player.cargo.machinery = have - setup.parts;
                if (this.save.player.cargo.machinery <= 0) delete this.save.player.cargo.machinery;
                if (active.force) return this.beginDistressWork(active,choice,now);
                const ship = liveEventShips(this, active, entry => entry.distressRole !== 'pirate')[0];
                if (ship) ship.hull = Math.max(ship.hull, ship.maxHull * setup.repairTarget);
                finish('repaired', {
                    reward: setup.payment,
                    ...distressEnding(active, 'repaired', {reward: formatCredits(setup.payment)}),
                });
                return {ok: true};
            }
            case 'drone': {
                if (active.variant !== 'disabled') return {ok: false};
                const work = this.beginDistressWork(active,choice,now);
                this.playDistressLine(active, ['Wir halten still. Schick die Drohne.', 'We are holding still. Send the drone.']);
                return work;
            }
            case 'crew': {
                if (active.variant !== 'disabled') return {ok: false};
                const work = this.beginDistressWork(active,choice,now);
                this.playDistressLine(active, ['Gut. Wir öffnen die Luke. Es wird dauern.', 'Good. We are opening the hatch. This will take a while.']);
                return work;
            }
            case 'escape': {
                if (active.variant !== 'debris') return {ok: false};
                const ship = liveEventShips(this, active, entry => entry.distressRole !== 'pirate')[0];
                if (!ship) return {ok: false};
                active.phase = 'involved';
                active.involvedAt = now;
                active.progress.method = 'escape';
                active.progress.route = this.distressEscortRoute(active, ship);
                active.progress.exit = [...active.progress.route.at(-1)];
                // World time can legitimately be 0 on a fresh session, so a
                // timestamp used as a truthy "started" flag needs an epsilon;
                // otherwise jumpAt=0 reads as "not started" forever.
                active.progress.escortAt = now + 1e-6;
                // A hyperdrive drop lands 500 km from the signal, inside the
                // handover radius: accepting there links the transport on the
                // spot. Signing from farther out holds it until the pilot
                // closes, and only the handover starts the storm clock.
                const alongside = distance(this.save.player.position, ship.position) <= DISTRESS_ESCORT_JOIN_RANGE;
                active.progress.joinedAt = alongside ? now + 1e-6 : 0;
                active.progress.burstAt = alongside ? now + DISTRESS_ESCORT_BURST : 0;
                active.progress.burstStage = 0;
                active.progress.jumpAt = 0;
                active.progress.straySince = 0;
                active.progress.strayed = false;
                active.progress.onLine = false;
                active.progress.beaconsFailed = false;
                active.progress.outOfRangeAt = 0;
                active.progress.escortHull = Math.max(0, Math.min(1, ship.hull / Math.max(1, ship.maxHull)));
                ship.poweredDown = false;
                ship.standingDown = false;
                ship.hostile = false;
                ship.destination = [...ship.position];
                ship.task = undefined;
                ship.distressEscort = true;
                ship.distressFollowDistance = DISTRESS_ESCORT_LAG;
                ship.distressTrail = new Float32Array(ESCORT_TRAIL_POINTS * 3);
                ship.distressTrailDist = new Float32Array(ESCORT_TRAIL_POINTS);
                ship.distressTrailHead = 0;
                ship.distressTrailCount = 0;
                ship.distressTrailNextAt = 0;
                ship.distressStraySince = 0;
                ship.distressStrayHitAt = 0;
                this.setDistressMonitor(active);
                // The acknowledgement goes to the comms bar, not back through
                // the story queue: accepting must close the panel and put the
                // pilot in the seat, not open a second "continue" card.
                const ackPortrait = this.encounterPortraitForSpeaker?.(active.caller, undefined, active);
                const burstClock = `${Math.floor(DISTRESS_ESCORT_BURST / 60)}:${String(DISTRESS_ESCORT_BURST % 60).padStart(2, '0')}`;
                this.ui?.showPilotLine?.(active.caller, distressText(alongside
                    ? ['Kurs empfangen. Wir hängen an deiner Spur — die Front läuft.', 'Vector received. We are on your trail — the front is moving.']
                    : ['Kurs empfangen. Wir halten die Position im Feld.', 'Vector received. Holding position in the field.']
                ), 'neutral', 6500, false, ackPortrait?.faction, ackPortrait?.portraitIndex);
                this.ui?.pushEvent?.(distressText(alongside
                    ? [`Übergabe · Sonnenfront in ${burstClock}`, `Handover · solar front in ${burstClock}`]
                    : [`Sonnenfront · ${burstClock} ab Übergabe`, `Solar front · ${burstClock} from handover`]
                ), 'warning', 6200, t('SOLAR FRONT'));
                this.persistSave?.();
                return keepOpen();
            }
            case 'recover': {
                if (active.variant !== 'jettison') return {ok: false};
                if (cargoFree(this.save.player) < 1) {
                    this.setMonitorStatus?.(distressText(['Frachtraum voll.', 'Cargo hold full.']), 4200);
                    return keepOpen();
                }
                active.phase = 'involved';
                active.involvedAt = now;
                active.choices.help = 'accepted';
                active.progress.keep = false;
                if (active.force) active.force.start = now + 4;
                active.progress.lastProgressAt = now;
                this.setDistressMonitor(active);
                this.playDistressLine(active, ['Gut. Wir warten hier.', 'Good. We will wait here.']);
                this.persistSave?.();
                return keepOpen();
            }
            case 'keep': {
                if (active.variant !== 'jettison') return {ok: false};
                active.phase = 'involved';
                active.involvedAt = now;
                active.choices.help = 'refused';
                active.progress.keep = true;
                active.progress.lastProgressAt = now;
                this.setDistressMonitor(active);
                this.playDistressLine(active, ['Dann eben so. Ich hoffe, du kannst damit schlafen.', 'Then take it. I hope you can sleep with that.']);
                this.persistSave?.();
                return keepOpen();
            }
            case 'handover': {
                if (active.variant !== 'jettison' || active.phase !== 'involved' || active.progress.keep
                    || forcePending(active) || eventRaiders(this,active).length
                    || active.force && !active.progress.returnClear) return {ok:false};
                const caller = liveEventShips(this,active,h=>h.distressNeutral)[0];
                if (!caller || !near(caller.position,this.save.player.position,DISTRESS_TRANSFER_RANGE)) {
                    this.setDistressMonitor(active);
                    return {ok:false};
                }
                const cargo = this.save.player.cargo ?? {};
                if (!setup.containers.every(entry => (cargo[entry.commodity] ?? 0) >= entry.quantity)) {
                    this.setMonitorStatus?.(distressText(['Dir fehlt ein Teil der Fracht.', 'You are missing part of the cargo.']), 4200);
                    return {ok: false};
                }
                for (const entry of setup.containers) {
                    cargo[entry.commodity] -= entry.quantity;
                    if (cargo[entry.commodity] <= 0) delete cargo[entry.commodity];
                }
                finish('returned', {
                    reward: setup.returnPayment,
                    ...distressEnding(active, 'returned', {reward: formatCredits(setup.returnPayment)}),
                });
                return {ok: true};
            }
            case 'negotiate': {
                if (active.variant !== 'dispute') return {ok: false};
                this.unlockDistressWreck(active);
                finish('settled', {
                    reward: setup.negotiate,
                    ...distressEnding(active, 'settled', {reward: formatCredits(setup.negotiate)}),
                });
                return {ok: true};
            }
            case 'side-a':
            case 'side-b': {
                if (active.variant !== 'dispute') return {ok: false};
                const rivalKey = setup.rival;
                const strangerKey = distressRoster(active.variant, active.setup).find(entry => entry.key !== rivalKey)?.key;
                const supportedKey = choice === 'side-a' ? strangerKey : rivalKey;
                const enemyKey = choice === 'side-a' ? rivalKey : strangerKey;
                const supportedShip = eventShip(this, active, supportedKey);
                const enemy = eventShip(this, active, enemyKey);
                if (!active.force) pay(this, active, setup.support);
                active.phase = 'involved';
                active.involvedAt = now;
                active.progress.sided = true;
                if (active.force) active.force.start = now;
                active.progress.side = choice;
                active.progress.lastProgressAt = now;
                if (supportedShip) {
                    supportedShip.standingDown = true;
                    supportedShip.hostile = false;
                    supportedShip.destination = offset(active.position, [900, 220, 900]);
                }
                if (enemy) {
                    enemy.hostile = true;
                    strengthenHostileFighter(enemy);
                    enemy.authorizedTarget = true;
                    enemy.standingDown = false;
                    enemy.poweredDown = false;
                    enemy.distressTargetId = 'player';
                    enemy.faction = 'independents';
                }
                this.setDistressMonitor(active);
                this.playDistressLine(active, choice === 'side-a' ? ['Gute Wahl. Wir halten sie fest.', 'Good choice. We will hold them.'] : ['Endlich jemand mit Verstand. Wir übernehmen.', 'Finally someone with sense. We are taking over.'], choice === 'side-a' ? active.caller : distressSetup(active.variant, active.setup).actors.find(actor => actor.key === distressSetup(active.variant, active.setup).rival)?.name);
                this.persistSave?.();
                return keepOpen();
            }
            case 'withdraw': {
                this.abandonDistress(active, 'withdrawn');
                return {ok: true};
            }
            case 'close': return keepOpen();
            case 'leave': {
                this.abandonDistress(active, 'declined');
                return {ok: true};
            }
            default:
                return {ok: false};
        }
    },

    playDistressLine(active, line, speaker = active.caller) {
        const portrait = this.encounterPortraitForSpeaker?.(speaker, undefined, active);
        this.playStoryLine?.(speaker, distressText(line), 'neutral', 6500, undefined, portrait,active.variant==='trap'?'stock-false-distress':'stock-distress');
    },

    unlockDistressWreck(active) {
        const id = `wreck-distress-${active.id}`;
        const wreck = this.save.world.combatWrecks?.[id];
        if (wreck) wreck.locked = false;
        const node = this.wreckNodes?.find(entry => entry.id === id);
        if (node) node.locked = false;
    },

    distressEscapePoint(active, ship) {
        const rng = seededRandom(`${active.seed}:escape`);
        const direction = (rng() * Math.PI * 2) | 0;
        for (let attempt = 0; attempt < 20; attempt++) {
            const angle = direction + attempt * Math.PI / 10;
            const reach = 1300 + attempt * 90;
            const point = [ship.position[0] + Math.cos(angle) * reach, ship.position[1] + (attempt % 3 - 1) * 140, ship.position[2] + Math.sin(angle) * reach];
            if (this.distressPointClear(point)) return point;
        }
        return [ship.position[0], ship.position[1] + 1400, ship.position[2]];
    },

    // ------------------------------------------------------------- debris escort
    // The transport's nav computer is dead, so the pilot's ship projects the
    // route and the transport flies the pilot's own breadcrumb trail. The
    // corridor is a swept tube around the authored markers: straying damages
    // the pilot immediately and the transport when it reaches the same place.
    distressEscortRoute(active, ship) {
        const rng = seededRandom(`${active.seed}:escort-route:${active.id}`);
        const yaw = Number(active.progress.exitYaw) || 0;
        const direction = [Math.cos(yaw), 0, Math.sin(yaw)];
        const side = [-direction[2], 0, direction[0]];
        const baseY = ship.position[1];
        const route = [];
        const push = point => route.push([...point]);
        // The corridor starts at the stranded hull, not at the first ring: a
        // pilot still alongside the transport is on the line, not straying.
        push([ship.position[0], ship.position[1], ship.position[2]]);
        let cursor = [ship.position[0] + direction[0] * 240, baseY, ship.position[2] + direction[2] * 240];
        if (!this.distressPointClear(cursor))
            cursor = [ship.position[0] + direction[0] * 150, baseY + 60, ship.position[2] + direction[2] * 150];
        push(cursor);
        for (let marker = 0; marker < 5; marker++) {
            let placed;
            for (let attempt = 0; attempt < 30 && !placed; attempt++) {
                const turn = (rng() - .5) * .9 + (attempt % 2 ? 1 : -1) * Math.min(1.4, Math.ceil(attempt / 2) * .22);
                const step = 520 + rng() * 240;
                const forwardX = direction[0] * Math.cos(turn) - side[0] * Math.sin(turn);
                const forwardZ = direction[2] * Math.cos(turn) - side[2] * Math.sin(turn);
                const candidate = [
                    cursor[0] + forwardX * step,
                    Math.max(baseY - 260, Math.min(baseY + 260, cursor[1] + (rng() - .5) * 110)),
                    cursor[2] + forwardZ * step,
                ];
                if (!this.distressPointClear(candidate)) continue;
                const middle = [(cursor[0] + candidate[0]) / 2, (cursor[1] + candidate[1]) / 2, (cursor[2] + candidate[2]) / 2];
                if (!this.distressPointClear(middle)) continue;
                placed = candidate;
            }
            if (!placed)
                placed = [cursor[0] + direction[0] * 520, cursor[1], cursor[2] + direction[2] * 520];
            push(placed);
            cursor = placed;
        }
        // The jump point has to sit in open space: the transport can only spin
        // up its drive once it is clear of the pocket.
        let jump = [cursor[0] + direction[0] * 760, cursor[1] + 40, cursor[2] + direction[2] * 760];
        if (!this.distressPointClear(jump)) {
            for (let attempt = 1; attempt <= 16; attempt++) {
                const turn = (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * .18;
                const forwardX = direction[0] * Math.cos(turn) - side[0] * Math.sin(turn);
                const forwardZ = direction[2] * Math.cos(turn) - side[2] * Math.sin(turn);
                const reach = 760 + Math.floor(attempt / 2) * 60;
                const candidate = [cursor[0] + forwardX * reach, cursor[1] + 40, cursor[2] + forwardZ * reach];
                if (!this.distressPointClear(candidate)) continue;
                jump = candidate;
                break;
            }
        }
        push(jump);
        return route;
    },

    // Record the pilot's path at 10 Hz and retarget the transport to a fixed
    // lag behind the head. This copies the line the pilot actually flew (so a
    // clean line is proof the heavy hull fits) while the lag keeps the two
    // hulls apart when the pilot brakes.
    distressEscortTrailTarget(ship, now, player) {
        if (!ship.distressTrail) return;
        const trail = ship.distressTrail, distances = ship.distressTrailDist;
        const head = ship.distressTrailHead ?? 0;
        if (now >= (ship.distressTrailNextAt ?? 0)) {
            ship.distressTrailNextAt = now + .1;
            const count = ship.distressTrailCount ?? 0;
            const last = (head - 1 + ESCORT_TRAIL_POINTS) % ESCORT_TRAIL_POINTS;
            const px = player.position[0], py = player.position[1], pz = player.position[2];
            const moved = count
                ? Math.hypot(px - trail[last * 3], py - trail[last * 3 + 1], pz - trail[last * 3 + 2])
                : 0;
            if (!count || moved >= 2) {
                trail[head * 3] = px;
                trail[head * 3 + 1] = py;
                trail[head * 3 + 2] = pz;
                distances[head] = (count ? distances[last] : 0) + moved;
                ship.distressTrailHead = (head + 1) % ESCORT_TRAIL_POINTS;
                ship.distressTrailCount = Math.min(ESCORT_TRAIL_POINTS, count + 1);
            }
        }
        const count = ship.distressTrailCount ?? 0;
        if (!count) return;
        const newest = (ship.distressTrailHead - 1 + ESCORT_TRAIL_POINTS) % ESCORT_TRAIL_POINTS;
        const wanted = distances[newest] - (ship.distressFollowDistance ?? DISTRESS_ESCORT_LAG);
        let index = newest;
        for (let step = 0; step < count; step++) {
            const candidate = (ship.distressTrailHead - 1 - step + ESCORT_TRAIL_POINTS) % ESCORT_TRAIL_POINTS;
            index = candidate;
            if (distances[candidate] <= wanted) break;
        }
        ship.destination = [trail[index * 3], trail[index * 3 + 1], trail[index * 3 + 2]];
    },

    updateDistressEscort(dt) {
        const active = activeState(this);
        stepSituation(this, active);
        if (!active || active.variant !== 'debris' || active.phase !== 'involved' || active.progress.method !== 'escape') return;
        if (!this.distressEligible()) return;
        const now = nowOf(this), p = active.progress, player = this.save.player;
        const ship = liveEventShips(this, active, entry => entry.distressRole !== 'pirate')[0];
        if (!ship) return;
        p.escortHull = Math.max(0, Math.min(1, ship.hull / Math.max(1, ship.maxHull)));
        const gap = distance(player.position, ship.position);
        if (gap > DISTRESS_ESCORT_RANGE) {
            if (!p.outOfRangeAt) p.outOfRangeAt = now + 1e-6;
            if (now - p.outOfRangeAt > 25) {
                this.abandonDistress(active, 'withdrawn', ['Der Frachter ist aus dem Sichtbereich verschwunden.', 'The transport has drifted out of range.']);
                return;
            }
        } else p.outOfRangeAt = 0;
        if (!p.joinedAt && gap <= DISTRESS_ESCORT_JOIN_RANGE) {
            p.joinedAt = now + 1e-6;
            // Handover starts the storm: the transport is attached, the clock
            // is running, and the beacons are now the pilot's problem. A clock
            // that is already running is never pushed back.
            if (!p.burstAt) p.burstAt = now + DISTRESS_ESCORT_BURST;
            p.burstStage = 0;
            this.playDistressLine(active, ['Wir hängen an deiner Spur. Die Front läuft — bring uns raus.', 'We are on your trail. The front is moving — get us out.']);
            this.ui?.pushEvent?.(distressText([`Übergabe · Sonnenfront in ${Math.floor(DISTRESS_ESCORT_BURST / 60)}:${String(DISTRESS_ESCORT_BURST % 60).padStart(2, '0')}`, `Handover · solar front in ${Math.floor(DISTRESS_ESCORT_BURST / 60)}:${String(DISTRESS_ESCORT_BURST % 60).padStart(2, '0')}`]), 'warning', 6200, t('SOLAR FRONT'));
            this.setDistressMonitor(active);
        }
        // Until the handover the transport holds its position in the pocket:
        // it has no nav, so it cannot come to the pilot. The corridor starts
        // at its hull and the beacons point the way in.
        if (p.joinedAt && active.force) active.force.start ??= p.joinedAt + 5;
        if (p.joinedAt) this.distressEscortTrailTarget(ship, now, player);

        // The solar front is a hard outer clock. It also degrades the pilot's
        // projected route in its final minute: the far beacons fail first, so
        // the last stretch has to be flown from memory.
        if (p.burstAt) {
            const left = p.burstAt - now;
            const stage = left <= 30 ? 3 : left <= 60 ? 2 : left <= 120 ? 1 : 0;
            if (stage > (p.burstStage ?? 0)) {
                p.burstStage = stage;
                if (stage === 1) this.playDistressLine(active, ['Noch zwei Minuten, dann ist die Front hier.', 'Two minutes until the front is here.']);
                if (stage === 2) {
                    p.beaconsFailed = true;
                    this.playDistressLine(active, ['Eine Minute. Deine Bojen fallen aus — wir sehen nur noch dich.', 'One minute. Your beacons are dropping — we only see you.']);
                    this.ui?.pushEvent?.(distressText(['Bojensignal wird schwächer.', 'Beacon signal fading.']), 'danger', 6200, t('BEACONS LOST'));
                }
                if (stage === 3) this.playDistressLine(active, ['Dreißig Sekunden! Wo bleibt der Vektor?', 'Thirty seconds! Where is the vector?']);
            }
            if (now >= p.burstAt) {
                this.loseDistressEscort(active, ship);
                return;
            }
        }

        const route = p.route;
        if (Array.isArray(route) && route.length > 1) {
            const jumpPoint = route[route.length - 1];
            if (!p.jumpAt && near(ship.position, jumpPoint, 180) && !forcePending(active) && !eventRaiders(this,active).length) {
                p.jumpAt = now + 1e-6;
                p.escortHull = Math.max(0, Math.min(1, ship.hull / Math.max(1, ship.maxHull)));
                ship.standingDown = true;
                ship.destination = [...ship.position];
                this.playDistressLine(active, ['Vektor frei. Wir spulen hoch — acht Sekunden!', 'Vector clear. Spinning up — eight seconds!']);
                this.ui?.pushEvent?.(distressText(['Sprungkurs · 8 s bis zum Absprung', 'Jump vector · 8 s to departure']), 'warning', 5200, t('JUMP IMMINENT'));
                this.setDistressMonitor(active);
            }
            if (p.jumpAt && now >= p.jumpAt + DISTRESS_ESCORT_SPINUP) {
                this.completeDistressEscort(active, ship);
                return;
            }
        }

        if (Array.isArray(route) && route.length > 1 && !p.jumpAt && p.joinedAt) {
            const half = DISTRESS_ESCORT_HALF_WIDTH;
            const pilotOffset = routeProgress(route, player.position).distance;
            // Give the pilot three seconds after the handover to take the lead
            // before the tube starts biting. Accepting from a distance used to
            // arm the corridor immediately, so closing on the transport burned
            // hull and the clean-run bonus before the run had started.
            const joinedAt = p.joinedAt;
            // Arm the tube only once the pilot has actually flown the line: the
            // handover itself can happen up to 700 km out, which is far wider
            // than the corridor. After that, leaving it is on the pilot.
            if (pilotOffset <= half) p.onLine = true;
            if (p.onLine && pilotOffset > half + 40 && now >= joinedAt + 3) {
                if (!p.straySince) p.straySince = now + 1e-6;
                if (now - p.straySince >= 1.2 && now >= (p.strayHitAt ?? 0)) {
                    p.strayHitAt = now + 1.4;
                    p.strayed = true;
                    const ramp = Math.min(1, Math.max(0, now - p.straySince - 1.2) / 3);
                    this.damagePlayer(5 + 5 * ramp, 'debris strike', true);
                    this.renderer?.spawnImpact?.(player.position, 0xffd08a, false);
                    if (!p.strayLine) {
                        p.strayLine = true;
                        this.playDistressLine(active, ['Du fliegst zu weit raus! Wir sehen die Brocken zu spät.', 'You are too wide! We see the metal too late.']);
                    }
                }
            } else p.straySince = 0;

            const transportOffset = routeProgress(route, ship.position).distance;
            if (p.onLine && transportOffset > half + 55 && now >= joinedAt + 4) {
                if (!ship.distressStraySince) ship.distressStraySince = now + 1e-6;
                if (now - ship.distressStraySince >= 1.2 && now >= (ship.distressStrayHitAt ?? 0)) {
                    ship.distressStrayHitAt = now + 1.2;
                    const ramp = Math.min(1, Math.max(0, now - ship.distressStraySince - 1.2) / 3);
                    this.damageShip(ship, 7 + 6 * ramp, 'environment', ship.position);
                    this.renderer?.spawnImpact?.(ship.position, 0xffb066, true);
                    p.escortHull = Math.max(0, Math.min(1, ship.hull / Math.max(1, ship.maxHull)));
                    if (!p.transportLine) {
                        p.transportLine = true;
                        this.playDistressLine(active, ['Wir sind an Metall geschrammt. Halt die Linie!', 'We clipped metal. Hold the line!']);
                    }
                    if (ship.hull <= 0) {
                        this.loseDistressEscort(active, ship);
                        return;
                    }
                }
            } else ship.distressStraySince = 0;
        }

        if (now >= (p.nextEscortMonitorAt ?? 0)) {
            p.nextEscortMonitorAt = now + 1;
            this.setDistressMonitor(active);
        }
    },

    completeDistressEscort(active, ship) {
        const setup = distressSetup(active.variant, active.setup);
        const hullFraction = Math.max(0, Math.min(1, ship.hull / Math.max(1, ship.maxHull)));
        const base = Math.round(setup.payment * (0.55 + 0.45 * hullFraction));
        const clean = active.progress.strayed ? 0 : Math.round(setup.payment * DISTRESS_ESCORT_CLEAN_BONUS);
        const reward = base + clean;
        this.renderer?.spawnHyperdriveStreak?.(ship.position, [0, 0, 1], 0xf0b66b, ship.id);
        this.ships = this.ships.filter(entry => entry !== ship);
        this.renderer?.syncShips?.(this.ships);
        this.finishDistress(active, 'escaped', {
            reward, crew: [ship],
            ...distressEnding(active, clean ? 'escapedClean' : 'escapedRough', {reward: formatCredits(reward), hull: Math.round(hullFraction * 100)}),
        });
    },

    loseDistressEscort(active, ship) {
        const id = `wreck-distress-${active.id}-lost`;
        this.save.world.combatWrecks ??= {};
        if (!this.save.world.combatWrecks[id]) {
            const record = {
                id,
                name: `${active.caller} · ${distressText(['Wrack', 'wreck'])}`,
                position: [...ship.position],
                radius: 7,
                velocity: [...ship.velocity],
                systemId: active.systemId,
                instanceId: active.instanceId,
                sensorRange: 650,
                scanned: false,
                derelict: ship.hullId || 'mule',
                distressEventId: active.id,
                distressPersistent: true,
                contents: [{id: `distress-cargo-${active.id}-lost`, kind: 'cargo', commodity: 'machinery', quantity: 2}],
            };
            this.save.world.combatWrecks[id] = record;
            const node = combatWreckNode(record);
            this.wreckNodes ??= [];
            if (!this.wreckNodes.some(entry => entry.id === id)) this.wreckNodes.push(node);
            this.renderer?.addCombatLootNode?.(node);
        }
        ship.hull = 0;
        this.renderer?.spawnExplosion?.(ship.position, true, 1.5);
        this.ships = this.ships.filter(entry => entry !== ship);
        this.renderer?.syncShips?.(this.ships);
        this.finishDistress(active, 'lost', {reward: 0, ...distressEnding(active, 'lost')});
    },

    distressBeaconView() {
        const active = activeState(this);
        if (!active || active.variant !== 'debris' || active.phase === 'signal' || active.progress.method !== 'escape') return undefined;
        const route = active.progress.route;
        if (!Array.isArray(route) || route.length < 2) return undefined;
        const ship = liveEventShips(this, active, entry => entry.distressRole !== 'pirate')[0];
        if (!ship) return undefined;
        const player = this.save.player;
        if (distance(player.position, ship.position) > DISTRESS_ESCORT_RANGE) return undefined;
        const progress = routeProgress(route, player.position);
        return {
            points: route,
            activeIndex: Math.min(route.length - 1, progress.index + 1),
            range: active.progress.beaconsFailed ? DISTRESS_BEACON_FAIL_RANGE : DISTRESS_BEACON_RANGE,
            player: [...player.position],
        };
    },

    distressPocketView() {
        const active = activeState(this);
        if (!active || active.variant !== 'debris' || active.phase === 'signal') return undefined;
        if (active.systemId !== this.save.player.systemId) return undefined;
        if (distance(active.position, this.save.player.position) > 8000) return undefined;
        return {
            key: `${active.id}:${Math.round((Number(active.progress.exitYaw) || 0) * 1000)}`,
            center: [...active.position],
            exitYaw: Number(active.progress.exitYaw) || 0,
        };
    },

    distressWaypoint() {
        const active = activeState(this);
        const player = this.save.player;
        if (!active || !player || player.dockedAt || this.arena || this.activeRace) return undefined;
        if (player.systemId !== active.systemId || player.currentTargetId !== active.id) return undefined;
        if (active.instanceId && this.activeInstanceId && active.instanceId !== this.activeInstanceId) return undefined;
        const title = distressText(distressLabel(active));
        return {
            id: active.id,
            kind: 'waypoint',
            exploration: true,
            distress: true,
            position: [...active.position],
            name: title,
            shortName: active.caller,
            radius: 0,
        };
    },

    distressSelect(id) {
        const active = activeState(this);
        if (!active || active.id !== id) return false;
        this.save.player.currentTargetId = id;
        this.ui?.hideShipMenu?.();
        this.updateAssetWarmup?.(true);
        return true;
    },

    // Docking settles survivor pods that were recovered by normal fly-over.
    settleDistressSurvivors() {
        if (this.save.arena) return 0;
        const relief = deliverRelief(this);
        if (relief) {
            const {history} = this.save.world.distress ??= {history: []}, port = this.save.player.dockedAt;
            this.save.world.distress.history = [relief, ...(history ?? [])].slice(0, 8);
            reportOutcome(this, relief, 'Ember', LOCATIONS[port].systemId, LOCATIONS[port].position);
            this.persistSave?.();
        }
        const pods = (this.save.player.sealedCargo ?? []).filter(item => typeof item.missionId === 'string' && item.missionId.startsWith('distress-survivor-'));
        if (!pods.length) return 0;
        const units = pods.reduce((sum, item) => sum + Math.max(0, Number(item.units) || 0), 0);
        if (units <= 0) return 0;
        const reward = units * DISTRESS_REWARD_PER_SURVIVOR;
        this.save.player.sealedCargo = this.save.player.sealedCargo.filter(item => !pods.includes(item));
        this.save.player.credits = Math.max(0, Number(this.save.player.credits) || 0) + reward;
        this.save.world.distress ??= {history: []};
        this.save.world.distress.history ??= [];
        this.save.world.distress.history.unshift({id: 'distress-survivors', variant: 'wreck', setup: 0, outcome: 'survivors-delivered', at: nowOf(this), reward});
        this.save.world.distress.history = this.save.world.distress.history.slice(0, 8);
        this.ui?.pushEvent?.(distressText([`${units} ${units === 1 ? 'Überlebender' : 'Überlebende'} abgeliefert · ${formatCredits(reward)}`, `${units} ${units === 1 ? 'survivor' : 'survivors'} delivered · ${formatCredits(reward)}`]), 'success', 5600, t('SURVIVORS'));
        this.audio?.play?.('reward');
        this.persistSave?.();
        return reward;
    },

    // Deterministic entry point for the review environment and probes.
    debugStartDistress(variant, setup = 0, options = {}) {
        clearDistressInbound(this);
        if (!distressVariant(variant)) return false;
        normalizeDistress(this.save.world);
        const data = this.save.world.distress;
        for (const ship of [...this.ships]) if (ship.distressActor) this.ships.splice(this.ships.indexOf(ship), 1);
        const now = nowOf(this);
        const position = options.position
            ? [...options.position]
            : offset(this.save.player.position, [options.distance ?? 240, 0, 0]);
        const active = createDistressRecord({
            counter: (data.counter ?? 0) + 1, variant, setup, seed: options.seed ?? 424242,
            position, systemId: this.save.player.systemId, instanceId: this.activeInstanceId, now,
            intercept: options.intercept,
        });
        this.prepareRouteCall(active);
        if (options.situation) pinSituation(this, active, now, options.situation);
        data.counter = (data.counter ?? 0) + 1;
        const setupData = distressSetup(variant, setup);
        const targetPhase = options.phase === 'signal' ? 'signal' : options.phase === 'involved' ? 'involved' : 'discovered';
        active.survivors.total = setupData.wreck?.survivors ?? 0;
        if (options.exposed) {
            if (active.force) active.force.start = now;
            active.progress.exposed = true;
            active.progress.scanRevealed = true;
        }
        if (options.betrayed) active.progress.betrayed = true;
        if (options.deadline) active.deadline = now + options.deadline;
        if (options.pickup) {
            // Review/probe entry point for the hyperdrive pickup card.
            active.progress.pickup = true;
            active.progress.pickupAt = now;
        }
        data.active = active;
        data.nextAt = 0;
        if (targetPhase !== 'signal') {
            this.discoverDistress(active, now);
            if (targetPhase === 'involved') {
                active.phase = 'involved';
                active.involvedAt = now;
                active.progress.lastProgressAt = now;
                active.deadline = active.deadline || now + 240;
            }
        }
        if (options.damage) {
            for (const ship of this.ships) if (ship.distressEventId === active.id) ship.hull = Math.max(1, ship.maxHull * options.damage);
        }
        if (options.exposed) {
            active.phase = 'involved';
            active.involvedAt = active.involvedAt || now;
            for (const ship of this.ships) if (ship.distressEventId === active.id && ship.distressRole === 'pirate') {
                ship.poweredDown = false;
                ship.standingDown = false;
                ship.hostile = true;
                ship.authorizedTarget = true;
                ship.distressTargetId = 'player';
            }
            this.retargetDistress(active);
        }
        if (options.energy !== undefined) this.save.player.energy = options.energy;
        if (options.cargo) this.save.player.cargo = {...options.cargo};
        if (options.parts !== undefined) this.save.player.cargo = {...(this.save.player.cargo ?? {}), machinery: options.parts};
        if (options.looted && active.variant === 'wreck') {
            for (const wreck of eventWrecks(this, active)) for (const entry of wreck.contents) entry.quantity = 0;
            for (const wreck of eventWrecks(this, active)) wreck.contents = [];
        }
        if (options.rescued) active.survivors.rescued = Math.min(active.survivors.total, options.rescued);
        this.snapshotDistressActors(active);
        // A pickup has no objective yet: the card is the whole event until the
        // pilot decides to follow the bearing.
        if (!options.pickup) this.setDistressMonitor(active);
        this.persistSave?.();
        if (options.pickup) {
            // Same card the game opens: the call itself, no portrait.
            this.ui?.showStoryLine?.(active.caller, distressPickupLine(active), 'neutral', active.id);
        }
        return {id: active.id, variant, setup, phase: active.phase, position: [...position]};
    },
};
