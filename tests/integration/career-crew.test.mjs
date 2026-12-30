import test from 'node:test';
import assert from 'node:assert/strict';
import {career,hire} from '../helpers/crew.mjs';
import {crewAction,crewOffers,deductible,shareAward,crewShare,startCrewSortie} from '../../src/game/careerCrew.js';
import {checkpointCrew} from '../../src/game/crewFlight.js';
import {hydrateSave} from '../../src/game/save.js';
import {quoteShipTrade,commitShipTrade} from '../../src/game/shipTrade.js';

test('local hire reserves a single hull and charges once',()=>{
    const {save}=career(), p=save.player;
    assert.deepEqual(crewOffers(save),crewOffers(save));
    const pilot=hire(save);
    assert.equal(p.credits,850000);
    assert.equal(crewAction(save,'hire',pilot.id,'wayfarer'),false);
    assert.equal(quoteShipTrade(p,'wayfarer').ok,false);
    save.world.time+=1800;
    assert.notEqual(crewOffers(save)[1].id,pilot.id);
});
test('sortie survives a checkpoint, one share and real service',async()=>{
    const s=career(),{save}=s,pilot=hire(save);
    await s.launch();
    const ship=s.ships.find(a=>a.crewPilot);
    assert.deepEqual(ship.combatFit.guns,save.player.outfitting.loadouts.wayfarer.guns);
    assert.deepEqual(ship.combatFit.droneTypes,[]);
    for(let i=0;i<60;i++)s.updateSimulation(1/60,{});
    assert.ok(ship.hull>0);
    ship.hull-=12;
    ship.gunWear=.1;ship.crippled=true;
    shareAward(save,123);
    checkpointCrew(s);
    const copy=hydrateSave(JSON.parse(JSON.stringify(save)));
    const resumed=career(copy);
    const live=resumed.ships.filter(a=>a.crewPilot);
    assert.equal(live.length,1);
    assert.equal(live[0].crewPilot.id,pilot.id);
    assert.equal(live[0].hull,ship.hull);
    assert.equal(live[0].gunWear,.1);
    assert.equal(live[0].combatFit.stats.maxSpeed,ship.combatFit.stats.maxSpeed/2);
    resumed.dockAt('helix',true);
    assert.equal(copy.wing.pay,12);
    assert.equal(copy.wing.service,168);
    assert.equal(copy.player.storedShips.wayfarer.resources.hull,ship.maxHull);
});
test('ejection leaves a locked claim, no loot, one deductible',async()=>{
    const s=career(),pilot=hire(s.save),p=s.save.player;
    await s.launch();
    const ship=s.ships.find(a=>a.crewPilot);
    s.damageShip(ship,1e6,'player');
    assert.equal(pilot.ship,undefined);
    assert.equal(p.stats.kills,0);
    assert.equal(p.credits,850000);
    s.dockAt('helix',true);
    const copy=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    assert.equal(crewAction(copy,'replace',pilot.id,'wayfarer'),true);
    assert.equal(crewAction(copy,'replace',pilot.id,'wayfarer'),false);
    assert.equal(copy.player.credits,850000-deductible('wayfarer'));
    assert.equal(copy.player.storedShips.wayfarer.resources.missiles,0);
});
test('Attack respects negotiations, delayed hits, dark running and a forced retreat',async()=>{
    const s=career();hire(s.save);await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    s.ships=[wing,enemy];enemy.position=[...wing.position];enemy.position[0]+=180;
    s.wingOrderCommand('aggressive');
    s.updateAttackAI=()=>{};s.resolveNpcCollisions=()=>{};
    const step=()=>s.updateShip(wing,1/60,s.tmpShipPlayer.fromArray(s.save.player.position));
    for(const key of ['mug','pendingMug','inspection','standingDown','derelict','surrendered']){
        enemy[key]=true;
        step();
        assert.equal(wing.targetId,undefined,key);
        assert.equal(wing.turretsHeld,true);
        const shield=enemy.shield;
        s.damageShip(enemy,1,wing.id);
        assert.equal(enemy.shield,shield);
        enemy[key]=undefined;
    }
    step();assert.equal(wing.targetId,enemy.id);
    enemy.pilot.temperament='timid';enemy.aiRng=()=>.55;enemy.mug={};
    s.sayGroupLine=()=>{};s.lineBlocked=()=>false;
    assert.equal(s.tryScareOffMug(enemy),true);
    s.save.player.transponder=false;step();
    enemy.mug={};
    assert.equal(s.tryScareOffMug(enemy),false);
    wing.hull=wing.maxHull/4;step();
    assert.equal(s.wingOrderCommand('aggressive'),false);
    assert.equal(wing.wingOrder,'breakoff');
});
test('a later kill still belongs to the ejected pilot, never the personal tally',async()=>{
    const s=career();hire(s.save);await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    s.damageShip(wing,1e6,enemy.id);
    s.ships=[enemy];
    s.damageShip(enemy,1e6,wing.id);
    s.destroyShip(enemy,wing.id);
    assert.equal(s.save.player.stats.kills,0);
    assert.equal(s.save.player.credits,850000+enemy.bountyValue-Math.floor(enemy.bountyValue/10));
});
test('two pilots keep independent orders and qualify once per sortie',async()=>{
    const {rig}=await import('../helpers/crew.mjs');
    const {createNewSave}=await import('../../src/game/save.js');
    const s=career(rig(createNewSave(122,{tutorial:false}),'lancer',['wayfarer','talon']));
    const a=hire(s.save,'wayfarer',0),b=hire(s.save,'talon',1);
    a.sorties=9;b.sorties=29;
    await s.launch();
    s.wingOrderCommand('aggressive',1);
    assert.deepEqual([a.order,b.order],['defensive','aggressive']);
    s.wingOrderCommand();
    assert.deepEqual([a.order,b.order],['drawfire','drawfire']);
    shareAward(s.save,100,{kind:'delivery'});shareAward(s.save,80,{kind:'delivery'});
    s.dockAt('helix',true);
    assert.deepEqual([a.tier,b.tier],['veteran','ace']);
    assert.deepEqual([a.sorties,b.sorties],[10,30]);
    assert.equal(s.save.wing.pay,36);
    await s.launch();s.dockAt('helix',true);
    assert.deepEqual([a.sorties,b.sorties],[10,30]);
});
test('a fitted support drone keeps its own damage and cannot duplicate after reload',async()=>{
    const {createDroneUnit}=await import('../../src/game/droneData.js');
    const {normalizeEquipmentInventory}=await import('../../src/game/equipmentInventory.js');
    const {damageNpcDrone,updateNpcDrones}=await import('../../src/game/npcDrones.js');
    const s=career(),p=s.save.player,id='drone-unit-40';
    p.droneFleet.unitsById[id]=createDroneUnit(id,'pdc');
    p.droneFleet.lockerIds.push(id);
    normalizeEquipmentInventory(p);
    hire(s.save);
    const result=s.inventoryCommand('install',{fitShip:'wayfarer',id:'eq-'+id,mountId:'wayfarer-drone-1'});
    assert.ok(result.ok,result.code);
    await s.launch();
    updateNpcDrones(s,1/60);
    const wing=s.ships.find(a=>a.crewPilot);
    assert.deepEqual(wing.combatFit.droneTypes,['pdc']);
    const [unit]=Object.values(wing.droneFleet.unitsById);
    damageNpcDrone(s,unit,7);
    checkpointCrew(s);
    const copy=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    assert.equal(copy.player.droneFleet.unitsById[id].hull,33);
    const resumed=career(copy);
    updateNpcDrones(resumed,1/60);
    const other=resumed.ships.find(a=>a.crewPilot);
    assert.equal(Object.values(other.droneFleet.unitsById)[0].hull,33);
    assert.ok(!copy.player.droneFleet.lockerIds.includes(id));
});
test('a short wallet benches the damaged hull, allows solo flight and charges exactly once after service',async()=>{
    const s=career(),p=s.save.player,pilot=hire(s.save);
    await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    wing.hull-=20;
    p.credits=1;
    s.dockAt('helix',true);
    const berth=p.storedShips.wayfarer;
    assert.equal(berth.reason,'Insufficient credits');
    assert.equal(berth.resources.hull,wing.maxHull-20);
    assert.equal(p.credits,1);
    await s.launch();
    assert.ok(!s.ships.some(a=>a.crewPilot));
    s.dockAt('helix',true);
    p.credits=1000;
    assert.ok(crewAction(s.save,'service',pilot.id));
    assert.equal(p.credits,720);
    assert.equal(berth.reason,undefined);
    assert.equal(berth.resources.hull,wing.maxHull);
    const {GameUI}=await import('../../src/game/ui.js');
    const receipt=()=>GameUI.prototype.crewReceipt.call({save:s.save});
    assert.ok(receipt().includes('280'));
    assert.equal(receipt(),receipt());
    assert.equal(p.credits,720);
});

test('a mid-flight loss reopens as one unpaid claim and the ejected seat still earns its share',async()=>{
    const s=career(),pilot=hire(s.save);
    await s.launch();
    s.damageShip(s.ships.find(a=>a.crewPilot),1e6,'environment');
    const save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    const resumed=career(save);
    assert.ok(!resumed.ships.some(a=>a.crewPilot));
    assert.equal(save.player.storedShips.wayfarer.lost,pilot.id);
    shareAward(save,105);
    assert.equal(save.wing.pay,10);
    resumed.dockAt('helix',true);
    assert.equal(save.player.credits,849990);
    assert.equal(save.wing.pilots[0].ship,undefined);
    assert.ok(crewAction(save,'replace',pilot.id,'wayfarer'));
    assert.ok(!crewAction(save,'replace',pilot.id,'wayfarer'));
});

test('the receipt names a confirmed victory after a mid-flight checkpoint',async()=>{
    const s=career(),pilot=hire(s.save);
    await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    s.wingOrderCommand('aggressive');
    s.damageShip(enemy,1e6,wing.id);
    checkpointCrew(s);
    const save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    const resumed=career(save);
    resumed.dockAt('helix',true);
    assert.ok(save.wing.log.some(line=>line.includes(pilot.name)&&line.includes(enemy.name)));
    assert.equal(save.player.stats.kills,0);
    assert.equal(save.wing.pilots[0].sorties,11);
});

test('a wingman forces ejection and shares both the bounty and pod bonus exactly once',async()=>{
    const s=career();hire(s.save);
    await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    Object.assign(enemy,{shield:0,hull:enemy.maxHull*.25,aiRng:()=>0,bountyValue:1000});
    const before=s.save.player.credits;
    s.damageShip(enemy,1,wing.id);
    assert.equal(s.save.player.credits-before,900);
    assert.equal(s.save.player.stats.kills,0);
    const pod=s.pickups.find(p=>p.source==='escapePod');
    s.damageShip(enemy,1e6,wing.id);
    s.updatePickups(1);
    s.collectPickup(pod);
    s.collectPickup(pod);
    assert.equal(s.save.player.credits-before,1080);
    assert.equal(s.save.wing.pay,120);
    assert.ok(enemy.derelict&&enemy.hull>0);
});

test('the pilot remembers a rival who downed them until the next successful radio call',async()=>{
    const s=career(),pilot=hire(s.save);
    await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    enemy.rival=true;
    s.save.world.rival={callsign:enemy.name,meetings:1};
    s.damageShip(wing,1e6,enemy.id);
    assert.deepEqual(pilot.grudge,{name:enemy.name,meeting:1});
    s.save.world.rival=null;
    s.dockAt('helix',true);
    assert.ok(crewAction(s.save,'replace',pilot.id,'wayfarer'));
    await s.launch();
    const returning=s.spawnShip('pirate',[...s.save.player.position]);
    returning.rival=true;
    s.save.world.rival={callsign:enemy.name,meetings:2};
    const hireling=s.ships.find(a=>a.crewPilot&&a.hull>0);
    const {updateCrew}=await import('../../src/game/crewFlight.js');
    s.updateAttackAI=()=>{};
    s.sayPilotLine=()=>false;
    updateCrew(s,hireling,1/60);
    assert.ok(pilot.grudge);
    let spoken;
    s.sayPilotLine=(_,line)=>{spoken=line;return true;};
    updateCrew(s,hireling,1/60);
    assert.equal(spoken,"That pirate again.");
    assert.equal(pilot.grudge,undefined);
});

test('an interdicted wing drops beside the lead instead of coasting on at cruise speed',async()=>{
    const s=career(),{save}=s;
    hire(save);
    await s.launch();
    const ship=s.ships.find(a=>a.crewPilot);
    // The interdictor waits at the drop point, which blocks the ordinary catch-up jump.
    const pirate=s.spawnShip('pirate',[...save.player.position]);
    pirate.position[2]+=600;
    s.ships=[ship,pirate];
    s.updateAttackAI=()=>{};s.resolveNpcCollisions=()=>{};
    // Mid-cruise: the wing is carried along far ahead at hyperdrive speed.
    ship.inWarp=true;
    ship.position[0]+=40000;
    ship.velocity.splice(0,3,47000,0,0);
    s.hyperdriveFx='drop';
    s.updateShip(ship,1/60,s.tmpShipPlayer.fromArray(save.player.position));
    const gap=Math.hypot(...ship.position.map((v,i)=>v-save.player.position[i]));
    assert.ok(gap<400,`wing ${gap.toFixed(0)} units from the lead`);
    assert.ok(Math.hypot(...ship.velocity)<=(ship.afterburnSpeed??ship.speed)*1.5+1);
    assert.equal(ship.inWarp,false);
});

test('a wingman keeps pace with a cruising lead without jumping back to its slot',async()=>{
    const s=career(),{save}=s,p=save.player;
    hire(save);
    await s.launch();
    const ship=s.ships.find(a=>a.crewPilot);
    s.ships=[ship];
    s.resolveNpcCollisions=()=>{};
    // Lead cruises along its nose at 45, a little under the Hestia's top speed of 50.
    const [x,y,z,w]=p.rotation,nose=[-2*(x*z+w*y),-2*(y*z-w*x),2*(x*x+y*y)-1];
    p.velocity=nose.map(v=>v*45);
    // The lead just let go of boost, allowing five seconds for the
    // wing to catch up before the formation falls silent.
    s.lastWingBoost=save.world.time;
    // The wing starts 400 behind, as after breaking off a fight.
    for(let k=0;k<3;k++){ship.position[k]=p.position[k]-nose[k]*400;ship.velocity[k]=0;}
    let jump=0,gap=0;
    for(let i=0;i<60*30;i++){
        for(let k=0;k<3;k++)p.position[k]+=p.velocity[k]/60;
        const before=[...ship.position];
        save.world.time+=1/60;
        s.updateShip(ship,1/60,s.tmpShipPlayer.fromArray(p.position));
        if(i>=300)assert.ok(!ship.burning);
        jump=Math.max(jump,Math.hypot(...ship.position.map((v,k)=>v-before[k])));
        gap=Math.hypot(...ship.position.map((v,k)=>v-p.position[k]));
    }
    assert.ok(jump<20,`wing jumped ${jump.toFixed(0)} units in one step`);
    assert.ok(gap<300,`wing ${gap.toFixed(0)} units behind`);
});

test('the contract preview deducts exactly what the assigned crew will earn',()=>{
    const {save}=career(),mission={kind:'delivery'};
    hire(save);
    const quote=crewShare(save,1279,mission,true);
    assert.equal(quote,127);
    assert.equal(crewShare(save,1279,{kind:'race'},true),0);
    startCrewSortie(save,save.player.dockedAt);
    shareAward(save,1279,mission);
    assert.equal(save.wing.pay,quote);
});

test('changing pilots or reloading never repairs an unserviced fighter for free',async()=>{
    for (const kind of ['drive','guns','radar']) {
        const s=career(),p=s.save.player,pilot=hire(s.save);
        const stored=p.storedShips.wayfarer.resources;
        if (kind!=='drive') {
            stored.hull=Math.floor(stored.hull*.48);
            stored.fighterDamage={kind,drive:.08,guns:0,radar:0,quiet:5,side:-1,mount:0};
        }
        await s.launch();
        const wing=s.ships.find(a=>a.crewPilot);
        if (kind==='drive') {
            wing.hull=wing.maxHull*.49;
            Object.assign(wing,{crippled:true,driveWear:.2,driveSide:-1});
        } else {
            assert.equal(wing.driveWear,.08);
            if(kind==='radar')assert.ok(wing.radarWear>=.18);
            if(kind==='guns')assert.equal(wing.gunsDamaged,true);
        }
        p.credits=0;
        s.dockAt('helix',true);
        assert.equal(p.storedShips.wayfarer.reason,'Insufficient credits');
        const restored=hydrateSave(JSON.parse(JSON.stringify(s.save)));
        assert.ok(crewAction(restored,'bench',pilot.id));
        const active=restored.player;
        assert.ok(commitShipTrade(active,quoteShipTrade(active,'wayfarer')).ok);
        assert.equal(active.fighterDamage.kind,kind);
        if(kind==='drive')assert.equal(active.fighterDamage.side,-1);
        if(kind==='guns')assert.equal(active.fighterDamage.mount,0);
        assert.equal(active.fighterDamage.quiet,kind==='drive'?0:5);
        assert.equal(active.credits,0);
    }
});
