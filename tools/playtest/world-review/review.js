import {Vector3} from 'three';
import {cyclones,winds} from '../../../src/game/planetWeather.js';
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
// A fixed bearing keeps the same settlement in sight through the descent.
const nightViews={
    azure:1.8655,'meridian-prime':1.717,
    'crownlight:crownlight':[.96,-.175,.219],
    'siltbank:siltbank':[.32,-.14],'serein:serein':[-.064,.296],
    'boreal:boreal':[-.25,.287],'thalassa:rimewall':[.43,.25],
};
const rate=$('rate'),flash=$('flash'),weatherSeconds=180;
const weatherView=()=>view.value==='weather'||view.value==='sunset';
function weatherCamera(center,sun,radius){
    if(view.value==='sunset'){
        const axis=new Vector3().crossVectors(sun,up).normalize();
        // Look along the dusk line, with the sunlit hemisphere on the right.
        const bearing=host.id==='azure'?150:-30;
        axis.applyAxisAngle(sun,bearing*Math.PI/180);
        const angle=1.54;
        const radial=sun.clone().multiplyScalar(Math.cos(angle)).addScaledVector(axis,Math.sin(angle));
        const tangent=new Vector3().crossVectors(axis,sun).normalize();
        point.copy(center).addScaledVector(radial,1.31*radius);
        aim.copy(center).addScaledVector(tangent,radius*1.03);
        r.camera.up.copy(radial);
        return;
    }
    const jet=r.worldSurfaceMaterials.get(host.id).map?.userData.jet;
    let [u,v]=cyclones[host.id]??[.25,.5];
    if(jet){u=jet.lon/360;v=.5+jet.lat/180;}
    const lat=(v-.5)*Math.PI,lon=u*2*Math.PI;
    const radial=new Vector3(-Math.cos(lon)*Math.cos(lat),Math.sin(lat),Math.sin(lon)*Math.cos(lat));
    if(jet&&radial.dot(sun)<0){radial.x*=-1;radial.z*=-1;}
    if(!jet&&!cyclones[host.id])radial.copy(sun).applyAxisAngle(up,.85);
    point.copy(center).addScaledVector(radial,radius*(jet?1.98:host.id==='crownlight:crownlight'?1.48:1.75));
    aim.copy(center);r.camera.up.copy(up);
}
function draw(){
    const t=Number(time.value)/1000, radius=host.radius*(host.id==='blackglass'?.82:1);
    const center=new Vector3(...host.position),sun=new Vector3(...sunPositionForSystem(host.systemId)).normalize();
    if(!sun.lengthSq())sun.set(.34,.22,-.28).normalize();
    const camera=r.camera;
    const weather=weatherView();
    if(weather){
        weatherCamera(center,sun,radius);
        $('readout').value=(t*weatherSeconds).toFixed(2)+' s';
    }else if(ring&&view.value!=='orbit'){
        const normal=field?up:new Vector3(0,0,1).applyQuaternion(r.azureRingSurface.quaternion);
        const radial=new Vector3(1,0,0),along=radial.clone().cross(normal);
        const height=view.value==='cross'?320*(1-2*t)+4100*(1-2*t)**3:125+1150*(1-t)**2;
        const distance=field?.orbitRadius??radius*2.15;
        point.copy(center).addScaledVector(radial,distance).addScaledVector(normal,height).addScaledVector(along,(t-.5)*2700);
        aim.copy(point).addScaledVector(radial,-7200).addScaledVector(along,view.value==='cross'?4100:12000).addScaledVector(normal,-1.7*height);
        camera.up.copy(normal);
        $('readout').value=Math.round(height)+' km from plane';
    }else{
        const orbit=view.value==='orbit', twilight=view.value==='dusk', night=view.value==='mines'||view.value==='night';
        const bearing=night&&nightViews[host.id];
        const axis=new Vector3().crossVectors(sun,up).normalize();
        const angle=night?(typeof bearing==='number'?bearing:1.99375):orbit?(t-.5)*4.8+.65:twilight?.88+t*1.35:-.27+1.54*t;
        const radial=sun.clone().multiplyScalar(Math.cos(angle)).addScaledVector(axis,Math.sin(angle));
        if(orbit&&ring)radial.y+=.31;
        const polar=bearing?.length===2;
        if(polar){
            const [x,z]=bearing;
            radial.set(x,Math.sqrt(1-x*x-z*z),z);
        }else if(bearing?.length===3)radial.fromArray(bearing);
        radial.normalize();
        const clearance=Array.isArray(bearing)?.305*radius:host.dockRadius-radius+50;
        const distance=night?1+clearance*14**(1-t)/radius:orbit?(ring?5.4:2.88):1.23;
        point.copy(center).addScaledVector(radial,radius*distance);
        aim.copy(center);camera.up.copy(up);
        if(polar)camera.up.set(0,0,-1);
        if(!orbit&&!night){
            const tangent=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(sun,-Math.sin(angle));
            aim.addScaledVector(tangent,radius*.98);
            camera.up.copy(radial);
        }
        $('readout').value=(SYSTEMS[host.systemId]?.name??host.systemId)+' · '+Math.round((distance-1)*radius)+' km';
    }
    camera.position.copy(point);camera.lookAt(aim);camera.updateMatrixWorld(true);
    r.skyRoot.position.copy(point);r.updateDistantInstanceVisibility();
    r.skyTime=t*(weather?weatherSeconds:16);r.render();
}
function pause(){
    cancelAnimationFrame(playing);playing=undefined;previous=0;play.textContent='Play';
}
function tick(now){
    if(previous){
        progress+=Math.min(now-previous,100)*(weatherView()?Number(rate.value)/weatherSeconds:1/16);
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
    const weather=weatherView();
    rate.hidden=!weather;flash.hidden=view.value!=='weather'||host.id!=='crownlight:crownlight'||r.motionPreference?.matches;
    pause();time.value=weather?0:['mines','night'].includes(view.value)?1000:view.value==='cross'?310:500;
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
    if(!ring&&nightViews[host.id])paths.push(['night','Night approach']);
    if(!ring&&(winds[host.id]||/giant$/.test(host.bodyKind)))paths.push(['weather','Weather']);
    if(!ring&&winds[host.id])paths.push(['sunset','Sunset']);
    if(host.id==='vesper')paths.push(['mines','Night approach']);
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
    flash.onclick=()=>{pause();time.value=4.09*1000/weatherSeconds;draw();};
    play.onclick=()=>{
        if(playing)return pause();
        if(Number(time.value)>=1000)time.value=0;
        progress=Number(time.value);play.textContent='Pause';playing=requestAnimationFrame(tick);
    };
    window.onresize=()=>requestAnimationFrame(()=>{if(ready)draw();});
    document.onvisibilitychange=()=>{if(document.hidden)pause();};
}catch(error){fail(error);}
