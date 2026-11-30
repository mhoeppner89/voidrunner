import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {session} from '../helpers/session.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {DECK,clouds,strikes,lifts} from '../../src/game/locations/thunderheadLayout.js';
import {stepWeather,stormHeading,deckDensity,radarOffline,newWeather,sensorFactor} from '../../src/game/locations/thunderheadWeather.js';
import {fieldRackProgress} from '../../src/game/picketField.js';

const world=(x,y,z)=>LOCATIONS[DECK].position.map((n,i)=>n+[x,y,z][i]);
const actor=position=>({position,shield:100,hull:80,velocity:[0,0,0]});
function fixture(){
    const player=actor(world(0,100,900)),ship=actor(world(30,100,800));
    return {activeInstanceId:DECK,save:{player,world:{time:0}},ships:[ship],renderer:{},deckWeather:newWeather()};
}
test('entering each cloud breaks an acquired rack lock on its permeable shoulder',()=>{
    const s=fixture(),a=s.save.player,b=s.ships[0],rack={lockTime:2,lockRange:1000};
    for(const c of clouds){
        b.position=world(c[0]+c[3]*.63,c[1],c[2]);
        assert.ok(deckDensity(b.position)>.48);
        assert.equal(fieldRackProgress(s,a,b,{},1,rack,null,550,1,0,1/60,1),0);
        assert.equal(sensorFactor(a.position,b.position),sensorFactor(b.position,a.position));
        assert.ok(sensorFactor(a.position,b.position)<.6);
    }
    assert.equal(s.deckWeather.lockBreaks,8);
});
test('strike warns two seconds ahead, strips shields once and both radars recover',()=>{
    const s=fixture(),a=s.save.player,b=s.ships[0],sounds=[];
    a.position=world(...strikes[0]);b.position=[...a.position];s.playWorldSound=id=>sounds.push([id,s.save.world.time]);
    for(let i=0;i<541;i++){s.save.world.time=i/60;stepWeather(s,1/60);
        if(i===365){assert.ok(radarOffline(s,a)&&radarOffline(s,b));assert.equal(a.shield,45);assert.equal(b.shield,45);}
    }
    assert.equal(sounds.length,2);assert.ok(Math.abs(sounds[1][1]-sounds[0][1]-2)<.02);
    assert.deepEqual([s.deckWeather.playerHits,s.deckWeather.npcHits],[1,1]);
    assert.ok(!radarOffline(s,a)&&!radarOffline(s,b));assert.equal(a.hull,80);
});
test('draft applies vertical acceleration and a combat pilot turns out of a warned cell',()=>{
    const s=fixture(),a=s.save.player,b=s.ships[0],heading=new Vector3(0,0,-1);
    a.position=world(...lifts[0]);b.position=[...a.position];stepWeather(s,.1);
    assert.ok(a.velocity[1]>4&&b.velocity[1]>4);
    s.deckWeather.warned=true;b.position=world(strikes[0][0]+60,strikes[0][1],strikes[0][2]);
    assert.ok(stormHeading(s,b,new Vector3(...b.position),heading));assert.ok(heading.x>.8);
    b.position=world(-50,90,600);s.deckWeather.warned=false;b.missileBreakUntil=3;
    assert.ok(stormHeading(s,b,new Vector3(...b.position),heading));assert.ok(heading.x<-.5);
});

test('a live guided round loses guidance when its target crosses the dense boundary',()=>{
    const s=session(),p=s.save.player;
    s.activeInstanceId=DECK;s.deckWeather=newWeather();
    const [x,y,z,rx]=clouds[0];
    const ship=s.spawnShip('pirate',world(x+rx*.88,y,z));
    p.position=world(x+rx+280,y,z);
    const slot=s.projStore.alloc();s.projStore.setPos(slot,...world(x+rx+210,y,z));
    s.projStore.setVel(slot,-180,0,0);
    const round={id:'cloud-round',kind:'missile',ownerId:'player',targetId:ship.id,slot,hull:1,life:8,damage:20,
        turnRate:1,cone:Math.PI};
    s.projectiles.push(round);s.updateProjectiles(1/60);
    assert.ok(!round.lostTrack);
    ship.position=world(x+rx*.63,y,z);s.updateProjectiles(1/60);
    assert.ok(round.lostTrack);assert.equal(s.deckWeather.guidanceBreaks,1);
    ship.position=world(x+rx,y,z);s.updateProjectiles(1/60);assert.ok(round.lostTrack);
});
