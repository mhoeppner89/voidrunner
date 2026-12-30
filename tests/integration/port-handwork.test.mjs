import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Triangle,Vector3} from 'three';
import {readCast} from '../../src/game/portCast/rider.js';
import {Look} from '../../src/game/opusHelixKit.js';
import {barFigure} from '../../src/game/barCustomers.js';
import {TASKS,STANCES,castMember,taskHands} from '../../src/game/planetPortPeople.js';

const data=readFileSync(new URL('../../src/game/portCast/cast.bin',import.meta.url));
const cast=readCast(data.buffer.slice(data.byteOffset,data.byteOffset+data.length));
const look=new Look({lowPower:true}),TABLE=.75;

function figure(who,job,{stance,bench,fitted=true}={}){
    const task=TASKS[job],[legs,sink]=STANCES[stance??(job==='marshal'||job==='wrench'?'plant':'stand')];
    const person=castMember(who);
    const f=barFigure(look,typeof person==='string'?person:{...person},{model:fitted?cast(person):undefined,legs,phase:1,
        spine:{slouch:.08},hands:taskHands(task,fitted),lean:task.lean,attention:task.attention,move:task.move});
    f.fittedCast=fitted;f.busy=0;f.stage={aloft:0};f.bench=bench;
    f.table=stance==='sit'?TABLE-sink+.02:undefined;f.surface=TABLE-sink;
    f.prop=(task.props??[]).map(draw=>f.hold(draw,look.surface));
    return f;
}
function points(mesh){
    const p=mesh.geometry.attributes.position;
    return Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));
}
// Closest distance between a hand and the surface of the thing it holds.
const near=new Vector3();
function gap(hand,mesh){
    const from=points(hand),p=points(mesh),index=mesh.geometry.index.array;
    let best=Infinity;
    for(let i=0;i<index.length;i+=3){
        const t=new Triangle(p[index[i]],p[index[i+1]],p[index[i+2]]);
        for(let j=0;j<from.length;j+=5)best=Math.min(best,t.closestPointToPoint(from[j],near).distanceToSquared(from[j]));
    }
    return Math.sqrt(best);
}
const lowest=mesh=>Math.min(...points(mesh).map(p=>p.y));
// Directions of the fingers out of the wrist in the sculpted grips.
const axes={glass:s=>[-s*.026,.019,.082],point:s=>[-s*.76,-.55,-.34],tablet:s=>[-s*.37,-.87,.1]};
const axis=new Vector3(),forearm=new Vector3();
function show(f,t,engaged=false){f.update(t,engaged);f.root.updateMatrixWorld(true);}
function wrists(f,job,t){
    for(const [i,arm] of [f.right,f.left].entries()){
        axis.fromArray(axes[TASKS[job].grips[i]]?.(arm.side)??[0,1,0]).applyQuaternion(arm.hand.quaternion);
        assert.ok(axis.angleTo(forearm.subVectors(arm.W,arm.E))<Math.PI/3+.02,`${job}: wrist ${i} bent too far at ${t}`);
    }
}
const lip=new Vector3(),rim=new Vector3();
function sipGap(f,top,radius){
    lip.set(0,-.067,.096).applyMatrix4(f.head.matrixWorld);
    return rim.set(0,top,-radius).applyMatrix4(f.prop[0].matrixWorld).distanceTo(lip);
}

// Which props each hand has to be touching the whole time: [right, left].
const held={read:[[],[0]],sip:[[0],[]],mug:[[0],[]],work:[[1],[0]],wrench:[[0],[]],offer:[[0],[0]],
    carry:[[0],[0]],marshal:[[0],[1]],pour:[[0],[1]]};
for(const [job,setups] of Object.entries({read:[{},{stance:'sit'}],sip:[{},{stance:'sit'},{stance:'perch'}],mug:[{},{stance:'sit'}],
    talk:[{},{stance:'sit'}],listen:[{},{stance:'sit'},{stance:'perch'}],work:[{bench:1.16},{bench:1}],wrench:[{}],offer:[{}],carry:[{}],
    marshal:[{}],watch:[{}],pour:[{},{bench:1.16}],point:[{}]}))
test('Port '+job+' keeps its grip with natural wrists',()=>{
    for(const setup of setups)for(const who of ['crew','drifter','lane-patron']){
        const f=figure(who,job,setup);
        for(const t of [0,2.4,4.3,6.1,7,8.4,9.6,12.5]){
            f.stage.aloft=t>7?.3:0;
            show(f,t);
            wrists(f,job,t);
            const hands=[f.right.hand,f.left.hand];
            for(const [i,list] of (held[job]??[[],[]]).entries())for(const id of list){
                const d=gap(hands[i],f.held[id]);
                assert.ok(d<.0065,`${who} ${job}: hand ${i} is ${(d*1000).toFixed(1)} mm from its prop at ${t}`);
            }
            if(setup.stance==='sit')for(const hand of hands)
                assert.ok(lowest(hand)>f.surface-.0015+f.root.position.y,`${who} ${job}: hand through the table at ${t}`);
        }
        if(setup.stance==='sit'&&job==='listen')for(const arm of [f.right,f.left])
            assert.ok(lowest(arm.hand)-f.surface<.003,'palms on the table');
        if(!f.seated&&(job==='listen'||job==='watch'))assert.ok(gap(f.left.hand,f.right.hand)<.004,'clasped hands touch');
    }
});

test('Port drinks reach the lower lip and finish before a conversation',()=>{
    for(const who of ['crew','docker','drifter','stock-traffic','lane-patron','mara-vek','rin-vek','elin-rua'])
        for(const [job,top,radius] of [['sip',.0466,.041],['mug',.05,.0415]]){
            const f=figure(who,job);
            show(f,0);
            assert.ok(sipGap(f,top,radius)>.2,'glass starts low');
            show(f,5);
            for(const t of [6.6,7.2,7.6,8.1]){show(f,t,true);assert.ok(sipGap(f,top,radius)<.003,`${who} ${job} misses the lip at ${t}`);}
            assert.ok(f.look<.01,'swallow before turning');
            for(let t=8.2;t<11;t+=.1)show(f,t,true);
            assert.ok(f.look>.9&&f.busy===0);
            // Already talking when the next sip is due.
            for(let t=11;t<22;t+=.2)show(f,t,true);
            assert.equal(f.busy,0);
        }
});

test('Port readers tap the glass of the slate without crossing it',()=>{
    const f=figure('crew','read'),slate=f.prop[0],tip=new Vector3();
    let closest=Infinity;
    for(let t=0;t<20;t+=.1){
        show(f,t);
        const inverse=slate.matrixWorld.clone().invert(),p=f.right.hand.geometry.attributes.position;
        let z=Infinity;
        for(let i=0;i<p.count;i++){
            tip.fromBufferAttribute(p,i).applyMatrix4(f.right.hand.matrixWorld).applyMatrix4(inverse);
            if(Math.abs(tip.x)<.11&&Math.abs(tip.y)<.075)z=Math.min(z,tip.z);
        }
        assert.ok(z>.0115,'finger through the display at '+t);
        closest=Math.min(closest,z);
    }
    assert.ok(closest<.0135,'finger never reaches the display');
});

test('Port bolt, stream and pointing hand stay on target',()=>{
    const wrench=figure('crew','wrench'),jaw=new Vector3();
    for(let t=0;t<4;t+=.2){
        show(wrench,t);
        jaw.set(0,.31,0).applyQuaternion(wrench.prop[0].quaternion).add(wrench.prop[0].position);
        assert.ok(jaw.distanceTo(new Vector3(-.045,1.39,.44))<1e-6,'ring slipped off the bolt');
    }
    const barman=figure('docker','pour');
    let poured=false;
    for(let t=0;t<11;t+=.1){
        show(barman,t);
        if(!barman.stream.visible)continue;
        poured=true;
        const mouth=new Vector3(0,.15,0).applyMatrix4(barman.prop[0].matrix).applyMatrix4(barman.prop[1].matrix.clone().invert());
        assert.ok(mouth.y>.1&&Math.hypot(mouth.x,mouth.z)<.03,'pouring past the glass');
    }
    assert.ok(poured);
    const guide=figure('crew','point');
    show(guide,2.6);
    axis.fromArray(axes.point(-1)).normalize().applyQuaternion(guide.right.hand.quaternion);
    assert.ok(axis.z>.99);
});

test('Figures without fitted hands keep the original port poses',()=>{
    for(const [job,task] of Object.entries(TASKS)){
        assert.equal(taskHands(task,false),task.hands);
        const f=figure('crew',job,{fitted:false});
        const scale=f.right.hand.scale.x;
        for(const t of [0,3,7.5])show(f,t);
        assert.equal(f.right.hand.scale.x,scale);
        assert.equal(f.handwork,undefined);
    }
});
