// Visit all three rooms in the running game. Exercise the DOM targets after
// projection, including the smaller German landscape layout and a return visit.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const profile=process.env.VR_PROFILES, apple=profile==='iphone', desktop=profile==='desktop';
const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:'chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]});
const out='output/verge';
await mkdir(out,{recursive:true});
try {
    const p=await browser.newPage({...(desktop?{viewport:{width:1366,height:768}}:devices[apple?'iPhone 13 landscape':'Pixel 7 landscape']),
        locale:desktop?'en-US':'de-DE',deviceScaleFactor:1,serviceWorkers:'block'});
    p.setDefaultTimeout(45000);
    const errors=[];
    p.on('console',e=>{if(/room unavailable|Shader Error|GL_INVALID|Could not prepare .*room/.test(e.text()))errors.push(e.text());});
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0}));
        const A=window.AudioContext??window.webkitAudioContext;
        if(A)A.prototype.resume=async function(){await this.suspend();};
    });
    const click=selector=>p.locator(selector+':visible').first()[desktop?'click':'tap']();
    const cmd=id=>click('[data-ui-command="'+id+'"]');
    await p.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4233')+'/game.html');
    await cmd('new');await cmd('skip-new-career');
    await p.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
    await p.evaluate(()=>{window.r=__VOID_PRIVATEER__.getRuntime();});
    for(const id of (process.env.VR_PORTS??'rook,cairn,vesper,azure,helix').split(',')){
        const location=await p.evaluate(async id=>{
            window.oldRoom=r.ui.helixRoom;
            r.save.world.underworld??={};
            r.save.world.underworld[id]=(await import('./src/game/economy.js')).SYNDICATE_DEN_FAVOR;
            // Use the very model this market sells for a like-for-like comparison.
            const {LOCATIONS}=await import('./src/game/data.js');
            r.save.player.shipId=LOCATIONS[id].shipsForSale?.at(-1)??'wayfarer';
            r.save.player.dockedAt=id;r.ui.showDock(r.save,id);
            return {verge:LOCATIONS[id].systemId==='helios-verge',openPad:LOCATIONS[id].kind==='planet'&&id!=='siltbank-colony',shipyard:!!LOCATIONS[id].shipsForSale?.length};
        },id);
        const ready=async key=>{
            await p.waitForFunction(([id,key])=>{
                const h=r.ui.helixRoom;
                return h?.port===id&&h.roomKey===key&&h.scene?.matches('.helix-live')&&h.canvas.isConnected&&
                    (!h.traffic.lane||h.traffic.lane.children.every(m=>m.children.length));
            },[id,key]);
        };
        const inspect=async (key,label=key)=>{
            await ready(key);
            await p.waitForFunction(()=>r.ui.helixRoom.elapsed>.18||r.ui.helixRoom.motion.matches);
            const info=await p.evaluate(async()=>{
                const T=await import('three');
                const h=r.ui.helixRoom,issues=[],tags=[];
                if(r.renderer.renderer.getContext().isContextLost())throw Error(h.port+' lost the flight context');
                if(oldRoom&&oldRoom!==h&&/iPhone/.test(navigator.userAgent)&&oldRoom.renderer!==h.renderer)
                    issues.push('created another iPhone room context');
                if(oldRoom&&oldRoom!==h&&(!oldRoom.disposed||oldRoom.roomTextures.size))issues.push('previous port still resident');
                const textures=h.roomTextures;
                const architecture=h.stage.getObjectByName('architecture');
                if(architecture?.material.uniforms?.tGrit&&architecture.material.uniforms.tGrit.value!==textures.get('grit'))issues.push('duplicate surface texture');
                if(h.stage.environment&&['haven','league-yard','cinderfall'].includes(h.port)
                    &&h.stage.environment!==textures.get('acheron'))issues.push('duplicate reflection map');
                if(!h.camera.isPerspectiveCamera||!h.stage.isScene||!h.target.depthTexture||h.canvas.width!==h.target.width)issues.push('missing full scene');
                if(h.roomKey==='bar'){
                    const guests=h.room.customers;
                    const actors=h.stage.children.filter(o=>o.userData.customerId);
                    if(actors.length!==guests.length)issues.push('missing or duplicate customer');
                    for(const {id,anchor} of guests){
                        const body=actors.find(o=>o.userData.customerId===id);
                        if(!anchor||!body?.getObjectById(anchor.id)||anchor!==h.room.anchors[id])
                            issues.push(id+' lost conversation anchor');
                        if(h.contacts.some(c=>c.id===id))issues.push(id+' has no dialogue yet');
                    }
                }
                const lane=h.traffic.lane;
                if(lane){
                    const traffic=lane.children.filter(c=>c!==lane.showroom);
                    for(const t of [.5,9,23,42]){
                        h.traffic.update(t,h.bar,h.room.display);
                        const poses=traffic.map(c=>[c.position.clone(),new T.Vector3(0,0,-1).applyQuaternion(c.quaternion)]);
                        h.traffic.update(t+.01,h.bar,h.room.display);
                        traffic.forEach((c,i)=>{
                            const [from,nose]=poses[i],travel=c.position.clone().sub(from);
                            if(nose.dot(travel.normalize())<.999)issues.push(c.name+' flies off heading at '+t);
                            if(h.port==='azure'&&h.roomKey==='bar'){
                                // Check the imported engine sockets as well as the lane's heading.
                                if(!c.exhaust?.length||c.exhaust.some(p=>p.clone().applyQuaternion(c.quaternion).dot(travel)>=0))
                                    issues.push(c.name+' engines are not aft at '+t);
                                const x=c.position.clone().project(h.camera).x,dx=x-from.project(h.camera).x;
                                if(Math.abs(x)<.95&&c.exhaust?.some(p=>(c.localToWorld(p.clone()).project(h.camera).x-x)*dx>=0))
                                    issues.push(c.name+' exhaust leads the ship in the bar window at '+t);
                            }
                        });
                    }
                    // A crossing can take several minutes. Seek the lane
                    // without rendering each frame and inspect both sides
                    // of every discontinuity, including the model's tail.
                    const frustum=new T.Frustum().setFromProjectionMatrix(
                        new T.Matrix4().multiplyMatrices(h.camera.projectionMatrix,h.camera.matrixWorldInverse));
                    const previous=traffic.map(()=>new T.Vector3()),seen=new Set(),sphere=new T.Sphere();
                    const inFrame=(p,c)=>frustum.intersectsSphere(sphere.set(p,6*c.scale.x));
                    for(let i=0;i<2400&&seen.size<traffic.length;i++){
                        h.traffic.update(i*.25,h.bar,h.room.display);
                        traffic.forEach((c,j)=>{
                            if(i&&previous[j].distanceToSquared(c.position)>100){
                                if(inFrame(previous[j],c)||inFrame(c.position,c))issues.push(c.name+' resets in view');
                                seen.add(c);
                            }
                            previous[j].copy(c.position);
                        });
                    }
                    h.traffic.update(h.elapsed,h.bar,h.room.display);
                }
                if(h.roomKey==='concourse'){
                    window.landedScale=h.ship.getWorldScale(new T.Vector3()).x;
                    if(r.ui.concourseShip.loadedShipId!==r.save.player.shipId)issues.push('wrong landed ship');
                }
                if(lane?.showroom){
                    const hull=lane.showroom.children[0],scale=hull.getWorldScale(new T.Vector3()).x;
                    if(lane.showroom.name!==r.save.player.shipId||Math.abs(scale-landedScale)>.0001||scale>.9001||scale<=0||['helix','azure','rook','vesper'].includes(h.port)&&Math.abs(scale-.9)>.0001)
                        issues.push('dealer and landed hull differ '+scale+' vs '+landedScale);
                    const bounds=new T.Box3(),v=new T.Vector3();
                    hull.traverse(o=>{
                        if(!o.isMesh)return;
                        const pos=o.geometry.attributes.position;
                        for(let i=0;i<pos.count;i++)bounds.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(h.camera));
                    });
                    // Measure the gap at each jack in the actual loaded model.
                    // Z offsets are relative to the keel in ship coordinates.
                    const pads={helix:[-1,1],azure:[-1.87,1.43],rook:[0],vesper:[-.72,.72]};
                    const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);
                    const frame=h.stage.getObjectByName('architecture');
                    for(const z of pads[h.port]??[0]){
                        let gap=Infinity;
                        for(const dz of [-.16,0,.16]){
                            v.set(0,-1,z+dz).applyMatrix4(lane.showroom.matrixWorld);
                            ray.set(v,up);
                            const keel=ray.intersectObject(hull,true)[0]?.point.y;
                            if(keel===undefined)continue;
                            v.y=keel+.3;
                            ray.set(v,down);
                            const jack=ray.intersectObject(frame)[0]?.point.y;
                            if(jack!==undefined)gap=Math.min(gap,keel-jack);
                        }
                        if(Math.abs(gap)>.075)issues.push('keel gap at '+z+' is '+gap);
                    }
                    // A side stand may crop the stern. Keep both ends on
                    // screen for a central stand and at least a quarter of
                    // the screen filled by the hull in all three layouts.
                    const visibleWidth=Math.min(1,bounds.max.x)-Math.max(-1,bounds.min.x);
                    const central=['meridian-prime','haven','anvil-anvil-assembly-yard'].includes(h.port);
                    const left=['rivet-yard','keelworks-twinlift-drydock'].includes(h.port);
                    const framing=central?bounds.min.x>=-1&&bounds.max.x<=1:left?bounds.max.x<=.1:bounds.min.x>=-.1;
                    if(!framing||visibleWidth<.5||bounds.min.y< -1||bounds.max.y>1)
                        issues.push('poor showroom framing '+JSON.stringify(bounds));
                }
                const selector='.scene-pointer,.concourse-hover-ship';
                for(const el of h.scene.querySelectorAll(selector)){
                    const b=el.getBoundingClientRect();
                    const label=el.querySelector('b')?.textContent??'ship';
                    if(!h.controls.some(c=>c.el===el&&c.anchor?.isObject3D))issues.push(label+' missing anchor');
                    if(!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))issues.push(label+' blocked');
                    if(b.left<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||b.top<0||b.height<43)issues.push(label+' clipped');
                    for(const q of tags)if(Math.min(q.right,b.right)-Math.max(q.left,b.left)>1&&Math.min(q.bottom,b.bottom)-Math.max(q.top,b.top)>1)
                        issues.push(label+' overlaps '+q.label);
                    tags.push({...b.toJSON(),label});
                }
                for(const c of h.contacts){
                    const rect=h.scene.getBoundingClientRect();
                    const body=document.elementFromPoint(rect.x+c.projectedX,rect.y+c.head+Math.min(32,.11*rect.height));
                    if(!c.el.contains(body))issues.push(c.id+' body blocked');
                }
                const {calls,triangles}=h.renderer.info.render;
                return {calls,triangles,issues};
            });
            console.log(profile,id,label,JSON.stringify(info));
            if(process.env.VR_CAPTURE||info.issues.length)await p.screenshot({path:out+'/'+profile+'-'+id+'-'+label+'.jpg',quality:94});
            for(const issue of info.issues)errors.push(id+' '+key+' '+issue);
        };
        await inspect('concourse');
        assert.equal(await p.locator('.concourse-pointer-den').count(),1);
        await p.evaluate(async openPad=>{
            const T=await import('three');
            const h=r.ui.helixRoom;
            window.berth=h.stage;
            const shield=h.stage.getObjectByName('atmospheric-shield');
            if(!!shield===openPad)throw Error(h.port+' wrong shield placement');
            if(shield&&h.traffic.lane){
                // Traffic can be at any point in its cycle when the pilot
                // launches. Check the crossing even if it happens off camera.
                const lane=h.traffic.lane;
                h.room.flight(1,false);
                const end=h.ship.getWorldPosition(new T.Vector3()).z;
                for(let t=0;t<240;t+=.5){
                    h.traffic.update(t,false,null);
                    for(const craft of lane.children){
                        if(Math.abs(craft.position.x-shield.position.x)<12&&craft.position.z>end-12)
                            throw Error(h.port+' '+craft.name+' crosses the departure lane at '+t);
                    }
                }
                h.traffic.update(h.elapsed,false,null);
            }
            for(const landing of [false,true]){
                h.room.flight(1,landing);
                h.ship.traverseAncestors(o=>{if(!o.visible)throw Error(h.port+' hidden ship at camera cut');});
                if(shield){
                    let peak=0;
                    for(let i=0;i<=60;i++){
                        h.room.flight(landing?1-i/60:i/60,landing);
                        const wave=shield.material.uniforms.crossing.value.z;
                        if(!shield.visible||shield.material.depthWrite)throw Error(h.port+' obstructed shield');
                        if((i===0||i===60)&&wave!==0)throw Error(h.port+' lingering shield ripple');
                        const z=h.ship.getWorldPosition(new T.Vector3()).z;
                        if(Math.abs(z-shield.position.z)<1.5&&wave<=0)throw Error(h.port+' missed crossing');
                        peak=Math.max(peak,wave);
                    }
                    if(peak<.5)throw Error(h.port+' no shield wake');
                }
                h.room.flight(.68,landing);
                const from=h.ship.getWorldPosition(new T.Vector3());
                const nose=new T.Vector3(0,0,-1).applyQuaternion(h.ship.getWorldQuaternion(new T.Quaternion()));
                h.room.flight(landing?.66:.70,landing);
                const travel=h.ship.getWorldPosition(new T.Vector3()).sub(from);
                if(travel.length()<1||nose.dot(travel.normalize())<.999)throw Error(h.port+' off heading during '+(landing?'landing':'takeoff'));
            }
            h.room.flight(0,false);h.room.update(h.elapsed);h.stage.updateMatrixWorld(true);
        },location.openPad);
        await click('.concourse-pointer-bar');await inspect('bar');
        const roster=()=>p.evaluate(()=>r.ui.helixRoom.room.customers.map(c=>[c.id,c.slot]));
        const onArrival=await roster();
        await p.evaluate(()=>{
            r.ui.barMarketEvent=()=>({heard:{}});
            r.save.story.ch2.unlocked=true;
            r.ui.switchToTerminal('bar');
        });
        await inspect('bar','guests');
        const contacts=await p.evaluate(()=>r.ui.barPeople().length);
        if(location.verge)assert.equal(contacts,id==='helix'?5:3);
        assert.equal(await p.locator('[data-person-id]').count(),contacts);
        await p.evaluate(()=>{delete r.ui.barMarketEvent;r.save.story.ch2.unlocked=false;});
        await click('.bar-pointer-missions');
        assert.equal(await p.evaluate(()=>r.ui.barPanel),'missions');
        await p.evaluate(()=>r.ui.switchToTerminal('concourse'));await ready('concourse');
        assert.ok(await p.evaluate(()=>r.ui.helixRoom.stage===berth));
        await click('.concourse-pointer-market');await inspect('market');
        assert.equal(await p.locator('.market-pointer-shipyard').count(),location.shipyard?1:0);
        await p.evaluate(()=>r.ui.switchToTerminal('bar'));await ready('bar');
        assert.deepEqual(await roster(),onArrival,'returning to the bar should keep the same customers');
        await p.evaluate(()=>r.ui.switchToTerminal('market'));await ready('market');
        await click('.market-pointer-equipment .helix-body');
        await p.waitForFunction(()=>r.ui.marketPoint==='equipment');
        await cmd('market-overview');await ready('market');
    }
    const released=await p.evaluate(()=>{
        const room=r.ui.helixRoom,expected=room.roomTextures.size;
        let freed=0;
        for(const tex of room.roomTextures.values())tex.addEventListener('dispose',()=>freed++);
        r.ui.hideDock();
        return expected>0&&expected===freed&&!room.roomTextures.size;
    });
    assert.ok(released,'release each shared texture once at departure');
    assert.ok(await p.evaluate(()=>!r.ui.helixRoom&&!document.querySelector('.helix-live')));
    assert.deepEqual(errors,[]);
}finally{await browser.close();}
