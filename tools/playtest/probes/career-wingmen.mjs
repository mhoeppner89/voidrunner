// VR_BASE_URL=http://127.0.0.1:4187 node tools/playtest/probes/career-wingmen.mjs
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4187',dir=resolve('output/wingmen-play');
await mkdir(dir,{recursive:true});
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Keep the Chrome process outside the checkout. Playwright allocates a fresh profile.
process.chdir(tmpdir());
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true,
    args:['--headless=new','--disable-gpu','--enable-unsafe-swiftshader','--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']});
const report={},errors=[];
const page=await browser.newPage({viewport:{width:1180,height:670},reducedMotion:'reduce',serviceWorkers:'block'});
const cdp=await page.context().newCDPSession(page);
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,240));});
const run=async fn=>page.evaluate(fn);
async function snap(key,data){
    report[key]=data;
    console.log(key,JSON.stringify(data));
    await run(()=>{const r=__VOID_PRIVATEER__.getRuntime();if(!r.save.player.dockedAt){r.lastHudUpdate=-Infinity;r.syncRender(1/60,performance.now());}});
    await page.waitForTimeout(300);
    const shot=await cdp.send('Page.captureScreenshot',{format:'png'});
    await writeFile(dir+'/'+key+'.png',Buffer.from(shot.data,'base64'));
    await writeFile(dir+'/report.json',JSON.stringify({report,errors},null,2));
}
async function boot(mode='newGame'){
    await page.goto(base+'/game.html?startup-probe=1',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
    await page.evaluate(async mode=>{
        if(mode==='newGame'){
            const {createNewSave,saveGame}=await import('/src/game/save.js');
            const {rig}=await import('/tests/helpers/crew.mjs');
            saveGame(rig(createNewSave(42,{tutorial:false}),'lancer',['talon','wayfarer']));
        }
        await __VOID_PRIVATEER__.resume();
        const r=window.rt=__VOID_PRIVATEER__.getRuntime(),p=window.p=r.save.player;
        r.audio.setVolumes(0,0);
        window.T=await import('/vendor/three.module.min.js');
        window.L=(await import('/src/game/data.js')).LOCATIONS;
        window.crew=()=>r.ships.filter(s=>s.crewPilot&&s.hull>0);
        window.tick=(n,actions={})=>{for(let i=0;i<n&&!p.dockedAt;i++)r.updateSimulation(1/60,{pitch:0,yaw:0,roll:0,throttleDelta:0,...actions});};
        window.range=s=>Math.hypot(...s.position.map((x,i)=>x-p.position[i]));
        window.stage=()=>{
            r.ships=crew();r.renderer.syncShips(r.ships);
            p.position=[3500,6000,2100];p.velocity=[0,0,0];p.rotation=[0,0,0,1];p.throttle=0;
            r.resetPlayerInterpolation(true);r.updateActiveInstance(true);
            crew().forEach((s,i)=>{s.position=[3500+(i?-50:50),6000,2130];s.rotation=[0,0,0,1];s.velocity=[0,0,0];});
        };
        window.fly=async()=>{await r.launch();cancelAnimationFrame(r.frameId);tick(6);r.ui.setLoading(false);r.departureHandoff=undefined;stage();};
        window.warrant=()=>{
            const mission={...Object.values(r.save.world.offers).flat().find(m=>m.kind==='bounty'),kind:'bounty',guild:'bounty',id:'wing-warrant-'+crew().length,targetName:'Red Gull',targetZone:'shardbelt',status:'active',reward:40000,deposit:2000,deadline:r.save.world.time+1200,hullId:'scrapper',pilot:{tier:'novice',temperament:'steady'},escortCount:0};
            r.save.activeMissions.push(mission);
            const enemy=r.spawnWarrantTarget(mission,new T.Vector3(3500,6000,1740),L.shardbelt);
            enemy.targetId='player';enemy.rotation=[0,1,0,0];enemy.noSurrender=true;
            p.currentTargetId=enemy.id;r.wingOrderCommand('aggressive');
            tick(90);
        };
        window.fight=()=>{
            const ship=r.ships.find(s=>s.missionId?.startsWith('wing-warrant'));
            let n=0;while(ship?.hull>0 && n++<3600 && !p.dockedAt && p.hull>0)tick(1);
            return {seconds:n/60,pilots:crew().length,hull:ship?.hull??0,paid:r.save.wing.pay,kills:p.stats.kills,cleared:r.save.world.bountyKills.includes('Red Gull'),active:r.save.activeMissions.length};
        };
        if(mode==='resume')cancelAnimationFrame(r.frameId);
    },mode);
}
try {
    await boot();
    await page.waitForFunction(()=>rt.ui.dockLocation===p.dockedAt && p.dockedAt && !rt.ui.concourseArrivalPending,null,{timeout:60000});
    const roster=await run(()=>{
        rt.ui.dockTerminal='bar';rt.ui.barPanel='people';rt.ui.barPersonId=undefined;rt.ui.renderDock();
        const broker=document.querySelector('[data-person-id="crew"]');
        const people=rt.ui.barPeople().map(a=>a.id);
        if(broker)broker.click();
        return {people,visible:!!broker};
    });
    assert.ok(roster.visible&&roster.people.includes('crew'));
    await snap('bar',roster);
    if(!await page.locator('.crew-desk').count())await run(()=>{
        rt.ui.dockTerminal='bar';rt.ui.talkToPerson('crew');
    });
    await snap('applicants',await page.locator('.crew-desk').innerText());
    await page.locator('.crew-card').nth(1).locator('[data-ship="talon"]').click();
    await run(async()=>{await fly();warrant();});
    await snap('one-warrant',await run(()=>crew().map(s=>[s.name,s.wingOrder,s.targetId])));
    report.one=await run(()=>fight());console.log(report.one);
    await snap('receipt',await run(()=>{
        rt.dockAt('helix',true);rt.acknowledgeMissionSettlements();
        return {pay:rt.save.wing.pay,service:rt.save.wing.service,log:rt.save.wing.log};
    }));
    assert.equal(report.receipt.pay,report.one.paid);
    assert.ok(report.receipt.log.some(line=>line.includes('Red Gull')));
    await run(()=>{rt.ui.dockTerminal='bar';rt.ui.talkToPerson('crew');});
    await page.locator('[data-action="hire"][data-ship="wayfarer"]').first().click({timeout:12000});
    await run(async()=>{await fly();warrant();rt.wingOrderCommand('defensive',1);});
    await snap('pair-warrant',await run(()=>crew().map(s=>[s.name,s.wingOrder,s.targetId])));
    report.pair=await run(()=>fight());console.log(report.pair);
    await run(()=>{stage();const enemy=rt.spawnShip('pirate',[3500,6000,1800]);rt.openMug(enemy,[]);rt.wingOrderCommand('aggressive');tick(30);});
    await snap('demand',await run(()=>({held:crew().every(s=>!s.targetId&&s.turretsHeld),demand:rt.ships.find(s=>s.mug)?.mug.demand})));
    assert.ok(await run(()=>rt.payOffMug()));
    report.warp=await run(()=>{
        stage();const nav=L.vesper;
        p.rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(...nav.position).sub(new T.Vector3(...p.position)).normalize()).toArray();
        rt.setNav(nav.id);rt.toggleHyperdrive();let n=0,active=false;
        while(rt.autopilot&&n++<2600){tick(1);if(rt.hyperdriveFx==='active')active=true;}
        tick(10);
        return {active,steps:n,distances:crew().map(range),exit:rt.hyperdriveFx};
    });
    await snap('warp',report.warp);
    await snap('gate',await run(()=>{
        stage();const gate=L['verge-meridian-point'],normal=rt.jumpPointNormal(gate).clone();
        p.position=new T.Vector3(...gate.position).addScaledVector(normal,-3).toArray();p.velocity=normal.clone().multiplyScalar(50).toArray();
        p.rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),normal).toArray();p.throttle=.8;
        rt.setNav(gate.id);rt.startGalaxyJump(gate);tick(250);
        return {system:p.systemId,expected:gate.destinationSystemId,distances:crew().map(range)};
    }));
    report.before=await run(()=>{crew()[0].hull-=7;rt.persistSave();return crew().map(s=>[s.id,s.hull]);});
    await boot('resume');
    await snap('resumed',await run(()=>crew().map(s=>[s.id,s.hull])));
    assert.deepEqual(report.before,report.resumed);
    await snap('ejected',await run(()=>{
        const s=crew()[0];rt.damageShip(s,1e6,'environment');
        return {claim:p.storedShips.talon.lost,survivors:crew().length};
    }));
    await snap('dock',await run(()=>{
        rt.dockAt('helix',true);rt.acknowledgeMissionSettlements();rt.ui.dockTerminal='bar';rt.ui.talkToPerson('crew');
        return {claims:document.querySelectorAll('[data-action="replace"]').length,location:p.storedShips.wayfarer.locationId};
    }));
    const cash=await run(()=>p.credits);
    await page.locator('[data-action="replace"]').click({timeout:12000});
    report.deductible=cash-await run(()=>p.credits);
    await snap('tow',await run(async()=>{
        await fly();const count=crew().length;
        rt.damagePlayer(1e6,'collision');tick(450);
        return {count,port:p.dockedAt,claims:rt.save.wing.pilots.filter(s=>!s.ship).length};
    }));
    await run(async()=>{
        rt.ui.recoveryReceipt=null;rt.ui.renderDock();
        const {createDroneUnit}=await import('/src/game/droneData.js');
        const {normalizeEquipmentInventory}=await import('/src/game/equipmentInventory.js');
        const id='drone-unit-40';p.droneFleet.unitsById[id]=createDroneUnit(id,'mining');p.droneFleet.lockerIds.push(id);
        normalizeEquipmentInventory(p);
        const result=rt.inventoryCommand('install',{fitShip:'wayfarer',id:'eq-'+id,mountId:'wayfarer-drone-1'});
        if(!result.ok)throw Error(result.code);
        await fly();const node=rt.asteroids.find(n=>n.remaining>=4);
        const {asteroidCollisionRadius}=await import('/src/game/worldData.js');
        p.position=[...node.position];p.position[2]+=asteroidCollisionRadius(node)+40;p.currentTargetId=node.id;node.scanned=true;
        rt.updateActiveInstance(true);
        const wing=crew().find(s=>s.hullId==='wayfarer');
        wing.position=[...p.position];wing.position[0]-=30;wing.velocity=[0,0,0];
        window.seam=node;window.before=node.remaining;
        const started=rt.toggleMiningDrones();if(!started.ok)throw Error(started.code);
        tick(180);
    });
    await snap('mining',await run(()=>({state:p.droneFleet.unitsById['drone-unit-40'].state,before})));
    await snap('ore',await run(()=>{tick(900);return {remaining:seam.remaining,cargo:p.cargo.ore,cut:before-seam.remaining};}));
    assert.equal(report.one.pilots,1);
    assert.equal(report.pair.pilots,2);
    for(const result of [report.one,report.pair])assert.ok(result.cleared&&result.paid>0&&!result.active&&!result.kills);
    assert.deepEqual(report['pair-warrant'].map(card=>card[1]),['aggressive','defensive']);
    assert.ok(report.demand.held&&report.warp.active&&report.warp.distances.length===2&&report.warp.distances.every(d=>d<300));
    assert.equal(report.gate.system,report.gate.expected);assert.equal(report.gate.distances.length,2);
    assert.ok(report.ejected.claim&&report.dock.claims===1&&report.deductible===55000);
    assert.ok(report.tow.port&&report.tow.count===2&&report.ore.cargo>0&&report.ore.cut>=report.ore.cargo);
    assert.deepEqual(errors,[]);
}finally{
    await writeFile(dir+'/report.json',JSON.stringify({report,errors},null,2));
    await browser.close();
}
