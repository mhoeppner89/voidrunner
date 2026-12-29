import { writeSquadField } from './squadEnvironment.js';
import { writeSquadWarning, squadInbound } from './squadWarnings.js';
import { squadCapitalState } from './squadEffects.js';
import { squadOpponents } from './squadForces.js';
import { SquadSession } from './squadSession.js';
import { squadReport } from './squadFeedback.js';
import { SquadWriter } from './squadWire.js';
import { RUN_WAVES } from '../arenaRun.js';
import { arenaSite } from '../arenaSites.js';
import { SHIPS } from '../data.js';
import { npcShipScaleForVariant } from '../render.js';
import { prepareAsteroidTerrain } from '../asteroidTerrain.js';
import { prepareFlightColliders } from '../shipCollision.js';
import { prepareLanguage, setLanguage } from '../i18n.js';

const STEP_MS=1000/60;
const vec=(a,i)=>[a[i],a[i+1],a[i+2]];
const actorFields=['capitalClass','squadArmour','arenaFriendlyObjective','arenaAlly','arenaRunWingman',
    'arenaObjectiveAttacker','arenaRunEnemy','arenaHunter','arenaLaunched','livery','faction','role','turretKinds','voiceId'];
function actor(session,ship,seat){
    const player=seat?.save.player;
    const lead=seat?.id==='host';
    const hullId=player?.shipId??ship.hullId??ship.variant;
    const variant=ship.variant??SHIPS[hullId]?.variant??hullId;
    const target=lead?ship.currentTargetId:ship.targetId;
    const targetId=session.pilotId(target);
    const a={
        id:seat?.id??ship.id,name:seat?.name??ship.name,shipId:hullId,hullId,variant,life:1,
        scale:npcShipScaleForVariant(variant),team:ship.arenaRunEnemy||ship.hostile?'red':'blue',
        position:ship.position,rotation:ship.rotation,velocity:ship.velocity,throttle:ship.throttle??ship.engineThrust??0,
        afterburning:lead?session.afterburning:!!ship.burning,dark:!!ship.dark,poweredDown:!!ship.poweredDown,
        hull:ship.hull,maxHull:seat?.stats.hull??ship.maxHull,shield:ship.shield,maxShield:seat?.stats.shield??ship.maxShield,
        targetId,lockProgress:lead?session.rackProgress:ship.rackProgress??ship.combatFit?.lock??0
    };
    for(const k of actorFields)if(ship[k]!=null)a[k]=ship[k];
    if(seat){
        const blackout=session.deckWeather?.blackouts.get(ship);
        if(blackout>session.save.world.time)a.blackout=blackout;
        const mountId=ship.launcherMountId??player.activeLauncherMountId;
        const rack=player.launcherMagazines?.[mountId];
        const control=lead?session:seat.pilot.flight;
        Object.assign(a,{ack:seat.input.sequence,energy:ship.energy,angularVelocity:ship.angularVelocity??player.angularVelocity??[0,0,0],
            weaponId:ship.weaponId??player.weaponId,group:lead?session.activeFireGroup():ship.fireGroup,
            missiles:ship.missiles??player.missiles,cm:player.countermeasureCooldown??0,
            rack:rack?{mountId,rounds:rack.rounds,ready:control.rackReady===true}:undefined,
            targetPart:lead?(control.capitalSubtarget&&control.capitalSubtarget.id===target?control.capitalSubtarget.index:undefined):ship.targetPart,
            knockedOut:!!ship.poweredDown,revives:seat.save.arenaRun.revives,rescue:seat.rescue/240,
            recoverable:seat.recoverable,rescuer:seat.rescuer?.id,away:seat.away});
    }
    if(!seat)writeSquadWarning(session,ship,a);
    if(ship.capitalClass){
        // Keep the entire subsystem list on the ordered stream. Its only
        // changes are real impacts, repairs and detachment, never animation.
        a.capitalMountHull=ship.capitalMountHull?.map(h=>Math.max(0,Math.ceil(h)));
        a.capitalAttack=ship.capitalAttack;
    }
    squadCapitalState(a,ship,session.tick);
    return a;
}

export function squadSnapshot(session) {
    const {seats,byId}=session.squad;
    const actors=[actor(session,session.save.player,seats[0])];
    for(const ship of session.ships)if(ship.hull>0)actors.push(actor(session,ship,byId.get(ship.squadId)));
    writeSquadField(session,actors[0]);
    const store=session.projStore,projectiles=[];
    for(const p of session.projectiles){
        if(p.life<=0)continue;
        const offset=p.slot*3;
        projectiles.push({id:p.id,ownerId:session.pilotId(p.ownerId),targetId:session.pilotId(p.targetId),kind:p.kind,
            weaponId:p.hitWeapon?.id??p.weaponId,launcherId:p.launcherId,mountId:p.mountId?.split(':').pop(),tint:p.tint,salvo:p.salvo||undefined,lostTrack:!!p.lostTrack,
            position:vec(store.pos,offset),velocity:vec(store.vel,offset),life:p.life});
    }
    return {tick:session.tick,viewerId:'host',actors,projectiles};
}

export class SquadSimulation {
    constructor(emit){
        this.emit=emit;
        this.writers=new Map();
        this.wakes=new Map();
        this.buffer=[];
    }
    async receive(msg){
        if(this.closed)return;
        try{
            if(msg.type==='open'){
                this.test=msg.test;
                const index=msg.roster[0].save.arenaRun.wave;
                const wave=RUN_WAVES[index];
                const variants=[...msg.roster.map(x=>x.save.player),...squadOpponents(wave,index,msg.roster.length),...(wave.allies?.flat()??[]),
                    wave.objective?.transport,wave.launch?.fighter,...msg.roster[0].save.arenaRun.wingmen].filter(Boolean)
                    .map(p=>SHIPS[p.shipId??p.hullId]?.variant??p.hullId);
                const prep=[prepareFlightColliders(variants)];
                if(typeof document==='undefined'&&msg.language)prep.push(prepareLanguage(msg.language).then(()=>setLanguage(msg.language)));
                if(arenaSite(wave.site).instanceId==='shardbelt')prep.push(prepareAsteroidTerrain(4,true));
                await Promise.all(prep);
                if(this.closed)return;
                this.session=new SquadSession(msg);
                for(const event of this.buffer)this.process(event);
                this.buffer.length=0;
                this.emit({type:'loaded'});
            }else if(!this.session)this.buffer.push(msg);
            else this.process(msg);
        }catch(error){this.failure(error);}
    }
    process(msg){
        const s=this.session;
        switch(msg.type){
            case 'input':s.inputPacket(msg.id,msg.input,msg.delay);break;
            case 'presence':
                s.presence(msg.id,msg.away,msg.canRejoin);
                this.writers.delete(msg.id);
                this.wakes.set(msg.id,msg.wake);
                break;
            case 'begin':
                this.snapshot();
                break;
            case 'clock':
                if(this.running)break;
                this.running=true;
                this.due=performance.now()+STEP_MS;
                this.schedule();
                break;
            case 'test':
                if(this.test){
                    if(msg.down&&s.squad.byId.has(msg.down))s.knockOut(msg.down);
                    const down=s.squad.byId.get(msg.alongside)?.ship;
                    if(down?.poweredDown){
                        const p=s.save.player;
                        p.throttle=0;
                        p.velocity.fill(0);down.velocity.fill(0);
                        for(let i=0;i<3;i++)down.position[i]=p.position[i];
                        down.position[2]-=90;
                    }
                    if(msg.clear)s.finishSquad(true);
                }
                break;
        }
    }
    schedule(){
        if(this.closed)return;
        this.timer=setTimeout(()=>{
            try{
                const now=performance.now(),s=this.session;
                // Bound catch-up to the same six fixed steps as solo flight.
                if(this.due<now-5*STEP_MS)this.due=now-5*STEP_MS;
                let send=false;
                while(this.due<=now+.1&&!s.result){
                    this.due+=STEP_MS;
                    s.step();
                    if(s.tick%3===0)send=true;
                }
                if(s.result){this.close();return this.emit({type:'finished',result:s.result});}
                if(send)this.snapshot();
                this.schedule();
            }catch(e){this.failure(e);}
        },Math.max(0,this.due-performance.now()));
    }
    snapshot(){
        const s=this.session,{events,beams,seats}=s.squad;
        const snapshot=squadSnapshot(s);
        const views=[],transfers=[];
        let waking=false;
        for(const seat of seats){
            const id=seat.id;
            if(id==='host'||seat.away)continue;
            let writer=this.writers.get(id);
            if(!writer){writer=new SquadWriter();this.writers.set(id,writer);waking=true;}
            const {reliable,motion}=writer.encode({...snapshot,viewerId:id});
            views.push({id,reliable,motion,wake:this.wakes.get(id)});
            transfers.push(motion);
        }
        s.squad.writeEffects(waking,events);
        s.squad.writeDevices(waking);
        // The objective display only changes at whole-second boundaries and
        // when a hull takes damage. Send it again on a new seat stream.
        const strip=s.ui.strip&&{...s.ui.strip,shield:Math.round(s.ui.strip.shield*100)/100,hull:Math.round(s.ui.strip.hull*100)/100};
        const inbound=squadInbound(s.runBattle,s.save.world.time-s.save.arenaRun.startedAt);
        const status={type:'objective',strip,inbound,countdown:Math.ceil(s.save.arenaRun.countdown)};
        const key=JSON.stringify(status);
        if(waking||key!==this.objective){this.objective=key;events.push(status);}
        if(beams.size){
            for(const beam of beams.values())events.push(beam);
            beams.clear();
        }
        squadReport(s,waking);
        this.emit({type:'squad-world',snapshot,views,events:events.splice(0)},transfers);
    }
    failure(error){
        this.close();
        this.emit({type:'failure',detail:String(error.stack??error)});
    }
    close(){this.closed=true;clearTimeout(this.timer);}
}
