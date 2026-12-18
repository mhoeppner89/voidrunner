import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {Box3, Line3, Quaternion, Vector3} from 'three';
import {LOCATIONS, SHIPS, locationIdsForSystem} from '../../src/game/data.js';
import {MARCH_HULLS} from '../../src/game/marchTrafficData.js';
import {makeTimetable, stageLighter, stageMarchTraffic, stagesMarchTraffic} from '../../src/game/marchTraffic.js';
import {npcShipScaleForVariant} from '../../src/game/render.js';
import {createNewSave} from '../../src/game/save.js';
import {updateShipAI} from '../../src/game/shipAI.js';
import {SHIP_COLLIDERS, shipVsStation, segmentShipColliderHit} from '../../src/game/shipCollision.js';
import {buildStationCollider, segmentStationHit} from '../../src/game/stationCollision.js';
import {takeShipJumpArrival} from '../../src/game/jumpArrival.js';
import {fleetRoom} from '../../src/game/fleet.js';
import {lighterRoute} from '../../src/game/transferFlight.js';
import {freightDepot, getTransferApproach, lighterApron, mooringSeat, mooringShoes} from '../../src/game/transferBerths.js';
import {createTransferFixtures, transferModule} from '../../src/game/transferModels.js';
import {career} from '../helpers/crew.mjs';
import {stationModel} from '../helpers/station-model.mjs';
import {stationBerth,stationDockRoute,stationPlayerBerths,stationTrafficBerthCount} from '../../src/game/stationTraffic.js';

// Exercise the real loader, including the frozen matrices it gives to parts.
const bytes=await readFile(new URL('../../assets/models/props/transfer-berths.glb',import.meta.url));
const decode=globalThis.createImageBitmap;
globalThis.createImageBitmap=async()=>({width:1,height:1});
const source=await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
globalThis.createImageBitmap=decode;
const vector=point=>new Vector3(...point);
const types=['utility','cargo','tanker','passenger','capital'];
const ports=Object.values(LOCATIONS).filter(p=>p.kind==='planet' && p.berthClasses);

test('bolted fixtures share the free flyer hull, without its four quads, solar wings or radiators',()=>{
    for(const type of types){
        const fixed=transferModule(source,type,null),free=transferModule(source,type,null,true);
        assert.equal(fixed.children.length,1);
        assert.equal(fixed.children[0].geometry,free.children[0].geometry);
        assert.equal(free.children.length,4);
        assert.equal(free.getObjectByName('Station keeping').count,4);
        assert.ok(new Box3().setFromObject(free).max.y>18);
    }
});

test('the shipping hulls clear the rigid frame and the fitted shoes reach their measured sides',()=>{
    const surfaces=new Map(types.map(type=>[type,buildStationCollider(transferModule(source,type,null),[0,0,0])]));
    const rotation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-Math.PI/2);
    for(const variant of [...Object.keys(MARCH_HULLS),'skidbladnir','concord-frigate','concord-cruiser','concord-carrier','concord-battleship']){
        const type=MARCH_HULLS[variant]?.berthClass??'capital';
        if(type==='pad')continue;
        const scale=npcShipScaleForVariant(variant),extent=SHIP_COLLIDERS[variant].extent.map(n=>n*scale);
        const point=vector(mooringSeat(variant,type,extent));
        for(const dz of type==='cargo'?Array.from({length:34},(_,i)=>i):[0,3,14,40,100]){
            const p=point.clone();p.z+=dz;
            assert.equal(shipVsStation(p,rotation,variant,scale,surfaces.get(type),{}),false,variant+' at '+dz);
        }
        if(type==='cargo'){
            assert.ok(point.z-extent[0]>11 && point.z-extent[0]<14,variant+' under rails');
            continue;
        }
        const shoes=mooringShoes(variant,type);
        assert.equal(shoes.length,({utility:2,passenger:1,tanker:1,capital:3})[type],variant);
        if(variant==='astra'||type==='passenger')continue; // Crossbar and authored airlock sockets.
        for(const {position,depth} of shoes){
            const from=vector(position),to=from.clone();to.x+=depth+.1;
            const t=segmentShipColliderHit(from,to,[0,0,0],[0,0,0,1],variant,scale);
            assert.ok(t>=0&&t<=1,variant+' seat '+position);
        }
    }
});

test('the live station transform seats all three Crosswind classes clear of the assembled trusses',()=>{
    const port=LOCATIONS['march-crosswind-exchange'],station=stationModel(port.id);
    station.add(createTransferFixtures(port,source,undefined,station));
    const surface=buildStationCollider(station,port.position),seen=new Set();
    for(const {id,berth,service} of makeTimetable(port.systemId,718)){
        if(id!==port.id || !berth.facing)continue;
        const variant=service.hullId,scale=npcShipScaleForVariant(variant);
        seen.add(berth.type);
        assert.equal(shipVsStation(vector(berth.position),new Quaternion(...berth.facing),variant,scale,surface,{}),false,variant);
    }
    assert.deepEqual([...seen].sort(),['cargo','passenger','utility']);
});

test('each support sits flush on the shipping hull and leaves the dock routes open',()=>{
    for(const port of Object.values(LOCATIONS)){
        if(port.kind!=='station'||!port.berthClasses?.some(b=>b!=='pad'))continue;
        const {id,position}=port,station=stationModel(id);
        const hull=buildStationCollider(station,position);
        const group=createTransferFixtures(port,source,undefined,station);
        station.add(group);
        station.updateMatrixWorld(true);
        for(const type of port.berthClasses.filter(type=>type!=='pad')){
            const key=id+' '+type;
            const beam=group.getObjectByName(type+' support');
            const pier=group.getObjectByName(type+' transfer berth');
            const berth=getTransferApproach(port,type);
            const base=beam.localToWorld(new Vector3()).add(vector(position));
            const delta=beam.localToWorld(new Vector3(24,0,0)).add(vector(position)).sub(base);
            assert.ok(base.distanceTo(vector(berth.mount))<.001,key);
            assert.ok(pier.getWorldPosition(new Vector3()).add(vector(position)).distanceTo(vector(berth.fixture))<.001,key);
            assert.ok(delta.length()<=40 && delta.length()<=new Box3().setFromObject(pier.children[0]).getSize(new Vector3()).length(),key);
            assert.ok(Math.abs(delta.length()-berth.length)<.001 && delta.normalize().dot(vector(berth.outward))>.99999,key);
            for(const axis of [new Vector3(0,4.02,0),new Vector3(0,0,4.02)]){
                const width=beam.localToWorld(axis).add(vector(position)).distanceTo(base);
                assert.ok(width>=4 && width<=8 && Math.abs(width-berth.width)<.001,key);
            }
            // Sample the plate, including its perimeter, against the bare
            // station. A nearby vertex or a clamp on a railing cannot pass.
            for(const angle of [null,0,1,2,3,4,5,6,7]){
                const radius=angle===null?0:3.2;
                const end=beam.localToWorld(new Vector3(0,radius*Math.sin(angle*Math.PI/4),radius*Math.cos(angle*Math.PI/4))).add(vector(position));
                const start=end.clone().addScaledVector(delta,4);
                const hit=segmentStationHit(start,end.addScaledVector(delta,-1),hull);
                assert.ok(Math.abs(hit*5-4)<.15,key+' plate '+angle);
            }
        }
        // Check the additions alone so the largest hauler can be used as
        // a clearance envelope even along gates reserved for small craft.
        const fixtures=buildStationCollider(group,position);
        const routes=stationPlayerBerths(id,5);
        for(let i=0;i<stationTrafficBerthCount(id);i++)routes.push(stationBerth(id,i,5));
        for(const route of routes){
            const points=stationDockRoute(route).map(vector);
            const direction=points[1].clone().sub(points[0]).normalize();
            const q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction);
            for(let i=1;i<points.length;i++){
                const line=new Line3(points[i-1],points[i]),steps=Math.ceil(line.distance()/10);
                for(let j=0;j<=steps;j++)assert.equal(shipVsStation(line.at(j/steps,new Vector3()),q,
                    'atlas-freighter',npcShipScaleForVariant('atlas-freighter'),fixtures,{}),false,id);
            }
        }
    }
});

test('one painted landing complex fits the playable fleet and both lighter attitudes at all six pads',()=>{
    const ground=source.getObjectByName('SurfacePort');
    assert.equal(ground.children.length,1);
    const mesh=ground.children[0];
    assert.ok(mesh.geometry.attributes.uv && mesh.geometry.attributes.color);
    for(const port of ports.filter(p=>p.surfaceHostId)){
        const depot=createTransferFixtures(port,source);
        const deck=depot.getObjectByName('Surface port'),apron=depot.children[1];
        assert.equal(deck.geometry,mesh.geometry);
        assert.equal(deck.material,apron.material);
        assert.ok(deck.quaternion.angleTo(lighterApron(port).rotation)<1e-6);
        const surface=buildStationCollider(depot,port.position);
        const route=lighterRoute(port),normal=vector(port.surfaceNormal);
        for(const attitude of [route.down,route.up]){
            const q=new Quaternion(...attitude);
            for(const height of [0,.5,2,5,10,20,40,62]){
                const point=vector(route.points.at(-1)).addScaledVector(normal,height);
                assert.equal(shipVsStation(point,q,'lighter',npcShipScaleForVariant('lighter'),surface,{}),false,port.id);
            }
        }
        for(const [id,ship] of Object.entries(SHIPS)){
            if(ship.npcOnly)continue;
            const variant=ship.variant??id,scale=npcShipScaleForVariant(variant);
            const [x,y,z]=SHIP_COLLIDERS[variant].extent.map(n=>n*scale);
            assert.ok(x<16 && z<31,id);
            const point=new Vector3(5,2.4+y,0).applyQuaternion(deck.quaternion).add(vector(port.position));
            assert.equal(shipVsStation(point,deck.quaternion,variant,scale,surface,{}),false,id+' at '+port.id);
        }
    }
});

test('one depot per port, clear of drive drops, pad approaches and local gate legs',()=>{
    assert.equal(ports.filter(p=>p.surfaceHostId).length,6);
    for(const port of ports){
        const depot=createTransferFixtures(port,source);
        const hub=depot.getObjectByName('Orbital freight depot'),origin=vector(port.position);
        assert.ok(hub,port.id);
        const classes=port.berthClasses.filter(type=>type!=='pad');
        const modules=depot.children.filter(o=>o.name.endsWith(' transfer berth'));
        assert.deepEqual(modules.map(o=>o.name),classes.map(t=>t+' transfer berth'));
        const center=vector(freightDepot(port).center);
        assert.ok(center.distanceTo(origin.clone().add(hub.position))<.001);
        for(const type of classes){
            const {fixture,outward}=getTransferApproach(port,type);
            const radial=vector(fixture).sub(center);
            assert.ok(radial.dot(vector(outward))>43,port.id);
            assert.ok(vector(fixture).distanceTo(origin.clone().add(depot.getObjectByName(type+' transfer berth').position))<.001);
        }
        const {points}=lighterRoute(port);
        const normal=vector(port.surfaceNormal??[0,1,0]);
        const across=points.map(point=>vector(point).sub(origin).cross(normal));
        for(let i=1;i<across.length;i++){
            const leg=new Line3(across[i-1],across[i]);
            const distance=leg.distance()<.01 ? leg.start.length()
                : leg.closestPointToPoint(new Vector3(),true,new Vector3()).length();
            assert.ok(distance>28,port.id+' lighter leg '+i);
        }
        const apron=depot.children[1];
        assert.ok(new Box3().setFromObject(apron).getCenter(new Vector3()).distanceTo(apron.position)<1);
        depot.remove(apron);
        if(port.surfaceHostId)depot.remove(depot.getObjectByName('Surface port'));
        const bounds=new Box3().setFromObject(depot,true).translate(origin);
        assert.ok(bounds.distanceToPoint(center)<.001);
        const reach=bounds.getSize(new Vector3()).length();
        assert.ok(reach<400,port.id);
        if(port.surfaceArrival){
            const drop=vector(port.surfaceArrival);
            assert.ok(bounds.distanceToPoint(drop)>800);
            const axis=new Line3(origin,drop);
            assert.ok(axis.closestPointToPoint(center,true,new Vector3()).distanceTo(center)>reach+400);
        }else assert.ok(port.dockRadius-center.distanceTo(origin)>reach+900);
        for(const id of locationIdsForSystem(port.systemId)){
            const gate=LOCATIONS[id];
            if(gate.kind!=='jump-point')continue;
            const leg=new Line3(origin,vector(gate.position));
            assert.ok(leg.closestPointToPoint(center,true,new Vector3()).distanceTo(center)>reach+500,port.id+' from '+id);
        }
    }
});

test('the 16 public gate runs to surface drops miss the depot meshes and all drive obstructions',()=>{
    const game=career(createNewSave(718,{tutorial:false})),player=game.save.player;
    let checked=0;
    for(const port of ports.filter(p=>p.surfaceHostId)){
        Object.assign(player,{systemId:port.systemId,dockedAt:undefined,navTargetId:port.id});
        const depot=buildStationCollider(createTransferFixtures(port,source),port.position);
        game.renderer.depotColliders=new Map([[port.id,depot]]);
        const center=vector(freightDepot(port).center),up=vector(port.surfaceNormal);
        const a=center.clone().addScaledVector(up,-40),b=center.clone().addScaledVector(up,40);
        assert.ok(segmentStationHit(a,b,depot)>0,port.id);
        game.activeInstanceId=undefined;
        assert.equal(game.firstObstacleHitInfo(a,b)?.obstacle.id,port.id);
        for(const id of locationIdsForSystem(port.systemId)){
            const gate=LOCATIONS[id];
            if(gate.kind!=='jump-point'||gate.discoveryRouteId)continue;
            const start=vector(gate.position);
            start.addScaledVector(start.clone().normalize(),-1500);
            player.position=start.toArray();
            game.updateActiveInstance(true);
            assert.equal(game.hyperdriveBlockReason(port,true),null,id+' to '+port.id);
            assert.equal(segmentStationHit(start,vector(port.surfaceArrival),depot),undefined,id+' to '+port.id);
            checked++;
        }
    }
    assert.equal(checked,16);
});

test('legacy and scheduled ports each stage just one lighter in their own civilian traffic',()=>{
    for(const port of ports){
        const game=career(createNewSave(718,{tutorial:false}));
        const near=vector(freightDepot(port).center).addScaledVector(vector(port.surfaceNormal??[0,1,0]),150);
        Object.assign(game.save.player,{dockedAt:undefined,systemId:port.systemId,navTargetId:port.id,position:near.toArray()});
        game.updateActiveInstance(true);
        for(let i=0;i<2;i++){
            if(stagesMarchTraffic(port.systemId))stageMarchTraffic(game);
            else game.updateStationTraffic();
            game.save.world.time+=5;
        }
        const shuttles=game.ships.filter(s=>s.lighter && s.stationTraffic===port.id);
        assert.equal(shuttles.length,1,port.id);
        assert.equal(shuttles[0].hostile,false,port.id);
    }
});

test('one civilian lighter lands off the player axis, dwells and returns without striking the depot',()=>{
    const port=LOCATIONS['tideglass-cooperative'],game=career(createNewSave(718,{tutorial:false}));
    Object.assign(game.save.player,{dockedAt:undefined,systemId:port.systemId,position:port.surfaceArrival.slice()});
    const surface=buildStationCollider(createTransferFixtures(port,source),port.position);
    game.renderer.depotColliders=new Map([[port.id,surface]]);
    game.activeInstanceId=port.id;
    const ship=stageLighter(game,port),start=ship.position.slice(),hull=ship.hull;
    assert.equal(ship.variant,'lighter');
    assert.equal(ship.role,'trader');
    assert.ok(fleetRoom(game,19));
    assert.equal(takeShipJumpArrival(ship,game.save.world.time),false);
    assert.equal(stageLighter(game,port),undefined);
    assert.ok(SHIP_COLLIDERS.lighter.boxes.length>100);
    const origin=vector(port.position),normal=vector(port.surfaceNormal);
    let landed=0,returned=false;
    for(let i=0;i<7200;i++){
        game.save.world.time+=1/60;
        const last=vector(ship.position);
        updateShipAI(game,ship,1/60);
        game.resolveNpcCollisions(ship);
        const p=vector(ship.position);
        assert.ok(last.distanceTo(p)<1.2,'continuous motion at step '+i);
        if(ship.lighter.direction<0 && ship.lighter.wait>0){
            assert.ok(p.clone().sub(origin).cross(normal).length()>28);
            assert.deepEqual(ship.position,ship.lighter.points.at(-1));
            landed++;
        }
        if(landed && ship.lighter.direction===1){returned=true;break;}
    }
    assert.ok(landed>=299 && returned,'full cycle');
    assert.deepEqual(ship.position,start);
    assert.equal(ship.hull,hull);
    assert.equal(ship.combatBumpAt,undefined);
    assert.equal(stageLighter(game,port),undefined);
});
