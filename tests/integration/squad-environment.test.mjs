import {test} from 'node:test';
import assert from 'node:assert/strict';
import {squadSave} from '../helpers/squad.mjs';
import {RUN_WAVES} from '../../src/game/arenaRun.js';
import {LOCATIONS} from '../../src/game/data.js';
import {advanceAsteroids} from '../../src/game/fieldMotion.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {radarOffline} from '../../src/game/locations/thunderheadWeather.js';
import {center,sheets} from '../../src/game/locations/veil.js';
import {SquadSession} from '../../src/game/multiplayer/squadSession.js';
import {squadSnapshot} from '../../src/game/multiplayer/squadSimulation.js';
import {SquadWriter,SquadReader} from '../../src/game/multiplayer/squadWire.js';
import {SquadFlight} from '../../src/game/multiplayer/squadFlight.js';

function open(level){
    const roster=['host','p1'].map((id,index)=>{
        const save=squadSave();
        save.arenaRun.wave=level-1;
        save.arenaRun.decisions=Object.fromEntries(RUN_WAVES.map((_,i)=>[i,true]));
        return {id,index,name:id,paint:0,save};
    });
    return new SquadSession({roster,seed:718});
}
const drift=s=>(s.regionalFields.get(s.activeInstanceId)??(s.activeInstanceId==='shardbelt'?s.asteroids:s.graveyard)).filter(n=>n.moving);

function wave(level){
    const s=open(level),client=open(level),id=s.activeInstanceId;
    const players=['host','p1'].map(id=>({id,team:'blue'}));
    const flight=new SquadFlight({localId:'p1',state:{players,wave:level-1},localPilot:()=>players[1]});
    const sounds=[],effects={blasts:[],flak:[]};
    client.arena.multiplayer=flight;
    const listener=window.addEventListener;
    try{window.addEventListener=()=>{};flight.attach(client);}finally{window.addEventListener=listener;}
    Object.assign(client.renderer,{
        updateWorld:SpaceRenderer.prototype.updateWorld,skyTime:0,activeInstanceId:id,
        asteroids:client.asteroids,graveyard:client.graveyard,paleDrifters:{entries:drift(client)},
        instanceRoots:new Map([[id,{visible:true}]]),
        crucibleView:{update:t=>effects.drill=t},
        locationMeshes:new Map([[id,{userData:{poseDock:t=>effects.dock=t}}]]),
        thunderhead:{setWeather:w=>effects.weather=w},
        minefieldArt:{setMine(){},advance:t=>effects.mines=t,blast:(...args)=>effects.blasts.push(args)},
        spawnFlakBurst:p=>effects.flak.push(p)
    });
    client.playWorldSound=client.audio.play=name=>sounds.push(name);
    let writer=new SquadWriter(),reader=new SquadReader();
    const guest=s.squad.seats[1].ship;
    function step(n,place){
        for(let i=0;i<n;i++){
            if(!s.save.arenaRun.countdown)place?.(guest);
            s.step();
        }
    }
    function show(wake=false){
        if(wake){
            flight.resumeMotion();
            writer=new SquadWriter();reader=new SquadReader();
        }
        const {reliable,motion}=writer.encode({...squadSnapshot(s),viewerId:'p1'});
        if(reliable)assert.ok(reader.receive(JSON.parse(JSON.stringify(reliable))));
        flight.updateSnapshot(reader.decode(motion),s.tick*1000/60);
        const events=s.squad.events.splice(0).filter(e=>e.type==='field-sound'||e.type==='flak');
        if(!wake)flight.presentEvents(events);
        assert.equal(client.save.world.time,s.save.world.time);
        return reliable;
    }
    return {s,client,step,show,sounds,effects,flight,guest};
}

for(const level of [3,7,8])test('wave '+level+' moves collision and rendered fields together across countdown and sleep',()=>{
    const {s,client,step,show}=wave(level);
    const solid=drift(s),drawn=drift(client);
    assert.ok(solid.length);
    if(level===7){
        // Force a wrap between two poses, including the overshoot.
        const {position,radius}=LOCATIONS.shardbelt;
        for(const [rock] of [solid,drawn]){
            rock.position.splice(0,3,position[0]+radius+54.99,position[1],position[2]);
            rock.velocity[0]=1;
        }
    }
    const before=[...solid[0].position];
    step(180);show();
    assert.deepEqual(drawn[0].position,before);
    step(3);show();
    assert.notDeepEqual(solid[0].position,before);
    step(210);show(true);
    for(const [i,node] of solid.entries()){
        for(const key of ['position','rotation'])for(let k=0;k<3;k++)
            assert.ok(Math.abs(node[key][k]-drawn[i][key][k])<1e-8);
    }
});

test('a late join processes ten minutes of belt motion exactly, including repeated wraps',()=>{
    const {position:[x,y,z],radius}=LOCATIONS.shardbelt;
    const stones=Array.from({length:6},(_,i)=>({
        position:[x+radius+54,y,z],velocity:[i+10,-2*i,50-i],rotation:[i,0,2*i],rotationSpeed:[.1,-.38,.26],
    }));
    const caughtUp=structuredClone(stones);
    for(let i=0;i<36000;i++)advanceAsteroids(stones,1/60);
    advanceAsteroids(caughtUp,1/60,36000);
    assert.deepEqual(caughtUp,stones);
});

test('Crucible warns once and restores the actual cutting face without applying damage locally',()=>{
    const {s,client,step,show,sounds,effects}=wave(12);
    step(183);show();
    assert.deepEqual(sounds.filter(n=>n==='mineKlaxon'),['mineKlaxon']);
    step(187);show(true);
    assert.equal(effects.drill,s.crucible.time);
    assert.deepEqual(client.crucible.beams[0].box,s.crucible.beams[0].box);
    assert.equal(client.crucible.hits,0);
});

test('Twinlift poses both bridges, their collision boxes and the local crane warning',()=>{
    const {s,client,step,show,sounds,effects}=wave(16);
    step(183);show();
    assert.ok(sounds.includes('yard-crane'));
    step(420);show(true);
    assert.equal(effects.dock,s.drydock.time);
    for(let i=0;i<2;i++)assert.equal(client.drydock.moving[i][0].z,s.drydock.moving[i][0].z);
});

const hold=(ship,p)=>{for(let i=0;i<3;i++){ship.position[i]=p[i];ship.velocity[i]=0;}};
test('Thunderhead tracks the guest, flashes at the fixed point and restores only that radar blackout',()=>{
    const {s,client,step,show,sounds,effects,guest}=wave(18);
    step(183);
    const origin=LOCATIONS['thunderhead-deck'].position;
    const point=s.deckWeather.cells[0].centre.slice(0,3).map((x,i)=>origin[i]+x);
    // A distant lead must not unload the guest’s active storm.
    const place=g=>{
        hold(g,point);
        hold(s.save.player,[origin[0],origin[1]+60000,origin[2]]);
        // The worker chooses a random hull inside the storm. Leave one.
        for(const actor of s.ships)if(actor!==g)hold(actor,[origin[0],origin[1]-900,origin[2]]);
    };
    step(124,place);show();
    assert.equal(s.deckWeather.cells[0].target,guest);
    assert.equal(effects.weather.cells[0].target,client.save.player);
    assert.ok(sounds.includes('deck-crackle'));
    step(120,place);show();
    assert.ok(sounds.includes('deck-thunder'));
    assert.equal(effects.weather.cells[0].flashUntil,s.deckWeather.cells[0].flashUntil);
    assert.deepEqual(effects.weather.cells[0].spot,s.deckWeather.cells[0].spot);
    step(3,place);show(true);
    assert.equal(radarOffline(s,s.save.player),false);
    assert.equal(radarOffline(client,client.save.player),true);
    assert.deepEqual(client.radarContacts(),[]);
    step(160,place);show();
    assert.equal(radarOffline(client,client.save.player),false);
});

test('Veil charges locally between updates and a missed discharge restores its exact endpoints',()=>{
    const {s,client,step,show,sounds}=wave(19);
    const point=center.map((x,i)=>x+sheets[0].points[1][i]);
    const place=g=>hold(g,point);
    step(195,place);show();
    step(3,place);
    const patch=show();
    assert.ok(!JSON.stringify(patch??{}).includes('"veil"'));
    assert.ok(Math.abs(client.veilSheets[0].charge-s.veilSheets[0].charge)<1e-8);
    for(let i=0;i<260&&!s.veilSheets[0].warningUntil;i++)step(1,place);
    show();
    assert.ok(sounds.includes('veil-charge'));
    assert.equal(client.veilSheets[0].warningUntil,s.veilSheets[0].warningUntil);
    step(123,place);show(true);
    assert.ok(client.veilSheets[0].linked);
    for(const key of ['source','hit','flashUntil'])assert.deepEqual(client.veilSheets[0][key],s.veilSheets[0][key]);
    assert.ok(!sounds.includes('veil-discharge'));
});

test('Wardline restores active fuses, drifting contacts and spent mines without replaying bursts',()=>{
    const {s,client,step,show,sounds,effects}=wave(23);
    const m=s.minefield.mines[0],place=g=>hold(g,[m.x+60,m.y,m.z]);
    step(195,place);show();
    assert.ok(sounds.includes('ward-mine-alert'));
    assert.ok(m.deadline);
    assert.equal(client.minefield.mines[0].deadline,m.deadline);
    step(104,place);show();
    assert.ok(sounds.includes('ward-mine-burst'));
    assert.ok(!sounds.includes('flak-burst'));
    assert.equal(effects.flak.length,effects.blasts.length);
    const count=effects.blasts.length;
    step(90,place);show(true);
    assert.equal(effects.blasts.length,count);
    assert.equal(effects.mines,s.save.world.time);
    for(const mine of s.minefield.mines){
        const copy=client.minefield.mines[mine.index];
        assert.equal(copy.spent,mine.spent);
        if(!mine.spent)assert.deepEqual(copy.position,mine.position);
    }
});
