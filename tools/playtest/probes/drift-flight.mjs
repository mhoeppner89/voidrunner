// VR_BASE_URL=http://127.0.0.1:4398/ VR_ANGLE=metal node tools/playtest/probes/drift-flight.mjs [seed] [risk] [desktop|pixel|ios]
// Serve the source checkout. This flies an uninterrupted, normal-speed solo
// raid with the panel pilot on the client. Never move a ship or edit a clock.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';
const seed=Number(process.argv[2]??26),risk=process.argv[3]??'typical',profile=process.argv[4]??'desktop';
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4398/';
const out=process.env.VR_OUTPUT_DIR??'output/drift-review';
const label='continuous-'+profile+'-'+seed;
const ios=profile==='ios';
const browser=await (ios?webkit:chromium).launch(ios?{headless:true}:{channel:'chrome',args:[
    '--mute-audio','--no-sandbox','--disable-gpu-sandbox',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]});
const page=await browser.newPage({...(ios?devices['iPhone 11 landscape']:profile==='pixel'?devices['Pixel 7 landscape']:
    {viewport:{width:1366,height:768}}),deviceScaleFactor:1,serviceWorkers:'block'});
await mkdir(out,{recursive:true});
const errors=[];
const shot=name=>page.screenshot({path:out+'/'+label+'-'+name+'.jpg',quality:92});
page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack?.slice(0,600))});
page.on('console',msg=>{if(msg.text().startsWith('flight '))console.log(msg.text())});
await page.addInitScript(seed=>{
    localStorage.setItem('voidrunner-lang','en');
    localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:'en',music:0,effects:0}));
    if(window.AudioContext)AudioContext.prototype.resume=async function(){await this.suspend()};
    // Select the scenario before the authority constructs the field.
    const post=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(data,...args){
        if(data?.type==='open' && data.drift)data={...data,seed,driftSeed:seed};
        return post.call(this,data,...args);
    };
},seed);
try{
    await page.goto(new URL('game.html?multiplayer-test=1',base).href);
    await page.locator('[data-ui-command="multiplayer"]').click();
    for(const action of ['drift','drift-solo'])await page.locator('[data-match-action="'+action+'"]').click();
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0,null,{timeout:55000});
    const scenario=await page.evaluate(async risk=>{
        const {Pilot}=await import('/tools/playtest/probes/drift-pilot.mjs');
        const session=window.__VOID_PRIVATEER__.getRuntime();
        const f=session.arena.multiplayer,d=f.signals.drift;
        const pilot=new Pilot(0,risk,f.fit,session.playerStats(),session);
        const metrics=window.flightTest={milestones:[],timings:[],run:pilot.result};
        let last,seen=0;
        const mark=key=>{
            if(metrics.milestones.some(m=>m.key===key))return;
            const evt={key,time:pilot.now,cargo:d.cargo.length,shield:f.me?.shield,hull:f.me?.hull};
            console.log('flight '+JSON.stringify(evt));
            metrics.milestones.push(evt);
        };
        const frame=t=>{
            if(last)metrics.timings.push(t-last);
            last=t;
            if(f.controller.state?.phase==='playing')requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        const present=f.presentEvents.bind(f);
        f.presentEvents=events=>{
            for(const e of events)if(e.type==='hit' && e.collision && e.targetId===f.controller.localId){
                pilot.result.collisions++;
                mark('collision');
            }
            present(events);
        };
        const receive=d.receive.bind(d);
        d.receive=(event,controller)=>{
            receive(event,controller);
            if(event.action==='dispatch')mark('report-'+event.kind);
            if(event.action==='take'){
                pilot.result.pickups++;
                pilot.result.pickup??=pilot.now;
                mark('pickup-'+pilot.result.pickups);
            }
            if(event.action==='call' || event.action==='rush')pilot.result.call??=pilot.now;
            if(['heard','call','breach','incident','exposed','burn','out'].includes(event.action))mark(event.action);
        };
        // Choose stick and throttle from the same contacts available in the
        // live cockpit, and send actions through the regular input path.
        const actions=session.input.getActions.bind(session.input);
        let move;
        session.input.getActions=(...args)=>{
            const a=actions(...args);
            const me=f.me;
            if(!me||!f.controller.live||!d.sector)return a;
            if(f.matchTick!==seen){
                seen=f.matchTick;
                const frame={tick:seen,remainingSeconds:f.controller.remainingSeconds,actors:[me,...session.ships]};
                const {packet,command}=pilot.fly(frame,me,d.sector,d.cargo);
                move=packet;
                if(d.dest!==pilot.dest)d.setCourse(pilot.dest,pilot.risk!=='aggressive');
                if(command && d.target?.id===command[0] && d.action===command[1])d.press(f.controller);
                if(packet.targetId && packet.targetId!==me.targetId)f.selectTarget(packet.targetId);
                if(packet.missile)a.missile=true;
                mark('course-'+pilot.dest);
                if(session.ships.length)mark('contact');
                if(pilot.result.green){
                    if(d.gate?.id===d.dest)pilot.result.onFinal=d.finalLeg;
                    mark('green');
                }
                if(d.arrived)mark('arrival-'+d.dest);
                const zone=d.sector.activity;
                if(zone?.position && Math.hypot(...me.position.map((v,i)=>v-zone.position[i]))<zone.radius)mark('inside-'+zone.kind);
                if(d.action==='power')mark('power');
                if(d.action==='shoot')mark('shoot');
                if(move.fire)mark('combat');
            }
            if(move)for(const key of ['pitch','yaw','roll','throttleSet','afterburner','fire'])a[key]=move[key];
            return a;
        };
        return f.controller.state.seed;
    },risk);
    assert.equal(scenario,seed);
    let known=0;
    for(;;){
        await page.waitForFunction(n=>window.flightTest.milestones.length>n || document.querySelector('#multiplayer-panel[data-screen="ended"]'),known,{timeout:960000});
        const [n,key,ended]=await page.evaluate(()=>[window.flightTest.milestones.length,window.flightTest.milestones.at(-1)?.key,!!document.querySelector('#multiplayer-panel[data-screen="ended"]')]);
        if(ended)break;
        known=n;
        if(process.env.VR_CAPTURE)await shot(key);
    }
    await page.locator('.drift-record').waitFor();
    await page.waitForTimeout(1000);
    await shot('result');
    const data=await page.evaluate(()=>{
        const {timings:t,run,milestones}=window.flightTest;
        t.sort((a,b)=>a-b);
        const metrics={frames:t.length,p50:t[Math.floor(.5*t.length)],p95:t[Math.floor(.95*t.length)],p99:t[Math.floor(.99*t.length)],over50:t.filter(x=>x>50).length,max:t.at(-1)};
        return {run,milestones,metrics,result:document.querySelector('.drift-record').dataset.returned==='true'?'extracted':'lost',hangar:JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1'))};
    });
    console.log(JSON.stringify({profile,seed,risk,...data.run,metrics:data.metrics,result:data.result}));
    await writeFile(out+'/'+label+'.json',JSON.stringify(data,null,2));
    assert.deepEqual(errors,[]);
    assert.ok(data.run.pickups>0,'should collect something before extraction');
    assert.equal(data.hangar.pending,null);
    assert.ok(data.metrics.frames>500);
    assert.equal(data.hangar.settled.length,1);
    if(data.result==='extracted'){
        assert.ok(data.run.green>0,'must be green before crossing');
        assert.equal(data.run.onFinal,true,'navigation must recognise the actual exit approach');
        assert.ok(Object.keys(data.hangar.cargo).length>0,'raid cargo was deposited');
    }
} catch(error){
    await shot('error').catch(()=>{});
    throw error;
} finally{await browser.close()}
