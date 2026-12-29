// Exercise the actual target projection and bracket in a frozen Arena flight.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit,devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['android','iphone','desktop']);
const name=process.env.VR_PROFILES,apple=name==='iphone';
const out='output/gun-range';
await mkdir(out,{recursive:true});
const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:'chrome',args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]});
try{
    const profile=name==='desktop'?{viewport:{width:1440,height:900}}:devices[apple?'iPhone 13 landscape':'Pixel 7 landscape'];
    const page=await browser.newPage({...profile,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
        localStorage.setItem('wws-touch-guide-v2','1');
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0,vibration:false}));
        const A=window.AudioContext??window.webkitAudioContext;
        if(A)A.prototype.resume=async function(){await this.suspend();};
    });
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4192')+'/game.html?startup-probe=1');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena);
    await page.evaluate(()=>__VOID_PRIVATEER__.startArena('open','1v3','novice'));
    await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&!__VOID_PRIVATEER__.getRuntime().combatSightBlocked()&&!__VOID_PRIVATEER__.getRuntime().ui.isModalOpen&&document.querySelector('#loading-screen').classList.contains('is-hidden'),null,{timeout:90000});
    await page.waitForFunction(()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        return r.save.world.time>r.deploymentDropUntil+.3||!r.deploymentDropUntil;
    });
    await page.evaluate(()=>{
        const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        cancelAnimationFrame(r.frameId);
        r.ships=r.ships.filter(s=>s.hostile).slice(0,1);
        const ship=r.ships[0],fit=p.outfitting.loadouts[p.shipId];
        p.position.splice(0,3,0,50000,0);p.rotation.splice(0,4,0,0,0,1);p.velocity.fill(0);p.throttle=0;
        p.currentTargetId=ship.id;p.mode='combat';
        ship.dark=false;ship.identifiedByPlayer=true;ship.playerSensorAwareness=1;
        fit.guns=['pulse-cannon','beam-emitter'];fit.fireGroups.activeGroup='ALL';
        r.syncWeaponProjection();
    });
    let width;
    for(const [label,d,expected,lock] of [['outside',510,null],['partial',405,'partial'],['full',280,'full'],['locked',280,'full',1],['beam',300,'full'],['clear',300,null]]){
        const result=await page.evaluate(({label,d,lock})=>{
            const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,ship=r.ships[0];
            const x=.385*d,y=.12*d;
            ship.position.splice(0,3,x,p.position[1]+y,-Math.sqrt(d*d-x*x-y*y));
            ship.velocity.splice(0,3,30,0,0);
            if(label==='beam')p.outfitting.loadouts[p.shipId].guns[0]=null;
            if(label==='clear')r.clearTarget();
            r.rackProgress=lock??0;
            r.snapshotInterpolationState();r.syncRender(0,performance.now());
            const model=r.buildHudModel();r.ui.updateHud(model);
            const bracket=document.querySelector('#target-bracket');
            const line=getComputedStyle(bracket,'::before');
            const corner=getComputedStyle(bracket.querySelector('i:nth-child(3)'));
            const outline=getComputedStyle(bracket).filter;
            const diamond=document.querySelector('.lead-marker');
            const bounds=diamond.getBoundingClientRect();
            const lead=r.leadSolution();
            bracket.classList.add('behind-frame');
            const frameOutline=getComputedStyle(bracket).filter;
            const overCockpit=+getComputedStyle(bracket).zIndex>+getComputedStyle(document.querySelector('.cockpit-instruments')).zIndex;
            bracket.classList.toggle('behind-frame',Boolean(model.target?.behindFrame));
            return {
                state:model.target?.gunRange??null,
                visible:line.content!=='none'&&line.content!=='normal',
                span:parseFloat(line.width)/bracket.getBoundingClientRect().width,
                colour:line.backgroundColor,corner:corner.borderBottomColor,
                outline,frameOutline,overCockpit,
                leadOutline:getComputedStyle(diamond).filter,
                leadCentred:lead && bounds.width>=14 && bounds.height>=14 &&
                    Math.abs(bounds.x+bounds.width/2-lead.x)<=.51 && Math.abs(bounds.y+bounds.height/2-lead.y)<=.51,
                dashStyle:[line.height,line.boxShadow,line.filter],
                cornerStyle:[corner.borderBottomWidth,corner.boxShadow,corner.filter],
                locked:bracket.classList.contains('rack-locked'),
                corners:bracket.querySelectorAll('i').length,lead:!!lead,width:bracket.getBoundingClientRect().width
            };
        },{label,d,lock});
        assert.equal(result.state,expected,label);
        assert.equal(result.visible,!!expected,label);
        if(expected){
            assert.equal(result.colour,result.corner,label);
            assert.deepEqual(result.dashStyle,result.cornerStyle,label+' joins with matching stroke and outline');
            assert.match(result.outline,/drop-shadow\([^)]*rgb\(0, 0, 0\)/,label+' shares a dark rim');
            assert.equal(result.frameOutline,result.outline,label+' keeps the rim over the cockpit');
            if(result.lead){
                assert.ok(result.outline.startsWith(result.leadOutline),label+' lead diamond shares the bracket rim');
                assert.ok(result.leadCentred,label+' lead diamond fits within its filter box at the predicted position');
            }
            assert.ok(result.overCockpit);
            if(expected==='partial')assert.ok(result.span>.1&&result.span<.25,'short range dash');
            else assert.ok(result.span>=.56&&result.span<.7,'line joins the lower corners');
        }
        assert.equal(result.corners,4);assert.equal(result.locked,!!lock);
        if(label!=='clear'){
            width??=result.width;
            assert.ok(width>0);assert.equal(result.width,width);
        }
        if(label==='beam')assert.equal(result.lead,false);
        if(label!=='clear'&&process.env.VR_CAPTURE){
            await page.waitForTimeout(380);
            await page.screenshot({path:out+'/'+name+'-'+label+'.png'});
        }
    }
    assert.deepEqual(errors,[]);
    console.log(name,'gun range, beam-only group, missile lock and deselection passed');
}finally{await browser.close();}
