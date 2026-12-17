// Device-only fixtures. Career enters through the same URL as the combat gallery.
// Keep all loadout, wave, carrier, AI and rendering work in the production runtime.
export async function stageBattle({device,name,scene,url,task,seed,mode}) {
    const career=!['arena25','spectator'].includes(scene);
    const id=scene==='burst'?'skirmish3':scene;
    if(name==='pixel')device.wake();
    await device.go(url+'?seed='+seed+(career?'&test=combat&scene='+id:''));
    if(name==='iphone')await device.landscape?.();
    const until=Date.now()+90000;
    while(!await device.eval(()=>!!window.__VOID_PRIVATEER__)){
        if(Date.now()>until)throw Error('Missing game entry');
        await new Promise(r=>setTimeout(r,300));
    }
    if(name==='iphone')await device.wake();
    await task(device,startBattle,scene,seed,mode);
}

async function startBattle(scene,seed,mode){
    const api=__VOID_PRIVATEER__, wait=ms=>new Promise(r=>setTimeout(r,ms));
    const {seededRandom}=await import('/src/game/random.js');
    const {fighting}=await import('/src/game/fleet.js');
    Math.random=seededRandom(seed);
    if(scene==='arena25'){
        const {newArenaRun,writeArenaRun}=await import('/src/game/arenaRun.js');
        const {createOutfittingState}=await import('/src/game/outfitting.js');
        const {wingmanFitFor}=await import('/src/game/shipPool.js');
        writeArenaRun(newArenaRun(false,seed));await api.startArenaRun(true);
        const s=api.getRuntime(), p=s.save.player;
        p.shipId='blade';p.ownedShips=['blade'];p.outfitting=createOutfittingState(p.ownedShips);
        p.outfitting.loadouts.blade.guns.fill('pulse-cannon-t3');
        s._statsDirty=true;s.syncWeaponProjection();s.ui.setCockpitShip('blade');
        const stats=s.playerStats();Object.assign(p,{hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity});
        Object.assign(s.save.arenaRun,{phase:'prepare',wave:24,rewardChosen:true,hullChosen:true,openingPicks:2,
            decisions:{24:true},wingmen:[0,1].map(i=>({id:'wing'+i,name:'Wing '+i,order:'aggressive',
                hullId:'blade',fit:wingmanFitFor('blade'),alive:true}))});
        await s.startRunWave();
    }else if(scene==='spectator'){
        // The observer hook has no seed argument. Match device-scenes' save seed override.
        const now=Date.now,rng=Math.random;
        Date.now=function(){
            if(new Error().stack.includes('/game/save.js')){
                Date.now=now;Math.random=()=>{Math.random=rng;return 0;};return seed;
            }
            return now();
        };
        try{await api.startObserver('open');}finally{Date.now=now;Math.random=rng;}
        api.observerSelectShip('blade');api.observerSetDifficulty('veteran');
        if(!api.observerPreset('10v10')||!api.observerStartBattle())throw Error('Spectator launch failed');
        const waves=api.getRuntime().observerWaves;
        if(waves.blue.reserve.length!==4||waves.red.reserve.length!==4)throw Error('Missing reserves');
    }else{
        const deadline=performance.now()+80000;
        while(!window.__COMBAT_TEST_READY__){
            if(performance.now()>deadline)throw Error('Combat startup: '+deviceProbe.lastError);
            await wait(100);
        }
    }
    const s=api.getRuntime(), p=s.save.player;
    s.audio.setVolumes(0,0,0);s.setSetting('powerMode',mode);p.hull=1e7;
    if(scene==='arena25')p.throttle=0;
    const began=s.save.world.time;
    const active=()=>s.ships.filter(fighting);
    const info=deviceProbe.battle={scene,began};
    // Prevent early casualties while the real 45 s fleet clocks and five-second
    // warnings run. Remove the refill before the measured window.
    const fleet=scene==='skirmish3'||scene==='portraid3';
    const original=s.updateSimulation;
    if(fleet)s.updateSimulation=function(...args){
        for(const h of this.ships)if(fighting(h)){h.hull=h.maxHull;h.shield=h.maxShield;}
        original.apply(this,args);
    };
    if(scene==='burst'){
        const {canEject}=await import('/src/game/careerEjection.js');
        const {launchCargo}=await import('/src/game/pickupLaunch.js');
        // Bring four fighters into the cockpit view. Eject through the normal
        // career defeat path and release one canister from each hull.
        deviceProbe.burst=async(start,events)=>{
            const ships=active().filter(h=>h.hostile&&canEject(s,h)).slice(0,4);
            for(const [i,h] of ships.entries()){
                h.position.splice(0,3,p.position[0]+(i-1.5)*35,p.position[1],p.position[2]-110);
                h.velocity.fill(0);
                await wait(200);
                const t=performance.now(),before=s.pickups.length,pod=s.ejectPilot(h,'player');
                if(pod)launchCargo(s,h,'electronics',1);
                events.push({at:t-start,event:'ejection',ms:performance.now()-t,pod:!!pod,
                    pickups:s.pickups.slice(before).map(o=>o.commodity)});
            }
            if(events.filter(e=>e.pod).length<3)throw Error('Too few ejections');
            if(!events.some(e=>e.pickups.includes('electronics')))throw Error('No loot released');
        };
    }
    const deadline=performance.now()+140000;
    while(true){
        const elapsed=s.save.world.time-began, live=active();
        if(s.ui.isModalOpen)document.querySelector('[data-ui-command="resume-flight"]')?.click();
        if(deviceProbe.frameError||performance.now()>deadline)
            throw Error('Battle not ready '+JSON.stringify([scene,elapsed,live.length,deviceProbe.frameError,deviceProbe.lastError]));
        if(fleet){
            const a=s.liveFleet?.attackers;
            // The final Cinder flight needs five spaces. Eject one pirate
            // before the warning when both second flights are still intact.
            if(scene==='portraid3'&&elapsed>=78&&a?.index===2&&!info.ejected){
                const needed=live.length+1+a.groups[2].length-20;
                info.ejected=0;
                for(const h of live)if(h.faction==='pirates'&&!h.capitalClass&&info.ejected<needed&&s.ejectPilot(h,'environment'))info.ejected++;
            }
            if(live.length===19&&s.projectileCounter>0)break;
        }else if(scene==='arena25'){
            if(live.filter(h=>h.arenaRunEnemy&&!h.capitalClass).length===10&&live.some(h=>h.arenaAlly)&&elapsed>8)break;
        }else if(scene==='spectator'){
            if(elapsed>4&&live.length===20)break;
        }else if(scene==='kestrel'){
            if(s.save.story.ch1.scene?.elapsed>=10&&live.some(h=>h.variant==='rookery'))break;
        }else if(scene==='courier'){
            if(s.storyGroup?.[0]?.storyRole==='courier'){
                if(!s.save.story.ch1.scene.attacked)s.storyUnderFire();
                if(s.save.story.ch1.scene.elapsed>5)break;
            }
        }else if(scene==='bounty-swarm'){
            if(s.waveOwner?.battle?.warning)break;
        }else if(scene==='burst'&&elapsed>6)break;
        await wait(100);
    }
    if(fleet)s.updateSimulation=original;
    if(s.save.world.seed!==seed)throw Error('World seed mismatch '+s.save.world.seed);
    info.elapsed=s.save.world.time-began;
    info.live=active().length+(s.arena?.observer?0:1);
    info.waves=s.liveFleet?[s.liveFleet.attackers.index,s.liveFleet.defenders.index]:s.waveOwner?.battle?.index;
    info.reserves=s.observerWaves&&[s.observerWaves.blue.reserve.length,s.observerWaves.red.reserve.length];
}
