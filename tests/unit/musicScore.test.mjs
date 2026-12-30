import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {MusicDirector} from '../../src/game/audioMusic.js';
import {MUSIC_CONTEXTS,MUSIC_PIECES,PIECE_BY_ID,PIECES_BY_CONTEXT,ROTATION,APPROVED_PIECES,RETIRED_PIECES,DOCK_THEMES,DOCK_FALLBACK,dockThemeFor,pieceWeight} from '../../src/game/musicScore.js';
import {LOCATIONS} from '../../src/game/data.js';
import {SYSTEM_IDS} from '../../src/game/galaxy.js';
import {SOUNDS} from '../../src/game/soundBank.js';
import {fakeMusicManager} from '../helpers/fake-audio.mjs';

const ORIGINAL=['open-drift','planet-wind','field-steel','graveyard-lament','stealth-heart','combat-drums','dock-lounge'];
const withApprovedAsync=async(ids,run)=>{const saved=[...APPROVED_PIECES];APPROVED_PIECES.clear();for(const id of ids)APPROVED_PIECES.add(id);try{return await run();}finally{APPROVED_PIECES.clear();for(const id of saved)APPROVED_PIECES.add(id);}};
const withApproved=(ids,run)=>{const saved=[...APPROVED_PIECES];APPROVED_PIECES.clear();for(const id of ids)APPROVED_PIECES.add(id);try{return run();}finally{APPROVED_PIECES.clear();for(const id of saved)APPROVED_PIECES.add(id);}};

// Drive a director on a fake clock: `seconds` of 60 Hz frames.
function run(director,seconds,context,place,danger=0){
 const ctx=director.context;
 for(let frame=0;frame<seconds*60;frame+=1){ctx.currentTime+=1/60;director.update(1/60,context,danger,place);}
}

test('the catalogue is complete: every context has at least two new pieces beside the original',()=>{
 const ids=new Set();
 for(const piece of MUSIC_PIECES){
  assert.ok(!ids.has(piece.id),`duplicate ${piece.id}`);ids.add(piece.id);
  assert.ok(MUSIC_CONTEXTS.includes(piece.context),`${piece.id} context`);
  assert.ok(piece.title&&piece.note?.length>40,`${piece.id} needs a title and a review note`);
  assert.ok(piece.tempo>=30&&piece.tempo<=340,`${piece.id} tempo`);
  assert.ok(Number.isInteger(piece.beats??4)&&(piece.beats??4)>=3&&(piece.beats??4)<=9,`${piece.id} meter`);
  if(piece.track){
   assert.ok(existsSync(new URL(`../../assets/audio/${piece.track}`,import.meta.url)),`${piece.id} file ${piece.track}`);
   if(piece.once)assert.ok(piece.context!=='combat'&&!piece.loop,`${piece.id}: a song plays through in calm flight`);
   else{
    assert.ok(piece.loop?.[0]>=0&&piece.loop[1]-piece.loop[0]>=20,`${piece.id} loops at least 20 s`);
    assert.ok((piece.start??0)<=piece.loop[0],`${piece.id} starts before its loop`);
   }
  }
  else assert.equal(typeof piece.bar,'function');
  for(const id of Object.keys(piece.systems??{}))assert.ok(SYSTEM_IDS.includes(id),`${piece.id} names unknown system ${id}`);
  for(const id of Object.keys(piece.regions??{}))assert.ok(LOCATIONS[id],`${piece.id} names unknown region ${id}`);
  if(piece.context==='combat'&&!piece.track)assert.ok(piece.resolve?.length>=3,`${piece.id} needs a resolve chord`);
 }
 for(const id of ORIGINAL)assert.ok(PIECE_BY_ID[id],`original ${id} kept`);
 for(const context of MUSIC_CONTEXTS)assert.ok(PIECES_BY_CONTEXT[context].length>=(context==='title'?1:3),`${context} has ${PIECES_BY_CONTEXT[context].length} pieces`);
 for(const id of APPROVED_PIECES)assert.ok(PIECE_BY_ID[id],`approved ${id} exists`);
 // Open space: a shared pool plus two signature pieces for every system.
 const open=PIECES_BY_CONTEXT.open;
 assert.ok(open.filter(piece=>!piece.systems).length>=3,'shared open-space pool');
 for(const system of SYSTEM_IDS){
  const own=open.filter(piece=>piece.systems?.[system]>0&&piece.weight===0);
  assert.ok(own.length>=2,`${system} has ${own.length} signature pieces`);
 }
});

test('every station and planet has a docked theme; outposts share sensibly',()=>{
 const docks=Object.entries(LOCATIONS).filter(([,location])=>['station','planet'].includes(location.kind)).map(([id])=>id);
 for(const id of docks)assert.ok(DOCK_THEMES[id],`${id} has no docked theme`);
 for(const [id,piece] of Object.entries(DOCK_THEMES)){assert.ok(LOCATIONS[id],`theme for unknown dock ${id}`);assert.equal(PIECE_BY_ID[piece].context,'station');}
 assert.deepEqual(new Set(Object.values(DOCK_THEMES)),new Set(PIECES_BY_CONTEXT.station.filter(p=>APPROVED_PIECES.has(p.id)).map(p=>p.id)));
 assert.equal(dockThemeFor('rook').id,'dock-the-watch-at-rook');
 assert.equal(dockThemeFor('gatehouse-twelve').id,'dock-clocking-out-at-argent');
 assert.equal(dockThemeFor('argent-argent').id,'dock-foundry-hands');
 withApproved([DOCK_FALLBACK],()=>{assert.equal(dockThemeFor('rook').id,DOCK_FALLBACK);assert.equal(dockThemeFor(undefined).id,DOCK_FALLBACK);});
 withApproved([],()=>assert.equal(dockThemeFor('helix'),undefined));
});

test('every piece schedules valid audio for many bars at every combat tier, inside the house rules',()=>{
 const drums=new Set(Object.keys(SOUNDS).filter(id=>SOUNDS[id].group==='music'));
 const report=[];
 // Recorded pieces have their own playback test below.
 const written=MUSIC_PIECES.filter(piece=>!piece.track);
 for(const piece of written){
  for(const tier of piece.context==='combat'?[0,1,2]:[0]){
   const manager=fakeMusicManager({drums}),director=new MusicDirector(manager),ctx=manager.context;
   const high=[];
   for(const name of ['bell','pluck','mallet','guitar']){
    const play=director[name].bind(director);
    director[name]=(at,midi,level,options,group)=>{if(midi>84)high.push(`${name} ${midi}`);if(name==='bell'&&(options?.attack??0.04)<0.03)high.push('hard bell attack');assert.ok(level>0&&level<0.2,`${piece.id} ${name} level ${level}`);return play(at,midi,level,options,group);};
   }
   // A recorded instrument plays only when its piece names it.
   const sampled=new Set(),sample=director.sample.bind(director);
   director.sample=(at,name,...rest)=>{sampled.add(name);return sample(at,name,...rest);};
   const hit=director.hit.bind(director);director.hit=(...args)=>{sampled.add('kit');return hit(...args);};
   director.audition={id:piece.id,bars:48,rest:2};
   let bars=0,ended=0;const playBar=director.playBar.bind(director),finish=director.finish.bind(director);
   director.playBar=at=>{bars+=1;playBar(at);};director.finish=at=>{ended+=1;finish(at);};
   const before=ctx.created;
   const seconds=48*(piece.beats??4)*60/piece.tempo+6;
   run(director,seconds,piece.context,{systemId:'helios-verge',dockId:piece.locations?.[0]},[0.3,0.6,0.9][tier]);
   assert.equal(director.tier,tier,`${piece.id} reached tier ${tier}`);
   assert.ok(bars>=48,`${piece.id} played ${bars} bars`);
   if(ROTATION[piece.context])assert.equal(ended,1,`${piece.id} closes once`);
   assert.deepEqual(high,[],`${piece.id} plays above the register cap or with a hard attack`);
   for(const id of manager.drumsUsed)assert.ok(drums.has(id),`${piece.id} uses unknown drum ${id}`);
   for(const name of sampled)assert.ok(piece.instruments?.includes(name),`${piece.id} plays ${name} without naming it in instruments`);
   const perSecond=(ctx.created-before)/seconds;
   report.push([piece.id+(tier?`@${tier}`:''),perSecond]);
   assert.ok(perSecond<130,`${piece.id} creates ${perSecond.toFixed(0)} nodes/s`);
  }
 }
 report.sort((a,b)=>b[1]-a[1]);
 assert.ok(report.length>=written.length);
});

test('rotating contexts close a piece with a rest and then choose a different one',()=>{
 withApproved(MUSIC_PIECES.filter(piece=>!piece.once).map(piece=>piece.id),()=>{
  const manager=fakeMusicManager(),director=new MusicDirector(manager),place={systemId:'redwake'};
  run(director,1,'open',place);
  const first=director.piece;assert.ok(first);
  assert.ok(Number.isFinite(director.length)&&director.length>=8);
  const seconds=director.length*director.barSeconds;
  run(director,seconds+1,'open',place);
  assert.equal(director.piece,null,'the piece ends after its length');
  assert.ok(director.nowPlaying().resting);
  const [lo,hi]=ROTATION.open.rest;assert.ok(director.restUntil-director.context.currentTime<=hi+1&&director.restUntil-director.context.currentTime>=lo-director.barSeconds-2);
  run(director,hi+2,'open',place);
  assert.ok(director.piece,'music returns after the rest');
  assert.notEqual(director.piece.id,first.id,'never the same piece twice running');
 });
});

test('a mixed score favours the current system and never borrows another system\'s signature',()=>{
 // Signatures are retired in live flight. Exercise their original weighting
 // with a stable mix of written themes and ten equally weighted songs.
 const written=PIECES_BY_CONTEXT.open.filter(piece=>!piece.once);
 const sampleSongs=PIECES_BY_CONTEXT.open.filter(piece=>piece.once).slice(0,10);
 withApproved([...written,...sampleSongs].map(piece=>piece.id),()=>{
  for(const system of SYSTEM_IDS){
   const counts={},manager=fakeMusicManager(),director=new MusicDirector(manager);
   director.systemId=system;director.current='open';
   for(let i=0;i<600;i+=1){const piece=director.choose('open');counts[piece.id]=(counts[piece.id]??0)+1;}
   for(const id of Object.keys(counts)){const piece=PIECE_BY_ID[id];assert.ok(!piece.systems||piece.systems[system],`${id} played in ${system}`);}
   // The western songs (owner's direction, 2026-12-20) take about half the
   // picks; among written pieces the system's own signatures still lead.
   // Expected shares from the weights (the 600 draws above check eligibility).
   const pool=PIECES_BY_CONTEXT.open.filter(piece=>APPROVED_PIECES.has(piece.id)),total=pool.reduce((sum,piece)=>sum+pieceWeight(piece,system),0);
   const share=test=>pool.filter(test).reduce((sum,piece)=>sum+pieceWeight(piece,system),0)/total;
   const home=share(piece=>piece.systems?.[system]),songs=share(piece=>piece.once),shared=share(piece=>!piece.systems&&!piece.once);
   assert.ok(home>shared&&home>0.25,`${system} signature share ${home.toFixed(2)}`);
   assert.ok(songs>0.35&&songs<0.6,`${system} song share ${songs.toFixed(2)}`);
   assert.ok(Object.keys(counts).some(id=>PIECE_BY_ID[id].once),`${system} plays the songs`);
  }
  // Regions steer the field pieces.
  assert.equal(pieceWeight(PIECE_BY_ID['field-red-shoals'],'redwake','redwake-belt'),3);
  assert.ok(pieceWeight(PIECE_BY_ID['field-red-shoals'],'helios-verge','shardbelt')<1);
 });
});

test('only approved pieces play in the game; the review page can audition any piece',()=>{
 withApproved(ORIGINAL,()=>{
  const manager=fakeMusicManager(),director=new MusicDirector(manager);
  for(const context of ORIGINAL.map(id=>PIECE_BY_ID[id].context))for(let i=0;i<40;i+=1)assert.ok(APPROVED_PIECES.has(director.choose(context).id),context);
  director.audition={id:'open-pale-rime'};
  run(director,1,'open',{systemId:'helios-verge'});
  assert.equal(director.piece.id,'open-pale-rime');
  // Combat still interrupts an auditioned ambient piece, and resolves afterwards.
  run(director,1,'combat',{systemId:'helios-verge'},0.6);
  assert.equal(director.current,'combat');assert.equal(director.piece.context,'combat');
  run(director,3,'open',{systemId:'helios-verge'});
  assert.equal(director.piece.id,'open-pale-rime');
 });
});

test('docking changes the theme with the dock, and music off releases everything',()=>{
 withApproved(MUSIC_PIECES.map(piece=>piece.id),()=>{
  const manager=fakeMusicManager(),director=new MusicDirector(manager);
  run(director,1,'station',{dockId:'blackglass'});assert.equal(director.piece.id,'dock-blackglass-credit');
  run(director,1,'station',{dockId:'nacre'});assert.equal(director.piece.id,'dock-last-train-from-nacre');
  assert.equal(director.length,Infinity,'docked themes hold');
  manager.musicVolume=0;run(director,0.5,'station',{dockId:'nacre'});
  assert.equal(director.group,null);assert.equal(director.piece,null);
 });
});

test('the service worker precaches every score module',async()=>{
 const {readFileSync}=await import('node:fs');
 const worker=readFileSync(new URL('../../sw.js',import.meta.url),'utf8');
 for(const name of ['audioMusic.js','musicKit.js','musicScore.js','musicBeacons.js','musicBackroads.js','titleMusic.js','musicSpace.js','musicFlight.js','musicDocked.js','musicRecorded.js'])assert.ok(worker.includes(`'./src/game/${name}'`),name);
});

test('one fight keeps one piece; calm places never cut a piece; handovers breathe',()=>{withApproved(MUSIC_PIECES.map(piece=>piece.id),()=>{
 const manager=fakeMusicManager(),director=new MusicDirector(manager),ctx=manager.context,place={systemId:'helios-verge'};
 run(director,2,'open',place);
 run(director,5,'combat',place,0.6);
 const fight=director.piece;assert.equal(director.current,'combat');
 run(director,8,'open',place);assert.equal(director.current,'open');
 // The resolve chord rings before the calm piece swells in.
 run(director,20,'combat',place,0.6);assert.equal(director.piece,fight,'a re-engagement resumes the same combat piece');
 run(director,1,'open',place);
 const open=director.piece;
 run(director,3,'planet',place);assert.equal(director.piece,open,'a brief excursion does not switch pieces');
 run(director,60,'field',place);assert.equal(director.piece,open,'a held calm place lets the playing piece run on');
 director.finish(ctx.currentTime);run(director,1,'field',place);
 assert.equal(director.current,'field','the next piece follows the place');
 run(director,director.restUntil-ctx.currentTime+1,'field',place);assert.equal(director.piece?.context,'field','after the silence the place chooses the piece');
 run(director,1,'combat',place,0.6);run(director,0.2,'planet',place,0);
 assert.equal(director.current,'planet');assert.ok(director.nextBar-ctx.currentTime>1.5,'after a fight the calm piece waits for the resolve to thin out');
 });
});

test('Arena waves are fresh fights: each wave lands on a new combat piece, never one of the last three',()=>{withApproved(MUSIC_PIECES.map(piece=>piece.id),()=>{
 const manager=fakeMusicManager(),director=new MusicDirector(manager),place={systemId:'helios-verge'};
 run(director,2,'open',place);
 const played=[];
 for(let wave=0;wave<10;wave+=1){
  director.freshFight();
  run(director,20,'combat',place,0.6);
  played.push(director.piece.id);
  // Odd waves: the score still holds from the last fight when the next wave
  // starts; even waves: a short calm stretch between them.
  if(wave%2)run(director,8,'open',place);
 }
 for(let i=1;i<played.length;i+=1)assert.ok(!played.slice(Math.max(0,i-3),i).includes(played[i]),`wave ${i+1} repeats a recent piece: ${played.join(', ')}`);
 assert.ok(new Set(played).size>=5,`a ten-wave run hears at least five pieces: ${played.join(', ')}`);
 });
});

test('a new fight after the memory has passed avoids the previous combat piece',()=>{withApproved(MUSIC_PIECES.map(piece=>piece.id),()=>{
 const manager=fakeMusicManager(),director=new MusicDirector(manager),place={systemId:'helios-verge'};
 for(let round=0;round<6;round+=1){
  run(director,2,'open',place);
  run(director,5,'combat',place,0.6);
  const fight=director.piece.id;
  run(director,100,'open',place);
  run(director,5,'combat',place,0.6);
  assert.notEqual(director.piece.id,fight,'a fight after COMBAT_MEMORY is not the previous one again');
  run(director,100,'open',place);
 }
 });
});

test('with no approved combat piece a fight is silent and the calm score returns without a resolve',()=>{
 withApproved(MUSIC_PIECES.filter(piece=>piece.context!=='combat').map(piece=>piece.id),()=>{
 const manager=fakeMusicManager(),director=new MusicDirector(manager),place={systemId:'helios-verge'};
 run(director,2,'open',place);assert.ok(director.piece);
 run(director,5,'combat',place,0.6);
 assert.equal(director.current,'combat');assert.equal(director.piece,null,'no combat piece is approved');
 director.stinger('kill');
 run(director,8,'open',place);assert.equal(director.piece?.context,'open');
 });
});

test('a recorded combat track loops on its bar lines, resumes a flare-up and is released after the fight',async()=>{
 const pieces=[{id:'test-track-a',context:'combat',title:'A',tempo:120,track:'score/a.mp3',loop:[2,62],xfade:0.04},
  {id:'test-track-b',context:'combat',title:'B',tempo:140,track:'score/b.mp3',loop:[0,40]}];
 PIECES_BY_CONTEXT.combat.push(...pieces);
 try{await withApprovedAsync(['open-drift',...pieces.map(piece=>piece.id)],async()=>{
  const manager=fakeMusicManager(),loads=[],prefetched=[];
  manager.loadTrack=file=>{loads.push(file);return Promise.resolve({duration:70,file});};
  manager.prefetchTrack=file=>prefetched.push(file);
  const director=new MusicDirector(manager),ctx=manager.context,place={systemId:'helios-verge'};
  const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
  run(director,2,'open',place);
  assert.equal(prefetched.length,1,'calm flight fetches the next fight ahead');
  const planned=director.nextCombat;
  run(director,0.1,'combat',place,0.6);await settle();
  assert.equal(director.piece,planned,'the fight plays the prefetched recording');
  const track=director.group.track;assert.ok(track.current,'playback starts once decoded');
  assert.equal(director.nextBar,Infinity,'a recording writes no bars');
  // Run past the seam: the next pass starts at the loop start, crossfaded.
  const seam=track.current.seam;run(director,seam-ctx.currentTime+1,'combat',place,0.6);
  assert.equal(track.sources.length,2);assert.ok(track.sources[0].stopped);
  assert.ok(Math.abs(track.current.at-(seam-(planned.xfade??0.04)/2))<1e-9,'the second pass overlaps the seam');
  assert.ok(Math.abs(track.current.offset-Math.max(0,planned.loop[0]-(planned.xfade??0.04)/2))<1e-9);
  // Leave and flare up again: the same recording resumes where it stopped.
  run(director,1,'open',place);const left=director.trackResume.offset;
  run(director,10,'combat',place,0.6);await settle();
  assert.equal(director.piece,planned,'a flare-up keeps its recording');
  assert.ok(Math.abs(director.group.track.current.offset-left)<1e-9,'and resumes where it stopped');
  // A fresh fight (an Arena wave) takes the other recording from its start.
  director.freshFight();await settle();
  const fresh=director.piece;assert.notEqual(fresh,planned);
  assert.equal(director.group.track.current.offset,fresh.start??0,'from its start');
  // A long fight turns to the other recording at a seam after three minutes.
  const first=director.piece;run(director,200,'combat',place,0.6);await settle();
  assert.notEqual(director.piece,first,'a long fight turns to another recording');
  assert.ok(director.group.track.current,'and plays it');
  // Calm again: the decoded buffer is dropped once the fade is over.
  run(director,1,'open',place);const faded=director.retired.at(-1);
  run(director,6,'open',place);assert.equal(faded.track,null,'the buffer is released after the fade');
  director.stinger('kill');
 });}finally{PIECES_BY_CONTEXT.combat.splice(-pieces.length);}
});

test('the combat score holds through a strafing run out of range',async()=>{
 const {AudioManager}=await import('../../src/game/audio.js');
 const audio=Object.create(AudioManager.prototype),contexts=[];
 Object.assign(audio,{context:{currentTime:0},enabled:true,stationMode:false,dangerLevel:0,musicContext:'open',engine:{update(){}},ambience:{update(){}},music:{update:(dt,context)=>contexts.push(context)},sweepWork(){},updateCockpit(){}});
 const frames=(seconds,enemies)=>{for(let i=0;i<seconds*60;i+=1){audio.context.currentTime+=1/60;audio.update(1/60,0.5,false,0,enemies,'open');}};
 frames(1,0);frames(3,2);assert.equal(audio.currentContext,'combat');
 frames(10,0);assert.equal(audio.currentContext,'combat','ten seconds out of range is still the same fight');
 frames(3,1);frames(16,0);assert.equal(audio.currentContext,'open','the fight ends after the hold');
 assert.equal(contexts.filter((c,i)=>i&&c!==contexts[i-1]).length,2,'exactly one switch into combat and one out');
});

test('the live catalogue gives every calm place the western songs and every dock its theme', () => {
 // Calm flight is one shared pool of recorded songs (owner, 2026-12-20): no
 // synthesized piece plays there, and planets, fields and graveyards borrow it.
 const calm=PIECES_BY_CONTEXT.open.filter(piece=>APPROVED_PIECES.has(piece.id));
 assert.ok(calm.every(piece=>piece.once),'every flight song plays through once');
 for(const context of ['planet','field','graveyard'])assert.ok(!PIECES_BY_CONTEXT[context].some(piece=>APPROVED_PIECES.has(piece.id)),`${context} uses the shared pool`);
 for (const systemId of SYSTEM_IDS) assert.ok(calm.some(piece=>pieceWeight(piece,systemId)>0),systemId);
 for (const location of Object.values(LOCATIONS)) {
  if (location.dockRadius) assert.ok(APPROVED_PIECES.has(DOCK_THEMES[location.id]),location.id);
 }
 const manager=fakeMusicManager(),director=new MusicDirector(manager);
 for(const context of ['planet','field','graveyard'])for(let draw=0;draw<40;draw+=1){director.current=context;assert.ok(calm.includes(director.choose(context)),`${context} plays from the calm pool`);}
});

test('the released soundtrack contains both approved albums and no retired tracks',()=>{
 const live=[...APPROVED_PIECES].map(id=>PIECE_BY_ID[id]);
 assert.equal(new Set(live.map(piece=>piece.track)).size,57);
 for(const [context,count] of Object.entries({open:14,combat:17,stealth:4,station:14,race:3,story:4,title:1})){
  assert.equal(live.filter(piece=>piece.context===context).length,count,context);
 }
 for(const piece of live){
  assert.ok(piece.track && !RETIRED_PIECES.has(piece.id),piece.id);
  if(['open','story','title'].includes(piece.context))assert.ok(piece.once,piece.id);
  else assert.ok(piece.loop,piece.id);
 }
});

test('a calm song plays its recording once, from its first note, then rests',async()=>{
 const song={id:'test-song',context:'open',title:'Song',tempo:60,track:'score/song.mp3',once:true,trim:0.6};
 PIECES_BY_CONTEXT.open.push(song);
 try{await withApprovedAsync([song.id],async()=>{
  const manager=fakeMusicManager();
  manager.loadTrack=file=>Promise.resolve({duration:30,file});
  const director=new MusicDirector(manager),ctx=manager.context,place={systemId:'helios-verge'};
  const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
  run(director,0.5,'open',place);await settle();
  assert.equal(director.piece,song);
  const track=director.group.track;assert.equal(track.current.offset,0,'from the top');
  assert.equal(track.current.seam-track.current.at,30,'through to the end of the file');
  assert.equal(director.group.bus.gain.value,0.6,'no swell over its opening');
  run(director,15,'planet',place);assert.equal(director.piece,song,'a place change never cuts it');
  run(director,20,'open',place);
  assert.equal(director.piece,null,'it ends with its recording');
  assert.equal(track.sources.length,1,'and never loops');
  assert.ok(director.restUntil>ctx.currentTime+30,'then the calm score rests');
 });}finally{PIECES_BY_CONTEXT.open.pop();}
});

test('a calm song that cannot load gives way to the rest',async()=>{
 const song={id:'test-song-missing',context:'open',title:'Missing',tempo:60,track:'score/missing.mp3',once:true};
 PIECES_BY_CONTEXT.open.push(song);
 try{await withApprovedAsync([song.id],async()=>{
  const manager=fakeMusicManager();manager.loadTrack=()=>Promise.reject(new Error('offline'));
  const director=new MusicDirector(manager),place={systemId:'helios-verge'};
  run(director,0.5,'open',place);await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(director.piece,null);assert.ok(director.restUntil>manager.context.currentTime);
 });}finally{PIECES_BY_CONTEXT.open.pop();}
});

test('a session that starts docked at Helix opens with Freewheeling to Vesper, then the dock theme',async()=>{
 await withApprovedAsync([...APPROVED_PIECES],async()=>{
  const manager=fakeMusicManager();
  manager.loadTrack=file=>Promise.resolve({duration:30,file});
  const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
  const director=new MusicDirector(manager),helix={systemId:'helios-verge',dockId:'helix'};
  run(director,0.5,'station',helix);await settle();
  assert.equal(director.piece.id,'open-freewheeling-to-vesper');
  assert.equal(director.length,Infinity,'it plays through, then the dock rests');
  run(director,31,'station',helix);assert.equal(director.piece,null,'the song plays once');
  run(director,45,'station',helix);assert.equal(director.piece.id,'dock-porch-light-at-helix','then the Helix theme');
  run(director,2,'open',helix);run(director,2,'station',helix);
  assert.equal(director.piece.id,'dock-porch-light-at-helix','docking again later plays the theme');
  const elsewhere=new MusicDirector(fakeMusicManager());
  run(elsewhere,0.5,'open',{systemId:'helios-verge'});run(elsewhere,2,'station',helix);
  assert.equal(elsewhere.piece.id,'dock-porch-light-at-helix','a session that starts in flight docks to the theme');
  const vesper=new MusicDirector(fakeMusicManager());
  run(vesper,0.5,'station',{systemId:'helios-verge',dockId:'vesper'});
  assert.notEqual(vesper.piece.id,'open-freewheeling-to-vesper','only Helix has an opener');
 });
});

test('the carrier pass cues the trumpet at closest approach without restarting on each frame',()=>{
 const manager=fakeMusicManager(),loads=[];
 manager.loadTrack=(file,urgent)=>{loads.push([file,urgent]);return {duration:168};};
 const director=new MusicDirector(manager),place={surveyEta:24};
 director.update(1/60,'stealth',0,place);
 const segment=director.group.track.current;
 assert.deepEqual(loads,[['score/running-without-lights.mp3',true]]);
 assert.ok(Math.abs(segment.offset+24-segment.at-76)<.01);
 place.surveyEta=21;
 run(director,3,'stealth',place);
 assert.equal(director.group.track.current,segment);
 run(director,.1,'combat',place,.8);
 assert.equal(director.current,'combat');
});
