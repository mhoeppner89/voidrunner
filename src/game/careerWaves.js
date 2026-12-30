// Fixed-flight-time career encounters. Only plain checkpoint data lives on
// the contract. Renderer scratch, pending searches and live ships stay local.
import {advanceFleet, checkpointFleet, defeated, departFleet, fleetPlan, startFleet} from './careerFleet.js';
import {SCRIP,HOME} from './storyCampaign.js';
import {HOSTILE_ENTRY, PIRATE_ARRIVAL_MIN, PLAYER_RADAR_RANGE} from './combatTravel.js';
import {Vector3, Quaternion} from 'three';
import {LOCATIONS, spawnClearance} from './data.js';
import {CRUCIBLE, main, east, west} from './locations/crucibleLayout.js';
import {recordSortieCredit, recordSortieEncounter} from './careerMetrics.js';
import {restoreFighterDrive} from './weaponFlight.js';
import {rememberPilot, spawnPatrol} from './careerMemory.js';
import {localNest} from './frontier.js';
import {failMission} from './missions.js';
import {t} from './i18n.js';
import {warrantPlan} from './warrantPlan.js';
import {careerLootTier, liveRegion, pirateFighter} from './careerDanger.js';
import {earnStanding} from './factions.js';
import {shareAward} from './careerCrew.js';
import {formatCredits, seededRandom} from './random.js';
import {isTutorialGuided} from './tutorialCampaign.js';

const WARNING = 5, RETRY = .5, MAX_ACTIVE = 4;
const DUEL_DURABILITY = 3, MARK_FIRST_DELAY = 5;
const minePassages = [...main, ...east, ...west];
const distanceSq = (a,b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
const fighting = ship => ship.hull > 0 && !ship.surrendered && !ship.captured && !ship.poweredDown;
const siteOf = job => job.zone ?? job.targetZone;

const RAID_COOLDOWN = 1800, RAID_JITTER = 900, RAID_REWARD = 2500;
function raidDue(world) {
    return world.time + RAID_COOLDOWN + seededRandom(world.seed + ':port-raid:' + world.time)()*RAID_JITTER;
}

// Only the clock survives a departure. Passing a raid never creates a
// contract, reserves a board slot or leaves a battle waiting on the next visit.
export function checkPortRaid(s) {
    const {world,player} = s.save;
    if (s.arena || player.raceReturn || isTutorialGuided(s.save) || player.dockedAt) return;
    const clock = world.portRaids ??= {due:raidDue(world), last:{}};
    if (world.time < clock.due || player.systemId === 'helios-verge' || s.waveOwner || s.laneDrop
        || s.autopilot || s.galaxyJump || s.playerDocking || s.activeRace || s.backupSent
        || s.missionCommsActive() || !s.careerFrigateEncounterOpen()) return;
    for (const id of s.currentDockLocationIds()) {
        const port = LOCATIONS[id];
        if (world.time - clock.last[id] < RAID_COOLDOWN
            || distanceSq(player.position,port.position) > (port.dockRadius+1500)**2) continue;
        const region = liveRegion(world,player.systemId,id);
        if (region.danger < .30) continue;
        const raid = {id:'raid-'+id+'-'+Math.floor(world.time), kind:'raid', targetZone:id,
            factionPatrol:true, postedDanger:region.danger,
            hullId:pirateFighter(careerLootTier(region),true,seededRandom(world.seed+':raid-hull:'+id+':'+world.time)()), pilot:{tier:'veteran',temperament:'aggressive'}};
        if(careerLootTier(region)>1 && port.faction!=='pirates')
            raid.force=fleetPlan(raid.id,world.seed,region,port,world);
        else raid.plan = warrantPlan(raid,world.seed,careerLootTier(region));
        if (!startBattle(s,raid)) return;
        clock.last[id] = world.time;
        clock.due = raidDue(world);
        const attacker = s.ships.find(ship => ship.encounterId === raid.id);
        if(!raid.force)spawnPatrol(s,true,attacker,seededRandom(raid.id),port.faction);
        s.backupSent = true;
        s.backupClearAt = undefined;
        s.audio.play('threat');
        return;
    }
}

function finishRaid(s,job) {
    if (!job.battle.participated) return;
    const port = LOCATIONS[job.targetZone];
    s.save.player.credits += RAID_REWARD;
    earnStanding(s.save.player,port.faction,2);
    recordSortieCredit(s.save,RAID_REWARD,'bounties');
    shareAward(s.save,RAID_REWARD);
    s.ui.pushEvent(t('{port} paid you {credits} for helping drive off the raiders.',
        {port:port.name,credits:formatCredits(RAID_REWARD)}),'success',5000,t('PORT DEFENDED'));
}

// Restore an interrupted flight before admitting traffic. A suspended visit
// still has to meet the ordinary approach and encounter gates.
export function interruptedBattle(save) {
    const station=save.world.portRaids?.active;
    if(station && LOCATIONS[station.targetZone]?.systemId===save.player.systemId)return station;
    const raid=save.story?.ch1.raid;
    if(raid?.battle && raid.battle.suspendedAt==null && save.player.systemId===HOME)return raid;
    const nest = localNest(save.world,save.player.systemId);
    if (nest?.battle && nest.battle.suspendedAt == null) return nest;
    for (const m of save.activeMissions)
        if (m.battle && m.battle.suspendedAt == null) return m;
}
const scalarFields = ['hull','shield','energy','snaredUntil','driveWear','driveSide','radarWear','gunWear','shieldDelay','fireCooldown','missileCooldown',
    'playerHullDamage','bountyValue','lifetime','gunBurstPauseUntil'];
const flags = ['surrendered','fleeing','poweredDown','gunsDamaged','crippled','walletPaid','cargoEjected'];

export function snapshot(ship) {
    const fit = ship.combatFit;
    const state = {position:[...ship.position], rotation:[...ship.rotation], velocity:[...ship.velocity], attackRole:ship.attackRole,
        items:ship.equipmentRecords ?? [], lootKey:ship.lootKey,
        rounds:fit.racks?.map(r => r.missiles) ?? [], fireAt:[...fit.fireAt]};
    for (const key of scalarFields) if (Number.isFinite(ship[key])) state[key] = ship[key];
    for (const key of flags) if (ship[key]) state[key] = true;
    return state;
}
export function checkpointBattle(s) {
    const job = s.waveOwner;
    if (!job) return;
    if(job.force)return checkpointFleet(s,job.force);
    const b = job.battle;
    for (const ship of s.ships) {
        if (ship.encounterId !== job.id || ship.hull <= 0 || ship.captured) continue;
        b.survivors[ship.encounterSlot] = snapshot(ship);
    }
}

function removeWarning(s,b) {
    if (b.warning) s.ui.setRunInbound?.(null);
    delete b.warning;
}
export function release(s, job) {
    if(job.force)departFleet(s,job.force);
    if(job.kind==='raid' && s.save.world.portRaids?.active===job)delete s.save.world.portRaids.active;
    removeWarning(s,job.battle);
    if (job.laneFrom) for (const ship of s.ships)
        if (ship.encounterId === job.id) s.resolveHyperdriveIntercept(ship);
    s.waveOwner = s.waveRestore = s.waveRetry = s.waveBlocked = undefined;
    s.waveSearch = 0;
    s.fightSince = s.bandQuietAt = undefined;
}
export function suspendBattle(s) {
    const job = s.waveOwner;
    if (!job) return;
    if(job.force)return release(s,job);
    if(job.kind==='story'){
        s.checkpointStory();
        if(s.storyPaul)s.storyPaul.hull=-1;
        s.ui.setObjectiveStrip?.(null);
        s.storyPaul=undefined;
    }
    checkpointBattle(s);
    const b = job.battle;
    b.suspendedAt = s.save.world.time;
    delete b.outsideAt;
    for (const ship of s.ships) if (ship.encounterId === job.id && ship.hull > 0 && !ship.captured) {
        if (s.save.player.currentTargetId === ship.id) s.save.player.currentTargetId = undefined;
        ship.hull = -1;
    }
    release(s,job);
}

function showBearing(s,w) {
    if (!s.renderer.camera?.isCamera) return;
    const projection = s.renderer.projectToScreen(w.point, s.waveProjection ??= {});
    const marker = s.waveMarker ??= {};
    marker.edge = Boolean(s.targetEdge(projection,false,marker));
    if (!marker.edge) { marker.x = projection.x; marker.y = projection.y; }
    marker.angle = marker.angleDeg;
    s.ui.setRunInbound?.(marker);
}

function clear(s, point, eye, positions, job, {restoring = false, covered = false, reserved, large}) {
    const radius=large?80:45;
    const distance = point.distanceToSquared(eye);
    if (!(distance >= (restoring ? 20 : PIRATE_ARRIVAL_MIN)**2) || !restoring && distance > PLAYER_RADAR_RANGE**2) return false;
    if (!restoring && !s.clearOfPlanets(point,radius)) return false;
    const xyz = point.toArray();
    const gate = job?.kind === 'nest' ? LOCATIONS[job.zone] : null;
    if (gate && !restoring && distanceSq(xyz,gate.position) < (gate.radius+45)**2) return false;
    for (const id of s.currentDockLocationIds()) {
        const port = LOCATIONS[id];
        if (distanceSq(xyz,port.position) < (restoring ? port.radius + 10 : spawnClearance(port))**2) return false;
    }
    for (const ship of s.ships) {
        if (ship.hull <= 0) continue;
        const clearance = ship.capitalClass ? Math.hypot(...s.npcHullExtents(ship)) + radius : restoring ? 20 : radius;
        if (distanceSq(ship.position,xyz) < clearance**2) return false;
    }
    if (reserved?.some(p => distanceSq(p,xyz) < 55**2)) return false;
    if (positions.some(p => distanceSq(p,xyz) < (restoring ? 20 : large ? 90 : 55)**2)) return false;
    return s.entryPositionClear(point,s.activeFieldObstacles() ?? [],restoring ? 10 : radius)
        && (restoring || covered || !s.lineBlocked(eye,point));
}

// Atomic placement. Try the reserved positions first, then small parallel
// translations. A failed reservation never moves a pilot to an unseen bearing.
export function formation(s, count, preferred, warning, job = s.waveOwner, reserved, large = false) {
    const eye = new Vector3(...s.save.player.position);
    const end = performance.now() + 1;
    const yaw = new Quaternion().fromArray(s.save.player.rotation);
    const axis = new Vector3(1,0,0).applyQuaternion(yaw);
    const now = s.save.world.time;
    const blocked = now - (s.waveBlocked ?? now);
    const wide = blocked >= 10;
    // Only reinforcements get a warning. Alternate radii so even a one-point
    // search budget reaches the outer ring on the next retry.
    const expand = wide && !warning;
    const covered = warning ? warning.covered === true : expand && blocked >= 20;
    const checks = {covered,reserved,large};
    // Radial samples can land outside the mine while the pilot is deep
    // inside it. Try the shaft and galleries before the surrounding space.
    const passages = !warning && s.activeInstanceId === CRUCIBLE ? minePassages.length : 0;
    const attempts = warning ? 13 : passages + (expand ? 48 : wide ? 24 : 8);
    const cursor = warning ? 0 : s.waveSearch ?? 0;
    for (let attempt=0; attempt<attempts; attempt++) {
        if (attempt && performance.now() >= end) break;
        const sample = (cursor+attempt) % attempts;
        if (!warning) s.waveSearch = (sample+1) % attempts;
        const radial = sample - passages;
        const outer = expand && radial % 2 === 1;
        const i = expand ? Math.floor(radial/2) : radial;
        const points = [];
        let center, shift;
        if (warning) {
            shift = new Vector3();
            if (i) shift.setComponent((i-1)%3, (i%2 ? 1 : -1) * (i<=6 ? 50 : 100));
        } else {
            if (sample < passages) {
                const [x,y,z] = LOCATIONS[CRUCIBLE].position, [dx,dy,dz] = minePassages[sample];
                center = new Vector3(x+dx,y+dy,z+dz);
                // At the mouth, keep the line along the shaft even when the
                // warning landmark itself lies inside the jump exclusion.
                if (center.distanceToSquared(eye) < 1) continue;
            } else if (!i && preferred) center = preferred.clone();
            else if (wide && !outer && i === 1 && s.waveOwner?.battle.lastClear) center = new Vector3(...s.waveOwner.battle.lastClear);
            else {
                const angle = (i%2 ? -1 : 1) * (i < 2 ? Math.PI/12 : Math.PI/3 + Math.floor(i/2)*Math.PI/8);
                center = new Vector3(Math.sin(angle), wide ? (i%3-1)*.7 : .15, -Math.cos(angle))
                    .setLength(outer ? 1900 : 1580).applyQuaternion(yaw).add(eye);
            }
            const range = center.distanceToSquared(eye);
            if (range < PIRATE_ARRIVAL_MIN**2 || range > PLAYER_RADAR_RANGE**2)
                center.sub(eye).setLength(HOSTILE_ENTRY).add(eye);
            // Behind cover, keep every physical check on each slot below.
            if (!covered && !s.visibleSpawnPosition(center,{required:true,clearance:45,maxAngle:0})) continue;
        }
        if(large && !warning){
            axis.subVectors(center,eye).cross(new Vector3(0,1,0));
            if(axis.lengthSq()<1)axis.set(1,0,0);
            axis.normalize();
        }
        for (let j=0; j<count; j++) {
            const point = warning ? new Vector3(...warning.points[j]).add(shift)
                : center.clone().addScaledVector(axis, (j-(count-1)/2)*(checks.large?100:60));
            if (warning) {
                const range = point.distanceToSquared(eye);
                if (range < PIRATE_ARRIVAL_MIN**2 || range > PLAYER_RADAR_RANGE**2)
                    point.sub(eye).setLength(HOSTILE_ENTRY).add(eye);
            }
            if (!clear(s,point,eye,points,job,checks)) break;
            points.push(point.toArray());
        }
        if (points.length === count) {
            s.waveSearch = 0;
            const mouth = !warning && sample === 0 && passages && new Vector3(...LOCATIONS[CRUCIBLE].position).add(new Vector3(...main[0]));
            return {points,point:warning?.point ?? (mouth || center).toArray(),covered};
        }
    }
    s.waveBlocked ??= now;
    s.waveRetry = now + RETRY;
}

// Scripted flights and raiders use the warrant warning and atomic entry
// without creating a payable contract or making the fighters into marks.
// Each flight owns its launch time. Callers also check that the entire
// next flight fits before showing its five-second warning.
export function reserveReady(live, arrivedAt, now) {
    return live <= 1 || now - arrivedAt >= 20 - 1e-6;
}

export function reserveEntry(s, flight, count, preferred, large=false, warningSeconds=WARNING) {
    const now = s.save.world.time;
    if (now < (s.waveRetry ?? 0)) return;
    if (flight.warning) {
        if (now < flight.warning.at) return showBearing(s,flight.warning);
        const entry = formation(s,count,null,flight.warning,s.waveOwner,undefined,large);
        removeWarning(s,flight);
        if (entry) {
            s.waveBlocked = s.waveRetry = undefined;
            return entry.points;
        }
    } else {
        const entry = formation(s,count,preferred,null,s.waveOwner,undefined,large);
        if (!entry) return;
        flight.warning = {...entry,at:now+warningSeconds};
        s.audio.play('signal-ping',.35);
        showBearing(s,flight.warning);
    }
}

export function cancelReserve(s) {
    if (!s.raidReserve) return;
    removeWarning(s,s.raidReserve);
    s.raidReserve = s.waveBlocked = s.waveRetry = undefined;
    s.waveSearch = 0;
}

export function tickRaidReserve(s) {
    const raid = s.raidReserve;
    if (!raid) return;
    const {player,world} = s.save;
    if (s.arena || player.dockedAt || s.playerDocking || s.autopilot || s.galaxyJump
        || s.waveOwner || s.activeRace || player.systemId !== raid.system
        || distanceSq(player.position,raid.origin) > 3000**2
        || raid.group.some(h => h.standingDown && !h.surrendered)) return cancelReserve(s);
    if (raid.group.some(h => fighting(h) && (h.mug || h.pendingMugLeaderId || h.holdFire))) return;
    const capital = raid.capital;
    if (capital && fighting(capital) && !capital.openedFire && !capital.capitalRelocateUntil && capital.engineThrust !== 0) return;
    const count = raid.group.filter(fighting).length;
    if (!reserveReady(count,raid.at,world.time) || count + raid.count > MAX_ACTIVE) return;
    if (raid.work && !raid.contested) return cancelReserve(s);
    const points = reserveEntry(s,raid,raid.count);
    if (!points) return;
    const group = points.map((p,i) => s.spawnCareerRaider('escort',p,raid.region,raid.rng,false,undefined,
        {tier:raid.tier,final:raid.remaining===1,index:i,capitalSupport:!!capital}));
    if (raid.intercept) for (const h of group) s.hyperdriveInterceptIds.add(h.id);
    s.stageHunterGroup(group[0],group.slice(1),{opening:false});
    if (--raid.remaining === 0) return cancelReserve(s);
    raid.group = [...raid.group.filter(fighting), ...group];
    raid.at = world.time;
}

export function restoreShip(ship,state) {
    if (state.attackRole==='flank' || state.attackRole==='pressure') ship.attackRole=state.attackRole;
    for (const key of scalarFields) if (Number.isFinite(state[key])) ship[key] = state[key];
    for (const key of flags) if (key !== 'crippled') ship[key] = state[key] === true;
    ship.rotation = [...state.rotation];
    ship.velocity = [...state.velocity];
    const fit = ship.combatFit;
    fit.resources.shield = ship.shield;
    fit.fireAt = [...state.fireAt];
    fit.missiles = 0;
    for (const [i,rack] of (fit.racks ?? []).entries()) {
        rack.missiles = Math.min(rack.missiles,state.rounds[i] ?? 0);
        fit.missiles += rack.missiles;
    }
    restoreFighterDrive(ship,state);
    if (ship.surrendered) { ship.hostile = false; ship.targetId = undefined; }
}

// A contract pilot keeps this identity across the launch forecast and
// subsequent waves. Paint selection uses the same ID as the live ship.
export function contractPilot(job,i) {
    return {id:'contract-'+job.id+'-'+i,variant:job.plan.slots[i].hullId,
        faction:'pirates',livery:job.kind==='story'?'original':undefined};
}

function stage(s,job,slots,positions,restoring = false) {
    const group = [], b = job.battle;
    for (const [j,i] of slots.entries()) {
        const spec = job.plan.slots[i], state = restoring ? b.survivors[i] : undefined;
        const options = {placed:true,fitSeed:spec.fitSeed, postedTier:job.plan.tier, snareLead:j===0, snapshot:state};
        const story=job.kind==='story';
        if(story)Object.assign(options,{livery:'original',voiceId:i===0?'pirate-veteran-b':undefined});
        const ship = i === 0 && job.kind !== 'raid' && !story
            ? s.spawnWarrantTarget(job, new Vector3(...positions[j]), LOCATIONS[siteOf(job)], options)
            : s.spawnShip(i === 0 ? 'pirate' : 'escort',positions[j],undefined,undefined,{tier:spec.grade,temperament:spec.temperament},
                {...options,faction:'pirates',hullId:spec.hullId});
        Object.assign(ship,{encounterId:job.id, encounterSlot:i, scout:spec.scout,
            warrantMark:i === 0 && !job.factionPatrol && job.kind !== 'nest',
            id:contractPilot(job,i).id, playerIdentified:true, mugCapable:false, dark:false, cargo:{}});
        if(story){
            ship.noSurrender=ship.unmarked=ship.dark=true;
            ship.name=ship.recognitionName=t('Unmarked raider')+' '+(i+1);
            if(i===2)ship.cargo[SCRIP]=3;
        }
        if (job.kind === 'nest') {
            ship.nestId = job.id;
            ship.nestIndex = i;
            ship.missionId = undefined;
        }
        if (i === 0 && job.plan.template === 'duel') {
            // Start from the fresh career fit, including its hostile shield
            // bonus. Restore the checkpoint's absolute HP below, unscaled.
            ship.maxHull = ship.hull = ship.maxHull * DUEL_DURABILITY;
            ship.maxShield = ship.shield = ship.maxShield * DUEL_DURABILITY;
            ship.combatFit.resources.shield = ship.shield;
        }
        if (state) {
            restoreShip(ship,state);
            if (state.surrendered || state.poweredDown || state.captured || state.claimed) {
                // Older saves kept prizes in the live roster. Retire the slot
                // without replaying the kill or generating another pod.
                const bit=1<<i;
                b.survivors[i]=null;
                b.loot|=bit;
                const paid=state.captured || state.claimed || Boolean(b.paid&bit);
                if (ship.warrantMark && !(b.resolved&bit)) b.legacyMark=paid?'paid':'open';
                b.resolved|=bit;
                s.migrateDerelict(ship,paid);
                continue;
            }
        }
        if (fighting(ship)) {
            group.push(ship);
            if (job.laneFrom) s.hyperdriveInterceptIds.add(ship.id);
        }
        if (restoring && b.suspendedAt == null) ship.jumpArrivalAt = undefined;
    }
    if (group.length) s.stageHunterGroup(group[0],group.slice(1),{
        restoring:restoring && b.suspendedAt == null,
        // A lane drop already started recovery, even if formation had to wait.
        opening:!restoring && !b.index && s.laneDrop!==job,
    });
    if(job.kind==='story' && slots.includes(0) && group.length)s.storyStandoff(group,restoring);
    if (!restoring) {
        b.index++;
        b.arrivedAt = s.save.world.time;
        b.lastClear = [...positions[0]];
        if(job.kind==='story' && b.index===3)s.disableStoryWing();
    }
    const next = job.plan.groups[b.index];
    if (next) {
        s.renderer.preloadGlbShips?.(next.map(i => job.plan.slots[i].hullId),{encounter:true});
        for(const i of next)s.renderer.requestFighterPaint?.(job.plan.slots[i].hullId,contractPilot(job,i));
    }
    s.waveBlocked = s.waveRetry = undefined;
    if (s.waveOwner && !restoring) checkpointBattle(s);
}

function resume(s,job,preferred) {
    const b = job.battle, pending = s.waveRestore;
    const eye = new Vector3(...s.save.player.position);
    const slots = pending.slice(0,job.plan.version >= 4 ? MAX_ACTIVE : 3);
    if (slots.length) {
        let points = [];
        if (b.suspendedAt == null) for (const i of slots) {
            const p = b.survivors[i].position;
            if (!clear(s,new Vector3(...p),eye,points,job,{restoring:true})) break;
            points.push(p);
        }
        if (points.length !== slots.length) points = formation(s,slots.length,preferred,null,job)?.points;
        if (!points) return false;
        stage(s,job,slots,points,true);
        pending.splice(0,slots.length);
    }
    if (!pending.length) {
        s.waveRestore = undefined;
        if (b.suspendedAt != null) {
            b.arrivedAt += s.save.world.time - b.suspendedAt;
            b.origin = [...s.save.player.position];
            delete b.suspendedAt;
        }
        if (b.warning) {
            const checked = formation(s,b.warning.points.length,null,b.warning,job);
            if (checked) {
                b.warning.points = checked.points;
                showBearing(s,b.warning);
            } else removeWarning(s,b);
        }
    }
    return true;
}

export function startBattle(s,job,preferred) {
    if (s.waveOwner || s.save.world.time < (s.waveRetry ?? 0)) return false;
    if(job.force){
        const port=LOCATIONS[job.targetZone];
        if(!startFleet(s,job.force,port.position,port.faction))return false;
        if(!job.battle){
            job.battle={site:port.id,origin:[...s.save.player.position],participated:false};
            recordSortieEncounter(s.save,'raid',job.id);
        }
        s.save.world.portRaids.active=job;
        s.backupSent=true;
        s.liveFleetTick=0;
    }else if (job.battle) {
        s.waveRestore = job.battle.survivors.flatMap((ship,i) => ship ? [i] : []);
        if (!resume(s,job,preferred)) {
            s.waveRestore = undefined;
            return false;
        }
    } else {
        const slots = job.plan.groups[0], entry = formation(s,slots.length,preferred,null,job);
        if (!entry) return false;
        job.battle = {id:job.id,site:siteOf(job),origin:[...s.save.player.position],index:0,arrivedAt:0,
            resolved:0,paid:0,loot:0,participated:false,survivors:job.plan.slots.map(() => null)};
        stage(s,job,slots,entry.points);
        recordSortieEncounter(s.save,job.kind === 'raid' ? 'raid' : 'mission',job.id);
    }
    s.waveOwner = job;
    if (job.battle.legacyMark) {
        const paid=job.battle.legacyMark==='paid';
        delete job.battle.legacyMark;
        release(s,job);
        if (paid) s.save.activeMissions=s.save.activeMissions.filter(m=>m.id!==job.id);
        else s.settleWarrant({missionId:job.id,pilot:job.pilot,name:job.targetName});
        return true;
    }
    checkpointBattle(s);
    return true;
}

export function tickBattle(s) {
    const job = s.waveOwner, b = job.battle, {world,player} = s.save, now = world.time;
    if (job.kind !== 'nest' && job.kind !== 'raid' && job.kind !== 'story' && !s.save.activeMissions.includes(job)) {
        release(s,job);
        return;
    }
    if (player.dockedAt || s.galaxyJump || s.hyperdriveFx === 'active' || s.activeRace
        || LOCATIONS[b.site].systemId !== player.systemId
        || job.kind!=='story' && (job.fieldEntrance || ['field','rings','graveyard'].includes(LOCATIONS[b.site].kind)) && s.activeInstanceId !== b.site)
        return suspendBattle(s);
    if (job.deadline != null && now > job.deadline) {
        const message = failMission(s.save,job);
        if (message) s.ui.pushEvent(message,'danger',4800,t('CONTRACT EXPIRED'));
        release(s,job);
        return;
    }
    if (now < (s.waveRetry ?? 0)) return;
    if(job.force){
        if(now<s.liveFleetTick)return;
        s.liveFleetTick=now+.25;
        if(distanceSq(player.position,b.origin)>3000**2 && !s.ships.some(h=>h.fleetId===job.id && fighting(h)
            && h.targetId==='player' && distanceSq(h.position,player.position)<2000**2)){
            b.outsideAt??=now;
            if(now-b.outsideAt>=10)return suspendBattle(s);
        }else delete b.outsideAt;
        advanceFleet(s,job.force,LOCATIONS[b.site].faction);
        if(defeated(s,job.force,job.force.attackers)){
            release(s,job);
            finishRaid(s,job);
            s.persistSave();
        }
        return;
    }
    if (s.waveRestore) { resume(s,job); return; }
    if(job.kind==='story' && s.save.story.ch1.demandUntil!=null){
        if(now<s.save.story.ch1.demandUntil && s.activeMug())return;
        delete s.save.story.ch1.demandUntil;
    }
    let count = 0, pursuer = false, foreign = false;
    for (const ship of s.ships) {
        if (!fighting(ship)) continue;
        if (ship.encounterId === job.id) {
            count++;
            if (ship.targetId === 'player' && distanceSq(ship.position,player.position) < 2000**2) pursuer = true;
        } else if (s.blocksWarrant(ship)) foreign = true;
    }
    if (!pursuer && distanceSq(player.position,job.kind==='story' && s.storyPaul ? s.storyPaul.position : b.origin) > 3000**2) {
        b.outsideAt ??= now;
        if (now - b.outsideAt >= 10) return suspendBattle(s);
    } else delete b.outsideAt;
    const slots = job.plan.groups[b.index];
    if (!slots) return;
    if(job.kind==='story'){
        // Clear both pairs before the drive fails. The last escort flight
        // waits 25 s and, with the four-ship cap, until one raider is left.
        if(b.index<=2 && count || b.index===3 && count && now-b.arrivedAt<25)return;
        const c=s.save.story.ch1;
        if(b.index===2 && !c.paulDead && (!c.warned || now<c.radioAt || s.missionCommsActive()))return;
    }
    const enRoute = job.plan.template === 'mark-first' && b.index === 1;
    if (enRoute ? now - b.arrivedAt < MARK_FIRST_DELAY - 1e-6 : !reserveReady(count,b.arrivedAt,now)) return;
    if (foreign || count + slots.length > MAX_ACTIVE || s.playerDocking || s.autopilot) return removeWarning(s,b);
    if (b.warning) {
        if (now + 1e-6 < b.warning.at) return showBearing(s,b.warning);
        const entry = formation(s,slots.length,null,b.warning);
        removeWarning(s,b);
        if (entry) stage(s,job,slots,entry.points);
        return;
    }
    const entry = formation(s,slots.length);
    if (!entry) return;
    b.warning = {...entry,at:now+WARNING};
    s.audio.play('signal-ping',.35);
    showBearing(s,b.warning);
}

export function resolveBattleSlot(s,ship,credited) {
    const job = s.waveOwner;
    if (!job || job.id !== ship.encounterId) return;
    const b = job.battle, i = ship.encounterSlot, bit = 1 << i;
    b.survivors[i] = null;
    b.loot |= bit;
    if (credited) b.paid |= bit;
    if (b.resolved & bit) return;
    b.resolved |= bit;
    if (credited) b.participated = true;
    if (job.kind === 'nest') {
        s.resolveNestGuard(ship);
        if (job.defeated === (1 << job.plan.slots.length)-1) release(s,job);
        return;
    }
    if (!job.factionPatrol) {
        if (!ship.warrantMark) return;
        // A won interception ends here, even if a close escort is untouched.
        for (const other of s.ships) if (other.encounterId === job.id && other !== ship && fighting(other)) {
            other.fleeing = other.holdFire = true;
            other.targetId = undefined;
            other.breakOffAt = s.save.world.time + 5;
        }
        b.participated = credited;
    } else if (b.resolved !== (1 << job.plan.slots.length)-1) return;
    release(s,job);
    if (job.kind === 'story') return s.clearStoryRaid();
    if (job.kind === 'raid') return finishRaid(s,job);
    if (b.participated && (job.deadline == null || s.save.world.time <= job.deadline)) s.settleWarrant({missionId:job.id,pilot:job.pilot,name:job.targetName});
    else failMission(s.save,job);
}

// A running mark is still stoppable. Only its actual departure hands the
// pilot and original gun to the rival system. Never promote a reserve slot.
export function leaveBattle(s,ship) {
    const job = s.waveOwner;
    if (!job || job.id !== ship.encounterId) return;
    const b = job.battle;
    if (job.kind === 'raid' || job.kind==='story') return resolveBattleSlot(s,ship,false);
    if (!ship.warrantMark) {
        b.survivors[ship.encounterSlot] = null;
        return;
    }
    const rival = rememberPilot(s,ship,'fled');
    suspendBattle(s);
    if (rival) {
        delete job.battle;
        job.escortCount = 0;
        delete job.plan;
        delete job.laneFrom;
    } else {
        const mark = b.survivors[0];
        mark.fleeing = mark.surrendered = false;
        mark.lifetime = 0;
        job.escapedVisit = true;
    }
}
