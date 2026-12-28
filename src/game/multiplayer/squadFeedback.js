// The simulation owns damage. Send one hit per victim and attacker in a
// snapshot interval, even for scatterguns and continuous beams. The clients
// reuse the ordinary multiplayer shield, impact, cockpit and haptic cues.
import { runScore } from '../arenaRun.js';

const rounded=v=>Math.round(v*10)/10;
const point=v=>v?.isVector3?[rounded(v.x),rounded(v.y),rounded(v.z)]:[rounded(v[0]),rounded(v[1]),rounded(v[2])];

export function squadHit(session,ship,hullBefore,shieldBefore,attackerId,weapon,at,disrupted=false){
    const squad=session.squad;
    const target=squad.byShip.get(ship===session.save.player?'player':ship.id);
    const shooter=squad.byShip.get(attackerId);
    if(!target&&!shooter)return;
    const hull=Math.max(0,hullBefore-Math.max(0,ship.hull));
    const shield=Math.max(0,shieldBefore-ship.shield);
    if(!(hull>0||shield>0))return;
    const targetId=target?.id??ship.id,ownerId=shooter?.id??attackerId;
    const hits=squad.hits??=new Map();
    const key=ownerId+'>'+targetId;
    let hit=hits.get(key);
    if(!hit){
        hit={type:'hit',ownerId,targetId,weaponId:weapon?.id,position:point(at??ship.position),hull:0,shield:0};
        hits.set(key,hit);
        squad.events.push(hit);
    }
    hit.hull=rounded(hit.hull+hull);
    hit.shield=rounded(hit.shield+shield);
    if(disrupted)hit.disrupted=true;
    if(shieldBefore>0&&ship.shield<=0)hit.collapsed=true;
    if(ship.hull<=0||ship.poweredDown)hit.killed=true;
    if(!weapon?.kind&&!weapon?.id)hit.collision=true;
}

// Pack after a snapshot's hits have been merged, preserving their order
// relative to each other, launches, kill calls and the final blast. Positions
// and damage use the same precision as the original cockpit events.
// The in-flight roster is fixed, including away pilots. Its order also
// identifies score rows, so there is no need to repeat 32-byte room IDs.
function actorRef(id,seats){
    if(id&&seats){
        for(let i=0;i<seats.length;i++)if(seats[i].id===id)return i;
        // Reserve negative references for the host's numbered AI ships.
        if(typeof id==='string'&&id.startsWith('ship-')){
            const n=Number(id.slice(5));
            if(Number.isSafeInteger(n)&&n>0&&'ship-'+n===id)return -n;
        }
    }
    return id;
}
const actorId=(id,seats)=>Number.isSafeInteger(id)?(id<0?'ship-'+(-id):seats?.[id]?.id):id;
function packFeedback(events,seats){
    for(let i=0;i<events.length;i++){
        const e=events[i];
        switch(e.type){
            case 'hit':{
                const flags=(e.collapsed?1:0)|(e.killed?2:0)|(e.collision?4:0)|(e.disrupted?8:0);
                events[i]=[e.type,actorRef(e.ownerId,seats),actorRef(e.targetId,seats),e.weaponId,e.position,e.hull,e.shield,flags];
                break;
            }
            case 'impact':events[i]=[e.type,e.point,e.tint];break;
            case 'blast':events[i]=[e.type,e.point,e.large,e.scale,e.velocity,e.options];break;
            case 'beam':events[i]=[e.type,e.key,e.a,e.b,e.tint,e.life,e.width];break;
        }
    }
}

const vector=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const numeric=n=>n==null||Number.isFinite(n);

export function expandSquadFeedback(events,seats){
    let out=0;
    for(let i=0;i<events.length;i++){
        const d=events[i];
        if(!Array.isArray(d)){
            if(d&&typeof d.type==='string')events[out++]=d;
            continue;
        }
        const type=d[0];
        switch(type){
            case 'hit':{
                const ownerId=actorId(d[1],seats),targetId=actorId(d[2],seats);
                if(d.length!==8||d[1]!=null&&typeof ownerId!=='string'||typeof targetId!=='string'||!vector(d[4])||!Number.isFinite(d[5])||
                    !Number.isFinite(d[6])||!Number.isInteger(d[7])||d[7]<0||d[7]>15)continue;
                const hit=events[out++]={type,ownerId:ownerId??undefined,targetId,weaponId:d[3]??undefined,
                    position:d[4],hull:d[5],shield:d[6]};
                if(d[7]&1)hit.collapsed=true;
                if(d[7]&2)hit.killed=true;
                if(d[7]&4)hit.collision=true;
                if(d[7]&8)hit.disrupted=true;
                break;
            }
            case 'impact':
                if(d.length===3&&vector(d[1])&&numeric(d[2]))events[out++]={type,point:d[1],tint:d[2]??undefined};
                break;
            case 'blast':
                if(d.length===6&&vector(d[1])&&numeric(d[3])&&(d[4]==null||vector(d[4])))
                    events[out++]={type,point:d[1],large:d[2],scale:d[3]??undefined,velocity:d[4]??undefined,options:d[5]??undefined};
                break;
            case 'beam':
                if(d.length===7&&typeof d[1]==='string'&&vector(d[2])&&vector(d[3])&&numeric(d[4])&&numeric(d[5])&&numeric(d[6]))
                    events[out++]={type,key:d[1],a:d[2],b:d[3],tint:d[4]??undefined,life:d[5]??undefined,width:d[6]??undefined};
                break;
        }
    }
    events.length=out;
}

export function squadReport(session,waking){
    const squad=session.squad;
    squad.hits?.clear();
    packFeedback(squad.events,squad.seats);
    if(!waking&&session.tick<(squad.nextReport??0))return;
    squad.nextReport=session.tick+60;
    const live=session.save.arenaRun;
    const rows=squad.seats.map(seat=>{
        const {player,arenaRun:r}=seat.save;
        const missiles=r.missiles+Math.max(0,seat.waveMissiles-(seat.ship.missiles??player.missiles??0));
        const score=runScore({...r,elapsed:live.elapsed,missiles});
        return [score,r.kills,Math.round(r.dealt),r.knockouts,r.revives];
    });
    const key=JSON.stringify(rows);
    if(waking||key!==squad.lastReport){
        squad.lastReport=key;
        squad.events.push({type:'score',rows});
    }
}
