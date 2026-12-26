import {Box3,Group,Vector3} from 'three';

export const DOCK_SCALE=.9;

// The preview loader already applies the flight model's authored dimensions
// and yaw. Keep a single conversion to room metres for both sides of a sale.
// The widest flyable hulls still have to clear the 12 m station throat.
export function fitDockHull(model){
    // Engine glow sprites extend beyond flight hardware on the player's ship.
    // Only solid meshes count when placing a hull on its keel.
    const box=new Box3(),part=new Box3();
    model.updateMatrixWorld(true);
    model.traverse(o=>{
        if(!o.isMesh)return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    model.position.sub(box.getCenter(new Vector3()));
    const size=box.getSize(new Vector3());
    const scale=Math.min(DOCK_SCALE,11.9/Math.max(size.x,size.y,size.z,.001));
    const mount=new Group();
    mount.add(model);
    mount.scale.setScalar(scale);
    mount.position.y=size.y*scale/2;
    const fit={tall:size.y*scale,long:size.z*scale};
    Object.assign(mount.userData,fit);
    return {mount,...fit};
}

// Flight hulls face local -Z. Derive pitch and yaw from the lane tangent,
// then bank around that axis, including on the steep, curved colony routes.
export function flyAlong(craft,x,y,z,dx,dy,dz,bank){
    craft.position.set(x,y,z);
    craft.rotation.set(Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(-dx,-dz),bank,'YXZ');
}

// Fade engine plumes and downwash at the pad, in either direction. A
// stationary ship needs no extra glow draw or attribute uploads.
export function setDockPower(mesh,amount){
    mesh.visible=amount>0;
    if(!mesh.visible)return;
    const attr=mesh.geometry.attributes.iB;
    if(attr.getW(0)===Math.fround(amount))return;
    for(let i=0;i<attr.count;i++)attr.setW(i,amount);
    attr.needsUpdate=true;
}
