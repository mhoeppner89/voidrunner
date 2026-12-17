// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/story-chapter-one.mjs [escape fight hold ambush missiles courier slow]
// Focused combat samples. The integration suite covers travel, choices and saves.
import {mock} from 'node:test';
import {Vector3,Quaternion} from 'three';
import {career,rig} from '../../../tests/helpers/crew.mjs';
import {createNewSave} from '../../../src/game/save.js';
import {seededRandom} from '../../../src/game/random.js';
import {COURIER_BAY} from '../../../src/game/capitalHulls.js';
import {LOCATIONS} from '../../../src/game/data.js';
import {chapterBeats,chapterOptions,createChapterStart} from '../../../src/game/chapterPlaytest.js';
import {flightTurnAxes} from '../../../src/game/flightDynamics.js';
import {relativeIntercept} from '../../../src/game/weaponFlight.js';
import {WEAPONS} from '../../../src/game/weapons.js';

const steps={escape:5,fight:5,hold:5,ambush:6,missiles:6,courier:8,slow:8};
const seed=Number(process.env.SEED??4242);
const dt=1/60;

async function fly(mode){
    const step=steps[mode];
    if(!step)throw Error('Unknown flight '+mode);
    Math.random=seededRandom(seed);
    const start=step===8 && createChapterStart(chapterBeats.find(b=>b.step===8),chapterOptions(new URLSearchParams({seed})));
    const s=career(start ? start.save : rig(createNewSave(seed,{tutorial:false})));
    s.spawnInitialTraffic=s.updateDynamicEncounters=s.updateDistress=()=>{};
    if(start)await start.start(s);else await s.startStoryStep(step);
    const p=s.save.player,c=s.save.story.ch1;
    const result={mode,seed,damage:0,balors:0,lances:0};
    const hurt=s.damagePlayer.bind(s);
    // Breakwater uses the actual chapter fit and full damage. Keep the
    // historical double durability only in the other chapter samples.
    const multiplier=step===8?1:.5;
    if(start)Object.assign(result,{ship:p.shipId,bay:null,collected:null,drive:null,escaped:null,escortHits:0,lanceHits:0,maxGuardDistance:0});
    s.damagePlayer=(amount,...args)=>{
        const health=p.shield+p.hull;
        hurt(amount*multiplier,...args);
        result.damage+=(health-p.shield-p.hull)/multiplier;
        if(start && args[2]?.id==='lance')result.lanceHits++;
        if(start && s.storyGroup?.slice(2).some(h=>h.id===args[5]))result.escortHits++;
    };
    s.playWorldSound=sound=>{
        if(sound==='lance-fire')result.lances++;
        if(sound==='flak-launch')result.launch??=result.seconds;
        if(sound==='flak-burst')result.burst??=result.seconds;
    };
    const pos=new Vector3(),target=new Vector3(),velocity=new Vector3();
    const forward=new Vector3(0,0,-1),aim=new Quaternion(),q=new Quaternion();
    const axes=new Vector3(),angular=new Vector3(),guard=new Vector3();
    const range=h=>target.fromArray(h.position).distanceTo(pos);
    for(let i=0;i<(step===6?240:95)*60 && p.hull>0 && c.step===step;i++){
        result.seconds=i*dt;
        result.balors=Math.max(result.balors,s.ships.filter(h=>h.hull>0 && (start?h.storyRole?.startsWith('guard-'):h.launchOwner)).length);
        if(c.demandUntil)s.refuseCopy();
        if(s.storyPaul)result.paulJoined??=result.seconds;
        pos.fromArray(p.position);
        const enemy=step===6?s.ships.filter(h=>h.encounterId==='last-call'&&h.hull>0&&h.hostile&&!h.surrendered)
            .sort((a,b)=>range(a)-range(b))[0]:s.storyGroup?.[0];
        let fire=false,throttleSet=0,afterburner=false;
        axes.set(0,0,0);
        if(start && c.scene?.keyId){
            // Fly through the canister (the stock Loki has no tractor), then
            // burn for Helix. Try the normal drive as soon as it is available.
            if(c.foundKey){
                target.fromArray(LOCATIONS.helix.position).sub(pos);
                if(!s.autopilot && !s.hyperdriveBlockReason()){
                    s.toggleHyperdrive();
                    if(s.autopilot)result.drive??=result.seconds-result.firstShot;
                }
            }else{
                const key=s.pickups.find(p=>p.id===c.scene.keyId);
                if(!key)break;
                s.pickupStore.getPos(key.slot,target).sub(pos);
                target.addScaledVector(s.pickupStore.getVel(key.slot,velocity),Math.min(.8,target.length()/110));
            }
            const distance=target.length();
            aim.setFromUnitVectors(forward,target.normalize());
            q.fromArray(p.rotation);
            afterburner=c.foundKey || distance>300;
            throttleSet=c.foundKey || distance>100 ? 1 : .55;
            if(!s.autopilot)flightTurnAxes(q,angular.fromArray(p.angularVelocity),aim,s.playerStats(),s.save.settings.flightAssist,afterburner,null,20,axes);
        }else if(enemy){
            const distance=range(enemy);
            if(step===8){
                if(p.currentTargetId!==enemy.id || s.capitalSubtarget?.index!==COURIER_BAY.index)throw Error('Missing cargo bay lock');
                const lead=s.getTargetRef().position;
                relativeIntercept(pos,lead,p.velocity,enemy.velocity,WEAPONS.pulse.speed,target);
                aim.setFromUnitVectors(forward,target.normalize());
                q.fromArray(p.rotation);
                throttleSet=distance>200?1:distance>100?.4:0;
                if(mode==='slow')throttleSet*=.5;
                afterburner=distance>550&&mode!=='slow';
                flightTurnAxes(q,angular.fromArray(p.angularVelocity),aim,s.playerStats(),s.save.settings.flightAssist,afterburner,null,20,axes);
                fire=q.angleTo(aim)<.05&&distance<WEAPONS.pulse.range;
                const separation=guard.fromArray(s.storyGroup[1].position).distanceTo(velocity.fromArray(enemy.position));
                result.maxGuardDistance=Math.max(result.maxGuardDistance,separation);
            }else{
                if(step===6)throttleSet=distance>420?1:.4;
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
                fire=mode!=='hold'&&mode!=='escape'&&q.angleTo(aim)<.08&&distance<680;
                if(fire)result.firstShot??=result.seconds;
            }
        }
        if(mode==='missiles'&&s.rackProgress===1)s.fireMissile();
        s.updateSimulation(dt,{pitch:axes.x,yaw:-axes.y,roll:-axes.z,throttleSet,afterburner,fire});
        if(start&&enemy){
            if(c.scene?.attacked && result.firstShot==null){
                result.firstShot=result.seconds;
                // Model the planned interception cooldown only for this probe.
                s.combatDriveReadyAt=Math.max(s.combatDriveReadyAt??0,s.save.world.time+30);
            }
            const elapsed=result.seconds-result.firstShot;
            if(enemy.capitalMountHull[COURIER_BAY.index]===0)result.bay??=elapsed;
            if(c.foundKey)result.collected??=elapsed;
            if(s.hyperdriveFx==='active' && c.foundKey && c.step===9 && p.navTargetId==='helix')result.escaped??=elapsed;
        }
        if(step===5&&s.storyGroup)result.kestrelHull=s.storyGroup[0].hull/s.storyGroup[0].maxHull;
    }
    if(step===6)result.paulDead=c.paulDead;
    if(step===8)result.vector=!!c.outboundVector;
    return {...result,shield:p.shield,hull:p.hull,step:c.step};
}

for(const mode of process.argv.length>2?process.argv.slice(2):Object.keys(steps)){
    // Make the one-millisecond formation search budget repeatable. Otherwise
    // machine load changes which approach bearing it tries after a retry.
    let now=0;
    const clock=steps[mode]===8 ? mock.method(performance,'now',()=>now+=.1) : undefined;
    try{
        console.log(JSON.stringify(await fly(mode),(_,v)=>typeof v==='number'?+v.toFixed(2):v));
    }finally{clock?.mock.restore();}
}
