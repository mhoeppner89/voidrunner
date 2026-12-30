import {fighterWearSnapshot} from './fighterWear.js';
// Named pilots share the normal traffic, combat, warrant and salvage paths.
import {tickCaptains} from './captainFlight.js';
import {LOCATIONS, SHIPS} from './data.js';
import {fleetRoom} from './fleet.js';
import {SYSTEMS} from './galaxy.js';
import {trafficTier,liveRegion} from './careerDanger.js';
import {isTutorialActive, tutorialGateOpen} from './tutorialCampaign.js';
import {HOSTILE_REPUTATION, ALLIED_REPUTATION} from './factions.js';
import {seededRandom} from './random.js';
import {EQUIPMENT_AFFIXES,EQUIPMENT_RARITIES,RARITY_ORDER} from './equipmentCatalog.js';
import {BASE_OUTFIT_ITEMS} from './outfitting.js';
import {createEquipmentRecord, ownedLegendaries} from './equipmentInventory.js';
import {weaponForOutfit} from './weapons.js';
import {failMission} from './missions.js';
import {resolveFleetPaint} from './fleetPaintCatalog.js';
import {restoreFighterDrive} from './weaponFlight.js';
import {stationSurfaceDistance, STATION_LANDING_CLEARANCE_RANGE} from './stationTraffic.js';
import {rivalReading, rivalVoices, voicedIndex} from './shipVoices.js';
import {DEED_LINES, deedLineIndex, recentDeed, recordDeed} from './worldDeeds.js';
import {t} from './i18n.js';

export const MEMORY_LINES = {
    backup: ["We've got your wing.", "Two patrol ships on your six.", "Stay on them. We're with you."],
    hunter: ["{ship}, cut your drive. You're wanted here.", "{ship}, there's a warrant on your hull.", "{ship}, we have orders to bring you in."],
    friendly: ["Clear skies, {ship}.", "Good to see you, {ship}.", "Quiet watch today, {ship}."],
    cold: ["Last warning, {ship}.", "{ship}, cut power.", "Weapons free on {ship}."],
    'killed-player': ["Left you drifting at {system}.", "Another hull after {system}?", "Your beacon worked at {system}."],
    fled: ["Had to limp home from {system}.", "I owe you for {system}.", "I got clear at {system}."],
    'player-ran': ["You ran at {system}.", "Lost you at {system}.", "Quick exit at {system}."],
    drive: ["Faster than last time.", "New engines. Try running now.", "Hear that? New burner."],
    guns: ["Bigger guns this time.", "New guns. Just for you.", "Brought new barrels."],
    escape: ["I've had enough.", "Keep the wreckage.", "I'll find you again."],
    death: ["Not like this!", "No, no, no!", "Ah, hell."],
};
const political = faction => faction === 'concord' || faction === 'alliance';
const atWar = ship => ship.hostile && ship.hull > 0 && !ship.surrendered && !ship.captured && !ship.holdFire;
const distanceSq = (a,b) => (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
const inRace = s => s.activeRace || s.save.player.raceReturn;
const quietSpace = s => !s.arena && !s.regularRun?.run && !inRace(s) && !s.save.player.dockedAt && tutorialGateOpen(s.save);
const shipName = s => t(SHIPS[s.save.player.shipId]?.name ?? s.save.player.shipId);
const pickLine = (s,ship, kind, params) => {
    const pool=MEMORY_LINES[kind];
    const index=voicedIndex(s.voice,ship,pool,Math.floor(ship.proxRng()*pool.length),params);
    const line=t(pool[index],params);
    const guaranteed=rivalReading(ship.voiceId,kind,params?.system);
    return guaranteed===undefined || s.voice?.barkTexts?.get(ship.voiceId)?.has(line)
        ? line : t(pool[guaranteed],params);
};
export const hunterChance = rep => rep <= HOSTILE_REPUTATION ? .1 + .3*Math.min(1,(-30-rep)/70) : 0;
const primary = ship => ship.equipmentRecords?.find(entry=>entry.key==='guns');
const targetZone = s => {
    const system=SYSTEMS[s.save.player.systemId];
    if(LOCATIONS[s.activeInstanceId]?.systemId===system.id)return s.activeInstanceId;
    return system.locationIds.find(id=>LOCATIONS[id]?.kind==='field') ?? system.locationIds[0];
};
function transmit(s,ship,line) {
    if(!s.sayPilotLine(ship,line))(s.pendingMemoryRadio??=[]).push({ship,line});
}
function depart(s,ship) {
    s.renderer.spawnHyperdriveStreak?.(ship.position,ship.velocity,undefined,ship.id);
    ship.hull=-1;
}
// Replace an existing optional line only after its normal seeded draw.
// The patrol's order to stop remains essential, including the instruction.
export function sayDeed(s, ship, channel, {report, replaces} = {}) {
    if (!quietSpace(s) || channel !== 'traffic' && !ship.playerIdentified) return false;
    const deed = recentDeed(s.save, channel, report);
    if (!deed) return false;
    const pool = DEED_LINES[channel][deed.kind];
    const start = ship.pilot.temperament === 'timid' ? pool.length - 1 : deedLineIndex(s.save, deed, pool);
    const line = pool[voicedIndex(s.voice, ship, pool, start)];
    const order = channel === 'patrol' && deed.kind !== 'assist';
    if (!s.sayPilotLine(ship, line, {tier: order ? 'essential' : 'ambient', replaces})) return false;
    deed.heard[channel] = s.save.world.time;
    return true;
}

export function patrolGreeting(s,ship) {
    if(ship.saidStanding || !political(ship.faction) || ship.role!=='patrol' || !quietSpace(s))return;
    const rep=s.save.player.reputation[ship.faction];
    if(rep<ALLIED_REPUTATION && rep>HOSTILE_REPUTATION)return;
    ship.saidStanding=true;
    if(ship.proxRng()>=.2 || rep<=HOSTILE_REPUTATION && ship.lastCombatShotAt!==undefined)return;
    const params={ship:shipName(s)};
    if(rep<=HOSTILE_REPUTATION)return s.sayPilotLine(ship,pickLine(s,ship,'cold',params),{tier:'ambient'});
    if(s.sayGreeting(ship,'friendly',MEMORY_LINES.friendly,params))s.patrolReplyWindow={shipId:ship.id,until:s.save.world.time+12};
}
export function rememberPilot(s,ship,kind,{escapedPod=false}={}) {
    if(!ship || !quietSpace(s) || isTutorialActive(s.save) || ship.hull<=0 || ship.captured
        || ship.encounterId && (!ship.warrantMark || kind !== 'fled') || ship.nestId || ship.capitalClass || ship.tutorialEnemy || ship.faction!=='pirates'
        || !['ace','veteran'].includes(ship.pilot?.tier))return false;
    const world=s.save.world;
    if(world.rival && !ship.rival || ship.rivalDeparted)return false;
    if(!escapedPod && !ship.hostile && !(ship.surrendered && ship.fleeing))return false;
    if(!escapedPod && kind==='fled' && !ship.rival && (ship.playerHullDamage??0)<ship.maxHull*.5)return false;
    const item=primary(ship)?.item;
    if(!item)return false;
    const warrant=ship.missionId && s.save.activeMissions.find(m=>m.id===ship.missionId && m.kind==='bounty');
    const r=world.rival??={
        voiceId:rivalVoices[ship.pilot.temperament],voiceSeed:ship.voiceSeed,callsign:ship.name,hull:ship.hullId,livery:ship.livery??resolveFleetPaint(ship.hullId,ship),
        tier:ship.pilot.tier,temperament:ship.pilot.temperament,portraitIndex:ship.portraitIndex,
        gun:{baseId:item.baseId,tier:item.tier,rarity:item.rarity,affixes:[...item.affixes],rolls:[...(item.rolls??[])]},
        meetings:1,jumps:0,lastReturn:null,originalWarrant:warrant?.id??null,
    };
    r.voiceId??=rivalVoices[r.temperament];
    ship.voiceId=r.voiceId;
    ship.rival=true;ship.rivalDeparted=true;
    r.seenAt=world.time;r.lastSystem=s.save.player.systemId;r.zone=targetZone(s);r.lastKind=kind;
    r.drive=!!ship.crippled;r.guns=!!ship.gunsDamaged;r.active=null;
    // Someone who had to run doesn't come back alone.
    if(kind==='fled')r.losses=Math.min(9,(r.losses??0)+1);
    if(kind==='fled' && warrant)warrant.escapedVisit=true;
    if(!escapedPod && kind==='fled')transmit(s,ship,pickLine(s,ship,'escape'));
    world.localContractOffersDirty=true;
    return true;
}
export function beforeMemoryJump(s) {
    if(!quietSpace(s))return false;
    const rival=s.save.world.rival;
    if(rival){
        // Leaving also ends a return when the pirate briefly lost its track.
        // Only a new pilot needs a live engagement to earn the first meeting.
        for(const ship of s.ships)if(ship.rival && !ship.rivalDeparted && rememberPilot(s,ship,'player-ran'))return false;
        if(rival.active?.system===s.save.player.systemId){
            rival.lastKind='player-ran';rival.drive=!!rival.active.crippled;rival.guns=!!rival.active.gunsDamaged;
        }
        return false;
    }
    for(const ship of s.ships) {
        if(atWar(ship) && ship.targetId==='player' && (s.shipTracksPlayer(ship) || ship.combatThreatUntil>s.save.world.time)
            && rememberPilot(s,ship,'player-ran'))return true;
    }
    return false;
}
export function scheduleMemoryArrival(s, birthJump=false, rng=seededRandom(s.save.world.seed+':memory:'+s.save.world.time)) {
    const {player,world}=s.save,system=SYSTEMS[player.systemId],r=world.rival;
    s.fightSince=undefined;s.backupSent=false;s.backupClearAt=undefined;s.pendingMemoryRadio=undefined;
    world.memoryArrival=null;
    for(const mission of s.save.activeMissions)delete mission.escapedVisit;
    if(!quietSpace(s))return;
    if(r && !birthJump)r.jumps++;
    const faction=system.faction;
    if(political(faction) && rng()<hunterChance(player.reputation[faction])) {
        world.memoryArrival={kind:'hunters',system:system.id,at:world.time+30+rng()*30};
    }else if(r && r.jumps>=2 && (r.lastReturn===null || world.time-r.lastReturn>=600)
        && liveRegion(world,system.id).piratePressure>=.3 && !isTutorialActive(s.save) && rng()<.15) {
        world.memoryArrival={kind:'rival',system:system.id,at:world.time};
    }
}
export function memoryEncounterOpen(s) {
    if(!quietSpace(s) || s.playerDocking || s.galaxyJump || !s.careerFrigateEncounterOpen())return false;
    for(const id of s.currentDockLocationIds()){
        const port=LOCATIONS[id];
        if(port.kind==='station'){
            if(stationSurfaceDistance(id,s.save.player.position)<=STATION_LANDING_CLEARANCE_RANGE)return false;
        }else if(distanceSq(s.save.player.position,port.position)<((port.dockRadius??50)+40)**2)return false;
    }
    return true;
}
const escortPoint=(s,lead,side=1)=>s.visibleSpawnPosition(s.tmpD.fromArray(lead.position).add(s.tmpE.set(70*side,20,45))).toArray();
export function spawnPatrol(s,isBackup,attacker,rng,faction=SYSTEMS[s.save.player.systemId].faction) {
    const options={faction,hostile:!isBackup,arrival:!isBackup};
    const lead=s.spawnShip('patrol',s.encounterPosition(rng,isBackup?400:1700),undefined,undefined,undefined,options);
    const wing=s.spawnShip('patrol',escortPoint(s,lead),undefined,undefined,undefined,options);
    for(const ship of [lead,wing]){
        ship.hostile=ship.authorizedTarget=!isBackup;
        ship.backup=isBackup;ship.memoryHunter=!isBackup;
        if(isBackup)ship.backupTarget=attacker;
        ship.targetId=isBackup?attacker.id:'player';
        ship.saidStanding=true;
    }
    if(!isBackup)s.stageHunterGroup(lead,[wing]);
    transmit(s,lead,pickLine(s,lead,isBackup?'backup':'hunter',{ship:shipName(s)}));
    return lead;
}
export function growRivalGun(gun,region) {
    const ceiling=trafficTier(region)+1;
    if(gun.tier<Math.min(3,ceiling))gun.tier++;
    else {
        const rank=RARITY_ORDER.indexOf(gun.rarity);
        if(rank>=0 && rank+1<ceiling)gun.rarity=RARITY_ORDER[rank+1];
    }
}
// A posted warrant names its own escort. Otherwise each lost fight brings one
// more pilot, and nobody brings two into the quiet regions.
export function rivalWing(r,region,mission) {
    if(mission?.escortCount!==undefined)return mission.escortCount?1:0;
    const owed=Math.max(r.losses??0,r.meetings>=3?1:0);
    return Math.min(owed,trafficTier(region)>1?2:1);
}
export function spawnRival(s,position,mission,restoring=false) {
    const {world}=s.save,r=world.rival;
    if(!r)return;
    const snapshot=restoring && r.active;
    const lead=s.spawnShip('bounty',position,mission?.id,r.callsign,{tier:r.tier,temperament:r.temperament},{faction:'pirates',arrival:!restoring,placed:!!restoring,hullId:r.hull,livery:r.livery,voiceSeed:r.voiceSeed,voiceId:r.voiceId??rivalVoices[r.temperament]});
    const fitted=primary(lead);
    if(Number.isInteger(r.portraitIndex))lead.portraitIndex=r.portraitIndex;
    if(!restoring){
        const grade=r.gun.rarity;
        growRivalGun(r.gun,s.careerRegionAt(position));
        if(grade!==r.gun.rarity){
            const pool=(BASE_OUTFIT_ITEMS[r.gun.baseId].affixPool??Object.keys(EQUIPMENT_AFFIXES))
                .filter(key=>EQUIPMENT_AFFIXES[key].categories.includes('gun') && !r.gun.affixes.includes(key));
            while(pool.length && r.gun.affixes.length<EQUIPMENT_RARITIES[r.gun.rarity].affixes){
                r.gun.affixes.push(pool.splice(Math.floor(lead.proxRng()*pool.length),1)[0]);
                (r.gun.rolls??=[]).push(Math.round(lead.proxRng()*100)/100);
            }
        }
        r.meetings++;r.lastReturn=world.time;
    }
    const rarity=r.gun.rarity==='named' && ownedLegendaries(s.save.player).has(r.gun.baseId)?'epic':r.gun.rarity;
    // Keep saved progression intact when the hull limits the fitted prize.
    const localTier=snapshot?.gunTier ?? Math.min(r.gun.tier,trafficTier(s.careerRegionAt(position))+1);
    const tier=Math.min(localTier,SHIPS[lead.hullId].tier);
    fitted.item=createEquipmentRecord(r.gun.baseId,{...r.gun,id:fitted.item.id,rarity,tier});
    r.gun.rarity=fitted.item.rarity;
    lead.combatFit.guns[fitted.index]=fitted.item.id;
    lead.combatFit.weaponDefinitions[lead.combatFit.gunIndices.indexOf(fitted.index)]=weaponForOutfit(fitted.item.id);
    r.voiceSeed??=lead.voiceSeed;
    r.voiceId??=lead.voiceId??null;
    Object.assign(lead,{rival:true,noSurrender:true,recognizesPlayer:false,hostile:true,authorizedTarget:true,dark:false,bountyValue:225*r.meetings});
    const wingmen=[];
    if(snapshot){
        Object.assign(lead,{hull:snapshot.hull,shield:snapshot.shield,playerHullDamage:snapshot.playerHullDamage,escapeAt:snapshot.escapeAt});
        if(snapshot.velocity)lead.velocity=[...snapshot.velocity];
        if(snapshot.rotation){lead.rotation=[...snapshot.rotation];lead.prevRotation?.set(lead.rotation);}
        restoreFighterDrive(lead,snapshot);
    }
    // Older checkpoints only recorded whether one escort survived.
    const wing=snapshot ? snapshot.wing ?? (snapshot.wingAlive ? [{hullId:snapshot.wingHull,paint:snapshot.wingPaint}] : [])
        : Array(rivalWing(r,s.careerRegionAt(position),mission)).fill({});
    for(const [i,saved] of wing.entries()){
        if(!fleetRoom(s))break;
        const escort=s.spawnShip('escort',escortPoint(s,lead,i?-1:1),undefined,undefined,undefined,{
            arrival:true,hullId:saved.hullId,livery:saved.paint,drawVersion:snapshot ? 4 : undefined,
        });
        if(saved.hull>0)escort.hull=Math.min(escort.maxHull,saved.hull);
        if(saved.shield>=0)escort.shield=Math.min(escort.maxShield,saved.shield);
        if (snapshot) restoreFighterDrive(escort,saved);
        wingmen.push(escort);
    }
    lead.rivalWing=wingmen;
    s.stageHunterGroup(lead,wingmen,{restoring});
    if(!restoring){
        let line=pickLine(s,lead,r.lastKind,{system:SYSTEMS[r.lastSystem].name});
        if(r.drive)line+=' '+pickLine(s,lead,'drive');
        if(r.guns)line+=' '+pickLine(s,lead,'guns');
        s.sayPilotLine(lead,line);
        r.seenAt=world.time;r.lastSystem=s.save.player.systemId;r.zone=targetZone(s);
    }
    world.localContractOffersDirty=true;
    checkpointRival(s,lead);
    return lead;
}
export function checkpointRival(s,lead) {
    const r=s.save.world.rival;
    if(!r || !lead.rival || lead.rivalDeparted || r.meetings<2 || lead.hull<=0 || s.save.player.dockedAt)return;
    r.active={system:s.save.player.systemId,position:[...lead.position],velocity:[...lead.velocity],rotation:[...lead.rotation],
        hull:lead.hull,shield:lead.shield,escapeAt:lead.escapeAt,
        ...fighterWearSnapshot(lead),
        gunTier:primary(lead)?.item.tier,playerHullDamage:lead.playerHullDamage??0,
        wing:(lead.rivalWing??[]).filter(ship=>ship.hull>0 && !ship.surrendered && !ship.captured)
            .map(ship=>({hullId:ship.hullId,paint:resolveFleetPaint(ship.hullId,ship),hull:ship.hull,shield:ship.shield,...fighterWearSnapshot(ship)})),
        missionId:lead.missionId};
}
export function endRival(s,ship,attackerId) {
    const r=s.save.world.rival;
    if(!ship.rival || !r)return;
    transmit(s,ship,pickLine(s,ship,'death'));
    const warrant=s.save.activeMissions.find(m=>m.rival || m.id===r.originalWarrant);
    if(attackerId==='player'){
        recordDeed(s, 'rival', r.callsign);
        if(warrant)ship.missionId=warrant.id;
        ship.bountyValue=225*r.meetings;
        ship.prizeGunId=primary(ship)?.item.id;
    }
    if(warrant && attackerId!=='player')failMission(s.save,warrant);
    s.save.world.rival=null;s.save.world.localContractOffersDirty=true;
}
export function tickMemory(s) {
    const {player,world}=s.save,now=world.time;
    s.memoryCheckAt=now+.5;
    if(s.pendingMemoryRadio?.length && s.chatterOpen()){
        const next=s.pendingMemoryRadio.shift();s.sayPilotLine(next.ship,next.line);
    }
    if(!quietSpace(s)){s.fightSince=undefined;return;}
    if(world.captains?.length)tickCaptains(s);
    // Keep both responders on the raiders through the gap between groups.
    if (s.waveOwner?.kind === 'raid') {
        const enemy = s.ships.find(ship => ship.encounterId === s.waveOwner.id && atWar(ship));
        for (const ship of s.ships) if (ship.backup) ship.backupTarget = enemy;
        return;
    }
    const r=world.rival, faction=SYSTEMS[player.systemId]?.faction;
    let attacker,backup,warrant,live;
    if(!world.memoryArrival && !r && !s.backupSent && !s.fightSince
        && (!political(faction) || player.reputation[faction]<ALLIED_REPUTATION))return;
    for(const ship of s.ships){
        if(ship.hull<=0)continue;
        if(ship.backup)backup=ship;
        if(ship.rival)live=ship;
        if(!atWar(ship) || distanceSq(ship.position,player.position)>2000**2)continue;
        if(ship.targetId && ship.missionId && s.save.activeMissions.some(m=>m.id===ship.missionId && m.kind==='bounty'))warrant=true;
        const fightingBackup=ship.backupEngaged && s.backupSent && s.ships.some(ally=>ally.backup && ally.hull>0 && ship.targetId===ally.id);
        if(ship.targetId==='player' && s.shipTracksPlayer(ship) || fightingBackup || ship.targetId?.startsWith('hire-') && s.ships.some(ally=>ally.id===ship.targetId && ally.hull>0)){
            attacker=ship;
            if(backup || s.backupSent)ship.backupEngaged=true;
        }
    }
    if(r?.active && !live && r.active.system===player.systemId && !s.missionCommsActive()
        && memoryEncounterOpen(s)){
        spawnRival(s,r.active.position,s.save.activeMissions.find(m=>m.id===r.active.missionId),true);return;
    }
    if(live?.rival && !live.rivalDeparted && live.hostile && live.playerHullDamage>=live.maxHull*.5 && !live.crippled){
        live.escapeAt??=now+5;
        if(now>=live.escapeAt){rememberPilot(s,live,'fled');depart(s,live);return;}
    }
    if (s.waveOwner && s.save.activeMissions.some(m => m.id === s.waveOwner.id)) {
        warrant = true;
        s.fightSince = undefined;
    }
    const wildBand = s.waveOwner?.kind === 'nest' && !warrant;
    if(attacker){
        if (wildBand && s.bandQuietAt != null && s.fightSince != null) s.fightSince += now - s.bandQuietAt;
        s.bandQuietAt = undefined;
        s.backupClearAt=undefined;if (!warrant) s.fightSince??=now;
        if(s.backupSent)attacker.backupEngaged=true;
        if(backup)for(const ally of s.ships)if(ally.backup && ally.hull>0)ally.backupTarget=attacker;
        if(!s.backupSent && !warrant && !world.distress?.active && !isTutorialActive(s.save) && political(faction)
            && player.reputation[faction]>=ALLIED_REPUTATION && now-s.fightSince>=20
            && now >= (world.backupReadyAt??0) && !s.missionCommsActive()){
            spawnPatrol(s,true,attacker,attacker.proxRng);
            attacker.backupEngaged=true;s.backupSent=true;world.backupReadyAt=now+300;
        }
    }else{
        if (wildBand) s.bandQuietAt ??= now;
        else s.fightSince = s.bandQuietAt = undefined;
        if(backup){
            if(!s.backupClearAt){
                for(const ally of s.ships)if(ally.backup)ally.backupTarget=null;
                s.backupClearAt=now+15;
            }
            if(now>=s.backupClearAt)for(const ship of s.ships)if(ship.backup && ship.hull>0)depart(s,ship);
        }else if (!wildBand) s.backupSent=false;
    }
    const due=world.memoryArrival;
    if(!due || due.system!==player.systemId || now<due.at)return;
    if (s.waveOwner || s.warrantVisit?.()) return;
    world.memoryArrival=null;
    if(!memoryEncounterOpen(s))return;
    const rng=seededRandom(world.seed+':arrival:'+due.at);
    if(due.kind==='hunters' && political(faction) && player.reputation[faction]<=HOSTILE_REPUTATION)spawnPatrol(s,false,null,rng);
    if(due.kind==='rival' && r && !live && !isTutorialActive(s.save) && !s.missionCommsActive()){
        const mission=s.save.activeMissions.find(m=>m.rival || m.id===r.originalWarrant);
        if(!mission){
            const distance=1500+rng()*500, eye=s.tmpE.fromArray(player.position);
            const aim=s.tmpD.set(rng()-.5,(rng()-.5)*.4,-1).normalize()
                .applyQuaternion(s.tmpQ.fromArray(player.rotation)).multiplyScalar(distance).add(eye);
            const point=s.visibleSpawnPosition(aim,{required:true,hostile:true});
            if(point && point.distanceToSquared(eye)>=1500**2)spawnRival(s,point.toArray());
        }
    }
}
