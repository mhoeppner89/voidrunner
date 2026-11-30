import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Quaternion,Vector3} from 'three';
import {session} from '../helpers/session.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {DECK,clouds,lifts,entry,contacts,canyonRoutes,cellPosition,setCurtain,cells,strikeRadius} from '../../src/game/locations/thunderheadLayout.js';
import {stepWeather,stormHeading,batteryHeading,deckDensity,radarOffline,newWeather,sensorFactor,hiddenByCloud} from '../../src/game/locations/thunderheadWeather.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {corridorClear} from '../../src/game/fieldRoadmap.js';
import {regenerateCombatResources,registerCombatShieldHit} from '../../src/game/combatResources.js';
import {observeNpcTargetMotion} from '../../src/game/npcGunnery.js';
import {tryFieldAmbush} from '../../src/game/combatTactics.js';
import {updateShipAI} from '../../src/game/shipAI.js';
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
    assert.equal(s.deckWeather.lockBreaks,clouds.length);
});
test('a moving cell warns at a fixed point two seconds before impact; moving ships escape',()=>{
    const s=fixture(),a=s.save.player,b=s.ships[0],sounds=[],cell=s.deckWeather.cells[0];
    const start=[...cell.centre];
    // Isolate this cell. Both sides loiter and a third ship flies out after the warning.
    for(const other of s.deckWeather.cells.slice(1))other.next=Infinity;
    a.position=world(...start.slice(0,3));b.position=[...a.position];
    const moving=actor([...a.position]);s.ships.push(moving);
    s.playWorldSound=(id,volume,...p)=>sounds.push({id,time:s.save.world.time,p});
    for(let i=0;i<415;i++){
        s.save.world.time=i/60;stepWeather(s,1/60);
        if(sounds.length===1)moving.position[0]+=2;
        if(i===247){assert.ok(radarOffline(s,a)&&radarOffline(s,b));assert.equal(a.shield,45);assert.equal(b.shield,45);}
    }
    assert.equal(sounds.length,2);assert.ok(Math.abs(sounds[1].time-sounds[0].time-2)<.02);
    assert.deepEqual(sounds.map(event=>event.id),['deck-crackle','deck-thunder']);
    assert.deepEqual(sounds[0].p,sounds[1].p);
    assert.deepEqual([s.deckWeather.playerHits,s.deckWeather.npcHits,moving.shield],[1,1,100]);
    assert.ok(!radarOffline(s,a)&&!radarOffline(s,b));assert.equal(a.hull,80);
    assert.notDeepEqual(cell.centre,start);
    assert.deepEqual(cell.centre.slice(0,3),cellPosition(cells[0],s.deckWeather.elapsed,[0,0,0]));
});
test('overlapping lightning cells give each struck hull fifteen seconds to recover',()=>{
    const s=fixture(),w=s.deckWeather,first=w.cells[0],second=w.cells[1];
    const p=s.save.player;
    p.position=world(...first.spot);
    for(const cell of w.cells)cell.next=Infinity;
    first.due=second.due=1;
    stepWeather(s,1);
    assert.equal(w.playerHits,1);
    second.due=15;
    stepWeather(s,14);
    assert.equal(w.playerHits,1);
    second.due=16;
    stepWeather(s,1);
    assert.equal(w.playerHits,2);
});
test('drafts lift a crossing hull and a warned ace starts its evasive turn before a novice',()=>{
    const s=fixture(),a=s.save.player,b=s.ships[0],heading=new Vector3(0,0,-1);
    a.position=world(...lifts[0]);b.position=[...a.position];stepWeather(s,.1);
    assert.ok(a.velocity[1]>4&&b.velocity[1]>4);
    const cell=s.deckWeather.cells[0];cell.spot=[10,70,-340];cell.due=2;
    b.position=world(10+strikeRadius*.7,70,-340);
    const position=new Vector3(...b.position);
    s.deckWeather.elapsed=.45;
    b.pilot={tier:'novice'};assert.equal(stormHeading(s,b,position,heading,true),false);
    b.pilot.tier='ace';assert.ok(stormHeading(s,b,position,heading,true));assert.ok(heading.x>.8);
    b.pilot.tier='novice';s.deckWeather.elapsed=1.8;assert.ok(stormHeading(s,b,position,heading,true));
});
test('cloud cover hides guns and radar beyond 300, and a visible target can be reacquired',()=>{
    const s=session(),p=s.save.player;s.activeInstanceId=DECK;s.deckWeather=newWeather();
    s.tmpRadarPlayer=new Vector3();s.tmpRadarPos=new Vector3();s.playerExposureRange=()=>2000;
    p.position=world(...entry);const battery=world(...contacts[0]),bank=world(245,70,275);
    const ship=s.spawnShip('pirate',battery);ship.targetId='player';ship.playerAwareness=1;
    assert.ok(!hiddenByCloud(p.position,battery) && s.canTargetShip(ship));
    s.updateSensorAwareness(ship,1/60);
    ship.position=bank;s.save.world.time+=.11;
    assert.ok(!s.lineBlocked(new Vector3(...p.position),new Vector3(...bank)) && hiddenByCloud(p.position,bank));
    assert.ok(!s.canSee(bank,p.position,false) && !s.canTargetShip(ship));
    s.updateSensorAwareness(ship,1/60);
    assert.ok(!s.shipTracksPlayer(ship));
    const last=[...ship.lastResolvedPlayer];
    p.position[0]+=5;s.updateSensorAwareness(ship,1/60);assert.deepEqual(ship.lastResolvedPlayer,last);
    p.currentTargetId=ship.id;s.clearTarget=()=>{p.currentTargetId=undefined;};s.setMonitorStatus=()=>{};
    s.maintainTargetLock();assert.equal(s.lostTargetId,ship.id);
    // A concealed mortar target cannot consume a round or start a cooldown.
    ship.combatFit.guns=['mortar'];ship.combatWeaponIndex=0;
    s.fireNpcGun(ship,new Vector3(0,0,1));assert.equal(s.projectiles.length,0);
    ship.position=battery;s.save.world.time+=.2;
    assert.ok(s.canTargetShip(ship));s.applyTarget=target=>{p.currentTargetId=target.id;};
    s.maintainTargetLock();assert.equal(p.currentTargetId,ship.id);
    p.position=[bank[0],bank[1],bank[2]+295];
    assert.ok(s.canSee(bank,p.position,false) && !hiddenByCloud(bank,p.position));
});
test('both canyon routes clear a ship, provide shadow and pass through a lift; the direct lane stays exposed',()=>{
    const s=fieldWorld(175);s.stageArenaSite(DECK);
    const v=p=>new Vector3(...world(...p)),battery=v(contacts[0]),start=v(entry);
    assert.ok(corridorClear(s,start,battery) && !hiddenByCloud(start,battery));
    for(const [i,route] of canyonRoutes.entries()){
        const points=route.map(v);
        assert.ok(points.some(p=>hiddenByCloud(p,battery)));
        assert.ok(route.some(([x,,z])=>Math.hypot(x-lifts[i][0],z-lifts[i][2])<lifts[i][3]));
        let length=0;
        for(let j=1;j<points.length;j++){
            assert.ok(corridorClear(s,points[j-1],points[j]));
            length+=points[j-1].distanceTo(points[j]);
        }
        assert.ok(length>start.distanceTo(battery));
    }
});
test('a drifting rain curtain can hide and then reveal stationary contacts',()=>{
    const weather=newWeather(),a=world(...entry),b=world(-270,120,480);
    assert.ok(!hiddenByCloud(a,b) && hiddenByCloud(a,b,weather));
    for(let i=0;i<cells.length;i++)setCurtain(cells[i],67,weather.cells[i].centre);
    assert.ok(!hiddenByCloud(a,b,weather));
});
test('a damaged fighter enters permeable cloud, holds in shadow and recharges its shield',()=>{
    const s=session(),events=[];
    s.activeInstanceId=DECK;s.deckWeather=newWeather();s.save.player.position=world(...entry);
    s.playerExposureRange=()=>2000;s.announceSearchStart=()=>{};s.setMonitorStatus=()=>{};
    s.tmpCollide=new Vector3();s.tmpEuler=new Euler();s.tmpRadarPlayer=new Vector3();s.tmpRadarPos=new Vector3();
    const ship=s.spawnShip('pirate',world(150,90,305),undefined,undefined,{tier:'veteran',temperament:'steady'},{hullId:'talon'});
    Object.assign(ship,{targetId:'player',hostile:true,playerAwareness:1,velocity:[25,0,0],shield:0,shieldDelay:3});
    ship.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(1,0,0)).toArray();
    ship.combatFit.turrets=[];ship.combatFit.missiles=0;registerCombatShieldHit(ship);s.npcFlightStats(ship);
    s.onFieldTactic=(_,kind)=>events.push(kind);
    let shadowTicks=0,recharged=0;
    for(let i=0;i<900;i++){
        s.save.world.time=i/60;ship.shieldDelay-=1/60;ship.fireCooldown-=1/60;
        regenerateCombatResources(ship,ship.combatFit.resources,1/60,ship.shieldDelay);
        updateShipAI(s,ship,1/60);
        if(ship.fieldTactic?.kind==='cover'&&hiddenByCloud(ship.position,s.save.player.position,s.deckWeather)){
            shadowTicks++;recharged=Math.max(recharged,ship.shield);
        }
    }
    assert.ok(events.includes('cover')&&events.includes('covered'));
    assert.ok(shadowTicks>=60&&recharged>0);
    assert.ok(!s.lineBlocked(new Vector3(...ship.position),new Vector3(...s.save.player.position)));
});

test('a cloud ambusher holds a last sighting and fires when a passing ship comes into visual range',()=>{
    const s=session(),events=[],p=s.save.player;
    s.activeInstanceId=DECK;s.deckWeather=newWeather();s.playerExposureRange=()=>2000;
    s.tmpCollide=new Vector3();s.tmpEuler=new Euler();s.tmpRadarPlayer=new Vector3();s.tmpRadarPos=new Vector3();
    s.announceSearchStart=()=>{};s.tacticalBark=()=>{};
    p.position=world(245,70,650);p.velocity=[0,0,-60];
    const ship=s.spawnShip('pirate',world(245,70,275),undefined,undefined,{tier:'veteran',temperament:'steady'},{hullId:'talon'});
    Object.assign(ship,{targetId:'player',hostile:true,playerAwareness:1,velocity:[0,0,0],playerTrackOccluded:true,passPhase:0,fireRange:450});
    ship.rotation=[0,1,0,0];ship.combatFit.turrets=[];ship.combatFit.missiles=0;s.npcFlightStats(ship);
    observeNpcTargetMotion(ship,new Vector3(...p.velocity),0,true);
    s.beginSearch(ship,p.position,'hostile');
    s.onFieldTactic=(_,kind)=>events.push({kind,shots:s.projectileCounter});
    tryFieldAmbush(s,ship,0);
    let hiddenTicks=0;
    for(let i=0;i<420;i++){
        s.save.world.time=i/60;p.position[2]-=1;ship.fireCooldown-=1/60;
        updateShipAI(s,ship,1/60);
        if(ship.fieldTactic?.holdUntil && !s.shipTracksPlayer(ship))hiddenTicks++;
    }
    assert.ok(hiddenTicks>=30);assert.equal(events[0]?.kind,'ambush');
    assert.ok(events.some(e=>e.kind==='spring'&&e.shots>0));
});

test('an overextended battery returns to its firing station while cover orders retain priority',()=>{
    const ship={batteryStation:[0,0,0]},out=new Vector3(),at=new Vector3(850,0,0);
    assert.ok(batteryHeading(ship,at,out)&&out.x<-.999);
    assert.ok(batteryHeading(ship,at.set(490,15,0),out));
    assert.equal(batteryHeading(ship,at.set(260,0,0),out),false);
    ship.fieldTactic={kind:'cover'};
    assert.equal(batteryHeading(ship,at.set(900,0,0),out),false);
});

test('a live guided round loses guidance when its target crosses the dense boundary',()=>{
    const s=session(),p=s.save.player;
    s.activeInstanceId=DECK;s.deckWeather=newWeather();
    const [x,y,z,rx]=clouds[3];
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
