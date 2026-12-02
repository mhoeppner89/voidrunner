// Optional V8 sampling for simulation-cost. Keep instrumentation outside the
// runtime. Samples and each fixed step use the same OS monotonic clock.
import {Session} from 'node:inspector/promises';
import {PerformanceObserver} from 'node:perf_hooks';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const groups = [
    ['wreck breakup', ['spawnCover','sectionProfiles','destroyShip']],
    ['wreck preparation', ['advanceCapitalSections','buildSections']],
    ['wreck physics', ['advanceCover']],
    ['roadmap', ['buildFieldRoadmap','advanceFieldRoadmap','planCombatRoute']],
    ['travel A*', ['routeAStar','ensureRouteGrid']],
    ['ambush', ['planApproachAmbush','tryFieldAmbush']],
    ['cover planning', ['advanceCoverSearches','coverRoute','planCoverBreak']],
    ['carrier launch', ['deployFighter']],
    ['group arrival', ['arrive','opening']],
    ['career spawn', ['updateBountySpawns','spawnCareerRaider','spawnShip','spawnTrafficCapital']],
    ['checkpoint', ['persistSave','checkpointCorvette']],
    ['sensors', ['updateSensorAwareness']],
    ['hull contacts', ['resolveNpcCollisions','resolveShipContacts','resolvePlayerCollisions']],
    ['turrets', ['updateAutomaticTurrets','updateCorvetteWeapons']],
    ['projectiles', ['updateProjectiles']],
    ['field steering', ['fieldCombatSteering','steerToward']],
    ['attack', ['updateAttackAI']], ['travel', ['updateTravelAI']],
    ['ship decisions', ['updateShipAI','updateShip','updateShips']],
    ['player', ['updatePlayer']], ['other fixed step', ['tick','updateSimulation']],
];
export async function beginStepProfile(scene, steps, directory) {
    const inspector = new Session();
    inspector.connect();
    await inspector.post('Profiler.enable');
    await inspector.post('Profiler.setSamplingInterval', {interval:100});
    const pauses = [];
    const observer = new PerformanceObserver(list => pauses.push(...list.getEntries()));
    observer.observe({entryTypes:['gc']});
    const clock = () => Number(process.hrtime.bigint()) / 1000;
    const origin = clock() - performance.now() * 1000;
    const start = new Float64Array(steps), end = new Float64Array(steps);
    await inspector.post('Profiler.start');
    return {
        start(i) { start[i] = clock(); },
        end(i) { end[i] = clock(); },
        async finish(count, wall, cpu, events) {
            const {profile} = await inspector.post('Profiler.stop');
            inspector.disconnect();
            await new Promise(resolve => setImmediate(resolve));
            pauses.push(...observer.takeRecords());
            observer.disconnect();
            const parent = new Map(), frames = new Map();
            for (const n of profile.nodes) {
                for (const child of n.children ?? []) parent.set(child, n.id);
                frames.set(n.id, n.callFrame.functionName);
            }
            const category = new Map();
            for (const {id} of profile.nodes) {
                const stack = [];
                for (let at=id; at; at=parent.get(at)) stack.push(frames.get(at));
                category.set(id, stack.includes('(garbage collector)') ? 'GC' :
                    groups.find(([, names]) => names.some(name => stack.includes(name)))?.[0] ?? 'other');
            }
            const rows = Array.from({length:count}, (_,i) => ({
                step:i, wallMs:wall[i], threadMs:cpu?.[i], gcMs:0, samples:{},
            }));
            let at = profile.startTime, step = 0;
            for (let i=0; i<profile.samples.length; i++) {
                at += profile.timeDeltas[i];
                while (step<count && at>end[step]) step++;
                if (step===count) break;
                if (at<start[step]) continue;
                const name = category.get(profile.samples[i]);
                rows[step].samples[name] = (rows[step].samples[name] ?? 0) + 1;
            }
            for (const pause of pauses) {
                const lo = origin+pause.startTime*1000, hi = lo+pause.duration*1000;
                for (let i=0; i<count && start[i]<hi; i++)
                    rows[i].gcMs += Math.max(0, Math.min(hi,end[i])-Math.max(lo,start[i]))/1000;
            }
            const byWall = [...rows].sort((a,b) => b.wallMs-a.wallMs);
            const byThread = [...rows].sort((a,b) => b.threadMs-a.threadMs);
            const tail = (ranked,fraction) => {
                const totals = {};
                for (const row of ranked.slice(0, Math.max(1,Math.ceil(count*fraction)))) {
                    for (const [name,n] of Object.entries(row.samples)) totals[name]=(totals[name]??0)+n;
                }
                return Object.fromEntries(Object.entries(totals).sort((a,b)=>b[1]-a[1]));
            };
            await mkdir(directory,{recursive:true});
            const path = join(directory,scene+'.json');
            await writeFile(path, JSON.stringify({events,rows}));
            await writeFile(join(directory,scene+'.cpuprofile'), JSON.stringify(profile));
            return {path, top5PercentSamples:tail(byWall,.05), top1PercentSamples:tail(byWall,.01),
                threadTop5:cpu && tail(byThread,.05), threadTop1:cpu && tail(byThread,.01)};
        },
    };
}
