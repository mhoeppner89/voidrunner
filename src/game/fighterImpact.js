// Both host workers and the pilot resolve hits against the ship's local axes.
// Workers load the shared Three.js module without a document import map.
import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';

const rotation = new Quaternion(), source = new Vector3(), point = new Vector3(), offset = new Vector3();
const read = (v, p) => v.set(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]);

// No callers retain the work vectors. A blast with no contact point uses
// the bearing from the ship to the explosion, never an arbitrary side.
export function struckSystem(ship, position, origin) {
    if (!origin || !ship.rotation || !ship.position && !position) return;
    rotation.fromArray(ship.rotation).invert();
    read(point, position ?? ship.position);
    read(source, origin).sub(point).applyQuaternion(rotation);
    if (!(source.lengthSq() > 1e-10)) return;
    source.normalize();
    if (ship.position) point.sub(offset.fromArray(ship.position)).applyQuaternion(rotation);
    else point.set(0,0,0);
    return source.z >= .65 ? 'drive' : source.z <= -.65 ? 'guns' : 'radar';
}

export function hitSide() { return Math.abs(point.x) > .05 ? Math.sign(point.x) : 0; }

export function closestMount(anchors, fitted) {
    let choice = -1, best = Infinity;
    for (let i=0; i<(fitted ?? anchors)?.length; i++) {
        if (fitted && !fitted[i]) continue;
        const a = anchors?.[i];
        const distance = a ? offset.fromArray(a).distanceToSquared(point) : Infinity;
        if (choice < 0 || distance < best) { choice = i; best = distance; }
    }
    return choice;
}
