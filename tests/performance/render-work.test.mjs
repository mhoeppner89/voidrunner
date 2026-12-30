import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
    return next(specifier === 'three' ? new URL('../../vendor/three.module.min.js', import.meta.url).href : specifier, context);
} });
const THREE = await import('three');
const { FrameTextureUploads, prepareSceneTextures, skipHiddenWorldMatrices, markAttributeSpan, prepareRenderScene, drawWarmupBuffers, finishSubmittedPrograms } = await import('../../src/game/renderWork.js');
const { CanvasSizeCache, observeView, releaseViewObserver } = await import('../../src/game/canvasSizeCache.js');
const { SpaceRenderer } = await import('../../src/game/render.js');

test('all dock views match flight power on iOS without changing desktop or Android preferences',async()=>{
    const {dockPowerPreference}=await import('../../src/game/renderWork.js');
    for (const fallback of ['default','low-power']) {
        assert.equal(dockPowerPreference(fallback,{platform:'iPhone'}),'high-performance');
        assert.equal(dockPowerPreference(fallback,{platform:'MacIntel',maxTouchPoints:5}),'high-performance');
        assert.equal(dockPowerPreference(fallback,{platform:'Linux',userAgent:'Android',maxTouchPoints:5}),fallback);
        assert.equal(dockPowerPreference(fallback,{platform:'MacIntel',maxTouchPoints:0}),fallback);
    }
});

test('WebKit context reuse covers desktop-mode Safari without changing Blink',async()=>{
    const {reuseWebGLContext}=await import('../../src/game/renderWork.js');
    const mac={platform:'MacIntel',maxTouchPoints:0};
    assert.ok(reuseWebGLContext({...mac,userAgent:'AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15'}));
    assert.ok(reuseWebGLContext({platform:'iPhone',userAgent:'AppleWebKit/605.1.15 CriOS/139'}));
    assert.equal(reuseWebGLContext({...mac,userAgent:'AppleWebKit/537.36 Chrome/139 Safari/537.36'}),false);
    assert.equal(reuseWebGLContext({userAgent:'Android AppleWebKit/537.36 Chrome/139'}),false);
    assert.equal(reuseWebGLContext({userAgent:'Gecko/20100101 Firefox/133.0'}),false);
});

test('flight feedback responds smoothly to acceleration and braking without changing flight state',()=>{
 const r=Object.create(SpaceRenderer.prototype),styles={};
 Object.assign(r,{camera:new THREE.PerspectiveCamera(70,1),skyRoot:new THREE.Group(),tmpPrevPos:new THREE.Vector3(),tmpPrevQuat:new THREE.Quaternion(),tmpCurQuat:new THREE.Quaternion(),cockpitZoom:1,cockpit:null,updateDistantInstanceVisibility(){},updateRaceSpeedLines(){},setShellStyle(k,v){styles[k]=v;}});
 const pos=[0,0,0],rotation=[0,0,0,1],angular=[0,0,0],frame=(speed,dt=1/60)=>r.updateCamera(pos,null,rotation,null,angular,speed,false,dt,0);
 frame(0);frame(.05);assert.ok(r.flightCueAccel>0);assert.ok(r.fovTarget>70+.05*2);
 frame(.01);assert.ok(r.flightCueAccel<0);assert.ok(r.fovTarget<70+.01*2);
 r.reducedHyperdriveMotion=true;frame(.2);assert.equal(r.fovTarget,70+.2*2);assert.deepEqual(pos,[0,0,0]);assert.deepEqual(rotation,[0,0,0,1]);
 frame(1,0);assert.equal(r.flightCueAccel,0);
});

function tree() {
    const scene = new THREE.Scene(), parent = new THREE.Group(), branch = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    scene.add(parent); parent.add(branch); branch.add(leaf);
    leaf.position.set(1, 2, 3); leaf.updateMatrix(); leaf.matrixAutoUpdate = false;
    return { scene, parent, branch, leaf };
}
test('hidden roots do no descendant matrix work; waking matches Three exactly', () => {
    const normal = tree(), guarded = tree();
    let visits = 0;
    const original = guarded.leaf.updateMatrixWorld;
    guarded.leaf.updateMatrixWorld = function(force) { visits++; original.call(this, force); };
    skipHiddenWorldMatrices(guarded.branch);
    const fn = guarded.branch.updateMatrixWorld;
    skipHiddenWorldMatrices(guarded.branch);
    assert.equal(guarded.branch.updateMatrixWorld, fn, 'installation is idempotent');
    for (let frame = 0; frame < 120; frame++) {
        for (const t of [normal, guarded]) {
            t.branch.visible = frame % 20 === 0;
            t.parent.position.set(frame, frame / 2, -frame);
            t.parent.rotation.y = frame * .01;
            t.branch.rotation.z = frame * .02;
            t.scene.updateMatrixWorld(true);
        }
        if (guarded.branch.visible)
            assert.deepEqual(guarded.leaf.matrixWorld.elements, normal.leaf.matrixWorld.elements);
    }
    assert.equal(visits, 6, 'only six visible frames update the leaf, not all 120');
    // Reparent while asleep, then reactivate with frozen locals and no force.
    for (const t of [normal, guarded]) {
        const nextParent = new THREE.Group();
        nextParent.position.set(-30, 4, 9); nextParent.rotation.x = .7;
        t.scene.add(nextParent); nextParent.add(t.branch);
        t.parent.matrixAutoUpdate = false;
        t.branch.updateMatrix(); t.branch.matrixAutoUpdate = false;
        t.leaf.position.set(8, 9, 10); t.leaf.updateMatrix();
        t.branch.visible = true;
        t.scene.updateMatrixWorld(false);
    }
    assert.deepEqual(guarded.leaf.matrixWorld.elements, normal.leaf.matrixWorld.elements);
});
test('explicit queries on a hidden root still update world coordinates', () => {
    const t = tree(); skipHiddenWorldMatrices(t.branch); t.branch.visible = false;
    t.parent.position.x = 50; t.branch.position.y = 12;
    assert.deepEqual(t.leaf.getWorldPosition(new THREE.Vector3()).toArray(), [51, 14, 3]);
});
test('guard preserves custom matrix update methods when visible', () => {
    const root = new THREE.Group(); let calls = 0;
    root.updateMatrixWorld = function(force) { calls++; assert.equal(force, true); };
    skipHiddenWorldMatrices(root);
    root.visible = false; root.updateMatrixWorld(true); assert.equal(calls, 0);
    root.visible = true; root.updateMatrixWorld(true); assert.equal(calls, 1);
});
test('upload span merges pending writes and preserves clean attribute versions', () => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(16 * 100), 16);
    a.addUpdateRange(0, 16); a.addUpdateRange(90 * 16, 16);
    const data = a.array.slice();
    markAttributeSpan(a, 20 * 16, 50 * 16);
    assert.deepEqual(a.updateRanges, [{ start: 0, count: 91 * 16 }]);
    assert.deepEqual(a.array, data, 'only transfer bookkeeping changes');
    const version = a.version;
    markAttributeSpan(a, Infinity, 0);
    assert.equal(a.version, version);
    a.clearUpdateRanges(); // emulate successful WebGL upload
    markAttributeSpan(a, 10 * 16, 11 * 16);
    assert.deepEqual(a.updateRanges, [{ start: 160, count: 16 }]);
});
test('interleaved moving debris queues one upload and keeps static matrices unchanged', () => {
    const r = Object.create(SpaceRenderer.prototype);
    r.camera = new THREE.PerspectiveCamera(); r.viewSphere = new THREE.Sphere();
    r.tmpPosition = new THREE.Vector3(); r.tmpScale = new THREE.Vector3();
    r.tmpEuler = new THREE.Euler(); r.tmpQuaternion = new THREE.Quaternion(); r.tmpMatrix = new THREE.Matrix4();
    const pieces = Array.from({ length: 100 }, (_, i) => ({ position: [i, 0, -100], rotation: [0, 0, 0], scale: [1, 1, 1], moving: i % 2 === 1 }));
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), pieces.length);
    r.graveyardBatches = [{ mesh, pieces, renderedPieces: [], originRadius: 2 }];
    r.updateGraveyardInstances(); mesh.instanceMatrix.clearUpdateRanges();
    const before = mesh.instanceMatrix.array.slice();
    for (const piece of pieces) if (piece.moving) piece.position[1] = 1;
    r.updateGraveyardInstances();
    assert.equal(mesh.count, 100);
    assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 16, count: 99 * 16 }]);
    for (let i = 0; i < pieces.length; i++) {
        if (i % 2 === 0) assert.deepEqual(mesh.instanceMatrix.array.slice(i * 16, (i + 1) * 16), before.slice(i * 16, (i + 1) * 16));
        else assert.equal(mesh.instanceMatrix.array[i * 16 + 13], 1);
    }
});
test('a late native observer delivery cannot reopen a retired view or reach a new one', () => {
    class Observer {
        constructor(callback) { this.deliver = callback; }
        disconnect() { this.detached = true; }
        observe(target) { this.detached = false; this.target = target; }
    }
    const canvas = {}, calls = [];
    const room = observeView(entries => calls.push(entries[0]), Observer);
    room.observe(canvas);
    room.deliver(['room'], room);
    room.disconnect();
    room.observe(canvas);
    room.deliver(['remount'], room);
    releaseViewObserver(room);
    assert.ok(room.detached);
    const next = observeView(entries => calls.push(entries[0]), Observer);
    next.observe(canvas);
    assert.equal(room.deliver, next.deliver, 'the browser holds a shared callback with no view closure');
    room.deliver(['stale'], room);
    next.deliver(['next'], next);
    releaseViewObserver(next);
    assert.deepEqual(calls, ['room', 'remount', 'next']);
});

test('HUD sizing reads layout once, then handles resize, hidden state, and disconnect', () => {
    let callback, observed, disconnected = false, reads = 0;
    const canvas = { get clientWidth() { reads++; return 150; }, get clientHeight() { reads++; return 110; } };
    class Observer {
        constructor(cb) { callback = cb; }
        observe(c) { observed = c; }
        disconnect() { disconnected = true; }
    }
    const cache = new CanvasSizeCache(Observer);
    for (let i = 0; i < 300; i++) assert.deepEqual(cache.get(canvas), { width: 150, height: 110 });
    assert.equal(observed, canvas); assert.equal(reads, 2);
    callback([{ target: canvas, contentRect: { width: 211.6, height: 98.2 } }]);
    assert.deepEqual(cache.get(canvas), { width: 212, height: 98 }); assert.equal(reads, 2);
    callback([{ target: canvas, contentRect: { width: 0, height: 0 } }]);
    assert.deepEqual(cache.get(canvas), { width: 0, height: 0 });
    cache.disconnect(); assert.equal(disconnected, true);
    cache.get(canvas); assert.equal(reads, 4);
});
test('HUD sizing keeps the live-layout fallback on browsers without ResizeObserver', () => {
    const canvas = { clientWidth: 100, clientHeight: 80 }, cache = new CanvasSizeCache(null);
    assert.equal(cache.get(canvas).width, 100);
    canvas.clientWidth = 200; assert.equal(cache.get(canvas).width, 200);
});


test('timing projections stay put, fade and transfer picking on a pass and retry',async()=>{
    const { CourseGates, syncTimingGates } = await import('../../src/game/courseGates.js');
    const gates=new CourseGates(),pair=new THREE.Group();
    pair.add(gates.create('first'),gates.create('second'));
    pair.userData.spacing=8;
    for(const index of [0,1,0]){
        gates.clock.value+=1;
        pair.position.z=index*8;
        syncTimingGates(pair,index);
        pair.children.forEach((g,i)=>{
            assert.equal(g.getWorldPosition(new THREE.Vector3()).z,8*i);
            assert.equal(g.children[0].raycast===THREE.Mesh.prototype.raycast,i===index);
            const u=g.userData.uniforms;
            assert.equal(u.changedAt.value,gates.clock.value);
            if(i===index)assert.equal(u.power.value,1);
            if(i===0 && index===1){
                assert.equal(u.fromPower.value,1);
                assert.equal(u.power.value,0);
            }
        });
    }
    gates.dispose();
});

test('all races show only the next five rings, with distinct next/following colors, and reuse their pool',()=>{
    const r=Object.create(SpaceRenderer.prototype);
    r.scene=new THREE.Scene();r.raceGateMeshes=[];r.raceShortcutMeshes=[];
    r.radialTexture=()=>null;
    const gates=Array.from({length:80},(_,i)=>({position:[i*100,0,0],direction:[1,0,0],radius:40,kind:i===79?'finish':'mandatory'}));
    r.syncRaceGates(gates,10);
    assert.deepEqual(r.raceGateMeshes.flatMap((g,i)=>g.visible?[i]:[]),[10,11,12,13,14]);
    assert.equal(r.raceGateMeshes[10].children[0].material.color.getHex(),0x3dff6e);
    assert.equal(r.raceGateMeshes[11].children[0].material.color.getHex(),0xffd24a);
    assert.ok([12,13,14].every(i=>r.raceGateMeshes[i].children[0].material.color.getHex()===0x9aa6b0));
    const [field]=r.raceGateMeshes[10].children;
    const [preview]=r.raceGateMeshes[11].children;
    assert.equal(r.raceGateMeshes[10].children.length,1);
    assert.ok(preview.geometry.index.count<field.geometry.index.count/4);
    assert.equal(preview.geometry,r.raceGateMeshes[12].children[0].geometry);
    assert.equal(field.material.uniforms.clock,preview.material.uniforms.clock);
    assert.equal(field.material.depthWrite,false);
    assert.equal(field.material.blending,THREE.AdditiveBlending);
    assert.equal(field.material.forceSinglePass,true);
    assert.notEqual(field.raycast,THREE.Mesh.prototype.raycast);
    const pool=[...r.raceGateMeshes];r.syncRaceGates(gates,40);
    assert.equal(r.raceGateMeshes[40].children[0].geometry,field.geometry);
    assert.equal(r.raceGateMeshes.length,80);
    assert.ok(r.raceGateMeshes.every((g,i)=>g===pool[i]),'gate changes reuse existing meshes');
    assert.equal(r.raceGateMeshes.filter(g=>g.visible).length,5);
    r.syncRaceGates(gates,78);
    assert.deepEqual(r.raceGateMeshes.flatMap((g,i)=>g.visible?[i]:[]),[78,79]);
    assert.equal(r.raceGateMeshes[79].children[0].material.color.getHex(),0xffd24a,'finish still follows the upcoming color');
    r.syncRaceGates(gates,79);
    assert.equal(r.raceGateMeshes[79].children[0].material.color.getHex(),0x3dff6e,'finish becomes green when next');
    assert.equal(r.raceGateMeshes[79].userData.uniforms.finish.value,1);
    assert.equal(r.raceGateMeshes[78].userData.uniforms.finish.value,0);
    r.syncRaceGates(gates,80);
    assert.equal(r.raceGateMeshes.filter(g=>g.visible).length,0);
    r.syncRaceGates(gates.slice(0,16),0);
    assert.equal(r.raceGateMeshes.filter(g=>g.visible).length,5,'small legacy courses follow the same five-ring rule');
});

test('race boost markers and peripheral streaks reuse bounded pools and clear after racing',()=>{
 const r=Object.create(SpaceRenderer.prototype);r.scene=new THREE.Scene();r.camera=new THREE.PerspectiveCamera(80,1.6);r.scene.add(r.camera);r.skyTime=10;
 const pickups=Array.from({length:3},(_,i)=>({index:i,position:[i*300,0,0],pathDistance:i*300+100,direction:[0,0,1]}));
 r.syncRaceBoosts(pickups,new Set());assert.equal(r.raceBoostMeshes.filter(m=>m.visible).length,3);const refs=[...r.raceBoostMeshes];
 r.syncRaceBoosts(pickups,new Set([1]));assert.equal(r.raceBoostMeshes[1].visible,false);
 r.syncRaceBoosts([]);assert.ok(r.raceBoostMeshes.every(m=>!m.visible));r.syncRaceBoosts(pickups);assert.ok(r.raceBoostMeshes.every((m,i)=>m===refs[i]));
 r.raceSpeedIntensity=1;r.updateRaceSpeedLines(1/60);const geometry=r.raceSpeedLines.geometry,buffer=geometry.attributes.position.array;
 for(let i=0;i<60;i++){r.skyTime+=1/60;r.updateRaceSpeedLines(1/60);}
 assert.equal(r.raceSpeedLines.geometry,geometry);assert.equal(geometry.attributes.position.array,buffer);assert.equal(buffer.length,32*6);
 r.raceSpeedIntensity=0;r.updateRaceSpeedLines(1/60);assert.equal(r.raceSpeedLines.visible,false);
 r.raceSpeedIntensity=1;r.reducedHyperdriveMotion=true;r.updateRaceSpeedLines(1/60);assert.equal(r.raceSpeedLines.visible,false);
});

test('flight warmup compiles world materials only for their linear scene target and restores the current target',async()=>{
    const hdr={},previous={},compiled=[],warmup=new THREE.Group();let target=previous,initialized=0;
    const s=Object.create(SpaceRenderer.prototype);
    Object.assign(s,{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),isIOS:false,
        bloomSceneTarget:hdr,bloomEnabled:()=>true,prepareCombatWarmup:()=>warmup,
        renderer:{info:{programs:[{getUniforms:()=>initialized++}]},getRenderTarget:()=>target,setRenderTarget:value=>target=value,
            compileAsync:async()=>{compiled.push(target);}}});
    await s.prepareActiveScene();
    assert.deepEqual(compiled,[hdr,hdr]);assert.equal(target,previous);assert.equal(initialized,1);
    assert.equal(warmup.parent,null);assert.equal(s.pendingShaderCompiles.size,0);
    compiled.length=0;s.isIOS=true;s.bloomSceneTarget=undefined;s.bloomEnabled=()=>false;
    s.renderer.domElement={width:640,height:360};
    await s.prepareActiveScene();
    assert.deepEqual(compiled,[s.pixelSceneTarget,s.pixelSceneTarget,null],'Low prepares both world variants and the pixel resolve');
    assert.equal(s.pixelQuad.material,s.pixelResolveMaterial);
    s.pixelSceneTarget.dispose();s.pixelResolveMaterial.dispose();s.pixelQuad.geometry.dispose();
});


test('off-scene postprocess and planetary ring passes are prepared before flight',async()=>{
    const s=Object.create(SpaceRenderer.prototype),hdr={},blurA={},blurB={},calls=[];
    const material={},quad={material},bright={},blur={},composite={},volume={},particles={};let target=null;
    Object.assign(s,{scene:new THREE.Scene(),camera:{},bloomCamera:{},isIOS:false,
        bloomSceneTarget:hdr,bloomBlurTargets:[blurA,blurB],bloomQuad:quad,
        bloomBrightMaterial:bright,bloomBlurMaterial:blur,bloomCompositeMaterial:composite,
        ringVolumeEnabled:true,ringVolume:{mesh:volume},ringParticles:{mesh:particles},
        bloomEnabled:()=>true,prepareCombatWarmup:()=>new THREE.Group(),
        renderer:{getRenderTarget:()=>target,setRenderTarget:value=>target=value,
            compileAsync:async object=>{calls.push({object,material:object.material,target});}}});
    await s.prepareActiveScene();
    assert.deepEqual(calls.map(call=>call.target),[hdr,hdr,blurA,blurB,null,hdr,hdr]);
    assert.deepEqual(calls.slice(2,5).map(call=>call.material),[bright,blur,composite]);
    assert.equal(calls[5].object,volume);assert.equal(calls[6].object,particles);
    assert.equal(quad.material,material);assert.equal(target,null);
    calls.length=0;s.isIOS=true;
    await s.prepareActiveScene();
    assert.deepEqual(calls.map(call=>call.target),[hdr,hdr,blurA,blurB,null,hdr,hdr]);
    assert.deepEqual(calls.slice(5).map(call=>call.object),[volume,particles]);
    assert.equal(s.pixelSceneTarget,undefined,'Apple bloom uses the shared HDR scene');

});

test('a late streamed model waits once more on the original shader links, unless cancelled',async t=>{
    let time=0;
    t.mock.method(performance,'now',()=>time);
    for(const mode of ['late','cancel','stall']){
        let flushed=0,compiled=0;
        const program={isReady:()=>true};
        const renderer={
            info:{programs:[program]},getRenderTarget(){},setRenderTarget(){},
            compile(){compiled++;},extensions:{has:()=>true},
            getContext:()=>({flush(){if(!flushed++ || mode==='stall')time+=9000;}}),
        };
        const ready=await prepareRenderScene(renderer,{traverse(){}},{},{},{
            retryLink:true,appleDriver:false,shouldCancel:()=>mode==='cancel' && flushed>0,
        });
        assert.equal(ready,mode==='late');
        assert.equal(flushed,mode==='cancel'?1:2);
        assert.equal(compiled,1);
    }
});

test('exterior links share the real lights, yield with the canvas restored and stop with the film', async t => {
    let ms=0;
    t.mock.method(performance,'now',()=>ms);
    for (const cancel of [false,true]) {
        const scene=new THREE.Scene(), lamp=new THREE.PointLight(), ship=new THREE.Group();
        const hull=new THREE.Mesh(), glass=new THREE.Mesh(), jet=new THREE.Sprite();
        scene.add(lamp,ship); ship.add(hull,jet); hull.add(glass);
        const view={}, exterior={}, links=[], uniforms=[], camera=new THREE.Camera();
        let target=view, frames=0;
        const renderer={
            extensions:{has:()=>true}, getRenderTarget:()=>target, setRenderTarget:t=>{target=t;},
            info:{programs:[]},
            compile(batch,eye,lights) {
                assert.equal(target,exterior);assert.equal(eye,camera);assert.equal(lights,scene);
                const lamps=[];
                const look=node=>{if(node.isLight)lamps.push(node);};
                lights.traverseVisible(look);batch.traverseVisible(look);
                assert.deepEqual(lamps,[lamp]);
                batch.traverse(node=>{
                    links.push(node); ms+=2;
                    this.info.programs.push({isReady:()=>true,getUniforms:()=>uniforms.push(node)});
                });
            },
        };
        const ready=await prepareRenderScene(renderer,scene,camera,exterior,{
            appleDriver:false,shouldCancel:()=>cancel && frames===2,
            nextFrame:async()=>{frames++;assert.equal(target,view);assert.equal(glass.parent,hull);},
        });
        assert.equal(ready,!cancel);
        assert.equal(frames,2);assert.equal(target,view);
        assert.deepEqual(links,cancel?[hull,glass]:[hull,glass,jet]);
        assert.deepEqual(uniforms,cancel?[]:links);
    }
});

test('a later Apple submission pushes the quiet period past the first deadline',async()=>{
const flush=[],queries=[];let current;
const renderer={getRenderTarget(){},setRenderTarget(){},getContext:()=>({flush(){flush.push(performance.now());}}),compile(){},extensions:{has:()=>true},get info(){return {programs:[current]};}};
const scene={traverse(){}},run=(label,timeoutMs)=>{current={isReady:()=>{queries.push([label,performance.now()-flush.at(-1)]);return true;}};return prepareRenderScene(renderer,scene,{},{},{appleDriver:true,timeoutMs});};
const first=run('first',110);
await new Promise(r=>setTimeout(r,70));const next=run('second',1000);
assert.deepEqual(await Promise.all([first,next]),[false,true]);
assert.deepEqual(queries.map(([label])=>label),['second']);
});

test('flight waits for both drone coverage programs even when an older link exceeds the asset timeout', async () => {
    const owner = Object.create(SpaceRenderer.prototype), scene = new THREE.Scene();
    const root = new THREE.Group(), drone = new THREE.Group();
    drone.name = 'drone:warm-pdc';
    const lamp = new THREE.Mesh(), plating = new THREE.Mesh();
    plating.material.alphaHash = true;
    drone.add(lamp, plating); root.add(drone);
    const variants = [], uniforms = [];
    let release = false, done = false, submitted;
    const submittedBoth = new Promise(resolve => { submitted = resolve; });
    const slow = {isReady: () => release, getUniforms: () => uniforms.push('first')};
    const fast = {isReady: () => true, getUniforms: () => uniforms.push('last')};
    Object.assign(owner, {
        scene, camera: new THREE.PerspectiveCamera(), combatWarmupRoot: root, bloomSceneTarget: {},
        prepareCombatWarmup: () => root, bloomEnabled: () => true,
        renderer: {
            info: {programs: [slow, fast]}, extensions: {has: () => true},
            getRenderTarget: () => null, setRenderTarget() {},
            compile() {
                variants.push([lamp.material.alphaHash, plating.material.alphaHash]);
                if (variants.length === 4) submitted();
            },
        },
    });
    const preparation = owner.prepareActiveScene({timeoutMs: 1000, assetTimeoutMs: 1}).then(() => { done = true; });
    await submittedBoth;
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepEqual(variants, [[false,true],[true,false],[false,true],[true,false]]);
    assert.equal(done, false);
    assert.deepEqual(uniforms, []);
    release = true;
    await preparation;
    assert.deepEqual(uniforms, ['first','last']);
    assert.equal(lamp.material.alphaHash, false);
    assert.equal(plating.material.alphaHash, true);
    for (const mesh of [lamp, plating]) { mesh.material.dispose(); mesh.geometry.dispose(); }
});

test('hidden draws submit one instance and intersect each original material group with the draw range', () => {
    const geometry = new THREE.BoxGeometry(), mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 12);
    geometry.setDrawRange(6, 12);
    const groups = [{start: 3, count: 4}, {start: 12, count: 6}], seen = [];
    const auxiliary = {}, full = {start: 0, count: 36};
    const submit = (camera, scene, g, paint, item, group) => {
        if (scene === auxiliary) {
            assert.equal(group, full); assert.equal(item.count, 12);
            return;
        }
        assert.equal(g, geometry); assert.equal(item.count, 1);
        seen.push([group.start, group.count]);
        if (group.start === 12) throw Error('interrupted draw');
    };
    const renderer = {renderBufferDirect: submit, render(scene, camera) {
        this.renderBufferDirect(camera, auxiliary, geometry, mesh.material, mesh, full);
        for (const group of groups) this.renderBufferDirect(camera, scene, geometry, mesh.material, mesh, group);
    }};
    assert.throws(() => drawWarmupBuffers(renderer, {}, {}), /interrupted draw/);
    assert.deepEqual(seen, [[6, 1], [12, 3]]);
    assert.equal(renderer.renderBufferDirect, submit); assert.equal(mesh.count, 12);
    assert.deepEqual(geometry.drawRange, {start: 6, count: 12});
    mesh.material.dispose(); geometry.dispose(); mesh.dispose();
});

test('the fallback drains links added during reflection and skips already prepared GPU handles', async () => {
    const seen = [], programs = [];
    const arrived = {program: {}, isReady: () => true, getUniforms() { seen.push('arrival'); }};
    programs.push({program: {}, isReady: () => true, getUniforms() { seen.push('initial'); programs.push(arrived); }});
    const renderer = {info: {programs}};
    assert.ok(await finishSubmittedPrograms(renderer, () => false));
    assert.deepEqual(seen, ['initial','arrival']);
    assert.ok(await finishSubmittedPrograms(renderer, () => false));
    assert.equal(seen.length, 2);
    assert.equal(await finishSubmittedPrograms(renderer, () => true), false);
});

test('flight veil releases on a stalled link, pending traffic, or a backgrounded tab', async () => {
    const original=globalThis.document,doc=new EventTarget();
    globalThis.document=doc;
    try {
        for(const reason of ['shader','traffic','hidden']){
            doc.hidden=false;
            const owner=Object.create(SpaceRenderer.prototype),root=new THREE.Group(),never=new Promise(()=>{});
            let draws=0,submitted;
            const started=new Promise(resolve=>{submitted=resolve;});
            Object.assign(owner,{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),bloomSceneTarget:{},
                prepareCombatWarmup:()=>root,bloomEnabled:()=>true,prepareSceneBuffers(){draws++;},
                pendingTrafficWarmups:reason==='traffic'?new Set([never]):undefined,
                renderer:{info:{programs:[]},getRenderTarget(){},setRenderTarget(){},compile(){}},
                async compileFlightMaterials(target,cancel){
                    submitted();
                    if(reason==='traffic')return true;
                    while(!cancel())await new Promise(r=>setTimeout(r,1));
                    return false;
                }});
            const ready=owner.prepareActiveScene({timeoutMs:reason==='hidden'?5000:25});
            await started;
            if(reason==='hidden'){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));}
            assert.equal(await ready,false);
            assert.equal(root.parent,null);
            assert.equal(draws,reason==='traffic'?1:0);
            await new Promise(resolve=>setTimeout(resolve,5));
            assert.equal(owner.pendingShaderCompiles.size,0);
        }
    } finally { if(original)globalThis.document=original;else delete globalThis.document; }
});

test('streamed traffic stays outside the scene until its own links and buffers are ready', async()=>{
    const r=Object.create(SpaceRenderer.prototype),scene=new THREE.Scene(),root=new THREE.Group(),mesh=new THREE.Mesh();
    let linked=false,submitted,uploaded=false;
    const began=new Promise(resolve=>{submitted=resolve;});
    scene.add(root);
    Object.assign(r,{scene,combatWarmupRoot:root,camera:new THREE.PerspectiveCamera(),
        prepareTrafficWarmup(stage){stage.add(mesh);},
        renderer:{getRenderTarget(){},setRenderTarget(){},shadowMap:{},extensions:{has:()=>true},
            compile(){submitted();},info:{programs:[{isReady:()=>linked,getUniforms(){assert.ok(linked);}}]}},
        prepareTrafficBuffers(stage){assert.equal(stage.parent,null);uploaded=true;}});
    const ready=r.prepareNewTrafficModel('mule',{});
    await began;
    assert.equal(scene.getObjectById(mesh.id),undefined);
    assert.equal(r.detachedTrafficStages.size,1);
    linked=true;await ready;
    assert.equal(scene.getObjectById(mesh.id),undefined,'a stage cannot introduce a new lighting variant into an ongoing hidden draw');
    Object.assign(r,{prepareCombatWarmup:()=>root,bloomEnabled:()=>true,bloomSceneTarget:{},
        compileFlightMaterials:async()=>true,prepareSceneBuffers(){assert.equal(scene.getObjectById(mesh.id),undefined);}});
    await r.prepareActiveScene();
    assert.equal(root.getObjectById(mesh.id),mesh);
    assert.equal(root.parent,null);
    assert.equal(r.detachedTrafficStages.size,0);
    assert.ok(uploaded);r.stationWarmupTarget.dispose();mesh.geometry.dispose();mesh.material.dispose();
});

test('flight retains tangent, RGBA and instanced program layouts and shares ordinary mesh submissions',async()=>{
    const r=Object.create(SpaceRenderer.prototype),scene=new THREE.Scene(),material=new THREE.MeshStandardMaterial();
    const make=()=>new THREE.Mesh(new THREE.BoxGeometry(),material);
    const plain=make(),duplicate=make(),tangent=make(),rgba=make(),instanced=new THREE.InstancedMesh(plain.geometry,material,2);
    tangent.geometry.computeTangents();rgba.geometry.setAttribute('color',new THREE.Float32BufferAttribute([1,1,1,1],4));
    const sun=new THREE.DirectionalLight();scene.add(sun,plain,duplicate,tangent,rgba,instanced);
    const calls=[];
    Object.assign(r,{scene,camera:new THREE.PerspectiveCamera(),renderer:{info:{programs:[]},getRenderTarget(){},setRenderTarget(){},
        compile(batch,camera,lighting){
            const lights=[];lighting.traverseVisible(o=>{if(o.isLight)lights.push(o);});assert.deepEqual(lights,[sun]);
            calls.push([...batch.children]);
        }}});
    await r.compileFlightMaterials({});
    assert.equal(calls.length,2);
    for(const batch of calls)assert.deepEqual(batch,[plain,tangent,rgba,instanced]);
    for(const mesh of [plain,duplicate,tangent,rgba])mesh.geometry.dispose();
    instanced.dispose();material.dispose();
});

test('a stalled cockpit import releases the loading screen and can still finish later',async t=>{
    const {SHADER_WARMUP_TIMEOUT_MS}=await import('../../src/game/renderWork.js');
    t.mock.timers.enable({apis:['setTimeout']});
    const calls=[];
    let resume;
    const pending=new Promise(resolve=>{resume=resolve;});
    const renderer={cockpitDesign:'opus',prepareInteriorRig:()=>pending};
    const art={shipId:'speedster',ensurePainting(){calls.push('fallback');return new Promise(()=>{});}};
    const ready=SpaceRenderer.prototype.prepareInterior.call(renderer,art);
    t.mock.timers.tick(SHADER_WARMUP_TIMEOUT_MS-1);
    assert.deepEqual(calls,[]);
    t.mock.timers.tick(1);
    await ready;
    assert.deepEqual(calls,['fallback']);
    resume({select:async(design,ship)=>calls.push([design,ship])});
    await Promise.resolve();
    assert.deepEqual(calls,['fallback',['opus','speedster']]);
});

test('a slow previous cockpit cannot switch the current seat to a painting',async t=>{
    const {SHADER_WARMUP_TIMEOUT_MS}=await import('../../src/game/renderWork.js');
    t.mock.timers.enable({apis:['setTimeout']});
    const renderer={cockpitDesign:'opus',prepareInteriorRig:()=>new Promise(()=>{})};
    const art={shipId:'speedster',ensurePainting(){assert.fail('stale fallback');}};
    const ready=SpaceRenderer.prototype.prepareInterior.call(renderer,art);
    renderer.interiorHull='scrapper';
    t.mock.timers.tick(SHADER_WARMUP_TIMEOUT_MS);
    await ready;
});

test('a fresh Arena picker prepares shared controls without building the default hull',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const calls=[];
    const run={wave:0,phase:'prepare',hullChosen:false};
    const session={save:{arenaRun:run,player:{shipId:'wayfarer'}},arena:{run:true},ships:[],
        ui:{cockpitArtwork:{shipId:'wayfarer'}},prepareRunRoom(){},
        renderer:{cockpitDesign:'opus',prepareInteriorRig:async()=>calls.push('rig'),
            prepareInterior:async art=>calls.push(art.shipId),updateCamera(){},syncShips(){},
            syncProjectiles(){},syncPickups(){},async prepareActiveScene(){return false;},render(){}}};
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.deepEqual(calls,['rig']);
    run.hullChosen=true;
    session.ui.cockpitArtwork.shipId=session.save.player.shipId='speedster';
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.deepEqual(calls,['rig','speedster']);
});

test('leaving during the first scene compilation releases the renderer and cancels presentation',async t=>{
    const {GameSession}=await import('../../src/game/game.js');
    const cancel=globalThis.cancelAnimationFrame;
    globalThis.cancelAnimationFrame=()=>{};
    t.after(()=>{if(cancel)globalThis.cancelAnimationFrame=cancel;else delete globalThis.cancelAnimationFrame;});
    let resume,started,disposals=0;
    const waiting=new Promise(resolve=>{started=resolve;});
    const compiled=new Promise(resolve=>{resume=resolve;});
    const session={active:true,save:{player:{}},ships:[],ui:{},pdcAssignments:new Map(),
        audio:{dispose(){}},clearCombatDebris(){},recallMiningDrones(){},recallPdcDrones(){},
        renderer:{canvas:{removeEventListener(){}},updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},
            prepareActiveScene(){started();return compiled;},
            dispose(){disposals++;},render(){assert.fail('stale presentation');}}};
    const preparation=GameSession.prototype.prepareFlightScene.call(session);
    await waiting;
    GameSession.prototype.dispose.call(session,{persist:false});
    assert.equal(session.renderer,undefined);
    assert.equal(disposals,1);
    resume(true);
    await preparation;
    assert.ok(!session.flightPrepared);
});

test('a session that times out releases flight before its next visible render',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    let draws=0;
    const session={save:{player:{},settings:{}},ships:[],renderer:{updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},
        async prepareActiveScene(){return false;},render(){draws++;}}};
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.ok(session.flightPrepared);
    assert.equal(draws,0);
    session.renderer.prepareActiveScene=async()=>true;
    await GameSession.prototype.prepareFlightScene.call(session);assert.equal(draws,1);
});

test('a saved flight inside a discovery draws the stand-in without waiting for a stalled download',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const order=[];
    const position=[42,7,17];
    const session={save:{player:{position},settings:{}},ships:[],mailSolids:[],
        warmMailArt(location){
            assert.equal(location,position);
            this.mailArtReady=new Promise(()=>{});
            order.push('stream');
        },
        syncMailArt(){order.push('silhouette');},
        renderer:{updateCamera(){order.push('camera');},syncShips(){},syncProjectiles(){},syncPickups(){},
            async prepareActiveScene(){order.push('compile');return true;},render(){order.push('draw');}}};
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.ok(session.flightPrepared);
    assert.deepEqual(order,['stream','camera','silhouette','compile','draw']);
});

test('multiplayer prepares the selected arena and finishes its first frame before reporting ready',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const actors=[{variant:'kestrel'},{variant:'scrapper'}], events=[];
    let submit,finish;
    const drawing=new Promise(resolve=>{submit=resolve;});
    const submitted=new Promise(resolve=>{finish=resolve;});
    const session={save:{player:{}},ships:[],flightPrepared:false,
        arena:{site:'shardbelt',multiplayer:{warmupActors:()=>actors}},
        renderer:{
            updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},
            ensureGlbShipModel(variant){events.push(variant);},
            startTrafficLinks(){events.push('links');},
            async prepareArenaWave(roster,site,retry,initial){
                assert.equal(roster,actors);
                assert.equal(retry,false);
                assert.equal(initial,true);
                events.push(site);
                return true;
            },
            render(){events.push('draw');},
            async finishArenaFrame(){submit();await submitted;events.push('finished');},
        }};
    const preparation=GameSession.prototype.prepareFlightScene.call(session);
    await drawing;
    assert.equal(session.flightPrepared,false);
    finish();
    await preparation;
    assert.deepEqual(events,['kestrel','scrapper','links','shardbelt','draw','finished']);
    assert.equal(session.flightPrepared,true);
});

test('a docked warmup that misses its deadline schedules recovery after the dock opens',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const events=[];
    const session={save:{player:{dockedAt:'helix'}},ships:[],renderer:{updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},
        async prepareActiveScene(){return false;},restoreDockView(){assert.ok(session.flightPrepared);events.push('recover');},
        render(){events.push('draw');}}};
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.deepEqual(events,['recover']);
});

test('a reset during initial dock preparation finishes retained traffic before the dock opens',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const events=[];
    const r=Object.create(SpaceRenderer.prototype);
    const session={save:{player:{dockedAt:'helix'}},ships:[],renderer:r};
    Object.assign(r,{updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},ensureStationModels(){},preloadGlbShips(){},
        preloadDockedAtlases(){},render(){events.push('draw');},markVisibleShipsPresented(){},
        glbShipLoading:new Map(),glbShipModels:new Map(),unlinkedShipModels:new Map(),glbRetryAt:new Map(),
        async prepareActiveScene(){
            if(this.contextGeneration){assert.equal(session.flightPrepared,undefined);events.push('recover');return true;}
            this.contextGeneration=1;this.unlinkedShipModels.set('drover',{});return false;
        },
        ensureGlbShipModel(id){this.unlinkedShipModels.delete(id);this.glbShipLoading.set(id,Promise.resolve().then(()=>events.push(id)));},
        restoreDockView(){assert.fail('complete startup recovery should keep the dock ready');}});
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.deepEqual(events,['drover','recover','draw']);
    assert.ok(session.flightPrepared);
});

test('a late dock checks the GPU queue before diagnosing a silent iOS graphics failure',async()=>{
    const r=Object.create(SpaceRenderer.prototype);
    let target='original',released=0,reads=0,stalled=false,pixel=255;
    const gl={
        isContextLost:()=>false, fenceSync:()=>({}),flush(){},deleteSync(){},
        ALREADY_SIGNALED:1, TIMEOUT_EXPIRED:2,
        clientWaitSync(){return stalled?this.TIMEOUT_EXPIRED:this.ALREADY_SIGNALED;},
        getParameter:()=>[true,true,true,true],FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1,
        NO_ERROR:0,getError:()=>0,
        clearBufferfv(_kind,_index,fill){assert.deepEqual([...fill],[1,0,1,1]);},
        readPixels(x,y,w,h,_format,_type,out){
            reads++;
            assert.deepEqual([x,y,w,h,target.width,target.height],[0,0,1,1,1,1]);
            out.set([pixel,0,pixel,255]);
        }
    };
    r.renderer={getContext:()=>gl,getRenderTarget:()=>target,setRenderTarget(t){
        if(t!=='original')t.addEventListener('dispose',()=>released++);
        target=t;
    }};
    await r.checkDockGraphics(()=>true);
    stalled=true;
    await r.checkDockGraphics(()=>false);
    assert.equal(reads,0,'a signalled queue or cancelled startup does not read back pixels');
    await r.checkDockGraphics(()=>true);
    pixel=0;
    await assert.rejects(r.checkDockGraphics(()=>true),{name:'GraphicsStalledError'});
    assert.equal(target,'original');assert.equal(reads,2);assert.equal(released,2);
});

test('an unresponsive iPhone startup returns to the title before repeating a failed GPU warmup',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const session={save:{player:{dockedAt:'helix'}},ships:[],renderer:{isIOS:true,
        updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},async prepareActiveScene(){return false;},
        async checkDockGraphics(active){assert.ok(active());throw new Error('unresponsive');},
        finishDockStartup(){assert.fail('never queue another sixteen seconds of work on a dead driver');}}};
    await assert.rejects(GameSession.prototype.prepareFlightScene.call(session,{startup:true}),/unresponsive/);
    assert.ok(!session.flightPrepared);
});

test('a dock with successful shader warmup finishes outstanding nearby hull uploads before release',async()=>{
    const {GameSession}=await import('../../src/game/game.js');
    const events=[];
    const session={save:{player:{dockedAt:'helix'}},ships:[],renderer:{updateCamera(){},syncShips(){},syncProjectiles(){},syncPickups(){},
        glbShipLoading:new Map([['drover',Promise.resolve()]]),glbShipModels:new Map(),async prepareActiveScene(){return true;},
        async finishDockStartup(port,interrupted,active){
            assert.equal(port,'helix');assert.equal(interrupted,false);assert.ok(active());
            assert.equal(session.flightPrepared,undefined);events.push('hull');return true;
        },render(){events.push('draw');}}};
    await GameSession.prototype.prepareFlightScene.call(session);
    assert.deepEqual(events,['hull','draw']);
    assert.ok(session.flightPrepared);
});

test('a 3D cockpit finishes missile preparation and returns the warmup effects to their pools',()=>{
    const r=Object.create(SpaceRenderer.prototype),stage=new THREE.Group(),missile=new THREE.Mesh(),events=[];
    stage.add(missile);
    Object.assign(r,{cockpitDesign:'opus',warmBlasts:[{dispose(){events.push('blast');}}],warmMissiles:[missile],
        retireProjectileMesh(mesh){assert.equal(mesh,missile);assert.equal(mesh.parent,null);events.push('missile');},
        async stockSalvo(){events.push('salvo');}});
    r.poolPreparedMissiles();
    r.poolPreparedMissiles();
    assert.deepEqual(events,['blast','missile','salvo']);
});

test('a cold dock presents the streamed station while its remaining traffic is still preparing',async()=>{
    const r=Object.create(SpaceRenderer.prototype),events=[];
    let finishTraffic;
    const traffic=new Promise(resolve=>{finishTraffic=resolve;});
    const station=Promise.resolve().then(()=>{events.push('station');r.stationColliders.set('helix',{});});
    Object.assign(r,{renderer:{extensions:{has:()=>true}},stationColliders:new Map(),
        stationModelLoads:new Map([['helix',station]]),glbShipLoading:new Map([['mule',traffic]]),glbShipModels:new Map(),
        async prepareRestoredDockView(valid){
            assert.ok(valid());events.push('draw');r.glbShipModels.set('mule',{});finishTraffic();return true;
        },
        async prepareActiveScene(){assert.fail('the visible dock and incoming traffic have already finished');}});
    assert.ok(await r.finishDockStartup('helix',true,()=>true));
    assert.deepEqual(events,['station','draw']);
});

test('dock recovery starts with the actual frame and compiles visible materials and the retained flight paint with the original lights',async()=>{
    const r=Object.create(SpaceRenderer.prototype),scene=new THREE.Scene(),visible=new THREE.Mesh(),hidden=new THREE.Mesh(),sun=new THREE.DirectionalLight();
    hidden.visible=false;scene.add(visible,hidden,sun);
    const warm=new THREE.Group(),paint=new THREE.Mesh();warm.add(paint);
    const calls=[];
    Object.assign(r,{scene,combatWarmupRoot:warm,camera:new THREE.PerspectiveCamera(),render(){calls.push('draw');},renderer:{
        getRenderTarget(){},setRenderTarget(){},info:{programs:[]},compile(objects,camera,lighting){
            const meshes=[],lights=[];
            objects.traverse(o=>{if(o.isMesh)meshes.push(o);});
            for(const tree of [lighting,objects])tree.traverseVisible(o=>{if(o.isLight)lights.push(o);});
            assert.deepEqual(meshes,[visible,paint]);assert.deepEqual(lights,[sun]);calls.push('compile');
        }}});
    await r.prepareRestoredDockView(()=>false);
    assert.deepEqual(calls,[]);
    await r.prepareRestoredDockView(()=>true);
    assert.deepEqual(calls,['draw','compile']);
    for(const mesh of [visible,hidden,paint]){mesh.geometry.dispose();mesh.material.dispose();}
});

test('parallel drivers can build flight effects while encounter assets load, and compile the final scene afterwards',async()=>{
    const r=Object.create(SpaceRenderer.prototype),calls=[],model=new THREE.Group(),root=new THREE.Group();
    let release;
    const asset=new Promise(resolve=>{release=resolve;});
    Object.assign(r,{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),glbShipLoading:new Map([['kestrel',asset]]),
        bloomEnabled:()=>true,bloomSceneTarget:{},prepareCombatWarmup(){calls.push('effects');return root;},
        renderer:{extensions:{has:()=>true},info:{programs:[]},getRenderTarget(){},setRenderTarget(){},compile(){}},
        async compileFlightMaterials(){assert.equal(model.parent,this.scene);calls.push('programs');return true;},prepareSceneBuffers(){}});
    const ready=r.prepareActiveScene({assetTimeoutMs:1000});
    assert.deepEqual(calls,['effects']);
    r.scene.add(model);release();assert.equal(await ready,true);
    assert.deepEqual(calls,['effects','programs']);
});

test('a tap on a partly uploaded room gets all meshes and its mirror back, even after a failed draw', async t=>{
    const {HelixRoom}=await import('../../src/game/helixRoom.js');
    let frames=0,draws=0,target='live';
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),mirror=scene.onBeforeRender=()=>{};
    const geometry=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial();
    for(let i=0;i<60;i++){
        const mesh=new THREE.Mesh(geometry,material);
        if(i%2)mesh.layers.enable(2);
        scene.add(mesh);
    }
    const masks=()=>scene.children.map(m=>m.layers.mask);
    const initial=masks();
    const restored=()=>{
        assert.deepEqual(masks(),initial);
        assert.equal(scene.onBeforeRender,mirror);
        assert.equal(target,'live');
    };
    for(const [key,value] of Object.entries({document:{hidden:false},matchMedia:()=>({matches:true}),
        requestAnimationFrame:fn=>{restored();frames++;fn();}})){
        const previous=Object.getOwnPropertyDescriptor(globalThis,key);
        Object.defineProperty(globalThis,key,{configurable:true,value});
        t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
    }
    const room={target:'hidden',renderer:{
        getRenderTarget:()=>target,setRenderTarget:t=>target=t,
        render(){
            draws++;
            assert.equal(target,'hidden');
            assert.notEqual(scene.onBeforeRender,mirror);
            const count=masks().filter(Boolean).length;
            assert.ok(count>0 && count<initial.length);
            if(draws===2)throw Error('interrupted draw');
        },
    }};
    const upload=HelixRoom.prototype.uploadNeighbour.bind(room,scene,camera);
    await upload(()=>frames===2);
    assert.equal(draws,1);
    restored();
    await assert.rejects(upload(()=>false),/interrupted draw/);
    restored();
    geometry.dispose();material.dispose();
});

test('hiding during texture upload stops subsequent uploads and program submission',async t=>{
    const previous=Object.getOwnPropertyDescriptor(globalThis,'document'),doc={hidden:false};
    Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
    t.after(()=>previous?Object.defineProperty(globalThis,'document',previous):delete globalThis.document);
    const root=new THREE.Group(),paint=new THREE.MeshStandardMaterial({map:new THREE.Texture(),normalMap:new THREE.Texture()});
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(),paint);root.add(mesh);
    let uploads=0;
    const renderer={initTexture(){uploads++;doc.hidden=true;},compile(){assert.fail('hidden texture stage compiled');}};
    assert.equal(await prepareRenderScene(renderer,root,{},{}),false);
    assert.equal(uploads,1);
    mesh.geometry.dispose();paint.map.dispose();paint.normalMap.dispose();paint.dispose();
});

test('an interrupted traffic stage releases its representatives and retries both shadow states',async()=>{
    const r=Object.create(SpaceRenderer.prototype),root=new THREE.Group(),sun=new THREE.DirectionalLight();
    const scene=new THREE.Scene();scene.add(sun);
    const layouts=[],disposed=[],geometries=[],states=[];
    let failed=true,target=null;
    const gl={fenceSync:()=>({}),flush(){},deleteSync(){},ALREADY_SIGNALED:1,WAIT_FAILED:2,clientWaitSync:()=>failed?2:1};
    const program={program:{},getUniforms(){}};
    Object.assign(r,{scene,camera:new THREE.PerspectiveCamera(),combatWarmupRoot:root,sunLight:sun,
        renderer:{getContext:()=>gl,getRenderTarget:()=>target,setRenderTarget:t=>target=t,shadowMap:{enabled:false,type:THREE.PCFSoftShadowMap},
            compile(){states.push([this.shadowMap.enabled,sun.castShadow]);},info:{programs:[program]}},
        prepareTrafficWarmup(stage){
            if(stage.userData.paintWarmupSignatures.has('paint'))return;
            stage.userData.paintWarmupSignatures.add('paint');
            const m=new THREE.Mesh();m.userData.borrowedWarmupTextures=true;stage.add(m);layouts.push(m);
            m.geometry.addEventListener('dispose',()=>geometries.push(m));
            m.material.addEventListener('dispose',()=>disposed.push(m));
        }});
    assert.equal(await r.prepareNewTrafficModel('kestrel',{}),false);
    assert.equal(root.linkedTraffic,undefined);assert.deepEqual(disposed,layouts);assert.deepEqual(geometries,layouts);
    assert.equal(r.detachedTrafficStages.size,0);
    failed=false;
    assert.equal(await r.prepareNewTrafficModel('kestrel',{}),true);
    assert.deepEqual(states,[[false,false],[true,true],[false,false],[true,true]]);
    assert.equal(r.renderer.shadowMap.enabled,false);assert.equal(sun.castShadow,false);
    assert.equal(await r.prepareNewTrafficModel('talon',{}),true);
    assert.equal(layouts.length,2,'only successfully linked layouts may be skipped');
    r.disposeCombatWarmup();r.stationWarmupTarget.dispose();assert.deepEqual(disposed,layouts);
});

test('concurrent phone hull and station batches share an upload slot and respect a launch hold',async()=>{
    const frames=[],uploaded=[];
    const queue=new FrameTextureUploads(callback=>frames.push(callback));
    function batch(name,held,cancel){
        const scene=new THREE.Scene();
        const material=new THREE.MeshStandardMaterial();
        for(const slot of ['map','normalMap']){
            const texture=new THREE.Texture({width:512,height:512,close(){}});
            texture.needsUpdate=true;
            texture.name=name+' '+slot;
            material[slot]=texture;
        }
        scene.add(new THREE.Mesh(new THREE.PlaneGeometry(),material));
        return prepareSceneTextures({initTexture:t=>uploaded.push(t.name)},scene,cancel,queue,held);
    }
    const step=async()=>{assert.equal(frames.length,1);frames.shift()();await new Promise(resolve=>setImmediate(resolve));};
    let launching=false,cancelled=false;
    const hull=batch('hull',()=>launching,()=>cancelled);
    const station=batch('local',()=>false,()=>false);
    await step();
    launching=true;
    await step();await step();await step();
    assert.deepEqual(uploaded,['hull map','local map','local normalMap']);
    assert.ok(await station);
    launching=false;await step();assert.ok(await hull);
    assert.deepEqual(uploaded.at(-1),'hull normalMap');
    const interrupted=batch('disposed',()=>true,()=>cancelled);
    cancelled=true;await step();
    assert.equal(await interrupted,false);
    assert.equal(frames.length,0);
});

test('a docked warrant prepares every group and waits for deferred racer cuts before launch', async () => {
    const {GameSession} = await import('../../src/game/game.js');
    const renderer = Object.create(SpaceRenderer.prototype);
    const requested = [];
    let release, cuts = 0, sites = 0, cargo = 0;
    const pending = new Promise(resolve => { release = resolve; });
    Object.assign(renderer, {
        renderer:{}, contextGeneration:1, glbShipModels:new Map(), glbShipLoading:new Map(),
        forecastVariants:new Set(['lancer','mule']),
        ensureCargoProps() { cargo++; },
        ensureGlbShipModel(id) {
            requested.push(id);
            this.glbShipLoading.set(id,Promise.resolve(id === 'lancer' ? {
                prepareCombatWreck() { cuts++; return pending; }
            } : {}));
        },
        prepareWarrantGraveyard() {
            sites++;
            return this.graveyardModelLoading = Promise.resolve();
        },
    });
    const plan = {groups:[[1],[2],[0]],slots:[{hullId:'lancer'},{hullId:'scrapper'},{hullId:'scrapper'}]};
    const session = {renderer,save:{activeMissions:[{targetZone:'mourning-line',plan}]}};
    let ready = false;
    const work = GameSession.prototype.prepareWarrantFlight.call(session).then(() => { ready = true; });
    await Promise.resolve();
    assert.deepEqual(requested,['lancer','scrapper']);
    assert.deepEqual([...renderer.forecastVariants],['mule']);
    assert.equal(cargo,1,'the accepted bounty starts the loot atlas before launch');
    assert.equal(sites,1);
    assert.equal(cuts,1);
    assert.equal(ready,false);
    release();
    await work;
    assert.ok(ready);
});
