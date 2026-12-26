// The planet's apparent diameter and the pilot's elevation over the ring
// plane come from the same world positions as the flight renderer.
import {LOCATIONS} from './data.js';
import {orbitalBands,paleRingInnerRadius} from './paleRingBands.js';
import {hashString} from './random.js';

const fields=Object.values(LOCATIONS).filter(s=>s.ringOuterRadius);
export function portWorld(site,body,distance){
    const seed=hashString(body.id);
    const planet={
        size:360/Math.PI*Math.asin(Math.min(.998,body.radius/distance)),
        grain:(seed%997)/997,
        giant:!!body.bodyKind?.endsWith('giant')
    };
    const field=fields.find(s=>s.parentId===body.id);
    const bands=orbitalBands[field?.id];
    if(bands){
        const lift=(site.position[1]-body.position[1])/distance;
        const tilt=Math.sqrt(Math.max(0,1-lift*lift));
        const roll=((seed%13)-6)*.068;
        planet.ring=[Math.sin(roll)*tilt,Math.cos(roll)*tilt,lift];
        planet.bands={...bands,inner:paleRingInnerRadius(body)/body.radius,outer:field.ringOuterRadius/body.radius};
    }
    return planet;
}
