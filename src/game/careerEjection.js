// The fight ends once. Its two physical remnants outlive the encounter and
// have independent lifetimes, so neither belongs in the combat roster.
import {Vector3, Quaternion} from 'three';
import {checkpointShip, restoreEncounterMembers} from './frigateEncounters.js';
import {rememberPilot} from './careerMemory.js';
import {releaseUnavailablePilot} from './combatTactics.js';

export const EJECTION_CHANCE = {timid:.60, flamboyant:.40, steady:.20, aggressive:.01};
export const CAPTURE_BOUNTY_MULTIPLIER = 1.2;
export const civilian = ship => ship.role === 'trader' || ship.role === 'miner';

export function canEject(session, ship) {
    return !session.arena && !session.activeRace && !session.save.player.raceReturn &&
        !ship.noSurrender && !ship.rival && !ship.storyRole && !ship.capitalClass && !ship.derelict &&
        !ship.poweredDown && !ship.unmarked && ship.hull > 0 && !!ship.pilot;
}

export function launchPod(session, ship, tutorial = false) {
    const up = new Vector3(0,1,0).applyQuaternion(new Quaternion().fromArray(ship.rotation));
    const point = new Vector3().fromArray(ship.position).addScaledVector(up, Math.max(...session.npcHullExtents(ship))+4);
    const pod = session.spawnPickup('escapePod',point.toArray(),'escapePod');
    session.pickupStore.setPosV(pod.slot,point);
    session.pickupStore.setVelV(pod.slot,up.multiplyScalar(16));
    session.pickupStore.snapshot(pod.slot);
    pod.life = 60;
    pod.name = ship.name;
    pod.recognitionName = ship.recognitionName ?? ship.name;
    pod.bonus = Math.round((ship.bountyValue ?? 0) * (CAPTURE_BOUNTY_MULTIPLIER - 1));
    if (tutorial) {
        // Keep the lesson recoverable even after the player shoots the hull.
        pod.tutorialLoot = {name:ship.name, hullId:ship.hullId, variant:ship.variant, role:ship.role,
            lootKey:ship.lootKey, guaranteedLootId:ship.guaranteedLootId,
            equipmentRecords:ship.equipmentRecords.filter(r=>r.item.id===ship.guaranteedLootId)};
        ship.equipmentRecords = ship.equipmentRecords.filter(r=>r.item.id!==ship.guaranteedLootId);
    } else if (ship.faction==='pirates' && ['veteran','ace'].includes(ship.pilot?.tier) && !ship.nestId) {
        // Save the pilot and gun, never the live ship or its circular AI state.
        const {name, pilot, hullId, faction, livery, voiceSeed, portraitIndex, crippled, gunsDamaged} = ship;
        pod.escapee = {name, pilot, hullId, faction, livery, voiceSeed, portraitIndex, crippled, gunsDamaged,
            equipmentRecords:ship.equipmentRecords?.filter(r=>r.key==='guns').slice(0,1)};
    }
    return pod;
}

export function escapePodExpired(session, pod) {
    if (session.save.player.currentTargetId===pod.id) session.clearTarget();
    if (pod.escapee) rememberPilot(session,pod.escapee,'fled',{escapedPod:true});
}

export function abandonHull(session, ship) {
    Object.assign(ship,{derelict:true, poweredDown:true, shield:0, hostile:false, authorizedTarget:false,
        surrendered:false, fleeing:false, burning:false, dark:false, pilot:undefined, targetId:undefined,
        identifiedByPlayer:true, playerSensorAwareness:1, playerAwareness:0, bountyValue:0, noSurrender:true, holdFire:true,
        lifetime:0, derelictAge:ship.derelictAge??0});
    for (const key of ['burn','breakOffAt','jumpPursuit','carrierLaunch','carrierReturning','launchOwner',
        'attackerId','patrolAttacker','mug','pendingMug','recognizesPlayer','entryIntelUntil','pendingMugLeaderId','inspection','task','schedule','stationDock','stationTraffic','convoyLeader',
        'encounterId','missionId','nestId','frigateEncounterId','distressActor','distressEventId','distressUntil',
        'tutorialEnemy','tutorialEncounter','tutorialIndex','claimed','captured','playerLockOccludedUntil'])
        delete ship[key];
    releaseUnavailablePilot(session,ship);
    for (const other of session.ships) {
        if (other.targetId===ship.id) other.targetId=undefined;
        if (other.combatThreatId===ship.id) other.combatThreatId=undefined;
    }
}

export function checkpointEjections(s) {
    const {world, player} = s.save;
    if (world.ejections && !s.ejectionsRestored) return;
    const hulls=[], pods=[];
    for (const ship of s.ships ?? []) if (ship.derelict && ship.hull>0) {
        const record=checkpointShip(ship);
        record.state.derelictAge=ship.derelictAge;
        record.state.guaranteedLootId=ship.guaranteedLootId;
        record.state.prizeGunId=ship.prizeGunId;
        record.state.lootResolved=ship.lootResolved;
        record.state.scout=ship.scout;
        hulls.push(record);
    }
    for (const pickup of s.pickups ?? []) if (pickup.source==='escapePod' && pickup.life>0) {
        const {slot,...pod}=pickup, i=slot*3;
        pods.push({...pod,position:[...s.pickupStore.pos.subarray(i,i+3)],velocity:[...s.pickupStore.vel.subarray(i,i+3)]});
    }
    if (hulls.length || pods.length) {
        world.ejections={systemId:player.systemId,entityCounter:s.entityCounter,pickupCounter:s.pickupCounter,hulls,pods};
        s.ejectionsRestored=true;
    } else delete world.ejections;
}

export function restoreEjections(s) {
    if (s.arena || s.ejectionsRestored) return;
    s.ejectionsRestored=true;
    const saved=s.save.world.ejections;
    if (!saved || saved.systemId!==s.save.player.systemId) return;
    s.entityCounter=Math.max(s.entityCounter,saved.entityCounter);
    s.pickupCounter=Math.max(s.pickupCounter,saved.pickupCounter);
    for (const ship of restoreEncounterMembers(s,saved.hulls)) abandonHull(s,ship);
    for (const {position,velocity,...pod} of saved.pods) {
        const slot=s.pickupStore.alloc();
        s.pickupStore.setPos(slot,...position);
        s.pickupStore.setVel(slot,...velocity);
        s.pickupStore.snapshot(slot);
        s.pickups.push({...pod,slot});
    }
}
