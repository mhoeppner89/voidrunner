import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrecisionAim } from '../../src/game/precisionAim.js';
import { WEAPONS, projectileConvergence } from '../../src/game/weapons.js';

function setup() {
    const aim = new PrecisionAim();
    const ship = { id: 'enemy', hostile: true, hull: 50, position: [3,0,-150], velocity: [0,0,0] };
    const player = { currentTargetId: ship.id, position:[0,0,0], rotation:[0,0,0,1], velocity:[0,0,0], mode:'combat' };
    const session = {
        ships: [ship], save: { player, settings: { aimAssist: 'enhanced', flightAssist: true } },
        renderer: { shipMeshes: new Map([[ship.id, { visible: true }]]) },
        combatSightBlocked: () => false, lineBlocked: () => false, aimGun: () => WEAPONS.pulse,
        playerStats: () => ({angularDamping:6, angularAcceleration:12}),
    };
    function sample(overrides) {
        const input = { yaw:.25, pitch:0, roll:.1, fire:true, touchAim:true, ...overrides };
        aim.update(session, input, 1/60);
        return input;
    }
    return { session, ship, player, aim, sample };
}

test('small corrections settle without taking control or latching the stick', () => {
    const {sample, aim, ship} = setup();
    const first = sample();
    assert.ok(first.yaw < .2 && first.yaw > .1);
    assert.equal(first.roll, .1);
    assert.equal(aim.projectileTarget, ship.id);
    assert.ok(sample({yaw:.3}).yaw < first.yaw * 1.15);
    assert.equal(sample({yaw:-.01}).yaw, -.01);
    assert.equal(aim.projectileTarget, undefined);
    assert.equal(sample({yaw:1}).yaw, 1);
    assert.equal(sample({yaw:0}).yaw, 0);
    ship.velocity = [12,0,0];
    assert.ok(sample({fire:false}).yaw > first.yaw);
    assert.deepEqual(sample({yaw:0,fire:false}), {yaw:0,pitch:0,roll:.1,fire:false,touchAim:true});
});

test('only visible, selected enemies inside gun reach enable assistance', () => {
    for (const change of [
        s => s.ship.hostile = false, s => s.ship.surrendered = true, s => s.ship.hull = 0,
        s => s.player.currentTargetId = undefined, s => s.ship.position[2] = -800,
        s => s.ship.position[0] = 45, s => s.ship.position[2] = 150,
        s => s.session.renderer.shipMeshes.get('enemy').visible = false,
        s => s.session.combatSightBlocked = () => true, s => s.session.lineBlocked = () => true,
        s => s.session.save.settings.aimAssist = 'standard', s => s.session.save.settings.aimAssist = 'off',
    ]) {
        const s = setup();
        s.sample();
        change(s);
        assert.equal(s.sample().yaw, .25, String(change));
        assert.equal(s.aim.projectileTarget, undefined, String(change));
    }
    const s = setup();
    assert.equal(s.sample({touchAim:false}).yaw, .25);
    assert.equal(s.aim.projectileTarget, undefined);
});

test('match pilots get steering help, only bot opponents get the projectile bonus', () => {
    const {session,ship,sample,aim} = setup();
    ship.matchPilot = true;
    assert.ok(sample().yaw < .25);
    assert.equal(aim.projectileTarget, undefined);
    ship.matchBot = true;
    sample();
    assert.equal(aim.projectileTarget, ship.id);
    session.aimGun = () => WEAPONS.beam;
    sample();
    assert.equal(aim.projectileTarget, undefined);
    assert.equal(projectileConvergence(0,.18,1,true),.5);
    assert.equal(projectileConvergence(.09,.18,1,true),.34);
    assert.equal(projectileConvergence(.18,.18,1,true),0);
    assert.equal(projectileConvergence(0,.18,3,true),.9);
});
