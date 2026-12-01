import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {buildWreckLayouts} from '../../tools/assets/generate-wreck-layouts.mjs';
import {ShipWreckFactory} from '../../src/game/shipWreckFx.js';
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
        for(const variant of ['hermod','dvergr','caravan','picket','concord-carrier']){
            const cfg=GLB_SHIP_CONFIG[variant],bytes=await readFile(cfg.path??'assets/models/ships/'+cfg.file);
            const model=renderer.prepareGlbShip(await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),cfg,variant);
            const actor={id:'victim',variant,role:'trader',faction:'independents',position:[15,64,-32],velocity:[1,-2,3]};
            const source=renderer.createGlbShipMesh(actor,model,cfg,variant);
            source.position.fromArray(actor.position);source.rotation.set(.33,-.74,.01);
            const run=(defer,partlyPrepared)=>{
                let state=717,draws=0;
                Math.random=()=>{draws++;state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
                const factory=new ShipWreckFactory();
                try{
                    if(partlyPrepared){
                        factory.schedule(source);
                        const [key,job]=factory.jobs.entries().next().value;
                        while(!job.geometries.length)assert.equal(factory.step(key,job),false);
                    }
                    const effect=factory.create(source,actor,[],defer?wreckLayouts:undefined);
                    const killDraws=draws,objects=[];
                    effect.object.traverse(o=>objects.push([o.uuid,o.geometry?.uuid,o.material?.uuid,o.material?.map?.uuid]));
                    if(defer){
                        assert.equal(factory.jobs.size,1,variant+' must take the cold flight path');
                        const [key,job]=factory.jobs.entries().next().value;
                        assert.ok(job.preview);
                        while(!factory.step(key,job)){}
                        assert.equal(draws,killDraws,'idle filling must not draw random numbers');
                    }
                    const hash=createHash('sha256');
                    effect.object.traverse(o=>{
                        if(!o.geometry)return;
                        for(const key of Object.keys(o.geometry.attributes).sort()){
                            const a=o.geometry.attributes[key].array;
                            hash.update(key);hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
                        }
                    });
                    effect.dispose();
                    return {killDraws,objects,hash:hash.digest('hex')};
                }finally{factory.dispose();Math.random=oldRandom;}
            };
            for(const partlyPrepared of [false,true])assert.deepEqual(run(true,partlyPrepared),run(false,partlyPrepared),variant);
        }
    }finally{
        Math.random=oldRandom;
        if(oldBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=oldBitmap;
    }
});
