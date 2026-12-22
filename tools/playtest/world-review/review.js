import {Vector3} from 'three';
import {LOCATIONS,sunPositionForSystem} from '../../../src/game/data.js';
import {SYSTEMS} from '../../../src/game/galaxy.js';

const $=id=>document.getElementById(id);
const world=$('world'),view=$('view'),time=$('time'),play=$('play');
const frame=document.querySelector('iframe');
const query=new URLSearchParams(location.search);
const sites=Object.values(LOCATIONS);
const worlds=sites.filter(l=>l.kind==='planet'&&!l.surfaceHostId||l.id==='blackglass');
const rings=sites.filter(l=>l.ringOuterRadius);
const byName=(a,b)=>a.name.localeCompare(b.name);
function group(label,options){
    const g=document.createElement('optgroup');g.label=label;
    for(const l of options)g.append(new Option(l.name,l.id));
    world.append(g);
}
group('Ring crossings',[...rings.sort(byName),{name:'Azure rings',id:'azure-rings'}]);
group('Worlds and moons',worlds.sort(byName));
world.value=query.get('site')??'braidwater:the-braids';
if(world.selectedIndex<0)world.selectedIndex=0;
let r,host,field,ring,playing,previous,progress,ready=false;
const up=new Vector3(0,1,0),point=new Vector3(),aim=new Vector3();
function draw(){
    const t=Number(time.value)/1000, radius=host.radius*(host.id==='blackglass'?.82:1);
    const center=new Vector3(...host.position),sun=new Vector3(...sunPositionForSystem(host.systemId)).normalize();
    if(!sun.lengthSq())sun.set(.34,.22,-.28).normalize();
    const camera=r.camera;
    if(ring&&view.value!=='orbit'){
        const normal=field?up:new Vector3(0,0,1).applyQuaternion(r.azureRingSurface.quaternion);
        const radial=new Vector3(1,0,0),along=radial.clone().cross(normal);
        const height=view.value==='cross'?320*(1-2*t)+4100*(1-2*t)**3:125+1150*(1-t)**2;
        const distance=field?.orbitRadius??radius*2.15;
        point.copy(center).addScaledVector(radial,distance).addScaledVector(normal,height).addScaledVector(along,(t-.5)*2700);
        aim.copy(point).addScaledVector(radial,-7200).addScaledVector(along,view.value==='cross'?4100:12000).addScaledVector(normal,-1.7*height);
        camera.up.copy(normal);
        $('readout').value=Math.round(height)+' km from plane';
    }else{
        const orbit=view.value==='orbit', twilight=view.value==='dusk';
        const axis=new Vector3().crossVectors(sun,up).normalize();
        const angle=orbit?(t-.5)*4.8+.65:twilight?.88+t*1.35:-.27+1.54*t;
        const radial=sun.clone().multiplyScalar(Math.cos(angle)).addScaledVector(axis,Math.sin(angle));
        if(orbit&&ring)radial.y+=.31;
        radial.normalize();
        const distance=orbit?(ring?5.4:2.88):1.23;
        point.copy(center).addScaledVector(radial,radius*distance);
        aim.copy(center);camera.up.copy(up);
        if(!orbit){
            const tangent=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(sun,-Math.sin(angle));
            aim.addScaledVector(tangent,radius*.98);
            camera.up.copy(radial);
        }
        $('readout').value=(SYSTEMS[host.systemId]?.name??host.systemId)+' · '+Math.round((distance-1)*radius)+' km';
    }
    camera.position.copy(point);camera.lookAt(aim);camera.updateMatrixWorld(true);
    r.skyRoot.position.copy(point);r.updateDistantInstanceVisibility();
    r.skyTime=t*16;r.render();
}
function pause(){
    cancelAnimationFrame(playing);playing=undefined;previous=0;play.textContent='Play';
}
function tick(now){
    if(previous){
        progress+=Math.min(now-previous,100)/16;
        time.value=progress;
    }
    previous=now;draw();
    if(Number(time.value)===1000)pause();else playing=requestAnimationFrame(tick);
}
function lock(loading){
    ready=!loading;
    for(const input of document.querySelectorAll('button,select,input'))input.disabled=loading;
    if(ready)$('status').textContent='';
}
function reset(){
    pause();time.value=view.value==='cross'?310:500;
    history.replaceState(null,'','?site='+world.value+'&view='+view.value);
    draw();
}
async function select(preset){
    pause();lock(true);$('status').textContent='Loading '+world.selectedOptions[0].text+'…';
    field=rings.find(l=>l.id===world.value);
    ring=Boolean(field)||world.value==='azure-rings';
    host=LOCATIONS[field?.parentId??(ring?'azure':world.value)];
    const paths=ring?[['cross','Ring crossing'],['skim','Skim the bands'],['orbit','Orbit']]:
        [['close','Low pass'],['orbit','Orbit'],['dusk','Day to night']];
    if(host.systemId==='unmoored')paths.pop();
    view.replaceChildren(...paths.map(([value,name])=>new Option(name,value)));
    if(paths.some(([value])=>value===preset))view.value=preset;
    if(r.systemId!==host.systemId)r.setSystem(host.systemId);
    r.setActiveInstance(field?.id);
    await Promise.all([r.chartedSurfacesReady,...(r.worldTextureLoads??[])]);
    reset();lock(false);
}
function fail(error){$('status').textContent=error.message;console.error(error);}
lock(true);
try{
    const win=frame.contentWindow,deadline=performance.now()+120000;
    while(!win.__VOID_PRIVATEER__?.startArena){
        if(performance.now()>deadline)throw Error('Flight startup timed out.');
        await new Promise(resolve=>setTimeout(resolve,80));
    }
    const api=win.__VOID_PRIVATEER__;
    await api.startArena('open','free-flight');
    const flight=api.getRuntime();
    win.cancelAnimationFrame(flight.frameId);flight.audio.setVolumes(0,0);flight.clearTransientSpace();
    r=flight.renderer;r.setCockpitVisible(false);
    const css=win.document.createElement('style');css.textContent='body * {visibility:hidden!important}';
    win.document.head.append(css);r.renderer.domElement.style.setProperty('visibility','visible','important');
    r.camera.fov=52;r.camera.updateProjectionMatrix();
    await select(query.get('view'));
    world.onchange=()=>select(view.value).catch(fail);
    for(const [id,delta] of [['prev',-1],['next',1]])$(id).onclick=()=>{
        world.selectedIndex=(world.selectedIndex+delta+world.length)%world.length;world.onchange();
    };
    view.onchange=reset;time.oninput=()=>{pause();draw();};
    play.onclick=()=>{
        if(playing)return pause();
        if(Number(time.value)>=1000)time.value=0;
        progress=Number(time.value);play.textContent='Pause';playing=requestAnimationFrame(tick);
    };
    window.onresize=()=>requestAnimationFrame(()=>{if(ready)draw();});
    document.onvisibilitychange=()=>{if(document.hidden)pause();};
}catch(error){fail(error);}
