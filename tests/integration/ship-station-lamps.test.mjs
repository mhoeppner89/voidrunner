import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SpaceRenderer} from '../../src/game/render.js';
import {lampFloor} from '../../src/game/fleetPaint.js';
import {paintShipMaterial} from '../../src/game/shipLivery.js';
import {addStationPanes, balanceShipPaint, finishStation, shipPaintBalance} from '../../src/game/stationDressing.js';
import {paintFrigateTurret} from '../../src/game/turretModels.js';
import {wreckHullMaterial} from '../../src/game/shipWreckFx.js';

const lamp = (name, emissive, emissiveIntensity = 1) => new THREE.MeshStandardMaterial({name, emissive, emissiveIntensity});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is close to ${b}`);
const colorNear = (a, b) => ['r', 'g', 'b'].forEach(k => near(a[k], b[k]));

test('lamps keep their authored output, while weapons and drives keep their own', () => {
    assert.equal(lampFloor(lamp('Hull', 0xffffff, 1.4)), 1.4);
    assert.equal(lampFloor(lamp('Hull', 0x000000)), undefined);
    assert.equal(lampFloor(new THREE.MeshBasicMaterial()), undefined);
    for (const name of ['lance_coil', 'emitter_glow', 'engine_glow_left', 'exhaust_glow'])
        assert.equal(lampFloor(lamp(name, 0xffffff, 2)), undefined, name);
});

test('a neutral undamaged hull shows its lamps until it loses power', () => {
    const material = lamp('Hull', 0xffffff, 1.4), hull = new THREE.Mesh(new THREE.BoxGeometry(), material);
    material.userData.minimumEmissiveIntensity = lampFloor(material);
    Object.assign(hull.userData, {variant: 'talon', glb: true, emissiveMaterials: [material]});
    const r = Object.assign(Object.create(SpaceRenderer.prototype), {
        scene: new THREE.Scene(), dynamicRoot: new THREE.Group(), effects: [], camera: new THREE.PerspectiveCamera(),
        tmpPosition: new THREE.Vector3(), shipSyncRevision: 0, glbShipModels: new Map([['talon', {}]]), glbShipLoading: new Map(),
        shipMeshes: new Map([['trader', hull]]), ensureGlbShipModel() {}, systemId: 'helios-verge',
    });
    r.dynamicRoot.add(hull);
    const ship = {id: 'trader', variant: 'talon', role: 'trader', hull: 50, maxHull: 50, position: [0, 0, -500], rotation: [0, 0, 0, 1]};
    const sync = state => { r.syncShips([Object.assign(ship, state)], 0, undefined, .1); return material.emissiveIntensity; };
    assert.equal(sync({}), 1.4);
    assert.equal(sync({hostile: true}), 1.4, 'hostility cannot be read from the lamps');
    assert.equal(sync({hostile: false, poweredDown: true}), 0);
    assert.equal(sync({poweredDown: false, derelict: true}), 0);
    assert.equal(sync({derelict: false}), 1.4);
    r.systemId = 'redwake'; sync({});
    colorNear(material.color, shipPaintBalance('redwake'));
});

test('ship paint follows the local star without drift or repeated work', () => {
    const plain = new THREE.MeshStandardMaterial({color: 0x808080}), canopy = new THREE.MeshStandardMaterial({name: 'Canopy glass', color: 0x204060});
    const livery = new THREE.MeshStandardMaterial({map: new THREE.Texture()});
    paintShipMaterial(livery, 'pirates');
    const owner = {}, base = plain.color.clone(), glass = canopy.color.clone(), materials = [plain, canopy, livery];
    balanceShipPaint(owner, materials, 'redwake');
    const red = plain.color.clone(), balance = shipPaintBalance('redwake');
    colorNear(red, base.clone().multiply(balance));
    colorNear(livery.userData.paintTint, balance);
    colorNear(livery.color, new THREE.Color(1, 1, 1));
    assert.ok(canopy.color.equals(glass));
    assert.ok(balance.r < balance.b, 'red light is only partly corrected');
    for (const k of ['r', 'g', 'b']) assert.ok(balance[k] >= .75 && balance[k] <= 1.5);

    // The same system leaves every colour alone, including a later override.
    plain.color.setRGB(.1, .2, .3);
    balanceShipPaint(owner, materials, 'redwake');
    colorNear(plain.color, new THREE.Color().setRGB(.1, .2, .3));
    for (const system of ['pale-ring', 'helios-verge', 'redwake']) balanceShipPaint(owner, materials, system);
    colorNear(plain.color, red);
});

test('the paint tint is live and shares one program across schemes', () => {
    const paint = faction => {
        const material = new THREE.MeshStandardMaterial({map: new THREE.Texture()});
        paintShipMaterial(material, faction);
        const shader = {uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader};
        material.onBeforeCompile(shader);
        return {material, shader};
    };
    const a = paint('pirates'), b = paint('alliance');
    assert.equal(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
    assert.equal(a.shader.fragmentShader, b.shader.fragmentShader);
    assert.match(a.shader.fragmentShader, /\*paintTint;/);
    assert.equal(a.shader.uniforms.paintTint.value, a.material.userData.paintTint);
    assert.notEqual(a.shader.uniforms.paintTint.value, b.shader.uniforms.paintTint.value);
});

test('turrets share one finish per hull atlas and balance', () => {
    const hull = new THREE.MeshStandardMaterial({map: new THREE.Texture()});
    const turret = () => { const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())); return root; };
    const [a, b, c] = [turret(), turret(), turret()], finish = root => root.children[0].material;
    paintFrigateTurret(a, hull, shipPaintBalance('redwake'));
    paintFrigateTurret(b, hull, shipPaintBalance('redwake'));
    paintFrigateTurret(c, hull, shipPaintBalance('pale-ring'));
    assert.equal(finish(a), finish(b));
    assert.notEqual(finish(a), finish(c));
    assert.equal(finish(a).map, finish(c).map);
    paintFrigateTurret(a, hull, shipPaintBalance('pale-ring'));
    assert.equal(finish(a), finish(c));
});

test('wreck sections lose lamp power without touching the dying hull', () => {
    const hull = lamp('Hull', 0xffffff, 2.4);
    assert.equal(wreckHullMaterial(hull).emissiveIntensity, .46);
    assert.equal(hull.emissiveIntensity, 2.4);
    assert.equal(wreckHullMaterial(lamp('Hull', 0xffffff, .1)).emissiveIntensity, .1);
});

test('named ports light their lamps to one level and leave brighter originals alone', () => {
    const station = new THREE.Group(), box = new THREE.BoxGeometry();
    const warm = lamp('helix · warm', new THREE.Color(.57, .38, .18)), bright = lamp('shepherd · cool', new THREE.Color(.35, .81, 1), 1.6);
    const glass = lamp('helix · glass', 0x000000), other = lamp('deck lamps', 0xffffff, 1.5);
    for (const material of [warm, bright, glass, other]) station.add(new THREE.Mesh(box, material));
    finishStation(station, 'helios-verge'); finishStation(station, 'helios-verge');
    near(warm.emissiveIntensity * warm.emissive.r, 1.7);
    assert.equal(bright.emissiveIntensity, 1.6);
    assert.equal(glass.emissiveIntensity, 1);
    assert.equal(other.emissiveIntensity, 1.5);
});

test('every lit window of a port shares one inert point draw', () => {
    const station = new THREE.Group(), warm = lamp('helix · warm', new THREE.Color(.5, .4, .2), 2);
    station.scale.setScalar(3);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1, .5, .1), warm); pane.position.set(4, 5, 6);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(40, .5, .1), warm);
    station.add(pane, strip, pane.clone().translateX(10));
    const panes = addStationPanes(station), {position, color, paneWidth} = panes.geometry.attributes;
    assert.equal(position.count, 2, 'long strips are drawn by their own faces');
    assert.deepEqual([...position.array.slice(0, 3)], [4, 5, 6]);
    near(color.array[0], 1);
    near(paneWidth.array[0], .5);
    assert.equal(station.children.filter(node => node.isPoints).length, 1);
    const hits = []; panes.raycast(new THREE.Raycaster(), hits);
    assert.equal(hits.length, 0);
    assert.equal(addStationPanes(new THREE.Group()), undefined);
});
