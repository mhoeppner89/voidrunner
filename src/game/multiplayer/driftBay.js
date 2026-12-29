import { Box3, Matrix4, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { BAY_SECONDS } from './driftRules.js';
import { BAY_SOLIDS, BAY_PLATE, BAY_TRAVEL } from './driftBayShape.js';
import { DriftAssembly } from './driftRim.js';

export const BAY_ID='bay-carrier';
export function doorTravel(o,tick) {
    return o.open?1:o.moving?Math.max(0,Math.min(1,1-(o.until-tick)/(60*BAY_SECONDS))):0;
}

// Local axes and limits are shared with the mesh. The room extends along -Z.
// There is only one moving part, so the fixed step only translates one box.
export class DriftBay extends DriftAssembly {
    constructor({position,normal,axis=normal,side}) {
        super(position,130);
        const x=new Vector3(...side),z=new Vector3(...axis);
        const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z));
        const inverse=rotation.clone().invert();
        for(const {low,high} of [...BAY_SOLIDS,BAY_PLATE]){
            const bounds=new Box3(new Vector3(...low),new Vector3(...high));
            const center=bounds.getCenter(new Vector3()).applyQuaternion(rotation).add(this.position);
            const half=bounds.getSize(new Vector3()).multiplyScalar(.5);
            this.parts.push({center,rotation,inverse,box:new Box3(half.clone().negate(),half),reach:half.length()});
        }
        this.plate=this.parts.at(-1);
        this.start=this.plate.center.clone();
        this.side=x;
        this.rotation=rotation;
        this.progress=0;
    }
    point(x,y,z) {
        return new Vector3(x,y,z).applyQuaternion(this.rotation).add(this.position).toArray();
    }
    move(o,tick) {
        this.progress=doorTravel(o,tick);
        this.plate.center.copy(this.start).addScaledVector(this.side,BAY_TRAVEL*this.progress);
    }
    blocks(start,end) {
        // Fast reject the many distant sight lines. The exact ray checks
        // include the partially open door and both sides of the hull.
        const p=this.position;
        if(Math.max(start.x,end.x)<p.x-130 || Math.min(start.x,end.x)>p.x+130 ||
            Math.max(start.z,end.z)<p.z-130 || Math.min(start.z,end.z)>p.z+130)return false;
        return this.trace(start,end,1)<1;
    }
}
