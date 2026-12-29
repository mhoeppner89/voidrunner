import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {buildWreckLayouts} from '../../tools/assets/generate-wreck-layouts.mjs';
import {ShipWreckFactory,wreckLayoutKey,prepareFighterWreckSurfaces} from '../../src/game/shipWreckFx.js';
import {wreckLayouts} from '../../src/game/wreckLayouts.js';
import {SpaceRenderer,GLB_SHIP_CONFIG} from '../../src/game/render.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';

test('flight fracture headers match the current GLBs and all supported paint partitions',async()=>{
    assert.equal(await buildWreckLayouts(),await readFile(new URL('../../src/game/wreckLayouts.js',import.meta.url),'utf8'));
});
test('cold kills allocate the same UUIDs at death and fill byte-identical buffers after the kill',async()=>{
    const oldBitmap=globalThis.createImageBitmap,oldRandom=Math.random;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{
        radialTexture:()=>null,wreckFactory:{schedule(){}},ensureGlbShipModel(){},createDronePorts:()=>new T.Group()
    });
    try {
        for(const variant of ['kestrel','lancer','hermod','dvergr','caravan','picket','concord-carrier']){
            const cfg=GLB_SHIP_CONFIG[variant],bytes=await readFile(cfg.path??'assets/models/ships/'+cfg.file);
            const model=renderer.prepareGlbShip(await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),cfg,variant);
            const actor={id:'victim',variant,role:'trader',faction:'independents',position:[15,64,-32],velocity:[1,-2,3]};
            const source=renderer.createGlbShipMesh(actor,model,cfg,variant);
            source.position.fromArray(actor.position);source.rotation.set(.33,-.74,.01);
            const run=(defer,partlyPrepared,layouts=wreckLayouts)=>{
                let state=717,draws=0;
                Math.random=()=>{draws++;state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
                const factory=new ShipWreckFactory();
                try{
                    if(partlyPrepared){
                        factory.schedule(source);
                        const [key,job]=factory.jobs.entries().next().value;
                        while(!job.geometries.length)assert.equal(factory.step(key,job),false);
                    }
                    const effect=factory.create(source,actor,[],defer?layouts:undefined);
                    const section=effect.sections[0];
                    const cover=effect.releaseSection(section.key,new T.Vector3(),1,{
                        meshVerts:new Float32Array([0,0,0,1,0,0,0,1,0]),meshIndices:new Uint32Array([0,1,2])
                    });
                    const killDraws=draws,objects=[];

                    if(defer){
                        const small=['kestrel','lancer','hermod'].includes(variant);
                        assert.equal(factory.jobs.size,small?0:1,variant+' cold factory without a published model');
                    }
                    if(defer&&factory.jobs.size){
                        const [key,job]=factory.jobs.entries().next().value;
                        assert.ok(job.preview);
                        if(layouts===wreckLayouts)assert.ok(layouts[wreckLayoutKey(job.data)]??layouts[wreckLayoutKey(job.data,true)],'authored pose must hit the generated layout');
                        while(!factory.step(key,job)){}
                        assert.equal(draws,killDraws,'idle filling must not draw random numbers');
                    }
                    for(const root of [effect.object,cover.mesh])root.traverse(o=>objects.push([o.uuid,o.geometry?.uuid,o.material?.uuid,o.material?.map?.uuid]));
                    const hash=createHash('sha256');
                    for(const root of [effect.object,cover.mesh])root.traverse(o=>{
                        if(!o.geometry)return;
                        for(const key of Object.keys(o.geometry.attributes).sort()){
                            const a=o.geometry.attributes[key].array;
                            hash.update(key);hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
                        }
                    });
                    cover.dispose();effect.dispose();
                    return {killDraws,objects,hash:hash.digest('hex')};
                }finally{factory.dispose();Math.random=oldRandom;}
            };
            for(const partlyPrepared of [false,true])assert.deepEqual(run(true,partlyPrepared),run(false,partlyPrepared),variant);
            if(variant==='picket'){
                for(const [tilt,yaw] of [[0,2.1],[.43,1.58],[25*Math.PI/180,4]]){
                    source.userData.rotor.rotation.set(tilt,yaw,0,'YXZ');
                    source.userData.rotor.updateMatrix();
                    assert.deepEqual(run(true,false),run(false,false),'turning Tacita dish');
                }
            }
        }
    }finally{
        Math.random=oldRandom;
        if(oldBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=oldBitmap;
    }
});

test('first fighter death uses the exact cut buffers, material slots and UUIDs in any flight pose',async t=>{
    const bitmap=globalThis.createImageBitmap;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{if(bitmap)globalThis.createImageBitmap=bitmap;else delete globalThis.createImageBitmap;});
    const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{
        radialTexture:()=>null,wreckFactory:{schedule(){}},ensureGlbShipModel(){},createDronePorts:()=>new T.Group(),
    });
    let count=0,state=1;
    t.mock.method(Math,'random',()=>{count++;state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;});
    for(const [variant,livery] of [['kestrel','independent-bands'],['legionary','alliance'],['talon','independent-surveyor'],['lancer','original']]){
        const cfg=GLB_SHIP_CONFIG[variant],bytes=await readFile('assets/models/ships/'+cfg.file);
        const model=renderer.prepareGlbShip(await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),cfg,variant);
        const actor={id:'victim',variant,livery,faction:'independents',role:'trader',position:[2352,172,-963],velocity:[0,0,0]};
        const source=renderer.createGlbShipMesh(actor,model,cfg,variant);
        const capture=(cold,partial=false)=>{
            const factory=new ShipWreckFactory();count=0;state=812;
            try{
                if(cold){
                    factory.schedule(source);
                    const job=factory.jobs.values().next().value;
                    assert.ok(job.fighter,'idle work uses the published fighter surfaces');
                    assert.equal(job.next,0,'death precedes the first geometry allocation');
                    assert.equal(factory.cache.size,0,'first kill has no material template');
                    if(partial)while(!job.next)assert.equal(factory.step(job.data.signature,job),false);
                }
                const effect=factory.create(source,actor,[],cold?wreckLayouts:undefined);
                assert.equal(factory.jobs.size,0);
                const hash=createHash('sha256'),ids=[];
                effect.object.traverse(o=>{
                    ids.push([o.uuid,o.geometry?.uuid,o.material?.uuid]);
                    if(!o.geometry)return;
                    for(const [name,attribute] of Object.entries(o.geometry.attributes)){
                        const a=attribute.array;
                        hash.update(name);hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
                    }
                });
                effect.dispose();
                return {hash:hash.digest('hex'),ids,count};
            }finally{factory.dispose();}
        };
        const expected=capture(false);
        count=0;
        await prepareFighterWreckSurfaces(model,variant,source.userData.fractureBounds,source.userData.baseScale);
        assert.equal(count,0,'model preparation must not draw random numbers');
        source.position.fromArray(actor.position);source.rotation.set(.33,-.74,.01);source.scale.setScalar(source.userData.baseScale);
        for(const partial of [false,true])assert.deepEqual(capture(true,partial),expected,variant+' '+livery);
    }
});

test('a forecast waits for idle time, then a live pilot promotes its cuts and shares the buffers across factories',async t=>{
    const bitmap=globalThis.createImageBitmap;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{if(bitmap)globalThis.createImageBitmap=bitmap;else delete globalThis.createImageBitmap;});
    const cfg=GLB_SHIP_CONFIG.kestrel,bytes=await readFile('assets/models/ships/'+cfg.file);
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{wreckFactory:{schedule(){}},
        createDronePorts:()=>new T.Group(),radialTexture:()=>null});
    const model=r.prepareGlbShip(await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),cfg,'kestrel');
    const ship={id:'victim',variant:'kestrel',faction:'concord',role:'trader',position:[0,0,0]};
    const source=r.createGlbShipMesh(ship,model,cfg,'kestrel');
    const idle=globalThis.requestIdleCallback;
    t.after(()=>{if(idle)globalThis.requestIdleCallback=idle;else delete globalThis.requestIdleCallback;});
    let resume,background=true;
    globalThis.requestIdleCallback=fn=>{
        assert.ok(background,'a live pilot must no longer wait for idle callbacks');
        resume=fn;
    };
    const cuts=prepareFighterWreckSurfaces(model,'kestrel',source.userData.fractureBounds,source.userData.baseScale,
        undefined,()=>background);
    assert.equal(typeof resume,'function');
    background=false;
    resume();
    await cuts;
    const factories=[new ShipWreckFactory(),new ShipWreckFactory()];
    const attrs=factories.map(f=>f.prepare(source).template.sections.flatMap(s=>s.parts.map(p=>p.geometry.attributes.position)));
    const single=attrs[0].findIndex((a,i)=>a.array===attrs[1][i].array);
    assert.ok(single>=0);
    assert.notEqual(attrs[0][single],attrs[1][single],'WebGLAttributes keys on the attribute object');
    const values=attrs[1][single].array.slice();factories[0].dispose();
    assert.deepEqual(attrs[1][single].array,values);factories[1].dispose();
});

test('covered preparation waits for the final cut buffers of a large hull',async()=>{
    const source=new T.Mesh(new T.BoxGeometry(40,40,40),new T.MeshStandardMaterial());
    const factory=new ShipWreckFactory();
    factory.scheduleSlice=()=>{};
    const visual=factory.create(source,{id:'warm',position:[0,0,0]},[],{},{awaitGeometry:true});
    try{
        const [key,job]=factory.jobs.entries().next().value;
        assert.ok(visual.geometryReady instanceof Promise);
        while(!factory.step(key,job)){}
        assert.equal(await visual.geometryReady,true);
        visual.object.traverse(node=>{if(node.geometry)assert.ok(!node.geometry.userData.awaitingFracture);});
    }finally{
        visual.dispose();factory.dispose();source.geometry.dispose();source.material.dispose();
    }
});
