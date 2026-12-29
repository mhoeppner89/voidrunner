import {stabilizeMaterialNormals} from './materialNormals.js';
import * as THREE from 'three';
import {sharedPaint} from './hullPresentation.js';
import {TURRET_MODEL_DATA} from './turretModelData.js';
// Blender-authored meshes shared across instances; each instance owns only pivots.
const templates = new Map();
const frigateMaterials=new WeakMap();
const unpaintedTurrets=new WeakMap();
// One mesh per pivot after a stock gun takes the hull atlas.
const paintedTurrets=new WeakMap();
const atlasGeometries=new Map();
// These two hulls unwrap each plate separately. Map the stock gun's paint,
// barrel, trim, base, signal and ivory tiles to unbroken areas on that skin.
// Pixel rectangles start at the upper left of the GLB texture.
const panelLayouts = new Map([
    ['Vanguard concept navy ivory charcoal orange PBR', {size:1024,
        1:[278,671,113,102], 3:[92,365,26,26], 4:[41,806,24,24],
        5:[358,32,17,17], 6:[240,329,7,7], 7:[184,449,140,21]}],
    ['reaver | flight armour', {size:1536,
        1:[695,13,74,97], 3:[35,80,54,118], 4:[806,22,57,79],
        5:[433,98,26,26], 6:[1151,45,24,24], 7:[47,1263,17,17]}],
]);
const gunSkins = new WeakMap();
const stockLayout = new WeakMap();
function panelGeometry(geometry, layout) {
    const base = stockLayout.get(geometry) ?? geometry;
    if (!layout) return base;
    let skins = gunSkins.get(base);
    if (!skins) gunSkins.set(base, skins = new Map());
    if (skins.has(layout)) return skins.get(layout);
    const skin = new THREE.BufferGeometry().setIndex(base.index);
    skin.userData.shared = true;
    for (const [name, attr] of Object.entries(base.attributes)) skin.setAttribute(name, attr);
    const uv = base.attributes.uv.clone(), seat = base === supportGeometry;
    for (let i=0; i<uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        const row = seat ? 5 : Math.floor(8*(1-v));
        const [x,y,w,h] = layout[row];
        uv.setXY(i, (x+w*(seat ? u : 8*u%1))/layout.size, (y+h*(seat ? v : 8*v%1))/layout.size);
    }
    skin.setAttribute('uv', uv);
    stockLayout.set(skin, base);
    skins.set(layout, skin);
    return skin;
}
// Each face uses a 56px panel inside the hull's existing 64px atlas tiles.
function armorUV(part,kind,index,geometry){
    const p=geometry.attributes.position,uv=new Float32Array(p.count*2),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<p.count;i++)for(let a=0;a<3;a++){const v=p.array[i*3+a];min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);}
    const [r,g]=part.color,gold=r>.5,light=g>.6;
    for(let i=0;i<p.count;i+=3){
        const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2),n=b.sub(a).cross(c.sub(a));
        const axis=[0,1,2].reduce((best,k)=>Math.abs(n.getComponent(k))>Math.abs(n.getComponent(best))?k:best,0),dims=[0,1,2].filter(k=>k!==axis),face=axis*2+(n.getComponent(axis)>0?1:0);
        let tile;
        if(light)tile=56;
        else if(gold)tile=part.part==='yaw'?32+(index%2):kind==='pdc'&&part.part==='pitch'?24:49;
        else if(r<.1)tile=part.part==='base'?40:24;
        else if(part.part==='pitch'&&axis===1&&n.y>0)tile=32;
        else tile=[8,11,12,13,14,15][(face+index)%6];
        for(let j=0;j<3;j++){
            const k=i+j,u=(p.array[k*3+dims[0]]-min[dims[0]])/Math.max(1e-8,max[dims[0]]-min[dims[0]]),v=(p.array[k*3+dims[1]]-min[dims[1]])/Math.max(1e-8,max[dims[1]]-min[dims[1]]);
            uv[k*2]=(tile%8*64+4+u*56)/512;uv[k*2+1]=1-(Math.floor(tile/8)*64+4+v*56)/512;
        }
    }
    geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.computeTangents();
}
export function paintFrigateTurret(root,hullMaterial,tint=hullMaterial?.color){
    if(!hullMaterial?.map||root.userData.armorAtlas===hullMaterial.map&&root.userData.armorTint.equals(tint))return;
    // Hulls under different stars carry a different paint balance. Turrets on
    // the same atlas and balance share one finish.
    let finishes=frigateMaterials.get(hullMaterial.map);
    if(!finishes)frigateMaterials.set(hullMaterial.map,finishes=[]);
    let material=finishes.find(finish=>finish.color.equals(tint));
    if(!material){
        material=hullMaterial.clone();
        // The hull bakes contact shadows into vertex colors. Turret meshes
        // reuse the atlas but have no color attribute to multiply it by.
        material.vertexColors=false;
        material.color.copy(tint);material.name='Concord turret armor · shared hull atlas';
        material.userData.shared=true;material.userData.borrowedTextures=true;
        stabilizeMaterialNormals(material);finishes.push(material);
    }
    root.traverse(o=>{if(!o.isMesh)return;if(o.userData.damageMaterial){o.userData.damageMaterial.dispose();delete o.userData.damageMaterial;}o.material=material;o.userData.healthyMaterial=material;});
    // With one hull atlas, pigment boundaries need no separate draws. The
    // connector remains independent because it has a different seat transform.
    const unpainted = unpaintedTurrets.get(root);
    if (unpainted) {
        for (const [pivot, meshes] of unpainted.parts) {
            const key = unpainted.kind + ':' + pivot;
            if (!atlasGeometries.has(key))
                atlasGeometries.set(key, joinGeometries(meshes.map(mesh => mesh.geometry)));
            meshes[0].geometry = atlasGeometries.get(key);
            for (let i = 1; i < meshes.length; i++) meshes[i].removeFromParent();
        }
        delete root.userData.visualParts;
        unpaintedTurrets.delete(root);
        paintedTurrets.set(root, {kind: unpainted.kind, meshes: Array.from(unpainted.parts.values(), meshes => meshes[0]),
            support: root.children.find(child => child.userData.turretSeatConnector)});
    }
    const painted = paintedTurrets.get(root);
    if (painted) {
        painted.finish = material;
        const layout = panelLayouts.get(hullMaterial.name);
        if (layout !== painted.layout) {
            painted.layout = layout;
            for (const mesh of painted.meshes) mesh.geometry = panelGeometry(mesh.geometry, layout);
            if (painted.support) painted.support.geometry = panelGeometry(supportGeometry, layout);
        }
    }
    root.userData.armorAtlas=hullMaterial.map;root.userData.armorTint=material.color;delete root.userData.healthFraction;
}
function joinGeometries(parts) {
    if (parts.length === 1) return parts[0];
    const geometry = new THREE.BufferGeometry();
    const count = parts.reduce((n, part) => n + part.attributes.position.count, 0);
    for (const [name, sample] of Object.entries(parts[0].attributes)) {
        const values = new Float32Array(count * sample.itemSize);
        let offset = 0;
        for (const part of parts) {
            const src = part.attributes[name].array;
            values.set(src, offset);
            offset += src.length;
        }
        geometry.setAttribute(name, new THREE.BufferAttribute(values, sample.itemSize));
    }
    const indices = [];
    let offset = 0;
    for (const part of parts) {
        for (const vertex of part.index.array) indices.push(offset + vertex);
        offset += part.attributes.position.count;
    }
    geometry.setIndex(indices);
    geometry.userData.shared = true;
    return geometry;
}

// Parts with identical paint that turn about the same pivot can use one draw.
function buildTurretTemplate(kind) {
    const batches = new Map();
    for (const [index, part] of TURRET_MODEL_DATA[kind].entries()) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(part.normals, 3));
        // Rounded Blender export coordinates left collapsed bevel triangles in
        // the laser housing. Omit those faces once when caching the template.
        const p=geometry.attributes.position.array,indices=[];
        for(let i=0;i<p.length;i+=9){
            const ux=p[i+3]-p[i],uy=p[i+4]-p[i+1],uz=p[i+5]-p[i+2],vx=p[i+6]-p[i],vy=p[i+7]-p[i+1],vz=p[i+8]-p[i+2];
            const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
            if(x*x+y*y+z*z>1e-18)indices.push(i/3,i/3+1,i/3+2);
        }
        geometry.setIndex(indices);
        armorUV(part,kind,index,geometry);
        const key = part.part + ':' + part.color.join(',');
        if (!batches.has(key)) batches.set(key, {part:part.part, color:part.color, geometries:[]});
        batches.get(key).geometries.push(geometry);
    }
    return Array.from(batches.values(), batch => {
        const geometry = joinGeometries(batch.geometries);
        const material = new THREE.MeshStandardMaterial({color:new THREE.Color(...batch.color),metalness:.75,roughness:.4});
        geometry.userData.shared = material.userData.shared = true;
        return {part:batch.part, geometry, material};
    });
}

// A short tapered seat bridges the turret foot to the fitted hull surface.
// The slightly wider hull-side end follows the curved lower wings without
// changing the approved turret pivot or its firing axis.
const supportGeometry = new THREE.CylinderGeometry(.42,.48,1,12);
supportGeometry.userData.shared=true;
export function createTurretModel(kind, size, pedestal=0, footprintScale=1) {
    if (!templates.has(kind)) templates.set(kind, buildTurretTemplate(kind));
    const root = new THREE.Group(), yaw = new THREE.Group(), pitch = new THREE.Group();
    root.name = `${kind}-${size}`; root.userData.pedestal=pedestal;root.userData.footprintScale=footprintScale; root.add(yaw); yaw.add(pitch);
    const parts = new Map(), meshes = [];
    unpaintedTurrets.set(root, {kind, parts, meshes});
    for (const part of templates.get(kind)) {
        const mesh = new THREE.Mesh(part.geometry, part.material);
        meshes.push(mesh);
        mesh.updateMatrix();
        mesh.matrixAutoUpdate=false;
        if (!parts.has(part.part)) parts.set(part.part, []);
        parts.get(part.part).push(mesh);
        if(part.part==='base'){
            mesh.userData.turretBaseFoot=true;
            mesh.scale.x=mesh.scale.z=footprintScale;
            mesh.updateMatrix();
            root.add(mesh);
        }else (part.part === 'yaw' ? yaw : pitch).add(mesh);
    }
    if(pedestal>0){
        const support=new THREE.Mesh(supportGeometry,templates.get(kind)[0].material);
        support.userData.turretSeatConnector=true;
        support.position.y=-.59-pedestal/2;support.scale.y=pedestal;root.add(support);
    }
    root.scale.setScalar(size === 'M' ? 1.3 : 1);
    root.userData.yaw=yaw;root.userData.pitch=pitch;
    root.userData.inverse=new THREE.Quaternion();root.userData.local=new THREE.Vector3();
    return root;
}

const hasRoom = mesh => mesh.count < mesh.instanceMatrix.count;
const intactPaint = ({finish, meshes, support}) => meshes.every(mesh => sharedPaint(mesh.material) === finish) &&
    (!support || sharedPaint(support.material) === finish);

// A Blade flight can have sixty turrets. Keep the original articulated
// meshes for picking, damage and wrecks. Only substitute intact stock or
// atlas-painted parts while drawing the flight camera. Fading, custom-painted
// and overflow mounts use their individual meshes.
export class TurretBatches {
    constructor() {
        this.batches = new Map();
        this.finishes = new Map();
        this.atlases = new Set();
        this.hidden = [];
        this.relative = new THREE.Matrix4();
        this.group = new THREE.Group();
        this.group.name = 'Flight turret instances';
    }
    createBatch(parts) {
        return parts.map(part => {
            const mesh = new THREE.InstancedMesh(part.geometry, part.material, 80);
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.frustumCulled = false;
            mesh.count = 0;
            return mesh;
        });
    }
    stockBatch(kind) {
        let batch = this.batches.get(kind);
        if (!batch) {
            batch = this.createBatch(templates.get(kind));
            this.group.add(...batch);
            this.batches.set(kind, batch);
        }
        return batch;
    }
    paintedBatch(finish, kind, meshes) {
        let entry = this.finishes.get(finish);
        if (!entry) {
            // A separate material keeps the individual meshes from switching
            // program variants with the batch.
            const material = finish.clone();
            material.onBeforeCompile = finish.onBeforeCompile;
            material.customProgramCacheKey = finish.customProgramCacheKey;
            this.finishes.set(finish, entry = {material, batches: new Map()});
        }
        let batch = entry.batches.get(kind);
        if (!batch) {
            // The single seat only needs a part list when the batch is built.
            const parts = kind === 'seat' ? [meshes] : meshes;
            batch = this.createBatch(parts.map(({geometry}) => ({geometry, material: entry.material})));
            this.group.add(...batch);
            entry.batches.set(kind, batch);
        }
        return batch;
    }
    // Instanced atlas paint needs its own program. Flight preparation links and
    // draws these representatives under its cover, then admits the atlas. Guns
    // on an atlas that was never prepared keep their individual meshes instead
    // of compiling a program in a visible frame. A tint changes only a uniform.
    representatives(roots) {
        const meshes = [];
        for (const root of roots) {
            const painted = paintedTurrets.get(root);
            if (!painted || !intactPaint(painted) || meshes.some(mesh => mesh.userData.atlas === painted.finish.map)) continue;
            // The seat has no tangents and therefore a program of its own.
            for (const geometry of [...painted.meshes.map(mesh => mesh.geometry), supportGeometry]) {
                const mesh = new THREE.InstancedMesh(geometry, painted.finish, 1);
                mesh.setMatrixAt(0, this.relative.identity());
                mesh.userData.atlas = painted.finish.map;
                meshes.push(mesh);
            }
        }
        return meshes;
    }
    // Forget finishes from earlier battles so their hull maps can be released.
    admit(meshes) {
        this.atlases = new Set(meshes.map(mesh => mesh.userData.atlas));
        for (const [finish, entry] of this.finishes) if (!this.atlases.has(finish.map)) this.releaseFinish(finish, entry);
    }
    releaseFinish(finish, {material, batches}) {
        for (const batch of batches.values()) for (const mesh of batch) { mesh.removeFromParent(); mesh.dispose(); }
        material.dispose();
        this.finishes.delete(finish);
    }
    submit(mesh, part, eye, frustum) {
        if (!frustum.intersectsObject(part)) return;
        // Camera-relative translations retain precision far from the system
        // origin when converted to Float32 instances.
        const matrix = this.relative.copy(part.matrixWorld), e = matrix.elements;
        e[12] -= eye.x; e[13] -= eye.y; e[14] -= eye.z;
        mesh.setMatrixAt(mesh.count++, matrix);
    }
    // Three updates the gun pivots before calling scene.onBeforeRender, even
    // for hidden objects. Read them here so each mount is transformed once.
    collect = (renderer, scene, camera, target) => {
        this.previous.call(scene, renderer, scene, camera, target);
        const {turrets, frustum} = this;
        const eye = camera.position;
        this.group.position.copy(eye);
        for (const root of turrets.values()) {
            const stock = unpaintedTurrets.get(root), source = stock ?? paintedTurrets.get(root);
            if (!source || !root.visible || (stock && root.userData.pedestal) || root.userData.healthFraction === 0 ||
                root.userData.livery === 'custom' || (root.userData.coverage ?? 1) !== 1) continue;
            // A fleet livery can replace the finish on single guns.
            if (!stock && !(this.atlases.has(source.finish.map) && intactPaint(source))) continue;
            const batch = stock ? this.stockBatch(stock.kind) : this.paintedBatch(source.finish, source.kind, source.meshes);
            const seats = source.support && this.paintedBatch(source.finish, 'seat', source.support);
            if (!batch.every(hasRoom) || (seats && !seats.every(hasRoom))) continue;
            for (let i = 0; i < batch.length; i++) this.submit(batch[i], source.meshes[i], eye, frustum);
            if (seats) this.submit(seats[0], source.support, eye, frustum);
            this.hidden.push(root);
            root.visible = false;
        }
        if (this.hidden.length) {
            for (const mesh of this.group.children) {
                mesh.visible = mesh.count > 0;
                if (mesh.visible) {
                    mesh.instanceMatrix.clearUpdateRanges();
                    mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
                    mesh.instanceMatrix.needsUpdate = true;
                }
            }
            scene.add(this.group);
            this.group.updateMatrixWorld();
        }
    };
    draw(renderer, scene, camera, turrets, frustum) {
        this.turrets = turrets;
        this.frustum = frustum;
        this.previous = scene.onBeforeRender;
        scene.onBeforeRender = this.collect;
        try {
            renderer.render(scene, camera);
        } finally {
            scene.onBeforeRender = this.previous;
            this.previous = this.frustum = this.turrets = undefined;
            this.group.removeFromParent();
            for (const root of this.hidden) root.visible = true;
            this.hidden.length = 0;
            for (const mesh of this.group.children) mesh.count = 0;
        }
    }
    dispose() {
        for (const [finish, entry] of this.finishes) this.releaseFinish(finish, entry);
        this.atlases.clear();
        for (const mesh of this.group.children) mesh.dispose();
    }
}
