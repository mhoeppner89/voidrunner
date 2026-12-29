import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {pixelRenderSize} from '../../src/game/retroDisplay.js';
import {createPixelResolveMaterial,pixelTargetSamples} from '../../src/game/pixelResolve.js';
import {SpaceRenderer} from '../../src/game/render.js';

test('logical pixels upscale by whole numbers across desktop, phone and quality changes',()=>{
 for(const [w,h,desired]of [[1440,900,960],[1920,1080,1280],[750,342,525],[915,412,720],[390,844,390],[2560,1440,960]]){
  const s=pixelRenderSize(w,h,desired);assert.ok(Number.isInteger(s.scale));assert.ok(s.width<=desired);assert.ok(s.width*s.scale>=w&&s.width*s.scale-w<s.scale);assert.ok(s.height*s.scale>=h&&s.height*s.scale-h<s.scale);
 }
 assert.deepEqual(pixelRenderSize(1440,900,900),pixelRenderSize(1440,900,880),'small adaptive-quality changes must not resize the render buffers');
});
test('phone output recovers detail within the scene budget',()=>{
 for(const [w,h,desired] of [[750,342,525],[844,390,525],[915,412,720],[1194,834,640]]){
  const old=pixelRenderSize(w,h,desired),phone=pixelRenderSize(w,h,desired,true);
  assert.ok(phone.width>old.width && phone.width<=Math.min(desired,old.width*1.4));
  assert.equal(phone.width*phone.scale,w);
  assert.ok(Math.abs(phone.height-h/phone.scale)<=.5);
 }
 assert.equal(pixelRenderSize(750,342,525,true).width,512);
 assert.deepEqual(pixelRenderSize(915,412,1280,true),pixelRenderSize(915,412,1280),'no supersampling at native width');
 const dock=pixelRenderSize(863,360,768,true,1.2);
 assert.equal(dock.width,512);
 assert.ok(dock.width<=Math.ceil(863/2)*1.2,'dock detail stays within its smaller pixel budget');
});
test('pixel resolve reuses buffers each frame and releases the previous target only when resizing',()=>{
 const r=Object.create(SpaceRenderer.prototype);r.renderer={domElement:{width:640,height:360}};
 r.ensurePixelPipeline();const target=r.pixelSceneTarget,material=r.pixelResolveMaterial,geometry=r.pixelQuad.geometry;let disposed=0;target.addEventListener('dispose',()=>disposed++);
 for(let i=0;i<120;i++)r.ensurePixelPipeline();assert.equal(r.pixelSceneTarget,target);assert.equal(r.pixelResolveMaterial,material);assert.equal(r.pixelQuad.geometry,geometry);assert.equal(disposed,0);
 r.renderer.domElement.width=720;r.ensurePixelPipeline();assert.equal(disposed,1);assert.notEqual(r.pixelSceneTarget,target);assert.equal(r.pixelSceneTarget.width,720);assert.equal(r.pixelResolveMaterial,material);
 r.pixelSceneTarget.dispose();material.dispose();geometry.dispose();
});
test('switching to bloom reuses the non-bloom scene and leaves one resize owner',()=>{
 const view=Object.create(SpaceRenderer.prototype);
 view.renderer={domElement:{width:720,height:340}};
 view.ensurePixelPipeline();
 const target=view.pixelSceneTarget;
 let disposals=0;
 target.addEventListener('dispose',()=>disposals++);
 view.bloomBlurTargets=[];
 view.bloomBlurMaterial={uniforms:{uResolution:{value:new THREE.Vector2()}}};
 view.resizeBloomTargets();
 assert.equal(view.bloomSceneTarget,target);
 assert.equal(view.pixelSceneTarget,undefined);
 assert.equal(disposals,0);
 view.renderer.domElement.width=800;
 view.resizeBloomTargets();
 assert.equal(disposals,1);
 assert.equal(view.bloomSceneTarget.width,800);
 view.bloomSceneTarget.dispose();
 for(const t of view.bloomBlurTargets)t.dispose();
 view.pixelResolveMaterial.dispose();view.pixelQuad.geometry.dispose();
});
test('flight resizes the drawing buffer only while drawing its replacement frame', () => {
    const viewport = {width: 852, height: 393};
    const container = {getBoundingClientRect: () => viewport};
    const view = new SpaceRenderer(container, 0, [], [], [], 'high', 'helios-verge', new Map(), [], true);
    const canvas = {width: 300, height: 150, style: {}, dataset: {}};
    const operations = [];
    view.container = container;
    view.isIOS = true;
    view.updateWorldVisuals = () => {};
    view.renderer = {
        domElement: canvas,
        setSize(width, height) {
            Object.assign(canvas, {width, height});
            operations.push('clear');
        },
    };
    view.renderPixelScene = () => operations.push('draw');
    view.setQualityMode('low');
    view.render();
    assert.equal(canvas.width, 852);
    operations.length = 0;
    view.setQualityScale(0.7);
    view.render();
    assert.deepEqual(operations, ['clear', 'draw']);
    assert.equal(canvas.width, 752, 'phone width stays in the first 16px bin at 90%');

    operations.length = 0;
    view.setQualityScale(1);
    view.resize();
    assert.deepEqual(operations, [], 'the last submitted frame survives until the next draw');
    assert.equal(canvas.width, 752);
    view.render();
    assert.deepEqual(operations, ['clear', 'draw'], 'pending changes apply once before the new scene');
    assert.equal(canvas.width, 852);

    operations.length = 0;
    view.resize();
    view.render();
    assert.deepEqual(operations, ['draw'], 'unchanged dimensions preserve the buffers');
    view.setQualityScale(.9);
    view.render();
    viewport.width = 868.25; viewport.height = 327.25;
    view.setQualityScale(.98);
    view.render();
    view.setQualityScale(1);
    view.render();
    assert.deepEqual([canvas.width,canvas.height],[869,328]);
});
test('scene edges use only supported, bounded multisampling',()=>{
 const renderer=counts=>({getContext:()=>({getInternalformatParameter:()=>counts})});
 assert.equal(pixelTargetSamples(renderer(new Int32Array([8,4,2]))),2);assert.equal(pixelTargetSamples(renderer([8,4])),0);assert.equal(pixelTargetSamples(renderer([8])),0);assert.equal(pixelTargetSamples({}),0);
 const m=createPixelResolveMaterial();assert.equal(m.uniforms.uStrength.value,0,'the phone resolve has no bloom work');assert.equal(m.toneMapped,false);m.dispose();
});
test('flight depth keeps neighbouring panels distinct three kilometres out',()=>{
 const view=Object.create(SpaceRenderer.prototype);
 view.renderer={domElement:{width:48,height:30},capabilities:{reversedDepthBuffer:true}};
 view.ensurePixelPipeline();
 assert.equal(view.pixelSceneTarget.depthTexture.type,THREE.FloatType);
 const camera=new THREE.PerspectiveCamera(74,1,.08,2000000);
 camera._reversedDepth=true;
 camera.updateProjectionMatrix();
 view.camera=camera;view.tmpPosition=new THREE.Vector3();view.viewportWidth=48;view.viewportHeight=30;
 const depth=distance=>Math.fround(new THREE.Vector3(0,0,-distance).project(camera).z);
 assert.ok(depth(3000)>depth(3000.01));
 assert.equal(view.projectToScreen([0,0,-3000]).visible,true);
 assert.equal(view.projectToScreen([0,0,3000]).behind,true);
 view.pixelSceneTarget.dispose();view.pixelResolveMaterial.dispose();view.pixelQuad.geometry.dispose();
});
test('flight marker bearings and touch rays agree in either depth convention',()=>{
 for(const reversed of [false,true]){
  const view=Object.create(SpaceRenderer.prototype),camera=new THREE.PerspectiveCamera(75,1,.08,2000000);
  camera._reversedDepth=reversed;camera.updateProjectionMatrix();
  camera.position.set(10,-5,3);camera.rotateY(.3);camera.updateMatrixWorld();
  Object.assign(view,{camera,viewportWidth:200,viewportHeight:200,tmpPosition:new THREE.Vector3()});
  for(const [z,visible,behind] of [[-100,true,false],[-1e7,false,false],[-.01,false,false],[100,false,true]]){
   const world=camera.localToWorld(new THREE.Vector3(0,0,z));
   const screen=view.projectToScreen(world);
   assert.equal(screen.visible,visible);assert.equal(screen.behind,behind);
  }
  const cursor=new THREE.Vector2(.43,-.27),ray=new THREE.Raycaster();
  ray.setFromCamera(cursor,camera);
  const out=view.projectToScreen(ray.ray.at(175,new THREE.Vector3()));
  assert.ok(Math.abs(out.x-143)<1e-8 && Math.abs(out.y-127)<1e-8 && out.visible);
 }
});
test('painted pixel textures keep close pixels but blend between distant mip levels',()=>{
 const r=Object.create(SpaceRenderer.prototype);r.pixelTextures=new Set();r.renderer={capabilities:{getMaxAnisotropy:()=>16}};
 const texture=r.configurePixelTexture(new THREE.Texture());assert.equal(texture.magFilter,THREE.NearestFilter);assert.equal(texture.minFilter,THREE.LinearMipmapLinearFilter);assert.equal(texture.anisotropy,4);assert.ok(texture.generateMipmaps);texture.dispose();
});
test('transparent previews reuse the flight resolve without changing opaque flight output',()=>{
 const flight=createPixelResolveMaterial(),preview=createPixelResolveMaterial({preserveAlpha:true});
 assert.deepEqual(flight.defines,{});assert.equal(preview.defines.PRESERVE_SCENE_ALPHA,1);
 assert.equal(preview.fragmentShader,flight.fragmentShader);assert.equal(preview.uniforms.uExposure.value,flight.uniforms.uExposure.value);assert.equal(preview.toneMapped,false);
 flight.dispose();preview.dispose();
});

test('display installation keeps source artwork and instruments free from colour conversion',async()=>{
 const {installRetroDisplay}=await import('../../src/game/retroDisplay.js');
 const root={style:{removeProperty:key=>assert.equal(key,'filter')},dataset:{}};
 installRetroDisplay(root);assert.equal(root.dataset.pixelFinish,'native');
 assert.equal(root.retroSpriteObserver,undefined,'no mutation observer or sprite conversion pipeline');
});
