import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WebGLPrograms} from 'three/src/renderers/webgl/WebGLPrograms.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {applyFleetPaint} from '../../src/game/fleetPaint.js';
import {setCoverage} from '../../src/game/hullPresentation.js';
import {HullFlashes} from '../../src/game/flightArt.js';
import {finishFlightHull as finishHull} from '../../src/game/battleScars.js';

test('traffic submits the full Three program key for both coverages of each painted UV layout',async()=>{
    const r=Object.create(SpaceRenderer.prototype),template=new THREE.Group(),stage=new THREE.Group();
    const geometry=new THREE.BoxGeometry();geometry.computeTangents();
    geometry.setAttribute('uv1',geometry.attributes.uv.clone());
    for(const channel of [0,1]){
        const map=new THREE.Texture();map.channel=channel;
        const material=new THREE.MeshStandardMaterial({map,normalMap:map});
        material.name='Hull plating';
        template.add(new THREE.Mesh(geometry,material));
    }
    // Same texture layout as the plating, but the glass draws a recessed
    // cabin. The pilot can jump away while that ship is still fading in.
    const glass=template.children[0].material.clone();
    glass.name='VR_Canopy_demon';
    template.add(new THREE.Mesh(geometry,glass));
    const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0,0.001);
    const lights={directional:[{},{}],hemi:[{}],directionalShadowMap:[{}],
        point:[],spot:[],spotLightMap:[],rectArea:[],pointShadowMap:[],spotShadowMap:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};
    const renderer={getRenderTarget:()=>({}),outputColorSpace:THREE.SRGBColorSpace,
        state:{buffers:{depth:{getReversed:()=>true}}},shadowMap:{enabled:true,type:THREE.PCFSoftShadowMap}};
    const maps={get:v=>v},programs=WebGLPrograms(renderer,maps,maps,{has:()=>false},{precision:'highp',vertexTextures:true},{},{numPlanes:0,numIntersection:0});
    const key=mesh=>programs.getProgramCacheKey(programs.getParameters(mesh.material,lights,[{}],scene,mesh));
    r.hullFlashes=new HullFlashes();
    r.touchDevice=true;
    r.prepareTrafficWarmup(stage,[['demon',template]]);
    const submitted=new Set();
    r.renderer={render(){}};
    r.uploadPreparedMeshes=async meshes=>{for(const mesh of meshes)submitted.add(key(mesh));};
    await r.prepareTrafficBuffers(stage);
    const cuts=stage.children.filter(mesh=>mesh.userData.wreckPaintWarmup);
    assert.ok(cuts.length>0);
    for (const cut of cuts) {
        assert.ok(submitted.has(key(cut)), 'draw the cut paint before the first breakup');
        assert.ok(cut.geometry.attributes.wreckSourcePosition);
        assert.equal(cut.userData.borrowedWarmupGeometry,false);
    }
    const live=template.clone(true);applyFleetPaint(live,'demon',{id:'hull',faction:'independents'});
    live.traverse(node=>finishHull(node.material,r.hullFlashes));
    const actual=new Set();
    for(const coverage of [.5,1]){
        setCoverage(live,coverage,true);
        for(const mesh of live.children){actual.add(key(mesh));assert.ok(submitted.has(key(mesh)));}
    }
    assert.equal(actual.size,6);
    // Shared fixtures link with the initial scene, outside per-hull uploads.
    const shared=new Set(),turret=r.createMountedTurret('pdc','S');
    stage.traverse(mesh=>{
        if(mesh.isMesh && mesh.material?.isMeshStandardMaterial && !mesh.userData.borrowedWarmupGeometry)shared.add(key(mesh));
    });
    for (const coverage of [.5,1]) {
        setCoverage(turret,coverage,true);
        turret.traverse(part=>{
            if(part.isMesh)assert.ok(shared.has(key(part)),'missing point defence program at '+coverage);
        });
    }
    const drone=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
    setCoverage(drone,.5);
    assert.ok(shared.has(key(drone)),'the drone proxy fade survives disposal of the first real proxy');
    const map=new THREE.Texture();
    const freighter=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({
        vertexColors:true,map,normalMap:map,metalnessMap:map,roughnessMap:map,emissiveMap:map,
    }));
    freighter.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(24*3).fill(1),3));
    finishHull(freighter.material,r.hullFlashes);
    for (const opacity of [1,.5]){
        setCoverage(freighter,opacity,true);
        assert.ok(submitted.has(key(freighter)),'merchant paint without vertex tangents at '+opacity);
    }
});

test('gate traffic loads one hull at a time and leaves the rest alone after disarming',async()=>{
    const r=Object.create(SpaceRenderer.prototype), loads=[];
    let done;
    r.glbShipModels=new Map([['legionary',{}]]);
    r.glbShipLoading=new Map();
    r.armedJumpPointId='verge-meridian-point';
    r.ensureGlbShipModel=(id,low)=>{
        loads.push([id,low]);
        r.glbShipLoading.set(id,new Promise(resolve=>{done=resolve;}));
    };
    const pending=r.prepareGateTraffic(r.armedJumpPointId,['legionary','aegir-beta','lancer']);
    assert.deepEqual(loads,[['aegir-beta',true]]);
    r.armedJumpPointId=undefined;
    done();
    await pending;
    assert.deepEqual(loads,[['aegir-beta',true]]);
});

test('a linked Arena batch lets incoming hulls submit before its first native draw',async()=>{
    const r=Object.create(SpaceRenderer.prototype),mesh=new THREE.Mesh();
    let compiled=0,drawn=0,release;
    const canDraw=new Promise(resolve=>{release=resolve;});
    r.scene=new THREE.Scene();
    r.sunLight=new THREE.DirectionalLight();
    r.renderer={shadowMap:{enabled:false},getRenderTarget(){},setRenderTarget(){},
        compile(){compiled++;return new Set();}};
    r.uploadTrafficBufferSlice=()=>{drawn++;};
    const task=r.prepareArenaBatch([mesh],[],undefined,{},()=>false,canDraw);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(compiled,1);
    assert.equal(drawn,0);
    release(true);
    assert.equal(await task,true);
    assert.equal(drawn,1);
});
