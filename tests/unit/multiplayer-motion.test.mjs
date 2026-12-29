import test from 'node:test';
import assert from 'node:assert/strict';
import {MotionClock,MotionReader,MotionTrack,MotionWriter,packBolts} from '../../src/game/multiplayer/motion.js';
import {encodeMotion,expandMotion} from '../../src/game/multiplayer/peerPacket.js';
import {PeerLink} from '../../src/game/multiplayer/peerLink.js';
import {MatchFlight} from '../../src/game/multiplayer/matchFlight.js';
import {Multiplayer} from '../../src/game/multiplayer/multiplayer.js';
import {EntityStore} from '../../src/game/entityStore.js';
import {createOutfittingState} from '../../src/game/outfitting.js';
import {createPilotFitting} from '../../src/game/multiplayer/pilotFitting.js';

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

test('recurring phone Wi-Fi queues do not repeatedly exhaust the last pose at 30 or 60 fps',()=>{
    for (const fps of [30,60]) {
        const guest = new MotionClock();
        let tick = 0;
        // Recreate the paired phones' roughly half-second cycle. Late
        // packets arrive together in order, without losing a snapshot.
        for (let frame=0; frame<20*fps; frame++) {
            const now = frame*1000/fps;
            while (true) {
                const sent = tick*1000/60;
                const phase = sent%524;
                const arrival = sent + (sent<14000 && phase>=430 ? 524-phase : 0);
                if (arrival > now) break;
                guest.receive(tick,arrival);
                tick += 3;
            }
            const previous = guest.cursor;
            const cursor = guest.read(now);
            assert.ok(cursor>=previous && cursor<=guest.tick && cursor>=guest.tick-9);
            assert.ok(guest.reserve<=3.4);
            if (now>3500 && now<14000)
                assert.ok(cursor-previous >= .5*60/fps, 'keep moving through the next burst');
        }
        assert.equal(guest.reserve,0);
    }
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

test('motion codec round-trips every pilot and missile field bit and rejects malformed rows',()=>{
    const fullActor={id:'p1',name:'Ace',team:'red',life:2,ack:7,cm:1.5,deployTicks:0,justDeployed:true,
        shipId:'wayfarer',variant:'wayfarer',scale:1.25,position:[1.5,-2.25,3.75],rotation:[0,0,0,1],
        velocity:[10,-20,30],angularVelocity:[.1,-.2,.3],throttle:.8,afterburning:true,dark:false,
        shield:80,maxShield:100,hull:90,maxHull:120,energy:45,weaponId:'pulse',group:'A',missiles:4,
        targetId:'p2',lockProgress:.5,rack:{mountId:'rack-0',rounds:4},identifiedByPlayer:true,scanned:true};
    const fullMissile={id:'m-1',ownerId:'p1',targetId:'p2',kind:'missile',weaponId:'seeker',
        launcherId:'seeker',position:[4,5,6],velocity:[7,8,9],life:2.5,tint:0xffaa00,salvo:3,lostTrack:true};

    // Each individual field encodes/decodes cleanly on its own bit.
    for (const [key,val] of Object.entries(fullActor)) {
        const msg={type:'world',round:1,v:6,snapshot:{tick:1,actors:[{[key]:val}],projectiles:[]}};
        assert.deepEqual(expandMotion(JSON.parse(encodeMotion(msg))),msg,`pilot field ${key}`);
    }
    for (const [key,val] of Object.entries(fullMissile)) {
        const msg={type:'world',round:1,v:6,snapshot:{tick:1,actors:[],projectiles:[{[key]:val}]}};
        assert.deepEqual(expandMotion(JSON.parse(encodeMotion(msg))),msg,`missile field ${key}`);
    }
    // Undefined fields are omitted cleanly and unknown fields stay as plain objects.
    const withUndef={...fullActor,rack:undefined};
    const msg={type:'world',round:1,v:6,snapshot:{tick:2,actors:[withUndef,{id:'x',extraField:1}],projectiles:[fullMissile,{id:'m-x',extra:true}]}};
    const wire=JSON.parse(encodeMotion(msg));
    assert.equal(Array.isArray(wire.snapshot.actors[0]),true);
    assert.equal(Array.isArray(wire.snapshot.actors[1]),false);
    assert.equal(Array.isArray(wire.snapshot.projectiles[0]),true);
    assert.equal(Array.isArray(wire.snapshot.projectiles[1]),false);
    const expanded=expandMotion(wire);
    const {rack:_omitted,...expectedActor}=withUndef;
    assert.deepEqual(expanded.snapshot.actors[0],expectedActor);
    assert.deepEqual(expanded.snapshot.actors[1],{id:'x',extraField:1});
    assert.deepEqual(expanded.snapshot.projectiles[0],fullMissile);
    assert.deepEqual(expanded.snapshot.projectiles[1],{id:'m-x',extra:true});

    // Extra or missing elements throw.
    const extraRow=JSON.parse(encodeMotion({type:'world',round:1,v:6,snapshot:{tick:1,actors:[fullActor],projectiles:[fullMissile]}}));
    extraRow.snapshot.projectiles[0].push(999);
    assert.throws(()=>expandMotion(extraRow),/Incomplete motion sample/);
});

test('shared MotionWriter cache matches independent writers across steady, reconnecting and empty views',()=>{
    const makeActors=(offset)=>[
        {id:'host',position:[1.2345+offset,2.3456,3.4567],velocity:[10.1234,0,0],angularVelocity:[0,0.0016,0]},
        {id:'g1',position:[-4.5678,5.6789,6.7891],velocity:[0,-5.5555,0],angularVelocity:[0,0,0]},
    ];
    const sharedProjectiles=[
        {id:'b-1',position:[1.1116,2.2226,3.3336],velocity:[60.4444,0,0],life:2},
        {id:'b-2',position:[4.4446,5.5556,6.6666],velocity:[0,60.4444,0],life:2},
        {id:'m-1',launcherId:'seeker',position:[7.7776,8.8886,9.9996],velocity:[0,0,-90.1234],life:4},
    ];
    const actors=makeActors(0);
    const views=[
        {tick:10,actors,projectiles:sharedProjectiles},
        {tick:10,actors:[actors[0],{...actors[1],name:''}],projectiles:sharedProjectiles},
        {tick:10,actors:[],projectiles:[]},
    ];
    const sharedWriters=[new MotionWriter(),new MotionWriter(),new MotionWriter()];
    const soloWriters=[new MotionWriter(),new MotionWriter(),new MotionWriter()];

    // Prime guest 0 only, leaving guest 1 cold (as on reconnect) and guest 2 empty (eliminated in Drift).
    sharedWriters[0].encode(views[0]);
    soloWriters[0].encode(views[0]);

    const sharedCache={};
    for (let i=0;i<views.length;i++) {
        const a=sharedWriters[i].encode(views[i],sharedCache);
        const b=soloWriters[i].encode(views[i]);
        assert.deepEqual(a,b,`guest ${i} tick 10`);
        assert.deepEqual([...sharedWriters[i].bolts],[...soloWriters[i].bolts]);
    }

    // Expire b-1 and spawn b-3 on next tick.
    const nextProjectiles=[sharedProjectiles[1],sharedProjectiles[2],
        {id:'b-3',position:[9.1234,0,0],velocity:[30,0,0],life:2}];
    const nextActors=makeActors(5);
    const nextViews=[
        {tick:13,actors:nextActors,projectiles:nextProjectiles},
        {tick:13,actors:[nextActors[0],{...nextActors[1],name:''}],projectiles:nextProjectiles},
        {tick:13,actors:[],projectiles:[]},
    ];
    const nextCache={};
    for (let i=0;i<nextViews.length;i++) {
        const a=sharedWriters[i].encode(nextViews[i],nextCache);
        const b=soloWriters[i].encode(nextViews[i]);
        assert.deepEqual(a,b,`guest ${i} tick 13`);
        assert.deepEqual([...sharedWriters[i].bolts],[...soloWriters[i].bolts]);
    }
    assert.equal(sharedWriters[0].bolts.has('b-1'),false);
    assert.equal(sharedWriters[0].bolts.has('b-3'),true);
});

test('MotionReader reuse mode and MotionTrack pose copying stay isolated across ticks and expiry',()=>{
    const writer=new MotionWriter(), pureReader=new MotionReader(), liveReader=new MotionReader();
    const shots=Array.from({length:40},(_,i)=>({
        id:`p-${i}`,ownerId:'host',kind:'laser',weaponId:'pulse',
        position:[i,0,0],velocity:[60,15,0],life:2,
    }));
    const first=writer.encode({tick:10,actors:[],projectiles:shots});
    pureReader.receive(first.fresh);
    liveReader.receive(first.fresh);

    const track=new MotionTrack();
    const snap1=writer.encode({tick:13,actors:[],projectiles:shots}).motion;
    const pure1=pureReader.decode({...snap1,projectiles:snap1.projectiles.slice()},false);
    const live1=liveReader.decode({...snap1,projectiles:snap1.projectiles.slice()},true);
    assert.deepEqual(live1.projectiles,pure1.projectiles);
    track.push(13,live1.projectiles[0]);

    const snap2=writer.encode({tick:16,actors:[],projectiles:shots.slice(10)}).motion;
    const pure2=pureReader.decode({...snap2,projectiles:snap2.projectiles.slice()},false);
    const live2=liveReader.decode({...snap2,projectiles:snap2.projectiles.slice()},true);
    assert.deepEqual(live2.projectiles,pure2.projectiles);
    assert.equal(liveReader.bolts.size,30);
    // Live reuse updated the reused bolt buffer in place, but MotionTrack kept its copied tick-13 pose.
    track.push(16,live2.projectiles[0]);
    const sampled=[0,0,0];
    track.sample(13,sampled);
    assert.deepEqual(sampled,[3,0.75,0]);
    track.sample(14.5,sampled);
    assert.deepEqual(sampled,[9.5,1.125,0]);
});

test('MatchFlight reuses ship and projectile entries in place, pools tracks and resets cleanly on new life',()=>{
    const outfit=createOutfittingState(['wayfarer']);
    const fit=createPilotFitting('wayfarer',outfit);
    const players=[
        {id:'g1',team:'blue',shipId:'wayfarer',starterShipId:'wayfarer',paint:0,credits:250},
        {id:'host',team:'red',shipId:'wayfarer',starterShipId:'wayfarer',paint:1,credits:0},
    ];
    const controller={
        host:false,localId:'g1',live:true,remainingSeconds:180,
        state:{players,settings:{siteId:'verge-lanes'},standings:{teams:[]}},
        localPilot(){return players[0];},
        sendInput(){},
    };
    const flight=new MatchFlight(controller);
    const audioUpdates=[];
    const session={
        save:{
            player:{
                ...fit.player,position:[0,0,0],rotation:[0,0,0,1],
                prevPosition:new Float64Array(3),prevRotation:new Float64Array(4),
                velocity:[0,0,0],angularVelocity:[0,0,0],
            },
            world:{time:0},
            settings:{flightAssist:true,aimAssist:true,powerMode:'auto'},
        },
        ships:[],projectiles:[],projStore:new EntityStore(64),
        playerStats:()=>fit.stats,
        renderer:{updateWorld(){},setTarget(){},touchDevice:false},
        audio:{play(){},update:(...args)=>audioUpdates.push(args),outputLatency:()=>0},
        ui:{isModalOpen:false,setCockpitShip(){},cockpitArtwork:{setHardware(){}}},
        setMonitorStatus(){},finishDeployment(){},
    };
    flight.attach(session);
    flight.setFitting({life:1,outfitting:outfit});

    const makeSnap=(tick,hostLife,hostX,shots)=>({
        tick,remainingSeconds:180,
        actors:[
            {id:'g1',name:'Guest',team:'blue',life:1,ack:0,cm:0,deployTicks:0,justDeployed:false,
                shipId:'wayfarer',variant:'wayfarer',scale:1,position:[0,0,tick],rotation:[0,0,0,1],
                velocity:[3,4,0],angularVelocity:[0,0,0],throttle:.5,afterburning:false,dark:false,
                shield:100,maxShield:100,hull:100,maxHull:100,energy:80,weaponId:'beam',group:'A',
                missiles:2,targetId:'host',lockProgress:0},
            {id:'host',name:'Host',team:'red',life:hostLife,ack:0,cm:0,deployTicks:0,justDeployed:false,
                shipId:'wayfarer',variant:'wayfarer',scale:1,position:[hostX,0,-50],rotation:[0,0,0,1],
                velocity:[10,0,0],angularVelocity:[0,0,0],throttle:.75,afterburning:false,dark:false,
                shield:100,maxShield:100,hull:100,maxHull:100,energy:80,weaponId:'beam',group:'A',
                missiles:2,targetId:'g1',lockProgress:1,rack:hostLife===1?{mountId:'rack-0',rounds:2}:undefined},
        ],
        projectiles:shots,
    });

    const shipsRef=session.ships;
    const projRef=session.projectiles;
    flight.updateSnapshot(makeSnap(3,1,10,[
        {id:'p-1',ownerId:'host',targetId:'g1',kind:'laser',weaponId:'pulse',position:[1,2,3],velocity:[0,0,-50],life:1},
    ]),1000);
    const hostShip1=session.ships[0];
    const hostPosRef=hostShip1.position;
    const shotTrack1=session.projectiles[0].track;
    const playerPosRef=session.save.player.position;

    // Second snapshot on same life reuses ship, player position array, ships/projectiles arrays.
    const unlocked = makeSnap(6,1,40,[]);
    delete unlocked.actors[1].targetId;
    delete unlocked.actors[1].rack;
    unlocked.actors[1].lockProgress=0;
    flight.updateSnapshot(unlocked,1050);
    assert.equal(hostShip1.targetId,undefined);
    assert.equal(hostShip1.rack,undefined);
    assert.equal(session.ships,shipsRef);
    assert.equal(session.projectiles,projRef);
    assert.equal(session.ships[0],hostShip1);
    assert.equal(session.ships[0].position,hostPosRef);
    assert.equal(session.save.player.position,playerPosRef);
    assert.deepEqual(session.save.player.position,[0,0,6]);
    assert.deepEqual(Array.from(session.save.player.prevPosition),[0,0,3]);
    assert.equal(session.projectiles.length,0);
    assert.ok(flight.trackPool.includes(shotTrack1),'expired projectile returns its MotionTrack to the pool');

    // Spawning a new projectile recycles the pooled MotionTrack cleanly.
    flight.updateSnapshot(makeSnap(9,1,70,[
        {id:'p-2',ownerId:'g1',targetId:'host',kind:'laser',weaponId:'pulse',position:[5,6,7],velocity:[0,0,-50],life:1},
    ]),1100);
    assert.equal(session.projectiles[0].track,shotTrack1);
    assert.equal(hostShip1.targetId,'g1');
    assert.equal(shotTrack1.frames.length,1);

    // updateAudio reports accurate hostile count and lock state without mutating state.
    flight.updateAudio(1/60);
    assert.equal(flight.audioFlight.combatCue,'multi');
    assert.equal(audioUpdates.at(-1)[4],1,'one hostile ship');
    assert.equal(audioUpdates.at(-1)[7].lockState,'locked');

    // Respawn on new life creates a fresh ship entry instead of carrying stale state.
    flight.updateSnapshot(makeSnap(12,2,0,[]),1150);
    assert.notEqual(session.ships[0],hostShip1);
    assert.equal(session.ships[0].life,2);
    assert.equal(session.ships[0].rack,undefined);
});

test('eight scattergun volleys keep their trajectories and survive dropped motion updates', () => {
    const shots = Array.from({length:224}, (_,i)=>({
        id:'p-'+(i+1), ownerId:'pilot-'+Math.floor(i/28), targetId:i<28?'host':undefined,
        weaponId:'ripper', kind:'ripper', tint:i<56?0:undefined, life:1.75,
        position:[i,2,3], velocity:[60,i,0],
    }));
    const cache = {}, writer = new MotionWriter(), reader = new MotionReader();
    const snapshot = {tick:120,actors:[],projectiles:shots};
    const first = writer.encode(snapshot,cache);
    const bursts = packBolts(first.fresh,cache);
    const wire = JSON.stringify(bursts);
    assert.ok(wire.length < JSON.stringify(first.fresh).length * .5);
    assert.equal(bursts.length,8);
    assert.equal(packBolts(new MotionWriter().encode(snapshot, cache).fresh,cache),bursts);
    reader.receiveBursts(JSON.parse(wire));
    const survivors = shots.slice(19);
    const view = {tick:129, actors:[], projectiles:survivors.map(p => ({
        ...p, life:1.6, position:[p.position[0]+9, 2+p.velocity[1]*.15, 3],
    }))};
    const frame = {}, next = writer.encode(view,frame);
    assert.equal(next.fresh.length,0);
    const cold = new MotionWriter().encode(view,frame);
    const rejoin = new MotionReader();
    rejoin.receiveBursts(JSON.parse(JSON.stringify(packBolts(cold.fresh,frame))));
    const decoded = reader.decode(JSON.parse(JSON.stringify(next.motion))).projectiles;
    const rejoined = rejoin.decode(JSON.parse(JSON.stringify(cold.motion))).projectiles;
    assert.equal(rejoined.length, survivors.length);
    assert.equal(decoded.length,survivors.length);
    for(const [i,p] of decoded.entries()){
        const source = survivors[i];
        assert.deepEqual(rejoined[i], {...view.projectiles[i],tick:129,position:p.position.map(x=>Math.round(x*1000)/1000)});
        assert.deepEqual(p,{...source, tick:120, life:1.6, position:[source.position[0]+9,2+source.velocity[1]*.15,3]});
    }
});

test('two Wi-Fi stalls increase the reserve, steady delivery restores it and the host stays unchanged',()=>{
    const guest=new MotionClock(), host=new MotionClock(true);
    for(const c of [guest,host]){
        c.receive(0,0);
        c.receive(6,105);
        assert.equal(c.pressure,0);
        c.receive(9,150);
        c.receive(18,300);
        assert.equal(c.pressure,c.host?0:2);
        assert.equal(c.reserve,c.host?0:4.5);
        for(let i=7;i<=140;i++)c.receive(i*3,i*50);
        assert.equal(c.pressure,0);
        assert.equal(c.reserve,0);
    }
});

test('each guest keeps full combat detail while distant samples remain independently decodable',()=>{
    const pilot=(id,z)=>({id,life:1,variant:'wayfarer',shipId:'wayfarer',ack:81,energy:37,cm:0,
        team:'blue',name:'Pilot '+id,position:[0,0,z],velocity:[0,2.73345,0],angularVelocity:[.1,.2,.3],
        rotation:[.71311233,0,.70099201,0],throttle:.43117,shield:100,hull:38.2,weaponId:'pulse',
        targetId:null,lockProgress:0,identifiedByPlayer:true,scanned:false,rack:{mountId:'rack',rounds:3}});
    const frame={tick:42,actors:Array.from({length:8},(_,i)=>pilot('p'+i,120*i)),projectiles:[]};
    frame.actors[0].targetId='p5';
    frame.actors[6].targetId='p0';
    frame.actors[6].lockProgress=.98;
    const shared={},writer=new MotionWriter();
    writer.pressure=2;
    const reduced=writer.encode(frame,shared,'p0').motion;
    const normal=new MotionWriter().encode(frame,shared,'p0').motion;
    const wire=encodeMotion({snapshot:reduced});
    assert.ok(wire.length<encodeMotion({snapshot:normal}).length);
    const actors=expandMotion(JSON.parse(wire)).snapshot.actors;
    assert.deepEqual(actors.slice(0,7),normal.actors.slice(0,7));
    assert.equal(actors[7].energy,undefined);
    assert.equal(normal.actors[7].energy,37);
    assert.equal(actors[7].velocity[1],2.73);
    assert.equal(actors[7].life,1);
    frame.actors.pop();
    frame.tick+=9;
    assert.equal(writer.encode(frame,null,'p0').motion.actors.length,7);
});
