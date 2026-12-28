// Call only after the station grants clearance. The pilot's closing speed
// chooses between a normal invitation and a warning on final approach.
import {t} from './i18n.js';

export const APPROACH_CALLS = {
    'helios-march': {
        actor:'approach-helios',
        clear:"You’re cleared to dock. Bring her in.",
        fast:"Easy. You’re clear to dock.",
    },
    'meridian-core': {
        actor:'approach-meridian',
        clear:"Docking approved. Proceed on final.",
        fast:"Reduce speed on final. Docking approved.",
    },
    'acheron-reach': {
        actor:'approach-acheron',
        clear:"You’ve got a berth. Come on in.",
        fast:"Whoa, slow down. Come on in.",
    },
    'pale-survey': {
        actor:'approach-pale',
        clear:"I’ve got you in sight. Cleared to dock.",
        fast:"Watch your closing speed. Cleared to dock.",
    },
    'redwake-expanse': {
        actor:'approach-redwake',
        clear:"You’re up. Take her in.",
        fast:"Throttle back. You’re up next.",
    },
};

export function approachCall(sector, station, player) {
    const controller=APPROACH_CALLS[sector];
    if(!controller)return;
    const [x,y,z]=station.position, [a,b,c]=player.position, [u,v,w]=player.velocity;
    const dx=x-a, dy=y-b, dz=z-c;
    const closing=(dx*u+dy*v+dz*w)/Math.max(1,Math.hypot(dx,dy,dz));
    // A ship sliding sideways or leaving the port needs no landing call.
    if(closing<3)return;
    return {actor:controller.actor, line:t(closing>100 ? controller.fast : controller.clear)};
}
