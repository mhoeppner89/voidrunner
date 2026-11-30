import {LOCATIONS} from '../data.js';
import {DECK,clouds,strikes,strikeRadius,lifts,densityAt} from './thunderheadLayout.js';

const origin=LOCATIONS[DECK].position;
export function deckDensity(p){return densityAt(origin,p);}
export function sensorFactor(a,b){return 1-.83*Math.max(deckDensity(a),deckDensity(b));}
// Radar awareness and the HUD share a 10 Hz sample per contact. Acquisition
// and guided rounds still test the dense boundary on their own fixed step.
export function playerSensorFactor(s,ship){
    const time=s.save.world.time;
    if(ship.deckSensorAt===undefined || time<ship.deckSensorAt || time-ship.deckSensorAt>=.1){
        ship.deckSensorAt=time;
        ship.deckSensorFactor=sensorFactor(s.save.player.position,ship.position);
    }
    return ship.deckSensorFactor;
}
export function radarOffline(s,actor){return (s.deckWeather?.blackouts.get(actor)??0)>s.save.world.time;}
export function deckAmbush(rng,index){
    const c=clouds[index%clouds.length], side=Math.sign(c[0]);
    return [origin[0]+c[0]-side*c[3]*.63,origin[1]+c[1]+rng()*65,origin[2]+c[2]];
}
export function newWeather(){
    return {elapsed:0,index:0,warned:false,flashed:false,blackouts:new WeakMap(),strikes:0,playerHits:0,npcHits:0,lockBreaks:0,guidanceBreaks:0};
}
function applyWeather(s,actor,dt,hit){
    const w=s.deckWeather,p=actor.position;
    const x=p[0]-origin[0],y=p[1]-origin[1],z=p[2]-origin[2];
    if(y>-350&&y<530)for(const lift of lifts){
        const r2=((x-lift[0])**2+(z-lift[2])**2)/lift[3]**2;
        if(r2<1)actor.velocity[1]+=48*(1-r2)*dt;
    }
    if(!hit)return;
    const zone=strikes[w.index];
    if((x-zone[0])**2+(y-zone[1])**2+(z-zone[2])**2>strikeRadius**2)return;
    actor.shield=Math.max(0,actor.shield-55);
    w.blackouts.set(actor,s.save.world.time+2.5);
    w.blackouts.set(actor.position,s.save.world.time+2.5);
    if(actor===s.save.player){s.playerShieldDelay=3;w.playerHits++;}
    else {actor.shieldDelay=3;w.npcHits++;}
}
export function stepWeather(s,dt){
    const w=s.deckWeather??=newWeather();
    w.elapsed+=dt;
    if(w.elapsed>=7){w.elapsed-=7;w.index=(w.index+1)%strikes.length;w.warned=w.flashed=false;}
    const zone=strikes[w.index],warn=w.elapsed>=4&&!w.warned,hit=w.elapsed>=6&&!w.flashed;
    if(warn||hit)s.playWorldSound?.(hit?'deck-thunder':'deck-crackle',1,origin[0]+zone[0],origin[1]+zone[1],origin[2]+zone[2]);
    if(warn)w.warned=true;
    if(hit){w.flashed=true;w.strikes++;}
    applyWeather(s,s.save.player,dt,hit);
    for(const ship of s.ships)if(ship.hull>0)applyWeather(s,ship,dt,hit);
    s.renderer.thunderhead?.setWeather(w.index,w.elapsed,deckDensity(s.save.player.position));
}
// Feed the destination through ordinary terrain steering, so an evasive pilot
// still clears the dense core. The flank of the cloud is sufficient for cover.
export function stormHeading(s,ship,pos,out){
    const w=s.deckWeather;
    if(!w)return false;
    const zone=strikes[w.index],x=pos.x-origin[0],y=pos.y-origin[1],z=pos.z-origin[2];
    const dx=x-zone[0], dy=y-zone[1], dz=z-zone[2];
    if(w.warned&&!w.flashed && Math.hypot(dx+ship.velocity[0]*.6,dy+ship.velocity[1]*.6,dz+ship.velocity[2]*.6)<strikeRadius+70){
        out.set(dx,dy+30,dz).normalize();return true;
    }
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
    for(const lift of lifts)if(Math.hypot(x-lift[0],z-lift[2])<lift[3] && y>-350&&y<530){
        out.y-=.32;out.normalize();return true;
    }
    return false;
}
