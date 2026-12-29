import { Euler, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { LOCATIONS } from '../data.js';
import { graveyardCollisionMesh } from '../worldData.js';
import { segmentMeshHit } from '../meshQueries.js';
import { GRAVEYARD_MODEL_WRECKS } from '../graveyardLayout.js';

export const DRIFT_CENTER = LOCATIONS['mourning-line'].position;
export const DRIFT_RADIUS = 4800;
export const vec = a => new Vector3(...a);
export const center = vec(DRIFT_CENTER);
export const up = new Vector3(0,1,0);
export const rotation = a => new Quaternion().setFromEuler(new Euler(...a));
export const angles = q => new Euler().setFromQuaternion(q).toArray().slice(0,3);

// Same whole-hull rigid motion for everything authored in the old field
// frame. Internal section break transforms stay in model coordinates.
export function wreckMotions(wrecks) {
    const motions=new Map();
    for (const [i,w] of wrecks.entries()) {
        const original=GRAVEYARD_MODEL_WRECKS[i];
        const turn=rotation(w.rotation).multiply(rotation(original.rotation).invert());
        const from=vec(original.local).add(center), to=vec(w.local).add(center);
        motions.set(w.id,{
            point: p=>vec(p).sub(from).applyQuaternion(turn).add(to).toArray(),
            pose: p=>angles(rotation(p).premultiply(turn)),
        });
    }
    return motions;
}

const near = new Vector3(), delta = new Vector3();
function touches(a,b,p,radius) {
    delta.subVectors(b,a);
    near.subVectors(p,a);
    const t=Math.max(0,Math.min(1,near.dot(delta)/(delta.lengthSq()||1)));
    return near.addScaledVector(delta,-t).lengthSq()<=radius*radius;
}

// Conservative swept clearance. Separating axes for the segment and an
// oriented box inflated by the pilot radius. Includes the corners between
// the flight roadmap's wing rays and sub-km rounding on the wire chart.
const mid = new Vector3(), half = new Vector3();
export function box(position,orientation,size) {
    return {position, inverse:orientation.clone().invert(), size, radius:size.length()};
}
export const pieceBox = p => box(vec(p.position),rotation(p.rotation),vec(p.halfExtents));
export function intersects(a,b,body,r) {
    if (!touches(a,b,body.position,body.radius+r)) return false;
    if (!body.inverse) return true;
    const h=body.size, x=h.x+r,y=h.y+r,z=h.z+r;
    mid.addVectors(a,b).multiplyScalar(.5).sub(body.position).applyQuaternion(body.inverse);
    half.subVectors(a,b).multiplyScalar(.5).applyQuaternion(body.inverse);
    const u=Math.abs(half.x),v=Math.abs(half.y),w=Math.abs(half.z);
    if(Math.abs(mid.x)>x+u || Math.abs(mid.y)>y+v || Math.abs(mid.z)>z+w)return false;
    return Math.abs(mid.y*half.z-mid.z*half.y)<=y*w+z*v &&
        Math.abs(mid.x*half.z-mid.z*half.x)<=x*w+z*u &&
        Math.abs(mid.x*half.y-mid.y*half.x)<=x*v+y*u;
}

export function fits(body,lanes) {
    for(const {a,b,r} of lanes)if(intersects(a,b,body,r))return false;
    return true;
}

export function fixedPiece(id,kind,position,rotation,scale,finish='structure') {
    const piece={id:'drift-'+id,kind,position,rotation,scale,finish,moving:false,drift:[0,0,0],spin:[0,0,0]};
    const mesh=graveyardCollisionMesh(piece);
    piece.halfExtents=mesh.halfExtents;
    piece.collisionRadius=mesh.radius;
    return piece;
}

// The sight test must hit metal, even on a grazing view of a chipped
// corner. Check the real ray before sharing a screen across spawn pairs.
export function screens(pieces,from,to) {
    return pieces.some(p=>{
        const mesh=graveyardCollisionMesh(p);
        const [x,y,z]=p.position,q=rotation(p.rotation);
        return segmentMeshHit(from,to,{x,y,z,losRadius:mesh.radius,
            box:{qx:q.x,qy:q.y,qz:q.z,qw:q.w},meshVerts:mesh.verts,meshIndices:mesh.indices},true)!==undefined;
    });
}
