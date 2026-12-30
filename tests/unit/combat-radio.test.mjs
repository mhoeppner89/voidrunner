import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {hydrateSave} from '../../src/game/save.js';
import {patrolGreeting} from '../../src/game/careerMemory.js';
import {PILOT_LINES} from '../../src/game/pilots.js';
import {groupRadio, sampleContact, updateCombatRadio, terrainNear} from '../../src/game/combatRadio.js';
import {center, radius} from '../../src/game/locations/veil.js';
import {t} from '../../src/game/i18n.js';

function flight() {
    const s = session();
    delete s.maybeHitTaunt;
    s.lines = [];
    s.ui.showPilotLine = (name, line) => s.lines.push({name,line});
    s.pilot = (temperament = 'aggressive', tier = 'novice') => {
        const h = s.spawnShip('pirate', [0,0,-200], undefined, undefined, {temperament,tier}, {placed:true});
        Object.assign(h, {targetId:'player', hull:100, maxHull:100, shield:0, noSurrender:true,
            velocity:[0,0,0], hitRng:()=>0, radioRng:()=>0});
        return h;
    };
    return s;
}
function contact(s,h,seconds=1/60) {
    sampleContact(h,true,seconds);
    updateCombatRadio(s,h);
}
function lose(s,h,seconds,anchor=[0,0,0]) {
    sampleContact(h,true,seconds);
    sampleContact(h,false,1/60);
    h.search = {anchor,startedAt:s.save.world.time};
    s.announceSearchStart(h,'hostile');
}

test('one best eligible opener per flight, only on sight, with no timer or retry',()=>{
    const s=flight(), timid=s.pilot('timid','ace'), low=s.pilot(), high=s.pilot('flamboyant','veteran');
    s.stageHunterGroup(timid,[low,high]);
    for (const h of s.ships) updateCombatRadio(s,h);
    assert.deepEqual(s.lines,[], 'jump briefing is not sight');
    contact(s,timid);contact(s,low);
    assert.equal(s.lines.length,0);
    contact(s,high);
    assert.deepEqual(s.lines,[{name:high.name,line:t(PILOT_LINES.flamboyant.contact[0])}]);
    for (let i=1;i<=360;i++) {
        s.save.world.time=i;
        for (const h of s.ships) contact(s,h,1);
    }
    assert.equal(s.lines.length,1);
    const late=s.pilot();
    s.nextChatterAt=370;
    contact(s,late);
    s.save.world.time=380;
    contact(s,late);
    assert.equal(s.lines.length,1,'no stale opener after the channel clears');
});

test('timid attackers never open, even when alone. A provoked career pilot can object',()=>{
    const s=flight();
    s.arena=undefined;
    const attacker=s.pilot('timid');
    s.stageHunterGroup(attacker);
    contact(s,attacker);
    s.save.world.time=5;
    s.maybeProximityLine(attacker,s.tmpA.fromArray(attacker.position),s.tmpB.set(0,0,0));
    assert.deepEqual(s.lines,[]);
    const defender=s.pilot('timid');
    defender.targetId='trader';
    defender.shield=50;
    s.damageShip(defender,1,'player');
    contact(s,defender);
    assert.equal(s.lines[0].line,t(PILOT_LINES.timid.contact[0]));
    s.save.world.time=40;
    s.maybeProximityLine(defender,s.tmpA.fromArray(defender.position),s.tmpB.set(0,0,0));
    assert.equal(s.lines[1].line,t(PILOT_LINES.timid.proximity[0]));
});

test('hits require a real shield collapse or hull damage, half hull and half the original flight',()=>{
    for (const [damaging,hull,alive,expected] of [
        [false,100,4,0],[true,49,4,0],[true,100,1,0],[true,50,2,1]
    ]) {
        const s=flight(), h=s.pilot('flamboyant');
        groupRadio([h,s.pilot(),s.pilot(),s.pilot()]);
        s.ships.length=alive;
        h.hull=hull;
        s.maybeHitTaunt(h.id,damaging);
        assert.equal(s.lines.length,expected);
    }
});

test('only the shooter can gloat below 35%, and aggressive threats require opening range or burning away',()=>{
    const s=flight(),h=s.pilot('steady','ace'), wing=s.pilot('flamboyant');
    s.save.player.hull=s.playerStats().hull*.35;
    s.maybeHitTaunt(h.id,true);
    assert.equal(s.lines[0].line,t(PILOT_LINES.ace.taunt[0]));
    s.save.world.time=31;
    s.save.player.hull-=1;
    contact(s,h);
    assert.equal(s.lines.length,1);
    s.maybeHitTaunt(wing.id,true);
    assert.deepEqual(s.lines[1],{name:wing.name,line:t(PILOT_LINES.flamboyant.gloat[0])});
    for (const [vz,burn,expected] of [[-1,true,0],[1,false,0],[3,false,1],[1,true,1]]) {
        const f=flight(), a=f.pilot();
        a.velocity[2]=2;
        f.save.player.velocity[2]=vz;
        f.afterburning=burn;
        f.maybeHitTaunt(a.id,true);
        assert.equal(f.lines.length,expected);
        if (expected) assert.equal(f.lines[0].line,t(PILOT_LINES.aggressive.threat[0]));
    }
});

test('bravado is a single crossing of 60%, suppressed below 35% and after surrender',()=>{
    for (const type of ['aggressive','flamboyant']) {
        const s=flight(),h=s.pilot(type);
        s.damageShip(h,40,'player');
        assert.equal(s.lines.length,0);
        s.damageShip(h,25,'player');
        assert.equal(s.lines[0].line,t(PILOT_LINES[type].pressed[0]));
        s.save.world.time=360;
        h.hull=65;
        s.damageShip(h,6,'player');
        assert.equal(s.lines.length,1);
        const quiet=s.pilot(type);
        s.damageShip(quiet,66,'player');
        contact(s,quiet);
        lose(s,quiet,6);
        const down=s.pilot(type);
        down.surrendered=true;
        s.damageShip(down,45,'player');
        assert.equal(s.lines.length,1);
    }
});

test('timid pilots call mayday at 70% and for help at 45%. Withdrawal requires retreat',()=>{
    const s=flight(),h=s.pilot('timid');
    h.radioRng=()=>.5;
    s.damageShip(h,30,'player');
    assert.equal(s.lines.length,0);
    s.damageShip(h,1,'player');
    assert.equal(s.lines[0].line,t(PILOT_LINES.timid.distress[0]));
    s.save.world.time=31;
    s.damageShip(h,24,'player');
    assert.equal(s.lines.length,1);
    s.damageShip(h,1,'player');
    assert.equal(s.lines[1].line,t(PILOT_LINES.timid.distress[2]));
    s.save.world.time=62;
    const fleeing=s.pilot('timid');
    fleeing.fleeing=true;
    updateCombatRadio(s,fleeing);
    assert.equal(s.lines[2].line,t(PILOT_LINES.timid.distress[1]));
    s.save.world.time+=360;
    updateCombatRadio(s,fleeing);
    assert.equal(s.lines.length,3);
});

test('Arena opponents never plead, concede or eject, even at critical hull',()=>{
    for (const type of ['timid','steady','aggressive','flamboyant']) {
        const s=flight(), h=s.pilot(type);
        h.noSurrender=false;
        h.aiRng=()=>0;
        for (const damage of [31,10,15,25]) {
            s.damageShip(h,damage,'player');
            s.save.world.time+=31;
        }
        assert.equal(h.hull,19);
        assert.ok(!h.surrendered && !h.derelict && !s.pickups.length);
        const permitted=type==='timid' ? [PILOT_LINES.timid.distress[0],PILOT_LINES.timid.distress[2]]
            : PILOT_LINES[type].pressed ?? [];
        assert.deepEqual(s.lines.map(l=>l.line),permitted.slice(0,type==='timid'?2:1).map(line=>t(line)));
        h.surrendered=true;
        h.playerAwareness=1;
        s.maybeProximityLine(h,s.tmpA.fromArray(h.position),s.tmpB.set(0,0,0));
        assert.ok(!s.lines.some(l=>PILOT_LINES[type].plead?.some(line=>t(line)===l.line)));
    }
});

test('loss requires five continuous seconds and the flight shares a 60-second gap',()=>{
    const s=flight(),a=s.pilot(),b=s.pilot();
    groupRadio([a,b]);
    lose(s,a,4.99);
    assert.equal(s.lines.length,0);
    lose(s,a,5);
    assert.equal(s.lines.length,1);
    s.save.world.time=59.99;
    s.obstacles.push({x:0,y:0,z:100,shape:'asteroid'});
    lose(s,b,6);
    assert.equal(s.lines.length,1);
    s.save.world.time=60;
    lose(s,b,5);
    assert.equal(s.lines.length,2);
    assert.notEqual(s.lines[0].line,s.lines[1].line);
});

test('terrain recording checks the last-known point, never the live player or a gate',()=>{
    const s=flight(),h=s.pilot(), anchor=[2000,0,0];
    const rock={shape:'asteroid',x:0,y:0,z:0};
    s.obstacles.push(rock,{shape:'box',x:2000,y:0,z:0});
    const rocks=t("Where'd you go? Rocks will not save you.");
    s.voice={barkTexts:new Map([[h.voiceId,new Set([rocks])]])};
    lose(s,h,5,anchor);
    assert.notEqual(s.lines[0].line,rocks);
    s.save.world.time=61;
    rock.x=1400;
    lose(s,h,5,anchor);
    assert.equal(s.lines[1].line,rocks);
    for(const shape of ['wreck-mesh','ice','debris-mesh']){
        rock.shape=shape;
        assert.ok(terrainNear(s,anchor));
        assert.ok(!terrainNear(s,[2001,0,0]));
    }
    rock.shape='wreck-mesh';
    s.drydock={obstacles:[rock]};
    assert.ok(!terrainNear(s,anchor),'a crane is not a wreck');
    s.save.player.systemId='sidereal';
    assert.ok(terrainNear(s,[center[0]+radius+599,center[1],center[2]]));
});

test('budget counts two delivered optional lines and leaves the essential channel and combat RNG alone',()=>{
    const s=flight(),h=s.pilot('flamboyant');
    const control=flight().pilot('flamboyant');
    contact(s,h);
    s.save.world.time=12;
    s.maybeHitTaunt(h.id,true);
    assert.equal(h.combatLines,1,'tier gap rejected the line');
    s.save.world.time=31;
    s.maybeHitTaunt(h.id,true);
    s.save.world.time=70;
    s.damageShip(h,45,'player');
    lose(s,h,7);
    assert.equal(s.lines.length,2);
    assert.equal(h.aiRng(),control.aiRng());
    assert.equal(h.proxRng(),control.proxRng());
    assert.ok(s.sayPilotLine(h,PILOT_LINES.flamboyant.taunt[1]));
});

test('Arena ignores career history, greetings, recognition, proximity, rank and freight',()=>{
    const s=flight(), h=s.pilot('aggressive');
    s.save.player.guildRank.bounty=4;
    s.save.player.sealedCargo=[{label:'sealed diplomatic case'}];
    h.recognizesPlayer=h.waryOfPlayer=h.playerIdentified=true;
    s.save.world.time=5;
    contact(s,h);
    for (const time of [40,80,120]) {
        s.save.world.time=time;
        const a=s.tmpD.fromArray(h.position),b=s.tmpE.set(0,0,0);
        s.maybeRecognitionLine(h,a,b);
        s.maybeProximityLine(h,a,b);
        contact(s,h);
        h.hostile=false;
        s.maybeNeutralChatter(h,a,b);
        h.hostile=true;
    }
    assert.deepEqual(s.lines.map(l=>l.line),[t(PILOT_LINES.aggressive.contact[0])]);
});

test('a projectile grazing shields stays quiet, collapse and hull damage can each earn a taunt',()=>{
    for (const [shield,expected] of [[11,0],[10,1],[0,1]]) {
        const s=flight(), h=s.pilot('flamboyant');
        s.firstObstacleHitInfo=()=>undefined;
        s.save.player.shield=shield;
        const slot=s.projStore.alloc();
        s.projStore.setPos(slot,0,0,-10);
        s.projStore.setVel(slot,0,0,1200);
        s.projectiles.push({slot,kind:'laser',ownerId:h.id,damage:10,life:1});
        s.updateProjectiles(1/60);
        assert.equal(s.save.player.shield,Math.max(0,shield-10));
        assert.equal(s.lines.length,expected);
    }
});

test('career proximity reacts to crossing 300 and never replays a blocked approach',()=>{
    const s=flight(), h=s.pilot();
    s.arena=undefined;
    s.save.world.time=5;
    const pass=z=>s.maybeProximityLine(h,s.tmpA.set(0,0,z),s.tmpB.set(0,0,0));
    pass(301);
    assert.deepEqual(s.lines,[]);
    s.nextChatterAt=12;
    pass(300);
    s.save.world.time=45;
    pass(299);
    assert.deepEqual(s.lines,[]);
    pass(301);
    pass(300);
    assert.equal(s.lines[0].line,t(PILOT_LINES.aggressive.proximity[0]));
});

test('openers rotate across fights: never one of the last two, and a fully heard pool stays silent once',()=>{
    const s=flight(), heard=[];
    for (let fight=0;fight<6;fight++) {
        s.lines=[];
        s.nextChatterAt=0;
        s.save.world.time=fight*100;
        const h=s.pilot();
        s.stageHunterGroup(h);
        contact(s,h);
        heard.push(s.lines[0]?.line ?? null);
        s.ships.splice(s.ships.indexOf(h),1);
    }
    const [a,b]=PILOT_LINES.aggressive.contact.map(line=>t(line));
    assert.deepEqual(heard,[a,b,null,a,b,null]);
});

test('neutral flight radio shares fifteen minutes and exhausts greetings across career saves',()=>{
    const s=flight();
    s.arena=undefined;
    s.persistSave=()=>{};
    delete s.save.world.travelRadioHeard;
    delete s.save.world.nextNeutralRadioAt;
    s.save=hydrateSave(s.save);
    assert.deepEqual(s.save.world.travelRadioHeard,[]);
    const pos=s.tmpD.set(0,0,0);
    let draws=0;
    function pass(time,props={}){
        s.save.world.time=time;
        const h={id:'pass-'+time,role:'trader',pilot:{temperament:'steady'},name:'Trader',spawnTime:0,
            playerAwareness:1,proxRng:()=>{draws++;return 0;},...props};
        s.maybeNeutralChatter(h,pos,pos);
    }
    const route={stationTraffic:'rook',schedule:{destinationId:'helix',manifest:[{commodityId:'ore'}]}};
    pass(10);
    s.save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    pass(909,route);
    assert.equal(s.lines.length,1);
    pass(910,route);
    assert.equal(s.lines.length,2);
    pass(1810,route);
    assert.equal(s.lines.length,2,'a repeat does not spend the next slot');
    for(let i=0;i<3;i++)pass(1810+i*900);
    assert.equal(draws,14,'cooldowns and exhaustion keep the same proximity draws');
    assert.deepEqual(s.lines.filter((_,i)=>i!==1).map(l=>l.line),PILOT_LINES.steady.greet.map(line=>t(line)));
    assert.equal(s.save.world.travelRadioHeard.length,4);
    s.save.player.reputation.concord=45;
    const patrol=s.spawnShip('patrol',[0,0,-100]);
    patrol.proxRng=()=>0;
    patrolGreeting(s,patrol);
    assert.equal(s.patrolReplyActive().shipId,patrol.id);
    assert.ok(s.patrolReply());
    assert.equal(s.save.player.reputation.concord,47);
    assert.ok(!s.patrolReplyActive());
    s.save.world.time+=60;
    const next=s.spawnShip('patrol',[0,0,-150]);
    next.proxRng=()=>0;
    patrolGreeting(s,next);
    assert.ok(!s.patrolReplyActive(),'no reply to a suppressed greeting');
});

test('a brief obstruction never triggers a lost or found call, three continuous seconds allow one',()=>{
    const s=flight(), h=s.pilot();
    s.save.world.time=10;
    Object.assign(h,{hostile:true,lastResolvedPlayer:[0,0,0],resolvedPlayerLast:true,playerAwareness:1});
    const loseSight=()=>{
        sampleContact(h,true,5);
        sampleContact(h,false,1/60);
        h.playerTrackOccluded=true;
        s.updateSearchAI(h,1/60);
    };
    loseSight();
    s.save.player.position[0]=100;
    s.save.world.time=12.99;
    s.updateSearchAI(h,1/60);
    assert.deepEqual(h.search.anchor,[0,0,0]);
    h.playerTrackOccluded=false;
    s.updateSearchAI(h,1/60);
    assert.equal(h.search,undefined);
    assert.deepEqual(s.lines,[]);
    s.save.world.time=15;
    loseSight();
    s.save.world.time=17.99;
    s.updateSearchAI(h,1/60);
    assert.deepEqual(s.lines,[]);
    s.save.world.time=18;
    s.updateSearchAI(h,1/60);
    s.updateSearchAI(h,1/60);
    assert.equal(s.lines.length,1);
});
