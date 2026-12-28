// Fly a whole opening wave using browser-side pilot commands. No access to
// worker state, staged kills, healing, target positioning or wave boundaries.
// VR_BASE_URL=... VR_WEBKIT=1 VR_DROP=15 node tools/playtest/probes/squad-live.mjs
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {squadronBrowsers} from '../../../tests/helpers/squadron-browsers.mjs';

const {out,url,browser,safari,pages,errors,action,field,screen,shot,pilot,join,arm,close}=await squadronBrowsers();
const drop=Number(process.env.VR_DROP??0);
const duration=Number(process.env.VR_WAVE_LIMIT??240);
assert.ok([0,5,15].includes(drop));

// Use only what each cockpit received. Fly toward the closest hostile and
// lead with the actual gun speed. Leave the host in charge of all hits.
function fly(loss){
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,f=r.arena.multiplayer,c=f.controller;
    const stats=r.playerStats();
    const at=r.tmpA.clone(),aim=at.clone(),nose=at.clone(),velocity=at.clone(),turn=at.clone(),look=r.tmpQ.clone(),inverse=look.clone(),error=look.clone();
    const controls=r.input.getActions,receive=c.receive;
    const record=window.squadStats={ship:p.shipId,frames:[],arrivals:[],active:[],timeline:[],received:0,dropped:0,commands:0,triggers:0,shots:0,hits:0,seen:new Set()};
    // Measure visible position corrections at the same timestamp. A
    // pending offset is smoothed in the cockpit, not a hard reposition.
    record.approach=[];
    record.corrections=[];
    record.snaps=[];
    const turnModel=f.turn,reconcile=turnModel.reconcile,old=new Float64Array(3);
    turnModel.reconcile=function(me,stats,now){
        const valid=this.active&&this.life===me.life&&!me.poweredDown&&now-this.arrival<=200;
        if(valid)this.project(old,now);
        reconcile.call(this,me,stats,now);
        if(valid&&this.active){
            const d=Math.hypot(...old.map((v,i)=>v-this.pose.position[i]));
            record.corrections.push(d);
            if(d>=2)record.snaps.push({tick:f.matchTick,d});
        }
    };
    const show=f.presentEvents;
    f.presentEvents=function(events){
        const result=show.call(f,events);
        for(const e of events)if(e.type==='hit'&&e.ownerId===c.localId)record.hits++;
        return result;
    };
    c.receive=function(id,msg){
        if(msg?.type==='squad-frame'){
            const n=record.received++;
            // Drop consecutive transient snapshots. Do not lose definitions or
            // reliable input edges. Never simulate loss on an initial keyframe.
            if(n>0&&n%20<loss/5){record.dropped++;return;}
        }
        return receive.call(c,id,msg);
    };
    let lastAt,lastTick,arrival,nextLog=0,lastTarget,lastThrottle,lastFire=false,missileDue=0;
    // Feed the normal input layer before prediction and aim assistance,
    // just as a stick would. The same actions reach the sender and camera.
    r.input.getActions=function(paused,latch){
        const actions=controls.call(this,paused,latch);
        if(paused||!latch)return actions;
        const now=performance.now();
        if(lastAt)record.frames.push(now-lastAt);
        lastAt=now;
        if(lastTick!==f.matchTick){
            if(arrival)record.arrivals.push(now-arrival);
            lastTick=f.matchTick;
            arrival=now;
            record.active.push(r.ships.length);
            for(const bolt of r.projectiles)if(bolt.ownerId===c.localId||bolt.ownerId==='player')record.seen.add(bolt.id);
            record.shots=record.seen.size;
        }
        if(f.matchTick<180)record.approach.push({tick:f.matchTick,remaining:f.me.deployTicks,predicting:f.turn.active,position:[...p.position]});
        at.fromArray(p.position);
        let foe,range=Infinity;
        for(const ship of r.ships){
            if(!ship.hostile||ship.hull<=0)continue;
            const distance=aim.fromArray(ship.position).distanceTo(at);
            if(distance<range){foe=ship;range=distance;}
        }
        const input={pitch:0,yaw:0,roll:0,fire:false};
        let throttle=.20,angle;
        if(foe&&!f.me.poweredDown&&f.countdown===0){
            if(lastTarget!==foe.id){lastTarget=foe.id;f.selectTarget(foe.id);}
            const gun=f.guns[0]?.weapon;
            const maxRange=gun?.range??530;
            aim.fromArray(foe.position).sub(at);
            for(let i=0;i<3;i++)velocity.setComponent(i,foe.velocity[i]-p.velocity[i]);
            const speed=gun?.speed||500,dot=aim.dot(velocity),closing=speed*speed-velocity.lengthSq();
            const lead=gun?.kind==='beam'?0:Math.min(1.5,(dot+Math.sqrt(dot*dot+closing*range*range))/closing);
            aim.addScaledVector(velocity,lead+.050);
            turn.crossVectors(aim,velocity).multiplyScalar(1/Math.max(1,aim.lengthSq()));
            aim.normalize();
            look.fromArray(p.rotation);
            nose.set(0,0,-1).applyQuaternion(look);
            angle=nose.angleTo(aim);
            error.setFromUnitVectors(nose,aim);
            inverse.copy(look).invert();
            turn.applyQuaternion(inverse);
            error.premultiply(inverse).multiply(look).normalize();
            const sin=Math.hypot(error.x,error.y,error.z);
            const gain=sin>1e-8?2*Math.atan2(sin,error.w)/sin:0;
            const move=(a,i)=>Math.min(1,Math.max(-1,(a*gain*23+turn.getComponent(i)*7-(p.angularVelocity[i]??0)*(7-stats.angularDamping))/stats.angularAcceleration));
            // Pilot inputs turn right on +yaw and roll clockwise on +roll.
            input.pitch=move(error.x,0);input.yaw=-move(error.y,1);input.roll=-move(error.z,2);
            input.fire=angle<.13&&range<maxRange;
            if(!Number.isFinite(angle+input.pitch+input.yaw))throw Error('Non-finite lead');
            if(f.me.missiles&&f.me.lockProgress>=1&&now>=missileDue&&range<700&&angle<.1){input.missile=true;missileDue=now+1200;}
            throttle=range>360?.76:range>165?.38:.05;
            if(input.fire&&!lastFire)record.triggers++;
        }
        lastFire=input.fire;
        if(throttle!==lastThrottle||f.countdown>0){input.throttleSet=throttle;lastThrottle=f.countdown>0?-1:throttle;}
        if(now>nextLog){
            const me=c.state.players.find(v=>v.id===c.localId);
            record.timeline.push({tick:f.matchTick,target:foe?.id,angle,range,dealt:me.dealt,kills:me.kills,hull:p.hull,shield:p.shield,energy:p.energy,
                shots:record.shots,trigger:input.fire,dark:f.me.poweredDown});
            nextLog=now+1000;
        }
        record.commands++;
        return Object.assign(actions,input);
    };
}
try{
    const host=await pilot(browser,'Nash',1366,800);
    await host.goto(url);
    await host.locator('[data-ui-command="multiplayer"]').click();
    await field(host,'name').fill('Nash');
    await action(host,'squad').click();
    await action(host,'squad-host').click();
    await screen(host,'lobby');
    await join(host,await pilot(safari??browser,'Skye',896,414),'Skye');
    if(process.env.VR_FOUR==='1'){
        await join(host,await pilot(browser,'River',868,391),'River');
        await join(host,await pilot(browser,'Kai',960,450),'Kai');
    }
    await Promise.all(pages.map(arm));
    await action(host,'squad-start').click();
    await Promise.all(pages.map(async p=>{
        await p.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.matchTick>=25,null,{timeout:120000});
        await p.evaluate(fly,p===host?0:drop);
    }));
    console.log('Live combat with',pages.length,'pilots and',drop,'% synthetic motion loss');
    const run=Date.now();
    let done=false;
    const inspect=()=>({last:window.squadStats.timeline.at(-1),screen:document.querySelector('#multiplayer-panel')?.dataset.screen,checkpoint:!!localStorage.getItem('wild-wild-space-squad-run-v1')});
    for(let i=0;!done&&Date.now()-run<1000*duration;i++){
        await host.waitForFunction(prev=>window.squadStats.timeline.length>prev||!!document.querySelector('#multiplayer-panel:is([data-screen="lobby"],[data-screen="ended"]):not(.is-hidden)'),i*10+4,{timeout:20000});
        const snapshots=await Promise.all(pages.map(p=>p.evaluate(inspect)));
        console.log('Pilots',snapshots.map(s=>[s.last?.tick,s.last?.dealt,Math.round(s.last?.hull??0),s.last?.shots,s.last?.angle?.toFixed(2),s.screen]));
        assert.deepEqual(errors,[]);
        done=snapshots.some(s=>s.checkpoint||s.screen==='ended');
        if(!done&&i<4)await Promise.all(pages.slice(0,2).map((page,j)=>shot(page,'combat-'+j+'-'+i)));
    }
    if(done)await Promise.all(pages.map(p=>p.waitForFunction(()=>!!document.querySelector('#multiplayer-panel:is([data-screen="lobby"],[data-screen="ended"]):not(.is-hidden)'))));
    const details=await Promise.all(pages.map(p=>p.evaluate(()=>{
        const {seen,...stats}=window.squadStats;
        const cp=JSON.parse(localStorage.getItem('wild-wild-space-squad-run-v1'));
        const r=cp?.roster.find(p=>p.index===cp.mine).save.arenaRun;
        return {...stats,cleared:r?.cleared,kills:r?.kills,dealt:r?.dealt,knockouts:r?.knockouts};
    })));
    await writeFile(out+'/wave.json',JSON.stringify({drop,errors,details},null,2));
    await shot(host,'after');
    console.log('Result',details.map(({ship,dropped,cleared,kills,dealt,shots,hits,snaps,corrections})=>({ship,dropped,cleared,kills,dealt,shots,hits,
        snaps:snaps.length,positionErrorP95:corrections.toSorted((a,b)=>a-b)[Math.floor(.95*corrections.length)]})));
    assert.deepEqual(errors,[]);
    for(const pilot of details){
        assert.ok(pilot.approach.length>0&&pilot.approach.every(p=>p.remaining===180-p.tick&&!p.predicting),
            'the cockpit should use the arrival track until control is handed over');
    }
    assert.ok(details.every(s=>s.commands>0&&s.triggers&&s.cleared===1&&s.dealt>0));
    if(drop)assert.ok(details.slice(1).every(s=>s.dropped>0));
}finally{await close();}
