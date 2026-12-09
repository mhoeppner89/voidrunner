import assert from 'node:assert/strict';
import {test} from 'node:test';
import {blurImageData} from '../../src/game/canvasBlur.js';

function step(width = 192, height = 96) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = 4 * (y * width + x);
            // Invisible red must never tint the visible blue.
            data.set(x < width / 2 ? [255, 0, 0, 0] : [0, 60, 200, 255], i);
        }
    }
    return {data, width, height};
}

test('alpha blur has the requested spread, a smooth monotonic edge and repeatable output', () => {
    for (const sigma of [2, 4, 15]) {
        const a = step(), b = step();
        blurImageData(a, sigma, true);
        blurImageData(b, sigma, true);
        assert.deepEqual(a.data, b.data);
        const mid = a.width / 2, row = a.width * a.height / 2;
        const alpha = x => a.data[4 * (row + x) + 3];
        let variance = 0;
        for (let x = mid - 3 * sigma; x <= mid + 3 * sigma; x++) {
            const rise = alpha(x) - alpha(x - 1);
            assert.ok(rise >= 0 && rise < 120 / sigma);
            variance += rise / 255 * (x - mid) ** 2;
        }
        assert.ok(Math.abs(Math.sqrt(variance) - sigma) < 0.3);
        assert.equal(alpha(mid - 3 * sigma), 0);
        assert.equal(alpha(mid + 3 * sigma), 255);
    }
});

test('RGBA blur uses premultiplied colours and the same transparent edges as alpha alone', () => {
    const rgba = step(24, 16), mask = step(24, 16);
    blurImageData(rgba, 4);
    blurImageData(mask, 4, true);
    for (let i = 0; i < rgba.data.length; i += 4) {
        assert.equal(rgba.data[i + 3], mask.data[i + 3]);
        if (rgba.data[i + 3]) assert.deepEqual([...rgba.data.slice(i, i + 3)], [0, 60, 200]);
    }
    assert.ok(rgba.data.at(-1) > 0 && rgba.data.at(-1) < 128);
});

test('zero or non-finite blur leaves data intact and empty coverage stays finite', () => {
    for (const radius of [0, -1, NaN, Infinity]) {
        const pixels = step(4, 3), original = pixels.data.slice();
        blurImageData(pixels, radius);
        assert.deepEqual(pixels.data, original);
    }
    // A float buffer exposes NaN that the ImageData byte setter would hide.
    const empty = {width: 2, height: 1, data: new Float32Array(8)};
    blurImageData(empty, 4);
    assert.ok(empty.data.every(v => Number.isFinite(v) && v === 0));
});
