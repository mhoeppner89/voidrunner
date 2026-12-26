import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';
import {DOCK_LOCATION_IDS,LOCATIONS} from '../../src/game/data.js';
import {dockSoundRoom,roomProfile,RoomAudio,ROOM_LOOPS} from '../../src/game/roomAudio.js';

test('docked services resolve to their own rooms, ignoring stale selections',()=>{
 const ui={dockTerminal:'market',barPanel:'guilds'};
 for(const point of ['equipment','shipyard','den','commodities','']){
  ui.marketPoint=point;
  assert.equal(dockSoundRoom(ui),point==='commodities'||!point?'market':point);
 }
 ui.marketPoint='shipyard';
 ui.dockTerminal='bar';assert.equal(dockSoundRoom(ui),'guild');
 ui.barPanel='missions';assert.equal(dockSoundRoom(ui),'bar');
 ui.dockTerminal='services';assert.equal(dockSoundRoom(ui),'repair');
 ui.dockTerminal='concourse';assert.equal(dockSoundRoom(ui),'concourse');
});

test('every port has a complete ambience mix and every recording is used',()=>{
 const used=new Set(),styles=new Set(),root=new URL('../../assets/audio/rooms/',import.meta.url);
 for(const id of DOCK_LOCATION_IDS)for(const room of ['concourse','market','bar','repair','equipment','shipyard','guild','den']){
  const p=roomProfile(LOCATIONS[id],room);
  assert.ok(ROOM_LOOPS[p.bed]>30,id+' '+room);
  styles.add(p.style);used.add(p.bed);
  for(const name of [...p.local,...p.distant,...p.sync??[]])used.add(name);
 }
 assert.equal(styles.size,6);
 const files=readdirSync(root).filter(f=>f.endsWith('.mp3'));
 assert.deepEqual(files.sort(),[...used].map(n=>n+'.mp3').sort());
 assert.ok(files.reduce((sum,f)=>sum+statSync(new URL(f,root)).size,0)<15000000);
 for(const [id,bed] of Object.entries({helix:'bar',blackglass:'den',rook:'canteen',cinder:'canteen',nacre:'lounge',shepherd:'outpost'}))
  assert.equal(roomProfile(LOCATIONS[id],'bar').bed,bed);
 for(const [id,bed] of Object.entries({azure:'rain',vesper:'wind',helix:'concourse',cinder:'refinery',nacre:'atrium',shepherd:'outpost'}))
  assert.equal(roomProfile(LOCATIONS[id],'concourse').bed,bed);
});

function mixer(){
 const started=[];
 const context={currentTime:0,createGain:()=>({gain:{setTargetAtTime(v){this.value=v;}},connect(){},disconnect(){}}),
  createBufferSource:()=>({connect(){},start(){started.push(this.buffer);},stop(){this.stopped=true;},playbackRate:{}})};
 const manager={context,effectsVolume:1,setEngineTarget(param,value){param.value=value;}};
 const rooms=new RoomAudio(manager);
 rooms.load=async(_,id)=>id;
 return {rooms,manager,started};
}

test('launching straight through the initial concourse does not fetch its bed',async()=>{
 const {rooms,manager,started}=mixer();
 manager.networkHold=()=>false;
 rooms.update(LOCATIONS.helix,'concourse');
 manager.context.currentTime=.1;
 rooms.update(undefined);
 assert.equal(rooms.current,undefined);
 assert.deepEqual(started,[]);
 rooms.update(LOCATIONS.helix,'concourse');
 manager.context.currentTime=.4;
 rooms.update(LOCATIONS.helix,'concourse');
 await rooms.current.ready;
 assert.deepEqual(started,['concourse']);
 rooms.update(LOCATIONS.helix,'bar');
 await rooms.current.ready;
 assert.deepEqual(started,['concourse','bar']);
});

test('late downloads are discarded, and the next room fades out when launching',async()=>{
 const {rooms,started}=mixer();
 let finish;
 rooms.load=async(_,id)=>id==='bar'?new Promise(resolve=>{finish=resolve;}):id;
 rooms.update(LOCATIONS.helix,'bar');
 const previous=rooms.current;
 rooms.update(LOCATIONS.helix,'market');
 finish('bar');await Promise.all([previous.ready,rooms.current.ready]);
 assert.ok(previous.controller.signal.aborted);
 assert.deepEqual(started,['market']);
 const market=rooms.current;
 rooms.update(undefined);
 assert.ok(market.loop.stopped);assert.equal(market.clips.size,0);
 assert.equal(rooms.current,undefined);
});

test('silent effects and startup skip requests, unavailable rooms fall back without retrying each frame',async()=>{
 const {rooms,manager}=mixer();
 let attempts=0;
 rooms.load=async()=>{attempts++;};
 manager.effectsVolume=0;
 rooms.update(LOCATIONS.helix,'bar');manager.effectsVolume=1;
 manager.networkHold=()=>true;
 rooms.update(LOCATIONS.helix,'bar');
 assert.equal(attempts,0);
 manager.networkHold=()=>false;
 rooms.update(LOCATIONS.helix,'bar');await rooms.current.ready;
 for(let i=0;i<60;i++)assert.equal(rooms.update(LOCATIONS.helix,'bar'),false);
 assert.equal(attempts,1);
});

test('dialogue suppresses details, motion cues follow visible frames and never replay on resume',async()=>{
 const {rooms,started}=mixer();
 const scene={roomKey:'bar',bar:true,opus:true,elapsed:0,room:{rin:{sip:0}},motion:{matches:false}};
 const frame=(time,talking=false)=>{scene.elapsed=time;rooms.update(LOCATIONS.helix,'bar',talking,scene);};
 frame(0);await rooms.current.ready;
 frame(.6);frame(.9,true);assert.equal(rooms.bus.gain.value,.4);
 assert.deepEqual(started,['bar']);frame(.9);assert.equal(rooms.bus.gain.value,1);
 frame(2.8);frame(3.1);frame(3.1);assert.deepEqual(started,['bar','chips']);
 scene.suspended=true;frame(5.1);scene.suspended=false;frame(5.5);
 scene.room.rin.sip=1;frame(11.1);frame(11.3);
 scene.room.rin.sip=0;frame(11.5);frame(11.6);
 assert.deepEqual(started,['bar','chips','glass']);
 scene.motion.matches=true;frame(0);frame(.6);frame(1);
 assert.equal(started.length,3);
});

test('switching rooms while docked reuses decoded beds and shared detail clips, and undocking releases them',async t=>{
 const fetch=globalThis.fetch,fetched=[],decoded=[];
 globalThis.fetch=async url=>{fetched.push(String(url).split('/').pop());return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};};
 t.after(()=>{globalThis.fetch=fetch;});
 const context={currentTime:0,createGain:()=>({gain:{setTargetAtTime(v){this.value=v;}},connect(){},disconnect(){}}),
  createBufferSource:()=>({connect(){},start(){},stop(){},playbackRate:{}})};
 const manager={context,effectsVolume:1,stationMode:true,setEngineTarget(param,value){param.value=value;},
  bank:{decode:async(_,rate)=>{decoded.push(rate);return {duration:40,sampleRate:rate};}}};
 const rooms=new RoomAudio(manager);
 rooms.update(LOCATIONS.helix,'bar');await rooms.current.ready;
 const firstFetches=fetched.length,firstDecodes=decoded.length;
 assert.ok(firstFetches>1&&firstDecodes===firstFetches);
 rooms.update(LOCATIONS.helix,'guild');await rooms.current.ready;
 const afterGuild=fetched.length;
 rooms.update(LOCATIONS.helix,'bar');await rooms.current.ready;
 assert.equal(fetched.length,afterGuild,'returning to the bar reuses the cached bed and detail clips');
 assert.equal(decoded.length,afterGuild,'returning to the bar skips redundant MP3 decodes');
 manager.stationMode=false;
 rooms.leave();
 assert.equal(rooms.bedCache.size,0);
 assert.equal(rooms.clipCache.size,0);
});
