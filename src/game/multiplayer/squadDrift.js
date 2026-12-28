// Disabled pilots keep their fitted hull. Only the authoritative session
// resolves these contacts, without a second damage or knockout event.
import { Quaternion, Vector3 } from 'three';
import { SHIP_COLLIDERS, shipVsObstacle } from '../shipCollision.js';
import { GRAVEYARD_MODEL_COLLIDER_MAX_RADIUS } from '../worldData.js';
import { playerShipVariant } from '../voxelModels.js';
import { npcShipScaleForVariant } from '../render.js';
import { burstMine } from '../locations/minefield.js';

const FIELD_REACH=Math.max(380,Math.ceil(GRAVEYARD_MODEL_COLLIDER_MAX_RADIUS+4));

function driftState(session){
    const position=new Vector3(),velocity=new Vector3(),rotation=new Quaternion(),contact={};
    const state={position,velocity,rotation,contact};
    state.visit=obstacle=>{
        if(obstacle.cover)return; // Moving wreck sections use their live poses below.
        for(let pass=0;pass<3;pass++){
            if(!shipVsObstacle(position,rotation,state.variant,state.scale,obstacle,contact))return;
            if(obstacle.shape==='mine'){burstMine(session,obstacle,'collision');return;}
            if(!Number.isFinite(contact.push+contact.x+contact.y+contact.z))return;
            // Leave a small clearance so a recovered pilot can thrust away
            // without immediately clipping the same facet again.
            position.addScaledVector(contact,contact.push+.04);
            velocity.set(0,0,0);
        }
    };
    return state;
}

export function drift(session,ship,dt){
    const state=session.squad.drift??=driftState(session);
    const {position,velocity,rotation,contact}=state;
    const host=ship===session.save.player;
    const variant=state.variant=host?playerShipVariant(ship.shipId):ship.variant;
    const scale=state.scale=host?session.playerHullScale():npcShipScaleForVariant(variant);
    const reach=SHIP_COLLIDERS[variant].contactRadius*scale;
    rotation.fromArray(ship.rotation);
    position.fromArray(ship.position);
    velocity.fromArray(ship.velocity).multiplyScalar(Math.exp(-.6*dt));
    // One ordinary grid query at low speed. Sample fast impacts before
    // individual hull cells can cross a thin wreck wall in a single tick.
    const steps=Math.max(1,Math.ceil(velocity.length()*dt));
    for(let i=0;i<steps;i++){
        position.addScaledVector(velocity,dt/steps);
        if(session.coverSections?.length)session.resolveCoverContacts(ship,position,velocity,rotation,variant,scale,
            host?session.playerHullExtents():session.npcHullExtents(ship),contact);
        session.forEachHullObstacle(position,FIELD_REACH+reach,reach,state.visit);
        if(!velocity.lengthSq())break;
    }
    position.toArray(ship.position);
    velocity.toArray(ship.velocity);
    ship.throttle=0;
}

const start=new Vector3(),end=new Vector3();
export function rescueBlocked(session,from,to){
    return session.lineBlocked(start.fromArray(from),end.fromArray(to),undefined,true);
}
