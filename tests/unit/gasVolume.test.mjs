import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.min.js';
import {gasDepth} from '../../src/game/locations/gasVolume.js';
import {veilDepth, SIGMA} from '../../src/game/locations/veilGas.js';
import {radius, eyeRadius} from '../../src/game/locations/veil.js';
import {setCoverage} from '../../src/game/hullPresentation.js';

const close = (actual, expected, tolerance, message) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} vs ${expected}`);

test('gas depth integrates the parabolic profile in closed form', () => {
    const ball = [{centre: [0, 0, 0], radii: [200, 100, 50], density: .01}];
    // Through the centre along x: ∫(1 - (x/200)²)dx over [-200, 200] = 4/3·200.
    close(gasDepth(ball, [-500, 0, 0], [500, 0, 0]), .01 * 4 / 3 * 200, 1e-9, 'full chord');
    // Ending at the centre takes exactly half, and starting inside counts from the eye.
    close(gasDepth(ball, [-500, 0, 0], [0, 0, 0]), .01 * 2 / 3 * 200, 1e-9, 'half chord');
    close(gasDepth(ball, [0, 0, 0], [500, 0, 0]), .01 * 2 / 3 * 200, 1e-9, 'from inside');
    // Off-axis chords are thinner and a miss is clear.
    assert.ok(gasDepth(ball, [-500, 0, 30], [500, 0, 30]) < gasDepth(ball, [-500, 0, 0], [500, 0, 0]));
    assert.equal(gasDepth(ball, [-500, 0, 60], [500, 0, 60]), 0);
    // Direction does not matter.
    close(gasDepth(ball, [300, 40, 10], [-300, -20, 0]), gasDepth(ball, [-300, -20, 0], [300, 40, 10]), 1e-9, 'symmetry');
});

test('the Veil shell is clear in its eye and hides a contact near the radar limit', () => {
    const at = (x, y, z) => new T.Vector3(x, y, z);
    assert.equal(veilDepth(at(0, 0, 0), at(eyeRadius * .9, 0, 0)), 0);
    // From the centre to beyond the edge: σR·∫ from the eye to 1 of (1 - r²).
    const k = eyeRadius / radius, expected = SIGMA * radius * ((1 - k) - (1 - k ** 3) / 3);
    close(veilDepth(at(0, 0, 0), at(radius * 2, 0, 0)), expected, 1e-9, 'centre to outside');
    // A contact 600 units away through the middle of the shell is mostly hidden.
    const seen = Math.exp(-veilDepth(at(0, 0, 900), at(0, 0, 1500)));
    assert.ok(seen > .05 && seen < .3, `600 units of shell leave ${seen}`);
});

test('soft coverage blends opaque paint instead of hashing it', () => {
    const material = new T.MeshStandardMaterial();
    const root = new T.Group();
    root.add(new T.Mesh(new T.BoxGeometry(), material));
    setCoverage(root, .4, true);
    assert.equal(material.transparent, true);
    assert.equal(material.alphaHash, false);
    assert.equal(material.opacity, .4);
    assert.equal(material.depthWrite, true);
    setCoverage(root, .05, true);
    assert.equal(material.depthWrite, false, 'no opaque depth contour at the end of a fade');
    setCoverage(root, .4);
    assert.equal(material.depthWrite, true);
    assert.equal(material.transparent, false);
    assert.equal(material.alphaHash, true);
    setCoverage(root, 1, true);
    assert.equal(material.transparent, false);
    assert.equal(material.alphaHash, false);
    assert.equal(material.opacity, 1);
});
