import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {lightWorld,prepareCloudDeck,primeHomeSurfaces,preparedGround,WorldSurface, StationSurfaceDetail, castRingShadow, cloudDriftAt} from '../../src/game/environmentDetail.js';

test('Helios uses complete ground maps immediately, and shares incomplete requests with the ordinary loader',async t=>{
    const owner={renderer:{capabilities:{getMaxAnisotropy:()=>8}}};
    let deliver;
    const load=t.mock.method(THREE.TextureLoader.prototype,'loadAsync',async url=>{
        if(url.endsWith('azure-height.webp'))await new Promise(resolve=>{deliver=resolve;});
        return new THREE.Texture();
    });
    primeHomeSurfaces();
    primeHomeSurfaces();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(load.mock.callCount(),4);
    const ground=preparedGround('vesper');
    assert.ok(ground?.map && ground.bumpMap);
    assert.equal(preparedGround('azure'),undefined);
    const dispose=t.mock.method(ground.map,'dispose');
    const material=new THREE.MeshStandardMaterial(ground);
    const early=new WorldSurface(material,'vesper',owner);
    assert.equal(preparedGround('vesper'),undefined);
    await early.activate();
    assert.equal(early.ready,true);
    assert.equal(material.map,ground.map);
    assert.equal(material.bumpMap,ground.bumpMap);
    assert.equal(material.map.colorSpace,THREE.SRGBColorSpace);
    assert.equal(material.bumpMap.format,THREE.RedFormat);
    assert.equal(dispose.mock.callCount(),0,'keep the active upload');
    const fallback=new THREE.Texture(),fallbackDispose=t.mock.method(fallback,'dispose');
    const late=new WorldSurface(new THREE.MeshStandardMaterial({map:fallback}),'azure',owner);
    const pending=late.activate();
    assert.equal(late.material.map,fallback);
    deliver();
    await pending;
    assert.equal(late.material.map.name,'azure-color');
    assert.equal(late.material.bumpMap.name,'azure-height');
    assert.equal(fallbackDispose.mock.callCount(),1);
    assert.equal(load.mock.callCount(),5,'only Azure roughness was missing');
    early.release();
    late.release();
    assert.equal(dispose.mock.callCount(),1);
});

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
    owner.settlements.dispose();owner.cloudGrain.dispose();owner.miningLights.dispose();
});

test('global settlement masks resolve to distinct filtered layouts on each world',()=>{
    const owner={};
    function surface(id){
        const material=new THREE.MeshStandardMaterial();
        lightWorld(material,id,[0,3,-4],owner);
        const shader=compile(material);
        assert.equal(compile(material).uniforms.yards.value,shader.uniforms.yards.value);
        material.dispose();
        return shader.uniforms;
    }
    const azure=surface('azure'),meridian=surface('meridian-prime');
    assert.equal(owner.miningLights,undefined);
    const vesper=surface('vesper'), lights=vesper.yards.value;
    assert.equal(vesper.towns.value,azure.towns.value);
    assert.equal(surface('vesper').yards.value,lights);
    const layouts=[azure,meridian,vesper].map(s=>s.yards.value);
    for(const map of layouts){
        assert.equal(map.format,THREE.RedFormat);
        assert.equal(map.wrapS,THREE.RepeatWrapping);
        assert.equal(map.wrapT,THREE.RepeatWrapping);
        assert.ok(map.generateMipmaps);
        assert.equal(map.minFilter,THREE.LinearMipmapLinearFilter);
        const {data}=map.image;
        assert.ok(data.byteLength<=256*1024);
        assert.ok(data.some(value=>value>200));
        assert.ok(data.includes(0));
    }
    const coverage=layouts.map(map=>map.image.data.reduce((n,value)=>n+(value>32),0));
    assert.ok(coverage[1]>coverage[0]*1.5,'metro districts are denser than farms');
    assert.equal(new Set(coverage).size,3);
    azure.yards.value.dispose();meridian.yards.value.dispose();
    lights.dispose();owner.settlements.dispose();owner.cloudGrain.dispose();
});

test('prelit relief replaces height derivatives only after the authored map arrives',()=>{
    const owner={};
    for(const id of ['azure','meridian-prime','vesper']) {
        const material=new THREE.MeshStandardMaterial({bumpMap:new THREE.Texture()});
        lightWorld(material,id,[0,3,-4],owner);
        const fallback=material.customProgramCacheKey();
        assert.match(compile(material).fragmentShader,/#include <normal_fragment_maps>/);
        material.bumpMap.name=id+'-height';
        assert.notEqual(material.customProgramCacheKey(),fallback);
        const lit=compile(material);
        assert.match(lit.fragmentShader,/texture2D\(bumpMap,vMapUv\)/);
        assert.doesNotMatch(lit.fragmentShader,/#include <normal_fragment_maps>/);
        assert.match(lit.fragmentShader,/grazing\*grazing/);
        material.bumpMap.dispose();material.dispose();
    }
    owner.settlements.dispose();owner.cloudGrain.dispose();owner.miningLights.dispose();
});

function compile(material) {
    const shader={...THREE.ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    return shader;
}

test('ocean worlds layer cirrus over their shared weather mask and Azure reads its own ring shadow',()=>{
    const owner={}, sun=[-360000,144000,800000];
    const worlds=['azure','meridian-prime','vesper'].map(id=>{
        const material=new THREE.MeshStandardMaterial();
        lightWorld(material,id,sun,owner);
        return material;
    });
    const uniform=value=>({value});
    const ring={material:{uniforms:{uRingMap:uniform(new THREE.Texture()),uRingNormal:uniform(new THREE.Vector3(0,-.935,.355)),
        uInnerRadius:uniform(130),uOuterRadius:uniform(274),uPlanetRadius:uniform(100)}}};
    castRingShadow(worlds[0],ring);
    const [azure,meridian,vesper]=worlds.map(compile);
    assert.equal(azure.uniforms.ringMap,ring.material.uniforms.uRingMap);
    assert.equal(azure.uniforms.ringNormal,ring.material.uniforms.uRingNormal);
    assert.ok(Math.abs(azure.uniforms.ringSpan.value.x-1.3)<1e-12);
    assert.ok(Math.abs(1/azure.uniforms.ringSpan.value.y-1.44)<1e-12);
    assert.equal(meridian.uniforms.ringMap,undefined);
    assert.equal(azure.uniforms.cloudDrift,meridian.uniforms.cloudDrift);
    assert.equal(azure.uniforms.cloudGrain.value,meridian.uniforms.cloudGrain.value);
    assert.notDeepEqual(azure.uniforms.weather.value,meridian.uniforms.weather.value);
    // Vesper uses the slope channels of the same tile, with no weather mask.
    assert.equal(vesper.uniforms.cloudGrain.value,azure.uniforms.cloudGrain.value);
    assert.match(azure.vertexShader,/vViewSlip=scale/);
    assert.match(azure.fragmentShader,/skyUv\+vViewSlip/);
    assert.match(azure.fragmentShader,/skyUv\+vCloudSlip/);
    assert.equal(vesper.uniforms.clouds,undefined);
    assert.doesNotMatch(vesper.fragmentShader,/cloudDrift|ringMap/);
    assert.equal(new Set(worlds.map(m=>m.customProgramCacheKey())).size,3);
    // Every chunk the weather hooks into must still exist in this Three build.
    assert.match(azure.fragmentShader,/roughnessFactor=mix/);
    assert.match(azure.fragmentShader,/outgoingLight=mix\(outgoingLight,cloudLit,cloudCover\)/);
    assert.match(azure.vertexShader,/vStormPoint=stormFrame\*normal/);
    assert.match(azure.fragmentShader,/highUv\+vCloudSlip/);
    assert.notEqual(azure.uniforms.wind.value.x,meridian.uniforms.wind.value.x);
    assert.equal(azure.uniforms.stormFlash,owner.stormFlash);
    assert.equal(meridian.uniforms.stormFlash,undefined);
    assert.match(azure.fragmentShader,/directDiffuse\+reflectedLight/);
    assert.match(azure.vertexShader,/vRingHit=/);
    assert.equal(cloudDriftAt(0),0);
    assert.ok(cloudDriftAt(1e6)>=0 && cloudDriftAt(1e6)<1);
    owner.cloudGrain.dispose();owner.settlements.dispose();owner.miningLights.dispose();
});

test('the cloud mask arrives with the ground, clears on release and may fail alone',async t=>{
    const warn=console.warn;console.warn=()=>{};
    t.after(()=>{console.warn=warn;});
    for(const broken of [false,true]){
        const material=new THREE.MeshStandardMaterial();
        lightWorld(material,'azure',[0,0,1],{});
        const surface=new WorldSurface(material,'azure',{});
        surface.loadMap=async kind=>{
            if(kind==='clouds'&&broken)throw Error('offline');
            const texture=new THREE.Texture();
            surface.maps.set(kind,texture);
            return texture;
        };
        assert.equal(material.cloudMap.value,null);
        await surface.activate();
        assert.equal(surface.ready,true);
        assert.equal(material.map,surface.maps.get('color'));
        assert.equal(material.cloudMap.value,broken?null:surface.maps.get('clouds'));
        surface.release();
        assert.equal(material.cloudMap.value,null);
    }
});

test('the renderer uploads one cloud deck for both streamed and charted worlds',async t=>{
    const deck=new THREE.Texture(),owner={renderer:{capabilities:{getMaxAnisotropy:()=>2}}};
    const load=t.mock.method(THREE.TextureLoader.prototype,'loadAsync',async()=>deck);
    const dispose=t.mock.method(deck,'dispose');
    const material=new THREE.MeshStandardMaterial();
    const surface=new WorldSurface(material,'azure',owner);
    const chart=prepareCloudDeck(owner,'vireo:vireo');
    await surface.loadMap('clouds',()=>false);
    assert.equal(load.mock.callCount(),1);
    assert.equal(await chart,deck);
    assert.equal(surface.maps.get('clouds'),deck);
    assert.equal(deck.format,THREE.RedFormat);
    surface.release();
    assert.equal(dispose.mock.callCount(),0);
    assert.equal(owner.cloudDeck.value,deck);
    assert.equal(prepareCloudDeck(owner,'vesper'),undefined);
    deck.dispose();material.dispose();
});
