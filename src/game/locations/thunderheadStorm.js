import * as T from 'three';
import {atmosphericArc} from './atmosphericArc.js';

function discharge(rng){
    const segments=[];
    function trace(start,end,steps,width,forks){
        let last=start;
        for(let i=1;i<=steps;i++){
            const t=i/steps,jitter=i===steps?0:width*1.9;
            const p=start.map((v,k)=>v+(end[k]-v)*t+(rng()-.5)*jitter);
            segments.push([last,p,width*(1-.35*t)]);
            if(forks && i%4===2 && i<steps-1){
                const reach=40+70*rng();
                trace(p,[p[0]+(rng()-.48)*reach*2,p[1]-reach,p[2]+(rng()-.5)*reach],6,width*.46,forks-1);
            }
            last=p;
        }
    }
    trace([85,400,-45],[32,170,-12],13,10,2);
    trace([32,170,-12],[0,0,0],12,9,2);
    return atmosphericArc(segments);
}
function corona(rng){
    const segments=[];
    for(let n=0;n<11;n++){
        const a=rng()*Math.PI*2, y=(rng()-.5)*9;
        let p=[Math.cos(a)*4,y,Math.sin(a)*4];
        for(let i=1;i<=4;i++){
            const r=4+i*(1.9+rng()),b=a+.25*(rng()-.5);
            const q=[Math.cos(b)*r,y+i*(rng()-.3),Math.sin(b)*r];
            segments.push([p,q,1.1-i*.11]);p=q;
        }
    }
    return atmosphericArc(segments);
}
export function createStormEffects(group,rng,cells){
    const strikes=cells.map(()=>{
        const bolt=discharge(rng),charge=corona(rng);
        bolt.visible=charge.visible=false;group.add(bolt,charge);
        return {bolt,charge};
    });
    const lamp=new T.PointLight(0xd2c7ff,0,780,2);
    group.add(lamp);
    return function update(weather,lights,eye,origin){
        const now=weather?.elapsed??0;
        let exposure=0,after=0,peak=0,warning=0;
        for(let i=0;i<strikes.length;i++){
            const cell=weather?.cells[i],{bolt,charge}=strikes[i],u=lights[i];
            bolt.visible=charge.visible=false;u.w=0;
            if(!cell)continue;
            const left=cell.due-now,age=now-cell.flashUntil+.32;
            const firing=cell.flashUntil>0 && age>=0 && age<.64;
            if(left>2 && !firing)continue;
            bolt.position.fromArray(cell.spot);
            if(left<=2 && cell.target)charge.position.fromArray(cell.target.position).sub(origin);
            else charge.position.copy(bolt.position);
            const power=T.MathUtils.clamp(1-left*.5,0,1);
            const stroke=firing?Math.max(Math.exp(-age*48),
                age>=.116?.94*Math.exp(-52*(age-.116)):0,
                age>=.237?.75*Math.exp(-50*(age-.237)):0):0;
            bolt.material.uniforms.power.value=stroke*1.9;bolt.visible=stroke>.016;
            charge.material.uniforms.power.value=(.18+power*1.3)*(.72+.28*Math.sin(now*58));
            charge.scale.setScalar(.54+.58*power);charge.rotation.y=now*1.8;
            charge.visible=left<=2;
            u.set(bolt.position.x,bolt.position.y,bolt.position.z,stroke*4+.24*power);
            // The bolt lights the gas around it. Only a strike close to the
            // cockpit washes the canopy, and never to a white-out.
            const reach=1/(1+eye.distanceToSquared(bolt.position)/260**2);
            warning=Math.max(warning,power*power*Math.max(0,1-eye.distanceTo(charge.position)/40));
            exposure=Math.max(exposure,stroke*reach*(age<.116?1:.40));
            if(firing)after=Math.max(after,Math.max(0,1-age/.64)**2*reach);
            if(u.w>peak){peak=u.w;lamp.position.copy(bolt.position);lamp.position.y+=19;}
        }
        lamp.intensity=peak*65000;
        return Math.min(.14,exposure*.4+.05*after+.04*warning);
    };
}
