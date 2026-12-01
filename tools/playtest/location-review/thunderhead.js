import {makeSiteCamera} from './pale-rings.js';
import {densityAt,DECK,cells,setCurtain} from '../../../src/game/locations/thunderheadLayout.js';

const views={
    orbit:[[1150,2650,3650],[0,0,-200]],
    skim:[[-780,190,-1120],[-260,150,340]],
    canyon:[[-395,245,785],[-398,205,100]],
    cloud:[[-274,115,630],[-384,75,-480]],
    exit:[[-274,115,-100],[-384,75,-1180]],
    strike:[[-405,248,790],[-413,175,475]],
    updraft:[[35,60,390],[185,95,95]],
    saddle:[[0,90,960],[190,140,-330]],
    tunnel:[[-245,-34,100],[-180,5,-390]],
};
export const paths={'Approach from orbit':['orbit','skim'],'Skim the deck':['skim','canyon'],
    'Canyon run':['canyon','tunnel'],'Inside a cloud':['canyon','cloud'],
    'Through the cloud bank':['cloud','exit'],
    'Lightning strike':['strike','strike'],'Updraft':['updraft','updraft'],
    'Exposed battery approach':['saddle','updraft'],'Under the shelf':['tunnel','tunnel']};
export const timedPaths={'Lightning strike':2.7};
export const captures={'Approach from orbit':'orbit','Skim the deck':'skim','Canyon run':'canyon','Inside a cloud':'cloud','Lightning strike':'strike','Updraft':'updraft','Exposed battery approach':'saddle','Under the shelf':'tunnel','Inside the west bank':'crossing','Strike warning':'warning','Return stroke':'restrike','Afterimage':'afterimage','Tactical layout':'layout'};
export async function makeCamera(session){
    const {LOCATIONS}=await import('/src/game/data.js');
    const {newWeather}=await import('/src/game/locations/thunderheadWeather.js');
    const draw=await makeSiteCamera(session,DECK,views),o=LOCATIONS[DECK].position;
    const weather=newWeather(),cell=weather.cells[0];
    cell.spot=[-413,175,475];
    let target;
    return (from,to=from,t=0)=>{
        if(from==='strike' && !target){
            target=session.spawnShip('pirate',cell.spot.map((v,i)=>v+o[i]),undefined,undefined,undefined,{convoy:false});
            cell.target=target;
        }else if(from!=='strike' && target){
            session.ships.splice(session.ships.indexOf(target),1);cell.target=target=null;
        }
        const a=views[from][0],b=views[to][0],p=session.save.player.position;
        for(let i=0;i<3;i++)p[i]=o[i]+a[i]+(b[i]-a[i])*t;
        weather.elapsed=2.7*t;
        for(let i=0;i<cells.length;i++)setCurtain(cells[i],weather.elapsed,weather.cells[i].centre);
        cell.due=from==='strike'&&weather.elapsed<2?2:Infinity;
        cell.flashUntil=from==='strike'&&weather.elapsed>=2?2.32:0;
        session.renderer.thunderhead?.setWeather(weather,densityAt(o,p,weather.banks));
        draw(from,to,t);
    };
}
