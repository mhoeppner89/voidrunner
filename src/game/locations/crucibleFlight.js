import * as T from '../../../vendor/three.module.min.js';
import {SHIP_COLLIDERS,shipVsBox} from '../shipCollision.js';
import {SHIPS} from '../data.js';
import {playerShipVariant} from '../voxelModels.js';
import {crucibleRock} from './crucibleRock.js';
import {machinery,heads,DRILL,drillPose,oreHulks,piratePad,landingFrame} from './crucibleLayout.js';

const crossingLimit=(SHIPS.talon.shield+SHIPS.talon.hull)*.25;

export function mineState(origin){
    const obstacles=crucibleRock().obstacles.map(o=>({...o,x:o.x+origin[0],y:o.y+origin[1],z:o.z+origin[2]}));
    const moving=machinery.map(({position:p,size,drum,name})=>{
        const [hx,hy,hz]=size.map(s=>s/2),radius=Math.hypot(hx,hy,hz);
        const o={id:'crucible-'+name,x:p[0]+origin[0],y:p[1]+origin[1],z:p[2]+origin[2],radius,collisionRadius:radius,losRadius:radius,maxReach:radius,
            shape:'box',box:{hx,hy,hz,qx:0,qy:0,qz:0,qw:1}};
        if(drum){
            const g=new T.CylinderGeometry(hx,hx,hy*2,10);
            Object.assign(o,{shape:'wreck-mesh',meshVerts:g.attributes.position.array,meshIndices:g.index.array,minReach:Math.min(hy,hx*.95)});
            g.dispose();
        }
        obstacles.push(o);return o;
    });
    const solid=(id,p,size,rotation)=>{
        const [hx,hy,hz]=size.map(n=>n*.5),r=Math.hypot(hx,hy,hz);
        obstacles.push({id:'mine-'+id,x:p[0]+origin[0],y:p[1]+origin[1],z:p[2]+origin[2],shape:'box',radius:r,
            collisionRadius:r,losRadius:r,maxReach:r,box:{hx,hy,hz,qx:rotation.x,qy:rotation.y,qz:rotation.z,qw:rotation.w}});
    };
    const q=new T.Quaternion(),up=new T.Vector3(0,1,0);
    solid('pad',piratePad.p,piratePad.size,q);
    oreHulks.forEach(({p,yaw,scale},i)=>solid('hulk-'+i,p,[40*scale,24*scale,108*scale],q.setFromAxisAngle(up,yaw)));
    landingFrame.slice(1).forEach(([x,y],i)=>{
        const [ax,ay]=landingFrame[i],line=new T.Vector3(x-ax,y-ay,0);
        solid('frame-'+i,[(ax+x)/2,(ay+y)/2,1436],[11,line.length(),16],q.setFromUnitVectors(up,line.normalize()));
    });
    return {origin,obstacles,moving,time:0,hits:0,stats:{pilot:0,wing:0,hostile:0,other:0,waits:0,baits:0},events:[],
        rotation:new T.Quaternion(),position:new T.Vector3(),contact:{},
        beams:heads.map(()=>({phase:DRILL.period,box:{hy:DRILL.halfHeight,hz:DRILL.halfWidth,qx:0,qz:0},
            exposure:new Map(),experienced:{},novice:{},touching:new Set(),previous:new Set()}))};
}
const guardPosts=[[0,55,0],[0,0,1740],[145,0,-1580],[0,35,720],[80,25,-710],[-450,32,545],[465,55,-455],[-245,60,130]];
export function mineWarrantPosition(session,pilot,out){
    const origin=session.crucible.origin;
    for(const post of guardPosts){
        out.set(origin[0]+post[0],origin[1]+post[1],origin[2]+post[2]);
        const range=out.distanceToSquared(pilot);
        if(range>=1500**2 && range<=2000**2 && !session.lineBlocked(pilot,out))return out;
    }
}
// Signed horizontal distance from the finite cutting face. Positive is the
// vent-facing side of the west drill and the shaft-facing side of the east one.
function sideOf(head,pose,x,z,margin=0){
    const rx=x-head[0], rz=z-head[2], along=rx*pose.dx+rz*pose.dz;
    return along< -margin || along>pose.length+margin ? Infinity : rz*pose.dx-rx*pose.dz;
}
export function mineEscape(mine,ship,out,target,velocity,guard=false){
    const origin=mine.origin,x=ship.position[0]-origin[0],y=ship.position[1]-origin[1],z=ship.position[2]-origin[2];
    ship.mineHold=false;
    // The courier screen defends the hall instead of chasing a first contact
    // out through the main mouth. Its guns remain live as the intruder closes.
    if(guard && target.z-origin[2]>560 && z>110 && z<1550){
        return out.set(origin[0]+Math.max(-110,Math.min(110,x)),origin[1]+35,origin[2]+65);
    }
    if(Math.abs(x)>440||Math.abs(z)>470||Math.abs(y-12)>DRILL.halfHeight+35)return;
    const skilled=ship.pilot?.tier==='veteran'||ship.pilot?.tier==='ace',now=mine.time;
    if(target && skilled && (ship.mineBaitUntil??0)>now)return out.copy(ship.mineBaitGoal);
    for(let i=0;i<heads.length;i++){
        const head=heads[i],beam=mine.beams[i],v=ship.velocity;
        const ahead=skilled?1.15:.22,forecast=skilled?beam.experienced:beam.novice;
        if(forecast.time!==now){drillPose(now+ahead,i,forecast);forecast.time=now;}
        if(forecast.phase<DRILL.warning || forecast.phase>=DRILL.warning+DRILL.sweep)continue;
        const here=sideOf(head,forecast,x,z,20), crossing=sideOf(head,forecast,x+v[0]*ahead,z+v[2]*ahead,20);
        if(!Number.isFinite(here))continue;
        // An approaching pursuer across the oncoming cut is bait for a
        // veteran. Extend along the safe bank to keep it chasing across.
        if(skilled && target && velocity && (ship.mineBaitAgain??0)<=now && Math.abs(here)>38 && Math.abs(here)<230){
            const tx=target.x-origin[0],tz=target.z-origin[2],dx=x-tx,dz=z-tz;
            const range=Math.hypot(dx,dz),opposite=sideOf(head,forecast,tx,tz,40);
            if(range>75 && range<600 && Number.isFinite(opposite) && opposite*here<0 &&
                Math.abs(target.y-origin[1]-head[1])<DRILL.halfHeight+10 && dx*velocity.x+dz*velocity.z>range*8){
                const bank=Math.sign(here);
                const gx=Math.max(-300,Math.min(300,x-forecast.dz*bank*125)),gz=Math.max(-335,Math.min(335,z+forecast.dx*bank*125));
                if(Math.hypot(gx-x,gz-z)>60){
                    ship.mineBaitGoal??=new T.Vector3();
                    ship.mineBaitGoal.set(origin[0]+gx,ship.position[1],origin[2]+gz);
                    ship.mineBaitUntil=now+1.6;ship.mineBaitAgain=now+10;
                    mine.stats.baits++;
                    if(mine.events.length===16)mine.events.shift();
                    mine.events.push({kind:'bait',time:now,ship:ship.id,tier:ship.pilot.tier,target:ship.targetId,drill:i+1});
                    return out.copy(ship.mineBaitGoal);
                }
            }
        }
        if(!Number.isFinite(crossing) || Math.min(Math.abs(here),Math.abs(crossing))>(skilled?42:16) && here*crossing>0)continue;
        // Wait on this bank until the beam passes. A novice reacts to a
        // nearby live face, which can arrive too soon to brake.
        if(!skilled && beam.phase<DRILL.warning)continue;
        const bank=Math.sign(here)||1;
        ship.mineHold=skilled;
        if(skilled && (ship.mineWaitUntil??0)<now){mine.stats.waits++;ship.mineWaitUntil=now+2;}
        return out.set(ship.position[0]-forecast.dz*bank*75,ship.position[1],ship.position[2]+forecast.dx*bank*75);
    }
}
function touches(mine,beam,actor,variant,scale){
    const p=mine.position.fromArray(actor.position);
    const radius=(SHIP_COLLIDERS[variant]??SHIP_COLLIDERS.kestrel).radius*scale;
    if(Math.abs(beam.x-p.x)>beam.length/2+radius || Math.abs(beam.z-p.z)>beam.length/2+radius || Math.abs(beam.y-p.y)>DRILL.halfHeight+radius)return false;
    return shipVsBox(p,mine.rotation.fromArray(actor.rotation),variant,scale,beam,mine.contact);
}
function crossingDamage(mine,beam,actor,side,dt){
    beam.touching.add(actor);
    if(!beam.previous.has(actor))mine.stats[side]++;
    mine.hits++;
    const used=beam.exposure.get(actor)??0;
    const damage=Math.min(45*dt,crossingLimit-used);
    if(damage>0)beam.exposure.set(actor,used+damage);
    return damage;
}
// Cockpits in Squadron pose the same machinery and beam volumes without
// testing hits. Only the authoritative simulation records crossings.
export function poseMine(mine,time){
    mine.time=time;
    for(let i=0;i<machinery.length;i++){
        const yaw=(machinery[i].rate??0)*mine.time,box=mine.moving[i].box;
        box.qy=Math.sin(yaw/2);box.qw=Math.cos(yaw/2);
    }
    for(let i=0;i<heads.length;i++){
        const beam=mine.beams[i],head=mine.moving[i+3];
        beam.previousPhase=beam.phase;
        drillPose(mine.time,i,beam);
        if(beam.phase<DRILL.warning || beam.phase>=DRILL.warning+DRILL.sweep)continue;
        const half=beam.length*.5,angle=-Math.atan2(beam.dz,beam.dx);
        beam.x=head.x+half*beam.dx;beam.y=head.y;beam.z=head.z+half*beam.dz;
        beam.box.hx=half;beam.box.qy=Math.sin(angle/2);beam.box.qw=Math.cos(angle/2);
    }
}
export function tickMine(session,dt,npcVariant,npcScale){
    const mine=session.crucible;
    poseMine(mine,mine.time+dt);
    for(let i=0;i<heads.length;i++){
        const beam=mine.beams[i],head=mine.moving[i+3];
        const previous=beam.previous;beam.previous=beam.touching;beam.touching=previous;beam.touching.clear();
        if(beam.phase<beam.previousPhase && beam.phase<DRILL.warning){
            beam.exposure.clear();
            session.playWorldSound('mineKlaxon',1,head.x,head.y,head.z);
        }
        if(beam.phase<DRILL.warning || beam.phase>=DRILL.warning+DRILL.sweep)continue;
        const pilot=session.save.player;
        if(!session.arena?.observer && touches(mine,beam,pilot,playerShipVariant(pilot.shipId),session.playerHullScale())){
            const damage=crossingDamage(mine,beam,pilot,'pilot',dt);
            if(damage>0)session.damagePlayer(damage,'mining laser',false);
        }
        for(const ship of session.ships)if(ship.hull>0){
            const variant=npcVariant(ship);
            if(touches(mine,beam,ship,ship.collisionVariant??variant,npcScale(variant))){
                const side=ship.arenaRunEnemy||ship.hostile?'hostile':ship.arenaRunWingman||ship.wingOrder?'wing':'other';
                const damage=crossingDamage(mine,beam,ship,side,dt);
                if(damage>0)session.damageShip(ship,damage,'environment');
            }
        }
    }
    session.renderer.crucibleView?.update(mine.time);
}
