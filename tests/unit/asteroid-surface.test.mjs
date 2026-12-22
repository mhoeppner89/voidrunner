import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three.module.min.js';
import {buildRockDetail, buildRockStrata, rockSurfaceMaps, ROCK_DETAIL_SIZE, ROCK_STRATA_SIZE} from '../../src/game/asteroidSurface.js';
import {createAsteroidTerrain} from '../../src/game/asteroidTerrain.js';
import {createRockMaterial} from '../../src/game/asteroidMaterials.js';

const channel = (data, c) => data.filter((_, i) => i % 4 === c);
const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length;

// The edge columns and rows must differ no more than neighbours inside the map.
function seamRatio(data, width, height, c) {
    const at = (x, y) => data[(y * width + x) * 4 + c];
    let inside = 0, across = 0;
    for (let y = 0; y < height; y++) {
        across += Math.abs(at(0, y) - at(width - 1, y)) / height;
        for (let x = 1; x < width; x++) inside += Math.abs(at(x, y) - at(x - 1, y)) / (height * (width - 1));
    }
    for (let x = 0; x < width; x++) {
        across += Math.abs(at(x, 0) - at(x, height - 1)) / width;
        for (let y = 1; y < height; y++) inside += Math.abs(at(x, y) - at(x, y - 1)) / (width * (height - 1));
    }
    return across / inside;
}

test('rock maps tile and add neither brightness nor an overall lean', () => {
    const detail = buildRockDetail(), strata = buildRockStrata();
    for (const c of [0, 1, 2]) {
        assert.ok(Math.abs(mean(channel(detail, c)) - 127.5) < .6, `detail channel ${c}`);
        assert.ok(seamRatio(detail, ROCK_DETAIL_SIZE, ROCK_DETAIL_SIZE, c) < 2, `detail seam ${c}`);
    }
    for (const c of [0, 1]) {
        assert.ok(Math.abs(mean(channel(strata, c)) - 127.5) < .6, `strata channel ${c}`);
        assert.ok(seamRatio(strata, ...ROCK_STRATA_SIZE, c) < 2, `strata seam ${c}`);
    }
    // Open fractures stay sparse, so the rock never reads as a net of cells.
    const open = channel(detail, 3).filter(v => v > 128).length / ROCK_DETAIL_SIZE ** 2;
    assert.ok(open > .01 && open < .12, `open fractures cover ${open}`);
});

test('every terrain shares two small mipmapped maps and compiles them into the real shader', () => {
    const material = createAsteroidTerrain(true).children[0].material;
    assert.strictEqual(createAsteroidTerrain(true).children[0].material.rockDetailMap, material.rockDetailMap);
    const maps = Object.values(material).filter(value => value?.isTexture);
    assert.deepEqual(new Set(maps), new Set(Object.values(rockSurfaceMaps())), 'warmup finds both maps on the material');
    assert.ok(maps.every(map => map.generateMipmaps && map.minFilter === THREE.LinearMipmapLinearFilter));
    assert.ok(maps.reduce((sum, map) => sum + map.image.data.length, 0) <= 384 * 1024);
    assert.equal(material.roughness, 1);

    const shader = {uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    assert.strictEqual(shader.uniforms.rockDetailMap.value, material.rockDetailMap);
    assert.strictEqual(shader.uniforms.rockStrataMap.value, material.rockStrataMap);
    assert.match(shader.vertexShader, /vRockPosition=position;/);
    assert.match(shader.fragmentShader, /material\.roughness = 1\.0;/);
    assert.match(shader.fragmentShader, /diffuseColor\.rgb\*=\(1\.08\+\(rockDetail\.x/);
    assert.match(shader.fragmentShader, /normal=normalize\(\(viewMatrix\*vec4\(rockNormal,0\.0\)\)\.xyz\);/);
    assert.equal(shader.fragmentShader.match(/textureGrad\(|texture2D\(rock/g).length, 4, 'four map reads at most');
    assert.doesNotMatch(shader.fragmentShader, /rockHash|43758/);
});

test('regional rocks apply the instance tint once and reuse the resident terrain maps', () => {
    const material = createRockMaterial({metalness: .2, fog: false});
    assert.equal(material.color.getHex(), 0xffffff);
    assert.equal(material.vertexColors, false);
    assert.equal(material.map, null);
    assert.equal(material.bumpMap, null);
    assert.strictEqual(material.rockDetailMap, rockSurfaceMaps().detail);
    assert.strictEqual(material.rockStrataMap, rockSurfaceMaps().strata);
    const shader = {uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /USE_INSTANCING[^#]*vRockPosition=\(instanceMatrix/);
    assert.match(shader.fragmentShader, /#include <color_fragment>/);
});
