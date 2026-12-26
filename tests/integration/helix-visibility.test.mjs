import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,Mesh,PerspectiveCamera,Scene,Vector3} from 'three';
import {prepareRoomViews} from '../../src/game/helixVisibility.js';
import {displayHull,HelixTraffic} from '../../src/game/helixTraffic.js';
import {Look,Mirror} from '../../src/game/opusHelixKit.js';

test('a late freighter waits off camera and the showroom is ready on first paint',async()=>{
    const manager=new HelixTraffic(),scene=new Scene(),camera=new PerspectiveCamera(60,2,.1,500);
    const lane=manager.createLane(scene,false,true,()=>{},'helix');
    const [craft,display]=lane.children;
    const hull=()=>new Group().add(new Mesh(new BoxGeometry(4,2,8)));
    let delivery;
    manager.load=id=>id===display.name?Promise.resolve(hull()):new Promise(resolve=>{delivery=resolve;});
    await manager.activate(lane);
    assert.equal(display.children.length,1);
    craft.position.set(0,0,-20);
    manager.admitTraffic(camera,false);
    delivery(hull());
    await Promise.resolve();
    assert.equal(craft.children.length,1);
    assert.equal(craft.visible,false);
    craft.position.x=24; // centre outside the frame, stern still visible
    manager.admitTraffic(camera,false);
    assert.equal(craft.visible,false);
    craft.position.x=40;
    manager.admitTraffic(camera,false);
    assert.equal(craft.visible,true);
    craft.position.x=0;
    manager.admitTraffic(camera,false);
    assert.equal(craft.visible,true);
});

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

test('deck reflections retain every row reachable by the camera and wet surface taps',()=>{
    const scene=new Scene(),view=new PerspectiveCamera(38,2,.1,500);
    const deck=new Mesh(new BoxGeometry(42,.1,40));
    scene.add(deck);
    const look={material:()=>deck.material,uniforms:{uRes:{value:new Vector3()},uLite:{value:0}}};
    const mirror=new Mirror(look,deck);
    const main={width:908,height:432};
    let active=main;
    const renderer={getRenderTarget:()=>active,setRenderTarget:t=>active=t,shadowMap:{},render:()=>{}};
    const point=new Vector3();
    for(const angle of [0,.08,-.13]){
        view.position.set(.9,4,12);
        view.lookAt(0,3,-2);
        view.rotateZ(angle);
        scene.updateMatrixWorld(true);view.updateMatrixWorld();
        scene.onBeforeRender(renderer,scene,view);
        const {height,scissor,scissorTest}=mirror.target;
        assert.equal(active,main);
        assert.ok(scissorTest && scissor.w<height*.8);
        for(let x=-21;x<=21;x++)for(let z=-20;z<12;z++){
            point.set(x,.05,z).project(view);
            if(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1)continue;
            assert.ok(((point.y+1)*.5+.03875)*height+1<=scissor.w);
        }
    }
    view.position.y=-1;view.updateMatrixWorld();
    scene.onBeforeRender(renderer,scene,view);
    assert.equal(mirror.target.scissorTest,false);
    mirror.dispose();
});

test('a missed shipyard warmup leaves the hull available for a later retry',async t=>{
    const manager=new HelixTraffic();
    let attempts=0;
    t.mock.method(globalThis,'fetch',async()=>{attempts++;return new Response(null,{status:503});});
    t.mock.method(console,'warn',()=>{});
    const first=manager.load('speedster');
    assert.equal(first,manager.load('speedster'));
    assert.equal(await first,null);
    assert.equal(manager.models.has('speedster'),false);
    assert.equal(await manager.load('speedster'),null);
    assert.equal(attempts,2);
});
