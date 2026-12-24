import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {chromium, devices} from 'playwright';
import {existsSync} from 'node:fs';

const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4173';
const out = process.env.VR_WRECK_OUTPUT ?? 'output/wreck-preparation';
await mkdir(out, {recursive:true});
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined, args:[
    '--mute-audio', '--use-angle='+(process.env.VR_GPU??'swiftshader'), '--enable-unsafe-swiftshader',
]});
try {
    const page = await browser.newPage({...devices['Pixel 7 landscape'], serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if(m.type()==='error')errors.push(m.text()); });
    await page.route('**/wreck-preparation.html', route => route.fulfill({contentType:'text/html',
        body:'<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"./vendor/three.module.min.js"}}</script>'}));
    await page.goto(base+'/wreck-preparation.html');
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.VR_CPU_RATE??1)});
    const results=[];
    const cases=[
        {variant:'kestrel',livery:'original'},
        {variant:'legionary',livery:'alliance'},
        {variant:'talon',livery:'independent-surveyor'},
        {variant:'kestrel',livery:'independent-bands'},
        {variant:'concord-carrier'},
    ];
    for(const {variant,livery} of cases){
        const name=livery&&livery!=='original'?variant+'-'+livery:variant;
        const modes=['warm','cold'];
        if(name==='kestrel')modes.push('raw','after-race');
        if(name==='kestrel'||name==='concord-carrier')modes.push('partial');
        for(const mode of modes){
            const row=await page.evaluate(async({variant,livery,mode})=>{
                const T=await import('three');
                const {SpaceRenderer,GLB_SHIP_CONFIG,npcShipScaleForVariant}=await import('/src/game/render.js');
                const {loadGlb}=await import('/src/game/glbLoader.js');
                const {ShipWreckFactory,wreckLayoutKey}=await import('/src/game/shipWreckFx.js');
                const {wreckLayouts}=await import('/src/game/wreckLayouts.js');
                const {spawnCover,advanceCover}=await import('/src/game/wreckCover.js');
                const require=(ok,msg)=>{if(!ok)throw Error(variant+' '+mode+' '+msg);};
                const seed=value=>{let state=value;Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);};
                const originalRandom=Math.random;
                seed(711);
                const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,640/420,.1,1e5);
                const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});gl.setSize(640,420,false);
                gl.toneMapping=T.ACESFilmicToneMapping;scene.background=new T.Color(0x101a2b);
                const sun=new T.DirectionalLight(0xffe6d0,3.8);sun.position.set(1,2,2);
                scene.add(sun,new T.AmbientLight(0xeefaee,2));
                const r=Object.assign(Object.create(SpaceRenderer.prototype),{qualityMode:'high',scene,camera,
                    effects:[],shipMeshes:new Map(),wreckLayouts,ensureGlbShipModel(){},
                    wreckFactory:{schedule(){}},createDronePorts:()=>new T.Group()});
                const cfg=GLB_SHIP_CONFIG[variant],actor={id:'review-death',variant,livery,role:'trader',faction:'concord',
                    position:[0,0,0],rotation:[0,0,0,1],velocity:[0,0,0],capitalClass:variant==='concord-carrier'?'carrier':undefined};
                let model;
                if(mode==='cold'||mode==='after-race'){
                    // First death immediately after flight publishes the GLB. The
                    // factory below has never seen this ship or its material partition.
                    r.glbShipModels=new Map();r.glbShipLoading=new Map();
                    r.prepareNewTrafficModel=async()=>true;
                    if(mode==='after-race'){
                        r.shipMeshes.set('racer',{userData:{variant},presentationActor:{race:{}}});
                    }
                    SpaceRenderer.prototype.ensureGlbShipModel.call(r,variant);
                    model=await r.glbShipLoading.get(variant);
                    if(mode==='after-race'){
                        require(typeof model.prepareCombatWreck==='function','race-only load eagerly prepared a wreck');
                        const voxel=new T.Group();
                        r.swapShipMesh(actor,voxel,model,variant);
                        const work=model.prepareCombatWreck();
                        require(model.prepareCombatWreck()===work,'duplicate combat preparation');
                        await work;
                        require(!model.prepareCombatWreck,'fighter still waiting after preparation');
                    }
                }else{
                    // Use the same authored contact shadows as the streamed hull.
                    // Only the wreck preparation state should vary between cases.
                    model=r.prepareGlbShip(await loadGlb(cfg.path??'assets/models/ships/'+cfg.file),cfg,variant);
                }
                const source=r.createGlbShipMesh(actor,model,cfg,variant);
                const twin=mode==='partial'?r.createGlbShipMesh(actor,model,cfg,variant):undefined;
                // Enlarge the single-hull Kestrel in the controlled regression
                // only. This exercises the capital collision fallback for bodies
                // whose section contains no complete authored primitive.
                if(mode==='partial'&&variant==='kestrel'){
                    for(const ship of [source,twin]){ship.scale.multiplyScalar(4);ship.userData.baseScale*=4;}
                }
                const factory=r.wreckFactory=new ShipWreckFactory();scene.add(source);
                r.shipMeshes.set(actor.id,source);source.userData.presented=true;source.presentationActor=actor;
                const box=new T.Box3().setFromObject(source.children[0]),centre=box.getCenter(new T.Vector3());
                camera.position.copy(centre).addScaledVector(new T.Vector3(1,.70,1.5).normalize(),box.getSize(new T.Vector3()).length()*1.8);
                camera.lookAt(centre);camera.updateMatrixWorld();
                const materials=root=>{
                    const list=new Set();
                    root.traverse(m=>{for(const paint of [m.material].flat())if(paint)list.add(paint);});
                    return list;
                };
                if(livery)require(source.userData.livery===livery,'incorrect source livery');
                const shipPaint=materials(source),retired=new Set();
                for(const m of shipPaint)m.addEventListener('dispose',()=>retired.add(m));
                const session={coverSections:[],save:{player:{position:[0,0,0]}}};
                const bodies=spawnCover(session,actor,variant,npcShipScaleForVariant(variant));
                if(mode==='warm')factory.prepare(source);
                if(mode==='partial'){
                    // Stop time at a real section boundary, with another section
                    // still building. A second ship dies while sharing that job.
                    factory.scheduleSlice=()=>{};
                    factory.schedule(source);
                    const [key,job]=factory.jobs.entries().next().value;
                    const first=wreckLayouts[wreckLayoutKey(job.data)][0],slots=job.data.slots.flat();
                    const materials=new Set(first[4].map(entry=>{
                        const [primitive,component]=Array.isArray(entry)?entry:[entry,''];
                        return component+'|'+(primitive<0?primitive:slots[primitive]);
                    }));
                    while(job.next<materials.size+1)require(!factory.step(key,job),'fixture fully prepared');
                    require(!job.preview,'ordinary idle preparation already created a death preview');
                }
                gl.render(scene,camera);
                seed(812);
                const start=performance.now();
                r.spawnShipWreck(actor,variant,4,bodies);
                const killMs=performance.now()-start;
                const fx=r.effects.find(e=>e.combatWreck);
                r.retireHull(source,'destroy');r.updateEffects(0);
                const bodyRoots=bodies.map(b=>r.coverVisuals.get(b).mesh);
                const drawable=m=>m.visible&&m.isMesh&&m.geometry.attributes.position?.count>0&&m.geometry.drawRange.count>0;
                const allVisible=root=>{const a=[];root.traverseVisible(m=>{if(drawable(m))a.push(m);});return a;};
                const sections=()=>[...bodyRoots,...fx.sections.map(s=>s.group)];
                let protectedBuffers=0, sharedKillSections=0;
                if(twin){
                    const second=factory.create(twin,actor,[],wreckLayouts);
                    const twinPaint=materials(twin);
                    twin.visible=false;r.retireHull(twin,'destroy');
                    scene.add(second.object);gl.render(scene,camera);
                    for(const m of allVisible(second.object))
                        for(const paint of [m.material].flat())require(!twinPaint.has(paint),'second kill borrows disposed paint');
                    scene.remove(second.object);
                    const [key,job]=factory.jobs.entries().next().value;
                    for(const s of job.preview.sections.filter(s=>s.ready)){
                        require(allVisible(second.sections.find(p=>p.key===s.key).group).length,'ready section hidden on second kill');
                        sharedKillSections++;
                    }
                    // Capture the active collision preview's actual buffers before a
                    // partial allocation. A grey fragment must never replace them.
                    const check=new Map();
                    for(const s of job.preview.sections.filter(s=>!s.ready)){
                        for(const {geometry} of s.parts)
                            if(geometry.attributes.position)check.set(geometry,{s,pos:geometry.attributes.position,index:geometry.index});
                    }
                    const collisionCase=variant==='kestrel';
                    if(collisionCase)require([...check.keys()].some(g=>g.userData.collisionPreview),'fixture lacks a collision proxy');
                    while(collisionCase?!protectedBuffers:job.preview.sections.filter(s=>s.ready).length<2){
                        factory.step(key,job);
                        require(factory.jobs.size,'no mid-fill sample before completion');
                        for(const [g,{s,pos,index}] of check){
                            if(s.ready)continue;
                            require(pos===g.attributes.position&&index===g.index,'preview buffers changed during a partial section fill');
                            if(job.fills.has(g)&&g.userData.collisionPreview){
                                gl.render(scene,camera);
                                protectedBuffers++;
                            }
                        }
                    }
                    require(sharedKillSections>0,'missing partially prepared sections');
                    second.dispose();
                }
                const imgs={},frames=[],times=[0,100,300,600];
                let tick=0,detailMs=factory.jobs.size?null:0,checkedPaints=0;
                const clock=performance.now();
                for(const ms of times){
                    if(mode==='cold'){
                        while(performance.now()-clock<ms){
                            await new Promise(requestAnimationFrame);
                            const job=factory.jobs.values().next().value;
                            if(detailMs===null&&!job)detailMs=performance.now()-clock;
                        }
                    }
                    while(tick<Math.round(ms*.06)){
                        advanceCover(session,1/60,0);r.syncCover(1,1/60);r.updateEffects(1/60);tick++;
                    }
                    gl.render(scene,camera);
                    const visible=sections().map(allVisible);
                    for(const list of visible){
                        require(list.length>0,'a collidable or cosmetic section was invisible at '+ms);
                        for(const m of list)for(const paint of [m.material].flat())
                            require(!shipPaint.has(paint)&&!retired.has(paint)&&paint.opacity>0,'wreck uses retired or invisible paint at '+ms);
                    }
                    if(ms===0&&livery&&mode!=='partial'){
                        const keys=m=>Object.entries(gl.properties.get(m).uniforms??{}).filter(([k])=>/^(vr|ip|wf|cp)[A-Z]/.test(k));
                        const paints=new Set(visible.flat().flatMap(mesh=>[mesh.material].flat()));
                        for(const copy of paints){
                            const key=copy.customProgramCacheKey(),suffix=':wreck-source-frame';
                            if(!key.endsWith(suffix))continue;
                            const uniforms=keys(copy);
                            require([...shipPaint].some(src=>src.name===copy.name&&key===src.customProgramCacheKey()+suffix
                                // Wrecks keep the paint but power down the lamps.
                                &&src.emissive.equals(copy.emissive)&&Math.min(src.emissiveIntensity,.46)===copy.emissiveIntensity
                                &&Object.keys(src).every(k=>!src[k]?.isTexture||src[k]===copy[k])
                                &&keys(src).length===uniforms.length&&uniforms.every(([k,u])=>{
                                    const v=gl.properties.get(src).uniforms?.[k]?.value;
                                    return v===u.value||Boolean(v?.equals?.(u.value));
                                })),'paint, atlas, emissive or projected uniform changed for '+copy.name);
                            if(uniforms.length)checkedPaints++;
                        }
                        if(livery!=='original')require(checkedPaints>0,'missing projected paint uniforms');
                    }
                    if(ms>=300)require(retired.size>0,'source disposal did not execute');
                    if(mode==='partial')require(factory.jobs.size,'controlled job finished before inspection');
                    if(mode!=='partial')imgs[ms]=gl.domElement.toDataURL();
                    frames.push({ms,visible:visible.map(m=>m.length),ready:!factory.jobs.size,retired:retired.size});
                }
                if(mode==='partial'){
                    // Local pilot kills create a temporary exterior in a try/finally.
                    // Its material disposal happens before the first wreck draw.
                    const pilot={...actor,id:'pilot'},owned=new Set();
                    r.glbShipModels=new Map([[variant,model]]);
                    const dispose=r.disposeGlbShip.bind(r);
                    r.disposeGlbShip=ship=>{for(const paint of materials(ship))owned.add(paint);dispose(ship);};
                    const anchor=r.spawnPilotWreck(pilot,4);gl.render(scene,camera);
                    require(owned.size>0,'temporary pilot ship was not disposed');
                    for(const m of allVisible(anchor))for(const paint of [m.material].flat())
                        require(!owned.has(paint),'pilot wreck borrows temporary material');
                }
                if(factory.jobs.size){
                    const [key,job]=factory.jobs.entries().next().value;
                    while(!factory.step(key,job)){}
                }
                gl.render(scene,camera);const final=gl.domElement.toDataURL();
                for(const view of r.coverVisuals.values())view.dispose();
                fx.dispose();factory.dispose();gl.dispose();gl.forceContextLoss();Math.random=originalRandom;
                return {variant,livery,mode,killMs,detailMs,checkedPaints,bodies:bodies.length,frames,protectedBuffers,sharedKillSections,imgs,final};
            },{variant,livery,mode});
            const prefix=out+'/'+name+'-'+mode;
            for(const [ms,png] of Object.entries(row.imgs))await writeFile(prefix+'-'+ms+'.png',Buffer.from(png.split(',')[1],'base64'));
            delete row.imgs;
            if(mode==='warm')await writeFile(prefix+'-prepared.png',Buffer.from(row.final.split(',')[1],'base64'));
            if(mode==='cold'||mode==='raw'||mode==='after-race'){
                for(const ms of livery?[0,100,300,600]:[]){
                    assert.ok((await readFile(prefix+'-'+ms+'.png')).equals(await readFile(out+'/'+name+'-warm-'+ms+'.png')),name+' cold vs warm at '+ms+' ms');
                }
                assert.ok(Buffer.from(row.final.split(',')[1],'base64').equals(await readFile(out+'/'+name+'-warm-prepared.png')),name+' fully prepared frame');
            }
            delete row.final;results.push(row);
            await writeFile(out+'/review.json',JSON.stringify(results,null,2));
            console.log(name,mode,Math.round(row.killMs)+' ms',row.bodies+' physical pieces',row.protectedBuffers+' partial buffer checks');
        }
    }
    assert.ok(results.some(row=>row.protectedBuffers>0),'covered a pending section between sub-part fills');
    assert.deepEqual(errors,[]);
} finally { await browser.close(); }
