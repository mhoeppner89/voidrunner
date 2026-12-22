import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LOCATIONS,sunPositionForSystem} from '../../src/game/data.js';
import {ChartedSurface} from '../../src/game/marchScenery.js';
import {lightWorld} from '../../src/game/environmentDetail.js';
import {finishStartupWork} from '../../src/game/startupWork.js';
import {orbitalBands} from '../../src/game/paleRingBands.js';
import {createOrbitalRing} from '../../src/game/paleRingScenery.js';

test('charted surfaces resume painting, share one grain tile and retain biome masks',()=>{
    const owner={},keys=new Set();
    for(const [id,kind] of [['triskel:brim','lava'],['vireo:vireo','water'],['lumen:lumen','water'],
        ['thalassa:rimewall','ice'],['serein:serein','rock'],['siltbank:siltbank','rock']]){
        const world=LOCATIONS[id],surface=new ChartedSurface(world),material=new THREE.MeshStandardMaterial();
        lightWorld(material,id,sunPositionForSystem(world.systemId),owner);
        const initial=material.customProgramCacheKey();
        const work=surface.prepare(()=>false);
        assert.equal(work.next().done,false);
        work.return();
        assert.equal(surface.attach({material}),false);
        finishStartupWork(surface.prepare(()=>false));
        assert.ok(surface.attach({material}));
        const map=material.map,{data,width,height}=map.image;
        assert.equal(map.userData.terrain,kind);
        assert.equal(map.wrapS,THREE.RepeatWrapping);
        assert.ok(map.flipY&&map.generateMipmaps);
        assert.ok(data.byteLength<=512*256*4);
        const mask=new Set();
        for(let i=3;i<data.length;i+=4)mask.add(data[i]);
        assert.ok(mask.size>30,id);
        for(const row of [0,height-1]){
            const start=row*width*4;
            for(let i=0;i<width*4;i++)assert.equal(data[start+i],data[start+i%4],id+' polar seam');
        }
        const shader={...THREE.ShaderLib.standard,uniforms:{}};
        material.onBeforeCompile(shader);
        assert.equal(shader.uniforms.cloudGrain.value,owner.cloudGrain);
        assert.equal(shader.uniforms.surfaceProfile.value.y,Number(kind==='lava'));
        assert.equal(shader.uniforms.surfaceProfile.value.z,Number(id==='lumen:lumen'));
        assert.notEqual(material.customProgramCacheKey(),initial);
        keys.add(material.customProgramCacheKey());
        map.dispose();material.dispose();
    }
    assert.equal(keys.size,2);
    owner.cloudGrain.dispose();
});

test('each ring has vertical depth, local scattering and shared shadow samples',()=>{
    const fields=Object.values(LOCATIONS).filter(l=>l.ringOuterRadius);
    assert.deepEqual(fields.map(l=>l.id).sort(),Object.keys(orbitalBands).sort());
    for(const field of fields){
        const host=LOCATIONS[field.parentId],style=orbitalBands[field.id];
        const ring=createOrbitalRing(host,field,sunPositionForSystem(field.systemId),true);
        const [haze,chips,chunks]=ring.children,mist=ring.children.at(-2);
        assert.equal(haze.material.uniforms.bands,ring.shadowProfile.map);
        assert.equal(mist.material.uniforms.bands,ring.shadowProfile.map);
        assert.equal(haze.material.depthWrite,false);
        assert.equal(haze.material.depthTest,true);
        const {data,width}=haze.material.map.image;
        for(let i=0;i<width;i++){
            const tau=style.depth((i+.5)/width);
            assert.ok(tau>=0&&tau<=2);
            assert.ok(Math.abs(data[i*4]-127*tau)<=.51);
        }
        const eye=new THREE.Vector3(...field.position);
        ring.userData.update(eye,0,'low',.7);
        assert.ok(!haze.visible&&mist.visible&&chips.visible&&chunks.visible);
        assert.ok(chips.count<=135&&chunks.count<=35);
        const hits=[];
        ring.traverse(mesh=>mesh.raycast?.(new THREE.Raycaster(),hits));
        assert.equal(hits.length,0);
        eye.y+=1500;
        ring.userData.update(eye,0,'high',1);
        assert.ok(haze.visible&&mist.visible);
        const draw=haze.geometry.drawRange.count;
        eye.y+=12000;
        ring.userData.update(eye,0,'high',1);
        assert.ok(haze.visible&&!mist.visible&&!chips.visible&&!chunks.visible);
        if(field.id!=='pale-rings')assert.equal(haze.geometry.drawRange.count*3,draw);
    }
    assert.equal(orbitalBands['ringflame:crucible-rings'].depth(.741),0);
    assert.equal(orbitalBands['braidwater:the-braids'].depth(.5),0);
});
