import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const base=(process.env.VR_BASE_URL??'http://127.0.0.1:4173').replace(/\/$/,'');
const out=process.env.VR_WRECK_OUTPUT??'output/wreck-resources';
const path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({executablePath:existsSync(path)?path:undefined,
    args:['--mute-audio','--enable-unsafe-swiftshader','--use-angle='+(process.env.VR_GPU??'swiftshader')]});
try{
    await mkdir(out,{recursive:true});
    const rows=[];
    // Load in the opposite shadow region to the kill. The driver starts
    // fresh for every livery so earlier deaths cannot conceal a missing link.
    const liveries=[
        ['kestrel','original',false],['kestrel','independent-bands',true],
        ['legionary','alliance',true],['kestrel','custom',false],
        ['scrapper','alliance',false],['talon','independent-surveyor',false],
        ['concord-carrier','original',true],['picket','original',false],
    ];
    const modes=(process.env.VR_WRECK_MODES??'warm,cold').split(',');
    const cases=modes.flatMap(mode=>liveries.map(([variant,livery,shadow])=>({variant,livery,shadow,mode})));
    for(const fixture of cases){
        const {variant,livery,mode}=fixture;
        const page=await browser.newPage({serviceWorkers:'block'}),errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        await page.route('**/wreck-resources.html',route=>route.fulfill({contentType:'text/html',
            body:'<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"./vendor/three.module.min.js"}}</script>'}));
        await page.goto(base+'/wreck-resources.html');
        const result=await page.evaluate(async({variant,livery,shadow,mode})=>{
            const T=await import('three');
            const {SpaceRenderer,GLB_SHIP_CONFIG,npcShipScaleForVariant}=await import('./src/game/render.js');
            const {buildGlbScene}=await import('./src/game/glbLoader.js');
            const {editablePaint}=await import('./src/game/paintDesign.js');
            const {fleetPaintPath}=await import('./src/game/fleetPaintCatalog.js');
            const {ShipWreckFactory}=await import('./src/game/shipWreckFx.js');
            const {wreckLayouts}=await import('./src/game/wreckLayouts.js');
            const {spawnCover}=await import('./src/game/wreckCover.js');
            const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
            let links=0,buffers=0;
            for(const [name,count] of [['linkProgram',()=>links++],['createBuffer',()=>buffers++],['deleteBuffer',()=>buffers--]]){
                const method=gl[name];gl[name]=function(...args){count();return method.apply(this,args);};
            }
            const renderer=new T.WebGLRenderer({canvas,context:gl});renderer.setSize(128,96);
            const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,4/3,.1,1e5),sun=new T.DirectionalLight();
            sun.position.set(1,2,2);scene.add(sun,new T.AmbientLight());
            const root=new T.Group();
            const r=Object.assign(Object.create(SpaceRenderer.prototype),{renderer,camera,scene,sunLight:sun,combatWarmupRoot:root,wreckLayouts,
                glbShipModels:new Map(),effects:[],shipMeshes:new Map(),radialTexture:()=>null,
                wreckFactory:{schedule(){}},ensureGlbShipModel(){},createDronePorts:()=>new T.Group()});
            const cfg=GLB_SHIP_CONFIG[variant],actor={id:'victim',variant,livery:livery==='custom'?editablePaint('original',variant):livery,faction:'concord',role:'trader',
                position:[0,0,0],rotation:[0,0,0,1],velocity:[0,0,0]};
            const bytes=await (await fetch(fleetPaintPath(variant,livery)??cfg.path??'assets/models/ships/'+cfg.file)).arrayBuffer();
            const model=r.prepareGlbShip(await buildGlbScene(bytes),cfg,variant);
            const source=r.createGlbShipMesh(actor,model,cfg,variant);
            const box=new T.Box3().setFromObject(source.children[0]),center=box.getCenter(new T.Vector3());
            camera.position.copy(center).addScaledVector(new T.Vector3(1,.7,1.5).normalize(),box.getSize(new T.Vector3()).length()*1.8);
            camera.lookAt(center);scene.add(source);
            r.stationWarmupTarget=new T.WebGLRenderTarget(128,96,{type:T.HalfFloatType});
            renderer.setRenderTarget(r.stationWarmupTarget);
            const factory=r.wreckFactory=new ShipWreckFactory();
            factory.scheduleSlice=()=>{}; // Explicitly render both sides of each section handoff.
            renderer.shadowMap.type=T.PCFSoftShadowMap;
            renderer.shadowMap.enabled=!shadow;sun.castShadow=!shadow;
            if(await r.prepareNewTrafficModel(variant,model)===false)throw Error('Traffic warmup interrupted: '+variant);
            renderer.shadowMap.enabled=shadow;sun.castShadow=shadow;
            renderer.render(scene,camera);scene.remove(source);
            const startBuffers=buffers, samples=[],killLinks=[],detailLinks=[];
            for(let i=0;i<(variant==='picket'&&mode==='warm'?20:1);i++){
                if(variant==='picket'){source.userData.rotor.rotation.y=.17+i*.27;source.userData.rotor.updateMatrix();}
                if(mode==='warm')factory.prepare(source);
                const bodies=mode==='cold'?spawnCover({coverSections:[],save:{player:{position:[0,0,0]}}},actor,variant,npcShipScaleForVariant(variant)):[];
                const before=links;
                r.spawnShipWreck(actor,variant,4,bodies,source);
                renderer.render(scene,camera);
                killLinks.push(links-before);
                const previewLinks=links;
                for(const [key,job] of factory.jobs){
                    while(!factory.step(key,job)){}
                    renderer.render(scene,camera);
                }
                detailLinks.push(links-previewLinks);
                for(const fx of r.effects.splice(0)){
                    scene.remove(fx.object);
                    if(fx.dispose)fx.dispose();else r.disposeObject(fx.object);
                }
                for(const view of r.coverVisuals?.values()??[]){view.mesh.removeFromParent();view.dispose();}
                r.coverVisuals?.clear();
                samples.push({templates:factory.cache.size,geometries:factory.geometries.size,liveBuffers:buffers-startBuffers});
            }
            factory.dispose();renderer.dispose();renderer.forceContextLoss();
            return {variant,livery,shadow,mode,killLinks,detailLinks,samples};
        },fixture);
        rows.push(result);await writeFile(out+'/resources.json',JSON.stringify(rows,null,2));await page.close();
        assert.deepEqual(errors,[]);
        console.log(mode,variant,livery,result.killLinks[0],result.detailLinks[0],JSON.stringify(result.samples.at(-1)));
    }
    for(const row of rows){
        assert.ok([...row.killLinks,...row.detailLinks].every(n=>n===0),row.variant+' first-death shader links ('+row.mode+')');
        if(row.samples.length===20)
            assert.ok(row.samples.at(-1).liveBuffers<=row.samples[9].liveBuffers,'rotating dish buffer retention');
    }
}finally{await browser.close();}
