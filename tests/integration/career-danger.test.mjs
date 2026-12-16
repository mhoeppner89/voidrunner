import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fixture} from '../helpers/session.mjs';
import * as THREE from '../../vendor/three.module.min.js';
import {LOCATIONS,SHIPS,sectorEncounterChance} from '../../src/game/data.js';
import {SYSTEMS,getRoute,jumpPiracyRisk} from '../../src/game/galaxy.js';
import {careerRegion,careerRaidTier,careerEquipmentTier,careerGroupSize,careerCombatHull,careerPilotTier,portPoliceStrength} from '../../src/game/careerDanger.js';
import {contractRegionDanger,generateMissionOffers} from '../../src/game/missions.js';
import {seededRandom} from '../../src/game/random.js';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {makeCareerWreck} from '../../src/game/careerLoot.js';
import {isTutorialActive} from '../../src/game/tutorialCampaign.js';
import {updateShipAI} from '../../src/game/shipAI.js';

test('pirates choose between a hail and a fight once, including staged groups',()=>{
    const s=fixture();s.arena=undefined;s.emergentMugs=true;s.save.player.dockedAt=undefined;
    s.shipTracksPlayer=()=>true;s.updateSensorAwareness=()=>{};s.updateSearchAI=()=>false;
    s.resolveShipTarget=()=>({position:new THREE.Vector3(),velocity:new THREE.Vector3()});
    s.deferentialPilot=()=>false;s.updateAttackAI=()=>{};
    const calls=[];s.openMug=(lead,escorts)=>calls.push([lead.id,...escorts.map(ship=>ship.id)]);
    const step=ship=>{s.save.world.time+=1/60;updateShipAI(s,ship,1/60);};
    const pirate=id=>({id,role:'pirate',faction:'pirates',targetId:'player',hostile:true,hull:40,
        position:[0,0,170],mugCapable:true,aiRng:()=>0});
    const roamer=pirate('roamer');let rolls=0;
    roamer.aiRng=()=>++rolls===1?.95:0;
    for(let i=0;i<90;i++)step(roamer);
    assert.equal(rolls,1);assert.deepEqual(calls,[]);
    const hailed=pirate('hailed');step(hailed);step(hailed);
    assert.deepEqual(calls.splice(0),[['hailed']]);
    const fighter=pirate('fighter');fighter.lastCombatShotAt=0;step(fighter);
    const provoked=pirate('provoked');provoked.combatThreatId='player';step(provoked);
    assert.deepEqual(calls,[]);
    const lead=pirate('lead'),escort=pirate('escort');
    s.ships=[lead,escort];
    s.stageHunterGroup(lead,[escort]);step(lead);step(escort);
    assert.deepEqual(calls,[],'an aggressive group keeps its authored opening');
    s.stageHunterGroup(lead,[escort],{mugOptions:{}});
    lead.position[2]=400;step(escort);step(lead);assert.equal(calls.length,0);
    lead.position[2]=170;step(lead);step(escort);step(lead);
    assert.deepEqual(calls,[['lead','escort']],'one hail speaks for the group');
    s.stageHunterGroup(lead,[escort],{mugOptions:{}});
    assert.equal(s.cancelPendingMug(escort),true);step(escort);step(lead);
    assert.equal(calls.length,1,'refusing the offer by firing never reopens it');
});

function career(systemId='helios-verge',locationId) {
    const s=fixture();s.arena=undefined;s.save.player.systemId=systemId;
    s.save.player.dockedAt=undefined;s.save.player.navTargetId=SYSTEMS[systemId].locationIds[0];
    s.save.player.position=locationId?[...LOCATIONS[locationId].position]:[-30000,200,-30000];
    s.nextEncounterAt=0;s.encounterCounter=0;s.lastCombatAt=-1000;
    s.updateStationTraffic=()=>{};s.updateCapitalTraffic=()=>{};
    s.playerExposureRange=()=>10000;s.utilityActive=false;s.activeMug=()=>undefined;
    s.missionEncounterPressure=()=>undefined;s.holdWorth=()=>0;
    s.stageHunterGroup=()=>{};s.threatAcquireTarget=()=>{};s.audio={play(){}};s.ui={pushEvent(){},pushSensor(){}};
    s.hyperdriveInterceptIds=new Set();s.interceptCounter=0;s.hyperdriveEncounterCooldownUntil=0;
    return s;
}
function sample(systemId,{locationId,dark=false,calm=false,beam=false,mission=false,gold=false}={}) {
    const s=career(systemId,locationId),counts={windows:600,hostileWindows:0,pirates:0,demons:0,aces:0,novices:0,maxGroup:0,seconds:0};
    if(dark)s.playerExposureRange=()=>0;
    if(beam){s.utilityActive=true;s.mugDemand=()=>undefined;s.sayPilotLine=()=>{};s.mugShare=()=>.2;}
    if(mission)s.missionEncounterPressure=()=>({kind:'sealed',level:1.05,message:'test'});
    for(let i=0;i<counts.windows;i++) {
        s.save.world.time=10000+i*200;s.ships=[];s.raidReserve=undefined;s.nextEncounterAt=0;
        if(calm)s.lastCombatAt=s.save.world.time;
        if(gold)s.save.world.goldHeatUntil=s.save.world.time+100;
        let working=false;
        const workRaid=s.workRaid;
        s.workRaid=(...args)=>{working=true;return workRaid.call(s,...args);};
        s.updateDynamicEncounters();
        s.workRaid=workRaid;
        // An unsuccessful pressure roll can fall through to ordinary traffic.
        if((beam||mission) && !working){counts.seconds+=s.nextEncounterAt-s.save.world.time;continue;}
        const pirates=s.ships.filter(ship=>ship.faction==='pirates');
        counts.hostileWindows+=Number(pirates.length>0);counts.pirates+=pirates.length;
        counts.demons+=pirates.filter(ship=>ship.hullId==='demon').length;
        counts.aces+=pirates.filter(ship=>ship.pilot.tier==='ace').length;
        counts.novices+=pirates.filter(ship=>ship.pilot.tier==='novice').length;
        // The original fighter group rolls independently of the optional attached corvette.
        counts.maxGroup=Math.max(counts.maxGroup,pirates.filter(s=>!s.capitalClass).length);counts.seconds+=s.nextEncounterAt-s.save.world.time;
        const elite = pirates.filter(ship=>ship.hullId==='lancer');
        assert.ok(elite.length<=1);
        for(const ship of s.ships)assert.equal(ship.combatFit.fitId,elite.includes(ship)?'lancer-pirate':`${ship.hullId}-standard`);
    }
    counts.threatsPerHour=counts.hostileWindows/counts.seconds*3600;
    return counts;
}

test('systems and local POIs have coherent danger, with safer starting ports and riskier working areas',()=>{
    const order=['helios-verge','meridian','acheron','pale-ring','redwake'];
    for(let i=1;i<order.length;i++)assert.ok(careerRegion(order[i]).danger>careerRegion(order[i-1]).danger);
    for(const location of Object.values(LOCATIONS)) {
        assert.equal(location.security,careerRegion(location.systemId,location.id));
        assert.equal(sectorEncounterChance(location.id),location.security.jumpChance);
        assert.ok(location.encounterRate>0&&location.encounterRate<1);
    }
    assert.ok(sectorEncounterChance('rook')<.07);
    assert.ok(sectorEncounterChance('mourning-line')>sectorEncounterChance('helix')*3);
    assert.ok(sectorEncounterChance('redwake-belt')>sectorEncounterChance('shardbelt')*2);
});
test('actual position controls geography and pilots; selecting a distant dangerous target cannot increase local danger',()=>{
    const s=career('helios-verge','helix');s.save.player.navTargetId='mourning-line';
    assert.equal(s.careerLocationAt(),'helix');assert.equal(s.careerRegionAt().danger,.08);
    s.save.player.position=[...LOCATIONS['mourning-line'].position];s.activeInstanceId='helix';
    assert.equal(s.careerRegionAt().danger,.42);assert.equal(s.getWorldZone(),'graveyard');
    assert.equal(s.spawnThreat(s.save.player.position),.42);
    s.save.player.position=[-30000,200,-30000];assert.equal(s.careerLocationAt(),undefined);assert.equal(s.careerRegionAt().danger,.18);
});
test('career equipment steps up at the stock fit ceilings and stays tier I throughout Helios Verge',()=>{
    for (const [danger,tier] of [[.449,1],[.45,2],[.699,2],[.70,3]])
        assert.equal(careerEquipmentTier({danger}),tier);
    const home=career();
    assert.equal(careerEquipmentTier(home.careerRegionAt()),1);
    for (const id of SYSTEMS['helios-verge'].locationIds)
        assert.equal(careerEquipmentTier(home.careerRegionAt(LOCATIONS[id].position)),1,id);
});
test('career equipment uses the ship’s spawn region even when the pilot is elsewhere',()=>{
    const s=career('pale-ring','nacre');
    for (const [id,tier] of [['nacre',1],['shepherd',2],['pale-rings',3]]) {
        const ship=s.spawnShip('pirate',[...LOCATIONS[id].position],undefined,undefined,{tier:'novice'},{hullId:'astra'});
        assert.ok(ship.equipmentRecords.length);
        for (const {item,key,index} of ship.equipmentRecords) {
            assert.equal(item.tier,tier,id);
            assert.equal(ship.combatFit[key][index],item.id);
        }
    }
});
test('dangerous regions fill every standard career fit up to the hull tier without reactor overload',()=>{
    const s=career('redwake');
    for (const [hullId,hull] of Object.entries(SHIPS)) {
        const ship=s.spawnShip('pirate',s.save.player.position,undefined,undefined,{tier:'veteran'},{hullId});
        assert.ok(ship.equipmentRecords.length,hullId);
        for (const {item} of ship.equipmentRecords) assert.equal(item.tier,hull.tier,hullId);
        assert.equal(ship.combatFit.stats.overTierLoad,0,hullId);
    }
});
test('region changes item tiers without changing pilot rarity, affixes or rolls',()=>{
    for (const tier of ['novice','veteran','ace']) {
        const sample=id=>{
            const s=career('pale-ring');
            return Array.from({length:12},()=>{
                const ship=s.spawnShip('pirate',LOCATIONS[id].position,undefined,undefined,{tier},{hullId:'demon'});
                return ship.equipmentRecords.map(({item})=>item);
            });
        };
        const grades=sample=>sample.map(items=>items.map(({rarity,affixes,rolls})=>({rarity,affixes,rolls})));
        const home=sample('nacre'),middle=sample('shepherd'),deep=sample('pale-rings');
        assert.deepEqual(grades(middle),grades(home));
        assert.deepEqual(deep,middle,'the same Morrigan keeps its tier II fit in tier III space');
    }
});
test('lawful independent and military ports protect approaches; pirate ports do not count as police',()=>{
    for(const id of ['helix','rook','haven','blackglass','cinder']) {
        const l=LOCATIONS[id],s=career(l.systemId,id);
        assert.equal(s.policePresence(new THREE.Vector3(...l.position)),portPoliceStrength(l));
        assert.equal(s.policePresence(new THREE.Vector3(-30000,200,-30000)),0);
    }
    assert.equal(portPoliceStrength(LOCATIONS.blackglass),0);
    assert.ok(portPoliceStrength(LOCATIONS.helix)>portPoliceStrength(LOCATIONS.cinder));
});
test('seeded regional rolls change hulls, group sizes and pilot skill while keeping authored loadouts',()=>{
    const safe=careerRegion('helios-verge'),unsafe=careerRegion('redwake');
    const totals=[];
    for(const region of [safe,unsafe]) {
        const rng=seededRandom(923),result={demons:0,aces:0,novices:0,ships:0};
        for(let i=0;i<1000;i++) {
            const hull=careerCombatHull('pirates','pirate',region,rng);assert.ok(!['reaver','longshot'].includes(hull)||careerEquipmentTier(region)===3);
            const tier=careerPilotTier(region,rng),group=careerGroupSize(region,rng);
            result.demons+=Number(['demon','maul','reaver','longshot'].includes(hull));result.aces+=Number(tier==='ace');result.novices+=Number(tier==='novice');result.ships+=group;
            if(region===safe)assert.ok(group===1||group===2);
        }
        totals.push(result);
    }
    assert.ok(totals[1].demons>totals[0].demons*3);assert.ok(totals[1].aces>totals[0].aces*4);assert.ok(totals[1].novices<totals[0].novices/2);assert.ok(totals[1].ships>totals[0].ships*1.7);
    const s=career('helios-verge');
    const raider=s.spawnCareerRaider('pirate',[-30000,0,-30000],careerRegion('redwake'),()=>.1);
    assert.equal(raider.hullId,'demon');assert.equal(raider.pilot.tier,'novice');assert.equal(raider.combatFit.fitId,'demon-standard');
});
test('only tier III ace leaders and marks roll an Artemis, using the existing hull draw',()=>{
    for (const danger of [.699, .70]) for (const tier of ['novice','veteran','ace']) {
        for (const role of ['pirate','bounty','escort','patrol']) {
            const rng=seededRandom(4242), region={...careerRegion('redwake'),danger};
            let elite=0;
            for(let i=0;i<1000;i++) elite+=Number(careerCombatHull('pirates',role,region,rng,tier)==='lancer');
            if(danger===.70 && tier==='ace' && ['pirate','bounty'].includes(role)) assert.ok(elite>350 && elite<450);
            else assert.equal(elite,0);
        }
    }
    const s=career('redwake'), rng=seededRandom(2), region=careerRegion('redwake');
    const [lead,wing,ace]=['pirate','escort','escort'].map(role=>s.spawnCareerRaider(role,s.save.player.position,region,rng));
    assert.deepEqual([lead,wing,ace].map(ship=>[ship.pilot.tier,ship.hullId]),
        [['ace','lancer'],['veteran','longshot'],['ace','scrapper']]);
    assert.ok(lead.hostile && lead.bountyValue>wing.bountyValue);
    assert.deepEqual(lead.equipmentRecords.map(({item})=>[item.baseId,item.tier]),[['ion-blaster',3],['seeker-launcher',3]]);
    assert.equal(lead.combatFit.stats.overTierLoad,0);
    const wreck=makeCareerWreck(s,lead,{intact:true});
    const restored=hydrateSave(JSON.parse(JSON.stringify(s.save))).world.combatWrecks[wreck.id];
    assert.deepEqual(restored.contents.map(e=>e.item.tier),[3,3]);
    const authored=s.spawnShip('pirate',lead.position,undefined,'Authored',{tier:'ace'},{faction:'pirates',hullId:'lancer'});
    assert.equal(authored.combatFit.fitId,'lancer-standard');
});

test('every regional fleet hull resolves to its real render variant, including Vanguard, Wayfarer and Atlas',()=>{
    const s=career('redwake');
    for(const id of Object.keys(SHIPS)) {
        const ship=s.spawnShip('patrol',[-30000,0,-30000],undefined,undefined,undefined,{faction:'independents',hullId:id});
        assert.equal(ship.variant,SHIPS[id].variant);
        assert.equal(ship.combatFit.fitId,`${id}-standard`);
    }
});
test('actual ambient encounter windows get progressively more dangerous and include different fleets',()=>{
    const safe=sample('helios-verge'),frontier=sample('pale-ring'),pirate=sample('redwake');
    assert.ok(frontier.threatsPerHour>safe.threatsPerHour*2);assert.ok(pirate.threatsPerHour>frontier.threatsPerHour*1.4);
    assert.equal(safe.maxGroup,2);assert.equal(pirate.maxGroup,3);
    assert.ok(pirate.demons/pirate.pirates>safe.demons/safe.pirates*2);
    assert.ok(pirate.aces/pirate.pirates>safe.aces/safe.pirates*2);
    console.log('Career seeded ambient samples:',JSON.stringify({safe,frontier,pirate}));
});
test('dark flight, combat recovery and gold heat still change encounter pressure',()=>{
    const bright=sample('pale-ring'),dark=sample('pale-ring',{dark:true}),recovering=sample('pale-ring',{calm:true});
    assert.ok(dark.hostileWindows<bright.hostileWindows);assert.ok(recovering.hostileWindows<bright.hostileWindows/2);
    const normal=sample('helios-verge',{locationId:'shardbelt'}),gold=sample('helios-verge',{locationId:'shardbelt',gold:true});
    assert.ok(gold.hostileWindows>normal.hostileWindows);
});
test('raid sizes follow equipment boundaries and exposed work respects the active hull',()=>{
    assert.deepEqual([.29,.3,.44,.45,.65,.69,.70].map(danger=>careerRaidTier({danger})),[1,1,1,2,2,2,3]);
    const s=career('redwake'),region=careerRegion('redwake');
    for(const [hull,expected] of [['wayfarer',[1,1,1]],['talon',[1,2,2]],['lancer',[1,2,3]]]){
        s.save.player.shipId=hull;
        assert.deepEqual([100,400,2400].map(value=>s.workRaid(region,value).tier),expected);
    }
});
test('mission and extraction pressure varies by danger while the starter sees at most two',()=>{
    for(const options of [{mission:true},{beam:true}]) {
        const safe=sample('helios-verge',{...options,locationId:'shardbelt'}),unsafe=sample('redwake',{...options,locationId:'redwake-belt'});
        assert.ok(unsafe.threatsPerHour>safe.threatsPerHour*2);assert.ok(safe.maxGroup>0 && safe.maxGroup<=2);assert.ok(unsafe.maxGroup>0 && unsafe.maxGroup<=2);
    }
});
test('wreck ambushes follow regional danger and cannot stack; mining disputes cannot add to a fight',()=>{
    const counts=[];
    for(const systemId of ['helios-verge','redwake']) {
        const s=career(systemId);s.save.world.time=10000;s.salvageAmbushTriggered=new Set();s.claimDisputesTriggered=new Set();s.asteroids=[];s.salvageMugDemand=()=>undefined;
        let encounters=0,max=0;
        for(let i=0;i<400;i++) {
            s.ships=[];s.raidReserve=undefined;const node={id:`wreck-${i}`,salvage:'ore',remaining:1000,ambushEligibleAt:0};
            s.triggerSalvageAmbush(node);encounters+=Number(s.ships.length>0);max=Math.max(max,s.ships.length);
            if(s.ships.length){const before=s.ships.length;s.triggerSalvageAmbush({...node,id:'another'});assert.equal(s.ships.length,before);s.triggerClaimDispute('another');assert.equal(s.ships.length,before);}
        }
        counts.push({encounters,max});
    }
    assert.ok(counts[1].encounters>counts[0].encounters*3);assert.equal(counts[0].max,2);assert.equal(counts[1].max,2);
});
test('encounters cannot stack during fights, races or the tutorial; arena hardware and overrides remain authoritative',()=>{
    for(const mode of ['fight','race','tutorial','arena']) {
        const s=career('redwake');s.save.world.time=10000;
        if(mode==='fight')s.ships=[{hull:1,hostile:true,position:[...s.save.player.position]}];
        if(mode==='race')s.activeRace={};if(mode==='arena')s.arena={};
        if(mode==='tutorial'){s.save=createNewSave(718,{tutorial:true});assert.equal(isTutorialActive(s.save),true);}
        const count=s.ships.length;s.updateDynamicEncounters();assert.equal(s.ships.length,count);
        assert.equal(s.spawnJumpPointPirates(getRoute('pale-redwake')),false);
        assert.equal(s.spawnHyperdriveIntercept(),false);
    }
    const s=career('redwake');s.arena={};const p=s.spawnShip('pirate',[-30000,0,-30000],undefined,undefined,{tier:'ace'},{hullId:'talon'});
    assert.equal(p.hullId,'talon');assert.equal(p.pilot.tier,'ace');
    const lesson=career('redwake');lesson.save=createNewSave(718,{tutorial:true});
    for(let i=0;i<10;i++){const enemy=lesson.spawnShip('pirate',[-30000,0,-30000],undefined,undefined,{tier:'novice'});assert.equal(enemy.hullId,i%5===4?'demon':'scrapper');assert.equal(enemy.pilot.tier,'novice');}
});
test('jump cargo pressure follows the corridor and arrival jurisdiction, staying finite and bounded',()=>{
    const safe=jumpPiracyRisk('verge-meridian',8000),dangerous=jumpPiracyRisk('pale-redwake',8000);
    assert.ok(dangerous>safe*3);
    assert.ok(jumpPiracyRisk('pale-redwake',8000,{arrivalSystemId:'redwake'})>jumpPiracyRisk('pale-redwake',8000,{arrivalSystemId:'pale-ring'}));
    assert.ok(jumpPiracyRisk('verge-meridian',8000)>jumpPiracyRisk('verge-meridian',0));
    assert.equal(jumpPiracyRisk('pale-redwake',Number.MAX_VALUE),1);
});
test('procedural contracts price destination and transit danger and pin the warrant hull',()=>{
    assert.ok(contractRegionDanger('helix','blackglass')>contractRegionDanger('helix','rook')*3);
    assert.equal(contractRegionDanger('meridian-prime','haven'),careerRegion('pale-ring').danger,'route crosses the exposed Pale Ring');
    const s=career(),offers=generateMissionOffers('helix',s.save);
    for(const m of offers) {
        if(m.plan)assert.ok(!SHIPS[m.hullId].npcOnly||SHIPS[m.hullId].tier<=m.plan.tier);
        if(['delivery','transport','smuggle','bounty','salvage'].includes(m.kind)&&!m.authored)assert.ok(Number.isFinite(m.danger),m.kind);
    }
});
