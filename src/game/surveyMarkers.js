import * as THREE from 'three';
import {LOCATIONS} from './data.js';
import {loadGlb} from './glbLoader.js';
import {hashString, mulberrySample} from './random.js';
import {DAMAGE_EMIT_RANGE, KIND} from './shipDamageFx.js';

export const PASSIVE_MARKER = 'hushstep:passive-marker';
const UP = new THREE.Vector3(0,1,0);
const TAU = Math.PI * 2;
const CAPACITY = 8; // Six active contracts, the tutorial and Deadwater.

// Passage hardware and the Veil have their own instruments. A survey of an
// ordinary nav fix gets a free-floating probe clear of the permanent mast.
const instrumentSites = new Set([
    'meridian:old-relay', 'wardline:picket-recorder', 'sidereal:the-veil',
    'parallax:skein-reflector', 'longwatch:cusp-receiver', 'tripoint:receiving-arms', 'farwatch:dead-transit-pass', 'needlepoint:blind-vault',
]);

// One opaque primitive. The glass is the only green paint on the ring.
// Key it by colour and local position so the atlas can be repacked freely.
export async function loadSurveyMarker(clock) {
    const model = await loadGlb(new URL('../../assets/models/props/survey-marker.glb', import.meta.url));
    const {geometry, material} = model.getObjectByName('SurveyMarker').children[0];
    material.side = THREE.FrontSide;
    material.customProgramCacheKey = () => 'survey-marker';
    material.onBeforeCompile = shader => {
        shader.uniforms.surveyTime = clock;
        shader.vertexShader = 'uniform float surveyTime; varying float vSurveyPulse;\n' + shader.vertexShader
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vec2 sweep = vec2(sin(surveyTime * .95), cos(surveyTime * .95));
                float crest = max(0., dot(position.xz, sweep) / 5.425);
                vSurveyPulse = abs(position.y) < .31 ? pow(min(1.,crest), 24.) : -1.;`);
        shader.fragmentShader = 'varying float vSurveyPulse;\n' + shader.fragmentShader
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                float glass = smoothstep(.055, .2, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
                vec3 light = vec3(.39, .87, .21) + vec3(.14, 1.1, 1.06) * vSurveyPulse;
                totalEmissiveRadiance += glass * diffuseColor.g * (vSurveyPulse < 0. ? vec3(.08,.27,.15) : light);
                diffuseColor.rgb *= 1. - .68 * glass;`);
    };
    return new THREE.InstancedMesh(geometry,material,CAPACITY);
}

function placement() {
    return {position:new THREE.Vector3(), tilt:new THREE.Quaternion(), id:null, nextPuff:0};
}

class SurveyMarkers {
    count = 0;
    clock = {value:0};
    slots = Array.from({length:CAPACITY}, placement);
    pose = new THREE.Quaternion();
    matrix = new THREE.Matrix4();
    unit = new THREE.Vector3(1,1,1);
    jet = new THREE.Vector3();
    origin = new THREE.Vector3();
    velocity = new THREE.Vector3();

    constructor(view) {
        this.ready = loadSurveyMarker(this.clock).then(mesh => {
            if (view.disposed) { view.disposeObject(mesh); return; }
            this.mesh = mesh;
            mesh.name = 'SV-12 survey markers';
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.visible = false;
            mesh.frustumCulled = false; // Distance culled per instance below.
            mesh.raycast = () => {}; // Preserve the HUD and location pick surfaces.
            view.scene.add(mesh);
            view.renderRevision = (view.renderRevision ?? 0) + 1;
        }).catch(error => {
            console.warn('Survey marker unavailable', error);
            view.surveyRetryAt = view.skyTime + 30;
            view.surveyMarkers = undefined;
        });
    }

    add(id, position, offset, time) {
        for (let i=0; i<this.count; i++) if (this.slots[i].id === id) return;
        const slot = this.slots[this.count++];
        if (slot.id !== id) {
            slot.id = id;
            const seed = hashString(id);
            const azimuth = mulberrySample(seed) * TAU;
            const y = mulberrySample(seed + 1) * 2 - 1, r = Math.sqrt(1-y*y);
            slot.tilt.setFromUnitVectors(UP,this.jet.set(Math.sin(azimuth)*r,y,Math.cos(azimuth)*r));
            slot.phase = TAU * mulberrySample(seed + 2);
            slot.gasSeed = seed + 3;
            slot.nextPuff = time + 3 + 2 * mulberrySample(slot.gasSeed++);
        }
        slot.position.fromArray(position);
        slot.position.y += offset;
    }

    puff(slot, fx) {
        // The GLB's three outboard nozzles end at radius 6.88, 120° apart.
        const theta = 21 * Math.PI / 180 + Math.floor(mulberrySample(slot.gasSeed++) * 3) * TAU / 3;
        this.jet.set(Math.sin(theta),0,Math.cos(theta)).applyQuaternion(this.pose);
        this.origin.copy(slot.position).addScaledVector(this.jet,6.88);
        for (let i=0; i<4; i++) {
            this.velocity.copy(this.jet).multiplyScalar(1.3 + i * 1.15);
            fx.emit(KIND.coldGas,this.origin,this.velocity,0,.10 + .033 * i);
        }
    }

    update(view, fx) {
        const {skyTime:time, reducedHyperdriveMotion:still} = view;
        const mesh = this.mesh;
        if (!mesh) return;
        this.clock.value = still ? 0 : time;
        mesh.count = 0;
        for (let i=0; i<this.count; i++) {
            const slot = this.slots[i], d2 = slot.position.distanceToSquared(view.camera.position);
            if (d2 <= 4 || d2 >= 2500 ** 2) continue;
            this.pose.setFromAxisAngle(UP,slot.phase + this.clock.value * .042).premultiply(slot.tilt);
            mesh.setMatrixAt(mesh.count++,this.matrix.compose(slot.position,this.pose,this.unit));
            if (fx && !still && time >= slot.nextPuff) {
                if (d2 < DAMAGE_EMIT_RANGE ** 2) this.puff(slot,fx);
                slot.nextPuff = time + 3 + 2 * mulberrySample(slot.gasSeed++);
            }
        }
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
}

// Only a local placement can start the download. The active set is tiny and
// changes in place on acceptance, completion, travel and tutorial transitions.
export function syncSurveyMarkers(view, fx) {
    const {systemId, missionMarker, surveyMissions, skyTime} = view;
    if (skyTime < view.surveyRetryAt) return;
    let batch = view.surveyMarkers;
    if (batch) batch.count = 0;
    if (missionMarker && systemId === 'helios-verge') {
        batch ??= new SurveyMarkers(view);
        batch.add(missionMarker.id, missionMarker.position, 0, skyTime);
    }
    if (systemId === LOCATIONS[PASSIVE_MARKER].systemId) {
        batch ??= new SurveyMarkers(view);
        batch.add(PASSIVE_MARKER, LOCATIONS[PASSIVE_MARKER].position, 0, skyTime);
        const post = view.locationMeshes.get(PASSIVE_MARKER)?.surveyProxy;
        if (post) post.visible = !batch.mesh;
    }
    for (let i=0; i<surveyMissions?.length; i++) {
        const mission = surveyMissions[i];
        if (mission.kind !== 'survey') continue;
        const site = LOCATIONS[mission.destination];
        if (!site || site.systemId !== systemId || site.kind !== 'waypoint' || site.scanRouteId || instrumentSites.has(site.id)) continue;
        batch ??= new SurveyMarkers(view);
        batch.add(site.id, site.position, -32, skyTime);
    }
    if (batch) {
        view.surveyMarkers = batch;
        batch.update(view,fx);
    }
}
