// Fixed 60 Hz simulation, without a renderer or a browser event loop.
// node --expose-gc --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/simulation-cost.mjs
// ROOT selects the checkout to measure. STEPS, SEED and SCENES select the panel.
// SCENES=fleet BASE=$PWD in the paired runner compares 12 and 20 fighters.
// carrier-events includes the first group, all six bays and capital breakup.
// career-raid adds a warrant encounter. ATTRIBUTION=directory writes sampled
// CPU subsystems and GC pauses for each step. Use separate clean runs for timings.
// Times are ms per fixed step. Estimated JS heap allocation is net heap growth
// plus memory reclaimed by V8, excluding external typed-array backing stores.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {GCProfiler} from 'node:v8';
import {createHash} from 'node:crypto';
import {readSync,writeSync} from 'node:fs';

const root = pathToFileURL(resolve(process.env.ROOT ?? '.')).href;
const {GameSession} = await import(root + '/src/game/game.js');
const {newArenaRun} = await import(root + '/src/game/arenaRun.js');
const {createNewSave} = await import(root + '/src/game/save.js');
const {advanceFieldRoadmap} = await import(root + '/src/game/fieldRoadmap.js');
const {LOCATIONS} = await import(root + '/src/game/data.js');
const {seededRandom} = await import(root + '/src/game/random.js');

const baton = process.env.PAIRED_STEPS ? Buffer.alloc(1) : undefined;
const seed = Number(process.env.SEED ?? 718);
const steps = Number(process.env.STEPS ?? 2400);
if (!Number.isSafeInteger(steps) || steps < 1) throw Error('STEPS must be a positive integer');
const noop = () => {};
const methods = names => Object.fromEntries(names.split(' ').map(name => [name, noop]));
const ui = {...methods('attachSave setTouchSteering setTouchScale showToast pushEvent setWingTactics showArenaRun hideDock hideTitle showHud hideArena hidePause showObjectiveBanner setObjectiveStrip showPilotLine setTutorialHint setWarning pushSensor'), root: {querySelector: noop, querySelectorAll: () => []}};
const audio = methods('setVolumes setStationMode play playAtDirection playCockpit setCombat setArena freshFight');
globalThis.window = {...methods('addEventListener'), localStorage: methods('setItem getItem removeItem')};
globalThis.requestAnimationFrame = noop;

class HeadlessSession extends GameSession {
    *buildFlightRuntime() {
        this.renderer = {...methods('setCockpitVisible syncPickups syncProjectiles setSystem setActiveInstance clearTransientEffects clearShipWrecks clearPickups syncShips setTarget updateWorld spawnMuzzleFlash spawnImpact spawnExplosion showCombatBeam spawnRockImpact setUtilityBeam'), stationColliders: new Map()};
    }
    updateAssetWarmup() {}
    preloadRunWaveModels() {}
    observerViewModel() {}
}

async function measure(scene) {
    Math.random = seededRandom(seed);
    const carrierEvents = scene === 'carrier-events', warrant = scene === 'career-raid';
    const arena = scene === 'carrier' || carrierEvents;
    const fleet=scene==='fleet',size=Number(process.env.FLEET_SIZE??20);
    if(fleet && ![12,20].includes(size))throw Error('Expected 12 or 20 fighters');
    if (!arena && !fleet && scene !== 'career' && !warrant) throw Error('Unknown scene ' + scene);
    const save = arena ? newArenaRun(false, seed) : createNewSave(seed, {tutorial:false});
    if (arena) {
        save.player.outfitting.loadouts[save.player.shipId].guns[0] = 'pulse-cannon';
        save.arenaRun.wave = 14; // Skidbladnir and its launching fighter screen.
        save.arenaRun.hullChosen = save.arenaRun.rewardChosen = true;
        save.arenaRun.decisions[14] = true;
    } else {
        if(process.env.WING_PANEL){
            const {rig}=await import(root+'/tests/helpers/crew.mjs');
            const {addCrew}=await import(root+'/tools/playtest/probes/crew-fixture.mjs');
            const {startCrewSortie}=await import(root+'/src/game/careerCrew.js');
            rig(save,'atlas',[]);
            addCrew(save,Number(process.env.HIRES));
            startCrewSortie(save,save.player.dockedAt);
        }
        save.player.dockedAt = undefined;
        save.player.position = [...LOCATIONS['mourning-line'].position];
        save.player.position[2] += 350;
    }
    if(fleet){
        save.arena={observer:true,environment:'asteroid-field'};
        Object.assign(ui,methods('hideHud showObserverView updateObserverView'));
    }
    const session = new HeadlessSession(save, ui, noop, save.arena, undefined, audio);
    if(fleet){
        // Keep both rosters at strength throughout the sample. The editor's
        // physical ships still acquire, steer, fire, collide and take hits.
        for(const team of ['blue','red'])for(let i=0;i<size/2;i++){
            const entry={id:team+i,team,shipType:'talon',tier:'veteran',fit:'varied',
                position:[team==='blue'?-650:650,0,(i-(size/2-1)/2)*180]};
            session.observerDraft.push(entry);
            session.spawnObserverDraftUnit(entry);
        }
        session.activateObserverBattle();
    }else if (arena) {
        session.startRunWave();
        const groups = session.runBattle.groups;
        // Put the level's carrier and opening screen into the same group.
        groups[0].enemies.unshift(...groups.at(-1).enemies);
        groups.length = 1;
    } else {
        const roles = ['trader','escort','miner','patrol','pirate','pirate'];
        for (const [i, role] of roles.entries()) {
            const point = session.tmpD.fromArray(save.player.position);
            point.x += (i % 3 - 1) * 170;
            point.z += i < 3 ? 450 : -450;
            const clear = session.visibleSpawnPosition(point, {clearance:45});
            session.spawnShip(role, clear.toArray());
        }
    }
    const actions = {pitch:0, yaw:0, roll:0, throttleDelta:0};
    const stats = session.playerStats();
    const durations = new Float64Array(steps);
    const threadTimes = typeof process.threadCpuUsage === 'function' ? new Float64Array(steps) : undefined;
    const hash = createHash('sha256');
    let peakShips = 0, count = 0, deathStep, bays = 0, spawnedWarrant = false, stagingMapReady = false;
    const events = [];
    const event = (step, name) => events.push({step,name});
    const profile = process.env.ATTRIBUTION
        ? await (await import('./simulation-step-profile.mjs')).beginStepProfile(scene, steps, process.env.ATTRIBUTION)
        : undefined;
    function tick() {
        // Optional parity mode removes timing noise from graph availability.
        // Tail measurements use the game's normal budgeted graph advances.
        if (process.env.DRAIN_ROADMAP && session.fieldRoadmap && !session.fieldRoadmap.ready) advanceFieldRoadmap(session, Infinity);
        save.player.hull = stats.hull;
        save.player.shield = stats.shield;
        if(fleet)for(const h of session.ships)h.hull=h.maxHull;
        session.updateSimulation(1/60, actions);
        if(fleet && session.ships.length!==size)throw Error('Fleet strength changed');
    }
    for (let i=0; i<(carrierEvents ? 0 : 300); i++) tick();
    globalThis.gc?.();
    const gc = new GCProfiler();
    gc.start();
    const heapStart = process.memoryUsage().heapUsed;
    const cpuStart = process.cpuUsage();
    for (let i=0; i<steps; i++) {
        // A paired runner gives each process 60 consecutive steps. Waiting for
        // the other build stays outside the per-step timer and sample window.
        if (baton && i%60===0) {
            writeSync(1,'ready\n');
            if (readSync(0,baton,0,1,null)!==1) throw Error('Paired runner disconnected');
        }
        const threadStart = threadTimes && process.threadCpuUsage();
        const start = performance.now();
        profile?.start(i);
        if (warrant && i===60) {
            save.activeMissions.push({kind:'bounty',id:'probe-warrant',targetZone:'mourning-line',
                targetName:'Probe warrant',hullId:'talon',reward:7000,danger:1});
        }
        if (carrierEvents && deathStep === i) {
            session.destroyShip(session.runBattle.target, 'environment');
            event(i, 'capital breakup');
            if (!session.coverSections.length) throw Error('Capital did not produce wreck sections');
        }
        tick();
        profile?.end(i);
        durations[i] = performance.now() - start;
        if (threadTimes) {
            const cpu = process.threadCpuUsage(threadStart);
            threadTimes[i] = (cpu.user + cpu.system) / 1000;
        }
        count = i+1;
        if (carrierEvents) {
            if (!stagingMapReady && session.fieldRoadmap?.ready) {
                stagingMapReady=true; event(i,'staging roadmap ready');
            }
            if (session.runBattle.group && !peakShips) event(i, 'opening group arrived');
            const launched = session.runBattle.lanes?.filter(b => b.fighterId).length ?? 0;
            if (launched>bays) {
                event(i, 'launched bay '+launched);
                bays = launched;
                if (bays===session.runBattle.lanes.length) deathStep=i+120;
            }
        }
        if (warrant && !spawnedWarrant && session.ships.some(s => s.missionId==='probe-warrant')) {
            spawnedWarrant=true; event(i, 'warrant group arrived');
        }
        peakShips = Math.max(peakShips, session.ships.length);
        if (i%60 === 0) hash.update(JSON.stringify(session.ships.map(s => [s.id,s.hull,s.position,s.velocity,s.rotation,s.targetId])));
        if (carrierEvents && i === deathStep+119) break;
    }
    const cpu = process.cpuUsage(cpuStart);
    const heapEnd = process.memoryUsage().heapUsed;
    const records = gc.stop().statistics;
    const reclaimed = records.reduce((sum, event) => sum + event.beforeGC.heapStatistics.usedHeapSize - event.afterGC.heapStatistics.usedHeapSize, 0);
    if (!peakShips || (arena && save.arenaRun.phase !== 'combat')) throw Error('The measured panel must stay in flight');
    if (carrierEvents && (!deathStep || count<deathStep+120)) throw Error('Incomplete carrier event panel: '+JSON.stringify(events));
    if (warrant && !spawnedWarrant) throw Error('Missing warrant encounter');
    const attribution = await profile?.finish(count,durations,threadTimes,events);
    for (const row of events) {row.wallMs=durations[row.step];row.threadMs=threadTimes?.[row.step];}
    const wall = durations.subarray(0,count).sort(), thread = threadTimes?.subarray(0,count).sort();
    const percentile = (a,q) => a?.[Math.min(count-1,Math.floor(count*q))];
    console.log(JSON.stringify({scene, seed, hires:Number(process.env.HIRES??0), steps:count, peakShips, events, attribution, shots:session.projectileCounter, trace:hash.digest('hex'),
        p50:percentile(wall,.5), p95:percentile(wall,.95), p99:percentile(wall,.99), max:wall[count-1], mean:wall.reduce((a,b)=>a+b)/count,
        threadP50:percentile(thread,.5), threadP95:percentile(thread,.95), threadP99:percentile(thread,.99), threadMax:thread?.[count-1],
        cpuMsPerStep:(cpu.user + cpu.system) / (1000*count),
        heapBytesPerStep:(heapEnd-heapStart+reclaimed)/count, collections:records.length}));
}

for (const scene of (process.env.SCENES ?? 'carrier,career,carrier-events,career-raid').split(',')) await measure(scene);
