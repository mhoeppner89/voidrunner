// Fits the Mourning Line ruptures to the real hull triangles and writes
// src/game/wreckDressingSites.js. Run after changing a wreck model or its layout:
// node --import ./tests/helpers/offline-imports.mjs tools/assets/fit-wreck-dressing.mjs
import {readFile, writeFile} from 'node:fs/promises';
import * as THREE from 'three';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {arrangeGraveyardModel} from '../../src/game/graveyardArt.js';
import {GRAVEYARD_MODEL_WRECKS, wreckSectionDelta} from '../../src/game/graveyardLayout.js';
import {seededRandom} from '../../src/game/random.js';

globalThis.createImageBitmap ??= async () => ({width: 1, height: 1});
// Where pilots first see each hull (field coordinates, then the nose), rupture
// radius in metres, and how many. The rays start here, so every site is in
// plain view, and most of them clear the instruments of an Arena start.
const PLAN = {
    battleship: {views: [[350,-700,387,.045,-.045,1]], radius: 23, count: 5, vents: [0, 2, 3], spread: .2},
    carrier: {views: [[-777,953,-2366,.32,-.206,.925], [0,-60,620,.33,.27,-.9]], radius: 19, count: 5, most: 4, vents: [0, 1, 3], spread: .16},
    cruiser: {views: [[0,-60,620,.33,.27,-.9], [350,-700,387,.045,-.045,1]], radius: 15, count: 4, vents: [1], spread: .2},
    frigate: {views: [[0,-60,620,.33,.27,-.9], [350,-700,387,.045,-.045,1]], radius: 5, count: 2, vents: [0], spread: .3},
};
const sites = {};
for (const config of GRAVEYARD_MODEL_WRECKS) {
    const plan = PLAN[config.class];
    if (!plan || sites[config.file]) continue;
    const bytes = await readFile(new URL('../../' + config.file, import.meta.url));
    const source = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const sections = source.children.map(node => node.name);
    const wreck = arrangeGraveyardModel(source, config);
    wreck.position.fromArray(config.local);
    wreck.updateMatrixWorld(true);
    const triangles = [], owner = [], bounds = new Map(), point = new THREE.Vector3();
    wreck.traverse(mesh => {
        if (!mesh.isMesh || /hot conduit|^COLLISION /i.test(mesh.name)) return;
        let node = mesh; while (node && !sections.includes(node.name)) node = node.parent;
        const p = mesh.geometry.attributes.position, index = mesh.geometry.index, box = bounds.get(node.name) ?? new THREE.Box3();
        bounds.set(node.name, box);
        for (let i = 0; i < (index?.count ?? p.count); i++) {
            point.fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
            triangles.push(point.x, point.y, point.z); box.expandByPoint(point);
            if (i % 3 === 0) owner.push(node.name);
        }
    });
    const T = Float64Array.from(triangles);
    const cast = (o, d, far = Infinity) => {
        let best = far, hit = -1;
        for (let i = 0; i < T.length; i += 9) {
            const ax=T[i+3]-T[i],ay=T[i+4]-T[i+1],az=T[i+5]-T[i+2],bx=T[i+6]-T[i],by=T[i+7]-T[i+1],bz=T[i+8]-T[i+2];
            const px=d.y*bz-d.z*by,py=d.z*bx-d.x*bz,pz=d.x*by-d.y*bx,det=ax*px+ay*py+az*pz;
            if (Math.abs(det) < 1e-9) continue;
            const sx=o.x-T[i],sy=o.y-T[i+1],sz=o.z-T[i+2],u=(sx*px+sy*py+sz*pz)/det; if (u<0||u>1) continue;
            const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax,v=(d.x*qx+d.y*qy+d.z*qz)/det; if (v<0||u+v>1) continue;
            const t=(bx*qx+by*qy+bz*qz)/det; if (t>1e-3&&t<best){best=t;hit=i/9;}
        }
        return hit < 0 ? undefined : {t: best, hit};
    };
    const random = seededRandom('dressing:' + config.file), target = [...bounds.values()], found = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let n = 0; n < 1500; n++) {
        const view = plan.views[n % plan.views.length], eye = new THREE.Vector3(...view.slice(0, 3)), nose = new THREE.Vector3(...view.slice(3)).normalize();
        const right = nose.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = right.clone().cross(nose);
        const box = target[Math.floor(random() * target.length)];
        const aim = new THREE.Vector3(random(), random(), random()).multiply(box.getSize(new THREE.Vector3())).add(box.min);
        const direction = aim.sub(eye).normalize();
        if (n % 3) direction.copy(nose).addScaledVector(right, -.75 + random() * 1.5).addScaledVector(up, -.06 + random() * .4).normalize();
        const ahead = direction.dot(nose), rise = direction.dot(up) / ahead;
        const framed = ahead > 0 && Math.abs(direction.dot(right) / ahead) < .75 && rise > -.06 && rise < .34;
        const ray = cast(eye, direction);
        if (!ray) continue;
        a.fromArray(T, ray.hit*9); b.fromArray(T, ray.hit*9+3).sub(a); c.fromArray(T, ray.hit*9+6).sub(a);
        const normal = b.clone().cross(c).normalize(); if (normal.dot(direction) > 0) normal.negate();
        const facing = -normal.dot(direction), radius = plan.radius * (.8 + random() * .45);
        if (facing < .32) continue;
        const at = eye.clone().addScaledVector(direction, ray.t);
        const u = new THREE.Vector3(Math.abs(normal.x) < .8 ? 1 : 0, Math.abs(normal.x) < .8 ? 0 : 1, 0).cross(normal).normalize(), v = normal.clone().cross(u);
        // The whole footprint, lamp included, must lie on even, open plating.
        let error = 0;
        for (let k = 0; k < 12 && error < .11; k++) {
            const angle = k * Math.PI / 6, r = radius * (k % 2 ? 1.5 : 1.05);
            const o = at.clone().addScaledVector(u, Math.cos(angle)*r).addScaledVector(v, Math.sin(angle)*r).addScaledVector(normal, radius*2);
            const down = cast(o, normal.clone().negate(), radius * 3);
            error = Math.max(error, down ? Math.abs(down.t - radius*2) / radius : 1);
        }
        if (error >= .11) continue;
        const section = owner[ray.hit], local = wreck.worldToLocal(at.clone()), delta = wreckSectionDelta(config, section);
        const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(...config.rotation)).invert();
        const localNormal = normal.clone().applyQuaternion(spin);
        if (delta) {
            const undo = new THREE.Quaternion().setFromEuler(new THREE.Euler(...delta.rotation)).invert();
            local.sub(new THREE.Vector3(...delta.position)).applyQuaternion(undo); localNormal.applyQuaternion(undo);
        }
        // Prefer torn ends: distance to the nearer end of the section, by hull length.
        const box2 = bounds.get(section), axis = new THREE.Vector3(1,0,0).applyQuaternion(spin.clone().invert());
        const size = box2.getSize(new THREE.Vector3()), along = Math.abs(at.clone().sub(box2.getCenter(new THREE.Vector3())).dot(axis));
        const half = (Math.abs(axis.x)*size.x + Math.abs(axis.y)*size.y + Math.abs(axis.z)*size.z) / 2;
        found.push({at, view: n % plan.views.length, score: (framed ? .9 : 0) + facing * .6 + along / half - error * 2 + random() * .2,
            site: {section, point: local.toArray().map(x => +x.toFixed(5)), normal: localNormal.toArray().map(x => +x.toFixed(4)),
                turn: +(random() * Math.PI * 2).toFixed(2), radius: +(radius / config.scale).toFixed(5)}});
    }
    found.sort((x, y) => y.score - x.score);
    const picks = [], most = plan.most ?? Math.ceil(plan.count / 2);
    for (let i = 0; i < plan.count; i++) {
        const free = f => picks.filter(p => p.site.section === f.site.section).length < most && !picks.some(p => p.at.distanceTo(f.at) < plan.spread * config.scale);
        const next = found.find(f => f.view === i % plan.views.length && free(f)) ?? found.find(free);
        if (next) picks.push(next);
    }
    sites[config.file] = picks.map(({site}, i) => plan.vents.includes(i) ? {...site, vent: true} : site);
    console.log(config.id, triangles.length / 9, 'triangles', found.length, 'candidates', picks.map(p => p.site.section).join(' | '));
}
await writeFile(new URL('../../src/game/wreckDressingSites.js', import.meta.url),
    `// Generated by tools/assets/fit-wreck-dressing.mjs from the shipped wreck models.\n// Points and normals use each source model's frame, before sections drift apart.\nexport const WRECK_DRESSING_SITES = ${JSON.stringify(sites, null, 1).replace(/\n {3,}/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']')};\n`);
