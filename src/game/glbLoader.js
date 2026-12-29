import {isAppleTouchDevice} from './renderWork.js';
import {fetchModelBytes} from './modelDelivery.js';
import {expandVertexTable} from './vertexTable.js';
import * as THREE from 'three';

// Minimal GLB loader for the static ship hulls in assets/models/. It supports
// the node, mesh, transform, embedded-texture, and PBR material features used
// by both the original player ships and the adapted Concord capital hulls.
// No animations, skins or morphs are shipped, so the full
// GLTFLoader addon would be dead weight. Geometry construction is deliberately
// synchronous after the embedded textures finish decoding.
const COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPONENT_ARRAY = {5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const TYPE_COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

// A single worker owns bitmap decoding across station, concourse and hull
// loads. Browsers without transferable ImageBitmaps use the same GL settings.
let imageWorker, workerUnavailable = false, imageRequest = 0;
const waitingImages = new Map();
function workerBitmap(blob, flipY) {
    if (workerUnavailable || typeof Worker === 'undefined') return;
    if (!imageWorker) {
        try {
            imageWorker = new Worker(new URL('./modelImageWorker.js', import.meta.url));
            imageWorker.onmessage = ({data:{id,image}}) => {
                waitingImages.get(id)?.(image);
                waitingImages.delete(id);
            };
            imageWorker.onerror = () => {
                workerUnavailable = true;
                imageWorker.terminate();
                imageWorker = undefined;
                for (const resolve of waitingImages.values()) resolve();
                waitingImages.clear();
            };
        } catch { workerUnavailable = true; return; }
    }
    const id = ++imageRequest;
    return new Promise(resolve => {
        waitingImages.set(id,resolve);
        try { imageWorker.postMessage({id,blob,flipY}); }
        catch { waitingImages.delete(id); resolve(); }
    });
}

export async function decodeModelImage(blob, flipY = false) {
    if (typeof createImageBitmap === 'function') {
        const image = await workerBitmap(blob,flipY);
        if (image) return image;
        try {
            return await createImageBitmap(blob,{
                imageOrientation:flipY?'flipY':'none', premultiplyAlpha:'none', colorSpaceConversion:'none',
            });
        } catch { /* The HTML decoder can still support this image format. */ }
    }
    return loadViaImage(blob);
}
function imageFromBlob(blob, loaded, failed) {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); loaded?.(image); };
    image.onerror = () => { URL.revokeObjectURL(url); failed?.(new Error('texture decode failed')); };
    image.src = url;
    return image;
}
const loadViaImage = blob => new Promise((resolve, reject) => imageFromBlob(blob, resolve, reject));

let appleImageGeneration = 0;
const observeAppleContextLoss = () => appleImageGeneration++;

// A GPU process restart on iOS can leave a transferred bitmap with its
// dimensions intact and black pixels. Keep the compressed image while its
// Source is live. Only maps read again after a loss need another decode.
class RecoverableModelSource extends THREE.Source {
    constructor(bitmap, blob) {
        super(bitmap);
        this.blob = blob;
        this.generation = appleImageGeneration;
        document.addEventListener('webglcontextlost', observeAppleContextLoss, true);
    }
    set data(image) { this.pixels = image; }
    get data() {
        if (this.generation !== appleImageGeneration) {
            this.generation = appleImageGeneration;
            this.pixels = imageFromBlob(this.blob);
        }
        return this.pixels;
    }
}

// Dock, flight and parked ships can carry identical PNGs in distinct GLBs.
// Only live pixels are shared. A digest avoids retaining the compressed GLB
// or mistaking equally sized textures for one another.
const liveImageSources = new Map();
async function sharedImageSource(bytes, mime, decode, digestKey) {
    if (typeof WeakRef !== 'function') return decode();
    if (!digestKey) {
        if (!globalThis.crypto?.subtle) return decode();
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        digestKey = Array.from(digest, n => n.toString(16).padStart(2,'0')).join('');
    }
    const key = mime + ':' + digestKey;
    const entry = liveImageSources.get(key);
    const source = entry?.pending ?? entry?.ref?.deref();
    if (source) return source;
    const pending = decode();
    liveImageSources.set(key, {pending});
    try {
        const ready = await pending;
        liveImageSources.set(key, {ref: new WeakRef(ready)});
        return ready;
    } catch (error) {
        liveImageSources.delete(key);
        throw error;
    }
}

// The wreck variants carry identical embedded maps. Share their immutable
// pixels, while keeping each material's texture settings and disposal separate.
// The cache belongs to one batch of models and is released when it finishes.
function decodeImageSource(bytes, mime, batch, reuseImages, digestKey) {
    const read = async () => {
        const blob = new Blob([bytes], {type:mime});
        const image = await decodeModelImage(blob);
        return isAppleTouchDevice() && typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap
            ? new RecoverableModelSource(image, blob) : new THREE.Source(image);
    };
    const decode = () => reuseImages ? sharedImageSource(bytes,mime,read,digestKey) : read();
    if (!batch) return decode();
    const key = `${mime}:${bytes.length}`;
    const bucket = batch.get(key) ?? [];
    for (const entry of bucket) {
        let i = 0;
        while (i < bytes.length && entry.bytes[i] === bytes[i]) i++;
        if (i === bytes.length) return entry.source;
    }
    // Copy the compressed image alone so a small map cannot retain a whole GLB.
    const entry = { bytes: bytes.slice(), source: decode() };
    bucket.push(entry);
    batch.set(key, bucket);
    entry.source.catch(() => { bucket.splice(bucket.indexOf(entry), 1); });
    return entry.source;
}

// Atlas swaps keep the GLB sampler, UV channel and transfer function.
export async function readModelAtlas(path) {
    const bytes=new Uint8Array(await fetchModelBytes(new URL('../../'+path,import.meta.url)));
    return decodeImageSource(bytes,'image/webp',undefined,true);
}
export async function loadModelAtlas(path, template, source) {
    const texture=template.clone();
    texture.source=source??await readModelAtlas(path);
    texture.name=path;
    texture.needsUpdate=true;
    return texture;
}

// A naval conversion changes a few plates of a shared map. Compose those
// opaque pixels once, never paint on the shared image or add a draw call.
async function patchedArmour(base, bytes) {
    const overlay=await decodeModelImage(new Blob([bytes],{type:'image/webp'}));
    try {
        const canvas=document.createElement('canvas');
        canvas.width=overlay.width;
        canvas.height=overlay.height;
        const ctx=canvas.getContext('2d',{alpha:false});
        ctx.drawImage(base.data,0,0);
        ctx.drawImage(overlay,0,0);
        return new THREE.Source(canvas);
    } finally { overlay.close?.(); }
}

// The build can point a detail map at a byte-identical image already shipped
// with a hull. Each material still owns its sampler and lifetime.
const SHARED_STATION_TEXTURES = {};
export async function loadStationDetailTexture({file, wrapS, wrapT, original, mime = 'image/webp', colorSpace}) {
    const digest = original ? file.split('.')[0] : SHARED_STATION_TEXTURES[file];
    const url = original ?? new URL(digest ? '../../assets/models/shared/' + digest + '.webp'
        : '../../assets/textures/station-detail/' + file, import.meta.url);
    const read = async () => decodeImageSource(new Uint8Array(await fetchModelBytes(url, 'low')),
        mime, undefined, !digest);
    const texture = new THREE.Texture();
    texture.source = digest ? await sharedImageSource(null, mime, read, digest) : await read();
    if (colorSpace) texture.colorSpace = colorSpace;
    texture.name = file;
    texture.wrapS = wrapS;
    texture.wrapT = wrapT;
    texture.flipY = false;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}

const parseContainer = (arrayBuffer) => {
    const view = new DataView(arrayBuffer);
    if (view.getUint32(0, true) !== 0x46546c67)
        throw new Error('GLB: bad magic');
    let jsonChunk;
    let bin = new Uint8Array(0);
    let offset = 12;
    while (offset + 8 <= arrayBuffer.byteLength) {
        const length = view.getUint32(offset, true);
        const type = String.fromCharCode(view.getUint8(offset + 4), view.getUint8(offset + 5), view.getUint8(offset + 6), view.getUint8(offset + 7));
        if (type === 'JSON')
            jsonChunk = new TextDecoder().decode(new Uint8Array(arrayBuffer, offset + 8, length));
        else if (type === 'BIN\0')
            bin = new Uint8Array(arrayBuffer, offset + 8, length);
        offset += 8 + length;
    }
    if (!jsonChunk)
        throw new Error('GLB: missing JSON chunk');
    return { json: JSON.parse(jsonChunk), bin };
};

// Build a THREE.Group from a GLB buffer. Textures are decoded asynchronously
// first (createImageBitmap), then geometry/materials are built synchronously.
let activeLoads = 0;
export const modelLoaderBusy = () => activeLoads > 0;

// Source checkouts keep the offline bake beside the untouched master.
// Releases embed it as a buffer view in the model's existing transfer.
function sourceOcclusion(url, priority) {
    if (!globalThis.document?.baseURI || document.documentElement?.hasAttribute?.('data-packed-models')) return;
    const path = new URL(url, document.baseURI);
    if (!/\/assets\/models\/(ships|stations|capital)\/[^/]+\.glb$/.test(path.pathname)) return;
    path.pathname = path.pathname.replace(/\.glb$/, '.ao');
    return fetchModelBytes(path, priority).then(data => new Uint8Array(data, 32))
        .catch(() => undefined); // An uncached bake must not prevent offline flight.
}

// Vertex colours modulate diffuse paint only. Preserve existing colour,
// alpha and emissive maps, including on repeated instances of the same mesh.
function applyContactShadows(root, bytes) {
    if (bytes.length < 4) return;
    const count = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true);
    let total = 0;
    root.traverse(mesh => { if (mesh.isMesh) total += mesh.geometry.attributes.position.count; });
    if (total !== count || bytes.length !== 4 + Math.ceil(count / 2)) return;
    let offset = 0;
    root.traverse(mesh => {
        if (!mesh.isMesh) return;
        const g = mesh.geometry, size = g.attributes.position.count;
        let color = g.attributes.color;
        if (!color) {
            color = new THREE.BufferAttribute(new Uint8Array(size * 3).fill(255), 3, true);
            g.setAttribute('color', color);
        }
        const {array, itemSize} = color;
        for (let i = 0; i < size; i++, offset++) {
            const level = (bytes[4 + (offset >> 1)] >> ((offset & 1) * 4)) & 15;
            if (!level) continue;
            const factor = 1 - level * .032;
            const j = i * itemSize;
            array[j] *= factor;
            array[j+1] *= factor;
            array[j+2] *= factor;
        }
        mesh.material.vertexColors = true;
    });
}

export async function loadGlb(url, imageBatch, options) {
    activeLoads++;
    try {
        const contact = sourceOcclusion(url, options?.transferPriority);
        // Previously cached full models can still serve an offline visit.
        const arrayBuffer = options?.packed
            ? await fetchModelBytes(url + '.gz').catch(() => fetchModelBytes(url))
            : await fetchModelBytes(url, options?.transferPriority);
        await options?.beforeBuild?.();
        return await buildGlbScene(arrayBuffer, imageBatch, {...options, modelURL:url, reuseImages:true, contact:await contact});
    } finally { activeLoads--; }
}

export async function buildGlbScene(arrayBuffer, imageBatch, { omitDetailMaps = false, reuseImages = false, modelURL, renderer, beforeBuild, exactPositions = false, contact, stationBerth = false, transferPriority } = {}) {
    const { json, bin } = parseContainer(arrayBuffer);
    const views = (json.bufferViews ?? []).map(view => bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength));
    if (json.extensionsRequired?.includes('EXT_meshopt_compression')) {
        // Paint variants can share one immutable meshopt buffer. Keep
        // decoded geometry independent so a damaged hull cannot affect another.
        const sources = [bin];
        const [{MeshoptDecoder}] = await Promise.all([
            import('../../vendor/meshoptimizer-0.24.0/meshopt_decoder.module.js'),
            ...json.buffers.map(async (buffer, i) => {
                if (!buffer.uri) return;
                const path = new URL(buffer.uri,new URL(modelURL,document.baseURI));
                const bytes = await fetchModelBytes(path);
                if (bytes.byteLength !== buffer.byteLength) throw Error('Incomplete geometry for '+modelURL);
                sources[i] = new Uint8Array(bytes);
            }),
        ]);
        await MeshoptDecoder.ready;
        for (const [index, view] of json.bufferViews.entries()) {
            const table=view.extensions?.VR_vertex_table;
            if(table){
                views[index]=expandVertexTable(bin,table,view.byteLength/table.byteStride,sources[table.buffer]);
                continue;
            }
            const ext = view.extensions?.EXT_meshopt_compression;
            if (!ext) continue;
            const bytes = new Uint8Array(view.byteLength);
            MeshoptDecoder.decodeGltfBuffer(bytes, ext.count, ext.byteStride,
                sources[ext.buffer].subarray(ext.byteOffset, ext.byteOffset + ext.byteLength), ext.mode, ext.filter);
            views[index] = bytes;
        }
    }

    // Close station detail has its own bounded images. Keep full-size sources
    // already needed for ambient occlusion or colour. Resolve
    // retained slots to image indices before skipping any decoder work.
    const imageIndex = (texture, index) => texture?.extensions?.KHR_texture_basisu?.source ?? texture?.extensions?.EXT_texture_webp?.source ?? texture?.source ?? index;
    let requiredImages;
    if (omitDetailMaps) {
        requiredImages = new Set();
        for (const material of json.materials ?? []) {
            for (const slot of [material.pbrMetallicRoughness?.baseColorTexture,
                material.occlusionTexture, material.emissiveTexture]) {
                if (slot) requiredImages.add(imageIndex(json.textures?.[slot.index], slot.index));
            }
        }
    }
    // On the two largest parked fighters, use the actual lower mip of each
    // oversized map until a close pass. Flight and dealer models always read
    // the originals. Never put a smaller source under the full image's key.
    const sources = [];
    let berthMaps;
    for (const [index, image] of (json.images ?? []).entries()) {
        if (!image.extras?.berthMip || (requiredImages && !requiredImages.has(index))) continue;
        const base = new URL(modelURL, document.baseURI);
        const original = new URL(image.uri, base).href;
        const file = image.uri.split('/').pop(), mime = image.mimeType;
        const live = liveImageSources.get(mime + ':' + file.split('.')[0])?.ref?.deref();
        if (live) { sources[index] = live; continue; }
        const url = stationBerth ? new URL(image.extras.berthMip, base) : original;
        const pending = fetchModelBytes(url, transferPriority);
        pending.catch(() => {}); // Awaited below after the other maps start.
        (berthMaps ??= new Map()).set(index, {file, mime, original, pending});
    }
    let ktx;
    try {
        for (const [index, image] of (json.images ?? []).entries()) {
            if (sources[index] || (requiredImages && !requiredImages.has(index))) continue;
            const berth = berthMaps?.get(index);
            if (stationBerth && berth) {
                try {
                    sources[index] = await decodeImageSource(new Uint8Array(await berth.pending), 'image/webp', imageBatch, reuseImages);
                    continue;
                } catch {
                    berthMaps.delete(index); // Offline with only the original cached.
                }
            }
            // A content-addressed image can join the live decode before even
            // asking the browser cache for the same compressed bytes again.
            const digest = image.uri?.match(/^\.\.\/shared\/([0-9a-f]{64})\.(?:png|webp|jpg)$/)?.[1];
            const mime = image.mimeType ?? 'image/png';
            const readImage = async () => new Uint8Array(await (berthMaps?.get(index)?.pending ??
                fetchModelBytes(new URL(image.uri, new URL(modelURL, document.baseURI)))));
            const patch=image.extras?.armourPatch;
            if (patch) {
                const compose=async()=>{
                    const base=digest ? await sharedImageSource(null,mime,async()=>
                        decodeImageSource(await readImage(),mime,undefined,false),digest) :
                        await decodeImageSource(views[image.bufferView],mime,imageBatch,reuseImages);
                    return patchedArmour(base,views[patch.view]);
                };
                sources[index]=await sharedImageSource(null,mime,compose,patch.digest);
                continue;
            }
            if (digest && reuseImages) {
                sources[index] = await sharedImageSource(null, mime,
                    async () => decodeImageSource(await readImage(), mime, undefined, false), digest);
                continue;
            }
            const bytes = image.uri ? await readImage() : views[image.bufferView];
            if ((typeof __VR_KTX2_HULLS__ === 'undefined' || __VR_KTX2_HULLS__) && image.mimeType === 'image/ktx2') {
                if (!ktx) {
                    const {KTX2Loader} = await import('../../vendor/three-ktx2/loaders/KTX2Loader.js');
                    ktx = new KTX2Loader().setTranscoderPath(new URL('../../vendor/three-ktx2/libs/basis/',import.meta.url).href)
                        .setWorkerLimit(1).detectSupport(renderer ?? {extensions:{has:()=>false}});
                }
                sources[index] = await new Promise((resolve,reject) => ktx.parse(bytes.slice().buffer,resolve,reject));
            } else sources[index] = await decodeImageSource(bytes, mime, imageBatch, reuseImages, image.extras?.imageDigest);
        }
    } finally { ktx?.dispose(); }
    await beforeBuild?.();
    const wrapping = (value) => value === 33071 ? THREE.ClampToEdgeWrapping : value === 33648 ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    const textureDefs = json.textures ?? sources.map((_, source) => ({ source }));
    const textures = textureDefs.map((definition, index) => {
        const source = sources[imageIndex(definition, index)];
        if (!source)
            return undefined;
        const texture = source.isTexture ? source.clone() : new THREE.Texture();
        if (!source.isTexture) texture.source = source;
        // Keep painted panel detail legible at grazing angles. Three.js clamps
        // this request to the device's supported anisotropy level.
        texture.anisotropy = 8;
        texture.flipY = false;
        texture.name = json.images?.[imageIndex(definition, index)]?.name ?? '';
        const sampler = json.samplers?.[definition.sampler];
        // glTF defaults to REPEAT even when the sampler or its wrap fields
        // are omitted. Blender commonly omits these default-valued fields.
        texture.wrapS = wrapping(sampler?.wrapS ?? 10497);
        texture.wrapT = wrapping(sampler?.wrapT ?? 10497);
        texture.needsUpdate = true;
        return texture;
    });

    const materials = (json.materials ?? []).map((definition) => {
        const pbr = definition.pbrMetallicRoughness ?? {};
        const factor = pbr.baseColorFactor ?? [1, 1, 1, 1];
        const clearcoat = definition.extensions?.KHR_materials_clearcoat;
        const Material = clearcoat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
        const material = new Material({
            color: new THREE.Color(factor[0], factor[1], factor[2]),
            opacity: factor[3] ?? 1,
            roughness: pbr.roughnessFactor ?? 1,
            metalness: pbr.metallicFactor ?? 1,
            side: definition.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        });
        // Original custom canopies use constant clearcoat factors. Preserve
        // that reflective layer while ordinary hulls keep the standard shader.
        if (clearcoat) {
            material.clearcoat = clearcoat.clearcoatFactor ?? 0;
            material.clearcoatRoughness = clearcoat.clearcoatRoughnessFactor ?? 0;
        }
        if (pbr.baseColorTexture !== undefined) {
            const texture = textures[pbr.baseColorTexture.index];
            if (pbr.baseColorTexture.texCoord && pbr.baseColorTexture.texCoord > 0)
                console.warn('GLB: extra UV sets unsupported');
            if (texture) {
                texture.colorSpace = THREE.SRGBColorSpace;
                material.map = texture;
            }
        }
        if (pbr.metallicRoughnessTexture !== undefined) {
            const texture = textures[pbr.metallicRoughnessTexture.index];
            // GLTF packs R=occlusion, G=roughness, B=metalness; three.js reads
            // the same channels, and the texture is linear data, not sRGB.
            if (texture) {
                texture.colorSpace = THREE.NoColorSpace;
                material.roughnessMap = texture;
                material.metalnessMap = texture;
            }
        }
        if (definition.occlusionTexture !== undefined) {
            const texture = textures[definition.occlusionTexture.index];
            if (texture && !definition.occlusionTexture.texCoord) {
                // The approved hull packs AO in the red channel of its ORM
                // map. Keep color slots in sRGB when an image is shared.
                material.aoMap = texture.colorSpace === THREE.NoColorSpace ? texture : texture.clone();
                material.aoMap.colorSpace = THREE.NoColorSpace;
                material.aoMapIntensity = definition.occlusionTexture.strength ?? 1;
            }
        }
        const emissiveFactor = definition.emissiveFactor;
        if (emissiveFactor)
            material.emissive.setRGB(emissiveFactor[0], emissiveFactor[1], emissiveFactor[2]);
        if (definition.emissiveTexture !== undefined) {
            const texture = textures[definition.emissiveTexture.index];
            if (texture) {
                texture.colorSpace = THREE.SRGBColorSpace;
                material.emissiveMap = texture;
            }
        }
        material.emissiveIntensity = definition.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
        if (definition.alphaMode === 'MASK')
            material.alphaTest = definition.alphaCutoff ?? 0.5;
        else if (definition.alphaMode === 'BLEND' || material.opacity < 1)
            material.transparent = true;
        // Conservatory glazing is one outward shell. Keep its depth test, but
        // let the opaque trees and paths behind it supply the depth buffer.
        if (definition.extras?.voidGlassCanopy) material.depthWrite = false;
        if (definition.normalTexture) {
            material.normalMap = textures[definition.normalTexture.index] ?? null;
            if (material.normalMap) material.normalMap.colorSpace = THREE.NoColorSpace;
            const scale = definition.normalTexture.scale ?? 1;
            material.normalScale.set(scale, scale);
        }
        if (stationBerth && berthMaps) {
            for (const [slot, ref] of [['map', pbr.baseColorTexture], ['roughnessMap', pbr.metallicRoughnessTexture]]) {
                if (!ref) continue;
                const spec = berthMaps.get(imageIndex(textureDefs[ref.index], ref.index));
                if (!spec) continue;
                const {wrapS, wrapT, colorSpace} = material[slot];
                (material.userData.stationDetail ??= {})[slot] = {
                    file:spec.file, original:spec.original, mime:spec.mime, wrapS, wrapT, colorSpace,
                };
            }
        }
        if (omitDetailMaps && modelURL) {
            const hull = new URL(modelURL, document.baseURI).pathname.split('/').pop().replace(/\.glb$/, '');
            for (const [slot, ref] of [['normalMap', definition.normalTexture], ['roughnessMap', pbr.metallicRoughnessTexture]]) {
                if (!ref || textures[ref.index]) continue;
                const texture = textureDefs[ref.index], sampler = json.samplers?.[texture.sampler];
                (material.userData.stationDetail ??= {})[slot] = {
                    file: hull + '-' + imageIndex(texture, ref.index) + '.webp',
                    wrapS: wrapping(sampler?.wrapS), wrapT: wrapping(sampler?.wrapT),
                };
            }
        }
        // Authored inset windows and lamps need a small depth bias when seen
        // through the flight camera's wide depth range. Opaque hull geometry
        // stays unbiased; coplanar structural overlaps are removed offline.
        if (definition.extras?.voidSurfaceOverlay) {
            material.polygonOffset = true;
            material.polygonOffsetFactor = -1;
            material.polygonOffsetUnits = -2;
        }
        material.name = definition.name ?? '';
        return material;
    });

    // Meshopt and vertex tables already unpack to private buffers. Give a
    // whole one to its first consumer. Never retain the GLB or share mutable
    // attributes between primitives, even if they reuse an accessor.
    const claimed = new Set();
    const readAccessor = (index) => {
        const accessor = json.accessors[index];
        const bufferView = json.bufferViews[accessor.bufferView];
        const bin = views[accessor.bufferView];
        const byteOffset = accessor.byteOffset ?? 0;
        const componentSize = COMPONENT_SIZE[accessor.componentType] ?? 4;
        const itemSize = TYPE_COUNT[accessor.type] ?? 1;
        const stride = bufferView.byteStride ?? componentSize * itemSize;
        const ArrayType = COMPONENT_ARRAY[accessor.componentType];
        const length = accessor.count * itemSize;
        const absoluteOffset = bin.byteOffset + byteOffset;
        if (length && byteOffset + (accessor.count - 1) * stride + itemSize * componentSize > bin.byteLength)
            throw new RangeError('Geometry accessor exceeds its buffer view');
        if (LITTLE_ENDIAN && absoluteOffset % componentSize === 0 && stride % componentSize === 0) {
            const step = stride / componentSize;
            if (step === itemSize) {
                const input = new ArrayType(bin.buffer, absoluteOffset, length);
                if (input.byteLength !== bin.buffer.byteLength || bin.buffer === arrayBuffer || claimed.has(bin.buffer))
                    return input.slice();
                claimed.add(bin.buffer);
                return input;
            }
            const input = new ArrayType(bin.buffer, absoluteOffset, length ? (accessor.count-1)*step + itemSize : 0);
            const out = new ArrayType(length);
            for (let src = 0, dest = 0; dest < length; src += step)
                for (let k = 0; k < itemSize; k++) out[dest++] = input[src + k];
            return out;
        }
        const out = new ArrayType(length);
        const dataView = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
        const readers = {5120:o=>dataView.getInt8(o),5121:o=>dataView.getUint8(o),5122:o=>dataView.getInt16(o,true),5123:o=>dataView.getUint16(o,true),5125:o=>dataView.getUint32(o,true),5126:o=>dataView.getFloat32(o,true)};
        const reader = readers[accessor.componentType];
        for (let i = 0; i < accessor.count; i += 1) {
            const base = byteOffset + i * stride;
            for (let k = 0; k < itemSize; k += 1)
                out[i * itemSize + k] = reader(base + k * componentSize);
        }
        return out;
    };
    const buildGeometry = (primitive, decodeNode) => {
        const geometry = new THREE.BufferGeometry();
        let position = readAccessor(primitive.attributes.POSITION);
        if (decodeNode?.scale) {
            const restored = new Float32Array(position.length);
            const words = new Uint32Array(restored.buffer);
            const index = json.accessors[primitive.attributes.POSITION].extras.voidPositionResiduals;
            const source = views[index];
            const corrections = exactPositions ? new DataView(source.buffer,source.byteOffset,source.byteLength) : undefined;
            for (let i=0;i<position.length;i++) {
                restored[i] = position[i]*decodeNode.scale[0] + decodeNode.translation[i%3];
                if (corrections) words[i] ^= corrections.getUint32(i*4,true);
            }
            position = restored;
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        if (primitive.attributes.NORMAL !== undefined)
            geometry.setAttribute('normal', new THREE.BufferAttribute(readAccessor(primitive.attributes.NORMAL), 3, json.accessors[primitive.attributes.NORMAL].normalized ?? false));
        if (primitive.attributes.TANGENT !== undefined)
            geometry.setAttribute('tangent', new THREE.BufferAttribute(readAccessor(primitive.attributes.TANGENT), 4, json.accessors[primitive.attributes.TANGENT].normalized ?? false));
        if (primitive.attributes.TEXCOORD_0 !== undefined)
            geometry.setAttribute('uv', new THREE.BufferAttribute(readAccessor(primitive.attributes.TEXCOORD_0), 2));
        if (primitive.attributes.COLOR_0 !== undefined) {
            const index = primitive.attributes.COLOR_0, accessor = json.accessors[index];
            geometry.setAttribute('color', new THREE.BufferAttribute(readAccessor(index), TYPE_COUNT[accessor.type], accessor.normalized ?? false));
        }
        if (primitive.indices !== undefined)
            geometry.setIndex(new THREE.BufferAttribute(readAccessor(primitive.indices), 1));
        geometry.computeBoundingSphere();
        return geometry;
    };

    const root = new THREE.Group();
    root.name = 'glb-root';
    const buildNode = (nodeIndex, parent) => {
        const node = json.nodes[nodeIndex];
        const object = new THREE.Group();
        object.name = node.name ?? '';
        if (/^socket_(cargo|turret)_/.test(object.name)) object.userData.stationProp = node.extras;
        if (node.matrix) {
            object.matrix.fromArray(node.matrix);
            object.matrixAutoUpdate = false;
        }
        else {
            if (node.translation)
                object.position.fromArray(node.translation);
            if (node.rotation)
                object.quaternion.fromArray(node.rotation);
            if (node.scale)
                object.scale.fromArray(node.scale);
        }
        const addMesh = (id,decodeNode) => {
            for (const primitive of json.meshes[id].primitives) {
                const material = materials[primitive.material ?? 0];
                if (primitive.attributes.COLOR_0 !== undefined) material.vertexColors = true;
                const mesh = new THREE.Mesh(buildGeometry(primitive,decodeNode), material);
                mesh.name = json.meshes[id].name ?? object.name;
                mesh.castShadow = true;
                object.add(mesh);
            }
        };
        if (node.mesh !== undefined) addMesh(node.mesh);
        parent.add(object);
        for (const child of node.children ?? []) {
            const part = json.nodes[child];
            if (part.extras?.voidPackedPrimitive) addMesh(part.mesh,part);
            else buildNode(child, object);
        }
    };
    const scene = json.scenes?.[json.scene ?? 0] ?? json.scenes?.[0];
    for (const node of scene?.nodes ?? [0])
        buildNode(node, root);
    const shadows = contact ?? views[json.asset?.extras?.contactShadows];
    if (shadows) applyContactShadows(root, shadows);
    // Imported hull parts never animate. Bake their local transforms once;
    // world matrices still follow moving/rotating ship and preview roots.
    // Preserve authored matrices (including shear) without recomposing them.
    root.traverse((object) => {
        if (object === root)
            return;
        if (object.matrixAutoUpdate)
            object.updateMatrix();
        object.matrixAutoUpdate = false;
    });
    return root;
}
