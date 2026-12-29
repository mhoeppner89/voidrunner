import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Vector3} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {updateBargeLaunchers} from '../../src/game/bargeLaunchers.js';
import {AudioManager,stepMissileWarning,MISSILE_PIP_FLOOR,MISSILE_CUE_SPACING} from '../../src/game/audio.js';
import {updateMissileWarning,cockpitLockState,breakCueTime,breakCueEnd,breakCueStart,BREAK_REACTION} from '../../src/game/weaponFlight.js';
import {LAUNCHERS} from '../../src/game/weapons.js';

const dt=1/60;
// Drive the warning with a timeline of {threat, cue, committed} and record what plays.
function run(seconds,at){
    const state={},alerts=[],cues=[];
    for(let i=0;i<seconds/dt;i++){
        const t=i*dt,{threat,cue=false,committed=false}=at(t),out=stepMissileWarning(state,dt,threat,cue,committed,false);
        if(out.alert>0)alerts.push([t,out.alert]);
        if(out.cue>0)cues.push([t,out.cue]);
    }
    return {alerts,cues};
}
// One round: closes over 3 s. Its cue fires once at 2 s; afterwards it is committed.
const round=(launch,t)=>{const age=t-launch;return age>=0&&age<3?{threat:.25+.25*age,cue:Math.abs(age-2)<dt/2,committed:age>=2-dt/2}:{threat:0};};
const merge=(...rounds)=>t=>rounds.map(r=>r(t)).reduce((a,b)=>({threat:Math.max(a.threat,b.threat),cue:a.cue||b.cue,committed:a.committed||b.committed}),{threat:0,cue:false,committed:false});

test('guided missiles allow extra time to turn while torpedoes retain their timing',()=>{
    for(const rack of [LAUNCHERS.seeker,LAUNCHERS.swarm,LAUNCHERS.torpedo]){
        const at=breakCueTime(rack),turn=at-BREAK_REACTION-(rack.trackRate ? .18 : 0);
        assert.ok(Math.abs(turn-(breakCueEnd(rack)+breakCueStart(rack))/2)<1e-9,rack.id);
        assert.ok(turn>breakCueEnd(rack)&&turn<breakCueStart(rack),`${rack.id}: the reacting pilot turns inside the window`);
    }
    assert.ok(breakCueTime(LAUNCHERS.swarm)<breakCueTime(LAUNCHERS.seeker),'swarm warheads are shaken later than seekers');
});

test('a single round pips on approach, cues once, then falls silent',()=>{
    const {alerts,cues}=run(4,t=>round(0,t));
    assert.equal(cues.length,1);assert.ok(Math.abs(cues[0][0]-2)<2*dt);
    assert.ok(alerts.length>=3&&alerts.every(([t])=>t<2),`${alerts.length} pips, all before the cue`);
});

test('a salvo or back-to-back rounds give one cue, not a burst of them',()=>{
    const salvo=merge(...[0,.15,.3].map(at=>t=>round(at,t)));
    assert.equal(run(5,salvo).cues.length,1);
    const spaced=merge(t=>round(0,t),t=>round(MISSILE_CUE_SPACING+.2,t));
    assert.equal(run(6,spaced).cues.length,2,'rounds further apart than the spacing each get their cue');
});

test('the pips never chatter, even with several rounds inbound',()=>{
    const barrage=merge(...[0,.4,.9,1.3,2,2.6].map(at=>t=>round(at,t)));
    const {alerts}=run(8,barrage);
    for(let i=1;i<alerts.length;i++)assert.ok(alerts[i][0]-alerts[i-1][0]>=.44,'at most one pip burst every ~0.45 s');
});

test('a sustained barrage settles: later approaches warn softer and slower',()=>{
    const rounds=[0,4.5,9,13.5,18,22.5];
    const {alerts,cues}=run(26,merge(...rounds.map(at=>t=>round(at,t))));
    const first=alerts.filter(([t])=>t<2).map(([,v])=>v),late=alerts.filter(([t])=>t>=18&&t<20).map(([,v])=>v);
    assert.ok(Math.max(...late)<=Math.max(...first)*.6+1e-9,'later rounds are quieter');
    assert.ok(late.length<first.length,'and pip less often');
    assert.ok(late.length>=2 && Math.min(...late)>=.3,'but a real threat is never silenced');
    assert.ok(cues.at(-1)[1]>=.7,'the break cue always stays clear');
});

test('fatigue wears off with the clock, even after continuous tracking',()=>{
    const state={};
    for(let i=0;i<5;i++){for(let t=0;t<2;t+=dt)stepMissileWarning(state,dt,.6,false,false,false);for(let t=0;t<.5;t+=dt)stepMissileWarning(state,dt,0,false,false,false);}
    for(let t=0;t<60;t+=dt)stepMissileWarning(state,dt,.6,false,false,false);
    for(let t=0;t<.5;t+=dt)stepMissileWarning(state,dt,0,false,false,false);
    let first=0;for(let t=0;t<2&&!first;t+=dt)first=stepMissileWarning(state,dt,.6,false,false,false).alert;
    assert.ok(first>=.55,`fresh warning after the window: ${first}`);
});

test('a dropped frame of tracking cannot fire an early pip',()=>{
    const state={},pips=[];let clock=0;
    const step=threat=>{const out=stepMissileWarning(state,dt,threat,false,false,false);clock+=dt;if(out.alert>0)pips.push(clock);};
    for(let i=0;i<40;i++)step(1);
    step(0);
    for(let i=0;i<40;i++)step(1);
    for(let i=1;i<pips.length;i++)assert.ok(pips[i]-pips[i-1]>=MISSILE_PIP_FLOOR-1e-9,`pips ${(pips[i]-pips[i-1]).toFixed(3)} s apart`);
});

test('the cockpit shows the most urgent live lock on the player', () => {
    const time = 18;
    const attacker = (lock, warned = true) => ({
        targetId:'player', hostile:true, hull:20,
        combatFit:{lock, warned, lockTarget:'player', lockCheckedAt:time},
    });
    const acquiring = attacker(.6), locked = attacker(1);
    const state = (ships, inbound = false) => cockpitLockState(ships, time, inbound);
    assert.equal(state([]), 'off');
    assert.equal(state([attacker(0), attacker(.4, false)]), 'off');
    assert.equal(state([acquiring]), 'acquiring');
    assert.equal(state([acquiring, locked]), 'locked');
    assert.equal(state([locked, acquiring]), 'locked');
    assert.equal(state([locked], true), 'missile');
    assert.equal(state([{...locked, targetId:'escort'}]), 'locked', 'the rack can track the player independently of the guns');
    assert.equal(state([{}, {...locked, hull:0}, {...locked, hostile:false}, {...locked, surrendered:true},
        {...locked, combatFit:{...locked.combatFit, lockTarget:'escort'}},
        {...locked, combatFit:{...locked.combatFit, lockCheckedAt:time-dt}}]), 'off');
});

test('one forged receiver loop accelerates on lock and yields immediately to the approach pip', () => {
    const a = new AudioManager(), played = [], rates = [], stopped = [], starts = [];
    const source = {loopStart:.1, playbackRate:{setTargetAtTime:r=>rates.push(r)},
        connect(){}, disconnect(){}, start:(...args)=>starts.push(args), stop:t=>stopped.push(t)};
    const samples = {'missile-alert':.34, 'break-cue':.4};
    a.bank = {loopSource:id=>{ assert.equal(id,'lock-warble'); return source; },
        buffer:id=>({id,duration:samples[id]})};
    a.context = {currentTime:3, createGain:()=>({gain:{setTargetAtTime(){}},connect(){},disconnect(){}})};
    a.enabled = true;
    a.effectTimes = new Map();
    a.effectReleases = new Set();
    a.effectsGain = a.cockpitBus = a.uiBus = a.context.createGain();
    a.context.createBufferSource = () => ({
        playbackRate:{}, connect(){}, disconnect(){}, start(){played.push(this.buffer.id);},
    });
    a.setLockWarble('acquiring');
    a.setLockWarble('acquiring');
    assert.deepEqual(starts, [[3,.1]]);
    assert.equal(source.playbackRate.value,1);
    a.setLockWarble('locked');
    a.setLockWarble('locked');
    assert.equal(rates.length,1);
    assert.ok(rates[0]>1);
    a.playCockpit('missileAlert');
    a.setLockWarble('missile');
    assert.equal(a.lockWarble,undefined);
    assert.deepEqual(stopped,[3.01]);
    assert.deepEqual(played,['missile-alert']);
    for (const time of [3+dt, 3.33]) {
        a.context.currentTime = time;
        a.setLockWarble('acquiring');
        assert.equal(starts.length,1,'another attacker cannot interrupt the approach pips');
    }
    a.playCockpit('missileAlert'); // The shared pip channel rejects this retrigger.
    a.context.currentTime = 3.35;
    a.setLockWarble('acquiring');
    assert.equal(starts.length,2,'the receiver resumes when the playing sample ends');
    for (const [cue,sample] of [['missileAlert','missile-alert'],['missileBreak','break-cue']]) {
        a.context.currentTime += 1;
        a.playCockpit(cue);
        assert.equal(played.at(-1),sample);
        a.context.currentTime += samples[sample]-.001;
        a.setLockWarble('locked');
        assert.equal(a.lockWarble,undefined,cue+' keeps its full sample clear');
        a.context.currentTime += .002;
        a.setLockWarble('locked');
        assert.ok(a.lockWarble);
    }
});

// Exercise the live receiver and mixer together without opening an audio device.
function receiver(s) {
    const audio=new AudioManager(),flight={},events=[];
    audio.stationMode=false;audio.dangerLevel=1;
    let sounding=false;
    audio.setLockWarble=state=>{
        const on=state==='locked'||state==='acquiring';
        if(on&&!sounding)events.push(['lockWarble',s.save.world.time]);
        sounding=on;
    };
    audio.play=id=>events.push([id,s.save.world.time]);
    return {events,step(){
        updateMissileWarning(flight,s.projectiles,s.projStore,s.save.player);
        flight.lockState=cockpitLockState(s.ships,s.save.world.time,flight.trackingMissile,flight);
        audio.updateCockpit(dt,false,0,flight);
    }};
}

test('a Barrage charge and six staggered rockets give one LOCK warble, no pips and one BREAK',()=>{
    const s=session(),ship=s.spawnCorvette('barge',[0,0,0]),target=new Vector3(0,0,-900);
    Object.assign(ship,{hostile:true,targetId:'player',holdFire:false,velocity:[0,0,0]});
    s.save.player.position=target.toArray();
    s.lineBlocked=()=>false;
    const {events,step}=receiver(s);
    for(let i=0;i<16*60&&events.length<3;i++){
        s.save.world.time+=dt;
        updateBargeLaunchers(s,ship,dt,target);
        for(const shot of s.projectiles)shot.life-=dt;
        step();
        if(ship.bargeLaunch.phase==='warning'&&s.projectiles.length)break;
    }
    assert.equal(s.projectiles.length,6);
    assert.deepEqual(events.map(([id])=>id),['lockWarble','missileBreak','lockWarble'],
        'the next charge warns even while the first salvo is still in flight');
    assert.ok(Math.abs(events[2][1]-events[0][1]-8)<dt);
});

test('overlapping seekers share the first approach and each gets its own BREAK',()=>{
    const s=session(),{events,step}=receiver(s);
    const rack=LAUNCHERS.seeker;
    for(const impact of [6,8.5]){
        const slot=s.projStore.alloc();
        s.projStore.setVel(slot,0,0,200);
        s.projectiles.push({kind:'missile',targetId:'player',slot,hitWeapon:rack,impact,salvo:slot});
    }
    for(let i=0;i<9*60;i++){
        const now=s.save.world.time=i*dt;
        for(const shot of s.projectiles){
            shot.life=shot.impact-now+1;
            s.projStore.setPos(shot.slot,0,0,-200*(shot.impact-now));
        }
        step();
    }
    const cues=events.filter(([id])=>id==='missileBreak'),pips=events.filter(([id])=>id==='missileAlert');
    assert.equal(cues.length,2);
    assert.equal(pips.length,3);
    const firstBreak=6-breakCueTime(rack);
    assert.ok(pips.every(([,at])=>at>=firstBreak-2&&at<firstBreak));
    assert.ok(Math.abs(cues[0][1]-firstBreak)<dt&&Math.abs(cues[1][1]-firstBreak-2.5)<dt);
});
