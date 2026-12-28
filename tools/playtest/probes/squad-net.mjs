// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-net.mjs
// One real host at a time. No rendering, room setup, checkpoints, clock pings, WebRTC
// framing below the application layer, or synthetic pilot CPU in timings.
import assert from 'node:assert/strict';
import {GCProfiler} from 'node:v8';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Quaternion,Vector3} from 'three';
import {SquadSimulation} from '../../../src/game/multiplayer/squadSimulation.js';
import {SquadReader,sendSquadFrame} from '../../../src/game/multiplayer/squadWire.js';
import {PeerLink} from '../../../src/game/multiplayer/peerLink.js';
import {createPilotFitting} from '../../../src/game/multiplayer/pilotFitting.js';
import {newArenaRun,RUN_WAVES} from '../../../src/game/arenaRun.js';
import {flightTurnAxes} from '../../../src/game/flightDynamics.js';
import {seededRandom} from '../../../src/game/random.js';

const seed=Number(process.env.SEED??718),seconds=Number(process.env.SECONDS??60);
const levels=(process.env.LEVELS??'10,15,25').split(',').map(Number);
const out=process.env.VR_OUTPUT_DIR??'output/squad-net-d';
mkdirSync(out,{recursive:true});

// Use the progression probe's tier-scaled pulse cannons with stock seeker
// racks and a mixed wing. No invulnerability, autofire or direct pose edits.
function roster(level){
    const high=level>16,gun=high?'pulse-cannon-t3':'pulse-cannon-t2';
    // Match the room service's 32-character peer IDs. Short aliases hide
    // real overhead in hits, seat changes and control messages.
    const peer=index=>process.env.VR_SHORT_IDS==='1'?'p'+index:'95d50d7f0bc84947a1d3f740e2c5177'+index;
    return (high?['blade','lancer','astra','blade']:['talon','legionary','talon','legionary']).map((id,index)=>{
        const save=newArenaRun(false,seed+index),{outfitting}=createPilotFitting(id).player;
        const fit=outfitting.loadouts[id];
        fit.guns.fill(gun);
        if(index===1)fit.guns[0]='beam-emitter';
        fit.fireGroups.activeGroup='ALL';
        if(fit.turrets.length)fit.turrets[0]='pdc';
        Object.assign(save.player,createPilotFitting(id,outfitting).player);
        Object.assign(save.arenaRun,{wave:level-1,hullChosen:true,rewardChosen:true,openingPicks:2,wingmen:[],
            decisions:{[level-1]:true},kills:0,levels:0,revives:0,knockouts:0});
        return {id:index?peer(index):'host',name:'Pilot '+index,index,paint:index,
            save:{player:save.player,arenaRun:save.arenaRun,settings:{flightAssist:true,targetTracking:false}}};
    });
}

const forward=new Vector3(0,0,-1),nose=new Vector3(),at=new Vector3(),toward=new Vector3(),rate=new Vector3();
const turn=new Quaternion(),goal=new Quaternion(),axes=new Vector3();
function command(s,seat) {
    const p=seat.ship;
    if(p.poweredDown)return;
    at.fromArray(p.position);
    let enemy,rank=Infinity;
    for(const ship of s.ships){
        if(!ship.arenaRunEnemy||ship.hull<=0)continue;
        const score=toward.fromArray(ship.position).distanceTo(at)+(ship.capitalClass?300:0);
        if(score<rank&&!s.lineBlocked(at,toward,ship.id)){enemy=ship;rank=score;}
    }
    const input={sequence:s.tick,flightAssist:true,aimAssist:true,throttleSet:.24};
    if(enemy){
        const range=toward.fromArray(enemy.position).distanceTo(at),lead=Math.min(.65,range/620);
        toward.sub(at);
        for(let i=0;i<3;i++)toward.setComponent(i,toward.getComponent(i)+(enemy.velocity[i]-p.velocity[i])*lead);
        toward.normalize();
        turn.fromArray(p.rotation);
        const angle=nose.copy(forward).applyQuaternion(turn).angleTo(toward);
        goal.setFromUnitVectors(nose,toward).multiply(turn);
        rate.fromArray(seat.save.player.angularVelocity);
        flightTurnAxes(turn,rate,goal,seat.stats,true,false,null,1,axes);
        Object.assign(input,{targetId:(p.currentTargetId??p.targetId)===enemy.id?undefined:enemy.id,pitch:axes.x,yaw:-axes.y,roll:-axes.z,
            fire:angle<.22 && range<900,missile:angle<.18 && range<750 && s.tick%60===0,
            throttleSet:range>520?.9:range<170?.2:.58});
    }
    s.inputPacket(seat.id,input);
}

const summary=values=>{
    const sorted=values.toSorted((a,b)=>a-b);
    return {mean:values.reduce((sum,n)=>sum+n,0)/values.length,p95:sorted[Math.ceil(.95*values.length)-1],max:sorted.at(-1)};
};
const textBytes=object=>Buffer.byteLength(JSON.stringify(object));
function receiver(percent){
    return {reader:new SquadReader(),percent,dropped:0,received:0,last:-1,maxGapTicks:0};
}

// VR_HOST_COST=1 node --expose-gc --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-net.mjs
// Measure the worker by itself. Decoding six streams of validation data in
// this process would badly overstate the actual allocation pressure.
async function measureHost(level){
    Math.random=seededRandom(seed+level*997);
    let response;
    const sim=new SquadSimulation((data,transfer)=>{response=structuredClone(data,{transfer});});
    await sim.receive({type:'open',roster:roster(level),seed});
    assert.equal(response.type,'loaded',response.detail);
    const s=sim.session,times=new Float64Array(60*seconds);
    sim.snapshot();
    let peakActors=0,peakShots=0;
    globalThis.gc?.();
    const gc=new GCProfiler();
    gc.start();
    const start=process.memoryUsage().heapUsed;
    while(!s.result&&s.tick<times.length){
        // Use the very same controls and trajectory as the loss panel.
        if(s.tick%2===0)for(const seat of s.squad.seats)command(s,seat);
        const t=performance.now();
        s.step();
        if(!s.result&&s.tick%3===0)sim.snapshot();
        times[s.tick-1]=performance.now()-t;
        peakActors=Math.max(peakActors,s.ships.length+1);
        peakShots=Math.max(peakShots,s.projectiles.length);
    }
    const end=process.memoryUsage().heapUsed;
    const events=gc.stop().statistics;
    const reclaimed=events.reduce((sum,e)=>sum+e.beforeGC.heapStatistics.usedHeapSize-e.afterGC.heapStatistics.usedHeapSize,0);
    sim.close();
    return {level,seed,steps:s.tick,peakActors,peakShots,
        combinedMs:summary(times.subarray(0,s.tick)),heapBytesPerStep:(end-start+reclaimed)/s.tick,
        collections:events.length,gcMs:events.reduce((sum,e)=>sum+e.cost,0)/1000};
}

async function measure(level){
    Math.random=seededRandom(seed+level*997);
    const pilots=roster(level);
    let message;
    const sim=new SquadSimulation((data,transfer)=>{message=structuredClone(data,{transfer});});
    await sim.receive({type:'open',roster:pilots,seed});
    assert.equal(message.type,'loaded',message.detail);
    const s=sim.session;
    const guests=new Map(),link=Object.create(PeerLink.prototype);
    link.peers=new Map();
    for(const {id} of pilots.slice(1)){
        const guest={id,motion:0,reliable:0,peakFrame:0,peakSecond:0,seconds:[],loss:[receiver(5),receiver(15)]};
        guests.set(id,guest);
        const channel={readyState:'open',bufferedAmount:0,send(packet){
            const bytes=typeof packet==='string'?Buffer.byteLength(packet):packet.byteLength;
            const kind=typeof packet==='string'?'reliable':'motion';
            guest[kind]+=bytes;
            const sec=Math.floor(Math.max(0,s.tick-1)/60);
            guest.seconds[sec]=(guest.seconds[sec]??0)+bytes;
            if(kind==='motion')guest.peakFrame=Math.max(guest.peakFrame,bytes);
        }};
        link.peers.set(id,{open:true,channel,motion:channel});
    }
    const shotsByOwner={},seen=new Set(),events={},steps=[],publish=[],combined=[],send=[],decode=[];
    let frames=0,peakActors=0,peakShots=0,peakMissiles=0,shotSamples=0,actorSamples=0;
    function snapshot(){
        const before=performance.now();
        sim.snapshot();
        const cost=performance.now()-before;
        const {snapshot,views}=message;
        const {tick,actors,projectiles}=snapshot;
        assert.equal(views.length,3);
        assert.equal(tick,s.tick);
        peakActors=Math.max(peakActors,actors.length);
        peakShots=Math.max(peakShots,projectiles.length);
        peakMissiles=Math.max(peakMissiles,projectiles.filter(p=>p.launcherId).length);
        for(const p of projectiles)if(!seen.has(p.id)){
            seen.add(p.id);
            shotsByOwner[p.ownerId]=(shotsByOwner[p.ownerId]??0)+1;
        }
        shotSamples+=projectiles.length;actorSamples+=actors.length;
        for(const e of message.events){
            const type=events[e.type??e[0]]??={count:0,bodyBytes:0};type.count++;type.bodyBytes+=textBytes(e);
        }
        const start=performance.now();
        for(const view of views)sendSquadFrame(link,view.id,8,level,view,message.events,frames===0);
        const wire=performance.now()-start;
        if(tick>0){publish.push(cost);send.push(wire);}
        for(const {id,motion,reliable} of views){
            const delta=reliable&&JSON.stringify(reliable);
            for(const stats of guests.get(id).loss){
                if(delta)assert.ok(stats.reader.receive(JSON.parse(delta)),'Rejected ordered definitions at '+tick+' '+delta.slice(0,200));
                // Keep the initial roster, then drop a one- or three-frame burst each second.
                if(frames>0 && (frames-1)%20<stats.percent/5){stats.dropped++;continue;}
                const t=performance.now(),decoded=stats.reader.decode(motion);
                decode.push(performance.now()-t);
                assert.equal(decoded?.tick,tick,'Missing frame at '+tick);
                assert.equal(decoded.viewerId,id);
                for(const key of ['actors','projectiles']){
                    assert.equal(decoded[key].length,snapshot[key].length);
                    for(let i=0;i<decoded[key].length;i++){
                        const a=decoded[key][i],b=snapshot[key][i];
                        assert.equal(a.id,b.id);
                        assert.ok(a.position.every(Number.isFinite));
                    }
                }
                stats.received++;
                stats.maxGapTicks=Math.max(stats.maxGapTicks,tick-stats.last);stats.last=tick;
            }
        }
        frames++;
        return cost+wire;
    }
    snapshot();
    const firstBytes=guests.get(pilots[1].id).seconds[0];
    while(!s.result&&s.tick<60*seconds){
        if(s.tick%2===0)for(const seat of s.squad.seats)command(s,seat);
        const before=performance.now();
        s.step();
        const step=performance.now()-before;
        steps.push(step);
        const cost=!s.result && s.tick%3===0?snapshot():0;
        combined.push(step+cost);
    }
    const duration=s.tick/60;
    const rows=[...guests.values()].map(({seconds,loss,...g})=>{
        const bytes=g.motion+g.reliable;
        return {...g,bytes,bytesPerSecond:bytes/duration,peakSecond:Math.max(...seconds),
            steadyBps:seconds.slice(1,Math.floor(duration)).reduce((sum,v)=>sum+v,0)/Math.max(1,Math.floor(duration)-1),
            loss:loss.map(({reader,...report})=>report)};
    });
    sim.close();
    assert.ok(peakShots>0,'No projectiles in level '+level);
    return {level,seed,site:RUN_WAVES[level-1].site,seconds:duration,frames,firstBytes,
        ships:pilots.map(p=>p.save.player.shipId),groups:s.runBattle.group,cleared:s.result?.cleared,
        peakActors,meanActors:actorSamples/frames,peakShots,meanShots:shotSamples/frames,peakMissiles,
        stepMs:summary(steps),snapshotMs:summary(publish),sendMs:summary(send),combinedMs:summary(combined),decodeMs:summary(decode),
        shotsByOwner,hostBytesPerSecond:rows.reduce((total,row)=>total+row.bytesPerSecond,0),events,guests:rows};
}

const original=Math.random,results=[],hostOnly=process.env.VR_HOST_COST==='1';
try{
    for(const level of levels){
        const result=await (hostOnly?measureHost:measure)(level);
        results.push(result);
        console.log(JSON.stringify(result));
        writeFileSync(out+(hostOnly?'/host-cost.json':'/report.json'),JSON.stringify(results,null,2)+'\n');
    }
}finally{Math.random=original;}
