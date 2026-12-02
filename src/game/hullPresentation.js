// Render-only coverage. Opaque paint keeps writing depth while alpha hashing
// opens the silhouette. Glazing and sprites keep their authored blend mode.
import {MathUtils} from 'three';
import {deckDensity} from './locations/thunderheadWeather.js';
import {dustClearanceSquared} from './locations/veil.js';

const paintDefaults = new WeakMap();

// A wreck owns its material. Coverage on the living hull is transient.
export function restoreAuthoredCoverage(copy, source) {
    const defaults=paintDefaults.get(source);
    if(defaults){
        copy.opacity=defaults.opacity;
        copy.alphaHash=defaults.hash;
        copy.transparent=defaults.transparent;
    }
}

export function approachCoverage(value, target, step) {
    return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

export function cloudTransmission(renderer, ship, position, weather) {
    const eye = renderer.camera.position;
    if (renderer.activeInstanceId === 'thunderhead-deck') {
        if (ship.deckHidden) return 0;
        const density = Math.max(deckDensity(position, weather), deckDensity(eye, weather));
        // Gun-range silhouettes are still discernible through close mist.
        return 1 - MathUtils.smoothstep(density, 0, .7)
            * (.72 + .28 * MathUtils.smoothstep(eye.distanceTo(position), 230, 330));
    }
    return renderer.systemId === 'sidereal' && renderer.veil?.visible
        ? MathUtils.smoothstep(dustClearanceSquared(eye, position), 1, 1.38) : 1;
}

export function setCoverage(root, value) {
    const data = root.userData;
    if (value === (data.coverage ?? 1)) return;
    data.coverage = value;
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
                entry = {material, opacity:material.opacity, hash:material.alphaHash, transparent:material.transparent,
                    output:material.uniforms?.uOutput?.value, intensity:material.uniforms?.uIntensity?.value};
                paintDefaults.set(material,entry);
            }
            root.fadeMaterials.push(entry);
        }
    }
    for (const entry of root.fadeMaterials) {
        const m = entry.material;
        m.opacity = entry.opacity * value;
        const hash = entry.hash || (!m.transparent && value < 1);
        if (hash !== m.alphaHash) { m.alphaHash = hash; m.needsUpdate = true; }
        if (m.uniforms?.uOutput) m.uniforms.uOutput.value = entry.output * value;
        if (m.uniforms?.uIntensity) m.uniforms.uIntensity.value = entry.intensity * value;
    }
}
