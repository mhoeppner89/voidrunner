import {Vector3} from '../../../vendor/three.module.min.js';
import {dist2} from './driftRules.js';

const eye=new Vector3(),end=new Vector3(),aim=new Vector3();
const RANGE=700, COLD_RANGE=145;
const pilots=(node,actor)=>!actor.dark || actor.afterburning || actor.driveHeat>=120 ||
    actor.emissionHeat>=300 || dist2(node.position,actor.position)<COLD_RANGE**2;

// A dormant battery doesn't get a pilot's hidden coordinates. It only tracks
// an emitting drive or visible ship at the muzzle. Both occlusion and going
// cold break the track. The last 0.7 seconds give a moving ship time to turn.
export class DriftDefense {
    constructor(director,node) {
        this.director=director;
        this.node=node;
        this.next=0;
        this.aim=new Vector3();
    }

    arm(){
        const o=this.node;
        if(!o || o.open || o.active)return;
        o.active=true;
        this.director.raid.refreshNearby(o.position);
    }

    step(actors) {
        const {node:o}=this;
        if(!o?.active || o.open || o.working){
            // Breaking a disarm attempt starts a fresh lock, never an instant shot.
            this.id=null;
            return;
        }
        const {raid}=this.director,{world}=raid,{tick}=world;
        if(tick<this.next)return;
        eye.fromArray(o.position);
        let target,best=RANGE*RANGE;
        for(const actor of actors){
            if(actor.hull<=0 || actor.deployUntilTick>=tick || this.id && this.id!==actor.id)continue;
            const d=dist2(actor.position,o.position);
            if(d>=best || !pilots(o,actor) || world.session.lineBlocked(eye,end.fromArray(actor.position)))continue;
            target=actor;
            best=d;
        }
        if(!target){
            if(this.id){this.id=null;o.revision++;raid.refreshNearby(o.position);}
            return;
        }
        if(!this.id){
            this.id=target.id;
            const known=world.match.players.get(target.id)?.sortie?.intel.includes('iff');
            this.fireAt=tick+(known?210:132);
            raid.notify(target.id,'aim',{site:o.site});
        }
        if(tick<=this.fireAt-42){
            this.aim.fromArray(target.position);
            aim.subVectors(this.aim,eye).normalize().toArray(o.axis);
            o.revision++;
        }
        if(tick<this.fireAt)return;

        // Fire down the last clear bearing, never through the steel. A miss
        // ends at the recorded position and cannot bend towards a new target.
        this.id=null;
        this.next=tick+210;
        eye.addScaledVector(aim.fromArray(o.axis),16.1);
        if(world.session.lineBlocked(eye,this.aim))return;
        const delta=end.fromArray(target.position).sub(eye);
        const along=delta.dot(aim);
        const hit=along>=0 && along<=eye.distanceTo(this.aim)+14 && delta.addScaledVector(aim,-along).lengthSq()<14**2;
        world.events.push({type:'beam',ownerId:o.id,mountId:0,weaponId:'beam-emitter',
            position:eye.toArray(),end:this.aim.toArray(),targetId:hit?target.id:undefined});
        if(hit)world.fieldHit(target,32,'sentry',o.position);
        raid.noise('shot',o.position,1800);
    }
}
