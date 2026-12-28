// The bar regulars in flight. Suki waits at the Crosswind jump point while her
// drive charges, and the raiders come for the Marigold before the pilot. Every
// favour from the bar is a ship, a pair of raiders or a minute out here.
import {Vector3,Quaternion} from 'three';
import {LOCATIONS,SHIPS} from './data.js';
import {has,note,regularState,regularsActive,RUN_SITE,NAMES,regularId} from './barRegulars.js';
import {PRICES} from './barTales.js';
import {memoryEncounterOpen} from './careerMemory.js';
import {formation} from './careerWaves.js';
import {launchPod} from './careerEjection.js';
import {shareAward} from './careerCrew.js';
import {recordSortieCredit} from './careerMetrics.js';
import {shipModel} from './shipInstances.js';
import {formatCredits} from './random.js';
import {getLanguage,t} from './i18n.js';

export const CHARGE=120;
const STALL_AT=70,STALL=60,NOTICE=1000,STAGE=20000,LEAVE=4500,RETALIATE=30;
const gate=LOCATIONS[RUN_SITE],a=new Vector3(),b=new Vector3();

// Beside the lane from Helix. A drive from there drops the pilot in plain view.
const lane=new Vector3(...LOCATIONS.helix.position).sub(a.fromArray(gate.position)).normalize();
export const BERTH=new Vector3(...gate.position).addScaledVector(lane,750)
    .addScaledVector(new Vector3().crossVectors(lane,new Vector3(0,1,0)).normalize(),260).toArray();

const LINES={
    hello:{speaker:'suki',en:'There you are. I’m starting the drive now. Two minutes, and then you never have to see me again.',
        de:'Da bist du ja. Ich fahre den Antrieb jetzt hoch. Zwei Minuten, dann bist du mich los.'},
    quiet:{speaker:'suki',en:'It’s empty out here. They’ll be sitting on my old line, waiting for me. I hope they brought something to read.',
        de:'Hier ist ja niemand. Die sitzen bestimmt auf meiner alten Route und warten. Hoffentlich haben sie was zu lesen dabei.'},
    contact:{speaker:'suki',en:'Here they come. They always go for my engines first. Please don’t let them.',
        de:'Da kommen sie. Sie gehen immer zuerst auf meine Triebwerke. Lass das bitte nicht zu.'},
    alone:{speaker:'stock-pirate-aggressive',en:'Where are the others? They said they’d be here!',de:'Wo bleiben denn die anderen? Die haben doch gesagt, sie kommen!'},
    pump:{speaker:'suki',en:'Something just went bang in the engine room. The pump’s gone, and the drive’s gone with it. I need another minute!',
        de:'Im Maschinenraum hat es gerade geknallt. Die Pumpe ist hin und der Antrieb gleich mit. Ich brauche noch eine Minute!'},
    bypass:{speaker:'cass',en:'It’s the transfer pump! I can run a line around it. Give me thirty seconds, and don’t let anybody hit this side!',
        de:'Das ist die Förderpumpe! Ich lege eine Leitung drum herum. Gebt mir dreißig Sekunden, und lasst keinen auf diese Seite schießen!'},
    hurt:{speaker:'suki',en:'They’re coming through the hull back here. Can you get them off me?',de:'Hier hinten kommen sie schon durch die Hülle. Kannst du sie von mir weglocken?'},
    clear:{speaker:'suki',en:'Is that all of them? Then I’m not waiting for the full charge. Hold on.',de:'Waren das alle? Dann warte ich nicht, bis er ganz voll ist. Einen Moment noch.'},
    patrol:{speaker:'stock-patrol-concord',en:'Marigold, this is a Concord patrol. Mr Pike asked us to look in on you.',de:'Marigold, hier ist eine Concord-Patrouille. Herr Pike hat uns gebeten, nach Ihnen zu sehen.'},
    wing:{speaker:'cass',en:'I made it! I’m on your left. No, your other left. Sorry.',de:'Ich hab’s geschafft! Ich bin links von dir. Nein, das andere Links. Entschuldigung.'},
    hit:{speaker:'cass',en:'I’m out, I’m all right! The yard’s going to kill me.',de:'Ich bin raus, mir geht’s gut! In der Werft bringen sie mich um.'},
    saved:{speaker:'suki',en:'The drive’s up. We’re going! Thank you. I mean it. Come and find me when you’re back on a station.',
        de:'Der Antrieb steht. Wir sind weg! Danke. Wirklich. Komm zu mir, wenn du wieder auf einer Station bist.'},
    lost:{speaker:'suki',en:'Everybody into the pod! Leave it, leave everything! She’s going!',de:'Alle in die Kapsel! Lass das liegen, lass alles liegen! Sie bricht auseinander!'},
    schedule:{speaker:'stock-pirate-aggressive',en:'Right on time. Say what you like about Pearl Rowan, her flight plans are never wrong.',
        de:'Auf die Minute pünktlich. Man kann über Pearl Rowan sagen, was man will, aber ihre Flugpläne stimmen immer.'},
};
function say(s,key,ship,relation='ally'){
    // Cass can speak from the Marigold while working on its pump.
    // Patrols and raiders keep their seeded pilot voices.
    const line=LINES[key],name=NAMES[line.speaker]??ship.name;
    const actor=NAMES[line.speaker]?regularId(line.speaker):undefined;
    s.ui.showPilotLine(name,line[getLanguage()],relation,7000,true,undefined,ship?.portraitIndex,name,ship?.id,false,actor);
    s.nextChatterAt=s.save.world.time+9;
}

// Who comes, and when. The last pair knows the job and always turns up.
export function runWaves(save){
    const f=fact=>has(save,fact);
    const waves=[
        {at:12,pilots:[['jackal','novice'],['jackal','novice']]},
        {at:60,pilots:[['scrapper','veteran'],['jackal','novice']]},
    ];
    if(f('sheet-told'))waves.shift();
    else if(!f('sheet-bought')){
        // Somebody else bought the run sheet, so they are ready for her.
        waves[0].at=5;
        waves.splice(1,0,{at:35,pilots:[['jackal','novice'],['scrapper','novice']]});
    }
    if(f('kit-call') && waves.length>1)waves.shift();
    // Without the first flight the others still arrive before it gets quiet.
    waves[0].at=Math.min(waves[0].at,25);
    return waves;
}
const fighting=ship=>ship.hull>0 && ship.hostile && !ship.derelict && !ship.surrendered && !ship.poweredDown && !ship.breakOffAt;
const flying=ship=>ship?.hull>0 && !ship.derelict;
const near=(p,q,range)=>a.fromArray(p).distanceToSquared(b.fromArray(q))<=range*range;

function raise(s,role,position,name,pilot,options,kind){
    const ship=s.spawnShip(role,position,undefined,name,pilot,{hostile:false,placed:true,physical:true,...options});
    return Object.assign(ship,{regularShip:kind,identifiedByPlayer:true,routineInspectionDone:true,saidStanding:true,dark:false});
}
function raiseMarigold(s){
    const state=s.save.world.regulars.run;
    const ship=raise(s,'trader',state?.position??BERTH,'Marigold',{tier:'veteran',temperament:'steady'},
        {hullId:'mule',faction:'independents',fitSeed:s.save.world.seed+'-marigold'},'marigold');
    // A full hold under old plate. She has to last a minute on her own.
    ship.hull=ship.maxHull=750;
    ship.shield=ship.maxShield=ship.combatFit.resources.shield=300;
    ship.cargo={};
    ship.noSurrender=true;
    ship.jumpArrivalAt=undefined;
    ship.velocity.fill(0);
    if(state){
        ship.rotation=[...state.rotation];
        ship.hull=ship.maxHull*state.hull;
        ship.shield=ship.maxShield*state.shield;
    }else new Quaternion().setFromUnitVectors(b.set(0,0,-1),a.copy(lane).negate()).toArray(ship.rotation);
    // The pilot's agreements are fixed until docking. Build the waves once
    // per encounter, including when restoring an in-progress escort.
    s.regularRun={ship,raiders:[],allies:[],waves:runWaves(s.save),fighters:[],run:state};
    if(has(s.save,'cass-wing') && state?.cass!==false)addCass(s);
    if(state?.patrol)addPatrol(s,false);
}
const beside=(ship,x,y,z)=>a.set(x,y,z).applyQuaternion(new Quaternion().fromArray(ship.rotation)).add(b.fromArray(ship.position)).toArray();
function addCass(s){
    const {ship,allies}=s.regularRun;
    const cass=raise(s,'escort',beside(ship,-90,15,40),NAMES.cass,{tier:'novice',temperament:'flamboyant'},
        {hullId:'scrapper',faction:'independents',fitSeed:s.save.world.seed+'-cass'},'cass');
    cass.velocity.fill(0);
    cass.rotation=[...ship.rotation];
    guard(cass,ship,-1);
    allies.push(cass);
}
function guard(ally,ship,slot){
    Object.assign(ally,{convoyLeader:ship,formationSlot:slot,formationSpacing:90,formationTrail:30,formationPoint:[0,0,0],
        targetId:undefined,jumpArrivalAt:undefined});
}
function addPatrol(s,arriving=true){
    const {ship,allies}=s.regularRun;
    for(const slot of [1,2]){
        const spot=beside(ship,slot*110,60,350);
        if(near(spot,s.save.player.position,150))spot[1]+=200;
        const ally=raise(s,'patrol',spot,undefined,{tier:'novice',temperament:'steady'},
            {hullId:'talon',faction:'concord',fitSeed:s.save.world.seed+'-pike-'+slot},'patrol');
        guard(ally,ship,slot);
        if(arriving)s.renderer.spawnHyperdriveStreak?.(ally.position,ally.velocity,undefined,ally.id);
        allies.push(ally);
    }
}
function raiders(s,pilots,wave){
    if(s.ships.filter(flying).length+pilots.length>19)return;
    const entry=formation(s,pilots.length);
    if(!entry)return;
    const group=entry.points.map((point,i)=>{
        const [hullId,tier]=pilots[i];
        const ship=s.spawnShip(i?'escort':'pirate',point,undefined,undefined,{tier,temperament:i?'steady':'aggressive'},
            {hullId,faction:'pirates',hostile:true,placed:true,fitSeed:[s.save.world.seed,'marigold',wave,i].join('-')});
        ship.regularShip='raider';
        return ship;
    });
    s.stageHunterGroup(group[0],group.slice(1));
    for(const ship of group)ship.targetId=s.regularRun.ship.id;
    s.regularRun.raiders.push(...group);
    return group;
}

function strip(s,run,ship){
    if(s.save.world.time<(s.regularDisplayAt??0))return;
    s.regularDisplayAt=s.save.world.time+.1;
    const status=run.stall>0?t('No drive · {seconds} s',{seconds:Math.ceil(run.stall)})
        :t('Drive · {seconds} s',{seconds:Math.max(0,Math.ceil(CHARGE-run.elapsed))});
    s.ui.setObjectiveStrip?.({name:'Marigold',status,hull:ship.hull/ship.maxHull,shield:ship.shield/ship.maxShield,
        progress:run.elapsed/CHARGE,tone:'friendly'});
}
function begin(s){
    const live=s.regularRun;
    live.run=s.save.world.regulars.run={position:[...live.ship.position],rotation:[...live.ship.rotation],elapsed:0,stall:0,
        hull:1,shield:1,wave:0,live:0,cass:live.allies.length>0,patrol:false,said:[]};
    say(s,has(s.save,'sheet-told')?'quiet':'hello',live.ship);
    s.selectTarget('ship',live.ship.id,'mission');
    s.persistSave();
}
// One call at a time. A story message elsewhere on the channel finishes first.
function call(s,run,key,ship,relation){
    if(run.said.includes(key) || s.missionCommsActive())return;
    run.said.push(key);
    say(s,key,ship,relation);
}

function tickRun(s,dt){
    const {ship,run,allies,waves,raiders:group,fighters:live}=s.regularRun,{save}=s,{world,player}=save;
    if(!flying(ship))return finish(s,'lost');
    if(s.autopilot || s.hyperdriveFx==='active' || !near(player.position,ship.position,LEAVE))return s.leaveRegulars();
    live.length=0;
    for(const raider of group)if(fighting(raider))live.push(raider);
    run.live=live.length;
    const done=run.wave>=waves.length && !live.length;
    // Once the last of them has gone there is nothing left to wait for.
    const pace=done?4:1;
    if(run.stall>0)run.stall=Math.max(0,run.stall-dt*pace);
    else run.elapsed+=dt*pace;
    if(run.elapsed>=STALL_AT && !has(save,'pump-delivered') && !has(save,'run-stalled')){
        note(save,'run-stalled');
        const cass=has(save,'cass-suki');
        run.stall=cass?STALL/2:STALL;
        run.said.push('pump');
        say(s,cass?'bypass':'pump',ship);
        s.persistSave();
    }
    if(ship.hull<ship.maxHull && has(save,'cass-suki'))ship.hull=Math.min(ship.maxHull,ship.hull+2*dt);

    const next=waves[run.wave];
    if(next && world.time>=(s.regularRun.retry??0)){
        const waited=world.time-(s.regularRun.wavedAt??-Infinity);
        if(run.elapsed>=next.at || run.wave && live.length<=1 && waited>=8){
            const added=raiders(s,next.pilots,run.wave);
            if(added){
                run.wave++;
                s.regularRun.wavedAt=world.time;
                s.regularRun.lead=added[0];
                s.persistSave();
            }else s.regularRun.retry=world.time+.5;
        }
    }
    if(run.wave && !done)call(s,run,'contact',ship);
    if(run.said.includes('contact') && has(save,'kit-call') && flying(s.regularRun.lead) && world.time>=s.nextChatterAt)
        call(s,run,'alone',s.regularRun.lead,'hostile');
    if(ship.hull<ship.maxHull*.5 && live.length)call(s,run,'hurt',ship);
    const [cass]=allies;
    if(cass?.regularShip==='cass' && flying(cass) && world.time>=s.nextChatterAt)call(s,run,'wing',cass);
    if(!run.patrol && run.wave && has(save,'amos-patrol') && world.time-s.regularRun.wavedAt>=12){
        run.patrol=true;
        addPatrol(s);
        run.said.push('patrol');
        say(s,'patrol',allies.at(-1));
        s.persistSave();
    }
    if(world.time>=(s.regularRun.lookAt??0)){
        s.regularRun.lookAt=world.time+.25;
        for(const ally of allies)if(flying(ally))ally.targetId=nearest(live,ally)?.id;
    }
    if(done)call(s,run,'clear',ship);
    if(run.elapsed>=CHARGE)return finish(s,'saved');
    strip(s,run,ship);
}
function nearest(list,ship){
    let best,range=Infinity;
    for(const other of list){
        const d=a.fromArray(other.position).distanceToSquared(b.fromArray(ship.position));
        if(d<range){range=d;best=other;}
    }
    return best;
}

function finish(s,result,left=false){
    const {save}=s,{ship,allies,raiders:group}=s.regularRun,now=save.world.time;
    note(save,'run-'+result);
    if(left)note(save,'run-left');
    delete save.world.regulars.run;
    s.regularRun=undefined;
    s.ui.setObjectiveStrip?.(null);
    if(result==='saved'){
        const pay=has(save,'pump-sold')?PRICES.runCut:PRICES.run;
        save.player.credits+=pay;
        recordSortieCredit(save,pay,'missions');
        shareAward(save,pay);
        if(flying(ship))say(s,'saved',ship);
        s.audio.play('confirm');
        s.setMonitorStatus(t('PAID · {credits}',{credits:formatCredits(pay)}),3200,'reward');
    }
    if(flying(ship)){
        if(save.player.currentTargetId===ship.id)s.clearTarget();
        // Out of sight there is no jump to watch.
        if(!left)s.renderer.spawnHyperdriveStreak?.(ship.position,ship.velocity,undefined,ship.id);
        ship.hull=-1;
    }
    // With the hauler gone the raiders give up, unless the pilot has made it personal.
    let delay=2;
    for(const other of [...group.filter(fighting),...allies.filter(flying)]){
        if(other.convoyLeader)other.convoyLeader=other.destination=undefined;
        if(other.regularShip==='raider' && other.regularRetaliateUntil>now){
            other.regularShip=undefined;
            continue;
        }
        Object.assign(other,{breakOffAt:now+delay++,holdFire:true,pursuitHoldFire:true,standingDown:true,targetId:undefined});
    }
    s.persistSave();
}

// The people Pearl sold the pilot's flight plan to.
function tickSchedule(s){
    const {save}=s,state=save.world.regulars,now=save.world.time;
    if(state.ambushAt===undefined || now<state.ambushAt || now<(s.regularRetry??0))return;
    s.regularRetry=now+.5;
    if(save.player.systemId!=='helios-verge' || s.autopilot || s.regularRun || !memoryEncounterOpen(s) || s.distressSectorBusy())return;
    // A tier I hull meets a pair, everybody else the whole flight.
    const count=SHIPS[shipModel(save.player.shipId)].tier>1 && !SHIPS[shipModel(save.player.shipId)].starter?3:2;
    const entry=formation(s,count);
    if(!entry)return;
    const group=entry.points.map((point,i)=>s.spawnShip(i?'escort':'pirate',point,undefined,undefined,
        {tier:i?'novice':'veteran',temperament:i?'steady':'aggressive'},
        {hullId:i?'jackal':'scrapper',faction:'pirates',hostile:true,placed:true,fitSeed:save.world.seed+'-schedule-'+i}));
    s.stageHunterGroup(group[0],group.slice(1));
    if(group[0].radioGroup)group[0].radioGroup.radioOpened=true;
    delete state.ambushAt;
    note(save,'ambush-met');
    say(s,'schedule',group[0],'hostile');
    s.persistSave();
}

export const RegularRuntimeMethods={
    regularFight(){return !!this.regularRun?.run;},
    updateRegulars(dt){
        const {save}=this,{player}=save;
        if(!regularsActive(save) || player.dockedAt || player.hull<=0 || !save.world.regulars)return;
        const facts=save.world.regulars.facts;
        if(facts['run-accepted']!==undefined && facts['run-saved']===undefined && facts['run-lost']===undefined){
            const home=player.systemId===gate.systemId;
            // She waits there in the open, far outside visual range, before the pilot drops.
            if(!this.regularRun && home && near(player.position,BERTH,STAGE))raiseMarigold(this);
            const live=this.regularRun;
            if(live?.run)tickRun(this,dt);
            else if(live && (!home || !near(player.position,BERTH,STAGE*1.3)))this.leaveRegulars();
            else if(live && !this.autopilot && !this.activeRace && near(player.position,live.ship.position,NOTICE)
                && this.save.world.time>=(this.regularRetry??0)){
                this.regularRetry=this.save.world.time+.25;
                if(flying(live.ship) && !save.world.distress?.active && !this.waveOwner && !this.storyGroup && memoryEncounterOpen(this))begin(this);
            }
        }
        tickSchedule(this);
    },
    checkpointRegulars(){
        const live=this.regularRun;
        if(!live?.run || !flying(live.ship))return;
        const {ship,run,allies}=live;
        run.hull=ship.hull/ship.maxHull;
        run.shield=ship.shield/ship.maxShield;
        run.live=live.raiders.filter(fighting).length;
        run.cass=allies.some(h=>h.regularShip==='cass' && flying(h));
    },
    restoreRegulars(){
        const run=this.save.world.regulars?.run;
        if(!run || !regularsActive(this.save))return;
        if(this.save.player.dockedAt || this.save.player.systemId!==gate.systemId || has(this.save,'run-saved') || has(this.save,'run-lost')){
            delete this.save.world.regulars.run;
            return;
        }
        const {live}=run;
        raiseMarigold(this);
        const pilots=this.regularRun.waves[run.wave-1]?.pilots;
        // The survivors of the last flight come around for another pass.
        if(live>0 && pilots){
            const back=Array.from({length:Math.min(live,4)},(_,i)=>pilots[i%pilots.length]);
            if(!raiders(this,back,run.wave-1))run.wave--;
            this.regularRun.wavedAt=this.save.world.time;
        }
    },
    // Docking, a jump, a tow or a long drive away ends the watch.
    leaveRegulars(){
        const live=this.regularRun;
        if(!live)return;
        if(!live.run){
            for(const ship of [live.ship,...live.allies])if(ship.hull>0)ship.hull=-1;
            if(this.save.player.currentTargetId===live.ship.id)this.clearTarget();
            this.regularRun=undefined;
            return;
        }
        const safe=live.run.wave>=live.waves.length && !live.raiders.some(fighting);
        finish(this,safe && flying(live.ship)?'saved':'lost',!(safe && flying(live.ship)) && flying(live.ship) && this.save.player.hull>0);
    },
    regularQuarry(ship){
        const live=this.regularRun;
        if(!live || ship.surrendered || ship.derelict)return;
        if(ship.regularShip!=='raider')return live.raiders.find(h=>h.id===ship.targetId && fighting(h));
        if(ship.regularRetaliateUntil>this.save.world.time && this.save.player.hull>0 && this.shipTracksPlayer(ship))return 'player';
        return flying(live.ship)?live.ship:undefined;
    },
    // Friends of the pilot take damage without calling anybody a criminal.
    // Returns true once the hit has been dealt with.
    regularHit(ship,attackerId,credited,position){
        if(ship.regularShip==='raider'){
            if(credited)ship.regularRetaliateUntil=this.save.world.time+RETALIATE;
            return false;
        }
        ship.shieldDelay=4.5;
        if(ship.hull>0)return true;
        if(credited){
            ship.hull=1;
            return true;
        }
        if(ship.regularShip==='marigold'){
            say(this,'lost',ship);
            launchPod(this,ship);
            this.destroyShip(ship,attackerId,position);
            return true;
        }
        ship.hull=1;
        if(ship.regularShip==='cass')say(this,'hit',ship);
        ship.convoyLeader=ship.destination=undefined;
        this.ejectPilot(ship,attackerId);
        return true;
    },
};
