// Fixed 60 Hz simulation, without a renderer or a browser event loop.
// node --expose-gc --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/simulation-cost.mjs
// ROOT selects the checkout to measure. STEPS, SEED and SCENES select the panel.
// Times are ms per fixed step. Estimated JS heap allocation is net heap growth
// plus memory reclaimed by V8, excluding external typed-array backing stores.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {GCProfiler} from 'node:v8';
import {createHash} from 'node:crypto';

const root = pathToFileURL(resolve(process.env.ROOT ?? '.')).href;
const {GameSession} = await import(root + '/src/game/game.js');
const {newArenaRun} = await import(root + '/src/game/arenaRun.js');
const {createNewSave} = await import(root + '/src/game/save.js');
const {advanceFieldRoadmap} = await import(root + '/src/game/fieldRoadmap.js');
const {LOCATIONS} = await import(root + '/src/game/data.js');
const {seededRandom} = await import(root + '/src/game/random.js');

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
}

function measure(scene) {
    Math.random = seededRandom(seed);
    const arena = scene === 'carrier';
    if (!arena && scene !== 'career') throw Error('SCENES accepts career and carrier');
    const save = arena ? newArenaRun(false, seed) : createNewSave(seed, {tutorial:false});
    if (arena) {
        save.player.outfitting.loadouts[save.player.shipId].guns[0] = 'pulse-cannon';
        save.arenaRun.wave = 14; // Skidbladnir and its launching fighter screen.
        save.arenaRun.hullChosen = save.arenaRun.rewardChosen = true;
        save.arenaRun.decisions[14] = true;
    } else {
        save.player.dockedAt = undefined;
        save.player.position = [...LOCATIONS['mourning-line'].position];
        save.player.position[2] += 350;
    }
    const session = new HeadlessSession(save, ui, noop, save.arena, undefined, audio);
    if (arena) {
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
    let peakShips = 0;
    function tick() {
        // Finish each requested graph before the next step so wall-clock slice
        // boundaries cannot change a pilot's route between benchmark runs.
        if (session.fieldRoadmap && !session.fieldRoadmap.ready) advanceFieldRoadmap(session, Infinity);
        save.player.hull = stats.hull;
        save.player.shield = stats.shield;
        session.updateSimulation(1/60, actions);
    }
    for (let i=0; i<300; i++) tick();
    globalThis.gc?.();
    const gc = new GCProfiler();
    gc.start();
    const heapStart = process.memoryUsage().heapUsed;
    const cpuStart = process.cpuUsage();
    for (let i=0; i<steps; i++) {
        const threadStart = threadTimes && process.threadCpuUsage();
        const start = performance.now();
        tick();
        durations[i] = performance.now() - start;
        if (threadTimes) {
            const cpu = process.threadCpuUsage(threadStart);
            threadTimes[i] = (cpu.user + cpu.system) / 1000;
        }
        peakShips = Math.max(peakShips, session.ships.length);
        if (i%60 === 0) hash.update(JSON.stringify(session.ships.map(s => [s.id,s.hull,s.position,s.velocity,s.rotation,s.targetId])));
    }
    const cpu = process.cpuUsage(cpuStart);
    const heapEnd = process.memoryUsage().heapUsed;
    const records = gc.stop().statistics;
    const reclaimed = records.reduce((sum, event) => sum + event.beforeGC.heapStatistics.usedHeapSize - event.afterGC.heapStatistics.usedHeapSize, 0);
    if (!peakShips || (arena && save.arenaRun.phase !== 'combat')) throw Error('The measured panel must stay in flight');
    durations.sort();
    threadTimes?.sort();
    console.log(JSON.stringify({scene, seed, steps, peakShips, shots:session.projectileCounter, trace:hash.digest('hex'),
        p50:durations[Math.floor(steps*.5)], p95:durations[Math.floor(steps*.95)], mean:durations.reduce((a,b)=>a+b)/steps,
        threadP50:threadTimes?.[Math.floor(steps*.5)], threadP95:threadTimes?.[Math.floor(steps*.95)],
        cpuMsPerStep:(cpu.user + cpu.system) / (1000*steps),
        heapBytesPerStep:(heapEnd-heapStart+reclaimed)/steps, collections:records.length}));
}

for (const scene of (process.env.SCENES ?? 'carrier,career').split(',')) measure(scene);
