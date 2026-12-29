// Stage ships above the debris plane. The real host handles detection and
// the input path, network snapshot, scope animation and cooldown stay live.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import { driftBrowser } from '../helpers/drift-browser.mjs';

const {browser,page,profile,url,errors,capture,click}=await driftBrowser({
    profile:process.argv[2],seed:718,driftSeed:121,prefix:'radar-'});
const scale=range=>page.waitForFunction(value=>window.__VOID_PRIVATEER__.getRuntime().radarScope?.range===value,range,{timeout:5500});
async function saveDial(name){
    if(!process.env.VR_CAPTURE)return;
    const data=await page.locator('#radar').evaluate(c=>c.toDataURL('image/png').split(',')[1]);
    await writeFile((process.env.VR_OUTPUT_DIR??'output/drift-proc')+'/'+profile+'-'+name+'.png',Buffer.from(data,'base64'));
}
const read=()=>page.evaluate(()=>{
    const r=window.__VOID_PRIVATEER__.getRuntime(),canvas=document.querySelector('#radar');
    return {range:r.radarScope.range,scaleText:r.ui.radarDial.scaleText,tx:window.tx,
        contacts:r.radarContacts([]).filter(c=>c.type!=='location').map(c=>[c.type,Math.round(c.x*100),Math.round(c.y*100)]),
        echoes:r.pulseEchoes?.length,ready:r.save.world.pulseReadyAt,
        screen:[canvas.clientWidth,canvas.clientHeight],visible:r.ships.map(s=>s.id)};
});
try{
    await page.goto(url.href);
    await page.locator('[data-ui-command="multiplayer"]').click();
    await click('drift');await click('drift-solo');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0,null,{timeout:65000});
    const worker=page.workers().find(w=>w.url().includes('matchHostWorker'));
    const target=await worker.evaluate(()=>{
        const w=self.matchAuthority.world,h=w.match.players.get('host').actor;
        w.bots.clear();
        const rest=w.actors().filter(a=>a!==h);
        self.place=(a,x,z,dark)=>{
            a.position.splice(0,3,w.center.x+x,w.center.y+2100,w.center.z+1600+z);
            a.angularVelocity.fill(0);a.velocity.fill(0);a.throttle=0;
            a.rotation.splice(0,4,0,0,0,1);a.dark=dark;a.emissionHeat=a.driveHeat=0;
        };
        self.place(h,0,0,true);
        const poses=[[2512,-1884,true],[-1900,-3200,false],[-1750,-3290,false],[-1210,680,true],
            [410,-1600,false],[1150,1440,true],[-1690,-1010,true]];
        rest.forEach((a,i)=>self.place(a,...poses[i]));
        self.closeShip=()=>self.place(rest[0],185,-210,false);
        return rest[0].id;
    });
    await scale(5000);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().formationReturns?.some(g=>g.strength));
    await capture('cruise',430);
    const start=await read();console.log(profile,start);
    assert.equal(start.scaleText,'5000');
    assert.ok(!start.visible.includes(target));
    await page.evaluate(()=>{
        const ui=window.__VOID_PRIVATEER__.getRuntime().ui,draw=ui.drawRadar,tx=ui.drawPulseExposure;
        window.scales=[];
        ui.drawPulseExposure=function(...args){
            window.tx={km:args[3],radius:args[4]};
            return tx.apply(this,args);
        };
        ui.drawRadar=function(...args){
            window.tx=null;
            const r=args[5];
            if(window.scales.at(-1)!==r)window.scales.push(r);
            return draw.apply(this,args);
        };
    });
    await worker.evaluate(()=>{
        const w=self.matchAuthority.world,p=w.match.players.get('host');
        p.sortie.tool='array';w.drift.useTool(p,'array');
    });
    if(profile==='desktop')await page.keyboard.press('c');
    else{
        const {x,y,width,height}=await page.locator('#radar').boundingBox();
        await page.mouse.move(x+width/2,y+height/2);
        await page.mouse.down();await page.waitForTimeout(510);await page.mouse.up();
    }
    await scale(10000);await capture('sweep',320);
    const sweep=await read();console.log(profile,sweep);
    assert.equal(sweep.scaleText,'10000');
    assert.equal(sweep.tx.km,12800);
    assert.ok(sweep.tx.radius>1);
    assert.ok(!sweep.visible.includes(target));
    assert.ok(sweep.contacts.some(([kind,x,y])=>kind==='echo'&&Math.abs(x-25)<=1&&Math.abs(y+19)<=1));
    assert.ok(!sweep.contacts.some(([kind,x,y])=>kind==='echo'&&x===4&&y===-16),'no second symbol on the live fighter');
    await saveDial('sweep');
    await page.keyboard.press('c');
    await worker.evaluate(()=>self.closeShip());
    await scale(2000);await capture('combat',120);
    const combat=await read(); console.log(profile,combat);
    assert.equal(combat.scaleText,'2000');
    assert.ok(combat.visible.includes(target));
    assert.equal(combat.ready,sweep.ready);
    assert.equal(combat.echoes,0);
    assert.equal(combat.tx,null);
    const steps=await page.evaluate(()=>window.scales);
    assert.ok(steps.some(r=>r>5000&&r<10000)&&steps.some(r=>r>2000&&r<5000),steps.join(','));
    // Let the cooldown finish. Remove the raid booster and compare a
    // standard transmission inside the rim with the previous off-scale one.
    await worker.evaluate(()=>{self.matchAuthority.world.match.players.get('host').actor.arrayUntil=0});
    await page.waitForFunction(()=>{
        const w=window.__VOID_PRIVATEER__.getRuntime().save.world;
        return w.time>w.pulseReadyAt+.1;
    });
    await page.keyboard.press('c');
    await scale(10000);await capture('standard',400);
    const standard=await read();
    assert.equal(standard.tx.km,8000);
    assert.ok(standard.tx.radius>.9 && standard.tx.radius<1);
    // Exercise the real cockpit renderer at each device's layout dimensions
    // with fixed contact lists. These don't modify the host or sensor state.
    for (const name of ['fight','identity','salvage']){
        const order=await page.evaluate(name=>{
            const ui=window.__VOID_PRIVATEER__.getRuntime().ui;
            const mark=(type,x,y,extra)=>({type,x:x/100,y:y/100,altitude:0,...extra});
            const friendly=(x,y)=>mark('friendly',x,y), wreck=(x,y)=>mark('wreck',x,y);
            const contacts={
                fight:[mark('missile',-5,3),mark('hostile',9,-10,{selected:true,altitude:.6}),
                    mark('hostile',-21,-15,{altitude:-.25}),mark('hostile',11,14,{altitude:.4}),
                    mark('hostile',-3,-8),friendly(-14,6),friendly(25,-4),mark('neutral',-19,-26),
                    mark('location',10,-46),mark('location',-60,4),wreck(12,-10),wreck(13,-6),wreck(-17,6)],
                identity:[mark('friendly',-5,3,{wing:true}),mark('neutral',-16,-16),
                    mark('unknown',14,-17),friendly(5,4),mark('unresolved',0,-6)],
                salvage:[mark('neutral',-12,-19),friendly(26,-15),mark('location',4,-12),mark('location',-44,10),
                    wreck(-3,-2),wreck(-3,-3),wreck(-1.5,-4),wreck(1,-4),wreck(-3.3,1),wreck(-4.4,1.4),
                    wreck(6,7),wreck(5,11),wreck(7,11),mark('wreck',-4,2,{selected:true,altitude:.48}),
                    mark('unresolved',-10,23)]
            }[name];
            const fight=name==='fight',range=fight?2000:5000;
            window.liveDial??=ui.drawRadar;
            ui.drawRadar=()=>window.liveDial.call(ui,contacts,[500/range,500/range,1],[],200/range,0,range,0,fight);
            ui.drawRadar();
            return ui.radarDial.marks.map(m=>m.contact.selected?'selection':m.contact.type);
        },name);
        if(name==='fight')assert.deepEqual(order.slice(-2),['selection','missile']);
        await saveDial(name);
    }
    await page.evaluate(()=>{window.__VOID_PRIVATEER__.getRuntime().ui.drawRadar=window.liveDial;delete window.liveDial});
    await page.locator('#radar')[profile==='desktop'?'click':'tap']();
    await page.locator('#raid-chart').waitFor({state:'visible'});
    assert.deepEqual(errors,[]);
    console.log(profile,'radar and chart checks passed',standard.tx);
}catch(e){
    console.error(errors,await read().catch(()=>null));await capture('error',0);throw e;
}finally{
    await page.context().close();
    await browser.close();
}
