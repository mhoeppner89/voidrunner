// Reuse the physical-device events with a new desktop document for each.
// VR_EVENTS=brigid,fighter,missile,hyperdrive,launch also measures the two transitions.
import assert from 'node:assert/strict';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { chromium,webkit,devices } from 'playwright';
import { bootstrap,prepare } from '../../tools/playtest/probes/device-scenes.mjs';
import { isolateBrowserProfiles } from '../helpers/browser-profiles.mjs';
import { observeEvent } from '../../tools/playtest/probes/device-capacity-events.mjs';

await isolateBrowserProfiles(import.meta.url);
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4192',out=process.env.VR_EVENT_OUT??'output/combat-warmup';
const events=(process.env.VR_EVENTS??'fighter,missile,brigid').split(',');
await mkdir(out,{recursive:true});
const entry=(await readFile('index.html','utf8')).replace('<head>','<head><base href="/"><script>('+bootstrap+')()</script>');
await writeFile(out+'/entry.html',entry);

function auditCombatDraws() {
    const view=__VOID_PRIVATEER__.getRuntime().renderer, renderer=view.renderer;
    const gl=renderer.getContext(), parallel=gl.getExtension('KHR_parallel_shader_compile');
    const prepared=new Set(renderer.info.programs.filter(p=>p.program && (!parallel || gl.getProgramParameter(p.program,parallel.COMPLETION_STATUS_KHR))));
    const drawn=new Map(), draw=renderer.renderBufferDirect;
    const actors={fighter:false,seeker:false};
    renderer.renderBufferDirect=function(camera,scene,geometry,material,object,...rest) {
        const result=draw.call(this,camera,scene,geometry,material,object,...rest);
        // The arrival flash draws after the hull, against the resolved
        // scene depth. Its unlit program must also be ready on first use.
        const jump=view.jumpRipples && object.parent?.parent===view.jumpRipples;
        if(camera===view.camera && (scene===view.scene || jump) && renderer.getRenderTarget()?.width!==1){
            // The redesigned Scrapper GLB uses its display name (Balor).
            // Verify a live model draw, independent of exported node names.
            if(!actors.fighter && object.isMesh){
                for(let parent=object.parent;parent;parent=parent.parent){
                    const ship=parent.presentationActor;
                    if(ship?.role==='pirate' && parent.userData.glb && view.shipMeshes.get(ship.id)===parent){
                        actors.fighter=true;
                        break;
                    }
                }
            }
            if(object.name==='ordnance-seeker') actors.seeker=true;
            const program=renderer.properties.get(material).currentProgram;
            if(program && !drawn.has(program)) drawn.set(program,{name:object.name,material:material.type,prepared:prepared.has(program),key:program.cacheKey});
        }
        return result;
    };
    window.combatDraws=()=>({programs:[...drawn.values()],actors});
}
for (const profile of (process.env.VR_PROFILES??'desktop,iphone').split(',')) {
    const chrome=profile==='desktop';
    assert.ok(chrome||profile==='iphone');
    const browser=await (chrome?chromium:webkit).launch(chrome?{
        executablePath:process.env.VR_CHROME??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),
        args:process.platform==='darwin'?['--mute-audio','--use-gl=angle','--use-angle=metal']:['--mute-audio']
    }:{});
    try {
        for (const event of events) {
            const scene={fighter:'open',missile:'open',brigid:'breakup',launch:'concourse',hyperdrive:'open'}[event];
            assert.ok(scene,event);
            const context=await browser.newContext({...(!chrome&&devices['iPhone 13 landscape']),
                viewport:{width:896,height:364},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
            try {
                const page=await context.newPage(),errors=[];
                page.on('pageerror',error=>errors.push(String(error)));
                if(chrome) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:4});
                const device={eval:(fn,...args)=>page.evaluate('('+fn+')(...'+JSON.stringify(args)+')'),go:url=>page.goto(url)};
                await prepare(device,'desktop',scene,process.env.VR_EVENT_ENTRY??base+'/'+out+'/entry.html');
                if(event!=='launch') await page.evaluate(()=>__VOID_PRIVATEER__.pinFlightPerformance({width:896,fps:60,stableDeadline:false}));
                await page.evaluate(auditCombatDraws);
                const result=await page.evaluate(observeEvent,event);
                Object.assign(result,await page.evaluate(()=>window.combatDraws()));
                result.throttle=chrome?4:null;
                const submits=result.frames.filter(f=>f.rendered);
                const intervals=submits.slice(1).map((f,i)=>f.atMs-submits[i].atMs);
                result.submissions={max:Math.max(...intervals),over50:intervals.filter(ms=>ms>50).length};
                await writeFile(out+'/'+profile+'-'+event+'.json',JSON.stringify(result));
                console.log(profile,event,result.submissions);
                assert.deepEqual(errors,[]);
                if(event==='launch') assert.ok(result.marks.some(m=>m.label==='departure visible'),'The pilot regained a visible cockpit');
                if(['fighter','missile','brigid'].includes(event) && process.env.VR_MEASURE_ONLY!=='1') {
                    assert.ok(result.programs.length>0,'Captured visible flight draws');
                    if(event!=='brigid') assert.ok(result.actors.fighter,'The modeled enemy reached a visible draw');
                    if (event==='missile') assert.ok(result.actors.seeker,'The seeker reached a visible draw');
                    assert.deepEqual(result.programs.filter(p=>!p.prepared),[],'Every first-combat draw must reuse a prepared program');
                    assert.ok(result.marks.some(m=>m.label===(event==='missile'?'missile damage applied':'world.spawnShipWreck')));
                }
            } finally {await context.close();}
        }
    } finally {await browser.close();}
}
