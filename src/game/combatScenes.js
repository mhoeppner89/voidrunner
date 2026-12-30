// Shared by the live career playtest and the fixed-step scorecard. No pilot
// inputs, damage overrides, renderer stubs or Node dependencies belong here.
import {createOutfittingState} from './outfitting.js';
import {createNewSave} from './save.js';
import {FREIGHTER_POSITION} from './explorationData.js';
import {LOCAL_CONTRACT_CATALOG,localContractToMissionOffer} from './localContracts.js';
import {LOCATIONS,routeDistanceBetween,ROUTE_DISTANCE_SCALE} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {seededRandom} from './random.js';
import {createEquipmentRecord,refreshInventoryProjection,normalizeEquipmentInventory} from './equipmentInventory.js';
import {getEffectiveShipStats} from './shipStats.js';
import {fillLauncherMagazines} from './weapons.js';
import {advanceFrontier} from './frontier.js';
import {checkPortRaid} from './careerWaves.js';
import {warrantPlan,bountyWeights,bountyGrade,bountyTemplate,closeEscorts,groupSize} from './warrantPlan.js';
import {pinWarrant,warrantReward} from './missions.js';
import {spawnRival,spawnPatrol} from './careerMemory.js';
import {careerRaidTier,raidSpawnDistance,liveRegion,careerCombatHull} from './careerDanger.js';
import {Quaternion,Vector3} from 'three';
import {tutorialWreckPoint} from './tutorialRuntime.js';
import {SURVEY_LOOKOUT} from './flagshipFleet.js';
import {getTutorialQuest} from './tutorialCampaign.js';
import {PAUL_POSITION} from './storyRuntime.js';
import {MEETING,WRECKS,COPY,RELAY,MEETING_CALLS} from './storyCampaign.js';
import {deckAmbush} from './locations/thunderheadWeather.js';
import {veilTraffic,VEIL_ID} from './locations/veil.js';
import {DRYDOCK,staging} from './locations/drydockLayout.js';
import {CRUCIBLE} from './locations/crucibleLayout.js';

const dt=1/60;
const offset=(a,b)=>a.map((v,i)=>v+b[i]);
const list=Object.values(LOCATIONS);
const open=[3500,6000,2100];
const systems=['','helios-verge','kestrel-gap','redwake'];
export const scenes=[];
function add(id,tier,kind=id,options={}){scenes.push({id,tier,kind,...options});}
for(const tier of [1,2,3]){
    for(const kind of ['bounty','sweep','nest','port','raid','hyper'])add(kind+tier,tier,kind);
}
for(const tier of [2,3]){
    add('skirmish'+tier,tier,'call',{variant:'skirmish',choice:'concord'});
    add('portraid'+tier,tier,'port');
}
for(const tier of [1,2,3])for(const template of Object.keys(bountyWeights(tier))){
    add('bounty-'+template+(tier===3?'':tier),tier,'bounty',{template});
}
for(const [id,tier,site,point] of [
    ['belt',1,'shardbelt',[0,0,1250]],['graveyard',1,WRECKS,[0,0,1050]],
    ['rings',3,'pale-rings',[0,380,0]],['crucible',3,CRUCIBLE,[0,0,975]],
    ['drydock',1,DRYDOCK,staging.pilot],['minefield',1,'wardline-minefield',[0,0,1180]],
    ['thunderhead',3,'thunderhead-deck',[0,90,960]],['veil',2,VEIL_ID,[40,35,910]],
])add(id,tier,id==='veil'||id==='thunderhead'?'local':'hideout',{site,point});
for(const entry of LOCAL_CONTRACT_CATALOG.filter(m=>m.kind==='bounty')){
    const tier=['pale-rings','redwake-belt'].includes(entry.targetZone)?3:1;
    add(entry.chainId,tier,'authored',{site:entry.targetZone,entry,point:[0,0,700]});
}
add('driftglass',1);
add('shakedown',2);add('gold',1,'gold',{site:'shardbelt',point:[0,0,1450]});
add('gate',2);add('claim',1,'claim',{site:'shardbelt',point:[0,0,900]});
add('salvage',1,'salvage',{site:WRECKS,point:[0,0,1000]});
add('trader',1);
for(const [id,site] of [['rookGuard','rook'],['gateGuard','gatehouse-twelve'],['homeGuard','meridian-prime']])
    add(id,1,'guard',{site,point:[0,0,LOCATIONS[site].dockRadius+850]});
add('security',1);
add('backup',2,'backup',{system:'watchfire'});add('hunters',2);add('rival',2);
for(const [id,choice] of Object.entries({convoy:'help',wreck:'accept',trap:'expose',power:'transfer',disabled:'parts',
    debris:'escape',jettison:'recover',dispute:'side-a',skirmish:'concord','skirmish-red':'pirates',recorder:'inspect',sighting:'chase'}))
    add(id,1,'call',{variant:id.split('-')[0],choice});
for(const id of ['drover','caravan','ironjaw','barge','rookery','siege','picket','skidbladnir'])
    add(id,['rookery','skidbladnir'].includes(id)?3:2,'capital');
add('corvette-njord',2,'capital',{solo:'ironjaw'});
add('corvette-barrage',2,'capital',{solo:'barge'});
for(const [id,step] of Object.entries({ash:'defeat-raider',rescue:'rescue-paul',recorderRin:'black-box-fight',
    recorderPaul:'black-box-fight',redwake:'hide-patrol'}))
    add(id,1,'tutorial',{step,site:id==='ash'?undefined:WRECKS,point:[0,0,1050]});
for(const [id,chapter,site,z] of [['kestrel',5,WRECKS,3400],['paul',6,WRECKS,100],['courier',8,MEETING,750]])
    add(id,2,'story',{chapter,site,point:[0,0,z]});

// Extra branches whose timing or actor logic differs from the main panel.
add('relay',1,'relay',{site:RELAY,point:[0,0,100]});
add('beam',1,'haul',{site:'shardbelt',point:[0,0,1250]});
add('opportunist',2,'haul');
add('sealed',2,'pressure');
add('fieldClaim',1,'pressure',{site:WRECKS,point:[0,0,1050]});
add('veilWarrant',2,'hideout',{site:VEIL_ID,point:[40,35,910]});
add('deckWarrant',3,'hideout',{site:'thunderhead-deck',point:[0,90,960]});
add('oldPlan1',2,'bounty',{version:1});
add('oldPlan2',2,'bounty',{version:2});
// Nothing left to fight. Not part of the scorecard.
add('aftermath',2);

function equip(save,scene){
    const tier=scene.tier, model=tier===3?'lancer':tier===2?'talon':'wayfarer';
    const p=save.player;
    Object.assign(p,{shipId:model,credits:1e6,ownedShips:[model],ammo:{},inventory:undefined});
    p.outfitting=createOutfittingState(p.ownedShips);
    normalizeEquipmentInventory(p);
    fillLauncherMagazines(p);
    const fit=p.outfitting.loadouts[model];
    if(tier>1){
        const parts={guns:fit.guns.map(()=>'pulse-cannon'),launchers:fit.launchers.map(()=>'swarm-launcher'),
            turrets:fit.turrets.map(()=>'tracking-turret'),utility:['sustained-reactor','shield-mk2','capacitor-bank'].slice(0,fit.utility.length)};
        for(const [key,items] of Object.entries(parts))fit[key]=items.map((baseId,i)=>{
            const item=createEquipmentRecord(baseId,{tier,id:'eq-score-'+model+'-'+key+i});
            p.inventory.items[item.id]=item;
            return item.id;
        });
        refreshInventoryProjection(p);
        fillLauncherMagazines(p);
    }
    fit.fireGroups.activeGroup='ALL';
    const stats=getEffectiveShipStats(p);
    Object.assign(p,{hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity,mode:'combat',throttle:0,
        velocity:[0,0,0],angularVelocity:[0,0,0],rotation:[0,0,0,1]});
}

function board(s,d){
    const {player:p,world}=s.save,{kind,tier}=d;
    // Keep equipment seeds matched across all patterns of the same tier.
    const id=d.template?'bounty'+tier:d.id;
    const nest=kind==='nest', site=LOCATIONS[d.site],system=p.systemId;
    const origin=list.find(l=>l.systemId===system&&l.dockRadius).id;
    const pilot={tier:['','novice','veteran','ace'][tier],temperament:'steady'};
    const region=liveRegion(world,system,site.id);
    let hullId=['','scrapper','demon','lancer'][tier];
    if(d.template){
        // Keep the original panel mark where the template allows it.
        if(d.template==='duel'&&tier===1)pilot.tier='veteran';
        if(d.template==='swarm'){pilot.tier='veteran';hullId='demon';}
    }else if(!d.version&&(kind==='bounty'||kind==='hideout')){
        const rng=seededRandom(world.seed+':mark:'+id);
        const template=bountyTemplate(world.seed,id,tier);
        pilot.tier=bountyGrade(tier,template,0,false,rng());
        hullId=careerCombatHull('pirates','bounty',{...region,lootTier:tier},rng,pilot.tier);
    }
    const job={id,origin,kind:'bounty',guild:'bounty',guildRep:3,faction:'independents',deposit:0,targetName:'Panel '+id,targetZone:site.id,pilot,hullId,escortCount:1,template:d.template,
        postedDanger:region.danger,factionPatrol:kind==='sweep',nest,hideout:kind==='hideout'&&site.id!==DRYDOCK};
    if(job.hideout&&site.kind!=='waypoint')job.fieldEntrance=true;
    if(kind==='bounty'||kind==='sweep')job.laneFrom=origin;
    job.plan=warrantPlan(job,world.seed,tier,d.version);
    if(!d.version)job.escortCount=closeEscorts(job.plan);
    job.reward=warrantReward(origin,site.id,pilot.tier,hullId,job.escortCount,0,world)+job.plan.premium;
    s.save.activeMissions.push(job);
    // Match finishWarrant's local no-freight quote. The reserved fee cancels
    // on a clean flight. Use a zero deposit to keep escrow out of earnings.
    if(!nest){
        const km=routeDistanceBetween(origin,site.id)*ROUTE_DISTANCE_SCALE*(job.laneFrom?0.5:1);
        job.complication={kind:'intercept',intact:true,bonus:Math.round([0,10500,15000,45000][tier]*(site.id===DRYDOCK?1:.5+.5*Math.min(1,km/12000)))};
    }
    if(nest){
        const sector=SYSTEMS[system].sectorId;
        world.frontier.sectors[sector].nest={...job,kind:'nest',zone:site.id,system,sector,defeated:0,heard:{}};
    }else if(job.laneFrom)s.laneDrop=job;
    s.updateBountySpawns();
    return job;
}

// The fight is over: two empty pirate hulls, a Concord pilot adrift and three
// survivors. The hurt one goes home, one collects the pod, one looks around.
function aftermath(s){
    const p=s.save.player,now=s.save.world.time;
    const actor=(role,point,tier,hull,velocity)=>{
        const h=s.spawnShip(role,offset(p.position,point),undefined,undefined,{tier,temperament:'steady'},{placed:true});
        Object.assign(h,{shield:0,hull:h.maxHull*hull,velocity,lastCombatShotAt:now});
        return h;
    };
    const survivors=[actor('patrol',[-150,30,-470],'ace',.8,[0,0,12]),actor('patrol',[190,-10,-430],'veteran',.65,[-10,0,0]),
        actor('patrol',[30,90,-560],'novice',.22,[6,0,8])];
    const lost=actor('patrol',[60,-25,-300],'veteran',.16,[5,1,-3]);
    const raiders=[actor('pirate',[-45,12,-210],'novice',.14,[-4,1,2]),actor('pirate',[-210,45,-420],'novice',.2,[3,0,5])];
    raiders[0].crippled=true;
    for(const h of raiders)s.ejectPilot(h,survivors[0].id);
    s.ejectPilot(lost,raiders[1].id);
    s.save.world.inspectionHoldUntil=now+30;
    return {survivors,lost,raiders};
}

function raiders(s,d,rng){
    const {id,kind}=d,{player:p}=s.save,region=s.careerRegionAt(),band=careerRaidTier(region);
    if(kind==='haul')p.cargo.gold=3;
    const exposed=kind==='pressure'||kind==='haul'||kind==='gold';
    const work=exposed?s.workRaid(region,s.holdWorth()+p.sealedCargo.reduce((sum,c)=>sum+400*(c.units??1),0)):null;
    const group=Array.from({length:work?.count??groupSize(band)},(_,i)=>{
        const distance=kind==='pressure'?(i?950+(i-1)*120:800):kind==='haul'?780+i*110:raidSpawnDistance(i,rng());
        const point=id==='thunderhead'?deckAmbush(rng,i,s):s.encounterPosition(rng,distance);
        return s.spawnCareerRaider(i?'escort':'pirate',point,region,rng,false,undefined,work??{tier:band});
    });
    const [lead,...escorts]=group;
    const corvette=['barge','ironjaw'].includes(id);
    // Condition on the requested optional capital roll, leaving crew, equipment and AI seeded.
    const rolls=[0,id==='barge'?.99:0];
    s.stageRaid(lead,escorts,region,()=>rolls.shift()??rng(),corvette,work?.tier,!!work);
    if(corvette&&!escorts.some(h=>h.variant===id))throw Error('Missing '+id);
    if(kind==='haul'){
        s.stageHunterGroup(lead,escorts);
        s.beginMug(lead,escorts,s.mugDemand(s.mugShare(lead.pilot.temperament)));
        return;
    }
    const demand=kind==='gold'?{kind:'cargo',commodity:'gold',quantity:1}:undefined;
    s.stageHunterGroup(lead,escorts,kind==='shakedown'||demand?{demand,mugOptions:{}}:undefined);
}

function call(s,d,seed){
    const {variant,choice}=d;
    // Condition on the interruption, not the peaceful two-thirds of service calls.
    while(['power','disabled'].includes(variant)&&seededRandom(seed+':interruption')()>=1/3)seed++;
    while(variant==='recorder'&&seededRandom(seed+':recorder')()>=.2)seed++;
    s.debugStartDistress(variant,variant==='wreck'?1:0,{seed,parts:2,looted:variant==='wreck',
        position:offset(s.save.player.position,[0,0,-250])});
    const a=s.save.world.distress.active;
    if(!s.chooseDistress(choice).ok)throw Error(d.id+' choice');
    if(variant==='recorder')s.readDistressRecorder(a);
    return a;
}

export function createCombatStart(d,seed){
    const save=createNewSave(seed,{tutorial:d.kind==='tutorial'}),{player:p,world}=save;
    equip(save,d);
    world.time=100;
    advanceFrontier(save);
    const {id,kind,tier}=d;
    let site=d.site;
    if(kind==='port')site=['','cinderfall','shepherd','cinder'][tier];
    if(['bounty','sweep','nest','gate'].includes(kind)){
        const system=kind==='nest'&&tier===1?'meridian':systems[tier];
        site=list.find(l=>l.systemId===system&&l.kind==='jump-point').id;
    }
    p.systemId=LOCATIONS[site]?.systemId??d.system??systems[tier];
    const location=LOCATIONS[site];
    const point=kind==='port'?[0,0,location.dockRadius+800]:d.point??[0,0,650];
    p.position=site&&!['bounty','sweep'].includes(kind)?offset(location.position,point):[...open];
    if(kind==='driftglass')p.position=offset(FREIGHTER_POSITION,[0,0,390]);
    if(kind==='guard')p.reputation.concord=-60;
    p.navTargetId=list.find(l=>l.systemId===p.systemId&&l.dockRadius).id;
    p.currentTargetId=undefined;
    if(kind==='tutorial'){
        const q=getTutorialQuest(save);
        q.stepId=d.step;q.flags.paulInvited=id==='recorderPaul';q.flags.encounterStartedAt=world.time;
        if(d.step==='hide-patrol'){
            // This scene starts after Paul's transponder lesson.
            p.transponder=false;
            p.navTargetId=WRECKS;
            p.position=tutorialWreckPoint('concord-carrier-wreck');
            const inward=new Vector3(...SURVEY_LOOKOUT).sub(new Vector3(...p.position)).normalize();
            new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),inward).toArray(p.rotation);
        }
    }
    if(kind==='story'){
        save.story.ch1.step=d.chapter;
        if(id==='paul'){
            save.story.ch1.cargo[COPY]=1;
            save.story.ch1.meeting=MEETING_CALLS.length;
            p.position=offset(PAUL_POSITION,point);
            p.navTargetId=WRECKS;
        }
    }
    delete p.dockedAt;
    return {save,d,seed,site};
}

// Keep just the encounter under test. Install before the live session restores
// traffic and tutorial actors, so those actors enter once, at the same trigger.
export function isolateCombat(s,{d}){
    s.spawnInitialTraffic=s.updateDynamicEncounters=s.playTutorialBriefing=()=>{};
    if(d.kind!=='call')s.updateDistress=()=>{};
    s.raidCheckAt=Infinity;
}

export function stageCombat(s,{d,seed,site}){
    const save=s.save,{player:p,world}=save,{id,kind}=d;
    const location=LOCATIONS[site],rng=seededRandom(seed+':opening');
    s.updateActiveInstance(true);
    s.resetPlayerInterpolation(true);
    const run={s,d,seed};
    if(['bounty','sweep','nest','hideout'].includes(kind))run.job=board(s,{...d,site});
    else if(kind==='authored'){
        const job=run.job=localContractToMissionOffer(d.entry,world.time);
        pinWarrant(job,p);save.activeMissions.push(job);
        s.updateBountySpawns();
    }else if(kind==='driftglass'){
        world.exploration.finale='available';s.updateExploration();
        if(!s.chooseExploration('fight').ok)throw Error('Driftglass fight unavailable');
    }else if(kind==='guard')s.updateCapitalTraffic(true);
    else if(kind==='relay'){
        Object.assign(save.story.ch1,{step:3,read:10});
        p.currentTargetId=RELAY;s.updateStory(dt);
        const patrol=s.relayPatrol[0];
        s.damageShip(patrol,.16*(patrol.maxShield+patrol.maxHull),'player',patrol.position,{},p.position,true);
    }else if(kind==='security'){
        const patrol=s.spawnShip('patrol',offset(p.position,[0,0,-580]));
        s.damageShip(patrol,.16*(patrol.maxShield+patrol.maxHull),'player',patrol.position,{},p.position,true);
    }else if(kind==='port'){
        world.portRaids={due:0,last:{}};
        checkPortRaid(s);
        // A slow frame may only test one of the eight entry bearings.
        for(let i=1;i<8 && !s.waveOwner && s.waveRetry>world.time;i++){
            world.time=s.waveRetry;
            checkPortRaid(s);
        }
        if(!s.waveOwner)throw Error('Missing port raid');
    }else if(kind==='tutorial'){
        s.ensureTutorialEnemy();
        if(d.step==='hide-patrol'){
            s.ensureTutorialHidePosition();
            s.ensureTutorialFieldTarget();
        }
    }else if(kind==='story')s.updateStory(dt);
    else if(kind==='call')run.call=call(s,d,seed);
    else if(kind==='aftermath')run.aftermath=aftermath(s);
    else if(kind==='hyper')s.spawnHyperdriveIntercept();
    else if(kind==='gate'){
        p.cargo.gold=2;
        for(let i=0;i<1000&&!s.ships.length;i++)s.spawnJumpPointPirates({id:location.routeId});
    }else if(kind==='salvage'||kind==='claim'){
        p.cargo.electronics=2;
        for(let i=0;i<2000&&!s.ships.length;i++){
            const node={id:'fixture-'+i,salvage:'electronics',remaining:20,ambushEligibleAt:0};
            if(kind==='salvage')s.triggerSalvageAmbush(node);
            else{
                save.activeMissions[0]={id:'claim',kind:'mining',claimNodeId:node.id,mined:2};
                s.triggerClaimDispute(node.id);
            }
        }
    }else if(kind==='hunters')spawnPatrol(s,false,null,rng,'concord');
    else if(kind==='rival'){
        world.rival={callsign:'Ash Moth',tier:'veteran',temperament:'steady',hull:'demon',lastKind:'fled',meetings:1,losses:1,
            lastSystem:p.systemId,gun:{baseId:'pulse-cannon',tier:1,rarity:'common',affixes:[]}};
        run.rival=spawnRival(s,s.encounterPosition(rng,1700));
    }else if(kind==='trader'){
        run.civilian=s.spawnShip('trader',offset(p.position,[100,0,-350]));
        const pirate=s.spawnCareerRaider('pirate',s.encounterPosition(rng,1700),s.careerRegionAt(),rng);
        pirate.targetId=run.civilian.id;
    }else if(id==='veil'){
        const rolls=[rng(),0];
        if(!veilTraffic(s,()=>rolls.shift()))throw Error('Missing Veil traffic');
    }else if(d.solo){
        s.stageHunterGroup(s.spawnTrafficCapital(d.solo,offset(p.position,[0,0,-1150]),true));
    }else if(kind==='capital'&&!['barge','ironjaw'].includes(id)){
        const pos=offset(p.position,[0,0,-950]);
        if(['drover','caravan'].includes(id)){
            const leader=s.spawnShip('trader',pos,undefined,undefined,undefined,{convoy:id});
            // A piracy choice. A real opening hit triggers the convoy's escape and escort response.
            s.damageShip(leader,1,'player',leader.position,{},p.position,true);
            run.convoy=leader;
        }else if(id==='rookery')s.stageHunterGroup(s.spawnTrafficCapital(id,offset(p.position,[0,0,-1700]),true));
        else{
            p.reputation.concord=p.reputation.alliance=-60;
            s.spawnShip('patrol',pos,undefined,undefined,undefined,{patrolCapital:id});
        }
    }else{
        if(id==='sealed')p.sealedCargo.push({missionId:'sealed',units:3,mass:3});
        if(kind==='backup')p.reputation[SYSTEMS[p.systemId].faction]=80;
        if(kind==='shakedown'||kind==='gold')p.cargo.gold=1;
        raiders(s,d,rng);
    }
    return run;
}
