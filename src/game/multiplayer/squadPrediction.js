import {Quaternion} from 'three';
import {stepPilotFlight} from './pilotFlight.js';
import {MATCH_STEP} from './matchTiming.js';

const STEP_MS=MATCH_STEP*1000, REPLAY_MS=150, STALE_MS=200, BLEND_MS=100;
const identity=new Quaternion();
const remaining=age=>Math.max(0,Math.min(1,1-age/BLEND_MS));

// Drop-in LocalTurn for a Squadron guest. Only the displayed pose belongs
// to the predictor. Health, energy, weapons, contacts and every other ship
// remain on the host. Never integrate into the last snapshot or save arrays.
export class SquadPrediction {
    pose={
        position:new Float64Array(3),velocity:new Float64Array(3),
        rotation:new Float64Array(4),angularVelocity:new Float64Array(3),
        energy:0,throttle:0,afterburning:false,
    };
    history=[];
    offset=new Float64Array(3);
    turnOffset=new Quaternion();
    view=new Quaternion();
    scratch=new Quaternion();
    controls={};
    active=false;
    arrival=-Infinity;
    stepTime=-Infinity;

    sent(packet,now) {
        if(!this.active || packet.life!==this.life)return;
        // MatchFlight issues a fresh packet per sample, including immediate
        // edge packets between the regular 30 Hz held samples.
        this.history.push({packet,now});
        if(this.history.length>24)this.history.shift();
    }

    step(stats,input,throttleSet) {
        const c=this.controls;
        c.pitch=input.pitch;c.yaw=input.yaw;c.roll=input.roll;
        c.throttleDelta=Math.max(-.88,Math.min(.88,input.throttleDelta??0));
        c.throttleSet=throttleSet;
        c.afterburner=input.afterburner;c.flightAssist=input.flightAssist;
        stepPilotFlight(this.pose,stats,c,MATCH_STEP);
    }

    replay(stats,now) {
        const history=this.history;
        if(!history.length)return;
        // Count elapsed steps cumulatively. Rounding each packet duration
        // separately double-counts short taps and drifts at 90/120 Hz.
        const start=Math.max(history[0].now,now-REPLAY_MS);
        let done=0,edge;
        for(let i=0;i<history.length;i++){
            const {packet}=history[i];
            const until=history[i+1]?.now??now;
            if(until<start)continue;
            if(packet.throttleSet!==undefined)edge=packet.throttleSet;
            const steps=Math.round((until-start)/STEP_MS);
            while(done<steps){
                this.step(stats,packet,edge);
                edge=undefined;
                done++;
            }
        }
        this.pendingThrottle=edge;
    }

    reconcile(me,stats,now) {
        const active=!(me.deployTicks>0 || me.poweredDown || me.knockedOut || me.hull<=0);
        const reset=!active || !this.active || this.life!==me.life || now-this.arrival>STALE_MS;
        const {pose,offset,history}=this;
        if(reset){
            history.length=0;
            offset.fill(0);
            this.turnOffset.identity();
        }else{
            // Compare at the same display time, even between two RAF ticks.
            this.project(offset,now);
            this.orientation(now);
            while(history.length && history[0].packet.sequence<=me.ack)history.shift();
        }
        this.active=active;
        this.life=me.life;
        this.arrival=this.stepTime=now;
        this.pendingThrottle=undefined;
        if(!active)return;
        pose.position.set(me.position);pose.velocity.set(me.velocity);
        pose.rotation.set(me.rotation);pose.angularVelocity.set(me.angularVelocity);
        pose.energy=me.energy;pose.throttle=me.throttle;pose.afterburning=me.afterburning;
        if(reset)return;
        this.replay(stats,now);
        for(let i=0;i<3;i++)offset[i]-=pose.position[i];
        // Collisions, teleports and large corrections take effect immediately.
        if(Math.hypot(...offset)>=2)offset.fill(0);
        this.scratch.fromArray(pose.rotation);
        if(this.view.angleTo(this.scratch)>.35)this.turnOffset.identity();
        else this.turnOffset.copy(this.view).multiply(this.scratch.invert());
    }

    orientation(now) {
        this.view.copy(identity).slerp(this.turnOffset,remaining(now-this.arrival));
        return this.view.multiply(this.scratch.fromArray(this.pose.rotation));
    }

    draw(player,stats,actions,now) {
        if(!this.active || now-this.arrival>STALE_MS)return;
        if(actions.throttleSet!==undefined)this.pendingThrottle=actions.throttleSet;
        while(this.stepTime+STEP_MS<=now+1e-6){
            this.step(stats,actions,this.pendingThrottle);
            this.pendingThrottle=undefined;
            this.stepTime+=STEP_MS;
        }
        this.orientation(now).toArray(player.rotation);
        player.prevRotation?.set(player.rotation);
    }

    project(out,now) {
        const {position,velocity}=this.pose;
        const fraction=remaining(now-this.arrival);
        const dt=Math.max(0,Math.min(.05,(now-this.stepTime)*.001));
        for(let i=0;i<3;i++)out[i]=position[i]+velocity[i]*dt+this.offset[i]*fraction;
    }

    // Called after the ordinary interpolation pass. On deployment, knockout
    // or a network stall leave the camera on its authoritative track.
    samplePosition(player,now) {
        if(!this.active || now-this.arrival>STALE_MS)return;
        this.project(player.position,now);
        player.prevPosition?.set(player.position);
    }
}
