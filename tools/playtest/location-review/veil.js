import * as T from 'three';
import {center} from '../../../src/game/locations/veil.js';
export const views={
    approach:[[-500,900,4100],[0,0,0]],
    murk:[[35,70,900],[0,10,-200]],
    lane:[[0,100,650],[-510,20,180]],
    arc:[[260,20,760],[565,0,420]],
    eye:[[115,30,140],[0,2,0]],
};
export const paths={'Approach from outside':['approach','murk'],'Entering the murk':['murk','eye'],
    'Dust lane':['lane','lane'],'Arc discharge':['arc','arc'],'The eye':['eye','eye']};
export async function makeCamera(session){
    const from=new T.Vector3(),aim=new T.Vector3(),end=new T.Vector3(),origin=new T.Vector3(...center);
    const up=new T.Vector3(0,1,0),q=new T.Quaternion(),m=new T.Matrix4(),p=session.save.player;
    return (key,to=key,t=0)=>{
        from.fromArray(views[key][0]).lerp(end.fromArray(views[to][0]),t).add(origin);
        aim.fromArray(views[key][1]).lerp(end.fromArray(views[to][1]),t).add(origin);
        from.toArray(p.position);q.setFromRotationMatrix(m.lookAt(from,aim,up)).toArray(p.rotation);
        // Sheet two discharges at t=5. Scrub its warning through the flash.
        if(key==='arc')session.save.world.time=to===key&&t===0?5.08:3+2.3*t;
        p.velocity.fill(0);session.snapshotInterpolationState();session.syncRender(0,performance.now());
    };
}
