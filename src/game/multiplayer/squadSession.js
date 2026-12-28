// Authoritative co-op wave. This is a real Arena session with no browser,
// save slot or RAF. All pilots, NPCs and projectiles share its fixed steps.
import { drift, rescueBlocked } from './squadDrift.js';
import { advanceSquadField, fieldSounds } from './squadEnvironment.js';
import { squadEffectHooks } from './squadEffects.js';
import { squadDeviceHooks } from './squadDevices.js';
import { npcShipScaleForVariant } from '../render.js';
import { GameSession } from '../game.js';
import { aimAssistMode } from '../save.js';
import { squadHit } from './squadFeedback.js';
import { newArenaRun, RUN_WAVES } from '../arenaRun.js';
import { coverFighter, MINING_ESCORT } from './squadForces.js';
import { wingmanFitFor } from '../shipPool.js';
import { getEffectiveShipStats } from '../shipStats.js';
import { registerSquadLoadout, squadExtra } from './squadRun.js';
import { acceptPilotInput, clearPilotInput, createPilotInput, takePilotActions } from './pilotInput.js';
import * as squadPilot from './squadPilot.js';

const STEP=1/60;
const noop=()=>{};
const methods=names=>Object.fromEntries(names.split(' ').map(key=>[key,noop]));
const copyPosition=v=>v?.isVector3?v.toArray():[v[0],v[1],v[2]];
const take=(from,keys)=>Object.fromEntries(keys.filter(k=>from[k]!==undefined).map(k=>[k,from[k]]));
const resources='hull shield energy launcherMagazines activeLauncherMountId missiles ammo droneFleet'.split(' ');
const stats='kills knockouts revives dealt dealtWorth missiles damage'.split(' ');
const distanceSq=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;

export function scaleSquadBattle(battle,wave,count) {
    const extra=squadExtra(wave,count);
    if(!extra)return;
    battle.extra=extra;
    battle.limit+=extra;
    if(extra>=2&&wave>=20)battle.aceLimit++;
    const fallback=coverFighter(battle.groups.flatMap(g=>g.enemies),MINING_ESCORT);
    for(const group of battle.groups){
        const copy=coverFighter(group.enemies,fallback);
        for(let i=0;i<extra;i++)group.enemies.push({...copy});
        if(group.limit!=null)group.limit+=extra;
    }
}

function createSeat(row,seed){
    const small=registerSquadLoadout(row.save);
    const save=newArenaRun(small.arenaRun.hard,seed);
    Object.assign(save.settings,small.settings);
    Object.assign(save,{arena:{run:true,preview:true},player:small.player,arenaRun:small.arenaRun});
    return {...row,save,input:createPilotInput(),waveMissiles:save.player.missiles??0,
        stats:getEffectiveShipStats(save.player),downs:0,rescue:0,hitTick:-1,lastCall:-Infinity};
}

export class SquadSession extends GameSession {
    constructor({roster,seed,pilotApi=squadPilot}){
        const seats=structuredClone(roster).map(row=>createSeat(row,seed));
        const lead=seats[0];
        const events=[],beams=new Map();
        const ui={...methods('attachSave setTouchSteering setTouchScale showToast setWingTactics hideDock hideTitle showHud hideArena hidePause showObjectiveBanner setTutorialHint setWarning pushSensor'),
            root:{querySelector:noop,querySelectorAll:()=>[]},
            pushEvent:(body,tone,ms,title)=>{if(title)events.push({type:'notice',body,tone,ms,title,...(title.key?{}:{to:lead.id})});},
            showPilotLine:(name,body,side,ms,story,faction,portrait,identity,speaker,chatter,voice)=>
                events.push({type:'radio',name,body,side,ms,faction,portrait,speaker,voice}),
            showObjectiveBanner:banner=>events.push({type:'banner',banner}),
            setObjectiveStrip:strip=>{ui.strip=strip;},
            setRunInbound:label=>{ui.inbound=label;}
        };
        const audio=methods('setVolumes setStationMode play playAtDirection playCockpit setCombat setArena freshFight');
        const squad={events,beams,seats,pilotApi,byId:new Map(seats.map(p=>[p.id,p])),byShip:new Map(),
            elapsed:lead.save.arenaRun.elapsed,voice:methods('stop cancel clear play dispose pilot prepareRadio'),
            input:methods('configureTilt configureGamepad setGamepadBlocked disableTilt'),haptics:methods('pulse')};
        super(lead.save,ui,noop,lead.save.arena,undefined,audio,false,s=>{s.squad=squad;});
        this.tick=0;
        lead.ship=this.save.player;
        squad.byShip.set('player',lead);
        this.startRunWave();
        if(!this.runBattle)throw Error('Squadron launch requires a prepared fit and all decisions.');
        scaleSquadBattle(this.runBattle,this.save.arenaRun.wave,seats.length);
    }
    *buildFlightRuntime(){
        const {events,beams}=this.squad;
        this.renderer={...methods('setCockpitVisible syncPickups syncProjectiles setSystem setActiveInstance clearTransientEffects clearShipWrecks clearPickups syncShips setTarget spawnMuzzleFlash spawnRockImpact setUtilityBeam'),
            updateWorld:dt=>advanceSquadField(this,dt),
            ...squadEffectHooks(this,npcShipScaleForVariant),
            ...squadDeviceHooks(this),
            stationColliders:new Map(),
            // Merge sustained beams per gun and snapshot. Do not retain live
            // vector references: firing reuses the same scratch coordinates.
            showCombatBeam:(key,a,b,tint,player,life,width)=>{
                const cut=key.indexOf(':');
                const owner=cut<0?undefined:this.squad.byShip.get(key.slice(0,cut));
                // A muzzle key can contain an extra ship-id prefix on guests.
                if(owner)key=owner.id+':'+key.slice(key.lastIndexOf(':')+1);
                beams.set(key,{type:'beam',key,a:copyPosition(a),b:copyPosition(b),tint,life,width});
            },
            spawnImpact:(pos,tint,heavy)=>{if(heavy)events.push({type:'impact',point:copyPosition(pos),tint});},
            spawnExplosion:(pos,large,scale,velocity,options)=>{events.push({type:'blast',point:copyPosition(pos),large:Boolean(large),scale,velocity:velocity&&copyPosition(velocity),options});},
            spawnFlakBurst:(pos,sound,fieldTime)=>events.push({type:'flak',point:copyPosition(pos),sound,fieldTime}),
            spawnHyperdriveStreak:(pos,velocity)=>events.push({type:'jump',point:copyPosition(pos),velocity:copyPosition(velocity)})
        };
    }
    updateActiveInstance(force){
        // A pilot can stay in the field while the lead flies or drifts out.
        if(!this.squad?.fixedField)super.updateActiveInstance(force);
    }
    playWorldSound(sound,intensity,x,y,z,rate){
        if(fieldSounds.has(sound))this.squad.events.push({type:'field-sound',sound,intensity,point:[x,y,z],tick:this.tick});
        else super.playWorldSound(sound,intensity,x,y,z,rate);
    }
    runRadio(line,title,detail,to){
        this.squad.events.push({type:'range',line,title,detail,to});
    }
    pilotNotice(body,tone,ms,title,to=this.pilotId(this.guestShipId??'player'),sound){
        this.squad.events.push({type:'notice',body,tone,ms,title:{key:title},to,sound});
    }
    pilotStatus(key,params,ms=2400,title){
        const now=this.save.world.time;
        const to=this.pilotId(this.guestShipId??'player');
        const seat=this.squad.byId.get(to);
        const message=JSON.stringify([key,params]);
        if(seat.lastStatus===message&&now<seat.statusUntil)return;
        seat.lastStatus=message;
        seat.statusUntil=now+ms/1000;
        this.squad.events.push({type:'notice',to,body:{key,params},ms,title:{key:title},monitor:true});
    }
    // A ship can knock several pilots in the same step. Keep separate
    // cooldowns for each cockpit, including a guest touching the host.
    shipContactNotice(id,other,damage,clipped){
        const seat=this.squad.byShip.get(id);
        if(!seat)return;
        const now=this.save.world.time;
        const name=other===this.save.player?this.squad.seats[0].name:other.variant==='concord-frigate'?{key:'Arena frigate'}:other.name;
        if(damage>0&&now>=(seat.collisionAt??0)){
            seat.collisionAt=now+1.4;
            this.pilotNotice({key:'Collision: {label}',params:{label:name}},'danger',5600,'Collision',seat.id);
        }
        if(clipped>.5&&now>=(seat.clippedAt??0)){
            seat.clippedAt=now+2.5;
            this.pilotNotice({key:'{name} clipped you.',params:{name}},'warning',3600,'Collision',seat.id);
        }
    }
    setupRun(){
        const wave=RUN_WAVES[this.save.arenaRun.wave];
        this.setupArena({run:true,preparing:true,site:wave.site,scenario:'free-flight'},false);
    }
    updateAssetWarmup(){}
    preloadRunWaveModels(){}
    spawnRunWingmen(){
        let index=0;
        for(const seat of this.squad.seats.slice(1)){
            const hullId=seat.save.player.shipId;
            seat.wingSlot=index;
            const ship=this.spawnRunWingman({id:seat.id,name:seat.name,hullId,fit:wingmanFitFor(hullId),order:'aggressive'},index++);
            ship.squadId=seat.id;
            seat.ship=ship;
            this.squad.byShip.set(ship.id,seat);
            seat.pilot=this.squad.pilotApi.createSquadPilot(this,ship,seat.save);
        }
        for(const wing of this.save.arenaRun.wingmen)if(wing.alive!==false)this.spawnRunWingman(wing,index++);
    }
    spawnRunShip(spec,index,entry){
        const ship=super.spawnRunShip(spec,index,entry);
        if(!ship?.arenaRunEnemy)return ship;
        const extra=this.runBattle.extra;
        if(ship.capitalClass&&extra){
            const factor=ship.squadArmour=1+extra*.5;
            for(const key of ['maxHull','hull','maxShield','shield'])ship[key]*=factor;
            if(ship.capitalMountHull)for(let i=0;i<ship.capitalMountHull.length;i++)ship.capitalMountHull[i]*=factor;
        }
        // Spread the arrival briefing between live pilots. After arrival the
        // regular visibility, pursuit, escort and threat rules take over.
        if(!spec.screenWing&&!spec.attackObjective){
            const active=this.squad.seats.filter(s=>!s.ship.poweredDown);
            if(active.length)ship.targetId=active[index%active.length].ship.id??'player';
        }
        return ship;
    }
    // Each cockpit announces its own locks from the authoritative roster.
    warnPlayerLock(){}
    pilotId(id){return this.squad.byShip.get(id)?.id??id;}
    shipId(id){return id==='host'?'player':this.squad.byId.get(id)?.ship.id??id;}
    presence(id,away,canRejoin=true){
        const seat=this.squad.byId.get(id);
        if(!seat||id==='host')return;
        if(!canRejoin)seat.returnBy=undefined;
        if(seat.away===away)return;
        // Only a human leaving a live seat gets a grace period. A hired
        // escort or an empty seat from the lobby can never delay a wipe.
        seat.returnBy=away&&canRejoin?this.tick+Math.round(60/STEP):undefined;
        seat.away=away;
        seat.input=createPilotInput();
        if(away){
            seat.ship.arenaRunWingmanOrder='aggressive';
            seat.ship.holdFire=seat.ship.pursuitHoldFire=!!seat.ship.poweredDown;
            seat.ship.targetId=undefined;
        }
    }
    inputPacket(id,packet,delay=0){
        const seat=this.squad.byId.get(id);
        if(!seat||seat.away||seat.ship.poweredDown||!acceptPilotInput(seat.input,packet,this.tick))return;
        const edges=seat.input.edges;
        if(edges.targetId!=null)edges.targetId=this.shipId(edges.targetId);
        for(const key of ['subTarget','device','proximity','wingOrder'])if(packet[key]===true)edges[key]=true;
        seat.delay=Math.min(.15,Math.max(0,Number(delay)||0));
        if((packet.call==='mark'||packet.call==='form')&&this.tick-seat.lastCall>=540){
            const target=packet.call==='mark'&&this.ships.find(s=>s.id===(edges.targetId??seat.ship.targetId??seat.ship.currentTargetId)&&s.arenaRunEnemy&&s.hull>0);
            // Share the caller's confirmed lock. Never let a peer nominate an
            // arbitrary socket or steal another pilot's current fire solution.
            const focus=(seat.pilot?.flight??this).capitalSubtarget;
            const part=target&&focus?.id===target.id&&target.capitalMountHull?.[focus.index]>0?focus.index:undefined;
            seat.lastCall=this.tick;
            this.squad.events.push({type:'call',id,name:seat.name,target:target?.id,part});
        }
    }
    step(){
        if(this.result)return;
        this.tick++;
        for(const s of this.squad.seats){
            if(s.away||s.ship.poweredDown)continue;
            s.actions=takePilotActions(s.input,this.tick);
        }
        const lead=this.squad.seats[0];
        const a={...lead.actions};
        if(!lead.ship.poweredDown&&this.save.arenaRun.countdown<=0){
            if(a.targetId===null)this.save.player.currentTargetId=undefined;
            else if(a.targetId&&this.ships.some(s=>s.id===a.targetId&&s.hull>0))this.selectTarget('ship',a.targetId);
            else if(a.targetId&&this.targetableRepairDrone(a.targetId))this.selectTarget('drone',a.targetId);
            this.save.settings.flightAssist=a.flightAssist;
            this.save.settings.aimAssist=aimAssistMode(a.aimAssist);
            const target=this.save.player.currentTargetId;
            this.precisionAim.projectileTarget=a.aimAssist==='enhanced'&&this.ships.some(s=>s.id===target&&s.hostile&&s.hull>0)?target:undefined;
            a.capitalSubtarget=a.subTarget;
            a.dropCharge=a.proximity;
            this.handleActions(a);
        }
        this.updateSimulation(STEP,lead.ship.poweredDown?{}:a);
        this.updateRescues();
    }
    stepSquadShip(ship,dt){
        const seat=this.squad.byId.get(ship.squadId);
        if(ship.poweredDown){drift(this,ship,dt);return true;}
        // A remote seat isn't on the hired wing roster. Re-evaluate its
        // escort orders here, or the AI will only coast until reconnect.
        if(seat.away){this.applyWingmanOrder(ship,seat.wingSlot);return false;}
        this.squad.pilotApi.stepSquadPilot(this,seat.pilot,{...seat.actions,lagSeconds:seat.delay??0},dt);
        return true;
    }
    updatePlayer(dt,a){
        if(!this.save.player.poweredDown)return super.updatePlayer(dt,a);
        this.afterburning=false;
        drift(this,this.save.player,dt);
    }
    updatePlayerWeapons(dt,a){if(!this.save.player.poweredDown)super.updatePlayerWeapons(dt,a);}
    updateRegeneration(dt){if(!this.save.player.poweredDown)super.updateRegeneration(dt);}
    damagePlayer(...args){
        const p=this.save.player, before=p.hull, shield=p.shield, disruption=p.disruptedUntil;
        if(p.poweredDown)return;
        super.damagePlayer(...args);
        squadHit(this,p,before,shield,args[6],args[3],args[4],p.disruptedUntil!==disruption);
        if(p.hull<before)this.squad.seats[0].hitTick=this.tick;
    }
    damageShip(ship,amount,attackerId,...args){
        if(ship.squadId&&ship.poweredDown)return;
        const before=ship.hull, shield=ship.shield, disruption=ship.disruptedUntil;
        super.damageShip(ship,amount,attackerId,...args);
        squadHit(this,ship,before,shield,attackerId,args[1],args[0],ship.disruptedUntil!==disruption);
        if(ship.squadId){
            const seat=this.squad.byId.get(ship.squadId);
            if(ship.hull<before)seat.hitTick=this.tick;
            seat.save.arenaRun.damage+=Math.max(0,before-ship.hull+shield-ship.shield);
        }
        const attacker=this.squad.byShip.get(attackerId);
        // Solo scoring already credits the lead. Give crew the same per-hull
        // accounting, capped at actual damage so overkill is never profitable.
        if(attacker?.pilot&&ship.arenaRunEnemy&&!ship.arenaHunter&&before>0){
            const dealt=Math.max(0,before-Math.max(0,ship.hull)+shield-ship.shield);
            attacker.save.arenaRun.dealt+=dealt;
            attacker.save.arenaRun.dealtWorth+=dealt/Math.max(1,attacker.stats.shield+attacker.stats.hull);
        }
    }
    destroyShip(ship,attackerId,...args){
        if(ship.arenaRunEnemy&&!ship.arenaHunter&&!ship.squadCredited&&this.squad.byShip.has(attackerId)){
            ship.squadCredited=true;
            this.squad.byShip.get(attackerId).save.arenaRun.kills++;
        }
        return super.destroyShip(ship,attackerId,...args);
    }
    powerDownRunWingman(ship){
        if(ship.squadId)return this.knockOut(ship.squadId);
        return super.powerDownRunWingman(ship);
    }
    knockOut(id){
        const seat=this.squad.byId.get(id), ship=seat.ship;
        if(ship.poweredDown)return false;
        Object.assign(ship,{hull:1,energy:0,shield:0,throttle:0,poweredDown:true,dark:true,burning:false,
            holdFire:true,pursuitHoldFire:true,targetId:undefined,currentTargetId:undefined,burn:undefined});
        const controls=seat.pilot?.flight??this;
        controls.afterburning=false;
        controls.capitalSubtarget=undefined;
        controls.rackLocks?.clear();
        controls.rackProgress=ship.rackProgress=0;
        ship.targetPart=undefined;
        ship.wingmanTargetId=undefined;
        clearPilotInput(seat.input);
        seat.actions={};
        seat.downs++;
        seat.save.arenaRun.knockouts++;
        seat.recoverable=!this.save.arenaRun.hard&&seat.downs===1;
        seat.rescue=0;
        this.squad.events.push({type:'mayday',id,name:seat.name,recoverable:seat.recoverable});
        for(const enemy of this.ships)if(enemy.arenaRunEnemy&&enemy.targetId===this.shipId(id))enemy.targetId=this.arenaThreatTarget(enemy);
        return true;
    }
    updateRescues(){
        const seats=this.squad.seats;
        if(this.result)return;
        let human=false,remaining=0;
        for(const seat of seats){
            if(seat.ship.poweredDown)continue;
            if(!seat.away){human=true;break;}
            if(seat.returnBy>this.tick)remaining=Math.max(remaining,seat.returnBy-this.tick);
        }
        if(!human&&!remaining)return this.finishSquad(false);
        const seconds=human?0:Math.ceil(remaining*STEP);
        if(seconds!==(this.squad.waiting??0)){
            this.squad.waiting=seconds;
            this.squad.events.push({type:'grace',seconds});
        }
        for(const down of seats){
            if(!down.ship.poweredDown||!down.recoverable)continue;
            let closest=150**2, rescuer;
            for(const other of seats){
                if(other.away||other.ship.poweredDown||other.hitTick===this.tick)continue;
                const d=distanceSq(other.ship.position,down.ship.position);
                if(d>150**2||Math.hypot(...other.ship.velocity)>=80||rescueBlocked(this,other.ship.position,down.ship.position))continue;
                // Keep a valid link when another pilot passes closer. Only
                // start a new four-second timer after the first link breaks.
                if(other===down.rescuer){rescuer=other;break;}
                if(d<=closest){closest=d;rescuer=other;}
            }
            if(down.rescuer!==rescuer)down.rescue=0;
            down.rescuer=rescuer;
            if(!rescuer)continue;
            if(++down.rescue<240)continue;
            const ship=down.ship;
            Object.assign(ship,{hull:Math.ceil(.3*down.stats.hull),shield:0,shieldDelay:3,poweredDown:false,
                dark:false,holdFire:false,pursuitHoldFire:false});
            if(down.id==='host')this.playerShieldDelay=3;
            down.rescuer=undefined;down.rescue=0;
            rescuer.save.arenaRun.revives++;
            this.squad.events.push({type:'revived',name:down.name,id:down.id,by:rescuer.id});
        }
    }
    finishSquad(cleared){
        if(this.result)return;
        this.recordRunWingmanHulls();
        const r=this.save.arenaRun;
        this.result={wave:r.wave,elapsed:r.elapsed-this.squad.elapsed,cleared,forfeited:this.runBattle.outcome==='failed',
            wingmen:r.wingmen,pilots:this.squad.seats.map(s=>{
                if(s.pilot)this.squad.pilotApi.syncSquadPilot(s.pilot);
                const {player,arenaRun}=s.save;
                arenaRun.missiles+=Math.max(0,s.waveMissiles-(player.missiles??0));
                return {id:s.id,resources:take(player,resources),stats:take(arenaRun,stats)};
            })};
    }
}
