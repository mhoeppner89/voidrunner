// Career decisions only. Flight, weapons, radio, sensors and surrender remain
// with their normal controllers. A flight can suggest a bearing or a target,
// never supply another pilot with a firing solution.
import {combatTargetEligible} from './combatTargeting.js';
import {independentFlight} from './pilotLog.js';
import {distanceSq} from './sensors.js';
import {npcPathBlocked} from './npcNav.js';

function freeFlight(s, h) {
    return !s.arena && !s.squad && !s.world?.match && !s.save.player.dockedAt
        && !s.liveFleet && !s.waveOwner && !s.storyGroup && !s.relayPatrol
        && !s.save.world.distress?.active && !h.fleetId && !h.encounterId && !h.missionId
        && !h.distressEventId && !h.storyRole && !h.regularShip && !h.returningCaptain
        && !h.tutorialEnemy && !h.tutorialPatrol && !h.tutorialCompanion && !h.campaignCombat
        && !h.crewPilot && !h.rival && !h.launchOwner && !h.breakOffAt && !h.stationDock
        && !h.jumpPursuit && !h.relayPatrol && !h.inspection && !h.arrestedBy && !h.captured
        && !s.activeRace && !s.save.player.raceReturn && independentFlight(s.save);
}

function sees(s, h, target) {
    return s.canSee(h.position, target.position, target.dark, Math.hypot(...target.velocity), target.speed, target, h);
}

function raider(s, h) {
    return h.faction === 'pirates' && h.hostile && !h.fleeing && h.radioGroup?.size > 1
        && (h.role === 'pirate' || h.role === 'escort') && !h.capitalClass
        && (h.silentPatrol || s.raidReserve?.group?.includes(h)) && freeFlight(s, h);
}

// The ambusher knows its partner's radio call, not the position of a
// concealed player. Only the partner that still has contact keeps pressing.
export function piratePartner(s, ship) {
    if (!raider(s, ship) || !combatTargetEligible(ship)) return;
    // Search runs at 60 Hz. A failed look for a partner must not rescan
    // every contact on every step while the solo ambush roll is closed.
    const now = s.save.world.time;
    if (now < ship.nextPartnerCheck) return;
    for (const other of s.ships) {
        if (other !== ship && other.radioGroup === ship.radioGroup && other.targetId === 'player'
            && other.radioClearSeconds > 0 && !other.search && !other.fieldTactic?.kind
            && !other.combatPlan?.recovery?.active && combatTargetEligible(other) && raider(s, other)
            && distanceSq(ship.position, other.position) < 900 ** 2 && s.shipTracksPlayer(other)) return other;
    }
    ship.nextPartnerCheck = now + .5;
}

function patrol(s, h) {
    return h.role === 'patrol' && !h.fleeing && !h.capitalClass && !h.patrolMemoryActive && !h.search
        && !h.combatPlan?.recovery?.active && !h.fieldTactic?.kind && !h.pursuitHoldFire
        && combatTargetEligible(h) && freeFlight(s, h);
}

// Called on the normal planning tick. Keep the point ship on the chase.
// Its partner cuts across the observed course, or brackets a head-on pass.
// During a holdup the designated Talon escort moves out to cover the exit
// while the caller closes. No new demand, timer or change of fire authority.
export function planIntercept(s, ship, plan, team, target, distance) {
    if (!plan.visible || !target || plan.recovery.active || ship.fieldTactic?.kind || s.arena) return;
    const demand = ship.holdFire && (ship.pendingMugLeaderId || ship.mug) && ship.attackRole === 'flank'
        && ship.targetId === 'player' && raider(s, ship);
    if (!demand && (ship.faction !== 'concord' || !team?.leader || team.leader === ship
        || !team.members.includes(ship) || !patrol(s, ship) || !patrol(s, team.leader)
        || team.leader.combatPlan?.targetId !== ship.targetId || !team.leader.combatPlan.visible
        || team.leader.targetId !== ship.targetId || team.leader.hostile !== ship.hostile
        || distance <= ship.fireRange || plan.aimingRun)) return;
    if (ship.targetId === 'player' ? !ship.radioClearSeconds || !s.shipTracksPlayer(ship)
        : !combatTargetEligible(target) || !sees(s, ship, target)) return;
    if (demand && distance < Math.max(130, plan.clearance * 2)) return;

    // Project the target's transverse motion, capped so that a fast crossing
    // cannot send the interceptor out of the fight. The second axis separates
    // supporting hulls even on a stationary mark.
    const axis = plan.teamAxis.copy(plan.targetVelocity).addScaledVector(plan.direct, -plan.targetRadial);
    const speed = axis.length();
    if (speed < 8) axis.copy(plan.right);
    else axis.multiplyScalar(1 / speed);
    const up = plan.teamUp.crossVectors(plan.direct, axis).normalize();
    const cut = Math.min(distance * .65, Math.max(demand ? 235 : 165, speed * Math.min(8, distance / ship.speed)));
    // Keep the side fixed during the turn, including straight-on approaches
    // where the cross product of the sightline and motion is nearly zero.
    let side = 1;
    if (!demand) for (const other of team.members) {
        if (other === ship) break;
        if (other !== team.leader) side = -side;
    }
    plan.candidate.copy(plan.relative).addScaledVector(axis, cut)
        .addScaledVector(up, side * Math.min(180, distance * .34)).normalize();
    plan.end.copy(plan.position).addScaledVector(plan.candidate, Math.min(distance, ship.speed * 3));
    if (npcPathBlocked(s, plan.position, plan.end, ship.id)) return;
    plan.teamAxis.copy(plan.candidate);
    return demand ? 'contain' : 'cutoff';
}

// The League prioritises calls from a wing under fire over finishing a
// healthy target. Otherwise join the gun run of a nearby patrol. Only use
// reports of actual hits/shots, never inspect an enemy's intended victim.
export function leagueSupport(s, ship, valid) {
    if (ship.role !== 'patrol' || s.arena || ship.backup || ship.memoryHunter || ship.hostile || ship.capitalClass || !ship.combatFit) return;
    const now = s.save.world.time;
    if ((now < ship.supportOrder?.next && !ship.supportOrder.enemy) || !patrol(s, ship)) return;
    const order = ship.supportOrder ??= {next: 0};
    if (now >= order.next) {
        order.next = now + .4;
        order.ally = order.enemy = undefined;
        let best = -Infinity, id;
        for (const ally of s.ships) {
            if (ally === ship || ally.faction !== ship.faction || ally.hostile || !combatTargetEligible(ally)
                || distanceSq(ship.position, ally.position) > 800 ** 2 || !freeFlight(s, ally)) continue;
            const hurt = ally.hull < ally.maxHull * .7 || ally.shield < ally.maxShield * .3;
            const guard = hurt && ally.combatThreatUntil > now && ally.combatThreatId;
            // Two patrols already firing must agree whose call wins instead
            // of exchanging targets every time both spill a burst.
            const focus = ally.role === 'patrol' && !ally.fleeing && ally.combatPlan?.visible && ally.lastPatrolShot === ally.targetId
                && (ally.id < ship.id || !(now - ship.lastCombatShotAt < 1.5))
                && now - ally.lastCombatShotAt < 1.5 && ally.targetId;
            const call = guard || focus;
            if (!call || call === 'player') continue;
            const score = guard ? 3 - ally.hull / ally.maxHull : ally.lastCombatShotAt - now;
            if (score <= best) continue;
            best = score;
            id = call;
            order.ally = ally;
            order.reason = guard ? 'protect' : 'focus';
        }
        if (id) for (const enemy of s.ships) {
            if (enemy.id === id) { order.enemy = enemy; break; }
        }
    }
    const {ally, enemy} = order;
    if (!enemy || !combatTargetEligible(ally) || ally.hostile || !valid(s, ship, enemy, false)
        || distanceSq(ship.position, enemy.position) > 950 ** 2 || !sees(s, ship, enemy)) return;
    return order;
}
