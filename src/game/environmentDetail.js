import * as THREE from 'three';
import {seededRandom} from './random.js';
import {loadStationDetailTexture} from './glbLoader.js';

// Regional and salvage materials already sample the same image as colour.
// Keep the original forward height differences where a texel resolves. Use
// explicit gradients in the conditional so neighbouring fragments may opt out.
export function resolvedRockBump(material) {
    material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
            vec2 uvDx = dFdx(vBumpMapUv), uvDy = dFdy(vBumpMapUv);
            vec2 size = vec2(textureSize(bumpMap, 0));
            float footprint = max(length(uvDx * size), length(uvDy * size));
            vec2 slope = vec2(0.);
            if (footprint < 2.) {
                slope = vec2(textureGrad(bumpMap, vBumpMapUv + uvDx, uvDx, uvDy).r,
                             textureGrad(bumpMap, vBumpMapUv + uvDy, uvDx, uvDy).r) - sampledDiffuseColor.rr;
                slope *= bumpScale * (1. - smoothstep(1., 2., footprint));
            }
            normal = perturbNormalArb(-vViewPosition, normal, slope, faceDirection);
        `);
    };
    material.customProgramCacheKey = () => 'resolved-rock-bump';
}

// A shared, mipmapped single-channel map keeps distant settlement clusters
// stable. Offsets and the local land colour distinguish inhabited worlds.
function settlementMap() {
    const w=1024, h=512, pixels=new Uint8Array(w*h), random=seededRandom('settlement-belts');
    for(let i=0;i<235;i++){
        const cx=random()*w, cy=h*(.5+(random()+random()-1)*.39);
        const angle=random()*Math.PI, dx=Math.sin(angle), dy=Math.cos(angle);
        const radius=3+random()**3*12;
        for(let j=0;j<radius*4;j++){
            const along=(random()-random())*radius, across=(random()-random())*radius*.42;
            const x=Math.round(cx+along*dx-across*dy), y=Math.round(cy+along*dy+across*dx);
            const k=y*w+((x+w)%w);
            pixels[k]=Math.max(pixels[k],70+random()*185);
        }
    }
    const texture=new THREE.DataTexture(pixels,w,h,THREE.RedFormat);
    texture.wrapS=THREE.RepeatWrapping;
    texture.generateMipmaps=true;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
    return texture;
}

const settlements = {azure:[0,.78],vesper:[.31,.32],'meridian-prime':[.67,1.25]};
export function lightWorld(material,id,direction,owner){
    const cities=settlements[id];
    const sun=new THREE.Vector3(...direction).normalize();
    material.customProgramCacheKey=()=>cities?'settled-world':'world-terminator';
    material.onBeforeCompile=shader=>{
        shader.uniforms.worldSun={value:sun};
        // Use the smooth sphere, never the relief normals, for the horizon.
        shader.vertexShader='uniform vec3 worldSun; varying float vAltitude;\n'+shader.vertexShader
            .replace('#include <begin_vertex>',`#include <begin_vertex>
                vAltitude=dot(normalize(mat3(modelMatrix)*normal),worldSun);`);
        if(cities){
            shader.uniforms.towns={value:owner.settlements??=settlementMap()};
            shader.uniforms.townProfile={value:new THREE.Vector2(...cities)};
        }
        shader.fragmentShader='varying float vAltitude;\n'+(cities?'uniform sampler2D towns; uniform vec2 townProfile;\n':'')+shader.fragmentShader
            .replace('#include <opaque_fragment>',`
                float daylight=smoothstep(-.19,.25,vAltitude);
                float dawn=1.-smoothstep(.0,.21,abs(vAltitude-.025));
                outgoingLight*=mix(vec3(.16,.22,.35),vec3(1.),daylight);
                outgoingLight+=dawn*vec3(.085,.027,.009)*sqrt(max(diffuseColor.rgb,vec3(0.)));
                ${cities?`#ifdef USE_MAP
                    float clump=texture2D(towns,vMapUv+vec2(townProfile.x,0.)).r;
                    float land=smoothstep(-.016,.045,diffuseColor.r-diffuseColor.b*.83);
                    land*=1.-smoothstep(.24,.56,diffuseColor.b);
                    float night=1.-smoothstep(-.24,.015,vAltitude);
                    outgoingLight+=vec3(2.4,1.20,.36)*clump*land*night*townProfile.y;
                #endif`:''}
                #include <opaque_fragment>`);
    };
}

export function planetaryRoughness(id, bounded) {
    if (!['azure', 'meridian-prime'].includes(id)) return null; // authored 1x1, G=239
    return bounded ? 'orbit' : 'roughness';
}

function configureWorldMap(texture, color, renderer) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
}

export class WorldSurface {
    constructor(material, id, owner) {
        this.material = material;
        this.id = id;
        this.owner = owner;
        this.fallback = {
            map: material.map, bumpMap: material.bumpMap, roughnessMap: material.roughnessMap,
            color: material.color.clone(), emissive: material.emissive.clone(), emissiveIntensity: material.emissiveIntensity,
            roughness: material.roughness, metalness: material.metalness, bumpScale: material.bumpScale, fog: material.fog,
        };
        this.maps = new Map();
    }
    loadMap(kind, cancel) {
        const url = new URL('../../assets/textures/worlds/' + this.id + '-' + kind + '.webp', import.meta.url);
        return new THREE.TextureLoader().loadAsync(url.href).then(async texture => {
            try {
                texture.name = this.id + '-' + kind;
                configureWorldMap(texture, kind === 'color', this.owner.renderer);
                if (this.owner.textureUploads && !cancel())
                    await this.owner.textureUploads.enqueue(() => this.owner.renderer.initTexture(texture), cancel);
                if (!cancel()) { this.maps.set(kind, texture); return texture; }
            } finally {
                if (this.maps.get(kind) !== texture) texture.dispose();
            }
        });
    }
    activate() {
        if (this.pending) return this.pending;
        const token = this.token = {};
        const cancel = () => this.token !== token || this.owner.disposed;
        const kind = planetaryRoughness(this.id, this.owner.isIOS);
        const kinds = ['color', 'height', ...(kind ? [kind] : [])];
        this.pending = Promise.all(kinds.map(k => this.loadMap(k, cancel))).then(() => {
            if (cancel()) return;
            this.material.setValues({
                map: this.maps.get('color'), color: 0xffffff, emissive: 0, emissiveIntensity: 0,
                metalness: 0, roughness: kind ? 1 : 239 / 255, roughnessMap: this.maps.get(kind) ?? null,
                bumpMap: this.maps.get('height'), bumpScale: this.id === 'blackglass' ? 2.5 : this.id === 'boreal' ? 2 : 1,
                fog: false,
            });
            // The procedural fallback can have been drawn while the images
            // streamed. Its canvas remains available for context loss/revisit.
            this.fallback.map?.dispose();
            if (this.fallback.bumpMap !== this.fallback.map) this.fallback.bumpMap?.dispose();
            this.ready = true;
            this.material.needsUpdate = true;
            this.owner.renderRevision = (this.owner.renderRevision ?? 0) + 1;
        }).catch(error => {
            if (cancel()) return;
            this.release();
            console.warn('World surface unavailable: ' + this.id, error);
        });
        return this.pending;
    }
    approach(diameter) {
        if (!this.ready || !this.maps.has('orbit')) return;
        if (diameter < 80 && this.closeToken) {
            this.closeToken = null;
            this.material.roughnessMap = this.maps.get('orbit');
            this.maps.get('roughness')?.dispose();
            this.maps.delete('roughness');
        } else if (diameter >= 128 && !this.closeToken && performance.now() >= (this.retryAt ?? 0)) {
            const token = this.closeToken = {};
            const cancel = () => this.closeToken !== token || this.owner.disposed;
            this.closeLoad = this.loadMap('roughness', cancel).then(texture => {
                if (texture && !cancel()) this.material.roughnessMap = texture;
            }).catch(error => {
                if (cancel()) return;
                this.closeToken = null;
                this.retryAt = performance.now() + 15000;
                console.warn('Close roughness unavailable: ' + this.id, error);
            });
        }
    }
    release() {
        this.ready = false;
        this.token = this.closeToken = this.pending = null;
        this.material.setValues(this.fallback);
        this.material.needsUpdate = true;
        for (const texture of this.maps.values()) texture.dispose();
        this.maps.clear();
    }
}

function neutralTexture(normal) {
    const texture = new THREE.DataTexture(new Uint8Array(normal ? [128,128,255,255] : [255,255,255,255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
}

function bindDetail(entry, texture) {
    for (const [material, slot] of entry.slots) {
        material[slot] = texture;
        if (slot === 'roughnessMap') material.metalnessMap = texture;
    }
}

// Build once after dressing and livery have cloned their materials. The world
// bounds cover only meshes using this image, including a moored ship's offset.
export class StationSurfaceDetail {
    constructor() { this.entries = new Map(); this.neutral = new Map(); }
    collect(model, origin) {
        model.updateWorldMatrix(true, true);
        model.traverse(object => {
            if (!object.geometry) return;
            for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
                for (const [slot, spec] of Object.entries(material?.userData.stationDetail ?? {})) {
                    const key = [spec.file, spec.wrapS, spec.wrapT, slot].join('/');
                    let entry = this.entries.get(key);
                    if (!entry) {
                        if (!this.neutral.has(slot)) this.neutral.set(slot, neutralTexture(slot === 'normalMap'));
                        entry = {spec, slots: new Map(), box: new THREE.Box3(), neutral: this.neutral.get(slot)};
                        this.entries.set(key, entry);
                    }
                    entry.slots.set(material, slot);
                    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
                    entry.box.union(object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
                }
            }
        });
        for (const entry of this.entries.values()) {
            entry.box.translate(origin);
            entry.radius = entry.box.getSize(new THREE.Vector3()).length() / 2;
            bindDetail(entry, entry.neutral);
        }
        return this.entries.size;
    }
    update(camera, focalHeight, owner) {
        for (const entry of this.entries.values()) {
            const pixels = entry.radius * focalHeight / Math.max(1, entry.box.distanceToPoint(camera));
            if (pixels < 48 && entry.token) this.release(entry);
            if (pixels < 80 || entry.token || performance.now() < (entry.retryAt ?? 0)) continue;
            const token = entry.token = {};
            const cancel = () => entry.token !== token || owner.disposed || owner.contextLost;
            entry.pending = loadStationDetailTexture(entry.spec).then(async texture => {
                try {
                    if (!cancel()) await owner.textureUploads.enqueue(() => owner.renderer.initTexture(texture), cancel);
                    if (!cancel()) { entry.texture = texture; bindDetail(entry, texture); }
                } finally {
                    if (entry.texture !== texture) texture.dispose();
                    if (cancel() && entry.token === token) this.release(entry);
                }
            }).catch(error => {
                if (entry.token !== token) return;
                this.release(entry);
                entry.retryAt = performance.now() + 15000;
                console.warn('Station detail unavailable: ' + entry.spec.file, error);
            });
        }
    }
    release(entry) {
        entry.token = null;
        bindDetail(entry, entry.neutral);
        entry.texture?.dispose();
        entry.texture = null;
    }
    retire() { for (const entry of this.entries.values()) this.release(entry); }
    dispose() {
        this.retire();
        for (const texture of this.neutral.values()) texture.dispose();
        this.entries.clear();
    }
}
