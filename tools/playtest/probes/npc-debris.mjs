// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/npc-debris.mjs
// ROOT selects another checkout for comparison. OUT selects the JSON file.
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = pathToFileURL(resolve(process.env.ROOT ?? '.')).href;
const {session} = await import(`${root}/tests/helpers/session.mjs`);
const {advanceCover} = await import(`${root}/src/game/wreckCover.js`);
const {Vector3, Euler} = await import(`${root}/vendor/three.module.min.js`);
const output = process.env.OUT ?? 'output/npc-debris/passes.json';
const dt = 1/60;

function pass(seed, hullId, wreck, capital = false) {
    const s = session();
    // Use the live obstacle grid and collision meshes in an otherwise empty lane.
    delete s.activeFieldObstacles;
    delete s.forEachObstacleInBox;
    delete s.forEachObstacleAlongSegment;
    s.obstacleCellSize = 180;
    s.obstacleQueryStamp = 0;
    s.hyperdriveInterceptIds = new Set();
    s.tmpEuler = new Euler();
    s.tmpCollide = new Vector3();
    s.fireNpcGun = () => {};
    s.save.world.seed = seed;
    s.save.player.position = [0,0,-600];
    const target = new Vector3(...s.save.player.position), velocity = new Vector3();
    const ship = s.spawnShip('pirate',[0,0,0],undefined,undefined,{tier:'veteran',temperament:'steady'},{hullId});
    const cruise = s.npcFlightStats(ship).maxSpeed;
    ship.targetId = 'player';
    ship.rotation = [0,0,0,1];
    ship.velocity = [0,0,-cruise];
    ship.combatFit.turrets = [];
    ship.combatFit.missiles = 0;
    for (const rack of ship.combatFit.racks ?? []) rack.missiles = 0;
    const distance = capital ? 150 : 45;
    const at = [0,0,-distance];
    const victim = capital ? s.spawnTrafficCapital(wreck,at) : s.spawnShip('patrol',at,undefined,undefined,undefined,{hullId:wreck});
    // Breakup motion is seeded by ship ID. Keep the seeded spawn attitude.
    victim.id = 'victim-' + seed;
    victim.velocity = [capital ? 0 : 6,0,0];
    s.destroyShip(victim,'environment');
    const bodies = s.coverSections;
    const before = bodies.map(b=>b.position.clone()), touched = new Set();
    const startHull = ship.hull, history = new Float64Array(90).fill(1);
    let minSpeed = cruise, minApproach = cruise, slow = 0, brakes = 0, lastBrake = -100, detour = false, limited = false;
    for (let step=0; step < (capital ? 360 : 180); step++) {
        s.save.world.time = (step+1)*dt;
        advanceCover(s,dt,400);
        s.updateAttackAI(ship,target,velocity,dt);
        if (!touched.size) minApproach = Math.min(minApproach,Math.hypot(...ship.velocity));
        detour ||= ship.fieldNav.active || ship.combatRoute?.active;
        limited ||= ship.fieldNav.speedLimit < cruise;
        bodies.forEach((b,i)=>before[i].copy(b.position));
        s.resolveNpcCollisions(ship);
        // Count each displaced section once, including glances that do no damage.
        bodies.forEach((b,i)=>{ if (!before[i].equals(b.position)) touched.add(b); });
        const speed = Math.hypot(...ship.velocity), fraction = speed/cruise;
        minSpeed = Math.min(minSpeed,speed);
        if (fraction < .3) slow++;
        if (fraction < .4 && step-lastBrake > 90 && history.some(f=>f>.8)) { brakes++; lastBrake=step; }
        history[step%90] = fraction;
    }
    const round = x=>+x.toFixed(3);
    return {seed,hullId,wreck,cruise,minApproach:round(minApproach),minSpeed:round(minSpeed),
        slowSeconds:round(slow*dt),brakes,contacts:touched.size,damage:startHull-ship.hull,
        detour,limited,passed:-ship.position[2]>distance};
}

const passes = [];
for (const hull of ['speedster','blade']) {
    for (const wreck of ['talon','scrapper']) {
        for (const seed of [175,718,941]) passes.push(pass(seed,hull,wreck));
    }
}
for (const hull of ['speedster','blade','andromeda']) {
    for (const wreck of ['ironjaw','drover','barge','caravan']) {
        for (const seed of [175,718,941]) passes.push(pass(seed,hull,wreck,true));
    }
}
console.table(passes);
await mkdir(dirname(output),{recursive:true});
await writeFile(output,JSON.stringify(passes,null,2)+'\n');
