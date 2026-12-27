import {spendEnergy} from './combatResources.js';
import {syncLauncherMissileTotal} from './weapons.js';
import {deployDecoy, dropProximityCharge} from './tacticalDevices.js';
import {t} from './i18n.js';

const DECOY_COST=35, PULSE_COST=1.5;

// Keep the clock on the pilot, not on the part. Reconnecting, docking or
// swapping devices cannot clear a cooldown. Only simulation time counts.
export function deviceReadout(save,stats) {
    const p=save.player;
    if(p.raceReturn || !(stats.shieldPulse || stats.decoySeconds))return;
    const shield=stats.shieldPulse>0;
    const remaining=Math.max(0,(p.deviceReadyAt??0)-save.world.time);
    const cooldown=p.deviceCooldown || (shield?20:35);
    return {shield, surge:shield && cooldown===20 && remaining>19, seconds:Math.ceil(remaining), steps:Math.min(48,Math.ceil(48*remaining/cooldown)),
        ready:!remaining && (shield ? p.shield<stats.shield-1 && p.energy>=PULSE_COST : p.energy>=DECOY_COST)};
}

function inFlight(s) {
    const p=s.save.player;
    return p.hull>0 && !p.dockedAt && !p.raceReturn && !s.autopilot && !s.playerDocking &&
        !s.galaxyJump && !s.arena?.multiplayer;
}

export function activateDevice(s) {
    if(!inFlight(s))return false;
    const stats=s.playerStats(),p=s.save.player;
    const device=deviceReadout(s.save,stats);
    if(!device)return false;
    const refuse=msg=>{s.setOwnMonitorStatus(msg,950);return false;};
    if(device.seconds)return refuse(t('RECHARGING · {s}s',{s:device.seconds}));
    if(device.shield){
        const missing=stats.shield-p.shield;
        if(missing<=1)return refuse(t('SHIELDS FULL'));
        const restored=Math.min(missing,stats.shieldPulse,Math.floor(p.energy/PULSE_COST));
        if(restored<1 || !spendEnergy(p,restored*PULSE_COST))return refuse(t('CAPACITOR LOW'));
        p.shield+=restored;
        // Incoming hits still govern the passive recharge delay.
        s.audio?.playCockpit?.('shieldRestore');
        s.setOwnMonitorStatus(t('SHIELDS +{points}',{points:Math.round(restored)}),1400);
    }else{
        if(p.energy<DECOY_COST)return refuse(t('CAPACITOR LOW'));
        if(!deployDecoy(s,stats.decoySeconds-5))return false;
        spendEnergy(p,DECOY_COST);
        s.setOwnMonitorStatus(t('DECOY AWAY'),1400);
    }
    p.deviceCooldown=device.shield?20:35;
    p.deviceReadyAt=s.save.world.time+p.deviceCooldown;
    return true;
}

export function releaseCharge(s,entry) {
    if(!inFlight(s))return false;
    const p=s.save.player, {launcher,mount}=entry, now=s.save.world.time;
    const key=p.shipId+':'+mount.id, rack=p.launcherMagazines?.[mount.id];
    if(p.activeLauncherMountId!==mount.id || rack?.launcherId!=='prox')return false;
    const refuse=msg=>{s.setOwnMonitorStatus(msg,950);return false;};
    if(!rack.rounds)return refuse(t('LAUNCHERS EMPTY'));
    if(s.launcherReadyAt?.[key]>now)return refuse(t('LAUNCHERS RELOADING'));
    if(p.energy<launcher.energyCost)return refuse(t('CAPACITOR LOW'));
    if(!dropProximityCharge(s,launcher))return false;
    spendEnergy(p,launcher.energyCost);
    rack.rounds--;
    syncLauncherMissileTotal(p);
    (s.launcherReadyAt??={})[key]=now+launcher.cooldown;
    s.addPlayerEmission(900);
    if(s.storyGroup)s.storyUnderFire();
    if(s.tutorialFleet)s.tutorialFleet.fired=true;
    s.setOwnMonitorStatus(t('PROX · {count}',{count:rack.rounds}),1100);
    return true;
}
