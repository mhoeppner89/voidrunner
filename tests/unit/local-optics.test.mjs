import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LocalOptics,OPTICS_LIMIT,engineColumns,heatNoise,opticsShader,sphereSpan} from '../../src/game/localOptics.js';
import {createPixelResolveMaterial} from '../../src/game/pixelResolve.js';
import {createWarpLens} from '../../src/game/warpFx.js';

const ports=[[-1,0,3],[1,0,3]];
function hull(at,{power=1,radius=1,color=0xff7a3f,forward=[0,0,-1],engines=ports,...actor}={}){
    const mesh=new THREE.Group();
    mesh.position.set(...at);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),new THREE.Vector3(...forward).normalize());
    mesh.userData.engineFlares=engines.map(p=>{
        const flare=new THREE.Object3D();
        flare.position.set(...p);flare.scale.setScalar(radius);flare.userData.baseSize=radius/.55;
        mesh.add(flare);
        return flare;
    });
    Object.assign(mesh.userData,{enginePower:power,engineColor:color,cloudCoverage:1});
    mesh.presentationActor={hull:100,playerSensorAwareness:1,...actor};
    new THREE.Scene().add(mesh);
    return mesh;
}
function world(...meshes){
    const camera=new THREE.PerspectiveCamera(60,16/9,.1,80000);
    camera.updateMatrixWorld();camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    return {camera,skyTime:10,hyperdriveFxState:'none',shipMeshes:new Map(meshes.map((mesh,i)=>[i,mesh])),
        hullFlashes:{uniform:{value:[new THREE.Vector4(),new THREE.Vector4()]},sources:[]}};
}
const run=(optics,view,frames,dt=1/60)=>{for(let i=0;i<frames;i++){view.skyTime+=dt;optics.update(view);}};

test('the overlay is derived from both live resolves and shares their values',()=>{
    const lens=createWarpLens(),optics=new LocalOptics();
    for(const resolve of [createPixelResolveMaterial(),createPixelResolveMaterial({warpLens:lens}),
        createPixelResolveMaterial({shadowBloom:true,warpLens:lens})]){
        const shader=opticsShader(resolve,4,6),material=optics.material(resolve);
        assert.equal((shader.match(/void main\(\)/g)??[]).length,1);
        assert.doesNotMatch(shader,/varying/,'the bounds draw has no interpolated coordinate');
        assert.match(shader,/if\(!opticsTouched&&!glowNear\)\{discard;return;\}/);
        // The bend moves every lookup. Light joins the HDR colour before tone mapping.
        assert.ok(shader.indexOf('bendHeat();')<shader.indexOf('filteredScene(depth);'));
        assert.ok(shader.indexOf('colour=addGlow(colour,depth);')<shader.indexOf('colour=sRGBTransferOETF(neutral'));
        assert.equal(material.uniforms.tScene,resolve.uniforms.tScene);
        assert.equal(material.uniforms.tDepth,resolve.uniforms.tDepth);
        assert.equal(material.uniforms.uExposure,resolve.uniforms.uExposure);
        assert.deepEqual(material.defines,resolve.defines);
        assert.equal(optics.material(resolve),material);
        resolve.dispose();
    }
    assert.throws(()=>opticsShader({fragmentShader:'void main(){}'},4,6),/lost its place/);
    optics.dispose();
});

test('heat noise tiles and spans both directions',()=>{
    const map=heatNoise(64),{data}=map.image;
    const at=(x,y)=>data[((y&63)*64+(x&63))*4];
    let inside=0,seam=0,low=255,high=0;
    for(let y=0;y<64;y++){
        for(let x=0;x<64;x++){low=Math.min(low,at(x,y));high=Math.max(high,at(x,y));if(x<63)inside=Math.max(inside,Math.abs(at(x+1,y)-at(x,y)));}
        seam=Math.max(seam,Math.abs(at(64,y)-at(63,y)));
    }
    assert.ok(seam<=inside,'no visible line where the noise repeats');
    assert.ok(low<40&&high>215);
    map.dispose();
});

test('sphere bounds contain the projected sphere ahead, beside and around the eye',()=>{
    const out=[0,0],scale=1.7;
    for(const [x,z,radius] of [[0,50,10],[30,40,15],[-40,40,20],[3,5,2]]){
        assert.equal(sphereSpan(x,z,radius,scale,out),true);
        for(let a=0;a<Math.PI*2;a+=.1){
            const px=x+Math.cos(a)*radius,pz=z+Math.sin(a)*radius;
            if(pz<.05)continue;
            const p=Math.max(-1,Math.min(1,px/pz*scale));
            assert.ok(p>=out[0]-1e-6&&p<=out[1]+1e-6,[x,z,radius,a].join());
        }
    }
    assert.equal(sphereSpan(0,2,5,scale,out),true);
    assert.deepEqual(out,[-1,1]);
    assert.equal(sphereSpan(0,-50,10,scale,out),false,'behind the pilot');
    assert.equal(sphereSpan(200,20,5,scale,out),false,'outside the view');
});

test('nozzles merge into at most two columns that follow the hull frame',()=>{
    const one=engineColumns(hull([0,0,0],{engines:[[-.5,0,3],[.5,0,3]]}));
    assert.equal(one.length,1);
    assert.ok(Math.abs(one[0].x)<1e-6&&one[0].r>1);
    const wide=hull([0,0,0],{engines:[[-6,0,3],[-5,0,3],[5,0,3],[6,0,3]]}),two=engineColumns(wide);
    assert.equal(two.length,2);
    assert.deepEqual(two.map(c=>c.x),[-5.5,5.5]);
    assert.equal(engineColumns(wide),two,'measured once per mesh');
    assert.equal(engineColumns(hull([0,0,0],{engines:[]})).length,0);
});

test('a nearby drive bends the air and lights its surroundings from behind the nozzle',()=>{
    const optics=new LocalOptics(),ship=hull([4,0,-40]),view=world(ship);
    run(optics,view,40);
    assert.equal(optics.glows.length,1);
    assert.ok(optics.plumes>=1&&optics.bounds.length>=1);
    const at=optics.uniforms.plumeAt.value[0],axis=optics.uniforms.plumeAxis.value[0],lamp=optics.glows[0];
    assert.ok(Math.abs(at.z+37)<.01,'the column starts at the nozzle');
    assert.ok(axis.z>.999&&axis.w>7,'and runs aft');
    assert.ok(lamp.position.z>at.z);
    assert.ok(lamp.light.r>lamp.light.b*3,'the light carries the engine colour');
    const bright=lamp.light.r;
    ship.userData.enginePower=.2;run(optics,view,2);
    assert.ok(optics.glows[0].light.r<bright*.4);
    ship.position.z=-3000;run(optics,view,60);
    assert.equal(optics.glows.length+optics.plumes+optics.bounds.length,0,'a distant ship is free');
    optics.dispose();
});

test('hidden, dark, dead and unknown ships never give themselves away',()=>{
    for(const actor of [{dark:true},{poweredDown:true},{derelict:true},{playerSensorAwareness:0},{hull:0},{power:0}]){
        const optics=new LocalOptics(),view=world(hull([0,0,-40],actor));
        run(optics,view,40);
        assert.equal(optics.bounds.length,0,JSON.stringify(actor));
        optics.dispose();
    }
    const optics=new LocalOptics(),ship=hull([0,0,-40]),view=world(ship);
    ship.visible=false;run(optics,view,40);
    assert.equal(optics.bounds.length,0);
    ship.visible=true;ship.userData.cloudCoverage=0;run(optics,view,40);
    assert.equal(optics.bounds.length,0,'opaque gas hides the exhaust too');
    optics.dispose();
});

test('a crowd shares fixed slots and hands them over gradually',()=>{
    for(const phone of [false,true]){
        const limit=OPTICS_LIMIT[phone?'phone':'desktop'],optics=new LocalOptics({phone});
        const crowd=Array.from({length:12},(_,i)=>hull([i*4-22,0,-40-i*3])),view=world(...crowd);
        run(optics,view,60);
        assert.equal(optics.glows.length,limit.ships);
        assert.ok(optics.plumes<=limit.ships*2);
        assert.ok(optics.bounds.length<=limit.ships*3+2);
        const held=optics.slots.map(slot=>slot.mesh);
        run(optics,view,30);
        assert.deepEqual(optics.slots.map(slot=>slot.mesh),held,'a steady crowd never trades lights');
        // A newcomer passes close. It waits for the slot it displaces.
        const near=hull([0,0,-14]);view.shipMeshes.set('near',near);
        view.skyTime+=1/60;optics.update(view);
        assert.ok(!optics.slots.some(slot=>slot.mesh===near));
        run(optics,view,60);
        assert.ok(optics.slots.find(slot=>slot.mesh===near).level>.4);
        const slot=optics.slots.find(slot=>slot.mesh===near);
        near.removeFromParent();view.shipMeshes.delete('near');run(optics,view,1);
        assert.notEqual(slot.mesh,near,'a removed hull is released at once');
        optics.dispose();
    }
});

test('explosions reuse the two blast slots and tint a breach blue',()=>{
    const optics=new LocalOptics(),view=world();
    view.hullFlashes.uniform.value[0].set(5,2,-60,1);
    view.hullFlashes.sources=[{object:{scale:{x:1.6}},variant:'fireball'}];
    run(optics,view,1);
    assert.equal(optics.glows.length,1);
    assert.ok(optics.glows[0].light.r>optics.glows[0].light.b);
    view.hullFlashes.sources[0].variant='breach';run(optics,view,1);
    assert.ok(optics.glows[0].light.b>optics.glows[0].light.r);
    view.hullFlashes.uniform.value[0].w=0;run(optics,view,1);
    assert.equal(optics.bounds.length,0);
    optics.dispose();
});

test('the drive, the gate glass and reduced effects take over cleanly',()=>{
    const optics=new LocalOptics(),view=world(hull([4,0,-40]));
    run(optics,view,40);
    view.hyperdriveFxState='engage';run(optics,view,1);
    assert.ok(optics.presence>0&&optics.presence<1);
    run(optics,view,10);
    assert.equal(optics.bounds.length,0);
    view.hyperdriveFxState='none';run(optics,view,40);
    assert.ok(optics.bounds.length>0);
    view.gateCoversSky=true;run(optics,view,1);
    assert.equal(optics.bounds.length,0);
    view.gateCoversSky=false;run(optics,view,40);
    view.warpLens={uniforms:{warp:{value:new THREE.Vector4(.1,0,0,0)}}};run(optics,view,1);
    assert.equal(optics.bounds.length,0);
    view.warpLens=undefined;view.reducedHyperdriveMotion=true;run(optics,view,40);
    assert.equal(optics.plumes,0,'no shimmer');
    assert.equal(optics.glows.length,1,'steady light stays');
    optics.dispose();
});

test('overlapping bounds join without losing area',()=>{
    const optics=new LocalOptics();
    const rects=[[-.5,-.5,.1,.1],[-.4,-.4,.2,.2],[.6,.6,.9,.9],[-.45,-.45,0,0]];
    optics.bounds=rects.map(r=>Float32Array.from(r));
    optics.packBounds();
    assert.equal(optics.bounds.length,2);
    for(const r of rects)assert.ok(optics.bounds.some(b=>b[0]<=r[0]+1e-6&&b[1]<=r[1]+1e-6&&b[2]>=r[2]-1e-6&&b[3]>=r[3]-1e-6));
    optics.dispose();
});

test('the overlay joins one resolve call, warms once and costs nothing in empty space',()=>{
    const optics=new LocalOptics(),resolve=createPixelResolveMaterial(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),resolve);
    // Compiling ahead of time must not count as the first draw.
    const compiled=optics.attach(quad,false);
    assert.equal(compiled.material,optics.material(resolve));
    compiled.removeFromParent();
    const warm=optics.attach(quad);
    assert.equal(warm.parent,quad);
    assert.equal(warm.geometry.instanceCount,1);
    assert.ok([...optics.boundsData.array].every(v=>v===0),'the warm-up covers no pixel');
    warm.removeFromParent();
    assert.equal(optics.attach(quad),undefined);
    assert.equal(quad.children.length,0);
    const view=world(hull([4,0,-40]));run(optics,view,40);
    const live=optics.attach(quad);
    assert.equal(live,warm);
    assert.equal(live.geometry.instanceCount,optics.bounds.length);
    let released=0;
    const material=optics.material(resolve);
    material.addEventListener('dispose',()=>released++);
    live.geometry.addEventListener('dispose',()=>released++);
    optics.uniforms.heatField.value.addEventListener('dispose',()=>released++);
    optics.dispose();
    assert.equal(released,3);
    assert.equal(live.parent,null);
    resolve.dispose();quad.geometry.dispose();
});
