// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/story-chapter-one.mjs [escape fight hold ambush missiles courier slow]
// Focused combat samples. The integration suite covers travel, choices and saves.
import {Vector3,Quaternion} from 'three';
import {career,rig} from '../../../tests/helpers/crew.mjs';
import {createNewSave} from '../../../src/game/save.js';
import {seededRandom} from '../../../src/game/random.js';
import {capitalHull} from '../../../src/game/capitalHulls.js';
import {frigateMountHitPosition} from '../../../src/game/capitalCombat.js';

const steps={escape:5,fight:5,hold:5,ambush:6,missiles:6,courier:8,slow:8};
const seed=Number(process.env.SEED??4242);
const dt=1/60;

async function fly(mode){
    const step=steps[mode];
    if(!step)throw Error('Unknown flight '+mode);
    Math.random=seededRandom(seed);
    const s=career(rig(createNewSave(seed,{tutorial:false})));
    s.spawnInitialTraffic=s.updateDynamicEncounters=s.updateDistress=()=>{};
    await s.startStoryStep(step);
    const p=s.save.player,c=s.save.story.ch1;
    const result={mode,seed,damage:0,balors:0,lances:0};
    const hurt=s.damagePlayer.bind(s);
    // Twice the effective durability. Keep real depletion and recharge.
    s.damagePlayer=(amount,...args)=>{
        const health=p.shield+p.hull;
        hurt(amount*.5,...args);
        result.damage+=2*(health-p.shield-p.hull);
    };
    s.playWorldSound=sound=>{
        if(sound==='lance-fire')result.lances++;
        if(sound==='flak-launch')result.launch??=result.seconds;
        if(sound==='flak-burst')result.burst??=result.seconds;
    };
    const pos=new Vector3(),target=new Vector3(),velocity=new Vector3();
    const forward=new Vector3(0,0,-1),aim=new Quaternion(),q=new Quaternion();
    const range=h=>target.fromArray(h.position).distanceTo(pos);
    for(let i=0;i<(step===6?240:95)*60 && p.hull>0 && c.step===step;i++){
        result.seconds=i*dt;
        result.balors=Math.max(result.balors,s.ships.filter(h=>h.launchOwner&&h.hull>0).length);
        if(c.demandUntil)s.refuseCopy();
        if(s.storyPaul)result.paulJoined??=result.seconds;
        pos.fromArray(p.position);
        const enemy=step===6?s.ships.filter(h=>h.encounterId==='last-call'&&h.hull>0&&h.hostile&&!h.surrendered)
            .sort((a,b)=>range(a)-range(b))[0]:s.storyGroup?.[0];
        let fire=false,throttleSet=0,afterburner=false;
        if(enemy){
            const distance=range(enemy);
            if(step===8){
                const m=capitalHull(enemy).mounts.find(m=>m.kind==='engine'&&enemy.capitalMountHull[m.index]>0);
                if(m)frigateMountHitPosition(enemy,m.index,target);
                throttleSet=distance>190?1:distance>105?.27:0;
                if(mode==='slow')throttleSet*=.5;
                afterburner=distance>550&&mode!=='slow';
            }else if(step===6)throttleSet=distance>420?1:.4;
            else if(mode==='fight')throttleSet=.65;
            target.addScaledVector(velocity.fromArray(enemy.velocity),distance/520).sub(pos).normalize();
            if(mode==='escape'){
                target.set(0,0,1);
                throttleSet=1;
                afterburner=true;
            }
            aim.setFromUnitVectors(forward,target);
            q.fromArray(p.rotation).rotateTowards(aim,1.8*dt).toArray(p.rotation);
            if(p.currentTargetId!==enemy.id)s.selectTarget('ship',enemy.id,'automatic');
            fire=mode!=='hold'&&mode!=='escape'&&q.angleTo(aim)<.08&&distance<(step===8?500:680);
            if(fire)result.firstShot??=result.seconds;
        }
        if(mode==='missiles'&&s.rackProgress===1)s.fireMissile();
        s.updateSimulation(dt,{pitch:0,yaw:0,roll:0,throttleSet,afterburner,fire});
        if(step===5&&s.storyGroup)result.kestrelHull=s.storyGroup[0].hull/s.storyGroup[0].maxHull;
    }
    if(step===6)result.paulDead=c.paulDead;
    if(step===8)result.vector=!!c.outboundVector;
    return {...result,shield:p.shield,hull:p.hull,step:c.step};
}

for(const mode of process.argv.length>2?process.argv.slice(2):Object.keys(steps)){
    console.log(JSON.stringify(await fly(mode),(_,v)=>typeof v==='number'?+v.toFixed(2):v));
}
