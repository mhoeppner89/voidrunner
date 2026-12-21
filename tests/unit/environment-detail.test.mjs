import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {lightWorld,WorldSurface, StationSurfaceDetail} from '../../src/game/environmentDetail.js';

test('Apple world surfaces retain authored relief and stream variable roughness with hysteresis', async () => {
    for (const [id, scale, variable] of [['azure',1,true], ['meridian-prime',1,true], ['blackglass',2.5,false], ['boreal',2,false], ['vesper',1,false]]) {
        const material = new THREE.MeshStandardMaterial(), fallback = material.map;
        const surface = new WorldSurface(material, id, {isIOS:true});
        const loads = [];
        surface.loadMap = async kind => {
            loads.push(kind);
            const texture = new THREE.Texture();
            surface.maps.set(kind, texture);
            return texture;
        };
        await surface.activate();
        assert.equal(material.bumpScale, scale);
        assert.equal(material.metalness, 0);
        assert.equal(material.bumpMap, surface.maps.get('height'));
        assert.equal(material.roughness, variable ? 1 : 239 / 255);
        surface.approach(100);
        assert.deepEqual(loads, variable ? ['color','height','orbit'] : ['color','height']);
        surface.approach(150);
        await surface.closeLoad;
        assert.equal(material.roughnessMap, variable ? surface.maps.get('roughness') : null);
        surface.approach(100);
        if (variable) assert.equal(material.roughnessMap, surface.maps.get('roughness'));
        surface.approach(60);
        assert.equal(material.roughnessMap, variable ? surface.maps.get('orbit') : null);
        surface.release();
        assert.equal(surface.maps.size, 0);
        assert.equal(material.map, fallback);
    }
});

test('parked detail uses the final berth transform and shares neutral ORM across material clones', () => {
    const model = new THREE.Group(), material = new THREE.MeshStandardMaterial();
    material.userData.stationDetail = {roughnessMap: {file:'rough.webp', wrapS:1000, wrapT:1000}};
    for (const paint of [material, material.clone()]) model.add(new THREE.Mesh(new THREE.BoxGeometry(), paint));
    model.position.set(1,2,3);
    const detail = new StationSurfaceDetail();
    assert.equal(detail.collect(model,new THREE.Vector3(10,20,30)),1);
    const [entry] = detail.entries.values();
    assert.deepEqual(entry.box.getCenter(new THREE.Vector3()).toArray(), [11,22,33]);
    assert.equal(entry.slots.size, 2);
    for (const mesh of model.children) {
        assert.equal(mesh.material.roughnessMap, entry.neutral);
        assert.equal(mesh.material.metalnessMap, entry.neutral);
    }
    detail.dispose();
});

test('leaving a world cancels queued uploads even if the pilot returns before they run', async t => {
    const loader = THREE.TextureLoader.prototype, load = loader.loadAsync, created = [], jobs = [];
    loader.loadAsync = async () => {
        const texture = new THREE.Texture();
        created.push(texture);
        return texture;
    };
    t.after(() => { loader.loadAsync = load; });
    const owner = {isIOS:true, renderer:{capabilities:{getMaxAnisotropy:() => 4}, initTexture() {}},
        textureUploads:{enqueue: (upload, cancel) => new Promise(resolve => jobs.push(() => {
            if (!cancel()) upload();
            resolve(!cancel());
        }))}};
    const surface = new WorldSurface(new THREE.MeshStandardMaterial(), 'azure', owner);
    const first = surface.activate();
    await Promise.resolve();
    surface.release();
    const second = surface.activate();
    await Promise.resolve();
    assert.equal(jobs.length, 6);
    for (const job of jobs) job();
    await Promise.all([first, second]);
    assert.equal(surface.material.map, created[3]);
    assert.equal(surface.maps.size, 3);
    surface.approach(200);
    await Promise.resolve();
    surface.release();
    jobs.at(-1)();
    await surface.closeLoad;
    assert.equal(surface.material.roughnessMap, null);
    assert.equal(surface.maps.size, 0);
});

test('settled worlds share one filtered light map and barren surfaces need no extra sampler',()=>{
    const owner={};
    function prepare(id){
        const material=new THREE.MeshStandardMaterial();
        lightWorld(material,id,[0,3,-4],owner);
        const shader={...THREE.ShaderLib.standard,uniforms:{}};
        material.onBeforeCompile(shader);
        assert.ok(shader.uniforms.worldSun.value.distanceTo(new THREE.Vector3(0,.6,-.8))<1e-8);
        assert.match(shader.vertexShader,/vAltitude=dot/);
        assert.match(shader.fragmentShader,/float daylight=/);
        material.dispose();
        return shader.uniforms;
    }
    assert.equal(prepare('boreal').towns,undefined);
    assert.equal(owner.settlements,undefined);
    const azure=prepare('azure');
    for(const id of ['vesper','meridian-prime']){
        const other=prepare(id);
        assert.equal(other.towns.value,azure.towns.value);
        assert.notEqual(other.townProfile.value.x,azure.townProfile.value.x);
    }
    assert.equal(owner.settlements.format,THREE.RedFormat);
    assert.equal(owner.settlements.generateMipmaps,true);
    owner.settlements.dispose();
});
