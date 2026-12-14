import {DRYDOCK,dockConceals,inCover} from './drydockLayout.js';
import {LOCATIONS} from '../data.js';
import {DECK,clouds,cells,setCurtain,strikeRadius,lifts,densityAt,cloudHides} from './thunderheadLayout.js';

const origin=LOCATIONS[DECK].position;
export function deckDensity(p,w){return densityAt(origin,p,w?.banks);}
export function hiddenByCloud(a,b,w){return cloudHides(origin,a,b,w?.banks);}
export function sightBlocked(session,a,b,ignore,steering=false){
    return (session.activeInstanceId===DECK&&hiddenByCloud(a,b,session.deckWeather))||session.lineBlocked(a,b,ignore,false,steering);
}
export function fieldCover(session, subject, eye, id) {
    return session.activeInstanceId === DRYDOCK ? inCover(session, subject, eye, id) : sightBlocked(session, subject, eye, id);
}
// Only choose a hiding place behind cover worth steering around. Actual
// sightings still use fieldCover and sightBlocked, including every fragment.
export function plannedCover(session, subject, eye, id) {
    return (session.activeInstanceId === DRYDOCK && dockConceals(session,subject,eye))
        || sightBlocked(session,subject,eye,id,true);
}
export function sensorFactor(a,b,w){return 1-.83*Math.max(deckDensity(a,w),deckDensity(b,w));}
// Radar awareness and the HUD share a 10 Hz sample per contact. Acquisition
// and guided rounds still test the dense boundary on their own fixed step.
export function playerSensorFactor(s,ship){
    const time=s.save.world.time;
    if(ship.deckSensorAt===undefined || time<ship.deckSensorAt || time-ship.deckSensorAt>=.1){
        ship.deckSensorAt=time;
        ship.deckHidden=hiddenByCloud(s.save.player.position,ship.position,s.deckWeather);
        ship.deckSensorFactor=sensorFactor(s.save.player.position,ship.position,s.deckWeather);
    }
    return ship.deckSensorFactor;
}
export function radarOffline(s,actor){return (s.deckWeather?.blackouts.get(actor)??0)>s.save.world.time;}
export function deckAmbush(rng,index,session){
    if(session){
        const p=session.save.player.position;
        // Approach above or below the bank on the pilot's side. All slots
        // are checked in live weather before the usual hostile entry check.
        const side=index%2?1:-1;
        for(const y of [.5,.8,1.3,-.6,-1.3])for(const x of [side*.25,-side*.45,side]){
            const length=(1510+index*85)/Math.hypot(x,y,1);
            const point=[p[0]+x*length,p[1]+y*length,p[2]-length];
            if(!hiddenByCloud(p,point,session.deckWeather))return point;
        }
    }
    const c=clouds[index%clouds.length], side=Math.sign(c[0]);
    return [origin[0]+c[0]-side*c[3]*.63,origin[1]+c[1]+rng()*65,origin[2]+c[2]];
}
export function newWeather(){
    // A permeable rain curtain sweeps the middle of each electrical cell.
    // The painter, sensor chords and cover planner share its live centre.
    const curtains=cells.map(c=>setCurtain(c,0,[0,0,0,0,0,0]));
    return {elapsed:0,banks:[...clouds,...curtains],cells:cells.map((c,i)=>({centre:curtains[i],spot:[0,0,0],
        next:2+i*2.7,due:Infinity,flashUntil:0,sequence:0})),blackouts:new WeakMap(),trackedOpponents:new WeakMap(),nextWarning:new WeakMap(),lastStrike:new WeakMap(),
        strikes:0,playerHits:0,npcHits:0,hostileHits:0,playerConcealments:0,npcConcealments:0,hostileLostWing:0,wingLostHostile:0,selectedLocksLost:0,lockBreaks:0,guidanceBreaks:0};
}
// The player has a radar track on each visible contact. NPC-to-NPC losses
// count only a live opponent the pilot actually resolved on its previous call.
export function checkPreviousDeckTarget(session,ship){
    const weather=session.deckWeather;
    const previous=weather.trackedOpponents.get(ship);
    if(!previous)return;
    weather.trackedOpponents.set(ship,null);
    if(previous.hull<=0||radarOffline(session,ship)||!hiddenByCloud(ship.position,previous.position,weather))return;
    if(ship.hostile && previous.arenaRunWingman)weather.hostileLostWing++;
    if(ship.arenaRunWingman && previous.hostile)weather.wingLostHostile++;
}
function liftShip(actor,dt){
    const p=actor.position,x=p[0]-origin[0],y=p[1]-origin[1],z=p[2]-origin[2];
    if(y< -300||y>530)return;
    for(const lift of lifts){
        const r2=((x-lift[0])**2+(z-lift[2])**2)/lift[3]**2;
        if(r2<1)actor.velocity[1]+=68*(1-r2)*dt;
    }
}
function strikeShip(s,actor,spot){
    const p=actor.position;
    if((p[0]-origin[0]-spot[0])**2+(p[1]-origin[1]-spot[1])**2+(p[2]-origin[2]-spot[2])**2>strikeRadius**2)return;
    const w=s.deckWeather;
    if(w.elapsed-(w.lastStrike.get(actor)??-Infinity)<15)return;
    w.lastStrike.set(actor,w.elapsed);
    actor.shield=Math.max(0,actor.shield-55);
    // Discharge the struck hull. Neighbouring cells give its radar time to
    // recover rather than marking it again during the same electrical burst.
    w.nextWarning.set(actor,w.elapsed+15);
    w.blackouts.set(actor,s.save.world.time+2.5);
    w.blackouts.set(actor.position,s.save.world.time+2.5);
    if(actor===s.save.player){s.playerShieldDelay=3;w.playerHits++;}
    else {actor.shieldDelay=3;w.npcHits++;if(actor.hostile)w.hostileHits++;}
}
function charge(s,cell,shape){
    const n=s.ships.length+1,w=s.deckWeather;
    let target,eligible=0;
    for(let index=0;index<n;index++){
        const actor=index?s.ships[index-1]:s.save.player;
        if(actor.hull<=0||actor.poweredDown||actor.captured||actor.jumpPursuit||actor.dockedAt||!index&&s.arena?.observer)continue;
        const p=actor.position,x=p[0]-origin[0],y=p[1]-origin[1],z=p[2]-origin[2];
        if(((x-cell.centre[0])/shape[2])**2+((z-cell.centre[2])/shape[3])**2>1||Math.abs(y-80)>530)continue;
        if((w.nextWarning.get(actor)??0)>w.elapsed)continue;
        if(Math.random()<1/++eligible)target=actor;
    }
    if(!target)return false;
    cell.target=target; // Visual charge follows the hull while the strike point stays fixed.
    const point=target.position;
    for(let i=0;i<3;i++)cell.spot[i]=point[i]-origin[i];
    cell.due=w.elapsed+2;
    w.nextWarning.set(target,cell.due+15);
    s.playWorldSound?.('deck-crackle',1,...point);
    return true;
}
export function stepWeather(s,dt){
    const w=s.deckWeather??=newWeather();
    w.elapsed+=dt;
    for(let i=0;i<cells.length;i++){
        const cell=w.cells[i],shape=cells[i];
        setCurtain(shape,w.elapsed,cell.centre);
        if(w.elapsed>=cell.due){
            const p=cell.spot;
            if(!s.arena?.observer)strikeShip(s,s.save.player,p);
            for(const ship of s.ships)if(ship.hull>0)strikeShip(s,ship,p);
            s.playWorldSound?.('deck-thunder',1,p[0]+origin[0],p[1]+origin[1],p[2]+origin[2]);
            cell.target=null;cell.due=Infinity;cell.flashUntil=w.elapsed+.32;w.strikes++;
        }
        if(w.elapsed>=cell.next){
            cell.next=w.elapsed+(charge(s,cell,shape)?6+(++cell.sequence*3+i)%5:.5);
        }
    }
    liftShip(s.save.player,dt);
    for(const ship of s.ships)if(ship.hull>0)liftShip(ship,dt);
    s.renderer.thunderhead?.setWeather(w,deckDensity(s.save.player.position,w));
}
// A mobile battery can cross the saddle to fight. If it overextends, fall
// back to its known firing position even when the previous target is hidden.
export function batteryHeading(ship,pos,out){
    const station=ship.batteryStation;
    if(!station || ship.fieldTactic?.kind || ship.combatPlan?.recovery?.active)return false;
    const dx=station[0]-pos.x,dy=station[1]-pos.y,dz=station[2]-pos.z;
    const limit=ship.batteryReturning?440:780;
    ship.batteryReturning=dx*dx+dy*dy+dz*dz>limit*limit;
    if(ship.batteryReturning)out.set(dx,dy,dz).normalize();
    return ship.batteryReturning;
}
// Feed the destination through ordinary terrain steering, so an evasive pilot
// still clears the dense core. The flank of the cloud is sufficient for cover.
export function stormHeading(s,ship,pos,out,avoidStrikeOnly=false){
    const w=s.deckWeather;
    if(!w)return false;
    const x=pos.x-origin[0],y=pos.y-origin[1],z=pos.z-origin[2];
    const reaction=ship.pilot?.tier==='novice'?1.65:ship.pilot?.tier==='ace'?.18:.65;
    for(const cell of w.cells){
        const left=cell.due-w.elapsed;
        if(left>2-reaction||left<=0)continue;
        const dx=x-cell.spot[0],dy=y-cell.spot[1],dz=z-cell.spot[2];
        if(Math.hypot(dx+ship.velocity[0]*left,dy+ship.velocity[1]*left,dz+ship.velocity[2]*left)>=strikeRadius+12)continue;
        out.set(dx+ship.velocity[0]*.45,dy+ship.velocity[1]*.45+12,dz+ship.velocity[2]*.45).normalize();
        return true;
    }
    if(avoidStrikeOnly)return false;
    if(ship.missileBreakUntil>s.save.world.time || (s.save.player.currentTargetId===ship.id && s.rackProgress>.35)){
        let best=850**2;
        for(const c of clouds){
            const ax=x-c[0],az=z-c[2],len=Math.hypot(ax/c[3],az/c[5])||1;
            const tx=c[0]+ax*.62/len-x,ty=c[1]+60-y,tz=c[2]+az*.62/len-z;
            const d=tx*tx+ty*ty+tz*tz;
            if(d<best){best=d;out.set(tx,ty,tz).normalize();}
        }
        if(best<850**2)return true;
    }
    if(batteryHeading(ship,pos,out))return true;
    for(const lift of lifts)if(Math.hypot(x-lift[0],z-lift[2])<lift[3] && y>-350&&y<530){
        out.y-=.32;out.normalize();return true;
    }
    return false;
}
