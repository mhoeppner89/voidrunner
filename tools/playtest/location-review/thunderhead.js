import {makeSiteCamera} from './pale-rings.js';
import {densityAt,DECK} from '../../../src/game/locations/thunderheadLayout.js';

const views={
    orbit:[[1150,2650,3650],[0,0,-550]],
    skim:[[45,175,-1130],[-590,205,-430]],
    canyon:[[80,60,650],[-20,60,-800]],
    cloud:[[-320,145,570],[70,55,-760]],
    strike:[[155,115,835],[-235,80,315]],
    updraft:[[-20,0,510],[-160,95,150]],
};
export const paths={'Approach from orbit':['orbit','skim'],'Skim the deck':['skim','canyon'],
    'Canyon run':['canyon','updraft'],'Inside a cloud':['skim','cloud'],
    'Lightning strike':['strike','strike'],'Updraft':['updraft','updraft']};
export const captures={'Approach from orbit':'orbit','Skim the deck':'skim','Canyon run':'canyon','Inside a cloud':'cloud','Lightning strike':'strike','Updraft':'updraft','Tactical layout':'layout'};
export async function makeCamera(session){
    const {LOCATIONS}=await import('/src/game/data.js');
    const draw=await makeSiteCamera(session,DECK,views),o=LOCATIONS[DECK].position;
    return (from,to=from,t=0)=>{
        const a=views[from][0],b=views[to][0],p=session.save.player.position;
        for(let i=0;i<3;i++)p[i]=o[i]+a[i]+(b[i]-a[i])*t;
        session.renderer.thunderhead?.setWeather(0,from==='strike'?4+2.2*t:2*t,densityAt(o,p));
        draw(from,to,t);
    };
}
