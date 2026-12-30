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
        s => s.ship.playerLockOccludedUntil = 3, s => s.ship.hostile = false, s => s.ship.surrendered = true, s => s.ship.hull = 0,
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
});

test('gun correction fades continuously at each weapon cone and the touch tracking limit', () => {
    const aim = (angle, assist = 1, touch = false) => projectileConvergence(angle, .18 * assist, assist, touch);
    assert.equal(aim(.03), .65);
    assert.ok(aim(.03, 1, true) > aim(.03));
    assert.ok(aim(.03, 1.45) > aim(.03));
    assert.equal(aim(.03, 1.45, true), .9);
    assert.equal(aim(.14, 1, true), aim(.14));
    assert.ok(aim(.19, 1.45) > 0);
    for (const cone of [.063, .09, .18, .261]) {
        let last = 1;
        for (let i = 0; i <= 100; i++) {
            const weight = projectileConvergence(cone * i / 100, cone, 1, true);
            assert.ok(weight >= 0 && weight <= last && weight <= .9);
            last = weight;
        }
        assert.ok(projectileConvergence(cone - .0001, cone, 1, true) < .0001);
        assert.equal(projectileConvergence(cone, cone, 1, true), 0);
    }
});

function trackingSetup(cone = 10, authority = 20) {
    const s = setup();
    Object.assign(s.session.save.settings, {targetTracking:true, aimAssist:'off'});
    Object.assign(s.player, {angularVelocity:[0,0,0], throttle:0});
    s.session.playerStats = () => ({trackingCone:cone, trackingAuthority:authority,
        angularAcceleration:2, angularDamping:6, acceleration:30, maxSpeed:160});
    s.idle = () => s.sample({yaw:0, pitch:0, roll:0, fire:false, touchAim:false});
    return s;
}

test('each tracking tier acquires near centre, limits combined steering and drops a wide pass', () => {
    for (const [cone, authority] of [[10,20],[20,35],[35,50],[50,65]]) {
        const {ship, idle, aim} = trackingSetup(cone, authority);
        ship.position = [35,0,-150];
        assert.equal(idle().yaw, 0);
        ship.position = [15,15,-150];
        const input = idle();
        assert.ok(input.yaw > 0 && input.pitch > 0);
        assert.ok(Math.abs(Math.hypot(input.yaw,input.pitch) - authority / 100) < 1e-8);
        assert.equal(input.fire, false);
        assert.equal(input.roll, 0);
        assert.equal(aim.projectileTarget, undefined);
        ship.position = [150*Math.tan((cone-.1)*Math.PI/180),0,-150];
        assert.ok(idle().yaw > 0);
        ship.position[0] = 150*Math.tan((cone+.1)*Math.PI/180);
        assert.equal(idle().yaw, 0);
        assert.equal(aim.following, undefined);
    }
});

test('pilot input overrides tracking immediately and cover breaks the track even with a retained lock', () => {
    const {session, sample, idle, ship, aim} = trackingSetup(50,65);
    assert.ok(idle().yaw > 0);
    for (const yaw of [-.08, .5]) {
        const manual = sample({yaw,afterburner:true,throttleSet:.8});
        assert.deepEqual(manual, {yaw,pitch:0,roll:.1,fire:true,touchAim:true,afterburner:true,throttleSet:.8});
        assert.equal(aim.following, undefined);
        for (let i=0;i<14;i++) assert.equal(idle().yaw, 0);
        idle();
        assert.ok(idle().yaw > 0);
    }
    ship.position[0] = 75;
    assert.ok(idle().yaw > 0);
    session.lineBlocked = () => true;
    assert.equal(idle().yaw, 0);
    session.lineBlocked = () => false;
    assert.equal(idle().yaw, 0);
    ship.position[0] = 4;
    assert.ok(idle().yaw > 0);
    session.save.settings.targetTracking = false;
    assert.equal(idle().yaw, 0);
});

test('tracking requires a visible, selected live hostile and manual combat flight', () => {
    for (const change of [
        s=>s.ship.hostile=false, s=>s.ship.surrendered=true, s=>s.ship.derelict=true,
        s=>s.ship.poweredDown=true, s=>s.ship.hull=0, s=>s.ship.jumpPursuit=true,
        s=>s.player.currentTargetId='elsewhere', s=>s.player.mode='travel', s=>s.player.raceReturn=true,
        s=>s.session.renderer.shipMeshes.get('enemy').visible=false, s=>s.session.combatSightBlocked=()=>true,
    ]) {
        const s = trackingSetup();
        assert.ok(s.idle().yaw > 0);
        change(s);
        assert.equal(s.idle().yaw, 0, String(change));
    }
});

test('projectiles track the lead, beams and out-of-range shots follow the hull, even against match pilots', () => {
    const {session, ship, idle, aim} = trackingSetup(50,65);
    ship.matchPilot = true;
    ship.position[0] = -10;
    ship.velocity[0] = 55;
    assert.ok(idle().yaw > 0);
    assert.ok(aim.lead.x > 0);
    assert.equal(aim.projectileTarget, undefined);
    session.aimGun = () => WEAPONS.beam;
    idle();
    assert.equal(aim.lead.x, -10);
    session.aimGun = () => WEAPONS.pulse;
    ship.position[2] = -3000;
    idle();
    assert.equal(aim.lead.x, -10);
    session.aimGun = () => undefined;
    idle();
    assert.equal(aim.following, ship);
});

test('shared multiplayer integration turns onto a crossing target without killing unassisted drift', async () => {
    const {stepPilotFlight} = await import('../../src/game/multiplayer/pilotFlight.js');
    const {Quaternion, Vector3} = await import('../../vendor/three.module.min.js');
    const {session, player, ship, idle, aim} = trackingSetup(35,50);
    session.save.settings.flightAssist = false;
    session.aimGun = () => WEAPONS.beam;
    player.velocity = [18,0,0];
    ship.position = [8,6,-200];
    ship.velocity = [46,12,0];
    for (let tick=0;tick<150;tick++) {
        const input = idle();
        assert.equal(aim.following, ship);
        stepPilotFlight(player,session.playerStats(),{...input,flightAssist:false},1/60);
        ship.position[0] += 46/60;
        ship.position[1] += 12/60;
    }
    const nose = new Vector3(0,0,-1).applyQuaternion(new Quaternion().fromArray(player.rotation));
    const direction = new Vector3().fromArray(ship.position).sub(new Vector3().fromArray(player.position));
    assert.ok(nose.angleTo(direction) < Math.PI/180);
    assert.ok(Math.abs(player.position[0]-45) < 1e-6);
    assert.ok(Math.hypot(player.velocity[0]-18,player.velocity[1],player.velocity[2]) < 1e-6);
});
