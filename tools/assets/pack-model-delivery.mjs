// Repack vertex streams without moving vertices or changing triangle order.
import {readFile, writeFile, readdir, mkdir, unlink} from 'node:fs/promises';
import {basename, dirname, join, relative} from 'node:path';
import {deflateRawSync, gunzipSync} from 'node:zlib';
import {gzipDelivery} from './gzip-delivery.mjs';
import {createHash} from 'node:crypto';
import {MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
import {CivilianTables,civilianStreams} from './civilian-vertex-tables.mjs';

const EXT = 'EXT_meshopt_compression';
const padded = length => Math.ceil(length / 4) * 4;
const tupleSize = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4};
const componentSize = {5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};

// Some station detail maps and the ordnance paint are also embedded in
// multiple GLBs. Keep the same URL for every consumer of identical bytes.
export async function linkSharedTextures(root) {
    const shared = join(root,'assets/models/shared');
    const files = new Set(await readdir(shared));
    const game = join(root,'src/game');
    const details = join(root,'assets/textures/station-detail');
    const aliases = {};
    async function matchingImage(file) {
        const bytes = await readFile(file);
        const hash = createHash('sha256').update(bytes).digest('hex');
        const key = hash + file.slice(file.lastIndexOf('.'));
        if (!files.has(key)) return;
        if (!bytes.equals(await readFile(join(shared,key)))) throw Error('Mismatched shared image '+file);
        return hash;
    }
    for (const name of (await readdir(details)).sort()) {
        if (!name.endsWith('.webp')) continue;
        const hash = await matchingImage(join(details,name));
        if (hash) aliases[name] = hash;
    }
    const loader = join(game,'glbLoader.js');
    const source = await readFile(loader,'utf8');
    if (!source.includes('SHARED_STATION_TEXTURES = {}')) throw Error('Missing station texture index');
    await writeFile(loader,source.replace('SHARED_STATION_TEXTURES = {}','SHARED_STATION_TEXTURES = '+JSON.stringify(aliases)));
    for (const name of Object.keys(aliases)) await unlink(join(details,name));
    const atlas = 'assets/models/ordnance/ordnance-atlas.png';
    const hash = await matchingImage(join(root,atlas));
    if (hash) {
        const module = join(game,'ordnanceModels.js');
        const source = await readFile(module,'utf8');
        if (!source.includes(atlas)) throw Error('Missing ordnance texture reference');
        await writeFile(module,source.replace(atlas,'assets/models/shared/'+hash+'.png'));
        await unlink(join(root,atlas));
    }
}

// A shorter vertex stream can be much larger on the wire. Repeated normals
// and flat-panel UVs in particular often compress best in their original order.
function smallerOnWire(encoded, raw) {
    if (encoded.length + 128 >= raw.length) return false;
    return deflateRawSync(encoded).length + 32 < deflateRawSync(raw).length;
}
function geometryLayout(view, accessor, isIndex) {
    if (!accessor) return;
    const stride = view.byteStride ?? tupleSize[accessor.type] * componentSize[accessor.componentType];
    const mode = isIndex || view.target === 34963 ? 'INDICES' : 'ATTRIBUTES';
    if (!stride || view.byteLength % stride || (mode === 'INDICES' ? stride !== 2 && stride !== 4 : stride % 4)) return;
    return {mode, byteStride:stride, count:view.byteLength / stride};
}

// An interleaved position/normal/UV record rarely repeats in its entirety,
// whereas each column often does. The loader already separates them for
// Three. Do that once here for full-width streams owned by just this model.
// Preserve the original accessor ids, including those used by several parts.
function separateAttributes(scene, views, shared) {
    const groups = new Map();
    for (const accessor of scene.accessors ?? []) {
        const i = accessor.bufferView;
        if (!(scene.bufferViews[i]?.byteStride > 16)) continue;
        if (!groups.has(i)) groups.set(i, []);
        groups.get(i).push(accessor);
    }
    for (const [i, attributes] of groups) {
        const view = scene.bufferViews[i], source = views[i], stride = view.byteStride;
        if (attributes.length < 2 || source.length < 16384 || view.extensions ||
            (view.target && view.target !== 34962) || shared(i)) continue;
        const count = source.length / stride;
        attributes.sort((a,b) => (a.byteOffset ?? 0) - (b.byteOffset ?? 0));
        let end = 0;
        const widths = attributes.map(a => tupleSize[a.type] * componentSize[a.componentType]);
        if (!attributes.every((a,k) => {
            if (a.sparse || a.count !== count || (a.byteOffset ?? 0) !== end ||
                !widths[k] || widths[k] % 4) return false;
            end += widths[k];
            return true;
        }) || end !== stride) continue;
        for (const [k, a] of attributes.entries()) {
            const width = widths[k], bytes = Buffer.allocUnsafe(count * width);
            for (let src = a.byteOffset ?? 0, dest = 0; dest < bytes.length; src += stride, dest += width)
                source.copy(bytes, dest, src, src + width);
            a.byteOffset = 0;
            a.bufferView = k === 0 ? i : views.length;
            views[a.bufferView] = bytes;
            scene.bufferViews[a.bufferView] = {...view, byteLength:bytes.length, byteStride:width};
        }
    }
}
export async function packModelDelivery(root, {quantize = false, selection} = {}) {
    const quantizer = quantize ? await import('./quantize-model-geometry.mjs') : undefined;
    const reports = [];
    await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
    const models = join(root,'assets/models');
    const shared = join(models,'shared');
    await mkdir(shared,{recursive:true});
    const berthMips = new Set((await readdir(shared)).filter(file => file.startsWith('berth-')));
    const usedImages = new Map(), owners = new Map();
    const files = selection ?? (await readdir(models,{recursive:true})).filter(name=>name.endsWith('.glb') && !name.startsWith('wrecks/'));
    // Count identical images and geometry without retaining the source buffers.
    async function read(name) {
        const data = await readFile(join(models,name));
        const end = 20 + data.readUInt32LE(12);
        const scene = JSON.parse(data.toString('utf8',20,end));
        const views = scene.bufferViews.map(v => data.subarray(end+8+(v.byteOffset??0),end+8+(v.byteOffset??0)+v.byteLength));
        // glTF allows bufferView.target to be omitted. The wreck exporters
        // use that form, so identify index streams from the primitives too.
        // INDICES keeps the exact index sequence, even within each triangle.
        const indexViews = new Set();
        for (const mesh of scene.meshes ?? []) for (const p of mesh.primitives) {
            if (p.indices != null) indexViews.add(scene.accessors[p.indices].bufferView);
        }
        return {scene, views, data, indexViews};
    }
    const digest = bytes=>createHash('sha256').update(bytes).digest('hex');
    function meshKey(bytes,layout) {
        return layout.mode + '/' + layout.byteStride + '/' + digest(bytes);
    }
    const civilian=new CivilianTables();
    for (const name of files) {
        const {scene,views,indexViews} = await read(name);
        const streams=civilianStreams(name,scene);
        if(streams)civilian.count(streams,views);
        if (!quantize && name !== 'ships/wayfarer.glb') {
            for (const [i,view] of scene.bufferViews.entries()) {
                const layout = geometryLayout(view,scene.accessors.find(a=>a.bufferView===i),indexViews.has(i));
                if (!layout) continue;
                const key = meshKey(views[i],layout);
                if (!owners.has(key)) owners.set(key,new Set());
                owners.get(key).add(name);
            }
        }
        for (const image of scene.images ?? []) {
            const key = digest(views[image.bufferView]);
            usedImages.set(key,(usedImages.get(key)??0)+1);
        }
    }
    const tableBytes=civilian.finish();
    const tableFile=join(shared,digest(tableBytes)+'.bin.gz');
    let tableSaved=false;
    for (const name of files) {
        const {scene, views, data, indexViews} = await read(name);
        // Wreck validation and the optional quantizer require the original
        // view layout. Shared paint variants keep a single external stream.
        const localTables = !quantize && !name.startsWith('wrecks/');
        if (localTables) separateAttributes(scene, views, i =>
            owners.get(meshKey(views[i], {mode:'ATTRIBUTES', byteStride:scene.bufferViews[i].byteStride}))?.size > 1);
        const streams=civilianStreams(name,scene),tables=[];
        if (/^(ships|stations|capital)\/[^/]+\.glb$/.test(name)) {
            const file = join(models, name.replace(/\.glb$/, '.ao'));
            const bake = await readFile(file);
            // Contact shadows were baked before lossless texture packing.
            const hash = scene.asset.extras?.sourceSha256 ?? digest(data);
            if (hash !== bake.subarray(0,32).toString('hex'))
                throw Error('Stale contact shadows for '+name+' · rerun tools/assets/bake-contact-shadows.py');
            const bytes = bake.subarray(32);
            (scene.asset.extras ??= {}).contactShadows = views.length;
            scene.bufferViews.push({buffer:0, byteLength:bytes.length});
            views.push(bytes);
            await unlink(file);
        }
        const trial = quantizer && /^(stations|capital)\//.test(name) ? quantizer.quantizeGeometry(name,scene,views) : undefined;
        if (trial) reports.push(trial.stats);
        const images = new Map((scene.images??[]).map(image=>[image.bufferView,image]));
        const chunks = [], groups = new Map();
        const inline = bytes => chunks.push(bytes,Buffer.alloc(padded(bytes.length)-bytes.length));
        let length = 0, virtualLength = 0;
        for (const [i,view] of scene.bufferViews.entries()) {
            let bytes = views[i];
            const image = images.get(i);
            const layout = geometryLayout(view, scene.accessors.find(a=>a.bufferView===i),indexViews.has(i));
            const mip = image && bytes.length >= 512*1024 && `berth-${digest(bytes)}.webp`;
            if (berthMips.has(mip)) (image.extras ??= {}).berthMip = '../shared/'+mip;
            if (image && bytes.length >= 4096 && name !== 'ships/wayfarer.glb' && (image.extras?.berthMip || usedImages.get(digest(bytes)) > 1)) {
                const file = join(shared,digest(bytes)+'.'+({'image/png':'png','image/webp':'webp','image/jpeg':'jpg','image/ktx2':'ktx2'}[image.mimeType]));
                await writeFile(file, bytes);
                image.uri = relative(dirname(join(models,name)),file).split('\\').join('/');
                delete image.bufferView;
                bytes = Buffer.alloc(4); // keep subsequent accessor indices stable
                view.byteLength = 4;
            } else if (image && bytes.length >= 65536 && !name.startsWith('wrecks/')) {
                // The live decode cache also serves embedded atlases. Give it
                // the same identity as a shared URL without hashing megabytes
                // again on the pilot's device. No extra network dependency.
                (image.extras ??= {}).imageDigest = digest(bytes);
            }
            view.byteOffset = length;
            const filter = trial?.filters.get(i);
            if (layout) {
                const encoded = MeshoptEncoder.encodeGltfBuffer(bytes,layout.count,layout.byteStride,layout.mode);
                const key = owners.size && meshKey(bytes,layout);
                const users = owners.get(key);
                const repeated = users?.has(name) && users.size > 1;
                const meshopt=filter || (repeated && encoded.length + 128 < bytes.length) || smallerOnWire(encoded, bytes);
                // Only civilian hulls use the cross-hull dictionary. Other
                // models can use the same decoder with no additional request.
                const spec = streams?.get(i) ?? (localTables && layout.mode==='ATTRIBUTES' &&
                    layout.byteStride<=16 && bytes.length>=8192 && {width:layout.byteStride,count:layout.count});
                const candidate=spec && !repeated && civilian.pack(spec,bytes,meshopt?encoded:bytes);
                if(candidate){
                    const {table,encoded:packed}=candidate;
                    table.byteOffset=length;
                    (view.extensions??={}).VR_vertex_table=table;
                    tables.push(table);
                    view.buffer=1;
                    view.byteOffset=virtualLength;
                    virtualLength+=padded(bytes.length);
                    bytes=packed;
                }else if (meshopt) {
                    const decoded = Buffer.alloc(bytes.length);
                    MeshoptDecoder.decodeGltfBuffer(decoded,layout.count,layout.byteStride,encoded,layout.mode);
                    if (!bytes.equals(decoded)) throw Error('Geometry mismatch: '+name+' bufferView '+i);
                    view.extensions = {...view.extensions,[EXT]:{buffer:0,byteOffset:length,byteLength:encoded.length,...layout,...(filter ? {filter} : {})}};
                    view.buffer = 1;
                    view.byteOffset = virtualLength;
                    virtualLength += padded(bytes.length);
                    if (repeated) {
                        // Only group pieces with exactly the same consumers.
                        // A single livery never fetches another hull's data.
                        const group = [...users].sort().join('\n');
                        if (!groups.has(group)) groups.set(group,new Map());
                        const parts = groups.get(group);
                        if (!parts.has(key)) parts.set(key,{encoded,refs:[]});
                        parts.get(key).refs.push(view.extensions[EXT]);
                        continue;
                    }
                    bytes = encoded;
                }
            }
            inline(bytes);
            length += padded(bytes.length);
        }
        if (virtualLength) {
            scene.buffers.push({byteLength:virtualLength,extensions:{[EXT]:{fallback:true}}});
            for (const key of ['extensionsUsed','extensionsRequired']) {
                (scene[key]??=[]).push(EXT);
                if(tables.length)scene[key].push('VR_vertex_table');
            }
        }
        if(tables.some(t=>t.commonCount)){
            if(!tableSaved){
                await writeFile(tableFile,gzipDelivery(tableBytes));
                tableSaved=true;
            }
            for(const table of tables)if(table.commonCount)table.buffer=scene.buffers.length;
            scene.buffers.push({byteLength:tableBytes.length,uri:'../shared/'+basename(tableFile)});
        }
        for (const parts of groups.values()) {
            const keys = [...parts.keys()].sort();
            const size = keys.reduce((n,key)=>n+padded(parts.get(key).encoded.length),0);
            // Keep small repeats inline. Another round trip costs more here.
            const external = size >= 96 * 1024;
            const data = external ? Buffer.alloc(4+size) : undefined;
            let offset = 4;
            for (const key of keys) {
                const {encoded,refs} = parts.get(key);
                for (const ref of refs) {
                    ref.buffer = external ? scene.buffers.length : 0;
                    ref.byteOffset = external ? offset : length;
                }
                if (external) {
                    data.set(encoded,offset);
                    offset += padded(encoded.length);
                } else {
                    inline(encoded);
                    length += padded(encoded.length);
                }
            }
            if (external) {
                data.write('VRG1');
                const file = join(shared,digest(data)+'.bin.gz');
                const uri = relative(dirname(join(models,name)),file).split('\\').join('/');
                const packed = gzipDelivery(data);
                if (!gunzipSync(packed).equals(data)) throw Error('Shared geometry mismatch: '+name);
                await writeFile(file,packed);
                scene.buffers.push({byteLength:data.length,uri});
            }
        }
        scene.buffers[0].byteLength = length;
        const json = Buffer.from(JSON.stringify(scene));
        const jsonLength = padded(json.length);
        const header = Buffer.alloc(20);
        header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+jsonLength+length,8);
        header.writeUInt32LE(jsonLength,12);header.write('JSON',16);
        const binHeader = Buffer.alloc(8);binHeader.writeUInt32LE(length);binHeader.write('BIN',4);
        const glb = Buffer.concat([header,json,Buffer.alloc(jsonLength-json.length,32),binHeader,...chunks]);
        const packed = gzipDelivery(glb);
        if (!gunzipSync(packed).equals(glb)) throw Error('Packed GLB mismatch: '+name);
        await writeFile(join(models,name + '.gz'),packed);
        await unlink(join(models,name));
    }
    return reports;
}
