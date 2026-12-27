// Display the production cockpit in a disposable Arena session. The orbit
// sequence drives presentation only. Fly opens a fresh, normal 1v1 match.
import {createOutfittingState,projectLegacyEquipment} from '../../../src/game/outfitting.js';
import {SHIPS} from '../../../src/game/data.js';
import {PAINT_PALETTES,PAINT_PATTERNS,pilotPaintDesign} from '../../../src/game/paintDesign.js';

const frame=document.querySelector('iframe'),status=document.querySelector('output');
const buttons=[...document.querySelectorAll('[data-id]')];
const fly=document.querySelector('#fly'),hide=document.querySelector('#hide');
const query=new URLSearchParams(location.search);
let design=buttons.find(b=>b.dataset.id===query.get('design'))?.dataset.id??'opus';
const ids=['wayfarer','scrapper','speedster','talon','iris','demon','mule','prospector',
    'legionary','andromeda','torsas','vanguard','lancer','atlas','blade','astra'];
const ship=document.querySelector('#ship'),dialog=document.querySelector('dialog');
const previous=document.querySelector('#prev'),next=document.querySelector('#next');
const fleet=document.querySelector('#fleet');
let selected=ids.includes(query.get('hull'))?query.get('hull'):ids[0];
let busy,integrity,shown;
if(selected!=='wayfarer'&&design!=='paint')design='opus';
for(const id of ids){
    const button=document.createElement('button');
    button.dataset.hull=id;
    const {name,className}=SHIPS[id];
    button.innerHTML='<img alt="" src="../../../art/dock/hulls/'+id+'.webp"><span>'+name+'</span><small>'+className+'</small>';
    button.onclick=()=>{dialog.close();choose(id);};
    fleet.append(button);
}
ship.onclick=()=>{dialog.showModal();fleet.querySelector('[aria-pressed=true]').focus();};
dialog.querySelector('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
const cycle=step=>choose(ids[(ids.indexOf(selected)+step+ids.length)%ids.length]);
previous.onclick=()=>cycle(-1);
next.onclick=()=>cycle(1);

// Keep the comparison finish across ships and the disposable 1v1. Never
// commission a paint job or change the player's saved multiplayer choice.
const paintButton=document.querySelector('#livery'),finishes=document.querySelector('#finishes');
const palettes=document.querySelector('#palettes'),patterns=document.querySelector('#patterns');
const swatches=[...document.querySelectorAll('#swatches input')];
const preset=PAINT_PALETTES.find(p=>p.name.toLowerCase()===query.get('paint'));
const custom=query.get('colors');
let palette=preset?.name??'Factory',colors=[...(preset??PAINT_PALETTES[0]).colors];
if(query.get('paint')==='custom'&&/^[\da-f]{6}(-[\da-f]{6}){2}$/i.test(custom)){
    palette='Custom';colors=custom.split('-').map(hex=>'#'+hex);
}
let pattern=PAINT_PATTERNS.find(p=>p.id===query.get('pattern'))?.id??'panels';
function sample(el,inks){
    el.classList.toggle('factory',!inks);
    if(inks)for(const [i,key] of ['--a','--b','--c'].entries())el.style.setProperty(key,inks[i]);
}
function previewPaint(player){
    player.shipPaints={[selected]:palette==='Factory'?'original':{pattern,colors:[...colors]}};
}
function openPaint(open){
    finishes.hidden=!open;
    paintButton.setAttribute('aria-expanded',String(open));
}
function showPaint(){
    paintButton.hidden=design!=='opus';
    if(paintButton.hidden)openPaint(false);
    const stock=pilotPaintDesign('original',selected);
    // Comparing against the factory hull must retain the last custom layout.
    if(palette==='Factory')colors=[...(stock??PAINT_PALETTES[0]).colors];
    sample(palettes.firstElementChild.firstElementChild,stock?.colors);
    // Reuse the game's baked multiplayer portrait sheet for preset colours.
    // Only the active ship needs its sheet, with no second 3D renderer.
    const icon=ship.querySelector('img');
    const col=PAINT_PALETTES.findIndex(p=>p.name===palette);
    const painted=!paintButton.hidden&&col>=0;
    const path='../../../art/dock/'+(painted?'paint/':'hulls/')+selected+'.webp';
    if(icon.getAttribute('src')!==path)icon.src=path;
    icon.classList.toggle('painted',painted);
    icon.style.setProperty('--col',-20*col+'%');
    icon.style.setProperty('--row',-25*PAINT_PATTERNS.findIndex(p=>p.id===pattern)+'%');
    sample(paintButton.firstElementChild,palette==='Factory'?stock?.colors:colors);
    paintButton.title=palette+' · Preview ship paint';
    for(const b of palettes.children)b.setAttribute('aria-pressed',String(palette===b.dataset.palette));
    for(const b of patterns.querySelectorAll('button')){
        b.setAttribute('aria-pressed',String(palette!=='Factory'&&pattern===b.dataset.pattern));
    }
    swatches.forEach((s,i)=>{
        if(s.value!==colors[i])s.value=colors[i];
        s.style.setProperty('--ink',colors[i]);
    });
}
for(const p of [{name:'Factory'},...PAINT_PALETTES]){
    const b=document.createElement('button'),chip=document.createElement('i');
    b.dataset.palette=p.name;
    chip.className='sample';sample(chip,p.colors);b.append(chip,p.name);
    b.onclick=()=>{
        palette=p.name;
        if(p.colors)colors=[...p.colors];
        previewPaint(runtime.save.player);refresh();
    };
    palettes.append(b);
}
for(const {id,name} of PAINT_PATTERNS){
    const b=document.createElement('button');
    b.dataset.pattern=id;b.title=name;
    b.textContent={panels:'Panels',stripes:'Stripes',blocks:'Blocks',asymmetric:'Split'}[id];
    b.onclick=()=>{
        pattern=id;
        if(palette==='Factory')palette=PAINT_PALETTES.find(p=>p.colors.every((c,i)=>c===colors[i]))?.name??'Custom';
        previewPaint(runtime.save.player);refresh();
    };
    patterns.insertBefore(b,patterns.lastElementChild);
}
swatches.forEach((s,i)=>{
    s.oninput=()=>{
        if(palette==='Factory')pattern=pilotPaintDesign('original',selected)?.pattern??pattern;
        palette='Custom';colors[i]=s.value;previewPaint(runtime.save.player);showPaint();
    };
    s.onchange=refresh;
});
paintButton.onclick=()=>openPaint(finishes.hidden);
document.addEventListener('pointerdown',e=>{
    if(!finishes.contains(e.target)&&!paintButton.contains(e.target))openPaint(false);
});
window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!finishes.hidden){openPaint(false);paintButton.focus();return;}
    if(playing||dialog.open||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();cycle(e.key==='ArrowRight'?1:-1);}
});
function refresh(){
    showPaint();
    document.title=SHIPS[selected].name+' · Flight decks';
    ship.querySelector('span').textContent=SHIPS[selected].name;
    for(const b of fleet.children)b.setAttribute('aria-pressed',String(b.dataset.hull===selected));
    for(const b of buttons){
        b.hidden=selected!=='wayfarer'&&!['paint','opus'].includes(b.dataset.id);
        b.setAttribute('aria-pressed',String(b.dataset.id===design));
    }
    const url=new URL(location.href);
    url.searchParams.set('hull',selected);url.searchParams.set('design',design);
    for(const key of ['paint','pattern','colors'])url.searchParams.delete(key);
    if(palette!=='Factory'){
        url.searchParams.set('paint',palette.toLowerCase());
        url.searchParams.set('pattern',pattern);
        if(palette==='Custom')url.searchParams.set('colors',colors.map(c=>c.slice(1)).join('-'));
    }
    history.replaceState(null,'',url);
}
async function configure(r){
    const player=r.save.player;
    if(player.shipId!==selected){
        // Keep the previous view intact until the visible nose is ready.
        // The real ship asset arrives separately from the interior module.
        const variant=selected==='demon'?'demon':selected==='wayfarer'?'kestrel':null;
        if(variant&&design!=='paint'){
            r.renderer.ensureGlbShipModel(variant);
            await r.renderer.glbShipLoading.get(variant);
        }
        // Use the simulator's temporary pilot only. Equip the actual ship
        // with its factory fit, load its magazines and reset the HUD.
        player.shipId=selected;
        player.ownedShips=[selected];
        player.outfitting=createOutfittingState([selected]);
        player.equipment=projectLegacyEquipment(player);
        r._statsDirty=true;
        r.initializeCommissionedShipState(r.playerStats());
        r.resetArenaWeaponState();
        r.ensureRuntimeFireGroups();
        r.syncWeaponProjection();
        r.ui.setCockpitShip(selected);
        r.ui.updateHud(r.buildHudModel());
    }
    previewPaint(player);
    integrity=r.playerStats().hull;
    shown=-1;
    await r.renderer.prepareInterior(r.ui.cockpitArtwork,player.shipPaints[selected]);
}
async function choose(id){
    if(busy||id===selected)return;
    selected=id;
    if(design!=='paint')design='opus';
    if(playing){await launch();return;}
    disable(true);
    try{
        await configure(runtime);
        await select(design);
    }catch(error){console.error(error);notice('Could not load '+SHIPS[id].name+'. Choose another ship.');}
    finally{disable(false);}
}
const freeze=document.querySelector('#freeze'),check=document.querySelector('#check');
const damage=document.querySelector('#damage'),hull=[100,65,40,20,7];
let stage=hull[Number(query.get('damage'))]?Number(query.get('damage')):0;
damage.textContent='Hull '+hull[stage]+'%';
let checking=query.has('systems'),resetCheck=true;
check.setAttribute('aria-pressed',String(checking));
let frozen=false;
let playing=query.has('fly'),runtime,tour,version=0;
function disable(on){
    busy=on;
    if(on)openPaint(false);
    for(const b of [...buttons,ship,previous,next,fly,freeze,check,damage,paintButton])b.disabled=on;
}
function notice(text){ status.hidden=!text;status.textContent=text; }
async function select(id){
    const deck=runtime.renderer.interior;
    try{
        if(id==='paint')await runtime.ui.cockpitArtwork.ensurePainting();
        await deck.select(id,selected);
        if(deck.pending!==id)return;
        design=id;
        damage.hidden=check.hidden=playing||id!=='opus';
        refresh();
        notice('');
        if(playing)frame.focus();
    }catch(error){console.error(error);notice('Could not load '+id+'. Choose another cockpit.');}
}
function orbit(r){
    const win=frame.contentWindow;
    win.cancelAnimationFrame(r.frameId);
    r.audio.setVolumes(0,0);
    r.deploymentRemaining=r.deploymentDropUntil=0;
    r.ui.root.querySelector('.flight-guide')?.remove();
    r.arenaStage=undefined;
    const player=r.save.player;
    player.currentTargetId=undefined;
    player.navTargetId='azure';
    const attitude=r.renderer.camera.quaternion.clone();
    const rot=r.renderer.camera.rotation.clone();
    const start=performance.now();
    let last=start,elapsed=0,checkStart=0,wasChecking=false;
    function sample(now){
        const dt=Math.max(.001,Math.min(.06,(now-last)/1000));
        last=now;
        if(!frozen)elapsed+=dt;
        const t=elapsed;
        const yaw=Math.sin(t*.51),pitch=Math.sin(t*.76),roll=Math.cos(t*.56);
        const next=design==='opus'?stage:0;
        if(next!==shown){
            player.hull=integrity*hull[next]/100;
            if(next>shown)r.ui.cockpitArtwork.damageHit(next%2?-1:1,0,-1,.16);
            shown=next;
        }
        player.throttle=.48+.45*Math.sin(t*.62);
        player.velocity[2]=-50*player.throttle;
        player.angularVelocity[0]=pitch*.35;
        player.angularVelocity[1]=yaw*.54;
        player.angularVelocity[2]=roll*.48;
        player.position[0]=257000;player.position[1]=-41500;player.position[2]=-87200+700*Math.cos(t*.09);
        attitude.setFromEuler(rot.set(-.015+.09*Math.cos(t*.76),.16-.14*roll,.16*Math.sin(.56*t),'YXZ')).toArray(player.rotation);
        r.resetPlayerInterpolation();
        if(!frozen)r.save.world.time+=dt;
        // The orbit has no simulation steps. Exercise the same instruments
        // with a repeatable sequence before opening a fresh live match.
        const active=checking&&design==='opus';
        let fire=false;
        if(active||wasChecking){
            if(resetCheck||!wasChecking){checkStart=t;resetCheck=false;}
            const phase=active?(t-checkStart)%12:0;
            r.ui.cockpitArtwork.setHardware(phase>=8&&phase<10?'locked':'off',phase<1||phase>=4,true,true);
            r.autopilot=phase>=2&&phase<4;
            r.afterburning=phase>=4&&phase<6;
            r.rackProgress=phase>=6&&phase<9?1:0;
            fire=phase>=7&&phase<10&&(phase%1)<.45;
            if(fire)r.lastPlayerGunAt=r.save.world.time;
            wasChecking=active;
        }
        r.ui.updateCockpitKit(frozen?0:dt,{yaw,pitch,fire});
        if(!frozen)r.renderer.updateWorld(dt);
        r.syncRender(frozen?0:dt,now);
        tour=requestAnimationFrame(sample);
    }
    sample(start);
}
async function launch(){
    const token=++version;
    cancelAnimationFrame(tour);disable(true);
    refresh();
    notice('Preparing '+SHIPS[selected].name+'…');
    freeze.hidden=playing;damage.hidden=check.hidden=playing||design!=='opus';
    fly.textContent=playing?'‹ Orbit':'Fly 1v1 ›';
    frame.style.pointerEvents=playing?'auto':'none';
    const loaded=new Promise(resolve=>frame.onload=resolve);
    frame.src='../../../game.html?startup-probe=1';
    await loaded;
    const win=frame.contentWindow;
    try{
        // The German language pack can finish after the iframe load event.
        const deadline=performance.now()+30000;
        while(!win.__VOID_PRIVATEER__?.startArena){
            if(performance.now()>deadline)throw Error('Game did not start');
            await new Promise(done=>setTimeout(done,30));
        }
        const api=win.__VOID_PRIVATEER__;
        await api.startArena('open',playing?'1v1':'free-flight','novice');
        runtime=api.getRuntime();
        const limit=performance.now()+45000;
        while(!runtime.renderer.interior?.current||!runtime.flightPrepared||!runtime.ui.cockpitArtwork.layout){
            if(performance.now()>limit)throw Error('Timed out preparing the cockpit');
            if(token!==version)return;
            await new Promise(done=>setTimeout(done,40));
        }
        await configure(runtime);
        if(!playing)orbit(runtime);
        await select(design);
        disable(false);
    }catch(error){console.error(error);notice('Flight unavailable. Reload to try again.');}
}
document.querySelector('nav').onpointerdown=e=>{if(e.pointerType==='mouse'&&e.target.closest('button'))e.preventDefault();};
for(const button of buttons)button.onclick=()=>select(button.dataset.id);
damage.onclick=()=>{
    stage=(stage+1)%hull.length;
    damage.textContent='Hull '+hull[stage]+'%';
};
check.onclick=()=>{
    checking=!checking;resetCheck=true;
    check.setAttribute('aria-pressed',String(checking));
    if(frozen)freeze.onclick();
};
freeze.onclick=()=>{frozen=!frozen;freeze.setAttribute('aria-pressed',String(frozen));freeze.textContent=frozen?'Resume':'Hold';};
fly.onclick=()=>{if(frozen)freeze.onclick();playing=!playing;launch();};
hide.onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(frame.requestFullscreen)await frame.requestFullscreen();
    else document.body.classList.toggle('expanded');
};
launch();
