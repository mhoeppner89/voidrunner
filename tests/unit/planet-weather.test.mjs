import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {cloudDriftAt,lightWorld} from '../../src/game/environmentDetail.js';
import {cyclones,winds,updateAzureStorm,updateStormFlash} from '../../src/game/planetWeather.js';
import {ChartedSurface} from '../../src/game/marchScenery.js';
import {finishStartupWork} from '../../src/game/startupWork.js';

test('fronts, cirrus and storms complete whole cycles at the shared clock wrap',()=>{
    assert.equal(cloudDriftAt(2700),0);
    for(const [id,[lower,upper]] of Object.entries(winds)){
        assert.ok(LOCATIONS[id]);
        assert.notEqual(lower,upper);
        assert.ok(Number.isInteger(lower)&&Number.isInteger(upper));
        if(cyclones[id])assert.ok(Number.isInteger(cyclones[id][3]));
    }
    const owner={},material=new THREE.MeshStandardMaterial();
    lightWorld(material,'azure',[0,0,1],owner);
    const shader={...THREE.ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.stormFrame,owner.azureStormFrame);
    assert.equal(shader.uniforms.stormFlash,owner.stormFlash);
    const {data,width}=owner.cloudGrain.image;
    const alpha=(x,y)=>data[4*(y*width+x)+3];
    assert.equal(alpha(64,64),0,'clear eye');
    for(let i=0;i<width;i++){
        assert.equal(alpha(i,0)+alpha(i,width-1)+alpha(0,i)+alpha(width-1,i),0,'no wrap at tile edge');
    }
    assert.ok(Array.from({length:16},(_,i)=>alpha(64+i,64)).some(a=>a>160),'dense eyewall');
    material.districtLights.dispose();owner.cloudGrain.dispose();owner.settlements.dispose();material.dispose();
});

test('Azure’s eye moves west and curves south without jumping at the clock wrap',()=>{
    const frame=new THREE.Matrix3();
    const eye=seconds=>{
        updateAzureStorm(frame,cloudDriftAt(seconds));
        assert.ok(Math.abs(frame.determinant()-1)<1e-6);
        return new THREE.Vector3().setFromMatrix3Column(frame.transpose(),2);
    };
    const origin=eye(0),later=eye(60);
    const east=new THREE.Vector3(origin.z,0,-origin.x).normalize();
    assert.ok(later.dot(east)<-.07);
    assert.ok(later.y<origin.y);
    assert.ok(eye(120).y-later.y<later.y-origin.y);
    assert.ok(eye(2699.99).distanceTo(origin)<.0001);
    assert.deepEqual(eye(2700),origin);
});

test('lightning is transient, independent of frame rate and silenced by reduced motion',()=>{
    const v=new THREE.Vector3();
    const peak=updateStormFlash(v,4.09,false).clone();
    assert.ok(peak.z>.95&&Math.hypot(peak.x,peak.y)<.3);
    assert.equal(updateStormFlash(v,4.09,true).z,0);
    assert.equal(updateStormFlash(v,4.65,false).z,0);
    assert.deepEqual(updateStormFlash(v,4.09,false),peak);
    assert.notEqual(updateStormFlash(v,14.09,false).x,peak.x);
});

test('the giant wind follows the painted vortex and leaves rocky portraits fixed',()=>{
    const owner={};
    for(const id of ['crosswind:bale','meridian:cordon','keelward:hinge']){
        const surface=new ChartedSurface(LOCATIONS[id]),material=new THREE.MeshStandardMaterial();
        finishStartupWork(surface.prepare(()=>false));
        surface.attach({material});
        lightWorld(material,id,[0,0,1],owner);
        const shader={...THREE.ShaderLib.standard,uniforms:{}};
        material.onBeforeCompile(shader);
        const {jetEye,jetSpeed,cloudDrift}=shader.uniforms;
        if(id==='keelward:hinge'){
            assert.equal(jetEye,undefined);
            assert.equal(cloudDrift,undefined);
        }else{
            assert.equal(cloudDrift,owner.cloudDrift);
            assert.equal(jetSpeed.value.x,id==='crosswind:bale'?2:1);
            assert.ok(jetEye.value.z>jetEye.value.w);
            if(id==='crosswind:bale'){
                assert.equal(jetEye.value.x,148/180);
                assert.equal(jetEye.value.y,.5+25/180);
            }
        }
        material.map.dispose();material.dispose();
    }
});
