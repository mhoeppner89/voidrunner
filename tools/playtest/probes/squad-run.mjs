// SEEDS=718 PILOTS=4 SECONDS=180 node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-run.mjs
// One fixed-step host at a time. LEVELS=10,15,25 fast-forwards earlier fights
// through the normal ready room. Every synthetic advance is marked in the report.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {Vector3,Quaternion} from 'three';
import {SquadRun} from '../../../src/game/multiplayer/squadRun.js';
import {SquadSession} from '../../../src/game/multiplayer/squadSession.js';
import * as pilotApi from '../../../src/game/multiplayer/squadPilot.js';
import {MatchBot,MatchBotEnvironment} from '../../../src/game/multiplayer/matchBots.js';
import {RUN_WAVES,isPendingWingmanDecision,isPendingHullDecision,rewardFitScore} from '../../../src/game/arenaRun.js';
import {SHIPS as hulls} from '../../../src/game/data.js';
import {OUTFIT_ITEMS} from '../../../src/game/outfitting.js';
import {fighting,FLEET_LIVE_CAP} from '../../../src/game/fleet.js';
import {capitalHull,capitalMountPosition,selectableMount} from '../../../src/game/capitalHulls.js';
import {flightTurnAxes} from '../../../src/game/flightDynamics.js';
import {combatTrackingRate} from '../../../src/game/combatPiloting.js';
import {seededRandom} from '../../../src/game/random.js';

const list=(key,defaults)=>(process.env[key]??defaults).split(',').map(Number);
const seeds=list('SEEDS','175,718,941'),sizes=list('PILOTS','2,3,4');
const levels=process.env.LEVELS?list('LEVELS'):RUN_WAVES.map((_,i)=>i+1);
const cutoff=Number(process.env.SECONDS??240),force=process.env.CONTINUE!=='0';
assert.ok(Number.isFinite(cutoff)&&cutoff>3&&sizes.every(n=>[2,3,4].includes(n)));
assert.ok(levels.every(n=>Number.isInteger(n)&&n>=1&&n<=RUN_WAVES.length));
const path=process.env.OUT??'output/squad-probe-d/results.json';
mkdirSync(dirname(path),{recursive:true});
const rows=[];
const write=()=>writeFileSync(path,JSON.stringify(rows,null,2)+'\n');
const dt=1/60;

function prepare(room){
    return room.pilots.map(p=>{
        const {save,id}=p,r=save.arenaRun,picks=[];
        const pick=(action,value)=>assert.ok(room.command(id,'squad-run',{action,value},0),id+' failed '+action+' '+value);
        if(isPendingWingmanDecision(save))pick('wingman',r.wingmanOffers[0].id);
        if(isPendingHullDecision(save))pick('hull',r.hullOffers[0]);
        while(!r.rewardChosen){
            assert.ok(picks.length<16,'reward loop');
            const value=key=>rewardFitScore(save,key)*(OUTFIT_ITEMS[key]?.category==='gun'?1.5:1);
            const offers=r.offers.filter(key=>!tierSafe||(OUTFIT_ITEMS[key]?.tier??1)<=hulls[save.player.shipId].tier);
            const best=offers.sort((a,b)=>value(b)-value(a))[0];
            if(!best){pick('skip');break;}
            pick('reward',best);pick('accept');picks.push(best);
        }
        assert.ok(room.command(id,'squad-ready',{},0));
        return {id,hull:save.player.shipId,picks};
    });
}

// PRIORITIES=0 is the matched control: the same Ace search and flight
// policy, without objective calls and subsystem cycling.
const priorities=process.env.PRIORITIES!=='0';
// ISOLATE=1 prepares each named fight independently through the same earlier
// room decisions. TRACE=1 instruments the host, so omit timing comparisons.
const isolate=process.env.ISOLATE==='1',trace=process.env.TRACE==='1';
// DISCIPLINE=1 tests a pilot who waits for the lead diamond on every ship
// and keeps a gun reserve instead of boosting until the capacitor empties.
const discipline=process.env.DISCIPLINE==='1';
// TIER_SAFE=1 declines over-tier gear through the ready room's own Skip
// command when every offer would burden the reactor.
const tierSafe=process.env.TIER_SAFE==='1';
// STANDOFF=1 models a pilot coasting to a stop before a large hull.
const standOff=process.env.STANDOFF==='1';
const distance=(a,b)=>Math.hypot(...a.position.map((x,i)=>x-b.position[i]));
function priority(session,ships){
    const target=session.runBattle.target;
    if(target?.arenaFriendlyObjective){
        let threat;
        for(const h of ships)if(h.arenaObjectiveAttacker&&(!threat||distance(h,target)<distance(threat,target)))threat=h;
        return threat;
    }
    return ships.includes(target)?target:ships.find(h=>h.capitalMountHull);
}
function subsystem(target,objective){
    if(!target?.capitalMountHull)return;
    const kinds=objective?.kind==='stop'?['engine']:['dish','bay','generator','emitter'];
    const mounts=capitalHull(target).mounts;
    for(const kind of kinds){
        const m=mounts.find(m=>m.kind===kind&&selectableMount(target,m)&&target.capitalMountHull[m.index]>0);
        if(m)return m;
    }
}
// MatchBot normally receives an independent gun direction. Human controls
// must turn the ship onto the lead diamond before firing at a fitting.
function lineUp(bot,actions){
    if(!actions.fire)return;
    const {actor,nose,pose,angular,aim}=bot;
    const desired=bot.sightPose??=new Quaternion();
    desired.setFromUnitVectors(nose,aim).multiply(pose);
    const sight=bot.sight??={};
    const rate=combatTrackingRate(sight,pose,desired,dt*2);
    const axes=flightTurnAxes(pose,angular,desired,actor.stats,actions.flightAssist,actions.afterburner,rate,4,bot.axes);
    actions.pitch=Math.max(-1,Math.min(1,axes.x));
    actions.yaw=Math.max(-1,Math.min(1,-axes.y));
    actions.fire=nose.dot(aim)>.996;
}
function traceCombat(session,row){
    row.telemetry={};
    const byShip=new Map();
    for(const seat of session.squad.seats){
        const {id,ship,stats}=seat;
        const log=row.telemetry[id]={start:[ship.hull,ship.shield,stats.hull,stats.shield],samples:0,
            reactor:stats.reactorOutput,tierPenalty:stats.overTierLoad,burnDraw:stats.burnEnergy,
            capacity:stats.energyCapacity,boost:0,
            visible:0,tracked:0,inRange:0,aligned:0,firing:0,alignedFire:0,lowEnergy:0,
            slow:0,shots:0,hits:0,down:[],incoming:{},outgoing:{},nearObjective:0,objectiveFire:0};
        byShip.set(ship.id??'player',log);
    }
    const add=(table,key,n)=>{table[key]=(table[key]??0)+n;};
    function record(ship,before,owner,weapon){
        const amount=before-Math.max(0,ship.hull)-ship.shield;
        if(!(amount>0))return;
        const receiver=byShip.get(ship.id??'player'),source=byShip.get(owner);
        if(receiver){
            const name=session.ships.find(h=>h.id===owner)?.variant??owner??'environment';
            add(receiver.incoming,name+'/'+(weapon?.id??weapon?.kind??'contact'),amount);
        }
        if(source&&ship.arenaRunEnemy){
            add(source.outgoing,ship.variant,amount);
            source.hits++;
        }
    }
    for(const method of ['damageShip','damagePlayer']){
        const original=session[method],lead=method==='damagePlayer';
        session[method]=function(...args){
            const ship=lead?this.save.player:args[0],before=ship.hull+ship.shield;
            const result=original.apply(this,args);
            record(ship,before,args[lead?6:2],args[lead?3:4]);
            return result;
        };
    }
    for(const method of ['spawnGunProjectile','fireBeam']){
        const original=session[method];
        session[method]=function(owner,...args){
            const log=byShip.get(owner);
            if(log)log.shots++;
            return original.call(this,owner,...args);
        };
    }
    const knockOut=session.knockOut;
    session.knockOut=function(id){
        const result=knockOut.call(this,id);
        if(result)row.telemetry[id].down.push(this.tick*dt);
        return result;
    };
}
function crew(session,seed,row){
    // Give each Ace a separate planning actor. Only bounded input packets cross
    // into the host. MatchBot's direct gunAim and gunIndex never reach a ship.
    const world={session,center:new Vector3(...session.save.player.position),site:{instanceId:session.activeInstanceId},
        combat:session,match:{canDamage:owner=>!session.squad.byShip.has(owner)}};
    const env=new MatchBotEnvironment(world);
    const sights=new WeakMap(),point=new Vector3(),rotation=new Quaternion(),seen=new Set();
    env.projStore=session.projStore;
    const pilots=session.squad.seats.map((seat,i)=>{
        const p=seat.save.player,stats=seat.stats;
        const actor={...p,id:seat.ship.id??'player',faction:'squad',life:1,scale:1,variant:p.shipId,
            stats,activeGroup:'ALL',maxHull:stats.hull,maxShield:stats.shield,speed:stats.maxSpeed,
            afterburnSpeed:stats.afterburnSpeed,ammo:p.ammo??{}};
        // The competitive multiplayer perimeter would pull a pursuer away
        // from the moving Arena encounter, which has no such boundary.
        const bot=new MatchBot(actor,{difficulty:'ace',characterId:['latch','brick','wisp','latch'][i]},seed,Infinity);
        assert.ok(bot.guns.length,'unarmed '+seat.id);
        if(trace)row.telemetry[seat.id].guns=bot.guns.map(g=>g.weapon.id);
        return {seat,actor,bot};
    });
    return ()=>{
        world.tick=session.tick;
        env.ships.length=0;
        for(const h of session.ships)if(h.arenaRunEnemy&&fighting(h))env.ships.push(h);
        const mark=priorities&&priority(session,env.ships);
        const part=subsystem(mark,RUN_WAVES[row.level-1].objective);
        // MatchBot steers to the centre of its contact. A planning-only
        // contact at the marked fitting lets the pilot steer to that spot.
        if(part){
            if(!sights.has(mark))sights.set(mark,Object.assign(Object.create(mark),{position:[0,0,0]}));
            const contact=sights.get(mark);
            capitalMountPosition(mark,part.index,point).toArray(contact.position);
            env.ships[env.ships.indexOf(mark)]=contact;
        }
        let assigned=0;
        for(const {seat,actor} of pilots){
            const h=seat.ship;
            if(h.poweredDown)continue;
            // Keep a screen against interceptors. A single surviving pilot
            // still prioritizes the bomber, dish or carrier.
            actor.markId=mark&&assigned++<Math.ceil(pilots.length/2)?mark.id:undefined;
            actor.markUntil=actor.markId?session.save.world.time+1:0;
            if(priorities)for(const shot of session.projectiles){
                // React once to the solo BREAK cue with a quarter second
                // delay. Only the planning actor changes course.
                const volley=shot.flakVolley;
                if(!volley||shot.life<=0||shot.targetId!==actor.id||seen.has(volley))continue;
                const left=volley.interceptTime-(shot.flightTime-shot.life);
                if(left>volley.cueAt-.25||left<=0)continue;
                seen.add(volley);row.breaks++;
                actor.missileBreak??=new Vector3();
                actor.missileBreak.set(1,0,0).applyQuaternion(rotation.fromArray(h.rotation));
                actor.missileBreakUntil=session.save.world.time+1;
            }
            for(const k of ['position','velocity','rotation','hull','shield','energy'])actor[k]=h[k];
            actor.angularVelocity=seat.save.player.angularVelocity;
            actor.lockProgress=seat.pilot?h.rackProgress:session.rackProgress;
            env.ships.push(actor);
        }
        for(const {seat,bot} of pilots){
            if(seat.ship.poweredDown)continue;
            const actions=bot.actions(env,session.save.world.time,dt*2);
            if(discipline&&bot.actor.energy<seat.stats.energyCapacity*.4&&!(bot.actor.missileBreakUntil>session.save.world.time)){
                actions.afterburner=false;
            }
            if(discipline||part&&actions.targetId===mark.id)lineUp(bot,actions);
            // Allow 400 ms for input and reserve the last 115 units for
            // the hull. Only throttle and assist change, never velocity.
            if(standOff)for(const h of session.ships)if(h.capitalClass&&fighting(h)){
                const d=distance(h,seat.ship);
                const closing=h.position.reduce((n,x,i)=>n+(x-seat.ship.position[i])*(seat.ship.velocity[i]-h.velocity[i]),0)/Math.max(d,1);
                if(closing<=0||d>115+.4*closing+closing**2/(2*seat.stats.acceleration))continue;
                actions.afterburner=false;
                actions.flightAssist=true;
                actions.throttleSet=0;
                row.brakes=(row.brakes??0)+1;
                break;
            }
            const {pitch,yaw,roll,throttleSet,afterburner,flightAssist,fire,missile,targetId}=actions;
            // Reapplying a ship lock resets the lead's subsystem selection.
            // Send changes only and tap the normal cycle button at 6 Hz.
            const current=seat.pilot?seat.ship.targetId:session.save.player.currentTargetId;
            const selected=seat.pilot?seat.ship.targetPart:session.capitalSubtarget?.index;
            const locked=targetId&&targetId===mark?.id&&current===targetId;
            const subTarget=!!(locked&&part&&part.index!==selected&&session.tick%10===0);
            if(trace&&session.save.arenaRun.countdown<=0){
                const m=row.telemetry[seat.id],h=seat.ship;
                m.samples++;
                if(afterburner)m.boost++;
                if(Math.hypot(...h.velocity)<seat.stats.maxSpeed*.1)m.slow++;
                if(h.energy<10)m.lowEnergy++;
                if(targetId&&bot.target){
                    m.visible++;
                    if(current===targetId)m.tracked++;
                    if(distance(bot.target,h)<bot.actor.fireRange){
                        m.inRange++;
                        if(bot.nose.dot(bot.aim)>.996)m.aligned++;
                        if(mark?.id===targetId)m.nearObjective++;
                    }
                }
                if(fire){
                    m.firing++;
                    if(bot.nose.dot(bot.aim)>.996)m.alignedFire++;
                    if(locked)m.objectiveFire++;
                }
            }
            if(locked){
                row.priorityLockSeconds+=2*dt;
                if(part&&selected===part.index)row.partLockSeconds[part.kind]=(row.partLockSeconds[part.kind]??0)+2*dt;
            }
            session.inputPacket(seat.id,{sequence:session.tick,pitch,yaw,roll,throttleSet,afterburner,flightAssist,fire,missile,
                targetId:targetId===(current??null)?undefined:targetId,subTarget,aimAssist:true});
        }
    };
}

function fly(session,row){
    if(trace)traceCombat(session,row);
    const command=crew(session,row.seed+':'+row.level,row);
    const visited=new Set();
    row.priorities=priorities;row.discipline=discipline;row.tierSafe=tierSafe;row.standOff=standOff;
    row.priorityLockSeconds=0;row.partLockSeconds={};
    row.bombers=session.runBattle.groups.map(g=>g.enemies.filter(e=>e.attackObjective).length);
    row.spawns=[];row.breaks=0;
    let objective;
    const times=[],measure=!trace&&[10,15,25].includes(row.level);
    let elapsed=0,heap=0,positive=0,peak=0,hostiles=0,lastHit=0,dealt=0;
    row.arrivals=[];
    const start=session.squad.seats.map(s=>({...s.save.arenaRun}));
    const valid=h=>h.position.every(Number.isFinite)&&h.velocity.every(Number.isFinite)&&h.rotation.every(Number.isFinite)&&Number.isFinite(h.hull)&&Number.isFinite(h.shield);
    for(let i=0;i<cutoff*60&&!session.result;i++){
        if(i%2===0)command();
        const before=measure?process.memoryUsage().heapUsed:0;
        const t=performance.now();
        session.step();
        const ms=performance.now()-t;
        if(measure){
            const delta=process.memoryUsage().heapUsed-before;
            positive+=Math.max(0,delta);heap+=delta;elapsed+=ms;times.push(ms);
        }
        // Drain the worker's transient messages without retaining a history.
        if(i%3===2){session.squad.events.length=0;session.squad.beams.clear();}
        if(session.runBattle.group>row.arrivals.length)row.arrivals.push(session.tick*dt);
        if(session.runBattle.target&&!objective)objective=session.runBattle.target;
        if(i%60===0){
            const sum=session.squad.seats.reduce((total,s)=>total+s.save.arenaRun.dealt,0);
            if(sum>dealt)lastHit=i;
            dealt=sum;
        }
        let count=+fighting(session.save.player),enemies=0;
        assert.ok(valid(session.save.player),'invalid host at '+i);
        for(const h of session.ships){
            assert.ok(valid(h),'invalid '+h.id+' at '+i);
            if(!fighting(h)||h.escapePod||h.drone)continue;
            count++;
            if(h.arenaRunEnemy)enemies++;
            if(!visited.has(h)){
                visited.add(h);
                const pilots=session.squad.seats.filter(s=>fighting(s.ship)&&s.ship!==h);
                row.spawns.push({id:h.id,enemy:!!h.arenaRunEnemy,t:session.tick*dt,variant:h.variant,bomber:!!h.arenaObjectiveAttacker,
                    nearestPilot:Math.min(...pilots.map(s=>distance(s.ship,h))),
                    escortDistance:objective?.arenaFriendlyObjective&&objective!==h?distance(objective,h):undefined});
            }
        }
        peak=Math.max(peak,count);hostiles=Math.max(hostiles,enemies);
        if(count>FLEET_LIVE_CAP)row.overCap=true;
    }
    if(objective){
        row.objective={outcome:session.runBattle.outcome,variant:objective.variant,jumped:!!objective.arenaJumped,
            hp:objective.arenaJumped?undefined:Math.max(0,objective.hull),max:objective.maxHull,
            mounts:capitalHull(objective)?.mounts.filter(m=>m.targetable).map(m=>[m.kind,objective.capitalMountHull[m.index],m.hull])};
    }
    const result=session.result;
    if(!result){
        const living=session.squad.seats.filter(s=>fighting(s.ship));
        row.idleSeconds=(session.tick-lastHit)*dt;
        row.remaining=session.ships.filter(h=>h.arenaRunEnemy&&fighting(h)).map(h=>({
            id:h.id,hull:h.variant,hp:Math.round(h.hull),shield:Math.round(h.shield),
            nearest:Math.round(Math.min(...living.map(({ship})=>Math.hypot(...ship.position.map((x,i)=>x-h.position[i])))))
        }));
        row.pending=session.runBattle.warning?.specs.length??0;
        row.blocked=!row.remaining.length&&session.runBattle.group<session.runBattle.groups.length;
    }
    if(!result)session.finishSquad(true);
    const report=session.result;
    assert.ok(report.pilots.every(p=>Object.values(p.stats).every(Number.isFinite)),'invalid statistics');
    const delta=key=>report.pilots.map((p,i)=>(p.stats[key]??0)-(start[i][key]??0));
    Object.assign(row,{seconds:session.tick*dt,groups:session.runBattle.group,planned:session.runBattle.groups.length,
        peak,hostiles,wipe:!!result&&!result.cleared,timeout:!result,forfeited:report.forfeited,
        dealt:delta('dealt'),damage:delta('damage'),knockouts:delta('knockouts'),revives:delta('revives'),kills:delta('kills')});
    if(measure){
        times.sort((a,b)=>a-b);
        row.host={ticks:times.length,meanMs:elapsed/times.length,p95Ms:times[Math.ceil(times.length*.95)-1],
            maxMs:times.at(-1),netHeapPerStep:heap/times.length,positiveHeapPerStep:positive/times.length};
    }
    return report;
}

function run(seed,count,levels){
    const room=new SquadRun({seed,name:'Lead'});
    for(let i=1;i<count;i++)assert.ok(room.join('p'+i,'Wing '+i,i));
    const priorForced=[];
    for(let level=1;level<=Math.max(...levels);level++){
        const row={count,seed,level,isolate,priorForced:[...priorForced],cutoff};
        try{
            Math.random=seededRandom(seed+level*997);
            row.fits=prepare(room);
            const roster=room.launch();
            assert.ok(roster,'launch blocked');
            const session=new SquadSession({roster,seed,pilotApi});
            if(!levels.includes(level)){
                session.finishSquad(true);
                priorForced.push(level);
                room.finish(session.result);
                continue;
            }
            const result=fly(session,row);
            row.forced=force&&level<Math.max(...levels)&&(row.wipe||row.timeout);
            if(row.forced)priorForced.push(level);
            console.log(count,seed,level,row.wipe?'wipe':row.timeout?'timeout':row.forfeited?'failed objective':'clear',
                row.seconds.toFixed(1),row.groups+'/'+row.planned,'peak',row.peak,'dealt',row.dealt.map(Math.round));
            rows.push(row);write();
            if((row.wipe||row.timeout)&&!row.forced)break;
            room.finish(row.forced?{...result,cleared:true}:result);
        }catch(error){
            row.error=error.stack;
            if(rows.at(-1)!==row)rows.push(row);
            write();console.error(count,seed,level,error);process.exitCode=1;break;
        }
    }
}
const random=Math.random;
try{for(const seed of seeds)for(const count of sizes){
    if(isolate)for(const level of levels)run(seed,count,[level]);
    else run(seed,count,levels);
}}finally{Math.random=random;}
if(rows.some(r=>r.overCap||r.blocked||!r.groups))process.exitCode=1;
