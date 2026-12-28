import test from 'node:test';
import assert from 'node:assert/strict';
import {SquadPrediction} from '../../src/game/multiplayer/squadPrediction.js';
import {stepPilotFlight} from '../../src/game/multiplayer/pilotFlight.js';
import {getEffectiveShipStats} from '../../src/game/shipStats.js';

const stats=getEffectiveShipStats({shipId:'wayfarer',equipment:[]});
const pilot=()=>({id:'alpha',life:1,ack:-1,hull:200,energy:100,throttle:0,
    rotation:[0,0,0,1],position:[20,30,40],velocity:[0,0,0],angularVelocity:[0,0,0]});
const player=()=>({...pilot(),prevRotation:new Float64Array(4),prevPosition:new Float64Array(3)});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('prediction matches fixed-step host motion at 30, 60 and 120 Hz without assigning host state',()=>{
    for(const hz of [30,60,120]){
        const view=new SquadPrediction(),me=pilot(),p=player(),host=pilot();
        const actions={throttleDelta:.65,pitch:.42,roll:-.2,yaw:.25,flightAssist:true,afterburner:true};
        view.reconcile(me,stats,0);
        for(let i=1;i<=hz/6;i++){
            const now=i*1000/hz;
            view.draw(p,stats,{...actions,throttleSet:i===1?.7:undefined},now,1/hz);
            view.samplePosition(p,now);
        }
        for(let i=0;i<10;i++)stepPilotFlight(host,stats,{...actions,throttleSet:i?undefined:.7},1/60);
        for(const k of ['position','rotation'])host[k].forEach((value,i)=>near(p[k][i],value));
        assert.deepEqual([...p.prevPosition],p.position);
        assert.deepEqual([...p.prevRotation],p.rotation);
        for(const k of ['throttle','velocity','angularVelocity','energy','hull'])assert.deepEqual(p[k],me[k]);
        assert.deepEqual(me,pilot());
    }
});

test('host acknowledgement discards old controls and replays unacked throttle edges exactly once',()=>{
    const view=new SquadPrediction(),me=pilot();
    view.reconcile(me,stats,0);
    view.sent({life:1,sequence:1,throttleSet:.95,pitch:-1},0);
    const tap={life:1,sequence:2,throttleSet:.3,throttleDelta:.6,yaw:.1};
    const held={life:1,sequence:3,yaw:.5};
    view.sent(tap,30);view.sent(held,63);
    me.ack=1;
    view.reconcile(me,stats,97);
    const host=pilot();
    for(const cmd of [tap,{...tap,throttleSet:undefined},held,held])stepPilotFlight(host,stats,cmd,1/60);
    near(view.pose.throttle,.32);
    assert.deepEqual([...view.pose.position],host.position);
    assert.deepEqual([...view.pose.rotation],host.rotation);
    assert.deepEqual(view.history.map(h=>h.packet.sequence),[2,3]);
    view.reconcile({...host,ack:3},stats,125);
    assert.equal(view.history.length,0);
    assert.deepEqual([...view.pose.position],host.position);
});

test('small corrections settle over 100 ms and host collision corrections of two units or more snap',()=>{
    const view=new SquadPrediction(),me=pilot(),p=player();
    view.reconcile(me,stats,0);
    me.position[0]+=1;
    view.reconcile(me,stats,50);
    for(const [now,x] of [[50,20],[100,20.5],[150,21]]){
        view.samplePosition(p,now);
        near(p.position[0],x);
    }
    me.position[0]+=2;
    view.reconcile(me,stats,150);
    view.samplePosition(p,150);
    assert.equal(p.position[0],23);
});

test('deployment, blackout, revival and stale links leave no pending commands or extrapolated camera',()=>{
    const view=new SquadPrediction(),me=pilot(),p=player();
    view.reconcile(me,stats,0);
    view.sent({sequence:0,life:1,throttleSet:1},0);
    for(const blocked of [{deployTicks:4},{knockedOut:true},{poweredDown:true}]){
        view.reconcile({...me,...blocked},stats,10);
        view.sent({sequence:1,life:1,throttleSet:1},15);
        p.position[0]=300;
        view.draw(p,stats,{pitch:1},30,1/60);view.samplePosition(p,30);
        assert.equal(p.position[0],300);
        assert.equal(view.history.length,0);
    }
    view.reconcile(me,stats,50);
    view.samplePosition(p,50);
    assert.deepEqual(p.position,me.position);
    p.position[0]=400;
    view.draw(p,stats,{pitch:1},260,.1);view.samplePosition(p,260);
    assert.equal(p.position[0],400);
    view.reconcile({...me,life:2},stats,300);view.samplePosition(p,300);
    assert.deepEqual(p.position,me.position);
});
