import * as THREE from 'three';
import {loadGlb} from './glbLoader.js';
import {relayAttitude, beaconBoxes} from './beaconLayout.js';

const palette = {
    concord:0x4672a4, alliance:0x317354, independents:0xca872e, pirates:0x211d1c,
};
const pulse = (t, duration) => t >= 0 && t < duration ? Math.min(1, t*90, (duration-t)*24) : 0;
// All emitters are faces of their housings. Only these four shared uniform
// values change, even if a flight sees several markers of the same kind.
export function flashStrength(kind, time) {
    if (kind === 'Nav') return 6*pulse(time%1.5,.24);
    if (kind === 'Relay') {
        const t = time%3.6;
        return 12*(pulse(t,.38)+pulse(t-.75,.38));
    }
    if (kind === 'OldRelay') {
        const t = time%7.7;
        return (pulse(t,.19)+pulse(t-.64,.27)+pulse(t-3.58,.1)+pulse(t-5.31,.32))*(1.55+.47*Math.sin(time*47));
    }
    const t = time%2;
    return 16*(pulse(t,.095)+pulse(t-.21,.095));
}

function beaconPaint(source, faction, flash) {
    const material = source.clone();
    material.userData.shared = true;
    material.fog = false;
    material.color.setScalar(.78);
    material.side = THREE.FrontSide;
    material.customProgramCacheKey = () => 'beacon-enamel';
    material.onBeforeCompile = shader => {
        shader.uniforms.beaconFlash = flash;
        shader.uniforms.factoryPaint = {value:faction === 'concord'};
        shader.uniforms.beaconBand = {value:new THREE.Color(palette[faction] ?? palette.independents)};
        shader.uniforms.beaconCoat = {value:new THREE.Color(faction === 'pirates' ? 0xb66541 : faction === 'alliance' ? 0xb5bdb7 : 0xffffff)};
        shader.fragmentShader = 'uniform vec3 beaconBand,beaconCoat; uniform float beaconFlash; uniform bool factoryPaint;\n'+shader.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
                // Top row and the worn side panel contain enamel. Select blue paint
                // only, keeping the lettering and rust within the stripe.
                if (!factoryPaint && ((vMapUv.y < .25 && vMapUv.x < .75) ||
                    (vMapUv.y > .875 && vMapUv.x > .625 && vMapUv.x < .75))) {
                    vec3 paint = diffuseColor.rgb;
                    float ink = smoothstep(.025,.16,paint.b-paint.r);
                    diffuseColor.rgb = mix(paint*beaconCoat,beaconBand*(.44+paint.g*2.85),ink);
                }`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                // The three lens strips occupy the bottom-right atlas edge.
                if (vMapUv.x > .875 && vMapUv.y > .75)
                    totalEmissiveRadiance += diffuseColor.rgb * (.12 + beaconFlash);`);
    };
    return material;
}

// The one GLB and its atlas live for the renderer's lifetime. Each fixed
// assembly is one merged draw, plus a second draw for a movable dish.
export class BeaconModels {
    paints = new Map();
    dishes = [];
    lamps = {Nav:{value:0}, Relay:{value:0}, OldRelay:{value:0}, Pod:{value:0}};
    constructor(renderer) {
        const url = new URL('../../assets/models/props/beacons.glb', import.meta.url);
        this.ready = loadGlb(url.href,undefined,{renderer}).then(model => {
            this.model = model;
            model.traverse(o => {
                if (!o.isMesh) return;
                o.geometry.userData.shared = true;
                this.enamel = o.material;
            });
            if (this.closed) this.dispose();
        }).catch(error => console.warn('Beacon model unavailable', error));
    }
    create(kind, location, owner) {
        const root = new THREE.Group();
        root.name = 'Beacon '+kind;
        const faction = location?.faction ?? 'independents';
        const paintKey = kind+':'+faction;
        const relay = kind==='Relay' || kind==='OldRelay';
        const attitude = relay && relayAttitude(location);
        if (attitude) root.quaternion.copy(attitude);
        const attach = () => {
            if (this.closed || !this.model) return;
            let paint = this.paints.get(paintKey);
            if (!paint) {
                paint = beaconPaint(this.enamel,faction,this.lamps[kind] ?? this.lamps.Pod);
                this.paints.set(paintKey,paint);
            }
            const part = name => {
                const group = this.model.getObjectByName(name).clone();
                const mesh = group.children[0];
                mesh.material = paint;
                mesh.castShadow = false;
                root.add(group);
                return group;
            };
            part(kind);
            if (relay) {
                const dish = part(kind==='Relay' ? 'Dish' : 'OldDish');
                dish.rotation.order = 'YXZ';
                dish.rotation.x = attitude ? .20 : .32;
                dish.userData.tracking = !!attitude;
                this.dishes.push(dish);
                (owner ?? root).addEventListener('removed', () => {
                    const index = this.dishes.indexOf(dish);
                    if (index >= 0) this.dishes.splice(index,1);
                });
            }
        };
        if (this.model) attach();
        else {
            // Keep the lock visible and pickable on a slow connection or a
            // first visit offline. The proxy uses the same component bounds.
            const boxes = beaconBoxes(kind), matrix = new THREE.Matrix4();
            this.cube ??= new THREE.BoxGeometry();
            this.cube.userData.shared = true;
            const proxy = new THREE.InstancedMesh(this.cube,new THREE.MeshStandardMaterial({
                color:kind==='Pod' || kind==='Recorder' ? 0xe8752d : 0xbcb7a5,
            }),boxes.length);
            for (let i=0;i<boxes.length;i++) {
                const [x,y,z,w,h,d,pitch=0] = boxes[i];
                matrix.makeRotationX(pitch).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
                proxy.setMatrixAt(i,matrix);
            }
            root.add(proxy);
            this.ready.then(() => {
                if (this.closed || !this.model || owner && !owner.parent) return;
                proxy.removeFromParent();
                proxy.dispose();
                proxy.material.dispose();
                attach();
            });
        }
        return root;
    }
    update(time, dt) {
        this.lamps.Nav.value = flashStrength('Nav',time);
        this.lamps.Relay.value = flashStrength('Relay',time);
        this.lamps.OldRelay.value = flashStrength('OldRelay',time);
        this.lamps.Pod.value = flashStrength('Pod',time);
        for (const dish of this.dishes) {
            if (!dish.userData.tracking) dish.rotation.y = time*.12;
            else if (dish.rotation.x < .32) dish.rotation.x = Math.min(.32,dish.rotation.x+dt*.02);
        }
    }
    dispose() {
        this.closed = true;
        this.cube?.dispose();
        this.model?.traverse(o => o.geometry?.dispose());
        this.enamel?.map.dispose();
        this.enamel?.dispose();
        for (const paint of this.paints.values()) paint.dispose();
        this.dishes.length = 0;
    }
}
