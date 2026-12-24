import test from 'node:test';
import assert from 'node:assert/strict';
import {MotionClock,MotionTrack} from '../../src/game/multiplayer/motion.js';
import {encodeMotion,expandMotion} from '../../src/game/multiplayer/peerPacket.js';
import {PeerLink} from '../../src/game/multiplayer/peerLink.js';
import {MatchFlight} from '../../src/game/multiplayer/matchFlight.js';
import {Multiplayer} from '../../src/game/multiplayer/multiplayer.js';

test('presentation follows the 60 Hz host through jitter, drops and recovery without running ahead',()=>{
    const clock=new MotionClock();
    let tick=0,previous=0,worst=0;
    for(let i=0;i<600;i++){
        const now=i*1000/60;
        if(i%3===0){
            tick=i;
            clock.receive(tick,now+[4,12,2,18][i/3%4]);
        }
        const current=clock.read(now+19);
        assert.ok(current>=previous && current<=tick);
        if(i>10)worst=Math.max(worst,Math.abs(current-previous-1));
        previous=current;
    }
    assert.ok(worst<.15,'steady motion despite variable delivery');
    assert.equal(clock.read(10150),tick,'holds the last real sample during a dropout');
    assert.equal(clock.receive(tick+3,10500),true,'stale history discarded after suspension');
    assert.ok(clock.read(10500)>=tick);
    assert.equal(clock.receive(900,10600),true);
    assert.ok(clock.read(10600)>890);
});

test('a queued burst after suspension catches up inside the four retained poses',()=>{
    const clock=new MotionClock(), track=new MotionTrack(), position=[];
    clock.receive(60,1000);
    let previous=clock.read(1000);
    for(let tick=63;tick<=120;tick+=3){
        const now=2000+(tick-63)/3;
        assert.equal(clock.receive(tick,now),tick===63,'only the interruption resets tracks');
        track.push(tick,{position:[tick,0,0]});
        const cursor=clock.read(now);
        assert.ok(cursor>=previous && cursor<=tick);
        previous=cursor;
    }
    for(let frame=0;frame<3;frame++){
        const cursor=clock.read(2019+frame*1000/60);
        track.sample(cursor,position);
        assert.ok(cursor>111 && cursor<=120);
        assert.equal(position[0],cursor,'interpolates instead of sticking to the oldest pose');
        if(frame)assert.ok(cursor>previous);
        previous=cursor;
    }
});

test('match warmup uses the current roster, team, bot ID and distinct finishes before deployment',()=>{
    const players=[
        {id:'self',team:'blue',shipId:'wayfarer',paint:0},
        {id:'wing',team:'blue',shipId:'wayfarer',paint:0},
        {id:'rival',team:'red',shipId:'wayfarer',paint:0},
        {id:'paint',team:'red',shipId:'wayfarer',paint:4},
        {id:'bot',team:'red',shipId:'scrapper',starterShipId:'wayfarer',bot:{}},
    ];
    const flight=new MatchFlight({state:{players},localPilot:()=>players[0]});
    const actors=flight.warmupActors();
    assert.deepEqual(actors.map(a=>[a.id,a.hullId,a.faction]),[
        ['self','wayfarer','concord'],['rival','wayfarer','pirates'],
        ['paint','wayfarer','pirates'],['bot','scrapper','pirates'],
    ]);
    assert.equal(actors[1].livery,'original');
    assert.equal(actors[2].livery,flight.liveries.get('paint'));
    assert.equal(actors[3].livery,undefined);
});

test('motion history keeps early packets, respects corners and never writes to the original poses',()=>{
    const m=new MotionTrack(),p=[0,0,0],q=[],orig=[0,0,0,1];
    m.push(1,{position:[0,0,0],rotation:orig});
    m.push(4,{position:[30,0,0],rotation:[0,1,0,0]});
    m.push(7,{position:[30,30,0],rotation:[0,1,0,0]});
    m.sample(2.5,p,0,q);
    assert.deepEqual(p,[15,0,0]);
    assert.ok(Math.abs(q[1]-Math.SQRT1_2)<1e-6);
    assert.deepEqual(orig,[0,0,0,1]);
    m.sample(5.5,p);assert.deepEqual(p,[30,15,0]);
    m.sample(10,p);assert.deepEqual(p,[30,30,0]);
    const shots=new Float32Array(9);
    for(let i=8;i<55;i++)m.push(i,{position:[i,0,0]});
    m.sample(53.5,shots,3);assert.equal(shots[3],53.5);
    assert.equal(m.frames.length,4);assert.equal(shots[0],0);
});

test('motion rows preserve every field, including dark pilots, null targets, locks and homing rockets',()=>{
    const actor={id:'2',name:'',team:null,life:1,ack:0,cm:0,deployTicks:0,justDeployed:false,
        shipId:'scrapper',variant:'scrapper',scale:1,position:[1.24,2,3],velocity:[0,0,-12],
        rotation:[0,0,0,1],angularVelocity:[.13,.14,.15],throttle:.75,afterburning:false,
        dark:true,shield:100,maxShield:100,hull:100,maxHull:100,energy:65,
        weaponId:'pulse-cannon',group:1,missiles:3,targetId:null,lockProgress:0,
        rack:{mountId:'rack',rounds:3},identifiedByPlayer:false,scanned:false};
    const shot={id:'p-1',ownerId:'2',targetId:'1',kind:'missile',position:[1,2,3],velocity:[3,4,5],
        life:.4,tint:0,launcherId:'seeker',lostTrack:false};
    const msg={type:'world',round:2,v:6,snapshot:{tick:4,actors:[actor,{...actor,id:'1'}, {id:'3',future:true}],
        sensor:{echoes:[],returns:[],readyAt:2},projectiles:[shot],ids:['p-8']}};
    const text=encodeMotion(msg);
    assert.ok(text.length<JSON.stringify(msg).length*.65);
    assert.deepEqual(expandMotion(JSON.parse(text)),msg);
    assert.deepEqual(expandMotion(structuredClone(msg)),msg);
    const bad=JSON.parse(text);bad.snapshot.actors[0].pop();
    assert.throws(()=>expandMotion(bad));
});

test('held steering keeps its cadence and cannot overtake an unacknowledged edge',()=>{
    const sent=[];
    const f=new MatchFlight({sendInput:(packet,reliable)=>sent.push({packet,reliable})});
    f.me={life:1,ack:-1};
    for(let i=0;i<120;i++)f.sendInput({yaw:.25},{},Math.round(i*1000/60));
    assert.equal(sent.length,60);
    assert.ok(sent.every(m=>!m.reliable));
    f.sendInput({yaw:.5,missile:true},{},2001);
    const edge=sent.at(-1).packet.sequence;
    f.sendInput({yaw:.9},{},2035);
    assert.ok(sent.at(-1).reliable);
    assert.equal(sent.at(-1).packet.missile,undefined);
    f.me.ack=edge;
    f.sendInput({yaw:1},{},2068);
    assert.equal(sent.at(-1).reliable,false);
    f.sendInput({fire:true},{},2070);f.sendInput({fire:false},{},2071);
    assert.ok(sent.slice(-2).every(m=>m.reliable));
    assert.deepEqual(sent.slice(-2).map(m=>m.packet.fire),[true,false]);
});

test('older hosts and ordered-only peers still receive controls, congested motion never blocks trigger release',()=>{
    const ordered=[],motion=[];
    const peer={open:true,channel:{readyState:'open',bufferedAmount:0,send:s=>ordered.push(s)},
        motion:{readyState:'open',bufferedAmount:0,send:s=>motion.push(s)}};
    const link=Object.assign(Object.create(PeerLink.prototype),{peers:new Map([['host',peer]])});
    const guest=Object.assign(Object.create(Multiplayer.prototype),{state:{round:1},link});
    guest.sendInput({yaw:1},false);assert.equal(ordered.length,1);
    guest.fastInput=true;
    guest.sendInput({yaw:.5},false);assert.equal(motion.length,1);
    peer.motion.bufferedAmount=8192;
    guest.sendInput({yaw:.25},false);assert.equal(motion.length,1);
    guest.sendInput({fire:false},true);assert.equal(ordered.length,2);
    peer.motion.readyState='closed';
    guest.sendInput({yaw:0},false);assert.equal(ordered.length,3);
});

test('Wi-Fi bursts with consecutive ticks earn the guest cushion and release it on a clean link',()=>{
    const guest=new MotionClock(),host=new MotionClock(true);
    // Consecutive packets from the fullscreen Pixel, including two bursts.
    for (const [i,now] of [485,557,582,705,706,747,873,875,890,1036,1037,1037].entries()) {
        guest.receive(i*3,now);
        host.receive(i*3,now);
        assert.equal(host.reserve,0);
        assert.equal(guest.reserve,i<6?0:2.4);
        const tick=guest.read(now);
        assert.ok(tick>=i*3-9 && tick<=i*3);
    }
    for(let i=1;i<=65;i++)guest.receive(33+i*3,1037+i*50);
    assert.equal(guest.reserve,0);
});

test('repeated packet gaps earn a temporary cushion without slowing the host or a clean link',()=>{
    const guest=new MotionClock(), host=new MotionClock(true);
    let stops=0;
    for(let i=0;i<720;i++){
        const now=i*1000/60;
        if(i%3===0 && (i>456 || !i || i%57!==0)){
            guest.receive(i,now);
            host.receive(i,now);
        }
        const previous=guest.cursor;
        const cursor=guest.read(now);
        host.read(now);
        assert.equal(host.reserve,0);
        assert.ok(cursor<=guest.tick && cursor>=previous);
        if(i===90)assert.equal(guest.reserve,0,'one loss leaves the latency budget unchanged');
        if(i>150 && i<=456 && cursor===previous)stops++;
    }
    assert.equal(stops,0,'the playhead crosses subsequent drops smoothly');
    assert.equal(guest.reserve,0);
    assert.ok(Math.abs(719-guest.cursor-guest.base)<.05);
});
