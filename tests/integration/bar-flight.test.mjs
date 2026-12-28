import test from 'node:test';
import assert from 'node:assert/strict';
import {career,rig} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave,saveGame,SAVE_KEY} from '../../src/game/save.js';
import {setLanguage} from '../../src/game/i18n.js';
import {castAt,has,note,noteBarFact,regularDestination,RUN_SITE,whereIs} from '../../src/game/barRegulars.js';
import {BERTH,CHARGE,runWaves} from '../../src/game/barFlight.js';
import {createRegularStart,regularStarts} from '../../src/game/regularsPlaytest.js';
import {regularConversation} from '../../src/game/barTales.js';
import {LOCATIONS} from '../../src/game/data.js';
import {missionGoals} from '../../src/game/missionMarkers.js';

const STEP=1/60;
function flight(facts=['sheet-bought'],{seed=718,at=[300,0,0],accepted=true}={}){
    setLanguage('en');
    const save=rig(createNewSave(seed,{tutorial:false}),'talon');
    save.world.time=1000;
    save.world.story=undefined;
    for(const fact of ['suki-raids',...(accepted?['run-accepted']:[]),...facts])note(save,fact);
    delete save.player.dockedAt;
    save.player.lastDockedAt='helix';
    save.player.position=BERTH.map((v,i)=>v+at[i]);
    save.player.velocity=[0,0,0];
    return session(save);
}
function session(save){
    // The shared rig starts docked, which would close an open watch.
    const run=save.world.regulars.run;
    const s=career(save);
    s.activeMissions=[];
    s.spawnInitialTraffic=s.updateDynamicEncounters=s.updateDistress=()=>{};
    s.lines=[];
    s.ui.showPilotLine=(...args)=>s.lines.push(args);
    s.updateActiveInstance(true);
    if(run)save.world.regulars.run=run;
    s.restoreRegulars();
    return s;
}
// The pilot sits still and cannot die. `shoot` stands in for guns on the
// raiders, which also turns them on the pilot.
function fly(s,seconds,{shoot=0,until=()=>false}={}){
    const {player}=s.save;
    for(let i=0;i<seconds*60 && !until();i++){
        Object.assign(player,{hull:s.playerStats().hull,shield:s.playerStats().shield});
        s.updateSimulation(STEP,{throttleSet:0});
        if(shoot && i%30===0){
            const target=s.regularRun?.raiders.find(h=>h.hull>0 && !h.derelict && !h.breakOffAt);
            if(target)s.damageShip(target,shoot/2,'player');
        }
    }
}
function reloaded(s){
    const storage=new Map();
    s.checkpointRegulars();
    window.localStorage={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
    assert.ok(saveGame(s.save));
    return hydrateSave(JSON.parse(storage.get(SAVE_KEY)));
}
const over=s=>()=>has(s.save,'run-saved') || has(s.save,'run-lost');
const text=s=>s.lines.map(line=>line[1]).join('\n');

test('Suki waits in the open before the pilot drops and the watch starts alongside',()=>{
    const s=flight(['sheet-bought'],{at:[0,0,9000]});
    fly(s,.2);
    const ship=s.regularRun.ship;
    assert.equal(ship.name,'Marigold');
    assert.equal(s.regularFight(),false);
    fly(s,20);
    assert.equal(s.lines.length,0);
    assert.ok(Math.hypot(...ship.position.map((v,i)=>v-BERTH[i]))<20,'She holds station.');
    assert.equal(regularDestination(s.save),RUN_SITE);
    assert.deepEqual(missionGoals(s).map(goal=>goal.name),['Marigold']);
    s.save.player.position=BERTH.map((v,i)=>v+[300,0,0][i]);
    fly(s,1);
    assert.equal(s.regularFight(),true);
    assert.match(text(s),/starting the drive/);
    assert.equal(s.lines.at(-1)[10],'regular-suki');
    assert.equal(s.lines.at(-1)[8],ship.id);
});

test('without help from the pilot the Marigold is lost, and nobody dies aboard',()=>{
    const s=flight();
    const credits=s.save.player.credits;
    fly(s,240,{until:over(s)});
    assert.ok(s.pickups.some(pickup=>pickup.launch),'The crew gets into a pod.');
    assert.ok(has(s.save,'run-lost'));
    assert.ok(!has(s.save,'run-left'));
    assert.equal(s.save.player.credits,credits);
    assert.match(text(s),/Everybody into the pod/);
    assert.equal(s.regularRun,undefined);
    assert.equal(s.save.world.regulars.run,undefined);
    assert.equal(whereIs(s.save,'suki'),'vesper');
    fly(s,20);
    assert.ok(!s.ships.some(h=>h.hull>0 && !h.derelict && h.regularShip==='raider'),'The raiders leave.');
});

test('a pilot who draws the raiders off is paid once and the stall is remembered',()=>{
    const s=flight();
    const credits=s.save.player.credits;
    fly(s,300,{shoot:12,until:over(s)});
    assert.ok(has(s.save,'run-saved') && has(s.save,'run-stalled'));
    assert.match(text(s),/another minute/);
    const paid=s.save.player.credits-credits;
    assert.ok(paid>=4000 && paid<6500,String(paid));
    fly(s,15);
    assert.equal(s.regularRun,undefined);
    assert.ok(!s.ships.some(h=>h.hull>0 && !h.derelict && h.regularShip));
    assert.equal(regularDestination(s.save),undefined);
});

test('favours from the bar change the watch',()=>{
    const plan=facts=>{
        const s=flight(facts,{accepted:false});
        return runWaves(s.save).map(wave=>wave.pilots.length);
    };
    assert.deepEqual(plan([]),[2,2,2]);
    assert.deepEqual(plan(['sheet-bought']),[2,2]);
    assert.deepEqual(plan(['sheet-bought','sheet-told']),[2]);
    assert.deepEqual(plan(['sheet-bought','kit-call']),[2]);

    const aboard=flight(['sheet-bought','cass-suki']);
    fly(aboard,100,{shoot:20,until:()=>has(aboard.save,'run-stalled')});
    assert.ok(aboard.regularRun.run.stall<=30);
    assert.equal(aboard.lines.at(-1)[0],'Cass Ward');
    assert.equal(aboard.lines.at(-1)[10],'regular-cass');
    assert.equal(aboard.lines.at(-1)[8],aboard.regularRun.ship.id);

    const pump=flight(['sheet-bought','pump-delivered','amos-patrol','cass-wing']);
    fly(pump,1);
    assert.ok(pump.ships.some(h=>h.regularShip==='cass'));
    fly(pump,60,{shoot:4});
    assert.equal(pump.ships.filter(h=>h.regularShip==='patrol').length,2);
    assert.match(text(pump),/Mr Pike asked us/);
    fly(pump,200,{shoot:12,until:over(pump)});
    assert.ok(has(pump.save,'run-saved') && !has(pump.save,'run-stalled'));
});

test('a lower fee follows a pump that was sold to her',()=>{
    const s=flight(['sheet-bought','sheet-told','pump-delivered','pump-sold']);
    const credits=s.save.player.credits;
    fly(s,300,{shoot:12,until:over(s)});
    const paid=s.save.player.credits-credits;
    assert.ok(paid>=2500 && paid<4000,String(paid));
});

test('stray shots at friends cost no standing and never kill them',()=>{
    const s=flight(['sheet-bought','cass-wing','amos-patrol']);
    fly(s,40,{shoot:4});
    const before=JSON.stringify([s.save.player.reputation,s.save.player.bounty,s.save.world.wanted]);
    for(const ship of s.ships.filter(h=>['marigold','cass','patrol'].includes(h.regularShip))){
        s.damageShip(ship,5000,'player');
        assert.equal(ship.hull,1,ship.name);
        assert.equal(ship.hostile,false);
    }
    assert.equal(JSON.stringify([s.save.player.reputation,s.save.player.bounty,s.save.world.wanted]),before);
    const cass=s.ships.find(h=>h.regularShip==='cass');
    s.damageShip(cass,5000,'pirate');
    assert.ok(cass.derelict || cass.hull<=0);
    assert.match(text(s),/The yard’s going to kill me/);
});

test('a reload resumes the same watch with its survivors and never pays twice',()=>{
    let s=flight(['sheet-bought','cass-wing']);
    fly(s,45,{shoot:3});
    s.damageShip(s.regularRun.ship,500,'pirate');
    const loaded=reloaded(s),{elapsed,hull,wave,live}=loaded.world.regulars.run;
    assert.ok(live>0);
    s=session(loaded);
    assert.equal(s.ships.filter(h=>h.name==='Marigold').length,1);
    assert.equal(s.regularRun.run.elapsed,elapsed);
    assert.equal(s.regularRun.run.wave,wave);
    assert.ok(Math.abs(s.regularRun.ship.hull/s.regularRun.ship.maxHull-hull)<.01);
    assert.equal(s.regularRun.raiders.length,live);
    const credits=loaded.player.credits;
    fly(s,300,{shoot:20,until:over(s)});
    assert.ok(has(loaded,'run-saved'));
    assert.ok(loaded.player.credits-credits<7000);
    const again=session(reloaded(s));
    fly(again,3);
    assert.equal(again.regularRun,undefined);
});

test('flying away abandons her, a tow does not count as desertion',()=>{
    const away=flight();
    fly(away,20);
    away.save.player.position[1]+=6000;
    fly(away,.1);
    assert.ok(has(away.save,'run-lost') && has(away.save,'run-left'));

    const tow=flight();
    fly(tow,20);
    tow.save.player.hull=0;
    tow.leaveRegulars();
    assert.ok(has(tow.save,'run-lost') && !has(tow.save,'run-left'));

    // Passing by before the watch starts promises nothing.
    const early=flight(['sheet-bought'],{at:[0,0,9000]});
    fly(early,1);
    early.save.player.position=[...LOCATIONS.helix.position];
    early.save.player.position[2]+=2500;
    fly(early,1);
    assert.equal(early.regularRun,undefined);
    assert.ok(!has(early.save,'run-lost'));
});

test('no inspection or route call interrupts the watch',()=>{
    const s=flight();
    fly(s,5);
    assert.equal(s.distressSectorBusy(),true);
    assert.equal(s.regularFight(),true);
});

test('Pearl’s buyers meet the pilot once, on the second she sold them',()=>{
    const s=flight(['pearl-lied'],{accepted:false,at:[0,4000,0]});
    s.save.world.regulars.ambushAt=s.save.world.time+5;
    fly(s,4);
    assert.ok(!has(s.save,'ambush-met'));
    fly(s,20,{until:()=>has(s.save,'ambush-met')});
    assert.ok(has(s.save,'ambush-met'));
    assert.equal(s.save.world.regulars.ambushAt,undefined);
    assert.match(text(s),/Right on time/);
    assert.equal(s.ships.filter(h=>h.hostile).length,3);
});

test('device reports become one table story and stay out of the prologue',()=>{
    const s=flight([],{accepted:false});
    noteBarFact(s.save,'decoy');
    noteBarFact(s.save,'charge');
    noteBarFact(s.save,'laser');
    assert.ok(has(s.save,'used-decoy') && has(s.save,'used-charge') && !has(s.save,'used-laser'));
    const guided=createNewSave(4,{tutorial:true});
    noteBarFact(guided,'decoy');
    assert.equal(guided.world.regulars?.facts?.['used-decoy'],undefined);
});

test('every review start repeats and puts the promised people in the room',()=>{
    setLanguage('en');
    const rooms={first:['gage','cass'],pump:['gage','suki'],crates:['kit','pearl'],statement:['gage','pearl'],after:['gage','suki']};
    const topics=(save,key,port)=>regularConversation(save,key,port).nodes.start.choices.map(choice=>choice.label.en);
    const saves={};
    for(const start of regularStarts){
        const save=saves[start.id]=createRegularStart(start),again=createRegularStart(start);
        assert.deepEqual(save.world.regulars,again.world.regulars);
        assert.equal(save.player.shipId,'wayfarer');
        if(!start.flight){
            const cast=castAt(save,start.port,[]);
            for(const key of rooms[start.id])assert.ok(cast.includes(key),start.id+' '+key);
        }
    }
    assert.ok(topics(saves.first,'gage','helix').includes('Deal me in.'));
    assert.ok(topics(saves.pump,'gage','helix').includes('Something’s bothering you.'));
    assert.ok(topics(saves.crates,'kit','vesper').includes('Do you have any work?'));
    assert.ok(topics(saves.statement,'gage','helix').includes('I’ve read what you signed for Amos Pike.'));
    assert.match(regularConversation(saves.after,'suki','vesper').nodes.start.text.en,/I fly for the colony now/);

    for(const id of ['marigold','marigold-friends','schedule']){
        const s=session(createRegularStart(regularStarts.find(start=>start.id===id),{ship:'mercury'}));
        assert.equal(s.save.player.shipId,'talon');
        fly(s,12);
        if(id==='schedule')assert.ok(has(s.save,'ambush-met'));
        else {
            s.save.player.position=BERTH.map((v,i)=>v+[300,0,0][i]);
            fly(s,1);
            assert.equal(s.regularFight(),true,id);
        }
    }
});
