import {locations} from './locations.js';
const $=id=>document.getElementById(id);
const frame=document.querySelector('iframe');
let flight, camera, selected, animation, elapsed=0, previous=0;
function choices(select,entries) {
    select.replaceChildren(...entries.map(([value,label])=>new Option(label,value)));
}
function compare(){
    $('pair').replaceChildren(...(selected.comparison??[['before','Before'],['after','After']]).filter(([,,captures])=>!captures||captures.includes($('capture').value)).map(([tag,label])=>{
        const figure=document.createElement('figure'),caption=document.createElement('figcaption');
        const image=new Image();image.alt=selected.name+' '+tag+', '+$('capture').selectedOptions[0].text;
        image.onerror=()=>{image.replaceWith('Capture unavailable in this checkout');};
        image.src='/output/'+(selected.captureDirectory??selected.site)+'/'+tag+'/'+$('capture').value+'.png';
        caption.textContent=label;figure.append(caption,image);return figure;
    }));
}
function stop(){cancelAnimationFrame(animation);previous=0;$('pause').disabled=true;}
function pathDuration(){return (selected.pathSeconds??selected.timedPaths)?.[$('preset').value]??12;}
function pose(from,to,f=0,seconds=0){
    if(selected.gateRoutes)camera(from,to,f,seconds,$('route').value,Number($('warpSpeed').value));
    else camera(from,to,f,seconds);
}
function draw(now){
    const dt=previous?Math.min(.06,(now-previous)/1000)*Number($('speed').value):0;previous=now;elapsed+=dt;
    const [from,to]=selected.paths[$('preset').value],fraction=Math.min(1,elapsed/pathDuration());
    if(selected.simulationPaths?.includes($('preset').value)){
        for(let i=0;i<Math.floor(elapsed*60)-Math.floor((elapsed-dt)*60);i++)flight.updateSimulation(1/60,{});
    }else flight.renderer.updateWorld(dt);
    pose(from,to,(selected.pathSeconds??selected.timedPaths)?.[$('preset').value]?fraction:fraction*fraction*(3-2*fraction),elapsed);
    if(fraction<1)animation=requestAnimationFrame(draw);else stop();
}
async function select(){
    stop();selected=locations[$('location').value];
    $('transit').hidden=!selected.gateRoutes;
    if(selected.gateRoutes){
        choices($('route'),selected.gateRoutes);
        $('phases').replaceChildren(...selected.drivePhases.map(label=>{
            const button=document.createElement('button');button.textContent=label;
            button.onclick=()=>play(label);return button;
        }));
    }
    choices($('preset'),Object.keys(selected.paths).map(key=>[key,key]));
    $('capture').parentElement.firstChild.textContent=selected.moments?'Freeze at ':'Compare captures ';
    choices($('capture'),Object.entries(selected.captures).map(([label,key])=>[key,label]));compare();
    if(!flight)return;
    flight.galaxyJump=null;flight.armedJumpPointId=null;flight.renderer.setArmedJumpPoint();
    flight.autopilot=false;flight.hyperdriveFx='none';flight.save.world.arrivalGateId=undefined;
    flight.clearTransientSpace();
    flight.setupArena({site:selected.site==='transit'?undefined:selected.site,environment:selected.environment??'open',scenario:selected.scenario??'1v2',testMode:'review'},false);
    flight.updateActiveInstance(true);
    camera=await selected.makeCamera(flight);$('play').disabled=false;
    reset();$('status').textContent='';
}
function reset(){stop();elapsed=0;pose(selected.paths[$('preset').value][0]);}
window.reviewMoment=(name,fraction)=>{
    const label=Object.keys(selected.paths).find(label=>selected.paths[label][0]===name);
    $('preset').value=label;$('capture').value=name;stop();elapsed=pathDuration()*(fraction??selected.moments[name]);
    pose(name,name,elapsed/pathDuration(),elapsed);
};
function play(label,speed){
    if(!camera)return;
    $('preset').value=label;
    if(speed){$('speed').value=speed;$('speed').oninput();}
    reset();$('play').click();
}
$('route').onchange=()=>camera&&reset();
$('reverse').onclick=()=>{
    $('route').value=selected.gateRoutes[$('route').selectedIndex][2];
    if(camera)reset();
};
$('normal').onclick=()=>play('Full gate passage',1);
$('slow').onclick=()=>play('Full gate passage',.25);
$('aft').onclick=()=>play('Rear view through the gate');
$('side').onclick=()=>play('Side view of the ring');
$('warpSpeed').oninput=()=>{
    $('warpRate').value=Number($('warpSpeed').value)+'×';
    if(camera&&selected.gateRoutes)pose(...selected.paths[$('preset').value],elapsed/pathDuration(),elapsed);
};
choices($('location'),locations.map((item,i)=>[i,item.name]));
const requestedSite=new URLSearchParams(window.location.search).get('site');
const requestedIndex=locations.findIndex(item=>item.site===requestedSite);
if(requestedIndex>=0)$('location').value=String(requestedIndex);
$('speed').oninput=()=>$('rate').value=Number($('speed').value)+'×';
$('location').onchange=select;$('capture').onchange=()=>selected.moments&&camera?window.reviewMoment($('capture').value):compare();$('preset').onchange=()=>camera&&reset();
$('pause').onclick=stop;$('play').onclick=()=>{stop();if(elapsed>=pathDuration())elapsed=0;$('pause').disabled=false;animation=requestAnimationFrame(draw);};
await select();
try{
    const deadline=performance.now()+120000;
    while(!frame.contentWindow.__VOID_PRIVATEER__?.startArena){
        if(performance.now()>deadline)throw Error('Flight startup timed out.');
        await new Promise(done=>setTimeout(done,100));
    }
    const api=frame.contentWindow.__VOID_PRIVATEER__;await api.startArena('open','free-flight');
    flight=api.getRuntime();frame.contentWindow.cancelAnimationFrame(flight.frameId);flight.audio.setVolumes(0,0);
    await select();
}catch(error){$('status').textContent=error.message;}
