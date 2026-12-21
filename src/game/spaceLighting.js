import * as THREE from 'three';

import { SYSTEMS } from './galaxy.js';
import { sunPositionForSystem } from './data.js';

export const SPACE_EXPOSURE=1.18;
export const SYSTEM_STAR_PROFILE = Object.freeze({
    'helios-verge': Object.freeze({
        radius: 22000,
        core: 0xffe1a0,
        corona: [
            ['#fff5cf', '#ffaf3d', 48000, 0.55],
            ['#ffd57a', '#ff6b2a', 110000, 0.32],
            ['#ffe9a8', '#e07a3a', 220000, 0.14],
        ],
        hemisphere: [0xb7d5ff, 0x32284c, 1.65],
        fill: [0x7a6caa, .68],
        key: [0xffc284, 3.45],
        rim: [0x66b9ff, 1.85],
    }),
    meridian: Object.freeze({
        radius: 19000,
        core: 0xfff2c7,
        corona: [
            ['#fffbea', '#efc86f', 44000, 0.52],
            ['#fff0b0', '#d89038', 98000, 0.28],
            ['#fff7d5', '#d6a652', 190000, 0.12],
        ],
        hemisphere: [0xffe7bd, 0x263b55, 2.3],
        fill: [0x7195bc, 1.0],
        key: [0xffc978, 4.8],
        rim: [0x77c9ff, 1.35],
    }),
    redwake: Object.freeze({
        // A compact red dwarf: physically smaller on the far shell and much
        // redder than Helios, with a restrained corona rather than a recolored
        // copy of the same yellow star.
        radius: 11000,
        core: 0xff6046,
        corona: [
            ['#ffb08a', '#e33b25', 30000, 0.48],
            ['#ff6a48', '#971c24', 66000, 0.29],
            ['#ee4937', '#5d1021', 135000, 0.13],
        ],
        hemisphere: [0xff8c69, 0x321421, 2.15],
        fill: [0x6a405d, 0.9],
        key: [0xff5538, 4.4],
        rim: [0xb65f8f, 1.15],
    }),
    'pale-ring': Object.freeze({
        // Pale Ring is lit by a blue giant: a larger blue-white disc with a
        // broad cold corona and correspondingly cool key light.
        radius: 38000,
        core: 0xe9fbff,
        corona: [
            ['#ffffff', '#8fdcff', 78000, 0.62],
            ['#c8efff', '#418dff', 165000, 0.38],
            ['#9edcff', '#245bb8', 310000, 0.17],
        ],
        hemisphere: [0xc8efff, 0x192b4f, 2.65],
        fill: [0x638bc7, 1.15],
        key: [0x9bdcff, 5.6],
        rim: [0xd7f6ff, 1.65],
    }),
});

// Each spectral class sets the apparent stellar disc, light on hull paint,
// and the colour of the local sky. Existing systems keep their authored rigs.
const spectra = {
    A: [23600, 0xe7f5ff, '#f4fbff', '#84c0ff', 0xd7ecff, 0x8caacf],
    'B-giant': [38500, 0xe9fbff, '#ffffff', '#599bea', 0xc5ebff, 0x7199ca],
    F: [20500, 0xfff5dd, '#fff1c2', '#dec592', 0xffddab, 0x929fb4],
    G: [17500, 0xffe6a4, '#ffebaa', '#e99f4c', 0xffca90, 0x948ba9],
    K: [13200, 0xffc78a, '#ffcf90', '#e77837', 0xffb582, 0x9189a8],
    'K-subgiant': [27100, 0xffce94, '#ffe2ae', '#ea8835', 0xffbd79, 0x9b8c9c],
    M: [10200, 0xff8068, '#ffa87c', '#bd3c32', 0xf78e72, 0x8c819e],
    'M-giant': [44300, 0xffa75e, '#ffd1a0', '#a6302e', 0xff9465, 0x956b85],
    'brown-dwarf': [7000, 0xa76358, '#bf8172', '#602c43', 0xd18e7b, 0x76758e],
    'white-dwarf': [4200, 0xedf7ff, '#e2f4ff', '#899ebe', 0xe2ebff, 0x8a93a9],
};
const spectralProfiles = Object.fromEntries(Object.entries(spectra).map(([kind,[radius,core,inner,outer,key,fill]]) => [kind,{
    radius, core, corona:[[inner,outer,radius*2.5,.53],[inner,outer,radius*5,.22],[inner,outer,radius*8,.08]],
    hemisphere:[0xe5dbcd,0x222638,2.05], fill:[fill,.8], key:[key,4.4], rim:[0x8caec4,1.05],
}]));
export function systemStarProfile(id, index = 0) {
    if (index === 0 && SYSTEM_STAR_PROFILE[id]) return SYSTEM_STAR_PROFILE[id];
    const kind=SYSTEMS[id]?.stellar?.primaries?.[index]?.kind;
    return spectralProfiles[kind] ?? (index===0 ? SYSTEM_STAR_PROFILE['helios-verge'] : undefined);
}
// Rotate the second sightline away from the first in the same frame used by
// the hull lights. A wide companion lies farther away and has a smaller disc.
export function companionSunPosition(id, index = 1) {
    const stellar=SYSTEMS[id]?.stellar;
    if(!stellar?.primaries?.[index] || !systemStarProfile(id,index))return undefined;
    const direction=new THREE.Vector3(...sunPositionForSystem(id));
    const distance=direction.length(), wide=stellar.topology==='wide'||index===2;
    direction.applyAxisAngle(new THREE.Vector3(0,1,0),index===2 ? -.8 : wide ? .92 : .15);
    direction.y+=distance*(index===2 ? -.18 : wide ? .15 : .055);
    return direction.normalize().multiplyScalar(distance).toArray();
}
export function applySpaceLighting(rig,systemId){
 const profile=systemStarProfile(systemId);
 const [sky,ground,hemi]=profile.hemisphere;rig.hemi.color.setHex(sky);rig.hemi.groundColor.setHex(ground);rig.hemi.intensity=hemi;
 rig.fill.color.setHex(profile.fill[0]);rig.fill.intensity=profile.fill[1];
 rig.key.color.setHex(systemId==='acheron'?0xffd5a0:profile.key[0]);rig.key.intensity=systemId==='acheron'?3.5:profile.key[1];
 rig.key.position.fromArray(sunPositionForSystem(systemId)).normalize();
 rig.rim.color.setHex(profile.rim[0]);rig.rim.intensity=profile.rim[1];rig.rim.position.set(.58,-.24,-.78).normalize();
 // Keep the fill on the shadow side even when the primary changes bearing.
 if(systemId!=='helios-verge')rig.rim.position.copy(rig.key.position).negate();
 if(SYSTEMS[systemId]?.stellar?.topology==='starless'){
  rig.key.intensity=.7;rig.hemi.intensity=1.35;rig.fill.intensity=.65;rig.rim.intensity=.75;
 }else if(SYSTEMS[systemId]?.stellar && !SYSTEM_STAR_PROFILE[systemId] && systemId!=='acheron'){
  const companion=companionSunPosition(systemId);
  if(companion){
   rig.rim.position.fromArray(companion).normalize();
   rig.rim.color.setHex(systemStarProfile(systemId,1).key[0]);
   rig.rim.intensity=SYSTEMS[systemId].stellar.topology==='wide'?.65:1.7;
  }
 }
}
// A broad sky reflection, filtered once by Three. No point stars in the
// reflection map: they alias on glossy hulls and water at orbital distance.
export function createSpaceEnvironment(systemId = 'helios-verge', previous) {
    if (previous?.userData.systemId === systemId) return previous;
    const profile = systemStarProfile(systemId);
    const starless = SYSTEMS[systemId]?.stellar?.topology === 'starless';
    const dark = systemId === 'acheron' || starless;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const horizon = new THREE.Color(profile.key[0]);
    const sky = new THREE.Color(profile.fill[0]);
    const band = ctx.createLinearGradient(0, 0, 0, 128);
    const stop = (height, color, strength) => band.addColorStop(height,
        color.clone().multiplyScalar(strength * (dark ? .22 : 1)).getStyle());
    stop(0, sky, .06);
    stop(.32, sky, .35);
    stop(.49, horizon, .34);
    stop(.54, horizon, .48);
    stop(.70, sky, .22);
    stop(1, sky, .035);
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 256, 128);

    // Wrap each glint across the equirectangular seam. The source direction
    // also distinguishes systems with the same stellar class.
    function glint(direction, color, radius, opacity) {
        const [x,y,z] = direction;
        const u = 128 + 128 * Math.atan2(z,x) / Math.PI;
        const v = 64 - 128 * Math.atan2(y, Math.hypot(x,z)) / Math.PI;
        for (const cx of [u-256,u,u+256]) {
            if (cx+radius < 0 || cx-radius > 256) continue;
            const glow = ctx.createRadialGradient(cx,v,0,cx,v,radius);
            glow.addColorStop(0, new THREE.Color(color).getStyle());
            glow.addColorStop(1, 'transparent');
            ctx.fillStyle = glow;
            ctx.globalAlpha = opacity;
            ctx.fillRect(cx-radius,v-radius,radius*2,radius*2);
        }
    }
    const primary = sunPositionForSystem(systemId);
    if (!starless) glint(primary, dark ? 0xffaa62 : profile.core, dark ? 26 : 58, dark ? .36 : .82);
    const companion = companionSunPosition(systemId);
    if (companion) glint(companion, systemStarProfile(systemId,1).core, 36, .55);
    else glint(primary.map(n => -n), profile.rim[0], 52, dark ? .13 : .34);
    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.userData.systemId = systemId;
    previous?.dispose();
    return texture;
}
