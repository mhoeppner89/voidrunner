import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {buildWreckLayouts} from '../../tools/assets/generate-wreck-layouts.mjs';
import {ShipWreckFactory,wreckLayoutKey} from '../../src/game/shipWreckFx.js';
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
                        assert.equal(factory.jobs.size,1,variant+' must take the cold flight path');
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
