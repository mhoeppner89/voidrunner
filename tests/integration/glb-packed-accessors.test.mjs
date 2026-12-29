import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
    return next(specifier === 'three' ? new URL('../../vendor/three.module.min.js', import.meta.url).href : specifier, context);
} });
const { buildGlbScene } = await import('../../src/game/glbLoader.js');
const THREE = await import('../../vendor/three.module.min.js');

function fixture({ stride = 12, offset = 4, indexType = 5123, texture, clearcoat, occlusion, colors, contact, overlay, pack } = {}) {
    const bin = new Uint8Array(128), view = new DataView(bin.buffer);
    const positions = [1.5, -2, 3, 4, 5.25, -6, 7, 8, 9];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++)
        view.setFloat32(offset + i * stride + k * 4, positions[i * 3 + k], true);
    const indexSize = indexType === 5123 ? 2 : 4;
    [2, 1, 0].forEach((value, i) => indexSize === 2 ? view.setUint16(96 + i * 2, value, true) : view.setUint32(96 + i * 4, value, true));
    const json = {
        asset: { version: '2.0' }, buffers: [{ byteLength: bin.length }],
        bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96, byteStride: stride }, { buffer: 0, byteOffset: 96, byteLength: 3 * indexSize }],
        accessors: [
            { bufferView: 0, byteOffset: offset, componentType: 5126, type: 'VEC3', count: 3 },
            { bufferView: 1, componentType: indexType, type: 'SCALAR', count: 3 },
        ],
        materials: [{ name: 'hull', pbrMetallicRoughness: { baseColorFactor: [.3, .5, .7, 1], roughnessFactor: .62, metallicFactor: .4 } }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
        nodes: [{ mesh: 0, translation: [10, 20, 30] }], scenes: [{ nodes: [0] }], scene: 0,
    };
    if (overlay) json.materials[0].extras = {voidSurfaceOverlay:true};
    if (colors) {
        bin.set([255,128,0,64,192,255,255,255,255],112);
        json.bufferViews.push({buffer:0,byteOffset:112,byteLength:9});
        json.accessors.push({bufferView:2,componentType:5121,normalized:true,count:3,type:'VEC3'});
        json.meshes[0].primitives[0].attributes.COLOR_0=2;
    }
    if (clearcoat !== undefined) {
        json.extensionsUsed = ['KHR_materials_clearcoat'];
        json.materials[0].extensions = { KHR_materials_clearcoat: clearcoat };
    }
    if (texture) {
        json.bufferViews.push({ buffer: 0, byteOffset: 112, byteLength: 16 });
        json.images = [{ bufferView: 2, mimeType: 'image/png' }];
        if (texture.digest) json.images[0].extras = {imageDigest:texture.digest};
        json.textures = [{ source: 0 }];
        if (texture.sampler !== undefined) {
            json.samplers = [texture.sampler];
            json.textures[0].sampler = 0;
        }
        json.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 };
        if (occlusion) json.materials[0].occlusionTexture = { index: 0, ...occlusion };
    }
    if (contact) {
        bin.set([3, 0, 0, 0, 0xf0, 8], 122);
        json.asset.extras = {contactShadows: json.bufferViews.length};
        json.bufferViews.push({buffer: 0, byteOffset: 122, byteLength: 6});
    }
    pack?.(json, bin);
    const text = Buffer.from(JSON.stringify(json)), jsonLength = Math.ceil(text.length / 4) * 4;
    const file = Buffer.alloc(12 + 8 + jsonLength + 8 + bin.length);
    file.writeUInt32LE(0x46546c67, 0); file.writeUInt32LE(2, 4); file.writeUInt32LE(file.length, 8);
    file.writeUInt32LE(jsonLength, 12); file.write('JSON', 16); file.fill(0x20, 20, 20 + jsonLength); text.copy(file, 20);
    file.writeUInt32LE(bin.length, 20 + jsonLength); file.write('BIN\0', 24 + jsonLength); Buffer.from(bin).copy(file, 28 + jsonLength);
    return { buffer: file.buffer.slice(file.byteOffset, file.byteOffset + file.length), positions };
}

for (const [name, clearcoat, expected] of [
    ['original glass coating', { clearcoatFactor: .65, clearcoatRoughnessFactor: .08 }, [.65, .08]],
    ['default coating factors', {}, [0, 0]],
    ['uncoated hull', undefined, null],
]) test(`GLB canopy material: ${name}`, async () => {
    const root = await buildGlbScene(fixture({ clearcoat }).buffer);
    const mesh = root.children[0].children[0], material = mesh.material;
    if (expected) {
        assert.equal(material.isMeshPhysicalMaterial, true);
        assert.deepEqual([material.clearcoat, material.clearcoatRoughness], expected);
    } else {
        assert.equal(material.isMeshStandardMaterial, true);
        assert.equal(material.isMeshPhysicalMaterial, undefined);
    }
    assert.equal(material.roughness, .62);
    assert.equal(material.metalness, .4);
    assert.equal(material.side, THREE.FrontSide);
    mesh.geometry.dispose(); material.dispose();
});

// glTF sampler schema: omitted wrapS/wrapT each default to 10497 (REPEAT).
// https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/schema/sampler.schema.json
for (const [name, texture, expected] of [
    ['absent sampler', {}, [THREE.RepeatWrapping, THREE.RepeatWrapping]],
    ['omitted wrap fields', { sampler: {} }, [THREE.RepeatWrapping, THREE.RepeatWrapping]],
    ['one explicit clamp axis', { sampler: { wrapS: 33071 } }, [THREE.ClampToEdgeWrapping, THREE.RepeatWrapping]],
    ['explicit mirrored repeat and clamp', { sampler: { wrapS: 33648, wrapT: 33071 } }, [THREE.MirroredRepeatWrapping, THREE.ClampToEdgeWrapping]],
]) test(`GLB texture sampler: ${name}`, async () => {
    const previous = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async () => ({ width: 2, height: 2, close() {} });
    try {
        const root = await buildGlbScene(fixture({ texture }).buffer);
        const mesh = root.children[0].children[0], map = mesh.material.map;
        assert.deepEqual([map.wrapS, map.wrapT], expected);
        map.dispose(); mesh.geometry.dispose(); mesh.material.dispose();
    } finally { globalThis.createImageBitmap = previous; }
});
test('a decoded meshopt buffer belongs to only one primitive even when both read the entire view', async () => {
    const {MeshoptEncoder} = await import('meshoptimizer');
    await MeshoptEncoder.ready;
    const {buffer, positions} = fixture({offset:0, pack(json, bin) {
        const bytes = MeshoptEncoder.encodeGltfBuffer(bin.slice(0,36), 3, 12, 'ATTRIBUTES');
        assert.ok(bytes.length <= 96);
        bin.set(bytes);
        json.extensionsRequired = ['EXT_meshopt_compression'];
        json.bufferViews[0].byteLength = 36;
        json.bufferViews[0].extensions = {EXT_meshopt_compression:{
            buffer:0, byteOffset:0, byteLength:bytes.length, count:3, byteStride:12, mode:'ATTRIBUTES',
        }};
        json.meshes[0].primitives.push(json.meshes[0].primitives[0]);
    }});
    const root = await buildGlbScene(buffer);
    const [first, second] = root.children[0].children;
    const data = first.geometry.attributes.position.array;
    assert.deepEqual([...data], positions);
    assert.equal(data.buffer.byteLength, data.byteLength);
    data.fill(0);
    assert.deepEqual([...second.geometry.attributes.position.array], positions);
    first.geometry.dispose(); second.geometry.dispose(); first.material.dispose();
});

for (const stride of [12, 20]) for (const offset of [0, 4, 1]) for (const indexType of [5123, 5125]) {
    test(`GLB keeps packed/strided geometry exact (stride=${stride}, offset=${offset}, indices=${indexType})`, async () => {
        const { buffer, positions } = fixture({ stride, offset, indexType });
        const input = new Uint8Array(buffer).slice();
        const root = await buildGlbScene(buffer), node = root.children[0], mesh = node.children[0];
        assert.deepEqual(Array.from(mesh.geometry.attributes.position.array), positions);
        assert.deepEqual(Array.from(mesh.geometry.index.array), [2, 1, 0]);
        assert.equal(mesh.geometry.index.array.constructor, indexType === 5123 ? Uint16Array : Uint32Array);
        assert.equal(node.matrixAutoUpdate, false);
        root.updateMatrixWorld(true);
        assert.deepEqual(node.matrixWorld.elements.slice(12, 15), [10, 20, 30]);
        assert.equal(mesh.material.roughness, .62); assert.equal(mesh.material.metalness, .4);
        mesh.geometry.attributes.position.array[0] = 999;
        assert.deepEqual(new Uint8Array(buffer), input, 'geometry must not retain a mutable view into the GLB');
        mesh.geometry.dispose(); mesh.material.dispose();
    });
}

for (const [name, occlusion, strength] of [['default', {}, 1], ['authored strength', {strength:.7}, .7]]) test(`GLB occlusion: ${name} preserves linear AO and shared sRGB color`, async()=>{
 const previous=globalThis.createImageBitmap;globalThis.createImageBitmap=async()=>({width:2,height:2,close(){}});
 try {const root=await buildGlbScene(fixture({texture:{},occlusion}).buffer),material=root.children[0].children[0].material;
 assert.ok(material.aoMap);assert.equal(material.aoMapIntensity,strength);assert.equal(material.aoMap.colorSpace,THREE.NoColorSpace);assert.equal(material.aoMap.channel,0);assert.equal(material.map.colorSpace,THREE.SRGBColorSpace);assert.equal(material.aoMap.image,material.map.image);assert.notEqual(material.aoMap,material.map);
 material.aoMap.dispose();material.map.dispose();material.dispose();root.children[0].children[0].geometry.dispose();
 }finally{globalThis.createImageBitmap=previous;}
});

test('a wreck batch decodes identical images once and retains independent texture state', async () => {
    const previous = globalThis.createImageBitmap;
    let decodes = 0;
    globalThis.createImageBitmap = async () => ({width: 2, height: 2, id: ++decodes});
    try {
        const buffer = fixture({texture: {}, occlusion: {}}).buffer;
        const batch = new Map();
        const pair = await Promise.all([buildGlbScene(buffer, batch), buildGlbScene(buffer, batch)]);
        const [first, second] = pair.map(root => root.children[0].children[0].material);
        assert.equal(decodes, 1);
        assert.notEqual(first.map, second.map);
        assert.equal(first.map.source, second.map.source);
        assert.equal(second.map.colorSpace, THREE.SRGBColorSpace);
        assert.equal(second.aoMap.colorSpace, THREE.NoColorSpace);
        first.map.wrapS = THREE.ClampToEdgeWrapping;
        first.map.dispose();
        assert.equal(second.map.wrapS, THREE.RepeatWrapping);
        const distinct = buffer.slice(0);
        new Uint8Array(distinct)[distinct.byteLength - 1] = 1;
        const other = await buildGlbScene(distinct, batch);
        assert.notEqual(other.children[0].children[0].material.map.source, second.map.source, 'equal byte lengths can belong to different images');
        const fresh = await buildGlbScene(buffer, new Map());
        assert.notEqual(fresh.children[0].children[0].material.map.source, second.map.source, 'a later session owns its own image batch');
        assert.equal(decodes, 3);
    } finally { globalThis.createImageBitmap = previous; }
});

test('Apple restores shared model pixels from compressed bytes after a GPU reset', async t => {
    class Bitmap {}
    class RecoveryImage {}
    const page = new EventTarget();
    const globals = {document:page, navigator:{platform:'iPhone'}, ImageBitmap:Bitmap, Image:RecoveryImage,
        createImageBitmap:async () => new Bitmap()};
    for (const [key, value] of Object.entries(globals)) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, {configurable:true, value});
        t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
    }
    const root = await buildGlbScene(fixture({texture:{}, occlusion:{}}).buffer);
    const {map, aoMap} = root.children[0].children[0].material;
    assert.ok(map.image instanceof Bitmap);
    for (let loss = 0; loss < 2; loss++) {
        const previous = map.image;
        page.dispatchEvent(new Event('webglcontextlost'));
        assert.notEqual(map.image, previous);
        assert.equal(aoMap.image, map.image);
        assert.ok(map.image instanceof RecoveryImage);
        const response = await fetch(map.image.src);
        assert.ok((await response.arrayBuffer()).byteLength > 0);
        map.image.onload();
    }
});

test('a failed image decode can be retried in its original batch', async () => {
    const previous = globalThis.createImageBitmap;
    const buffer = fixture({texture: {}}).buffer, batch = new Map();
    try {
        globalThis.createImageBitmap = async () => { throw new Error('decode failed'); };
        await assert.rejects(buildGlbScene(buffer, batch));
        globalThis.createImageBitmap = async () => ({width: 2, height: 2});
        const root = await buildGlbScene(buffer, batch);
        assert.equal(root.children[0].children[0].material.map.image.width, 2);
    } finally { globalThis.createImageBitmap = previous; }
});

test('GLB contact shading decodes normalized byte colours without changing hull paint',async()=>{
 const root=await buildGlbScene(fixture({colors:true,overlay:true}).buffer),mesh=root.children[0].children[0],color=mesh.geometry.attributes.color;
 assert.equal(mesh.material.vertexColors,true);assert.equal(color.array.constructor,Uint8Array);assert.equal(color.normalized,true);assert.ok(Math.abs(color.getY(0)-128/255)<1e-8);assert.equal(color.getZ(0),0);assert.equal(color.getX(2),1);
 assert.ok(mesh.material.polygonOffset);assert.equal(mesh.material.polygonOffsetUnits,-2);assert.equal(mesh.material.depthWrite,true);
 mesh.geometry.dispose();mesh.material.dispose();
});

test('Apple station loader binds the resident ORM channels and skips detail-only bitmaps', async t => {
    const previous = globalThis.createImageBitmap;
    let decodes = 0;
    globalThis.createImageBitmap = async () => ({ width: 2, height: 2, id: ++decodes });
    t.after(() => { globalThis.createImageBitmap = previous; });
    const { readFile } = await import('node:fs/promises');
    // The refitted ships carry colour and emission. Jackal retains a packed ORM map.
    for (const [hull, expected, keepsAO] of [['torsas', 2, false], ['lancer', 2, false], ['jackal', 3, true]]) {
        const file = await readFile(new URL(`../../assets/models/ships/${hull}.glb`, import.meta.url));
        decodes = 0;
        const scene = await buildGlbScene(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
            undefined, { omitDetailMaps: true });
        assert.equal(decodes, expected, hull);
        const materials = new Set();
        scene.traverse(node => { if (node.isMesh) materials.add(node.material); });
        assert.ok([...materials].some(material => material.map?.image));
        assert.equal([...materials].some(material => material.aoMap?.image), keepsAO);
        for (const material of materials) {
            assert.equal(material.normalMap, null);
            // Separate glTF samplers may reference the same decoded image.
            assert.equal(material.roughnessMap?.source, material.aoMap?.source);
            assert.equal(material.metalnessMap, material.roughnessMap);
        }
    }
});

test('concurrent models reuse live immutable pixels while owning independent texture settings',async t=>{
    let decodes=0;
    const original=globalThis.createImageBitmap;
    t.after(()=>{if(original)globalThis.createImageBitmap=original;else delete globalThis.createImageBitmap;});
    globalThis.createImageBitmap=async()=>{decodes++;return {width:2,height:2};};
    const load=async()=>{const root=await buildGlbScene(fixture({texture:{}}).buffer,undefined,{reuseImages:true});return root.children[0].children[0].material.map;};
    const [first,second]=await Promise.all([load(),load()]);
    assert.equal(decodes,1);
    assert.notEqual(first,second);
    assert.equal(first.source,second.source);
    first.anisotropy=1;
    assert.equal(second.anisotropy,8);
    first.dispose();assert.equal((await load()).source,second.source);
});

test('packed atlas keys reuse the live decode without another device-side digest',async t=>{
    const image=globalThis.createImageBitmap;
    t.after(()=>{if(image)globalThis.createImageBitmap=image;else delete globalThis.createImageBitmap;});
    let decodes=0;
    globalThis.createImageBitmap=async()=>{decodes++;return {width:2,height:2};};
    const digest=t.mock.method(crypto.subtle,'digest');
    const buffer=fixture({texture:{digest:'7'.repeat(64)}}).buffer;
    const load=()=>buildGlbScene(buffer,undefined,{reuseImages:true});
    const [a,b]=await Promise.all([load(),load()]);
    assert.equal(digest.mock.callCount(),0);
    assert.equal(decodes,1);
    assert.equal(a.children[0].children[0].material.map.source,b.children[0].children[0].material.map.source);
});

for (const colors of [false, true]) test('packed shadows respect vertex order and paint, existing colour = '+colors, async () => {
    const root = await buildGlbScene(fixture({colors, contact: true}).buffer);
    const mesh = root.children[0].children[0], attr = mesh.geometry.attributes.color;
    assert.equal(mesh.material.vertexColors, true);
    assert.deepEqual(Array.from(attr.array), colors
        ? [255, 128, 0, 33, 99, 132, 189, 189, 189]
        : [255, 255, 255, 132, 132, 132, 189, 189, 189]);
    mesh.geometry.dispose();
    mesh.material.dispose();
});
