// Fixed-step wreck bodies use the same flight-space cuts as the detailed hull.
import * as T from 'three';
import {SHIP_COLLIDERS} from './shipCollision.js';
import {prepareSurfaceMeshIndex} from './surfaceMeshCandidates.js';
import {fractureLeaves} from './shipWreckFx.js';
import {seededRandom} from './random.js';
import {inPilotView} from './derelictHull.js';
import {hullVsAsteroid,hullVsBox,hullVsSphere} from './hullCollision.js';

export const retireWreck=(age,distanceSq)=>age>=600 || distanceSq>3000**2;
const profiles=new Map();
const axis=new T.Vector3(),delta=new T.Quaternion(),normal=new T.Vector3(),arm=new T.Vector3();
const terrainContact={},inverse=new T.Quaternion();
let terrainScratch=new Float32Array(0);
// User bug (0.8.2qc): fighter debris was cosmetic because only box volume
// 1,000+ sections were solid. Every visible chunk (>= MIN_VOLUME) is solid now.
const SPIN=Math.PI/30, DRIFT=4, LIMIT=24, BUMP_SPEED=150, MIN_VOLUME=50, PER_SHIP=7;
// The largest fighter section (Balor) has a 10.90 half-diagonal.
// Some corvette plates are smaller, so retain every capital-class piece.
const SMALL_DEBRIS_RADIUS=11;
export const WRECK_IMPACT=Object.freeze({shieldBypass:1});

export function fractureBounds(variant,scale){
    const p=SHIP_COLLIDERS[variant];
    if(!p)return undefined;
    return new T.Box3(new T.Vector3(...p.min).multiplyScalar(scale),new T.Vector3(...p.max).multiplyScalar(scale));
}

function* buildSections(variant,collisionVariant,scale,key,warm=false){
    const hull=SHIP_COLLIDERS[collisionVariant],bounds=fractureBounds(variant,scale);
    const vertices=[],tris=[],v=hull.meshVerts,idx=hull.meshIndices;
    // Collision cuts share the visible hull planes and winding, but only need positions.
    for(let i=0;i<v.length;i+=3){
        vertices.push({p:[v[i]*scale,v[i+1]*scale,v[i+2]*scale]});
        if(i%1536===1533)yield;
    }
    for(let i=0;i<idx.length;i+=3){
        tris.push({v:[vertices[idx[i]],vertices[idx[i+1]],vertices[idx[i+2]]],mat:0});
        if(i%1536===1533)yield;
    }
    const leaves=yield* fractureLeaves(tris,bounds,variant,true);
    const shapes=[];
    for(const {tris,key} of leaves){
        const box=new T.Box3(),unique=new Map(),coords=[],indices=[];
        let faces=0;
        for(const face of tris){
            for(const vertex of face.v){
                let i=unique.get(vertex.p);
                if(i===undefined){i=coords.length/3;unique.set(vertex.p,i);coords.push(...vertex.p);box.expandByPoint(axis.fromArray(vertex.p));}
                indices.push(i);
            }
            if(++faces%512===0)yield;
        }
        const origin=box.getCenter(new T.Vector3()),half=box.getSize(new T.Vector3()).multiplyScalar(.5);
        for(let i=0;i<coords.length;i+=3){coords[i]-=origin.x;coords[i+1]-=origin.y;coords[i+2]-=origin.z;}
        shapes.push({key,origin,half:half.toArray(),radius:half.length(),volume:8*half.x*half.y*half.z,
            meshVerts:new Float32Array(coords),meshIndices:new Uint32Array(indices)});
        yield;
    }
    shapes.sort((a,b)=>b.volume-a.volume);
    if(warm)for(let i=0;i<Math.min(PER_SHIP,shapes.length)&&shapes[i].volume>=MIN_VOLUME;i++){
        if(!(yield))break; // A synchronous death finishes only the shapes.
        prepareSurfaceMeshIndex(shapes[i].meshVerts,shapes[i].meshIndices);
    }
    if(profiles.size>=40)profiles.delete(profiles.keys().next().value);
    profiles.set(key,shapes);
    return shapes;
}
// A live capital usually has hundreds of steps before breakup. Advance one
// batch per step. An early death can finish its own partially prepared shape.
export function queueCapitalSections(session,ship,variant,scale){
    const collision=ship.collisionVariant??variant,key=collision+':'+scale;
    if(profiles.has(key)||!SHIP_COLLIDERS[collision])return;
    const queue=session.sectionJobs??=[];
    if(!queue.some(job=>job.key===key))queue.push({key,collision,work:buildSections(variant,collision,scale,key,true)});
}
export function advanceCapitalSections(session){
    const job=session.sectionJobs[0];
    // Traffic may have left the instance while another hull was being cut.
    // Keep explicit preflight and arena forecasts, which can precede spawning.
    const area=session.activeInstanceId??null;
    if(!session.arena && !session.save?.arenaRun && session.ships && job.checkedIn!==area){
        job.checkedIn=area;
        if(!session.ships.some(h=>h.hull>0 && (h.collisionVariant??h.variant)===job.collision)){
            session.sectionJobs.shift();
            return;
        }
    }
    if(profiles.has(job.key)||job.work.next(true).done)session.sectionJobs.shift();
}
export function* prepareBreakup(session, canContinue) {
    while (session.sectionJobs?.length && (!canContinue || canContinue())) {
        advanceCapitalSections(session);
        yield;
    }
}
export function sectionProfiles(variant,collisionVariant,scale,queue){
    const key=collisionVariant+':'+scale;
    if(profiles.has(key))return profiles.get(key);
    const i=queue?.findIndex(job=>job.key===key)??-1;
    const work=i<0?buildSections(variant,collisionVariant,scale,key):queue.splice(i,1)[0].work;
    let result;
    do{result=work.next();}while(!result.done);
    return result.value;
}
function syncBox(body){
    const q=body.rotation,b=body.box,p=body.position;
    body.x=p.x;body.y=p.y;body.z=p.z;
    b.qx=q.x;b.qy=q.y;b.qz=q.z;b.qw=q.w;
}
function retire(session,index){
    session.coverSections[index].retired=true;
    session.coverSections.splice(index,1);
    session.coverGridDirty=true;
}
export function spawnCover(session,ship,variant,scale,pattern){
    if(!SHIP_COLLIDERS[variant])return [];
    const shapes=sectionProfiles(variant,ship.collisionVariant??variant,scale,session.sectionJobs);
    const limit=PER_SHIP;
    const active=session.coverSections??=[],added=[];
    const player=new T.Vector3(...session.save.player.position),q=new T.Quaternion(...ship.rotation);
    const length=fractureBounds(variant,scale).getSize(axis).length(),heft=Math.min(1,(36/length)**1.75);
    const random=seededRandom(ship.id+':wreck-motion');
    for(const shape of shapes){
        if(added.length>=limit||shape.volume<MIN_VOLUME)break;
        if(active.length>=LIMIT){
            const i=active.findIndex(b=>b.position.distanceTo(player)>b.radius+100);
            if(i<0)break;
            retire(session,i);
        }
        const position=shape.origin.clone().applyQuaternion(q).add(new T.Vector3(...ship.position));
        const rotation=q.clone(),settle=Math.min(1,Math.max(0,(length-36)/40));
        const blast=shape.origin.clone().normalize().applyQuaternion(q).multiplyScalar(length*(.5+.4*random())*heft*(1-.4*settle));
        const spin=new T.Vector3(random()-.5,random()-.5,random()-.5).normalize().multiplyScalar((.5+random())*heft);
        const body={...shape,id:'wreck-cover-'+ship.id+'-'+shape.key,cover:true,shape:'wreck-mesh',surfaceOnly:true,
            smallDebris:!ship.capitalClass && shape.radius<SMALL_DEBRIS_RADIUS,
            position,prevPosition:position.clone(),rotation,prevRotation:rotation.clone(),velocity:new T.Vector3(...ship.velocity),
            angularVelocity:new T.Vector3(),blast,spin,hold:.16+.5*settle,ramp:1.4*settle,age:0,
            radius:shape.radius,losRadius:shape.radius,collisionRadius:shape.radius,maxReach:shape.radius,
            box:{hx:shape.half[0],hy:shape.half[1],hz:shape.half[2]},contacts:new Map()};
        // A drive rupture rolls the still-connected fighter for the brief
        // hold before separation. The physical sections carry that same spin.
        if(pattern==='breakup' && !ship.capitalClass){
            body.angularVelocity.set(.18,.44,1.9).applyQuaternion(q).multiplyScalar(heft);
            body.velocity.add(axis.copy(shape.origin).applyQuaternion(q).cross(body.angularVelocity).negate());
        }
        syncBox(body);active.push(body);added.push(body);
    }
    if(added.length)session.coverGridDirty=true;
    return added;
}

function limitExcess(v,limit,dt){
    const speed=v.length();
    if(speed>limit)v.multiplyScalar(Math.max(limit,speed*Math.exp(-2*dt))/speed);
}

export function bumpCover(body,actor,position,velocity,extents,contact,time){
    normal.set(contact.x,contact.y,contact.z);
    const mass=8*extents[0]*extents[1]*extents[2],share=mass/(mass+body.volume);
    let closing=body.velocity.dot(normal)-velocity.dot(normal);
    position.addScaledVector(normal,contact.push*(1-share));
    body.position.addScaledVector(normal,-contact.push*share);
    syncBox(body);
    if(closing<=0)return;
    // Rams faster than a boosted fighter (a drive leg, a broken solver) push no harder.
    closing=Math.min(closing,BUMP_SPEED);
    const impulse=1.5*closing*share;
    velocity.addScaledVector(normal,1.5*closing*(1-share));
    body.velocity.addScaledVector(normal,-impulse);
    arm.subVectors(position,body.position).cross(normal);
    body.angularVelocity.addScaledVector(arm,-impulse/(body.radius*body.radius));
    if(time<(body.contacts.get(actor.id??'player')??-Infinity))return;
    body.contacts.set(actor.id??'player',time+1);
    // Glancing wreck hits scuff plating without resetting shield recovery.
    return Math.min(5,Math.floor(closing/15));
}

const release=(time,ramp)=>time<=0?0:ramp?1-Math.exp(-time/ramp):1;
let moving;
function bounceTerrain(o){
    const b=moving;
    if(o.cover||b.position.distanceToSquared(o)>(b.radius+(o.maxReach??o.radius))**2)return;
    let hit;
    if(o.meshVerts){
        if(terrainScratch.length<o.meshVerts.length)terrainScratch=new Float32Array(o.meshVerts.length);
        hit=hullVsAsteroid(b.position,b.half,b.rotation,inverse,o,terrainScratch,terrainContact);
    }else if(o.box)hit=hullVsBox(b.position,b.half,inverse,o,terrainContact);
    else hit=hullVsSphere(b.position,b.half,inverse,o.x,o.y,o.z,o.radius,terrainContact);
    if(!hit)return;
    normal.set(terrainContact.x,terrainContact.y,terrainContact.z);
    b.position.addScaledVector(normal,terrainContact.push);
    const inward=-b.velocity.dot(normal);
    if(inward>0)b.velocity.addScaledVector(normal,1.4*inward);
}
export function advanceCover(session,dt,margin){
    const active=session.coverSections;
    if(!active?.length)return;
    for(let i=active.length-1;i>=0;i--){
        const b=active[i],p=b.position;
        b.age+=dt;
        // Co-op views drift their copies without a save.
        if(!session.arena){
            const range=p.distanceToSquared(axis.fromArray(session.save.player.position));
            if(retireWreck(b.age,range)&&(range>3000**2||!inPilotView(session,p))){
                retire(session,i);continue;
            }
        }
        b.prevPosition.copy(p);b.prevRotation.copy(b.rotation);
        const elapsed=b.age-b.hold;
        if(elapsed>0&&elapsed-dt<Math.max(dt,b.ramp*6)){
            const gain=release(elapsed,b.ramp)-release(elapsed-dt,b.ramp);
            b.velocity.addScaledVector(b.blast,gain);b.angularVelocity.addScaledVector(b.spin,gain);
        }
        if(b.age>1){limitExcess(b.velocity,DRIFT,dt);limitExcess(b.angularVelocity,SPIN,dt);}
        p.addScaledVector(b.velocity,dt);
        const spin=b.angularVelocity.length();
        if(spin)b.rotation.premultiply(delta.setFromAxisAngle(axis.copy(b.angularVelocity).divideScalar(spin),spin*dt));
        if(session.activeInstanceId){
            moving=b;inverse.copy(b.rotation).invert();
            session.forEachHullObstacle(p,b.radius+margin,b.radius,bounceTerrain);
            moving=null;
        }
        syncBox(b);
    }
}
