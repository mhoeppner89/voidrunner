import {AudioManager} from '../../../src/game/audio.js';
import {LOCATIONS} from '../../../src/game/data.js';
import {roomProfile} from '../../../src/game/roomAudio.js';

const $ = id => document.getElementById(id);
const audio = new AudioManager();
const rooms = {bar:'Bar',concourse:'Concourse / pad',market:'Market',equipment:'Equipment',shipyard:'Shipyard',repair:'Repairs',guild:'Guild office',den:'Smuggler’s den'};
const ports = ['helix','blackglass','cinder','rook','nacre','last-light-observatory','azure','vesper','meridian-prime'];
const flight = {dockLocation:LOCATIONS.helix,dockRoom:'bar',dockTalking:false};
let playing = false, timer, request = 0;
function button(group, label, action) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = action;
    $(group).append(b);
    return b;
}
function render() {
    const {dockLocation:loc,dockRoom:room,dockTalking} = flight;
    const profile = roomProfile(loc,room);
    $('play').textContent = playing ? 'Stop' : 'Play ' + rooms[room].toLowerCase();
    $('talk').setAttribute('aria-pressed',dockTalking);
    for(const b of $('ports').children) b.setAttribute('aria-pressed',b.dataset.id === loc.id);
    for(const b of $('rooms').children) {
        b.setAttribute('aria-pressed',b.dataset.id === room);
        const service = {equipment:'outfitting',guild:'bar'}[b.dataset.id] ?? b.dataset.id;
        b.disabled = !['den','concourse'].includes(service) && !loc.services[service];
    }
    $('details').replaceChildren();
    for(const id of new Set([...profile.local,...profile.distant,...profile.sync??[]])) {
        const moving = ['tug','boots','jet'].includes(id);
        const b = button('details',id,()=>audio.ambience.rooms.cue(id,moving ? -.8 : 0,moving ? .8 : 0));
        b.disabled = !playing || dockTalking || !audio.ambience?.rooms.current?.clips.has(id);
    }
    const current = audio.ambience?.rooms.current;
    const state = !playing ? 'Stopped' : !audio.effectsVolume ? 'Muted' : current?.loop ? 'Playing' : 'Loading';
    $('status').textContent = [state,loc.name,rooms[room],profile.bed].join(' · ');
}
function tick() {
    if (playing && audio.enabled) audio.ambience.update(.05,'station',flight);
}
async function start() {
    const token = ++request;
    playing = true;
    audio.setVolumes(0,Number($('volume').value)/100);
    render();
    await audio.enable();
    if (token !== request) return;
    if (!audio.enabled) { stop(); $('status').textContent = 'Audio is unavailable in this browser.'; return; }
    tick();
    timer ??= setInterval(tick,50);
    const current = audio.ambience.rooms.current;
    await current?.ready;
    if (token !== request) return;
    render();
    if (current && !current.loop) $('status').textContent = 'Recording unavailable. Playing the fallback ambience.';
}
function stop() {
    request++;
    playing = false;
    clearInterval(timer); timer = undefined;
    audio.setVolumes(0,0);
    audio.ambience?.rooms.leave();
    render();
}
for (const [id,label] of Object.entries(rooms)) {
    button('rooms',label,()=>{flight.dockRoom=id;start();}).dataset.id=id;
}
for (const id of ports) {
    const location = LOCATIONS[id];
    const b = button('ports',location.name,()=>{
        flight.dockLocation=location;
        render();
        if ($('rooms').querySelector('[aria-pressed=true]').disabled) flight.dockRoom='concourse';
        start();
    });
    b.dataset.id=id;
    const sub = document.createElement('small');
    sub.textContent = roomProfile(location,'concourse').style;
    b.append(sub);
}
$('play').onclick = () => playing ? stop() : start();
$('talk').onclick = () => { flight.dockTalking = !flight.dockTalking; tick(); render(); };
$('volume').oninput = () => { if (playing) {audio.setVolumes(0,Number($('volume').value)/100);tick();render();} };
$('volume').onchange = () => {if (playing) start();};
window.addEventListener('pagehide',stop);
render();
