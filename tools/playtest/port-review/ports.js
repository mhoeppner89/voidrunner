import * as T from 'three';
import {LOCATIONS, SHIPS, DOCK_LOCATION_IDS} from '../../../src/game/data.js';
import {ConcourseShip} from '../../../src/game/concourseShip.js';
import {createSpaceEnvironment, SPACE_EXPOSURE} from '../../../src/game/spaceLighting.js';
import {PlanetTransit} from '../../../src/game/planetTransit.js';
import {SHIP_COLLIDERS, PLAYER_CONTACT_SCALE} from '../../../src/game/shipCollision.js';
import {playerShipVariant} from '../../../src/game/voxelModels.js';

const params=new URLSearchParams(location.search);
const host=document.querySelector('main');
const ship=params.get('ship') || 'wayfarer';
const view=new ConcourseShip();
view.paused=true;
view.attach(host,null);
const ports=window.ports={view,show,seek};
const timeline=document.querySelector('input'),status=document.querySelector('output');
const run=document.querySelector('#run'),modes=document.querySelectorAll('[data-phase]');
const ids=[...new Set(['helix','azure','rook','vesper','cairn','siltbank-colony','blackglass',
    'crownlight-city','nacre','boreal-boreal','haven','march-crosswind-exchange','rivet-yard',...DOCK_LOCATION_IDS])];
// Model coordinates before the system yaw. The far side of the hull
// has different work from the public bay, especially at Rook.
const yards={
    helix:[[2.5,-11.2,52],[10.9,-14.5,37.8],0],
    rook:[[76.4,-27.9,1.58],[72.534,-28.245,0],51],
    cairn:[[14,-12,92],[0,-22,50],46],
    haven:[[29.22,-15.8,34.232],[18.667,-20.009,40],40],
    'march-crosswind-exchange':[[-52.8,12.28,-22.466],[-61.33,9.43,-22.67],40],
    'rivet-yard':[[41.52,.786,55.477],[34.365,-1.855,60.372],40],
};
const look=new T.Vector3(),eye=new T.Vector3();
let playing=false,at=0,duration=0,frame,last,width,height;
function play(on){
    playing=on;
    cancelAnimationFrame(frame);
    run.textContent=on?'Pause':at>=1?'Replay':'Play';
    if(!on)return;
    if(at>=1)seek(0);
    last=performance.now();
    frame=requestAnimationFrame(tick);
}
function tick(now){
    if(width!==innerWidth||height!==innerHeight)resize();
    seek(Math.min(1,at+Math.min(80,now-last)/duration));
    last=now;
    if(at<1)frame=requestAnimationFrame(tick);
    else play(false);
}
function resize(){
    if(!ports.phase||!view.transit)return;
    width=innerWidth;
    height=innerHeight;
    const portrait=width<height;
    document.body.classList.toggle('portrait',portrait);
    document.body.style.setProperty('--frame',Math.round(innerWidth*9/16)+'px');
    // WebKit can retain the old landscape dimensions for fixed elements.
    host.style.width=innerWidth+'px';
    host.style.height=(portrait?Math.round(innerWidth*9/16):innerHeight)+'px';
    if(!portrait)view.resize();
    else{
        // The game pauses portrait films. Fit the full frame in the reviewer.
        const w=innerWidth,h=Math.round(w*9/16);
        view.resizeOutput(w,h,1);
        view.sceneViewport.set(0,0,w,h);
        view.transit.resize(w/h);
    }
    seek(at);
}
async function show(id,phase='entry'){
    play(false);
    ports.ready=false;
    status.hidden=false;
    const loc=LOCATIONS[id];
    view.transit?.release();
    view.transit=undefined;
    view.pivot.visible=true;
    await view.configure(ship,SHIPS[ship].variant,{worldSeed:718},id);
    const env=view.exteriorEnvironment=createSpaceEnvironment(loc.systemId,view.exteriorEnvironment);
    const station=loc.kind==='station',direction=phase==='exit'?'exit':'entry';
    let shot;
    if(station){
        await view.prepareStation(id,718);
        shot=view.stationView;
        const size=view.modelBounds.getSize(new T.Vector3());
        const extents=SHIP_COLLIDERS[playerShipVariant(ship)].extent.map(n=>n*PLAYER_CONTACT_SCALE);
        shot.configure(view.pivot,env,id,direction,{extents,height:extents[1],hullLength:Math.max(size.x,size.y,size.z),hullHeight:size.y});
    }else{
        shot=view.atmosphereView??=new PlanetTransit(view.pivot,env,id,direction);
        shot.configure(view.pivot,env,id,direction);
    }
    const available={entry:true,exit:true,launch:!!shot.activity?.launch,yard:!!yards[id]};
    if(!available[phase])phase='entry';
    for(const mode of modes){
        mode.hidden=!available[mode.dataset.phase];
        mode.setAttribute('aria-pressed',mode.dataset.phase===phase);
    }
    document.querySelector('#place').textContent=loc.name;
    view.transit=shot;
    view.renderer.shadowMap.enabled=false;
    view.finish.uniforms.uExposure.value=SPACE_EXPOSURE;
    ports.id=id;
    ports.phase=phase;
    duration=phase==='launch'?(shot.activity.launch.run+5.5)*2000:phase==='yard'?18000:shot.duration;
    at=params.has('paused')?.17:0;
    resize();
    view.canvas.style.visibility='visible';
    status.hidden=true;
    ports.ready=true;
    play(!params.has('paused'));
}
function seek(t){
    const shot=view.transit,phase=ports.phase;
    const inspection=phase==='launch'||phase==='yard';
    if(inspection)shot.stationTime=t*duration/1000+(phase==='yard'?yards[ports.id][2]:0);
    const pose=shot.update(inspection?0:t);
    view.applyPose(pose);
    view.pivot.visible=!inspection;
    if(inspection){
        // Fixed inspection cameras, available only in the review tool.
        if(phase==='launch'){
            const {base,car,s}=shot.activity.launch;
            look.copy(car.position);look.y+=.58*s;
            eye.set(-2.2*s,1.9*s,8.4*s).add(look);
            base.localToWorld(look);base.localToWorld(eye);
        }else{
            const [camera,target]=yards[ports.id];
            shot.model.localToWorld(look.fromArray(target));
            shot.model.localToWorld(eye.fromArray(camera));
        }
        shot.camera.position.copy(eye);
        shot.camera.lookAt(look);
        shot.camera.updateMatrixWorld();
        shot.background.uniforms.uSky.value.setFromMatrix4(shot.camera.matrixWorld).premultiply(shot.skyFrame);
    }
    view.finish.uniforms.uFade.value=1;
    view.render();
    at=t;
    timeline.value=Math.round(t*1000);
}
function navigate(id,phase){
    if(!ports.ready)return;
    show(id,phase).catch(failed);
}
function failed(error){status.hidden=false;status.textContent=error.message;console.error(error);}
function step(delta){navigate(ids[(ids.indexOf(ports.id)+delta+ids.length)%ids.length],ports.phase);}
document.querySelector('#prev').onclick=()=>step(-1);
document.querySelector('#next').onclick=()=>step(1);
for(const button of modes)button.onclick=()=>navigate(ports.id,button.dataset.phase);
timeline.oninput=()=>{seek(+timeline.value/1000);play(false);};
run.onclick=()=>play(!playing);
addEventListener('keydown',e=>{
    if(!ports.ready||e.target===timeline)return;
    if(e.key==='ArrowRight')step(1);
    if(e.key==='ArrowLeft')step(-1);
    if(e.code==='Space'){e.preventDefault();play(!playing);}
});
const fit=()=>{if(ports.ready)requestAnimationFrame(resize);};
addEventListener('resize',fit);
window.visualViewport?.addEventListener('resize',fit);
addEventListener('orientationchange',fit);
await show(params.get('id')||'helix',params.get('phase')||'entry').catch(failed);
