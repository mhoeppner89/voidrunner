// Between sorties only. The room holds one ordinary Arena loadout per seat.
// Checkpoints contain no key for a live connection and never occupy the solo slot.
import {
    RUN_WAVES, DECISION_STAGES, DECISION_WAVES, WING_ORDERS, newArenaRun, runScore, changeRunHull,
    runHullOffers, runWingmanOffers, hireRunWingman, recoverRun, markDecision, runOffers,
    chooseRunReward, skipRunReward, fitRunItem, isPendingDecision, isPendingWingmanDecision,
} from '../arenaRun.js';
import { createPilotFitting } from './pilotFitting.js';
import { LOADOUT_KEYS, loadoutFor } from '../outfitting.js';
import { getEffectiveShipStats } from '../shipStats.js';
import { registerInventoryDefinitions } from '../equipmentInventory.js';
import { isFlyableHull } from '../shipPool.js';
import { refitPools } from '../combatResources.js';
import { SQUAD_RUN_KEY } from '../storageKeys.js';
import { matchPaint, validPaint } from './matchPaint.js';

export const SQUAD_MAX = 4;
export const SQUAD_READY_SECONDS = 60;
export const squadSizeAt = wave => wave===24 ? 3 : wave>=8 ? 2 : 1;
export const squadExtra = (wave,seats) => Math.max(0,seats-squadSizeAt(wave));
const nameOf = (name,slot) => (typeof name==='string' && name.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,24)) || 'Pilot '+(slot+1);

// The draw generates definitions for all candidates. Only transmit the actual
// offer and the pieces that the pilot kept, even after 25 stages.
export function squadLoadout(save) {
    const {player:p,arenaRun:r} = save;
    const records = {};
    const keep = id => { if (r.rewardRecords?.[id]) records[id]=r.rewardRecords[id]; };
    for(const id of r.offers)keep(id);
    for(const [id,count] of Object.entries(p.outfitting.locker))if(count>0)keep(id);
    const fit=p.outfitting.loadouts[p.shipId];
    for(const key of LOADOUT_KEYS)for(const id of fit[key])keep(id);
    const {turretRuntime,prevPosition,prevRotation,...player}=p;
    const {checkpoint,checkpointStats,checkpointWingmen,checkpointStoredRounds,...run}=r;
    return {player,arenaRun:{...run,rewardRecords:records},settings:{
        flightAssist:save.settings.flightAssist,targetTracking:save.settings.targetTracking
    },arena:{run:true,preview:true}};
}

export function registerSquadLoadout(loadout) {
    registerInventoryDefinitions({items:loadout?.arenaRun?.rewardRecords});
    return loadout;
}

function freshPilot(seed,hard,index,id,name,paint,wave) {
    const save=newArenaRun(hard,(seed+Math.imul(index,0x9e3779b9))>>>0);
    save.arena.preview=true;
    const r=save.arenaRun;
    Object.assign(r,{kills:0,levels:0,revives:0,knockouts:0});
    // A late recruit gets this tier's stock ship, then one real equipment
    // decision per earlier stage. No hidden roll or grant of legendary gear.
    if(wave>0){
        const tier=wave<4?0:wave<16?4:16;
        const ship=tier===0?'wayfarer':tier===4?'talon':'blade';
        Object.assign(save.player,createPilotFitting(ship).player);
        r.openingPicks=2;
        Object.assign(r,{wave,cleared:wave,extraPicks:DECISION_WAVES.filter(w=>w<wave).length});
        for(const w of DECISION_WAVES)if(w<wave)r.decisions[w]=true;
        prepareChoices(save);
    }
    const seat={id,name:nameOf(name,index),paint:validPaint(paint)?paint:0,index,save,ready:false,away:false};
    paintShip(seat);
    return seat;
}
function paintShip(seat) {
    const p=seat.save.player;
    p.shipPaints={[p.shipId]:matchPaint(seat.paint)};
}
function prepareChoices(save) {
    const r=save.arenaRun;
    r.phase='prepare';
    r.hullChosen=!isPendingDecision(save);
    r.selectedReward=null;
    r.rewardChosen=!!r.rewardForfeited;
    r.hullOffers=r.hullChosen?[]:runHullOffers(save);
    r.wingmanOffers=r.hullChosen?[]:runWingmanOffers(save);
    r.offers=r.hullChosen&&!r.rewardChosen?runOffers(save):[];
}
function canReady(save) {
    return save.arenaRun.rewardChosen && !isPendingDecision(save) && loadoutFor(save.player).guns.some(Boolean);
}
function pick(seat,action,value,key,index) {
    const {save}=seat, p=save.player, r=save.arenaRun;
    const stats=getEffectiveShipStats(p);
    switch(action){
    case 'hull':
        if(!changeRunHull(save,value))return false;
        paintShip(seat);
        break;
    case 'reward':
        if(r.rewardChosen||!r.offers.includes(value))return false;
        r.selectedReward=value;
        return true;
    case 'accept':
    case 'equip':
        if(!chooseRunReward(save,r.selectedReward))return false;
        if(r.rewardChosen&&r.extraPicks>0){
            r.extraPicks--;r.rewardChosen=false;r.offers=runOffers(save);
        }
        break;
    case 'skip':
        if(!skipRunReward(save))return false;
        r.extraPicks=0;
        break;
    case 'fit':
        if(!fitRunItem(save,key,Number(index),value))return false;
        break;
    case 'group': {
        if(!r.rewardChosen)return false;
        const groups=p.outfitting.loadouts[p.shipId].fireGroups.assignments;
        if(!Object.hasOwn(groups,value))return false;
        groups[value]=groups[value]==='A'?'B':'A';
        break;
    }
    default:return false;
    }
    refitPools(p,stats,getEffectiveShipStats(p));
    return true;
}

export class SquadRun {
    constructor({seed,hard=false,name,paint,checkpoint}) {
        this.seed=seed>>>0;
        this.hard=hard;
        this.serial=0;
        this.wave=0;
        this.phase='lobby';
        this.pilots=[];
        if(checkpoint){
            this.seed=checkpoint.seed;
            this.hard=checkpoint.hard;
            this.wave=checkpoint.wave;
            this.serial=checkpoint.serial;
            const lineup=checkpoint.roster.slice().sort((a,b)=>Number(b.index===checkpoint.mine)-Number(a.index===checkpoint.mine));
            for(const data of lineup){
                const own=data.index===checkpoint.mine;
                const loadout=registerSquadLoadout(structuredClone(data.save));
                this.pilots.push({...data,id:own?'host':'reserve-'+data.index,
                    name:own&&name?.trim()?nameOf(name,0):data.name,save:loadout,ready:false,away:!own});
            }
            this.syncWing();
        }else this.join('host',name,paint);
    }
    pilot(id){return this.pilots.find(p=>p.id===id);}
    get lead(){return this.pilots[0]?.save;}
    join(id,name,paint,claim,returningId){
        if(this.phase!=='lobby'||this.pilot(id))return false;
        // Room admission is still required. A seat number identifies the
        // returning pilot's fit only within this exact saved run.
        // A live seat can straddle the end of a fight. Its pilot missed
        // the checkpoint broadcast, so prefer the host's confirmed slot.
        const old=(returningId&&this.pilots.find(p=>p.away&&p.id===returningId))||
            (claim?.seed===this.seed&&this.pilots.find(p=>p.away&&p.index===claim.index));
        if(old){
            Object.assign(old,{id,away:false,ready:false,name:nameOf(name,old.index)});
        }else{
            // Fill genuinely empty seats before replacing an autopilot.
            // A saved squad can reconnect in any order, even after a new
            // pilot joins the ready room before an original member.
            const full=this.pilots.length>=SQUAD_MAX;
            const next=full?this.pilots.findIndex(p=>p.away):-1;
            if(full&&next<0)return false;
            const newcomer=freshPilot(this.seed,this.hard,this.serial++,id,name,paint,this.wave);
            newcomer.save.arenaRun.elapsed=this.lead?.arenaRun.elapsed??0;
            if(next<0)this.pilots.push(newcomer);else this.pilots[next]=newcomer;
        }
        this.syncWing();
        return true;
    }
    disconnect(id){
        const pilot=this.pilot(id);
        if(!pilot||id==='host')return;
        if(this.phase==='lobby'&&this.wave===0)this.pilots.splice(this.pilots.indexOf(pilot),1);
        else {pilot.away=true;pilot.ready=false;}
        if(this.phase==='lobby')this.syncWing();
    }
    syncWing(){
        const lead=this.lead.arenaRun;
        const count=this.pilots.length;
        const stage=DECISION_STAGES[this.wave];
        const remaining=Math.max(0,squadSizeAt(this.wave)-count);
        if(count>1)lead.wingmen=lead.wingmen.filter(Boolean).slice(0,remaining);
        for(const pilot of this.pilots){
            const save=pilot.save, r=save.arenaRun;
            r.squadSize=Math.max(r.squadSize??0,count);
            if(r!==lead)r.wingmen=structuredClone(lead.wingmen);
            if(!isPendingWingmanDecision(save))continue;
            if(remaining>0 && lead.wingmanOffers.length){
                r.wingmanOffers=lead.wingmanOffers;
                continue;
            }
            markDecision(save);
            if(stage.type==='wingman-hire'&&!r.rewardForfeited)r.extraPicks=(r.extraPicks??0)+1;
            r.wingmanOffers=[];
            r.offers=r.rewardForfeited?[]:runOffers(save);
        }
        if(this.pilots.filter(p=>!p.away).length<2)this.deadline=undefined;
    }
    command(id,action,args={},now=Date.now()){
        const pilot=this.pilot(id);
        if(!pilot||pilot.away||this.phase!=='lobby'||!args||typeof args!=='object'||Array.isArray(args))return false;
        const {save}=pilot, r=save.arenaRun;
        if(action==='squad-ready'){
            if(!canReady(save))return false;
            pilot.ready=!pilot.ready;
        }else if(pilot.ready)return false;
        else if(action==='paint'){
            if(!validPaint(args.paint))return false;
            pilot.paint=args.paint;paintShip(pilot);
        }else if(action==='squad-run'){
            const {action:verb,value,key,index}=args;
            if(value!=null&&(typeof value!=='string'||value.length>180))return false;
            if(index!=null&&!/^\d{1,2}$/.test(typeof index==='number'||typeof index==='string'?index:''))return false;
            if(verb==='wingman'){
                if(id!=='host'||!hireRunWingman(save,value))return false;
                r.wingmen=r.wingmen.filter(Boolean);
                for(const other of this.pilots.slice(1)){
                    const rr=other.save.arenaRun;
                    if(!isPendingWingmanDecision(other.save))continue;
                    markDecision(other.save);
                    rr.wingmanOffers=[];
                    rr.offers=rr.rewardForfeited?[]:runOffers(other.save);
                }
                this.syncWing();
            }else if(verb==='order'){
                if(id!=='host'||!WING_ORDERS.includes(value)||!r.wingmen[index])return false;
                r.wingmen[index].order=value;
                this.syncWing();
            }else if(!pick(pilot,verb,value,key,index))return false;
        }else return false;
        this.updateDeadline(now);
        return true;
    }
    updateDeadline(now){
        const humans=this.pilots.filter(p=>!p.away);
        if(humans.length>=2&&humans.some(p=>p.ready)&&humans.some(p=>!p.ready))
            this.deadline??=now+1000*SQUAD_READY_SECONDS;
        else this.deadline=undefined;
    }
    get canStart(){
        const humans=this.pilots.filter(p=>!p.away);
        return humans.length>=2 && humans.every(p=>p.ready&&canReady(p.save));
    }
    timeout(now){
        if(this.deadline===undefined||now<this.deadline)return false;
        this.deadline=undefined;
        for(const p of this.pilots)if(!p.ready)this.defaultLoadout(p);
        return this.canStart;
    }
    defaultLoadout(pilot){
        const {save}=pilot,r=save.arenaRun;
        if(isPendingWingmanDecision(save)&&pilot.id==='host')this.command('host','squad-run',{action:'wingman',value:r.wingmanOffers[0]?.id});
        if(isPendingDecision(save)){
            if(!r.wave)pick(pilot,'hull',r.hullOffers[0]);
            else markDecision(save);
        }
        if(!loadoutFor(save.player).guns.some(Boolean)){
            r.selectedReward=r.offers[0];pick(pilot,'accept');
        }
        r.extraPicks=0;r.rewardChosen=true;r.selectedReward=null;
        pilot.ready=true;
    }
    launch(){
        if(!this.canStart||this.phase!=='lobby')return;
        for(const p of this.pilots)if(p.away)this.defaultLoadout(p);
        this.deadline=undefined;
        this.phase='playing';
        return this.roster();
    }
    // Merge only the individual damage, ammo and resource state at the
    // boundary. No transient ship graph escapes the simulation worker.
    finish(result){
        if(this.phase!=='playing'||result.wave!==this.wave)return;
        const won=result.cleared&&this.wave===RUN_WAVES.length-1;
        this.phase=!result.cleared||won?'ended':'lobby';
        if(result.cleared&&!won)this.wave++;
        for(const pilot of this.pilots){
            const s=pilot.save, r=s.arenaRun,p=s.player;
            const report=result.pilots.find(x=>x.id===pilot.id);
            Object.assign(p,report.resources);
            Object.assign(r,report.stats);
            r.elapsed+=result.elapsed;
            r.levels++;
            r.cleared=result.wave+Number(result.cleared);
            r.extraPicks=0;
            if(result.wingmen)r.wingmen=structuredClone(result.wingmen);
            pilot.ready=false;
            if(this.phase==='ended')r.phase=won?'won':'lost';
            else {
                recoverRun(s);r.wave=this.wave;
                if(r.wave===RUN_WAVES.length-1){
                    p.hull=getEffectiveShipStats(p).hull;
                    recoverRun(s,true);
                    for(const w of r.wingmen)w.hullFraction=1;
                }
                r.rewardForfeited=result.forfeited;
                prepareChoices(s);
            }
        }
        this.syncWing();
    }
    roster(){
        return this.pilots.map(({index,id,name,paint,away,save})=>({index,id,name,paint,away,save:squadLoadout(save)}));
    }
    state(round,now=Date.now()){
        const players=this.pilots.map(({id,name,paint,ready,away,save})=>{
            const {player:p,arenaRun:r}=save,stats=getEffectiveShipStats(p);
            return {id,name,paint,starterShipId:p.shipId,shipId:p.shipId,starterReady:ready,connected:true,away,
                alive:true,team:'blue',score:runScore(r),kills:r.kills,dealt:r.dealt,levels:r.levels,
                revives:r.revives,knockouts:r.knockouts,shield:p.shield,hull:p.hull,maxShield:stats.shield,maxHull:stats.hull};
        });
        return {settings:{mode:'squad',siteId:RUN_WAVES[this.wave].site,hard:this.hard},players,seed:this.seed,
            phase:this.phase,round,wave:this.wave,cleared:this.lead.arenaRun.cleared,won:this.lead.arenaRun.phase==='won',
            seconds:this.deadline==null?null:Math.max(0,Math.ceil((this.deadline-now)/1000)),canStart:this.canStart};
    }
    checkpoint(){
        return {version:1,wave:this.wave,seed:this.seed,serial:this.serial,hard:this.hard,roster:this.roster()};
    }
}

// The latest run keeps the original v1 shape. Two other crews fit in
// the same atomic write without nesting or forwarding prior saves.
const SAVED_RUNS=3;
function validRun(data){
    return data?.version===1&&Number.isInteger(data.wave)&&RUN_WAVES[data.wave]&&Number.isInteger(data.seed)&&
        Array.isArray(data.roster)&&data.roster.length>=2&&data.roster.length<=SQUAD_MAX&&
        data.roster.some(p=>p.index===data.mine)&&data.roster.every(p=>p.save?.arenaRun?.wave===data.wave&&
            p.save.arenaRun.phase==='prepare'&&isFlyableHull(p.save.player.shipId)&&p.save.player.outfitting?.loadouts?.[p.save.player.shipId]);
}
export function readSquadCheckpoints(storage){
    try{
        storage??=globalThis.localStorage;
        const latest=JSON.parse(storage.getItem(SQUAD_RUN_KEY));
        if(!latest)return [];
        const {earlier,...current}=latest;
        return [current,...(Array.isArray(earlier)?earlier.slice(0,SAVED_RUNS-1):[])].filter(validRun);
    }catch{return [];}
}
export function readSquadCheckpoint(storage,seed){
    return readSquadCheckpoints(storage).find(c=>seed==null||c.seed===seed);
}
export function saveSquadCheckpoint(checkpoint,id,storage,endedSeed){
    try{
        storage??=globalThis.localStorage;
        const saves=readSquadCheckpoints(storage);
        const seed=checkpoint?.seed??endedSeed??saves[0]?.seed;
        const keep=saves.filter(c=>c.seed!==seed);
        if(checkpoint){
            const mine=checkpoint.roster.find(p=>p.id===id);
            if(!mine)return false;
            const {earlier,...run}=checkpoint;
            keep.unshift({...run,mine:mine.index});
        }else if(keep.length===saves.length)return true;
        if(!keep.length)storage.removeItem(SQUAD_RUN_KEY);
        else storage.setItem(SQUAD_RUN_KEY,JSON.stringify({...keep[0],earlier:keep.slice(1,SAVED_RUNS)}));
        return true;
    }catch{return false;}
}
