// Render-only coverage. Glazing and sprites keep their authored blend mode.
import {MathUtils} from 'three';

const paintDefaults = new WeakMap();
const fadeSources = new WeakMap();
// The shared finish behind a hull's private fading copy.
export const sharedPaint = material => fadeSources.get(material) ?? material;

// A wreck owns its material. Coverage on the living hull is transient.
export function restoreAuthoredCoverage(copy, source) {
    const defaults=paintDefaults.get(source);
    if(defaults){
        copy.opacity=defaults.opacity;
        copy.alphaHash=defaults.hash;
        copy.transparent=defaults.transparent;
        copy.depthWrite=defaults.depthWrite;
    }
}

export function approachCoverage(value, target, step) {
    return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

// Visible fraction of a hull seen through local gas. Thunderhead and the
// Veil integrate the same closed-form density their gas shaders draw, so a
// hull fades exactly where the cloud in front of it thickens. Radar contact
// is a separate rule (deckHidden, dust lanes): a pilot can glimpse a shape
// that the sensors have already lost.
export function cloudTransmission(renderer, ship, position) {
    const eye = renderer.camera.position;
    const gas = renderer.activeInstanceId === 'thunderhead-deck' ? renderer.thunderhead
        : renderer.systemId === 'sidereal' && renderer.veil?.visible ? renderer.veil.userData : null;
    if (!gas?.transmission) return 1;
    const seen = gas.transmission(position, eye);
    // Silhouettes at gun range stay readable through close mist.
    const close = 1 - MathUtils.smoothstep(eye.distanceTo(position), 160, 320);
    return Math.max(seen, .35 * close);
}

// Moving ships blend their paint continuously. Scenery can still use hashed
// coverage to keep intersecting surfaces in the opaque pass.
export function setCoverage(root, value, soft = false) {
    const data = root.userData;
    soft = soft && value < 1;
    if (value === (data.coverage ?? 1) && soft === (data.softCoverage ?? false)) return;
    data.coverage = value;
    data.softCoverage = soft;
    if (!root.fadeMaterials) {
        const materials = new Set(), owned = new Map();
        const privatePaint = material => {
            if (!material.userData.shared) return material;
            let copy = owned.get(material);
            if (!copy) {
                copy = material.clone();
                copy.onBeforeCompile = material.onBeforeCompile;
                copy.customProgramCacheKey = material.customProgramCacheKey;
                copy.userData.shared = false;
                copy.userData.borrowedTextures = true;
                owned.set(material,copy);
                fadeSources.set(copy,material);
            }
            return copy;
        };
        root.traverse(node => {
            if (!node.material) return;
            if (Array.isArray(node.material)) {
                if (node.material.some(m=>m.userData.shared)) node.material=node.material.map(privatePaint);
                for (const m of node.material) materials.add(m);
            } else {
                node.material=privatePaint(node.material);
                materials.add(node.material);
            }
        });
        root.fadeMaterials = [];
        for (const material of materials) {
            let entry = paintDefaults.get(material);
            if (!entry) {
                entry = {material, opacity:material.opacity, hash:material.alphaHash, transparent:material.transparent, depthWrite:material.depthWrite,
                    output:material.uniforms?.uOutput?.value, intensity:material.uniforms?.uIntensity?.value};
                paintDefaults.set(material,entry);
            }
            root.fadeMaterials.push(entry);
        }
    }
    for (const entry of root.fadeMaterials) {
        const m = entry.material;
        m.opacity = entry.opacity * value;
        // A nearly gone hull must not leave a full-strength ink contour or
        // punch a dark silhouette into its jump flash. Keep self-occlusion
        // for the solid part of the transition.
        m.depthWrite = entry.depthWrite && !(soft && value < .2);
        const transparent = entry.transparent || soft;
        const hash = entry.hash || (!entry.transparent && !soft && value < 1);
        if (transparent !== m.transparent) { m.transparent = transparent; m.needsUpdate = true; }
        if (hash !== m.alphaHash) { m.alphaHash = hash; m.needsUpdate = true; }
        if (m.uniforms?.uOutput) m.uniforms.uOutput.value = entry.output * value;
        if (m.uniforms?.uIntensity) m.uniforms.uIntensity.value = entry.intensity * value;
    }
}
