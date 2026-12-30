import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,Group,PerspectiveCamera,Vector3,Vector4} from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {closePass,FlightMotes} from '../../src/game/flightProximity.js';
import {hangarApertures} from '../../src/game/stationTraffic.js';

test('dust stays local to debris and port approaches, with no new picking surface',()=>{
    const motes=new FlightMotes(),view={camera:new PerspectiveCamera()};
    const eye=view.camera.position;
    function at(id,offset=0){
        view.activeInstanceId=id;
        eye.fromArray(LOCATIONS[id].position);
        eye.z+=offset;
        motes.update(view);
        return motes.visible;
    }
    for(const id of ['shardbelt','mourning-line','keelward:breakers-arc','farwatch:dead-transit','foundry-lanes']){
        assert.ok(at(id));
        assert.ok(!at(id,LOCATIONS[id].radius+180));
    }
    for(const id of ['azure','thunderhead-deck','pale-rings','wardline-minefield','verge-meridian-point'])
        assert.ok(!at(id));
    assert.ok(at('helix',955));
    assert.ok(!at('helix',1220));
    assert.ok(!at('blackglass'),'the moon centre is not the port');
    eye.copy(hangarApertures('blackglass')[0].center);
    motes.update(view);
    assert.ok(motes.visible);
    assert.equal(motes.material.depthWrite,false);
    assert.equal(motes.material.depthTest,true);
    motes.raycast();
    view.activeInstanceId=undefined;
    motes.update(view);
    assert.ok(!motes.visible);
});

test('motion and lighting update only uniforms, including in shadow and on leaving a flyby',()=>{
    const motes=new FlightMotes(),view={camera:new PerspectiveCamera(),activeInstanceId:'shardbelt',
        flightLighting:{daylight:1},localOptics:{glows:[]}};
    const session={save:{player:{velocity:[20,0,-160]}}};
    const eye=view.camera.position.fromArray(LOCATIONS.shardbelt.position);
    const u=motes.material.uniforms,position=motes.geometry.attributes.position;
    motes.update(view,session);
    const lit=u.tint.value.b;
    assert.deepEqual(u.velocity.value.toArray(),[20,0,-160]);
    view.flightLighting.daylight=0;
    view.localOptics.glows.push({position:new Vector4(0,0,-16,48),light:new Color(1,.2,.1)});
    eye.x+=.125;
    const old=u.eyeCell.value.x;
    motes.update(view,session);
    assert.equal(u.eyeCell.value.x-old,.125);
    assert.ok(u.tint.value.b<lit);
    assert.ok(u.lampColour.value.r>1);
    view.localOptics.glows.length=0;
    motes.update(view,session);
    assert.equal(u.lampColour.value.r,0);
    assert.equal(motes.geometry.attributes.position,position);
    assert.equal(position.version,0);
    assert.ok(new FlightMotes(true).geometry.attributes.position.count<position.count);
    for(const option of [{hyperdriveFxState:'active'},{reducedHyperdriveMotion:true},{raceSpeedIntensity:.8}]){
        motes.update({...view,...option},session);
        assert.equal(motes.visible,false);
    }
    session.save.player.dockedAt='helix';
    motes.update(view,session);
    assert.equal(motes.visible,false);
});

test('a close crossing lifts the existing wash, head-on motion and formation flight do not flare',()=>{
    const mesh=new Group(),data=mesh.userData,eye=new Vector3();
    data.enginePower=1;
    const ship={playerSensorAwareness:1};
    const sample=()=>closePass(mesh,ship,eye,1/60,true);
    mesh.position.z=-35;
    sample();
    const steady=data.closeWash;
    assert.ok(steady>0 && steady<.4);
    mesh.position.z=-32;
    sample();
    assert.equal(data.passLight,0);
    eye.x=mesh.position.x=5;
    sample();
    assert.equal(data.passLight,0);
    mesh.position.x+=2;
    sample();
    assert.ok(data.closeWash>steady*2 && data.passLight>.9);
    data.enginePower=0;
    mesh.position.x+=2;
    sample();
    assert.equal(data.closeWash,0);
    data.enginePower=1;
    ship.dark=true;
    sample();
    assert.equal(data.passLight,0);
    assert.equal(data.closeWash,0);
    ship.dark=false;
    mesh.position.x=15;
    sample();
    assert.equal(data.passLight,0,'a reacquisition cannot flash');
    closePass(mesh,ship,eye,1/60,false);
    assert.equal(data.closeWash,0);
    mesh.position.z=-220;
    sample();
    assert.equal(data.closeWash,0);
});
