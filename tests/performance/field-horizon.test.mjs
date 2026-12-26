import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FieldHorizon} from '../../src/game/fieldHorizon.js';
import {SHARDBELT_VISIBILITY_RANGE} from '../../src/game/asteroidTerrain.js';
import {GRAVEYARD_MODEL_WRECKS} from '../../src/game/graveyardLayout.js';
import {LOCATIONS} from '../../src/game/data.js';

function setup(){
    const terrain=new THREE.Group(), rock=new THREE.Mesh();
    terrain.add(rock);
    return new FieldHorizon(terrain,[]);
}

test('the Crown shares its last pixels with the real rocks across the old culling boundary',()=>{
    const h=setup(),edge=SHARDBELT_VISIBILITY_RANGE;
    const shader={uniforms:{},fragmentShader:'void main() {'};
    h.crown.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.lodLower,h.close);
    assert.ok(h.crown.geometry.index.count<2400*3);
    for(const scale of [10,1.001,1,.95,.82,.71,.2,0]){
        h.approachCrown((scale*edge)**2);
        if(scale>=1)assert.equal(h.close.value,0);
        else if(scale<=.72)assert.equal(h.close.value,1);
        else assert.ok(h.close.value>0&&h.close.value<1);
        assert.equal(h.crown.visible,h.close.value<1);
    }
});

test('each distant wreck keeps its real position and swaps through the collision hull without losing a pixel',()=>{
    const h=setup(),{mesh,draw,wrecks}=h.field;
    assert.equal(wrecks.size,GRAVEYARD_MODEL_WRECKS.length);
    const all={intersectsSphere:()=>true};
    draw(all);
    const version=mesh.geometry.index.version;
    draw(all);
    assert.equal(mesh.geometry.index.version,version,'steady views do not upload again');
    assert.equal(mesh.geometry.drawRange.count,mesh.geometry.index.count);
    let farCount=mesh.geometry.index.count;
    for(const cfg of GRAVEYARD_MODEL_WRECKS){
        const row=wrecks.get(cfg.id);
        const center=new THREE.Vector3(...cfg.local).add(new THREE.Vector3(...LOCATIONS['mourning-line'].position));
        assert.ok(center.distanceTo(row.bounds.center)<1e-4);
        const sample=collision=>{
            const hull=new THREE.Mesh();
            hull.userData.collisionWreck=collision;
            hull.name=cfg.id;
            h.bind(hull,collision);
            const shader={uniforms:{},fragmentShader:'void main() {'};
            hull.material.onBeforeCompile(shader);
            return {hull,...shader.uniforms};
        };
        const proxy=sample(true),full=sample(false);
        assert.equal(proxy.lodLower,full.lodUpper);
        h.approachWreck(proxy.hull,1,400,.75,1);
        assert.equal(row.loaded.value,0);
        assert.ok(proxy.hull.visible);
        for(const t of [0,.15,.4,.7,1]){
            h.approachWreck(full.hull,1,400,.75,t);
            for(let i=0;i<16;i++){
                const rank=(i+.5)/16;
                const visible=shader=>rank>=shader.lodLower.value && rank<shader.lodUpper.value;
                assert.equal(Number(visible(proxy))+Number(visible(full))+Number(rank>=row.close.value),1);
            }
        }
        h.approachWreck(full.hull,1,400,1,1);
        farCount-=row.end-row.start;
        draw(all);
        assert.equal(mesh.geometry.drawRange.count,farCount);
    }
    assert.equal(mesh.visible,false);
    for(const row of wrecks.values())row.close.value=0;
    draw({intersectsSphere:()=>false});
    assert.equal(mesh.visible,false);
    draw(all);
    assert.equal(mesh.geometry.drawRange.count,mesh.geometry.index.count);
});

test('sister wrecks can fade independently without compiling the same plating hook twice',async()=>{
    const {installWreckDrawRanges}=await import('../../src/game/graveyardArt.js');
    const horizon=setup(),camera=new THREE.Camera();
    const draw={renderBufferDirect(_c,_s,_geometry,paint){
        const shader={uniforms:{},fragmentShader:'void main() {'};
        paint.onBeforeCompile(shader);
        assert.equal(shader.fragmentShader.match(/uniform float lodLower/g)?.length,1);
        return shader.uniforms.lodUpper.value;
    }};
    installWreckDrawRanges(draw,camera);
    const first=new THREE.Mesh(),second=first.clone();
    const submit=hull=>draw.renderBufferDirect(camera,null,hull.geometry,hull.material,hull);
    first.name=GRAVEYARD_MODEL_WRECKS[0].id;
    second.name=GRAVEYARD_MODEL_WRECKS[1].id;
    horizon.bind(first,false);
    horizon.bind(second,false);
    assert.equal(first.material,second.material);
    horizon.approachWreck(first,1,400,1,.25);
    horizon.approachWreck(second,1,400,1,.9);
    assert.equal(submit(first),.25);
    assert.equal(submit(second),.9);
    assert.equal(submit(first),.25);
    horizon.approachWreck(second,1,400,1,.25);
    assert.equal(submit(second),.25);
    let disposed=0;
    second.wreckFinish.finish.addEventListener('dispose',()=>disposed++);
    first.material.dispose();
    assert.equal(disposed,1);
});
