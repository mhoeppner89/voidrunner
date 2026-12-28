import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {prepareLanguage,setLanguage} from '../../src/game/i18n.js';
import {liveBid} from '../../src/game/economy.js';
import {visitCommunity} from '../../src/game/sideStories.js';
import {startMarketEvent} from '../../src/game/marketEvents.js';
import {portLife} from '../../src/game/portLife.js';
import {portWire} from '../../src/game/portWire.js';

const fresh=()=>{
    setLanguage('en');
    const save=createNewSave(42,{tutorial:false});
    save.world.time=400;
    return save;
};
const reload=save=>hydrateSave(JSON.parse(JSON.stringify(save)));

test('Helix waits until the next visit to show Lene and retains the actual choice',()=>{
    const s=fresh(),{world:w}=s;
    assert.equal(portWire(s,'helix'),undefined);
    w.sideStories['mara-bell-2']='partners';
    assert.equal(portLife(s,'helix').memory,undefined);
    assert.equal(portWire(s,'helix'),undefined);
    visitCommunity(w,'helix');
    assert.equal(portLife(s,'helix').memory.path,'partners');
    assert.equal(portWire(s,'helix').lead.action,'bar');
    visitCommunity(w,'helix');
    assert.equal(portLife(reload(s),'helix').memory.visits,2);
    assert.equal(portLife(s,'rook').memory,undefined);
    w.sideStories['mara-bell-2']='office';
    assert.equal(portLife(s,'helix').memory.path,'office');
    assert.equal(portWire(s,'helix'),undefined);
});

test('fruit on the Assembly grows into seedlings on the second visit without changing the saved route',()=>{
    const s=fresh(),port='unmoored-assembly';
    s.world.sideStories.fruit=true;
    visitCommunity(s.world,port);
    assert.equal(portLife(s,port).memory.path,'fruit');
    assert.match(portWire(s,port).lead.body,/seeds/);
    visitCommunity(s.world,port);
    assert.match(portWire(s,port).lead.body,/seedlings/);
    assert.equal(s.world.sideStories.fruit,true);
});

test('ports react to real trading conditions and stop at the end of the disruption',()=>{
    const s=fresh(),w=s.world;
    const festival=startMarketEvent(w,'festival','helix');
    const siege=startMarketEvent(w,'blockade','blackglass');
    assert.equal(portLife(s,'helix').barLevel,2);
    assert.equal(portLife(s,'blackglass').barLevel,0);
    assert.equal(portLife(s,'blackglass').closed,true);
    assert.equal(portWire(s,'helix').news.length,1);
    assert.equal(portWire(s,'helix').lead.action,'market');
    assert.ok(portWire(s,'helix').lead.more.endsWith(liveBid(w,'helix','food')+' cr'));
    assert.equal(portWire(s,'azure').lead.action,'map');
    w.distress={history:[{port:'blackglass',ending:'relief-delivered',at:w.time}]};
    assert.equal(portLife(s,'blackglass').barLevel,2);
    w.time=Math.max(festival.until,siege.until);
    assert.equal(portLife(s,'blackglass').closed,false);
    assert.equal(portWire(s,'helix'),undefined);
    const q=fresh(),glut=startMarketEvent(q.world,'glut','helix');
    const good=Object.keys(glut.goods)[0];
    assert.ok(portWire(q,'helix').lead.more.endsWith(q.world.market.helix[good].lastPrice+' cr'));
    assert.equal(portLife(q,'helix').barLevel,1);
});

test('the wire spreads verified reports after two minutes, keeps deals private and honours the selected language',async()=>{
    const s=fresh(),w=s.world;
    w.distress={history:[
        {variant:'dispute',setup:0,port:'helix',at:w.time,ending:'claim-sold'},
        {variant:'dispute',setup:1,port:'helix',at:w.time,ending:'left-inside'},
        {variant:'trap',setup:0,port:'helix',at:w.time,ending:'prize-freed'}]};
    w.patrolNegotiation={history:[{systemId:s.player.systemId,at:w.time,patrolName:'ALV Star',summaryEn:'Your receipt',summaryDe:'Dein Beleg'}]};
    assert.equal(portWire(s,'helix').news.length,1);
    assert.equal(portWire(s,'helix').notes[0].body,'Your receipt');
    assert.equal(portWire(s,'tideglass-cooperative'),undefined);
    w.time+=120;
    const remote=portWire(s,'tideglass-cooperative');
    assert.equal(remote.notes.length,0);
    assert.equal(remote.news.length,1);
    assert.equal(portWire(s,'blackglass'),undefined);
    await prepareLanguage('de');setLanguage('de');
    assert.equal(portWire(s,'helix').notes[0].body,'Dein Beleg');
    assert.match(portWire(s,'helix').news[0].body,/Besatzung|Crew|Entführer/);
    w.time+=1801;
    assert.equal(portWire(s,'helix'),undefined);
});

test('course mail comes first and only public lessons reach the port and its flight school',()=>{
    const s=fresh();
    s.wing.pilots=[{id:'one',name:'Bo',story:{kind:'reel',stage:'answer',port:'helix'}}];
    startMarketEvent(s.world,'festival','helix');
    const wire=portWire(s,'helix');
    assert.equal(wire.lead.pilot,'one');
    assert.ok(!wire.news.some(n=>n.body.includes('Bo')));
    Object.assign(s.wing.pilots[0].story,{stage:'sent',choice:'private'});
    assert.equal(portLife(s,'helix').training,false);
    assert.equal(portWire(s,'helix').notes.length,0);
    s.wing.pilots[0].story.choice='class';
    assert.equal(portLife(s,'helix').training,true);
    assert.equal(portLife(s,'rook').training,false);
    assert.ok(portWire(s,'helix').news.some(n=>n.body.includes('Bo')));
});

test('regular traffic, letters and the news desk leave guided and racing visits alone',()=>{
    for(const mode of ['tutorial','campaign','race','arena']){
        const s=mode==='tutorial'?createNewSave(42,{tutorial:true}):fresh();
        if(mode==='campaign')s.story.ch1.step=4;
        if(mode==='race')s.player.raceReturn={};
        if(mode==='arena')s.arena=true;
        startMarketEvent(s.world,'festival','helix');
        assert.equal(portLife(s,'helix'),undefined,mode);
        assert.equal(portWire(s,'helix'),undefined,mode);
    }
});
