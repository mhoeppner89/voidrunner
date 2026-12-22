import * as THREE from 'three';
import {seededRandom} from './random.js';
import {loadStationDetailTexture} from './glbLoader.js';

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

// Fine cloud edges for low passes. The tile repeats without a seam and its
// mips settle on the mean, so it costs nothing visible from orbit.
function cloudGrainMap() {
    const size=128, sum=new Float32Array(size*size), random=seededRandom('cloud-grain');
    for(let cells=4,weight=1;cells<=32;cells*=2,weight*=.62){
        const lattice=Float32Array.from({length:cells*cells},()=>(random()-.5)*weight);
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
            const px=x*cells/size, py=y*cells/size, ix=Math.floor(px), iy=Math.floor(py);
            const fx=(px-ix)**2*(3-2*(px-ix)), fy=(py-iy)**2*(3-2*(py-iy));
            const x1=(ix+1)%cells, y0=iy*cells, y1=(iy+1)%cells*cells;
            sum[y*size+x]+=(lattice[y0+ix]*(1-fx)+lattice[y0+x1]*fx)*(1-fy)+(lattice[y1+ix]*(1-fx)+lattice[y1+x1]*fx)*fy;
        }
    }
    const texture=new THREE.DataTexture(Uint8Array.from(sum,v=>Math.max(0,Math.min(255,128+v*150))),size,size,THREE.RedFormat);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.generateMipmaps=true;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
    return texture;
}

// Both ocean worlds share one mask. Longitude, a mirrored hemisphere and the
// two density thresholds give each its own weather.
const weather = {azure:[.08,1,.05,.82], 'meridian-prime':[.57,-1,.04,.76]};
const CLOUD_ROTATION_SECONDS = 2700;
export const cloudDriftAt = seconds => seconds/CLOUD_ROTATION_SECONDS%1;

// The planet and its ring sheet read the same map, plane and radii.
export function castRingShadow(material, ring) {
    const {uRingMap,uRingNormal,uInnerRadius,uOuterRadius,uPlanetRadius}=ring.material.uniforms;
    const radius=uPlanetRadius.value, inner=uInnerRadius.value/radius;
    material.ringShadow={map:uRingMap, normal:uRingNormal,
        span:{value:new THREE.Vector2(inner,1/(uOuterRadius.value/radius-inner))}};
}

const settlements = {azure:[0,.78],vesper:[.31,.32],'meridian-prime':[.67,1.25]};
export function lightWorld(material,id,direction,owner){
    const cities=settlements[id], sky=weather[id];
    const sun=new THREE.Vector3(...direction).normalize();
    // An empty sampler reads as clear sky until the mask has streamed.
    if(sky)material.cloudMap={value:null};
    const fineRelief=()=>material.map?.userData?.portraitDetail;
    material.customProgramCacheKey=()=>(cities?'settled-world':'world-terminator')+(sky?'-weather':'')
        +(material.ringShadow?'-ring':'')+(fineRelief()?'-portrait':'');
    material.onBeforeCompile=shader=>{
        const ring=material.ringShadow;
        shader.uniforms.worldSun={value:sun};
        // Use the smooth sphere, never the relief normals, for the horizon.
        shader.vertexShader='uniform vec3 worldSun; varying float vAltitude;\n'+shader.vertexShader
            .replace('#include <begin_vertex>',`#include <begin_vertex>
                vAltitude=dot(normalize(mat3(modelMatrix)*normal),worldSun);
                ${sky?`// Texture offset from the ground to the cloud between it and the sun.
                float parallel=max(.25,length(normal.xz));
                vec3 east=vec3(normal.z,0.,-normal.x)/parallel;
                vec3 north=vec3(-normal.x*normal.y,parallel*parallel,-normal.z*normal.y)/parallel;
                vCloudSlip=.024/(max(vAltitude,0.)+.32)*
                    vec2(dot(worldSun,east)/(6.2831853*parallel),dot(worldSun,north)/3.1415927);`:''}
                ${ring?`// Sun ray from this point to the ring plane, in planet radii. The hit is
                // linear in position, so interpolation stays on the plane.
                float toRing=-dot(normal,ringNormal)/dot(worldSun,ringNormal);
                vRingHit=vec4(normal+worldSun*toRing,toRing);`:''}`);
        if(sky){
            shader.vertexShader='varying vec2 vCloudSlip;\n'+shader.vertexShader;
            Object.assign(shader.uniforms,{
                clouds:material.cloudMap,cloudGrain:{value:owner.cloudGrain??=cloudGrainMap()},
                cloudDrift:owner.cloudDrift??={value:0},weather:{value:new THREE.Vector4(...sky)},
            });
        }
        if(ring){
            shader.vertexShader='uniform vec3 ringNormal; varying vec4 vRingHit;\n'+shader.vertexShader;
            Object.assign(shader.uniforms,{ringMap:ring.map,ringNormal:ring.normal,ringSpan:ring.span});
        }
        if(cities){
            shader.uniforms.towns={value:owner.settlements??=settlementMap()};
            shader.uniforms.townProfile={value:new THREE.Vector2(...cities)};
        }
        shader.fragmentShader='varying float vAltitude;\n'+(cities?'uniform sampler2D towns; uniform vec2 townProfile;\n':'')
            +(sky?'uniform sampler2D clouds,cloudGrain; uniform float cloudDrift; uniform vec4 weather; varying vec2 vCloudSlip;\n':'')
            +(ring?'uniform sampler2D ringMap; uniform vec2 ringSpan; varying vec4 vRingHit;\n':'')+shader.fragmentShader
            .replace('#include <map_fragment>',`#include <map_fragment>
                ${fineRelief()?`// Use unwrapped gradients across latitude repeats. Bend the
                // small relief with the main cloud belts and impact basins.
                vec2 fineUv=vMapUv*5.+diffuseColor.gr*.038;
                float detail=textureGrad(map,vec2(fineUv.x,fract(fineUv.y)),dFdx(fineUv),dFdy(fineUv)).a;
                diffuseColor.rgb*=1.+(detail-.5)*4.*vMapUv.y*(1.-vMapUv.y);
                diffuseColor.a=1.;`:''}
                vec3 ground=diffuseColor.rgb;
                float cloudCover=0., sunBlocked=0., ringShade=0.;
                ${sky?`#ifdef USE_MAP
                    vec2 skyUv=vec2(vMapUv.x+weather.x+cloudDrift,(vMapUv.y-.5)*weather.y+.5);
                    float depth=texture2D(clouds,skyUv).r;
                    // One sample toward the sun shades the cloud and the ground.
                    float sunward=texture2D(clouds,skyUv+vCloudSlip*vec2(1.,weather.y)).r;
                    float grain=texture2D(cloudGrain,(vMapUv+vec2(cloudDrift,0.))*vec2(34.,17.)).r-.5;
                    cloudCover=smoothstep(weather.z,weather.w,depth+grain*.8*smoothstep(.02,.35,depth));
                    float relief=clamp(.26+.62*depth+2.*(depth-sunward)+grain*.5,0.,1.);
                    diffuseColor.rgb=mix(ground,mix(vec3(.34,.39,.46),vec3(.72,.74,.75),relief),cloudCover*.95);
                    sunBlocked=.72*smoothstep(weather.z,weather.w*.8,sunward)*(1.-cloudCover);
                #endif`:''}
                ${ring?`{
                    float band=(length(vRingHit.xyz)-ringSpan.x)*ringSpan.y;
                    // The sun is a disc: soften the finest ringlets with a lower mip.
                    float ice=texture2D(ringMap,vec2(clamp(band,0.,1.),.5),.8).a;
                    ice*=smoothstep(0.,.035,band)*(1.-smoothstep(.955,1.,band))*step(0.,vRingHit.w);
                    // The sun stands ten degrees off the plane, a long way through the ice.
                    float passed=1.-.66*ice;
                    ringShade=(1.-passed*passed*passed)*smoothstep(-.04,.10,vAltitude);
                }`:''}`)
            .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
                ${sky?'roughnessFactor=mix(roughnessFactor,.96,cloudCover);':''}`)
            .replace('#include <opaque_fragment>',`
                outgoingLight-=(reflectedLight.directDiffuse+reflectedLight.directSpecular)*(1.-(1.-sunBlocked)*(1.-ringShade));
                outgoingLight*=1.-.35*ringShade;
                float daylight=smoothstep(-.19,.25,vAltitude);
                float dawn=1.-smoothstep(.0,.21,abs(vAltitude-.025));
                outgoingLight*=mix(vec3(.16,.22,.35),vec3(1.),daylight);
                outgoingLight+=dawn*vec3(.085,.027,.009)*sqrt(max(diffuseColor.rgb,vec3(0.)));
                ${cities?`#ifdef USE_MAP
                    float clump=texture2D(towns,vMapUv+vec2(townProfile.x,0.)).r;
                    float land=smoothstep(-.016,.045,ground.r-ground.b*.83);
                    land*=(1.-smoothstep(.24,.56,ground.b))*(1.-.8*cloudCover);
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
        const url = new URL('../../assets/textures/worlds/' + (kind === 'clouds' ? '' : this.id + '-') + kind + '.webp', import.meta.url);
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
        const loads = kinds.map(k => this.loadMap(k, cancel));
        // Ground and weather appear together. Without the mask the sky stays clear.
        if (this.material.cloudMap) loads.push(this.loadMap('clouds', cancel).catch(error => {
            if (!cancel()) console.warn('Cloud mask unavailable: ' + this.id, error);
        }));
        this.pending = Promise.all(loads).then(() => {
            if (cancel()) return;
            if (this.material.cloudMap) this.material.cloudMap.value = this.maps.get('clouds') ?? null;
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
        if (this.material.cloudMap) this.material.cloudMap.value = null;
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
