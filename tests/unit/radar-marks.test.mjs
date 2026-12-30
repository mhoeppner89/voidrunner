import test from 'node:test';
import assert from 'node:assert/strict';
import {projectMarks,radarAltitudeTick} from '../../src/game/radarMarks.js';

test('paint order protects threats and selection without capping a fleet or changing sensor order',()=>{
    const fighters=Array.from({length:20},(_,i)=>({type:'hostile',x:i/30,y:.1}));
    const contacts=[{type:'missile'},...fighters,{type:'location',selected:true},{type:'wreck'},{type:'unknown'}];
    const pool=[];
    projectMarks(pool,contacts,34,()=>1);
    assert.equal(pool[0].contact.type,'wreck');
    assert.equal(pool.at(-1).contact.type,'missile');
    assert.equal(pool.at(-2).contact.selected,true);
    assert.equal(pool.filter(m=>m.contact.type==='hostile').length,20);
    assert.equal(contacts[0].type,'missile');
    projectMarks(pool,[fighters[0]],34,()=>1);
    assert.equal(pool.length,1);
});

test('only multiple nearby, overlapping pulse returns share the formation mark',()=>{
    const fix={type:'formation',x:.2,y:.2,fix:[1000,0,1000]};
    const echo={type:'echo',x:.2,y:.2,fix:[1010,0,1010]};
    const high={...echo,fix:[1000,900,1000]};
    const wide={...echo,x:.55};
    const pool=[];
    projectMarks(pool,[fix,echo,high,wide],34,()=>1);
    assert.ok(pool.every(m=>!m.folded));
    projectMarks(pool,[fix,echo,high,wide,{...echo,x:.21}],34,()=>1);
    assert.deepEqual(pool.filter(m=>!m.folded).map(m=>m.contact),[high,wide]);
    projectMarks(pool,[echo],34,()=>1);
    assert.equal(pool[0].folded,false);
});

test('height chevrons show the shallow carrier approach and stay short across pixel densities',()=>{
    for(const ratio of [1,2])for(const direction of [-1,1]){
        const cue=magnitude=>radarAltitudeTick({y:0,ratio,direction,magnitude,canvasHeight:78*ratio});
        assert.equal(cue(.05),undefined);
        assert.ok(cue(.08));
        assert.ok(cue(.5).startY*direction>0);
        assert.equal(cue(1).length,3.6*ratio);
    }
});

test('only new anonymous ships get a cue and a sweep cannot retrigger it',async()=>{
    const {sampleAcquisitions:sample}=await import('../../src/game/radarScope.js');
    const scope={},ship=(trackId,type='unknown')=>({type,trackId});
    const old=ship('already-here'),first=ship('a','unresolved'),second=ship('b');
    assert.equal(sample(scope,[old],1),false);
    assert.equal(old.arrivalAge,undefined);
    assert.equal(sample(scope,[ship('already-here'),{type:'echo'},{type:'unresolved'},ship('trader','neutral')],2),false);
    assert.ok(sample(scope,[first,second],3));assert.equal(first.arrivalAge,0);
    const tracked=ship('a');
    assert.equal(sample(scope,[tracked,ship('other')],3.5),false);
    assert.equal(tracked.arrivalAge,.5);
    sample(scope,[ship('a','hostile')],3.6);
    const resolved=ship('a');
    assert.equal(sample(scope,[resolved],3.8),false);assert.equal(resolved.arrivalAge,undefined);
    assert.equal(sample(scope,[{...ship('ghost'),ghost:true}],15),false);
    assert.equal(sample(scope,[ship('a')],34),false);
    assert.equal(sample(scope,[ship('a')],80),true);
    assert.equal(sample(scope,[ship('a')],1),false,'silent baseline after clock reset');
});

test('nearby simultaneous blips share one iris and reduced motion stays still',async()=>{
    const {drawAcquisitions}=await import('../../src/game/radarMarks.js');
    const pool=[],radii=[],ctx={beginPath(){},moveTo(){},arc(x,y,r){radii.push(r);},stroke(){}};
    function draw(age,reduced=false){
        radii.length=0;
        projectMarks(pool,[-.6,-.58].map(x=>({x,y:0,type:'unknown',arrivalAge:age})),50,()=>1);
        return drawAcquisitions(ctx,pool,50,reduced);
    }
    assert.equal(draw(0),1);assert.equal(radii[0],11);
    assert.equal(draw(.45),1);assert.equal(radii[0],6);
    assert.equal(draw(0,true),1);assert.equal(radii[0],6);
    assert.equal(draw(1.21,true),0);assert.equal(draw(1.61),0);
    projectMarks(pool,[-.9,-.5,0,.4,.8].map(x=>({x,y:0,type:'unknown',arrivalAge:.3})),50,()=>1);
    assert.equal(drawAcquisitions(ctx,pool,50,false),3);
});

test('course dots clear the rear escort and a rim contact keeps its elevation on a phone',async()=>{
    const {drawRadarMarks}=await import('../../src/game/radarMarks.js');
    const dots=[],tips=[];
    const ctx={canvas:{height:76},save(){},restore(){},scale(){},beginPath(){},moveTo(){},closePath(){},
        arc(x,y,r){if(r<1.5)dots.push([x,y]);},lineTo(x,y){tips.push([x,y]);},fill(){},stroke(){}};
    const group={type:'hostile',surveyFlyby:true,surveyPass:true,bearingGroup:0};
    drawRadarMarks(ctx,[],[
        {...group,x:0,y:0,groupLeader:true,trailX:-1,trailY:0},
        {...group,x:-.5,y:0,groupMember:true},
        {type:'unresolved',x:0,y:-1,altitude:.3},
    ],34,1,()=>1,false,0);
    assert.deepEqual(dots,[[-22,0],[-26,0]]);
    assert.ok(tips.some(([x,y])=>x===9 && y< -34 && y> -38));
});
