import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {finishHull, HullFlashes} from '../../src/game/flightArt.js';
import {finishFlightHull} from '../../src/game/battleScars.js';
import {canopySeat} from '../../src/game/canopyInterior.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {wreckHullMaterial} from '../../src/game/shipWreckFx.js';
import {createTurretModel, paintFrigateTurret} from '../../src/game/turretModels.js';

function materials(file) {
    const data = readFileSync(new URL('../../assets/models/ships/'+file+'.glb', import.meta.url));
    return JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).materials;
}
function compile(material) {
    const shader = {...THREE.ShaderLib.standard, uniforms:{}};
    material.onBeforeCompile(shader);
    return shader;
}

test('each recessed cabin selects only the glazing and shares its program with other seat layouts', () => {
    const keys = new Set();
    for (const id of ['jackal','maul','longshot','reaver','talon','iris','vanguard','wayfarer','mule','demon']) {
        const glass = materials(id).filter(canopySeat);
        assert.equal(glass.length, 1, id);
        const material = new THREE.MeshStandardMaterial({name:glass[0].name});
        finishHull(material);
        const shader = compile(material);
        assert.deepEqual(shader.uniforms.seat.value, canopySeat(material)[0]);
        assert.equal(shader.uniforms.occupied.value, 1);
        keys.add(material.customProgramCacheKey());
    }
    assert.equal(keys.size, 1);
    const ordinary = new THREE.MeshStandardMaterial();
    finishHull(ordinary);
    assert.ok(!keys.has(ordinary.customProgramCacheKey()));
    assert.ok(!compile(ordinary).uniforms.seat);
});

test('vacating a live cockpit or a wreck leaves other pilots seated without a new program', () => {
    const glass = new THREE.MeshStandardMaterial({name:'VR_Canopy_talon original reflective glass'});
    finishFlightHull(glass, new HullFlashes());
    const live = compile(glass), key = glass.customProgramCacheKey();
    assert.equal(compile(wreckHullMaterial(glass)).uniforms.occupied.value, 0);
    assert.equal(live.uniforms.occupied.value, 1);
    const ship = {id:'pilot',variant:'talon',role:'pirate',position:[0,0,0],rotation:[0,0,0,1],hull:50,maxHull:100};
    const hull = new THREE.Group();
    Object.assign(hull.userData,{variant:ship.variant,baseScale:1,emissiveMaterials:[glass]});
    const renderer = Object.assign(Object.create(SpaceRenderer.prototype),{
        scene:new THREE.Scene(),dynamicRoot:new THREE.Group(),shipSyncRevision:0,
        shipMeshes:new Map([[ship.id,hull]]),glbShipModels:new Map([[ship.variant,null]]),glbShipLoading:new Map(),
    });
    renderer.syncShips([ship],1);
    assert.equal(live.uniforms.occupied.value, 1);
    ship.derelict = ship.poweredDown = true;
    renderer.syncShips([ship],1);
    assert.equal(live.uniforms.occupied.value, 0);
    assert.equal(compile(glass).uniforms.occupied.value, 0);
    assert.equal(glass.customProgramCacheKey(), key);
});

test('hull-specific turret paint reuses every pivot and can return to the stock atlas', () => {
    const paint = name => new THREE.MeshStandardMaterial({name, map:new THREE.Texture()});
    const guns = [0,1].map(() => createTurretModel('pdc','S',.2));
    const geometry = gun => {
        const meshes = [];
        gun.traverse(o => { if (o.isMesh) meshes.push(o.geometry); });
        return meshes;
    };
    const stock = paint('Plain armour');
    paintFrigateTurret(guns[0],stock);
    const base = geometry(guns[0]);
    for (const file of ['vanguard','reaver']) {
        const armor = paint(materials(file)[0].name);
        for (const gun of guns) paintFrigateTurret(gun,armor);
        const first = geometry(guns[0]), second = geometry(guns[1]);
        assert.equal(first.length, base.length);
        for (const [i,g] of first.entries()) {
            assert.equal(g, second[i]);
            assert.equal(g.attributes.position, base[i].attributes.position);
            assert.equal(g.index, base[i].index);
            assert.notEqual(g.attributes.uv, base[i].attributes.uv);
            assert.ok(g.attributes.uv.array.every(v => v>0 && v<1));
        }
    }
    paintFrigateTurret(guns[0], stock);
    geometry(guns[0]).forEach((g,i) => assert.equal(g,base[i]));
});
