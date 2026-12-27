import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
registerHooks({ resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === 'three'
        ? new URL('../../vendor/three.module.min.js', import.meta.url).href
        : specifier, context);
} });
const THREE = await import('three');
const { buildGlbScene } = await import('../../src/game/glbLoader.js');
const { GLB_SHIP_CONFIG, SpaceRenderer } = await import('../../src/game/render.js');
const { GameUI } = await import('../../src/game/ui.js');
const { batchStaticShipPrimitives, fractureGeometry } = await import('../../src/game/shipGeometry.js');

test('static plating batches preserve independent component visibility and original fracture inputs', () => {
    const model = new THREE.Group(), paint = new THREE.MeshStandardMaterial();
    const components = [new THREE.Group(), new THREE.Group()];
    const surfaces = new Map();
    for (const component of components) {
        model.add(component);
        component.matrixAutoUpdate = false;
        for (let i = 0; i < 2; i++) {
            const geometry = new THREE.PlaneGeometry();
            const mesh = new THREE.Mesh(geometry, paint);
            mesh.matrixAutoUpdate = false;
            component.add(mesh);
            surfaces.set(mesh, geometry.attributes.position);
        }
    }
    batchStaticShipPrimitives(model, new Set(components));
    for (const component of components) {
        const [hull, joined] = component.children;
        assert.equal(hull.geometry.index.count, 12);
        assert.equal(hull.layers.mask, 1);
        assert.equal(joined.layers.mask, 0);
    }
    for (const [mesh, positions] of surfaces) assert.equal(fractureGeometry(mesh).attributes.position, positions);
    components[0].visible = false;
    let visibleTriangles = 0;
    model.traverseVisible(mesh => { if (mesh.isMesh && mesh.layers.mask) visibleTriangles += mesh.geometry.index.count / 3; });
    assert.equal(visibleTriangles, 4);
});

test('Mule defence guns batch per joint and track independently without losing fracture surfaces', async () => {
    const { readFile } = await import('node:fs/promises');
    const bytes = await readFile(new URL('../../assets/models/ships/mule.glb', import.meta.url));
    const previous = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async () => ({width:1024,height:1024});
    let root;
    try { root = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)); }
    finally { globalThis.createImageBitmap = previous; }
    const renderer=Object.create(SpaceRenderer.prototype),config=GLB_SHIP_CONFIG.mule;
    const pieces=[];
    root.traverse(m=>{if(m.isMesh && m.name.includes('PDC'))pieces.push(m);});
    const original=pieces.map(m=>m.geometry.index.count);
    renderer.prepareGlbShip(root,config,'mule');
    const visible=pieces.filter(m=>m.layers.mask);
    assert.equal(visible.length,6);
    assert.equal(visible.reduce((n,m)=>n+m.geometry.index.count,0),original.reduce((a,b)=>a+b,0));
    assert.deepEqual(pieces.map(m=>fractureGeometry(m).index.count),original);
    renderer.radialTexture=()=>new THREE.Texture();
    renderer.wreckFactory={schedule(){}};
    const actor={id:'marigold',variant:'mule',faction:'independents',livery:'original'};
    const ship=renderer.createGlbShipMesh(actor,root,config,'mule');
    renderer.shipMeshes=new Map([[actor.id,ship]]);
    const [a,b]=ship.userData.embeddedTurrets;
    const pose=joint=>joint.matrixWorld.clone();
    ship.updateMatrixWorld(true);
    const before=[a,a.userData.yaw,a.userData.pitch,b.userData.pitch].map(pose);
    renderer.showTurret('marigold-0',actor.position,new THREE.Vector3(1,.4,-.7).normalize(),'S','pdc',null,1,0,1,1,actor,0);
    ship.updateMatrixWorld(true);
    assert.deepEqual(pose(a),before[0]);
    assert.notDeepEqual(pose(a.userData.yaw),before[1]);
    assert.notDeepEqual(pose(a.userData.pitch),before[2]);
    assert.deepEqual(pose(b.userData.pitch),before[3]);
});

function cockpitNodeMocks() {
    const bezels = new Map();
    const instruments = {
        style: { values: {}, setProperty(name, value) { this.values[name] = value; } },
        removeAttribute(name) {
            if (name === 'style') this.style.values = {};
        },
        querySelector(selector) { return bezels.get(selector); },
        append(element) { bezels.set('.' + element.className.split(' ').at(-1), element); },
    };
    return {
        instruments,
        nodes: {
            '.cockpit-instruments': instruments,
            '.canopy-aperture': { setAttribute(name, value) { this[name] = value; } },
            '.canopy-art-mask': { setAttribute(name, value) { this[name] = value; } },
            '.cockpit-art': { style: {} },
        },
    };
}

function createCockpitElement(tagName) {
    return {
        tagName,
        style: { values: {}, setProperty(name, value) { this.values[name] = value; } },
        setAttribute(name, value) { this[name] = value; },
    };
}

function mockCockpitBrowser(t, search = '') {
    const names = ['location', 'document', 'requestAnimationFrame', 'cancelAnimationFrame'];
    const previous = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
    const frames = new Map();
    let nextFrame = 0;
    globalThis.location = { search };
    globalThis.document = { baseURI: 'https://voidrunner.test/', createElement: createCockpitElement };
    globalThis.requestAnimationFrame = callback => { frames.set(++nextFrame, callback); return nextFrame; };
    globalThis.cancelAnimationFrame = id => frames.delete(id);
    t.after(() => names.forEach((name, i) => {
        if (previous[i]) Object.defineProperty(globalThis, name, previous[i]);
        else delete globalThis[name];
    }));
    return () => {
        for (const [id, callback] of frames) { frames.delete(id); callback(); }
    };
}

test('static GLB parts preserve world transforms while the model root moves', async () => {
    // Include an authored shear matrix: recomposing it from TRS would lose it.
    const matrix = [1, 0, 0, 0, .3, 1, 0, 0, 0, 0, 1, 0, 4, 5, 6, 1];
    const json = { asset: { version: '2.0' }, scenes: [{ nodes: [0] }],
        nodes: [{ translation: [1, 2, 3], children: [1] }, { matrix }] };
    const text = JSON.stringify(json), padded = text.padEnd(Math.ceil(text.length / 4) * 4, ' ');
    const buffer = new ArrayBuffer(28 + padded.length), view = new DataView(buffer);
    view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, buffer.byteLength, true);
    view.setUint32(12, padded.length, true); view.setUint32(16, 0x4e4f534a, true);
    new Uint8Array(buffer, 20, padded.length).set(new TextEncoder().encode(padded));
    view.setUint32(20 + padded.length, 0, true); view.setUint32(24 + padded.length, 0x004e4942, true);
    const root = await buildGlbScene(buffer);
    const expected = new THREE.Group(), parent = new THREE.Group(), child = new THREE.Group();
    parent.position.set(1, 2, 3); child.matrix.fromArray(matrix); child.matrixAutoUpdate = false;
    parent.add(child); expected.add(parent);
    let recompositions = 0;
    for (const object of [root.children[0], root.children[0].children[0]]) {
        const update = object.updateMatrix;
        object.updateMatrix = function () { recompositions++; return update.call(this); };
    }
    for (let i = 0; i < 60; i++) {
        for (const model of [root, expected]) {
            model.position.set(i, -i, 2); model.rotation.y = i / 10; model.scale.setScalar(1 + i / 60);
            model.updateMatrixWorld(true);
        }
        assert.deepEqual(root.children[0].children[0].matrixWorld.elements, child.matrixWorld.elements);
    }
    assert.equal(recompositions, 0);
    assert.equal(root.matrixAutoUpdate, true);
});

test('Wayfarer, Atlas and Lancer canopy panes are mirrored and unobstructed by hull triangles', async () => {
    const { readFile } = await import('node:fs/promises');
    const previous = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024 });
    try {
        for (const name of ['wayfarer', 'atlas', 'lancer']) {
            const bytes = await readFile(new URL(`../../assets/models/ships/${name}.glb`, import.meta.url));
            const root = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
            const config = GLB_SHIP_CONFIG[name === 'wayfarer' ? 'kestrel' : name === 'atlas' ? 'atlas-freighter' : name];
            root.rotation.y = config.yaw;
            root.updateMatrixWorld(true);
            const meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); });
            const hull = meshes.filter(m => !m.material.name.startsWith('VR_Canopy_'));
            // The authored canopy is symmetric across local Z. Apply the same
            // hull yaw used in flight, then reflect in that plane's world-space
            // normal; this catches orientation regressions without assuming the
            // runtime symmetry plane remains world Z for every GLB.
            const symmetryNormal = new THREE.Vector3(0, 0, 1)
                .applyAxisAngle(new THREE.Vector3(0, 1, 0), config.yaw);
            for (const mesh of meshes.filter(m => m.material.name.startsWith('VR_Canopy_'))) {
                const positions = mesh.geometry.attributes.position;
                const points = Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld));
                for (const p of points) {
                    const mirror = p.clone().addScaledVector(symmetryNormal, -2 * p.dot(symmetryNormal));
                    const tolerance = name === 'atlas' ? 5e-4 : 1e-6;
                    assert.ok(points.some(q => q.distanceTo(mirror) < tolerance), `${name}: unmatched ${mesh.material.name} vertex`);
                }
                if (mesh.material.name !== 'VR_Canopy_Glass') continue;
                const index = mesh.geometry.index;
                for (let i = 0; i < index.count; i += 3) {
                    const [a, b, c] = [0, 1, 2].map(offset => points[index.getX(i + offset)].clone());
                    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
                    if (normal.y < 0) normal.negate();
                    // Samples near corners and through the middle catch hull
                    // faces bridging a window even when its vertices are clear.
                    for (const weights of [[1/3,1/3,1/3], [.8,.1,.1], [.1,.8,.1], [.1,.1,.8]]) {
                        const point = a.clone().multiplyScalar(weights[0]).addScaledVector(b, weights[1]).addScaledVector(c, weights[2]);
                        const ray = new THREE.Raycaster(point.clone().addScaledVector(normal, .05), normal.clone().negate(), 0, .05001);
                        assert.equal(ray.intersectObjects(hull, false).length, 0, `${name}: hull covers canopy pane`);
                    }
                }
            }
        }
    } finally {
        if (previous) globalThis.createImageBitmap = previous;
        else delete globalThis.createImageBitmap;
    }
});

test('own hull redraws for content, size and canvas changes; targets remain live', () => {
    globalThis.window = { devicePixelRatio: 1 };
    let clears = 0;
    const context = new Proxy({}, { get: (_, key) => key === 'clearRect' ? () => clears++ : () => {}, set: () => true });
    const canvas = { width: 150, height: 110, clientWidth: 150, clientHeight: 110, getContext: () => context };
    const ui = Object.create(GameUI.prototype); ui.ownHullCanvas = canvas;
    const draw = (missiles = 2) => ui.drawHullOutline(ui.ownHullCanvas, 'kestrel', 0, 'cyan', false, missiles, 4);
    draw(); const first = clears; assert.equal(first, 1);
    for (let i = 0; i < 60; i++) draw();
    assert.equal(clears, first);
    draw(1); assert.equal(clears, first + 1);
    canvas.clientWidth = 200; draw(1); assert.equal(clears, first + 2);
    window.devicePixelRatio = 2; draw(1); assert.equal(clears, first + 2, 'monitor pixels stay on the CSS grid across DPR changes');
    ui.ownHullCanvas = { ...canvas }; draw(1); assert.equal(clears, first + 3);
    ui.drawHullOutline(canvas, 'kestrel'); ui.drawHullOutline(canvas, 'kestrel');
    assert.equal(clears, first + 4, 'an unchanged target keeps its pixels');
    ui.drawHullOutline(canvas, 'kestrel', .01);
    assert.equal(clears, first + 5, 'a turning target redraws immediately');
});

test('small monitor bitmaps keep their displayed aspect ratio without legacy size floors',()=>{
    const context=new Proxy({}, {get:(_,key)=>key==='measureText'?()=>({width:10}):()=>{},set:()=>true});
    const canvas={width:0,height:0,clientWidth:35,clientHeight:47,getContext:()=>context,getBoundingClientRect:()=>{throw Error('must not measure a banking transform');}};
    // A real context exposes its canvas; use an explicit get trap for it.
    const ctx=new Proxy(context,{get:(target,key)=>key==='canvas'?canvas:target[key]});canvas.getContext=()=>ctx;
    const ui=Object.create(GameUI.prototype);ui.monitorRatio=2;ui.ownHullCanvas=canvas;ui.radarContext=ctx;
    ui.drawHullOutline(canvas,'kestrel');assert.deepEqual([canvas.width,canvas.height],[70,94]);
    ui.drawObjectOutline(canvas,'station');assert.deepEqual([canvas.width,canvas.height],[70,94]);
    ui.drawRadar([], [.2,.5,1]);assert.deepEqual([canvas.width,canvas.height],[70,94]);
});

test('fixed cockpit avoids per-frame inherited motion style updates while other hulls retain them',()=>{
    const writes=[],renderer={shell:{dataset:{cockpitPaint:'wayfarer'},style:{setProperty:(...args)=>writes.push(args)}},shellStyleValues:new Map()};
    for(const name of ['--cockpit-shift-x','--cockpit-shift-y','--cockpit-roll','--cockpit-zoom'])SpaceRenderer.prototype.setShellStyle.call(renderer,name,'1');
    assert.equal(writes.length,0);
    SpaceRenderer.prototype.setShellStyle.call(renderer,'--damage-warning','.5');assert.equal(writes.length,1);
    delete renderer.shell.dataset.cockpitPaint;
    SpaceRenderer.prototype.setShellStyle.call(renderer,'--cockpit-roll','1deg');assert.equal(writes.length,2);
});

test('default flight activates each 3D cockpit once and defers the painted assets', async t => {
    const {SHIPS} = await import('../../src/game/data.js');
    const flushFrames = mockCockpitBrowser(t);
    const {nodes} = cockpitNodeMocks(), ui = Object.create(GameUI.prototype);
    ui.root = {dataset:{}};
    ui.el = selector => nodes[selector];
    ui.warmImageSlots = new Map();
    const activated = [];
    ui.cockpitArtwork = {activate(id,{deferPaint}) {
        assert.equal(deferPaint,true,id);
        activated.push(id);
    }};
    ui.preloadImageSet = (_slot,urls) => assert.deepEqual(urls,[]);
    const hulls = Object.keys(SHIPS).filter(id => !SHIPS[id].npcOnly);
    for (const shipId of hulls) {
        ui.setCockpitShip(shipId);
        ui.setCockpitShip(shipId);
        await ui.preloadSessionAssets({player:{shipId}},{includeLocation:false});
    }
    assert.deepEqual(activated,hulls);
    flushFrames();
});

test('painted fallback images are preloaded on ship changes, not every HUD update', t => {
    const ui = Object.create(GameUI.prototype);
    const { nodes, instruments } = cockpitNodeMocks();
    const flushFrames = mockCockpitBrowser(t,'?cockpit=paint');
    ui.root = { dataset: {} }; ui.el = (selector) => nodes[selector];
    let preloads = 0; ui.preloadImageSet = () => { preloads++; };
    ui.setCockpitShip('vanguard');
    assert.equal(nodes['.cockpit-art'].style.backgroundImage,'none');
    assert.equal(instruments.querySelector('.cockpit-bezel-own'),undefined,'approved full frames do not rebuild separate bezels');
    for (let i = 0; i < 60; i++) ui.setCockpitShip('vanguard');
    assert.equal(preloads, 1);
    delete ui.root.dataset.cockpitShip;
    ui.setCockpitShip('vanguard'); assert.equal(preloads, 2);
    flushFrames();
});

test('the painted fallback warms the approved full frame and pilot assets for each hull', async t => {
    const {readFile}=await import('node:fs/promises');
    const {SHIPS}=await import('../../src/game/data.js');
    const {getCockpitDefinition,paintedCockpitAssets}=await import('../../src/game/cockpitDefinitions.js');
    const {nodes,instruments}=cockpitNodeMocks(),ui=Object.create(GameUI.prototype);
    ui.root={dataset:{}};ui.el=selector=>nodes[selector];
    const kitCalls=[],preloaded=[];ui.cockpitArtwork={activate:id=>kitCalls.push(id),deactivate:()=>{throw Error('Player hull unexpectedly left the approved cockpit renderer');}};
    ui.preloadImageSet=(_set,urls)=>preloaded.push(...urls);
    const flushFrames=mockCockpitBrowser(t,'?cockpit=paint'),frames=new Set();
    for(const id of Object.keys(SHIPS).filter(id=>!SHIPS[id].npcOnly)){
        const definition=getCockpitDefinition(id);assert.ok(definition,`${id} has an approved cockpit`);
        preloaded.length=0;ui.setCockpitShip(id);
        assert.equal(ui.root.dataset.cockpitShip,id);assert.equal(kitCalls.at(-1),id);
        assert.equal(nodes['.cockpit-art'].style.backgroundImage,'none');
        assert.equal(instruments.querySelector('.cockpit-bezel-own'),undefined,'full painted rims are never reconstructed');
        for(const asset of paintedCockpitAssets(id))assert.ok(preloaded.includes(asset),`${id} warms ${asset}`);
        assert.ok(!preloaded.some(url=>url.includes(`cockpit-${id}-sprite`)),`${id} does not warm a legacy plate`);
        const png=await readFile(new URL(definition.shell));assert.equal(png[25],6,`${id} retains transparent glass`);
        // The TX-4S is the scout variant of the TX-4, with the same complete cockpit.
        if (id === 'iris') assert.equal(definition, getCockpitDefinition('talon'));
        else {
            assert.ok(!frames.has(definition.shell), `${id} has a distinct full frame`);
            frames.add(definition.shell);
        }
        const count=kitCalls.length;for(let n=0;n<60;n++)ui.setCockpitShip(id);assert.equal(kitCalls.length,count,'steady HUD updates never reactivate the cockpit');
    }
    flushFrames();
});

test('flight log groups identical consecutive notices without merging different rewards', () => {
    const ui = Object.create(GameUI.prototype);
    ui.save = { world: { time: 1 } }; ui.recentEvents = [];
    ui.pushEvent('Bounty: 100 credits', 'success');
    ui.save.world.time = 2; ui.pushEvent('Bounty: 100 credits', 'success');
    assert.equal(ui.recentEvents.length, 1); assert.equal(ui.recentEvents[0].count, 2);
    ui.pushEvent('Bounty: 200 credits', 'success');
    assert.equal(ui.recentEvents.length, 2);
    ui.save.world.time = 10; ui.pushEvent('Bounty: 200 credits', 'success');
    assert.equal(ui.recentEvents.length, 3);
});

// Use the actual packed ship: this also exercises multiple material primitives
// and the interleaved accessors emitted by the asset packer. Browser probes
// separately verify JPEG decoding and visible output.
test('packed ship preserves authored glass PBR values and geometry', async () => {
    const { readFile } = await import('node:fs/promises');
    const bytes = await readFile(new URL('../../assets/models/ships/wayfarer.glb', import.meta.url));
    const previous = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024 });
    try {
        const root = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        const meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); });
        const glass = meshes.find(m => /^VR_Canopy_.*glass$/i.test(m.material.name));
        assert.ok(glass, 'separate canopy glass is loaded');
        assert.ok(Math.abs(glass.material.metalness - .35) < 1e-6);
        assert.ok(Math.abs(glass.material.roughness - .16) < 1e-6);
        assert.equal(glass.material.transparent, false);
        const hull = meshes.find(m => m.material.map);
        assert.equal(hull.material.map.anisotropy, 8);
        let triangles = 0;
        for (const mesh of meshes) {
            const pos = mesh.geometry.attributes.position;
            assert.ok([...pos.array].every(Number.isFinite));
            assert.ok([...mesh.geometry.index.array].every(i => i < pos.count));
            triangles += mesh.geometry.index.count / 3;
        }
        assert.ok(triangles < 30000, 'Wayfarer remains below its reduced geometry budget');
    } finally {
        if (previous) globalThis.createImageBitmap = previous;
        else delete globalThis.createImageBitmap;
    }
});


test('static target schematics avoid repeated canvas uploads and invalidate on content/size changes',()=>{
 let clears=0;const ctx=new Proxy({},{get:(_,key)=>key==='clearRect'?()=>clears++:()=>{},set:()=>true});
 const canvas={width:150,height:110,clientWidth:150,clientHeight:110,getContext:()=>ctx};
 const ui=Object.create(GameUI.prototype);
 ui.drawObjectOutline(canvas,'station');for(let i=0;i<120;i++)ui.drawObjectOutline(canvas,'station');assert.equal(clears,1);
 ui.drawObjectOutline(canvas,'planet');assert.equal(clears,2);
 canvas.clientWidth=200;ui.drawObjectOutline(canvas,'planet');assert.equal(clears,3);
 ui.drawHullOutline(canvas,'kestrel');ui.drawObjectOutline(canvas,'planet');assert.equal(clears,5,'returning from a ship restores the static schematic');
});
