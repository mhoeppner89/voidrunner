// Local flight units, relative to the derelict beacon at the chart fix.
import {LOCATIONS} from '../data.js';

export const VEIL_ID = 'sidereal:the-veil';
export const center = LOCATIONS[VEIL_ID].position;
export const radius = 1750, eyeRadius = 315, radarLimit = 600;
export const lanes = [
    {x:-475,y:10,z:270,rx:112,ry:245,rz:660},
    {x:550,y:-55,z:-220,rx:138,ry:270,rz:590},
];
// Each polyline is the mid-height crease of a gas curtain. The three
// interrupted eye-rim curtains bend around the clear central sphere.
function sheet(name, points, initial) {
    const spans=points.slice(1).map((b,i)=>{
        const a=points[i], dx=b[0]-a[0], dz=b[2]-a[2], length=Math.hypot(dx,dz);
        return {a, b, ux:dx/length, uz:dz/length, length};
    });
    return {name,points,spans,initial};
}
function rim(bearing) {
    return [-30,0,30].map(offset=>{
        const angle=(bearing+offset)*Math.PI/180;
        return [Math.round(445*Math.sin(angle)),0,Math.round(445*Math.cos(angle))];
    });
}
export const halfWidth=72, halfHeight=185, jumpRange=150;
export const sheets=[
    sheet('Pilot approach',[[-365,0,760],[35,20,815],[405,-30,730]],.58),
    sheet('Far approach',[[-400,20,-715],[40,-20,-665],[425,35,-725]],.56),
    sheet('North rim',rim(0),.32),
    sheet('East rim',rim(120),.44),
    sheet('West rim',rim(240),.26),
];
export function localRadius(p) {
    return Math.hypot((p.x??p[0])-center[0],(p.y??p[1])-center[1],(p.z??p[2])-center[2]);
}
export function inGas(session,p) {
    if(session.save?.player?.systemId!=='sidereal'||!p)return false;
    const x=(p.x??p[0])-center[0],y=(p.y??p[1])-center[1],z=(p.z??p[2])-center[2];
    const squared=x*x+y*y+z*z;
    return squared>eyeRadius**2 && squared<radius**2;
}
export function dustClearanceSquared(start,end) {
    let nearest=Infinity;
    for(const lane of lanes){
        const x=(start.x-center[0]-lane.x)/lane.rx, y=(start.y-center[1]-lane.y)/lane.ry, z=(start.z-center[2]-lane.z)/lane.rz;
        const dx=(end.x-start.x)/lane.rx, dy=(end.y-start.y)/lane.ry, dz=(end.z-start.z)/lane.rz;
        const t=Math.max(0,Math.min(1,-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1)));
        nearest=Math.min(nearest,(x+t*dx)**2+(y+t*dy)**2+(z+t*dz)**2);
    }
    return nearest;
}
export function dustBlocks(start,end) {
    return dustClearanceSquared(start,end)<1;
}
// Squared distance to a curtain's skin. The optional vector points from the
// nearest point on its central plane toward the ship, including at the ends.
function sheetDistance(x,y,z,sheet,out) {
    let best=Infinity, bestPlane=Infinity;
    for(const span of sheet.spans){
        const {a,b,ux,uz,length}=span, dx=x-a[0], dz=z-a[2];
        const along=dx*ux+dz*uz, t=Math.max(0,Math.min(length,along));
        const normal=dx*uz-dz*ux;
        const dy=y-(a[1]+(b[1]-a[1])*t/length);
        const excessY=dy-Math.max(-halfHeight,Math.min(halfHeight,dy));
        const dist=(along-t)**2+excessY**2+Math.max(0,Math.abs(normal)-halfWidth)**2;
        const plane=(along-t)**2+excessY**2+normal**2;
        if(dist>best || dist===best && plane>=bestPlane)continue;
        best=dist;bestPlane=plane;
        if(out)out.set(dx-t*ux,excessY,dz-t*uz);
    }
    return best;
}
function stateFor(session) {
    return session.veilSheets??=sheets.map(sheet=>({
        charge:sheet.initial, warningUntil:0, coolUntil:0, flashUntil:0,
        occupants:0, source:[0,0,0], hit:[0,0,0], linked:false
    }));
}
const energyGun=kind=>kind==='beam'||kind==='ion'||kind==='laser';
const experienced=ship=>ship.pilot?.tier==='veteran'||ship.pilot?.tier==='ace';

function energyInSheet(session,p,checkOnly) {
    if(!inGas(session,p))return false;
    const states=stateFor(session), now=session.save.world.time;
    for(let i=0;i<sheets.length;i++){
        const state=states[i];
        if(sheetDistance(p[0]-center[0],p[1]-center[1],p[2]-center[2],sheets[i])!==0)continue;
        if(checkOnly){if(state.warningUntil||state.charge>=.78)return true;}
        else if(!state.warningUntil && now>=state.coolUntil)state.charge=Math.min(1,state.charge+.12);
    }
    return false;
}
export function veilGunFired(session,position,kind){
    if(energyGun(kind))energyInSheet(session,position,false);
}
export function holdVeilFire(session,ship,kind){
    return energyGun(kind) && experienced(ship) && energyInSheet(session,ship.position,true);
}
export function avoidVeilArc(session,ship,p,v,out) {
    if(!experienced(ship)||!session.veilSheets||!inGas(session,p))return;
    const x=p.x-center[0],y=p.y-center[1],z=p.z-center[2];
    for(let i=0;i<sheets.length;i++){
        if(!session.veilSheets[i].warningUntil)continue;
        const shape=sheets[i];
        if(sheetDistance(x,y,z,shape,out)>jumpRange**2 &&
            sheetDistance(x+v.x,y+v.y,z+v.z,shape,out)>jumpRange**2)continue;
        if(out.lengthSq()<1){const span=shape.spans[0];out.set(span.uz,0,-span.ux);}
        return out.normalize().multiplyScalar(2);
    }
}
function canConduct(session,actor){
    return actor.hull>0 && !actor.dockedAt && !actor.race && !actor.poweredDown &&
        !(actor===session.save.player && session.arena?.observer) && inGas(session,actor.position);
}
function discharge(session,index,state,now) {
    const sheet=sheets[index];
    let bestSkin=Infinity,bestNode=Infinity,victim;
    for(let i=-1;i<session.ships.length;i++){
        const actor=i<0?session.save.player:session.ships[i];
        if(!canConduct(session,actor))continue;
        const p=actor.position,x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2];
        const skin=sheetDistance(x,y,z,sheet);
        if(skin>jumpRange**2 || skin>bestSkin)continue;
        // Rank by distance to the sheet. For ships inside it, the
        // nearest filament node breaks the tie and supplies the bolt origin.
        for(const node of sheet.points){
            const distance=(x-node[0])**2+(y-node[1])**2+(z-node[2])**2;
            if(skin===bestSkin && distance>=bestNode)continue;
            bestSkin=skin;bestNode=distance;victim=actor;
            for(let k=0;k<3;k++){state.source[k]=node[k];state.hit[k]=p[k]-center[k];}
        }
    }
    state.charge=0;state.warningUntil=0;state.flashUntil=now+.46;state.coolUntil=now+5;
    state.linked=Boolean(victim);
    const origin=victim?state.source:sheet.points[1];
    session.playWorldSound('veil-discharge',1,center[0]+origin[0],center[1]+origin[1],center[2]+origin[2]);
    if(!victim)return;
    victim.shield=Math.max(0,victim.shield-32);
    if(victim===session.save.player)session.playerShieldDelay=3;
    else victim.shieldDelay=3;
    session.veilArcHits=(session.veilArcHits??0)+1;
    session.onVeilHit?.(victim,index);
}
export const veilChargeRate=occupants=>.021+.14*Math.min(3,occupants);
export function advanceVeil(session,dt) {
    const now=session.save.world.time, states=stateFor(session);
    if(now>=(session.veilSampleAt??0)){
        session.veilSampleAt=now+.1;
        for(const state of states)state.occupants=0;
        for(let i=-1;i<session.ships.length;i++){
            const actor=i<0?session.save.player:session.ships[i];
            if(!canConduct(session,actor))continue;
            const p=actor.position;
            for(let j=0;j<sheets.length;j++){
                if(sheetDistance(p[0]-center[0],p[1]-center[1],p[2]-center[2],sheets[j])===0)states[j].occupants++;
            }
        }
    }
    for(let i=0;i<sheets.length;i++){
        const state=states[i];
        if(state.warningUntil){
            if(now+1e-8>=state.warningUntil)discharge(session,i,state,now);
        }else if(now>=state.coolUntil){
            state.charge=Math.min(1,state.charge+dt*veilChargeRate(state.occupants));
            if(state.charge<1)continue;
            state.warningUntil=now+2;
            const node=sheets[i].points[1];
            session.playWorldSound('veil-charge',1,center[0]+node[0],center[1]+node[1],center[2]+node[2]);
        }
    }
}
export function veilCoverAvailable(session,ship) {
    return ship.pilot?.tier!=='novice' && session.save?.player?.systemId==='sidereal' && localRadius(ship.position)<radius;
}
export function veilCoverDirection(position,laneIndex,out){
    const lane=lanes[laneIndex];
    const z=position.z-center[2]-lane.z;
    return out.set(center[0]+lane.x,center[1]+lane.y,center[2]+lane.z+Math.max(-lane.rz*.8,Math.min(lane.rz*.8,z))).sub(position).normalize();
}
export function veilTraffic(session,rng) {
    const lane=lanes[rng()<.5?0:1];
    const pos=[center[0]+lane.x,center[1]+lane.y,center[2]+lane.z];
    if(Math.hypot(pos[0]-session.save.player.position[0],pos[1]-session.save.player.position[1],pos[2]-session.save.player.position[2])<180)return false;
    const pirate=rng()<.5;
    const ship=session.spawnShip(pirate?'pirate':'trader',pos,undefined,undefined,undefined,{convoy:false,arrival:pirate});
    ship.dark=true;
    if(pirate){
        const partner=session.spawnShip('escort',[pos[0]+100,pos[1]+35,pos[2]],undefined,undefined,undefined,{arrival:true,hullId:'scrapper'});
        partner.dark=true;
        session.stageHunterGroup(ship,[partner]);
    }
    else {ship.smuggling=true;if(ship.task?.kind==='trade')ship.task.kind='smuggle';}
    return true;
}
