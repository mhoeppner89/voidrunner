import {LOCATIONS} from './data.js';
import {communityStory} from './sideStories.js';
import {independentFlight} from './pilotLog.js';

// One snapshot per visit. Never fetch the save from an animation callback.
// Use the actual end of a stoppage, not the subsequent price recovery period.
export function portLife(save,port) {
    if (!independentFlight(save) || save.player?.raceReturn || !LOCATIONS[port]) return;
    const world=save.world, memory=communityStory(save,port);
    const event=world.marketEvents?.active?.find(e=>e.port===port && world.time>=e.at && world.time<e.until);
    const relief=world.distress?.history?.some(e=>e.port===port && e.ending==='relief-delivered' && world.time>=e.at && world.time-e.at<1800);
    const training=port==='helix' && save.wing?.pilots.some(p=>p.story?.choice==='class');
    const closed=event?.kind==='strike'||event?.kind==='blockade';
    const busy=training || relief || event?.supplier || event?.kind==='festival' || event?.kind==='convoy';
    return {
        memory:memory?.visits ? {icon:memory.icon,path:memory.icon==='fruit'?'fruit':memory.path,visits:memory.visits}:undefined,
        event:event?.kind,relief,training,closed,
        // A struck shift is on the floor, a besieged port has few visitors.
        // Authored contacts and pilots with new jobs always keep their seats.
        barLevel:event?.kind==='blockade' && !relief && !event.supplier ? 0 :
            busy || event?.kind==='strike' ? 2 : event?.kind==='glut' ? 1 : undefined
    };
}
