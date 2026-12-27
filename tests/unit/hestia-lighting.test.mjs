import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera, Vector3} from 'three';
import {HestiaFlight} from '../../src/game/cockpits/hestiaFlight.js';

function cockpit(t){
    const flightLighting={
        sun:new Vector3(1,0,0),starlit:true,daylight:1,
        bounce:{level:8,x:-8,y:0,color:'#ff0000'},
        traffic:{level:8,x:8,y:0,color:'#0000ff'},
        blast:{level:0},
        sampleCockpit(){return this;},
    };
    const deck=new HestiaFlight({flightLighting,skyTime:0,camera:new PerspectiveCamera()});
    t.after(()=>deck.dispose());
    deck.updateLighting(1/60);
    return deck;
}

test('Hestia blends competing reflections and smooths changes in bearing and daylight',t=>{
    const deck=cockpit(t),field=deck.view.flightLighting;
    const {wash,key}=deck;
    assert.equal(wash.position.x,0);
    assert.equal(wash.color.r,.5);
    assert.equal(wash.color.b,.5);
    field.bounce.level=0;
    field.daylight=0;
    deck.view.skyTime=.06;
    deck.updateLighting(1/60);
    assert.ok(wash.position.x>0&&wash.position.x<2);
    assert.ok(wash.color.r>.4&&wash.color.r<.5);
    assert.ok(key.intensity>1.8&&key.intensity<2.3);
    for(let i=0;i<60;i++)deck.updateLighting(1/60);
    assert.ok(wash.position.x>7.99&&key.intensity<.001);
});

test('Hestia softens repeated hits, lets the flash decay and respects reduced effects',t=>{
    const deck=cockpit(t),light=deck.pulse;
    for(let i=0;i<12;i++){
        deck.flash('shield',i%2?-1:1,0,1);
        deck.flash('blast',0,1,.1);
        const prior=light.intensity;
        deck.updateLighting(1/60);
        assert.ok(light.intensity>=prior&&light.intensity-prior<1.2);
        assert.ok(Math.abs(light.position.x)<.5);
    }
    assert.ok(light.intensity>2.5&&light.color.b>light.color.r);
    for(let i=0;i<60;i++)deck.updateLighting(1/60);
    assert.ok(light.intensity<.002);
    deck.view.reducedHyperdriveMotion=true;
    deck.flash('blast',0,0,1);
    deck.updateLighting(1/60);
    assert.equal(light.intensity,0);
    assert.equal(deck.wash.intensity,0);
});

test('a late mask cannot overwrite the restored cockpit, and a failed fence gets one live read',async t=>{
    const deck=cockpit(t);
    await deck.select('opus');
    let reads=0,disposed=0,active;
    const renderer={
        getClearColor:()=>0,getClearAlpha:()=>1,setClearColor(){},render(){},
        setRenderTarget(target){active=target;},
        async readRenderTargetPixelsAsync(target){
            target.addEventListener('dispose',()=>disposed++);
            throw Error('unavailable fence');
        },
        readRenderTargetPixels(target,x,y,w,h,pixels){
            reads++;
            pixels[((h-1)*w+7)*4+3]=255;
        },
    };
    deck.view.contextGeneration=1;
    const stale=deck.sampleMask(renderer);
    assert.equal(active,null);
    deck.view.contextGeneration++;
    await stale;
    assert.equal(reads,0);
    assert.equal(deck.mask,undefined);
    await deck.sampleMask(renderer);
    assert.equal(reads,1);
    assert.equal(disposed,2);
    assert.equal(deck.mask[7],255);
    assert.equal(deck.mask[0],0);
});

test('Opus annunciators follow independent pilot, radio and threat states without moving the shell',async t=>{
    const deck=cockpit(t);
    await deck.select('opus');
    const art={broadcasting:true,lockState:'off'};
    const session={ui:{},save:{world:{time:8},player:{}},rackProgress:0};
    const step=()=>{
        const s=deck.updateSystems(session,art,1/60);
        deck.rigs.update(1/60,{x:0,y:0},.5,false,s);
        return s;
    };
    const metal=deck.current.getObjectByName('hestia-metal').geometry.attributes.position;
    const lamps=deck.current.getObjectByName('hestia-light').geometry.attributes.color;
    const glove=deck.rigs.stick.getObjectByName('Left glove');
    const exposure=deck.current.getObjectByName('hestia-veil').geometry.attributes.color;
    const before=step();
    assert.ok(before.xpdr&&!before.threat&&!before.armed&&!before.radio&&!before.drive);
    const original=metal.array.slice(),lampVersion=lamps.version;
    step();
    assert.equal(lamps.version,lampVersion);
    art.broadcasting=false;
    session.autopilot=true;
    session.rackProgress=1;
    const tracking=step();
    assert.ok(!tracking.xpdr&&tracking.drive&&tracking.armed&&!tracking.threat);
    assert.ok(lamps.version>lampVersion);
    assert.ok(metal.array.some((v,i)=>v!==original[i]));
    session.rackProgress=0;
    art.lockState='missile';
    session.ui.commsMessage={};
    session.lastPlayerGunAt=8;
    const warning=step();
    assert.ok(warning.threat&&!warning.armed&&warning.radio);
    assert.ok(glove.morphTargetInfluences[0]>0);
    assert.ok(deck.rigs.stick.rotation.x>0);
    session.save.world.time=9;
    deck.view.reducedHyperdriveMotion=true;
    for(let i=0;i<60;i++)step();
    assert.equal(glove.morphTargetInfluences[0],0);
    assert.ok(Math.abs(deck.rigs.stick.rotation.x)<1e-6);
    const steady=exposure.version;
    deck.key.position.set(1,0,0);
    step();
    assert.equal(exposure.version,steady);
    deck.view.reducedHyperdriveMotion=false;
    step();
    assert.ok(exposure.version>steady);
    assert.deepEqual(deck.eye.position.toArray(),[0,0,0]);
    assert.deepEqual(deck.current.position.toArray(),[0,0,0]);
});

test('Opus reveals damage in the same batch, holds steady in reduced mode and repairs cleanly',async t=>{
    const deck=cockpit(t);
    await deck.select('opus');
    const art={root:{dataset:{damageStage:'0'}}};
    const session={ui:{},save:{world:{time:0},player:{}}};
    const step=()=>deck.updateSystems(session,art,1/60);
    const metal=deck.current.getObjectByName('hestia-metal').geometry;
    const lamps=deck.current.getObjectByName('hestia-light').geometry.attributes.color;
    assert.equal(step().caution,1);
    const original=lamps.array.slice(),count=metal.drawRange.count;
    let last=count;
    for(const stage of [1,2,3,4]){
        art.root.dataset.damageStage=String(stage);
        assert.equal(step().caution,stage===1?1:2);
        assert.ok(metal.drawRange.count>last);
        last=metal.drawRange.count;
    }
    assert.equal(last,metal.index.count);
    session.save.world.time=1;
    assert.equal(step().caution,0);
    deck.view.reducedDamageEffects=true;
    assert.equal(step().caution,2);
    for(const [x,y] of deck.current.userData.damageModel.seams)
        assert.ok(x>0&&x<1&&y>0&&y<1&&Math.abs(x-.5)>.25);
    art.root.dataset.damageStage='0';
    assert.equal(step().caution,1);
    assert.equal(metal.drawRange.count,count);
    assert.deepEqual(lamps.array,original);
});

test('canopy faults follow the sloping windscreen and the opposite rake of the side glass',async t=>{
    const deck=cockpit(t);
    await deck.select('opus');
    const {paneProjection,vents}=deck.current.userData.damageModel;
    const project=paneProjection(925,200,1851,850);
    const origin=project(0,0,[]),up=project(0,-25,[]),down=project(0,25,[]);
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    assert.ok(distance(origin,[925,200])<1e-6);
    assert.ok(distance(up,origin)>distance(down,origin),'equal runs shorten towards the nose');
    const left=paneProjection(90,340,1851,850),right=paneProjection(1764,340,1851,850);
    for(const [x,y] of [[0,0],[6,-8],[-11,14]]){
        const a=left(x,y,[]),b=right(x,y,[]);
        assert.ok(Math.abs(a[0]+b[0]-1854)<2&&Math.abs(a[1]-b[1])<2);
    }
    for(const {x,y} of vents)assert.ok(x>0&&x<1&&y>0&&y<1&&Math.abs(x-.5)>.22);
});
