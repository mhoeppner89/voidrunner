import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,Mesh,PerspectiveCamera,Scene} from 'three';
import {prepareRoomViews} from '../../src/game/helixVisibility.js';
import {displayHull} from '../../src/game/helixTraffic.js';
import {Look} from '../../src/game/opusHelixKit.js';

test('room and reflection keep opposite faces, with a full mesh outside the camera bounds',()=>{
    const scene=new Scene(),camera=new PerspectiveCamera(65,1,.1,100);
    camera.position.set(0,2,8);
    const mirror={camera:new PerspectiveCamera(),sourceCamera:camera};
    const mesh=new Mesh(new BoxGeometry().translate(0,1,0));
    mesh.name='architecture';
    scene.add(mesh);
    const g=mesh.geometry;
    // The room builder merges faces into a single draw.
    g.clearGroups();
    const original=Array.from(g.index.array);
    prepareRoomViews(scene,camera,mirror,.2);
    function draw(view){
        camera.updateMatrixWorld();
        mesh.onBeforeRender(null,scene,view);
        const {start,count}=g.drawRange;
        return Array.from(g.index.array.slice(start,start+count));
    }
    const main=draw(camera),reflection=draw(mirror.camera);
    const normals=indices=>new Set(indices.map(i=>g.attributes.normal.getY(i)));
    assert.deepEqual(normals(main),new Set([1,0]));
    assert.deepEqual(normals(reflection),new Set([-1,0]));
    camera.position.x=2;
    assert.deepEqual(draw(camera),original);
    assert.deepEqual(draw(mirror.camera),original);
    camera.position.x=0;
    camera.aspect=2;
    camera.updateProjectionMatrix();
    assert.deepEqual(draw(camera),original);
    camera.aspect=1;
    camera.updateProjectionMatrix();
    assert.deepEqual(draw(camera),main);
    mirror.sourceCamera=new PerspectiveCamera();
    assert.deepEqual(draw(mirror.camera),original);
});

test('lighting is reusable within a visit and stays separate for different seating',()=>{
    const roomLights=new Map();
    function visit(lightKey){
        const look=new Look({roomLights,lightKey});
        look.light({min:[0,0,0],max:[3,3,3],cell:1},[],[]);
        const volume=look.volume;
        volume.warm.addEventListener('dispose',()=>assert.fail('freed shared lighting on room change'));
        look.dispose();
        return volume;
    }
    const bar=visit('bar');
    assert.equal(visit('bar'),bar);
    assert.notEqual(visit('occupied'),bar);
    assert.equal(roomLights.size,2);
});

test('room hulls share paint and fittings without serializing live turret data',()=>{
    const ship=new Group(),turret=new Group(),barrel=new Mesh(new BoxGeometry());
    ship.add(turret);
    turret.add(barrel);
    turret.userData.pitch=barrel;
    barrel.toJSON=()=>assert.fail('the turret would encode its textures');
    barrel.position.set(1,2,-3);
    const copy=displayHull(ship),gun=copy.children[0].children[0];
    assert.notEqual(gun,barrel);
    assert.deepEqual(gun.position,barrel.position);
    assert.equal(gun.geometry,barrel.geometry);
    assert.equal(gun.material,barrel.material);
    assert.equal(turret.userData.pitch,barrel);
    assert.equal(barrel.parent,turret);
});
