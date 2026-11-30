import * as T from 'three';
import {segmentShipColliderHit} from '../shipCollision.js';
import {playerShipVariant} from '../voxelModels.js';
import {crucibleRock} from './crucibleRock.js';
import {machinery,heads,beamPhase,beamAngle} from './crucibleLayout.js';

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
    return {origin,obstacles,moving,time:0,beams:heads.map(()=>({phase:14,dx:1,dz:0,start:new T.Vector3(),end:new T.Vector3()})),hits:0};
}
const guardPosts=[[0,35,720],[80,25,-710],[-450,32,545],[465,55,-455],[-245,60,130]];
export function mineWarrantPosition(session,pilot,out){
    const origin=session.crucible.origin;
    for(const post of guardPosts){
        out.set(origin[0]+post[0],origin[1]+post[1],origin[2]+post[2]);
        const range=out.distanceToSquared(pilot);
        if(range>=100**2 && range<=1200**2 && !session.lineBlocked(pilot,out))return out;
    }
}
function alongBeam(mine,i,p,horizon,velocity){
    const head=heads[i],beam=mine.beams[i];
    const x=p[0]-mine.origin[0]-head[0]+(velocity?.[0]??0)*horizon;
    const z=p[2]-mine.origin[2]-head[2]+(velocity?.[2]??0)*horizon;
    const along=Math.max(0,Math.min(750,x*beam.dx+z*beam.dz));
    return Math.hypot(x-along*beam.dx,p[1]-mine.origin[1]-head[1]+(velocity?.[1]??0)*horizon,z-along*beam.dz);
}
export function mineEscape(mine,ship,out){
    for(let i=0;i<heads.length;i++){
        if(mine.beams[i].phase>=5||alongBeam(mine,i,ship.position,.65,ship.velocity)>82)continue;
        out.fromArray(ship.position);
        out.y+=out.y>=mine.origin[1]+heads[i][1]?115:-115;
        return out;
    }
}
export function tickMine(session,dt,hitShip){
    const mine=session.crucible;
    mine.time+=dt;
    for(let i=0;i<machinery.length;i++){
        const yaw=(machinery[i].rate??0)*mine.time,box=mine.moving[i].box;
        box.qy=Math.sin(yaw/2);box.qw=Math.cos(yaw/2);
    }
    for(let i=0;i<heads.length;i++){
        const beam=mine.beams[i],previous=beam.phase,phase=beam.phase=beamPhase(mine.time,i);
        const angle=beamAngle(phase);
        beam.dx=(i?-1:1)*Math.cos(angle);beam.dz=Math.sin(angle);
        const head=mine.moving[i+3];
        if(phase<previous&&phase<2)session.playWorldSound('mineKlaxon',1,head.x,head.y,head.z);
        if(phase<2||phase>=5)continue;
        beam.start.set(head.x,head.y,head.z);
        beam.end.set(head.x+750*beam.dx,head.y,head.z+750*beam.dz);
        const pilot=session.save.player;
        if(!session.arena?.observer && segmentShipColliderHit(beam.start,beam.end,pilot.position,pilot.rotation,
            playerShipVariant(pilot.shipId),session.playerHullScale(),3)!==undefined){
            session.damagePlayer(45*dt,'mining laser',false);mine.hits++;
        }
        for(const ship of session.ships)if(ship.hull>0&&hitShip(beam.start,beam.end,ship,session.npcHullExtents(ship),3)!==undefined){
            session.damageShip(ship,45*dt,'environment');mine.hits++;
        }
    }
    session.renderer.crucibleView?.update(mine.time);
}
