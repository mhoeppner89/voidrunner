import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4} from 'three';
import {updateBearing} from '../../src/game/radarBearing.js';

const camera={matrixWorldInverse:new Matrix4()};
const pilot={position:[0,0,0],rotation:[0,0,0,1]};
const survey=fix=>({type:'unresolved',surveySignal:true,fix,trackId:'survey-convoy'});
const capital=(fix,id='heavy')=>({type:'hostile',trackId:id,capitalClass:'frigate',fix});
const view=(scope,contacts,time,inside=false,clear=true)=>
    updateBearing(scope,contacts,pilot,time,camera,inside,()=>clear);

test('one camera-relative bearing from first contact to cover, with no view through a bulkhead',()=>{
    const scope={};
    assert.equal(view(scope,[],0),undefined);
    const signal=survey([1000,1000,-1000]);
    const cue=view(scope,[signal],1);
    assert.equal(cue.resolved,false);
    assert.ok(Math.abs(cue.angle+Math.PI/4)<1e-6);
    const right=view(scope,[survey([1200,-400,200])],2);
    assert.ok(right.angle>0 && right.angle<Math.PI/2);
    const prior=right.angle;
    const atSix=view(scope,[survey([0,0,1500])],2.1);
    assert.equal(atSix.angle,prior);
    const group=()=>[0,1,2,3,4,5,6,7].map(i=>({type:'hostile',surveyFlyby:true,surveyPass:true,
        bearingId:i,capitalClass:i===3?'frigate':undefined,fix:[(i-3)*60,0,-900]}));
    const marks=group();
    const id=view(scope,marks,3);
    assert.equal(id.resolved,true);assert.equal(id.anchor,3);
    assert.equal(marks.filter(c=>c.groupMember).length,7);
    const before=id.opacity;
    assert.ok(view(scope,group(),4,true,false).opacity>before);
    for(let i=5;i<=7;i++)assert.ok(view(scope,group(),i,true,false));
    assert.ok(view(scope,group(),8,true));
    assert.ok(view(scope,group(),8.7,true).opacity<before);
    assert.equal(view(scope,group(),9.5,true),undefined);
    assert.equal(view(scope,group().map(m=>({...m,surveyPass:false})),10,true),undefined);
    assert.equal(view(scope,[],11),undefined);
});

test('motion uses measured world positions across turns and ignores lone ships, ghost tracks and pulse echoes',()=>{
    const scope={};
    const m=capital([900,-200,-500]);
    assert.equal(view(scope,[m],0),undefined);
    const moving={position:[400,0,0],rotation:[0,0,1,0]};
    assert.equal(updateBearing(scope,[m],moving,1,camera,false),undefined);
    assert.equal(m.trailX,undefined);
    const next=capital([800,-200,-500]);
    assert.ok(updateBearing(scope,[next],moving,1.5,camera,false));
    assert.equal(next.trailX,-1);
    assert.equal(view(scope,[{...next,ghost:true},{type:'echo',fix:[600,0,0]}],2),undefined);
    assert.equal(view(scope,[{type:'hostile',trackId:'fighter',fix:[900,0,0]}],3),undefined);
});

test('strong coarse returns and closing fighters share the cue without revealing anonymous targets',()=>{
    for(const mode of ['formation','pair']){
        const scope={};
        const marks=x=>mode==='formation'?[{type:'formation',strength:2,fix:[x,0,-800]}]:
            [{type:'hostile',trackId:'a',fix:[x,0,-800]},{type:'hostile',trackId:'b',fix:[x+90,40,-800]}];
        assert.equal(view(scope,marks(1300),0),undefined);
        const c=marks(1200),cue=view(scope,c,1);
        assert.equal(cue.resolved,mode==='pair');
        assert.equal(c.filter(m=>m.trailX!=null).length,1);
        assert.equal(view(scope,[],1.05),undefined);
        assert.equal(view(scope,marks(1600),3),undefined);
    }
});
