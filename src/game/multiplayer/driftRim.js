import { Box3, Quaternion, Ray, Vector3 } from '../../../vendor/three.module.min.js';
import { isSlip } from './driftRules.js';

// Keep the projected membrane permeable. The thin power rails, paired
// launch runners and lamp housings around it are real pieces of metal.
// Only resolve individual segments once the hull or shot reaches this gate.
const z = new Vector3(0,0,1);
const offset = new Vector3(), local = new Vector3(), nearest = new Vector3(), scratch = new Vector3();
const ray = new Ray();

// A short list of boxes in a single broad phase. Gates and a moving
// armour door use the same surfaces for rounds and hulls.
export class DriftAssembly {
    constructor(position,radius) {
        this.position = new Vector3(...position);
        this.radius = radius;
        this.parts = [];
    }

    trace(from,to,first) {
        const length=ray.direction.subVectors(to,from).length();
        if(!length || from.distanceToSquared(this.position)>(this.radius+length)**2)return first;
        const motion=offset.copy(ray.direction).multiplyScalar(1/length);
        const tMax=Math.max(0,Math.min(length,scratch.subVectors(this.position,from).dot(motion)));
        if(scratch.addScaledVector(motion,-tMax).lengthSq()>this.radius**2)return first;
        for(const part of this.parts){
            if(from.distanceToSquared(part.center)>(part.reach+length)**2)continue;
            ray.origin.subVectors(from,part.center).applyQuaternion(part.inverse);
            ray.direction.copy(motion).applyQuaternion(part.inverse);
            if(!ray.intersectBox(part.box,nearest))continue;
            const t=nearest.distanceTo(ray.origin)/length;
            if(t<=1 && t<first)first=t;
        }
        return first;
    }

    contact(position,velocity,radius,normal) {
        if(position.distanceToSquared(this.position)>(this.radius+radius)**2)return 0;
        let damage=0;
        for(const part of this.parts) {
            if(position.distanceToSquared(part.center)>(part.reach+radius)**2)continue;
            local.subVectors(position,part.center).applyQuaternion(part.inverse);
            part.box.clampPoint(local,nearest);
            normal.subVectors(local,nearest);
            const d=normal.lengthSq();
            if(d>=radius*radius)continue;
            let gap=Math.sqrt(d);
            if(gap)normal.multiplyScalar(1/gap);
            else{
                // The centre can enter a thin rail during a boosted pass.
                const size=part.box.max;
                const x=size.x-Math.abs(local.x),y=size.y-Math.abs(local.y),z=size.z-Math.abs(local.z);
                gap=-Math.min(x,y,z);
                normal.set(0,0,0);
                if(x<=y && x<=z)normal.x=Math.sign(local.x)||1;
                else if(y<=z)normal.y=Math.sign(local.y)||1;
                else normal.z=Math.sign(local.z)||1;
            }
            normal.applyQuaternion(part.rotation);
            position.addScaledVector(normal,radius-gap+.03);
            const speed=-velocity.dot(normal);
            if(speed>0){
                velocity.addScaledVector(normal,speed*1.35);
                damage=Math.max(damage,Math.min(25,(speed-3)*1.25));
            }
        }
        return damage;
    }
}

export class DriftRim extends DriftAssembly {
    constructor(gate) {
        super(gate.position,isSlip(gate) ? 96 : 154);
        const base = new Quaternion().setFromUnitVectors(z,scratch.fromArray(gate.axis).normalize());
        const part = (angle,radius,radial,width,depth)=>{
            const rotation = base.clone().multiply(new Quaternion().setFromAxisAngle(z,angle));
            const center = new Vector3(radius,0,0).applyQuaternion(rotation).add(this.position);
            const half = new Vector3(radial,width,depth);
            this.parts.push({ center, rotation, inverse:rotation.clone().invert(),
                box:new Box3(half.clone().negate(),half), reach:half.length() });
        };
        if(isSlip(gate)){
            for(let i=0;i<3;i++){
                const angle=Math.PI/2+i*Math.PI*2/3;
                for(let j=-4;j<=4;j++)part(angle+j*.18,74,5,7,5.1);
                part(angle+Math.PI/3,75,3.8,4,31);
            }
        }else{
            for(let i=0;i<24;i++)part(i*Math.PI/12,132,4.4,17.55,1);
            for(let i=0;i<8;i++)part(i*Math.PI/4,135,13,5.6,4.5);
        }
    }
}
