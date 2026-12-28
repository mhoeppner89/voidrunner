import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
    BREACH_DEPTH, SCAR_LIMIT, SCAR_PROGRAM, STYLE_ID, battleScars, carryScars, exposeSocket, finishDisplayHull, finishFlightHull, recordPilotHit, scarHull, syncScars,
} from '../../src/game/battleScars.js';
import {finishHull, HullFlashes} from '../../src/game/flightArt.js';
import {LaserFx} from '../../src/game/laserFx.js';
import {wreckHullMaterial} from '../../src/game/shipWreckFx.js';

const flashes = new HullFlashes();
const compile = material => {
    const shader = {uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    return shader;
};
const template = new THREE.MeshStandardMaterial({name: 'Hull plating'});
function ship(id = 'npc', scale = 1) {
    const root = new THREE.Group(), material = template.clone();
    finishFlightHull(material, flashes);
    root.add(new THREE.Mesh(new THREE.BoxGeometry(12, 4, 18), material));
    root.userData.baseScale = scale;
    root.scale.setScalar(scale);
    const entity = {id, hull: 100, maxHull: 100, position: [500, 0, -900], rotation: [0, 0, 0, 1]};
    root.position.fromArray(entity.position);
    root.presentationActor = entity;
    return {root, material, entity, mesh: root.children[0]};
}
const hit = ({root, entity}, x, z, kind = 'laser') => scarHull(root, [entity.position[0] + x, entity.position[1] + 2, entity.position[2] + z], [0, 1, 0], [0, -1, 0], kind);
const camera = new THREE.PerspectiveCamera();
camera.position.set(500, 60, -860);
camera.updateMatrixWorld();
let frame = 0;
const draw = ({root, mesh}, view = camera) => {
    root.updateMatrixWorld(true);
    mesh.onBeforeRender({info: {render: {frame: ++frame}}}, null, view, mesh.geometry, mesh.material, null);
};
const depth = (hull, i) => hull.marks[i * 12 + 8], heat = (hull, i) => hull.marks[i * 12 + 9];

test('one stable program covers intact, damaged and copied hull paint', () => {
    const a = ship('a'), b = ship('b'), key = a.material.customProgramCacheKey();
    assert.ok(key.endsWith(':flight-hull' + SCAR_PROGRAM));
    hit(a, 0, 0, 'missile');
    assert.equal(a.material.customProgramCacheKey(), key);
    assert.equal(b.material.customProgramCacheKey(), key);
    finishFlightHull(a.material, flashes);
    assert.equal(a.material.customProgramCacheKey(), key, 'finishing twice keeps the shader');
    const text = compile(a.material).fragmentShader;
    assert.equal(text, compile(b.material).fragmentShader);
    assert.equal(text.split('uniform mat4 battleView').length, 2);
    const glass = new THREE.MeshStandardMaterial({transparent: true}), hook = glass.onBeforeCompile;
    finishFlightHull(glass, flashes);
    assert.equal(glass.onBeforeCompile, hook);
});

test('marks stay on the struck ship: twins, templates, clones, wrecks and previews remain clean', () => {
    const a = ship('a'), twin = ship('twin');
    const own = compile(a.material).uniforms, other = compile(twin.material).uniforms;
    hit(a, 3, 2, 'missile');
    draw(a);
    assert.equal(own.battleState.value.x, 1);
    assert.equal(other.battleState.value.x, 0);
    assert.ok(other.battleScar.value.every(v => v === 0));
    // A scene clone of the live hull shares its paint but owns no binding.
    const exhibit = a.root.clone(true);
    assert.equal(exhibit.children[0].onBeforeRender, THREE.Object3D.prototype.onBeforeRender);
    assert.equal(battleScars(exhibit), undefined);
    const copy = a.material.clone();
    copy.onBeforeCompile = a.material.onBeforeCompile;
    copy.customProgramCacheKey = a.material.customProgramCacheKey;
    assert.equal(compile(copy).uniforms.battleState.value.x, 0);
    assert.equal(compile(wreckHullMaterial(a.material)).uniforms.battleState.value.x, 0);
    const preview = template.clone();
    finishHull(preview);
    assert.equal(compile(preview).uniforms.battleScar, undefined);
    // Paint flagged as shared is refused at the draw as well.
    const pooled = ship('pooled');
    pooled.material.userData.shared = true;
    assert.equal(hit(pooled, 0, 0), false);
    assert.equal(battleScars(pooled.root), undefined);
});

test('hits land in the hull frame of the simulated pose and follow the camera', () => {
    const a = ship('a', 2);
    a.entity.rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)).toArray();
    hit(a, 4, 0);
    const hull = battleScars(a.root);
    // +4 along world X is +4 along the hull's own Z after the turn, at half scale.
    assert.ok(Math.abs(hull.marks[2] - 2) < 1e-5 && Math.abs(hull.marks[0]) < 1e-5 && Math.abs(hull.marks[1] - 1) < 1e-5);
    a.root.quaternion.fromArray(a.entity.rotation);
    draw(a);
    const world = new THREE.Vector3(504, 2, -900), view = world.clone().applyMatrix4(camera.matrixWorldInverse);
    assert.ok(view.applyMatrix4(hull.view).distanceTo(new THREE.Vector3(0, 1, 2)) < 1e-6);
});

test('glow cools away while the scar stays', () => {
    const a = ship('a');
    hit(a, 0, 0); a.entity.hull = 85;
    const hull = battleScars(a.root), start = depth(hull, 0);
    assert.equal(heat(hull, 0), 1);
    for (let i = 0; i < 120; i++) syncScars(a.root, a.entity, 1 / 60, 0);
    assert.ok(heat(hull, 0) > .3 && heat(hull, 0) < .6, 'still glowing after two seconds');
    for (let i = 0; i < 60 * 600; i++) syncScars(a.root, a.entity, 1 / 60, 0);
    assert.ok(heat(hull, 0) < 1e-6);
    assert.equal(hull.state.x, 1);
    assert.equal(depth(hull, 0), start, 'ten minutes later the plate is still scarred');
});

test('repeated hits tear one plate open and a breach outlives later scorches', () => {
    const a = ship('a');
    for (let i = 0; i < 4; i++) hit(a, 4, 6, 'laser');
    const hull = battleScars(a.root);
    assert.equal(hull.count, 1);
    assert.ok(depth(hull, 0) >= BREACH_DEPTH);
    const [x, z] = [hull.marks[0], hull.marks[2]];
    for (let i = 0; i < 80; i++) { hit(a, (i * 7 % 13) - 6, (i * 5 % 19) - 9, 'pdc'); syncScars(a.root, a.entity, 1 / 60, 0); }
    assert.ok(hull.count <= SCAR_LIMIT.desktop);
    let kept = false;
    for (let i = 0; i < hull.count; i++) kept ||= hull.marks[i * 12] === x && hull.marks[i * 12 + 2] === z && depth(hull, i) >= BREACH_DEPTH;
    assert.ok(kept);
    const ion = ship('ion');
    hit(ion, 0, 0, 'ion');
    assert.equal(battleScars(ion.root).marks[10], STYLE_ID.ion);
});

test('hull stages open plates and fail lamps, repairs restore the paint', () => {
    const a = ship('a');
    for (const x of [-5, 0, 5]) hit(a, x, x);
    const hull = battleScars(a.root), breaches = () => { let n = 0; for (let i = 0; i < hull.count; i++) if (depth(hull, i) >= BREACH_DEPTH) n++; return n; };
    a.entity.hull = 90; syncScars(a.root, a.entity, 1 / 60, 0);
    assert.equal(breaches(), 0); assert.equal(hull.state.z, 0);
    a.entity.hull = 35; for (let i = 0; i < 5; i++) syncScars(a.root, a.entity, 1 / 60, 2);
    assert.equal(breaches(), 2); assert.ok(hull.state.z > .4);
    a.entity.hull = 100; syncScars(a.root, a.entity, 1 / 60, 0);
    assert.equal(hull.state.x, 0);
});

test('damage without a recorded hit shows the same cold plates for the same ship', () => {
    const marks = id => { const a = ship(id); a.entity.hull = 40; syncScars(a.root, a.entity, 1 / 60, 1); return battleScars(a.root); };
    const a = marks('raider-7'), again = marks('raider-7'), other = marks('raider-8');
    assert.ok(a.count >= 3);
    assert.deepEqual(a.marks, again.marks);
    assert.notDeepEqual(a.marks, other.marks);
    assert.ok(heat(a, 0) === 0);
    const fresh = ship('fresh');
    syncScars(fresh.root, fresh.entity, 1 / 60, 0);
    assert.equal(battleScars(fresh.root), undefined, 'an intact hull allocates nothing');
});

test('phones keep eight marks and a replacement hull inherits them', () => {
    const a = ship('a', 2), b = ship('a', 1);
    a.entity.hull = 95;
    hit(a, 0, 0);
    syncScars(a.root, a.entity, 1 / 60, 0, true);
    for (let i = 0; i < 40; i++) hit(a, (i % 5) * 5 - 10, Math.floor(i / 5) * 4 - 14, 'gauss');
    const old = battleScars(a.root);
    assert.equal(old.count, SCAR_LIMIT.phone);
    carryScars(a.root, b.root);
    const next = battleScars(b.root);
    assert.equal(next.count, old.count);
    assert.equal(next.marks[0], old.marks[0] * 2);
    assert.notEqual(next.marks, old.marks);
});

test('painted hulls take marks instead of extra glow sprites', () => {
    const scene = new THREE.Scene(), effects = [], fx = new LaserFx(scene, effects), a = ship('a'), bare = new THREE.Group();
    const shoot = attach => { effects.length = 0; fx.weaponImpact({position: [500, 2, -900], normal: [0, 1, 0], direction: [0, -1, 0], kind: 'laser', attach}); return effects.length; };
    const painted = shoot(a.root), sprite = shoot(bare);
    assert.equal(sprite, painted + 1);
    assert.equal(a.root.userData.scorches, undefined);
    assert.equal(battleScars(a.root).count, 1);
    effects.length = 0;
    fx.weaponImpact({position: [500, 2, -900], normal: [0, 1, 0], direction: [0, -1, 0], kind: 'laser', shielded: true, attach: a.root});
    assert.equal(battleScars(a.root).marks[8], Math.fround(.27), 'shield hits leave the plate alone');
});

test('pilot damage follows the simulated pose through save, preview rotation, repaint and repair', () => {
    const {entity} = ship();
    entity.rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2).toArray();
    const half = [6,2,9];
    for (let i=0;i<2;i++) recordPilotHit(entity,10,[504,2,-900],[504,20,-900],'laser',half);
    const impacts = JSON.parse(JSON.stringify(entity.hullImpacts));
    assert.deepEqual(impacts[0].slice(0,3),[0,2,4]);
    assert.equal(impacts.length,1);
    const root = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(12,4,18),template.clone());
    root.add(mesh);
    root.rotation.z = .3;
    root.scale.setScalar(.15);
    const damage = {missing:20,fraction:.2,impacts,id:'wayfarer'};
    finishDisplayHull(root,damage);
    const hull=battleScars(root);
    assert.deepEqual([...hull.marks.slice(0,3)],[0,2,4]);
    assert.equal(heat(hull,0),0);
    const full=depth(hull,0);
    mesh.material=template.clone();
    finishDisplayHull(root,{...damage,missing:5,fraction:.05});
    draw({root,mesh});
    assert.ok(depth(hull,0)<full);
    assert.equal(compile(mesh.material).uniforms.battleState.value.x,1);
    finishDisplayHull(root,null);
    assert.equal(hull.state.x,0);
    for(let i=0;i<32;i++) recordPilotHit(entity,1,[500+i*2,2,-900],null,'laser',half);
    assert.equal(entity.hullImpacts.length,SCAR_LIMIT.desktop);
});

test('missing capital pods open an unlit breach on the inboard plate without filling the gap', () => {
    const {root,entity}=ship();
    entity.capitalClass='corvette';
    entity.hull=85;
    exposeSocket(root,{hitHalfExtents:[3,3,4],normal:[-1,0,0],hitCenter:[-9,0,0]});
    syncScars(root,entity,1/60,0);
    const hull=battleScars(root);
    assert.equal(hull.count,1);
    assert.equal(hull.marks[0],-6);
    assert.ok(depth(hull,0)>=BREACH_DEPTH);
    assert.equal(heat(hull,0),0);
    assert.equal(root.children.length,1);
    assert.ok(hull.state.z>=2);
});
