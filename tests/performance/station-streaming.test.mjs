import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SpaceRenderer} from '../../src/game/render.js';
import {prepareRenderScene,configureShaderDiagnostics,FrameTextureUploads} from '../../src/game/renderWork.js';
import {addStationActivity,updateStationActivity} from '../../src/game/stationActivity.js';
import {applyIndependentPaint} from '../../src/game/independentPaints.js';
import {finishFlightHull as finishHull, SCAR_PROGRAM} from '../../src/game/battleScars.js';

test('a remote docking surface shares the phone upload queue and releases cancelled work',async()=>{
 const r=Object.create(SpaceRenderer.prototype),frames=[];
 r.systemId='helios-verge';
 r.textureUploads=new FrameTextureUploads(draw=>frames.push(draw));
 let disposed=false,uploaded=false;
 const stale=()=>disposed;
 assert.equal(r.stationBuildOptions({systemId:r.systemId},stale).yieldTask,undefined);
 const remote=r.stationBuildOptions({systemId:'meridian'},stale);
 const map=r.textureUploads.enqueue(()=>{uploaded=true;},stale);
 const chunk=remote.yieldTask();
 frames.shift()();
 assert.ok(uploaded && await map);
 assert.equal(frames.length,1);
 disposed=true;
 frames.shift()();
 assert.equal(await chunk,false);
 assert.equal(frames.length,0);
});

test('station film warmup uses the actual target, uploads shared textures once and restores state while awaiting',async()=>{
 const texture=new THREE.Texture(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
 scene.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map:texture})),new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map:texture})));
 const original={},shot={};let target=original,ready=false,uniforms=0,uploads=0;
 const renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,initTexture:t=>{assert.equal(t,texture);uploads++;},compile:(s,c)=>{assert.equal(s,scene);assert.equal(c,camera);assert.equal(target,shot);},info:{programs:[{isReady:()=>ready,getUniforms(){uniforms++;}}]}};
 const pending=prepareRenderScene(renderer,scene,camera,shot);
 assert.equal(target,original,'a pending compile never leaves a temporary framebuffer bound');assert.equal(uploads,1);assert.equal(uniforms,0);
 ready=true;assert.ok(await pending);assert.equal(uniforms,1);
 ready=false;
 assert.equal(await prepareRenderScene(renderer,scene,camera,shot,{timeoutMs:1}),false,'a stalled driver cannot trap the player');assert.equal(target,original);
 ready=true;
 assert.equal(await prepareRenderScene(renderer,scene,camera,shot,{shouldCancel:()=>true}),false);assert.equal(uniforms,1,'cancelled views never touch disposed programs');
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});texture.dispose();
});

test('preparing a streamed scene does not wait for unrelated shader programs',async()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),material=new THREE.MeshStandardMaterial();
 scene.add(new THREE.Mesh(new THREE.BoxGeometry(),material));let unrelatedQueries=0,uniforms=0;
 const needed={isReady:()=>true,getUniforms(){uniforms++;}},alternate={isReady:()=>true,getUniforms(){uniforms++;}};
 const unrelated={isReady(){unrelatedQueries++;return false;},getUniforms(){throw Error('unrelated shader was queried');}};
 const renderer={getRenderTarget:()=>null,setRenderTarget(){},compile:()=>new Set([material]),
  properties:{get:()=>({programs:new Map([['target',needed],['alternate-geometry',alternate]])})},info:{programs:[needed,alternate,unrelated]}};
 assert.equal(await prepareRenderScene(renderer,scene,camera,{}, {timeoutMs:20}),true);
 assert.equal(unrelatedQueries,0);assert.equal(uniforms,2,'all geometry variants of a compiled material are prepared');
 scene.children[0].geometry.dispose();material.dispose();
});

test('a Helios station prepares both field lighting programs and restores the active light',async()=>{
 const scene=new THREE.Scene(),sun=new THREE.DirectionalLight(),states=[],reads=[];
 const programs=[false,true].map(shadow=>({getUniforms(){reads.push(shadow);}}));
 const renderer={shadowMap:{enabled:false},getRenderTarget:()=>null,setRenderTarget(){},info:{programs:[]},
  compile(){states.push([this.shadowMap.enabled,sun.castShadow]);this.info.programs=[programs[Number(sun.castShadow)]];}};
 assert.ok(await prepareRenderScene(renderer,scene,{},null,{fieldShadowLight:sun}));
 assert.deepEqual(states,[[false,false],[true,true]]);assert.deepEqual(reads,[false,true]);
 assert.equal(renderer.shadowMap.enabled,false);assert.equal(sun.castShadow,false);
});

test('docked traffic can start after world buffers are submitted while their fence is pending',async()=>{
 const r=Object.create(SpaceRenderer.prototype),events=[];
 let signalled=false;
 const gl={fenceSync(){events.push('fence');return {};},flush(){},deleteSync(){},
  ALREADY_SIGNALED:1,CONDITION_SATISFIED:2,WAIT_FAILED:3,clientWaitSync(){return signalled?1:0;}};
 Object.assign(r,{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),bloomSceneTarget:{},bloomEnabled:()=>true,
  renderer:{info:{programs:[]},getContext:()=>gl},prepareCombatWarmup:()=>new THREE.Group(),compileFlightMaterials:async()=>true,
  prepareSceneBuffers(){events.push('world');},startTrafficLinks(){events.push('traffic');signalled=true;this.startTrafficLinks=undefined;}});
 assert.equal(await r.prepareActiveScene({docked:true,timeoutMs:1000}),true);
 assert.deepEqual(events,['world','fence','traffic']);
});

test('parallel shader warmup polls KHR completion before inspecting uniforms',async()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();let ready=false,uniforms=0,flushes=0;
 const gl={flush(){flushes++;},fenceSync(){throw Error('GPU queue fence in the parallel compiler');}};
 const renderer={getContext:()=>gl,getRenderTarget:()=>null,setRenderTarget(){},compile(){},extensions:{has:()=>true},
  info:{programs:[{isReady:()=>ready,getUniforms(){assert.ok(ready);uniforms++;}}]}};
 const pending=prepareRenderScene(renderer,scene,camera,{}, {timeoutMs:1000,appleDriver:false});
 await new Promise(resolve=>setTimeout(resolve,15));assert.equal(uniforms,0);assert.equal(flushes,1);
 ready=true;assert.equal(await pending,true);assert.equal(uniforms,1);
});

test('flight waits for streamed station assemblies before compiling their shaders',async()=>{
 let release,prepared=false;const model=new Promise(r=>release=r),r=Object.create(SpaceRenderer.prototype);
 Object.assign(r,{stationModelLoads:new Map([['helix',model]]),scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),prepareCombatWarmup:()=>{prepared=true;return new THREE.Group();},isIOS:false,bloomEnabled:()=>true,bloomSceneTarget:{},renderer:{getRenderTarget:()=>null,setRenderTarget(){},compileAsync:async()=>{}}});
 const ready=r.prepareActiveScene();await Promise.resolve();assert.equal(prepared,false);release();await ready;assert.equal(prepared,true);
});

test('flight warmup still finishes when a station request never resolves',async()=>{
 const r=Object.create(SpaceRenderer.prototype);let compiled=0;
 Object.assign(r,{stationModelLoads:new Map([['helix',new Promise(()=>{})]]),scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),prepareCombatWarmup:()=>new THREE.Group(),isIOS:false,bloomEnabled:()=>true,bloomSceneTarget:{},renderer:{getRenderTarget:()=>null,setRenderTarget(){},compileAsync:async()=>{compiled++;}}});
 await r.prepareActiveScene({timeoutMs:1000,assetTimeoutMs:1});assert.equal(compiled,2);
});

test('docking lane colours upload only when the visible light sequence advances',()=>{
 const station=new THREE.Group(),activity=addStationActivity(station,'helix'),lights=activity.root.userData.laneLights;
 const version=lights.instanceColor.version;
 for(let i=1;i<15;i++)updateStationActivity(activity,i/60);
 assert.equal(lights.instanceColor.version,version,'unchanged lamps do not rewrite GPU buffers');
 updateStationActivity(activity,1);assert.ok(lights.instanceColor.version>version);
 station.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});

test('shader error log synchronization is disabled in normal play and available to QA',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'location');t.after(()=>old?Object.defineProperty(globalThis,'location',old):delete globalThis.location);
 const r={debug:{checkShaderErrors:true}};globalThis.location={search:''};configureShaderDiagnostics(r);assert.equal(r.debug.checkShaderErrors,false);
 location.search='?debug-shaders';configureShaderDiagnostics(r);assert.equal(r.debug.checkShaderErrors,true);
});

test('the hidden buffer draw is one pixel and restores culling, regions, shadows and framebuffer on failure',()=>{
 const r=Object.create(SpaceRenderer.prototype),region=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
 region.visible=false;region.add(mesh);const original={},scene=new THREE.Scene(),wreck=new THREE.Group();wreck.visible=false;scene.add(region,wreck);let target=original,draws=0;
 Object.assign(r,{scene,camera:new THREE.PerspectiveCamera(),instanceRoots:new Map([['shardbelt',region]]),graveyardModelMeshes:[wreck],sunLight:{castShadow:true},renderer:{shadowMap:{enabled:true},getRenderTarget:()=>target,setRenderTarget:t=>target=t,render(){draws++;assert.equal(target.width,1);assert.equal(target.height,1);assert.equal(region.visible,true);assert.equal(wreck.visible,true);assert.equal(mesh.frustumCulled,false);assert.equal(r.sunLight.castShadow,false);throw Error('lost context');}}});
 assert.throws(()=>r.prepareSceneBuffers(),/lost context/);assert.equal(draws,1);assert.equal(target,original);assert.equal(region.visible,false);assert.equal(wreck.visible,false);assert.equal(mesh.frustumCulled,true);assert.equal(r.renderer.shadowMap.enabled,true);assert.equal(r.sunLight.castShadow,true);
 r.stationWarmupTarget.dispose();mesh.geometry.dispose();mesh.material.dispose();
});

test('approach prediction prepares only the chosen station in an already dormant dock renderer',async()=>{
 const {GameUI}=await import('../../src/game/ui.js'),ui=Object.create(GameUI.prototype),ports=[];
 ui.preloadLocationAssets=()=>Promise.resolve(true);ui.concourseShip={paused:true,prepareStation:async id=>ports.push(id)};
 await ui.predictLocationAssets('helix');assert.deepEqual(ports,['helix']);
 await ui.predictLocationAssets('vesper');assert.deepEqual(ports,['helix'],'planets do not load station geometry');
 ui.concourseShip.paused=false;await ui.predictLocationAssets('rook');assert.deepEqual(ports,['helix'],'an active concourse keeps its current assembly');
});

test('independent paint programs are shared across hulls while retaining exact hull-specific placement and colours',async()=>{
 const {applyIndependentPaint,INDEPENDENT_PAINTS}=await import('../../src/game/independentPaints.js');
 for(const [paint,scheme]of Object.entries(INDEPENDENT_PAINTS)){
  let key,fragment;
  for(const hull of ['demon','legionary','talon','lancer','atlas']){
   const root=new THREE.Group(),texture=new THREE.Texture(),mesh=new THREE.Mesh(new THREE.BoxGeometry(2,1,5),new THREE.MeshStandardMaterial({map:texture}));root.add(mesh);
   applyIndependentPaint(root,paint,hull);const material=mesh.material,shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};material.onBeforeCompile(shader);
   key??=material.customProgramCacheKey();fragment??=shader.fragmentShader;
   assert.equal(material.customProgramCacheKey(),key);assert.equal(shader.fragmentShader,fragment);
   const offset=((hull.split('').reduce((n,c)=>n+c.charCodeAt(0),0)%7)-3)*.018;
   assert.equal(shader.uniforms.ipOffset.value,Number(offset.toFixed(4)));
   for(const [uniform,value]of [['ipBase',scheme.base],['ipMain',scheme.main],['ipAccent',scheme.accent]])assert.equal(shader.uniforms[uniform].value.getHex(),value);
   assert.ok(shader.uniforms.ipFrame.value.isMatrix4);assert.equal(root.userData.livery,paint);
   material.dispose();mesh.geometry.dispose();texture.dispose();
  }
 }
});

test('traffic warmup retains voxel fallbacks and one paint representative per material layout',()=>{
 const r=Object.create(SpaceRenderer.prototype),root=new THREE.Group(),template=new THREE.Group(),map=new THREE.Texture();
 const material=new THREE.MeshStandardMaterial({map,normalMap:map});material.name='Hull plating';const geometry=new THREE.BoxGeometry();geometry.computeTangents();template.add(new THREE.Mesh(geometry,material));
 r.hullFlashes={uniform:{value:0}};
 r.glbShipModels=new Map([['demon',template],['lancer',template]]);r.prepareTrafficWarmup(root);
 const owned=[];root.traverse(o=>{if(o.userData.borrowedWarmupTextures)owned.push(o);});const paint=owned.filter(o=>o.name==='traffic-paint-warmup');
 assert.equal(paint.length,3,'each paint needs just the hull layout it flies with');
 assert.ok(paint.every(m=>m.geometry===geometry));
 const cuts=owned.filter(m=>m.userData.wreckPaintWarmup&&m.material.customProgramCacheKey().includes('independent-layout'));
 assert.deepEqual(cuts.map(m=>Boolean(m.geometry.attributes.tangent)).sort(),[false,true]);
 assert.ok(root.getObjectByName('voxel-hull'));assert.ok(root.getObjectByName('voxel-glow'));assert.ok(root.getObjectByName('hull-rim'));
 const live=new THREE.Group(),liveMesh=new THREE.Mesh(geometry,material);live.add(liveMesh);
 applyIndependentPaint(live,'independent-surveyor','demon');finishHull(liveMesh.material,r.hullFlashes);
 assert.ok(liveMesh.material.customProgramCacheKey().endsWith('-stable-normal-v1:flight-hull'+SCAR_PROGRAM));
 assert.ok(paint.some(m=>m.material.customProgramCacheKey()===liveMesh.material.customProgramCacheKey()),'warmup includes the normal-stabilized shader used by a real painted hull');
 if(liveMesh.material!==material)liveMesh.material.dispose();
 const count=root.children.length;r.prepareTrafficWarmup(root);assert.equal(root.children.length,count,'repeat preparation is bounded');
 const hulls=owned.filter(m=>m.userData.borrowedWarmupGeometry);assert.ok(hulls.length>1);assert.ok(hulls.every(mesh=>mesh.geometry===geometry),'paint variants draw with the original vertex layout');
 const plain=geometry.clone();plain.deleteAttribute('tangent');
 const other=new THREE.Group();other.add(new THREE.Mesh(plain,material));
 r.prepareTrafficWarmup(root,[['demon',other]]);
 const derivatives=[];root.traverse(o=>{if(o.name==='traffic-paint-warmup'&&o.geometry===plain)derivatives.push(o);});
 assert.equal(derivatives.length,3,'a real hull without tangents still gets every paint');
  let released=0,mapReleased=0;geometry.addEventListener('dispose',()=>released++);map.addEventListener('dispose',()=>mapReleased++);
 for(const mesh of owned)assert.equal(mesh.material.map,map);
 r.combatWarmupRoot=root;r.disposeCombatWarmup();assert.equal(released,0,'warmup cannot dispose the actual hull');assert.equal(mapReleased,0);assert.equal(r.combatWarmupRoot,null);
 plain.dispose();geometry.dispose();material.dispose();map.dispose();
});

test('traffic buffer uploads isolate the new hull and preserve live scene and shadow state on failure',async()=>{
 const r=Object.create(SpaceRenderer.prototype),stage=new THREE.Group(),hull=new THREE.Mesh(),representative=new THREE.Mesh();
 hull.userData.borrowedWarmupGeometry=true;stage.add(hull,representative);
 r.scene=new THREE.Scene();r.camera=new THREE.PerspectiveCamera();r.stationWarmupTarget={};
 const light=new THREE.DirectionalLight(),world=new THREE.Mesh();r.scene.add(light,world);
 const children=r.scene.children,original={};let target=original;
 const shadowMap={enabled:true,type:THREE.PCFSoftShadowMap,autoUpdate:true,needsUpdate:true};
 r.sunLight=light;light.castShadow=true;const submitted={enabled:false,type:THREE.PCFShadowMap,cast:false,fog:null,environment:null};
 r.renderer={shadowMap,getRenderTarget:()=>target,setRenderTarget:t=>target=t,render(scene){
  assert.deepEqual(scene.children,[light,hull]);assert.equal(target,r.stationWarmupTarget);
  assert.equal(hull.frustumCulled,false);assert.equal(shadowMap.enabled,false);assert.equal(light.castShadow,false);
  assert.equal(shadowMap.needsUpdate,false);throw Error('context lost');
 }};
 await assert.rejects(r.prepareTrafficBuffers(stage,submitted),/context lost/);
 assert.equal(r.scene.children,children);assert.equal(hull.parent,stage);assert.equal(hull.frustumCulled,true);
 assert.equal(light.castShadow,true);assert.deepEqual(shadowMap,{enabled:true,type:THREE.PCFSoftShadowMap,autoUpdate:true,needsUpdate:true});assert.equal(target,original);
});

test('streamed traffic draws each new offscreen hull once and restores the world between slices',async()=>{
 const r=Object.create(SpaceRenderer.prototype),stage=new THREE.Group(),world=new THREE.Group();
 for(let i=0;i<35;i++){const hull=new THREE.Mesh();hull.userData.borrowedWarmupGeometry=true;stage.add(hull);}
 r.scene=new THREE.Scene();r.scene.add(world);r.camera=new THREE.PerspectiveCamera();r.stationWarmupTarget={};
 let target=null;const drawn=[];
 r.renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,shadowMap:{},render(scene){
  assert.ok(scene.children.length<=16);drawn.push(...scene.children);
 }};
 const uploading=r.prepareTrafficBuffers(stage);
 assert.equal(drawn.length,16);assert.equal(target,null);assert.deepEqual(r.scene.children,[world]);
 await uploading;assert.deepEqual(drawn,stage.children);assert.equal(stage.parent,null);
 assert.ok(stage.children.every(mesh=>mesh.frustumCulled&&mesh.parent===stage));
});

test('GPU preparation waits asynchronously for queued work and releases fences on completion, cancellation and timeout',async()=>{
 const {waitForRenderWork}=await import('../../src/game/renderWork.js');let waits=0,released=0,flushed=0;
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,CONDITION_SATISFIED:3,TIMEOUT_EXPIRED:4,WAIT_FAILED:5,fenceSync:()=>({}),flush:()=>flushed++,clientWaitSync:()=>++waits<2?4:3,deleteSync:()=>released++};
 assert.equal(await waitForRenderWork({getContext:()=>gl}),true);assert.equal(released,1);assert.equal(flushed,1);assert.equal(waits,2);
 gl.clientWaitSync=()=>4;assert.equal(await waitForRenderWork({getContext:()=>gl},{timeoutMs:0}),false);assert.equal(released,2);
 let cancelled=false;gl.clientWaitSync=()=>{cancelled=true;return 4;};assert.equal(await waitForRenderWork({getContext:()=>gl},{shouldCancel:()=>cancelled}),false);assert.equal(released,3);
 assert.equal(await waitForRenderWork({}),true,'render mocks/unsupported contexts retain the normal fallback');
});

test('resize and attach cannot accidentally draw a cold concourse or exterior before preparation finishes',async()=>{
 const {ConcourseShip}=await import('../../src/game/concourseShip.js'),v=Object.create(ConcourseShip.prototype);v.model={};
 v.dockPreparing={};assert.doesNotThrow(()=>v.render());v.dockPreparing=undefined;
 v.transitPreparing={skipped:false};assert.doesNotThrow(()=>v.render());
});

test('later NPC models keep their placeholder until material preparation completes',async t=>{
 const {readFile}=await import('node:fs/promises'),bytes=await readFile(new URL('../../assets/models/ships/talon.glb',import.meta.url));
 const names=['fetch','createImageBitmap'],previous=names.map(n=>Object.getOwnPropertyDescriptor(globalThis,n));
 t.after(()=>names.forEach((n,i)=>previous[i]?Object.defineProperty(globalThis,n,previous[i]):delete globalThis[n]));
 globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)});
 globalThis.createImageBitmap=async()=>({width:1024,height:1024});
 for(const arena of [false,true]){
  const r=Object.create(SpaceRenderer.prototype);r.preparingArenaRun=arena;r.arenaWarmup=arena?{interrupted:true}:undefined;r.glbShipModels=new Map();r.glbShipLoading=new Map();let release,started;
  const preparing=new Promise(resolve=>started=resolve);
  r.prepareNewTrafficModel=async()=>{started();await new Promise(resolve=>release=resolve);return true;};
  r.ensureGlbShipModel('talon');await preparing;
  assert.equal(r.glbShipModels.has('talon'),false,'unprepared detail is never published to the next live frame');
  release();await r.glbShipLoading.get('talon');assert.ok(r.glbShipModels.get('talon'));r.disposeObject(r.glbShipModels.get('talon'));
 }
});

test('Wayfarer traffic prepares its three existing authored independent finishes',()=>{
 const r=Object.create(SpaceRenderer.prototype),root=new THREE.Group(),template=new THREE.Group(),map=new THREE.Texture(),material=new THREE.MeshStandardMaterial({map});
 material.name='Hull plating';template.add(new THREE.Mesh(new THREE.BoxGeometry(),material));r.glbShipModels=new Map([['kestrel',template]]);r.prepareTrafficWarmup(root);
 const own=[];root.traverse(o=>{if(o.userData.borrowedWarmupTextures)own.push(o);});
 assert.equal(own.filter(o=>o.name==='traffic-wayfarer-warmup').length,3);
 for(const mesh of own){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}r.disposeObject(root);template.children[0].geometry.dispose();material.dispose();map.dispose();
});

test('preparation waits for a visible wreck field and never starts a distant field',async()=>{
 const r=Object.create(SpaceRenderer.prototype);let loads=0,release,compiled=0;
 Object.assign(r,{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),ensureGraveyardModels:()=>{loads++;return new Promise(resolve=>release=resolve);},prepareCombatWarmup:()=>new THREE.Group(),isIOS:false,bloomEnabled:()=>true,bloomSceneTarget:{},renderer:{getRenderTarget:()=>null,setRenderTarget(){},compileAsync:async()=>{compiled++;}}});
 await r.prepareActiveScene();assert.equal(loads,0);compiled=0;
 r.graveyardModelLoading=r.ensureGraveyardModels();
 const ready=r.prepareActiveScene();await Promise.resolve();assert.equal(loads,1);assert.equal(compiled,0);
 release();await ready;assert.equal(compiled,2);
});

test('completed departures avoid a hidden dock resize, but a refused launch can restore the dock',async t=>{
 const {ConcourseShip}=await import('../../src/game/concourseShip.js');
 const names=['document','requestAnimationFrame'],old=names.map(n=>Object.getOwnPropertyDescriptor(globalThis,n));t.after(()=>names.forEach((n,i)=>old[i]?Object.defineProperty(globalThis,n,old[i]):delete globalThis[n]));
 globalThis.document={hidden:false};globalThis.requestAnimationFrame=()=>1;
 const v=Object.create(ConcourseShip.prototype),origin={host:{isConnected:true},button:{}};let attaches=0,backdrops=0;
 Object.assign(v,{scene:new THREE.Scene(),pivot:new THREE.Group(),location:'helix',renderer:{shadowMap:{}},finish:{uniforms:{uExposure:{},uFade:{}}},resetPose(){},attach(){attaches++;},setBackdrop(){backdrops++;},budget:{reset(){}},transit:{origin,release(){}}});
 v.pendingBackdrop={isConnected:true};v.endAtmosphere({deferDock:true});assert.equal(attaches,0);assert.equal(backdrops,0);assert.ok(v.pendingDockAttach);
 v.resume();assert.equal(attaches,1);assert.equal(backdrops,1);assert.equal(v.pendingDockAttach,undefined);
 v.raf=0;v.transit={origin,release(){}};v.endAtmosphere();assert.equal(attaches,2,'cancelled arrivals/departures restore their original dock immediately');
});

test('leaving a dock cannot restart the dock renderer through launch cleanup',async()=>{
 const {GameUI}=await import('../../src/game/ui.js'),ui=Object.create(GameUI.prototype);let hidden=false,resumed=0;
 ui.root={querySelector:()=>({classList:{add:()=>hidden=true,remove(){}}})};
 ui.hideStory=ui.cancelPlanetTransit=ui.disposeShipPreviews=ui.resetOutfittingDrafts=()=>{};
 ui.cancelVesperLaunchTransition=()=>{if(!hidden)resumed++;};ui.concourseShip={pause(){}};
 ui.hideDock();assert.equal(resumed,0);assert.equal(hidden,true);assert.equal(ui.dockLocation,undefined);
});

test('cutscene canvas resize waits for prior GPU work and can be skipped before attaching',async()=>{
 const {ConcourseShip}=await import('../../src/game/concourseShip.js');
 for(const cancel of [false,true]){
  const v=Object.create(ConcourseShip.prototype);let ready=false,attached=0,animated=0,deleted=0;
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,CONDITION_SATISFIED:3,WAIT_FAILED:4,
   fenceSync:()=>({}),flush(){},clientWaitSync:()=>ready?2:0,deleteSync:()=>deleted++};
  Object.assign(v,{host:{},exteriorEnvironment:{userData:{systemId:'helios-verge'}},modelBounds:new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),point:new THREE.Vector3(),pivot:new THREE.Group(),scene:new THREE.Scene(),target:{},finish:{uniforms:{uExposure:{value:1}}},renderer:{getContext:()=>gl,shadowMap:{},getRenderTarget:()=>null,setRenderTarget(){},compile(){},info:{programs:[]}},stationView:{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),prepareTraffic:async()=>{},configure(){}},stop(){},finishAnimation(){},endAtmosphere(){this.transit=undefined;},prepareStation:async()=>true,attach:()=>attached++,animate:async()=>{animated++;return true;}});
  const pending=v.playExterior({},'entry','helix',undefined,{},true);
  await Promise.race([pending,new Promise(resolve=>setImmediate(resolve))]);
  assert.ok(v.transitPreparing,'the GPU wait starts after preparing the parked ships');
  assert.equal(attached,0,'resizing is not allowed while the preceding frame is pending');
  if(cancel)v.skipAtmosphere();else ready=true;
  assert.equal(await pending,true);assert.equal(attached,cancel?0:1);assert.equal(animated,cancel?0:1);assert.ok(deleted>=1,'GPU fence is released');v.transitWarmupTarget?.dispose();
 }
});

test('completed arrival waits for its last GPU frame before restoring the dock canvas',async()=>{
 const {ConcourseShip}=await import('../../src/game/concourseShip.js'),v=Object.create(ConcourseShip.prototype);
 let ready=true,ended=false,animated=false;
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,CONDITION_SATISFIED:3,WAIT_FAILED:4,fenceSync:()=>({}),flush(){},clientWaitSync:()=>ready?2:0,deleteSync(){}};
 let markAnimated;
 const started=new Promise(resolve=>{markAnimated=resolve;});
 Object.assign(v,{host:{},exteriorEnvironment:{userData:{systemId:'helios-verge'}},modelBounds:new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),point:new THREE.Vector3(),pivot:new THREE.Group(),scene:new THREE.Scene(),target:{},finish:{uniforms:{uExposure:{value:1}}},renderer:{getContext:()=>gl,shadowMap:{},getRenderTarget:()=>null,setRenderTarget(){},compile(){},info:{programs:[]}},stationView:{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),prepareTraffic:async()=>{},configure(){}},stop(){},finishAnimation(){},endAtmosphere(){if(this.transit)ended=true;this.transit=undefined;},prepareStation:async()=>true,attach(){},animate:async()=>{animated=true;ready=false;markAnimated();return true;}});
 const pending=v.playExterior({},'entry','helix',undefined,{},true);
 await Promise.race([pending,started]);
 assert.ok(animated);
 assert.equal(ended,false);assert.ok(v.transitPreparing,'skip remains available while finishing the last frame');
 ready=true;assert.equal(await pending,true);assert.equal(ended,true);v.transitWarmupTarget.dispose();
});

test('Apple parallel warmups wait for the most recent submission before querying either program',async()=>{
 const calls=[];
 const program=label=>({isReady:()=>true,getUniforms:()=>calls.push(label)});
 const first=program('first'),second=program('second');
 const renderer={getRenderTarget:()=>null,setRenderTarget(){},compile(){},info:{programs:[first]},
  extensions:{has:()=>true},getContext:()=>({flush:()=>calls.push('flush'),fenceSync(){throw Error('synchronous fence');}})};
 const scene=new THREE.Scene(),camera=new THREE.Camera(),options={appleDriver:true};
 const prepare=()=>prepareRenderScene(renderer,scene,camera,null,options);
 const one=prepare();
 assert.deepEqual(calls,['flush']);
 await new Promise(resolve=>setTimeout(resolve,35));
 renderer.info.programs=[second];
 const last=performance.now(),two=prepare();
 await one;
 assert.ok(performance.now()-last>=98,'the first query also waits for the second link');
 assert.ok(await two);
 assert.deepEqual(calls.slice(0,2),['flush','flush']);
 assert.deepEqual(calls.slice(2).sort(),['first','second']);
 renderer.info.programs=[first,second];
 assert.ok(await prepare());
 assert.equal(calls.length,4,'ready programs need no further driver queries');
});

test('quiet station streaming waits for first flight, honors data saving and loads the nearest model alone', async t => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    t.after(() => previous ? Object.defineProperty(globalThis, 'navigator', previous) : delete globalThis.navigator);
    const connection = { saveData: false, effectiveType: '4g' };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {connection, onLine:true, serviceWorker:{controller:{}}} });
    const {LOCATIONS} = await import('../../src/game/data.js');
    const renderer = Object.create(SpaceRenderer.prototype), requests = [];
    let complete;
    Object.assign(renderer, {
        systemId: LOCATIONS.helix.systemId, stationColliders: new Map([['helix', {}]]),
        camera: {position: new THREE.Vector3(...LOCATIONS.rook.position)}, wreckCacheDone: true,
        ensureStationModels(system, id) {
            requests.push(id);
            return new Promise(resolve => { complete = () => { renderer.stationColliders.set(id, {}); resolve(); }; });
        },
    });
    for (const restricted of ['saveData', '2g']) {
        connection.saveData = restricted === 'saveData';
        connection.effectiveType = restricted === '2g' ? '2g' : '4g';
        renderer.updateWreckCache(10000, true);
        renderer.updateWreckCache(16000, true);
        assert.deepEqual(requests, []);
    }
    connection.effectiveType = '4g';
    renderer.beginDeparture('helix');
    const release=renderer.departureQuietUntil;
    renderer.updateWreckCache(release-1,true);
    assert.deepEqual(requests,[],'remote ports stay out of departure');
    // Use a fresh time origin for the ordinary quiet-window checks below.
    renderer.departureQuietUntil=undefined;
    renderer.updateWreckCache(17000, false);
    renderer.updateWreckCache(21999, true);
    assert.deepEqual(requests, []);
    renderer.updateWreckCache(22000, true);
    renderer.updateWreckCache(28500, true);
    assert.deepEqual(requests, ['rook']);
    complete();
    await renderer.backgroundStationLoad;
});

test('departure freighter preparation reuses both sides of the retained paint and restores every material',()=>{
 const r=Object.create(SpaceRenderer.prototype),template=new THREE.Group(),map=new THREE.Texture();
 const paint=new THREE.MeshStandardMaterial({map,normalMap:map,metalnessMap:map,roughnessMap:map,emissiveMap:map});
 paint.name='Wayfarer Concord authored PBR';
 template.add(new THREE.Mesh(new THREE.BoxGeometry(),paint));
 const root=r.combatWarmupRoot=new THREE.Group();
 r.prepareTrafficWarmup(root,[['kestrel',template]]);
 const seen=[],sourcePaints=new Set();let selected=0,target=null;
 root.traverse(mesh=>{if(mesh.userData.departureFreighterPaint){selected++;sourcePaints.add(mesh.material);}});
 assert.ok(selected>0);
 r.prepareFreighterPaint=true;r.scene=new THREE.Scene();r.camera=new THREE.Camera();
 const programs=[{id:1},{id:2}];
 r.renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,info:{programs},compile(batch){
  const flags=new Set();batch.traverse(mesh=>{assert.equal(mesh.material.side,THREE.DoubleSide);flags.add(Boolean(mesh.material.emissiveMap));});
  seen.push([...flags]);
 }};
 assert.deepEqual(r.compileDepartureFreighterPaint({}),programs);
 assert.deepEqual(seen,[[true],[false]]);
 assert.deepEqual(r.compileDepartureFreighterPaint({}),[]);
 for(const source of sourcePaints){assert.equal(source.side,THREE.FrontSide);assert.equal(source.emissiveMap,map);}
 assert.equal(target,null);r.disposeCombatWarmup();template.children[0].geometry.dispose();paint.dispose();map.dispose();
});

test('an unlinked hull stays in its voxel and retries the decoded model and alternate paints',async()=>{
 const r=Object.assign(Object.create(SpaceRenderer.prototype),{glbShipModels:new Map(),glbShipLoading:new Map()});
 const model=new THREE.Group(),alt=new THREE.Group();let loads=0,attempts=0;
 r.loadTrafficAsset=async()=>{loads++;return {model,alternates:new Map([['alliance',alt]])};};
 r.contextGeneration=0;
 r.prepareNewTrafficModel=async(v,m,alts)=>{
     assert.equal(m,model);assert.deepEqual(alts,[alt]);
     attempts++;
     if(attempts===2)r.contextGeneration++; // Lost and restored before publication.
     return attempts>1;
 };
 r.ensureGlbShipModel('scrapper');assert.equal(await r.glbShipLoading.get('scrapper'),null);
 assert.equal(r.glbShipModels.size,0);assert.equal(r.glbShipPaintModels?.size??0,0);
 r.glbRetryAt.clear();r.ensureGlbShipModel('scrapper');
 assert.equal(await r.glbShipLoading.get('scrapper'),null,'links from a previous context cannot publish a hull');
 r.glbRetryAt.clear();r.ensureGlbShipModel('scrapper');
 assert.equal(await r.glbShipLoading.get('scrapper'),model);assert.equal(loads,1);
 assert.equal(r.glbShipPaintModels.get('scrapper:alliance'),alt);assert.equal(r.unlinkedShipModels.size,0);
});

test('disposal during alternate paint decoding releases each scrapper model and stops subsequent fetches',async t=>{
 const {readFile}=await import('node:fs/promises');
 const bytes=await readFile(new URL('../../assets/models/ships/scrapper.glb',import.meta.url));
 const old=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap');globalThis.createImageBitmap=async()=>({width:1,height:1});
 t.after(()=>old?Object.defineProperty(globalThis,'createImageBitmap',old):delete globalThis.createImageBitmap);
 const urls=[],disposed=[];
 const r=Object.assign(Object.create(SpaceRenderer.prototype),{disposeObject:o=>disposed.push(o),glbShipModels:new Map(),glbShipLoading:new Map()});
 t.mock.method(globalThis,'fetch',async url=>{
   urls.push(String(url));if(urls.length===3)r.disposed=true;
   return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
 });
 r.ensureGlbShipModel('scrapper');assert.equal(await r.glbShipLoading.get('scrapper'),null);
 assert.equal(urls.length,3);assert.equal(new Set(disposed).size,3);
 assert.equal(r.glbShipModels.size,0);assert.equal(r.glbShipPaintModels?.size??0,0);
});

test('a committed gate overlaps its station and a single berth, cancelling the rest on course change', async t=>{
 const {readFile}=await import('node:fs/promises');
 const bitmap=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap');
 globalThis.createImageBitmap=async()=>({width:1,height:1});
 t.after(()=>bitmap?Object.defineProperty(globalThis,'createImageBitmap',bitmap):delete globalThis.createImageBitmap);
 const requests=[],release=Promise.withResolvers();
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  const file=new URL(url,new URL('../../',import.meta.url));
  requests.push([file.pathname.split('/').pop(),options.priority]);
  await release.promise;
  return new Response(await readFile(file));
 });
 const root=new THREE.Group(),id='shepherd';
 root.stationLod={};
 const r=Object.assign(Object.create(SpaceRenderer.prototype),{
  arrivalStation:{id,root},locationMeshes:new Map(),ensureStationLods(){},disposeObject(){},
 });
 const pending=r.ensureStationModels('pale-ring',id);
 assert.deepEqual(requests,[['shepherd.glb','high'],['wayfarer.glb','high']]);
 r.discardArrivalStation();
 release.resolve();
 await pending;
 const {modelLoaderBusy}=await import('../../src/game/glbLoader.js');
 while(modelLoaderBusy())await new Promise(resolve=>setImmediate(resolve));
 assert.equal(requests.length,2,'no second berth for an abandoned route');
 assert.equal(root.children.length,0);
 assert.equal(r.stationColliders.size,0);
 assert.equal(r.stationModelLoads.size,0);
});

test('a passage out of the wreck field prepares the exit first and leaves the rest for a return trip',async()=>{
 const {GRAVEYARD_MODEL_WRECKS:configs}=await import('../../src/game/graveyardLayout.js');
 const {LOCATIONS}=await import('../../src/game/data.js');
 const exit='rivet-yard',calls=[];
 let ready,release;
 const station=new Promise(resolve=>{ready=resolve;}),reading=new Promise(resolve=>{release=resolve;});
 const r=Object.assign(Object.create(SpaceRenderer.prototype),{
  systemId:'helios-verge',gateStationId:exit,stationModelLoads:new Map([[exit,station]]),
  camera:new THREE.PerspectiveCamera(),instanceRoots:new Map([['mourning-line',new THREE.Group()]]),
  graveyardPlating:{},graveyardModelMeshes:configs.map(()=>({userData:{collisionWreck:true}})),
  async publishWreckSource(root,center,file,rows){
   calls.push(file);
   await reading;
   for(const row of rows)this.graveyardModelMeshes[configs.indexOf(row)].userData.collisionWreck=false;
  },
 });
 const approach=r.ensureGraveyardModels(LOCATIONS['helios-verge--keelward-point'].position);
 await Promise.resolve();
 assert.equal(calls.length,0);
 ready();
 await Promise.resolve();
 assert.equal(calls.length,2,'two streams resume after the exit model');
 r.systemId='keelward';r.discardArrivalStation();
 release();
 await approach;
 assert.equal(calls.length,2,'no new downloads in the next system');
 assert.equal(r.graveyardModelLoading,null);
 assert.equal(r.graveyardRetryAt,0);
 const cairn=Promise.withResolvers();
 r.gateStationId='cairn';
 r.stationModelLoads.set('cairn',cairn.promise);
 const returning=r.ensureGraveyardModels(LOCATIONS['helios-verge--keelward-point'].position);
 await Promise.resolve();
 assert.equal(calls.length,2,'a previously visited exit also gets the link first');
 r.discardArrivalStation();
 cairn.resolve();
 await returning;
 assert.equal(calls.length,2,'a cancelled return trip releases the waiting queue');
 r.systemId='helios-verge';
 await r.ensureGraveyardModels(LOCATIONS['mourning-line'].position);
 assert.equal(calls.length,new Set(configs.map(w=>w.file)).size);
 assert.equal(new Set(calls).size,calls.length);
});

test('interrupted station and graveyard links keep the visible fallback and its collision state', async t=>{
 const {readFile}=await import('node:fs/promises');
 const {LOCATIONS}=await import('../../src/game/data.js');
 const {GRAVEYARD_MODEL_WRECKS}=await import('../../src/game/graveyardLayout.js');
 const oldBitmap=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap');
 globalThis.createImageBitmap=async()=>({width:1,height:1});
 t.after(()=>oldBitmap?Object.defineProperty(globalThis,'createImageBitmap',oldBitmap):delete globalThis.createImageBitmap);
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL(url,new URL('../../',import.meta.url)))));
 const station='cairn',location=LOCATIONS[station],root=new THREE.Group(),fallback=new THREE.Group();
 root.add(fallback);
 const discarded=[],r=Object.assign(Object.create(SpaceRenderer.prototype),{
  contextLost:true,locationMeshes:new Map([[station,root]]),worldSeed:123,
  renderer:{capabilities:{getMaxAnisotropy:()=>1}},camera:new THREE.PerspectiveCamera(),scene:new THREE.Scene(),
  disposeObject(object){discarded.push(object);SpaceRenderer.prototype.disposeObject.call(this,object);},
 });
 await r.ensureStationModels(location.systemId,station);
 assert.deepEqual(root.children,[fallback]);
 assert.ok(discarded.some(m=>m.name==='station-'+station),'the decoded station reached the GPU preparation gate');
 assert.ok(r.stationRetryAt.get(station)>performance.now());
 assert.equal(r.stationModelLoads.has(station),false);
 assert.equal(r.stationColliders.has(station),false);
 assert.equal(r.stationDockObstacles.has(station),false);

 const config=GRAVEYARD_MODEL_WRECKS[0],field=new THREE.Group(),collision=new THREE.Group();
 collision.name=config.id;collision.userData.collisionWreck=true;field.add(collision);
 r.graveyardModelMeshes=[collision];r.graveyardPlating=new THREE.Texture();
 await r.publishWreckSource(field,[0,0,0],config.file,[config],new Map());
 assert.ok(discarded.at(-1).getObjectByName(config.id),'the prepared detail was discarded');
 assert.deepEqual(field.children,[collision]);assert.deepEqual(r.graveyardModelMeshes,[collision]);
 r.graveyardPlating.dispose();r.stationWarmupTarget.dispose();
});

test('docking resumes forecast uploads and an urgent pilot promotes the pending hull without refetching', t=>{
    t.mock.timers.enable({apis:['setTimeout']});
    const r=Object.create(SpaceRenderer.prototype),loads=[];
    r.glbShipModels=new Map();r.glbShipLoading=new Map();
    r.ensureGlbShipModel=id=>{loads.push(id);r.glbShipLoading.set(id,Promise.resolve());};
    r.beginDeparture('helix');
    r.preloadGlbShips(['torsas','torsas'],{departure:true,encounter:true});
    assert.equal(r.departureQuietUntil,0);assert.deepEqual(loads,[]);
    r.preloadDockedAtlases();assert.deepEqual(loads,[]);
    t.mock.timers.tick(4000);assert.deepEqual(loads,['torsas']);
    r.beginDeparture('rook');
    const trader={id:'lane-2',role:'trader'};
    r.queueTrafficHull(trader,'torsas',true);
    assert.ok(r.forecastVariants.has('torsas'));
    r.targetId=trader.id;r.queueTrafficHull(trader,'torsas',true);
    assert.equal(r.forecastVariants.has('torsas'),false);assert.deepEqual(loads,['torsas']);
});

test('room changes delay speculative atlases, and the next hull waits for the first',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});
    const r=Object.create(SpaceRenderer.prototype),loads=[];
    let now=0,changed=0,finish;
    t.mock.method(performance,'now',()=>now);
    const advance=ms=>{now+=ms;t.mock.timers.tick(ms);};
    r.glbShipLoading=new Map();
    r.ensureGlbShipModel=(id,background)=>{
        assert.equal(background,true);
        loads.push(id);
        r.glbShipLoading.set(id,new Promise(resolve=>{finish=resolve;}));
    };
    r.preloadGlbShips(['lancer','torsas'],{departure:true});
    r.preloadDockedAtlases(()=>changed);
    advance(3700);changed=now;advance(300);
    assert.deepEqual(loads,[]);
    advance(1500);assert.deepEqual(loads,['lancer']);
    changed=now;
    assert.equal(r.forecastHeld('lancer'),true,'a room opened during the transfer');
    assert.equal(r.forecastHeld('jackal'),false);
    advance(3000);assert.deepEqual(loads,['lancer']);
    assert.equal(r.forecastHeld('lancer'),false);
    finish();await Promise.resolve();
    changed=now;advance(250);assert.deepEqual(loads,['lancer']);
    advance(1550);assert.deepEqual(loads,['lancer','torsas']);
    finish();
});

test('a committed drive drops unused port traffic without blocking actual encounters',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});
    const r=Object.create(SpaceRenderer.prototype),loads=[];
    r.glbShipLoading=new Map();
    r.ensureGlbShipModel=id=>{loads.push(id);r.glbShipLoading.set(id,Promise.resolve());};
    r.preloadGlbShips(['lancer','torsas'],{departure:true});
    r.preloadDockedAtlases();
    t.mock.timers.tick(4000);
    r.prepareDestination([1,2,3]);
    r.setHyperdriveFx('active');
    await Promise.resolve();
    t.mock.timers.tick(6000);
    assert.deepEqual(loads,['lancer'],'no second transfer after leaving the port');
    assert.equal(r.forecastHeld('lancer'),true);
    r.glbShipModels=new Map();
    r.queueTrafficHull({id:'lead',role:'pirate',hostile:true},'lancer',false);
    assert.equal(r.forecastHeld('lancer'),false,'a live hostile promotes the pending model');
    assert.deepEqual(loads,['lancer']);
    r.setHyperdriveFx('none');
    assert.equal(r.forecastHeld('torsas'),false);
});

test('a different departure replaces queued dock traffic',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});
    const r=Object.create(SpaceRenderer.prototype),loads=[];
    r.glbShipLoading=new Map();
    r.ensureGlbShipModel=id=>loads.push(id);
    r.preloadGlbShips(['lancer','torsas'],{departure:true});
    r.preloadDockedAtlases();t.mock.timers.tick(4000);
    r.preloadGlbShips([],{departure:true});
    await Promise.resolve();t.mock.timers.tick(5000);
    assert.deepEqual(loads,['lancer']);
});

test('quiet flight only primes nearby ports and wrecks, cancelling a transfer on departure', async t=>{
    const {LOCATIONS}=await import('../../src/game/data.js');
    const requests=[];
    let port;
    const serviceWorker={controller:{postMessage(message,ports){requests.push(message.file);port=ports[0];}}};
    const previous=Object.getOwnPropertyDescriptor(globalThis,'navigator');
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true,serviceWorker}});
    t.after(()=>{
        if(previous)Object.defineProperty(globalThis,'navigator',previous);
        else delete globalThis.navigator;
        port?.close();
        r.wreckCachePort?.close();
    });
    const eye=new THREE.Vector3(...LOCATIONS.helix.position);
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{
        systemId:'helios-verge',camera:{position:eye},stationColliders:new Map([['helix',{}]]),
        ensureStationModels:async (system,id)=>{requests.push(id); r.stationColliders.set(id,{});}
    });
    for(const now of [0,5000,35000,120000])r.updateWreckCache(now,true);
    assert.deepEqual(requests,[],'no unvisited station or wreck while loitering at Helix');
    eye.fromArray(LOCATIONS.rook.position);
    r.updateWreckCache(130000,true);
    await r.backgroundStationLoad;
    assert.deepEqual(requests,['rook']);
    eye.fromArray(LOCATIONS['mourning-line'].position);
    eye.x+=50000;
    r.updateWreckCache(140000,true);
    assert.match(requests[1],/models\/wrecks\//);
    const cancelled=new Promise(resolve=>{port.onmessage=event=>resolve(event.data);});
    r.systemId='acheron';
    r.updateWreckCache(140001,true);
    assert.equal(await cancelled,'cancel');
});

test('simulator berths wait for the correct system and a plausible approach, career berths load at once',async()=>{
    const {LOCATIONS}=await import('../../src/game/data.js');
    const azure=LOCATIONS.azure, group=new THREE.Group(), requested=[];
    const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{
        arenaFlight:true,systemId:azure.systemId,camera:{position:new THREE.Vector3()},
        locationMeshes:new Map([[azure.id,group]]),
        attachFreightDepot:(root,location)=>requested.push([root===group,location.id])
    });
    renderer.registerFreightDepot(group,azure);
    renderer.approachFreightDepots();
    renderer.systemId='acheron';
    renderer.camera.position.fromArray(azure.position);
    renderer.approachFreightDepots();
    assert.deepEqual(requested,[]);
    renderer.systemId=azure.systemId;
    renderer.camera.position.x+=azure.radius+25000;
    renderer.approachFreightDepots();
    renderer.approachFreightDepots();
    assert.deepEqual(requested,[[true,'azure']]);
    renderer.arenaFlight=false;
    renderer.registerFreightDepot(group,LOCATIONS.vesper);
    assert.deepEqual(requested.at(-1),[true,'vesper']);
});

test('a slow model read defers 4K predictions but visible and targeted hulls start immediately',async t=>{
    const {fetchModelBytes,limitModelPrefetch}=await import('../../src/game/modelDelivery.js');
    t.mock.timers.enable({apis:['setTimeout']});
    let now=1;
    t.mock.method(performance,'now',()=>now);
    t.mock.method(globalThis,'fetch',async()=>{now+=4000;return new Response(new Uint8Array(256*1024));});
    await fetchModelBytes('https://example.invalid/large-ship.glb');
    assert.equal(limitModelPrefetch(),true);
    const r=Object.create(SpaceRenderer.prototype),loads=[];
    r.glbShipModels=new Map();
    r.glbShipLoading=new Map();
    r.ensureGlbShipModel=id=>loads.push(id);
    r.preloadGlbShips(['torsas','lancer'],{departure:true});
    r.preloadDockedAtlases();
    t.mock.timers.tick(5000);
    r.camera={position:new THREE.Vector3()};
    r.tmpPosition=new THREE.Vector3();
    const trader={id:'lane',position:[3500,0,0]};
    r.queueTrafficHull(trader,'lancer',true);
    assert.deepEqual(loads,[]);
    r.targetId=trader.id;
    r.queueTrafficHull(trader,'lancer',true);
    r.targetId=null;
    trader.position[0]=800;
    r.queueTrafficHull(trader,'torsas',true);
    assert.deepEqual(loads,['lancer','torsas']);
    now+=120001;
    assert.equal(limitModelPrefetch(),false);
});
