import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {HestiaFlight} from '../../src/game/cockpits/hestiaFlight.js';
import {STARTER_COCKPIT} from '../../src/game/cockpitDefinitions.js';
import {PaintedCockpit} from '../../src/game/cockpitArtwork.js';

test('the 3D stick receives raw steering once and preserves its pose on hold',()=>{
    const art=new PaintedCockpit({dataset:{}});
    art.active=true;
    art.dirty=false;
    art.interior={};
    art.layout={width:1851,height:850};
    art.damage={update(){}};
    art.setEngaged=()=>{};
    const steering={yaw:-.75,pitch:.6};
    art.update(1/60,steering);
    assert.deepEqual(art.pose,{x:-.75,y:.6});
    art.update(0,{});
    assert.deepEqual(art.pose,{x:-.75,y:.6});
    art.interior=undefined;
    art.showPose=()=>{};
    art.update(1/60,{});
    assert.ok(art.pose.x>-.75&&art.pose.x<0,'painted grip still eases back to centre');
});

// The three readouts are DOM overlays. A glove crossing into one of them
// gets cut off at the glass edge, even if the 3D geometry itself is valid.
for(const touchDevice of [false,true]){
    test('Hestia controls clear the glass through full travel on '+(touchDevice?'phones':'desktop'),t=>{
        const deck=new HestiaFlight({touchDevice});
        t.after(()=>deck.dispose());
        const {rigs,eye}=deck;
        assert.notEqual(rigs.root.getObjectByName('Right sleeve').material,
            rigs.root.getObjectByName('Right glove').material,'rigid sleeves do not invalidate the morph shader');
        const {width,height,monitors:{own,target}}=STARTER_COCKPIT;
        const point=new Vector3();
        for(const x of [-1,0,1])for(const y of [-1,0,1]){
            // Settle the column in each corner with idle, cruise and boost.
            for(let i=0;i<60;i++)rigs.update(1/60,{x,y},(y+1)/2,y===1);
            rigs.root.updateMatrixWorld(true);
            let left=0,right=0;
            rigs.root.traverse(mesh=>{
                if(!mesh.isMesh)return;
                const count=mesh.geometry.attributes.position.count;
                for(let i=0;i<count;i++){
                    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).project(eye);
                    const u=(point.x+1)*width/2,v=(1-point.y)*height/2;
                    if(!Number.isFinite(u+v))assert.fail('Invalid control vertex');
                    if(v<own.y||v>own.y+own.height)continue;
                    if(u>=0&&u<own.x)left++;
                    if(u>target.x+target.width&&u<=width)right++;
                    if(u>=own.x&&u<=target.x+target.width)
                        assert.fail(mesh.name+' crosses the instruments at '+[u,v]+' with input '+[x,y]);
                }
            });
            assert.ok(left&&right,'both controls remain in frame');
        }
    });
}

test('Opus stick turns in its bearing and the left thumb rests on trim, clear of release',async t=>{
    const deck=new HestiaFlight({touchDevice:false});
    t.after(()=>deck.dispose());
    await deck.select('opus');
    const {rigs,current}=deck,{stick,root}=rigs;
    const pivot=current.userData.stickPivot;
    const column=stick.getObjectByName('Control column');
    const switches=stick.getObjectByName('Grip switches').geometry.attributes;
    const hand=stick.getObjectByName('Left glove');
    const point=new Vector3(),ring=new Vector3();
    // The shaft ends in a round cross section centred on the ball. Find
    // the centre from opposite extremes of that ring in stick space.
    const positions=column.geometry.attributes.position;
    const foot=[];
    for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i);
        if(point.length()<12)foot.push(point.clone());
    }
    assert.ok(foot.length>=16);
    for(const axis of ['x','y','z']){
        const values=foot.map(p=>p[axis]);
        ring[axis]=(Math.min(...values)+Math.max(...values))/2;
    }
    for(const x of [-1,0,1])for(const y of [-1,0,1]){
        for(let i=0;i<60;i++)rigs.update(1/60,{x,y},0,false);
        root.updateMatrixWorld(true);
        assert.ok(ring.clone().applyMatrix4(column.matrixWorld).distanceTo(pivot)<.01);
    }
    // Both meshes are rigidly attached to the column. Measure the actual
    // separation of the thumb surface and the silver and red button caps.
    const trim=[],release=[],color=new Vector3();
    for(let i=0;i<switches.position.count;i++){
        color.fromBufferAttribute(switches.color,i);
        if(color.z>.35)trim.push(point.fromBufferAttribute(switches.position,i).clone());
        if(color.x>.4&&color.y<.1)release.push(point.fromBufferAttribute(switches.position,i).clone());
    }
    assert.ok(trim.length&&release.length);
    let trimGap=Infinity,releaseGap=Infinity;
    const glove=hand.geometry.attributes.position;
    for(let i=0;i<glove.count;i++){
        point.fromBufferAttribute(glove,i);
        if(point.x<50)continue;
        point.applyMatrix4(hand.matrix);
        for(const v of trim)trimGap=Math.min(trimGap,v.distanceTo(point));
        for(const v of release)releaseGap=Math.min(releaseGap,v.distanceTo(point));
    }
    assert.ok(trimGap<3,'thumb must touch trim, gap '+trimGap);
    assert.ok(releaseGap>8,'thumb must clear weapon release, gap '+releaseGap);
});

test('throttle grip tightens during travel and boost, relaxes at rest and resets on shell change',async t=>{
    const deck=new HestiaFlight({touchDevice:false});
    t.after(()=>deck.dispose());
    await deck.select('opus');
    const {rigs}=deck;
    const glove=rigs.lever.getObjectByName('Right glove');
    const pressure=()=>glove.morphTargetInfluences[0];
    const drive=(burn,quiet=false)=>rigs.update(1/60,{x:0,y:0},1,burn,{quiet});
    drive(false);
    assert.ok(pressure()>0);
    for(let i=0;i<60;i++)drive(false);
    assert.ok(pressure()<.001);
    for(let i=0;i<30;i++)drive(true);
    assert.ok(pressure()>.99);
    drive(true,true);
    assert.equal(pressure(),0);
    drive(true);
    rigs.mountStick();
    assert.equal(pressure(),0);
});

test('held afterburner advances the throttle and leaves both controls steady',async t=>{
    const deck=new HestiaFlight({touchDevice:false});
    t.after(()=>deck.dispose());
    await deck.select('opus');
    const {rigs}=deck;
    const pose={x:.4,y:-.2};
    for(const fps of [30,60]){
        const drive=burn=>rigs.update(1/fps,pose,1,burn,{quiet:false,shot:0});
        for(let i=0;i<2*fps;i++)drive(false);
        const stick=rigs.stick.quaternion.clone();
        const cruise=rigs.lever.rotation.x;
        for(let i=0;i<2*fps;i++)drive(true);
        const boost=rigs.lever.rotation.x;
        assert.ok(boost<cruise-.05);
        for(let i=0;i<fps;i++){
            drive(true);
            assert.ok(rigs.stick.quaternion.angleTo(stick)<1e-6,'stick shifted at '+fps+' fps');
            assert.ok(Math.abs(rigs.lever.rotation.x-boost)<1e-6,'throttle shifted at '+fps+' fps');
        }
    }
});

test('both wrists carry on into the sleeves through full travel on Opus',async t=>{
    // Wrist angles against the third metacarpal, which the glove is built
    // on. Positive bend is extension, sideways is towards the little finger.
    const palms={Left:[-20.5,-9,-65],Right:[-5,-3,-64]};
    for(const touchDevice of [false,true]){
        const deck=new HestiaFlight({touchDevice});
        t.after(()=>deck.dispose());
        await deck.select('opus');
        const {rigs}=deck,arm=new Vector3();
        for(const x of [0,-1,1])for(const y of [0,-1,1])for(const throttle of [.4,0,1]){
            for(let i=0;i<90;i++)rigs.update(1/60,{x,y},throttle,throttle===1);
            rigs.root.updateMatrixWorld(true);
            const neutral=!x&&!y&&throttle===.4;
            for(const [side,[a,u,v]] of Object.entries(palms)){
                const hand=rigs.root.getObjectByName(side+' glove').matrixWorld.clone().invert();
                const sleeve=rigs.root.getObjectByName(side+' sleeve');
                const {attributes,index,drawRange}=sleeve.geometry;
                if(neutral)assert.ok(drawRange.count<index.count,'skip offscreen folds at rest');
                for(let i=drawRange.count;i<index.count;i++){
                    arm.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(sleeve.matrixWorld).project(deck.eye);
                    if(arm.y>=-1)assert.fail(side+' sleeve clipped inside view');
                }
                arm.set(0,0,1).transformDirection(sleeve.matrixWorld).transformDirection(hand);
                const bend=(Math.atan2(arm.y,-arm.z)-Math.atan2(u,-v))*180/Math.PI;
                const sideways=(Math.atan2(arm.x,-arm.z)-Math.atan2(a,-v))*180/Math.PI;
                const where=side+' at '+[x,y,throttle]+(touchDevice?' on phones':'')+': '+[bend,sideways].map(Math.round);
                if(neutral)assert.ok(bend>0&&bend<20&&Math.abs(sideways)<10,where);
                assert.ok(bend>-15&&bend<30&&Math.abs(sideways)<25,where);
            }
        }
    }
});
