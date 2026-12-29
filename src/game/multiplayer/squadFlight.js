// Co-op shares the proven multiplayer input and interpolation paths. The
// guest only presents the Arena. AI, scoring and impacts run once on the host.
import { Quaternion, Vector3 } from 'three';
import { syncSquadWarnings, objectiveText, inboundPosition } from './squadWarnings.js';
import { MatchFlight } from './matchFlight.js';
import { squadOpponents } from './squadForces.js';
import { expandSquadFeedback } from './squadFeedback.js';
import { SquadEnvironment } from './squadEnvironment.js';
import { SquadEffects } from './squadEffects.js';
import { SquadDevices } from './squadDevices.js';
import { SquadPrediction } from './squadPrediction.js';
import { RUN_WAVES } from '../arenaRun.js';
import { ARENA_COUNTDOWN_SECONDS } from '../jumpArrival.js';
import { MATCH_STEP } from './matchTiming.js';
import { arenaSite } from '../arenaSites.js';
import { arenaCue } from '../scoreScenes.js';
import { SHIPS } from '../data.js';
import { capitalHull } from '../capitalHulls.js';
import { t, getLanguage } from '../i18n.js';
import { SQUAD_RADIO } from '../squadRadio.js';
import { voiceFor } from '../shipVoices.js';
import { mountedGunEntries, WEAPONS } from '../weapons.js';
import { SHIP_MOUNT_ANCHORS } from '../shipMounts.js';
import { HULL_HARDPOINTS } from '../outfitting.js';

const start=new Vector3(),end=new Vector3(),muzzle=new Vector3(),attitude=new Quaternion();
const radarTypes=new Set(['friendly','hostile','unknown','unresolved','formation','echo','intercept','mine','armed-mine','missile']);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

export class SquadFlight extends MatchFlight {
    squad=true;
    environment=new SquadEnvironment();
    effects=new SquadEffects();
    devices=new SquadDevices();
    warmupActors(){
        const actors=super.warmupActors(),wave=RUN_WAVES[this.controller.state.wave];
        const seen=new Set();
        const foes=squadOpponents(wave,this.controller.state.wave,this.controller.state.players.length);
        for(const spec of [...foes,...(wave.allies?.flat()??[]),wave.launch?.fighter,wave.objective?.transport,...this.controller.shop.arenaRun.wingmen]){
            if(!spec?.hullId)continue;
            const variant=SHIPS[spec.hullId]?.variant??spec.hullId;
            const faction=spec.faction??(spec.ally||spec.fit?'independents':'pirates');
            const key=variant+'|'+faction;
            if(seen.has(key))continue;
            seen.add(key);
            actors.push({id:'squad-'+key,hullId:spec.hullId,variant,faction,hostile:!spec.ally,role:spec.role??'pirate',
                position:[0,0,0],rotation:[0,0,0,1],velocity:[0,0,0],turretKinds:[]});
        }
        return actors;
    }
    attach(session){
        super.attach(session);
        this.wave=RUN_WAVES[this.controller.state.wave];
        this.audioFlight.combatCue=arenaCue(this.controller.state.wave);
        this.turn=new SquadPrediction();
        this.fittingLife=1;
        this.guns=mountedGunEntries(session.save.player);
        this.nextCue=0;
        session.ui.squadCalls=session.input.squadCalls=true;
        const screen=session.ui.targetScreen;
        this.previousTargetLabel=screen?.getAttribute('aria-label');
        screen?.setAttribute('aria-label',t('Tap to cycle targets, hold to call your squad'));
    }
    dispose(){
        const ui=this.session?.ui;
        if(this.session){
            this.session.input.cancelTargetHold?.();
            ui.squadCalls=this.session.input.squadCalls=false;
            if(this.previousTargetLabel)ui.targetScreen?.setAttribute('aria-label',this.previousTargetLabel);
        }
        ui?.root?.classList.remove('squad-drifting');
        ui?.setObjectiveStrip(null);
        ui?.hideObjectiveBanner?.();
        ui?.setRunInbound(null);
        ui?.showRunCountdown(0,'');
        if(this.session)this.devices.dispose(this.session);
    }
    resumeMotion(){super.resumeMotion();this.turn=new SquadPrediction();}
    sampleMotion(now){
        super.sampleMotion(now);
        this.effects.sample(this,this.clock.cursor);
        if(this.me&&this.fittingLife===this.me.life)this.turn.samplePosition(this.session.save.player,now);
        this.devices.sample(this,this.clock.cursor);
    }
    targets(nearest){return nearest?this.session.ships:[...this.session.ships,...this.devices.targets(this)];}
    selectTarget(id){
        for(const unit of this.devices.targets(this))if(unit.id===id)return void(this.pendingActions.targetId=id);
        super.selectTarget(id);
    }
    call(kind){
        if(!this.me||this.me.poweredDown||this.countdown>0)return;
        this.pendingActions.call=kind??(this.shipsById.get(this.me.targetId)?.hostile?'mark':'form');
    }
    sendInput(actions,settings,now){
        if(this.me.poweredDown||this.countdown>0){
            this.pendingActions={};
            this.firing=false;
            return;
        }
        if(actions.squadForm)this.call('form');
        if(actions.capitalSubtarget)this.pendingActions.subTarget=true;
        if(actions.device)this.pendingActions.device=true;
        if(actions.dropCharge)this.pendingActions.proximity=true;
        if(actions.wingOrder&&this.controller.host)this.pendingActions.wingOrder=true;
        // J and its gamepad/touch equivalent are handled by controller.radio.
        super.sendInput(actions,settings,now);
    }
    advanceWorld(snapshot){this.environment.advance(this.session,snapshot);}
    updateSnapshot(snapshot,time){
        const {session,controller}=this;
        if(!session||snapshot.tick<=this.matchTick)return;
        const previous=this.me;
        // The entire wing rides the Arena's scripted approach. Only the
        // local pilot needs the deployment flag. It selects the interpolated
        // cockpit track, keeps wingmates visible and releases the controls
        // at the exact handoff tick, even if a countdown event is late.
        const remaining=Math.round(ARENA_COUNTDOWN_SECONDS/MATCH_STEP)-snapshot.tick;
        if(remaining>0||previous?.deployTicks>0){
            const own=snapshot.actors.find(a=>a.id===controller.localId);
            if(own)own.deployTicks=Math.max(0,remaining);
        }
        snapshot.remainingSeconds=0;
        const changed=super.updateSnapshot(snapshot,time);
        if(!this.me)return changed;
        this.environment.pose(this,snapshot);
        this.effects.update(this);
        const {me}=this;
        const player=session.save.player;
        player.poweredDown=me.poweredDown;
        session.capitalSubtarget=me.targetPart>=0?{id:me.targetId,index:me.targetPart}:undefined;
        // MatchFlight normally colours opponents by team. Arena pilots retain
        // their actual faction, callsign, wing orders and capital fittings.
        for(const a of snapshot.actors){
            const ship=this.shipsById.get(a.id);
            if(ship){
                ship.matchPilot=!a.arenaRunEnemy&&!a.arenaAlly&&!a.capitalClass&&this.liveries.has(ship.id);
                if(a.variant==='concord-frigate')ship.name=t('Arena frigate');
                if(a.faction)ship.faction=a.faction;
                if(a.role)ship.role=a.role;
                ship.arenaFriendlyObjective=!!a.arenaFriendlyObjective||ship.matchPilot&&(!a.poweredDown||a.recoverable);
                if(!ship.matchPilot)ship.livery=a.livery;
                ship.rescuer=a.rescuer;
                ship.recoverable=a.recoverable;
                ship.capitalAttack=a.capitalAttack;
                if(ship.capitalClass)ship.squadMark=undefined;
            }
        }
        syncSquadWarnings(this,snapshot);
        for(const p of controller.state.players){
            const a=p.id===me.id?me:this.shipsById.get(p.id);
            if(a)Object.assign(p,{hull:a.hull,shield:a.shield,knockedOut:a.poweredDown,alive:!a.poweredDown,revives:a.revives});
        }
        if(me.poweredDown!==previous?.poweredDown){
            this.clearControls();
            session.ui.root?.classList?.toggle('squad-drifting',!!me.poweredDown);
        }
        // A disabled component should stop drawing fire immediately, even
        // while its carrier is still on the scope. Leave local locks alone.
        if(this.mark){
            const marked=this.shipsById.get(this.mark.target);
            const part=this.mark.part;
            if(this.callUntil<=snapshot.tick||this.mark.target&&!(marked?.hull>0)
                ||part!=null&&!(marked?.capitalMountHull?.[part]>0))this.mark=undefined;
            else if(part!=null){
                const mount=capitalHull(marked)?.mounts[part];
                if(mount){
                    marked.squadMark=part;
                    this.mark.partLabel??=t(mount.compact??mount.labelKey);
                }
            }
            this.signals.teamMark=this.mark;
        }
        if(this.inbound){
            const point=inboundPosition(this.inbound,this.shipsById);
            if(!point){session.ui.setRunInbound(null);return changed;}
            const projection=session.renderer.projectToScreen(point,this.projection??={});
            const marker=this.marker??={};
            const edge=session.targetEdge(projection,false,marker);
            if(!edge){marker.x=projection.x;marker.y=projection.y;}
            marker.edge=!!edge;marker.angle=marker.angleDeg;marker.seconds=this.inbound.seconds;
            session.ui.setRunInbound(marker);
        }
        return changed;
    }
    updateProjectiles(shots,restart){
        // A birth is already included in the ordered stream. Derive sound
        // and a flash from it, once per muzzle even for a spread of pellets.
        // On reconnect the first snapshot contains old rounds as well.
        if(!restart&&this.seenShots&&shots.length){
            const heard=this.heard??=new Set();
            heard.clear();
            const cues=[];
            for(const shot of shots){
                if(this.projectiles.has(shot.id))continue;
                const {ownerId,mountId}=shot;
                const owner=ownerId===this.controller.localId?this.me:this.shipsById.get(ownerId);
                if(!owner)continue;
                const weaponId=shot.launcherId??shot.weaponId;
                const key=ownerId+'|'+(mountId??weaponId);
                if(heard.has(key))continue;
                heard.add(key);
                const index=mountId&&HULL_HARDPOINTS[owner.shipId]?.guns.findIndex(m=>m.id===mountId);
                const anchor=index>=0&&SHIP_MOUNT_ANCHORS[owner.shipId]?.guns[index];
                let position;
                if(anchor){
                    muzzle.fromArray(anchor).multiplyScalar(owner.scale??1).applyQuaternion(attitude.fromArray(owner.rotation));
                    position=muzzle.add(start.fromArray(owner.position)).toArray();
                }else{
                    const age=Math.min(.05,Math.max(0,(WEAPONS[weaponId]?.life??shot.life+.025)-shot.life));
                    position=muzzle.fromArray(shot.position).addScaledVector(start.fromArray(shot.velocity),-age).toArray();
                }
                if(weaponId==='flak'){
                    this.session.renderer.spawnMuzzleFlash(...position,0xff7834);
                    this.session.playWorldSound('flak-launch',1,...position);
                }else cues.push({type:'shot',ownerId,mountId,weaponId,position});
            }
            if(cues.length)super.presentEvents(cues);
        }
        this.seenShots=true;
        super.updateProjectiles(shots,restart);
    }
    presentEvents(events){
        if(!this.session)return;
        expandSquadFeedback(events,this.controller.state.players);
        const {session:s,controller:c}=this,{ui,renderer:r}=s;
        for(const e of events)switch(e.type){
            case 'field-reset':case 'wreck':case 'hardware':case 'rocket':this.effects.receive(this,e);break;
            case 'devices':case 'device-note':case 'flare':this.devices.receive(this,e);break;
            case 'objective':{
                ui.setObjectiveStrip(e.strip?{...e.strip,name:objectiveText(e.strip.name),status:objectiveText(e.strip.status)}:null);
                this.inbound=e.inbound;
                if(!e.inbound)ui.setRunInbound(null);
                if(this.countdown!==e.countdown){
                    this.countdown=e.countdown;
                    const site=arenaSite(this.wave.site);
                    ui.showRunCountdown(this.countdown,t(this.wave.name),t(site.name)+' · '+t(site.place));
                }
                break;
            }
            case 'notice':
                if(e.to!=null&&e.to!==c.localId)break;
                if(e.monitor)s.setOwnMonitorStatus(objectiveText(e.body),e.ms,objectiveText(e.title));
                else ui.pushEvent(objectiveText(e.body),e.tone,e.ms,objectiveText(e.title));
                if(e.sound)s.audio?.play?.(e.sound);
                break;
            case 'banner':ui.showObjectiveBanner({...e.banner,kicker:objectiveText(e.banner.kicker),title:objectiveText(e.banner.title),line:objectiveText(e.banner.line)});break;
            case 'radio':
                ui.showPilotLine(e.name,t(e.body),e.side,e.ms??6000,false,e.faction,e.portrait,e.name,e.speaker,true,e.voice);
                s.audio.playComms?.('steady');
                break;
            case 'range':if(e.to==null||e.to===c.localId)s.runRadio(objectiveText(e.line),objectiveText(e.title),objectiveText(e.detail));break;
            case 'score':
                for(const [i,pilot] of c.state.players.entries()){
                    if(e.rows[i])[pilot.score,pilot.kills,pilot.dealt,pilot.knockouts,pilot.revives]=e.rows[i];
                }
                if(c.screen==='score'&&!c.confirmLeave)c.render();
                break;
            case 'grace':this.waitingPilot=e.seconds;break;
            case 'mayday':
            case 'revived':
            case 'call':{
                const own=e.id===c.localId;
                const cue=e.type==='mayday'?'mayday':e.type==='revived'?'back':e.target?'fire':'form';
                const line=SQUAD_RADIO[cue][getLanguage()];
                if(own)s.setOwnMonitorStatus(line,1600,t(e.type==='mayday'?'MAYDAY':e.type==='revived'?'BACK ONLINE':e.target?'FOCUS FIRE':'ON ME'));
                else {
                    const voice=voiceFor({group:'stock-wing',seed:e.name});
                    ui.showPilotLine(e.name,line,'ally',2600,false,'concord',undefined,e.name,undefined,true,voice);
                    s.audio.playComms?.('steady');
                }
                if(e.type==='revived'&&this.mark?.from===e.id)this.mark=this.signals.teamMark=undefined;
                if(e.type==='call'||e.type==='mayday'&&e.recoverable){
                    this.mark={from:e.id,target:e.target,part:e.part,intent:e.type==='mayday'?'MAYDAY':e.target?'FOCUS FIRE':'ON ME'};
                    this.callUntil=this.matchTick+300;
                    this.signals.teamMark=this.mark;
                }
                break;
            }
            case 'beam':{
                const pos=e.key.indexOf(':'),ownerId=e.key.slice(0,pos),mountId=e.key.slice(pos+1);
                r.showCombatBeam(e.key,start.fromArray(e.a),end.fromArray(e.b),e.tint,
                    ownerId===c.localId?s.save.player:undefined,e.life,e.width,e.width>1?s.save.player:undefined);
                if(pos>0&&mountId!=='rail')
                    super.presentEvents([{type:'shot',weaponId:'beam',ownerId,mountId,position:e.a}]);
                break;
            }
            case 'blast':
                r.spawnExplosion(e.point,e.large,e.scale,e.velocity,e.options);
                s.playWorldSound?.('explosion',1,...e.point);
                s.cockpitFlash?.('blast',e.point,e.scale??1);
                break;
            case 'impact':r.spawnImpact(e.point,e.tint,true);break;
            case 'field-sound':case 'flak':this.environment.sound(this,e);break;
            case 'jump':r.spawnHyperdriveStreak?.(e.point,e.velocity);break;
            case 'hit':super.presentEvents([e]);break;
        }
    }
    decorateHud(model){
        const {me,session,controller}=this;
        const site=arenaSite(this.wave.site);
        model.multiplayer=true;
        model.zone=model.navName=t(site.name);
        model.navDistance=0;
        model.hyperdriveReady=false;
        model.hyperdriveStatus=undefined;
        model.contacts=model.contacts.filter(c=>radarTypes.has(c.type));
        if(!me)return;
        const target=this.shipsById.get(me.targetId);
        model.wingCall=!me.poweredDown&&this.countdown===0?t(target?.hostile?'MARK':'ON ME'):undefined;
        this.signals.decorateWing(model,me,this.shipsById);
        if(target&&this.mark?.target===target.id&&model.target?.kind==='ship'){
            const order=this.mark.partLabel?t('FOCUS · {part}',{part:this.mark.partLabel}):t('FOCUS FIRE');
            model.target.squadFocus=this.mark.part==null||this.mark.part===model.target.capitalMount;
            model.target.squadOrder=order;
            if(!target.capitalClass)model.target.readout=order;
        }
        const pp=session.save.player.position;
        let nearest=Infinity, ally;
        for(const p of controller.state.players){
            const other=this.shipsById.get(p.id);
            if(!other)continue;
            if(me.poweredDown){
                if(other.away||other.poweredDown)continue;
            }else if(!other.poweredDown||!other.recoverable||other.rescuer&&other.rescuer!==me.id)continue;
            const d=distance(pp,other.position);
            // Show the actual link partner even when another wingmate
            // crosses the gap. A free pilot can cover an unclaimed rescue.
            if(me.rescuer===p.id||other.rescuer===me.id){nearest=d;ally=other;break;}
            if(d<nearest){nearest=d;ally=other;}
        }
        const down=me.poweredDown?me:ally;
        if(me.poweredDown){
            // This is telemetry only. A dark ship has no live weapons lock.
            model.disabledCall=t(me.recoverable?'MAYDAY':'DISABLED');
            model.weapon=model.launcher=undefined;
            model.monitorStatus=me.recoverable?t('WAIT FOR WING'):t('NO LINK');
            model.monitorTone='signal';
            model.target=ally?{kind:'ship',name:ally.name,variant:ally.variant,distance:nearest,
                hull:ally.hull,maxHull:ally.maxHull,shield:ally.shield,maxShield:ally.maxShield,
                relation:'ally',onScreen:false}:undefined;
        }
        if(down&&(me.poweredDown||!this.lockCue)){
            const km=Math.round(nearest);
            const linking=down.rescue>0&&(me.poweredDown||down.rescuer===me.id);
            if(linking){
                model.rescueLink=down.rescue;
                model.ownMonitorStatus=t('LINK {name}',{name:ally?.name??''});
                model.ownMonitorSummary=t('LINK');
                if(me.poweredDown)model.monitorStatus=t('LINK')+' '+Math.round(100*down.rescue)+'%';
            }else if(me.poweredDown){
                model.ownMonitorStatus=!me.recoverable?t('DISABLED · NO LINK'):ally?t('DRIFTING · {distance} km',{distance:km}):t('DISABLED · WAIT FOR WING');
                model.ownMonitorSummary=model.disabledCall;
            }else if(nearest<=150&&Math.hypot(...session.save.player.velocity)>=80){
                model.ownMonitorStatus=t('RESCUE · BELOW 80');
                model.ownMonitorSummary=t('SLOW TO 79');
            }else{
                model.ownMonitorStatus=t('LINK · {distance} km',{distance:km});
                model.ownMonitorSummary=t('LINK')+' '+km+' km';
            }
        }
        if(me.poweredDown&&this.waitingPilot){
            model.ownMonitorStatus=model.ownMonitorSummary=t('REJOIN · {s}s',{s:this.waitingPilot});
            model.monitorStatus=t('WING OFFLINE');
        }
        if(!model.ownMonitorStatus)
            model.ownMonitorStatus=model.ownMonitorSummary=t('WAVE {wave}/{total}',{wave:controller.state.wave+1,total:RUN_WAVES.length});
    }
}
