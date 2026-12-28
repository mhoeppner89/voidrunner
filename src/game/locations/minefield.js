import {Vector3} from 'three';
import {FIELD, fixtures, mines, driftStart, drifters, lanes} from './minefieldLayout.js';
import {LOCATIONS} from '../data.js';
import {PICKET_LOCKER} from './minefieldSalvage.js';
import {beaconBoxes} from '../beaconLayout.js';
import {closestHullPoint} from '../weaponFlight.js';

const radius=120, cell=180, chainRange=145;
const key=(x,z)=>x*65536+z;
const distanceSq=(p,m)=>(p[0]-m.x)**2+(p[1]-m.y)**2+(p[2]-m.z)**2;
const offset=p=>p.map((n,j)=>n+LOCATIONS[FIELD].position[j]);
// Career arrivals choose a surveyed segment near the encounter bearing.
export function minefieldArrival(world,pilot,range,rng){
    const c=LOCATIONS[FIELD].position,x=world.x-c[0],z=world.z-c[2];
    let best=Infinity,bx=0,by=0,bz=0,nx=0,nz=0;
    for(const lane of lanes)for(let i=1;i<lane.length;i++){
        const a=lane[i-1],b=lane[i],dx=b[0]-a[0],dz=b[2]-a[2],lengthSq=dx*dx+dz*dz;
        const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/lengthSq));
        const px=a[0]+t*dx,pz=a[2]+t*dz,d=(x-px)**2+(z-pz)**2;
        const py=a[1]+t*(b[1]-a[1]);
        // A pilot at the end of a lane must still see an arrival at range.
        if(d>=best||Math.hypot(c[0]+px-pilot.x,c[1]+py-pilot.y,c[2]+pz-pilot.z)<range+36)continue;
        best=d;bx=px;bz=pz;by=py;
        const length=Math.sqrt(lengthSq);nx=dz/length;nz=-dx/length;
    }
    if(!Number.isFinite(best))return world.toArray();
    const lateral=(rng()-.5)*60;
    return [c[0]+bx+nx*lateral,c[1]+by+(rng()-.5)*35,c[2]+bz+nz*lateral];
}
export function patrolSweep(){
    const [main,spur]=lanes;
    // Out through the spur, back to the fork, then through the north sweep.
    return [...main.slice(2,7),...spur.slice(1),...spur.slice(0,-1).reverse(),
        ...main.slice(7),...main.slice(2,-1).reverse()].map(offset);
}
export function createMinefield(s) {
    const saved=s.arena?null:(s.save.world.wardlineField??={spent:{}});
    const obstacles=[], buckets=new Map(), active=[];
    const field={obstacles,buckets,active,threats:new WeakMap(),mines:[],nearest:null,scanAt:0,stamp:0,point:new Vector3(),surface:new Vector3(),impact:[0,0,0],
        aim:new Vector3(),end:new Vector3(),pressure:new Vector3(),driftEpoch:s.arena?s.save.world.time:0,
        stats:{deliberateShots:0,deliberateHits:0,events:[],playerHits:0,npcHits:0,hostileDamage:0,wingDamage:0,proximity:0,shot:0,collision:0,chain:0,playerDamage:0,npcDamage:0,playerKills:0,npcKills:0},saved};
    for (const [i,local] of mines.entries()) {
        let [x,y,z]=offset(local);
        if(i>=driftStart){
            const path=drifters[i-driftStart],phase=Math.sin((s.save.world.time-field.driftEpoch)*.065+path[5]);
            x+=path[3]*phase;z+=path[4]*phase;
        }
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
        // Picket Nine's recovery point is six units above the old bridge box.
        const locker=i===2;
        const [x,y,z]=locker?LOCATIONS[PICKET_LOCKER].position:offset(f.local);
        const [w,h,d]=locker?beaconBoxes('Pod')[0].slice(3):f.size;
        const hx=w/2,hy=h/2,hz=d/2,r=Math.hypot(hx,hy,hz);
        obstacles.push({id:locker?PICKET_LOCKER:'ward-fixture-'+i,x,y,z,radius:r,losRadius:r,shape:'box',box:{hx,hy,hz,qw:1,qx:0,qy:0,qz:0}});
    }
    return field;
}

function updateLight(s,m) {
    const c=LOCATIONS[FIELD].position;
    s.renderer.minefieldArt?.setMine(m.index,m.spent,m.deadline>0,m.x-c[0],m.y-c[1],m.z-c[2],m.deadline);
}
// Only the six unmoored mines move. Invalidate the collision grid when a
// casing crosses a centre or bounding-sphere cell face.
function crossesCell(a,b,size,r){
    return Math.floor(a/size)!==Math.floor(b/size)
        || Math.floor((a-r)/size)!==Math.floor((b-r)/size)
        || Math.floor((a+r)/size)!==Math.floor((b+r)/size);
}
function moveLooseMines(s,f,now){
    const c=LOCATIONS[FIELD].position;
    for(let i=0;i<drifters.length;i++){
        const m=f.mines[driftStart+i];
        if(m.spent)continue;
        const path=drifters[i],phase=Math.sin((now-f.driftEpoch)*.065+path[5]);
        const x=c[0]+path[0]+path[3]*phase,z=c[2]+path[2]+path[4]*phase;
        const old=key(Math.floor(m.x/cell),Math.floor(m.z/cell)),next=key(Math.floor(x/cell),Math.floor(z/cell));
        if(next!==old){
            const bucket=f.buckets.get(old);bucket.splice(bucket.indexOf(m),1);
            if(!f.buckets.has(next))f.buckets.set(next,[]);
            f.buckets.get(next).push(m);
        }
        if(crossesCell(m.x,x,s.obstacleCellSize,m.radius)||crossesCell(m.z,z,s.obstacleCellSize,m.radius))s.obstacleGridBuiltAt=-Infinity;
        m.x=m.position[0]=x;m.z=m.position[2]=z;
        updateLight(s,m);
    }
}
export function enterMinefield(s,next) {
    if(next===FIELD){
        if(!s.minefield){
            s.minefield=createMinefield(s);
            s.renderer.minefieldArt?.reset?.();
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
    stats[player?'playerHits':'npcHits']++;
    const lost=Math.max(0,before-Math.max(0,actor.hull)-actor.shield);
    stats[player?'playerDamage':'npcDamage']+=lost;
    if(!player && (actor.arenaRunEnemy||actor.hostile))stats.hostileDamage+=lost;
    if(!player && actor.arenaRunWingman)stats.wingDamage+=lost;
    if(actor.hull<=0)stats[player?'playerKills':'npcKills']++;
}
export function burstMine(s,m,cause,owner='environment',intendedId){
    if(m.spent || !s.minefield)return;
    const f=s.minefield;
    if(cause==='shot' && intendedId===m.id && owner!=='player'){
        const distance=Math.sqrt(distanceSq(s.save.player.position,m));
        f.stats.deliberateHits++;
        if(f.stats.events.length<64)f.stats.events.push({time:+s.save.world.time.toFixed(2),owner,tier:s.ships.find(ship=>ship.id===owner)?.pilot?.tier,mine:m.index,pilotRange:Math.round(distance)});
    }
    m.spent=true;f.stats[cause]++;updateLight(s,m);
    if(f.saved)f.saved.spent[m.index]=3600*(2+(m.index%7)*.4);
    s.obstacleGridBuiltAt=-Infinity;
    s.renderer.spawnFlakBurst?.(f.point.set(m.x,m.y,m.z),'ward-mine-burst',s.save.world.time);
    const center=LOCATIONS[FIELD].position;
    s.renderer.minefieldArt?.blast?.(m.x-center[0],m.y-center[1],m.z-center[2],s.save.world.time);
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
export function poseMinefield(s){
    const f=s.minefield,now=s.save.world.time;
    s.renderer.minefieldArt?.advance?.(now);
    moveLooseMines(s,f,now);
}
export function syncMineLight(s,m,spent,deadline){
    if(m.spent===spent && m.deadline===deadline)return;
    if(m.spent!==spent)s.obstacleGridBuiltAt=-Infinity;
    m.spent=spent;m.deadline=deadline;
    updateLight(s,m);
}
export function tickMinefield(s){
    const f=s.minefield,now=s.save.world.time;
    poseMinefield(s);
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
    const novice=ship.pilot?.tier==='novice';
    const d=Math.max(1,Math.hypot(dx,dy,dz)),margin=novice?(m.deadline?135:96):(m.deadline?205:175);
    const k=Math.max(0,margin-d)*(novice?.019:.036)/d;
    desired.x+=dx*k;desired.y+=dy*k;desired.z+=dz*k;
}

// A pursuer takes the open side of a bend. Its firing pass pushes the pilot
// toward the fouled shoulder. The terrain pilot still has the last word.
export function minePressure(s,ship,position,desired){
    const f=s.minefield,m=f.nearest,p=s.save.player.position;
    if(!m||m.spent||ship.targetId!=='player'||ship.patrolMemoryActive||ship.combatPlan?.visible===false||ship.pilot?.tier==='novice')return;
    const d=Math.sqrt(distanceSq(p,m));
    if(d<120||d>180||position.distanceToSquared(f.end.fromArray(p))>650**2)return;
    const v=f.pressure.set(p[0]-m.x,p[1]-m.y,p[2]-m.z).multiplyScalar(145/d).add(f.end).sub(position);
    desired.lerp(v.normalize(),.45).normalize();
}

// Rank the pilot's nearest casing and its immediate chain neighbours. A
// visible neighbour can be shot even when the pilot-side casing is screened.
export function sightMine(s,ship,position){
    const f=s.minefield,near=f.nearest,fit=ship.combatFit;
    if(!fit?.weaponDefinitions||!near||near.spent||near.chain||ship.targetId!=='player'||ship.patrolMemoryActive||ship.combatPlan?.visible===false
        ||(ship.pilot?.tier!=='ace'&&ship.pilot?.tier!=='veteran'))return;
    if(ship.mineScan!==f.stamp){
        ship.mineScan=f.stamp;
        ship.mineTarget=null;
        const cx=Math.floor(near.x/cell),cz=Math.floor(near.z/cell);
        let best=Infinity;
        for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){
            const bucket=f.buckets.get(key(x,z));
            if(!bucket)continue;
            for(const m of bucket){
                if(m.spent||m.chain||distanceSq(near.position,m)>chainRange**2)continue;
                const d=position.distanceTo(f.end.fromArray(m.position));
                if(d<radius+15)continue;
                for(let i=0;i<fit.weaponDefinitions.length;i++){
                    const w=fit.weaponDefinitions[i];
                    if(!w||d>w.range||ship.energy<w.energyCost)continue;
                    const travel=w.kind==='beam'?0:d/w.speed;
                    const delay=Math.max(0,fit.fireAt[i]-s.save.world.time)+travel+(near===m?0:.32);
                    if(delay>=best)continue;
                    const hit=s.firstObstacleHitInfo(position,f.end);
                    if(hit && hit.obstacle!==m)continue;
                    best=delay;ship.mineTarget=m;ship.mineMount=i;
                }
            }
        }
    }
    const m=ship.mineTarget;
    if(!m||m.spent||m.chain)return;
    const w=fit.weaponDefinitions[ship.mineMount],aim=f.aim.fromArray(m.position).sub(position);
    if(w.kind!=='beam'){
        const v=f.end.fromArray(ship.velocity);
        // Positive flight time of a round inheriting the ship's velocity.
        const dot=aim.dot(v),a=w.speed*w.speed-v.lengthSq();
        const t=aim.lengthSq()/(Math.sqrt(dot*dot+a*aim.lengthSq())+dot);
        if(!Number.isFinite(t)||t<=0||t>w.range/w.speed)return;
        aim.addScaledVector(v,-t);
    }
    aim.normalize();
    return m;
}
export function mineShotReady(s){
    const f=s.minefield;
    return f.nearest && !f.nearest.spent && distanceSq(s.save.player.position,f.nearest)<radius**2;
}
