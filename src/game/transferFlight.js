import {Quaternion,Vector3} from 'three';
import {freightDepot,lighterApron} from './transferBerths.js';

// A tugged ship translates sideways along the mooring normal. Keep closing
// speed continuous, including recovery from a bump, rather than snapping to
// a sampled point on a clock. Contact resolution runs after this as usual.
const attitude=new Quaternion(),goal=new Quaternion();
function translate(ship,point,rotation,speed,acceleration,dt) {
    const p=ship.position,v=ship.velocity;
    const dx=point[0]-p[0],dy=point[1]-p[1],dz=point[2]-p[2];
    const distance=Math.hypot(dx,dy,dz);
    attitude.fromArray(ship.rotation).rotateTowards(goal.fromArray(rotation),dt*ship.turnRate).toArray(ship.rotation);
    if(distance<.08 && Math.hypot(...v)<1.5){
        for(let i=0;i<3;i++){p[i]=point[i];v[i]=0;}
        return true;
    }
    const ratio=distance ? Math.min(speed,Math.sqrt(1.7*acceleration*distance),distance/dt)/distance : 0;
    const gain=Math.min(1,acceleration*dt/(Math.hypot(dx*ratio-v[0],dy*ratio-v[1],dz*ratio-v[2]) || 1));
    for(let i=0;i<3;i++){
        v[i]+=((point[i]-p[i])*ratio-v[i])*gain;
        p[i]+=v[i]*dt;
    }
    return false;
}

export function lighterRoute(port) {
    const {center,normal,side,rotation}=freightDepot(port);
    const up=new Vector3(...normal);
    const pad=lighterApron(port).position.addScaledVector(up,4.95);
    const dock=new Vector3(...center).addScaledVector(up,-13.7);
    // Some pad normals put the apron on the far side of the player's axis.
    // Turn around its flank, then settle vertically over the marked deck.
    const tangent=up.clone().cross(new Vector3(...side));
    const offset=pad.clone().sub(new Vector3(...port.position));
    if(offset.dot(tangent)<0)tangent.negate();
    const corner=new Vector3(...port.position).addScaledVector(up,offset.dot(up)+165).addScaledVector(tangent,110);
    return {
        points:[dock.toArray(),dock.clone().addScaledVector(up,-65).toArray(),
            corner.toArray(),pad.clone().addScaledVector(up,62).toArray(),pad.toArray()],
        down:rotation.toArray(),up:rotation.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI)).toArray(),
    };
}

export function flyTransfer(ship,dt) {
    if(ship.task?.kind==='lighter'){
        const route=ship.lighter;
        if(route.wait>0){route.wait-=dt;return true;}
        const goal=route.points[route.next];
        if(translate(ship,goal,route.direction>0 ? route.down : route.up,ship.speed,16,dt)){
            if(route.next===0 || route.next===route.points.length-1){
                route.direction*=-1;
                route.wait=5;
            }
            route.next+=route.direction;
            ship.destination=route.points[route.next];
        }
        return true;
    }
    const s=ship.schedule;
    if(ship.task?.kind!=='scheduled' || !s?.berth.facing)return false;
    if(s.phase==='transfer')return true;
    if(s.phase==='depart'){
        const a=s.berth.position,p=ship.position;
        // Hold the berth attitude while backing out. Once clear, hand the
        // departure back to the usual travel and avoidance controller.
        if(Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2])>s.releaseDistance)return false;
    }
    translate(ship,ship.destination,s.berth.facing,Math.min(ship.speed,38),8,dt);
    return true;
}
