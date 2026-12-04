import {radius,eyeRadius} from './veil.js';

// Gameplay visibility through the Veil. The look is ray-marched in
// veilVolume.js; hulls, sensors and effects use this closed form instead.
// Density follows 1 - (r/R)², hollowed by the eye. SIGMA sets the gameplay
// visibility: a contact 600 units out (the radar limit) shows at 10-20%.
export const SIGMA = .005;
const EYE = eyeRadius / radius;

// Mass of the profile 1 - |x|²/R² along a ray o + t·rd inside the sphere of
// radius rho·R, from the eye to `stop`. All lengths are in units of R; u is
// measured from the closest approach.
function sphereMass(ox, oy, oz, dx, dy, dz, stop, rho) {
    const b = ox * dx + oy * dy + oz * dz, q = ox * ox + oy * oy + oz * oz - b * b;
    const h2 = rho * rho - q;
    if (h2 <= 0) return 0;
    const h = Math.sqrt(h2), u0 = Math.max(-h, b), u1 = Math.min(h, stop + b);
    return u1 <= u0 ? 0 : (1 - q) * (u1 - u0) - (u1 ** 3 - u0 ** 3) / 3;
}
// CPU twin of veilDepth. `eye` and `point` are veil-local.
export function veilDepth(eye, point) {
    const ox = eye.x / radius, oy = eye.y / radius, oz = eye.z / radius;
    let dx = point.x / radius - ox, dy = point.y / radius - oy, dz = point.z / radius - oz;
    const stop = Math.hypot(dx, dy, dz);
    if (stop < 1e-6) return 0;
    dx /= stop; dy /= stop; dz /= stop;
    const mass = sphereMass(ox, oy, oz, dx, dy, dz, stop, 1) - sphereMass(ox, oy, oz, dx, dy, dz, stop, EYE);
    return SIGMA * radius * Math.max(0, mass);
}
