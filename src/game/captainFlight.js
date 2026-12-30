import {restoreFighterDrive} from './weaponFlight.js';
import {fighterWearSnapshot} from './fighterWear.js';
import {Vector3, Quaternion} from '../../vendor/three.module.min.js';
import {nearbyCaptain, severContact, finishCaptainFlight} from './captains.js';
import {fighting, fleetRoom} from './fleet.js';
import {independentFlight} from './pilotLog.js';
import {PULSE_COOLDOWN, distanceSq} from './sensors.js';
import {t} from './i18n.js';

export const CAPTAIN_CALLS = {
    'civil-a': "I know that ship. You pulled us out! I'm coming in.",
    'civil-b': "Hey, remember me? I'll take the one on your tail.",
    'civil-c': "You got my crew home. Let me return the favor.",
    'civil-d': "I owe you a drink. Will gunfire do?",
    'announcer-b': "I know your call sign. My turn to cover you."
};

// The same combatant survives a save. Never copy a target, a pooled transform
// or a THREE object into world state. Reacquire from the live contacts on load.
function snapshot(c,ship,system) {
    c.flight={system,position:[...ship.position],velocity:[...ship.velocity],rotation:[...ship.rotation],
        hull:ship.hull,shield:ship.shield,announced:!!ship.captainHailed,...fighterWearSnapshot(ship)};
}

export function checkpointCaptain(s) {
    const {world,player}=s.save;
    const c=world.captains?.find(other=>other.state==='flying');
    if (!c) return;
    const ship=s.ships.find(h=>h.returningCaptain===c.key);
    if (!ship) return; // A reload can save again before the first memory tick.
    if (!fighting(ship) || ship.hostile) severContact(s,ship,ship.hostile?'estranged':'lost');
    else snapshot(c,ship,player.systemId);
}

function aggressor(s,ally) {
    const p=s.save.player;
    let target, best=1500**2;
    for (const h of s.ships) {
        if (h.faction!=='pirates' || !h.hostile || !fighting(h) || h.holdFire || h.fleeing || h.mug || h.pendingMug ||
            h.storyRole || h.regularShip || h.missionId || h.distressEventId || h.fleetId || h.jumpPursuit) continue;
        // A new call needs a confirmed pursuit. Once here, the captain will
        // stay if the pirate switches to our wing or we duck behind cover.
        if (ally ? h.targetId!=='player' && h.targetId!==ally.id && !h.targetId?.startsWith('hire-')
                 : h.targetId!=='player' || !s.shipTracksPlayer(h)) continue;
        const d=distanceSq(h.position,p.position);
        if (d<best) {target=h;best=d;}
    }
    return target;
}

function join(s,c,threat) {
    const {world,player}=s.save, f=c.flight;
    // Come over a shoulder, in front of the cockpit. Use the same entry
    // corridor and jump signature as other arrivals, never a hidden teleport.
    const point=f ? new Vector3().fromArray(f.position)
        : new Vector3(-125,42,-200).applyQuaternion(new Quaternion().fromArray(player.rotation)).add(new Vector3().fromArray(player.position));
    // A checkpoint is a continuation, even on the far side of a rock.
    const safe=f ? point : s.visibleSpawnPosition(point,{friendly:true,clearance:42,required:true});
    if (!safe) return;
    const ship=s.spawnShip('escort',safe.toArray(),undefined,c.name,{tier:'veteran',temperament:'steady'},
        {faction:'independents',hostile:false,placed:true,hullId:c.hullId,voiceId:c.voiceId,fitSeed:world.seed+':rescue:'+c.key});
    ship.portraitIndex=c.portraitIndex;
    ship.returningCaptain=c.key;
    ship.captainHailed=f?.announced;
    ship.targetId=threat?.id;
    ship.backupTarget=threat;
    ship.identifiedByPlayer=true;
    ship.playerSensorAwareness=1;
    ship.noSurrender=true;
    if (f) {
        ship.hull=Math.min(ship.maxHull,f.hull);
        ship.shield=ship.combatFit.resources.shield=Math.min(ship.maxShield,f.shield);
        ship.rotation=[...f.rotation];
        ship.velocity=[...f.velocity];
        restoreFighterDrive(ship,f);
        ship.jumpArrivalAt=undefined;
        ship.arrivalSignatureUntil=0;
    } else {
        const heading=new Vector3().fromArray(threat.position).sub(safe).normalize();
        new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),heading).toArray(ship.rotation);
        heading.multiplyScalar(ship.speed*.8).toArray(ship.velocity);
        s.ui.pushEvent(t('{name} has come to cover you.',{name:c.name}),'success',3800,t('Cover inbound'));
    }
    c.state='flying';
    world.captainAnswered=true;
    snapshot(c,ship,player.systemId);
    return ship;
}

// Called at the existing 2 Hz memory cadence. The transponder makes the
// recognition possible. A deliberate radar ping speeds up the response.
export function tickCaptains(s) {
    const {world,player}=s.save,now=world.time;
    if (s.arena || s.squad || s.galaxyJump || s.playerDocking || player.dockedAt || !independentFlight(s.save)) return;
    const flying=world.captains.find(c=>c.state==='flying');
    if (flying ? flying.flight?.system!==player.systemId : world.captainAnswered) return;
    const c=flying??nearbyCaptain(s.save);
    if (!c) return;
    let ally=flying && s.ships.find(h=>h.returningCaptain===c.key);
    if (ally && (ally.hostile || !fighting(ally))) {
        severContact(s,ally,ally.hostile?'estranged':'lost');
        return;
    }
    if (!flying && (player.transponder===false || player.hull<=0 || s.autopilot ||
        s.storyGroup || s.activeMug?.() || world.distress?.active || s.liveFleet || s.waveOwner || s.raidReserve?.work ||
        s.warrantVisit?.() || s.missionCommsActive() || s.backupSent)) {
        s.captainFightSince=undefined;
        return;
    }
    const threat=aggressor(s,ally);
    if (!ally) {
        if (!flying) {
            if (!threat) {s.captainFightSince=undefined;return;}
            s.captainFightSince??=now;
            if (now-s.captainFightSince<6 && !(world.pulseReadyAt>now+PULSE_COOLDOWN-2)) return;
        }
        const slots=flying?1:Math.max(3,1+(s.raidReserve?.count??0));
        if (!fleetRoom(s,slots) || s.ships.some(h=>h.hull>0 && (h.name===c.name || h.name===c.vessel))) return;
        ally=join(s,c,threat);
        if (!ally) return;
    }
    ally.backupTarget=threat;
    if (threat) {
        ally.captainClearAt=undefined;
        if (!ally.captainHailed && ally.lifetime<16 && s.sayPilotLine(ally,CAPTAIN_CALLS[c.voiceId],{tier:'tactical'})) ally.captainHailed=true;
    } else {
        ally.captainClearAt??=now+9;
        if (now>=ally.captainClearAt) {
            s.renderer.spawnHyperdriveStreak?.(ally.position,ally.velocity,undefined,ally.id);
            ally.hull=-1;
            finishCaptainFlight(world,c,'returned');
        }
    }
}
