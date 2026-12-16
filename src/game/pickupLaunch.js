// Fixed-step motion only. A negative age reserves a cargo slot before its
// hatch opens. No delayed callbacks, extra random streams or live ship refs.
import {Quaternion, Vector3} from 'three';

export const POD_BURN = 1;
const rotation = new Quaternion(), axis = new Vector3(), offset = new Vector3();
const podSpeed = t => t < .45 ? 9 + 37*t/.45 : 46 - 30*(t-.45)/.55;

export function startPod(store, pod, ship, point) {
    pod.launch = {age:0, rotation:[...ship.rotation]};
    const up = axis.set(0,1,0).applyQuaternion(rotation.fromArray(ship.rotation));
    store.setPosV(pod.slot,point);
    store.setVelV(pod.slot,offset.fromArray(ship.velocity).addScaledVector(up,podSpeed(0)));
    store.snapshot(pod.slot);
}

function releaseCargo(session, pickup, position, velocity) {
    const launch=pickup.launch;
    session.renderer?.ventCargo?.(position, velocity);
    velocity.add(axis.fromArray(launch.push).applyQuaternion(rotation.fromArray(launch.rotation)));
    launch.age=0;
    delete launch.push;
    delete launch.local;
    delete launch.shipId;
}

// Reuse spawnPickup's four draws. The old random direction gives successive
// canisters slightly different push angles even at the same hatch.
export function launchCargo(session, ship, commodity, amount, index=0, mount) {
    const pickup=session.spawnPickup(commodity,ship.position,mount?'combat':'jettison',amount);
    const store=session.pickupStore, slot=pickup.slot;
    const half=session.npcHullExtents(ship);
    const local=mount ? offset.fromArray(mount).sub(axis.fromArray(ship.position)).applyQuaternion(rotation.fromArray(ship.rotation).invert())
        : offset.set(0,-half[1],half[2]*.56);
    const push=mount ? new Vector3(local.x,local.y,0) : new Vector3(0,-1,.76);
    if(push.lengthSq()<.01)push.set(0,-1,0);
    push.normalize().addScaledVector(store.getVel(slot,axis).normalize(),.3).setLength(16);
    pickup.launch={age:-index*.2,shipId:ship.id,local:local.toArray(),push:push.toArray(),rotation:[...ship.rotation]};
    const point=local.applyQuaternion(rotation.fromArray(ship.rotation)).add(axis.fromArray(ship.position));
    if(!mount){
        const up=axis.set(0,1,0).applyQuaternion(rotation);
        const from=point.clone().addScaledVector(up,-1);
        const to=point.clone().addScaledVector(up,half[1]*2+1);
        const hit=session.shipSurfaceHit?.(ship,from,to);
        if(hit!==undefined){
            point.lerpVectors(from,to,hit);
            pickup.launch.local[1]=-half[1]-1+hit*(half[1]*2+2);
        }
    }
    const velocity=new Vector3().fromArray(ship.velocity);
    if(!index)releaseCargo(session,pickup,point,velocity);
    store.setPosV(slot,point);
    store.setVelV(slot,velocity);
    store.snapshot(slot);
    return pickup;
}

export function stepLaunch(session,pickup,position,velocity,dt) {
    const launch=pickup.launch;
    if(launch.age<0) {
        // Follow a turning ship. If it was destroyed or is absent after a
        // checkpoint, coast from the last saved mount pose.
        let owner;
        for(const ship of session.ships)if(ship.id===launch.shipId && ship.hull>0){owner=ship;break;}
        if(owner && offset.fromArray(owner.position).distanceToSquared(position)<400*400) {
            rotation.fromArray(owner.rotation).toArray(launch.rotation);
            position.fromArray(launch.local).applyQuaternion(rotation).add(offset);
            velocity.fromArray(owner.velocity);
        } else position.addScaledVector(velocity,dt);
        launch.age+=dt;
        if(launch.age>=-1e-8) {
            releaseCargo(session,pickup,position,velocity);
            session.pickupStore.setPosV(pickup.slot,position);
            session.pickupStore.snapshot(pickup.slot);
        }
        return;
    }
    const age=launch.age;
    launch.age+=dt;
    if(pickup.source==='escapePod' && age<POD_BURN) {
        // Carry the hull's momentum with the same drag as the derelict.
        // Integrate thrust on either side of the peak, even for long test steps.
        const end=Math.min(POD_BURN,launch.age), burn=end-age;
        const up=axis.set(0,1,0).applyQuaternion(rotation.fromArray(launch.rotation));
        const drag=Math.exp(-.5*burn);
        velocity.addScaledVector(up,-podSpeed(age));
        position.addScaledVector(velocity,2*(1-drag));
        const peak=Math.max(age,Math.min(.45,end));
        position.addScaledVector(up,((podSpeed(age)+podSpeed(peak))*(peak-age)+(podSpeed(peak)+podSpeed(end))*(end-peak))*.5);
        velocity.multiplyScalar(drag).addScaledVector(up,podSpeed(end));
        dt-=burn;
    }
    if(dt>0){
        const decay=Math.exp(-1.25*dt);
        position.addScaledVector(velocity,(1-decay)/1.25);
        velocity.multiplyScalar(decay);
    }
}

export function pickupReady(pickup) {
    return !pickup.launch || pickup.launch.age >= (pickup.source==='escapePod' ? POD_BURN : 0);
}
