import {Vector3} from '../../../vendor/three.module.min.js';
import {seededRandom} from '../random.js';
import {courseTo} from './driftCourse.js';
import {MAJOR_SITES,STORM_RADIUS,dist2} from './driftRules.js';

// Orders for a raid with a story. Practice raids have no director and none of
// this runs. Every Talon follows its own timetable. It knows where its own
// operation takes place and what it has sensed or been told, nothing else.
const QUILL='bot:quill', ROOK='bot:brick', KITE='bot:wisp', LATCH='bot:latch';
const CHAIN=[QUILL,ROOK,KITE,'bot:comet'];
const CLEARANCE=70;
const RADIATION_RADIUS=900;
const MAX_CUTS=2;
const SENTRY_REACH=175; // a cold hull goes unnoticed beyond this

const at=new Vector3(),to=new Vector3(),side=new Vector3(),best=new Vector3();
const UP=new Vector3(0,1,0);

// hold:  fly a slow picket between two open positions
// lurk:  engines down behind steel, watching the way in
// strip: cut one ordinary pallet open, with real shots
// beat:  fly the named legs. `loud` pulses at each end, `quiet` never does
// meet:  one side of the exchange
// wait:  stand off until the weather at the focus has passed
// wing:  trail another pilot
// Seconds run from arrival. An interruption is not made up afterwards, so a
// patrol drawn away really does leave its post open.
const hold=(place,seconds,more)=>({kind:'hold',place,seconds,...more});
const lurk=(place,seconds)=>({kind:'lurk',place,seconds,quiet:true});
const strip=(place,seconds)=>({kind:'strip',place,seconds});
const beat=(legs,seconds,more)=>({kind:'beat',legs,seconds,...more});
const wing=(leader,seconds)=>({kind:'wing',leader,seconds});
const meet={kind:'meet',seconds:290};
const PLANS={
    // The pair stays with the convoy it has just shot up. Kite runs down
    // whoever got away, Comet sits where they would go next.
    massacre:{
        quill:[hold('focus',40),strip('focus',60),hold('focus',110)],
        brick:[hold('focus',200)],
        wisp:[beat(['other','focus'],170,{pace:.9})],
        comet:[lurk('other',130)],
    },
    silent:{
        quill:[lurk('focus',230),lurk('other',150)],
        brick:[lurk('focus',230),lurk('other',150)],
        wisp:[lurk('other',210),lurk('gate',150)],
        comet:[lurk('gate',180),beat(['focus','other'],160,{quiet:true,covered:true,pace:.6})],
    },
    // Kite gets there first. The heavies arrive once word is out.
    rush:{
        quill:[hold('other',50),strip('focus',60),hold('focus',110)],
        brick:[wing(QUILL,260)],
        wisp:[strip('focus',60),strip('other',60),hold('focus',60)],
        comet:[beat(['focus','other'],180,{loud:true})],
    },
    blockade:{
        quill:[hold('gate',300,{crew:[QUILL,ROOK],stay:true}),hold('focus',80)],
        brick:[hold('gate',300,{crew:[QUILL,ROOK],stay:true}),wing(QUILL,160)],
        wisp:[beat(['gate','focus'],220,{loud:true})],
        comet:[strip('other',60),lurk('focus',120),beat(['other','focus'],120)],
    },
    aftershock:{
        quill:[{kind:'wait',place:'other',seconds:150},strip('focus',60),strip('other',60),hold('focus',80)],
        brick:[wing(QUILL,420)],
        wisp:[{kind:'wait',place:'other',seconds:100},beat(['focus','other'],150,{loud:true})],
        comet:[beat(['gate','other'],220)],
    },
    // Three ships chase an echo with their radars on. Comet follows the noise
    // in silence to see who else comes out.
    ghost:{
        quill:[beat(['focus','other'],260,{loud:true,pace:.95})],
        brick:[wing(QUILL,300)],
        wisp:[beat(['other','focus'],220,{loud:true,pace:.95})],
        comet:[lurk('focus',110),beat(['other','focus'],200,{quiet:true,covered:true,pace:.6})],
    },
    exchange:{
        quill:[meet,hold('focus',40)],
        brick:[hold('focus',240)],
        wisp:[hold('other',150)],
        comet:[lurk('focus',220)],
    },
    // Without the long-range net both pairs fly close and ping their way.
    blackout:{
        quill:[beat(['focus','other'],260,{loud:true})],
        brick:[wing(QUILL,300)],
        wisp:[strip('other',60),beat(['focus','other','gate'],240,{loud:true})],
        comet:[wing(KITE,280)],
    },
};
export const SCENARIOS=Object.keys(PLANS);

const boards=new WeakMap();
// Shared arrangements made before the raid: who stands where and the meeting.
export function boardFor(raid){
    let board=boards.get(raid);
    if(!board){
        boards.set(raid,board={stations:new Map(),cuts:0});
        if(raid.director.scenario==='exchange')board.meeting=new Meeting(raid);
    }
    return board;
}

function placeOf(raid,name){
    const {director}=raid;
    const id=name==='focus'?director.focus:name==='other'?director.other:name==='gate'?director.gateId:name;
    return raid.sector.gates.find(g=>g.id===id) ?? raid.chart.sites.find(s=>s.id===id);
}

// Charted points beside a place. The nearest one is the way in.
function lanes(raid,place){
    const points=[];
    for(const r of raid.chart.routes){
        if(r.from===place.id)points.push(...r.points.slice(1,3));
        if(r.to===place.id)points.push(...r.points.slice(-3,-1));
    }
    return points.sort((a,b)=>dist2(a,place.position)-dist2(b,place.position));
}

const anchorOf=(raid,place)=>raid.layout.sites.find(s=>s.id===place.id)?.anchor;
function base(raid,place){
    if(place.axis)return at.fromArray(place.axis).multiplyScalar(360).add(to.fromArray(place.position)).toArray();
    // The anchor itself can carry a sentry or a derelict. Stand off it.
    const anchor=anchorOf(raid,place);
    if(anchor){
        for(const reach of [230,180,130]){
            const spot=new Vector3().fromArray(anchor.normal).multiplyScalar(reach).add(at.fromArray(anchor.position));
            if(reach===130 || !blocked(raid,at.fromArray(anchor.position),spot) && roomy(raid,spot))return spot.toArray();
        }
    }
    const mouth=lanes(raid,place)[0];
    return mouth && dist2(mouth,place.position)<900**2 ? [...mouth] : [...place.position];
}

const blocked=(raid,a,b)=>raid.world.session.lineBlocked(a,b);
function roomy(raid,p){
    for(let i=0;i<6;i++){
        to.copy(p);
        to.setComponent(i>>1,to.getComponent(i>>1)+(i&1?CLEARANCE:-CLEARANCE));
        if(blocked(raid,p,to))return false;
    }
    return true;
}

// Radiation hurts everybody. A storm only blinds the radar.
export function radiation(raid){
    const {activity}=raid.sector;
    return activity?.kind==='radiation' ? activity : undefined;
}
export function irradiated(raid,position,margin=0){
    const zone=radiation(raid);
    return !!zone && dist2(position,zone.position)<((zone.radius??RADIATION_RADIUS)+margin)**2;
}
export function outOfRadiation(raid,position,out){
    const zone=radiation(raid);
    out.fromArray(position).sub(to.fromArray(zone.position));
    if(out.lengthSq()<1)out.copy(UP);
    return out.setLength((zone.radius??RADIATION_RADIUS)+260).add(to);
}

function exposure(points,zone,radius){
    let length=0;
    to.fromArray(zone.position);
    for(let i=1;i<points.length;i++){
        at.fromArray(points[i-1]);
        side.fromArray(points[i]).sub(at);
        const steps=Math.max(1,Math.ceil(side.length()/150));
        for(let n=1;n<=steps;n++)if(best.copy(at).addScaledVector(side,n/steps).distanceToSquared(to)<radius*radius)length+=side.length()/steps;
    }
    return length;
}
// Compare both charted courses. A storm is worth a longer one, radiation is
// also worth a leg around the outside.
export function weatherCourse(raid,points,alternative){
    const {activity}=raid.sector;
    if(activity?.kind!=='storm' && activity?.kind!=='radiation')return points;
    const hot=activity.kind==='radiation';
    const radius=activity.radius??(hot?RADIATION_RADIUS:STORM_RADIUS);
    let cost=exposure(points,activity,radius);
    if(cost<200)return points;
    const other=alternative();
    const otherCost=exposure(other,activity,radius);
    if(otherCost<cost-200){points=other;cost=otherCost;}
    const end=points.at(-1);
    if(!hot || cost<200 || dist2(end,activity.position)<radius*radius)return points;
    // Pass abeam of the centre, on the side the course already leans to.
    at.fromArray(points[0]);
    side.fromArray(end).sub(at);
    to.fromArray(activity.position);
    const along=side.dot(best.copy(to).sub(at))/side.lengthSq();
    best.copy(at).addScaledVector(side,Math.min(1,Math.max(0,along))).sub(to);
    if(best.lengthSq()<1)best.crossVectors(side,UP);
    if(best.lengthSq()<1)best.set(1,0,0);
    return [points[0],best.setLength(radius+260).add(to).toArray(),end];
}

// Steel can cut off the first charted point from where a pilot is. Join the
// chart at another point in plain sight, the one that costs least.
export function openCourse(raid,points,site,covered){
    const [here,first]=points;
    if(dist2(here,first)<400**2 || !blocked(raid,at.fromArray(here),to.fromArray(first)))return points;
    const options=[];
    for(const r of raid.chart.routes)for(const p of r.points){
        const d=dist2(here,p);
        if(d<200**2 || d>2400**2)continue;
        options.push({p,cost:Math.sqrt(d)+Math.sqrt(dist2(p,site.position))});
    }
    options.sort((a,b)=>a.cost-b.cost);
    let rays=0;
    for(const {p} of options){
        if(irradiated(raid,p))continue;
        if(++rays>40)break;
        if(!blocked(raid,at.fromArray(here),to.fromArray(p)))return [here,...courseTo(raid.chart,p,site,covered).points];
    }
    return points;
}

// Seller and buyer agreed on a place and a time limit before the raid.
class Meeting{
    constructor(raid){
        this.raid=raid;
        const {match}=raid.world;
        this.from=QUILL;
        this.to=match.players.get(LATCH)?.actor?LATCH:KITE;
        this.place=placeOf(raid,'focus');
        this.spot=new Vector3().fromArray(base(raid,this.place));
        this.state='coming';
        this.deadline=raid.world.tick+270*60;
        this.pactUntil=Infinity;
        const random=seededRandom(`${match.seed}:${match.round}:exchange`);
        this.betrayal=this.to===LATCH && random()<.3;
        this.seats=this.berths(raid);
    }
    // Two clear berths facing each other, off to one side of the hardware.
    berths(raid){
        const anchor=anchorOf(raid,this.place);
        const out=anchor?new Vector3().fromArray(anchor.normal):new Vector3();
        const origin=this.spot.clone();
        for(const reach of [0,-40,60,120])for(let i=0;i<8;i++){
            this.spot.copy(origin).addScaledVector(out,reach);
            const cross=new Vector3(Math.cos(i*Math.PI/8),0,Math.sin(i*Math.PI/8));
            if(out.lengthSq())cross.addScaledVector(out,-cross.dot(out));
            if(cross.lengthSq()<.2)continue;
            cross.setLength(85);
            const a=this.spot.clone().add(cross), b=this.spot.clone().sub(cross);
            if(!blocked(raid,a,b) && roomy(raid,a) && roomy(raid,b))return [a,b];
        }
        this.spot.copy(origin);
        return [origin.clone().addScaledVector(UP,45),origin.clone().addScaledVector(UP,-45)];
    }
    get open(){return this.state==='coming'||this.state==='talk';}
    actor(id){return this.raid.world.match.players.get(id)?.actor;}
    seat(id){return this.seats[id===this.to?1:0];}
    present(id){
        const a=this.actor(id);
        return a && this.seat(id).distanceToSquared(at.fromArray(a.position))<65**2;
    }
    // The truce covers the whole wing, and only the buyer.
    pact(a,b){
        if(this.raid.world.tick>=this.pactUntil || this.to!==LATCH)return false;
        return a===LATCH?CHAIN.includes(b):b===LATCH && CHAIN.includes(a);
    }
    end(state,seconds){
        this.state=state;
        this.pactUntil=this.raid.world.tick+seconds*60;
    }
    // Shots between the parties, or a wing that never meant to honour it.
    turn(){
        if(this.turned)return;
        this.turned=true;
        this.raid.director.betray?.(this.place.id);
    }
    step(){
        const {world}=this.raid;
        const {tick}=world;
        if(this.betrayal && this.state==='done' && tick>=this.pactUntil && this.actor(this.to))this.turn();
        if(!this.open || this.stepped===tick)return;
        this.stepped=tick;
        const a=this.actor(this.from),b=this.actor(this.to);
        if(!a||!b)return this.end('off',0);
        for(const [own,other] of [[a,b],[b,a]]){
            if(tick/60>=(own.combatThreatUntil??0))continue;
            // A shot from the other party ends the truce at once. Anyone else
            // breaks up the meeting, and both sides leave each other alone.
            const treason=own.combatThreatId===other.id || this.pact(own.id,own.combatThreatId);
            if(treason){
                this.turn();
                return this.end('broken',0);
            }
            if(this.state==='talk')return this.end('broken',15);
        }
        if(tick>=this.deadline)return this.end('off',20);
        if(!this.present(this.from) || !this.present(this.to)
            || blocked(this.raid,at.fromArray(a.position),to.fromArray(b.position))){
            this.state='coming';
            return;
        }
        if(this.state==='coming'){
            this.state='talk';
            this.since=tick;
            if(!this.called)this.raid.noise('hail',this.spot.toArray(),1700,this.from);
            this.called=true;
        }else if(tick-this.since>=8*60){
            const done=this.raid.director.handoff?.({from:this.from,to:this.to,site:this.place.id,position:this.spot.toArray()});
            this.end(done===false?'off':'done',this.betrayal?4:45);
        }
    }
    goal(actor,brain,out){
        this.step();
        if(!this.open)return;
        const seat=this.seat(actor.id);
        const range=seat.distanceTo(at.fromArray(actor.position));
        if(range>420){
            const site={id:this.place.id,position:seat.toArray()};
            brain.pace=1;
            brain.travel(actor,site,out,185,false);
            return out;
        }
        if(range>30)return out.copy(seat);
        // Stop in the berth with the nose on the other ship.
        out.copy(this.seat(actor.id===this.to?this.from:this.to));
        brain.hold=out.distanceTo(at)+10;
        return out;
    }
}

// One Talon's timetable.
export class DriftDuty{
    constructor(raid,brain){
        this.raid=raid;
        this.brain=brain;
        this.board=boardFor(raid);
        this.stages=PLANS[raid.director.scenario]?.[brain.id.slice(4)]??[];
        const {meeting}=this.board;
        if(brain.id===KITE && meeting?.to===KITE)this.stages=[meet,beat(['other','gate'],150)];
        this.index=-1;
        this.next();
    }

    next(){
        this.stage=this.stages[++this.index];
        this.arrived=this.spots=this.base=this.second=this.object=this.leg=this.spotted=undefined;
        this.seen=false;
        this.began=this.raid.world.tick;
        this.brain.route=undefined;
        this.board.stations.delete(this.brain.id);
    }

    get quiet(){return !!this.stage?.quiet || this.stage?.kind==='meet';}
    // Without the net a wing can only talk across open water.
    get shortRadio(){return this.raid.director.scenario==='blackout';}
    alive(id){return this.raid.world.match.players.get(id)?.actor;}

    // A wing down to two gives up its separate routes and flies together.
    lead(actor){
        const crew=CHAIN.filter(id=>this.alive(id));
        if(crew.length<=2){
            if(!this.reduced){
                this.reduced=true;
                this.stages=[...this.stages.slice(0,this.index),beat(['focus','other'],240)];
                this.index--;
                this.next();
            }
            return crew[0]===actor.id?undefined:this.alive(crew[0]);
        }
        if(this.stage)return this.stage.kind==='wing'?this.alive(this.stage.leader):undefined;
        return actor.id===ROOK?this.alive(QUILL):undefined;
    }

    // Holding a post means ignoring a noise across the graveyard. A gate call
    // carries further. The blockade only leaves its gate for a close one.
    declines(position,priority){
        if(irradiated(this.raid,position))return true;
        const {stage}=this;
        if(!stage || stage.kind==='beat' || stage.kind==='wing')return false;
        const place=this.place??placeOf(this.raid,stage.place??'focus');
        // The dealer leaves noises to the escort and only turns to a contact
        // at the meeting itself.
        const reach=stage.kind==='meet'?(priority>=4?700:0):stage.stay?1100:priority>=4?Infinity:priority===3?2600:1300;
        return dist2(position,place.position)>reach*reach;
    }

    // An ambush lets a contact come in, unless it fires, leaves or lingers.
    waits(actor,enemy){
        const {tick}=this.raid.world;
        if(this.stage?.kind!=='lurk' || this.arrived===undefined || tick/60<(actor.combatThreatUntil??0))return false;
        const range=Math.sqrt(dist2(actor.position,enemy.position));
        if(this.spotted===undefined || tick-this.spottedAt>5*60){
            this.spotted=tick;
            this.closest=range;
        }
        this.spottedAt=tick;
        this.closest=Math.min(this.closest,range);
        return range>480 && range<this.closest+90 && tick-this.spotted<14*60;
    }

    // Returns nothing once the timetable is over. The pilot then flies the
    // ordinary beat.
    goal(actor,out){
        const {tick}=this.raid.world;
        // The old course is stale after a chase.
        if(tick-this.lastTick>90)this.brain.route=undefined;
        this.lastTick=tick;
        for(let guard=0;this.stage && guard<4;guard++){
            const {stage}=this;
            this.place=placeOf(this.raid,stage.place??'focus');
            const over=this.arrived!==undefined && tick>=this.arrived+stage.seconds*60
                || tick>=this.began+(stage.seconds+150)*60
                || stage.place && this.place.closed
                || stage.crew?.some(id=>!this.alive(id))
                || this.place.id===radiation(this.raid)?.site && stage.kind!=='beat' && stage.kind!=='wait';
            if(!over && this[stage.kind](actor,out))return out;
            this.next();
        }
    }

    wing(){return false;} // the leader is gone

    meet(actor,out){return this.board.meeting?.goal(actor,this.brain,out);}

    beat(actor,out){
        const {stage,brain}=this;
        const {tick}=this.raid.world;
        this.arrived??=tick;
        this.leg??=0;
        for(let i=0;i<stage.legs.length;i++){
            const place=placeOf(this.raid,stage.legs[this.leg]);
            if(!place.closed && !irradiated(this.raid,place.position))break;
            this.leg=(this.leg+1)%stage.legs.length;
            if(i===stage.legs.length-1)return false;
        }
        const place=placeOf(this.raid,stage.legs[this.leg]);
        brain.pace=Math.min(brain.pace<.5?brain.pace:1,stage.pace??.75);
        if(brain.travel(actor,place,out,place.axis?520:185,!!stage.covered)){
            this.leg=(this.leg+1)%stage.legs.length;
            if(stage.loud)brain.command.radarPulse=true;
        }
        return true;
    }

    wait(actor,out){
        const {activity}=this.raid.sector;
        const hot=activity && activity.site===this.raid.director.focus;
        if(hot)this.seen=true;
        return !(this.seen && !hot) && this.hold(actor,out);
    }

    // Test one position per tick on the way there. A picket wants to see the
    // approaches, an ambush wants steel in front of them.
    survey(actor){
        const {raid,place}=this;
        if(!this.spots){
            this.spots=[];
            this.tries=0;
            this.base=base(raid,place);
            this.anchor=anchorOf(raid,place);
            this.lanes=lanes(raid,place).filter(p=>dist2(p,this.base)>250**2).slice(0,5);
        }
        if(this.tries>=30)return true;
        const i=this.tries++, hidden=this.stage.kind==='lurk';
        const y=1-(2*i+1)/30, r=Math.sqrt(1-y*y), turn=i*2.39996+this.brain.slot;
        const reach=(place.axis?150:200)+i%3*85;
        const spot=new Vector3(Math.cos(turn)*r,y*.7,Math.sin(turn)*r).multiplyScalar(reach).add(at.fromArray(this.base));
        for(const [id,other] of this.board.stations)if(id!==actor.id && other.distanceToSquared(spot)<150**2)return false;
        if(this.anchor && dist2(this.anchor.position,spot.toArray())<SENTRY_REACH**2 || blocked(raid,spot,at) || !roomy(raid,spot))return false;
        let open=0;
        for(const lane of this.lanes)if(!blocked(raid,spot,to.fromArray(lane)))open++;
        this.spots.push({spot,score:(hidden?-open:open)-reach/2000});
        this.spots.sort((a,b)=>b.score-a.score);
        return false;
    }

    station(actor,out){
        // Move out at cruise. The slow part starts on station.
        this.brain.pace=1;
        if(!this.survey(actor)){
            out.fromArray(this.base);
            return true;
        }
        if(!this.spots.length)this.spots.push({spot:at.fromArray(this.base).clone()});
        const [first]=this.spots;
        this.post=first.spot;
        this.board.stations.set(actor.id,this.post);
        const range=this.post.distanceTo(at.fromArray(actor.position));
        if(range>420){
            this.brain.travel(actor,{id:this.place.id,position:this.post.toArray()},out,185,this.stage.kind==='lurk');
            return true;
        }
        this.arrived??=this.raid.world.tick;
        return false;
    }

    hold(actor,out){
        if(this.station(actor,out))return true;
        const {tick}=this.raid.world;
        const other=this.second??=this.spots.find(s=>s.spot.distanceToSquared(this.post)>150**2
            && !blocked(this.raid,this.post,s.spot)) ?? this.spots[0];
        const turn=Math.floor((tick-this.arrived)/(16*60));
        out.copy(turn%2?other.spot:this.post);
        this.brain.pace=.35;
        return true;
    }

    lurk(actor,out){
        if(this.station(actor,out))return true;
        if(this.post.distanceToSquared(at.fromArray(actor.position))>45**2)return out.copy(this.post);
        out.fromArray(this.base);
        this.brain.hold=out.distanceTo(at)+10;
        return true;
    }

    // Ordinary cargo clamps only, found by eye.
    strip(actor,out){
        const {raid,brain,place}=this;
        const {tick}=raid.world;
        if(this.object?.open || this.board.cuts>=MAX_CUTS)return false;
        if(!this.object && tick%12===0){
            this.object=raid.sector.objects.find(o=>o.kind==='pallet' && !o.open && o.site===place.id
                && dist2(o.position,actor.position)<600**2
                && !blocked(raid,at.fromArray(actor.position),to.fromArray(o.position)));
            if(this.object)this.board.cuts++;
        }
        if(this.object){
            this.arrived??=tick;
            return !!brain.operate(actor,[],this.object,out);
        }
        // Nothing here worth the ammunition. Move on after a look round.
        if(this.arrived!==undefined){
            if(tick>this.arrived+10*60)return false;
            out.fromArray(place.position);
        }
        else{
            brain.pace=1;
            if(brain.travel(actor,place,out,150,false))this.arrived=tick;
        }
        return true;
    }
}

// What a scavenger brought along from before the raid. Only a survivor and a
// buyer know more than the public chart and the open radio.
export class ScavengerBrief{
    constructor(raid,brain,actor){
        this.raid=raid;
        this.brain=brain;
        const {scenario,focus}=raid.director;
        const board=boardFor(raid);
        if(board.meeting?.to===actor.id)this.meeting=board.meeting;
        this.survivor=scenario==='massacre' && actor.id===LATCH;
        this.guarded=new Map();
        this.faults=new Set();
        this.nextTip=0;
        if(this.survivor || scenario==='rush')brain.next=raid.chart.sites.find(s=>s.id===focus);
        if(this.survivor){
            actor.shield=0;
            actor.hull=Math.min(actor.hull,actor.maxHull*.72);
        }
    }

    get busy(){return !!this.meeting?.open;}

    before(actor,pilot,struck){
        const {brain,raid}=this;
        const {tick}=raid.world;
        const {focus}=raid.director;
        if(this.meeting){
            if(this.meeting.state==='done')brain.leaving=true;
            this.meeting.step();
        }
        if(this.survivor){
            if(struck && !this.called){
                this.called=true;
                raid.noise('distress',actor.position,2600,actor.id);
            }
            if(brain.visited.has(focus) && (pilot.sortie.cargo.length || tick>=brain.lookUntil))brain.leaving=true;
        }
        if(tick%30===0)this.watch(actor);
        if(this.tip && tick>=this.tip.at){
            if(tick>=this.tip.until)this.tip=undefined;
            else if(!this.tip.used && !brain.site){
                this.tip.used=true;
                brain.next=brain.route=undefined;
            }
        }
    }

    // A gate with Talons in front of it is worth remembering. Only hulls and
    // returns on this pilot's own scope count.
    watch(actor){
        const {tick,match}=this.raid.world;
        for(const gate of this.raid.sector.gates){
            let seen=actor.receiver.returns.some(r=>!r.ghost && dist2(r.position,gate.position)<900**2);
            for(const id of actor.receiver.tracks){
                const p=match.players.get(id);
                if(p?.team==='talons' && p.actor && !this.pact(id) && dist2(p.actor.position,gate.position)<900**2)seen=true;
            }
            if(seen)this.guarded.set(gate.id,tick+150*60);
            if(gate.fault && dist2(actor.position,gate.position)<600**2
                && !blocked(this.raid,at.fromArray(actor.position),to.fromArray(gate.position)))this.faults.add(gate.id);
        }
    }

    pact(id){return !!this.meeting?.pact(this.brain.id,id);}
    gateCost(gate){return this.raid.world.tick<(this.guarded.get(gate.id)??0)?60:0;}

    // Three pilots hear the same fight. One keeps clear, one comes for a
    // broken hull and one waits for the shooting to stop before moving in.
    overhear(kind,position){
        const {brain}=this;
        const {tick,match}=this.raid.world;
        const from=match.players.get(brain.id)?.actor?.position;
        if(!from || this.busy || this.survivor || tick<this.nextTip || kind==='call' || kind==='approach')return;
        this.nextTip=tick+12*60;
        const error=Math.min(260,Math.sqrt(dist2(from,position))*.14);
        const spot=position.map((v,i)=>v+(brain.rng()*2-1)*error*(i===1?.5:1));
        const temper=brain.temper.id;
        // Everything but gunfire, talk and a loose engine is worth something.
        const loot=!['shot','hail','decoy'].includes(kind);
        if(temper==='greedy' && (loot || kind==='shot') || temper==='steady' && loot){
            this.tip={position:spot,at:tick+(kind==='shot'?25:8)*60,until:tick+150*60};
        }else if(kind!=='hail' && tick>=brain.avoidUntil){
            brain.avoid.fromArray(spot);
            brain.avoidUntil=tick+60*60;
            if(brain.next && dist2(brain.next.position,spot)<1100**2)brain.next=brain.route=undefined;
        }
    }

    // Added to the ordinary cost of flying to a wreck.
    bias(site){
        const {director,sector}=this.raid;
        const {temper,visited}=this.brain;
        if(irradiated(this.raid,site.position))return 9000;
        let cost=0;
        if(this.survivor && site.id===director.focus && !visited.has(site.id))cost-=3400;
        if(director.scenario==='rush' && site.id===director.focus)cost-=2600;
        // Nobody can call for help. Take the risk on a capital.
        if(director.scenario==='blackout' && temper.id!=='cautious' && MAJOR_SITES.includes(site.id))cost-=1300;
        // The storm hides a thief who is prepared to fly blind.
        if(sector.activity?.kind==='storm' && sector.activity.site===site.id && temper.id==='steady')cost-=500;
        if(this.tip && dist2(this.tip.position,site.position)<950**2)cost-=temper.id==='greedy'?1900:1000;
        return cost;
    }

    goal(actor,out){
        const {brain,raid}=this;
        if(irradiated(raid,actor.position)){
            brain.running=true;
            brain.route=undefined;
            return outOfRadiation(raid,actor.position,out);
        }
        return this.meeting?.goal(actor,brain,out);
    }
}
