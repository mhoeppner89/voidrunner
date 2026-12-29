import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,DataUtils,Group,Mesh,PerspectiveCamera,Scene,Vector3} from 'three';
import {roomViewSteps} from '../../src/game/helixVisibility.js';
import {displayHull,HelixTraffic} from '../../src/game/helixTraffic.js';
import {Build,paint,finishBuild,Look,Mirror} from '../../src/game/opusHelixKit.js';

test('room geometry preserves precision, winding and expression ranges across blocks',()=>{
    const b=new Build(),coat=paint(0x3579b1,3,.5,.08);
    const put=(x,y)=>b.v(x,y,0,0,0,1,.25,.75,coat);
    for(let i=0;i<511;i++)put(i,i);
    b.lightLift=.6;
    const a=put(1,0),c=put(2,0),d=put(1,1);
    assert.deepEqual([...b.positionsFrom(a*3)],[1,0,0,2,0,0,1,1,0]);
    for(let i=0;i<1025;i++)b.tri(a,d,c);
    const small=b.geometry();
    assert.ok(small.index.array instanceof Uint16Array);
    assert.equal(small.index.count,3075);
    assert.deepEqual([...small.index.array.slice(-3)],[a,c,d]);
    assert.equal(small.attributes.aM.getZ(c),2,'apply light before byte conversion');
    assert.equal(small.attributes.aUv.getY(d),.75);
    for(let i=b.count;i<65536;i++)put(i,i);
    b.tri(a,c,put(1,1));
    const full=b.geometry();
    assert.ok(full.index.array instanceof Uint32Array);
    assert.deepEqual([...full.index.array.slice(-3)],[a,c,65536]);
    assert.equal(small.attributes.position.count,514);
    b.solid(0,1,2,3,4,5);
    const solids=b.finishRoom();
    assert.equal(solids.length,1);
    assert.equal(b.solids.length,0);
    assert.deepEqual([b.pages.length,b.indexPages.length,b.page,b.indices],[0,0,undefined,undefined]);
    assert.deepEqual([...full.index.array.slice(-3)],[a,c,65536]);
    assert.equal(full.attributes.position.getX(a),1);
});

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

test('odd triangle counts keep all 16-bit view offsets word aligned without drawing padding',()=>{
    const scene=new Scene(),camera=new PerspectiveCamera(65,1,.1,100);
    camera.position.set(0,2,8);
    const mirror={camera:new PerspectiveCamera(),sourceCamera:camera};
    const g=new BoxGeometry().translate(0,1,0);
    const face=y=>Array.from(g.index.array).filter(i=>g.attributes.normal.getY(i)===y);
    const top=face(1).slice(0,3),bottom=face(-1);
    g.clearGroups();
    g.setIndex([...top,...bottom]);
    const mesh=new Mesh(g);
    mesh.name='architecture';
    scene.add(mesh);
    finishBuild(roomViewSteps(scene,camera,mirror,.2));
    assert.ok(g.index.array instanceof Uint16Array);
    for (const [view,wanted] of [[camera,top],[mirror.camera,bottom],[new PerspectiveCamera(),[...top,...bottom]]]) {
        mesh.onBeforeRender(null,scene,view);
        const {start,count}=g.drawRange;
        assert.equal(start*g.index.array.BYTES_PER_ELEMENT%4,0);
        assert.equal(start%3,0);
        assert.deepEqual(Array.from(g.index.array.slice(start,start+count)),wanted);
    }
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
    finishBuild(roomViewSteps(scene,camera,mirror,.2));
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

test('a broad lamp illuminates every depth slice once, including the last partial batch',()=>{
    const look=new Look(),size=20,depth=23,center=depth/2;
    const light={p:[10.5,10.5,center],r:32,i:4,soft:1};
    look.light({min:[0,0,0],max:[size,size,depth],cell:1},[],[light],{bounce:0,ambient:[0,0]});
    const {warm,cool}=look.volume;
    for(let z=0;z<depth;z++){
        const dz=center-(z+.5),d2=dz*dz;
        const lightAtCell=light.i/(d2+1)*(1-d2*d2/light.r**4)**2;
        const index=4*(10+size*(10+size*z));
        assert.equal(warm.image.data[index+2],DataUtils.toHalfFloat(Math.sign(dz)*lightAtCell));
        assert.equal(warm.image.data[index+3],DataUtils.toHalfFloat(Math.fround(lightAtCell)*.22));
        assert.equal(cool.image.data[index+3],0,'unlit channel stays dark');
    }
    look.dispose();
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
