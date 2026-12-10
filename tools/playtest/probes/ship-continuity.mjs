// Fixed-camera render frames through each authored group and retreat, with a
// separate close-range cloud pass and career traffic replacement. One seed.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
const base=process.env.VR_BASE_URL ?? 'http://127.0.0.1:4173';
const out=process.env.OUT ?? 'output/ship-continuity.json';
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const angle=process.env.VR_GPU==='metal'?'metal':'swiftshader';
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+angle,'--enable-unsafe-swiftshader']});
const report=[];
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
    page.on('pageerror',error=>console.error(error.message));
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,vibration:false,language:'en'}));
    });
    await page.goto(base+'/game.html?startup-probe=1',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.__VOID_PRIVATEER__?.startArenaRun);
    await page.evaluate(async()=>{
        const {newArenaRun,writeArenaRun}=await import('/src/game/arenaRun.js');
        writeArenaRun(newArenaRun(false,718));
        await __VOID_PRIVATEER__.startArenaRun(true);
    });
    async function installSampler(){
        await page.evaluate(async()=>{
            const s=__VOID_PRIVATEER__.getRuntime(), r=s.renderer;
            cancelAnimationFrame(s.frameId);s.audio.setVolumes(0,0);
            const T=await import('three'), camera=r.camera;
            const paints=new WeakMap(),localBounds=new WeakMap(), corner=new T.Vector3(), inverse=new T.Matrix4();
            const step=1/30;
            function footprint(root){
                if(!root.visible||!root.parent)return 0;
                root.updateWorldMatrix(true,true);
                let bounds=localBounds.get(root);
                if(!bounds){
                    const solids=new Set();
                    bounds=new T.Box3();inverse.copy(root.matrixWorld).invert();
                    root.traverseVisible(o=>{
                        // Hull paint only. Exhaust, the ECM bubble and marker sprites have no hull footprint.
                        if(!o.isMesh||o.material?.transparent||o.material?.isShaderMaterial)return;
                        for(const m of Array.isArray(o.material)?o.material:[o.material])solids.add(m);
                        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
                        bounds.union(o.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld)));
                    });
                    if(!bounds.isEmpty()){localBounds.set(root,bounds);paints.set(root,[...solids]);}
                }
                if(bounds.isEmpty())return 0;
                let x0=1,y0=1,x1=-1,y1=-1;
                for(let i=0;i<8;i++){
                    corner.set((i&1?bounds.max:bounds.min).x,(i&2?bounds.max:bounds.min).y,(i&4?bounds.max:bounds.min).z);
                    corner.applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
                    if(corner.z>=-camera.near)continue;
                    corner.applyMatrix4(camera.projectionMatrix);
                    x0=Math.min(x0,corner.x);x1=Math.max(x1,corner.x);y0=Math.min(y0,corner.y);y1=Math.max(y1,corner.y);
                }
                const width=Math.min(1,x1)-Math.max(-1,x0),height=Math.min(1,y1)-Math.max(-1,y0);
                if(width<=0||height<=0)return 0;
                return Math.max(width*r.renderer.domElement.clientWidth/2,height*r.renderer.domElement.clientHeight/2);
            }
            window.samplePass=(label,point,offset,action,advance,frames=42)=>{
                camera.position.fromArray(point).add(new T.Vector3(...offset));camera.lookAt(...point);camera.updateMatrixWorld();
                const trace=[],failures=[];
                let previous=new Map();
                function sample(frame){
                    const current=new Map(), covered=new Set();
                    const observe=(id,mesh)=>{
                        const px=footprint(mesh),solid=paints.get(mesh)??[];
                        // Inspect the actual depth-writing paint. A transition flag on
                        // an opaque hull cannot excuse a missing or broken material fade.
                        const coverage=solid.length?Math.max(...solid.map(m=>m.alphaHash||m.transparent?m.opacity:1)):0;
                        if(coverage>0)current.set(id,Math.max(current.get(id)??0,px));
                        if(coverage>0 && coverage<1)covered.add(id);
                    };
                    for(const [id,mesh] of r.shipMeshes)observe(id,mesh);
                    for(const fx of r.effects){
                        if(fx.hullId)observe(fx.hullId,fx.object);
                        if(fx.object.visible && fx.object.userData.hullId)covered.add(fx.object.userData.hullId);
                        // Older builds' effects have no owner. Match at the ignition point only.
                        if(fx.object.name==='ship-jump-arrival'||fx.streak){
                            for(const [id,mesh] of r.shipMeshes)if(mesh.position.distanceToSquared(fx.object.position)<4)covered.add(id);
                            for(const [id,last] of previous)if(last.position && fx.object.position.distanceToSquared(last.position)<4)covered.add(id);
                        }
                    }
                    const next=new Map(),row={};
                    for(const id of new Set([...current.keys(),...previous.keys()])){
                        const px=current.get(id)??0,last=previous.get(id),old=last?.px??0;
                        if(frame>=0 && (px===0&&old>6||px>6&&old===0) && !covered.has(id)&&!last?.covered)
                            failures.push({frame,id,from:old,to:px});
                        if(px||old||covered.has(id))row[id]=[+px.toFixed(2),covered.has(id)?1:0];
                        if(current.has(id))next.set(id,{px,covered:covered.has(id),position:r.shipMeshes.get(id)?.position.clone()});
                    }
                    previous=next;trace.push(row);
                }
                sample(-1);action?.();
                for(let i=0;i<frames;i++){
                    advance?.(i);s.save.world.time+=step;r.updateEffects(step);
                    r.syncShips(s.ships,1,s.save.world.time,step,s.deckWeather);sample(i);
                }
                return {label,trace,failures};
            };
        });
    }
    await installSampler();
    for(let level=1;level<=25;level++){
        const passes=await page.evaluate(async level=>{
            const s=__VOID_PRIVATEER__.getRuntime(), p=s.save.player,r=s.save.arenaRun;
            const {RUN_WAVES}=await import('/src/game/arenaRun.js'),{tickBattle}=await import('/src/game/arenaBattle.js');
            p.outfitting.loadouts[p.shipId].guns[0]='pulse-cannon';
            Object.assign(r,{phase:'prepare',wave:level-1,hullChosen:true,rewardChosen:true,decisions:{[level-1]:true},wingmen:[]});
            await s.startRunWave();s.tickArenaRun(3);
            const b=s.runBattle, wave=RUN_WAVES[level-1], rows=[];
            const pass=(label,ship,action)=>rows.push(samplePass(level+' '+label,ship.position,[0,20,155],action));
            const first=s.ships.find(a=>a.arenaRunEnemy);
            if(!first)throw Error('Missing opening group '+level);
            pass('opening',first);
            let elapsed=0;
            while(b.group<b.groups.length){
                // Free the reinforcement budget between observation windows.
                for(const a of s.ships)if(a.arenaRunEnemy && a!==b.target)a.hull=0;
                s.cleanupEntities();s.renderer.syncShips(s.ships,1,s.save.world.time,1/30);
                elapsed+=120;
                tickBattle(s,wave,elapsed);
                if(!b.warning)throw Error('Missing reinforcement warning at level '+level+' group '+b.group);
                const before=b.group;
                const anchor=b.warning.entry;
                const previousIds=new Set(s.ships.map(a=>a.id));
                tickBattle(s,wave,elapsed+8);
                const incoming=s.ships.find(a=>!previousIds.has(a.id));
                pass('group '+(before+1),incoming??anchor);
                if(b.group===before)throw Error('Reinforcement failed to arrive at level '+level);
            }
            // Fly the actual objective arrival branch while the transport is in
            // the camera. Moving the finish to the hull preserves its screen pose.
            if(b.target?.arenaJumpPoint && b.target.hull>0){
                const transport=b.target;
                transport.arenaJumpPoint=[...transport.position];
                pass('transport jump',transport,()=>tickBattle(s,wave,elapsed+9));
                if(!transport.arenaJumped)throw Error('Missing transport jump at level '+level);
            }
            const exits=s.ships.filter(a=>a.hull>0);
            if(exits.length){
                b.outcome='success';
                for(const a of exits)a.arenaRetreatAt=elapsed;
                pass('departure',b.target?.hull>0?b.target:exits[0],()=>tickBattle(s,wave,elapsed+20));
            }
            return rows;
        },level);
        report.push(...passes);
    }
    await page.evaluate(async()=>{await __VOID_PRIVATEER__.newGame();await __VOID_PRIVATEER__.launch();});
    await installSampler();
    report.push(...await page.evaluate(async()=>{
        const s=__VOID_PRIVATEER__.getRuntime(),r=s.renderer;
        const {clouds,DECK}=await import('/src/game/locations/thunderheadLayout.js');
        const {LOCATIONS}=await import('/src/game/data.js');
        const {hiddenByCloud,newWeather}=await import('/src/game/locations/thunderheadWeather.js');
        const point=[...s.save.player.position];point[2]-=s.playerStats().radarRange*1.35;
        let ship;
        const rows=[samplePass('career traffic in',point,[0,22,130],()=>{ship=s.spawnShip('patrol',point);})];
        rows.push(samplePass('career traffic out',point,[0,22,130],()=>{
            ship.lifetime=41;
            s.updateShip(ship,1/60,s.tmpShipPlayer.fromArray(s.save.player.position));
            if(ship.hull>0)throw Error('Career distance cull did not run');
            s.cleanupEntities();
        }));
        const bank=clouds[0],center=LOCATIONS[DECK].position.map((x,i)=>x+bank[i]);
        r.activeInstanceId=DECK;s.deckWeather=newWeather();
        ship=s.spawnShip('patrol',center);ship.rotation=[0,0,0,1];
        const move=i=>{
            ship.position[2]=center[2]+370-i*2.7;
            ship.deckHidden=hiddenByCloud(r.camera.position,ship.position,s.deckWeather);
        };
        rows.push(samplePass('Thunderhead crossing',center,[0,10,615],()=>move(0),move,175));
        return rows;
    }));
    await mkdir(new URL('.',new URL(out,'file://'+process.cwd()+'/')),{recursive:true});
    await writeFile(out,JSON.stringify(report));
    const failures=report.flatMap(row=>row.failures.map(f=>({...f,label:row.label})));
    const visiblePasses=report.filter(r=>r.trace.some(row=>Object.values(row).some(([px])=>px>6)));
    console.log(JSON.stringify({passes:report.length,visiblePasses:visiblePasses.length,frames:report.reduce((a,r)=>a+r.trace.length,0),violations:failures.length,examples:failures.slice(0,5),out}));
    if(failures.length||visiblePasses.length<26)process.exitCode=1;
} finally {await browser.close();}
