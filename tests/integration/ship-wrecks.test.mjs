import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.min.js';
import {PilotDebris} from '../../src/game/pilotLoss.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {HullFlashes} from '../../src/game/flightArt.js';
import {ShipWreckFactory} from '../../src/game/shipWreckFx.js';
import {SpaceRenderer,GLB_SHIP_CONFIG,npcShipScaleForVariant} from '../../src/game/render.js';
import {BlastPool,createHullDebris} from '../../src/game/explosionFx.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {readFile} from 'node:fs/promises';
import {paintShipMaterial} from '../../src/game/shipLivery.js';
import {MatchFlight} from '../../src/game/multiplayer/matchFlight.js';
import {MatchWorld} from '../../src/game/multiplayer/matchWorld.js';
const actor={id:'wreck-test',position:[40,70,-90],velocity:[5,-2,7]};
const source=()=>{const root=new T.Group(),texture=new T.DataTexture(new Uint8Array([150,190,210,255]),1,1),material=new T.MeshStandardMaterial({color:0x5678ab,map:texture});root.add(new T.Mesh(new T.BoxGeometry(8,3,18),material));root.position.fromArray(actor.position);root.rotation.set(.2,.4,-.1);return root;};
const disposer={deferShaderDisposal:()=>false};
const dispose=o=>SpaceRenderer.prototype.disposeObject.call(disposer,o);
test('local death uses a clear camera angle and returns control on the next multiplayer life', () => {
    const model = source(), sounds = [];
    const renderer = Object.assign(Object.create(SpaceRenderer.prototype), {
        scene:new T.Scene(), skyRoot:new T.Group(), camera:new T.PerspectiveCamera(), skyTime:0,
        effects:[], hullFlashes:new HullFlashes(), blasts:new BlastPool(), shipMeshes:new Map(),
        glbShipModels:new Map([['kestrel',model]]), radialTexture:()=>new T.Texture(),
    });
    const ship = {...actor, faction:'player', variant:'kestrel', rotation:[0,0,0,1], velocity:[0,0,-10]};
    const flight = new MatchFlight({localId:ship.id,state:{players:[]},localPilot:()=>null});
    const session = flight.session = {
        renderer, ships:[], audio:{play:cue=>sounds.push(cue)}, cockpitFlash(){}, ui:{setCockpitShip(){}},
        save:{settings:{}, player:{prevPosition:new Float32Array(3),prevRotation:new Float32Array(4)}},
        lineBlocked:()=>false, firstObstacleHit:(start,end)=>end.x>start.x ? .15 : undefined,
    };
    assert.equal(renderer.beginPilotLoss(session,{...ship,variant:'absent'}),false);
    renderer.motionPreference = {matches:true};
    assert.equal(renderer.beginPilotLoss(session,ship),false);
    renderer.motionPreference.matches=false;
    session.save.settings.reducedDamageEffects=true;
    assert.equal(renderer.beginPilotLoss(session,ship),false);
    session.save.settings.reducedDamageEffects=false;
    flight.presentEvents([{...ship,type:'death',targetId:ship.id}]);
    const shot=renderer.pilotLoss;
    shot.updateHull(renderer,session,.2);
    shot.draw(renderer,session);
    assert.ok(renderer.camera.position.x<ship.position[0]);
    assert.equal(shot.hull.position.z,ship.position[2]-2);
    // A wall closing in shortens the boom. A direct hit stops the wreck alone.
    session.firstObstacleHit=(start,end)=>end.x===start.x ? .1 : .8;
    shot.updateHull(renderer,session,.3);
    shot.draw(renderer,session);
    assert.ok(renderer.camera.position.distanceTo(shot.centre)<shot.radius*1.9);
    assert.equal(shot.hull.position.z,ship.position[2]-2);
    shot.updateHull(renderer,session,.2);
    shot.draw(renderer,session);
    shot.draw(renderer,session);
    assert.deepEqual(sounds,['explosion']);
    assert.equal(renderer.effects[0].followObject,shot.anchor);
    assert.deepEqual(ship.velocity,[0,0,-10]);
    flight.setFitting({life:2});
    flight.updateLocalPilot({...ship,shipId:'wayfarer',life:2,hull:100});
    assert.equal(renderer.pilotLoss,undefined);
    assert.equal(session.save.player.hull,100);
    assert.ok(renderer.beginPilotLoss(session,ship));
    const interrupted=renderer.pilotLoss;
    renderer.clearEffects();
    assert.equal(interrupted.hull,undefined);
    assert.equal(renderer.pilotLoss,undefined);
    renderer.wreckFactory.dispose();
    renderer.blasts.dispose();
    dispose(model);
});

test('multiplayer wreck follows the death packet even after a snapshot removes the victim', () => {
    const victim = {...actor, damageLog: new Map(), position: [...actor.position], variant: 'kestrel', rotation: [0, 1, 0, 0]};
    const world = Object.assign(Object.create(MatchWorld.prototype), {
        match: {round: 1, players: new Map([[victim.id,{actor:victim,credits:0}]]),
            recordDeath: () => ({ok: true, actor: victim, killerId: 'guest', points: 1,credits:0})},
        inputs: new Map(), bots: new Map(), lastDeath: new Map(), events: [],
    });
    world.recordDeath(victim.id, 'guest', 1);
    victim.position.fill(0);
    assert.deepEqual(world.lastDeath.get(victim.id).toArray(), actor.position);
    const [event] = world.events;
    assert.deepEqual(event.position, actor.position);
    assert.notEqual(event.rotation, victim.rotation);
    assert.notEqual(event.velocity, victim.velocity);

    for (const localId of [victim.id, 'guest']) {
        const model = source();
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
        const renderer = Object.assign(Object.create(SpaceRenderer.prototype), {
            scene: new T.Scene(), effects: [], hullFlashes: new HullFlashes(), shipMeshes: new Map(),
            glbShipModels: new Map([['kestrel', model]]), radialTexture: () => new T.Texture(),
        });
        const flight = new MatchFlight({localId, state: {players: []}, localPilot: () => null});
        flight.session = {renderer, ships: [], playWorldSound() {}, cockpitFlash() {}, setOwnMonitorStatus() {}};
        flight.presentEvents(world.events);
        const [explosion, plates, wreck] = renderer.effects;
        assert.ok(wreck.combatWreck && wreck.sections.length >= 5);
        assert.equal(plates.object.children[0].count, 36);
        assert.equal(explosion.followObject, wreck.object);
        assert.deepEqual(wreck.object.position.toArray(), event.position);
        assert.deepEqual(wreck.object.quaternion.toArray(), event.rotation);
        wreck.update(1);
        assert.deepEqual(wreck.object.position.toArray(), event.position.map((value, i) => value + event.velocity[i]));
        assert.equal(renderer.hullFlashes.sources[0], explosion);
        renderer.clearEffects();
        assert.equal(renderer.hullFlashes.sources[0], null);
        renderer.wreckFactory.dispose();
        dispose(model);
    }
});
function finite(effect){for(const s of effect.sections)for(const m of s.group.children){const g=m.geometry;for(const a of Object.values(g.attributes))assert.ok([...a.array].every(Number.isFinite));assert.ok(g.attributes.position.count>0);}}
test('closed model sections retain exterior UVs, expose recessed structure, preserve source buffers and reuse templates',()=>{
 const root=source(),factory=new ShipWreckFactory(),original=root.children[0],positions=Array.from(original.geometry.attributes.position.array),uvs=Array.from(original.geometry.attributes.uv.array);
 const ready=factory.prepare(root),e=factory.create(root,actor);assert.equal(e.sections.length,7);finite(e);
 assert.deepEqual(Array.from(original.geometry.attributes.position.array),positions);assert.deepEqual(Array.from(original.geometry.attributes.uv.array),uvs);
 assert.ok(ready.template.sections.every(s=>s.parts.some(p=>p.slot===-1)&&s.parts.some(p=>p.slot===-2)));
 for(const s of ready.template.sections)for(const p of s.parts)assert.equal(p.geometry.userData.shared,true);
 const copy=root.clone(true);copy.children[0].material=original.material.clone();copy.children[0].material.color.setHex(0x339944);
 const next=factory.create(copy,{...actor,id:'other'});assert.equal(factory.cache.size,1);assert.equal(e.sections[0].group.children[0].geometry,next.sections[0].group.children[0].geometry);
 assert.notEqual(e.sections[0].group.children[0].material,next.sections[0].group.children[0].material);assert.notEqual(e.sections[0].group.children[0].material.color.getHex(),next.sections[0].group.children[0].material.color.getHex());
 e.dispose();next.dispose();factory.dispose();
});
test('independent ballistic motion conserves inherited centre velocity and spin keeps progressing without drag',()=>{
 const root=source(),factory=new ShipWreckFactory(),e=factory.create(root,actor),initial=root.position.clone();
 const relative=new T.Vector3();for(const p of e.sections)relative.addScaledVector(p.velocity,p.mass);assert.ok(relative.length()<1e-7);
 e.update(1);const q=e.sections.map(p=>p.group.quaternion.clone()),before=e.sections.map(p=>p.group.position.clone());e.update(1);
 for(const [i,p]of e.sections.entries()){assert.ok(p.group.position.clone().sub(before[i]).distanceTo(p.velocity)<1e-7);assert.ok(p.group.quaternion.angleTo(q[i])>0);}
 assert.ok(e.object.position.distanceTo(initial.addScaledVector(new T.Vector3(...actor.velocity),2))<1e-7);
 assert.ok(new Set(e.sections.map(p=>p.spinRate.toFixed(4))).size>3);
 e.update(5);const middle=e.sections[0].group.position.clone();e.update(1);assert.ok(e.sections[0].group.position.clone().sub(middle).distanceTo(e.sections[0].velocity)<1e-7);
 e.dispose();factory.dispose();
});
test('retiring wrecks never disposes a live ship texture/geometry; cached fracture buffers release once on shutdown',()=>{
 const root=source(),factory=new ShipWreckFactory(),e=factory.create(root,actor);let texture=0,geometry=0,cached=0;root.children[0].material.map.addEventListener('dispose',()=>texture++);root.children[0].geometry.addEventListener('dispose',()=>geometry++);
 const resource=e.sections[0].group.children[0].geometry;resource.addEventListener('dispose',()=>cached++);e.dispose();assert.equal(texture,0);assert.equal(geometry,0);assert.equal(cached,0);factory.dispose();factory.dispose();assert.equal(cached,1);assert.equal(texture,0);assert.equal(geometry,0);
});
test('moving turret joints attach to sections without invalidating the hull fracture cache',()=>{
 const root=source();root.userData.glb=true;const hull=root.children[0];const gun=new T.Group();gun.name='gun_yaw';gun.add(new T.Mesh(new T.BoxGeometry(.4,.4,1),new T.MeshStandardMaterial()));hull.add(gun);
 const factory=new ShipWreckFactory();factory.prepare(root);gun.rotation.y=1.2;const e=factory.create(root,actor);assert.equal(factory.cache.size,1);assert.ok(e.sections.some(p=>p.group.children.some(m=>!m.geometry.userData.shared)));e.dispose();factory.dispose();
});
test('projected faction paint remains in the original mesh frame as fragments separate and rotate',()=>{
 const root=source(),original=root.children[0].material;paintShipMaterial(original,'pirates',new T.Matrix4(),'andromeda');const factory=new ShipWreckFactory(),e=factory.create(root,actor),mesh=e.sections[0].group.children.find(m=>m.material.map===original.map),shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};
 mesh.material.onBeforeCompile(shader);assert.match(shader.vertexShader,/vrPaintFrame\*vec4\(wreckSourcePosition/);assert.match(shader.vertexShader,/mat3\(vrPaintFrame\)\*wreckSourceNormal/);
 const data=Array.from(mesh.geometry.attributes.wreckSourcePosition.array);e.update(12);assert.deepEqual(Array.from(mesh.geometry.attributes.wreckSourcePosition.array),data);assert.ok(mesh.geometry.attributes.wreckSourceNormal);e.dispose();factory.dispose();
});
test('debris plates are non-rectangular instanced meshes and keep drifting/spinning; small flecks fly faster',()=>{
 const e=createHullDebris(actor.position,1,actor.velocity),m=e.object.children[0];assert.ok(m.isInstancedMesh);assert.equal(m.count,36);assert.ok(m.geometry.attributes.position.count>8);const first=Array.from(m.instanceMatrix.array);e.update(1);assert.notDeepEqual(Array.from(m.instanceMatrix.array),first);assert.deepEqual(e.object.position.toArray(),[45,68,-83]);dispose(e.object);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=m.geometry.attributes.position,index=m.geometry.index;let volume=0;
 for(let i=0;i<index.count;i+=3){a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1));c.fromBufferAttribute(p,index.getX(i+2));volume+=a.dot(b.cross(c))/6;}
 assert.ok(volume>0,'closed plate faces must point outwards');
 // Equal blast energy: the smallest flecks outrun the biggest plates.
 const matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),pieces=[];
 for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);matrix.decompose(pos,q,scale);pieces.push({size:scale.x*scale.z,distance:pos.length()});}
 pieces.sort((x,y)=>x.size-y.size);const small=pieces.slice(0,6),big=pieces.slice(-6),mean=list=>list.reduce((sum,x)=>sum+x.distance,0)/list.length;
 assert.ok(mean(small)>mean(big)*2,`small ${mean(small).toFixed(1)} vs big ${mean(big).toFixed(1)}`);
});
test('heft: a fighter breaks up violently, a frigate drifts apart',async()=>{
 const {blastHeft}=await import('../../src/game/explosionFx.js');
 const shards=scale=>{const e=createHullDebris(actor.position,scale,[0,0,0]),m=e.object.children[0],matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();e.update(1);let sum=0;for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);matrix.decompose(pos,q,s);sum+=pos.length();}return sum/m.count/scale;};
 // Spread after one second, in hull-scale units: equal for fighters, far less for a frigate.
 assert.ok(Math.abs(shards(1.04)-shards(.8))<1e-6,'fighters keep the full break-up');
 assert.ok(shards(7*2*.65)<shards(1.04)*.25,'a frigate throws its plates out far slower');
 assert.equal(blastHeft(30,36,1.75),1);assert.ok(blastHeft(242.6,36,1.75)<.05);
 const root=source(),factory=new ShipWreckFactory(),rate=scale=>{root.scale.setScalar(scale);const e=factory.create(root,{...actor,velocity:[0,0,0]}),size=new T.Box3().setFromObject(root).getSize(new T.Vector3()).length(),v=e.sections.reduce((n,p)=>n+p.velocity.length(),0)/e.sections.length*scale/size;e.dispose();return v;};
 const fighter=rate(1),frigate=rate(12);
 assert.ok(frigate<fighter*.1,`frigate sections ${frigate.toFixed(3)} vs fighter ${fighter.toFixed(3)} hull lengths per second`);
 factory.dispose();
});
test('separate scene-mounted turrets retain their world pose, receive valid colour attributes and expire without touching live assets',()=>{
 const root=source(),factory=new ShipWreckFactory(),turret=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(1,1,2),root.children[0].material);turret.add(mesh);turret.position.set(40,73,-85);turret.rotation.y=.7;
 const e=factory.create(root,actor,[turret]);e.object.updateMatrixWorld(true);const part=e.sections.flatMap(p=>p.group.children).find(m=>!m.geometry.userData.shared);assert.ok(part);
 assert.ok(part.getWorldPosition(new T.Vector3()).distanceTo(turret.position)<1e-6);assert.equal(part.geometry.attributes.color.count,part.geometry.attributes.position.count);assert.equal(part.material.map,mesh.material.map);
 let live=0;mesh.material.map.addEventListener('dispose',()=>live++);const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{scene:new T.Scene(),effects:[e],deferShaderDisposal:()=>false});renderer.scene.add(e.object);e.life=.01;e.presented=true;renderer.updateEffects(.02);
 assert.equal(renderer.effects.length,0);assert.equal(e.object.parent,null);assert.equal(live,0);factory.dispose();
});
test('idle prewarm is resumable; interrupted preparation reuses the same job and disposal cancels outstanding work',()=>{
 const callbacks=[],old=globalThis.requestIdleCallback,cancel=globalThis.cancelIdleCallback;globalThis.requestIdleCallback=fn=>(callbacks.push(fn),callbacks.length);globalThis.cancelIdleCallback=()=>{};
 try{const factory=new ShipWreckFactory(),root=source();factory.schedule(root);assert.equal(factory.jobs.size,1);callbacks.shift()({timeRemaining:()=>0});assert.equal(factory.jobs.size,1);const e=factory.create(root,actor);assert.equal(factory.jobs.size,0);assert.equal(factory.cache.size,1);while(callbacks.length)callbacks.shift()({timeRemaining:()=>0});e.dispose();factory.dispose();assert.equal(factory.cache.size,0);assert.equal(factory.geometries.size,0);}finally{globalThis.requestIdleCallback=old;globalThis.cancelIdleCallback=cancel;}
});
test('all current GLB hulls fracture into finite, bounded, textured sections',async()=>{
 const previous=globalThis.createImageBitmap;globalThis.createImageBitmap=async()=>({width:1,height:1});const factory=new ShipWreckFactory(),report=[];
 try{for(const [variant,config]of Object.entries(GLB_SHIP_CONFIG)){
  const bytes=await readFile(config.path??`assets/models/ships/${config.file}`),model=await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));model.rotation.y=config.yaw;model.scale.setScalar(config.scale*npcShipScaleForVariant(variant));const root=new T.Group();root.userData.glb=true;root.add(model);
  const t=performance.now(),prepared=factory.prepare(root),build=performance.now()-t,warm=performance.now(),e=factory.create(root,{...actor,id:variant}),spawn=performance.now()-warm;
  assert.ok(e.sections.length>=5&&e.sections.length<=9,variant);finite(e);assert.ok(prepared.template.sections.every(s=>s.parts.some(p=>p.slot>=0)),variant+' missing exterior');
  const tris=prepared.template.sections.reduce((n,s)=>n+s.parts.reduce((n,p)=>n+p.geometry.attributes.position.count/3,0),0),draws=prepared.template.sections.reduce((n,s)=>n+s.parts.length,0);assert.ok(draws<90,variant+' excess draw calls');
  e.update(120);for(const p of e.sections)assert.ok(p.group.position.toArray().every(Number.isFinite));report.push({variant,sections:e.sections.length,triangles:tris,draws,buildMs:+build.toFixed(2),spawnMs:+spawn.toFixed(2)});e.dispose();dispose(root);
 }console.log(JSON.stringify({wreckAudit:report}));}finally{factory.dispose();globalThis.createImageBitmap=previous;}
});
test('big hulls hold together a moment, then ease apart; their blast burns longer and sheds plates slower',async()=>{
 const {createShipExplosion}=await import('../../src/game/explosionFx.js');
 const root=source(),factory=new ShipWreckFactory();root.scale.setScalar(5);
 const e=factory.create(root,{...actor,velocity:[0,0,0]}),start=e.sections.map(p=>p.group.position.clone());
 e.update(.6);assert.ok(e.sections.every((p,i)=>p.group.position.distanceTo(start[i])<1e-9),'the hull holds through the first flash');
 const step=t=>{const before=e.sections[0].group.position.clone();e.update(t);return e.sections[0].group.position.distanceTo(before)/t;};
 const early=step(.5),late=(e.update(6),step(1)),v=e.sections[0].velocity.length();
 assert.ok(early<v*.5,'sections start slowly');assert.ok(Math.abs(late-v)<v*.05,'and reach their drift speed');
 e.dispose();factory.dispose();
 const fighter=createShipExplosion([0,0,0],3),corvette=createShipExplosion([0,0,0],3,{capital:.5});
 assert.ok(corvette.life>fighter.life*1.6,`${corvette.life} vs ${fighter.life}`);
 const spread=calm=>{const d=createHullDebris([0,0,0],2,[0,0,0],calm),m=d.object.children[0],matrix=new T.Matrix4(),p=new T.Vector3();d.update(1);let sum=0;for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);sum+=p.setFromMatrixPosition(matrix).length();}return sum;};
 assert.ok(spread(1)<spread(0)*.6);
});

test('flak bursts pool a cloud and 36 fast streaks with close-camera clipping',async()=>{
 const {createShipExplosion}=await import('../../src/game/explosionFx.js');
 const burst=createShipExplosion([0,0,0],2,{variant:'flak',seed:1});
 try{
  const [cloud,streaks]=burst.object.children;
  assert.equal(burst.object.children.length,2);
  assert.ok(burst.life>=4);
  assert.equal(cloud.material.uniforms.flak.value,1);
  assert.equal(streaks.geometry.instanceCount,36);
  assert.equal(streaks.material.uniforms.nearClip.value,15);
  const speed=streaks.geometry.getAttribute('spark');
  assert.ok(Math.max(...Array.from({length:speed.count},(_,i)=>speed.getX(i)))>90);
 }finally{burst.dispose();}
});

test('wrecks recover authored opaque and glass coverage when the living ship dies during a fade',async()=>{
    const {setCoverage}=await import('../../src/game/hullPresentation.js');
    for(const [transparent,alphaHash,opacity] of [[false,false,1],[true,false,.38],[false,true,.9]]){
        const root=source(),original=root.children[0].material;
        Object.assign(original,{transparent,alphaHash,opacity});
        setCoverage(root,.05);
        const factory=new ShipWreckFactory(),fx=factory.create(root,actor);
        const copy=fx.sections.flatMap(s=>s.group.children).find(m=>m.material.map===original.map).material;
        assert.notEqual(copy,original);assert.equal(copy.opacity,opacity);
        assert.equal(copy.transparent,transparent);assert.equal(copy.alphaHash,alphaHash);
        assert.equal(original.opacity,opacity*.05);
        fx.dispose();factory.dispose();dispose(root);
    }
});

test('closed wrecks evict the least recent cuts while released cover pins its geometry',()=>{
    const factory=new ShipWreckFactory(),root=source(),fx=factory.create(root,actor);
    const part=fx.sections[0],mesh=part.group.children[0],original=mesh.geometry;
    const cover=fx.releaseSection(part.key,new T.Vector3());
    let releases=0;original.addEventListener('dispose',()=>releases++);fx.dispose();
    for(let i=1;i<=20;i++){
        root.children[0].rotation.y=i*.11;
        factory.create(root,actor).dispose();
    }
    assert.equal(releases,0);assert.equal(factory.cache.size,7);
    cover.dispose();assert.equal(releases,1);assert.equal(factory.cache.size,6);
    factory.dispose();assert.equal(releases,1);dispose(root);
});

test('player wreckage crosses the open carrier bay but cannot tunnel through the deck',()=>{
 const s=fieldWorld(718);s.stageArenaSite('mourning-carrier');
 const {center,axis}=s.carrierBayAxis(),motion=new PilotDebris(s);
 const along=center.clone().addScaledVector(axis,175);
 assert.equal(motion.sweep(center,along,8),false);
 const down=new T.Vector3(0,-1,0),end=center.clone().addScaledVector(down,400);
 const hit=s.firstObstacleHitInfo(center,end,'player');
 assert.equal(hit.obstacle.modelWreckId,'concord-carrier-wreck');
 const start=center.clone().lerp(end,hit.t).addScaledVector(down,-24);
 const root=source(),factory=new ShipWreckFactory();
 root.position.copy(start);root.scale.setScalar(.85);
 const pilot={...actor,position:start.toArray(),velocity:[0,-240,0]};
 const wreck=factory.create(root,pilot,[],{},{debris:motion});
 const fragments=createHullDebris(pilot.position,1,pilot.velocity,0,undefined,motion);
 const point=new T.Vector3(),matrix=new T.Matrix4(),chips=fragments.object.children[0];
 for(const dt of [.06,.42,.1,.4,1,2,2]){
    wreck.update(dt);fragments.update(dt);
    for(const effect of [wreck,fragments])assert.equal(s.firstObstacleHit(start,effect.object.position,'player'),undefined);
    for(const p of wreck.sections){
        p.group.getWorldPosition(point);
        assert.equal(s.firstObstacleHit(start,point,'player'),undefined,p.key);
    }
    for(let i=0;i<chips.count;i++){
        chips.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix).add(fragments.object.position);
        assert.equal(s.firstObstacleHit(start,point,'player'),undefined,'chip '+i);
    }
 }
 assert.ok(wreck.sections.some(p=>p.landedAt!==undefined));
 assert.ok(wreck.object.position.distanceTo(start)>20);
 wreck.dispose();factory.dispose();dispose(root);dispose(fragments.object);
});

test('a fragment stays against a thin wall while the parent passes alongside it',()=>{
 const motion=new PilotDebris({ships:[],firstObstacleHit:(a,b)=>a.x<5&&b.x>=5?(5-a.x)/(b.x-a.x):undefined});
 const root=new T.Group(),part={},velocity=new T.Vector3(0,3,0);
 root.rotation.z=Math.PI/2;root.scale.setScalar(2);
 const step=age=>{
    motion.advance(root,velocity,age?1:0);
    const local=new T.Vector3(0,-age*6,0);
    motion.place(root,part,local,1,age);
    return root.localToWorld(local);
 };
 step(0);
 const hit=step(1);
 assert.ok(hit.x>3.9 && hit.x<4.1);
 assert.ok(step(2).distanceTo(hit)<1e-8);
});
