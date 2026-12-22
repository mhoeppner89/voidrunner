import assert from 'node:assert/strict';
import test from 'node:test';
import {LOCATIONS, sunPositionForSystem} from '../../src/game/data.js';
import {PORTRAIT_SIZE as SIZE, hasPortrait, paintPortrait, packPortraitDetail} from '../../src/game/planetPortraits.js';

const bake = id => {
    const location = LOCATIONS[id], work = paintPortrait(location, 0x835940, 0xd9c692, sunPositionForSystem(location.systemId), true);
    let slices = 0, step = work.next();
    while (!step.done) { slices++; step = work.next(); }
    return {data: step.value, slices};
};
const brightness = (data, x, y) => { const n = (y*SIZE + x)*4; return data[n] + data[n + 1] + data[n + 2]; };
// Mean colour difference between two tile columns.
const between = (data, a, b) => {
    let sum = 0;
    for (let y = 0; y < SIZE; y++) sum += Math.abs(brightness(data, a, y) - brightness(data, b, y));
    return sum/SIZE;
};

test('portraits cover the arena worlds and every giant, and leave other bodies alone', () => {
    for (const id of ['crosswind:bale', 'keelward:hinge', 'farwatch:cowl', 'triskel:thane', 'unmoored:pilgrim']) assert.ok(hasPortrait(LOCATIONS[id]), id);
    for (const id of ['crosswind:tern', 'siltbank:siltbank', 'boreal:boreal']) assert.ok(!hasPortrait(LOCATIONS[id]), id);
});

for (const id of ['crosswind:bale', 'keelward:hinge', 'farwatch:cowl', 'meridian:cordon']) {
    test(`${id} bakes in short slices, repeats without a seam and stays opaque`, () => {
        const {data, slices} = bake(id);
        assert.equal(data.length, SIZE*SIZE*4);
        assert.ok(slices > 100, `only ${slices} slices`);
        let inside = 0;
        for (let x = 64; x < SIZE; x += 64) inside = Math.max(inside, between(data, x - 1, x));
        const seam = between(data, SIZE - 1, 0);
        assert.ok(seam < inside*1.6 + 3, `seam ${seam.toFixed(1)}, inside ${inside.toFixed(1)}`);
        let low = 765, high = 0;
        for (let i = 0; i < SIZE*SIZE; i++) {
            assert.equal(data[i*4 + 3], 255);
            const value = data[i*4] + data[i*4 + 1] + data[i*4 + 2];
            low = Math.min(low, value); high = Math.max(high, value);
        }
        assert.ok(high - low > 180, 'the surface needs readable tonal range');
        assert.deepEqual(bake(id).data, data, 'the same world must bake identically');
    });
}

test('Hinge keeps white clouds over both poles and bare ground between them', () => {
    const {data} = bake('keelward:hinge');
    const row = lat => {
        const y = Math.floor((90 - lat)/180*SIZE);
        let sum = 0;
        for (let x = 0; x < SIZE; x++) sum += brightness(data, x, y)/3;
        return sum/SIZE;
    };
    for (const lat of [62, -62]) assert.ok(row(lat) > row(0) + 60, `cap at ${lat}`);
});

test('close detail occupies only the unused alpha channel and fades cleanly with distance', () => {
    const id='farwatch:cowl', {data}=bake(id), original=data.slice();
    const work=packPortraitDetail(data,LOCATIONS[id]);
    while(!work.next().done) {}
    let sum=0, low=255, high=0;
    for(let i=0;i<data.length;i+=4) {
        assert.equal(data[i],original[i]);
        assert.equal(data[i+1],original[i+1]);
        assert.equal(data[i+2],original[i+2]);
        const detail=data[i+3];
        sum+=detail;
        low=Math.min(low,detail); high=Math.max(high,detail);
        if (i<4*SIZE || i>=data.length-4*SIZE) assert.equal(detail,128);
    }
    assert.ok(high-low>150);
    assert.ok(Math.abs(sum/(SIZE*SIZE)-127.5)<2);
});
