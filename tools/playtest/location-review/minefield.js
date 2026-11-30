const shots={
    approach:[[-160,410,2280],[0,0,-280]],
    intersection:[[90,170,700],[0,0,-480]],
    lane:[[0,16,1180],[0,0,-1320]],
    cross:[[0,24,80],[430,28,-490]],
    chain:[[350,80,-57],[304,55,-384]],
    lure:[[288,42,-212],[285,25,-400]],
    escape:[[172,80,-47],[285,25,-370]],
};
export const paths={'Approach':['approach','intersection'],'Lane run':['lane','cross'],
    'Chain reaction':['chain','chain'],'Lure pursuit':['lure','escape']};
export async function makeCamera(s){
    const T=await import('three');
    const {LOCATIONS}=await import('/src/game/data.js');
    const c=new T.Vector3(...LOCATIONS['wardline-minefield'].position);
    const eye=new T.Vector3(),aim=new T.Vector3(),end=new T.Vector3(),up=new T.Vector3(0,1,0);
    const q=new T.Quaternion(),mat=new T.Matrix4(),p=s.save.player;
    let fired=false,prior;
    return (from,to=from,fraction=0,draw=true)=>{
        if(prior!==from || !fraction){
            s.clearTransientSpace();s.setupArena({site:'wardline-minefield',scenario:'free-flight',testMode:'review'},false);
            fired=false;prior=from;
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
        if(from==='chain' && !fired && fraction>.14){
            const m=s.minefield.mines.find(m=>m.x===c.x+304 && m.z===c.z-384);
            s.fireBeam('player',{kind:'beam',range:600,damageFlat:15},eye,aim.fromArray(m.position).sub(eye).normalize(),'review');
            fired=true;
        }
        if(draw){s.snapshotInterpolationState();s.syncRender(0,performance.now());}
        else s.renderer.updateWorldVisuals();
    };
}
