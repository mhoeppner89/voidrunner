import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
registerHooks({resolve(specifier,context,next){return next(specifier==='three'?new URL('../../vendor/three.module.min.js',import.meta.url).href:specifier,context);}});
const THREE=await import('three');
const {GameSession}=await import('../../src/game/game.js');
const {SpaceRenderer,isAppleTouchDevice,renderBaseWidth,sceneQualityForDevice}=await import('../../src/game/render.js');
const {FrameBudget,flightFrameRate}=await import('../../src/game/frameBudget.js');
const {createRingVolume}=await import('../../src/game/ringVolume.js');
const {createPixelResolveMaterial}=await import('../../src/game/pixelResolve.js');
const {AudioManager}=await import('../../src/game/audio.js');
const {ShipEngineAudio}=await import('../../src/game/audioEngine.js');
const {createNewSave,hydrateSave}=await import('../../src/game/save.js');
const {LOCATIONS}=await import('../../src/game/data.js');

function frameSession(touch=true,powerMode='auto') {
    const s=Object.create(GameSession.prototype);s.save=createNewSave(41);s.save.player.dockedAt=undefined;s.save.settings.powerMode=powerMode;
    s.lastFrame=0;s.simAccumulator=0;s.ships=[];s.deathTimer=0;
    s.ui={isModalOpen:false};s.renderer={touchDevice:touch,renderRevision:0};
    s.input={setGamepadBlocked(blocked){this.gamepadBlocked=blocked;},getActions(){return {};}};s.refreshStoryLine=()=>{};s.updateTutorialRadio=()=>{};
    s.handleActions=()=>{};s.playerStats=()=>({hull:185,afterburnSpeed:100});s.currentNavLocationIds=()=>[];
    s.hyperdriveFxState=()=>({fx:'idle',progress:0});s.lastHudUpdate=Infinity;
    for(const method of ['setHyperdriveFx','updateCamera','setDamageWarning','syncShips','syncProjectiles','syncPickups','render'])s.renderer[method]=()=>{};
    s.precisionAim={update(){}};
    s.audio={calls:0,update(){this.calls++;}};
    s.steps=0;s.draws=[];
    s.updateSimulation=dt=>{s.steps++;s.save.world.time+=dt;};
    s.syncRender=(dt,now)=>{s.draws.push({dt,now});GameSession.prototype.syncRender.call(s,dt,now);};
    return s;
}
test('a drive tap runs once on both a zero-step frame and a six-step catch-up frame',()=>{
    const s=frameSession();
    delete s.handleActions;
    let presses=0;
    s.input.getActions=()=>({autopilot:true});
    s.toggleHyperdrive=()=>++presses;
    s.updateFrame(8);
    assert.equal(s.steps,0);
    assert.equal(presses,1);
    s.updateFrame(108);
    assert.equal(s.steps,6);
    assert.equal(presses,2);
    s.galaxyJump={entrySign:1};
    s.updateFrame(125);
    assert.equal(presses,2,'a tap cannot cancel a physical crossing');
});
test('phone rendering is bounded at 30 fps on 60/90/120 Hz screens without slowing simulation or dropping taps',()=>{
    for(const refresh of [60,90,120]){
        for(const mode of ['auto','battery','performance']){
            const s=frameSession(true,mode);let consumed=false,taps=0;
            s.input.getActions=()=>({fireGroup:!consumed && (consumed=true)});
            s.handleActions=actions=>{if(actions.fireGroup)taps++;};
            for(let frame=1;frame<=refresh*10;frame++)s.updateFrame(frame*1000/refresh);
            const target=mode==='performance'?600:300;
            assert.ok(Math.abs(s.draws.length-target)<=1,`${refresh} Hz ${mode}: ${s.draws.length} draws`);
            assert.equal(s.renderFrameCount,s.draws.length,'benchmark counts actual submissions, not callbacks');
            assert.ok(s.steps>=599 && s.steps<=600,`${s.steps} simulation steps`);
            assert.ok(Math.abs(s.save.world.time-10)<0.02);
            assert.equal(taps,1);
            assert.ok(s.draws.every(draw=>draw.dt>0 && draw.dt<0.06));
        }
    }
    assert.equal(flightFrameRate('auto',false),60);
    const saved=createNewSave(3);saved.settings.powerMode='battery';
    assert.equal(hydrateSave(JSON.parse(JSON.stringify(saved))).settings.powerMode,'battery');
    delete saved.settings.powerMode;
    assert.equal(hydrateSave(JSON.parse(JSON.stringify(saved))).settings.powerMode,'auto');
});
test('phones default to the 30 fps battery cadence and migrate the old Automatic default once',()=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
    const fresh=save=>hydrateSave(JSON.parse(JSON.stringify(save))).settings;
    try{
        globalThis.matchMedia=query=>({matches:query==='(pointer: coarse)'});
        const phone=createNewSave(5);
        assert.equal(phone.settings.powerMode,'battery');
        assert.equal(flightFrameRate(phone.settings.powerMode,true),30);
        // A pre-0.8.2rv save stored Automatic without a default version.
        delete phone.settings.powerDefault;phone.settings.powerMode='auto';
        const migrated=fresh(phone);
        assert.equal(migrated.powerMode,'battery');
        // Choosing Automatic or 60 fps afterwards survives reloads.
        assert.equal(fresh({...phone,settings:{...migrated,powerMode:'auto'}}).powerMode,'auto');
        assert.equal(fresh({...phone,settings:{...migrated,powerMode:'performance'}}).powerMode,'performance');
        delete phone.settings.powerMode;phone.settings.powerMode='performance';
        assert.equal(fresh(phone).powerMode,'performance');
        globalThis.matchMedia=()=>({matches:false});
        const desktop=createNewSave(6);delete desktop.settings.powerDefault;desktop.settings.powerMode='auto';
        assert.equal(fresh(desktop).powerMode,'auto');
    }finally{
        if(original)Object.defineProperty(globalThis,'matchMedia',original);else delete globalThis.matchMedia;
    }
});
test('Apple and Android phones share flight sizing and bloom settings',()=>{
    assert.equal(isAppleTouchDevice({ platform: 'iPhone', userAgent: 'Mozilla/5.0' }), true);
    assert.equal(isAppleTouchDevice({ platform: 'MacIntel', userAgent: 'Macintosh', maxTouchPoints: 5 }), true);
    assert.equal(isAppleTouchDevice({ platform: 'Linux armv8l', userAgent: 'Android', maxTouchPoints: 5 }), false);
    assert.equal(isAppleTouchDevice({ platform: 'MacIntel', userAgent: 'Macintosh', maxTouchPoints: 0 }), false);

    for (const isIOS of [true,false]) for (const qualityMode of ['low','auto','high'])
        assert.equal(renderBaseWidth({qualityMode,isIOS,touchDevice:true,viewportWidth:896}),896);
    assert.equal(sceneQualityForDevice({ qualityMode: 'high', isIOS: true }), 'low', 'iOS high mode uses the low-density environment profile');
    assert.equal(sceneQualityForDevice({ qualityMode: 'high', isIOS: false }), 'high', 'Android high mode keeps its dense environment profile');
    const ios = Object.create(SpaceRenderer.prototype);
    ios.isIOS = true;
    for (const [quality,enabled] of [['low',false],['auto',true],['high',true]]) {
        ios.qualityMode = quality;
        assert.equal(ios.bloomEnabled(),enabled);
    }
    const android = Object.create(SpaceRenderer.prototype);
    android.isIOS = false;
    android.qualityMode = 'high';
    android.lastQualityScale = 1;
    assert.equal(android.bloomEnabled(), true, 'Android keeps the high-fidelity bloom path');
});
test('iPhone High builds the full flight sky and warp field on its bounded scene tier', () => {
    const r = new SpaceRenderer(null, 41, [], [], [], 'high', 'helios-verge', new Map(), [], true);
    r.qualityMode = 'high';
    r.isIOS = true;
    r.sceneQuality = sceneQualityForDevice({qualityMode: r.qualityMode, isIOS: r.isIOS});
    for (const id of ['shardbelt', 'mourning-line']) r.instanceRoots.set(id, new THREE.Group());
    r.nebulaTexture = () => new THREE.Texture();
    r.createFlightSky(41);
    r.createHyperdriveFx();
    assert.equal(r.nebulaMaterials.length, 5);
    assert.deepEqual(r.skyRoot.children.filter(o => o.isPoints).map(o => o.geometry.attributes.position.count), [1450, 70]);
    for (const field of r.instanceRoots.values()) assert.equal(field.children[0].geometry.attributes.position.count, 920);
    r.setHyperdriveFx('active',1,.2);
    assert.equal(r.hyperdriveFxSnapshot().distortion,1);
    r.reducedHyperdriveMotion=true;
    r.setHyperdriveFx('active',1,.2);
    assert.ok(r.hyperdriveFxSnapshot().distortion<.3);
    r.setHyperdriveFx('drop',.4,.1);
    assert.equal(r.hyperdriveFxSnapshot().distortion,0);
    r.setHyperdriveFx('spooling',NaN,NaN);
    assert.ok(r.warpLens.uniforms.warp.value.toArray().every(Number.isFinite));
});
test('Low graphics uses the bounded pixel resolve when the ring volume is inactive',()=>{
    const r=Object.create(SpaceRenderer.prototype);
    r.hullFlashes={update(){}};
    r.contextLost=false;r.isIOS=true;r.qualityMode='low';r.scene=new THREE.Scene();
    r.camera=new THREE.PerspectiveCamera(60,2,0.1,1000);r.viewProjection=new THREE.Matrix4();r.viewFrustum=new THREE.Frustum();
    r.atmosphereShells=[];r.instanceRoots=new Map();r.locationMeshes=new Map();r.ringVolumeEnabled=false;
    r.updateWorldVisuals=()=>{};
    let calls=0;let targetChanges=0;
    r.renderer={setRenderTarget(){targetChanges++;},render(){calls++;}};
    r.renderPixelScene=()=>{r.renderer.setRenderTarget({});r.renderer.render(r.scene,r.camera);r.renderer.setRenderTarget(null);r.renderer.render({},{});};
    r.render();
    assert.equal(calls,2,'iOS submits one scene and one bounded pixel resolve');
    assert.equal(targetChanges,2,'iOS resolves its logical scene target to the framebuffer');
    assert.equal(r.bloomSceneTarget,undefined,'iOS does not allocate an HDR target for ordinary flight');
});
test('paused and hidden flight does no continuous rendering, redraws once on resize, and resumes without catch-up',()=>{
    const s=frameSession();s.updateFrame(17);const draws=s.draws.length,steps=s.steps;
    s.ui.isModalOpen=true;
    for(let now=34;now<=10000;now+=17)s.updateFrame(now);
    assert.equal(s.draws.length,draws);assert.equal(s.steps,steps);
    s.renderer.renderRevision++;s.updateFrame(10017);s.updateFrame(10034);
    assert.equal(s.draws.length,draws+1);assert.equal(s.draws.at(-1).dt,0);
    globalThis.document={hidden:true};const audioCalls=s.audio.calls;
    try {s.updateFrame(60000);assert.equal(s.audio.calls,audioCalls);assert.equal(s.steps,steps);}
    finally {delete globalThis.document;}
    s.ui.isModalOpen=false;s.updateFrame(60017);
    assert.equal(s.draws.length,draws+2);assert.ok(s.steps-steps<=2);
    s.save.player.dockedAt='helix';const dockDraws=s.draws.length;
    s.updateFrame(60100);assert.equal(s.draws.length,dockDraws);
});
test('distant hull prefetch starts after two flight draws on launch and relaunch',()=>{
    const s=frameSession(),allowed=[];
    s.renderer.syncShips=(ships,alpha,time,dt,weather,prefetch)=>allowed.push(prefetch);
    let now=0;
    for(let launch=0;launch<2;launch++){
        s.save.player.dockedAt=undefined;
        for(let callback=0;callback<12;callback++)s.updateFrame(now+=1000/120);
        assert.deepEqual(allowed.splice(0),[false,false,true]);
        s.save.player.dockedAt='helix';
        s.updateFrame(now+=50);
        assert.deepEqual(allowed,[]);
    }
});
test('flight preparation does not run combat or submit flight frames under the loading screen',()=>{
    const s=frameSession();s.flightPrepared=false;let handled=0;
    s.handleActions=()=>handled++;
    for(let now=50;now<=5000;now+=50)s.updateFrame(now);
    assert.equal(s.steps,0,'simulation must wait for flight readiness');
    assert.equal(s.draws.length,0,'warmup is the only renderer active while loading');
    assert.equal(handled,0,'flight actions cannot run while loading');
    assert.equal(s.audio.calls,0,'the flight audio loop waits too');
    s.flightPrepared=true;s.updateFrame(5017);
    assert.ok(s.steps<=2,'loading time must not cause a simulation catch-up');
    assert.equal(s.draws.length,1,'flight starts rendering on the first ready frame');
});
test('High stays at full phone width even in a long fight',()=>{
    const s=frameSession(true,'performance');
    assert.equal(s.save.settings.quality,'high');
    s.qualityScale=1;
    s.renderer.setQualityScale=value=>assert.equal(value,1);
    for(let i=0;i<1000;i++)s.sampleFlightQuality(i*50);
    assert.equal(s.qualityScale,1);
});
test('phone resolution requires sustained pressure and recovers after headroom returns',()=>{
    const s=frameSession(true,'performance');
    s.save.settings.quality='auto';s.qualityScale=1;
    s.renderer.setQualityScale=value=>{s.renderer.lastQualityScale=value;};
    let now=0;
    const run=(frames,hz)=>{for(let i=0;i<frames;i++)s.sampleFlightQuality(now+=1000/hz);};
    run(40,30);
    assert.equal(s.qualityScale,1,'one slow window retains full width');
    s.ui.isModalOpen=true;run(1,1);s.ui.isModalOpen=false;
    run(40,30);
    assert.equal(s.qualityScale,1,'a pause breaks consecutive slow windows');
    run(400,30);
    assert.equal(s.qualityScale,.9,'sustained pressure respects the phone floor');
    run(1600,60);
    assert.equal(s.qualityScale,1,'sustained headroom restores full width');
});
test('one long task per sampling window does not turn a sharp flight into a blurry one',()=>{
    const s=frameSession(true,'performance');s.save.settings.quality='auto';s.qualityScale=1;
    let now=0;
    for(let i=0;i<1800;i++)s.sampleFlightQuality(now+=i%80===0?180:1000/60);
    assert.equal(s.qualityScale,1);
});
test('a failed phone resolution increase backs off and still recovers',()=>{
    const s=frameSession(true,'performance');
    s.save.settings.quality='auto';
    let now=0,changes=0,scale=1;
    s.renderer.setQualityScale=value=>{if(scale!==value)changes++;scale=value;};
    while(now<60000)s.sampleFlightQuality(now+=1000/(scale===1?45:60));
    assert.ok(changes<=5,`reallocated ${changes} times in one minute`);
    assert.equal(scale,.9);
    while(now<120000)s.sampleFlightQuality(now+=1000/60);
    assert.equal(scale,1);
});
test('observer flight uses the same adaptive quality sampling',()=>{
    const s=frameSession();s.save.settings.quality='auto';s.qualityScale=1;s.fpsFrames=0;s.arena={observer:true};
    s.renderer.setQualityScale=value=>{s.renderer.lastQualityScale=value;};
    s.renderer.setCockpitVisible=()=>{};s.renderer.updateObserverCamera=()=>{};
    s.updateObserverFocus=()=>[0,0,0];s.observerViewModel=()=>({});s.ui.updateObserverView=()=>{};
    for(const now of [1,501,1001,1501,2001,2501,3001])GameSession.prototype.syncRender.call(s,.1,now);
    assert.ok(s.qualityScale<1,'a slow observer view should use the existing auto quality governor');
});
test('quantized 60 Hz callbacks submit every refresh at 60 and every second refresh at 30',()=>{
    for(const stamp of [
        i=>Math.floor(i*16.5), // alternating 16/17 ms intervals
        i=>Math.round(i*1000/60),
        i=>Math.round(i*1000/60+2*Math.cos(i*.9)),
    ])for(const fps of [30,60]){
        const budget=new FrameBudget();
        for(let i=0;i<1800;i++)assert.equal(budget.take(stamp(i),fps)!==null,i%(60/fps)===0);
    }
});
test('render scheduling handles jitter and stalls without a burst of queued frames',()=>{
    const budget=new FrameBudget();let frames=0;
    for(let i=0;i<1200;i++)if(budget.take(i*1000/120+Math.sin(i)*0.4,30)!==null)frames++;
    assert.ok(frames>=299 && frames<=301);
    assert.equal(budget.take(100000,30),0.1);
    assert.equal(budget.take(100000,30),null);
    assert.equal(budget.take(100001,60),1/60,'changing mode takes effect immediately');
});
test('moving collision geometry keeps its full simulation rate while cosmetic work is batched',()=>{
    const r=Object.create(SpaceRenderer.prototype);
    r.skyTime=0;r.instanceRoots=new Map([['shardbelt',{visible:true}],['mourning-line',{visible:true}]]);
    r.asteroids=[{moving:true,position:LOCATIONS.shardbelt.position.slice(),velocity:[3,0,0],rotation:[0,0,0],rotationSpeed:[1,0,0]}];
    r.graveyard=[{moving:true,position:[0,0,0],drift:[0,2,0],rotation:[0,0,0],spin:[0,0,1]}];
    r.jumpPointVisuals=[];r.locationMeshes=new Map();
    let cosmetics=0,fxTime=0;
    r.updatePdcTracers=dt=>{cosmetics++;fxTime+=dt;};r.updateWreckNodeInstances=()=>{};r.updateEffects=()=>{};
    for(let i=1;i<=60;i++){r.updateWorld(1/60);if(i%2===0)r.updateWorldVisuals();}
    assert.ok(Math.abs(r.asteroids[0].position[0]-LOCATIONS.shardbelt.position[0]-3)<1e-6);
    assert.ok(Math.abs(r.graveyard[0].position[1]-2)<1e-9);
    assert.ok(Math.abs(r.graveyard[0].rotation[2]-1)<1e-9);
    assert.equal(cosmetics,30);assert.ok(Math.abs(fxTime-1)<1e-9);
    r.updateWorldVisuals();assert.equal(cosmetics,30,'no simulation time means no cosmetic animation work');
});
test('iPhone flight builds Azure’s volume and its full pool of grains and canopy contacts',t=>{
    const canvas={width:1,height:1,getContext(){return {
        canvas:this,drawImage(){},putImageData(){},
        getImageData:(x,y,width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    };}};
    const previous=globalThis.document;
    globalThis.document={createElement:()=>canvas};
    t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
    const r=Object.create(SpaceRenderer.prototype);
    Object.assign(r,{isIOS:true,touchDevice:true,sunDirection:new THREE.Vector3(1,0,0),
        renderer:{capabilities:{getMaxAnisotropy:()=>1}},locationMeshes:new Map(),locationRoot:new THREE.Group(),
        createPixelPanelTexture:()=>new THREE.Texture(canvas),createRingTexture:()=>new THREE.Texture(canvas),
        createAtmosphereMaterial:()=>new THREE.MeshBasicMaterial(),applyWorldSurface(){}});
    r.createPlanet('azure',0,0,0,true);
    assert.equal(r.ringVolumeEnabled,true);
    assert.equal(r.ringParticles.mesh.geometry.attributes.position.count,256+8);
    assert.ok(r.azureRingSurface.parent && r.ringVolume.mesh);
});
test('Apple fades the distant sheet into its depth-clipped volume and culls out-of-view passes',()=>{
    const surface=new THREE.Mesh();surface.material.uniforms={uRingMap:{value:null},uSunDirection:{value:new THREE.Vector3(1,1,0).normalize()},uTint:{value:new THREE.Color()},uPlanetCenter:{value:new THREE.Vector3()}};
    const volume=createRingVolume(surface,100);
    assert.equal(volume.nearWeight(new THREE.Vector3(330,0,2.5)),1,'the exterior edge-on preview keeps the finite rim');
    assert.equal(volume.nearWeight(new THREE.Vector3(800,0,0)),0,'a distant coplanar observer uses the sheet');
    const r=Object.create(SpaceRenderer.prototype);r.camera=new THREE.PerspectiveCamera(60,2.2,0.1,100000);
    r.camera.position.set(0,0,1000);r.viewProjection=new THREE.Matrix4();r.viewFrustum=new THREE.Frustum();
    r.instanceRoots=new Map();r.locationMeshes=new Map([['azure',{visible:true}]]);r.atmosphereShells=[];
    r.hullFlashes={update(){}};
    r.ringVolume=volume;r.ringVolumeEnabled=true;r.hyperdriveFxState='none';r.bloomCamera=new THREE.Camera();
    r.bloomSceneTarget={width:100,height:50,texture:{},depthTexture:{}};r.bloomBlurTargets=[{texture:{}},{texture:{}}];
    const material=()=>({uniforms:{uResolution:{value:new THREE.Vector2()},uDirection:{value:new THREE.Vector2()},tDiffuse:{},uExposure:{},tScene:{},tDepth:{},uNearFar:{value:new THREE.Vector2()},tBloom:{},uStrength:{}}});
    r.bloomCompositeMaterial=createPixelResolveMaterial({shadowBloom:true});r.bloomBrightMaterial=material();r.bloomBlurMaterial=material();r.bloomQuad={};
    r.qualityMode='high';let calls=0;r.renderer={toneMappingExposure:1,setRenderTarget(){},render(){calls++;}};
    r.ringParticles={update(){return false;}};r.isIOS=true;r.ringAttachment={target:{}};
    let paleQuality;
    r.orbitalRing={parent:{visible:true},userData:{update:(cam,time,quality)=>{paleQuality=quality;}}};
    surface.material.uniforms.uPlaneWeight={value:1};r.azureRingSurface=surface;
    r.camera.lookAt(0,0,2000);r.render();assert.equal(paleQuality,'high','Cantle receives the selected phone quality');assert.equal(calls,5,'scene, three bloom passes and composite only');
    calls=0;r.camera.lookAt(0,0,0);r.render();assert.equal(calls,5,'distant ring uses only the sheet');assert.equal(surface.visible,true);
    calls=0;r.camera.position.set(200,0,22);r.camera.lookAt(200,0,0);r.render();
    assert.equal(calls,6,'Apple adds its volume during the approach');
    assert.ok(surface.material.uniforms.uPlaneWeight.value>0 && surface.material.uniforms.uPlaneWeight.value<1);
    calls=0;r.camera.position.set(200,0,0);r.camera.lookAt(200,100,0);r.render();assert.equal(calls,6,'horizontal inside-ring view retains its volume');assert.equal(surface.visible,false);
    calls=0;r.camera.position.set(0,0,150);r.camera.lookAt(0,0,300);r.render();
    assert.ok(r.viewFrustum.intersectsSphere(volume.bounds));
    assert.equal(calls,5,'looking away above the ring skips its full-screen pass');
    r.ringParticles.update=()=>true;r.camera.position.set(200,0,0);calls=0;r.render();
    assert.equal(calls,7,'a lingering cockpit particle still composites over the scene');
    r.ringParticles.update=()=>false;
    r.qualityMode='low';calls=0;r.render();
    assert.equal(calls,3,'Apple keeps its volume with bloom off');
    r.camera.position.set(0,0,150);calls=0;r.render();
    assert.equal(calls,2,'Low uses the scene and colour resolve only');
    assert.equal(r.pixelSceneTarget,undefined,'switching off bloom reuses the existing HDR colour and depth');
    assert.equal(r.bloomCompositeMaterial.uniforms.tScene.value,r.bloomSceneTarget.texture);
    assert.equal(r.bloomCompositeMaterial.uniforms.tDepth.value,r.bloomSceneTarget.depthTexture);
    assert.equal(r.bloomCompositeMaterial.uniforms.uStrength.value,0);
    r.qualityMode='high';calls=0;r.render();
    assert.equal(calls,5);assert.equal(r.bloomCompositeMaterial.uniforms.uStrength.value,.36);
    volume.mesh.geometry.dispose();volume.mesh.material.dispose();
});
test('steady engine settings stop adding audio automation, changes still apply',()=>{
    let calls=0;const parameter=()=>({setTargetAtTime(){calls++;},cancelScheduledValues(){}});
    const loopSource=()=>({playbackRate:parameter(),loopStart:0,loopEnd:2,start(){},stop(){},connect(){},disconnect(){}});
    const manager=Object.create(AudioManager.prototype);Object.assign(manager,{context:{currentTime:0},stationMode:false,play(){},bank:{loopSource}});
    const engine=Object.create(ShipEngineAudio.prototype);
    Object.assign(engine,{manager,spool:0,burn:0,turnLevel:0,lastTurn:0,voices:Array.from({length:8},()=>({gain:{gain:parameter()},source:loopSource()})),
        filter:{frequency:parameter()},rushGain:{gain:parameter()},rushFilter:{frequency:parameter()},hissGain:{gain:parameter()},hissPan:{pan:parameter()}});
    const flight={speed:0.5,turn:0,yaw:0,hyper:false};
    const run=(frames,throttle,burn)=>{for(let i=0;i<frames;i++){manager.context.currentTime+=1/60;engine.update(1/60,throttle,burn,0,0,flight);}};
    // The reactor spools up, then every layer holds its level: no further scheduling.
    run(900,0.5,false);const settled=calls;assert.ok(settled>0&&settled<900,'spool-up schedules a bounded number of targets');
    run(600,0.5,false);assert.equal(calls,settled,'steady flight adds no audio automation');
    assert.equal(engine.voices.filter(v=>v.source).length,6);
    run(1,0.9,true);assert.equal(engine.voices.filter(v=>v.source).length,8);assert.ok(calls>settled,'throttle and afterburner changes still reach the graph');
    // Hostile input (negative or NaN steps, NaN flight state) never reaches an AudioParam.
    const seen=[];for(const voice of engine.voices)voice.gain.gain.setTargetAtTime=value=>{calls++;seen.push(value);};
    engine.update(-0.02,NaN,true,NaN,NaN,{speed:NaN,turn:NaN,yaw:NaN});engine.update(NaN,2,false,5,-3,undefined);
    assert.ok(seen.every(Number.isFinite));assert.ok(engine.spool>=0&&engine.spool<=1&&engine.burn>=0&&engine.burn<=1);
    run(600,0,false);assert.equal(engine.voices.filter(v=>v.source).length,3,'only idle stereo and reactor play in cover');
    // Docking silences every continuous layer at once.
    const before=calls;manager.stationMode=true;engine.silence();assert.ok(calls>=before+10);
});


test('controller menus suppress flight commands and disconnect pauses before simulation',()=>{
    const s=frameSession();
    s.ui.isModalOpen=true;s.updateFrame(17);
    assert.equal(s.input.gamepadBlocked,true);assert.equal(s.steps,0);
    s.ui.isModalOpen=false;s.ui.controller={blocksFlight:true};s.updateFrame(34);
    assert.equal(s.input.gamepadBlocked,true);
    s.ui.controller.blocksFlight=false;s.updateFrame(51);
    assert.equal(s.input.gamepadBlocked,false);
    const steps=s.steps;let notices=0;
    s.ui.showPause=()=>{s.ui.isModalOpen=true;};s.ui.showToast=()=>notices++;
    s.input.getActions=()=>({controllerDisconnected:true});s.updateFrame(68);
    assert.equal(s.ui.isModalOpen,true);assert.equal(s.steps,steps);assert.equal(notices,1);
    s.ui.isModalOpen=false;s.openShipMenu=()=>{s.ui.isModalOpen=true;};
    s.input.getActions=()=>({shipMenu:true});s.updateFrame(85);
    assert.equal(s.ui.isModalOpen,true);assert.equal(s.steps,steps);
});

test('auto promotes sustained headroom and falls back under load with a cooldown', () => {
    const budget = new FrameBudget();
    let now = 0;
    const run = (seconds, hz, cost, touch = true) => {
        const end = now + seconds * 1000;
        while (now < end) {
            now += 1000 / hz;
            const draw = budget.take(now, budget.target('auto', touch)) !== null;
            budget.observe(now, draw ? cost : 1, draw, touch);
        }
    };
    run(14, 60, 13);
    assert.equal(budget.target('auto', true), 30, 'busy submitted frames prevent promotion');
    run(14, 60, 10.5);
    assert.equal(budget.target('auto', true), 60, 'phone shadow refreshes with measured headroom can promote');
    assert.equal(budget.target('battery', true), 30);
    run(2, 35, 5);
    run(4, 60, 5);
    assert.equal(budget.target('auto', true), 60, 'one slow window does not drop a healthy flight');
    run(6, 42, 5);
    assert.equal(budget.target('auto', true), 30, 'missed vsyncs reveal load outside JavaScript');
    run(25, 60, 5);
    assert.equal(budget.target('auto', true), 30, 'brief recovery cannot cause flapping');
    assert.equal(budget.target('performance', true), 60);
    budget.clear();
    run(14, 120, 2, false);
    assert.ok(budget.target('auto', false) >= 119, 'cheap desktop frames follow high refresh');
    budget.clear();
    assert.equal(budget.target('auto', false), 60);
});

test('Auto promotes a light average with occasional expensive phone draws', () => {
    const budget = new FrameBudget();
    let draws = 0;
    for (let tick = 0; tick < 14 * 60; tick++) {
        const now = tick * 1000 / 60;
        const draw = budget.take(now, budget.target('auto', true)) !== null;
        const cost = draw ? (++draws % 7 === 0 ? 14 : 9.5) : 1;
        budget.observe(now, cost, draw, true);
    }
    assert.equal(budget.target('auto', true), 60);
});

test('auto cadence counts delivered frames, and menus cannot skip the cooldown', () => {
    const budget = new FrameBudget();
    let now = 0;
    const promote = (seconds = 14) => {
        for (const end = now + seconds * 1000; now < end;) {
            now += 1000 / 60;
            const draw = budget.take(now, budget.target('auto', true)) !== null;
            budget.observe(now, draw ? 5 : 1, draw, true);
        }
        assert.equal(budget.target('auto', true), 60);
    };
    promote();
    // A 120 Hz panel firing callbacks in a 1, 1, 4 tick rhythm: 60 callbacks
    // but only 40 delivered frames per second.
    const tick = 1000 / 120;
    for (let i = 0; i < 300; i++) {
        now += tick * [1, 1, 4][i % 3];
        const draw = budget.take(now, budget.target('auto', true)) !== null;
        budget.observe(now, draw ? 2 : 1, draw, true);
    }
    assert.equal(budget.target('auto', true), 30, 'missed submissions downshift although callbacks keep coming');
    // Opening the map resets timing each frame; cheap frames afterwards must
    // still wait out the 30 s cooldown.
    budget.reset();
    for (const end = now + 14000; now < end;) {
        now += 1000 / 60;
        const draw = budget.take(now, budget.target('auto', true)) !== null;
        budget.observe(now, draw ? 5 : 1, draw, true);
    }
    assert.equal(budget.target('auto', true), 30, 'cooldown survives a menu reset');
    promote(30);
    budget.restart();
    assert.equal(budget.target('auto', true), 30, 'a new launch starts at the safe rate');
});

test('slightly faster than nominal refresh does not accumulate phase error', () => {
    for (const target of [30, 60]) {
        const budget = new FrameBudget();
        let previous;
        for (let i = 0; i < 3600; i++) {
            const now = Math.round(i * 10000 / 60.02) / 10;
            if (budget.take(now, target) === null) continue;
            if (previous !== undefined) assert.ok(Math.abs(now - previous - 1000 / target) < 0.2);
            previous = now;
        }
    }
});

test('recorded WebKit callbacks keep every 30 fps draw two refreshes apart', () => {
    // Millisecond callback intervals from the two 5.5 s WebKit review traces.
    const traces = [
        '0 18 15 17 16 17 16 18 16 17 16 19 15 19 13 18 16 18 16 17 18 15 17 15 17 18 16 17 17 15 18 17 16 17 19 14 16 19 15 17 19 14 17 17 16 16 18 16 17 16 18 16 17 16 17 17 16 17 17 16 17 17 16 16 19 15 17 17 18 14 18 16 17 17 16 19 13 18 19 15 15 18 18 15 19 15 16 17 15 18 18 16 16 17 16 18 16 18 15 19 15 16 16 16 18 19 15 16 18 15 18 16 15 18 18 16 16 17 18 15 17 17 16 17 15 19 16 17 16 17 17 17 16 17 16 18 16 15 18 17 16 16 19 15 16 19 16 14 18 19 15 16 17 17 17 17 15 18 16 17 17 16 17 19 14 16 19 15 17 17 16 17 17 16 17 16 17 17 16 17 15 19 16 18 16 16 17 17 18 15 17 16 17 16 16 18 19 14 17 18 15 15 19 16 18 15 18 16 15 18 16 16 18 18 16 15 18 15 19 16 19 14 17 17 16 17 18 15 15 19 17 16 16 19 13 19 17 15 18 15 18 18 14 18 17 15 19 16 16 17 18 16 16 18 15 17 17 16 18 16 15 19 16 15 17 19 15 17 17 16 17 18 14 18 17 16 15 18 16 19 16 16 18 16 17 16 17 16 17 17 16 17 16 18 16 17 16 17 17 16 19 15 16 16 18 15 18 17 16 18 16 16 16 18 17 16 17 15 17 16 18 19 15 16 19 18 12 19 16 15 18',
        '0 17 16 17 17 16 19 15 18 15 16 16 18 16 18 15 18 17 16 19 14 17 17 19 14 17 17 16 17 15 18 19 15 15 18 15 19 16 17 18 15 15 18 19 14 17 17 17 15 19 16 16 19 13 18 17 16 17 15 19 15 19 16 16 18 14 18 17 15 17 18 17 16 17 17 15 18 18 14 18 18 15 19 14 17 16 16 18 17 16 17 16 17 17 17 15 18 19 14 17 17 16 17 17 16 17 17 15 17 19 16 17 14 18 19 14 19 15 17 17 16 17 16 19 15 17 16 17 16 17 17 16 17 18 15 19 15 16 17 17 16 17 17 16 19 15 18 15 17 17 16 17 17 16 17 17 16 17 16 17 16 16 18 17 16 19 15 17 15 17 17 17 17 16 17 17 17 16 16 19 15 17 16 17 17 16 17 17 17 17 14 18 16 19 16 15 19 14 18 19 15 16 17 16 17 19 15 16 17 17 17 15 18 16 17 16 16 18 17 16 18 15 16 18 15 18 17 16 17 16 17 17 17 16 17 16 19 16 14 19 16 18 16 16 17 16 16 18 17 16 17 17 16 17 15 18 18 16 16 16 19 15 17 16 17 16 18 16 17 18 15 17 16 18 16 17 16 16 18 15 18 17 15 19 15 16 18 15 17 18 17 16 17 17 16 17 17 16 17 16 17 17 15 18 17 15 19 14 17 18 17 15 18 17 19 14 17 16 16 18 16 18 15 17 19 15 16 19 15 16 17',
    ];
    for (const trace of traces) {
        const budget = new FrameBudget(), intervals = [];
        let now = 0, last;
        for (const elapsed of trace.split(' ').map(Number)) {
            now += elapsed;
            if (budget.take(now, 30) === null) continue;
            if (last !== undefined) intervals.push(now - last);
            last = now;
        }
        assert.ok(intervals.every(ms => Math.round(ms * 60 / 1000) === 2));
        assert.ok(Math.abs(intervals.reduce((a,b) => a+b, 0) / intervals.length - 1000/30) < 0.1);
    }
});

test('a delayed 30 fps frame does not trigger a catch-up draw on the very next refresh',()=>{
    const budget = new FrameBudget();
    const draws = [0,17,33,50,80,96,113,130,147,163,180].filter(time=>budget.take(time,30)!==null);
    assert.deepEqual(draws,[0,33,80,113,147,180]);
});

test('a late launch callback runs only the fixed ticks remaining under the cover',()=>{
    const s=frameSession();
    s.departureHandoff={until:s.save.world.time+3/60};
    let releases=0;
    s.finishDepartureHandoff=()=>{releases++;};
    s.updateFrame(100);
    assert.equal(s.steps,3);assert.equal(releases,1);
});
test('the warp field recycles one instanced column and stops after the drop',()=>{
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{
        scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),touchDevice:true,
    });
    r.createHyperdriveFx();
    const field=r.warpStreaks,seed=field.geometry.attributes.turn;
    assert.ok(field.geometry.isInstancedBufferGeometry);
    const flow=field.material.uniforms.flow.value;
    r.setHyperdriveFx('spooling',.95,.016);
    const before=flow.y;
    r.setHyperdriveFx('active',1,.19);
    const snap=flow.y,clock=flow.x;
    r.setHyperdriveFx('active',1,.5);
    assert.ok(before<flow.y && snap>flow.y && clock!==flow.x);
    r.setHyperdriveFx('interrupt',.6,.02);
    assert.ok(flow.w>.5 && flow.y<1);
    r.setHyperdriveFx('drop',.1,.02);
    assert.ok(flow.y<.02 && flow.z<.1);
    r.setHyperdriveFx('none',0,.02);
    assert.equal(field.visible,false);
    assert.equal(seed.version,0);
});
