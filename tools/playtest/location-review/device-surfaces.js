// Seeded exterior poses for the physical-phone probe. Keep the game's own lights and materials.
import * as T from 'three';
import {LOCATIONS} from '/src/game/data.js';
import {getAsteroidBaseMeshes} from '/src/game/worldData.js';

export async function surfacePose(rt, scene) {
    const world = rt.renderer, player = rt.save.player;
    const id = {lowpass:'azure',rockface:'shardbelt',foundry:'foundry-lanes',salvage:'mourning-line',
        carrier:'unmoored-assembly',parked:'rook'}[scene];
    const location = LOCATIONS[id];
    if (player.systemId !== location.systemId) {
        player.systemId = location.systemId;
        world.setSystem(location.systemId);
    }
    const center = new T.Vector3(...location.position);
    const eye = new T.Vector3(), aim = new T.Vector3();
    const up = new T.Vector3(0,1,0);
    let subject = id, distance, track, subjectRotation, faceNormal;
    if (scene === 'lowpass') {
        const outward = new T.Vector3(-.57,.14,.81).normalize();
        eye.copy(center).addScaledVector(outward,location.radius+5200);
        const tangent = new T.Vector3().crossVectors(up,outward).normalize();
        aim.copy(eye).addScaledVector(tangent,1).addScaledVector(outward,-1.2);
        up.copy(outward);
        track = tangent.toArray();
        distance = 5200;
    } else if (scene === 'carrier' || scene === 'parked') {
        await world.ensureStationModels(player.systemId,id);
        const full = world.locationMeshes.get(id)?.stationLod?.full;
        if (!full) throw Error('Station exterior missing at '+id);
        full.updateWorldMatrix(true,true);
        const box = new T.Box3();
        if (scene === 'parked') {
            subject = 'berthed-lancer';
            box.setFromObject(full.getObjectByName(subject));
        } else {
            subject = 'Unmoored smoke gray armor';
            full.traverse(mesh=>{
                if (mesh.material?.name !== subject) return;
                mesh.geometry.computeBoundingBox();
                box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
            });
        }
        if (box.isEmpty()) throw Error('Missing camera subject '+subject);
        box.getCenter(aim);
        const span = box.getSize(new T.Vector3()).length();
        const outward = new T.Vector3(.48,.33,.32);
        eye.copy(aim).addScaledVector(outward,span*.86);
        outward.normalize();
        if (scene === 'carrier') {
            const armor = [];
            full.traverse(mesh=>{if(mesh.material?.name===subject)armor.push(mesh);});
            const hit = new T.Raycaster(eye,outward.clone().negate()).intersectObjects(armor,false)[0];
            if (!hit) throw Error('Missing carrier skin at inspection bearing');
            aim.copy(hit.point);
            eye.copy(aim).addScaledVector(outward,span*.22);
        }
    } else if (scene === 'salvage') {
        const node = world.wreckNodes.find(n=>n.salvage==='electronics' && n.radius>5 && !n.interior);
        subject = node.id;
        subjectRotation = [...node.rotation];
        aim.fromArray(node.position);
        eye.copy(aim).addScaledVector(new T.Vector3(-.52,.38,.76).normalize(),node.radius*2.7+4);
    } else {
        const nodes = scene === 'foundry' ? world.regionalFields.get(id) : world.asteroids;
        const node = scene === 'foundry' ? nodes.find(n=>!n.moving && n.radius>40 && n.radius<70) :
            nodes.find(n=>!n.moving && n.radius>13 && n.radius<32);
        subject = node.id;
        const mesh = new T.Mesh(getAsteroidBaseMeshes()[node.shape??0].geometry);
        mesh.position.fromArray(node.position);
        mesh.rotation.set(...node.rotation);
        mesh.scale.fromArray(node.scale).multiplyScalar(node.radius);
        mesh.updateMatrixWorld();
        const key = world.sunLight.position.clone().sub(world.sunLight.target.position).normalize();
        const side = new T.Vector3().crossVectors(up,key).normalize();
        // Look back at the sunlit face at an oblique angle to expose the relief.
        const outward = side.multiplyScalar(.8).addScaledVector(key,.6).normalize();
        const ray = new T.Raycaster(mesh.position.clone().addScaledVector(outward,node.radius*4),outward.clone().negate());
        const hit = ray.intersectObject(mesh)[0];
        if (!hit) throw Error('Missing rock surface '+subject);
        aim.copy(hit.point);
        faceNormal = hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(mesh.matrixWorld)).toArray();
        distance = 24;
        eye.copy(aim).addScaledVector(outward,distance);
        mesh.material.dispose();
    }
    player.position = eye.toArray();
    player.rotation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,aim,up)).toArray();
    return {id,subject,distance,track,subjectRotation,faceNormal};
}

// A second, consistently lit frame exposes the bump on dark foundry slag.
// Only the frozen comparison uses this light. Frame timing uses the system sun.
export function lightRockForInspection(world, faceNormal) {
    const key = world.sunLight;
    const normal = new T.Vector3(...faceNormal);
    const tangent = new T.Vector3(-1,.35,0).applyQuaternion(world.camera.quaternion).projectOnPlane(normal).normalize();
    const direction = tangent.addScaledVector(normal,.4).normalize();
    key.position.copy(key.target.position).addScaledVector(direction,1000);
    key.color.setHex(0xffeddb);
    key.intensity = 36;
    world.hemisphereLight.intensity = 3;
    world.render();
}
