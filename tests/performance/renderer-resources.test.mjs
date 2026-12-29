import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({ resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === 'three'
        ? new URL('../../vendor/three.module.min.js', import.meta.url).href
        : specifier, context);
} });
const THREE = await import('three');
const { VolumetricPass } = await import('../../src/game/volumetricPass.js');
const { HullFlashes } = await import('../../src/game/flightArt.js');
const { SpaceRenderer } = await import('../../src/game/render.js');
const { capitalExhaustResources, createCapitalEngineExhaust } = await import('../../src/game/capitalEngineExhaust.js');
const { addStationRadar } = await import('../../src/game/stationRadar.js');
const { harnessSmokeSteps } = await import('../../src/game/cockpits/cockpitSmoke.js');
const { installStationDrawRanges } = await import('../../src/game/stationLod.js');

// Canvas drawing is irrelevant to ownership; keep actual Three textures,
// geometries, materials, cloning and disposal events in these regressions.
globalThis.document = { createElement: () => ({ getContext: () => ({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
}) }) };
function renderer() {
    const r = Object.create(SpaceRenderer.prototype);
    r.pixelTextures = new Set();
    r.hullFlashes = new HullFlashes();
    return r;
}
function watch(resource) {
    let calls = 0;
    resource.addEventListener('dispose', () => calls++);
    return () => calls;
}
test('returning to the title releases the flight’s shared graphics without disturbing another flight', () => {
    const r=renderer();
    const radar=()=>addStationRadar(new THREE.Group(),'helix').rotor;
    const left=radar(), right=radar();
    assert.equal(left.geometry,left.parent.geometry);
    assert.notEqual(left.geometry,right.geometry);
    const mast=watch(left.geometry), other=watch(right.geometry);
    r.disposeObject(left.parent);
    assert.ok(mast());
    assert.equal(other(),0);
    r.disposeObject(right.parent);

    const effects=capitalExhaustResources();
    const first=createCapitalEngineExhaust('concord-cruiser',effects);
    const second=createCapitalEngineExhaust('caravan',effects);
    const twin=createCapitalEngineExhaust('concord-cruiser',effects);
    const counts=[effects.quad,effects.haloMap,first.geometry,second.geometry].map(watch);
    assert.equal(first.geometry,twin.geometry);
    assert.notEqual(first.material.uniforms.uPanel.value,twin.material.uniforms.uPanel.value);
    assert.equal(first.children[0].userData.halo.geometry,second.children[0].userData.halo.geometry);
    assert.equal(first.children[0].userData.halo.material.map,second.children[0].userData.halo.material.map);
    r.disposeObject(first);
    r.disposeObject(second);
    r.disposeObject(twin);
    assert.deepEqual(counts.map(read=>read()),[0,0,0,0]);
    effects.dispose();
    assert.deepEqual(counts.map(read=>read()),[1,1,1,1]);

    function smoke(){
        const steps=harnessSmokeSteps([]);
        let step=steps.next();
        while(!step.done)step=steps.next();
        return step.value.mesh;
    }
    const a=smoke(), b=smoke();
    const [one,two]=[a,b].map(mesh=>mesh.material.uniforms.grain.value);
    assert.notEqual(one,two);
    assert.equal(one.source,two.source);
    const released=[one,two].map(watch);
    r.disposeObject(a);
    assert.deepEqual(released.map(read=>read()),[1,0]);
    r.disposeObject(b);
    assert.deepEqual(released.map(read=>read()),[1,1]);
});
const config = { scale: 1, enginePorts: [[0, 0, 0], [1, 0, 0]] };
function fieldRenderer() {
    const r = renderer();
    r.camera = new THREE.PerspectiveCamera(90, 1, .1, 1000);
    r.viewSphere = new THREE.Sphere();
    r.tmpPosition = new THREE.Vector3(); r.tmpScale = new THREE.Vector3();
    r.tmpEuler = new THREE.Euler(); r.tmpQuaternion = new THREE.Quaternion(); r.tmpMatrix = new THREE.Matrix4();
    return r;
}
function frustum(camera) {
    camera.updateMatrixWorld(true);
    return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}
function piece(position, moving = false) {
    return { position, rotation: [0, 0, 0], scale: [1, 1, 1], moving };
}
function batch(pieces) {
    const geometry = new THREE.BoxGeometry(2, 2, 2); geometry.computeBoundingSphere();
    return { mesh: new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), pieces.length),
        pieces, renderedPieces: [], originRadius: geometry.boundingSphere.radius };
}

test('debris compaction preserves edge objects, restores visibility and refreshes moved pieces', () => {
    const r = fieldRenderer();
    const pieces = [piece([0, 0, -10]), piece([100, 0, 0]), piece([11, 0, -10]), piece([0, 0, 20], true)];
    const b = batch(pieces); r.graveyardBatches = [b];
    const original = JSON.stringify(pieces);
    r.updateGraveyardInstances(frustum(r.camera));
    assert.equal(b.mesh.count, 2); // center-outside third piece overlaps the screen edge
    assert.equal(JSON.stringify(pieces), original, 'rendering must not mutate simulation');
    const version = b.mesh.instanceMatrix.version;
    r.updateGraveyardInstances(frustum(r.camera));
    assert.equal(b.mesh.instanceMatrix.version, version, 'static matrices need no repeat upload');
    r.camera.lookAt(0, 0, 20); r.updateGraveyardInstances(frustum(r.camera));
    assert.equal(b.mesh.count, 1);
    assert.equal(b.renderedPieces[0], pieces[3]);
    pieces[3].position[2] = 21;
    r.updateGraveyardInstances(frustum(r.camera));
    const m = new THREE.Matrix4(); b.mesh.getMatrixAt(0, m); assert.equal(m.elements[14], 21);
    r.camera.position.set(0, 50000, 0); r.updateGraveyardInstances(frustum(r.camera));
    assert.equal(b.mesh.count, 0); assert.equal(b.mesh.visible, false);
    r.camera.position.set(0, 0, 0); r.camera.lookAt(0, 0, -10);
    r.updateGraveyardInstances(frustum(r.camera));
    assert.equal(b.mesh.count, 2); assert.equal(b.mesh.visible, true);
    b.mesh.getMatrixAt(0, m); assert.equal(m.elements[14], -10);
});

test('salvage batches draw and pick only the current hull and breach plate for each visible node', () => {
    const r = fieldRenderer();
    r.wreckNodes = [[0, 0, -20], [40, 0, -20], [80000, 0, -20]].map((position, index) => ({
        // Keep all three in the same seeded plate batch to exercise compaction.
        id: ['0','7','10'][index], position, rotation: [0, 0, 0], shape: 2, salvage: 'scrap', radius: 2, remaining: 1,
    }));
    Object.assign(r, {
        wreckBatches: [], wreckRenderEntries: [], wreckNodeMeshes: new Map(), instanceRoots: new Map(),
        activeInstanceId: 'mourning-line', asteroidMeshes: [], shipMeshes: new Map(), locationMeshes: new Map(), pickupMeshes: new Map(),
        renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) } },
        pointer: new THREE.Vector2(), raycaster: new THREE.Raycaster(),
        createPixelPanelTexture: () => new THREE.Texture(),
    });
    r.createWreckNodes();
    const intact = r.wreckBatches.find(batch => !batch.damaged);
    assert.equal(intact.mesh.count, 2);
    const [target, neighbor, distant] = r.wreckNodes;
    r.updateWreckNodeInstances(1/60,frustum(r.camera));
    assert.deepEqual(intact.mesh.userData.nodeIndices,[0]);
    assert.ok(neighbor.rotation[0]>0,'off-camera salvage keeps tumbling');
    r.camera.lookAt(...neighbor.position);
    r.updateWreckNodeInstances(0,frustum(r.camera));
    assert.deepEqual(intact.mesh.userData.nodeIndices,[1]);
    assert.deepEqual(r.pickTarget(50,50),{kind:'wreck',id:neighbor.id});
    r.selectedWreckId=target.id;
    r.updateWreckNodeInstances(0,frustum(r.camera));
    assert.deepEqual(intact.mesh.userData.nodeIndices,[0,1]);
    r.selectedWreckId=undefined;
    target.remaining = 0;
    for (let face = 0; face < 6; face++) {
        target.salvageImpactLocal = [0, 0, 0];
        target.salvageImpactLocal[face >> 1] = face % 2 === 0 ? 1 : -1;
        r.updateWreckNodeInstances(1 / 60);
        const damaged = r.wreckBatches.find(batch => batch.face === face);
        assert.equal(damaged.mesh.count, 1);
        assert.equal(damaged.plate.count, 1);
        assert.equal(r.wreckBatches.filter(batch => batch.mesh.visible).length, 2);
        assert.equal(intact.mesh.count, 1);
        assert.equal(intact.mesh.userData.nodeIndices[0], 1);
        for (const node of [target, neighbor]) {
            r.camera.lookAt(...node.position);
            r.camera.updateMatrixWorld();
            assert.deepEqual(r.pickTarget(50, 50), { kind: 'wreck', id: node.id });
        }
    }
    r.camera.position.x = 80000;
    r.selectedWreckId = target.id;
    r.updateWreckNodeInstances(0);
    assert.equal(intact.mesh.count, 1);
    assert.equal(intact.entries[0].node, distant);
    assert.equal(r.wreckBatches.find(batch => batch.face === 5).entries[0].node, target);
    const rotation = target.rotation.slice();
    r.selectedWreckId = undefined;
    r.updateWreckNodeInstances(1 / 60);
    assert.deepEqual(target.rotation, rotation);
    assert.equal(r.wreckBatches.filter(batch => batch.plate?.visible).length, 0);
});

test('compacted asteroids retain raycast identity and natural colors when selected or scanned', () => {
    const r = fieldRenderer();
    const nodes = [piece([0, 0, -10]), piece([100, 0, 0])];
    nodes.forEach((node, index) => Object.assign(node, { id: String(index), radius: 1 }));
    const b = batch(nodes);
    b.kind = 'iron'; b.entries = nodes.map((node, index) => ({ node, index })); b.renderedEntries = [];
    b.mesh.userData.nodeIndices = [0, 1]; r.asteroidMeshes = [b];
    r._asteroidPalettes = { iron: { base: 0x123456, scan: 0xabcdef } };
    const ray = new THREE.Raycaster();
    for (const index of [0, 1, 0]) {
        r.camera.lookAt(...nodes[index].position);
        r.selectedAsteroidId = String(index);
        r.updateAsteroidInstances(frustum(r.camera));
        assert.equal(b.mesh.count, 1);
        b.mesh.updateMatrixWorld(true);
        ray.setFromCamera(new THREE.Vector2(), r.camera);
        const hit = ray.intersectObject(b.mesh)[0];
        assert.ok(hit, 'tap ray still hits the visible asteroid');
        assert.equal(b.mesh.userData.nodeIndices[hit.instanceId], index);
        const color = new THREE.Color(); b.mesh.getColorAt(0, color);
        assert.equal(color.getHex(), 0x123456);
        const version = b.mesh.instanceColor.version;
        nodes[index].scanned = true;
        r.selectedAsteroidId = undefined;
        r.updateAsteroidInstances(frustum(r.camera));
        b.mesh.getColorAt(0, color);
        assert.equal(color.getHex(), 0x123456);
        assert.equal(b.mesh.instanceColor.version, version, 'selection and scanning need no color upload');
    }
});
test('asteroid culling keeps the same visible rocks and pick order as the camera sphere test', () => {
    const r=fieldRenderer(), nodes=Array.from({length:80}, (_,i)=>({
        ...piece([35*Math.cos(i), 22*Math.sin(2*i), i-40]),
        scale:[1, 1.5, 0.8], radius:1+i%3,
    }));
    const b=batch(nodes);
    b.kind='iron'; b.renderedEntries=[]; b.mesh.userData.nodeIndices=[];
    b.entries=nodes.map((node,index)=>({node,index}));
    r.asteroidMeshes=[b]; r._asteroidPalettes={iron:{base:0x123456}};
    for (let i=0; i<16; i++) {
        r.camera.rotation.set(i*.3, i*.7, i*.1);
        const view=frustum(r.camera);
        const expected=b.entries.filter(({node})=>view.intersectsSphere(new THREE.Sphere(
            new THREE.Vector3().fromArray(node.position), b.originRadius * node.radius * 1.5 + 1
        ))).map(entry=>entry.index);
        r.updateAsteroidInstances(view, i%2===0);
        const count=b.mesh.userData.asteroidViewCount ?? b.mesh.count;
        assert.deepEqual(b.mesh.userData.nodeIndices.slice(0,count),expected);
    }
});

test('cached shadow frames cull rocks but a shadow refresh includes off-camera casters', () => {
    const r = fieldRenderer(), nodes = [piece([0, 0, -10]), piece([0, 0, 20])];
    const b = batch(nodes);
    b.kind = 'iron'; b.entries = nodes.map((node, index) => ({ node: {...node, radius: 1}, index }));
    b.renderedEntries = []; b.mesh.userData.nodeIndices = [];
    Object.assign(r, { asteroidMeshes: [b], _asteroidPalettes: {iron: {base: 0xffffff}},
        qualityMode: 'low', atmosphereShells: [], viewProjection: new THREE.Matrix4(), viewFrustum: new THREE.Frustum(),
        activeInstanceId: 'shardbelt', instanceRoots: new Map([['shardbelt', { visible: true }]]), sunLight: { shadow: {} },
        renderer: {shadowMap: {enabled: true, autoUpdate: false, needsUpdate: false}},
        renderPixelScene() {}, skyTime: 5, asteroidShadowRefreshAt: 5.25 });
    r.render();
    assert.equal(b.mesh.count, 1);
    r.skyTime = 5.25; r.render();
    assert.equal(r.sunLight.shadow.needsUpdate, true);
    assert.equal(b.mesh.count, 2, 'the rock behind the camera can still cast a shadow');
    r.renderer.renderBufferDirect=(camera,scene,geometry,material,mesh)=>mesh.count;
    const release=installStationDrawRanges(r.renderer,r.camera);
    const draw=camera=>r.renderer.renderBufferDirect(camera,null,b.mesh.geometry,b.mesh.material,b.mesh);
    assert.equal(draw(r.camera),1);
    assert.equal(draw(new THREE.OrthographicCamera()),2);
    assert.equal(b.mesh.count,2,'drawing the pilot view restores the complete shadow batch');
    assert.equal(b.mesh.userData.nodeIndices[0],0);
    r.camera.lookAt(0,0,20);
    r.updateAsteroidInstances(frustum(r.camera),true);
    assert.equal(draw(r.camera),1);
    assert.deepEqual(b.mesh.userData.nodeIndices,[1,0]);
    const transform=new THREE.Matrix4(),point=new THREE.Vector3();
    for(let i=0;i<2;i++){
        b.mesh.getMatrixAt(i,transform);
        assert.deepEqual(point.setFromMatrixPosition(transform).toArray(),nodes[1-i].position);
    }
    release();
    r.renderer.shadowMap.needsUpdate = false; // the driver has consumed the new shadow map
    r.camera.lookAt(0, 0, 20); r.skyTime += .04; r.render();
    assert.equal(b.mesh.count, 1); assert.equal(b.mesh.userData.nodeIndices[0], 1);
});

test('rotated off-center long rocks keep their visible tips when the origin is outside the view', () => {
    const r = fieldRenderer(), geometry = new THREE.BoxGeometry(12, 2, 3).translate(5, 0, 0);
    geometry.computeBoundingSphere();
    const node = {...piece([35, 0, -13]), scale: [5, 1.7, .8], radius: 1, moving: true};
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 1);
    mesh.userData.nodeIndices = [];
    r.asteroidMeshes = [{mesh, entries: [{node, index: 17}], renderedEntries: [], kind: 'iron',
        originRadius: geometry.boundingSphere.center.length() + geometry.boundingSphere.radius}];
    r._asteroidPalettes = {iron: {base: 0xffffff}};
    const view = frustum(r.camera), position = new THREE.Vector3().fromArray(node.position);
    assert.equal(view.containsPoint(position), false);
    let visiblePoses = 0;
    for (let angle = 0; angle < 24; angle++) {
        node.rotation = [.3, angle * Math.PI / 12, .1];
        const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...node.rotation));
        const expected = new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(...node.scale));
        r.updateAsteroidInstances(view);
        const observed = new THREE.Matrix4(); mesh.getMatrixAt(0, observed);
        let visible = false;
        for (let i = 0; i < geometry.attributes.position.count; i++) {
            const local = new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i);
            const world = local.clone().applyMatrix4(expected);
            if (!view.containsPoint(world)) continue;
            visible = true;
            assert.equal(mesh.count, 1); assert.equal(mesh.userData.nodeIndices[0], 17);
            assert.ok(world.distanceTo(local.applyMatrix4(observed)) < .00001);
        }
        if (visible) visiblePoses++;
    }
    assert.ok(visiblePoses > 2 && visiblePoses < 24);
});

function model() {
    const source = new THREE.Group();
    source.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture() })));
    return source;
}

test('trail-free ships reuse glow textures and preserve cached hulls', () => {
    const r = renderer(), source = model();
    const hull = source.children[0];
    const hullGeometry = watch(hull.geometry), hullTexture = watch(hull.material.map), hullMaterial = watch(hull.material);
    for (let i = 0; i < 30; i++) {
        const ship = r.createGlbShipMesh({ id: String(i), role: 'pirate', hostile: true }, source, config, 'talon');
        const flare = ship.userData.engineFlares[0].material.map;
        const flareDisposed = watch(flare);
        assert.equal(ship.children[0].children.filter(child => child.isMesh).length, 1, 'only the hull mesh remains');
        const tintDisposed = watch(ship.children[0].children[0].material);
        r.disposeGlbShip(ship);
        assert.equal(flareDisposed(), 0, 'shared glow stays alive for the next ship');
        assert.equal(r.radialTextureCache.size, 1, 'identical ship glows use one bitmap');
        assert.equal(tintDisposed(), 1);
    }
    assert.equal(hullGeometry(), 0);
    assert.equal(hullTexture(), 0);
    assert.equal(hullMaterial(), 0);
    assert.equal(r.pixelTextures.size, 0, 'no exhaust texture is allocated');
});

test('retiring healthy or damaged turrets preserves the hull textures they borrow', async () => {
    const {createTurretModel, paintFrigateTurret} = await import('../../src/game/turretModels.js');
    const {setFrigateComponentDamage} = await import('../../src/game/frigateComponents.js');
    const r = renderer();
    const hull = new THREE.MeshStandardMaterial({
        map: new THREE.Texture(), normalMap: new THREE.Texture(),
        roughnessMap: new THREE.Texture(), metalnessMap: new THREE.Texture(),
    });
    const maps = ['map', 'normalMap', 'roughnessMap', 'metalnessMap'];
    const disposed = maps.map(slot => watch(hull[slot]));
    const neighbor = createTurretModel('laser', 'M');
    paintFrigateTurret(neighbor, hull);
    for (const health of [100, 0]) {
        const turret = createTurretModel('laser', 'M');
        paintFrigateTurret(turret, hull);
        setFrigateComponentDamage(turret, health, 100);
        const privateMaterials = new Set();
        turret.traverse(o => {
            if (o.isMesh && !o.material.userData.shared) privateMaterials.add(o.material);
        });
        const privateDisposals = [...privateMaterials].map(watch);
        r.disposeObject(turret);
        assert.ok(disposed.every(read => read() === 0), 'live hull maps must stay resident');
        assert.ok(privateDisposals.every(read => read() === 1), 'private damage materials are released');
        neighbor.traverse(o => {
            if (o.isMesh) for (const slot of maps) assert.equal(o.material[slot], hull[slot]);
        });
    }
    r.disposeObject(neighbor);
    assert.ok(disposed.every(read => read() === 0));
    // The cached hull remains the owner and releases its maps at shutdown.
    r.disposeObject(new THREE.Mesh(new THREE.BoxGeometry(), hull));
    assert.ok(disposed.every(read => read() === 1));
});

test('a freshly refreshed turret survives accumulated simulation time before rendering', () => {
    const r = renderer();
    Object.assign(r, {
        scene: new THREE.Scene(), skyTime: 10, instanceRoots: new Map(),
        locationMeshes: new Map(), jumpPointVisuals: [], effects: [],
        updatePdcTracers() {}, updateRailPlumes() {}, updateHyperdriveFx() {},
    });
    const show = () => r.showTurret('npc-0', new THREE.Vector3(), new THREE.Vector3(0,0,-1), 'S');
    show();
    const turret = r.turretMeshes.get('npc-0');
    // Three catch-up steps have run since the previous draw. The mount was
    // refreshed on the last step, so none of that earlier time should age it.
    r.pendingWorldVisualDt = .3;
    r.updateWorldVisuals();
    assert.equal(r.turretMeshes.get('npc-0'), turret);
    r.skyTime = 10.2; show();
    r.pendingWorldVisualDt = .2; r.updateWorldVisuals();
    assert.equal(r.turretMeshes.get('npc-0'), turret);
    r.skyTime = 10.46;
    r.pendingWorldVisualDt = .26; r.updateWorldVisuals();
    assert.equal(r.turretMeshes.has('npc-0'), false, 'unrefreshed mounts still retire');
});

test('renderer shutdown releases postprocessing and cached resources', () => {
    const r = renderer();
    globalThis.window = { removeEventListener() {} };
    r.scene = new THREE.Scene();
    r.scene.environment = new THREE.Texture();
    let closed=0;
    r.galacticBandBlob = {};
    r.galacticBandMaterial = { map:{ image:{ close(){closed++;} } } };
    r.activeStationLods = [{}];
    r.locationRoot = new THREE.Group();
    r.locationRoot.add(new THREE.Group());
    r.locationMeshes = new Map([['helix',r.locationRoot]]);
    r.scene.add(r.locationRoot);
    r.dockAtlasChange = r.canPickLocation = () => true;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
    r.scene.add(sprite);
    r.shipMeshes = new Map();
    r.glbShipModels = new Map([['talon', model()]]);
    r.glbShipLoading = new Map();
    r.stationColliders = new Map([['helix',{}]]);
    r.stationDockObstacles = new Map([['helix',[]]]);
    r.dynamicRoot = new THREE.Group();
    r.screenTextures = [];
    r.bloomSceneTarget = new THREE.WebGLRenderTarget(2, 2);
    r.pixelSceneTarget = new THREE.WebGLRenderTarget(2,2);
    r.pixelResolveMaterial = new THREE.ShaderMaterial();
    r.pixelQuad = new THREE.Mesh(new THREE.PlaneGeometry(),r.pixelResolveMaterial);
    r.sunLight=new THREE.DirectionalLight();r.sunLight.shadow.map=new THREE.WebGLRenderTarget(2,2);
    r.bloomBlurTargets = [new THREE.WebGLRenderTarget(2, 2), new THREE.WebGLRenderTarget(2, 2)];
    r.bloomBrightMaterial = new THREE.ShaderMaterial();
    r.bloomBlurMaterial = new THREE.ShaderMaterial();
    r.bloomCompositeMaterial = new THREE.ShaderMaterial();
    r.bloomQuad = new THREE.Mesh(new THREE.PlaneGeometry(), r.bloomCompositeMaterial);
    const gl = { polygonOffset() {} };
    let lost = false;
    r.baseDraw = () => {};
    r.renderer = {
        domElement: { removeEventListener() {}, remove() {} }, dispose() {},
        info: { programs: [{}] }, capabilities: { reversedDepthBuffer: true },
        getContext: () => gl, forceContextLoss() { lost = true; },
        renderBufferDirect() {},
    };
    const glow = r.radialTexture('#ffffff', '#123456');
    r.showCapitalCharge('siege-lance',new THREE.Vector3(),1);
    const charge=r.capitalCharges.get('siege-lance');
    r.exhaustResources=capitalExhaustResources();
    const resources = [r.exhaustResources.quad,r.exhaustResources.haloMap,charge.geometry,charge.material,sprite.geometry, sprite.material, glow, r.scene.environment, r.sunLight.shadow.map, r.bloomSceneTarget, ...r.bloomBlurTargets,
        r.bloomBrightMaterial, r.bloomBlurMaterial, r.bloomCompositeMaterial, r.bloomQuad.geometry,
        r.pixelSceneTarget,r.pixelResolveMaterial,r.pixelQuad.geometry,
        r.glbShipModels.get('talon').children[0].geometry];
    const counts = resources.map(watch);
    r.dispose();
    assert.equal(r.renderer.renderBufferDirect, r.baseDraw);
    assert.equal(r.scene.children.length, 0);
    assert.equal(r.renderer.info.programs.length, 0);
    assert.equal(Object.hasOwn(gl, 'polygonOffset'), false);
    assert.equal(lost, true);
    assert.deepEqual(counts.map(count => count()), resources.map(() => 1));
    assert.equal(r.radialTextureCache.size, 0);
    assert.equal(r.stationColliders.size, 0);
    assert.equal(r.stationDockObstacles.size, 0);
    assert.equal(closed,1);
    assert.equal(r.galacticBandBlob,undefined);
    assert.equal(r.activeStationLods.length,0);
    assert.equal(r.locationRoot.children.length,0);
    assert.equal(r.locationMeshes.size,0);
    assert.equal(r.dockAtlasChange,undefined);
    assert.equal(r.canPickLocation,undefined);
});

test('shared source materials are tinted once per ship and released once', () => {
    const r = renderer(), source = model();
    source.add(new THREE.Mesh(source.children[0].geometry, source.children[0].material));
    const a = r.createGlbShipMesh({ id: 'a', role: 'pirate', hostile: true }, source, config, 'talon');
    const b = r.createGlbShipMesh({ id: 'b', role: 'trader', faction: 'concord' }, source, config, 'talon');
    const material = a.children[0].children[0].material;
    assert.equal(material, a.children[0].children[1].material);
    assert.notEqual(material, source.children[0].material, 'source palette stays untouched');
    assert.notEqual(material, b.children[0].children[0].material, 'different ships keep independent palettes');
    assert.equal(a.userData.emissiveMaterials.length, 1);
    const disposed = watch(material); r.disposeGlbShip(a); assert.equal(disposed(), 1);
    r.disposeGlbShip(b);
});
test('glow cache has bounded retention; overflow textures remain individually owned', () => {
    const r = renderer();
    for (let i = 0; i < 70; i++) {
        const texture = r.radialTexture('#ffffff', `#${i.toString(16).padStart(6, '0')}`);
        assert.equal(Boolean(texture.userData.shared), i < 64);
        if (i >= 64) {
            const disposed = watch(texture);
            r.disposeObject(new THREE.Sprite(new THREE.SpriteMaterial({ map: texture })));
            assert.equal(disposed(), 1);
        }
    }
    assert.equal(r.radialTextureCache.size, 64);
});

test('racing hulls skip unused fracture preparation while combat ships retain it',()=>{
 const r=renderer(),source=model(),scheduled=[];r.wreckFactory={schedule:ship=>scheduled.push(ship)};
 const racer=r.createGlbShipMesh({id:'race',role:'racer',race:{},faction:'independents'},source,config,'talon');
 assert.equal(scheduled.length,0);assert.ok(racer.userData.glb);
 const combat=r.createGlbShipMesh({id:'combat',role:'pirate',hostile:true},source,config,'talon');
 assert.deepEqual(scheduled,[combat]);r.disposeGlbShip(racer);r.disposeGlbShip(combat);
});

test('mining delivery cycles retain hidden drone buffers and shader references until the unit is removed',()=>{
 const r=renderer();r.droneVisuals={};r.droneSyncRevision=0;r.dynamicRoot=new THREE.Group();r.camera=new THREE.PerspectiveCamera();r.dronePrevPosition=new THREE.Vector3();r.dronePrevRotation=new THREE.Quaternion();
 let created=0,disposed=0;r.createDroneVisual=unit=>{created++;const root=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());body.geometry.addEventListener('dispose',()=>disposed++);root.add(body);r.dynamicRoot.add(root);return{root,beam:new THREE.Group(),engine:new THREE.Group(),lamp:new THREE.Mesh(),type:unit.type,glow:.2};};
 r.updateMiningDebris=r.updateRepairSparks=()=>{};
 const unit={id:'miner',type:'mining',hull:10,state:'mining',position:[0,0,-50],rotation:[0,0,0,1]},fleet={unitsById:{miner:unit}},player={shipId:'wayfarer',outfitting:{loadouts:{wayfarer:{droneBays:[{unitIds:['miner']}]}}}};
 r.syncDrones(fleet,undefined,1,player);const visual=r.droneVisuals.miner;
 for(let i=0;i<30;i++){
  unit.state='stowed';r.syncDrones(fleet,undefined,1,player);assert.equal(r.droneVisuals.miner,visual);assert.equal(visual.root.visible,false);
  unit.state='mining';r.syncDrones(fleet,undefined,1,player);assert.equal(r.droneVisuals.miner,visual);assert.equal(visual.root.visible,true);
 }
 assert.equal(created,1);assert.equal(disposed,0);
 unit.state='stowed';player.outfitting.loadouts.wayfarer.droneBays[0].unitIds=[];r.syncDrones(fleet,undefined,1,player);assert.equal(disposed,1);assert.equal(r.droneVisuals.miner,undefined,'uninstalled stock must not retain GPU resources');
});

test('only the player’s close drone is hidden from the cockpit camera',()=>{
 const r=renderer();r.droneVisuals={};r.droneSyncRevision=0;r.dynamicRoot=new THREE.Group();r.camera=new THREE.PerspectiveCamera();r.cockpit=new THREE.Group();r.dronePrevPosition=new THREE.Vector3();r.dronePrevRotation=new THREE.Quaternion();
 r.createDroneVisual=unit=>({root:new THREE.Group(),beam:new THREE.Group(),engine:new THREE.Group(),lamp:new THREE.Mesh(),type:unit.type,glow:.2});r.updateMiningDebris=r.updateRepairSparks=()=>{};
 const own={id:'own',type:'pdc',hull:10,state:'escorting',position:[0,0,-2]},other={...own,id:'other',ownerId:'ship-1'},fleet={unitsById:{own,other}},player={shipId:'wayfarer'};
 r.syncDrones(fleet,undefined,1,player);assert.equal(r.droneVisuals.own.root.visible,false);assert.equal(r.droneVisuals.other.root.visible,true);
 own.position=[0,0,-8];r.syncDrones(fleet,undefined,1,player);assert.equal(r.droneVisuals.own.root.visible,true);
 own.position=[0,0,-2];r.cockpit.visible=false;r.syncDrones(fleet,undefined,1,player);assert.equal(r.droneVisuals.own.root.visible,true);
});

test('environment shader preparation restores hidden regions and shadow settings',async()=>{
 const r=renderer(),region=new THREE.Group(),scene=new THREE.Scene(),originalTarget={};region.visible=false;scene.add(region);const calls=[];let target=originalTarget;
 Object.assign(r,{scene,camera:new THREE.PerspectiveCamera(),instanceRoots:new Map([['shardbelt',region]]),sunLight:{castShadow:false},isIOS:false,bloomSceneTarget:{},bloomEnabled:()=>true,prepareCombatWarmup:()=>new THREE.Group(),renderer:{shadowMap:{enabled:false,type:THREE.PCFShadowMap},getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},compileAsync:async()=>{calls.push({region:region.visible,shadow:r.renderer.shadowMap.enabled,type:r.renderer.shadowMap.type});}}});
 await r.prepareActiveScene();assert.equal(calls.length,2);assert.ok(calls.every(c=>c.region));assert.ok(calls.some(c=>c.shadow&&c.type===THREE.PCFSoftShadowMap));
 assert.equal(region.visible,false);assert.equal(r.renderer.shadowMap.enabled,false);assert.equal(r.renderer.shadowMap.type,THREE.PCFShadowMap);assert.equal(r.sunLight.castShadow,false);assert.equal(target,originalTarget);
});

test('one Apple sun program covers the approach, entry and exit without drawing a distant shadow map', async () => {
    const r = fieldRenderer(), region = new THREE.Group(), scene = new THREE.Scene();
    region.visible = false;
    scene.add(region);
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.shadow.autoUpdate = sun.shadow.needsUpdate = false;
    scene.add(sun);
    const shadow = {enabled: true, type: THREE.PCFSoftShadowMap, autoUpdate: false, needsUpdate: false};
    const calls = [];
    Object.assign(r, {scene, systemId: 'helios-verge', instanceRoots: new Map([['shardbelt', region]]),
        sunLight: sun, stableSun: true, isIOS: true, bloomEnabled: () => false,
        prepareCombatWarmup: () => new THREE.Group(), updateDistantInstanceVisibility() {},
        renderer: {shadowMap: shadow, getRenderTarget: () => null, setRenderTarget() {},
            compileAsync: async () => {calls.push([region.visible, shadow.enabled, sun.castShadow]);}}});
    await r.compileFlightMaterials(null);
    assert.deepEqual(calls, [[true, true, true]]);
    assert.equal(region.visible, false);
    assert.equal(shadow.needsUpdate, false);
    r.setActiveInstance('shardbelt');
    assert.ok(shadow.needsUpdate && sun.shadow.needsUpdate);
    shadow.needsUpdate = sun.shadow.needsUpdate = false;
    r.setActiveInstance('shardbelt');
    assert.equal(shadow.needsUpdate, false, 'staying inside the belt must not invalidate the cached map');
    shadow.needsUpdate = sun.shadow.needsUpdate = true;
    r.setActiveInstance(undefined);
    assert.ok(shadow.enabled && sun.castShadow);
    assert.ok(!shadow.needsUpdate && !sun.shadow.needsUpdate);
});

test('capital charge resources retire with their ship and on effect reset',()=>{
    const r=renderer();
    Object.assign(r,{scene:new THREE.Scene(),shipMeshes:new Map(),dynamicRoot:new THREE.Group()});
    const origin=new THREE.Vector3();
    for(let i=0;i<32;i++){
        const id='siege-'+i,actor={id,position:[0,0,0],rotation:[0,0,0,1]};
        const hull=new THREE.Group();
        hull.position.x=50;r.shipMeshes.set(id,hull);
        r.showCapitalCharge(id+'-lance',origin,1,actor,0xffffff,false);
        const mesh=r.capitalCharges.get(id+'-lance'),materialDisposals=watch(mesh.material);
        const geometryDisposals=watch(mesh.geometry);
        r.syncTurretAttachments();
        assert.equal(mesh.parent,r.scene);
        assert.deepEqual(mesh.position.toArray(),[0,0,0]);
        if(i%3===0)r.syncShips([]);
        else if(i%3===1){hull.visible=false;r.syncTurretAttachments();}
        else r.clearEffects();
        r.shipMeshes.clear();
        assert.equal(geometryDisposals(),1);
        assert.equal(mesh.parent,null);
        assert.equal(materialDisposals(),1);
        assert.equal(r.capitalCharges.size,0);
    }
});

test('storm preparation yields with the flight target bound and an early entry finishes only missing layers',async()=>{
    const {createThunderheadVolume}=await import('../../src/game/locations/thunderheadVolume.js');
    const {createVeilVolume}=await import('../../src/game/locations/veilVolume.js');
    const {seededRandom}=await import('../../src/game/random.js');
    const flight={},layers=new Map();
    let bound=flight,slice,draws=0;
    const renderer={
        getRenderTarget:()=>bound,
        setRenderTarget(target,z){bound=target;slice=z;},
        render(quad){
            assert.equal(quad.material.uniforms.layer.value,slice);
            assert.equal(layers.get(bound)??0,slice);
            layers.set(bound,slice+1);draws++;
        },
    };
    const pass=new VolumetricPass(renderer);
    const storm=createThunderheadVolume({sun:new THREE.Vector3(1,0,0),phone:true,seed:seededRandom('Bellows towers')});
    storm.bake=storm.prepareSteps(renderer);
    while(draws<160) {
        const before=draws;
        assert.equal(storm.bake.next().done,false);
        assert.ok(draws-before<=8);
        assert.equal(bound,flight);
        assert.equal(storm.ready,false);
    }
    pass.setProvider(storm);
    assert.equal(bound,flight);
    assert.equal(storm.ready,true);
    assert.deepEqual([...layers.values()],[64,32,128,128,128]);
    const veil=createVeilVolume({phone:true});
    pass.setProvider(veil);
    assert.equal(veil.uniforms.uDetail.value,storm.uniforms.uDetail.value);
    assert.equal(draws,480,'visiting the Veil reuses existing noise');
    storm.dispose();veil.dispose();pass.dispose();
});

test('interleaved gas keeps the opaque depth binding and odd-sized history across resizes and provider changes', () => {
    const scene = {};
    let bound = scene;
    const pass = new VolumetricPass({
        getRenderTarget: () => bound, initRenderTarget() { bound = null; },
        setRenderTarget(target) { bound = target; },
    });
    pass.provider = {interleaved: true};
    pass.ensureTargets(869, 328, THREE.UnsignedIntType);
    assert.equal(bound,scene);
    const packed = pass.gasTarget;
    assert.deepEqual([packed.width, packed.height], [218, 82]);
    assert.deepEqual(pass.history.map(t => [t.width, t.height]), [[435, 164], [435, 164]]);
    pass.historyValid = true;
    pass.ensureTargets(869, 328, THREE.UnsignedIntType);
    assert.equal(pass.gasTarget, packed);
    assert.ok(pass.historyValid);
    // 436 resolved columns still need the same 218 packed columns.
    pass.ensureTargets(872, 328, THREE.UnsignedIntType);
    assert.equal(bound,scene);
    assert.equal(pass.history[0].width, 436);
    assert.equal(pass.historyValid, false);
    pass.provider = {};
    pass.ensureTargets(872, 328, THREE.UnsignedIntType);
    assert.deepEqual([pass.gasTarget.width, pass.gasTarget.height], [436, 164]);
    pass.dispose();
});

test('flight batches preserve stock turret pivots and restore visibility even on a failed draw', async () => {
    const {createTurretModel, TurretBatches} = await import('../../src/game/turretModels.js');
    const {camera} = fieldRenderer(), scene = new THREE.Scene();
    camera.position.x = 100000;
    const guns = [0, 1, 2, 3].map(i => {
        const gun = createTurretModel('pdc','M');
        gun.position.set(camera.position.x + i, 0, -40);
        gun.userData.yaw.rotation.y = .3;
        gun.userData.pitch.rotation.x = .5;
        scene.add(gun);
        return gun;
    });
    guns[1].userData.fleetPainted = true; // no atlas, still the stock finish
    guns[2].userData.coverage = .5;
    guns[3].userData.healthFraction = 0;
    const batches = new TurretBatches(), view = frustum(camera);
    let updates = 0, calls = 0;
    const update = guns[0].updateMatrixWorld;
    guns[0].updateMatrixWorld = function(force) { updates++; update.call(this, force); };
    const previous = scene.onBeforeRender = function() { assert.equal(this, scene); calls++; };
    assert.throws(() => batches.draw({ render() {
        scene.updateMatrixWorld();
        scene.onBeforeRender(this, scene, camera, null);
        assert.deepEqual(guns.map(g=>g.visible), [false,false,true,true]);
        assert.ok(batches.group.children.length > 0);
        assert.equal(updates, 1);
        const matrix = new THREE.Matrix4();
        for (const mesh of batches.group.children) {
            assert.equal(mesh.count, 2);
            mesh.getMatrixAt(1, matrix);
            matrix.premultiply(batches.group.matrixWorld);
            const part = guns[1].getObjectByProperty('geometry', mesh.geometry);
            assert.ok(matrix.elements.every((x,i)=>Math.abs(x-part.matrixWorld.elements[i]) < 1e-5));
        }
        throw Error('interrupted draw');
    }}, scene, camera, guns, view), /interrupted draw/);
    assert.ok(guns.every(g=>g.visible));
    assert.equal(scene.onBeforeRender, previous);
    assert.equal(calls, 1);
    assert.equal(batches.group.parent, null);
    assert.ok(batches.group.children.every(mesh=>!mesh.count));
    batches.dispose();
});

test('atlas-painted guns share draws only after their program was prepared', async () => {
    const {createTurretModel, paintFrigateTurret, TurretBatches} = await import('../../src/game/turretModels.js');
    const {setCoverage} = await import('../../src/game/hullPresentation.js');
    const {camera} = fieldRenderer(), scene = new THREE.Scene(), view = frustum(camera);
    const hull = new THREE.MeshStandardMaterial({map: new THREE.Texture(), normalMap: new THREE.Texture()});
    const guns = [0, 0, 0, .5, 0].map((pedestal, i) => {
        const gun = createTurretModel('laser', 'S', pedestal);
        gun.position.set(i - 2, 0, -40);
        paintFrigateTurret(gun, hull);
        scene.add(gun);
        return gun;
    });
    // A completed fade leaves an equivalent private copy of the paint.
    setCoverage(guns[1], .5); setCoverage(guns[1], 1);
    guns[2].traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
    guns[4].userData.healthFraction = 0;
    const batches = new TurretBatches(), seen = () => {
        let state;
        batches.draw({render() {
            scene.updateMatrixWorld();
            scene.onBeforeRender(this, scene, camera, null);
            state = {individual: guns.map(g => g.visible), counts: batches.group.children.map(m => m.count)};
        }}, scene, camera, guns, view);
        return state;
    };
    assert.deepEqual(seen(), {individual: [true, true, true, true, true], counts: []}, 'no unprepared program in flight');
    const samples = batches.representatives(guns);
    assert.equal(samples.length, 4, 'three pivots and the seat');
    assert.ok(samples.every(mesh => mesh.material === guns[0].getObjectByProperty('isMesh', true).material));
    batches.admit(samples);
    const state = seen();
    assert.deepEqual(state.individual, [false, false, true, false, true], 'liveries and destroyed guns stay separate');
    assert.deepEqual(state.counts, [3, 3, 3, 1]);
    assert.ok(guns.every(gun => gun.visible));
    for (const mesh of batches.group.children) {
        assert.notEqual(mesh.material, samples[0].material);
        assert.equal(mesh.material.map, hull.map);
        assert.equal(mesh.material.customProgramCacheKey(), samples[0].material.customProgramCacheKey());
    }
    const released = batches.group.children.map(mesh => watch(mesh.material));
    batches.admit([]);
    assert.ok(released.every(calls => calls() === 1), 'an earlier battle does not retain its hull maps');
    assert.equal(batches.group.children.length, 0);
    assert.deepEqual(seen().individual, [true, true, true, true, true]);
    batches.dispose();
});

test('batches of one rock shape own their vertex arrays and share the vertex data', async () => {
    const {instanceGeometryView} = await import('../../src/game/render.js');
    const source = new THREE.IcosahedronGeometry(1, 1);
    source.userData.shared = true;
    const first = instanceGeometryView(source), second = instanceGeometryView(source);
    assert.equal(new Set([source.id, first.id, second.id]).size, 3);
    for (const name in source.attributes) assert.equal(first.attributes[name], source.attributes[name]);
    assert.equal(first.index, source.index);
    assert.equal(first.boundingSphere, source.boundingSphere);
    assert.equal(first.userData.shared, true);
    const a = watch(first), b = watch(second);
    first.dispose();
    source.dispose();
    assert.deepEqual([a(), b()], [1, 1], 'the source releases remaining views once');
    source.dispose();
    assert.deepEqual([a(), b()], [1, 1]);
});
