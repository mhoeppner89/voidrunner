import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright';
import {SHIPS} from '../../src/game/data.js';

const stock = [
    ['aegir', 'Aegir', 'Heavy bulk hauler', 168],
    ['dvergr', 'Dvergr', 'Asteroid miner', 49],
    ['hermod', 'Hermod', 'Light courier', 16],
    ['portunus', 'Portunus', 'Modular freighter', 106],
    ['khepri', 'Khepri', 'Salvage tug', 38],
    ['theia', 'Theia', 'Passenger liner', 132],
    ['ran', 'Rán', 'Gas harvester and tanker', 152],
    ['daedalus', 'Daedalus', 'Mobile repair ship', 67],
].map(([id, name, role, length]) => ({id, family: id, name, role, length}));
const variants = JSON.parse(await readFile(new URL('../../authoring/civilian-variants.json', import.meta.url), 'utf8'));
const hulls = [...stock, ...variants].map(hull => ({...hull, path: `assets/models/ships/${hull.id}.glb`}));
const base = 'http://127.0.0.1';
const root = resolve(process.env.VR_REVIEW_ROOT ?? '.');
const compareFamilies = process.env.VR_HULLS === 'variants';
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const selected = compareFamilies ? hulls.map(hull => hull.id)
    : (process.env.VR_HULLS ?? stock.map(hull => hull.id).join(',')).split(',').filter(Boolean);
const review = hulls.filter(hull => selected.includes(hull.id));
const stockIds = new Set(stock.map(hull => hull.id));
const out = process.env.VR_OUTPUT_DIR ??
    (review.some(hull => !stockIds.has(hull.id)) ? 'output/civilian-variants' : 'output/civilian-hulls');
const system = process.env.VR_REVIEW_SYSTEM ?? 'meridian';
assert.equal(review.length, selected.length, 'Unknown civilian hull');
for (const {id} of hulls) {
    assert.ok(!Object.hasOwn(SHIPS, id), `${id} appeared in the player roster`);
}
await mkdir(out, {recursive: true});

const browser = await chromium.launch({
    ...(existsSync(chrome) ? {executablePath: chrome} : {}),
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader'],
});
try {
    const page = await browser.newPage({viewport: {width: 960, height: 600}, serviceWorkers: 'block'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(`${base}/**`, async route => {
        const requestPath = new URL(route.request().url()).pathname;
        const path = join(root, requestPath);
        await route.fulfill(existsSync(path) ? {path} : {status: 404});
    });
    await page.route('**/__civilian-hulls-review.html', route => route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>Civilian hull review</title><style>body{margin:0}canvas{display:block}</style>
            <script type="importmap">{"imports":{"three":"./vendor/three.module.min.js"}}</script><canvas></canvas>`,
    }));
    await page.goto(`${base}/__civilian-hulls-review.html`);
    await page.evaluate(async systemId => {
        const T = await import('three');
        const {loadGlb} = await import('/src/game/glbLoader.js');
        const {SPACE_EXPOSURE, applySpaceLighting, createSpaceEnvironment} = await import('/src/game/spaceLighting.js');
        const {stabilizeMaterialNormals} = await import('/src/game/materialNormals.js');
        const {disposeObject} = await import('/src/game/shipPreview.js');
        const {GLB_SHIP_CONFIG, npcShipScaleForVariant} = await import('/src/game/render.js');
        const renderer = new T.WebGLRenderer({canvas: document.querySelector('canvas'), antialias: true});
        renderer.setSize(innerWidth, innerHeight);
        renderer.toneMapping = T.NeutralToneMapping;
        renderer.toneMappingExposure = SPACE_EXPOSURE;
        const scene = new T.Scene();
        scene.background = new T.Color(0x0b1424);
        scene.environment = createSpaceEnvironment();
        const rig = {
            hemi: new T.HemisphereLight(),
            fill: new T.AmbientLight(),
            key: new T.DirectionalLight(),
            rim: new T.DirectionalLight(),
        };
        scene.add(...Object.values(rig));
        applySpaceLighting(rig, systemId);
        const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
        const flightCamera = new T.PerspectiveCamera(74, innerWidth / innerHeight, 0.08, 2_000_000);
        const pixelsPerSide = 128;
        const silhouetteTarget = new T.WebGLRenderTarget(pixelsPerSide, pixelsPerSide);
        const white = new T.MeshBasicMaterial({color: 0xffffff, side: T.DoubleSide, toneMapped: false});
        const black = new T.Color(0x000000);
        const pixels = new Uint8Array(pixelsPerSide * pixelsPerSide * 4);
        let model, bounds;
        const right = new T.Vector3();
        const up = new T.Vector3();
        const center = new T.Vector3();

        window.hullReview = {
            async load({path, variant}) {
                if (model) {
                    scene.remove(model);
                    disposeObject(model);
                }
                const config = GLB_SHIP_CONFIG[variant];
                model = await loadGlb(path ?? config.path ?? `assets/models/ships/${config.file}`);
                if (config) {
                    model.rotation.y = config.yaw;
                    model.scale.setScalar(config.scale * (config.baseScale ?? 1) * npcShipScaleForVariant(variant));
                }
                let meshes = 0;
                const sockets = {};
                model.updateMatrixWorld(true);
                bounds = new T.Box3().setFromObject(model, true);
                model.traverse(object => {
                    if (object.isMesh) {
                        meshes++;
                        stabilizeMaterialNormals(object.material);
                    }
                    if (/^socket_(dock|engine)_\d+$/.test(object.name)) {
                        const point = object.getWorldPosition(new T.Vector3());
                        const heading = new T.Vector3(0, 0, -1)
                            .applyQuaternion(object.getWorldQuaternion(new T.Quaternion())).normalize();
                        const start = point.clone().addScaledVector(heading, 0.12);
                        const departure = new T.Raycaster(start, heading, 0, 10);
                        const ray = new T.Raycaster(start.clone().addScaledVector(heading, 10),
                            heading.clone().negate(), 0, 10);
                        sockets[object.name] = {
                            point: point.toArray(),
                            heading: heading.toArray(),
                            obstructed: ray.intersectObject(model, true).length > 0
                                || departure.intersectObject(model, true).length > 0,
                        };
                    }
                });
                scene.add(model);
                return {size: bounds.getSize(new T.Vector3()).toArray(), meshes, sockets};
            },
            draw(direction, fixedWidth) {
                const heading = new T.Vector3(...direction).normalize();
                const aspect = innerWidth / innerHeight;
                bounds.getCenter(center);
                const halfSpan = bounds.getSize(new T.Vector3()).multiplyScalar(.5);
                right.crossVectors(camera.up, heading).normalize();
                up.crossVectors(heading, right);
                const extent = axis => axis.toArray()
                    .reduce((sum, value, i) => sum + Math.abs(value) * halfSpan.getComponent(i), 0);
                const halfWidth = fixedWidth ? fixedWidth * .5 : Math.max(extent(right), extent(up) * aspect) * 1.08;
                camera.position.copy(center).addScaledVector(heading, 500);
                camera.lookAt(center);
                camera.left = -halfWidth;
                camera.right = halfWidth;
                camera.top = halfWidth / aspect;
                camera.bottom = -camera.top;
                camera.updateProjectionMatrix();
                renderer.render(scene, camera);
                if (renderer.getContext().isContextLost()) throw new Error('WebGL context lost');
                return {triangles: renderer.info.render.triangles, calls: renderer.info.render.calls};
            },
            drawFlyby() {
                bounds.getCenter(center);
                const offset = new T.Vector3(-.94, .26, -.7).normalize();
                flightCamera.position.copy(center).addScaledVector(offset, 180);
                flightCamera.lookAt(center);
                renderer.render(scene, flightCamera);
            },
            release() {
                if (model) disposeObject(model);
                silhouetteTarget.dispose();
                white.dispose();
                scene.environment.dispose();
                renderer.dispose();
                renderer.forceContextLoss();
            },
            // Render untextured orthographic masks at a common length. A taller
            // bridge or a wider beam remains visible after size and paint are removed.
            silhouettes(length) {
                const radius = length * 1.05;
                const maskCamera = new T.OrthographicCamera(-radius, radius, radius, -radius, .1, 1000);
                const background = scene.background;
                const masks = {};
                bounds.getCenter(center);
                scene.background = black;
                scene.overrideMaterial = white;
                renderer.setRenderTarget(silhouetteTarget);
                try {
                    for (const [axis, offset] of Object.entries({bow:[0,0,-1], side:[-1,0,0], plan:[0,1,0]})) {
                        maskCamera.up.set(0, axis === 'plan' ? 0 : 1, axis === 'plan' ? -1 : 0);
                        maskCamera.position.set(...offset).multiplyScalar(500).add(center);
                        maskCamera.lookAt(center);
                        renderer.render(scene, maskCamera);
                        renderer.readRenderTargetPixels(silhouetteTarget, 0, 0, pixelsPerSide, pixelsPerSide, pixels);
                        let grid = '';
                        for (let i = 0; i < pixels.length; i += 4) grid += pixels[i] > 127 ? '1' : '0';
                        masks[axis] = grid;
                    }
                } finally {
                    scene.overrideMaterial = null;
                    scene.background = background;
                    renderer.setRenderTarget(null);
                }
                return masks;
            },
        };
    }, system);

    const shot = async (id, view, direction, width) => {
        const stats = await page.evaluate(([direction, width]) => hullReview.draw(direction, width), [direction, width]);
        assert.ok(stats.triangles > 0 && stats.calls > 0, `${id} drew no hull`);
        await page.screenshot({path: `${out}/${id}-${view}.png`});
        return stats;
    };
    const report = [];
    const failed = [];
    const masks = new Map();
    for (const hull of review) {
        const {id, length} = hull;
        const data = await page.evaluate(hull => hullReview.load(hull), hull);
        if (Math.abs(data.size[2] - length) > length * .03) failed.push(`${id} flight length: ${data.size[2]}`);
        const docks = Object.entries(data.sockets).filter(([name]) => name.startsWith('socket_dock_'));
        if (!data.sockets.socket_dock_1) failed.push(`${id} is missing the primary docking collar`);
        for (const [name, dock] of docks) {
            if (dock.obstructed) failed.push(`${id} ${name} docking axis obstructed: ${JSON.stringify(dock)}`);
        }
        const engines = Object.entries(data.sockets).filter(([name]) => name.startsWith('socket_engine_'));
        if (engines.length < 2) failed.push(`${id} is missing engine sockets`);
        for (const [name, engine] of engines) {
            if (engine.heading[2] <= .95) failed.push(`${id} ${name} exhaust does not face aft`);
            if (engine.obstructed) failed.push(`${id} ${name} exhaust axis obstructed`);
        }
        const draws = await shot(id, 'bow', [-.94, .76, -1.05]);
        await shot(id, 'stern', [.94, .58, 1]);
        await shot(id, 'ventral', [-.94, -.8, -.66]);
        await shot(id, 'scale', [-1, .055, 0], 240);
        await page.evaluate(() => hullReview.drawFlyby());
        await page.screenshot({path: `${out}/${id}-flyby.png`});
        if (compareFamilies) {
            const familyLength = Math.max(...hulls.filter(other => other.family === hull.family).map(other => other.length));
            await shot(id, 'family', [-1, .055, 0], familyLength * 1.18);
            masks.set(id, await page.evaluate(length => hullReview.silhouettes(length), data.size[2]));
        }
        report.push({...hull, ...data, ...draws});
        console.log(id, data.size.map(value => value.toFixed(2)).join(' × '), draws);
    }
    for (const variant of ['kestrel', 'mule', 'atlas-freighter', 'drover', 'caravan', 'skidbladnir', 'concord-frigate']) {
        const data = await page.evaluate(variant => hullReview.load({variant}), variant);
        await shot(variant, 'scale', [-1, .055, 0], 240);
        console.log(variant, 'reference', data.size[2].toFixed(2));
    }
    assert.deepEqual(errors, []);
    await writeFile(`${out}/render-report.json`, JSON.stringify(report, null, 2) + '\n');
    if (compareFamilies) {
        const comparisons = [];
        for (const baseHull of stock) {
            const family = [baseHull, ...variants.filter(hull => hull.family === baseHull.id)];
            assert.equal(family.length, 3);
            for (const [first, second] of [[0, 1], [0, 2], [1, 2]]) {
                const [a, b] = [family[first].id, family[second].id];
                const difference = {};
                for (const [axis, shape] of Object.entries(masks.get(a))) {
                    const other = masks.get(b)[axis];
                    let union = 0, intersection = 0;
                    for (let i = 0; i < shape.length; i++) {
                        union += shape[i] === '1' || other[i] === '1';
                        intersection += shape[i] === '1' && other[i] === '1';
                    }
                    assert.ok(union > 0 && shape.includes('1') && other.includes('1'), `${a}/${b} empty projection`);
                    difference[axis] = Number((1 - intersection / union).toFixed(3));
                }
                if (Math.max(...Object.values(difference)) < .02) failed.push(`${a}/${b} almost identical silhouette`);
                comparisons.push({family: baseHull.id, a, b, difference});
            }
        }
        await writeFile(`${out}/silhouettes.json`, JSON.stringify(comparisons, null, 2) + '\n');
    }
    assert.deepEqual(failed, [], 'Civilian hull clearance or scale verification failed');
    await page.evaluate(() => hullReview.release());
    await page.close();
} finally {
    await browser.close();
}
