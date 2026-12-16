import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../../vendor/three.module.min.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {REVIEW_FIGHTER_PAINTS, fighterPaintMaps} from '../../tools/assets/review-fighter-paints.mjs';
import {REVIEW_FIGHTERS} from '../../tools/assets/review-fighters.mjs';

const json = async path => JSON.parse(await readFile(path, 'utf8'));
const {packed} = await json('docs/ship-collision/review-fighters.json');
const {profiles, evidence} = await json('docs/ship-schematics-review-fighters.json');
const {models} = await json('authoring/manifest.json');
const counts = {
    // Fixed guns, launchers, drives, detachable turret models.
    jackal: [2, 2, 2, 0],
    maul: [2, 2, 4, 0],
    reaver: [4, 2, 4, 3],
    longshot: [4, 2, 3, 0],
};
for (const [id, config] of Object.entries(REVIEW_FIGHTERS)) {
    test(id + ' has current bakes, fitted sockets and a painted fighter mesh', async t => {
        const bytes = await readFile('assets/models/ships/' + config.file);
        const hash = createHash('sha256').update(bytes).digest('hex');
        assert.equal(models.find(m => m.id === id).runtimeSha256, hash);
        assert.equal(packed[id].sha256, hash);
        assert.equal(evidence.find(row => row.variant === id).sha256, hash);
        assert.ok(profiles[id].contours.length && profiles[id].details.length && packed[id].boxes);
        if (id === 'longshot') {
            const windows = profiles[id].details.filter(d => d.closed);
            assert.ok(windows.length && windows.every(d => d.points.every(([x]) => x > profiles[id].cols / 2)));
        }
        const original = globalThis.createImageBitmap;
        t.after(() => { globalThis.createImageBitmap = original; });
        globalThis.createImageBitmap = async () => ({width: 1, height: 1});
        const hull = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        hull.rotation.y = config.yaw;
        hull.scale.setScalar(config.scale);
        hull.updateMatrixWorld(true);
        const sockets = [];
        let triangles = 0;
        hull.traverse(o => {
            if (o.isMesh) {
                triangles += o.geometry.index.count / 3;
                assert.ok(o.geometry.attributes.tangent && o.material.map && o.material.emissiveMap && o.material.normalMap);
                o.material.side = T.DoubleSide;
            } else if (/_muzzle$|_exhaust$|^mount_/.test(o.name)) sockets.push(o);
        });
        assert.ok(triangles > 0 && triangles < 5000);
        assert.equal(Buffer.from(packed[id].indices, 'base64').length, triangles * 3 * packed[id].indexBytes);
        const groups = [0, 0, 0, 0];
        for (const socket of sockets) {
            const kind = socket.name.startsWith('mount_') ? 3 : socket.name.endsWith('_exhaust') ? 2 :
                socket.name.includes('launcher') ? 1 : 0;
            groups[kind]++;
            const p = socket.getWorldPosition(new T.Vector3());
            const d = kind === 3 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, kind === 2 ? 1 : -1);
            assert.equal(new T.Raycaster(p, d, 1e-4).intersectObject(hull, true).length, 0, socket.name);
            assert.ok(new T.Raycaster(p, d.negate(), 1e-4, 1).intersectObject(hull, true).length, socket.name);
        }
        assert.deepEqual(groups, counts[id]);
    });
}

test('the dorsal turret keeps its mount, traverse and elevation hierarchy', async t => {
    const bytes = await readFile('assets/models/turrets/reaver-dorsal.glb');
    const entry = models.find(m => m.id === 'reaver-dorsal');
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.runtimeSha256);
    const original = globalThis.createImageBitmap;
    t.after(() => { globalThis.createImageBitmap = original; });
    globalThis.createImageBitmap = async () => ({width: 1, height: 1});
    const turret = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const [base, yaw, pitch] = ['base', 'yaw', 'pitch'].map(name => turret.getObjectByName(name));
    assert.equal(pitch.parent, yaw);
    assert.equal(yaw.parent, base);
    for (const pivot of [base, yaw, pitch]) assert.ok(pivot.children.some(o => o.isMesh && o.material.map));
    assert.ok(yaw.position.y > 0);
    const ship = await readFile('assets/models/ships/reaver.glb');
    const nodes = JSON.parse(ship.toString('utf8', 20, 20 + ship.readUInt32LE(12))).nodes;
    const mount = name => nodes.find(n => n.name === 'mount_' + name).extras.model;
    assert.deepEqual(['dorsal', 'port', 'starboard'].map(mount), ['reaver-dorsal', 'pdc', 'pdc']);
});

test('each staged fighter paint has its baked maps and current manifest hashes', async () => {
    for (const id of [...Object.keys(REVIEW_FIGHTERS), 'reaver-dorsal']) {
        const {paints} = REVIEW_FIGHTER_PAINTS[id === 'reaver-dorsal' ? 'reaver' : id];
        const entry = models.find(m => m.id === id);
        assert.equal(new Set(paints.map(p => p.id)).size, 3);
        assert.equal(paints[0].id, 'original');
        assert.deepEqual(fighterPaintMaps(id, 'original'), {});
        for (const {id: paint} of paints.slice(1)) {
            const paths = fighterPaintMaps(id, paint);
            assert.ok(paths.map);
            const files = entry.liveries[paint];
            assert.deepEqual(files.map(f => f.path), Object.values(paths));
            for (const file of files) {
                const bytes = await readFile(file.path);
                assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
                assert.equal(bytes.length, file.bytes);
                assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
            }
        }
    }
});
