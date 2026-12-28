import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {recordDeed} from '../../src/game/worldDeeds.js';
import {startMarketEvent} from '../../src/game/marketEvents.js';
import {awardCareerProgress, completeMissionsAtDock} from '../../src/game/missions.js';
import {localThanks, logFlight, noteSupply, restorePilotLog} from '../../src/game/pilotLog.js';
import {renderPilotLog, raceClock} from '../../src/game/pilotLogView.js';
import {setLanguage} from '../../src/game/i18n.js';
import {GameUI} from '../../src/game/ui.js';

const fresh=()=>createNewSave(4242,{tutorial:false});
const reload=s=>hydrateSave(JSON.parse(JSON.stringify(s)));
const render=save=>renderPilotLog(save,s=>s);
test('tutorial, unfinished campaign and Arena keep their own presentation',()=>{
    for (const mode of ['tutorial','campaign','epilogue','arena']) {
        const save=createNewSave(42,{tutorial:mode==='tutorial'});
        if (mode==='campaign') save.story.ch1.step=4;
        if (mode==='epilogue') save.story.ch1.step=10;
        if (mode==='arena') save.arena={};
        assert.equal(logFlight(save,'ship',{id:'scrapper',port:'helix'}),undefined);
        assert.equal(render(save),'');
    }
});
test('local notes remember the rescue, ignore repeat calls, and expire independently of the archive',()=>{
    const save=fresh();
    save.player.dockedAt=undefined;
    recordDeed({save},'rescue','Sal');
    recordDeed({save},'rescue','Sal');
    assert.equal(save.world.pilotLog.length,1);
    const restored=reload(save);
    assert.equal(localThanks(restored,'helix').name,'Sal');
    assert.equal(localThanks(restored,'kestrel-shelter'),undefined);
    restored.world.time+=900;
    assert.equal(localThanks(restored,'helix'),undefined);
    assert.match(render(restored),/Sal/);
});
test('contract receipt reconciles the deposit, crew share, missed bonus and promotion across reload',()=>{
    const save=fresh();
    save.player.guildRep.merchant=19;
    const event=startMarketEvent(save.world,'convoy','rook');
    const commodity=Object.keys(event.goods)[0];
    noteSupply(save,'rook','gold');
    assert.equal(save.world.pilotLog.length,0);
    save.player.sealedCargo.push({missionId:'sample'});
    save.activeMissions.push({id:'sample',title:'Job',guild:'merchant',kind:'delivery',origin:'helix',destination:'rook',
        commodity,quantity:1,reward:8400,deposit:600,crewSeats:1,guildRep:3,faction:'independents',complication:{kind:'early',bonus:1200,bonusDeadline:-1}});
    const credits=save.player.credits;
    completeMissionsAtDock(save,'rook');
    assert.equal(save.player.credits-credits,8160);
    const restored=reload(save);
    assert.deepEqual(restored.world.pilotLog.map(e=>e.kind),['supply','promotion']);
    assert.equal(localThanks(restored,'rook').id,commodity);
    noteSupply(restored,'rook',commodity);
    assert.equal(restored.world.pilotLog.length,2);
    const [receipt]=restored.world.missionSettlements;
    assert.equal(receipt.crewPay,840);
    assert.equal(receipt.bonusMissed,1200);
    const ui=Object.assign(Object.create(GameUI.prototype),{save:restored});
    const html=ui.renderMissionSettlements();
    assert.match(html,/8[,\.]160 cr/);
    assert.match(html,/HELIX \/ AZURE/);
    awardCareerProgress(restored,'mining',21,'independents');
    assert.equal(restored.world.pilotLog.at(-1).id,'mining');
});
test('records and letters on older saves respect the selected language and later visits',()=>{
    const save=fresh();
    delete save.world.pilotLog;
    save.world.sideStories={'mara-bell-2':'crew'};
    save.world.raceRecords={'shard-gauntlet':{bestTime:76.51,bestRank:2}};
    const restored=reload(save);
    setLanguage('en');
    assert.match(render(restored),/1:16.51/);
    assert.match(render(restored),/breakfast/);
    assert.doesNotMatch(render(restored),/brass footrail/);
    restored.world.sideStories.visits={helix:2};
    assert.match(render(restored),/brass footrail/);
    setLanguage('de');
    assert.match(render(restored),/1:16,51/);
    assert.match(render(restored),/Frühstück/);
    assert.match(render(restored),/Fußstütze aus Messing/);
    assert.equal(raceClock(59.999),'1:00,00');
    setLanguage('en');
});
test('the log bounds save growth and rejects invalid references and timestamps',()=>{
    const save=fresh();
    for(let i=0;i<15;i++) logFlight(save,'find',{id:'pulse-cannon',tier:3,level:'rare'});
    assert.equal(save.world.pilotLog.length,12);
    const restored=reload(save);
    assert.match(render(restored),/III/);
    const base=restored.world.pilotLog[0];
    assert.deepEqual(restorePilotLog([null,{...base,level:'other'},{...base,kind:'ship',id:['scrapper'],port:'helix'},
        {...base,kind:'passage',id:'invalid'},{...base,at:1e10}],0),[]);
});
