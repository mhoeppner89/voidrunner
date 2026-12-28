import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {setLanguage} from '../../src/game/i18n.js';
import {seededRandom} from '../../src/game/random.js';
import {CAST,STAY,RUN_SITE,castAt,has,note,normalizeRegulars,noteBarFact,regularDestination,regularState,regularsActive,settleRegulars,whereIs,whereNext} from '../../src/game/barRegulars.js';
import {chooseRegular,meetRegular,regularConversation,regularNotes,tips} from '../../src/game/barTales.js';
import {deal,finish,purse,score,swapCard,table} from '../../src/game/barWager.js';
import {barRoster} from '../../src/game/barCustomers.js';
import {completeMissionsAtDock,missionBriefing,missionTitle} from '../../src/game/missions.js';
import {receiveEquipment,createEquipmentRecord} from '../../src/game/equipmentInventory.js';

const start=(time=0,seed=42)=>{
    setLanguage('en');
    const save=createNewSave(seed,{tutorial:false});
    save.world.time=time;
    save.player.credits=20000;
    return save;
};
const reload=save=>hydrateSave(JSON.parse(JSON.stringify(save)));

// The same steps as the panel in ui.js, without its markup.
class Talk {
    constructor(save,key,port=whereIs(save,key)){
        Object.assign(this,{save,key,port});
        this.script=regularConversation(save,key,port);
        meetRegular(save,key,this.script.greeting);
        this.id=this.script.start;
        this.asked=new Set();
    }
    get node(){return this.script.nodes[this.id];}
    get choices(){
        const node=this.node;
        const list=node.returnTo?this.script.nodes[node.returnTo].choices:node.choices;
        return list.filter(c=>c.back||!c.next||!this.asked.has(c.next));
    }
    pick(choice){
        if(typeof choice==='string'){
            const found=this.choices.find(c=>c.label.en.includes(choice));
            assert.ok(found,`${this.key}: no "${choice}" among ${this.choices.map(c=>c.label.en).join(' | ')}`);
            choice=found;
        }
        if(choice.next)this.asked.add(choice.next);
        if(choice.complete)return this.done=true;
        if(choice.regular){
            const result=chooseRegular(this.save,choice.regular,this.port);
            this.script=regularConversation(this.save,this.key,this.port,result.result);
            this.id=result.next??choice.next;
        }else this.id=choice.next;
        assert.ok(this.node,`${this.key} reached ${this.id}`);
        return this;
    }
}
function check(script,where){
    for(const [id,node] of Object.entries(script.nodes)){
        const labels=[node.text,...(node.choices??[]).map(c=>c.label)];
        for(const text of labels){
            if(typeof text==='string'){assert.ok(text.length>10,where+id);continue;}
            for(const language of ['en','de'])
                assert.ok(text[language]?.trim() && !/undefined|NaN|\[object/.test(text[language]),`${where} ${id} ${language}: ${text[language]}`);
        }
        for(const choice of node.choices??[])
            if(choice.next)assert.ok(script.nodes[choice.next],`${where} ${id} leads to ${choice.next}`);
        if(node.returnTo)assert.ok(script.nodes[node.returnTo]);
    }
}

test('a pilot who skipped the prologue meets Gage in the first bar',()=>{
    const save=start();
    assert.equal(save.player.dockedAt,'helix');
    assert.ok(castAt(save,'helix',['mara-vek','rin-vek']).includes('gage'));
    const talk=new Talk(save,'gage','helix');
    assert.match(talk.node.text.en,/I’m Gage/);
    talk.pick('What did you do before').pick('You bet your own ship?');
    assert.ok(has(save,'gage-past'));
    talk.pick('Good to meet you');
    assert.match(talk.node.text.en,/then I’m/);
    assert.equal(regularNotes(save)[0].place,'helix');
});

test('nobody from the group appears in the prologue, the Arena or a second port',()=>{
    const guided=createNewSave(42,{tutorial:true});
    assert.ok(!regularsActive(guided));
    assert.deepEqual(castAt(guided,'helix'),[]);
    const arena=start();arena.arena={};
    assert.deepEqual(castAt(arena,'helix'),[]);
    noteBarFact(arena,'decoy');
    assert.ok(!has(arena,'used-decoy'));
    for(let time=0;time<STAY*8;time+=STAY/2){
        const save=start(time),seen=[];
        for(const port of ['helix','azure','vesper','rook','cairn'])seen.push(...castAt(save,port));
        assert.equal(new Set(seen).size,seen.length);
    }
});

test('each of the six keeps one body in the room and every one can be met on their round',()=>{
    const met=new Set();
    for(let time=0;time<STAY*4;time+=STAY){
        for(const port of ['helix','azure','vesper','rook','cairn']){
            for(const contacts of [[],['crew'],['crew','stock-traffic'],port==='helix'?['mara-vek','rin-vek','crew','stock-traffic']:['paul','crew','stock-traffic']]){
                const save=start(time),cast=castAt(save,port,contacts);
                for(let visit=0;visit<12;visit++){
                    const guests=Object.values(barRoster(port,[...contacts,...cast.map(key=>'regular-'+key)],visit));
                    assert.equal(new Set(guests.map(g=>g.id)).size,guests.length);
                    assert.deepEqual(guests.map(g=>g.id.slice(8)).filter(key=>CAST.includes(key)).sort(),[...cast].sort(),`${port} ${time} ${contacts}`);
                    if(!['helix','azure','vesper'].includes(port))assert.ok(guests.length+contacts.length<=4);
                }
                for(const key of cast)met.add(key);
            }
        }
    }
    assert.deepEqual([...met].sort(),[...CAST].sort());
});

test('a stay ends only after the pilot has left the bar',()=>{
    const save=start(STAY-1);
    const before=castAt(save,'helix');
    assert.deepEqual(castAt(save,'helix'),before);
    assert.ok(whereNext(save,'cass'));
    save.world.time=STAY+1;
    assert.ok(!castAt(save,'helix').includes('cass'));
});

test('random evenings never reach a missing line in either language',()=>{
    for(let seed=0;seed<16;seed++){
        const rng=seededRandom('talk:'+seed),pick=list=>list[Math.floor(rng()*list.length)];
        let save=start(0,seed);
        if(seed%3===0)save.player.credits=600;
        setLanguage(seed%2?'en':'de');
        for(let evening=0;evening<14;evening++){
            const key=pick(CAST),port=whereIs(save,key);
            settleRegulars(save);
            const talk=new Talk(save,key,port===RUN_SITE?'helix':port);
            for(let step=0;step<30 && !talk.done;step++){
                check(talk.script,`${seed} ${key}`);
                assert.ok(talk.choices.length,`${key} ${talk.id} has a way out`);
                talk.pick(pick(talk.choices));
                assert.ok(save.player.credits>=0);
            }
            save.world.time+=STAY*pick([.5,1,2]);
            if(rng()<.15)note(save,pick(['used-decoy','used-charge']));
            if(has(save,'run-accepted') && rng()<.5){
                if(rng()<.5)note(save,'run-stalled');
                note(save,pick(['run-saved','run-saved','run-lost']));
            }
            const job=save.activeMissions.find(m=>m.id==='kit-filters');
            if(job && rng()<.6){
                save.activeMissions=save.activeMissions.filter(m=>m!==job);
                save.player.sealedCargo=[];
                if(rng()<.7)save.world.completedMissionIds.push(job.id);
            }
            save=reload(save);
        }
    }
});

test('the pump and the paper follow the pilot into later conversations',()=>{
    const save=start();
    new Talk(save,'gage').pick('What did you do before');
    save.world.time=10;
    new Talk(save,'gage').pick('Something’s bothering').pick('Have you told her').pick('Give me a new pump');
    const suki=new Talk(save,'suki','helix');
    suki.pick('I’ve brought you').pick('sell you the pump for 1,500');
    assert.equal(save.player.credits,21500);
    save.world.time+=STAY;
    assert.match(new Talk(save,'gage').node.text.en,/fifteen hundred credits onto this table/);
    assert.match(new Talk(save,'suki','helix').node.text.en,/a G and an O/);

    new Talk(save,'pearl');save.world.time+=60;
    new Talk(save,'pearl').pick('Why do you do this').pick('Who was the inspector');
    new Talk(save,'amos').pick('Pearl Rowan wants to know').pick('Who was the captain').pick('I’ll take the statement');
    assert.match(regularNotes(save).find(n=>n.key==='pearl').text,/Gage signed the statement.*Pearl/);
    const told=reload(save),lied=reload(save),sold=reload(save),willing=reload(save);
    new Talk(told,'pearl').pick('gave me the statement').pick('Gage Okoro. He signed');
    assert.equal(whereIs(told,'gage'),'cairn');
    assert.ok(tips(told).every(tip=>tip.price===0));
    new Talk(lied,'pearl').pick('gave me the statement').pick('no name on it');
    assert.equal(regularState(lied).ambushAt,lied.world.time+600);
    lied.world.time+=STAY;
    assert.match(new Talk(lied,'pearl').node.text.en,/I sold your flight plan/);
    new Talk(sold,'gage').pick('what you signed').pick('three thousand');
    assert.equal(sold.player.credits,24500);
    sold.world.time+=STAY;settleRegulars(sold);
    assert.match(new Talk(sold,'pearl').node.text.en,/We’re closed/);
    new Talk(willing,'gage').pick('what you signed').pick('Tell Pearl yourself');
    willing.world.time+=600;settleRegulars(willing);
    assert.match(new Talk(willing,'pearl').node.text.en,/before I’d got my coat off/);
});

test('Kit’s crates arrive as posted and the consequences wait at the bar',()=>{
    const run=clean=>{
        const save=start(),kit=new Talk(save,'kit');
        kit.pick('any work').pick('in the crates');
        if(clean)kit.pick('How old').pick('swap them');
        else kit.pick('Load them up');
        const [job]=save.activeMissions;
        assert.equal(missionTitle(job),'Six crates for Azure');
        assert.match(missionBriefing(job),/breathing filters.*Azure Reach/);
        setLanguage('de');
        assert.match(missionBriefing(reload(save).activeMissions[0]),/Atemfilter.*Azure Reach/);
        setLanguage('en');
        assert.equal(save.player.sealedCargo.length,1);
        const next=reload(save);
        const credits=next.player.credits;
        next.world.time+=300;
        next.player.dockedAt='azure';next.player.systemId='helios-verge';
        completeMissionsAtDock(next,'azure');
        assert.equal(next.activeMissions.length,0);
        assert.ok(next.player.credits-credits>=(clean?1500:4000));
        settleRegulars(next);
        return next;
    };
    const clean=run(true);
    assert.ok(has(clean,'filters-clean'));
    new Talk(clean,'kit').pick('What have you got');
    assert.ok(Object.values(clean.player.inventory.items).some(item=>item.id==='eq-kit-decoy'));
    const full=run(true);
    let i=0;while(receiveEquipment(full.player,createEquipmentRecord('radar-decoy',{id:'eq-fill-'+i})).ok)i++;
    new Talk(full,'kit').pick('What have you got');
    assert.equal(reload(full).player.inventory.items['eq-kit-decoy'].location.kind,'station');
    const dirty=run(false);
    assert.ok(has(dirty,'filters-dirty'));
    dirty.world.time+=STAY;settleRegulars(dirty);
    const kit=new Talk(dirty,'kit');
    assert.match(kit.node.text.en,/Two of the reef crew/);
    kit.pick('It was the filters').pick('other half');
    assert.ok(has(dirty,'clinic-paid'));
    // The rest of the stock is still on the shelves until Pike hears of it.
    note(dirty,'filters-known');
    new Talk(dirty,'amos').pick('I flew them in');
    assert.ok(has(dirty,'kit-reported'));
});

test('a hand of cards costs its stake and survives a reload',()=>{
    let save=start();
    new Talk(save,'gage','helix').pick('Deal me in').pick('500 credits');
    assert.equal(save.player.credits,19500);
    const cards=table(save).mine;
    save=reload(save);
    assert.deepEqual(table(save).mine,cards);
    const talk=new Talk(save,'gage','helix').pick('finish that hand').pick('Throw away');
    assert.deepEqual(talk.node.cards.mine.slice(1),cards.slice(1));
    talk.pick(talk.choices.find(c=>c.regular==='play:fold')?'I fold':'Let’s see them');
    assert.ok(!table(save));
    assert.ok(talk.node.cards.mine);
    assert.ok(score([7,7,7])>score([9,8,7]) && score([3,2,1])>score([9,9,8]) && score([2,2,1])>score([9,8,6]));
});

test('two equal cards offer one swap',()=>{
    for(let seed=0;seed<40;seed++){
        const save=start(0,seed);
        deal(save,100);
        const labels=new Talk(save,'gage','helix').pick('finish that hand').choices.map(c=>c.label.en);
        assert.equal(new Set(labels).size,labels.length);
        assert.equal(labels.length,new Set(table(save).mine).size+1);
    }
});

test('the table neither creates money nor goes into debt',()=>{
    const save=start();
    save.player.credits=5000;
    for(let i=0;i<300;i++){
        const total=save.player.credits+purse(save);
        if(!deal(save,[100,500,1000][i%3]))save.player.credits=5000;
        else{
            swapCard(save,i%4===3?undefined:i%3);
            const view=table(save),result=finish(save,view.phase==='answer'?i%2?'fold':'call':i%2?'raise':'show');
            assert.ok(result);
            assert.equal(save.player.credits+purse(save),total);
        }
        assert.ok(save.player.credits>=0 && purse(save)>=0);
    }
});

test('the group’s own time and money rules hold',()=>{
    const save=start();
    note(save,'run-saved');note(save,'run-stalled');
    const lent=reload(save);
    save.world.time+=STAY;settleRegulars(save);
    assert.ok(has(save,'marigold-sold'));
    new Talk(lent,'suki','helix').pick('lend you the four thousand');
    assert.equal(lent.player.credits,16000);
    lent.world.time+=1800;settleRegulars(lent);
    assert.ok(!has(lent,'marigold-sold'));
    new Talk(lent,'suki','helix').pick('Thank you');
    assert.equal(lent.player.credits,20500);
    const open=start();
    note(open,'suki-raids');
    new Talk(open,'suki','helix').pick('About that escort').pick('I’ll be there');
    assert.equal(regularDestination(open),RUN_SITE);
    assert.equal(open.player.navTargetId,RUN_SITE);
    assert.equal(whereIs(open,'suki'),RUN_SITE);
});

test('damaged and older saves keep a usable group',()=>{
    for(const raw of [undefined,null,[],'x',{facts:{'gage-past':-1,'suki-won':NaN,'Bad Key':1,'kit-job':99},heard:[1,'ok'],wager:{n:-2,purse:1e9,hand:{stake:7,phase:'swap'}},run:{position:[1]},here:{port:'moon'}}]){
        const state=normalizeRegulars(raw,50);
        assert.deepEqual(state.facts,{});
        assert.ok(state.wager.purse<=20000 && !state.wager.hand && !state.run && !state.here);
    }
    const save=start();
    delete save.world.regulars;
    assert.deepEqual(reload(save).world.regulars.facts,{});
    noteBarFact(save,'decoy');
    assert.ok(has(save,'used-decoy'));
});
