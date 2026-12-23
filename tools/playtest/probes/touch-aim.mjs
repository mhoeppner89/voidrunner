// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/touch-aim.mjs
// Paired synthetic tracking trials. A noisy 30 Hz stick follows a delayed
// lead marker. Ship rotation, gun cadence, flight time and hits use game code.
import { Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { SHIPS } from '../../../src/game/data.js';
import { createOutfittingState } from '../../../src/game/outfitting.js';
import { WEAPONS } from '../../../src/game/weapons.js';
import { createPilotFitting } from '../../../src/game/multiplayer/pilotFitting.js';
import { createMatchCombat, initPilotCombat, stepMatchCombat } from '../../../src/game/multiplayer/matchCombat.js';
import { relativeIntercept } from '../../../src/game/weaponFlight.js';
import { PrecisionAim } from '../../../src/game/precisionAim.js';
import { integrateFlightTurn } from '../../../src/game/flightDynamics.js';
import { seededRandom } from '../../../src/game/random.js';

function actor(id) {
    const shipId = 'wayfarer', outfit = createOutfittingState([shipId]);
    const guns = outfit.loadouts[shipId].guns;
    guns.fill(null);
    guns[0] = 'pulse-cannon';
    const { player, stats } = createPilotFitting(shipId, outfit);
    // Keep the target alive until the last projectile has cleared.
    return initPilotCombat({ ...player, id, position:[0,0,0], rotation:[0,0,0,1], velocity:[0,0,0],
        stats, variant:SHIPS[shipId].variant, team:id, hull:100000, scale:1, mode:'combat' });
}

function trial(index, gain, mode, bot, totals) {
    const pilot = actor('a'), target = actor('b'), actors = [pilot, target];
    const combat = createMatchCombat({ isBot:id => bot && id === target.id });
    const random = seededRandom(index + 101);
    const command = error => Math.max(-1, Math.min(1, gain * error + .085 * (random() + random() - 1)));
    const aim = new PrecisionAim(), gun = WEAPONS.pulse;
    pilot.currentTargetId = target.id;
    Object.assign(target, { hostile:true, matchPilot:true, matchBot:bot });
    const session = {
        ships:[target], save:{player:pilot, settings:{aimAssist:mode, flightAssist:true}},
        combatSightBlocked:() => false, renderer:{shipMeshes:new Map([[target.id, {visible:true}]])},
        aimGun:() => gun, playerStats:() => pilot.stats, lineBlocked:() => false,
    };
    const origin = new Vector3(), rotation = new Quaternion(), inverse = new Quaternion();
    const spin = new Vector3(), lead = new Vector3(), history = [], inputs = new Map();
    const distance = 110 + 45 * (index % 4), frequency = .57 + .13 * (index % 3);
    const delay = 3 + index % 3;
    let input;
    // One second to acquire, eleven firing, one to resolve airborne shots.
    for (let tick = 0; tick < 780; tick++) {
        const time = tick / 60, theta = frequency * time + index * 2.35;
        target.position = [32*Math.sin(theta), 11*Math.cos(1.3*theta), -distance];
        target.velocity = [32*frequency*Math.cos(theta), -14.3*frequency*Math.sin(1.3*theta), 0];
        if (tick % 2 === 0) {
            relativeIntercept(origin, target.position, pilot.velocity, target.velocity, gun.speed, lead);
            lead.normalize().applyQuaternion(inverse.copy(rotation).invert());
            history.push([lead.x, lead.y]);
            const [x,y] = history[Math.max(0, history.length - 1 - delay)];
            input = { touchAim:true, fire:tick >= 60 && tick < 720, yaw:command(x), pitch:command(y),
                targetId:target.id, aimAssist:true };
            aim.update(session, input, 1/30);
            if (aim.projectileTarget) input.aimAssist = 'enhanced';
            inputs.set(pilot.id, input);
            if (input.fire) {
                totals.error += Math.acos(Math.min(1, -lead.z)) * 180 / Math.PI;
                totals.samples++;
            }
        }
        integrateFlightTurn(rotation, spin, input.pitch, -input.yaw, 0,
            pilot.stats.angularAcceleration, pilot.stats.angularDamping, true, false, 1/60);
        rotation.toArray(pilot.rotation);
        for (const event of stepMatchCombat(combat, actors, inputs, time, 1/60)) {
            if (event.ownerId !== pilot.id) continue;
            if (event.type === 'hit') totals.hits++;
            if (event.type === 'shot') totals.shots++;
        }
    }
}

const results = [];
for (const [mode, bot] of [['standard',true], ['enhanced',true], ['enhanced',false]]) {
    const totals = { hits:0, shots:0, samples:0, error:0 };
    for (const gain of [3,5,7]) for (let index = 0; index < 24; index++) trial(index, gain, mode, bot, totals);
    results.push({ mode, bot, hits:totals.hits, shots:totals.shots, percent:100*totals.hits/totals.shots,
        meanErrorDegrees:totals.error/totals.samples });
}
console.table(results);
