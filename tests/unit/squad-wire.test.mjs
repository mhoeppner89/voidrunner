import test from 'node:test';
import assert from 'node:assert/strict';
import {SquadReader,SquadWriter,sendSquadFrame} from '../../src/game/multiplayer/squadWire.js';
import {PeerLink} from '../../src/game/multiplayer/peerLink.js';
import {NativeLink} from '../../src/game/multiplayer/nativeLink.js';

const pilot=()=>({id:'alpha',name:'Ash',life:1,variant:'kestrel',scale:1,team:'blue',shipId:'wayfarer',
    angularVelocity:[.125,-.5,.25],position:[16345,0,3],velocity:[-1,2,-80],rotation:[.5,.5,.5,-.5],deployTicks:17,
    hull:200,maxHull:200,shield:81,maxShield:100,energy:42,cm:.3,ack:0,afterburning:true,dark:false,
    throttle:.7,lockProgress:.25,weaponId:'pulse',group:'ALL',missiles:4,targetId:null,
    rack:{mountId:'rack',rounds:2},rescue:.8,revives:1,targetPart:-1,deviceAt:84.5,extra:{labels:['a','b']}});
const bolt=()=>({id:'projectile-177',ownerId:'alpha',kind:'laser',weaponId:'pulse',position:[1,2,3],velocity:[3000,0,-12],life:1,tint:0});
const missile=()=>({...bolt(),id:'p-91',kind:'missile',launcherId:'seeker',targetId:'beta',salvo:13,lostTrack:false});
const transmit=(r,d)=>{if(d)assert.equal(r.receive(JSON.parse(JSON.stringify(d))),true);};
const near=(a,b,tolerance)=>assert.ok(Math.abs(a-b)<=tolerance,Math.abs(a-b)+' > '+tolerance);

test('pilot data, subsystem flags and pose, including updates without reliable traffic',()=>{
    const writer=new SquadWriter(),reader=new SquadReader(),a=pilot();
    const b={id:'beta',name:'Red',team:'red',life:1,maxHull:3000,maxShield:800,hull:1,shield:0,
        capitalClass:'frigate',turretKinds:['pdc','laser'],position:[1,2,3],velocity:[0,1,2],rotation:[0,1,0,0],damageMask:0x10000000};
    const frame={tick:0,viewerId:'alpha',actors:[a,b],projectiles:[bolt(),missile()]};
    const first=writer.encode(frame);
    assert.equal(reader.decode(first.motion),null);
    transmit(reader,first.reliable);
    const decoded=reader.decode(first.motion);
    const me=decoded.actors[0];
    assert.equal(decoded.viewerId,a.id);
    for(const k of ['id','name','life','position','velocity','angularVelocity','ack','energy','targetId','group','deviceAt','rack','extra','rescue','revives','targetPart','cm','deployTicks'])
        assert.deepEqual(me[k],a[k],k);
    assert.ok(decoded.actors[1].hull>0);
    assert.equal(decoded.actors[1].damageMask,b.damageMask);
    assert.deepEqual(decoded.projectiles.map(x=>x.id),frame.projectiles.map(x=>x.id));
    assert.deepEqual(decoded.projectiles[0].velocity,bolt().velocity);
    assert.equal(decoded.projectiles[1].salvo,13);
    for(let i=0;i<4;i++)near(me.rotation[i],a.rotation[i],.002);
    Object.assign(a,{deployTicks:0,group:'B',energy:32,ack:44,targetId:'beta',targetPart:2,rescue:.22,revives:2,knockedOut:true,dark:true,poweredDown:true,throttle:-.2});
    b.turretKinds=[...b.turretKinds];b.damageMask=0xff;
    const second=writer.encode({...frame,tick:3});
    assert.equal(second.reliable,undefined);
    const after=reader.decode(second.motion).actors;
    for(const k of ['deployTicks','group','energy','ack','targetId','targetPart','revives','knockedOut','dark','poweredDown','throttle'])
        assert.deepEqual(after[0][k],a[k],k);
    near(after[0].rescue,a.rescue,.002);
    assert.equal(after[1].damageMask,0xff);
    a.rack.rounds--;delete a.extra;
    const third=writer.encode({...frame,tick:6});
    assert.equal(reader.decode(third.motion),null);
    transmit(reader,third.reliable);
    const updated=reader.decode(third.motion).actors[0];
    assert.equal(updated.rack.rounds,1);
    assert.equal(updated.extra,undefined);
    assert.equal(me.rack.rounds,2,'a saved pose never changes retroactively');
});

test('motion loss, late ordnance, rejected stale streams and out-of-order frames cannot resurrect shots',()=>{
    const w=new SquadWriter(),r=new SquadReader(),a=pilot(),m=missile();
    const send=(tick,...projectiles)=>w.encode({tick,actors:[a],viewerId:a.id,projectiles});
    const init=send(3);transmit(r,init.reliable);
    const early=send(6,bolt(),m);
    assert.deepEqual(r.decode(early.motion).projectiles,[]);
    transmit(r,early.reliable);
    assert.equal(r.receive(early.reliable),false);
    const lost=send(9,bolt(),m);
    m.velocity=[1,-7,34];m.position=[.5,6,9];m.lostTrack=true;m.targetId=undefined;m.life=.8;
    const next=send(12,bolt(),m);
    assert.equal(r.decode(next.motion.slice(0,-1)),null);
    const [b,g]=r.decode(next.motion).projectiles;
    assert.equal(b.position[0],301);near(b.life,.9,.001);
    for(const k of ['position','velocity','life','lostTrack','targetId'])assert.deepEqual(g[k],m[k]);
    assert.equal(r.decode(lost.motion),null);
    assert.equal(r.decode(next.motion),null);
    const older=send(15,m),future=send(18,m,{...bolt(),id:'p-119'});
    transmit(r,future.reliable);
    assert.deepEqual(r.decode(older.motion).projectiles.map(x=>x.id),[m.id]);
    assert.equal(r.decode(future.motion).projectiles.length,2);
    assert.deepEqual(r.decode(send(21).motion).projectiles,[]);
    assert.equal(r.shots.size,0);
    const reset=new SquadReader(),fresh=new SquadWriter().encode({tick:0,actors:[a],viewerId:a.id,projectiles:[]});
    assert.equal(reset.receive({...fresh.reliable,b:'!'}),false);
    transmit(reset,fresh.reliable);
    assert.equal(reset.decode(next.motion),null);
    assert.equal(reset.decode(fresh.motion).tick,0);
    assert.equal(reset.decode(new ArrayBuffer(99)),null);
});

test('Squadron frames use negotiated RTC datagrams, then ordered binary fallback, with backpressure',()=>{
    const NativeRTC=globalThis.RTCPeerConnection;
    globalThis.RTCPeerConnection=class {
        createDataChannel(label,opts){return {...opts,label,readyState:'open',bufferedAmount:0,send(data){this.last=data;},close(){}};}
        close(){}
    };
    const seen=[],url='https://localhost/game.html',host=new PeerLink({role:'host',pageUrl:url}),guest=new PeerLink({role:'guest',pageUrl:url,onMessage:(id,m)=>seen.push(m)});
    try{
        const out=host.addPeer('guest','signal'),rx=guest.addPeer('host','signal');
        out.channel.onopen();rx.channel.onopen();
        const msg={type:'squad-frame',v:8,round:65530,data:new Uint8Array([0,44,255]).buffer};
        assert.equal(out.motion.ordered,false);assert.equal(out.motion.maxRetransmits,0);
        assert.equal(out.motion.binaryType,'arraybuffer');
        assert.equal(host.send('guest',msg,{latest:true}),true);
        rx.motion.onmessage({data:out.motion.last});
        assert.deepEqual(seen,[msg]);
        out.motion.bufferedAmount=24000;
        assert.equal(host.send('guest',msg,{latest:true}),false);
        rx.motion.onmessage({data:new ArrayBuffer(4)});
        assert.equal(seen.length,1);
        out.motion.readyState='closed';
        assert.equal(host.send('guest',msg,{latest:true}),true);
        rx.channel.onmessage({data:out.channel.last});
        assert.deepEqual(seen,[msg,msg]);
        assert.equal(host.send('guest',{...msg,round:65536}),false);
    }finally{host.close();guest.close();globalThis.RTCPeerConnection=NativeRTC;}
});

test('native bridge preserves binary contents, round and latest queue',()=>{
    let sent,received;
    const target={VoidrunnerNative:{postMessage:v=>{sent=JSON.parse(v);}}};
    const h=new NativeLink({role:'host',target}),g=new NativeLink({role:'guest',target,onMessage:(_,msg)=>{received=msg;}});
    h.peers.add('g');g.peers.add('host');
    const message={type:'squad-frame',round:12,v:8,data:new Uint8Array([0,80,224,255]).buffer};
    h.send('g',message,{latest:true});
    assert.equal(sent.latest,true);
    g.receive(JSON.stringify({type:'message',session:g.session,peerId:'host',payload:sent.payload}));
    assert.deepEqual(received,message);h.close();g.close();
});

test('packed actor deltas preserve bits across origin changes, wide IDs and missed datagrams',()=>{
    const w=new SquadWriter(),r=new SquadReader(),a=pilot(),b={...pilot(),id:'bravo',targetId:'alpha'};
    // Allocate enough names and serials to force all wide escapes.
    const names=Array.from({length:255},(_,i)=>'past-'+i);
    for(const n of names)w.ids.set(n,w.ids.size+1);
    r.names.push(...names);
    w.serial=r.serial=65534;
    const frame={tick:0,viewerId:a.id,actors:[a,b],projectiles:[bolt(),missile()]};
    const coords=[
        [[18183.475,-8077.391,-198521.759],[18183.475,-8246,-198081.66]],
        [[0,-0,1.99999997],[-1e-23,0,-2404.996]],
        [[.001,2**20,5],[2**22,16,-7]],
        [[1e9,-123456789,3],[1e9+8192,0,3.012345]],
    ];
    for(const [x,y] of coords){
        a.position=x;b.position=y;
        const {reliable,motion}=w.encode(frame);
        transmit(r,reliable);
        frame.tick+=3;
        const decoded=r.decode(motion);
        assert.deepEqual(decoded.actors.map(x=>x.position),[x.map(Math.fround),y.map(Math.fround)]);
        assert.equal(decoded.actors[1].targetId,'alpha');
        assert.equal(decoded.actors[0].targetId,null);
        assert.deepEqual(decoded.projectiles.map(p=>p.id),['projectile-177','p-91']);
        // The next packet must never assume the prior motion was delivered.
        transmit(r,w.encode({...frame,actors:[b,a]}).reliable);
        frame.tick+=3;
    }
});

test('one-field changes never repeat the actor and malformed updates cannot poison a valid revision',()=>{
    const w=new SquadWriter(),r=new SquadReader(),a=pilot();
    const frame={tick:0,viewerId:a.id,actors:[a],projectiles:[]};
    const first=w.encode(frame);transmit(r,first.reliable);r.decode(first.motion);
    a.lockTargetId='bravo';
    const {motion,reliable}=w.encode({...frame,tick:3});
    assert.ok(!JSON.stringify(reliable).includes('kestrel'));
    assert.equal(r.receive({...reliable,a:[[1,[1]]]}),false);
    assert.equal(r.receive({...reliable,a:[[1,[0],['maxHull']]]}),false);
    assert.equal(r.decode(motion),null);
    transmit(r,reliable);
    const decoded=r.decode(motion).actors[0];
    assert.equal(decoded.lockTargetId,'bravo');
    assert.equal(decoded.variant,a.variant);
    delete a.lockTargetId;
    a.extra.labels.push('new');
    const next=w.encode({...frame,tick:6});
    transmit(r,next.reliable);
    const updated=r.decode(next.motion).actors[0];
    assert.deepEqual(decoded.extra.labels,['a','b']);
    assert.deepEqual(updated.extra.labels,['a','b','new']);
    assert.equal(updated.lockTargetId,undefined);
});

test('reserved position widths and noncanonical wide references fail without consuming the frame',()=>{
    const a=pilot(),b={...pilot(),id:'bravo',targetId:'alpha'};
    const w=new SquadWriter(),r=new SquadReader();
    const {motion,reliable}=w.encode({tick:6,actors:[a,b],projectiles:[],viewerId:'alpha'});
    transmit(r,reliable);
    const bad=motion.slice();
    new Uint8Array(bad).set([255,1,0],17);
    assert.equal(r.decode(bad),null);
    const widths=motion.slice();
    // Two identical positions encode as a zero width mask followed by
    // orientation. The unacknowledged second actor has no viewer fields.
    new DataView(widths).setUint8(widths.byteLength-14-1-2-5-1,255);
    assert.equal(r.decode(widths),null);
    assert.deepEqual(r.decode(motion).actors.map(a=>a.id),['alpha','bravo']);
});

test('only an established stream bundles hits with definitions, keeping wake and first pose ordered',()=>{
    const actor={...pilot(),knockedOut:false,rescue:0,revives:0};
    const view=new SquadWriter().encode({tick:20,actors:[actor],projectiles:[],viewerId:actor.id});
    const sent=[];
    const link={send:(id,message,options)=>sent.push({...message,latest:!!options?.latest})};
    const events=[{type:'notice'}];
    sendSquadFrame(link,'a',8,3,{...view,wake:7},events,true);
    assert.deepEqual(sent.map(e=>e.type),['squad-sync','squad-frame','events']);
    assert.ok(sent.every(e=>!e.latest));
    assert.equal(sent[0].wake,7);
    const reader=new SquadReader();
    assert.ok(reader.receive(sent[0].d));
    const me=reader.decode(sent[1].data).actors[0];
    assert.equal(me.revives,0);
    assert.equal(me.rescue,0);
    sent.length=0;
    sendSquadFrame(link,'a',8,3,view,events,false);
    assert.deepEqual(sent.map(e=>[e.type,e.latest]),[['squad-sync',false],['squad-frame',true]]);
    assert.equal(sent[0].d,view.reliable);
    assert.equal(sent[0].e,events);
    sent.length=0;
    sendSquadFrame(link,'a',8,3,{motion:view.motion},[],false);
    assert.equal(sent.length,1);
    assert.ok(sent[0].latest);
});
