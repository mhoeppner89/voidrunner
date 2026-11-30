import {locationCamera} from './pale-rings.js';
const views={
    approach:[[320,290,2450],[0,0,890]],
    mouth:[[0,15,1510],[0,0,350]],
    shaft:[[0,5,670],[0,5,10]],
    cavern:[[80,88,340],[-50,-58,-110]],
    flank:[[-420,30,650],[-473,38,335]],
    bend:[[-460,40,380],[-260,30,130]],
    drill:[[255,68,220],[-176,12,8]],
    sweep:[[180,70,275],[-175,5,20]],
};
export const paths={'Approach':['approach','mouth'],'Enter main shaft':['mouth','shaft'],
    'Cavern overview':['shaft','cavern'],'Tunnel flank':['flank','bend'],'Beam sweep':['drill','sweep']};
export async function makeCamera(session){
    const place=await locationCamera(session,'coppercut:crucible',views);
    return (from,to=from,t=0)=>{
        session.renderer.crucibleView.update(from==='drill'?5*t:3.2);
        place(from,to,t);
    };
}
