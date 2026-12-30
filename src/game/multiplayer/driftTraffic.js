import {Quaternion,Vector3} from '../../../vendor/three.module.min.js';
import {seededRandom} from '../random.js';
import {courseTo,nearestSite,pathLength} from './driftCourse.js';
import {CONTACT_RANGE,CORE_SECONDS,GATE_CHARGE,GATE_PICKUP_RANGE,HARDWARE_RADIUS,HOLD,MAJOR_SITES,
    cacheCommand,cargoValue,dist2,gateCommand,isSlip,km,remainingGateTime,replaceable} from './driftRules.js';
import {DRIFT_CARGO} from './driftHangar.js';
import {DriftDuty,ScavengerBrief,irradiated,openCourse,outOfRadiation,weatherCourse} from './driftAi.js';

const axis=new Vector3(),delta=new Vector3(),spot=new Vector3(),eye=new Vector3();
const UP=new Vector3(0,1,0),pose=new Quaternion();
const beats = {
    wisp:['carrier','northwest','B','west','battleship'],
    brick:['east','southeast','battleship','carrier'],
    quill:['battleship','southwest','west','carrier'],
    comet:['east','C','battleship','carrier','A','northeast'],
};
// Quill flies the heavy wing with Rook. Kite and Comet scout alone.
const WINGMAN='bot:brick', LEADER='bot:quill';
const SIGHTING=4;

// Times are flight seconds since the drop. `items` and `value` are what a
// scavenger came for, `latest` is when they stop pushing their luck.
const TEMPERS = [
    {id:'cautious',items:2,value:300,earliest:110,latest:270,nerve:260,patience:15,retreat:.65,major:900,sweeps:false},
    {id:'steady',items:3,value:750,earliest:270,latest:480,nerve:420,patience:28,retreat:.45,major:0,sweeps:true},
    {id:'greedy',items:4,value:1500,earliest:400,latest:660,nerve:600,patience:45,retreat:.35,major:-1300,sweeps:true},
];

export function rivalTemper(match,slot) {
    const draw=seededRandom(`${match.seed}:${match.round}:scavengers`);
    return TEMPERS[(Math.floor(draw()*3)+slot*(draw()<.5?1:2))%3];
}

// Real actors with their own receivers. A Talon knows its beat, what it has
// sensed and what a wingmate called in. A scavenger works from its own survey
// and the public chart, and uses the same commands as a pilot.
export class DriftTraffic {
    constructor(raid,actor,slot){
        this.raid=raid;
        this.id=actor.id;
        this.slot=slot;
        this.raider=actor.team!=='talons';
        const {match}=raid.world;
        this.rng=seededRandom(`${match.seed}:${match.round}:${actor.id}:traffic`);
        // Read by the flight controls each tick: throttle fraction, the range
        // to stop at, and the clamp to shoot once the nose is on it.
        this.pace=1;
        this.hold=0;
        this.clamp=undefined;
        this.running=false;
        this.nextSweep=(18+slot*3)*60;
        this.track=new Vector3();
        this.search=new Vector3();
        this.course=new Vector3();
        this.report=new Vector3();
        this.reportCourse=new Vector3();
        this.reportAt=Infinity;
        this.until=0;
        this.priority=0;
        this.leg=0;
        this.nextCall=0;
        this.deadline=0;
        if(this.raider){
            this.temper=rivalTemper(match,slot);
            this.visited=new Set();
            this.effort=new Map();
            this.avoid=new Vector3();
            this.avoidUntil=this.fleeUntil=this.nextFright=0;
            this.fightAt=this.foughtUntil=this.breakUntil=0;
            if(raid.director)this.brief=new ScavengerBrief(raid,this,actor);
        }else{
            this.anchor=new Vector3();
            this.engagedUntil=this.standDown=this.noiseUntil=0;
            this.beat=beats[actor.id.slice(4)];
            // The heavy wing inspects a capital first. Scouts start on a
            // major wreck or an exit lane, then check the outer frigates.
            // A real sighting or a noise can redirect any patrol at once.
            const opening=this.rng();
            if(actor.id===LEADER)this.index=this.beat.indexOf(opening<.5?'battleship':'carrier');
            else{
                this.index=Math.floor(opening*this.beat.length);
                const first=this.beat[this.index];
                if(!MAJOR_SITES.includes(first) && !raid.sector.gates.some(g=>g.id===first))this.index=0;
            }
            if(raid.director){
                this.effort=new Map();
                this.duty=new DriftDuty(raid,this);
            }
        }
    }

    // A sound fades into a direction with distance. Investigate roughly where
    // it came from. A sighting by eye is exact, and outranks any noise.
    investigate(position,seconds,priority){
        const {world}=this.raid;
        if(world.tick<this.until && this.priority>priority)return;
        if(this.duty?.declines(position,priority))return;
        const from=world.match.players.get(this.id)?.actor?.position;
        // One noise is a job for the closest patrol. The others keep their
        // beat until somebody calls a sighting or hears more from the place.
        if(!this.raider && from && priority===2 && this.covered(from,position))return;
        delta.fromArray(position);
        if(from && priority<SIGHTING){
            const error=Math.min(260,Math.sqrt(dist2(from,position))*.14);
            delta.x+=(this.rng()*2-1)*error;
            delta.y+=(this.rng()*2-1)*error*.5;
            delta.z+=(this.rng()*2-1)*error;
        }
        this.course.set(0,0,0);
        this.begin(delta,seconds,priority);
        this.callIn(from,seconds,priority);
    }

    // Open radio and noise, as heard by an independent pilot.
    overhear(kind,position){this.brief?.overhear(kind,position);}

    // The parties to an exchange hold their fire.
    pact(id){
        if(this.brief)return this.brief.pact(id);
        return !!this.duty?.board.meeting?.pact(this.id,id);
    }

    covered(from,position){
        const {tick,match}=this.raid.world;
        const own=Math.sqrt(dist2(from,position));
        const repeated=tick<this.noiseUntil && tick>this.noiseFrom && dist2(this.noiseAt,position)<700**2;
        if(!repeated){
            this.noiseAt=[...position];
            // The clamp and the breach are the same disturbance.
            this.noiseFrom=tick+10*60;
        }
        this.noiseUntil=tick+75*60;
        if(repeated || own<800)return false;
        for(const mate of this.raid.traffic.values()){
            if(mate===this || mate.raider || this.paired(mate) || mate.duty?.declines(position,2))continue;
            const actor=match.players.get(mate.id)?.actor;
            if(actor && !actor.targetId && Math.sqrt(dist2(actor.position,position))<own)return true;
        }
        return false;
    }

    paired(mate){return (mate.id===LEADER||mate.id===WINGMAN) && (this.id===LEADER||this.id===WINGMAN);}

    begin(position,seconds,priority){
        this.track.copy(position);
        this.search.copy(position);
        this.leg=0;
        this.priority=priority;
        this.until=this.raid.world.tick+seconds*60;
    }

    // Wing radio carries one fix with a short delay. It never repeats a call
    // it received, so a report cannot travel across the entire graveyard.
    callIn(from,seconds,priority){
        const {tick}=this.raid.world;
        // A sighting or a gate call brings the wing. A lone noise stays with
        // the pair that went to look.
        if(this.raider || !from || priority<SIGHTING && tick<this.nextCall)return;
        this.nextCall=tick+240;
        for(const mate of this.raid.traffic.values()){
            if(mate===this || mate.raider)continue;
            const actor=this.raid.world.match.players.get(mate.id)?.actor;
            if(!actor)continue;
            const pair=this.paired(mate);
            const range=delta.fromArray(actor.position).distanceTo(this.track);
            if(this.duty?.shortRadio && (dist2(actor.position,from)>1000**2 || this.blocked(eye.fromArray(from),spot.fromArray(actor.position))))continue;
            if(!pair && priority<3 || range>(pair?3600:2200) || mate.reportAt<Infinity && mate.reportPriority>priority)continue;
            mate.report.copy(this.track);
            mate.reportCourse.copy(this.course);
            mate.reportSeconds=Math.max(seconds,range/actor.stats.maxSpeed+16);
            mate.reportPriority=priority;
            // Keep the original delay when another update arrives first.
            mate.reportAt=Math.min(mate.reportAt,tick+90+(mate.slot%4)*25);
        }
    }

    sweep(actor,command){
        const {tick}=this.raid.world;
        const {receiver}=actor;
        this.command=command;
        this.pace=1;
        this.hold=0;
        this.clamp=undefined;
        this.running=false;
        command.radarPulse=false;
        if(this.raider)return;
        if(tick>=this.reportAt){
            this.reportAt=Infinity;
            if((tick>=this.until || this.reportPriority>=this.priority)
                && !this.duty?.declines(this.report.toArray(),this.reportPriority)){
                this.course.copy(this.reportCourse);
                this.begin(this.report,this.reportSeconds,this.reportPriority);
            }
        }
        if(receiver.warning && this.warning!==receiver.warning){
            this.warning=receiver.warning;
            delta.fromArray(this.warning.direction).multiplyScalar(900);
            this.investigate(axis.fromArray(actor.position).add(delta).toArray(),18,1);
        }
        if(tick>=this.nextSweep && !actor.targetId && !this.duty?.quiet && !this.lead(actor)){
            this.nextSweep=tick+(22+this.slot*4)*60;
            command.radarPulse=true;
        }
    }

    lead(actor){
        if(this.duty)return this.duty.lead(actor);
        if(actor.id!==WINGMAN)return;
        const leader=this.raid.world.match.players.get(LEADER);
        return leader?.alive && leader.actor || undefined;
    }

    blocked(from,to){return this.raid.world.session.lineBlocked(from,to);}

    // Follow the charted corridors. Returns true on arrival or after giving
    // up. The time limit covers the course at an ordinary cruise.
    travel(actor,site,out,radius,covered){
        const {tick}=this.raid.world;
        // No headway on a long leg. Try the other lane from here.
        const stuck=this.raid.director && this.route && this.destination===site.id
            && tick-this.progressAt>18*60 && dist2(actor.position,this.route[this.i])>=600**2;
        if(stuck){
            this.route=undefined;
            this.detour=!this.detour;
        }else if(this.destination!==site.id)this.detour=false;
        if(this.detour)covered=!covered;
        if(this.destination!==site.id || !this.route){
            this.destination=site.id;
            this.progressAt=tick;
            this.route=courseTo(this.raid.chart,actor.position,site,covered).points;
            if(this.raid.director){
                this.route=weatherCourse(this.raid,this.route,
                    ()=>courseTo(this.raid.chart,actor.position,site,!covered).points);
                if(stuck || !this.departed)this.route=openCourse(this.raid,this.route,site,covered);
                this.departed=true;
            }
            this.i=1;
            this.closest=Infinity;
            this.deadline=tick+(25+pathLength(this.route)/actor.stats.maxSpeed*2)*60;
        }
        out.fromArray(this.route[this.i]);
        const range=Math.sqrt(dist2(actor.position,this.route[this.i]));
        if(range<this.closest-40){this.closest=range;this.progressAt=tick;}
        // A charted mouth can sit inside drifting wreckage. Circle it once,
        // then fly on to the next point.
        if(range<(this.i<this.route.length-1 ? Math.min(185,radius) : radius) || range<600 && tick-this.progressAt>12*60){
            this.closest=Infinity;
            this.i++;
        }
        if(this.i===this.route.length || tick>=this.deadline){
            this.route=undefined;
            return true;
        }
        return false;
    }

    goal(actor,out,enemy){
        return this.raider ? this.scavenge(actor,out,enemy) : this.guard(actor,out,enemy);
    }

    guard(actor,out,enemy){
        const {tick}=this.raid.world;
        const {duty}=this;
        if(enemy && this.pact(enemy.id))enemy=undefined;
        if(duty && tick/60>=(actor.combatThreatUntil??0) && irradiated(this.raid,actor.position)){
            this.until=0;
            this.route=undefined;
            return outOfRadiation(this.raid,actor.position,out);
        }
        if(enemy && duty?.waits(actor,enemy))return duty.goal(actor,out) ?? out.fromArray(actor.position);
        if(enemy && this.pressing(actor,enemy)){
            if(!actor.patrolMemoryActive && actor.receiver.tracks.has(enemy.id)){
                // Remember this fix and the heading seen with it. Losing sight
                // freezes both for the search and for every wingmate.
                this.begin(delta.fromArray(enemy.position),30,SIGHTING);
                this.course.fromArray(enemy.velocity);
                if(tick>=this.nextCall)this.callIn(actor.position,30,SIGHTING);
            }
            return this.swingWide(actor,out);
        }
        if(tick<this.until && this.hunt(actor,out))return out;
        const leader=this.lead(actor);
        if(leader){
            // Trail through water the leader has already flown.
            delta.fromArray(leader.velocity);
            if(delta.lengthSq()<25)delta.set(0,0,-1).applyQuaternion(pose.fromArray(leader.rotation));else delta.normalize();
            return out.fromArray(leader.position).addScaledVector(delta,-120).addScaledVector(UP,35);
        }
        // Run the engines low so the patrol can still listen. The leader
        // eases off further when Rook has dropped back.
        this.pace=.72;
        if(actor.id===LEADER){
            const mate=this.raid.world.match.players.get(WINGMAN);
            if(mate?.alive && mate.actor && dist2(mate.actor.position,actor.position)>550**2)this.pace=.45;
        }
        if(duty?.goal(actor,out))return out;
        // The interceptors patrol the departure lanes too. They turn
        // short of the aperture instead of parking a hull inside a gate.
        let id=this.beat[this.index];
        let gate=this.raid.sector.gates.find(g=>g.id===id);
        for(let i=0;gate?.closed || duty && i<this.beat.length && this.unsafe(id);i++){
            this.index=(this.index+1)%this.beat.length;
            id=this.beat[this.index];
            gate=this.raid.sector.gates.find(g=>g.id===id);
        }
        const site=gate??this.raid.chart.sites.find(s=>s.id===id);
        if(this.travel(actor,site,out,gate?520:185,this.slot%2===0))
            this.index=(this.index+1)%this.beat.length;
        return out;
    }

    unsafe(id){
        const place=this.raid.sector.gates.find(g=>g.id===id)??this.raid.chart.sites.find(s=>s.id===id);
        return irradiated(this.raid,place.position);
    }

    // Talons drive a thief off the wrecks. They don't cross the graveyard
    // behind one who only runs, but a shot back or a close pass renews it.
    pressing(actor,enemy){
        const {tick}=this.raid.world;
        const struck=tick/60<(actor.combatThreatUntil??0);
        // A minute without a result leaves the wrecks unguarded.
        const dragging=tick<this.engagedUntil && tick-this.engagedAt>70*60;
        if(tick<this.standDown)return struck && !dragging
            || !actor.patrolMemoryActive && dist2(actor.position,enemy.position)<180**2;
        if(tick>=this.engagedUntil){
            this.anchor.fromArray(actor.position);
            this.engagedAt=tick;
        }
        this.engagedUntil=tick+12*60;
        if(!dragging && (struck || delta.fromArray(actor.position).distanceToSquared(this.anchor)<950**2))return true;
        for(const mate of this.raid.traffic.values()){
            if(mate!==this && !this.paired(mate))continue;
            mate.standDown=tick+25*60;
            mate.until=0;
            mate.reportAt=Infinity;
        }
        return false;
    }

    supported(){
        const {tick}=this.raid.world;
        for(const mate of this.raid.traffic.values()){
            if(mate===this || mate.raider || tick>=mate.engagedUntil || tick<mate.standDown)continue;
            if(mate.engagedAt<this.engagedAt || mate.engagedAt===this.engagedAt && mate.slot<this.slot)return true;
        }
        return false;
    }

    // One ship presses. A wingmate who joins an existing fight first circles
    // to the open flank, so a lone pilot has time to answer or break away.
    swingWide(actor,out){
        const {tick}=this.raid.world;
        if(tick/60<(actor.combatThreatUntil??0) || tick-this.engagedAt>11*60)return;
        const from=eye.fromArray(actor.position);
        const range=from.distanceTo(this.track);
        if(range<190)return;
        if(!this.supported())return;
        axis.subVectors(this.track,from).cross(UP);
        if(axis.lengthSq()<1)return;
        out.copy(this.track).addScaledVector(axis.normalize(),this.slot%2?420:-420);
        return this.blocked(from,out) ? undefined : out;
    }

    // Arrive from separate bearings, then fan out along the last heading and
    // to both sides. The track itself never moves without a fresh report.
    hunt(actor,out){
        const {tick}=this.raid.world;
        const from=eye.fromArray(actor.position);
        if(this.leg===0 && from.distanceToSquared(this.track)>420**2){
            const flank=[0,1,-1,.5][this.slot%4]*190;
            axis.subVectors(this.track,from).cross(UP);
            if(axis.lengthSq()>1)out.copy(this.track).addScaledVector(axis.normalize(),flank);
            else out.copy(this.track);
            // The clear-side test runs at 5 Hz and only while closing in.
            if(tick%12===0)this.flankClear=!flank || !this.blocked(this.track,out);
            if(!this.flankClear)out.copy(this.track);
            return true;
        }
        if(from.distanceToSquared(this.search)<130**2 || this.leg && tick>=this.legUntil){
            if(this.leg===0){
                this.until=Math.max(this.until,tick+24*60);
                this.command.radarPulse=!this.lead(actor);
            }
            if(++this.leg>4){this.until=0;return false;}
            axis.copy(this.course).setY(0);
            if(axis.lengthSq()<25)axis.subVectors(this.track,from).setY(0);
            if(axis.lengthSq()<1)axis.set(1,0,0);
            axis.normalize().applyAxisAngle(UP,(this.slot%4)*2.1+(this.leg-1)*1.3);
            spot.copy(this.track).addScaledVector(axis,this.leg%2?430:300);
            if(!this.blocked(from,spot))this.search.copy(spot);
            this.legUntil=tick+9*60;
        }
        this.pace=this.leg?.8:1;
        out.copy(this.search);
        return true;
    }

    // --- independent scavengers ---

    danger(actor,position){
        this.avoid.copy(position);
        this.avoidUntil=this.raid.world.tick+90*60;
        this.route=this.next=this.site=undefined;
    }

    scavenge(actor,out,enemy){
        const {world,surveys}=this.raid;
        const {tick,match}=world;
        const pilot=match.players.get(actor.id);
        const survey=surveys.get(actor.id);
        const {cargo}=pilot.sortie;
        const {temper}=this;
        const time=tick/60;
        this.started??=match.remainingSeconds;
        const flown=this.started-match.remainingSeconds;
        const health=actor.hull/actor.maxHull;
        if(enemy && enemy.id===this.truce && tick<this.truceUntil)enemy=undefined;
        const struck=time<(actor.combatThreatUntil??0);
        const {brief}=this;
        if(brief){
            brief.before(actor,pilot,struck);
            if(enemy && brief.pact(enemy.id))enemy=undefined;
        }
        const visible=enemy && !actor.patrolMemoryActive;
        const range=enemy ? Math.sqrt(dist2(actor.position,enemy.position)) : Infinity;

        if(!this.leaving && (match.remainingSeconds<=235 || health<temper.retreat || flown>=temper.latest
            || flown>=temper.earliest && cargo.length>=temper.items && cargoValue(cargo)>=temper.value))
            this.leaving=true;
        if(visible && (struck || range<1300) && tick>=this.nextFright){
            this.nextFright=tick+120;
            this.danger(actor,delta.fromArray(enemy.position));
        }
        if(!enemy && tick%30===0 && !brief?.busy)this.listen(actor);
        const exit=this.leaving && this.exit(actor,pilot,survey);
        // Finish a crossing ahead of a fight. Otherwise a healthy pilot turns
        // on a pursuer, while a hurt one keeps running for the gate.
        const committed=exit && exit.cycle && dist2(actor.position,exit.position)<700**2
            && (exit.cycle.open || exit.cycle.until-tick<240);
        const outnumbered=enemy && this.patrolsInSight(actor)>1;
        const steady=health>=temper.retreat && !outnumbered
            && (temper.id==='greedy' || actor.shield>actor.maxShield*.25);
        // Turning away inside gun range only offers the engines.
        const cornered=visible && range<(outnumbered?160:330);
        if(enemy && !committed && tick>=this.breakUntil && (cornered || steady && (struck || visible && range<temper.nerve))){
            if(tick>=this.foughtUntil)this.fightAt=tick;
            this.foughtUntil=tick+15*60;
            if(tick-this.fightAt<temper.patience*60)return;
            // An even fight earns nothing. Break it off and make distance.
            this.breakUntil=tick+30*60;
            this.fleeUntil=tick+22*60;
            this.refuge=undefined;
        }
        if(exit)return this.leave(actor,pilot,exit,out,enemy);
        if(visible && range<1300)this.fleeUntil=tick+12*60;
        if(tick<this.fleeUntil)return this.slipAway(actor,out,this.avoid);
        return brief?.goal(actor,out) ?? this.work(actor,pilot,survey,out);
    }

    // A patrol flying together shows up as a coarse return long before either
    // hull can be tracked. A careful pilot moves on at the first smudge.
    listen(actor){
        const {tick}=this.raid.world;
        const {returns,warning}=actor.receiver;
        const reach={cautious:1500,steady:1150,greedy:750}[this.temper.id];
        for(const echo of returns){
            if(echo.ghost)continue;
            const range=Math.sqrt(dist2(echo.position,actor.position));
            if(range>reach || dist2(echo.position,actor.position)<1)continue;
            this.danger(actor,delta.fromArray(echo.position));
            this.fleeUntil=tick+(range<900?9:4)*60;
            return;
        }
        if(warning && warning!==this.warning){
            this.warning=warning;
            if(this.temper.id==='greedy')return;
            // Only a direction. Assume the other ship is a short flight away.
            delta.fromArray(warning.direction).multiplyScalar(900);
            this.danger(actor,axis.fromArray(actor.position).add(delta));
        }
    }

    // Only hulls on this pilot's own scope count.
    patrolsInSight(actor){
        let count=0;
        for(const id of actor.receiver.tracks)if(!this.brief?.pact(id) && this.raid.world.match.players.get(id)?.team==='talons')count++;
        return count;
    }

    // Put a charted wreck between both ships. Nothing here reads a contact
    // after the receiver has lost it.
    slipAway(actor,out,threat){
        if(!this.refuge || this.raid.world.tick>=this.refugeUntil){
            let best=-Infinity;
            for(const site of this.raid.chart.sites){
                const near=Math.sqrt(dist2(site.position,actor.position));
                if(near<350 || this.brief && irradiated(this.raid,site.position))continue;
                const score=spot.fromArray(site.position).distanceTo(threat)*1.4-near;
                if(score>best){best=score;this.refuge=site;}
            }
            this.refugeUntil=this.raid.world.tick+15*60;
        }
        this.running=true;
        return out.fromArray(this.refuge.position);
    }

    // One physical task at a time: a visible crate, then hardware this pilot
    // has already found, a close transmitter and finally the next wreck.
    work(actor,pilot,survey,out){
        const {tick}=this.raid.world;
        const {cargo}=pilot.sortie;
        const crate=this.crate(actor,cargo,survey,900);
        if(crate)return out.fromArray(crate.position);
        const machine=this.machine(actor,cargo,survey);
        if(machine)return this.operate(actor,cargo,machine,out);
        if(this.site){
            if(this.lookAround(actor,survey,out))return out;
            this.site=undefined;
        }
        this.next??=this.nextSite(actor,survey);
        this.pace=this.temper.id==='cautious'?.8:1;
        if(this.travel(actor,this.next,out,150,this.temper.id!=='greedy')){
            this.site=this.next;
            this.next=undefined;
            this.visited.add(this.site.id);
            this.lookUntil=tick+40*60;
            this.command.radarPulse=this.temper.sweeps && this.rng()<.6;
        }
        return out;
    }

    // A crate behind machinery or down a blocked bay should not hold a pilot
    // for the rest of the raid. Time spent counts across interruptions.
    attempt(id,seconds){
        const spent=(this.effort.get(id)??0)+1;
        this.effort.set(id,spent);
        return spent<=seconds*60;
    }

    crate(actor,cargo,survey,range){
        let found,best=range*range;
        for(const l of survey.loot){
            if(this.effort.get(l.id)>45*60 || cargo.length>=HOLD && replaceable(cargo,l.item)<0)continue;
            const d=dist2(actor.position,l.position)/(1+DRIFT_CARGO[l.item].price/900);
            if(d<best){best=d;found=l;}
        }
        return found && this.attempt(found.id,45) ? found : undefined;
    }

    machine(actor,cargo,survey){
        const {tick}=this.raid.world;
        // A full hold still leaves room to trade cells for something better.
        if(cargo.length>=HOLD && !cargo.some(id=>DRIFT_CARGO[id].price<=240))return;
        let found,best=1300**2;
        for(const o of survey.objects){
            if(o.open || o.kind==='decoy' || this.effort.get(o.id)>80*60 || o.working && o.working!==actor.id)continue;
            if(this.temper.id==='cautious' && o.kind==='vault')continue;
            // Nobody works on a sealed hull panel or under a live gun.
            if(o.kind==='bay' || o.kind==='sentry' && (o.active || this.temper.id!=='greedy'))continue;
            if(tick<this.avoidUntil && this.avoid.distanceToSquared(spot.fromArray(o.position))<900**2)continue;
            const d=dist2(actor.position,o.position)*(o.id===this.task?.5:1);
            if(d<best){best=d;found=o;}
        }
        this.task=found?.id;
        return found && this.attempt(found.id,80) ? found : undefined;
    }

    operate(actor,cargo,object,out){
        const radius=HARDWARE_RADIUS[object.kind];
        const range=Math.sqrt(dist2(actor.position,object.position));
        const verb=cacheCommand(object,cargo,actor.id);
        out.fromArray(object.position);
        const {tick}=this.raid.world;
        if(this.checked!==object || tick%6===0){
            this.checked=object;
            this.exposed=!this.blocked(eye.fromArray(actor.position),out);
        }
        // Hold off only with a clear line. Otherwise keep edging around.
        this.hold=this.exposed?radius+95:radius+18;
        if(verb==='power' || verb==='working'){
            // Four to eight seconds alongside. Leaving, or losing sight of the
            // panel, interrupts the job through the ordinary salvage rules.
            if(this.exposed)this.hold=Math.min(radius+42,96);
            if(verb==='power' && range<106)this.raid.activate(actor.id,object.id,verb);
            return out;
        }
        // A key opens another way out, so scavengers shoot the clamps.
        if(range<radius+240 && this.exposed){
            this.clamp=object;
            this.clampCone=Math.cos(Math.atan(radius*.6/range));
        }
        return out;
    }

    // Follow a transmitter only from the bearing on the cockpit. Range stays
    // unknown. Moving abeam gives the receiver a fresh bearing.
    lookAround(actor,survey,out){
        const {tick}=this.raid.world;
        if(tick>=this.lookUntil)return false;
        const {signal}=survey;
        if(!signal)return false;
        if(this.signal!==signal){
            this.signal=signal;
            this.waypoint=eye.fromArray(signal.origin).addScaledVector(delta.fromArray(signal.direction),380).toArray();
        }
        if(dist2(actor.position,this.waypoint)<70**2)return false;
        out.fromArray(this.waypoint);
        this.pace=.75;
        return true;
    }

    nextSite(actor,survey){
        const {tick}=this.raid.world;
        const {activity}=this.raid.sector;
        let best=Infinity,site;
        if(this.visited.size>=this.raid.chart.sites.length)this.visited.clear();
        const here=nearestSite(this.raid.chart,actor.position).id;
        for(const s of this.raid.chart.sites){
            if(this.visited.has(s.id) || s.id===here && this.visited.size)continue;
            let cost=km(actor.position,s.position)+this.rng()*500;
            if(MAJOR_SITES.includes(s.id))cost+=this.temper.major;
            if(activity?.site===s.id)cost+=this.temper.id==='greedy'?-1500:this.temper.id==='cautious'?1500:0;
            if(tick<this.avoidUntil && this.avoid.distanceToSquared(spot.fromArray(s.position))<1300**2)cost+=2600;
            if(this.brief)cost+=this.brief.bias(s);
            if(cost<best){best=cost;site=s;}
        }
        if(site)return site;
        this.visited.clear();
        return this.raid.chart.sites.find(s=>s.id!==here);
    }

    // Closing times are on every chart. A running cycle only counts after
    // this receiver has heard the call.
    exit(actor,pilot,survey){
        const {world,sector,exits}=this.raid;
        const {tick,match}=world;
        if(tick<this.gateCheck && !this.gate?.closed)return this.gate;
        this.gateCheck=tick+60;
        const {cargo,intel}=pilot.sortie;
        let best=Infinity,found;
        const consider=gate=>{
            const slip=isSlip(gate);
            const flight=Math.sqrt(dist2(actor.position,gate.position))/actor.stats.maxSpeed*1.15;
            const cycle=(slip ? gate.owner===actor.id : survey.heard.has(gate.id))?gate.cycle:undefined;
            const left=remainingGateTime(gate,match.remainingSeconds);
            let wait=slip?6:GATE_CHARGE;
            if(cycle){
                const seconds=(cycle.until-tick)/60;
                wait=cycle.open ? flight+4<seconds ? 0 : seconds+GATE_CHARGE : Math.max(0,seconds-flight);
            }else if(!slip && left<flight+GATE_CHARGE+6 && cargo.includes('core'))wait=CORE_SECONDS;
            // A dead gate has to be seen up close before a pilot plans for it.
            if(!slip && gate.fault && this.brief?.faults.has(gate.id))wait+=10;
            if(gate.closed || left<flight+wait+5)return;
            let cost=flight+wait-(gate===this.gate?12:0);
            if(tick<this.avoidUntil && this.avoid.distanceToSquared(spot.fromArray(gate.position))<1100**2)cost+=35;
            if(this.brief && !slip)cost+=this.brief.gateCost(gate);
            if(cost<best){best=cost;found=gate;}
        };
        for(const gate of sector.gates)consider(gate);
        if(cargo.includes('cipher') || exits.slots.get('D')?.owner===actor.id || exits.slots.get('E')?.owner===actor.id){
            for(const slip of exits.slots.values()){
                if(intel.includes(slip.id) && (!survey.visible.has(slip.id) || !slip.owner || slip.owner===actor.id))consider(slip);
            }
        }
        if(found!==this.gate){this.gate=found;this.side=0;this.crossing=0;this.route=undefined;}
        return found;
    }

    leave(actor,pilot,gate,out,enemy){
        const {match}=this.raid.world;
        const {cargo}=pilot.sortie;
        out.fromArray(gate.position);
        const range=Math.sqrt(dist2(actor.position,gate.position));
        this.running=Boolean(enemy);
        if(range>CONTACT_RANGE-8 && !this.side){
            // Fill an empty rack on the way out, within a short detour.
            const crate=actor.hull>actor.maxHull*.6 && !enemy && cargo.length<HOLD
                && this.crate(actor,cargo,this.raid.surveys.get(actor.id),350);
            if(crate)return out.fromArray(crate.position);
            // Public rings are in the open. Let the local flight planner
            // take the fastest escape from the current position. Only the
            // hidden rings require a dogleg around their armour.
            if(isSlip(gate)){
                if(range>450)this.travel(actor,gate,out,150,true);
            }else if(!enemy && !gate.cycle && range<GATE_PICKUP_RANGE+540
                && remainingGateTime(gate,match.remainingSeconds)>GATE_CHARGE+range/actor.stats.maxSpeed*1.5+5){
                this.pace=.8;
            }
            return out;
        }
        const action=gateCommand(gate,match.remainingSeconds,cargo);
        const pressed=enemy || actor.hull<actor.maxHull*.5 || remainingGateTime(gate,match.remainingSeconds)<GATE_CHARGE+20;
        if(action==='restart')this.raid.activate(actor.id,gate.id,action);
        else if(action==='call' || action==='slip' || action==='rush' || action==='burn' && pressed)
            this.raid.exits.command(pilot,gate.id,action);
        axis.fromArray(gate.axis);
        const plane=delta.fromArray(actor.position).sub(out).dot(axis);
        if(!this.side)this.side=plane<0?-1:1;
        if(gate.cycle?.open){
            this.crossing||=plane<0?-1:1;
            return out.addScaledVector(axis,-this.crossing*150);
        }
        this.crossing=0;
        // Stand off the ring inside contact range, facing the aperture.
        return out.addScaledVector(axis,this.side*(isSlip(gate)?120:175));
    }
}
