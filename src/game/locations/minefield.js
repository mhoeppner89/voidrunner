import {Vector3} from 'three';
import {FIELD, fixtures, mines} from './minefieldLayout.js';
import {LOCATIONS} from '../data.js';
import {closestHullPoint} from '../weaponFlight.js';

const radius=120, cell=180, chainRange=145;
const key=(x,z)=>x*65536+z;
const distanceSq=(p,m)=>(p[0]-m.x)**2+(p[1]-m.y)**2+(p[2]-m.z)**2;
const offset=p=>p.map((n,j)=>n+LOCATIONS[FIELD].position[j]);
export function createMinefield(s) {
    const saved=s.arena?null:(s.save.world.wardlineField??={spent:{}});
    const obstacles=[], buckets=new Map(), active=[];
    const field={obstacles,buckets,active,threats:new WeakMap(),mines:[],nearest:null,scanAt:0,stamp:0,point:new Vector3(),surface:new Vector3(),impact:[0,0,0],
        stats:{proximity:0,shot:0,collision:0,chain:0,playerDamage:0,npcDamage:0,playerKills:0,npcKills:0},saved};
    for (const [i,local] of mines.entries()) {
        const [x,y,z]=offset(local);
        // Only time outside the field advances recovery. Each tether has its
        // own return time, so an exhausted cluster fills over several hours.
        if(saved?.awayAt!=null && saved.spent[i]!=null){
            saved.spent[i]-=Math.max(0,s.save.world.time-saved.awayAt);
            if(saved.spent[i]<=0)delete saved.spent[i];
        }
        const m={id:'ward-mine-'+i,index:i,x,y,z,position:[x,y,z],radius:11,losRadius:11,collisionRadius:11,
            shape:'mine',spent:saved?.spent[i]!=null,deadline:0,seen:-1,chain:false};
        field.mines.push(m);
        const k=key(Math.floor(x/cell),Math.floor(z/cell));
        if(!buckets.has(k))buckets.set(k,[]);
        buckets.get(k).push(m);
        if(!m.spent)obstacles.push(m);
    }
    if(saved)delete saved.awayAt;
    for(const [i,f] of fixtures.entries()){
        const [x,y,z]=offset(f.local),[hx,hy,hz]=f.size.map(n=>n/2),r=Math.hypot(hx,hy,hz);
        obstacles.push({id:i===2?'wardline:picket-recorder':'ward-fixture-'+i,x,y,z,radius:r,losRadius:r,shape:'box',box:{hx,hy,hz,qw:1,qx:0,qy:0,qz:0}});
    }
    return field;
}

function updateLight(s,m) {s.renderer.minefieldArt?.setMine(m.index,m.spent,m.deadline>0);}
export function enterMinefield(s,next) {
    if(next===FIELD){
        if(!s.minefield){
            s.minefield=createMinefield(s);
            s.obstacleGridBuiltAt=-Infinity;
            s.fieldRoadmap=undefined;
        }
        for(const m of s.minefield.mines)updateLight(s,m);
    }else if(s.minefield && !s.arena){
        if(s.minefield.saved)s.minefield.saved.awayAt=s.save.world.time;
        s.minefield=null;
    }
}
// One nine-cell scan per nearby actor at 8 Hz. Cache the closest threatening
// tether for steering and the ace's opportunity shot between scans.
function sense(s,f,actor){
    const p=actor.position,cx=Math.floor(p[0]/cell),cz=Math.floor(p[2]/cell);
    let closest=null,best=cell*cell;
    for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){
        const bucket=f.buckets.get(key(x,z));
        if(!bucket)continue;
        for(const m of bucket){
            if(m.spent)continue;
            const d=distanceSq(p,m);
            if(d<best){best=d;closest=m;}
            if(d>=radius*radius)continue;
            m.seen=f.stamp;
            if(m.deadline)continue;
            m.deadline=s.save.world.time+1.85;
            f.active.push(m);updateLight(s,m);
            s.playWorldSound('ward-mine-alert',.9,m.x,m.y,m.z);
        }
    }
    return closest;
}
function damage(s,m,actor,player,owner){
    if(actor.hull<=0)return;
    const d=Math.sqrt(distanceSq(actor.position,m));
    if(d>=radius)return;
    const amount=135-95*d/radius,before=actor.hull+actor.shield;
    const f=s.minefield,origin=f.point.set(m.x,m.y,m.z);
    const extents=player?s.playerHullExtents():s.npcHullExtents(actor);
    closestHullPoint(origin,actor,extents,f.surface).toArray(f.impact);
    if(player)s.damagePlayer(amount,'blast damage',true,{},f.impact,origin,owner);
    else s.damageShip(actor,amount,owner,f.impact,{},origin,true);
    const stats=s.minefield.stats;
    stats[player?'playerDamage':'npcDamage']+=Math.max(0,before-Math.max(0,actor.hull)-actor.shield);
    if(actor.hull<=0)stats[player?'playerKills':'npcKills']++;
}
export function burstMine(s,m,cause,owner='environment'){
    if(m.spent || !s.minefield)return;
    const f=s.minefield;
    m.spent=true;f.stats[cause]++;updateLight(s,m);
    if(f.saved)f.saved.spent[m.index]=3600*(2+(m.index%7)*.4);
    s.obstacleGridBuiltAt=-Infinity;
    s.renderer.spawnFlakBurst?.(f.point.set(m.x,m.y,m.z));
    s.playWorldSound('ward-mine-burst',1,m.x,m.y,m.z);
    if(!s.arena?.observer)damage(s,m,s.save.player,true,owner);
    for(const ship of s.ships)damage(s,m,ship,false,owner);
    const cx=Math.floor(m.x/cell),cz=Math.floor(m.z/cell);
    for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){
        const bucket=f.buckets.get(key(x,z));
        if(!bucket)continue;
        for(const n of bucket){
            if(n.spent||n.chain||distanceSq(m.position,n)>chainRange**2)continue;
            if(!n.deadline)f.active.push(n);
            n.chain=true;n.owner=owner;n.deadline=s.save.world.time+.22+.09*(n.index%3);
            updateLight(s,n);
        }
    }
}
export function tickMinefield(s){
    const f=s.minefield,now=s.save.world.time;
    if(now>=f.scanAt){
        f.scanAt=now+.125;f.stamp++;
        f.nearest=s.arena?.observer?null:sense(s,f,s.save.player);
        for(const ship of s.ships)if(ship.hull>0)f.threats.set(ship,sense(s,f,ship));
    }
    for(let i=f.active.length-1;i>=0;i--){
        const m=f.active[i];
        if(!m.spent && now>=m.deadline)burstMine(s,m,m.chain?'chain':'proximity',m.owner);
        if(m.spent || !m.chain && m.seen!==f.stamp){
            m.deadline=0;updateLight(s,m);
            f.active[i]=f.active[f.active.length-1];f.active.pop();
        }
    }
}
export function mineAvoidance(field,ship,desired){
    const m=field.threats.get(ship);
    if(!m||m.spent)return;
    const p=ship.position,dx=p[0]-m.x,dy=p[1]-m.y,dz=p[2]-m.z;
    const d=Math.max(1,Math.hypot(dx,dy,dz)),k=Math.max(0,(m.deadline?195:155)-d)*.032/d;
    desired.x+=dx*k;desired.y+=dy*k;desired.z+=dz*k;
}
export function aceMineShot(s,ship,position,forward){
    const m=s.minefield.nearest;
    if(ship.pilot?.tier!=='ace'||ship.targetId!=='player'||ship.patrolMemoryActive||!m||m.spent
        ||distanceSq(s.save.player.position,m)>85**2)return false;
    const aim=s.minefield.point.set(m.x,m.y,m.z).sub(position),d=aim.length();
    if(d<180 || d>ship.fireRange || forward.dot(aim)/d<.985)return false;
    s.fireNpcGun(ship,aim.multiplyScalar(1/d),{target:m,targetId:m.id});return true;
}
