// WebKit still counts a lost context while another owner retains its canvas.
// Exercise more than a full Squadron Run without relying on GC scheduling.
import assert from 'node:assert/strict';
import {webkit} from 'playwright';

const browser=await webkit.launch();
try {
    const page=await browser.newPage({viewport:{width:896,height:414},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{
        const audio=window.AudioContext??window.webkitAudioContext;
        if(audio)audio.prototype.resume=async function(){await this.suspend();};
    });
    await page.route('**/context-test.html',route=>route.fulfill({contentType:'text/html',
        body:'<!doctype html><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script><div id="view"></div>'}));
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4298')+'/context-test.html');
    const result=await page.evaluate(async()=>{
        const {createFlightRenderer:acquire,disposeFlightRenderer:release}=await import('/src/game/flightDepth.js');
        const {DockRendererSlot}=await import('/src/game/renderWork.js');
        const T=await import('three');
        const host=document.getElementById('view'),held=new Set(),preview=new DockRendererSlot();
        const get=depth=>acquire('high-performance',{depth});
        const draw=(r,green)=>{
            const gl=r.getContext();
            r.setSize(16,16,false);
            const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,1000);
            const front=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({color:green?0x00ff00:0xff0000}));
            const back=new T.Mesh(front.geometry,new T.MeshBasicMaterial({color:0x0000ff}));
            front.position.z=-2;back.position.z=-4;back.renderOrder=1;scene.add(front,back);
            r.render(scene,camera);
            const pixel=new Uint8Array(4);gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            front.geometry.dispose();front.material.dispose();back.material.dispose();
            if(pixel[green?1:0]!==255||pixel[2])throw Error('Incorrect depth or stale image: '+pixel);
        };
        for(let i=0;i<30;i++){
            const r=get(true),canvas=r.domElement,gl=r.getContext();
            host.append(canvas);held.add(gl);
            if(!gl.getContextAttributes().depth||gl.isContextLost())throw Error('Missing flight depth');
            draw(r,i%2);
            r.setScissorTest(true);r.setScissor(0,0,1,1);
            release(r);
            if(canvas.isConnected||canvas.width!==1||canvas.height!==1||Object.hasOwn(gl,'polygonOffset'))throw Error('Unreleased flight canvas');
            const dock=preview.acquire(()=>new T.WebGLRenderer());
            held.add(dock.getContext());preview.release(dock);
        }
        const painted=get(false),live=get(true);
        if(painted.getContext().getContextAttributes().depth||painted.domElement===live.domElement)throw Error('Incompatible canvas reuse');
        release(painted);
        const canvas=live.domElement,gl=live.getContext(),lose=gl.getExtension('WEBGL_lose_context');
        const once=event=>new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('Timed out waiting for '+event)),4000);
            canvas.addEventListener(event,()=>{clearTimeout(timer);resolve();},{once:true});
        });
        if(lose){
            const lost=once('webglcontextlost');lose.loseContext();await lost;
            await new Promise(resolve=>setTimeout(resolve,100));
            const restored=once('webglcontextrestored');lose.restoreContext();await restored;
            draw(live,true);
        }
        release(live);
        if(lose){
            const lost=once('webglcontextlost');lose.loseContext();await lost;
            const fresh=get(true);
            if(fresh.domElement===canvas)throw Error('Lost idle canvas handed to flight');
            draw(fresh,false);release(fresh);
        }
        return {contexts:held.size,recovery:!!lose};
    });
    assert.equal(result.contexts,2,'one flight context and one dock context');
    assert.deepEqual(errors,[]);
    console.log(result);
}finally{await browser.close();}
