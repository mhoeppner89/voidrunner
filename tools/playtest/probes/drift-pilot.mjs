// Shared pilot for the scripted raid and the uninterrupted browser flight.
import { Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { fieldCombatSteering } from '../../../src/game/fieldCombatNav.js';
import { flightTurnAxes } from '../../../src/game/flightDynamics.js';
import { relativeIntercept } from '../../../src/game/weaponFlight.js';
import { WEAPONS } from '../../../src/game/weapons.js';
import { courseTo, nearestSite, pathLength } from '../../../src/game/multiplayer/driftCourse.js';
import { CONTACT_RANGE, GATE_CHARGE, MAJOR_SITES, cacheCommand, dist2, gateCommand,
    isSlip, remainingGateTime } from '../../../src/game/multiplayer/driftRules.js';
import {DEPLOYMENT_TICKS,MATCH_STEP} from '../../../src/game/multiplayer/matchWorld.js';

export const risks = ['cautious','typical','aggressive'];
const round = value => Math.round(value*100)/100;
export const clock = tick => round((tick-DEPLOYMENT_TICKS)*MATCH_STEP);
const vector = a => new Vector3().fromArray(a);
const nearest = (list,score) => {
    let best, low=Infinity;
    for(const entry of list){
        const d=score(entry);
        if(d<low){best=entry; low=d;}
    }
    return best;
};

// Each flight uses the public chart with its own instruments and steering
// scratch. Field steering reads nearby solid geometry, never other pilots.
// The first pocket is the one the cockpit selects on launch. Crew agree on
// a second wreck using friendly tracks. Rivals choose independently.
export class Pilot {
    constructor(seat,risk,fit,stats,env,trace=false,policy) {
        this.policy=policy;
        this.trace=trace;
        this.seat=seat;
        this.chart=fit.chart;
        this.env=env;
        this.hull={combatFit:{stats}};
        this.risk=risk;
        this.visits=risks.indexOf(risk)+1;
        this.result={seat,risk,discovery:null,pickup:null,hostile:null,call:null,green:null,
            wrecks:[],pickups:0,collisions:0};
    }

    route(me,dest,covered) {
        this.dest=dest.id;
        this.path=courseTo(this.chart,me.position,dest,covered).points.slice(1);
        this.searchAt=null;
        if(this.trace)console.error(this.now,me.id,'->',this.dest,this.path.length,'legs');
    }

    chooseWreck(me,crew,view) {
        const {chart,result}=this;
        if(!result.wrecks.length)return nearestSite(chart,me.position);
        const docket=this.policy==='nearby'?undefined:view.docket;
        const options=chart.sites.filter(s=>MAJOR_SITES.includes(s.id) && !result.wrecks.includes(s.id) && s.id!==docket?.breached);
        // Only a received manifest can divert this ship. Aggressive pilots
        // also investigate the opening transmission. Never inspect a vault.
        const heard=view.opening;
        const hot=this.risk==='aggressive' && ['rush','massacre','exchange','aftershock'].includes(heard?.id);
        const priority=options.find(s=>s.id===(hot?heard.site:docket?.bonded));
        if(priority && !(view.activity?.kind==='radiation' && view.activity.site===priority.id))return priority;
        if(crew.length>1)return nearest(options,s=>crew.reduce((d,p)=>d+Math.sqrt(dist2(p.position,s.position)),0));
        return nearest(options,s=>pathLength(courseTo(chart,me.position,s).points));
    }

    headOut(me,view,remaining) {
        const gates=view.gates.filter(g=>!isSlip(g) && !g.closed);
        const choices=gates.map(gate=>({gate,length:pathLength(courseTo(this.chart,me.position,gate).points)}));
        const reachable=choices.filter(({gate,length})=>remainingGateTime(gate,remaining)>length/40+GATE_CHARGE+10);
        const exit=nearest(reachable,c=>c.length)?.gate ?? gates.find(g=>!g.closesAt);
        if(!exit)return;
        this.departing=true;
        this.route(me,exit,this.risk==='cautious');
        // Approach on the chart's infield side. Separate the waiting ships
        // laterally, with all four tracks still inside the aperture.
        const axis=vector(exit.axis);
        const lateral=new Vector3().crossVectors(axis,new Vector3(0,1,0)).normalize();
        this.hold=vector(exit.position).addScaledVector(axis,145)
            .addScaledVector(lateral,[0,35,-35,65][this.seat]).toArray();
        this.through=vector(exit.position).addScaledVector(axis,-165).toArray();
        this.path[this.path.length-1]=this.hold;
    }

    navigate(me,crew,view,remaining,cargo) {
        if(!this.dest)this.route(me,this.chooseWreck(me,crew,view),false);
        if(!this.departing && (remaining<180 || me.hull<me.maxHull*.5))this.headOut(me,view,remaining);
        let gate=view.gates.find(g=>g.id===this.dest);
        if(gate?.closed){
            this.headOut(me,view,remaining);
            gate=view.gates.find(g=>g.id===this.dest);
        }
        const distance=p=>Math.sqrt(dist2(me.position,p));
        while(this.path.length>1 && distance(this.path[0])<42)this.path.shift();
        const point=this.path[0];
        if(this.path.length>1)return {point};
        if(gate){
            const action=gateCommand(gate,remaining,cargo);
            if(action==='cross' && distance(gate.position)<350){
                this.result.green??=this.now;
                return {point:this.through};
            }
            // Calling leaves the charge running. Spending the only cargo on a
            // shorter wait would leave the pilot with nothing to extract.
            const spend=action!=='burn' || cargo.length>1;
            const request=spend && distance(gate.position)<=CONTACT_RANGE && ['call','rush','burn','restart'].includes(action);
            return {point,hold:distance(point)<18,command:request?[gate.id,action]:undefined};
        }
        // Approach the chart mark before turning off the last leg. Search
        // for actual contacts, including a breach if someone beat us here.
        if(distance(point)>170 && this.searchAt===null)return {point};
        if(this.searchAt===null){
            this.searchAt=this.now;
            this.before=this.result.pickups;
            this.result.wrecks.push(this.dest);
        }
        const deep=(this.policy || this.risk==='aggressive' || view.docket?.bonded===this.dest) && MAJOR_SITES.includes(this.dest);
        const got=this.result.pickups-this.before;
        const loot=nearest(view.loot.filter(l=>l.site===this.dest),l=>distance(l.position));
        const cache=nearest(view.objects.filter(o=>o.contact && o.site===this.dest && !o.open &&
            (o.kind==='pallet' || o.kind==='vault')),o=>o.kind==='vault'?0:1);
        if(this.now-this.searchAt<24 && (got<1 || deep && got<2)){
            if(loot)return {point:loot.position};
            if(cache){
                const unlock=cacheCommand(cache,cargo,me.id)==='unlock';
                return {point:cache.position,shoot:!unlock,standOff:85,
                    command:unlock && distance(cache.position)<105?[cache.id,'unlock']:undefined};
            }
            if(distance(point)>45 && !got)return {point};
        }
        if(this.result.wrecks.length<this.visits)this.route(me,this.chooseWreck(me,crew,view),this.risk==='typical');
        else this.headOut(me,view,remaining);
        return {point:this.path[0]};
    }

    fly(frame,me,view,cargo) {
        this.now=clock(frame.tick);
        const allies=[], enemies=[];
        for(const actor of frame.actors){
            if(actor===me || me.team && actor.team===me.team)allies.push(actor);
            else enemies.push(actor);
        }
        const enemy=nearest(enemies,a=>dist2(me.position,a.position));
        if(enemy)this.result.hostile??=this.now;
        if(view.loot.length || view.objects.some(o=>o.contact && o.kind!=='decoy'))this.result.discovery??=this.now;
        if(view.docket)this.result.docket??=this.now;
        const leg=this.navigate(me,allies,view,frame.remainingSeconds,cargo);
        const pos=vector(me.position), goal=vector(leg.point);
        const pose=new Quaternion().fromArray(me.rotation), nose=new Vector3(0,0,-1).applyQuaternion(pose);
        const heading=goal.clone().sub(pos), distance=heading.length();
        heading.normalize();
        const ship=Object.assign(this.hull,me,{burning:me.afterburning});
        const stats=ship.combatFit.stats;
        const weapon=WEAPONS[me.weaponId];
        const target=enemy && !leg.shoot && dist2(enemy.position,me.position)<weapon.range**2 ? enemy : null;
        let fire=leg.shoot && distance<weapon.range && nose.dot(heading)>.999;
        const nav=fieldCombatSteering(this.env,ship,goal,heading,3*MATCH_STEP,heading,false);
        if(target){
            const aim=new Vector3();
            if(Number.isFinite(relativeIntercept(pos,target.position,me.velocity,target.velocity,weapon.speed,aim))){
                aim.normalize();
                if(leg.hold)heading.copy(aim);
                fire=nose.dot(aim)>.996;
            }
        }
        const alignment=nose.dot(heading);
        const burn=!leg.hold && distance>500 && nav.canBoost && alignment>.98 && me.energy>15 &&
            (this.risk==='aggressive' || enemies.length>0);
        const desired=new Quaternion().setFromUnitVectors(nose,heading).multiply(pose);
        const axes=flightTurnAxes(pose,vector(me.angularVelocity),desired,stats,true,burn,undefined,2,new Vector3());
        const stop=Math.max(0,distance-(leg.standOff??0));
        const speed=Math.min(nav.speedLimit,stop,Math.sqrt(1.7*stats.acceleration*stop));
        const throttle=leg.hold ? 0 : Math.max(0,Math.min(1,(alignment-.45)*2))*Math.min(1,speed/stats.maxSpeed);
        const packet={sequence:frame.tick,life:me.life,pitch:axes.x,yaw:-axes.y,roll:-axes.z,
            throttleSet:throttle,afterburner:burn,fire:!!fire,targetId:target?.id??null,
            missile:!!target && me.targetId===target.id && me.lockProgress>=1 && fire};
        return {packet,command:leg.command};
    }
}
