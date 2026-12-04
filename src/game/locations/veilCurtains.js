import * as T from 'three';
import {sheets} from './veil.js';
import {atmosphericArc} from './atmosphericArc.js';

// Local Y is the normalized source-to-hull axis; the transverse jitter and
// channel widths are in world units, independent of the discharge length.
function fork(index){
    const trunk=[],segments=[];
    for(let i=0;i<=17;i++){
        const t=i/17,offset=Math.sin(t*Math.PI);
        const point=[offset*(4*Math.sin(i*2.7+index)+2*Math.cos(i*.9)),t,offset*4*Math.cos(i*2.2)];
        if(i)segments.push([trunk[i-1],point,2.1-.55*t]);
        trunk.push(point);
    }
    for(const i of [3,6,9,12]){
        const [x,y,z]=trunk[i],s=i%2?1:-1;
        const tip=[x+7*s,y+.07,z+5],branch=[x+4*s,y+.03,z+2];
        segments.push([trunk[i],branch,1.1],[branch,tip,.89],[tip,[x+13*s,y+.15,z+7],.65],
            [tip,[x+7*s,y+.12,z+11],.48]);
    }
    return atmosphericArc(segments);
}

// The ion sheets glow inside the volume (veilVolume.js); this module keeps
// their charge, warning and flash state in step with it and draws the bolts.
export function createVeilCurtains(root,volume){
    const arcs=sheets.map((sheet,i)=>{
        const link=fork(i);
        link.visible=false;root.add(link);return {link};
    });
    const up=new T.Vector3(0,1,0),jump=new T.Vector3();
    return {ready:Promise.resolve(true),update(time,states,p,litPoint){
        let strongest=0;
        for(let i=0;i<arcs.length;i++){
            const {link}=arcs[i],state=states?.[i];
            const remaining=Math.max(0,(state?.flashUntil??0)-time);
            const tail=remaining/.46,flash=Math.min(1,tail**3);
            const warning=state?.warningUntil?Math.max(.16,1-(state.warningUntil-time)/2):0;
            volume.setSheet(i,state?.charge??sheets[i].initial,warning,flash);
            link.visible=remaining>0 && state.linked;
            if(link.visible){
                link.position.fromArray(state.source);
                jump.fromArray(state.hit).sub(link.position);link.scale.y=jump.length();
                link.quaternion.setFromUnitVectors(up,jump.normalize());
                link.material.uniforms.power.value=tail*(1.9+.75*Math.cos(remaining*64));
            }
            if(flash>0){
                const point=link.visible?state.hit:sheets[i].points[1];
                jump.fromArray(point);
                const weight=flash/(1+p.distanceToSquared(jump)/1200**2);
                if(weight>strongest){strongest=weight;litPoint.copy(jump);}
            }
        }
        return strongest;
    }};
}
