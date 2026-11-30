// Local flight units, relative to the derelict beacon at the chart fix.
import {LOCATIONS} from '../data.js';

export const VEIL_ID = 'sidereal:the-veil';
export const center = LOCATIONS[VEIL_ID].position;
export const radius = 1750, eyeRadius = 315, radarLimit = 600;
export const lanes = [
    {x:-475,y:10,z:270,rx:112,ry:245,rz:660},
    {x:550,y:-55,z:-220,rx:138,ry:270,rz:590},
];
// The bright strand is the centre line of a 90-unit discharge corridor.
export const sheets = [
    {a:[-850,-110,-320], b:[-280,130,-535], offset:0},
    {a:[300,-140,535], b:[805,115,290], offset:5},
    {a:[-300,155,970], b:[245,-65,770], offset:10},
];
export const arcPhase = (time,sheet) => (time+sheet.offset)%16;
export function localRadius(p) {
    return Math.hypot((p.x??p[0])-center[0],(p.y??p[1])-center[1],(p.z??p[2])-center[2]);
}
export function inGas(session,p) {
    if(session.save?.player?.systemId!=='sidereal'||!p)return false;
    const x=(p.x??p[0])-center[0],y=(p.y??p[1])-center[1],z=(p.z??p[2])-center[2];
    const squared=x*x+y*y+z*z;
    return squared>eyeRadius**2 && squared<radius**2;
}
export function dustBlocks(start,end) {
    for(const lane of lanes){
        const x=(start.x-center[0]-lane.x)/lane.rx, y=(start.y-center[1]-lane.y)/lane.ry, z=(start.z-center[2]-lane.z)/lane.rz;
        const dx=(end.x-start.x)/lane.rx, dy=(end.y-start.y)/lane.ry, dz=(end.z-start.z)/lane.rz;
        const t=Math.max(0,Math.min(1,-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1)));
        if((x+t*dx)**2+(y+t*dy)**2+(z+t*dz)**2<1)return true;
    }
    return false;
}
function arcDistance(x,y,z,sheet,out) {
    const a=sheet.a,b=sheet.b;
    x-=center[0]+a[0];y-=center[1]+a[1];z-=center[2]+a[2];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz)));
    x-=t*dx;y-=t*dy;z-=t*dz;
    if(out)out.set(x,y,z);
    return x*x+y*y+z*z;
}
export function avoidVeilArc(session,p,v,out) {
    for(const sheet of sheets){
        const phase=arcPhase(session.save.world.time,sheet);
        if(phase<8||phase>10.35)continue;
        if(arcDistance(p.x+v.x,p.y+v.y,p.z+v.z,sheet,out)<210**2){
            if(out.lengthSq()<1)out.set(0,1,0);
            return out.normalize().multiplyScalar(2);
        }
    }
}
export function advanceVeil(session,dt) {
    const time=session.save.world.time;
    for(const sheet of sheets){
        const phase=arcPhase(time+1e-8,sheet);
        const warning=phase>=8 && phase-dt<8;
        if(!warning && !(phase>=10 && phase-dt<10))continue;
        const a=sheet.a,b=sheet.b;
        session.playWorldSound(warning?'veil-charge':'veil-discharge',1,
            center[0]+(a[0]+b[0])/2,center[1]+(a[1]+b[1])/2,center[2]+(a[2]+b[2])/2);
        if(warning)continue;
        for(let i=-1;i<session.ships.length;i++){
            const actor=i<0?session.save.player:session.ships[i],p=actor.position;
            if(actor.hull<=0||arcDistance(p[0],p[1],p[2],sheet)>90**2)continue;
            actor.shield=Math.max(0,actor.shield-32);
            if(i<0)session.playerShieldDelay=3;
            else actor.shieldDelay=3;
            session.veilArcHits=(session.veilArcHits??0)+1;
        }
    }
}
export function veilTraffic(session,rng) {
    const lane=lanes[rng()<.5?0:1];
    const pos=[center[0]+lane.x,center[1]+lane.y,center[2]+lane.z];
    if(Math.hypot(pos[0]-session.save.player.position[0],pos[1]-session.save.player.position[1],pos[2]-session.save.player.position[2])<180)return false;
    const pirate=rng()<.5;
    const ship=session.spawnShip(pirate?'pirate':'trader',pos,undefined,undefined,undefined,{convoy:false});
    ship.dark=true;
    if(pirate)session.beginSearch(ship,center,'hostile');
    else {ship.smuggling=true;if(ship.task?.kind==='trade')ship.task.kind='smuggle';}
    return true;
}
