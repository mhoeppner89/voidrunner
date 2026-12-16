import assert from 'node:assert/strict';
import {
    SHIELD_ENERGY_PER_POINT,
    SHIELD_RECHARGE_RATE,
    combinedHullIntegrity,
    normalizeEnergy,
    passiveShieldRechargeRate,
    regenerateCombatResources,
    spendEnergy,
} from '../../src/game/combatResources.js';

assert.equal(combinedHullIntegrity(100, 85), 185, 'legacy hull and armor combine without loss');
assert.equal(normalizeEnergy(undefined, 72), 72, 'missing legacy energy starts full');
assert.equal(normalizeEnergy(90, 72), 72, 'energy clamps to capacitor');
assert.equal(SHIELD_RECHARGE_RATE, 5, 'fallback shield regeneration is a whole number');
assert.equal(passiveShieldRechargeRate(8, 'cruiser'), 8, 'capital recharge follows the longer combat damage pacing');
assert.equal(passiveShieldRechargeRate(8, 'carrier'), 8, 'carrier recharge follows the same pacing');
assert.equal(passiveShieldRechargeRate(32, 'frigate'), 16, 'continuous frigate recharge scales alongside incoming weapons');
assert.equal(passiveShieldRechargeRate(undefined, undefined), 7.6, 'ordinary passive recharge doubles too');

const firing = { energy: 8 };
assert.equal(spendEnergy(firing, 5), true, 'affordable shot fires');
assert.equal(firing.energy, 3);
assert.equal(spendEnergy(firing, 4), false, 'unaffordable shot is rejected atomically');
assert.equal(firing.energy, 3);

const delayed = { energy: 0, shield: 10 };
const delayedTick = regenerateCombatResources(delayed, { reactorOutput: 12, energyCapacity: 50, shield: 30 }, 1, 2);
assert.equal(delayedTick.generated, 12);
assert.equal(delayed.shield, 10, 'shield delay prevents recharge');
assert.equal(delayed.energy, 12, 'delayed shield leaves reactor output in capacitor');

const recharging = { energy: 0, shield: 10 };
const rechargeTick = regenerateCombatResources(recharging, { reactorOutput: 16, energyCapacity: 50, shield: 30 }, 1, 0);
assert.ok(Math.abs(rechargeTick.shieldRestored - SHIELD_RECHARGE_RATE) < 1e-9);
assert.ok(Math.abs(rechargeTick.shieldEnergySpent - SHIELD_RECHARGE_RATE * SHIELD_ENERGY_PER_POINT) < 1e-9);
assert.ok(Math.abs(recharging.energy - (16 - SHIELD_RECHARGE_RATE * SHIELD_ENERGY_PER_POINT)) < 1e-9);

const starved = { energy: 1, shield: 0 };
regenerateCombatResources(starved, { reactorOutput: 0, energyCapacity: 20, shield: 20 }, 1, 0);
assert.ok(Math.abs(starved.shield - 1 / SHIELD_ENERGY_PER_POINT) < 1e-9, 'shield uses only available capacitor energy');
assert.equal(starved.energy, 0);

const stats = { energyCapacity: 100, reactorOutput: 30, shield: 50, shieldRegeneration: 6 };
const pilot = { energy: 100, shield: 0 };
const tick = (delay = 0) => regenerateCombatResources(pilot, stats, 1 / 60, delay, true);
assert.equal(tick().shieldRestored, .2, 'full idle pilot gets double recharge');
assert.equal(tick().shieldRestored, .2, 'shield recharge itself is not another draw');
pilot.energy = 99;
assert.equal(tick().shieldRestored, .2, 'one percent tolerance includes the boundary');
pilot.energy = 98.99;
assert.equal(tick().shieldRestored, .1, 'reactor refill cannot qualify an undercharged step');
pilot.energy = 100;
spendEnergy(pilot, .01);
assert.equal(tick().shieldRestored, .1, 'even a tiny draw cancels overflow');
spendEnergy(pilot, 5);
pilot.energy = 100;
assert.equal(tick().shieldRestored, .1, 'a same-step refund cannot hide the draw');
assert.equal(tick().shieldRestored, .2, 'the next idle step qualifies');
assert.equal(tick(1).shieldRestored, 0, 'overflow respects the post-hit delay');
assert.equal(regenerateCombatResources({energy:100, shield:0}, stats, 1 / 60).shieldRestored, .1, 'NPCs retain the base rate');

console.log('all combat resource assertions passed');
