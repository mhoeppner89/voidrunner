import * as THREE from 'three';
import {sunPositionForSystem} from '/src/game/data.js';

const bearing = new THREE.Vector3(...sunPositionForSystem('acheron'));
const center = bearing.clone().multiplyScalar(.13);
const normal = new THREE.Vector3(-.15, .95, .28).normalize();
const edge = bearing.clone().negate().projectOnPlane(normal).normalize();
const side = new THREE.Vector3().crossVectors(normal, edge);
const eye = new THREE.Vector3(), aim = new THREE.Vector3();

export async function prepare(runtime) {
    runtime.renderer.renderer.domElement.ownerDocument.defaultView.cancelAnimationFrame(runtime.frameId);
    runtime.audio.setVolumes(0, 0);
    if (runtime.arena) {
        if (runtime.arenaStage?.siteId !== 'acheron-horizon')
            runtime.setupArena({...runtime.arena, site:'acheron-horizon', scenario:'free-flight', testMode:'review'}, false);
    }
    else {
        await runtime.launch();
        runtime.ui.cancelVesperLaunchTransition();
        runtime.save.player.systemId = 'acheron';
        runtime.save.player.navTargetId = 'acheron-belt';
        runtime.renderer.setSystem('acheron');
    }
    runtime.renderer.renderer.domElement.ownerDocument.defaultView.cancelAnimationFrame(runtime.frameId);
    runtime.save.player.throttle = 0;
    runtime.save.player.velocity.fill(0);
    runtime.updateActiveInstance(true);
    runtime.snapshotInterpolationState();
    runtime.syncRender(0, performance.now());
    await runtime.ui.cockpitArtwork?.ready;
}

export function draw(runtime, preset, seconds, trackOldSky = false) {
    const ren = runtime.renderer, camera = ren.camera;
    aim.copy(center);
    if (preset === 'arena') {
        camera.position.fromArray(runtime.save.player.position);
        camera.quaternion.fromArray(runtime.save.player.rotation);
    } else {
        if (preset === 'far') eye.set(-24000, 11500, 38000);
        else if (preset === 'pass') {
            eye.copy(center).addScaledVector(edge, 41000).addScaledVector(normal, Math.cos(seconds*.26)*1700)
                .addScaledVector(side, Math.sin(seconds * .15) * 26000);
        } else {
            const angle = preset === 'orbit' ? (1 - Math.cos(seconds * .18)) * Math.PI / 4
                : preset === 'edge' ? Math.PI / 2 : preset === 'inclined' ? Math.PI / 4 : 0;
            eye.copy(center).addScaledVector(normal, Math.cos(angle) * 90000)
                .addScaledVector(edge, Math.sin(angle) * 90000);
        }
        camera.position.copy(eye);
        if (trackOldSky) aim.copy(bearing).add(eye);
        camera.lookAt(aim);
    }
    camera.updateMatrixWorld();
    ren.skyRoot.position.copy(camera.position);
    ren.skyTime = seconds;
    ren.render();
}

export async function makeCamera(session) {
    await prepare(session);
    return (from, _to, fraction=0) => {
        const seconds = from==='orbit' ? fraction*Math.PI/.18 : fraction*12;
        draw(session,from,seconds);
    };
}
