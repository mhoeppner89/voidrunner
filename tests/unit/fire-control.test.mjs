import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {gunIntercept,observeFireControl} from '../../src/game/fireControl.js';

const origin=new Vector3(),still=[0,0,0],point=[-45,0,-300];
const turn=angle=>[100*Math.cos(angle),100*Math.sin(angle),0];
function sample(tier,motion,step=1){
    const pilot={},ship={hull:80,velocity:still};
    for(let i=-48;i<=0;i+=step){
        ship.velocity=motion(i/60);
        observeFireControl(pilot,ship,tier,1+i/60);
    }
    return {pilot,ship};
}
function error(tier,motion,step){
    const {pilot,ship}=sample(tier,motion,step);
    const aim=new Vector3(),time=gunIntercept(pilot.fireControlTrack,ship,origin,point,still,500,aim);
    assert.ok(Math.abs(aim.length()-500*time)<.001);
    // Integrate the actual manoeuvre independently, including future samples
    // only after the predictor has committed to its firing solution.
    const impact=new Vector3(...point),v=new Vector3();
    for(let i=0;i<240;i++)impact.addScaledVector(v.fromArray(motion((i+.5)*time/240)),time/240);
    return aim.distanceTo(impact);
}
test('each Fire Control tier improves the appropriate motion estimate',()=>{
    const boost=t=>[75+55*t,0,0],brake=t=>[90-45*t,0,0];
    const steady=t=>turn(1.7*t),tightening=t=>turn(1.35*t+.85*t*t),easing=t=>turn(1.3*t-.75*t*t);
    for(const motion of [boost,brake]){
        assert.ok(error(0,motion)>7);
        assert.ok(error(1,motion)<.2);
    }
    assert.ok(error(1,steady)>8);
    assert.ok(error(2,steady)<.1);
    for(const motion of [tightening,easing]){
        assert.ok(error(2,motion)>5);
        for(const step of [1,3,6])assert.ok(error(3,motion,step)<1.5);
    }
});
test('a late reversal beats the shot, then adaptive tracking drops the stale turn',()=>{
    const jink=t=>turn(-1.6*Math.abs(t));
    assert.ok(error(3,jink)>30);
    const {pilot,ship}=sample(3,jink);
    ship.velocity=jink(.05);
    observeFireControl(pilot,ship,3,1.05);
    const out=new Vector3(),baseline=new Vector3();
    gunIntercept(pilot.fireControlTrack,ship,origin,point,still,500,out);
    gunIntercept(null,ship,origin,point,still,500,baseline);
    assert.deepEqual(out,baseline);
});
test('changing targets, losing lock, long sample gaps and removing hardware clear history',()=>{
    for(const event of ['switch','lost','pause','remove','occlusion','collision']){
        const {pilot,ship}=sample(3,t=>turn(1.7*t));
        const newShip=event==='switch'?{...ship}:ship;
        if(event==='lost')observeFireControl(pilot,undefined,3,1.01);
        if(event==='remove')observeFireControl(pilot,ship,0,1.01);
        if(event==='occlusion')newShip.playerLockOccludedUntil=2;
        if(event==='collision')newShip.velocity=[-130,0,0];
        observeFireControl(pilot,newShip,3,event==='pause'?2:1.05);
        const aim=new Vector3(),baseline=new Vector3();
        gunIntercept(pilot.fireControlTrack,newShip,origin,point,[15,0,-30],500,aim);
        gunIntercept(null,newShip,origin,point,[15,0,-30],500,baseline);
        assert.deepEqual(aim,baseline,event);
    }
});
