// Muted GPU check of heat haze, local light and canopy glass on a small
// staged scene. It reads pixels, so it also covers both depth encodings.
// Run with VR_BASE_URL against a served checkout. Nothing is written.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','iphone']);
const profile=process.env.VR_PROFILES??'desktop',phone=profile==='iphone';
const base=(process.env.VR_BASE_URL??'http://127.0.0.1:4192').replace(/\/$/,'');
const fixture=String.raw`<!doctype html><link rel="icon" href="data:,">
<script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script><script type="module">
import * as T from 'three';
import {createFlightRenderer} from '/src/game/flightDepth.js';
import {createPixelResolveMaterial,createPixelSceneTarget,bindPixelResolve} from '/src/game/pixelResolve.js';
import {createWarpLens,jumpRipple} from '/src/game/warpFx.js';
import {ringColorAttachment} from '/src/game/ringVolume.js';
import {LocalOptics} from '/src/game/localOptics.js';
import {CanopyGlass} from '/src/game/cockpits/canopyGlass.js';
const W=480,H=270,renderer=createFlightRenderer('default');
renderer.setSize(W,H,false);renderer.outputColorSpace=T.LinearSRGBColorSpace;
const gl=renderer.getContext(),camera=new T.PerspectiveCamera(60,W/H,.1,80000);
camera.updateMatrixWorld();camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
const scene=new T.Scene(),box=(w,h,d,x,y,z,color)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));m.position.set(x,y,z);scene.add(m);return m;};
// Narrow stripes show every bent pixel. The sky stays open at the top.
const lines=new Uint8Array(64*4);for(let i=0;i<64;i++)lines.set(i%8<4?[70,76,88,255]:[34,38,46,255],i*4);
const stripes=new T.DataTexture(lines,64,1);stripes.wrapS=T.RepeatWrapping;stripes.repeat.set(3,1);stripes.needsUpdate=true;
const wall=new T.Mesh(new T.PlaneGeometry(160,44),new T.MeshBasicMaterial({map:stripes}));wall.position.set(0,-6,-60);scene.add(wall);
const block=box(3,6,1,7,0,-44,0x30343c),nearer=box(1.6,1.6,1.6,-3.6,0,-20,0x4a4038);
const ship=new T.Group(),flare=new T.Object3D();flare.position.set(0,0,3);flare.userData.baseSize=1/.55;ship.add(flare);scene.add(ship);
ship.userData={engineFlares:[flare],enginePower:1,engineColor:0xff7a3f};ship.presentationActor={hull:100,playerSensorAwareness:1};
const lens=createWarpLens(),target=createPixelSceneTarget(W,H,0,renderer.capabilities.reversedDepthBuffer);
const optics=new LocalOptics({phone:${phone}}),view={camera,skyTime:3,hyperdriveFxState:'none',shipMeshes:new Map([[1,ship]])};
const screen=new T.OrthographicCamera(-1,1,1,-1,0,1),resolves=[createPixelResolveMaterial({warpLens:lens}),createPixelResolveMaterial({shadowBloom:true,warpLens:lens})];
const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;
const read=()=>{const a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
function shoot(on,resolve=resolves[0],ripple){
    renderer.setRenderTarget(target);renderer.setClearColor(0x05070c,1);renderer.render(scene,camera);
    if(ripple){
        const attachment=ringColorAttachment(renderer,target);
        renderer.autoClear=false;
        try {renderer.render(ripple,camera);}
        finally {renderer.autoClear=true;renderer.setRenderTarget(null);attachment.dispose();}
    }
    bindPixelResolve(resolve,target.texture,target,camera,1);quad.material=resolve;
    renderer.setRenderTarget(null);const overlay=on?optics.attach(quad):undefined;
    renderer.render(quad,screen);overlay?.removeFromParent();return read();
}
const settle=()=>{for(let i=0;i<40;i++){view.skyTime+=1/60;optics.update(view);}};
const spot=(x,y,z)=>{const p=new T.Vector3(x,y,z).project(camera);return [Math.round((p.x*.5+.5)*W),Math.round((p.y*.5+.5)*H)];};
const at=(a,[x,y])=>{let s=0;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){const k=((y+j)*W+x+i)*4;s+=a[k]+a[k+1]+a[k+2];}return s/81;};
const tone=(a,[x,y],c)=>{let s=0;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)s+=a[((y+j)*W+x+i)*4+c];return s/81;};
const changed=(a,b,[x,y],r)=>{let n=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const k=((y+j)*W+x+i)*4;if(a[k]!==b[k]||a[k+1]!==b[k+1]||a[k+2]!==b[k+2])n++;}return n;};
const out={depth:renderer.capabilities.reversedDepthBuffer?'reversed':'log'};
// A ship jumps toward the striped wall at z=-60. The glow should lose
// strength before contact and leave no light behind the wall.
const ripple=jumpRipple(0x9adaff,{value:target.depthTexture});
ripple.scale.setScalar(60);ripple.material.uniforms.gain.value=.12;
const centre=spot(0,0,-60),baseLight=at(shoot(false),centre);
out.jump=[-40,-52,-58,-62].map(z=>{
    ripple.position.z=z;return at(shoot(false,resolves[0],ripple),centre)-baseLight;
});
// Light only: a ship ahead flies towards the pilot, its exhaust facing the wall.
ship.position.set(0,0,-32);ship.rotation.y=Math.PI;view.reducedHyperdriveMotion=true;settle();
let off=shoot(false),on=shoot(true);
const open=spot(-13.5,0,-60),shaded=spot(13.5,0,-60),sky=spot(0,28,-60);
out.light={open:at(on,open)-at(off,open),shaded:at(on,shaded)-at(off,shaded),sky:changed(on,off,sky,5),
    red:tone(on,open,0)-tone(off,open,0)-tone(on,open,2)+tone(off,open,2)};
out.bloom=(()=>{const a=shoot(false,resolves[1]),b=shoot(true,resolves[1]);return at(b,open)-at(a,open);})();
// Heat only: the same ship crosses. Its light is taken out of the list.
ship.position.set(3,0,-30);ship.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(1,0,0));view.reducedHyperdriveMotion=false;settle();
optics.uniforms.glowCount.value=0;
off=shoot(false);on=shoot(true);
out.heat={plumes:optics.plumes,behind:changed(on,off,spot(-3,0,-30),7),nearer:changed(on,off,spot(-3.6,0,-19.2),6),
    far:changed(on,off,spot(40,-10,-60),8),ahead:changed(on,off,spot(8,0,-30),5)};
view.skyTime+=.2;optics.update(view);optics.uniforms.glowCount.value=0;out.heat.moves=changed(shoot(true),on,spot(-3,0,-30),7);
// Glass: a bright sky, then a lamp. The film must keep alpha and the centre.
const cube=new T.WebGLCubeRenderTarget(8);cube.texture.type=T.UnsignedByteType;
const cubeScene=new T.Scene();cubeScene.background=new T.Color(.5,.6,.9);new T.CubeCamera(.1,10,cube).update(renderer,cubeScene);
const eye=new T.PerspectiveCamera(2*Math.atan(425/900)*180/Math.PI,1851/850,1,4000),deck=new T.Scene(),glass=new CanopyGlass();
glass.fit({profile:[[497,531,1036],[22,172,652],[332,78,636],[925.5,78,636]],shoe:[441,588,878]});deck.add(glass.mesh);
const seat={camera,systemId:'x',gateSkies:{targets:new Map([['x',{texture:cube.texture}]])},flightLighting:{sun:new T.Vector3(0,1,0)},sunLight:{color:new T.Color(1,1,1)},localOptics:{glows:[]}};
const film=()=>{glass.update(seat,eye,0,1);renderer.setRenderTarget(null);renderer.setClearColor(0,1);renderer.clear();renderer.render(deck,eye);return read();};
const stats=a=>{let peak=0,alpha=255,sum=0;for(let i=0;i<a.length;i+=4){peak=Math.max(peak,a[i],a[i+1],a[i+2]);alpha=Math.min(alpha,a[i+3]);sum+=a[i]+a[i+1]+a[i+2];}return {peak,alpha,mean:sum/(W*H*3)};};
const quiet=film();out.glass={...stats(quiet),centre:at(quiet,[W/2,150])/3};
seat.localOptics.glows=[{position:new T.Vector4(-12,2,-14,90),light:new T.Color(3,1.1,.35)}];
const lit=film();out.lamp={...stats(lit),changed:lit.some((v,i)=>v>quiet[i]+2)};
out.error=gl.getError();window.result=out;
</script>`;
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=phone?await webkit.launch():await chromium.launch({executablePath:chrome,
    args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--use-gl=angle','--use-angle=metal']});
let failed;
try{
    for(const encoding of ['native','log']){
        const page=await browser.newPage({viewport:{width:640,height:360},serviceWorkers:'block'}),errors=[];
        page.setDefaultTimeout(40000);
        page.on('pageerror',error=>errors.push(error.message));
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,1200));});
        // Older iPhones have no clip control and store a logarithmic depth.
        if(encoding==='log')await page.addInitScript(()=>{
            const get=WebGL2RenderingContext.prototype.getExtension;
            WebGL2RenderingContext.prototype.getExtension=function(name){return name==='EXT_clip_control'?null:get.call(this,name);};
        });
        await page.route('**/local-optics-fixture.html',route=>route.fulfill({contentType:'text/html',body:fixture}));
        await page.goto(base+'/local-optics-fixture.html');
        await page.waitForFunction(()=>window.result,null,{polling:50}).catch(error=>{throw Error(errors.join('\n')||error.message);});
        const r=await page.evaluate(()=>window.result),note=profile+' '+encoding+' '+JSON.stringify(r);
        console.log(note);
        assert.deepEqual(errors,[]);
        assert.equal(r.error,0);
        if(encoding==='log')assert.equal(r.depth,'log');
        const [clear,near,touching,blocked]=r.jump;
        assert.ok(clear>40&&near>clear*.1&&near<clear*.9&&touching<near*.25,'jump softens at rock: '+note);
        assert.equal(blocked,0,'no jump light through rock');
        assert.ok(r.light.open>12,'the exhaust lights the wall: '+note);
        assert.ok(r.light.shaded<r.light.open*.72,'an obstacle casts a shadow: '+note);
        assert.ok(r.light.red>3,'the light carries the engine colour');
        assert.equal(r.light.sky,0,'open sky catches no light');
        assert.ok(r.bloom>12,'the bloom resolve gets the same light');
        assert.ok(r.heat.behind>20,'stripes behind the exhaust move: '+note);
        assert.ok(r.heat.moves>20,'and keep moving');
        assert.equal(r.heat.nearer,0,'a hull in front of the exhaust stays sharp');
        assert.equal(r.heat.far+r.heat.ahead,0,'nothing outside the column changes');
        assert.equal(r.glass.alpha,255,'the glass leaves the coverage mask alone');
        assert.ok(r.glass.mean>.5&&r.glass.peak<110,'reflections are visible and restrained: '+note);
        assert.ok(r.glass.centre<14,'the gunsight stays clear: '+note);
        assert.ok(r.lamp.changed&&r.lamp.peak<150&&r.lamp.alpha===255,'a passing lamp catches the panes: '+note);
        await page.close();
    }
}catch(error){failed=error;console.error(error);}
finally{await Promise.race([browser.close(),new Promise(done=>setTimeout(done,4000))]);}
process.exit(failed?1:0);
