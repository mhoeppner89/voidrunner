import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {GATE_APERTURE,gateOrientation,gateTravelFrame,transferGatePose} from '../../src/game/gateGeometry.js';
import {alignGateFrames,updateWormholes} from '../../src/game/wormhole.js';

test('both approaches cross the visible opening and reject the surrounding frame',()=>{
    const gate=LOCATIONS['verge-meridian-point'];
    const normal=new THREE.Vector3(...gate.position).normalize();
    const tangent=new THREE.Vector3().crossVectors(normal,new THREE.Vector3(0,1,0)).normalize();
    for(const side of [-1,1])for(const [radial,expected] of [[0,true],[0.50,true],[0.53,false]]){
        const {session,save}=tutorialFixture('complete');save.player.systemId=gate.systemId;
        session.armedJumpPointId=gate.id;session.setHyperdriveStatus=()=>{};
        const base=new THREE.Vector3(...gate.position).addScaledVector(tangent,gate.radius*radial);
        save.player.prevPosition=base.clone().addScaledVector(normal,side*10).toArray();
        const after=base.clone().addScaledVector(normal,-side*10);
        session.beginGalaxyGateTransition=(point,sign,contact)=>{
            const local=base.clone().sub(new THREE.Vector3(...gate.position))
                .applyQuaternion(gateTravelFrame(gate,sign).invert()).divideScalar(gate.radius*GATE_APERTURE);
            assert.ok(Math.hypot(contact[0]-local.x,contact[1]-local.y)<1e-8);
            return point===gate && sign===-side;
        };
        assert.equal(session.checkArmedGalaxyGateCrossing(after),expected,`side=${side}, radius=${radial}`);
    }
});

test('a rearmed gate still rejects crossings during a race and drive recovery',()=>{
    const gate=LOCATIONS['verge-meridian-point'];
    const normal=new THREE.Vector3(...gate.position).normalize(),center=new THREE.Vector3(...gate.position);
    for(const race of [false,true]){
        const {session,save}=tutorialFixture('complete');
        save.player.systemId=gate.systemId;
        save.player.prevPosition=center.clone().addScaledVector(normal,-1).toArray();
        session.armedJumpPointId=gate.id;session.setHyperdriveStatus=()=>{};
        if(race)session.activeRace={};
        else save.world.combatDriveReadyAt=save.world.time+1;
        session.beginGalaxyGateTransition=()=>assert.fail('blocked crossing triggered a jump');
        assert.equal(session.checkArmedGalaxyGateCrossing(center.clone().add(normal)),false);
    }
});

test('the wormhole fits the clear aperture and faces its gameplay crossing axis',()=>{
    const renderer=Object.create(SpaceRenderer.prototype);
    renderer.jumpPointVisuals=[];renderer.radialTexture=()=>new THREE.Texture();
    const gate=LOCATIONS['verge-meridian-point'];
    const root=renderer.createJumpPointVisual(gate.id,gate,new THREE.Color(gate.accent),new THREE.Color(gate.secondary),()=>0.5);
    const visual=renderer.jumpPointVisuals[0];
    assert.ok(root.getObjectByName('jump-gate-structure'));
    assert.equal(visual.portal.geometry.type,'SphereGeometry');
    assert.equal(visual.portal.geometry.parameters.radius,.515*gate.radius);
    assert.equal(visual.portal.material.depthWrite,false);
    assert.equal(visual.portal.raycast(),undefined);
    const forward=new THREE.Vector3(0,0,1).applyQuaternion(root.quaternion);
    assert.ok(forward.distanceTo(new THREE.Vector3(...gate.position).normalize())<1e-9);
});

test('both armed faces keep the shallow membrane throughout sphere entry',()=>{
    const gate=LOCATIONS['redwake-verge-point'],camera=new THREE.PerspectiveCamera();
    const targets=new Map([gate.systemId,gate.destinationSystemId].map(id=>[id,{texture:new THREE.CubeTexture()}]));
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{
        gateSkies:{current:()=>true,targets},camera,systemId:gate.systemId,skyTime:8,
        jumpPointVisuals:[],radialTexture:()=>new THREE.Texture(),
    });
    r.createJumpPointVisual(gate.id,gate,new THREE.Color(gate.accent),new THREE.Color(gate.secondary),()=>.5);
    const {portal}=r.jumpPointVisuals[0],u=portal.material.uniforms;
    const axis=new THREE.Vector3(...gate.position).normalize();
    for(const sign of [-1,1]){
        const pose=distance=>{
            camera.position.fromArray(gate.position).addScaledVector(axis,sign*distance*gate.radius*GATE_APERTURE);
            updateWormholes(r);
        };
        r.armedJumpPointId=null;r.gateEnteredAt=undefined;
        pose(1.05);
        assert.equal(u.face.value,0);
        r.armedJumpPointId=gate.id;
        pose(1.05);
        assert.equal(u.face.value,1);
        assert.ok(u.accent.value.equals(new THREE.Color(gate.accent)));
        assert.equal(u.swell.value,0);
        assert.ok(Math.abs(u.eye.value.z-1.05)<1e-8);
        r.gateEnteredAt=r.skyTime-.12;
        pose(.85);
        assert.equal(u.face.value,1);
        assert.ok(u.swell.value>.99);
        r.reducedHyperdriveMotion=true;
        pose(.85);
        assert.equal(u.swell.value,0);
        r.reducedHyperdriveMotion=false;
        r.skyTime+=.7;
        pose(.6);
        assert.equal(u.swell.value,0);
        assert.equal(u.face.value,1);
        assert.ok(portal.scale.z<.21);
        assert.equal(u.skin.value,0,'the near-plane join stays inside the caps');
        assert.equal(u.wave.value.w,0,'a stationary ship must not start the crossing ripple');
    }
});

test('the cockpit, drift and the entire ring agree across every charted route from both faces',()=>{
    const v=new THREE.Vector3(), q=new THREE.Quaternion();
    const points=Object.values(LOCATIONS).filter(p=>p.kind==='jump-point'&&!p.discoveryRouteId);
    assert.ok(points.length>0);
    for(const from of points){
        const to=LOCATIONS[from.destinationLocationId];
        assert.equal(to.destinationLocationId,from.id);
        assert.equal(from.radius,to.radius);
        for(const entrySign of [-1,1]){
            const entry=gateOrientation(from),exit=gateOrientation(to);
            const player={
                position:new THREE.Vector3(85,-34,.7*entrySign).applyQuaternion(entry).add(v.fromArray(from.position)).toArray(),
                velocity:new THREE.Vector3(7,3,69*entrySign).applyQuaternion(entry).toArray(),
                rotation:entry.clone().multiply(q.setFromEuler(new THREE.Euler(.1,.22,.35))).toArray(),
                angularVelocity:[.12,.34,.56],
            };
            player.prevPosition=new Float64Array(player.position.map((x,i)=>x-player.velocity[i]/60));
            player.prevRotation=new Float64Array(entry.toArray());
            const before=structuredClone(player);
            const frame=()=>new THREE.Group();
            const a={id:from.id,frame:frame(),spinner:frame(),phase:1.75};
            const b={id:to.id,frame:frame(),spinner:frame()};
            a.spinner.rotation.z=1.3;
            transferGatePose(player,from,to,entrySign);
            alignGateFrames([a,b],{fromLocationId:a.id,toLocationId:b.id,entrySign});
            assert.equal(a.spinner.rotation.z,b.spinner.rotation.z);
            assert.equal(a.phase,b.phase);
            const eye=(p,prev)=>new THREE.Matrix4().compose(v.fromArray(prev?p.prevPosition:p.position),
                q.fromArray(prev?p.prevRotation:p.rotation),new THREE.Vector3(1,1,1)).invert();
            const ring=(point,visual)=>new THREE.Matrix4().compose(v.fromArray(point.position),
                gateOrientation(point).multiply(visual.frame.quaternion),new THREE.Vector3().setScalar(point.radius));
            for(const prev of [false,true]){
                const left=eye(before,prev).multiply(ring(from,a)),right=eye(player,prev).multiply(ring(to,b));
                left.elements.forEach((value,i)=>assert.ok(Math.abs(value-right.elements[i])<1e-7,from.id+' face '+entrySign));
            }
            const local=v.fromArray(player.position).sub(new THREE.Vector3(...to.position)).applyQuaternion(exit.invert());
            assert.ok(Math.abs(local.z+.7)<1e-7);
            assert.ok(Math.abs(Math.hypot(local.x,local.y)-Math.hypot(85,34))<1e-7);
            assert.ok(v.fromArray(player.velocity).applyQuaternion(exit).distanceTo(new THREE.Vector3(-entrySign*7,3,-69))<1e-7);
            assert.deepEqual(player.angularVelocity,before.angularVelocity);
        }
    }
});

test('the same depth-tested caps face home on arrival and carry the contact ripple past the settle',()=>{
    const from=LOCATIONS['verge-redwake-point'],to=LOCATIONS[from.destinationLocationId];
    const targets=new Map([from,to].map(g=>[g.systemId,{texture:new THREE.CubeTexture()}]));
    const camera=new THREE.PerspectiveCamera(70,844/390,.08,2e6);
    const flight=Object.assign(Object.create(SpaceRenderer.prototype),{
        gateSkies:{current:id=>targets.has(id),targets},skyTime:8,camera,jumpPointVisuals:[],
        locationMeshes:new Map(),locationRoot:new THREE.Group(),radialTexture:()=>new THREE.Texture(),
        systemId:from.systemId,armedJumpPointId:from.id,
    });
    for(const point of [from,to])flight.createGenericLocation(point.id);
    const [a,b]=flight.jumpPointVisuals;
    const axis=new THREE.Vector3(...from.position).normalize();
    camera.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),axis);
    camera.rotateZ(.4);
    const u=a.portal.material.uniforms,w=b.portal.material.uniforms;
    camera.position.fromArray(from.position).addScaledVector(axis,-.00001);
    updateWormholes(flight);
    assert.ok(a.portal.visible && !b.portal.visible && u.skin.value>.999);
    const jump={entrySign:1,fromLocationId:from.id,toLocationId:to.id,contact:[.4,-.23]};
    const p={position:from.position.slice(),rotation:camera.quaternion.toArray(),velocity:[0,0,90]};
    transferGatePose(p,from,to,1);
    camera.position.fromArray(p.position);camera.quaternion.fromArray(p.rotation);
    flight.systemId=to.systemId;flight.armedJumpPointId=null;
    alignGateFrames(flight.jumpPointVisuals,jump);
    const frame=age=>{
        flight.skyTime=8+age;
        flight.hyperdriveFxProgress=age/.3;
        updateWormholes(flight,age<.3?jump:null,to.id);
        assert.ok(!a.portal.visible && b.portal.visible && b.frame.visible);
        assert.ok(b.portal.material.depthTest);
        assert.deepEqual(b.portal.scale,a.portal.scale);
        assert.equal(w.face.value,-1);
        assert.equal(w.localSky.value,u.remoteSky.value);
        assert.equal(w.remoteSky.value,u.localSky.value);
        assert.ok(w.localFrame.value.equals(u.remoteFrame.value));
        assert.ok(w.remoteFrame.value.equals(u.localFrame.value));
    };
    frame(0);
    assert.equal(w.skin.value,1);
    u.viewToPath.value.elements.forEach((n,i)=>assert.ok(Math.abs(n-w.viewToPath.value.elements[i])<1e-8));
    frame(.15);
    assert.deepEqual(w.wave.value.toArray().slice(0,2),jump.contact);
    assert.ok(w.wave.value.w>.99);
    camera.rotateY(Math.PI);
    frame(.6);
    assert.equal(w.skin.value,0);
    assert.ok(Math.abs(w.wave.value.z-.6)<1e-8);
    assert.equal(b.lit,false);
    flight.reducedHyperdriveMotion=true;
    frame(.65);
    assert.equal(w.wave.value.w,.25);
    frame(3);
    assert.equal(w.wave.value.w,0);
});

test('a subpixel gate rail uses one filtered draw and restores the physical frame before the membrane appears',()=>{
    const gate=LOCATIONS['verge-meridian-point'];
    const camera=new THREE.PerspectiveCamera(74,1.6,.08,2e6);
    const targets=new Map([gate.systemId,gate.destinationSystemId].map(id=>[id,{texture:new THREE.CubeTexture()}]));
    const flight=Object.assign(Object.create(SpaceRenderer.prototype),{
        gateSkies:{current:()=>true,targets},camera,viewportHeight:840,systemId:gate.systemId,skyTime:8,
        jumpPointVisuals:[],radialTexture:()=>new THREE.Texture(),
    });
    flight.createJumpPointVisual(gate.id,gate,new THREE.Color(gate.accent),new THREE.Color(gate.secondary),()=>.5);
    const {frame,distant,portal}=flight.jumpPointVisuals[0];
    const axis=new THREE.Vector3(...gate.position).normalize();
    const check=(distance,far,glass)=>{
        camera.position.fromArray(gate.position).addScaledVector(axis,-distance);
        updateWormholes(flight);
        assert.equal(distant.visible,far);
        assert.equal(frame.visible,!far);
        assert.equal(portal.visible,glass);
    };
    const screen=gate.radius*flight.viewportHeight*camera.projectionMatrix.elements[5];
    check(screen/10,true,false);
    assert.equal(distant.geometry.index.count,6);
    assert.equal(distant.raycast(),undefined);
    assert.ok(flight.gateProfile.generateMipmaps);
    check(screen/13,true,false);
    check(screen/15,false,false);
    check(screen/13,false,false);
    check(screen/10,true,false);
    flight.viewportHeight=240;
    check(17999,false,true);
});
