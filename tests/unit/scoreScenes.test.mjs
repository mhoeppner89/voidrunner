import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fakeMusicManager} from '../helpers/fake-audio.mjs';

import {flightScore, noteScoreContact, resetScoreContacts, arenaCue} from '../../src/game/scoreScenes.js';
import {MusicDirector} from '../../src/game/audioMusic.js';
import {APPROVED_PIECES,DOCK_THEMES,dockThemeFor,PIECES_BY_CONTEXT,pieceWeight,isApproved} from '../../src/game/musicScore.js';
import {SYSTEMS} from '../../src/game/galaxy.js';

test('the released score gives all sectors local music and ten ports a signature',()=>{
    assert.equal(APPROVED_PIECES.size,57);
    assert.equal(new Set(Object.values(DOCK_THEMES)).size,14);
    assert.equal(dockThemeFor('argent-argent').title,'Foundry Hands');
    assert.equal(dockThemeFor('helix').title,'Porch Light at Helix');
    const songs = PIECES_BY_CONTEXT.open.filter(isApproved);
    for(const id of Object.keys(SYSTEMS)){
        assert.equal(songs.filter(song=>pieceWeight(song,id,undefined,'open')>1).length,1,id);
        assert.equal(songs.filter(song=>pieceWeight(song,id,undefined,'field')>1).length,2,id);
    }
});

test('only observed contacts can introduce pursuit music and the memory expires',()=>{
    const session={save:{player:{transponder:false,systemId:'redwake'},world:{time:100}}};
    const flight={systemId:'redwake'};
    const ship={role:'pirate',hostile:true,targetId:'player',playerSensorAwareness:1};
    resetScoreContacts(flight);
    assert.equal(noteScoreContact(flight,ship,100,100),0);
    assert.equal(flightScore(session,flight,'open'),'open');
    ship.lastSeenAt=100;
    assert.equal(noteScoreContact(flight,ship,100,100),1);
    assert.equal(flightScore(session,flight,'open'),'stealth');
    assert.equal(flight.combatCue,'pirate');
    resetScoreContacts(flight);
    session.save.world.time=111;
    assert.equal(flightScore(session,flight,'open'),'stealth');
    session.save.world.time=116;
    assert.equal(flightScore(session,flight,'open'),'open');
    noteScoreContact(flight,{...ship,role:'patrol',hostile:false,lastSeenAt:116},100,116);
    assert.equal(flightScore(session,flight,'open'),'stealth');
    session.activeRace={state:'running'};
    assert.equal(flightScore(session,flight,'open'),'race');
});

test('mode tracks stay within their competitions and fresh waves use the new briefing',()=>{
    const director=new MusicDirector(fakeMusicManager());
    assert.equal(arenaCue(0),'arena');
    assert.equal(arenaCue(3),'boss');
    assert.equal(arenaCue(24),'boss');
    for(const cue of ['arena','multi','boss','pirate','military','skirmish','capital','fleet','escape']){
        director.combatCue=cue;
        const choices=Array.from({length:120},()=>director.choose('combat').cue);
        assert.ok(choices.filter(x=>x===cue).length>45,cue);
        assert.ok(choices.every(x=>!['arena','multi','boss'].includes(x)||x===cue));
    }
    director.update(.1,'combat',1,{combatCue:'arena'});
    director.freshFight('boss');
    assert.equal(director.piece.cue,'boss');
});

test('interrupted songs stay out of the whole calm pool and story beats wait for combat',()=>{
    const manager=fakeMusicManager();
    manager.loadTrack=file=>({duration:120,file});
    const d=new MusicDirector(manager),place={systemId:'redwake'};
    const tick=(context,delta=1)=>{manager.context.currentTime+=delta;d.update(delta,context,0,place);};
    tick('field');
    const first=d.piece;
    tick('combat');
    for(const region of ['open','planet','field','graveyard'])for(let i=0;i<60;i++)assert.notEqual(d.choose(region),first);
    d.queueStory('rescue');
    tick('combat');
    assert.equal(d.piece.context,'combat');
    tick('open');
    assert.equal(d.piece.cue,'rescue');
    tick('planet',130);
    assert.equal(d.piece,null);
    tick('planet',200);
    assert.equal(d.piece.context,'open');
    tick('race');
    assert.equal(d.piece.context,'race');
    tick('open');
    assert.equal(d.piece.context,'open');
});

test('a brief boost keeps the track while a sustained escape gets one handover',()=>{
    const manager=fakeMusicManager();
    manager.loadTrack=file=>({duration:150,file});
    const d=new MusicDirector(manager);
    const tick=(cue,delta)=>{manager.context.currentTime+=delta;d.update(delta,'combat',1,{combatCue:cue});};
    tick('boss',1);
    tick('escape',.1);
    tick('escape',1);
    assert.equal(d.piece.cue,'boss');
    tick('escape',1.2);
    assert.equal(d.piece.cue,'escape');
    const group=d.group;
    tick('pirate',1);
    tick('escape',3);
    tick('escape',5);
    assert.equal(d.group,group);
});

test('smuggling and surveillance can use stealth without disclosing unseen patrols',()=>{
    const session={save:{activeMissions:[{kind:'smuggle'}],player:{sealedCargo:[{}]},world:{time:50}}};
    const flight={};
    resetScoreContacts(flight);
    assert.equal(flightScore(session,flight,'field'),'field');
    flight.patrol=true;
    assert.equal(flightScore(session,flight,'field'),'stealth');
    flight.patrol=false;
    session.save.story={ch1:{step:8,scene:{attacked:false}}};
    assert.equal(flightScore(session,flight,'field'),'stealth');
    session.save.story.ch1.scene.attacked=true;
    assert.equal(flightScore(session,flight,'field'),'field');
});
