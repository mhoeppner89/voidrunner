import {galleryBypass} from '../../../src/game/locations/crucibleLayout.js';
import {locationCamera} from './pale-rings.js';
const views={
    approach:[[320,290,2450],[0,0,890]],
    mouth:[[0,15,1510],[0,0,350]],
    shaft:[[0,5,670],[0,5,10]],
    cavern:[[80,88,340],[-50,-58,-110]],
    flank:[[-420,30,650],[-473,38,335]],
    bend:[[-460,40,380],[-260,30,130]],
    drill:[[55,120,350],[-60,15,-40]],
    sweep:[[80,120,315],[-78,16,-32]],
};
const legs=[0];
galleryBypass.forEach((point,i)=>{
    const next=galleryBypass[i+1]??[145,0,-1580];
    views['gallery-'+i]=[point,next];
    if(i>0)legs.push(legs[i-1]+Math.hypot(...point.map((n,k)=>n-galleryBypass[i-1][k])));
});
export const paths={'Approach':['approach','mouth'],'Enter main shaft':['mouth','shaft'],
    'Cavern overview':['shaft','cavern'],'Tunnel flank':['flank','bend'],'Gallery bypass below the drills':['gallery-0','gallery-exit'],'Drills · 2 s warning, 4 s sweep, alternate':['drill','sweep']};
export async function makeCamera(session){
    const place=await locationCamera(session,'coppercut:crucible',views);
    return (from,to=from,t=0,seconds=t*12)=>{
        session.renderer.crucibleView.update(from==='drill'||from==='gallery-0'?seconds:from==='sweep'?4.2:3.2);
        if(from==='gallery-0'){
            const distance=t*legs.at(-1),end=legs.findIndex(length=>length>distance);
            const i=end<0?legs.length-2:end-1;
            place('gallery-'+i,'gallery-'+(i+1),(distance-legs[i])/(legs[i+1]-legs[i]));
        }else place(from,to,t);
    };
}
