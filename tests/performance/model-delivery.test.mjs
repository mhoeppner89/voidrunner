import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {fetchModelBytes} from '../../src/game/modelDelivery.js';

async function deliveryDirectory(t) {
    await mkdir('output', {recursive:true});
    const directory = await mkdtemp('output/model-delivery-test-');
    t.after(() => rm(directory, {recursive:true,force:true}));
    return directory;
}

test('concurrent model consumers share one body and later reads prefer the HTTP cache',async t=>{
    const modes=[];
    t.mock.method(globalThis,'fetch',async (_url,options)=>{
        modes.push(options.cache);
        return new Response(new Uint8Array([1,2,3]));
    });
    const url='https://example.invalid/hull.glb';
    const [first,second]=await Promise.all([fetchModelBytes(url),fetchModelBytes(url)]);
    assert.equal(first,second);
    assert.deepEqual(modes,['default']);
    await fetchModelBytes(url);
    assert.deepEqual(modes,['default','force-cache']);
});

test('an interrupted model read can retry without using an incomplete response',async t=>{
    const modes=[];
    t.mock.method(globalThis,'fetch',async (_url,options)=>{
        modes.push(options.cache);
        if(modes.length===1)throw Error('offline');
        return new Response(new Uint8Array([1]));
    });
    const url='https://example.invalid/retry.glb';
    await assert.rejects(fetchModelBytes(url),/offline/);
    await fetchModelBytes(url);
    assert.deepEqual(modes,['default','default']);
});

test('nine wrecks keep every geometry and image byte within 10.5 MB including shared maps',async t=>{
    const {writeFile,unlink}=await import('node:fs/promises');
    const {gzipSync}=await import('node:zlib');
    const {packWrecks,verifyWrecks}=await import('../../tools/assets/pack-graveyard-models.mjs');
    const destination=await deliveryDirectory(t);
    await packWrecks(destination);
    const dependencies=new Set(),total=await verifyWrecks(destination,dependencies);
    assert.ok(total<=10_500_000,`packed fleet: ${total} bytes`);
    assert.equal([...dependencies].filter(file=>file.endsWith('.png')).length,2);
    const file=destination+'/assets/models/wrecks/wayfarer-wreck.glb.gz';
    await writeFile(file,gzipSync('wrong model'));
    await assert.rejects(verifyWrecks(destination),/Wreck delivery mismatch/);
    await unlink(file);
    await assert.rejects(verifyWrecks(destination),{code:'ENOENT'});
});

test('packed models support both static gzip files and HTTP-decoded gzip responses',async t=>{
    const {gzipSync}=await import('node:zlib');
    const glb=Buffer.alloc(12);
    glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(12,8);
    t.mock.method(globalThis,'fetch',async url=>url.includes('/static/')
        ? new Response(gzipSync(glb))
        : new Response(url.includes('/double/') ? gzipSync(glb) : glb,{headers:{'Content-Encoding':'gzip'}}));
    for(const host of ['static','encoded','double']){
        const bytes=await fetchModelBytes(`https://example.invalid/${host}/wreck.glb.gz`);
        assert.deepEqual(Buffer.from(bytes),glb);
    }
});

test('full-resolution shipping hulls stay within their transfer budgets and keep every geometry accessor',async t=>{
    const {readFile}=await import('node:fs/promises');
    const {createHash}=await import('node:crypto');
    const read=async path=>{
        const data=await readFile(new URL('../../'+path,import.meta.url));
        const end=20+data.readUInt32LE(12);
        const scene=JSON.parse(data.toString('utf8',20,end));
        const view=index=>{
            const range=scene.bufferViews[index],offset=end+8+(range.byteOffset??0);
            return data.subarray(offset,offset+range.byteLength);
        };
        return {scene,data,view};
    };
    const {execFileSync}=await import('node:child_process');
    const destination=await deliveryDirectory(t);
    execFileSync('python3',['tools/assets/pack-hull-textures.py',destination]);
    for(const [hull,maxBytes] of [['torsas',22_500_000],['lancer',500_000]]){
        const source=await read('assets/models/ships/'+hull+'.glb');
        const packed=await read(destination+'/'+hull+'.glb');
        assert.ok(packed.data.length<=maxBytes,hull);
        assert.equal(packed.scene.asset.extras.sourceSha256,createHash('sha256').update(source.data).digest('hex'));
        for(const key of ['accessors','meshes','nodes','materials','samplers'])assert.deepEqual(source.scene[key],packed.scene[key]);
        for(const a of source.scene.accessors)assert.deepEqual(source.view(a.bufferView),packed.view(a.bufferView));
        source.scene.textures.forEach((tex,i)=>{
            const out=packed.scene.textures[i];
            assert.equal(out.extensions?.EXT_texture_webp?.source??out.source,tex.source);
            const input=source.view(source.scene.images[tex.source].bufferView);
            const output=packed.view(packed.scene.images[tex.source].bufferView);
            if(output.toString('ascii',8,12)==='WEBP'){
                assert.equal(output.toString('ascii',12,16),'VP8L');
                const size=output.readUInt32LE(21);
                assert.equal((size&16383)+1,input.readUInt32BE(16));
                assert.equal(((size>>>14)&16383)+1,input.readUInt32BE(20));
            }else assert.deepEqual(input,output);
        });
    }
    await t.test('parked fighters defer the heavy maps and restore the exact originals up close',async t=>{
        const {copyFile}=await import('node:fs/promises');
        const {gunzipSync}=await import('node:zlib');
        const {packModelDelivery}=await import('../../tools/assets/pack-model-delivery.mjs');
        const {buildGlbScene}=await import('../../src/game/glbLoader.js');
        const {StationSurfaceDetail}=await import('../../src/game/environmentDetail.js');
        const {Vector3}=await import('three');
        const models=destination+'/assets/models';
        await mkdir(models+'/ships',{recursive:true});
        for(const id of ['vanguard','lancer']){
            await copyFile(destination+'/'+id+'.glb',models+'/ships/'+id+'.glb');
            await copyFile('assets/models/ships/'+id+'.ao',models+'/ships/'+id+'.ao');
        }
        execFileSync('python3',['tools/assets/pack-berth-mips.py',models]);
        await packModelDelivery(destination);
        const path=new URL('../../'+models+'/ships/vanguard.glb',import.meta.url);
        // Artemis now ships both maps with the hull, even on a cold approach.
        const artemis=await readFile(models+'/ships/lancer.glb.gz');
        const packed=gunzipSync(artemis);
        const scene=JSON.parse(packed.subarray(20,20+packed.readUInt32LE(12)));
        assert.ok(artemis.length<150000);
        assert.ok(scene.images.every(image=>image.bufferView!=null&&!image.uri&&!image.extras?.berthMip));
        const transfer=await readFile(new URL(path+'.gz'));
        const data=gunzipSync(transfer);
        const buffer=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
        const calls=[];
        for(const [key,value] of Object.entries({
            document:{baseURI:path.href},requestAnimationFrame:setImmediate,
            createImageBitmap:async blob=>({size:blob.size}),
        })){
            const old=Object.getOwnPropertyDescriptor(globalThis,key);
            Object.defineProperty(globalThis,key,{configurable:true,value});
            t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
        }
        t.mock.method(globalThis,'fetch',async url=>{
            const bytes=await readFile(new URL(url));
            calls.push([String(url),bytes.length]);
            return new Response(bytes);
        });
        const model=await buildGlbScene(buffer,null,{stationBerth:true,reuseImages:true,modelURL:path});
        assert.equal(calls.length,1);
        assert.ok(calls.every(([url])=>url.includes('/berth-')));
        assert.ok(transfer.length+calls.reduce((sum,c)=>sum+c[1],0)<450000);
        const detail=new StationSurfaceDetail();
        assert.equal(detail.collect(model,new Vector3()),1);
        const material=model.getObjectByProperty('isMesh',true).material;
        const mip=material.map;
        const uploads=[];
        detail.update(new Vector3(),900,{renderer:{initTexture:t=>uploads.push(t)}});
        await Promise.all([...detail.entries.values()].map(e=>e.pending));
        assert.equal(uploads.length,1);
        assert.equal(calls.length,2);
        const original=await read(destination+'/vanguard.glb');
        for(const [url] of calls.slice(1)){
            const exact=createHash('sha256').update(await readFile(new URL(url))).digest('hex');
            assert.ok(original.scene.images.some(i=>createHash('sha256').update(original.view(i.bufferView)).digest('hex')===exact));
        }
        assert.equal(material.map.colorSpace,'srgb');
        assert.notEqual(material.map,mip);
        assert.ok(material.metalnessMap);
        assert.equal(material.roughnessMap,material.metalnessMap);
        const flight=await buildGlbScene(buffer,null,{reuseImages:true,modelURL:path});
        assert.equal(flight.getObjectByProperty('isMesh',true).material.map.source,material.map.source);
        assert.equal(calls.length,2,'a flying fighter reuses the full paint');
        detail.retire();
        assert.equal(material.map,mip);
        assert.equal(material.roughnessMap,material.metalnessMap);
        detail.dispose();
    });
});

test('older WebKit can read the shipping wreck without native gzip streams',async t=>{
    const {gzipSync}=await import('node:zlib');
    const glb=Buffer.alloc(12);glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(12,8);
    t.mock.method(globalThis,'fetch',async()=>new Response(gzipSync(glb)));
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,'DecompressionStream');
    Object.defineProperty(globalThis,'DecompressionStream',{value:undefined,configurable:true});
    try {
        assert.deepEqual(Buffer.from(await fetchModelBytes('legacy.glb.gz')),glb);
    } finally {
        Object.defineProperty(globalThis,'DecompressionStream',descriptor);
    }
});

test('flight priming hands the inflated hull and compressed sky to their actual consumers once',async t=>{
    const {primeModelBytes,flightSkyBlob}=await import('../../src/game/modelDelivery.js');
    const {gzipSync}=await import('node:zlib');
    const model='https://example.invalid/primed.glb.gz';
    let requests=0;
    t.mock.method(globalThis,'fetch',async url=>{
        requests++;
        return new Response(url===model?gzipSync('glTF01234567'):'sky');
    });
    const primed=await primeModelBytes(model);
    const sky=await flightSkyBlob(true);
    assert.equal(await fetchModelBytes(model),primed);
    assert.equal(await flightSkyBlob(),sky);
    assert.equal(requests,2);
    await fetchModelBytes(model);
    assert.equal(requests,3,'consumed models should not remain pinned in memory');
});

test('each Scrapper paint uses the same lossless external geometry with independent material data',async t=>{
    const {copyFile,readFile}=await import('node:fs/promises');
    const {gunzipSync}=await import('node:zlib');
    const {dirname,join,resolve}=await import('node:path');
    const {pathToFileURL}=await import('node:url');
    const {MeshoptDecoder}=await import('meshoptimizer');
    const {packModelDelivery}=await import('../../tools/assets/pack-model-delivery.mjs');
    const root=await deliveryDirectory(t);
    // Use the original masters without the production contact-shadow pass.
    const out=join(root,'assets/models/variants');
    const files=['scrapper.glb',...['concord','alliance','independents'].map(id=>'liveries/scrapper-'+id+'.glb')];
    await mkdir(join(out,'liveries'),{recursive:true});
    for(const file of files)await copyFile('assets/models/ships/'+file,join(out,file));
    await packModelDelivery(root);
    const shared=new Set(),paints=new Set();
    function parse(data){
        const end=20+data.readUInt32LE(12);
        return {json:JSON.parse(data.toString('utf8',20,end)),bin:data.subarray(end+8)};
    }
    t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL(url))));
    for(const file of files){
        const original=parse(await readFile('assets/models/ships/'+file));
        const path=join(out,file+'.gz');
        const {json,bin}=parse(gunzipSync(await readFile(path)));
        const buffer=json.buffers.find(b=>b.uri);
        const external=resolve(dirname(path),buffer.uri);
        shared.add(external);
        const data=new Uint8Array(await fetchModelBytes(pathToFileURL(external)));
        assert.equal(data.byteLength,buffer.byteLength);
        for(const [i,view] of json.bufferViews.entries()){
            const ext=view.extensions?.EXT_meshopt_compression;
            if(!ext)continue;
            assert.equal(json.buffers[ext.buffer],buffer);
            const bytes=Buffer.alloc(view.byteLength);
            MeshoptDecoder.decodeGltfBuffer(bytes,ext.count,ext.byteStride,
                data.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode);
            const src=original.json.bufferViews[i],offset=src.byteOffset??0;
            assert.deepEqual(bytes,original.bin.subarray(offset,offset+src.byteLength));
        }
        const paint=json.images.find(i=>i.bufferView!==undefined);
        const view=json.bufferViews[paint.bufferView];
        paints.add(bin.subarray(view.byteOffset,view.byteOffset+view.byteLength).toString('base64'));
    }
    assert.equal(shared.size,1);
    assert.equal(paints.size,4);
});

test('station and ordnance textures only use shared URLs for byte-identical images',async t=>{
    const {linkSharedTextures}=await import('../../tools/assets/pack-model-delivery.mjs');
    const {createHash}=await import('node:crypto');
    const {access,copyFile,readFile,writeFile}=await import('node:fs/promises');
    const root=await deliveryDirectory(t);
    const shared=root+'/assets/models/shared',details=root+'/assets/textures/station-detail';
    const ordnance='assets/models/ordnance/ordnance-atlas.png';
    for(const dir of [shared,details,root+'/assets/models/ordnance',root+'/src/game'])await mkdir(dir,{recursive:true});
    for(const module of ['glbLoader.js','ordnanceModels.js'])await copyFile('src/game/'+module,root+'/src/game/'+module);
    const empty='non-matching.webp';
    await writeFile(details+'/'+empty,'standalone map');
    const copies=['assets/textures/station-detail/demon-1.webp',ordnance];
    const keys=[];
    for(const path of copies){
        const bytes=await readFile(path);
        const key=createHash('sha256').update(bytes).digest('hex');
        keys.push(key);
        await writeFile(root+'/'+path,bytes);
        await writeFile(shared+'/'+key+path.slice(path.lastIndexOf('.')),bytes);
    }
    await linkSharedTextures(root);
    for(const path of copies)await assert.rejects(access(root+'/'+path),{code:'ENOENT'});
    assert.equal(await readFile(details+'/'+empty,'utf8'),'standalone map');
    assert.ok((await readFile(root+'/src/game/glbLoader.js','utf8')).includes(keys[0]));
    assert.ok((await readFile(root+'/src/game/ordnanceModels.js','utf8')).includes(keys[1]+'.png'));
});

test('the offline starter unpacks separate columns to the exact original attributes with no external table',async t=>{
    const {copyFile,readFile}=await import('node:fs/promises');
    const {gunzipSync}=await import('node:zlib');
    const {packModelDelivery}=await import('../../tools/assets/pack-model-delivery.mjs');
    const {buildGlbScene}=await import('../../src/game/glbLoader.js');
    const root=await deliveryDirectory(t),base='assets/models/ships/wayfarer';
    await mkdir(root+'/assets/models/ships',{recursive:true});
    for (const ext of ['.glb','.ao']) await copyFile(base+ext,root+'/'+base+ext);
    await packModelDelivery(root);
    const original=await readFile(base+'.glb'),contact=(await readFile(base+'.ao')).subarray(32);
    const packed=gunzipSync(await readFile(root+'/'+base+'.glb.gz'));
    const json=JSON.parse(packed.toString('utf8',20,20+packed.readUInt32LE(12)));
    assert.ok(json.bufferViews.some(v=>v.extensions?.VR_vertex_table));
    assert.ok(json.buffers.every(b=>!b.uri));
    assert.ok(json.images.every(image=>!image.uri));
    t.mock.method(globalThis,'fetch',async()=>{throw Error('The offline starter requested another asset');});
    const old=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap');
    Object.defineProperty(globalThis,'createImageBitmap',{configurable:true,value:async blob=>({size:blob.size})});
    t.after(()=>old?Object.defineProperty(globalThis,'createImageBitmap',old):delete globalThis.createImageBitmap);
    const geometry=async (bytes,contact)=>{
        const model=await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),null,{contact});
        const meshes=[];
        model.traverse(o=>{
            if(!o.isMesh)return;
            const attrs={...o.geometry.attributes,index:o.geometry.index};
            meshes.push(Object.fromEntries(Object.entries(attrs).map(([name,attr])=>{
                const a=attr.array;
                return [name,[a.constructor.name,attr.normalized,attr.itemSize,Buffer.from(a.buffer,a.byteOffset,a.byteLength)]];
            })));
        });
        assert.ok(meshes.length);
        return meshes;
    };
    assert.deepEqual(await geometry(packed),await geometry(original,contact));
});

test('civilian variants share repeated directions and keep exact local seams and vertex order',async()=>{
    const {CivilianTables,civilianStreams}=await import('../../tools/assets/civilian-vertex-tables.mjs');
    const {expandVertexTable}=await import('../../src/game/vertexTable.js');
    const {readFile}=await import('node:fs/promises');
    const tables=new CivilianTables(),hulls=[];
    for(const id of ['dvergr','dvergr-alpha','dvergr-beta','daedalus','khepri']){
        const file='ships/'+id+'.glb',data=await readFile('assets/models/'+file);
        const end=20+data.readUInt32LE(12);
        const scene=JSON.parse(data.toString('utf8',20,end));
        const views=scene.bufferViews.map(view=>{
            const start=end+8+(view.byteOffset??0);
            return data.subarray(start,start+view.byteLength);
        });
        const streams=civilianStreams(file,scene);
        tables.count(streams,views);
        hulls.push({streams,views});
    }
    const shared=tables.finish();
    assert.ok(shared.length>4);
    let common=0;
    for(const {streams,views} of hulls){
        for(const [index,spec] of streams){
            const original=views[index],packed=tables.pack(spec,original,original);
            if(!packed)continue;
            const {encoded,table}=packed;
            const wrapped=Buffer.concat([Buffer.alloc(16),encoded]);
            table.byteOffset=16;
            const restored=expandVertexTable(wrapped,table,spec.count,shared);
            assert.ok(original.equals(restored));
            if(table.commonCount){
                common++;
                assert.throws(()=>expandVertexTable(wrapped,table,spec.count,new Uint8Array(0)),/Truncated/);
            }
        }
    }
    assert.ok(common>=hulls.length);
});
