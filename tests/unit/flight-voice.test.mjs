import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {APPROACH_CALLS, approachCall} from '../../src/game/approachRadio.js';
import {LOCATIONS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {groupRadio} from '../../src/game/combatRadio.js';
import {stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';
import {t,setLanguage,getLanguage} from '../../src/game/i18n.js';
import {VoiceChannel,findCue} from '../../src/game/voiceChannel.js';
import {voiceManifest as de} from '../../src/game/voiceManifest.js';
import {voiceManifest as en} from '../../src/game/voiceManifest-en.js';

test('a late story plays on its own page, even if the squelch has not arrived',async ctx=>{
    const played=[];
    const channel=new VoiceChannel({
        context:{state:'running'}, bank:{load:()=>new Promise(()=>{})},
        startSpeech(buffer){played.push(buffer);return {stop(){},disconnect(){}};},endSpeech(){},
    });
    ctx.after(()=>channel.dispose());
    channel.available=()=>true;
    channel.manifest=async()=>({a:{speaker:'paul',text:'Test',context:'radio'}});
    const pending=Promise.withResolvers();
    channel.buffer=()=>pending.promise;
    const story=channel.play('Paul','Test');
    await new Promise(resolve=>setTimeout(resolve,560));
    assert.equal(channel.current,story);
    pending.resolve('first page');
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(played,['first page']);
    const stale=Promise.withResolvers();
    channel.buffer=()=>stale.promise;
    const old=channel.play('Paul','Test');
    await new Promise(resolve=>setImmediate(resolve));
    channel.stop(old);
    stale.resolve('dismissed');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(await old.done,false);
    assert.deepEqual(played,['first page']);
});

test('each sector has one controller with two exact readings per language, selected by closing speed',ctx=>{
    const initial=getLanguage();
    ctx.after(()=>setLanguage(initial));
    for (const [language,manifest] of Object.entries({en,de})) {
        setLanguage(language);
        const sectors=new Set(Object.values(SYSTEMS).map(s=>s.sectorId));
        assert.deepEqual(new Set(Object.keys(APPROACH_CALLS)),sectors);
        for(const sector of sectors){
            const station={position:[0,0,0]}, player={position:[1000,0,0]};
            const call=v=>approachCall(sector,station,{...player,velocity:v});
            assert.equal(call([70,0,0]),undefined);
            assert.equal(call([0,160,0]),undefined);
            for (const [key,speed] of [['clear',45],['fast',130]]) {
                const {actor,line}=call([-speed,140,0]);
                assert.equal(line,t(APPROACH_CALLS[sector][key]));
                assert.ok(findCue(manifest,actor,null,null,line));
            }
        }
    }
});

test('clearance is a one-shot on a selected station and yields to danger or dialogue',()=>{
    for(const condition of ['open','mission','combat','denied','departing']){
        const s=session(),p=s.save.player,station=LOCATIONS.helix;
        s.arena=undefined;
        p.systemId=station.systemId;
        p.currentTargetId=station.id;
        p.position=[...station.position];
        p.position[0]+=stationVisualSurfaceRadius(station.id)+80;
        p.velocity[0]=condition==='departing'?120:-120;
        p.transponder=condition!=='denied';
        s.darkDockPolicy=()=> 'deny';
        s.hostilesVisibleNear=()=>condition==='combat';
        if(condition==='mission')s.ui.commsMessage={reserved:true};
        const calls=[];
        s.ui.showPilotLine=(...args)=>calls.push(args);
        s.updateStationLandingGuidance();
        s.save.world.time+=180;
        s.updateStationLandingGuidance();
        assert.equal(calls.length,condition==='open'?1:0,condition);
        if(calls.length){
            assert.equal(calls[0][10],'approach-helios');
            assert.equal(calls[0][1],t(APPROACH_CALLS['helios-march'].fast));
        }
    }
});

test('only the live non-story sender loses the channel when a ship is destroyed',()=>{
    const s=session(),lost={id:'lost'};
    let cuts=0;
    s.ui.clearPilotLine=()=>cuts++;
    for(const message of [{speakerId:'other'},{speakerId:'lost',story:true},{speakerId:'lost',reserved:true},{speakerId:'lost',pinned:true}]){
        s.ui.commsMessage=message;
        s.combatLossRadio(lost);
    }
    assert.equal(cuts,0);
    s.ui.commsMessage={speakerId:'lost'};
    s.combatLossRadio(lost);
    assert.equal(cuts,1);
});

test('one loss call from a surviving flight, no reply from another group, no last pilot talking to the enemy',()=>{
    const s=session(),calls=[];
    const spawn=()=>s.spawnShip('pirate',[0,0,-200],undefined,undefined,{temperament:'aggressive',tier:'novice'},{placed:true});
    const lost=spawn(),a=spawn(),b=spawn(),stranger=spawn();
    groupRadio([lost,a,b]);
    s.ui.showPilotLine=(...args)=>calls.push(args);
    const line=t('Come on, answer me! Damn it!');
    s.voice={barkTexts:new Map([a,b,stranger].map(h=>[h.voiceId,new Set([line])]))};
    lost.hull=b.hull=stranger.hull=0;
    s.combatLossRadio(lost,'player');
    assert.equal(calls.length,0);
    b.hull=stranger.hull=100;
    s.combatLossRadio(lost,'player');
    assert.equal(calls.length,1);
    assert.equal(calls[0][1],line);
    assert.equal(calls[0][8],a.id);
    assert.equal(a.combatLines,1);
    s.save.world.time+=300;
    s.combatLossRadio(lost,'player');
    assert.equal(calls.length,1);
});

test('a wingman can thank the player for saving them from a close attacker',()=>{
    const s=session(),calls=[];
    const wing={id:'friend',name:'Friend',voiceId:'wing-b',pilot:{temperament:'steady'},arenaRunWingman:true,position:[0,0,-120],hull:50};
    s.ships=[wing];
    const line=t('You got him off my tail! I owe you one.');
    s.voice={barkTexts:new Map([[wing.voiceId,new Set([line])]])};
    s.ui.showPilotLine=(...args)=>calls.push(args);
    const enemy={id:'bandit',hostile:true,targetId:wing.id,position:[0,0,-1010]};
    s.combatLossRadio(enemy,'player');
    enemy.position[2]=-160;
    s.combatLossRadio(enemy,'environment');
    assert.equal(calls.length,0);
    s.combatLossRadio(enemy,'player');
    assert.equal(calls[0][1],line);
});
