import * as T from 'three';
import {advanceVeil,center} from '../../../src/game/locations/veil.js';
export const views={
    approach:[[-500,900,4100],[0,0,0]],
    murk:[[35,70,1050],[0,10,-200]],
    lane:[[-175,65,620],[-410,20,390]],
    arc:[[98,112,1135],[85,65,834]],
    eye:[[115,30,140],[0,2,0]],
};
export const paths={'Approach from outside':['approach','murk'],'Entering the murk':['murk','eye'],
    'Dust lane ambush':['lane','lane'],'Arc discharge':['arc','arc'],'The eye':['eye','eye']};
export async function makeCamera(session){
    const from=new T.Vector3(),aim=new T.Vector3(),end=new T.Vector3(),origin=new T.Vector3(...center);
    const up=new T.Vector3(0,1,0),q=new T.Quaternion(),m=new T.Matrix4(),p=session.save.player;
    let scout,scene;
    // Run the real warning and discharge once. Playback can then scrub back
    // and forth without repeatedly draining the review ship or playing a hiss.
    const hitPosition=[center[0]+122,center[1]+87,center[2]+849];
    const demo={save:{player:{systemId:'sidereal',hull:0},world:{time:1}},
        ships:[{position:hitPosition,hull:50,shield:50}],playWorldSound(){}};
    advanceVeil(demo,0);demo.veilSheets[0].charge=1;advanceVeil(demo,0);
    const warning=demo.veilSheets.map(state=>({...state}));
    demo.save.world.time=3;advanceVeil(demo,0);
    return (key,to=key,t=0)=>{
        from.fromArray(views[key][0]).lerp(end.fromArray(views[to][0]),t).add(origin);
        aim.fromArray(views[key][1]).lerp(end.fromArray(views[to][1]),t).add(origin);
        from.toArray(p.position);q.setFromRotationMatrix(m.lookAt(from,aim,up)).toArray(p.rotation);
        session.veilSheets=undefined;
        if(scene!==key){
            if(scout)session.ships.splice(session.ships.indexOf(scout),1);
            scout=key==='arc'?session.spawnCapitalShip('picket',hitPosition.slice()):
                key==='lane'?session.spawnShip('pirate',hitPosition.slice(),undefined,undefined,undefined,{convoy:false}):undefined;
            scene=key;
        }
        if(key==='arc'){
            const time=1+2.35*t;
            session.save.world.time=time;
            session.veilSheets=time<3?warning:demo.veilSheets;
            for(let i=0;i<3;i++)scout.position[i]=hitPosition[i];
        }else if(key==='lane'){
            scout.position[0]=center[0]-420+86*t;
            scout.position[1]=center[1]+10;
            scout.position[2]=center[2]+395;
        }
        // A camera cut can cross a lane in zero simulation time. Evaluate
        // dust visibility from the new cockpit for this review frame.
        session.renderer.camera.position.copy(from);
        const mesh=scout && session.renderer.shipMeshes.get(scout.id);
        if(mesh)mesh.userData.veilCheckAt=0;
        p.velocity.fill(0);session.snapshotInterpolationState();session.syncRender(0,performance.now());
    };
}
