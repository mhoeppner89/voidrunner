import * as THREE from 'three';
import {loadGlb} from './glbLoader.js';
import {hashString} from './random.js';
import {openSalvageGeometry} from './worldData.js';

export const SALVAGE_MODELS = ['Plate','Nacelle','Rack'];
const oreModels = ['Ore1','Ore2','Ore3'];
const finishes = {CargoS:1, CargoM:2, CargoL:3, Ore1:4, Ore2:4, Ore3:4, Plate:5, Nacelle:5, Rack:5};
const gold = new THREE.Color(0xffbf50), ice = new THREE.Color(0x87daff), iron = new THREE.Color(0xff5333);
export const oreModel = id => oreModels[hashString(id) % 3];
// Only mined pickups use ore lumps. Veins show the mineral, never trade goods.
export function mineralVein(commodity) {
    switch (commodity) {
        case 'gold': return gold;
        case 'water': case 'ice': return ice;
        default: return iron;
    }
}

// One shader and one texture for the whole family. Preserve baked vertex AO.
// The signed instance colour distinguishes commodity enamel from rarity ink.
// Zero is common. A blue offset on loot holds its lamp dark until lights-on.
function freightPaint(material, time) {
    material.userData.shared = true;
    material.side = THREE.FrontSide;
    material.fog = false;
    material.customProgramCacheKey = () => 'freight-enamel';
    material.onBeforeCompile = shader => {
        shader.uniforms.freightTime = time;
        shader.vertexShader = 'attribute float finishType; varying vec4 freight; varying float phase;\n' + shader.vertexShader
            .replace('#include <color_vertex>', `
                vColor = color;
                freight = vec4(instanceColor,finishType);
                phase = dot(instanceMatrix[3].xyz, vec3(.07,.31,.21));`);
        shader.fragmentShader = 'uniform float freightTime; varying vec4 freight; varying float phase;\n' + shader.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
                vec3 ink = freight.rgb;
                vec2 uv = vMapUv;
                vec3 lightInk = vec3(0.);
                bool lens = uv.x > .875 && uv.y > .75;
                if (freight.w < 3.5) {
                    bool trade = ink.r < 0.;
                    bool lit = ink.b < 1.5 && !trade;
                    if (!trade && !lit) ink.b -= 2.;
                    if (lens) {
                        if (lit) lightInk = vec3(4.,3.85,3.54);
                        else diffuseColor.rgb *= .07;
                    } else if (uv.y < .5) {
                        vec3 coat = trade ? -ink : freight.w < 1.5 ? vec3(.64,.77,.91)
                            : freight.w < 2.5 ? vec3(.51,.68,.40) : vec3(.84,.40,.22);
                        // Keep the frame, door hardware and lettering exposed.
                        bool walls = uv.y < .25;
                        bool door = !walls && uv.x < .25;
                        float stripe = 1. - smoothstep(.024,.027,abs(mod(uv.y,.25)-.125));
                        vec3 base = diffuseColor.rgb;
                        float pigment = smoothstep(.035,.24,base.g)*(1.-smoothstep(.57,.84,base.g));
                        diffuseColor.rgb *= mix(vec3(1.), coat, pigment);
                        if (!trade && (walls || door) && dot(ink,ink)>0.)
                            diffuseColor.rgb = mix(diffuseColor.rgb, ink*(.32+base.g*1.77),stripe*pigment);
                    }
                } else if (freight.w < 4.5) {
                    // Only the red channel excess in the seam tile is luminous.
                    float vein = smoothstep(.21,.56,diffuseColor.r-diffuseColor.g);
                    vec3 stone = vec3(dot(diffuseColor.rgb,vec3(.27,.58,.15)));
                    diffuseColor.rgb = mix(stone*(.57+.39*ink),ink,vein);
                    lightInk = ink * vein * .47;
                } else {
                    diffuseColor.rgb *= ink;
                    if (lens && ink.r > .9) {
                        float t = freightTime + phase;
                        float flicker = smoothstep(.37,.84,sin(t*4.2)+.55*sin(t*19.)+.4*sin(t*79.));
                        vec3 lamp = uv.y < .875 ? vec3(1.,.51,.13) : uv.y < .9375 ? vec3(.29,.64,1.) : vec3(1.,.09,.025);
                        lightInk = lamp * (.2 + flicker*3.);
                    }
                }`)
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lightInk;');
    };
}

// The two callers submit at different times. Each reuses its own buffers and
// retains the original target hierarchy for raycasts, beams and outlines.
export class CargoInstances {
    constructor(parent, props) {
        this.parent = parent;
        this.props = props;
        this.batches = new Map();
    }
    begin() {
        for (const mesh of this.batches.values()) mesh.count = 0;
    }
    submit(root, kind, color) {
        const geometry = this.props.geometry.get(kind);
        if (!geometry) return;
        let batch = this.batches.get(kind);
        if (!batch || batch.count === batch.instanceMatrix.count) {
            const count = batch?.count ?? 0;
            const next = new THREE.InstancedMesh(geometry,this.props.paint,Math.max(16,2*count));
            next.name = kind;
            next.frustumCulled = false;
            next.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            next.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(next.count*3),3).setUsage(THREE.DynamicDrawUsage);
            if (batch) {
                next.instanceMatrix.array.set(batch.instanceMatrix.array);
                next.instanceColor.array.set(batch.instanceColor.array);
                batch.removeFromParent();
                batch.dispose();
            }
            next.count = count;
            this.parent.add(next);
            this.batches.set(kind,batch=next);
        }
        const body = root.children[0];
        body.geometry = geometry;
        body.material = this.props.pickOnly;
        root.updateMatrix();
        body.updateMatrix();
        batch.setMatrixAt(batch.count, this.props.matrix.multiplyMatrices(root.matrix,body.matrix));
        batch.setColorAt(batch.count, color);
        if (root.userData.lootFrame?.visible === false && color.r >= 0)
            batch.instanceColor.array[batch.count*3+2] += 2;
        batch.count++;
    }
    end() {
        for (const mesh of this.batches.values()) {
            mesh.visible = mesh.count > 0;
            if (!mesh.visible) continue;
            mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        }
    }
}

// Link the real cargo shader and vertex layout during flight preparation.
// An empty hold at a quiet port needs neither the freight atlas nor its meshes.
export function cargoWarmup() {
    const geometry = new THREE.BoxGeometry();
    const count = geometry.attributes.position.count;
    geometry.setAttribute('color',new THREE.BufferAttribute(new Uint16Array(count*4).fill(65535),4,true));
    geometry.setAttribute('finishType',new THREE.BufferAttribute(new Uint8Array(count).fill(1),1));
    const map = new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    const paint = new THREE.MeshStandardMaterial({map,vertexColors:true});
    freightPaint(paint,{value:0});
    paint.userData.shared = false;
    const crate = new THREE.InstancedMesh(geometry,paint,1);
    crate.setColorAt(0,new THREE.Color(0));
    return crate;
}

export class CargoProps {
    time = {value:0};
    matrix = new THREE.Matrix4();
    geometry = new Map();
    pickOnly = new THREE.MeshBasicMaterial({visible:false});
    constructor(renderer) {
        this.pickOnly.userData.shared = true;
        const url = new URL('../../assets/models/props/cargo-salvage.glb',import.meta.url);
        this.ready = loadGlb(url.href,undefined,{renderer,transferPriority:'low'}).then(model => {
            this.model = model;
            model.traverse(o => {
                if (!o.isMesh) return;
                const geometry = o.geometry;
                geometry.userData.shared = true;
                const finish = new Uint8Array(geometry.attributes.position.count).fill(finishes[o.name]);
                geometry.setAttribute('finishType',new THREE.BufferAttribute(finish,1));
                this.geometry.set(o.name,geometry);
                this.paint = o.material;
            });
            freightPaint(this.paint,this.time);
            if (this.closed) this.dispose();
        }).catch(error => console.warn('Cargo and salvage model unavailable',error));
    }
    fitWreck(batch) {
        const base = this.geometry.get(batch.kind);
        if (!base) return;
        const key = batch.kind + batch.face;
        if (batch.damaged && !this.geometry.has(key)) {
            const opened = openSalvageGeometry(base,batch.face);
            opened.userData.shared = true;
            this.geometry.set(key,opened);
        }
        batch.mesh.geometry = batch.damaged ? this.geometry.get(key) : base;
        batch.mesh.material = this.paint;
        batch.mesh.boundingSphere = null;
    }
    dispose() {
        this.closed = true;
        this.pickOnly.dispose();
        for (const geometry of this.geometry.values()) geometry.dispose();
        this.geometry.clear();
        this.paint?.map.dispose();
        this.paint?.dispose();
    }
}
