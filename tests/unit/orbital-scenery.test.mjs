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
        ['crownlight:crownlight','water'],['boreal:boreal','ice'],['thalassa:rimewall','ice'],['serein:serein','rock'],['siltbank:siltbank','rock']]){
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
        if(kind==='water'){
            assert.equal(shader.uniforms.cloudDrift,owner.cloudDrift);
            assert.notEqual(shader.uniforms.wind.value.x,shader.uniforms.wind.value.y);
            assert.equal(shader.uniforms.clouds,owner.cloudDeck);
            const frame=shader.uniforms.stormFrame?.value;
            assert.equal(Boolean(frame),id!=='lumen:lumen');
            if(frame)assert.ok(Math.abs(frame.determinant()-1)<1e-6);
            assert.match(shader.fragmentShader,/highShadow/);
        }else assert.equal(shader.uniforms.wind,undefined);
        assert.equal(shader.uniforms.surfaceProfile.value.y,Number(kind==='lava'));
        assert.equal(shader.uniforms.surfaceProfile.value.z,Number(id==='lumen:lumen'));
        assert.notEqual(material.customProgramCacheKey(),initial);
        const inhabited=world.surfaceLandingPortIds?.length>0;
        assert.equal(Boolean(shader.uniforms.colonyMap),inhabited,id);
        if(inhabited){
            const lamps=shader.uniforms.colonyMap.value;
            assert.equal(lamps,material.districtLights);
            assert.equal(lamps.format,THREE.RedFormat);
            assert.ok(lamps.generateMipmaps);
            assert.equal(lamps.wrapS,THREE.ClampToEdgeWrapping);
            const {data,width}=lamps.image;
            assert.ok(data.byteLength<=1024*1024);
            assert.ok(data.some(v=>v>200),id);
            assert.ok(data.slice(0,width).every(v=>v===0));
            assert.ok(data.slice(-width).every(v=>v===0));
            assert.match(shader.fragmentShader,/site.z>0/);
            if(kind==='water')assert.match(shader.fragmentShader,/dusk\*land/);
            if(id==='crownlight:crownlight'){
                // Port placement and the shader read the same green/blue
                // shoreline. Keep the pad inland even with linear filtering.
                const [x,y,z]=LOCATIONS['crownlight-city'].surfaceNormal;
                const image=map.image;
                const u=Math.atan2(z,-x)*image.width/(2*Math.PI);
                const v=Math.acos(y)*(image.height-1)/Math.PI;
                for(const row of [Math.floor(v),Math.ceil(v)])for(const col of [Math.floor(u),Math.ceil(u)]){
                    const i=4*(row*image.width+col);
                    assert.ok(image.data[i+1]>image.data[i+2],'Crownlight City must be on land');
                }
            }
            lamps.dispose();
        }
        keys.add(material.customProgramCacheKey());
        map.dispose();material.dispose();
    }
    assert.equal(keys.size,5);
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
