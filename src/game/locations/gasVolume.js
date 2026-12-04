// Closed-form optical depth through ellipsoids with the parabolic density
// 1 - |p|². The Thunderhead's hull effects use it as the CPU twin of the
// ray-marched clouds (thunderheadVolume.js). Returns the optical depth from
// `eye` to `point` (both in the volumes' local frame).
export function gasDepth(volumes, eye, point, scale = 1) {
    const ex = eye.x ?? eye[0], ey = eye.y ?? eye[1], ez = eye.z ?? eye[2];
    let dx = (point.x ?? point[0]) - ex, dy = (point.y ?? point[1]) - ey, dz = (point.z ?? point[2]) - ez;
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-6) return 0;
    dx /= length; dy /= length; dz /= length;
    let tau = 0;
    for (const volume of volumes) {
        const [cx, cy, cz] = volume.centre, [rx, ry, rz] = volume.radii;
        const ox = (ex - cx) / rx, oy = (ey - cy) / ry, oz = (ez - cz) / rz;
        const vx = dx / rx, vy = dy / ry, vz = dz / rz;
        const a = vx * vx + vy * vy + vz * vz, b = ox * vx + oy * vy + oz * vz;
        const depth2 = 1 - (ox * ox + oy * oy + oz * oz - b * b / a);
        if (depth2 <= 0) continue;
        const h = Math.sqrt(depth2 / a), tm = -b / a;
        const u0 = Math.max(-h, -tm), u1 = Math.min(h, length - tm);
        if (u1 <= u0) continue;
        const w0 = u0 / h, w1 = u1 / h;
        tau += volume.density * a * h * h * h * ((w1 - w0) - (w1 ** 3 - w0 ** 3) / 3);
    }
    return tau * scale;
}
