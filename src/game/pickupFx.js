import * as THREE from 'three';
import {DAMAGE_EMIT_RANGE, KIND} from './shipDamageFx.js';
import {POD_BURN} from './pickupLaunch.js';

const tempQ=new THREE.Quaternion(), tempEuler=new THREE.Euler();
const drift=new THREE.Vector3(), nozzle=new THREE.Vector3();
const ignoreRay=()=>{};
function glow(fx) {
    const sprite=new THREE.Sprite(fx.flashMaterial(0xffffff,'pickup-light','#ffffff'));
    sprite.raycast=ignoreRay;
    return sprite;
}

export function createCanopy(fx) {
    const root=new THREE.Group();
    // Lipped, smoked glass with a narrow polished rail on the leading edge.
    const plate=new THREE.Mesh(new THREE.BoxGeometry(1,.105,1.42),
        new THREE.MeshStandardMaterial({color:0x14293d,roughness:.22,metalness:.55,transparent:true}));
    const rim=new THREE.Mesh(new THREE.BoxGeometry(1.02,.08,.08),
        new THREE.MeshStandardMaterial({color:0xbad6e6,emissive:0x344354,roughness:.18,metalness:.7,transparent:true}));
    rim.position.set(0,.044,-.68);
    plate.add(rim);
    const flash=glow(fx);
    root.add(plate,flash);
    root.userData={plate,rim,flash,velocity:new THREE.Vector3(),age:0};
    return root;
}

// One-shot hardware and gas live independently of pickup collection. Only
// a fresh release queues these, never rebuilding a mesh from a checkpoint.
export class PickupFx {
    constructor(scene,fx,phone) {
        this.root=new THREE.Group();
        scene.add(this.root);
        this.plates=Array.from({length:phone?3:6},()=>{
            const root=createCanopy(fx);
            root.visible=false;
            this.root.add(root);
            return root;
        });
        this.next=0;
        this.puffs=Array.from({length:12},()=>({point:new THREE.Vector3(),velocity:new THREE.Vector3()}));
        this.count=0;
    }
    clear() {
        this.count=0;
        for(const root of this.plates)root.visible=false;
    }
    vent(point,velocity,pyro=false) {
        if(this.count===this.puffs.length)return;
        const puff=this.puffs[this.count++];
        puff.point.copy(point);
        puff.velocity.copy(velocity);
        puff.pyro=pyro;
    }
    eject(point,ship,width) {
        const root=this.plates[this.next++%this.plates.length];
        const d=root.userData;
        root.visible=true;
        root.position.copy(point);
        root.quaternion.fromArray(ship.rotation);
        d.age=0;
        d.velocity.fromArray(ship.velocity).applyQuaternion(tempQ.copy(root.quaternion).invert());
        d.plate.scale.setScalar(width);
        d.flash.scale.setScalar(width*2.1);
        this.vent(point,drift.fromArray(ship.velocity),true);
    }
    update(dt,smoke) {
        for(let i=0;i<this.count;i++){
            const {point,velocity,pyro}=this.puffs[i];
            if(!inView(smoke,point))continue;
            for(let j=0;j<(pyro?9:5);j++){
                const spark=pyro&&j>=5;
                drift.set(Math.sin(2.4*j),Math.cos(2.4*j),Math.sin(4*j)).multiplyScalar(spark?17:3.5).add(velocity);
                smoke.emit(spark?KIND.arc:KIND.puff,point,drift,spark?0:.065,pyro?.87:.85);
            }
        }
        this.count=0;
        for(const root of this.plates){
            if(!root.visible)continue;
            const d=root.userData,t=d.age;
            d.age+=dt;
            if(t>3.4 || root.position.distanceToSquared(smoke.camera.position)>DAMAGE_EMIT_RANGE**2){
                root.visible=false;
                continue;
            }
            const fade=Math.min(1,(3.4-t)/1.15);
            d.rim.material.opacity=d.plate.material.opacity=fade;
            const travel=(1-Math.exp(-.9*t))/.9;
            d.plate.position.set(2*travel,26*travel+.7,19*travel).addScaledVector(d.velocity,2*(1-Math.exp(-.5*t)));
            d.plate.rotation.set(.16+t*4.8,t*1.6,t*2.9);
            d.flash.visible=t<.115;
            d.flash.position.copy(d.velocity).multiplyScalar(t);
            d.flash.material.opacity=Math.max(0,1-t/.115)**2;
            d.flash.material.color.setRGB(3,3.2,3.5);
        }
    }
}

function inView(smoke,point) {
    if(point.distanceToSquared(smoke.camera.position)>DAMAGE_EMIT_RANGE**2)return false;
    if(!smoke.viewReady)smoke.prepareView();
    smoke.sphere.center.copy(point);
    smoke.sphere.radius=8;
    return smoke.frustum.intersectsSphere(smoke.sphere);
}

export function createEscapePod(fx) {
    const group=new THREE.Group();
    const shell=new THREE.Mesh(new THREE.CapsuleGeometry(1.15,1.8,4,10),
        new THREE.MeshStandardMaterial({color:0xe9e6d7,emissive:0x39362e,roughness:.65}));
    const band=new THREE.Mesh(new THREE.CylinderGeometry(1.18,1.18,.7,10),
        new THREE.MeshStandardMaterial({color:0xff6419,emissive:0x7f2404}));
    band.position.y=-.45;
    const window=new THREE.Mesh(new THREE.CylinderGeometry(1.17,1.17,.52,10),
        new THREE.MeshStandardMaterial({color:0x12304a,emissive:0x063149,metalness:.65}));
    window.position.y=.6;
    const beacon=new THREE.Mesh(new THREE.SphereGeometry(.31,8,6),new THREE.MeshBasicMaterial());
    beacon.position.y=2.1;
    const halo=glow(fx);
    beacon.add(halo);
    const motor=new THREE.Group();
    motor.position.y=-1.85;
    for(let i=0;i<4;i++){
        const jet=glow(fx);
        jet.position.y=-i*.78;
        jet.scale.setScalar(2.35-i*.38);
        jet.material.color.setRGB(3.2-i*.6,.83-i*.26,.13-i*.042);
        jet.material.opacity=1-i*.19;
        motor.add(jet);
    }
    group.userData={beacon,halo,motor,lastNozzle:new THREE.Vector3()};
    group.add(shell,band,window,beacon,motor);
    return group;
}

export function posePod(mesh,pickup,time,camera,smoke) {
    const d=mesh.userData, launch=pickup.launch;
    const t=launch?.age??POD_BURN+time;
    const near=mesh.position.distanceToSquared(camera.position)<=DAMAGE_EMIT_RANGE**2;
    const tilt=.21*Math.exp(-2.2*t);
    if(launch)mesh.quaternion.fromArray(launch.rotation);
    else mesh.quaternion.identity();
    mesh.quaternion.multiply(tempQ.setFromEuler(tempEuler.set(tilt*Math.sin(13*t),.24*(1-Math.exp(-2*t)),tilt*Math.sin(9*t))));
    d.motor.visible=near && t<POD_BURN;
    d.beacon.visible=near && t>=POD_BURN;
    if(d.beacon.visible){
        const phase=(t-POD_BURN+1e-6)%1;
        const red=phase<.5, pulse=Math.max(0,1-(phase%.5)/.19);
        d.beacon.material.color.setRGB(1,red?.025:.93,red?.012:.88).multiplyScalar(.45+5*pulse);
        d.halo.material.color.copy(d.beacon.material.color);
        d.halo.material.opacity=.13+.63*pulse;
        d.halo.scale.setScalar((1.1+2.6*pulse)*Math.max(1,Math.min(4,mesh.position.distanceTo(camera.position)/180)));
    }
    if(!d.motor.visible)return;
    d.motor.scale.y=Math.min(1,t*12,(POD_BURN-t)*8)*(.98+.11*Math.sin(t*82));
    if(!smoke || !inView(smoke,mesh.position))return;
    nozzle.set(0,-2.25,0).applyQuaternion(mesh.quaternion).add(mesh.position);
    if(d.trailId!==pickup.id){
        d.trailId=pickup.id;
        d.lastNozzle.copy(nozzle);
        d.lastAge=t;
    }
    const interval=smoke.phone?1/24:1/40;
    const elapsed=t-d.lastAge;
    if(elapsed<interval)return;
    drift.set(0,-3,0).applyQuaternion(mesh.quaternion);
    const count=Math.min(4,Math.floor(elapsed/interval));
    for(let i=1;i<=count;i++){
        smoke.world.lerpVectors(d.lastNozzle,nozzle,i/count);
        smoke.emit(KIND.puff,smoke.world,drift,.045+elapsed*(1-i/count),smoke.phone?.58:.46);
    }
    d.lastNozzle.copy(nozzle);
    d.lastAge=t;
}
