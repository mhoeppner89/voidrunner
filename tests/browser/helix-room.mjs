// Run against the served game. VR_HELIX selects one independent art direction.
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const profile=process.env.VR_PROFILES, apple=profile==='iphone', desktop=profile==='desktop';
const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:'chrome',args:['--mute-audio','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]});
const out='output/helix';
await mkdir(out,{recursive:true});
try {
    for(const variant of (process.env.VR_HELIX??'astra,opus').split(',')){
        const p=await browser.newPage({...(desktop?{viewport:{width:1366,height:768}}:devices[apple?'iPhone 13 landscape':'Pixel 7 landscape']),
            locale:desktop?'en-US':'de-DE',deviceScaleFactor:1,serviceWorkers:'block'});
        p.setDefaultTimeout(45000);
        const errors=[];
        p.on('console',e=>{if(/(?:Helix|Dock) room unavailable|Could not prepare opening room|Shader Error|GL_INVALID/.test(e.text()))errors.push(e.text());});
        p.on('pageerror',e=>errors.push(e.message));
        // Exercise the dialog fallback used on iOS 16 as well as native popovers.
        if(apple)await p.addInitScript(()=>{delete HTMLElement.prototype.showPopover;});
        await p.addInitScript(()=>{
            localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0}));
            const A=window.AudioContext??window.webkitAudioContext;
            if(A)A.prototype.resume=async function(){await this.suspend();};
        });
        const click=selector=>p.locator(selector+':visible').first()[desktop?'click':'tap']();
        const cmd=id=>click('[data-ui-command="'+id+'"]');
        const ready=async room=>{
            await p.waitForSelector('.'+room+'.helix-live canvas.helix-stage');
            await p.evaluate(()=>document.fonts.ready);
            await p.waitForFunction(()=>getComputedStyle(document.querySelector('.helix-live .scene-pointers')).opacity==='1');
            if(variant==='opus'||room==='market-scene'){
                await p.waitForFunction(()=>window.r.ui.helixRoom?.traffic.lane?.children
                    .filter(c=>c.children.length&&c.getObjectByProperty('isMesh',true)).length===2);
                const result=await p.evaluate(()=>{
                    const {traffic,resolve,target,canvas}=window.r.ui.helixRoom;
                    return {
                        ships:traffic.lane.children.map(c=>c.name),
                        colour:resolve.material.uniforms.tScene.value===target.texture,
                        depth:resolve.material.uniforms.tDepth.value===target.depthTexture,
                        size:canvas.width===target.width&&canvas.height===target.height
                    };
                });
                assert.deepEqual(result,{ships:['atlas',room==='market-scene'?'speedster':'wayfarer'],colour:true,depth:true,size:true});
            }
            const info=await p.evaluate(()=>{
                const {renderer,camera,room,scene,stage}=window.r.ui.helixRoom;
                const issues=[];
                const rects=[];
                for(const el of scene.querySelectorAll('.scene-pointer,.concourse-hover-ship')){
                    const b=el.getBoundingClientRect();
                    const label=el.querySelector('b')?.textContent??'ship';
                    if(!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))issues.push(label+' blocked');
                    if(b.left<0||b.right>innerWidth||b.bottom>innerHeight||b.height<43)issues.push(label+' clipped');
                    for(const q of rects)if(Math.min(q.right,b.right)-Math.max(q.left,b.left)>1&&Math.min(q.bottom,b.bottom)-Math.max(q.top,b.top)>1)
                        issues.push(label+' overlaps '+q.label);
                    rects.push({...b.toJSON(),label});
                }
                for(const e of scene.querySelectorAll('[data-person-id]')){
                    const id=e.dataset.personId;
                    if(id==='mara-vek'||id==='rin-vek'){
                        const head=stage.getObjectByName(id+'-head');
                        if(!head?.isMesh||head.material.uniforms.tFace||head.material.uniforms.paint)
                            issues.push(id+' is missing a modeled face');
                    }
                    if(!room.anchors[id]?.isObject3D)issues.push(id+' has no 3D anchor');
                    const pos=room.anchors[id].position.clone().setFromMatrixPosition(room.anchors[id].matrixWorld).project(camera);
                    const rect=scene.getBoundingClientRect();
                    const bodyX=rect.left+rect.width*(1+pos.x)*.5;
                    const bodyY=rect.top+rect.height*(1-pos.y)*.5+Math.min(32,.11*rect.height);
                    if(!e.contains(document.elementFromPoint(bodyX,bodyY)))issues.push(id+' body blocked');
                }
                if(!stage.isScene||!camera.isPerspectiveCamera||getComputedStyle(document.querySelector('.dock-backdrop')).visibility!=='hidden')issues.push('missing full scene');
                const {calls,triangles}=renderer.info.render;
                return {calls,triangles,issues};
            });
            console.log(profile,variant,room,JSON.stringify(info));
            if(info.issues.length)await shot('failed');
            assert.deepEqual(info.issues,[]);
            assert.deepEqual(errors,[]);
        };
        const shot=async label=>p.screenshot({path:out+'/'+variant+'-'+profile+'-'+label+'.jpg',quality:94});
        await p.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4233')+'/game.html'+(variant==='opus'?'':'?helix='+variant));
        await cmd('new');await cmd('skip-new-career');
        await p.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
        // Check the initial presentation before a second visit could mask a
        // room still waiting on the flight renderer or the loading cover.
        await p.evaluate(()=>{window.r=__VOID_PRIVATEER__.getRuntime();});
        await ready('concourse-screen');
        assert.equal(await p.evaluate(()=>!!r.ui.helixRoom.opening),false);
        await p.evaluate(()=>r.ui.showDock(r.save,'helix'));
        await ready('concourse-screen');await shot('port');
        if(variant==='opus')assert.deepEqual(await p.evaluate(()=>{
            const room=r.ui.helixRoom,lane=room.traffic.lane;
            const step=()=>{
                cancelAnimationFrame(room.frame);
                room.draw(room.last+100);
                return room.suspended;
            };
            r.ui.setLoading(true);
            try{
                const still=step();
                lane.hullAdded=true;
                const arrival=step(),settled=step();
                r.ui.setLoading(false);
                const resumed=step();
                return [still,arrival,settled,resumed,lane.exposed];
            }finally{
                r.ui.setLoading(false);
                cancelAnimationFrame(room.frame);
                room.last=0;
                room.draw(performance.now());
            }
        }),[true,false,true,false,true],'covered rooms only redraw when a new hull arrives');
        if(variant==='opus'&&!desktop){
            const landscape=p.viewportSize();
            await p.setViewportSize({width:landscape.height,height:landscape.width});
            await p.locator('#rotate-notice').waitFor({state:'visible'});
            await p.waitForFunction(()=>r.ui.helixRoom.suspended);
            const covered=await p.evaluate(async()=>{
                // This renderer also does a finite upload of the two neighbouring
                // rooms. Only the live concourse has a continuous draw loop.
                const room=r.ui.helixRoom,stage=room.stage,after=stage.onAfterRender;
                let draws=0;
                stage.onAfterRender=function(...args){draws++;return after.apply(this,args);};
                try{
                    const start=room.elapsed,now=performance.now();
                    do await new Promise(resolve=>requestAnimationFrame(resolve));
                    while(performance.now()-now<350);
                    return {start,elapsed:room.elapsed,draws,frame:room.renderer.info.render.frame};
                }finally{stage.onAfterRender=after;}
            });
            assert.equal(covered.elapsed,covered.start,'portrait cover freezes the room clock');
            assert.equal(covered.draws,0,'portrait cover stops drawing the active room');
            await p.setViewportSize(landscape);
            await p.locator('#rotate-notice').waitFor({state:'hidden'});
            await p.waitForFunction(({elapsed,frame})=>{
                const room=r.ui.helixRoom;
                return !room.suspended&&room.elapsed>elapsed&&room.renderer.info.render.frame>frame;
            },covered);
        }
        // Speed through the delivery, then leave while the next passenger
        // is on the way. Changing terminals mustn't replay the opening.
        if(variant==='opus')await p.evaluate(()=>{
            window.visit=r.ui.helixRoom;
            window.portStage=visit.stage;
            visit.elapsed=48;
        });
        const menu=p.locator('#dock-directory');
        assert.equal(await menu.count(),1);
        assert.equal(await menu.isVisible(),false);
        await click('.dock-directory-key');
        assert.ok(await menu.isVisible());
        await click('[data-dock-jump="market:equipment"]');
        await p.waitForFunction(()=>r.ui.marketPoint==='equipment');
        assert.equal(await menu.isVisible(),false);
        await cmd('market-overview');await ready('market-scene');
        await cmd('dock-concourse');await ready('concourse-screen');
        await click('.concourse-pointer-market');
        await ready('market-scene');await shot('market');
        await p.evaluate(()=>{
            window.exchange=r.ui.helixRoom.stage;
            const renderer=r.ui.concourseShip.renderer;
            window.dockSettings=()=>[renderer.toneMapping,renderer.toneMappingExposure,
                renderer.shadowMap.enabled,renderer.domElement.className,renderer.domElement.style.cssText];
            window.originalDock=JSON.stringify(dockSettings());
        });
        for(const id of ['commodities','equipment','shipyard']){
            await click('.market-pointer-'+id+' .helix-body');
            await p.waitForFunction(point=>r.ui.marketPoint===point&&document.querySelector('#market-point-content')?.childElementCount>0,id);
            if(id!=='commodities'){
                await p.waitForFunction(()=>r.ui.shipPreviews[0]?.sceneDrawCalls>0);
                const view=await p.evaluate(()=>{
                    const preview=r.ui.shipPreviews[0], canvas=preview.renderer.domElement;
                    return {shared:preview.renderer===r.ui.concourseShip.renderer,
                        shown:canvas.isConnected && canvas.getBoundingClientRect().width>0 &&
                            getComputedStyle(canvas).visibility==='visible' && !canvas.style.transform};
                });
                assert.ok(view.shown,'preview has no leftover dock crop or hidden state');
                if(!desktop)assert.ok(view.shared,'reuse the paused dock context at '+id);
            }
            await cmd('market-overview');
            await ready('market-scene');
            assert.ok(await p.evaluate(()=>!r.ui.shipPreviews.length&&JSON.stringify(dockSettings())===originalDock),
                'restore the dock renderer on leaving each counter');
            assert.ok(await p.evaluate(()=>r.ui.helixRoom.stage===exchange),'market survives counter visits');
        }
        await cmd('dock-concourse');await ready('concourse-screen');
        if(variant==='opus')assert.ok(await p.evaluate(()=>visit.elapsed>=48&&visit.stage===portStage),'concourse and its shift survive room changes');
        await click('.concourse-pointer-bar');
        await ready('bar-scene');await shot('bar');
        if(variant==='opus')assert.ok(await p.evaluate(()=>visit.rooms.size===3&&!visit.pending.size),'one resident set per room');
        const mara=p.locator('[data-person-id="mara-vek"]');
        const b=await mara.boundingBox();
        await (desktop?p.mouse.click(b.x+b.width/2,b.y+b.height+32):p.touchscreen.tap(b.x+b.width/2,b.y+b.height+32));
        await p.waitForSelector('#adventure-panel .adventure-choices button');
        await cmd('adventure-exit');
        await p.evaluate(()=>{
            // Exercise all five contacts plus the regulars seated on this visit.
            r.ui.barMarketEvent=()=>({heard:{}});
            r.save.story.ch2.unlocked=true;
            r.ui.switchToTerminal('bar');
        });
        await ready('bar-scene');
        const guests=await p.locator('[data-person-id]').evaluateAll(nodes=>nodes.map(node=>node.dataset.personId).sort());
        assert.deepEqual(guests.filter(id=>!id.startsWith('regular-')),
            ['crew','lane-patron','mara-vek','rin-vek','stock-traffic']);
        assert.deepEqual(guests,await p.evaluate(()=>r.ui.barPeople().map(person=>person.id).sort()));
        await shot('crowded');
        await p.emulateMedia({reducedMotion:'reduce'});
        await p.evaluate(()=>{
            delete r.ui.barMarketEvent;
            r.save.story.ch2.unlocked=false;
            r.save.story.ch1.step=3;
            r.ui.switchToTerminal('bar');
        });
        await ready('bar-scene');
        assert.equal(await p.evaluate(()=>!!r.ui.helixRoom.room.anchors['rin-vek']),false);
        await click('.bar-pointer-missions');
        assert.equal(await p.evaluate(()=>r.ui.barPanel),'missions');
        await p.evaluate(()=>r.ui.switchToTerminal('concourse'));
        await ready('concourse-screen');
        if(desktop){
            await p.emulateMedia({reducedMotion:'no-preference'});
            await p.evaluate(()=>r.ui.showDock(r.save,'helix',{arrival:true}));
            await p.waitForFunction(()=>r.ui.concourseShip?.phase==='landing');
            assert.ok(await p.locator('.scene-pointers').evaluate(e=>e.inert));
            await p.waitForFunction(()=>!r.ui.concourseArrivalPending);
            await ready('concourse-screen');
        }
        await click('.concourse-hover-ship');
        if(desktop){
            await p.waitForFunction(()=>r.ui.concourseShip?.phase==='takeoff');
            await p.waitForSelector('.planet-transit');
        }
        await p.waitForFunction(()=>!r.save.player.dockedAt);
        assert.equal(await p.evaluate(()=>!!r.ui.helixRoom),false);
        if(variant==='opus')assert.ok(await p.evaluate(()=>!visit.rooms.size&&!visit.pending.size&&!visit.roomLights.size&&!visit.traffic.models.size),'launch releases all rooms');
        assert.deepEqual(errors,[]);
        await p.close();
    }
} finally {await browser.close();}
