import test from 'node:test';
import assert from 'node:assert/strict';
import {OneFactor,Vector3,ZeroFactor} from 'three';
import {SHIPS} from '../../src/game/data.js';
import {CockpitDamageView} from '../../src/game/cockpitDamageView.js';
import {createShell as hestia} from '../../src/game/cockpits/hestiaOpus.js';
import {createShell} from '../../src/game/cockpits/fleetDecks.js';
import {WIDTH,HEIGHT,FOCAL,CX,CY} from '../../src/game/cockpits/flightDeckKit.js';

const sun=new Vector3(1,.4,.3).normalize();
const shell=id=>id==='wayfarer'?hestia():createShell(id);
const run=(smoke,seconds,each=()=>{})=>{for(let i=0;i<seconds*60;i++){smoke.update(1/60,sun,.8);each();}};
// Instances in draw order: puffs by age, then one nozzle per open leak.
function instances({mesh}){
    const {place,look}=mesh.geometry.attributes;
    return Array.from({length:mesh.geometry.instanceCount},(_,i)=>{
        const [x,y,z,radius]=place.array.subarray(i*4,i*4+4),[age,density,heat,jet]=look.array.subarray(i*4,i*4+4);
        return {x:(CX-FOCAL*x/z)/WIDTH,y:(CY+FOCAL*y/z)/HEIGHT,z,radius,age,density,heat,jet};
    });
}

test('every hull leaks from its own torn parts and keeps the sight line open',()=>{
    for(const {id} of Object.values(SHIPS).filter(s=>!s.npcOnly)){
        const {smoke,vents}=shell(id).userData.damageModel;
        smoke.setLevel(4);
        run(smoke,6);
        const all=instances(smoke),jets=all.filter(p=>p.jet);
        assert.equal(jets.length,vents.length,id);
        jets.forEach((jet,i)=>assert.ok(Math.hypot(jet.x-vents[i].x,jet.y-vents[i].y)<1e-4,id+' nozzle sits on the tear'));
        assert.ok(all.length>25&&all.length<=68,id+' '+all.length);
        for(const p of all){
            assert.ok(Object.values(p).every(Number.isFinite),id);
            // Between the pilot's hands and the frame, at the sides.
            assert.ok(p.z<-300&&p.z>-650,id);
            assert.ok(Math.abs(p.x-.5)>.14&&p.x>-.1&&p.x<1.1&&p.y>-.15&&p.y<.75,id+' '+p.x+','+p.y);
        }
    }
});

test('each hull stage opens more leaks and thickens the first',()=>{
    const {smoke}=shell('demon').userData.damageModel;
    const seen=[];
    for(const stage of [1,2,3,4]){
        smoke.setLevel(stage);
        run(smoke,6);
        // Average over the pressure swings.
        let first=0,count=0,frames=0;
        run(smoke,6,()=>{const all=instances(smoke);count+=all.length;first+=all.find(p=>p.jet)?.radius??0;frames++;});
        seen.push({leaks:instances(smoke).filter(p=>p.jet).length,count:count/frames,first:first/frames});
    }
    assert.deepEqual(seen.map(s=>s.leaks),[0,1,2,4]);
    for(let i=1;i<seen.length;i++)assert.ok(seen[i].count>seen[i-1].count&&seen[i].first>seen[i-1].first);
});

test('puffs fade in and out without a visible step and never repeat a cycle',()=>{
    const {smoke}=shell('atlas').userData.damageModel;
    smoke.setLevel(4);
    let last=0,previous,worst=0;
    const history=[];
    run(smoke,24,()=>{
        const puffs=instances(smoke).filter(p=>!p.jet),total=puffs.reduce((n,p)=>n+p.density,0);
        // Total cover may only change by a fraction of one puff per frame.
        if(previous!==undefined)worst=Math.max(worst,Math.abs(total-previous));
        previous=total;
        if(++last%30===0)history.push(total.toFixed(4));
    });
    assert.ok(worst<.7,'largest step '+worst);
    assert.equal(new Set(history).size,history.length);
});

test('repairs let the last wisps clear, a held view settles and an intact hull stays idle',()=>{
    const {smoke}=shell('blade').userData.damageModel,{mesh}=smoke;
    const version=()=>mesh.geometry.attributes.place.version;
    const idle=version();
    run(smoke,1);
    smoke.setLevel(1);
    run(smoke,1);
    assert.equal(version(),idle);
    smoke.setLevel(4);
    run(smoke,5);
    smoke.setLevel(0);
    smoke.update(1/60,sun,.8);
    assert.ok(mesh.visible&&smoke.count>10,'no hard cut');
    run(smoke,2);
    assert.ok(!mesh.visible&&!smoke.count);
    const rest=version();
    run(smoke,1);
    assert.equal(version(),rest);
    // Hold freezes the clock, including across stage changes and repairs.
    smoke.setLevel(3);
    smoke.update(0,sun,.8);
    const held=smoke.count,frame=version();
    assert.ok(held>5);
    smoke.update(0,sun,.8);
    assert.equal(version(),frame);
    smoke.setLevel(0);
    smoke.update(0,sun,.8);
    assert.ok(!mesh.visible&&!smoke.count);
});

test('smoke leaves the canopy mask alone and is released with the shell',()=>{
    const group=shell('iris'),{smoke}=group.userData.damageModel,{material}=smoke.mesh;
    assert.equal(material.depthWrite,false);
    // The windscreen silhouette is read from alpha.
    assert.equal(material.blendSrcAlpha,ZeroFactor);
    assert.equal(material.blendDstAlpha,OneFactor);
    const meshes=[];
    group.traverse(o=>{if(o.isMesh)meshes.push(o);});
    assert.ok(meshes.includes(smoke.mesh));
});

test('the damage view stops smoke for reduced effects and when the pilot changes cockpit',()=>{
    const calls=[],smoke={setLevel:n=>calls.push(n),clear:()=>calls.push('clear')};
    const view=Object.create(CockpitDamageView.prototype);
    Object.assign(view,{model:{smoke,vents:[]},smoke:[],lamps:[],fx:{querySelectorAll:()=>[]},stage:3,reduced:false,
        glass:{},metal:{},alert:{}});
    view.updateSmoke();
    view.reduced=true;
    view.updateSmoke();
    assert.deepEqual(calls,[3,'clear']);
    calls.length=0;
    const media=globalThis.matchMedia,preference={matches:true};
    globalThis.matchMedia=()=>preference;
    try{view.reduced=false;view.updateSmoke();}finally{globalThis.matchMedia=media;}
    assert.deepEqual(calls,['clear']);
    view.definition={};
    preference.matches=false;
    view.update(3,false,800,400,0);
    view.update(3,false,800,400,16);
    preference.matches=true;
    view.update(3,false,800,400,32);
    assert.deepEqual(calls,['clear',3,'clear'],'changing system preferences in flight takes effect once');
    calls.length=0;
    view.setStage(0);
    assert.deepEqual(calls,[0]);
    view.setModel(undefined);
    assert.deepEqual(calls,[0,'clear']);
});
