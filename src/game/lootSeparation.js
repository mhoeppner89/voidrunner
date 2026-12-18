// Pickups live in EntityStore. Persistent crates share their transform with
// the saved manifest and its target node. Work on those arrays directly.
import {containerRadius,pickupContainer,wreckContainer} from './lootVisuals.js';
import {hashString} from './random.js';
import {Vector3,Quaternion} from 'three';

const sideStep=new Vector3(),orientation=new Quaternion();

export function pickupRadius(pickup) {
    // Largest vertex of the three ore meshes, and the tip of the pod beacon.
    if(pickup.source==='mining')return 1.59;
    if(pickup.source==='escapePod')return 2.41;
    return containerRadius[pickupContainer(pickup)];
}

function addBody(pool,item,pos,vel,i,radius,fixed) {
    const index=pool.count++;
    const b=pool.bodies[index]??={};
    b.item=item;b.pos=pos;b.vel=vel;b.i=i;b.radius=radius;b.fixed=fixed;
    b.x=pos[i];b.y=pos[i+1];b.z=pos[i+2];
}

function wreckRadius(wreck) {
    // The tutorial recorder uses the beacon model, including its antenna.
    if(wreck.contents[0]?.tutorialRecorder)return 5.61;
    return containerRadius[wreckContainer(wreck)];
}
const fixedWreck=w=>!!w.explorationId || w.id?.startsWith('wreck-twinlift-pallet-');

// Retain the high-water mark. Sorting these references never changes pickup,
// manifest or RNG order. A queued canister has no solid body until release.
export function beginLootStep(session) {
    const pool=session.lootContacts??={bodies:[],count:0};
    pool.count=0;
    const store=session.pickupStore;
    for(const pickup of session.pickups??[]) {
        if(pickup.life<=0 || pickup.launch?.age<0)continue;
        addBody(pool,pickup,store.pos,store.vel,pickup.slot*3,pickupRadius(pickup),false);
    }
    const wrecks=session.save.world.combatWrecks;
    for(const id in wrecks) {
        const w=wrecks[id];
        if(w.derelict || w.systemId!==session.save.player.systemId || !w.contents.length)continue;
        addBody(pool,w,w.position,w.velocity??=[0,0,0],0,wreckRadius(w),fixedWreck(w));
    }
    return pool;
}

// Allow for rounding when writing a correction back to Float32 world space.
const gap=(x,y,z)=>Math.max(.002,Math.max(Math.abs(x),Math.abs(y),Math.abs(z))*2e-7);

function blocker(pool,item,r,x,y,z) {
    for(let k=0;k<pool.count;k++){
        const b=pool.bodies[k];
        if(b.item===item)continue;
        const dx=x-b.pos[b.i],dy=y-b.pos[b.i+1],dz=z-b.pos[b.i+2];
        if(dx*dx+dy*dy+dz*dz<(r+b.radius)**2)return b;
    }
}

// Keep a clear launch point exactly. Otherwise try the nearest free surface,
// then sample expanding shells around the hatch, independently of sim draws.
function place(pool,item,pos,i,r) {
    const x=pos[i],y=pos[i+1],z=pos[i+2],other=blocker(pool,item,r,x,y,z);
    if(!other)return;
    const j=other.i;
    const dx=x-other.pos[j],dy=y-other.pos[j+1],dz=z-other.pos[j+2],d=Math.hypot(dx,dy,dz);
    const pad=gap(x,y,z);
    // Do not push a second canister backwards through the ventral hatch.
    // Fan successive launches out along the hull's local port/starboard axis.
    if(item.source==='jettison' && item.launch?.rotation){
        orientation.fromArray(item.launch.rotation);
        for(let sign=-1;sign<=1;sign+=2){
            sideStep.set(sign,-.4,0).applyQuaternion(orientation).setLength(r+other.radius+pad);
            pos[i]=x+sideStep.x;pos[i+1]=y+sideStep.y;pos[i+2]=z+sideStep.z;
            if(!blocker(pool,item,r,pos[i],pos[i+1],pos[i+2]))return;
        }
    }
    if(d>1e-6){
        const scale=(r+other.radius+pad)/d;
        pos[i]=other.pos[j]+dx*scale;pos[i+1]=other.pos[j+1]+dy*scale;pos[i+2]=other.pos[j+2]+dz*scale;
        if(!blocker(pool,item,r,pos[i],pos[i+1],pos[i+2]))return;
    }
    const seed=hashString(item.id);
    const phase=seed/2**32*Math.PI*2;
    for(let n=0;;n++){
        const reach=(2*r+pad)*(1+Math.floor(n/16));
        const up=((seed+7*n)%16-7.5)/8,angle=phase+n*Math.PI*(3-Math.sqrt(5));
        const side=reach*Math.sqrt(1-up*up);
        pos[i]=x+side*Math.cos(angle);pos[i+1]=y+reach*up;pos[i+2]=z+side*Math.sin(angle);
        if(!blocker(pool,item,r,pos[i],pos[i+1],pos[i+2]))return;
    }
}

export function placePickup(session,pickup) {
    const store=session.pickupStore;
    if(!(pickup.launch?.age<0))place(beginLootStep(session),pickup,store.pos,pickup.slot*3,pickupRadius(pickup));
    store.snapshot(pickup.slot);
}

export function placeWreck(session,wreck) {
    if(!wreck.derelict && !fixedWreck(wreck) && wreck.systemId===session.save.player.systemId)
        place(beginLootStep(session),wreck,wreck.position,0,wreckRadius(wreck));
}

function move(b,nx,ny,nz,push,impulse) {
    const {pos,vel,i}=b;
    pos[i]+=nx*push;pos[i+1]+=ny*push;pos[i+2]+=nz*push;
    if(!impulse)return;
    vel[i]+=nx*impulse;vel[i+1]+=ny*impulse;vel[i+2]+=nz*impulse;
    if(b.item.position)b.item.driftActive=true;
}

function contact(a,b,sweep) {
    if(a.fixed && b.fixed)return false;
    const i=a.i,j=b.i,r=a.radius+b.radius;
    const dx=b.pos[j]-a.pos[i],dy=b.pos[j+1]-a.pos[i+1],dz=b.pos[j+2]-a.pos[i+2];
    let x=dx,y=dy,z=dz,d2=x*x+y*y+z*z;
    // A fast blast can cross a small drop within one tick. Resolve along
    // the first contact normal so even the interpolated path stays outside.
    if(sweep){
        const sx=b.x-a.x,sy=b.y-a.y,sz=b.z-a.z;
        const vx=dx-sx,vy=dy-sy,vz=dz-sz;
        const approach=-(sx*vx+sy*vy+sz*vz);
        const speed2=vx*vx+vy*vy+vz*vz;
        if(approach>0 && (d2<r*r || approach<speed2)){
            const c=sx*sx+sy*sy+sz*sz-r*r,disc=approach*approach-speed2*c;
            if(c>=0 && disc>0){
                const t=c/(approach+Math.sqrt(disc));
                if(t<=1){x=sx+vx*t;y=sy+vy*t;z=sz+vz*t;d2=r*r;}
            }else if(d2>=r*r)return false;
        }else if(d2>=r*r)return false;
    }else if(d2>=r*r)return false;
    if(d2<1e-12){x=1;y=z=0;d2=1;}
    const inv=1/Math.sqrt(d2);
    x*=inv;y*=inv;z*=inv;
    // Equal masses, 12% restitution. Positional correction adds no energy.
    const share=a.fixed||b.fixed?1:.5;
    // Leave a little more room on repeat passes so a row of touching
    // drops can settle without passing the same error back and forth.
    const push=(r-(dx*x+dy*y+dz*z)+gap(a.x,a.y,a.z))*share*(sweep?1:1.5);
    const closing=(a.vel[i]-b.vel[j])*x+(a.vel[i+1]-b.vel[j+1])*y+(a.vel[i+2]-b.vel[j+2])*z;
    const impulse=Math.max(0,closing)*1.12*share;
    if(!a.fixed)move(a,x,y,z,-push,-impulse);
    if(!b.fixed)move(b,x,y,z,push,impulse);
    return true;
}

export function resolveLootContacts(pool) {
    const {bodies,count}=pool;
    if(count<2)return;
    // Sweep the x intervals. Rebuild only if a correction could have
    // pushed a neighbour into another body in a tightly packed spill.
    for(let pass=0;pass<24;pass++){
        for(let i=0;i<count;i++){
            const b=bodies[i],x=b.pos[b.i];
            b.left=(pass?x:Math.min(b.x,x))-b.radius;
            b.right=(pass?x:Math.max(b.x,x))+b.radius;
            let j=i;
            while(j>0 && bodies[j-1].left>b.left){bodies[j]=bodies[j-1];j--;}
            bodies[j]=b;
        }
        let moved=false;
        for(let i=0;i<count;i++){
            const a=bodies[i];
            for(let j=i+1;j<count && bodies[j].left<a.right;j++)
                if(contact(a,bodies[j],!pass))moved=true;
        }
        if(!moved)return;
    }
    // Pathological compression only. Keep the resolved velocities and fit
    // any remaining trapped bodies like new drops, without moving neighbours.
    for(let i=0;i<count;i++){
        const b=bodies[i];
        if(!b.fixed)place(pool,b.item,b.pos,b.i,b.radius);
    }
}
