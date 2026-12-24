// Overview of the music the game actually plays: approved pieces only, read
// from the live catalogue. Recordings play from their files; written pieces
// are auditioned through the real AudioManager and MusicDirector.
import {AudioManager} from '/src/game/audio.js';
import {MUSIC_PIECES,PIECES_BY_CONTEXT,ROTATION,DOCK_THEMES,SESSION_OPENERS,isApproved} from '/src/game/musicScore.js';
import {LOCATIONS} from '/src/game/data.js';

const $=id=>document.getElementById(id);
const live=context=>(PIECES_BY_CONTEXT[context]??[]).filter(isApproved);
const minutes=seconds=>`${Math.floor(seconds/60)}:${String(Math.round(seconds%60)).padStart(2,'0')}`;
const docksFor=id=>Object.entries(DOCK_THEMES).filter(([,theme])=>theme===id).map(([dock])=>LOCATIONS[dock]?.name??dock);
const few=names=>names.length>4?`${names.slice(0,4).join(', ')} and ${names.length-4} more`:names.join(', ');

const calm=live('open'),rest=ROTATION.open.rest;
const GROUPS=[
 ['Calm flight',`Open space, near planets, in fields and graveyards. A song plays once, then ${rest[0]}–${rest[1]} s of quiet before the next; a place change never cuts one.`,calm],
 ['Combat','One recording per fight, looping on its bar lines. A fight that flares up again resumes it; after three minutes the score turns to another track.',live('combat')],
 ['Running dark','Holding a low profile around known patrols and threats.',live('stealth')],
 ['Racing','Plays during a race.',live('race')],
 ['Story','One-time cues for campaign events.',live('story')],
 ['Title','Main menu and campaign reprise.',live('title')],
 ['Docked','Each station or planet port has its theme.',live('station')],
].filter(([, , pieces])=>pieces.length);
const all=GROUPS.flatMap(([,,pieces])=>pieces);
$('summary').innerHTML=GROUPS.map(([title,,pieces])=>`<span><b>${pieces.length}</b> ${title.toLowerCase()}</span>`).join('')+`<span><b>${all.filter(piece=>piece.track).length}</b> recordings</span>`;

function card(piece){
 const el=document.createElement('article');el.className='sound-card';el.dataset.piece=piece.id;
 el.innerHTML='<div class="song"><h3></h3><span class="length"></span></div><p class="note"></p><p class="hint"></p>';
 el.querySelector('h3').textContent=piece.title;
 el.querySelector('.note').textContent=piece.note;
 const hint=[piece.id];
 if(piece.context==='station')hint.unshift(few(docksFor(piece.id))||'Fallback for docks without a theme');
 const opens=Object.entries(SESSION_OPENERS).filter(([,id])=>id===piece.id).map(([dock])=>LOCATIONS[dock]?.name??dock);
 if(opens.length)hint.unshift('Opens every session docked at '+few(opens));
 el.querySelector('.hint').textContent=hint.join(' · ');
 if(piece.track){
  const player=document.createElement('audio');player.controls=true;player.preload='metadata';player.src=`/assets/audio/${piece.track}`;
  player.setAttribute('aria-label',piece.title);
  player.onloadedmetadata=()=>{el.querySelector('.length').textContent=piece.loop?`${minutes(player.duration)} · loops ${minutes(piece.loop[0])}–${minutes(piece.loop[1])}`:minutes(player.duration);};
  player.onplay=()=>{for(const other of document.querySelectorAll('audio'))if(other!==player)other.pause();stopWritten();};
  el.querySelector('.song').append(player);
 }
 else{
  el.querySelector('.length').textContent='written live';
  const button=document.createElement('button');button.type='button';button.textContent='Play';button.disabled=true;button.dataset.needsAudio='';
  button.onclick=()=>playWritten(piece);
  el.querySelector('.song').append(button);
 }
 return el;
}
for(const [title,detail,pieces] of GROUPS){
 if(!pieces.length)continue;
 const section=document.createElement('section'),heading=document.createElement('h2');
 heading.className='group-title';heading.innerHTML='<b></b><span></span>';
 heading.firstChild.textContent=title;heading.lastChild.textContent=`${pieces.length} pieces · ${detail}`;
 const cards=document.createElement('div');cards.className='cards';
 for(const piece of pieces)cards.append(card(piece));
 section.append(heading,cards);$('catalog').append(section);
}

// Written pieces: the game's own director, held on the chosen piece.
const audio=new AudioManager(),flight={speed:0,turn:0,yaw:0,shield:1,hyper:false,missileThreat:0};
let enabled=false,playing=null,last=performance.now();
function playWritten(piece){
 if(!enabled)return;
 for(const player of document.querySelectorAll('audio'))player.pause();
 audio.music.audition={id:piece.id};audio.music.slot='';
 const dockId=piece.context==='station'?Object.keys(DOCK_THEMES).find(id=>DOCK_THEMES[id]===piece.id):undefined;
 playing={piece,docked:piece.context==='station',dockId,context:piece.context==='station'?'open':piece.context};
 audio.setVolumes(0.34,0);$('status').textContent=`Playing ${piece.title}`;
}
function stopWritten(){
 if(!playing)return;
 playing=null;audio.music.audition=null;audio.setVolumes(0,0);$('status').textContent='Stopped.';
}
function frame(now){
 const dt=Math.max(0,Math.min(0.1,(now-last)/1000));last=now;
 if(playing){
  if(audio.stationMode!==playing.docked)audio.setStationMode(playing.docked);
  Object.assign(flight,{dockKind:playing.docked?LOCATIONS[playing.dockId]?.kind:undefined,dockId:playing.dockId,systemId:LOCATIONS[playing.dockId]?.systemId??'helios-verge'});
  audio.update(dt,0,false,0,0,playing.context,0,flight);
 }
 else audio.update(dt,0,false,0,0,'open',0,flight);
 requestAnimationFrame(frame);
}
$('enable').onclick=async()=>{
 $('enable').disabled=true;$('status').textContent='Loading the music kit…';
 try{
  audio.setVolumes(0,0);await audio.enable();if(!audio.context)throw Error('This browser cannot start audio.');
  await Promise.all([audio.samplesReady,audio.bank.load('music')]);audio.engine?.silence?.();
  enabled=true;$('enable').hidden=true;for(const b of document.querySelectorAll('[data-needs-audio],#stop'))b.disabled=false;
  $('status').textContent='Ready.';last=performance.now();requestAnimationFrame(frame);
 }catch(error){$('status').textContent=error.message;$('enable').disabled=false;}
};
$('stop').onclick=()=>{for(const player of document.querySelectorAll('audio'))player.pause();stopWritten();};
// Smoke-test hook for tests/browser: what the page lists.
window.__musicInGame={groups:GROUPS.map(([title,,pieces])=>({title,ids:pieces.map(piece=>piece.id)})),total:MUSIC_PIECES.filter(isApproved).length};
