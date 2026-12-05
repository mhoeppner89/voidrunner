import test from 'node:test';
import assert from 'node:assert/strict';
import {ALPHA_WIDTH, ALPHA_HEIGHT, CRACK_SITES, crackAnchors, growFracture, hitSide, inSightZone, mulberry} from '../../src/game/cockpitDamageView.js';
import {COCKPIT_DAMAGE_MARKS} from '../../src/game/cockpitDamageMarks.js';
import {COCKPITS} from '../../src/game/cockpitDefinitions.js';

// A canopy with a solid border, one vertical strut at x = 80 and a console.
function canopy() {
    const alpha = new Uint8Array(ALPHA_WIDTH * ALPHA_HEIGHT);
    for (let y = 0; y < ALPHA_HEIGHT; y++) for (let x = 0; x < ALPHA_WIDTH; x++) {
        const frame = x < 3 || y < 3 || x >= ALPHA_WIDTH - 3 || y >= 125 || (x >= 80 && x < 84);
        alpha[y * ALPHA_WIDTH + x] = frame ? 255 : 0;
    }
    return alpha;
}

test('hull hits crack the canopy on the side they came from', () => {
    assert.equal(hitSide(-1, 0, -1), 'left');
    assert.equal(hitSide(1, .1, -1), 'right');
    assert.equal(hitSide(0, 1, -.5), 'top');
    for (let k = 0; k < 20; k++) assert.ok(['left', 'right', 'top'].includes(hitSide(0, 0, 1)));
    assert.ok(['left', 'right', 'top'].includes(hitSide(0, 0, 0)));
});

test('the sight line stays clear and only narrows at the last stage', () => {
    assert.ok(inSightZone(.5, .44, 1));
    assert.ok(inSightZone(.62, .44, 3));
    assert.ok(!inSightZone(.62, .44, 4));
    assert.ok(!inSightZone(.1, .2, 2));
});

test('cracks stop at the strut they run into and never enter the sight zone', () => {
    const alpha = canopy(), blocked = new Uint8Array(alpha.length);
    for (let seed = 1; seed <= 12; seed++) for (const kind of ['stress', 'impact']) {
        const site = growFracture({alpha, blocked, x: 60, y: 40, kind, stage: 3, random: mulberry(seed)});
        assert.ok(site.paths.length > 0);
        for (const {points} of site.paths) {
            // The last point may run two steps into the frame, which hides it.
            for (let i = 0; i < points.length - 2; i += 2) {
                assert.ok(points[i] < 84, `crack crossed the strut at ${points[i]}`);
                assert.ok(!inSightZone(points[i] / ALPHA_WIDTH, points[i + 1] / ALPHA_HEIGHT, 3));
            }
        }
        if (kind === 'impact') assert.ok(site.core > 0 && site.rings.length > 0);
    }
});

test('a fracture is the same every time for one seed', () => {
    const alpha = canopy(), blocked = new Uint8Array(alpha.length);
    const a = growFracture({alpha, blocked, x: 30, y: 30, kind: 'impact', stage: 2, random: mulberry(7)});
    const b = growFracture({alpha, blocked, x: 30, y: 30, kind: 'impact', stage: 2, random: mulberry(7)});
    assert.deepEqual(a, b);
});

test('crack anchors hug the frame, sorted by side, outside monitors', () => {
    const anchors = crackAnchors(canopy(), {own: {x: 0, y: 500, width: 1851, height: 350}}, 1851);
    for (const side of ['left', 'right', 'top']) assert.ok(anchors[side].length > 0, side);
    for (let i = 0; i < anchors.left.length; i += 2) assert.ok(anchors.left[i] < ALPHA_WIDTH / 2);
    for (let i = 0; i < anchors.right.length; i += 2) assert.ok(anchors.right[i] >= ALPHA_WIDTH / 2);
});

test('more of the canopy breaks at every hull stage', () => {
    assert.equal(CRACK_SITES[0], 0);
    for (let i = 1; i < CRACK_SITES.length; i++) assert.ok(CRACK_SITES[i] > CRACK_SITES[i - 1]);
});

test('every approved cockpit has damage anchors inside its painting', () => {
    for (const [id, cockpit] of Object.entries(COCKPITS)) {
        if (cockpit.status !== 'approved') continue;
        const marks = COCKPIT_DAMAGE_MARKS[id];
        assert.ok(marks, `${id} has no damage marks; run tools/assets/cockpit-damage-marks.py`);
        assert.ok(marks.seams.length >= 10, id);
        assert.equal(marks.vents.length, 4, id);
        for (const [x, y, r, kind] of marks.lamps) {
            assert.ok(x > 0 && x < 1 && y >= .5 && y < 1 && r > 0 && r <= .011, id);
            assert.ok(['amber', 'cyan', 'red', 'green'].includes(kind));
        }
        for (const [x, y, dx, dy] of marks.seams) {
            assert.ok(x > 0 && x < 1 && y > 0 && y < 1, id);
            assert.ok(Math.abs(Math.hypot(dx, dy) - 1) < .01, id);
        }
    }
});
