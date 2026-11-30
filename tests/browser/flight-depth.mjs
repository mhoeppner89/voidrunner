// Exercise actual WebGL depth tests, including a cloned effect with its own
// shader hook. The two mobile profiles use the same engines as the flight suite.
import assert from 'node:assert/strict';
import {chromium, devices, webkit} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['android','iphone']);
const profile=process.env.VR_PROFILES;
const iphone = profile === 'iphone';
const device=profile==='desktop' ? {viewport:{width:1440,height:900}} : devices[iphone ? 'iPhone 13 landscape' : 'Pixel 7 landscape'];
const browser = iphone ? await webkit.launch() : await chromium.launch({
    executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--no-sandbox','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader'],
});
try {
    for (const forceLog of [false,true]) {
        const page = await browser.newPage(device);
        const errors = [];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
        await page.route('**/depth-test.html',route=>route.fulfill({contentType:'text/html',
            body:'<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script>'}));
        await page.goto((process.env.VR_BASE_URL ?? 'http://127.0.0.1:4192')+'/depth-test.html');
        const result = await page.evaluate(async forceLog => {
            const T = await import('three');
            const {createFlightRenderer,createFlightEffectMaterial} = await import('/src/game/flightDepth.js');
            const {pixelTargetSamples,createPixelSceneTarget,createPixelResolveMaterial,bindPixelResolve} = await import('/src/game/pixelResolve.js');
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl2',{depth:false,antialias:false});
            const clipControl = Boolean(gl.getExtension('EXT_clip_control'));
            if (forceLog) {
                const get = gl.getExtension.bind(gl);
                gl.getExtension = name => name === 'EXT_clip_control' ? null : get(name);
            }
            const r = createFlightRenderer('high-performance',{canvas});
            const reversed = r.capabilities.reversedDepthBuffer;
            const samples = pixelTargetSamples(r);
            const target = createPixelSceneTarget(16,16,samples,reversed);
            const scene = new T.Scene(), camera = new T.PerspectiveCamera(70,1,.08,2000000);
            const plane = new T.PlaneGeometry(5000,5000);
            const stock = new T.Mesh(plane,new T.MeshBasicMaterial({color:0xff0000}));
            const effect = new T.Mesh(plane,createFlightEffectMaterial({
                vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
                fragmentShader:'void main(){gl_FragColor=vec4(0.,1.,0.,1.);return;}',
            }).clone());
            effect.material.onBeforeCompile = shader=>{shader.fragmentShader += '\n// material-specific finish';};
            scene.add(stock,effect);
            stock.position.z=-3000;
            const pixel = new Uint16Array(4), colors = [];
            for (const z of [-3001,-2999]) for (const order of [-1,1]) {
                effect.position.z=z;effect.renderOrder=order;
                r.setRenderTarget(target);r.render(scene,camera);r.setRenderTarget(null);
                r.readRenderTargetPixels(target,8,8,1,1,pixel);
                colors.push(pixel[0]>pixel[1]?'red':pixel[1]>pixel[0]?'green':'empty');
            }
            const draws=[];
            scene.remove(effect);
            const back=stock.clone();scene.add(back);back.position.z=-3002;
            stock.onBeforeRender=()=>draws.push('near');
            back.onBeforeRender=()=>draws.push('far');
            r.setRenderTarget(target);r.render(scene,camera);
            stock.material.transparent=true;
            r.render(scene,camera);r.setRenderTarget(null);
            r.state.setPolygonOffset(true,-1,-2);
            const offset=[gl.getParameter(gl.POLYGON_OFFSET_FACTOR),gl.getParameter(gl.POLYGON_OFFSET_UNITS)];
            // Put a red hull in front of and behind the physical shadow. The
            // bounding sphere surrounds both surfaces on the near side.
            const {createBlackHole,bindBlackHoleShadow}=await import('/src/game/blackHole.js');
            const hole=createBlackHole([0,0,-300000],true);
            scene.remove(back);
            stock.onBeforeRender=()=>{};
            stock.material.transparent=false;
            stock.scale.setScalar(30);
            scene.add(hole);
            hole.worldToLocal(hole.material.uniforms.eye.value.copy(camera.position));
            const shadowTest=[];
            for(const z of [-15000,-60000]){
                stock.position.z=z;
                r.setRenderTarget(target);r.render(scene,camera);r.setRenderTarget(null);
                r.readRenderTargetPixels(target,8,8,1,1,pixel);
                shadowTest.push(T.DataUtils.fromHalfFloat(pixel[0])>.9?'hull':'shadow');
            }
            // A deliberately bright blur over a black scene must leave the
            // shadow black, including on the logarithmic-depth fallback.
            const resolve=createPixelResolveMaterial({shadowBloom:true});
            const glow=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
            glow.needsUpdate=true;
            const output=new T.WebGLRenderTarget(16,16);
            const quad=new T.Mesh(new T.PlaneGeometry(2,2),resolve);
            r.setRenderTarget(target);r.setClearColor(0,1);r.clear();
            bindPixelResolve(resolve,target.texture,target,camera,1);
            bindBlackHoleShadow(resolve.uniforms,camera,hole);
            resolve.uniforms.tBloom.value=glow;resolve.uniforms.uStrength.value=1;
            r.setRenderTarget(output);r.render(quad,new T.OrthographicCamera(-1,1,1,-1,0,1));
            const rgb=new Uint8Array(4),bloomPixels=[];
            for(const x of [8,0]){
                r.readRenderTargetPixels(output,x,8,1,1,rgb);
                bloomPixels.push(rgb[0]);
            }
            r.setRenderTarget(null);
            output.dispose();quad.geometry.dispose();resolve.dispose();glow.dispose();
            hole.geometry.dispose();hole.material.uniforms.paint.value.dispose();hole.material.dispose();
            const gpu=gl.getExtension('WEBGL_debug_renderer_info');
            const result={clipControl,reversed,log:r.capabilities.logarithmicDepthBuffer,samples,
                renderer:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),colors,offset,draws,shadowTest,bloomPixels};
            target.dispose();plane.dispose();effect.material.dispose();stock.material.dispose();r.dispose();
            return result;
        },forceLog);
        console.log(process.env.VR_PROFILES,{forceLog,...result});
        assert.equal(result.reversed,result.clipControl && !forceLog);
        assert.equal(result.log,!result.reversed);
        assert.equal(result.bloomPixels[0],0);
        assert.ok(result.bloomPixels[1]>200);
        assert.deepEqual(result.shadowTest,['hull','shadow']);
        assert.deepEqual(result.colors,['red','red','green','green']);
        assert.deepEqual(result.draws,['near','far','far','near']);
        assert.deepEqual(result.offset,result.reversed?[1,2]:[-1,-2]);
        assert.deepEqual(errors,[]);
        await page.close();
    }
} finally { await browser.close(); }
