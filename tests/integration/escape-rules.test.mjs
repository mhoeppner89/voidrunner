import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {career} from '../helpers/crew.mjs';
import {flight} from '../helpers/hyperdrive-flight.mjs';
import {session} from '../helpers/session.mjs';
import {countermeasureTrial, missileCells, missileTrial} from '../helpers/missile-flight.mjs';
import {driveRecoveryRemaining} from '../../src/game/combatTravel.js';
import {makeCareerWreck} from '../../src/game/careerLoot.js';
import {snapshot,restoreShip} from '../../src/game/careerWaves.js';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {itemAvailable} from '../../src/game/outfitting.js';
import {equipmentAction,receiveEquipment} from '../../src/game/equipmentInventory.js';
import {refillCost} from '../../src/game/shipStats.js';
import {LAUNCHERS,launcherMagazineEntries,launcherForOutfit} from '../../src/game/weapons.js';
import {breakCueTime, cockpitLockState, MISSILE_PADDING, updateMissileWarning} from '../../src/game/weaponFlight.js';

const dt=1/60, snare=LAUNCHERS.snare;
const fly=()=>{
    const s=career(createNewSave(718,{tutorial:false}));
    Object.assign(s.save.player,{dockedAt:undefined,position:[0,0,0],velocity:[0,0,0],rotation:[0,0,0,1]});
    return s;
};

test('a forced drop blocks a new leg for 30 flight seconds, even after reloading',()=>{
    const s=flight();
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
    s.hyperdriveEncounterAt=s.save.world.time=5;
    // The drop owns the timer even if the opening formation is delayed.
    s.spawnHyperdriveIntercept=()=>false;
    s.updatePlayer(dt,{pitch:0,yaw:0,roll:0,throttleDelta:0});
    assert.equal(s.autopilot,false);
    assert.equal(driveRecoveryRemaining(s),30);
    const sounds=[];
    s.audio.play=id=>sounds.push(id);
    s.toggleHyperdrive();
    assert.equal(s.autopilot,false);
    assert.deepEqual(sounds,['deny']);
    s.save.world.time+=12;
    assert.equal(driveRecoveryRemaining({save:hydrateSave(JSON.parse(JSON.stringify(s.save)))}),18);
    s.save.world.time+=18;
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
});

test('inspections, defending civilians, restored hunters and Arena never start a drive hold',()=>{
    const s=fly();
    const patrol=s.spawnShip('patrol',[0,0,-300],undefined,undefined,undefined,{faction:'concord'});
    patrol.inspection={};
    const civilian=s.spawnShip('trader',[0,0,-500],undefined,undefined,undefined,{convoy:false});
    s.damageShip(civilian,1,'player',[0,0,-490],{},undefined,true);
    assert.equal(driveRecoveryRemaining(s),0);
    const raider=s.spawnShip('pirate',[0,0,-1600]);
    s.stageHunterGroup(raider,[],{restoring:true});
    assert.equal(driveRecoveryRemaining(s),0);
    s.arena={run:true};
    s.stageHunterGroup(raider);
    s.arena=undefined;
    assert.equal(driveRecoveryRemaining(s),0);
});

test('docking and emergency towing clear the intercept and Snare before relaunch',()=>{
    for(const tow of [false,true]){
        const s=fly(),p=s.save.player;
        const cruise=s.playerStats().maxSpeed;
        s.stageHunterGroup(s.spawnShip('pirate',[0,0,-1600]));
        s.damagePlayer(snare.damage,'missile strike',true,snare);
        assert.equal(driveRecoveryRemaining(s),30);
        assert.equal(s.playerStats().maxSpeed,cruise/2);
        if(tow)s.recoverPlayer();
        else s.dockAt('helix',true);
        assert.ok(p.dockedAt);
        assert.equal(driveRecoveryRemaining(s),0);
        assert.equal(s.playerStats().maxSpeed,cruise);
    }
});

test('Snare pierces shields, refreshes both speed limits and expires on the same clock for both pilots',()=>{
    const s=fly(),{player,world}=s.save;
    const h=s.spawnShip('pirate',[0,0,-1600]);
    const pilot=s.playerStats(), npc=s.npcFlightStats(h);
    const sounds=[];
    s.audio.playCockpit=id=>sounds.push(id);
    const check=(stats,base,factor)=>{
        assert.equal(stats.maxSpeed,base.maxSpeed*factor);
        assert.equal(stats.afterburnSpeed,base.afterburnSpeed*factor);
        assert.equal(stats.acceleration,base.acceleration);
    };
    for(const time of [2,8]){
        world.time=time;
        const before=[player.shield,h.shield,player.hull,h.hull];
        s.damagePlayer(5,'missile strike',true,snare);
        s.damageShip(h,5,'player',h.position,snare,undefined,true);
        assert.deepEqual([player.shield,h.shield,player.hull+5,h.hull+5],before);
        world.time+=time===2 ? 5 : 7;
        check(s.playerStats(),pilot,.5);
        check(s.npcFlightStats(h),npc,.5);
    }
    assert.equal(sounds.filter(id=>id==='driveSnare').length,2);
    world.time=16;
    check(s.playerStats(),pilot,1);
    check(s.npcFlightStats(h),npc,1);
});

function pirate(s,fitSeed,postedTier=2,tier='veteran',options={},role='pirate'){
    return s.spawnShip(role,[0,0,-1500],undefined,undefined,{tier},
        {faction:'pirates',placed:true,hullId:'scrapper',fitSeed,postedTier,...options});
}
const carries=h=>h.combatFit.racks.some(r=>r.launcher==='snare');

test('only eligible pirate fits draw a Snare, with at most one carrier per tier I group',()=>{
    const s=fly();
    let low=0, high=0;
    for(let i=0;i<60;i++){
        const key='trial-'+i;
        low+=Number(carries(pirate(s,key,1,'novice')));
        high+=Number(carries(pirate(s,key,2)));
        assert.ok(!carries(pirate(s,key,1,'ace',{},'escort')));
        assert.ok(!carries(pirate(s,key,3,'novice')));
        s.ships.length=0;
    }
    assert.ok(low>0 && low<30 && high>low && high<60);
    const a=pirate(fly(),'test0');
    assert.ok(carries(a));
    const b=pirate(fly(),'test0');
    assert.deepEqual(a.combatFit.racks,b.combatFit.racks);
    const plain=pirate(fly(),'test0',2,'veteran',{fit:{guns:['pulse-cannon'],launcher:'seeker'}});
    assert.ok(!carries(plain));
    assert.equal(a.aiRng(),plain.aiRng());
    for(const faction of ['independents','concord','alliance'])
        assert.ok(!carries(pirate(s,'test0',2,'veteran',{faction})));
    s.arena={};
    assert.ok(!carries(pirate(s,'test0')));
});

test('only Rare or better Snare racks are salvageable, and a recovered magazine can be serviced',()=>{
    const s=fly(),p=s.save.player;
    const common=pirate(s,'test0');
    assert.ok(carries(common));
    assert.ok(!makeCareerWreck(s,common,{intact:true}).contents.some(e=>e.item?.baseId==='snare-launcher'));
    const h=pirate(s,'test76');
    h.combatFit.racks[0].missiles=1;
    const state=JSON.parse(JSON.stringify(snapshot(h)));
    const resumed=pirate(s,'test76',2,'veteran',{snapshot:state});
    restoreShip(resumed,state);
    assert.deepEqual(resumed.combatFit.racks,h.combatFit.racks);
    const drop=makeCareerWreck(s,resumed,{intact:true}).contents.find(e=>e.item?.baseId==='snare-launcher');
    assert.equal(drop.item.rarity,'rare');
    assert.equal(drop.item.rounds,1);
    assert.ok(receiveEquipment(p,drop.item).ok);
    p.dockedAt='helix';p.credits=1e6;
    assert.ok(!itemAvailable(p,'snare-launcher'));
    assert.ok(!equipmentAction(p,'buy',{baseId:'snare-launcher'}).ok);
    assert.ok(equipmentAction(p,'install',{id:drop.id,mountId:'wayfarer-launcher-0'}).ok);
    assert.equal(launcherForOutfit(drop.id).id,'snare');
    assert.equal(refillCost(p),480);
    s.refill();
    assert.equal(launcherMagazineEntries(p)[0].rounds,2);
    assert.equal(refillCost(p),0);

    // Launch the recovered rack beyond standard seeker range, then fly the
    // round all the way through the ordinary hit and damage paths.
    p.dockedAt=undefined;
    s.ships.length=0;
    const target=s.spawnShip('pirate',[0,0,-1200],undefined,undefined,undefined,{placed:true,hullId:'scrapper'});
    const shield=target.shield, speed=s.npcFlightStats(target).maxSpeed;
    p.currentTargetId=target.id;
    s.getTargetRef=()=>({kind:'ship',id:target.id});
    s.updatePlayerRackLocks(3);
    s.fireMissile();
    assert.equal(s.projectiles[0]?.launcherId,'snare');
    for(let i=0;i<600 && !target.snaredUntil;i++){
        s.save.world.time+=dt;
        s.updateProjectiles(dt);
    }
    assert.equal(target.shield,shield);
    assert.equal(target.snaredUntil,s.save.world.time+8);
    assert.equal(s.npcFlightStats(target).maxSpeed,speed/2);
    assert.equal(launcherMagazineEntries(p)[0].rounds,1);
});

test('a pirate prefers Snare in pursuit, warns through the rack lock and launches beyond seeker range',()=>{
    const s=session(), target=new Vector3(),p=s.save.player;
    const h=s.spawnShip('pirate',[0,0,-250],undefined,'Trial',{tier:'veteran'},
        {hullId:'lancer',fit:{launchers:['seeker','snare']}});
    Object.assign(h,{targetId:'player',rotation:[0,1,0,0],velocity:[0,0,0],fireRange:500});
    const step=()=>{s.save.world.time+=dt;s.updateNpcOrdnance(h,target,dt);};
    step();
    assert.equal(h.combatFit.launcher,'seeker');
    p.velocity[2]=80;
    step();
    assert.equal(h.combatFit.launcher,'snare');
    h.position[2]=-1400;p.velocity[2]=0;
    step();
    assert.equal(cockpitLockState(s.ships,s.save.world.time,false),'acquiring');
    assert.equal(s.projectiles.length,0);
    for(let i=0;i<200 && !s.projectiles.length;i++)step();
    const [shot]=s.projectiles;
    assert.equal(shot.launcherId,'snare');
    assert.equal(shot.targetId,'player');
    assert.equal(shot.hitWeapon.snareSeconds,8);
    const f={};
    for(const [eta,pips,expected] of [[3,true,false],[1.23,true,true],[1,false,false]]){
        s.projStore.setPos(shot.slot,0,0,-eta*snare.speed);
        s.projStore.setVel(shot.slot,0,0,snare.speed);
        updateMissileWarning(f,s.projectiles,s.projStore,p);
        assert.equal(f.missileApproach>0,pips);
        assert.equal(f.missileBreak,expected);
    }
});

test('Snare BREAK falls inside the measured dodge window with or without power, and flares can divert it',()=>{
    assert.ok(Math.abs(breakCueTime(snare)-1.4175)<1e-9);
    assert.ok(snare.lockRange>LAUNCHERS.seeker.lockRange);
    assert.ok(snare.speed*snare.life>LAUNCHERS.seeker.speed*LAUNCHERS.seeker.life);
    for(const unpowered of [false,true]){
        for(const lead of [.625,.75,.875,1,1.125,1.25])
            assert.ok(missileCells('snare',{lead,unpowered}).every(c=>!c.hits));
        for(const lead of [.5,1.375])assert.ok(missileCells('snare',{lead,unpowered})[0].hits>0);
        for(const range of [400,1600])for(const reaction of [.2,.3,.4,.5])for(let i=0;i<8;i++)
            assert.ok(!missileTrial('snare',range,breakCueTime(snare)-reaction,0,i*Math.PI/4,MISSILE_PADDING,Math.PI,{unpowered}));
    }
    assert.deepEqual(countermeasureTrial('snare',false),{damage:0,hull:5,decoyed:0});
    assert.ok([1,2,3,4].some(seed=>{
        const trial=countermeasureTrial('snare',true,seed);
        return trial.decoyed===1 && !trial.hull;
    }));
});
