import * as T from 'three';
import {createFlightRenderer} from '/src/game/flightDepth.js';
import {loadGlb} from '/src/game/glbLoader.js';
import {addStationOccupants} from '/src/game/stationOccupants.js';
import {STATION_DOCKS} from '/src/game/stationDocks.js';
import {LOCATIONS} from '/src/game/data.js';
import {careerPortId} from '/src/game/sectorLocations.js';
import {stationOccupantScale} from '/src/game/render.js';
import {disposeObject} from '/src/game/shipPreview.js';
const canvas=document.querySelector('canvas'),renderer=createFlightRenderer('default',{canvas,antialias:true,depth:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new T.Scene();scene.background=new T.Color(0x07111d);scene.add(new T.HemisphereLight(0x9aadc5,0x20212a,1.35));
const sun=new T.DirectionalLight(0xffe4c2,3.1);sun.position.set(-120,160,180);scene.add(sun);const rim=new T.DirectionalLight(0x6fa2d3,1);rim.position.set(100,25,-130);scene.add(rim);
const camera=new T.PerspectiveCamera(45,1,.08,1500),target=new T.Vector3();let yaw=.7,pitch=.3,distance=280,model,previous=false,ships=true,view='overview',generation=0,reference=false;
const reports=await fetch('./models.json').then(r=>r.json());
const detailViews={
 helix:[[0,13,0],[24,27,-10]],rook:[[0,25,-3],[38,-8,-22]],cairn:[[-20,2,-4],[4,12,-2]],argent:[[0,25,-54],[0,0,0]],
 'gatehouse-twelve':[[0,11,-15],[0,9,20]],blackglass:[[4,8,-14],[0,-4,15]],cinder:[[-10,28,-13],[24,-2,-12]],torchwell:[[0,5,-25],[21,0,-4]],
 nacre:[[0,9,0],[-38,-9,0]],shepherd:[[-10,32,-8],[10,32,-8]],haven:[[0,16,0],[0,-7,-25]],'league-yard':[[0,16,-57],[0,7,0]],cinderfall:[[0,23,0],[25,-8,-8]]
};
const params=new URLSearchParams(location.search),select=document.querySelector('#station');for(const id of Object.keys(STATION_DOCKS))select.add(new Option(LOCATIONS[careerPortId(id)].name,id));select.value=params.get('station')??'helix';if(['overview','concourse','terminal','habitat','engineering','underside','rear'].includes(params.get('view')))view=params.get('view');reference=params.get('reference')==='1';document.querySelector('#reference').hidden=!reference;document.querySelector('#artwork').setAttribute('aria-pressed',reference);
let urlTimer, lastUrlWrite=-Infinity;
function updateUrl(){
 // Keep share links current when a reviewer steps rapidly through views.
 // WebKit rate-limits history changes, so coalesce a burst into its last URL.
 if(urlTimer)return;
 const write=()=>{
  urlTimer=undefined;
  const next=`?${params}`;
  if(location.search!==next){history.replaceState(null,'',next);lastUrlWrite=performance.now();}
 };
 const delay=500-(performance.now()-lastUrlWrite);
 if(delay>0)urlTimer=setTimeout(write,delay);else write();
}
function orbit(){const range=distance/(['overview','underside','rear'].includes(view)?Math.min(1,camera.aspect):1);camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(range).add(target);camera.lookAt(target);camera.updateMatrixWorld();render();}
function setView(name,saveUrl=true){view=name;if(saveUrl){params.set('view',name);updateUrl();}camera.fov=name==='concourse'?65:45;camera.updateProjectionMatrix();const id=select.value,helix=id==='helix',s=100/STATION_DOCKS[id].radius;
 if(name==='overview'){target.set(0,0,0);distance=275;yaw=.7;pitch=.3;}
 else if(name==='underside'){target.set(0,-12,0);distance=245;yaw=.7;pitch=-.48;}
 else if(name==='rear'){target.set(0,0,0);distance=260;yaw=3.4;pitch=.15;}
 else if(name==='concourse'){const v=reports[id].views.concourse;const convert=a=>new T.Vector3(a[0],a[2],-a[1]).multiplyScalar(s);target.copy(convert(v.target));const offset=convert(v.position).sub(target);distance=offset.length();yaw=Math.atan2(offset.x,offset.z);pitch=Math.asin(offset.y/distance);}
 else if(name==='terminal'){const v=reports[id].views?.terminal??{point:[0,-11.7,62],distance:42,yaw:.32,pitch:.12};target.fromArray(v.point).multiplyScalar(s);distance=v.distance*s;yaw=v.yaw;pitch=v.pitch;}
 else if(name==='habitat'){target.fromArray(helix?[23.97,24.5,-8.39]:detailViews[id][0]).multiplyScalar(s);distance=(helix?34:90)*s;yaw=helix?2.2:-.65;pitch=helix?.60:.18;}
 else{target.fromArray(detailViews[id][1]).multiplyScalar(s);distance=(id==='argent'||id==='league-yard'?145:100)*s;yaw=2.2;pitch=.38;}
 orbit();document.querySelector('#view-select').value=name;for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===name);}
async function load(){const own=++generation;window.ready=false;document.querySelector('#status').textContent='Loading…';const id=select.value,isPrevious=previous;const hasBefore=await fetch(`./${id}-before.glb`,{method:'HEAD'}).then(r=>r.ok).catch(()=>false);const next=await loadGlb(isPrevious?`./${id}-before.glb`:`/assets/models/stations/${id}.glb?revision=0.8.2kn-silhouettes`);if(own!==generation){disposeObject(next);return;}
 if(!isPrevious)await addStationOccupants(next,id,undefined,hull=>stationOccupantScale(careerPortId(id),hull));
 if(own!==generation){disposeObject(next);return;}
 if(model){scene.remove(model);disposeObject(model);}model=next;scene.add(model);const dock=model.getObjectByName('station-docked-ships');if(dock)dock.visible=ships;
 const ref=document.querySelector('#reference-image');ref.src='/'+reports[id].concourse.reference;ref.alt=LOCATIONS[careerPortId(id)].name+' concourse artwork';document.querySelector('#reference-caption').textContent=reports[id].concourse.description;setView(view);render();let triangles=0,meshes=0;model.traverse(n=>{if(n.isMesh){meshes++;triangles+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3;}});document.querySelector('#status').textContent=`${isPrevious?'Previous · ':''}${Math.round(triangles).toLocaleString()} triangles · ${renderer.info.render.calls} draw calls`;document.querySelector('#before').disabled=!hasBefore;window.ready=true;}
select.onchange=()=>{previous=false;document.querySelector('#before').setAttribute('aria-pressed','false');params.set('station',select.value);updateUrl();void load();};document.querySelector('#view-select').onchange=e=>setView(e.target.value);document.querySelector('#before').onclick=()=>{previous=!previous;document.querySelector('#before').setAttribute('aria-pressed',previous);void load();};document.querySelector('#ships').onclick=()=>{ships=!ships;document.querySelector('#ships').setAttribute('aria-pressed',ships);const dock=model?.getObjectByName('station-docked-ships');if(dock)dock.visible=ships;render();};for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view);
document.querySelector('#artwork').onclick=()=>{reference=!reference;document.querySelector('#reference').hidden=!reference;document.querySelector('#artwork').setAttribute('aria-pressed',reference);params.set('reference',reference?'1':'0');updateUrl();resize();};
const pointers=new Map();let pinch;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);pinch=null;};canvas.onpointerup=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);pinch=null;};canvas.onpointermove=e=>{const old=pointers.get(e.pointerId);if(!old)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()],gap=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)distance=T.MathUtils.clamp(distance*pinch/gap,3,600);pinch=gap;}else{yaw-=(e.clientX-old[0])*.005;pitch=T.MathUtils.clamp(pitch+(e.clientY-old[1])*.005,-1.45,1.45);}orbit();};canvas.onwheel=e=>{e.preventDefault();distance=T.MathUtils.clamp(distance*Math.exp(e.deltaY*.001),3,600);orbit();};
function resize(){const h=innerHeight-document.querySelector('header').offsetHeight,w=reference&&innerWidth>800?Math.round(innerWidth*.58):innerWidth;renderer.setSize(w,h);canvas.style.left=(innerWidth-w)+'px';camera.aspect=w/h;camera.updateProjectionMatrix();document.querySelector('#reference').style.top=document.querySelector('header').offsetHeight+'px';orbit();}function render(){renderer.render(scene,camera);}window.addEventListener('resize',resize);resize();orbit();window.stationReview={scene,camera,renderer,setView,setOrbit:(point,range,y,p)=>{target.fromArray(point);distance=range;yaw=y;pitch=p;orbit();},get model(){return model;},get station(){return select.value;}};await load();resize();
