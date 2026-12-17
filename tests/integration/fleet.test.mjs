import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {driveRecoveryRemaining} from '../../src/game/combatTravel.js';
import {createCombatStart,scenes,isolateCombat,stageCombat} from '../../src/game/combatScenes.js';
import {checkpointBattle,interruptedBattle,startBattle} from '../../src/game/careerWaves.js';
import {breakPirates,defeated} from '../../src/game/careerFleet.js';
import {hydrateSave} from '../../src/game/save.js';
import {fighting} from '../../src/game/fleet.js';

function stage(id,seed=718){
    const start=createCombatStart(scenes.find(d=>d.id===id),seed);
    const s=career(start.save);
    isolateCombat(s,start);
    stageCombat(s,start);
    return s;
}
function step(s,time){
    s.save.world.time+=time;
    if(s.waveOwner)s.updateBountySpawns();
    else s.updateDistress();
}
const losses=(s,faction,n)=>s.ships.filter(h=>h.faction===faction && fighting(h)).slice(0,n).forEach(h=>h.hull=0);
function resume(s){
    checkpointBattle(s);
    s.snapshotDistressActors(s.save.world.distress.active);
    const save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    const resumed=career(save);
    if(interruptedBattle(save))assert.ok(startBattle(resumed,interruptedBattle(save)));
    else resumed.updateDistress();
    return resumed;
}
for(const id of ['skirmish2','skirmish3','portraid2','portraid3']){
    test(id+' restores the exact active flights, damage, clocks, warnings and radio',()=>{
        const s=stage(id),f=s.liveFleet;
        const raid=id.startsWith('portraid');
        assert.equal(driveRecoveryRemaining(s),raid ? 30 : 0,'joining a neutral skirmish leaves the drive alone');
        assert.equal(f.tier,Number(id.at(-1)));
        assert.equal(f.attackers.index,1);
        losses(s,'pirates',Math.ceil(f.attackers.strength/2));
        step(s,1);
        assert.ok(f.attackers.warning && !f.defenders.warning);
        step(s,5);
        assert.equal(f.attackers.index,2);
        assert.equal(f.defenders.index,1);
        f.attackers.radio.optional=4;
        const h=s.ships.find(h=>h.capitalClass)??s.ships.at(-1);
        h.hull-=33;h.shield-=10;
        if(h.capitalClass)h.capitalMountHull[0]-=5;
        losses(s,f.defenders.faction,2);
        step(s,1);
        assert.ok(f.defenders.warning);
        const before=s.ships.filter(fighting).map(h=>[h.id,h.variant,h.position,h.shield,h.hull,h.capitalMountHull]);
        const r=resume(s);
        assert.equal(driveRecoveryRemaining(r),raid ? 23 : 0,'reserve and reload preserve the opening clock');
        assert.deepEqual(r.ships.filter(fighting).map(h=>[h.id,h.variant,h.position,h.shield,h.hull,h.capitalMountHull]),before);
        for(const side of ['attackers','defenders']){
            const a=f[side],b=r.liveFleet[side];
            assert.equal(a.index,b.index);
            assert.equal(a.arrivedAt,b.arrivedAt);
            assert.deepEqual(b.warning,a.warning);
            assert.ok(r.ships.filter(h=>h.faction===a.faction).every(h=>h.radioGroup===b.radio));
        }
        assert.equal(r.liveFleet.attackers.radio.optional,4);
        step(r,5);
        assert.equal(r.liveFleet.defenders.index,2);
    });
}
test('fleet morale counts the whole roster, ejects damaged pilots and jumps the rest',()=>{
    const s=stage('portraid3'),f=s.liveFleet;
    for(let i=0;i<2;i++){
        losses(s,'pirates',10);
        step(s,1);step(s,5);
    }
    const pirates=s.ships.filter(h=>fighting(h)&&h.faction==='pirates');
    assert.equal(pirates.length,5);
    breakPirates(s,f);assert.ok(!f.broken);
    pirates[0].hull=0;
    pirates[1].hull=pirates[1].maxHull*.2;
    pirates[2].noSurrender=true;
    breakPirates(s,f);
    assert.ok(pirates[1].derelict);
    assert.equal(s.pickups.at(-1).bonus,0);
    assert.ok(pirates[3].breakOffAt<=s.save.world.time+10);
    assert.ok(!defeated(s,f,f.attackers));
    pirates[2].hull=0;
    assert.ok(defeated(s,f,f.attackers));
    let streak;
    s.renderer.spawnHyperdriveStreak=(p,v,c,id)=>streak=id;
    s.save.world.time+=10;s.updateShip(pirates[3],1/60);
    assert.equal(streak,pirates[3].id);
});
test('allied kills and ejections yield no payment, pod bonus or wreck contents',()=>{
    const s=stage('portraid2'),[a,b,c,d]=s.ships.filter(h=>h.hostile);
    const ally=s.ships.find(h=>!h.hostile);
    const cash=s.save.player.credits;
    const wrecks=Object.keys(s.save.world.combatWrecks).length;
    for(const h of [a,b,c,d]){h.bountyValue=500;h.guaranteedLootId=h.equipmentRecords[0].item.id;}
    s.destroyShip(a,ally.id);
    const pod=s.ejectPilot(b,ally.id);
    assert.equal(pod.bonus,0);
    s.destroyShip(b,'player');
    assert.equal(s.save.player.credits,cash);
    assert.equal(Object.keys(s.save.world.combatWrecks).length,wrecks);
    s.destroyShip(c,'player');
    s.ejectPilot(d,'player');s.destroyShip(d,'player');
    assert.equal(s.save.player.credits,cash+1000);
    assert.equal(Object.keys(s.save.world.combatWrecks).length,wrecks+2);
});
test('the cap delays intact reinforcements, and a shared budget counts delivered lines only',()=>{
    const s=stage('portraid3'),f=s.liveFleet;
    while(s.ships.length<19)s.ships.push({hull:1,hostile:true,position:[0,0,0]});
    step(s,46);
    assert.equal(f.attackers.warning,undefined);
    assert.equal(f.defenders.warning,undefined);
    for(const h of s.ships.slice(-f.attackers.groups[1].length))h.hull=0;
    step(s,1);step(s,5);
    assert.equal(f.attackers.index,2);
    assert.equal(f.defenders.index,1);
    const pirates=s.ships.filter(h=>h.fleetId && h.hostile);
    for(let i=0;i<7;i++){
        s.save.world.time+=121;
        assert.equal(s.sayPilotLine(pirates[i], 'Cover me!',{tier:'tactical'}),i<6);
    }
    assert.equal(f.attackers.radio.optional,6);
    assert.ok(s.sayPilotLine(pirates[0],'Punching out!'));
});

test('hired kills pay the deployed wing share and count for station participation',()=>{
    const s=stage('portraid2'),target=s.ships.find(h=>h.hostile),cash=s.save.player.credits;
    const pilot={id:'crew',flight:{}};
    Object.assign(s.save.wing,{pilots:[pilot],deployed:[pilot.id],pay:0});
    target.bountyValue=500;
    s.destroyShip(target,'hire-crew');
    assert.equal(s.save.player.credits,cash+450);
    assert.equal(s.save.wing.pay,50);
    assert.equal(s.waveOwner.battle.participated,true);
});

test('Red Brigid waits for a slot and restores the launched fighter and its bay',async()=>{
    const {updateTrafficLaunches}=await import('../../src/game/arenaBattle.js');
    const {ROOKERY_LAUNCH}=await import('../../src/game/corvetteMounts.js');
    const s=stage('portraid3'),f=s.liveFleet;
    Object.assign(f.attackers.groups[1].at(-1),{capital:'rookery',hullId:'rookery'});
    losses(s,'pirates',3);
    step(s,1);step(s,5);
    const carrier=s.ships.find(h=>h.variant==='rookery');
    s.siteSpotClear=()=>true;
    const filler=[];
    while(s.ships.filter(fighting).length<19){
        const h={hull:1,hostile:true,variant:'blade',position:[0,0,0],rotation:[0,0,0,1]};
        s.ships.push(h);filler.push(h);
    }
    const tick=dt=>{s.save.world.time+=dt;updateTrafficLaunches(s,carrier,ROOKERY_LAUNCH);};
    tick(7);
    assert.ok(!s.ships.some(h=>h.launchOwner));
    filler.pop().hull=0;
    tick(2);
    const fighter=s.ships.find(h=>h.launchOwner===carrier.id);
    assert.equal(fighter.radioGroup,f.attackers.radio);
    fighter.hull-=12;
    const r=resume(s);
    const leader=r.ships.find(h=>h.id===carrier.id),restored=r.ships.find(h=>h.id===fighter.id);
    assert.equal(restored.hull,fighter.hull);
    assert.equal(leader.carrierBattle.nextLaunchAt,carrier.carrierBattle.nextLaunchAt);
    assert.ok(leader.carrierBattle.lanes.some(l=>l.fighter===restored));
    assert.equal(restored.radioGroup,r.liveFleet.attackers.radio);
});

test('tier I station raids keep their original authored groups',()=>{
    const s=stage('port1');
    assert.equal(s.waveOwner.force,undefined);
    assert.ok(s.waveOwner.plan);
});

test('a victorious skirmish pays its tier bonus once after the last group',async()=>{
    const {dangerPay}=await import('../../src/game/missions.js');
    for(const tier of [2,3]){
        const s=stage('skirmish'+tier),{player,world}=s.save,call=world.distress.active;
        const cash=player.credits,standing={...player.reputation};
        const bonus=Math.round((tier===2?1500:3000)*dangerPay(s.careerRegionAt(call.position).danger));
        for(let i=0;i<2;i++){
            // One survivor keeps the last flight above the 25% retreat threshold.
            losses(s,'pirates',s.liveFleet.attackers.strength-1);
            step(s,1);step(s,5);
            assert.equal(s.liveFleet.attackers.index,i+2);
            assert.equal(player.credits,cash);
        }
        losses(s,'pirates',10);step(s,1);step(s,1);
        assert.equal(player.credits,cash+bonus);
        assert.deepEqual(player.reputation,standing);
        assert.equal(world.distress.active,null);
    }
});

test('a saved raid with a pinned pre-fleet plan resumes the original group',()=>{
    const s=stage('port1'),job=s.waveOwner;
    s.save.world.portRaids.active=job;
    const r=resume(s);
    assert.deepEqual(r.waveOwner.plan,JSON.parse(JSON.stringify(job.plan)));
    assert.equal(r.waveOwner.force,undefined);
    assert.deepEqual(r.ships.map(h=>h.variant),s.ships.filter(h=>h.encounterId===job.id).map(h=>h.variant));
});
