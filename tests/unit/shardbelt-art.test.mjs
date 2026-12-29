import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three.module.min.js';
import {
    createAsteroidTerrain,
    activateAsteroidTerrain,
    getAsteroidTerrain,
} from '../../src/game/asteroidTerrain.js';
import { createRockMaterial } from '../../src/game/asteroidMaterials.js';
import { installStationDrawRanges } from '../../src/game/stationLod.js';
import { sunPositionForSystem } from '../../src/game/data.js';
import { SHARDBELT_SHADER_KEY } from '../../src/game/shardbeltDetails.js';
import { SHARDBELT_PASSAGES, shardbeltSolidDistance } from '../../src/game/asteroidFieldLayout.js';

function closestDistanceToFragmentTriangles(fragment, point) {
    const pos = fragment.geometry.attributes.position.array;
    const idx = fragment.geometry.index.array;
    const tri = new THREE.Triangle();
    const target = new THREE.Vector3();
    const p = new THREE.Vector3(...point);
    let bestSq = Infinity;
    for (let i = 0; i < idx.length; i += 3) {
        const ia = idx[i] * 3, ib = idx[i + 1] * 3, ic = idx[i + 2] * 3;
        const dx = pos[ia] - p.x, dy = pos[ia + 1] - p.y, dz = pos[ia + 2] - p.z;
        if (dx * dx + dy * dy + dz * dz > 140 * 140) continue;
        tri.a.set(pos[ia], pos[ia + 1], pos[ia + 2]);
        tri.b.set(pos[ib], pos[ib + 1], pos[ib + 2]);
        tri.c.set(pos[ic], pos[ic + 1], pos[ic + 2]);
        tri.closestPointToPoint(p, target);
        const dSq = target.distanceToSquared(p);
        if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
}

function minPassageDistance(point) {
    const [x, y, z] = point;
    let bestSq = Infinity;
    for (const passage of SHARDBELT_PASSAGES) {
        const pts = passage.points;
        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i];
            const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
            const lenSq = dx * dx + dy * dy + dz * dz;
            const ox = x - a[0], oy = y - a[1], oz = z - a[2];
            const t = lenSq > 0 ? Math.max(0, Math.min(1, (ox * dx + oy * dy + oz * dz) / lenSq)) : 0;
            const px = ox - t * dx, py = oy - t * dy, pz = oz - t * dz;
            bestSq = Math.min(bestSq, px * px + py * py + pz * pz);
        }
    }
    return Math.sqrt(bestSq);
}

test('Shardbelt wraps createRockMaterial with a unique shader key and layered shading', () => {
    const baseMaterial = createRockMaterial({ vertexColors: true });
    const group = createAsteroidTerrain(true);
    const warmup = group.children[0];
    const material = warmup.material;

    assert.equal(material.customProgramCacheKey(), SHARDBELT_SHADER_KEY);
    assert.notEqual(material.customProgramCacheKey(), baseMaterial.customProgramCacheKey());
    assert.ok(warmup.geometry.attributes.aLampGlow, 'deferred warmup declares aLampGlow');

    const shader = {
        uniforms: {},
        vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    material.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /attribute float aLampGlow;/);
    assert.match(shader.vertexShader, /vLampGlow=aLampGlow;/);
    assert.match(shader.fragmentShader, /shardOreSeam/);
    assert.match(shader.fragmentShader, /shardQuartz/);
    assert.match(shader.fragmentShader, /shardWarmRim/);
    assert.match(shader.fragmentShader, /shardCoolRim/);
    assert.match(shader.fragmentShader, /shardTunnelMist/);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance\+=vec3/);
    assert.equal(shader.fragmentShader.match(/textureGrad\(|texture2D\(rock/g).length, 4);
    assert.doesNotMatch(shader.fragmentShader, /rockHash|43758/);
});

test('activated terrain preserves ten shadow-casting direct fragment children and non-intrusive marker meshes', () => {
    const group = createAsteroidTerrain(true);
    activateAsteroidTerrain(group);

    assert.equal(group.userData.terrainWarmup, undefined);
    assert.equal(group.children.length, 10);
    assert.ok(group.children.every(m => m.castShadow && m.receiveShadow));
    assert.ok(group.children.every(m => m.geometry.attributes.position.count > 0));
    assert.ok(group.children.every(m => m.geometry.attributes.aLampGlow.count === m.geometry.attributes.position.count));

    const names = [];
    let lights = 0;
    group.traverse(obj => {
        if (obj.isLight) lights++;
        if (obj.name?.startsWith('shardbelt-survey-')) {
            names.push(obj.name);
            assert.equal(obj.castShadow, false);
            assert.equal(obj.receiveShadow, false);
            assert.notEqual(obj.parent, group, 'markers must not alter direct terrain child count');
            const hits = [];
            obj.raycast(new THREE.Raycaster(), hits);
            assert.equal(hits.length, 0, `${obj.name} must not participate in picking raycasts`);
        }
    });
    assert.equal(lights, 0, 'no realtime lights allowed');
    assert.deepEqual(names.sort(), [
        'shardbelt-survey-anchors',
        'shardbelt-survey-coronas',
        'shardbelt-survey-lenses',
    ]);
});

test('anchored survey markers sit on real solid bore walls with zero floating lamps and unchanged collision', () => {
    const terrain = getAsteroidTerrain();
    assert.equal(terrain.fragments.length, 10);
    assert.equal(terrain.triangles, 134540);
    assert.equal(terrain.obstacles.length, 2246);

    const { markers } = terrain;
    assert.ok(markers.length >= 10 && markers.length <= 24, `expected sparse markers, got ${markers.length}`);
    const passagesCovered = new Set(markers.map(m => m.passageId));
    assert.deepEqual([...passagesCovered].sort(), ['chimney', 'crosscut', 'heart']);

    const byId = new Map(terrain.fragments.map(f => [f.id, f]));
    for (let i = 0; i < markers.length; i++) {
        const m = markers[i];
        const fragment = byId.get(m.fragmentId);
        assert.ok(fragment, `marker ${i} references valid fragment`);
        const surfaceDist = closestDistanceToFragmentTriangles(fragment, m.position);
        assert.ok(surfaceDist < 0.05, `marker ${i} floats ${surfaceDist.toFixed(3)} units from terrain surface`);

        const [x, y, z] = m.position;
        const [nx, ny, nz] = m.normal;
        assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-4);
        assert.ok(shardbeltSolidDistance(x - nx * 10, y - ny * 10, z - nz * 10) < -2, `marker ${i} lacks solid backing`);
        assert.ok(shardbeltSolidDistance(x + nx * 14, y + ny * 14, z + nz * 14) > 4, `marker ${i} faces into rock`);
        assert.ok(minPassageDistance([x + nx * 4, y + ny * 4, z + nz * 4]) >= 84, `marker ${i} intrudes into flight core`);

        for (let j = i + 1; j < markers.length; j++) {
            const other = markers[j];
            const spacing = Math.hypot(
                m.position[0] - other.position[0],
                m.position[1] - other.position[1],
                m.position[2] - other.position[2],
            );
            assert.ok(spacing >= 115, `markers ${i} and ${j} too close (${spacing.toFixed(1)})`);
        }
    }

    let warmSeamVerts = 0;
    let coolStoneVerts = 0;
    let litVerts = 0;
    for (const fragment of terrain.fragments) {
        const col = fragment.geometry.attributes.color.array;
        const glow = fragment.geometry.attributes.aLampGlow;
        for (let i = 0; i < glow.count; i++) {
            const intensity = glow.getX(i);
            assert.ok(Number.isFinite(intensity) && intensity >= 0 && intensity <= 1);
            if (intensity > 0.05) litVerts++;
            const r = col[i * 3], b = col[i * 3 + 2];
            if (r - b > 0.08) warmSeamVerts++;
            else if (b >= r) coolStoneVerts++;
        }
    }
    assert.ok(litVerts > 200, `expected baked wall glow around markers, got ${litVerts} lit vertices`);
    assert.ok(warmSeamVerts > 1000 && coolStoneVerts > 1000, `expected contrasting warm mineral seams (${warmSeamVerts}) and cool stone (${coolStoneVerts})`);
});

test('Shardbelt culls only rear triangles, one fragment per view, and keeps the full inspection mesh', () => {
    const group=createAsteroidTerrain(), camera=new THREE.PerspectiveCamera(), shadow=new THREE.OrthographicCamera();
    const {fragments,triangles}=getAsteroidTerrain();
    const tri=new THREE.Triangle(), normal=new THREE.Vector3(), eye=new THREE.Vector3();
    const renderer={info:{render:{frame:0}},renderBufferDirect(view,scene,g) {
        const {start,count}=g.drawRange;
        assert.ok(start+count<=g.index.count);
        return g.index.array.subarray(start,start+count);
    }};
    const release=installStationDrawRanges(renderer,camera);
    const draw=(m,c=camera)=>renderer.renderBufferDirect(c,null,m.geometry,m.material,m,null);
    group.updateMatrixWorld(true);
    const sun=new THREE.Vector3().fromArray(sunPositionForSystem('helios-verge')).normalize();
    const depth=new THREE.MeshDepthMaterial({side:THREE.BackSide});
    const cast=m=>renderer.renderBufferDirect(shadow,null,m.geometry,depth,m,null);
    shadow.position.copy(group.position).addScaledVector(sun,6500);
    shadow.lookAt(group.position);shadow.updateMatrixWorld();
    for(const [j,m] of group.children.entries()){
        const src=fragments[j].geometry.index.array, indices=cast(m);
        assert.ok(indices.length<src.length*.65);
        let kept=0;
        for(let i=0;i<src.length;i+=3){
            if(src[i]===indices[kept]&&src[i+1]===indices[kept+1]&&src[i+2]===indices[kept+2]){
                kept+=3;continue;
            }
            tri.setFromAttributeAndIndices(m.geometry.attributes.position,src[i],src[i+1],src[i+2]);
            assert.ok(tri.getNormal(normal).dot(sun)>0,'back face missing from the solar depth pass');
        }
        assert.equal(kept,indices.length);
    }
    shadow.rotateY(.1);shadow.updateMatrixWorld();
    assert.deepEqual(cast(group.children[0]),fragments[0].geometry.index.array,'another light uses the full mesh');
    depth.dispose();
    for(const point of [[0,0,3200],[60,0,3200],[-20800,500,700],...SHARDBELT_PASSAGES.map(p=>p.points[9])]){
        eye.fromArray(point);
        camera.position.copy(eye).add(group.position);camera.updateMatrixWorld();
        for(let frame=0;frame<fragments.length;frame++){
            renderer.info.render.frame++;
            let changed=0;
            for(const m of group.children){
                const version=m.geometry.index.version;
                draw(m);
                if(m.geometry.index.version!==version)changed++;
            }
            assert.ok(changed<=1);
        }
        let removed=0;
        for(const [j,m] of group.children.entries()){
            const src=fragments[j].geometry.index.array, indices=draw(m);
            assert.deepEqual(draw(m,shadow),src);
            assert.equal(m.geometry.index.count,src.length);
            assert.equal(m.geometry.drawRange.start,0);
            let kept=0;
            for(let i=0;i<src.length;i+=3){
                if(src[i]===indices[kept]&&src[i+1]===indices[kept+1]&&src[i+2]===indices[kept+2]){
                    kept+=3;continue;
                }
                tri.setFromAttributeAndIndices(m.geometry.attributes.position,src[i],src[i+1],src[i+2]);
                tri.getNormal(normal);
                assert.ok(normal.dot(eye)<normal.dot(tri.a),'front-facing rock removed');
                removed++;
            }
            assert.equal(kept,indices.length,'order and winding are unchanged');
        }
        assert.ok(removed>triangles*.25);
    }
    release();
});
