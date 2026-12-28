import test from 'node:test';
import assert from 'node:assert/strict';
import {squad} from '../helpers/squad.mjs';
import {newWeather} from '../../src/game/locations/thunderheadWeather.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import {WEAPONS} from '../../src/game/weapons.js';
import {disruptionFactor} from '../../src/game/weaponDamage.js';
import {SWEEP_GRACE, SWEEP_WARNING, updateArenaSweep} from '../../src/game/arenaSweep.js';
import {SquadFlight} from '../../src/game/multiplayer/squadFlight.js';
import {sendSquadFrame} from '../../src/game/multiplayer/squadWire.js';
import {squadReport} from '../../src/game/multiplayer/squadFeedback.js';

function show(s,localId,events,language='de'){
    const lines=[], previous=getLanguage();
    const record=(...args)=>lines.push(args);
    const session=Object.create(s);
    Object.assign(session,{
        ui:{pushEvent:record},runRadio:record,setOwnMonitorStatus:record,
        audio:{play:record,playCockpit(){}},cockpitHullHit(){},kickCamera(){},
    });
    try {
        setLanguage(language);
        SquadFlight.prototype.presentEvents.call({session,controller:{localId,state:{players:s.squad.seats}}},JSON.parse(JSON.stringify(events)));
    } finally {setLanguage(previous);}
    return lines.map(line=>line[0]);
}

for(const id of ['host','p1']){
    test(id+' collision stays in the affected cockpit and translates on receipt',()=>{
        const {s,at,place,opponent}=squad();
        const x=id==='host'?-400:0;
        const foe=opponent(at(x,0,-18));
        place(s.squad.byId.get(id).ship,at(x,0,0),[0,0,0,1],[0,0,-150]);
        s.squad.events.length=0;
        for(let i=0;i<30;i++)s.step();
        const notices=s.squad.events.filter(e=>e.type==='notice');
        assert.ok(notices.some(e=>e.body.key==='Collision: {label}'));
        assert.ok(notices.every(e=>e.to===id));
        assert.ok(show(s,id,notices).includes('Kollision: '+foe.name));
        assert.deepEqual(show(s,id==='host'?'p1':'host',notices),[]);
    });

    test(id+' ion disruption survives combined hits and reaches the local monitor once',()=>{
        const {s,at,opponent}=squad();
        const foe=opponent(at(0,0,-180)), target=s.squad.byId.get(id).ship;
        const hit=weapon=>id==='host'?s.damagePlayer(2,'weapons fire',true,weapon,undefined,undefined,foe.id):
            s.damageShip(target,2,foe.id,undefined,weapon,undefined,true);
        const hits=()=>{
            squadReport(s,false);
            return s.squad.events.splice(0).filter(e=>e[0]==='hit');
        };
        hit(WEAPONS.ion);
        assert.equal(disruptionFactor(target,s.save.world.time),1);
        const shieldHits=hits();
        assert.equal(shieldHits.length,1);
        assert.equal(shieldHits[0][7]&8,0);
        target.shield=0;
        hit(WEAPONS.pulse);
        hit(WEAPONS.ion);
        hit(WEAPONS.pulse);
        assert.equal(disruptionFactor(target,s.save.world.time),2);
        const burst=hits();
        assert.equal(burst.length,1);
        assert.deepEqual(show(s,id,burst),['WAFFEN GESTÖRT']);
        hit(WEAPONS.ion);
        assert.deepEqual(show(s,id,hits()),[]);
    });
}

test('guest sweep gives only its hunters a snapshot and only its pilot a warning',()=>{
    const {s,at,opponent,ship,place}=squad();
    const hunter=opponent(at(0,0,-3000),{targetId:ship.id,still:false});
    const visible=opponent(at(-400,0,-150),{targetId:'player'});
    s.squad.events.length=0;
    updateArenaSweep(s,SWEEP_GRACE-SWEEP_WARNING);
    assert.equal(hunter.search,undefined);
    updateArenaSweep(s,SWEEP_WARNING);
    assert.equal(visible.search,undefined);
    const anchor=[...ship.position];
    place(ship,at(200,0,0));
    assert.equal(s.updateSearchAI(hunter,1/60),true);
    assert.deepEqual(hunter.destination,anchor);
    const cues=s.squad.events.filter(e=>['range','notice'].includes(e.type));
    assert.deepEqual(cues.map(e=>e.to),['p1','p1']);
    assert.deepEqual(show(s,'host',cues),[]);
    assert.deepEqual(show(s,'p1',cues,'en'),['Range control sweep in 3 seconds.','Range sweep: your position is out.','scan']);
    assert.ok(show(s,'p1',cues).includes('Sensorschwenk: deine Position ist bekannt.'));
    place(ship,at(0,0,-2900));
    assert.equal(s.updateSearchAI(hunter,1/60),false);
    assert.equal(hunter.search,undefined);
});

test('each guest receives only its own rack notice alongside shared notices on wake and steady frames',()=>{
    const {s,pilot}=squad({guests:[{},{}]});
    const wave=s.squad.events.find(e=>e.title?.key==='WAVE {wave}/{total}');
    assert.match(show(s,'p2',[wave],'en')[0],/^Wave 1 of 25/);
    assert.match(show(s,'host',[wave])[0],/^Welle 1 von 25/);
    s.squad.events.length=0;
    pilot.flight.cycleLauncher();
    s.cycleLauncher();
    const shared={type:'notice',body:{key:'Collision'}};
    s.squad.events.push(shared);
    for(const reset of [true,false])for(const id of ['p1','p2']){
        const events=[];
        sendSquadFrame({send:(_,msg)=>events.push(...(msg.events??msg.e??[]))},{},1,1,{id},s.squad.events,reset);
        assert.deepEqual(show(s,id,events),id==='p1'?['KEIN RAKETENMAGAZIN EINGEBAUT','Kollision']:['Kollision']);
        assert.ok(events.every(e=>e.to==null||e.to===id));
    }
});

test('storm blackout preserves the hunt without feeding the guest position to a blind gunner',()=>{
    const {s,at,opponent,ship}=squad();
    ship.holdFire=false; // Take the pilot out of deployment.
    s.activeInstanceId='thunderhead-deck';
    s.deckWeather=newWeather();
    const hunter=opponent(at(0,0,-250),{targetId:ship.id});
    s.deckWeather.blackouts.set(hunter,s.save.world.time+5);
    assert.equal(s.resolveShipTarget(hunter),undefined);
    assert.equal(hunter.targetId,ship.id);
    updateArenaSweep(s,4);
    assert.deepEqual(hunter.search.anchor,ship.position);
    assert.equal(hunter.search.squadTargetId,ship.id);
    s.deckWeather.blackouts.delete(hunter);
    assert.ok(s.resolveShipTarget(hunter));
});
