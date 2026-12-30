import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {activateDevice,deviceReadout} from '../../src/game/flightEquipment.js';
import {equipmentAction,equipmentInstallMount} from '../../src/game/equipmentInventory.js';
import {OUTFIT_ITEMS,loadoutFor,validateLoadout} from '../../src/game/outfitting.js';
import {hydrateSave} from '../../src/game/save.js';
import {fillLauncherMagazines,activeLauncherMagazine,LAUNCHERS,mountedLauncherEntries} from '../../src/game/weapons.js';
import {vectorCorrection,integrateFlightVelocity} from '../../src/game/flightDynamics.js';
import {runRewardPlan} from '../../src/game/arenaRun.js';

function setup(){
 const s=session(),p=s.save.player;
 p.credits=500000;p.dockedAt='helix';s.arena=undefined;
 s.setOwnMonitorStatus=()=>{};s.setMonitorStatus=()=>{};s.playWorldSound=()=>{};
 return s;
}
function change(p,action,options){
 const result=equipmentAction(p,action,options);
 assert.ok(result.ok,action+' '+JSON.stringify(options)+' '+result.code);
 return result.id;
}
function fit(p,baseId,mount='utility-0',tier=1){
 const id=change(p,'buy',{baseId,tier});
 change(p,'install',{id,mountId:p.shipId+'-'+mount});
 return id;
}
test('fitting a rack extension creates no ammunition and preserves paid rounds across removal, saves and a swap',()=>{
 const s=setup();let p=s.save.player;
 const rack=fit(p,'seeker-launcher','launcher-0');
 fillLauncherMagazines(p);
 const module=fit(p,'missile-magazine');
 assert.equal(activeLauncherMagazine(p).launcher.capacity,6);
 assert.equal(activeLauncherMagazine(p).rounds,4);
 assert.equal(LAUNCHERS.seeker.capacity,4);
 fillLauncherMagazines(p);
 change(p,'remove',{id:module});
 assert.equal(activeLauncherMagazine(p).rounds,4);
 assert.equal(p.inventory.items[rack].reserve,2);
 p=hydrateSave(JSON.parse(JSON.stringify(s.save))).player;
 p.launcherMagazines['wayfarer-launcher-0'].rounds=2;
 change(p,'install',{id:module,mountId:'wayfarer-utility-0'});
 assert.equal(activeLauncherMagazine(p).rounds,4);
 change(p,'remove',{id:module});
 change(p,'install',{id:module,mountId:'wayfarer-utility-0'});
 assert.equal(activeLauncherMagazine(p).rounds,4);
});
test('torpedoes, missiles and aft charges only use compatible magazines',()=>{
 const s=setup(),p=s.save.player;p.dockedAt='rook';
 fit(p,'torpedo-launcher','launcher-0');
 fit(p,'missile-magazine');
 assert.equal(activeLauncherMagazine(p).launcher.capacity,2);
 fit(p,'torpedo-magazine','utility-1');
 assert.equal(activeLauncherMagazine(p).launcher.capacity,3);
 fit(p,'prox-launcher','launcher-0');
 assert.equal(activeLauncherMagazine(p).launcher.capacity,4);
});
test('one trigger replaces the previous device and cannot be bypassed by fitting or reward choice',()=>{
 const s=setup(),p=s.save.player;
 fit(p,'shield-capacitor','utility-1');
 const other=change(p,'buy',{baseId:'radar-decoy'});
 const mount=equipmentInstallMount(p,OUTFIT_ITEMS[other],'wayfarer-utility-0');
 assert.equal(mount.index,1);
 assert.equal(equipmentAction(p,'install',{id:other,mountId:'wayfarer-utility-0'}).ok,false);
 const fitNow=loadoutFor(p);
 assert.equal(validateLoadout(p,p.shipId,{...fitNow,utility:[other,fitNow.utility[1],null]}).ok,false);
 assert.equal(runRewardPlan(s.save,'radar-decoy').changes[0].index,1);
 change(p,'install',{id:other,mountId:mount.mount.id});
 assert.equal(s.playerStats().decoySeconds,6);assert.ok(!s.playerStats().shieldPulse);
});
test('capacitor spends only available energy and only for missing shields, with a saved simulation cooldown',()=>{
 const s=setup(),p=s.save.player;fit(p,'shield-capacitor');
 p.energy=80;p.shield=s.playerStats().shield;
 assert.equal(activateDevice(s),false);
 p.dockedAt=undefined;assert.equal(activateDevice(s),false);assert.equal(p.energy,80);
 p.shield-=10;assert.ok(activateDevice(s));assert.equal(p.energy,65);assert.equal(p.shield,s.playerStats().shield);
 p.shield=0;assert.equal(activateDevice(s),false);
 const restored=hydrateSave(JSON.parse(JSON.stringify(s.save)));
 assert.equal(deviceReadout(restored,s.playerStats()).seconds,20);
 s.save.world.time+=20;p.energy=7;assert.ok(activateDevice(s));assert.deepEqual([p.energy,p.shield],[1,4]);
});
test('a blocked or unpaid decoy costs nothing and launching alone makes no bar story',()=>{
 const s=setup(),p=s.save.player;fit(p,'radar-decoy');
 p.dockedAt=undefined;p.energy=34;assert.equal(activateDevice(s),false);
 p.energy=55;s.lineBlocked=()=>true;assert.equal(activateDevice(s),false);
 assert.equal(p.energy,55);assert.ok(!p.deviceReadyAt);assert.ok(!s.save.world.regulars?.facts?.['used-decoy']);
 s.lineBlocked=()=>false;assert.ok(activateDevice(s));assert.equal(p.energy,20);
 assert.equal(deviceReadout(s.save,s.playerStats()).seconds,35);
 assert.equal(s.save.world.regulars?.facts['used-decoy'],undefined);
 assert.ok(s.tacticalDevices.decoy.live);
});
test('no target needed to drop a charge, no stale missile input can drop one, reload and live limit protect ammo',()=>{
 const s=setup(),p=s.save.player;fit(p,'prox-launcher','launcher-0');fillLauncherMagazines(p);
 p.dockedAt=undefined;p.energy=70;
 assert.equal(s.fireMountedMissiles(true),false);
 p.fighterDamage={kind:'drive',quiet:4.99};
 assert.equal(s.fireMountedMissiles(),true);
 assert.equal(s.lastWingFire,s.save.world.time);
 s.updateDamageControl(1/60);
 assert.equal(p.fighterDamage.quiet,0);
 const lastShot=s.lastWingFire;
 s.save.world.time+=.1;
 assert.equal(s.fireMountedMissiles(),false);assert.equal(p.missiles,3);
 assert.equal(s.lastWingFire,lastShot,'a rejected request is not a shot');
 assert.equal(s.save.world.regulars?.facts['used-charge'],undefined);
 for(let i=0;i<2;++i){s.save.world.time+=2;assert.ok(s.fireMountedMissiles());}
 const energy=p.energy;s.save.world.time+=2;assert.equal(s.fireMountedMissiles(),false);
 assert.equal(p.energy,energy);assert.equal(p.missiles,1);
 assert.equal(mountedLauncherEntries(p)[0].launcher.cooldown,1.2);
});
test('vector thrust cancels lateral slip on assisted burns without raising straight-line acceleration',()=>{
 const s=setup();fit(s.save.player,'vector-thrusters');
 const stats=s.playerStats(),forward=new Vector3(0,0,-1),velocity=new Vector3(stats.maxSpeed*.6,0,-10);
 const correction=(assist,boost,energy=40,v=velocity)=>vectorCorrection(stats,v,forward,assist,boost,energy);
 for(const args of [[false,true],[true,false],[true,true,0],[true,true,10,forward]])assert.equal(correction(...args),0);
 const extra=correction(true,true);assert.equal(extra,.45);
 const step=v=>{const out=velocity.clone();integrateFlightVelocity(out,forward,100,150,30,true,true,1,1/60,v);return out;};
 assert.ok(step(1+extra).x<step(1).x);assert.equal(step(1+extra).z,step(1).z);
});
