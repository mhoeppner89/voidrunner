import {Vector3,Quaternion} from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {squad} from '../helpers/squad.mjs';
import {getLanguage,setLanguage} from '../../src/game/i18n.js';
import {tickBattle} from '../../src/game/arenaBattle.js';
import {ARENA_COUNTDOWN_SECONDS} from '../../src/game/jumpArrival.js';
import {MATCH_STEP} from '../../src/game/multiplayer/matchTiming.js';
import {squadSnapshot} from '../../src/game/multiplayer/squadSimulation.js';
import {SquadWriter,SquadReader} from '../../src/game/multiplayer/squadWire.js';
import {syncSquadWarnings,squadInbound,inboundPosition} from '../../src/game/multiplayer/squadWarnings.js';
import {SquadFlight} from '../../src/game/multiplayer/squadFlight.js';
import {capitalWarning} from '../../src/game/combatFeedback.js';

function cockpit(id,foe) {
    const ship={hostile:true},notices=[],sounds=[];
    const flight={me:{id},shipsById:new Map([[foe.id,ship]]),audioFlight:{},session:{
        ui:{flashBreakCue:()=>sounds.push('BREAK')},audio:{playCockpit:name=>sounds.push(name)},
        warnPlayerLock:(msg,first)=>{if(first)notices.push(msg);},
    }};
    const writer=new SquadWriter(),reader=new SquadReader();
    return {ship,notices,sounds,flight,show(snapshot){
        if(id!=='host'){
            const {reliable,motion}=writer.encode({...snapshot,viewerId:id});
            if(reliable)assert.ok(reader.receive(JSON.parse(JSON.stringify(reliable))));
            snapshot=reader.decode(motion);
        }
        Object.assign(ship,snapshot.actors.find(a=>a.id===foe.id));
        syncSquadWarnings(flight,snapshot);
    }};
}

for(const variant of ['siege','barge'])test(variant+' can target the guest without warning the host',t=>{
    const lang=getLanguage();t.after(()=>setLanguage(lang));
    const {s,ship,opponent,at,step,place}=squad();
    const foe=opponent(at(0,0,500),{spec:{capital:true,hullId:variant},still:false,targetId:ship.id});
    place(s.save.player,at(-4000,0,0));
    const guest=cockpit('p1',foe),host=cockpit('host',foe);
    function show(n){
        step({},n);
        const snapshot=squadSnapshot(s);
        setLanguage('en');host.show(snapshot);
        setLanguage('de');guest.show(snapshot);
        assert.equal(host.ship.lockProgress,0);
        assert.deepEqual(host.notices,[]);
        assert.deepEqual(host.sounds,[]);
    }
    show(3);
    assert.equal(guest.ship.lockProgress,.5);
    if(variant==='siege'){
        assert.deepEqual(guest.notices,['LANZE ERFASST']);
        show(90);show(3);
        assert.equal(guest.ship.lockProgress,1);
        assert.deepEqual(guest.sounds,['BREAK','lance-freeze']);
        assert.match(capitalWarning(guest.ship),/1,5 s$/);
        const before=ship.shield;
        show(90);
        assert.equal(before-ship.shield,150);
        assert.equal(guest.ship.lockProgress,0);
    }else{
        assert.equal(guest.flight.audioFlight.lockSound,'off');
        show(360);
        assert.equal(guest.ship.lockProgress,1);
        assert.equal(guest.flight.audioFlight.lockSound,'locked');
        assert.deepEqual(guest.notices,['BARRAGE ERFASST','BARRAGE STARTET']);
        show(24);
        assert.equal(guest.flight.audioFlight.lockSound,'off');
        assert.equal(guest.notices.length,2);
        show(162);
        assert.ok(s.projectiles.some(p=>p.launcherId==='flak'&&p.targetId===ship.id));
    }
});

test('a torpedo lock follows its actual victim and clears on a stale track',()=>{
    const {s,ship,opponent,at}=squad();
    const foe=opponent(at(0,0,500),{targetId:ship.id,capitalTorpedoWarning:true});
    Object.assign(foe.combatFit,{lockTarget:'player',lockCheckedAt:s.save.world.time,lock:1});
    const guest=cockpit('p1',foe),host=cockpit('host',foe);
    const frame=squadSnapshot(s);
    guest.show(frame);host.show(frame);
    assert.equal(guest.ship.lockProgress,0);
    assert.equal(host.ship.lockProgress,1);
    assert.equal(host.ship.capitalTorpedoWarning,true);
    s.save.world.time+=1/60;
    host.show(squadSnapshot(s));
    assert.equal(host.ship.lockProgress,0);
    assert.equal(host.ship.capitalTorpedoWarning,false);
});

test('an English mission sends objective labels and timer parameters to a German cockpit',t=>{
    const lang=getLanguage();t.after(()=>setLanguage(lang));
    const {s,at,opponent}=squad();
    const target=opponent(at(0,0,0),{name:'Ada',arenaJumpPoint:at(300,0,0),arenaCruise:10,engineThrust:1});
    Object.assign(s.runBattle,{group:1,groups:[{}],target,thresholds:[30]});
    const wave={objective:{kind:'defend',label:'DEFEND NJORD'},hint:'Jump'};
    setLanguage('en');
    s.squad.events.length=0;
    tickBattle(s,wave,1);
    const events=JSON.parse(JSON.stringify([...s.squad.events,{type:'objective',countdown:0,strip:s.ui.strip}]));
    const out={},ui={setObjectiveStrip:strip=>out.strip=strip,showObjectiveBanner:banner=>out.banner=banner,
        pushEvent:body=>out.notice=body,setRunInbound(){}};
    const viewer={session:{ui},countdown:0,controller:{state:{players:[{id:'host'},{id:'p1'}]}}};
    setLanguage('de');
    SquadFlight.prototype.presentEvents.call(viewer,events);
    assert.equal(out.strip.status,'Sprung 0:30');
    assert.equal(out.strip.name,'Ada');
    assert.notEqual(out.banner.kicker,'Escort');
    assert.match(out.notice,/30/);
    setLanguage('en');
    SquadFlight.prototype.presentEvents.call(viewer,events);
    assert.equal(out.strip.status,'Jump 0:30');
    assert.equal(out.banner.kicker,'Escort');
});

test('guest radar, lead and rack track the guest mark while the host flies a different course',()=>{
    const fit={launchers:['seeker-launcher']};
    const {s,ship,opponent,at,step}=squad({guests:[fit]});
    const foe=opponent(at(0,0,-300));
    foe.velocity[0]=18;
    const ally=opponent(at(60,0,-80),{role:'escort',arenaRunEnemy:false,arenaAlly:true,hostile:false});
    step({targetId:foe.id},24);
    s.save.player.currentTargetId=ally.id;
    const client=squad({host:fit}).s;
    const players=[{id:'p1',team:'blue'},{id:'host',team:'blue'}];
    const flight=new SquadFlight({localId:'p1',state:{players,wave:0},localPilot:()=>players[0]});
    client.arena.multiplayer=flight;
    const listener=window.addEventListener;
    try{window.addEventListener=()=>{};flight.attach(client);}finally{window.addEventListener=listener;}
    const writer=new SquadWriter(),reader=new SquadReader();
    // The test session skips the approach. Its first combat snapshot must
    // also be past the flight client's scripted arrival.
    const arrivalTicks=Math.round(ARENA_COUNTDOWN_SECONDS/MATCH_STEP);
    const {reliable,motion}=writer.encode({...squadSnapshot(s),tick:arrivalTicks+s.tick,viewerId:'p1'});
    assert.ok(reader.receive(JSON.parse(JSON.stringify(reliable))));
    flight.updateSnapshot(reader.decode(motion),1000);
    const p=client.save.player;
    assert.equal(p.currentTargetId,foe.id);
    assert.notEqual(s.save.player.currentTargetId,foe.id);
    assert.ok(ship.rackProgress>0&&Math.abs(ship.rackProgress-client.rackProgress)<1/255);
    const contacts=client.radarContacts();
    assert.ok(contacts.some(c=>c.type==='friendly'&&c.x>0),ally.name);
    assert.ok(contacts.some(c=>c.type==='hostile'&&c.selected));
    const {position,rotation}=flight.shipsById.get(foe.id);
    Object.assign(client.renderer,{
        camera:{position:new Vector3().fromArray(p.position)},
        viewportWidth:800,viewportHeight:500,
        shipMeshes:new Map([[foe.id,{visible:true,position:new Vector3().fromArray(position),quaternion:new Quaternion().fromArray(rotation)}]]),
        projectToScreen:(v,out)=>Object.assign(out,{visible:true,x:400+v.x-p.position[0],y:250}),
    });
    client.ui.cockpitPointVisible=()=>true;
    const lead=client.leadSolution();
    assert.ok(lead?.x>client.leadTargetScreen.x);
});

test('inbound markers follow an active carrier socket, hunters and allied relief',()=>{
    const battle={target:{id:'carrier'},wingWarning:{announced:true,at:15,bay:{mount:{localPosition:[1,0,2]}}},
        fleet:{friends:{warning:{at:16,position:[2,3,4]}}}};
    const carrier={position:[10,0,0],rotation:[0,1,0,0]};
    const ships=new Map([['carrier',carrier]]);
    const marker=squadInbound(battle,12.5);
    assert.deepEqual(inboundPosition(marker,ships).toArray(),[9,0,-2]);
    carrier.position[1]=7;
    assert.deepEqual(inboundPosition(marker,ships).toArray(),[9,7,-2]);
    assert.equal(inboundPosition(marker,new Map()),undefined);
    battle.hunterWarning={announced:true,at:13,entry:{position:[9,8,7]}};
    assert.deepEqual(squadInbound(battle,12.5),{position:[9,8,7],seconds:1});
    battle.hunterWarning=battle.wingWarning=null;
    assert.deepEqual(squadInbound(battle,12.5),{position:[2,3,4],seconds:4});
    assert.equal(squadInbound(battle,16),undefined);
});

test('a drifting cockpit shows the rescuer instead of a closer escort, and only the rescuer gets link progress',()=>{
    const down={id:'p1',name:'Skye',position:[0,0,0],poweredDown:true,recoverable:true,rescuer:'p2',rescue:.6};
    const escort={id:'host',name:'Nash',position:[20,0,0]};
    const helper={id:'p2',name:'River',position:[110,0,0]};
    const players=[escort,down,helper];
    function cockpitFor(me){
        const model={contacts:[]};
        SquadFlight.prototype.decorateHud.call({
            me,session:{save:{player:me}},wave:{site:'verge-lanes'},
            controller:{state:{wave:0,players}},signals:{decorateWing(){}},
            shipsById:new Map(players.filter(p=>p!==me).map(p=>[p.id,p]))
        },model);
        return model;
    }
    const waiting=cockpitFor(down);
    assert.equal(waiting.target.name,helper.name);
    assert.equal(waiting.target.distance,110);
    assert.equal(waiting.rescueLink,.6);
    assert.equal(cockpitFor(helper).rescueLink,.6);
    const free=cockpitFor(escort);
    assert.equal(free.rescueLink,undefined);
    assert.match(free.ownMonitorStatus,/1\/25/);
});
