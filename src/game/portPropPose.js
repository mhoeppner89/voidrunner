// Some bars have their own props and staging. Their hands can still use the
// same contact points as the surface bars when the fitted cast is available.
import {FITTED} from './portHandwork.js';

export function propPose(look,job){
    if(!look.wardrobe||!job)return;
    const task=FITTED[job];
    return {
        hands:task.grips.map(name=>(b,side,o)=>o.fitted(b,side,o,name)),
        attention:task.attention,
        move(g,t,p,k){
            g.prop??=g.held;
            task.move(g,t,p,k);
        },
    };
}
