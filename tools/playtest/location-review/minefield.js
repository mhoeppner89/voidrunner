const shots={
    approach:[[-380,340,1750],[-60,0,180]],
    intersection:[[95,160,770],[-120,20,-260]],
    lane:[[0,36,795],[-52,38,413]],
    cross:[[-100,60,-115],[425,70,-300]],
    drift:[[-65,26,565],[-7,61,420]],
    ambush:[[-50,70,485],[-15,62,400]],
    chain:[[350,80,-57],[304,55,-384]],
    lure:[[288,42,-212],[285,25,-400]],
    escape:[[172,80,-47],[285,25,-370]],
};
export const paths={'Approach':['approach','intersection'],'Lane run':['lane','cross'],
    'Lane ambush':['ambush','ambush'],'Loose mine':['drift','drift'],
    'Mine casing':['casing','casing'],'Picket Nine':['hulk','hulk'],'Survey buoy':['buoy','buoy'],
    'Arming radius':['ring','ring'],'Chain ripple':['ripple','ripple'],'Chain reaction':['chain','chain'],'Lure pursuit':['lure','escape']};
export async function makeCamera(s){
    const T=await import('three');
    const {mines,fixtures,driftStart}=await import('/src/game/locations/minefieldLayout.js');
    const close=(at,offset,focus=[0,0,0])=>[at.map((n,i)=>n+offset[i]),at.map((n,i)=>n+focus[i])];
    shots.casing=close(mines[0],[15,9,38],[0,-4,0]);
    shots.hulk=close(fixtures[0].local,[224,101,129],[0,-17,50]);
    shots.buoy=close(fixtures.find(f=>f.lit&&f.local[2]>1000).local,[14,7,24],[0,-7,0]);
    shots.ring=close(mines[driftStart],[113,58,172],[22,0,0]);
    shots.ripple=close([292,32,-340],[190,140,188]);
    const {LOCATIONS}=await import('/src/game/data.js');
    const c=new T.Vector3(...LOCATIONS['wardline-minefield'].position);
    const eye=new T.Vector3(),aim=new T.Vector3(),end=new T.Vector3(),up=new T.Vector3(0,1,0);
    const q=new T.Quaternion(),mat=new T.Matrix4(),p=s.save.player;
    let fired=false,prior;
    return (from,to=from,fraction=0,draw=true)=>{
        if(prior!==from || !fraction){
            s.clearTransientSpace();s.setupArena({site:'wardline-minefield',scenario:'free-flight',testMode:'review'},false);
            s.ui.clearPilotLine();fired=false;prior=from;
            if(from==='ring'){
                const m=s.minefield.mines[driftStart];
                const surveyor=s.spawnShip('trader',[m.x-87,m.y,m.z],undefined,'Survey launch');
                surveyor.holdFire=true;surveyor.velocity.fill(0);
            }
            if(from==='ambush'){
                const at=c.clone().add(new T.Vector3(-3,61,154));
                const guard=s.spawnShip('pirate',at.toArray(),undefined,'Sweep guard',{tier:'veteran'});
                guard.hostile=true;guard.targetId='player';
                guard.rotation=q.setFromUnitVectors(new T.Vector3(0,0,-1),aim.fromArray(shots.ambush[0]).add(c).sub(at).normalize()).toArray();
                s.selectTarget('ship',guard.id,'automatic');
            }
            if(from==='lure'){
                const hunter=s.spawnShip('pirate',c.clone().add(new T.Vector3(293,40,-490)).toArray(),undefined,'Wardline pursuer',{tier:'novice'});
                hunter.hostile=true;hunter.targetId='player';
                // Give the pursuer one closing pass before its guns come up.
                hunter.fireCooldown=3;
                hunter.combatFit?.fireAt?.fill(s.save.world.time+3);
                hunter.rotation=[0,1,0,0];hunter.velocity=[0,0,48];
                s.selectTarget('ship',hunter.id,'automatic');
            }
        }
        const a=shots[from],b=shots[to];
        if(from==='lure')fraction=Math.min(1,fraction*8);
        eye.fromArray(a[0]).lerp(end.fromArray(b[0]),fraction).add(c);
        aim.fromArray(a[1]).lerp(end.fromArray(b[1]),fraction).add(c);
        eye.toArray(p.position);q.setFromRotationMatrix(mat.lookAt(eye,aim,up)).toArray(p.rotation);
        p.throttle=0;p.velocity.fill(0);
        if((from==='chain'||from==='ripple') && !fired && fraction>.14){
            const m=s.minefield.mines.find(m=>m.x===c.x+304 && m.z===c.z-384);
            s.fireBeam('player',{kind:'beam',range:600,damageFlat:15},eye,aim.fromArray(m.position).sub(eye).normalize(),'review');
            fired=true;
        }
        if(draw){s.snapshotInterpolationState();s.syncRender(0,performance.now());}
        else s.renderer.updateWorldVisuals();
    };
}
