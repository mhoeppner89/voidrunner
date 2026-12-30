// One optional discovery per field visit. All clocks are in flight seconds.
// Nothing here owns a mission, a navigation course or a player's sensor track.
import {Vector3} from 'three';
import {LOCATIONS} from './data.js';
import {independentFlight,logFlight} from './pilotLog.js';
import {combatWreckNode,lootCollectionEnabled} from './careerLoot.js';
import {FlightInteraction} from './flightInteraction.js';
import {CONTROLLER_BUTTON_LABELS} from './controllerBindings.js';
import {explorationText as tr} from './explorationData.js';
import {seededRandom} from './random.js';
import {distanceSq,PULSE_COOLDOWN} from './sensors.js';
import {cargoFree} from './economy.js';
import {OUTFIT_ITEMS} from './outfitting.js';
import {receiveEquipment} from './equipmentInventory.js';
import {forgetEquipmentDefinition} from './equipmentCatalog.js';
import {recordDeed} from './worldDeeds.js';
import {FIELDS,INCIDENTS,incidentWreck,placeIncident,report,seamFor} from './fieldIncidentsSites.js';
import {approachFlight,departCrew,resumeFlight,salvagers,saveFlight,signalMarta,warnFlight} from './fieldIncidentsTraffic.js';

const RANGE=95, JAM=1500, COOLDOWN=900;
const active=s=>s.save?.world?.fieldIncidents?.active;
const lockerName=()=>tr(['Quiet Marta · Frachtfach','Quiet Marta · Locker']);
const vec=a=>new Vector3(...a);
const contact=node=>({id:node.id,name:node.name,position:node.position,kind:'wreck'});
const wreckOf=(s,e)=>{
    const wreck=s.save.world.combatWrecks?.[e.id];
    return wreck?.fieldIncident===e.id ? wreck : undefined;
};
const nodeById=(s,id)=>s.wreckNodes?.find(n=>n.id===id);
const valid=e=>e && Object.hasOwn(INCIDENTS,e.kind) && Object.hasOwn(FIELDS,e.site) &&
    /^wreck-field-\d+$/.test(e.id) && Array.isArray(e.position) && e.position.length===3 && e.position.every(Number.isFinite);

function freeFlight(s) {
    const {save}=s, {world,player}=save;
    return !s.arena && !s.squad && !s.activeRace && !player.raceReturn && !player.dockedAt &&
        !save.story?.awaitingSurvey && !save.activeMissions?.length && independentFlight(save) &&
        !s.storyGroup && !s.waveOwner && !s.liveFleet && !s.raidReserve && !world.distress?.active &&
        !s.regularFight?.() && !s.flightCase && !s.sideBeacon && !s.tutorialFleet;
}

function local(s,e) {
    return e && e.site===s.activeInstanceId && LOCATIONS[e.site]?.systemId===s.save.player.systemId && freeFlight(s);
}

function markLocker(s,e) {
    const node=e.locker && nodeById(s,e.locker);
    if (!node) return;
    if (!node.fieldIncidentLocker) {
        node.fieldIncidentLocker=true;
        node.originalName=node.name;
    }
    node.name=lockerName();
}

function clearLock(s,id) {
    if (s.save.player.currentTargetId===id) s.clearTarget();
    if (s.lostTargetId===id) s.lostTargetId=undefined;
}

function leave(s,ledger) {
    const e=ledger.active;
    delete ledger.active;
    s.fieldIncidentLive=undefined;
    s.fieldIncidentHold?.show();
    if (!e?.id?.startsWith?.('wreck-field-')) return;
    const wreck=wreckOf(s,e);
    const node=wreck && nodeById(s,e.id);
    // Drop only the incident's unclaimed stock. Loose salvage has a separate
    // normal wreck ID and survivors already aboard still settle at a port.
    if (wreck) {
        for (const entry of wreck.contents) if (entry.item && !s.save.player.inventory?.items?.[entry.id])
            forgetEquipmentDefinition(entry.id);
        delete s.save.world.combatWrecks[e.id];
        if (node) s.wreckNodes.splice(s.wreckNodes.indexOf(node),1);
        s.renderer?.removeCombatLootNode?.(e.id);
        clearLock(s,e.id);
        const scanned=s.save.world.scannedNodes, index=scanned?.indexOf(e.id);
        if (index>=0) scanned.splice(index,1);
    }
    const locker=e.locker && nodeById(s,e.locker);
    if (locker?.fieldIncidentLocker) {
        locker.name=locker.originalName;
        delete locker.originalName;
        delete locker.fieldIncidentLocker;
    }
    for (const p of s.pickups??[]) if (p.fieldIncident===e.id) {
        p.life=0;
        clearLock(s,p.id);
    }
    // A real pursuer remains subject to combat travel and ordinary culling.
    // Leaving the field must not defeat a fighter, award loot or clear combat.
    for (const h of s.ships??[]) if (h.fieldIncident===e.id) {
        delete h.fieldIncident;
        delete h.pursuitLeaseUntil;
    }
}

function addHull(s,event,spent=false) {
    const wreck=incidentWreck(event,spent);
    (s.save.world.combatWrecks??={})[event.id]=wreck;
    const node=combatWreckNode(wreck);
    s.wreckNodes.push(node);
    s.renderer?.addCombatLootNode?.(node);
    return node;
}

function start(s,ledger,kind,seed) {
    let serial=Number.isSafeInteger(ledger.serial) ? ledger.serial : 0;
    do { serial++; } while (s.save.world.combatWrecks?.['wreck-field-'+serial]);
    const event={id:'wreck-field-'+serial,site:s.activeInstanceId,kind,seed};
    if (!placeIncident(s,event)) return null;
    if (ledger.active) leave(s,ledger);
    ledger.serial=serial;
    ledger.active=event;
    ledger.last=kind;
    ledger.visit=event.site;
    ledger.nextAt=s.save.world.time+COOLDOWN;
    s.fieldIncidentLive=event.id;
    s.fieldIncidentNext=0;
    const node=addHull(s,event);
    markLocker(s,event);
    report(s,event,INCIDENTS[kind].call);
    s.persistSave();
    return contact(node);
}

function tryVisit(s,ledger,site) {
    if (s.autopilot || ledger.visit===site || !lootCollectionEnabled(s) || !freeFlight(s) ||
        distanceSq(s.save.player.position,LOCATIONS[site].position)>LOCATIONS[site].radius**2) return;
    ledger.visit=site;
    const {world,player}=s.save;
    if (ledger.nextAt>world.time || world.silentPatrol || s.activeFrigateEncounterNearby?.() ||
        s.ships.some(h=>h.hostile && h.hull>0 && distanceSq(h.position,player.position)<2600**2)) return;
    // The failed draw is saved too. Crossing a boundary repeatedly or
    // reloading the same expedition cannot reroll its offer.
    ledger.draw=(Number.isSafeInteger(ledger.draw) ? ledger.draw : 0)+1;
    const seed=world.seed+':field:'+site+':'+ledger.draw;
    const rng=seededRandom(seed);
    ledger.nextAt=world.time+240;
    if (rng()<.44) {
        const choices=FIELDS[site].filter(kind=>kind!==ledger.last && !(kind==='marta' && ledger.recoveredMarta));
        if (start(s,ledger,choices[Math.floor(rng()*choices.length)],seed)) return;
    }
    s.persistSave();
}

function unlock(s,e) {
    const wreck=wreckOf(s,e), node=nodeById(s,e.id);
    if (!node || !wreck || !wreck.locked) return;
    wreck.locked=node.locked=false;
    node.lootPulseUntil=s.save.world.time+3;
}

// Pilot, crew and standard tractor transfers share one manifest. The ship
// carrying stolen equipment can drop it again through normal combat salvage.
function collectCrewShare(s,e,ship,split=false) {
    const wreck=wreckOf(s,e), node=nodeById(s,e.id), entry=wreck.contents[0];
    if (entry.kind==='equipment') {
        ship.equipmentRecords.push({key:'freight',index:0,item:entry.item});
    } else {
        const taken=split ? Math.floor(entry.quantity/2) : entry.quantity;
        ship.cargo[entry.commodity]=(ship.cargo[entry.commodity]??0)+taken;
        entry.quantity-=taken;
    }
    if (!split) wreck.contents.length=0;
    node.remaining=split ? entry.quantity : 0;
    if (split) unlock(s,e);
    else clearLock(s,e.id);
    departCrew(s,e);
}

function competition(s,e,now) {
    const wreck=wreckOf(s,e);
    if (e.flight || e.settled) return;
    if (!wreck?.contents.length) {
        e.settled=true;
        departCrew(s,e);
        return;
    }
    const crew=salvagers(s,e);
    if (!crew.length) {
        unlock(s,e);
        e.settled=true;
        report(s,e,['Die Bergungscrew hat sich zurückgezogen. Die Ladung ist frei.', 'The salvage crew has withdrawn. Cargo is free.']);
        return;
    }
    const alongside=crew.find(h=>distanceSq(h.position,e.position)<110**2 && !s.lineBlocked(vec(h.position),vec(e.position),h.id));
    if (!alongside) { delete e.cuttingAt; return; }
    if (!e.cuttingAt) {
        e.cuttingAt=now;
        if (e.kind==='rivals' && !e.shared) report(s,e,['Die Crew öffnet das letzte Fach. Jetzt teilen oder die Fracht abgeben.', 'The crew is cutting the last locker. Split the cargo now or lose it.'],'warning');
    }
    if (!e.shared && now-e.cuttingAt<(e.kind==='prototype'?5:15)) return;
    collectCrewShare(s,e,alongside,e.shared);
    e.settled=true;
    report(s,e,e.shared ? ['Drei Einheiten Gold zur Abholung bereit.', 'Three units of gold ready for collection.']
        : ['Die Crew hat die Ladung geborgen und dreht ab.', 'The crew has the cargo and is pulling away.']);
    s.persistSave();
}

// Survivor pickups normally belong to route calls. Give each a durable ID so
// that even a checkpoint inside collectPickup can be reconciled with the hold.
function rescue(s,e) {
    let saved=0;
    for (const side of [-1,1]) {
        const id='pickup-'+e.id+(side<0 ? '-port' : '-starboard');
        if (s.save.player.sealedCargo?.some(item=>item.missionId==='distress-survivor-'+id)) { saved++; continue; }
        if (s.pickups.some(p=>p.id===id && p.life>0)) continue;
        const point=[...e.position];
        point[0]+=side*26;
        const pod=s.spawnPickup('medicine',point,'distress',1);
        Object.assign(pod,{id,fieldIncident:e.id,distressSurvivor:true,life:900});
        // Pod cradles are fixed on opposite sides of the compartment.
        // Reloading must not move one within reach of the collector.
        s.pickupStore.setPos(pod.slot,...point);
        s.pickupStore.setVel(pod.slot,0,0,0);
        s.pickupStore.snapshot(pod.slot);
    }
    if (saved===2) {
        e.rescued=true;
        unlock(s,e);
        recordDeed(s,'rescue',INCIDENTS[e.kind].name);
        report(s,e,['Beide Bergleute an Bord. Ihre Goldproben gehören dir. Bring die Crew zum Hafen.',
            'Both miners aboard. Their gold samples are yours. Take the crew to port.'],'success');
        s.persistSave();
    }
}

function pulse(s,e,now) {
    if (now<e.pulseAt || e.pulses>=5) return;
    const radius=210+95*e.pulses++, origin=vec(e.position);
    e.pulseAt=now+8;
    const exposed=h=>distanceSq(h.position,e.position)<radius**2 && !s.lineBlocked(origin,vec(h.position),h.id);
    s.renderer?.spawnExplosion?.(e.position,false,1.4);
    if (exposed(s.save.player)) s.damagePlayer(26,tr(['Reaktorstrahlung','reactor radiation']),true,{},undefined,e.position);
    for (const h of s.ships) if (h.hull>0 && !h.derelict && exposed(h)) s.damageShip(h,26,'environment',undefined,{},e.position);
    if (e.pulses===5) {
        if (!wreckOf(s,e)?.contents.length) clearLock(s,e.id);
        report(s,e,['Reaktor ausgebrannt. Keine Strahlung mehr.', 'Reactor spent. Radiation has cleared.']);
    }
}

function approach(s,e,now,d2) {
    const wreck=wreckOf(s,e);
    const range=e.kind==='reactor' ? 850 : e.kind==='prototype' || e.kind==='rivals' ? 2100 : 1400;
    if (!e.started && d2<range**2) {
        e.started=true;
        e.graceUntil=now+45;
        switch (e.kind) {
            case 'prototype': case 'flotilla': case 'rivals':
                warnFlight(s,e,e.kind);
                if (e.kind!=='rivals') unlock(s,e);
                break;
            case 'miners':
                report(s,e,['Zwei Rettungskapseln am Wrack. Lass Platz für beide oder folge der Goldspur.',
                    'Two lifepods by the wreck. Leave room for both or follow the gold trace.']);
                break;
            case 'marta':
                report(s,e,['Frachtfach anvisieren und aufschießen. Ausbau des Reglers sendet einen starken Impuls.',
                    'Target and shoot the locker for cargo. Pulling the regulator sends a strong pulse.'],'warning');
                break;
            case 'reactor':
                e.pulseAt=now+9;
                e.pulses=0;
                unlock(s,e);
                report(s,e,['Strahlungsschübe alle acht Sekunden. Die Reichweite wächst. Hinter Deckung bleiben.',
                    'Radiation pulses every eight seconds. Range increasing. Stay behind cover.'],'warning');
                break;
        }
    }
    if (!e.started) return;
    if (e.kind==='bait' && !e.sprung) {
        const ping=s.save.world.pulseReadyAt-now>PULSE_COOLDOWN-3;
        if (!e.suspect && (wreck?.scanned || ping) && !s.lineBlocked(vec(s.save.player.position),vec(e.position))) {
            e.suspect=true;
            report(s,e,['Die gleiche Stimme, derselbe Atemzug. Der Notruf läuft in Schleife.', 'Same voice, same breath. That distress call is on a loop.'],'warning');
        }
        if (d2<360**2) { e.sprung=true; unlock(s,e); warnFlight(s,e,'bait'); }
    }
    if (e.kind==='miners' && !e.rescued) rescue(s,e);
    if (e.kind==='vein' && wreck?.locked && (s.save.world.depletedAsteroids?.[e.seam]??e.stock)<e.stock) {
        unlock(s,e);
        report(s,e,['Probe bestätigt. Goldbehälter an der Sonde freigegeben.', 'Assay confirmed. Gold canister released at the beacon.'],'success');
    }
    if (e.kind==='reactor') pulse(s,e,now);
    if (e.flight && !(e.flight.retryAt>now)) approachFlight(s,e);
    if (e.kind==='prototype'||e.kind==='rivals') competition(s,e,now);
    if (e.kind==='marta' && e.fadeAt<=now && !e.clear) {
        e.clear=true;
        report(s,e,['Die Antriebsstörung ist abgeklungen.', 'Drive interference has faded.']);
    }
}

// Selecting another contact is reversible. Only taking the regulator or
// agreeing to a share needs a deliberate hold, just like a paid mail action.
const needsHold=verb=>verb==='pull' || verb==='split';
function actionLabel(s,verb) {
    const key=s.input?.usingGamepad ? CONTROLLER_BUTTON_LABELS[s.input.gamepadBindings?.autopilot]?.split(' / ')[0]
        : s.renderer?.touchDevice ? '' : 'J';
    if (needsHold(verb)) return key ? tr([key+' HALTEN','HOLD '+key]) : tr(['HALTEN','HOLD']);
    const target=verb==='locker' ? tr(['FRACHTFACH','CARGO LOCKER'])
        : verb==='drive' ? tr(['REGLER','REGULATOR']) : tr(['GOLDADER','GOLD SEAM']);
    return key ? key+' · '+target : target;
}

function operation(s,e,node) {
    const wreck=wreckOf(s,e);
    if (node.id===e.locker) {
        if (wreck?.contents.length) return {verb:'drive',info:tr(['Frachtfach aufschießen','Shoot to open locker'])};
        return {info:tr(['Frachtfach aufschießen','Shoot to open locker'])};
    }
    if (!wreck?.locked) {
        if (e.kind==='reactor' && e.pulses<5) {
            const seconds=Math.max(0,Math.ceil(e.pulseAt-s.save.world.time));
            return {info:tr(['Schub in '+seconds+' s · ','Pulse in '+seconds+' s · '])+(210+95*e.pulses)+' km'};
        }
        return {info:cargoFree(s.save.player)<1 ? tr(['Frachtraum voll','Cargo full']) : tr(['Zum Einsammeln heranfliegen','Fly close to collect'])};
    }
    if (!node.scanned) return {info:tr(['Zum Scannen nähern','Approach to scan'])};
    const p=s.save.player, near=distanceSq(p.position,e.position)<=RANGE**2;
    if (e.kind==='bait') return {info:tr(['Aufzeichnung · keine Lebenszeichen','Recording · no life signs'])};
    if (e.kind==='marta' && !near && nodeById(s,e.locker)?.remaining>0)
        return {verb:'locker',info:tr(['Fach wählen oder auf 95 km an den Regler heranfliegen','Target locker or fly within 95 km of regulator'])};
    if ((e.kind==='miners'||e.kind==='vein') && seamFor(s,e))
        return {verb:'plot',info:tr(['Goldader anvisieren','Target gold seam'])};
    if (e.kind==='miners') return {info:tr(['Beide Kapseln aufnehmen','Recover both pods'])};
    if (e.kind==='rivals' && e.shared) return {info:tr(['Crew öffnet das Fach','Crew opening locker'])};
    if (!near) return {info:tr(['Bis auf 95 km nähern','Close to 95 km'])};
    if (s.lineBlocked(vec(p.position),vec(e.position),e.id)) return {info:tr(['Sichtlinie blockiert','Line of sight blocked'])};
    if (e.kind==='marta') {
        const mass=OUTFIT_ITEMS[wreck.contents[0]?.id]?.mass;
        if (cargoFree(p)<mass) return {info:tr(['Frachtraum voll','Cargo full'])};
        return {verb:'pull',info:tr(['Regler lösen · sendet Impuls','Pull regulator · emits pulse'])};
    }
    if (e.kind==='rivals') return {verb:'split',info:tr(['Gold mit der Crew teilen','Split gold with crew'])};
    return {info:tr(['Signal erfasst','Signal acquired'])};
}

function execute(s,e,verb) {
    if (verb==='locker' || verb==='drive') return s.selectTarget('wreck',verb==='locker' ? e.locker : e.id);
    if (verb==='plot') return s.selectTarget('asteroid',e.seam);
    if (verb==='split') {
        e.shared=true;
        report(s,e,['Abgemacht. Die Crew gibt deinen Anteil vor Ort frei.', 'Agreed. The crew will release your share when they reach the wreck.']);
    } else if (verb==='pull') {
        const wreck=wreckOf(s,e), entry=wreck.contents[0];
        if (!receiveEquipment(s.save.player,entry.item).ok) return;
        s.save.world.fieldIncidents.recoveredMarta=true;
        wreck.contents.length=0;
        nodeById(s,e.id).remaining=0;
        s._statsDirty=true;
        clearLock(s,e.id);
        signalMarta(s,e);
        s.recordExtractionProgress?.('salvage',1);
        s.ui?.queueSpacePickup?.(entry);
        logFlight(s.save,'find',{id:entry.item.baseId,level:entry.item.rarity,tier:entry.item.tier});
        s.audio?.play('rareFind',.55);
        s.setOwnMonitorStatus?.(tr(['REGLER GEBORGEN','REGULATOR RECOVERED']));
    }
    s.persistSave();
}

export const FieldIncidentMethods={
    // Explicit deterministic playtest entry. Respect the same campaign and
    // placement checks as a natural visit, bypass only its probability/cooldown.
    startFieldIncident(kind) {
        const site=this.activeInstanceId;
        if (!Object.hasOwn(FIELDS,site) || !Object.hasOwn(INCIDENTS,kind) || !freeFlight(this) ||
            !lootCollectionEnabled(this) || LOCATIONS[site].systemId!==this.save.player.systemId) return null;
        const ledger=this.save.world.fieldIncidents??={draw:0,serial:0};
        return start(this,ledger,kind,this.save.world.seed+':demo:'+site+':'+kind);
    },
    updateFieldIncidents() {
        const {world,player}=this.save, now=world.time, site=this.activeInstanceId;
        if (this.arena || this.squad || now<this.fieldIncidentNext) return;
        this.fieldIncidentNext=now+.25;
        if (!world.fieldIncidents && (!Object.hasOwn(FIELDS,site) || !freeFlight(this))) return;
        const ledger=world.fieldIncidents??={draw:0,serial:0}, e=ledger.active;
        if (e && (!valid(e) || !local(this,e))) leave(this,ledger);
        if (!Object.hasOwn(FIELDS,site) || LOCATIONS[site].systemId!==player.systemId) {
            delete ledger.visit;
            return;
        }
        if (!ledger.active) { tryVisit(this,ledger,site); return; }
        const restoring=this.fieldIncidentLive!==e.id;
        if (restoring && !wreckOf(this,e)) {
            // Hydration drops empty combat manifests. Rebuild only the
            // visible wreck and its cover, never its original cargo.
            if (world.combatWrecks?.[e.id]) { leave(this,ledger); return; }
            addHull(this,e,true);
        }
        if (!resumeFlight(this,e)) return;
        markLocker(this,e);
        // The general loader discards transient locks. Restore only a
        // selected, still productive compartment or seam, never a pilot.
        if (restoring && e.lock && !player.currentTargetId) {
            if (e.lock===e.seam && seamFor(this,e)) this.selectTarget('asteroid',e.lock);
            else if ((e.lock===e.id || e.lock===e.locker) && (nodeById(this,e.lock)?.remaining>0 || this.fieldIncidentHazard(e.lock)))
                this.selectTarget('wreck',e.lock);
        }
        if (!lootCollectionEnabled(this)) return;
        approach(this,e,now,distanceSq(player.position,e.position));
    },
    checkpointFieldIncidents() {
        const e=active(this);
        // Startup can checkpoint the world before local traffic or the
        // active instance exists. Preserve the previous crew until restored.
        if (!e || this.arena || this.fieldIncidentLive!==e.id) return;
        if (!valid(e) || !local(this,e)) { leave(this,this.save.world.fieldIncidents); return; }
        const id=this.save.player.currentTargetId;
        e.lock=id===e.id || id===e.locker || id===e.seam ? id : undefined;
        saveFlight(this,e);
    },
    fieldIncidentJam() {
        const e=active(this);
        if (e?.kind!=='marta' || !local(this,e) || e.fadeAt<=this.save.world.time ||
            distanceSq(this.save.player.position,e.position)>JAM**2) return;
        return tr(['Quiet Marta · Antriebsstörung','Quiet Marta · Drive interference']);
    },
    fieldIncidentBusy() {
        const e=active(this);
        if (!local(this,e)) return false;
        if (e.flight) return true;
        return distanceSq(this.save.player.position,e.position)<1500**2 &&
            (e.graceUntil>this.save.world.time || e.fadeAt>this.save.world.time || e.pulses<5);
    },
    fieldIncidentHazard(id) {
        const e=active(this);
        return e?.kind==='reactor' && e.id===id && e.pulses<5 && local(this,e);
    },
    fieldIncidentSeam(id) {
        const e=active(this);
        return e?.seam===id && !!id && local(this,e) && !!seamFor(this,e);
    },
    fieldIncidentContact() {
        const e=active(this);
        if (!local(this,e)) return null;
        const wreck=wreckOf(this,e);
        if (wreck && (wreck.contents.length || this.fieldIncidentHazard(e.id))) return contact(wreck);
        const locker=e.locker && nodeById(this,e.locker);
        return locker?.remaining>0 ? contact(locker) : null;
    },
    fieldIncidentHud(node) {
        const e=active(this);
        if (!e || !node || node.id!==e.id && node.id!==e.locker || !local(this,e)) {
            if (this.fieldIncidentHold?.id) this.fieldIncidentHold.show();
            return;
        }
        const hold=this.fieldIncidentHold??=new FlightInteraction();
        const op=operation(this,e,node);
        hold.show(node.id,op.verb,needsHold(op.verb));
        return {...op,subtitle:node.id===e.locker ? lockerName() : tr(INCIDENTS[e.kind].label),
            plate:op.verb ? actionLabel(this,op.verb) : undefined,progress:hold.progress};
    },
    handleFieldIncidentPress(actions,now=performance.now()) {
        const hold=this.fieldIncidentHold;
        if (!hold || !actions.autopilot && hold.started===undefined) return false;
        const e=active(this), id=this.save.player.currentTargetId;
        const stale=hold.started!==undefined || !!hold.verb;
        if (!local(this,e) || !lootCollectionEnabled(this) || id!==e.id && id!==e.locker) {
            hold.show();
            return stale;
        }
        const node=nodeById(this,id);
        const verb=node && (node.remaining>0 || id===e.locker) && operation(this,e,node).verb;
        if (hold.update(actions.autopilot,actions.autopilotHeld,now,id,verb)) {
            hold.show();
            execute(this,e,verb);
        }
        return stale || !!verb;
    },
};
