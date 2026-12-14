// Run from the repository root with Node 24, --import ./tests/helpers/offline-imports.mjs.
// SCENES and SEEDS take comma-separated lists. A partial run never replaces the full panel.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,appendFileSync,readFileSync} from 'node:fs';
import {Vector3,Quaternion} from 'three';
import {career,rig} from '../../../tests/helpers/crew.mjs';
import {createNewSave} from '../../../src/game/save.js';
import {FREIGHTER_POSITION} from '../../../src/game/explorationData.js';
import {LOCAL_CONTRACT_CATALOG,localContractToMissionOffer} from '../../../src/game/localContracts.js';
import {stationModel} from '../../../tests/helpers/station-model.mjs';
import {buildStationCollider} from '../../../src/game/stationCollision.js';
import {LOCATIONS,routeDistanceBetween,ROUTE_DISTANCE_SCALE} from '../../../src/game/data.js';
import {SYSTEMS} from '../../../src/game/galaxy.js';
import {seededRandom} from '../../../src/game/random.js';
import {createEquipmentRecord,refreshInventoryProjection} from '../../../src/game/equipmentInventory.js';
import {getEffectiveShipStats} from '../../../src/game/shipStats.js';
import {fillLauncherMagazines,weaponForOutfit,weaponRange} from '../../../src/game/weapons.js';
import {relativeIntercept,updateMissileWarning} from '../../../src/game/weaponFlight.js';
import {capitalHull} from '../../../src/game/capitalHulls.js';
import {advanceFieldRoadmap} from '../../../src/game/fieldRoadmap.js';
import {advanceFrontier} from '../../../src/game/frontier.js';
import {checkPortRaid} from '../../../src/game/careerWaves.js';
import {warrantPlan,postedEscorts,groupSize} from '../../../src/game/warrantPlan.js';
import {pinWarrant,warrantReward} from '../../../src/game/missions.js';
import {spawnRival,spawnPatrol} from '../../../src/game/careerMemory.js';
import {careerRaidTier,raidSpawnDistance,liveRegion} from '../../../src/game/careerDanger.js';
import {forcePending} from '../../../src/game/distressWaves.js';
import {getTutorialQuest} from '../../../src/game/tutorialCampaign.js';
import {MEETING,WRECKS,COPY,RELAY} from '../../../src/game/storyCampaign.js';
import {deckAmbush,sightBlocked} from '../../../src/game/locations/thunderheadWeather.js';
import {veilTraffic,VEIL_ID} from '../../../src/game/locations/veil.js';
import {DRYDOCK,staging} from '../../../src/game/locations/drydockLayout.js';
import {CRUCIBLE} from '../../../src/game/locations/crucibleLayout.js';

const dt=1/60, V=a=>new Vector3(...a), nose=new Vector3(0,0,-1);
const offset=(a,b)=>a.map((v,i)=>v+b[i]);
const list=Object.values(LOCATIONS);
const open=[3500,6000,2100];
const systems=['','helios-verge','kestrel-gap','redwake'];
const scenes=[],colliders=new Map();
function add(id,tier,kind=id,options={}){scenes.push({id,tier,kind,...options});}
for(const tier of [1,2,3]){
    for(const kind of ['bounty','sweep','nest','port','raid','hyper'])add(kind+tier,tier,kind);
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
for(const [id,step] of Object.entries({ash:'defeat-raider',rescue:'rescue-paul',recorderRin:'black-box-fight',
    recorderPaul:'black-box-fight',redwake:'hide-patrol'}))
    add(id,1,'tutorial',{step,site:id==='ash'?undefined:WRECKS,point:[0,0,1050]});
for(const [id,chapter,site,z] of [['kestrel',5,WRECKS,3400],['paul',6,WRECKS,5800],['courier',8,MEETING,750]])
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

function equip(save,scene){
    const tier=scene.tier, model=tier===3?'lancer':tier===2?'talon':'wayfarer';
    rig(save,model,[]);
    const p=save.player,fit=p.outfitting.loadouts[model];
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
    const {player:p,world}=s.save,{kind,tier,id}=d;
    const nest=kind==='nest', site=LOCATIONS[d.site],system=p.systemId;
    const origin=list.find(l=>l.systemId===system&&l.dockRadius).id;
    const pilot={tier:['','novice','veteran','ace'][tier],temperament:'steady'};
    const hullId=['','scrapper','demon','lancer'][tier],escortCount=d.version?1:postedEscorts(tier,nest);
    const job={id,origin,kind:'bounty',guild:'bounty',guildRep:3,faction:'independents',deposit:0,targetName:'Panel '+id,targetZone:site.id,pilot,hullId,escortCount,
        postedDanger:liveRegion(world,system,site.id).danger,factionPatrol:kind==='sweep',nest,hideout:kind==='hideout'&&site.id!==DRYDOCK};
    if(job.hideout&&site.kind!=='waypoint')job.fieldEntrance=true;
    if(kind==='bounty'||kind==='sweep')job.laneFrom=origin;
    job.plan=warrantPlan(job,world.seed,tier,d.version);
    job.reward=warrantReward(origin,site.id,pilot.tier,hullId,escortCount,0,world)+job.plan.premium;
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
    if(corvette)assert(escorts.some(h=>h.variant===id));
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
    assert(s.chooseDistress(choice).ok,d.id+' choice');
    if(variant==='recorder')s.readDistressRecorder(a);
    return a;
}

function stage(d,seed,ace){
    Math.random=seededRandom(seed);
    const save=createNewSave(seed,{tutorial:d.kind==='tutorial'}),{player:p,world}=save;
    equip(save,d);
    save.settings.easyMode=ace;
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
    }
    if(kind==='story'){
        save.story.ch1.step=d.chapter;
        if(id==='paul')save.story.ch1.cargo[COPY]=1;
    }
    delete p.dockedAt;
    const s=career(save),rng=seededRandom(seed+':opening');
    s.spawnInitialTraffic=s.updateDynamicEncounters=s.playTutorialBriefing=()=>{};
    if(kind!=='call')s.updateDistress=()=>{};
    Object.assign(s.renderer,{crucibleView:null,minefieldArt:null,thunderhead:null,locationMeshes:new Map(),camera:null});
    if(kind==='port'||kind==='guard'&&location.kind==='station'){
        if(!colliders.has(site))colliders.set(site,buildStationCollider(stationModel(site),location.position));
        s.renderer.stationColliders.set(site,colliders.get(site));
    }
    s.raidCheckAt=Infinity;
    s.updateActiveInstance(true);
    s.resetPlayerInterpolation(true);
    const run={s,d,seed,ace};
    if(['bounty','sweep','nest','hideout'].includes(kind))run.job=board(s,{...d,site});
    else if(kind==='authored'){
        const job=run.job=localContractToMissionOffer(d.entry,world.time);
        pinWarrant(job,p);save.activeMissions.push(job);
        s.updateBountySpawns();
    }else if(kind==='driftglass'){
        world.exploration.finale='available';s.updateExploration();
        assert(s.chooseExploration('fight').ok);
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
        checkPortRaid(s);assert(s.waveOwner,'missing port raid');
    }else if(kind==='tutorial')s.ensureTutorialEnemy();
    else if(kind==='story')s.updateStory(dt);
    else if(kind==='call')run.call=call(s,d,seed);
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
        world.rival={callsign:'Return',tier:'veteran',temperament:'steady',hull:'demon',lastKind:'fled',meetings:2,
            lastSystem:p.systemId,gun:{baseId:'pulse-cannon',tier:1,rarity:'common',affixes:[]}};
        run.rival=spawnRival(s,s.encounterPosition(rng,1700));
    }else if(kind==='trader'){
        run.civilian=s.spawnShip('trader',offset(p.position,[100,0,-350]));
        const pirate=s.spawnCareerRaider('pirate',s.encounterPosition(rng,1700),s.careerRegionAt(),rng);
        pirate.targetId=run.civilian.id;
    }else if(id==='veil'){
        const rolls=[rng(),0];assert(veilTraffic(s,()=>rolls.shift()));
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
const live=h=>h.hull>0&&!h.captured&&!h.surrendered&&!h.poweredDown&&!h.standingDown&&!h.breakOffAt&&!h.jumpPursuit;
const threats=r=>r.s.ships.filter(h=>(h.hostile||h===r.convoy)&&live(h));
const round=n=>Number.isFinite(n)?Number(n.toFixed(3)):null;
const clamp=v=>Math.max(-1,Math.min(1,v));
const travel=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

function observe(r){
    const {s,d,seed,ace}=r,p=s.save.player,stats=s.playerStats();
    const m=r.m={scene:d.id,seed,pilot:ace?'ACE':'AVERAGE',tier:d.tier,hull:stats.name,
        first:null,incoming:null,closing:[],behaviours:[],silent:[],silentMax:0,search:0,approach:0,wait:0,longest:0,gaps:[],groups:[],peak:0,mean:0,
        shots:0,hits:0,taken:0,near:0,missiles:0,breaks:0,cover:0,terrain:0,npcTerrain:0,kills:0,
        lastKill:null,backup:false,roles:[],idle:[],stuck:[],fled:[],after:[],withdraw:[]};
    r.people=new Map();r.guns=p.outfitting.loadouts[p.shipId].guns.filter(Boolean).map(weaponForOutfit);
    r.range=Math.max(...r.guns.map(weaponRange));r.credits=p.credits+(d.entry?.deposit??0);r.time=0;r.stretch=0;r.stats=stats;
    r.cue=()=>{r.dodgeAt=r.time+.25;r.dodgeEnd=r.time+1.55;m.breaks++;};
    if(ace)s.ui.flashBreakCue=r.cue;
    const intercept=(name,hook)=>{
        const fn=s[name].bind(s);
        s[name]=(...args)=>hook(fn,...args);
    };
    function fired(owner,target,missile){
        if(owner==='player'){m.shots++;if(missile)m.missiles++;return;}
        const h=s.ships.find(h=>h.id===owner);
        const info=r.people.get(h);
        if(!info)return;
        info.fire=r.time;info.inRange=r.time;
        if((target??h.targetId)==='player')m.incoming??=r.time;
    }
    intercept('surrenderShip',(fn,h,...args)=>{
        const out=fn(h,...args),state=r.people.get(h);
        if(state&&h.fleeing&&!state.fled){state.fled=true;m.fled.push(state.role);}
        return out;
    });
    const push=s.projectiles.push.bind(s.projectiles);
    s.projectiles.push=(...shots)=>{
        for(const q of shots)fired(q.ownerId,q.targetId,['missile','torpedo'].includes(q.kind));
        return push(...shots);
    };
    intercept('fireBeam',(fn,...args)=>{
        const result=fn(...args);
        if(result!==false)fired(args[0],args[5]);
        return result;
    });
    intercept('damageShip',(fn,h,n,by,...args)=>{
        // The contact solver credits rams to the pilot as well. Count only
        // physical weapon hits (explicit point and weapon), excluding splash.
        if(by==='player'&&n>0&&h.hull>0&&args[0]&&args[1])m.hits++;
        return fn(h,n,by,...args);
    });
    intercept('destroyShip',(fn,h,...args)=>{
        if(h.storyRole!=='kestrel'&&r.people.has(h)&&!r.people.get(h).killed){
            m.kills++;m.lastKill=r.time;r.people.get(h).killed=true;
        }
        return fn(h,...args);
    });
    intercept('damagePlayer',(fn,n,source,...args)=>{
        if(n>0&&['weapons fire','beam fire','missile strike','blast damage'].includes(source))m.taken++;
        return fn(n,source,...args);
    });
    intercept('resolvePlayerCollisions',(fn,pos,vel)=>{
        const before=pos.clone();
        fn(pos,vel);
        if(before.distanceToSquared(pos)>1e-10){
            if(!(r.time-r.bump<.25))m.terrain++;
            r.bump=r.time;
        }
    });
    // Sample a live round until closest approach. A round consumed by a hit
    // never reaches a receding sample. Count a forward pass once, even at low speed.
    const passing=new WeakMap();
    intercept('updateProjectiles',(fn,step)=>{
        const forward=nose.clone().applyQuaternion(new Quaternion(...p.rotation));
        for(const q of s.projectiles){
            if(q.ownerId==='player'||q.life<=0||q.targetId!=='player')continue;
            const x=new Vector3().fromArray(s.projStore.pos,q.slot*3).sub(V(p.position));
            const dist=x.length(),prior=passing.get(q);
            if(prior?.counted||dist>80)continue;
            const visible=prior?.visible||forward.dot(x)>dist*.65;
            const counted=prior&&dist>prior.dist&&prior.dist<=25&&visible;
            if(counted)m.near++;
            passing.set(q,{dist,visible,counted});
        }
        return fn(step);
    });
}

// A local cover search, restricted to short unobstructed paths. A valid endpoint
// breaks the line to the pursuer. Do not invent invulnerability in empty space.
function shadow(s,from,h){
    const enemy=V(h.position);
    for(const radius of [90,180,300])for(let i=0;i<32;i++){
        const y=(i+.5)/16-1,k=Math.sqrt(1-y*y),a=i*2.39996;
        const to=new Vector3(k*Math.cos(a),y,k*Math.sin(a)).multiplyScalar(radius).add(from);
        if(!s.lineBlocked(from,to,h.id)&&sightBlocked(s,to,enemy,h.id))return to;
    }
}
function steer(r,hostiles,retreat){
    const {s,m,time:t,ace,stats}=r,p=s.save.player,from=V(p.position),q=new Quaternion(...p.rotation);
    const forward=nose.clone().applyQuaternion(q);
    const contacts=hostiles.map(h=>{
        const ray=V(h.position).sub(from),distance=ray.length();
        const clear=distance<=stats.radarRange&&!sightBlocked(s,from,V(h.position),h.id)&&s.canTargetShip(h);
        const view=clear&&ray.dot(forward)>.65*distance;
        const priority=h.storyRole==='courier'||h.warrantMark||h.distressActor==='mark';
        return {h,distance,clear,view,rank:distance+(clear?0:2500)-(priority?1300:0)-(h===r.focus?220:0)};
    }).sort((a,b)=>a.rank-b.rank);
    const seen=contacts.filter(c=>c.view);
    if(seen.length)m.first??=t;
    if(!seen.some(c=>c.distance<=r.range)){
        m[!contacts.length?'wait':!seen.length?'search':'approach']+=dt;
        r.stretch+=dt;m.longest=Math.max(m.longest,r.stretch);
    }else r.stretch=0;
    const a=contacts[0],h=a?.h;
    let goal,fire=false,burn=false,throttle=0;
    if(ace){
        const flight={};
        updateMissileWarning(flight,s.projectiles,s.projStore,p);
        if(flight.missileBreak)r.cue();
    }
    if(retreat){
        if(s.autopilot)return {};
        // Re-evaluate the corridor after a turn through drifting cover or
        // a pursuit jump. A spent destination cannot be engaged a second time.
        if(r.exit && t>=r.retry && s.hyperdriveBlockReason(r.exit,true))r.exit=null;
        if(!r.exit){
            const away=from.clone().sub(V(h?.position??offset(p.position,[0,0,-1]))).normalize();
            const routes=list.filter(l=>l.systemId===p.systemId&&l.dockRadius&&travel(l.position,p.position)>l.dockRadius+3000);
            const score=l=>V(l.position).sub(from).normalize().dot(away);
            r.exit=(s.activeInstanceId && s.fieldExit(away)) || routes.sort((a,b)=>score(b)-score(a))[0];
        }
        goal=r.exit?V(r.exit.position).sub(from).normalize():forward;
        burn=forward.dot(goal)>.92;throttle=burn?1:0;
        if(t>=r.retry&&r.exit){
            s.setNav(r.exit.id);s.toggleHyperdrive();r.retry=t+.5;
            if(s.autopilot)return {};
        }
    }else if(h){
        r.focus=h;
        const {clear,distance}=a;
        if(clear&&p.currentTargetId!==h.id)s.selectTarget('ship',h.id,'auto');
        if(clear&&h.storyRole==='courier'){
            const engine=capitalHull(h).mounts.find(x=>x.kind==='engine'&&h.capitalMountHull[x.index]>0);
            if(engine)s.capitalSubtarget={id:h.id,index:engine.index};
        }
        const target=p.currentTargetId===h.id?s.getTargetRef(false)?.position:null;
        const point=target??h.position;
        goal=V(point).sub(from);
        const lead=goal.clone();
        if(Number.isFinite(relativeIntercept(from,point,p.velocity,h.velocity,r.guns[0].speed,lead)))
            goal.lerp(lead,ace?1:.63);
        goal.normalize();
        if(!ace)goal.add(new Vector3(.026*Math.sin(2.7*t),.021*Math.cos(2*t),0)).normalize();
        const angle=forward.angleTo(goal);
        throttle=distance>400?1:distance>230?.6:distance>100?.28:.12;
        burn=ace&&(distance>780&&p.energy>stats.energyCapacity*.45||angle>.85);
        fire=clear&&distance<r.range+10&&angle<(ace?.064:.115);
        if(ace&&clear&&t>=(r.nextLaunch??0)&&distance>110&&p.missiles>0&&s.rackProgress>=.99){
            const before=p.missiles;s.fireMissile();r.nextLaunch=t+(before>p.missiles?3:.2);
        }
        if(ace&&p.shield<.3*stats.shield&&t>=(r.nextCover??0)){
            r.shadow=shadow(s,from,h);r.nextCover=t+(r.shadow?12:1);
            if(r.shadow)r.stay=t+7;
        }
        if(r.shadow&&t<r.stay){
            goal=r.shadow.clone().sub(from);throttle=goal.length()>36?1:0;goal.normalize();
            fire=false;m.cover+=dt;
        }
        if(t>=r.dodgeAt&&t<r.dodgeEnd){
            r.side??=new Vector3(1,0,0).applyQuaternion(q);
            goal=r.side;burn=true;throttle=1;fire=false;
        }else r.side=null;
    }else{
        const prize=s.ships.find(h=>h.surrendered&&!h.captured&&h.hull>0&&(r.d.kind==='authored'&&h.missionId===r.job.id||h.warrantMark||h.tutorialEnemy||h.distressActor==='mark'));
        if(prize){
            goal=V(prize.position).sub(from);
            const distance=goal.length();
            throttle=distance>300||prize.fleeing?1:0;
            if(prize.fleeing&&s.canTargetShip(prize)){
                // A still-running mark needs a disabling hit before boarding.
                if(p.currentTargetId!==prize.id)s.selectTarget('ship',prize.id,'auto');
                relativeIntercept(from,prize.position,p.velocity,prize.velocity,r.guns[0].speed,goal);
                fire=distance<r.range&&forward.angleTo(goal)<.07&&t>=(r.stopShot??0);
                if(fire)r.stopShot=t+1;
            }
            goal.normalize();
        }
        else if(r.job&&!s.waveOwner&&!r.started){goal=V(LOCATIONS[r.job.targetZone].position).sub(from).normalize();throttle=.65;}
    }
    if(!goal)return {throttleSet:0};
    // Brake before solid cover. Choose an open tangent when the contact is hidden.
    if(t>=(r.checkAt??0)){
        r.checkAt=t+.15;
        r.blocked=s.lineBlocked(from,from.clone().addScaledVector(forward,55+V(p.velocity).length()*1.8),h?.id);
        r.detour=undefined;
        if(r.blocked){
            for(const x of [1,-1])for(const y of [0,.9,-.9]){
                const alt=new Vector3(x,y,-.55).normalize().applyQuaternion(q);
                if(!s.lineBlocked(from,from.clone().addScaledVector(alt,190),h?.id)){r.detour=alt;break;}
            }
        }
    }
    if(r.blocked){throttle=.12;burn=false;if(r.detour)goal=r.detour;}
    const local=goal.clone().applyQuaternion(q.invert());
    const gain=ace?30:14,brake=ace?5.8:4;
    return {pitch:clamp((gain*Math.atan2(local.y,Math.hypot(local.x,local.z))-brake*p.angularVelocity[0])/stats.angularAcceleration),
        yaw:clamp((gain*Math.atan2(local.x,-local.z)+brake*p.angularVelocity[1])/stats.angularAcceleration),
        throttleSet:throttle,afterburner:burn,fire};
}
function census(r,hostiles){
    const {s,m,time:t}=r;
    const births=[];
    for(const h of hostiles){
        if(!r.people.has(h)){
            const role=h.capitalClass?h.variant:h.hullId??h.variant;
            r.people.set(h,{move:t,fire:t,position:[...h.position],role});
            const behaviour=h.storyRole??(h.capitalClass?h.variant:h.pursuitUntil?'pursuit':h.tutorialPursuit?'escort pursuit':h.attackRole??h.role);
            if(!m.behaviours.includes(behaviour))m.behaviours.push(behaviour);
            if(!m.roles.includes(role))m.roles.push(role);
            births.push(role);
        }
        const state=r.people.get(h);
        if(travel(state.position,h.position)>.5){state.position=[...h.position];state.move=t;}
        if(t-state.move>10&&!state.stuck){m.stuck.push(state.role);state.stuck=true;}
        // Measure continuous time inside the active gun envelope. A
        // fighter shooting at an ally is firing, even if it ignores us.
        const target=h.targetId==='player'||!h.targetId?s.save.player:s.ships.find(x=>x.id===h.targetId);
        if(target && travel(h.position,target.position)<=(h.fireRange??h.combatFit?.profile?.range??0)){
            state.inRange??=t;
            const quiet=t-Math.max(state.fire,state.inRange);
            m.silentMax=Math.max(m.silentMax,quiet);
            if(quiet>6 && !state.silent){m.silent.push(state.role);state.silent=true;}
        }else state.inRange=undefined;
        if(t-state.fire>10&&!state.idle){m.idle.push(state.role);state.idle=true;}
        if(h.combatBumpAt!=null&&h.combatBumpAt!==state.bump){
            if(!(h.combatBumpAt-state.bump<.25))m.npcTerrain++;
            state.bump=h.combatBumpAt;
        }
        if(h.fleeing&&!state.fled){state.fled=true;m.fled.push(state.role);}
    }
    if(births.length){
        // Physical hangar launches are reinforcements, not scripted waves.
        if(m.groups.length&&(!['capital','guard'].includes(r.d.kind)||['barge','ironjaw'].includes(r.d.id))&&r.d.id!=='kestrel')m.gaps.push(Math.max(0,t-r.lastLive-dt));
        m.groups.push({at:t,hulls:births});
        if(m.groups.length===1||m.gaps.length===m.groups.length-1){
            const members=hostiles.filter(h=>r.people.get(h).move===t && r.people.get(h).fire===t);
            (r.arrivals??=[]).push({at:t,members});
        }
    }
    if(r.arrivals?.length)r.arrivals=r.arrivals.filter(g=>{
        if(!g.members.some(live) || g.members.some(h=>live(h)&&travel(h.position,s.save.player.position)<=r.range)){
            m.closing.push(t-g.at);return false;
        }
        return true;
    });
    if(hostiles.length)r.lastLive=t;
    m.peak=Math.max(m.peak,hostiles.length);m.mean+=hostiles.length*dt;
    if(s.ships.some(h=>h.backup))m.backup=true;
    if(s.waveOwner||hostiles.length)r.started=true;
}
function outcome(r){
    const {s,d,call:a,job}=r,{player:p,world,story}=s.save;
    if(p.hull<=0||s.deathTimer>0)return 'lost';
    if(p.dockedAt||s.playerDocking)return 'docked';
    if(d.kind==='driftglass')return world.exploration.finale==='won'?'win':null;
    if(d.kind==='tutorial')return getTutorialQuest(s.save).stepId!==d.step?'win':null;
    if(d.kind==='story'){
        const c=story.ch1;
        if(c.step===d.chapter)return null;
        if(d.id==='courier'&&c.outboundVector)return 'jumped';
        if(d.id==='paul'&&c.paulDead)return 'Paul lost';
        return 'win';
    }
    if(a){
        if(world.distress.active!==a){
            const result=world.distress.history.find(x=>x.id===a.id)?.outcome;
            return ['failed','withdrawn','declined','betrayed'].includes(result)?result:'win';
        }
        // These jobs explicitly return to work after combat. Exclude hauling,
        // beacons and transfer time from combat length and cash received.
        if(r.started&&!forcePending(a)&&!threats(r).length&&['power','disabled','debris','jettison'].includes(d.id))return 'win';
        return null;
    }
    if(job){
        if(world.bountyKills.includes(job.targetName))return 'win';
        if(job.battle?.suspendedAt!=null||job.escapedVisit)return 'suspended';
        if(!s.save.activeMissions.includes(job))return 'failed';
        return null;
    }
    if(d.kind==='port')return !s.waveOwner?'win':null;
    if(r.rival?.rivalDeparted)return 'escaped';
    if(r.civilian?.hull<=0)return 'civilian lost';
    if(r.started&&!threats(r).length&&!s.raidReserve)return 'win';
    return null;
}

function simulate(d,seed,ace,escape=false){
    const r=stage(d,seed,ace),{s}=r,p=s.save.player;
    observe(r);
    const {m}=r;
    const cap=d.kind==='story'||d.kind==='port'?300:d.kind==='guard'?155:210;
    for(let i=0;i<cap*60;i++){
        r.time=i*dt;
        if(s.fieldRoadmap&&!s.fieldRoadmap.ready)advanceFieldRoadmap(s,Infinity);
        if(d.kind==='tutorial')s.updateTutorialCampaignRuntime();
        let hostiles=threats(r);
        census(r,hostiles);
        if(hostiles.length&&escape&&r.retry==null)r.retry=r.time+2;
        const running=escape&&(r.runStart!=null||r.time>=r.retry);
        const actions=steer(r,hostiles,running);
        s.updateSimulation(dt,actions);
        r.time=(i+1)*dt;
        assert(Number.isFinite(p.position[0])&&Number.isFinite(p.hull),d.id+' invalid state');
        if(process.env.TRACE&&i%300===0)console.log(i/60,p.hull,p.shield,p.energy,p.missiles,m.shots,m.hits,s.waveOwner?.battle.index,hostiles.map(h=>[h.variant,Math.round(travel(h.position,p.position)),Math.round(h.hull),h.targetId,h.holdFire]));
        if(escape){
            if(p.hull<=0)return false;
            if(running&&(s.hyperdriveFx==='active'&&!s.ships.some(h=>h.jumpPursuit)||p.dockedAt||
                !s.autopilot&&!s.ships.some(h=>h.jumpPursuit)&&!hostiles.length&&!s.raidReserve&&!s.waveOwner||
                hostiles.length&&hostiles.every(h=>travel(h.position,p.position)>2600)))return true;
            if(running&&r.time>r.runStart+45)return false;
            if(running)r.runStart??=r.time;
        }else{
            m.outcome=outcome(r);
            if(m.outcome)break;
        }
    }
    if(escape)return false;
    m.outcome??='timeout';
    for(const g of r.arrivals??[])m.closing.push(r.time-g.at);
    m.closeMax=Math.max(0,...m.closing);
    m.duration=r.time;m.mean/=r.time;m.dead=m.wait+m.approach+m.search;
    m.deadPct=m.dead*100/r.time;
    m.hp=100*(Math.max(0,p.hull)+p.shield)/(r.stats.hull+r.stats.shield);
    m.endHull=Math.max(0,p.hull)*100/r.stats.hull;m.endShield=p.shield*100/r.stats.shield;
    m.payout=p.credits-r.credits+(r.job?.status==='completed'?0:(d.entry?.deposit??0));
    assert(Number.isFinite(m.payout),d.id+' payout');
    for(const key of ['payout','shots','hits','taken','near'])m[key+'PerMin']=m[key]*60/r.time;
    m.clearDelay=m.outcome==='win'?Math.max(0,r.time-r.lastLive-dt):null;
    m.resolve=m.lastKill==null||m.outcome!=='win'?null:r.time-m.lastKill;
    m.withdraw=s.ships.filter(h=>h.hull>0&&h.breakOffAt).map(h=>h.variant);
    if(m.outcome==='win'||m.outcome==='timeout')m.after=threats(r).map(h=>h.variant);
    m.leavers=s.ships.filter(h=>h.hull>0&&h.fleeing&&!h.breakOffAt&&r.people.has(h)).map(h=>h.variant);
    m.afterFleeing=threats(r).filter(h=>h.fleeing).length;
    m.backup ||= s.backupSent===true;
    m.survived=p.hull>0&&!(s.deathTimer>0);
    if(d.id==='kestrel')m.extracted=r.time>=90;
    assert(m.peak>0,JSON.stringify([d.id,seed,m.outcome,s.activeInstanceId,s.waveRetry,s.save.world.time]));
    return JSON.parse(JSON.stringify(m,(key,v)=>typeof v==='number'?round(v):v));
}
const dir='output/combat-fun'+(process.env.PANEL?'/'+process.env.PANEL.replace(/[^a-z0-9_-]/gi,''):'');
mkdirSync(dir,{recursive:true});
const ids=process.env.SCENES?.split(','),seeds=(process.env.SEEDS??'718,1501,9007').split(',').map(Number);
const selected=ids?ids.map(id=>scenes.find(d=>d.id===id)??assert.fail(id)):scenes;
assert(seeds.length&&seeds.every(Number.isSafeInteger)&&new Set(seeds).size===seeds.length);
assert.equal(new Set(selected.map(d=>d.id)).size,selected.length);
const file=dir+'/'+(ids||process.env.SEEDS?'sample':'runs')+'.jsonl';
if(!process.env.RESUME)writeFileSync(file,'');
const done=new Set(readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(line=>{
    const row=JSON.parse(line);return [row.scene,row.seed,row.pilot].join();
}));
// The large home fleets are the slowest cases. Save each run before the next.
for(const d of [...selected].sort((a,b)=>Number(a.kind==='guard')-Number(b.kind==='guard')))
for(const seed of seeds)for(const ace of [true,false]){
    if(done.has([d.id,seed,ace?'ACE':'AVERAGE'].join()))continue;
    const m=simulate(d,seed,ace);
    if(!ace)m.escape=simulate(d,seed,false,true);
    appendFileSync(file,JSON.stringify(m)+'\n');
    console.log(d.id,seed,m.pilot,m.outcome,m.duration,m.hp,m.first,m.incoming,m.shots,m.hits,m.missiles,m.peak,m.escape);
}

// Score the observed panel conservatively. A late or absent shot fails, as
// does any out-of-band finish. An unplayed reserve is not a measured gap.
const data=readFileSync(file,'utf8').trim().split('\n').map(line=>JSON.parse(line));
const score=[],rates=[],detail=[];
const fmt=x=>x==null?'—':Number(x.toFixed(1)).toString();
const band=values=>{
    if(!values.length)return '—';
    const low=fmt(Math.min(...values)),high=fmt(Math.max(...values));
    return low===high?low:low+'–'+high;
};
const result=(test,n)=>test?'P '+n:'F '+n;
const countBy=items=>Object.entries(items.reduce((a,x)=>(a[x]=(a[x]??0)+1,a),{})).map(([key,n])=>n+' '+key).join(', ');
for(const d of selected)for(const pilot of ['ACE','AVERAGE']){
    const rows=data.filter(row=>row.scene===d.id&&row.pilot===pilot);
    assert.deepEqual(rows.map(x=>x.seed).sort(),[...seeds].sort(),d.id+' '+pilot);
    const n=rows.length,ace=pilot==='ACE',wins=rows.filter(x=>x.outcome==='win');
    const values=key=>rows.map(x=>x[key]).filter(Number.isFinite);
    const mean=key=>values(key).reduce((a,b)=>a+b,0)/n;
    const pass=(key,test)=>result(values(key).every(test),band(values(key)));
    const first=(key,max)=>values(key).length===n?pass(key,x=>x<=max):'F '+band(values(key))+' ('+(n-values(key).length)+' absent)';
    const gaps=rows.flatMap(x=>x.gaps);
    const multi=rows.filter(x=>x.gaps.length);
    const roles=multi.map(x=>x.roles.length),behaviours=multi.map(x=>x.behaviours.length);
    const deterrent=d.kind==='guard'||d.id==='kestrel';
    const patrol=['siege','picket'].includes(d.id);
    const minor=['trader','security','shakedown','gate','veil'].includes(d.id);
    const health=!ace||deterrent?'—':patrol?result(wins.length>0&&wins.every(x=>x.hp>0&&x.hp<=50),band(wins.map(x=>x.hp)))
        :pass('hp',x=>d.id==='courier'?x>=20&&x<=50:x>=30&&(minor||x<=75));
    const free=rows.filter(x=>x.escape).length;
    const win=wins.length+'/'+n;
    const kills=values('resolve');
    const strays=rows.reduce((v,x)=>v+x.after.length,0);
    const stuck=rows.reduce((v,x)=>v+x.stuck.length,0);
    const exception=d.kind==='port'||d.id==='kestrel'||d.id==='courier';
    const maxLength=['rescue','recorderPaul','recorderRin'].includes(d.id)?180:150;
    const prefix=[d.id,d.tier,pilot];
    score.push([...prefix,deterrent?result(!wins.length,win):ace?result(wins.length/n>=(patrol?2/3:1),win):d.tier===1?result(wins.length>0,win):win,health,
        ace?'—':result(free===n,free+'/'+n),first('first',10),first('incoming',20),
        pass('duration',v=>v>=40&&(exception||v<=maxLength)),pass('deadPct',x=>x<30),pass('longest',x=>x<=15),
        gaps.length?result(gaps.every(x=>x>=4&&x<=15),band(gaps)):'—',
        roles.length?result(Math.min(...roles,...behaviours)>=2,band(roles)+'/'+band(behaviours)):'—',
        pass('closeMax',v=>v<=8),pass('silentMax',v=>v<=6),result(!stuck,stuck),result(!strays,strays),
        kills.length?result(kills.every(x=>x<=3),band(kills)):'—',band(values('clearDelay'))]);
    const avg=(...keys)=>keys.map(key=>fmt(mean(key))).join('/');
    const total=key=>rows.reduce((v,x)=>v+x[key].length,0);
    rates.push([...prefix,countBy(rows.map(x=>x.outcome)),rows.filter(x=>x.survived).length+'/'+n,
        avg('duration'),avg('search','approach','wait'),Math.max(...values('peak'))+'/'+avg('mean'),
        avg('takenPerMin','nearPerMin'),avg('shotsPerMin','hitsPerMin'),avg('endHull','endShield'),
        avg('terrain','npcTerrain'),total('fled')+'/'+total('leavers')+'/'+total('withdraw'),Math.round(mean('payout')),Math.round(mean('payoutPerMin'))]);
    for(const row of rows){
        detail.push([...prefix,row.seed,row.outcome,fmt(row.duration),fmt(row.first),fmt(row.incoming),
            [row.search,row.approach,row.wait].map(fmt).join('/'),fmt(row.longest),row.gaps.map(fmt).join('/')||'—',
            row.peak+'/'+fmt(row.mean),[row.takenPerMin,row.nearPerMin,row.shotsPerMin,row.hitsPerMin].map(fmt).join('/'),
            [row.endHull,row.endShield,row.hp].map(fmt).join('/'),row.survived?'yes':'no',ace?'—':row.escape?'yes':'no',
            [row.idle.length,row.stuck.length,row.fled.length,row.leavers.length,row.after.length,row.withdraw.length].join('/'),
            row.terrain+'/'+row.npcTerrain,fmt(row.resolve),fmt(row.clearDelay),row.payout+'/'+Math.round(row.payoutPerMin),
            row.missiles+'/'+row.breaks+'/'+fmt(row.cover),row.closing.map(fmt).join('/'),fmt(row.silentMax),row.groups.map(g=>fmt(g.at)+'s ('+countBy(g.hulls)+')').join(', ')]);
    }
}
const table=(header,rows)=>['|'+header+'|','|'+header.split('|').map(()=>'---').join('|')+'|',...rows.map(row=>'|'+row.join('|')+'|')].join('\n');
const report=[
    '## Scorecard',
    'ACE must win every seed at 30–75% combined health. Trader, security, shakedown, gate and ambient Veil waive the upper cap. Courier uses 20–50%. Heimdall and Tacita need two wins in three, with surviving wins at or below 50%. Guards and Kestrel should defeat committed pilots while permitting early escape. Pacing tests remain visible for these special cases. Closing measures jump to first forward-gun range for each flight, or elapsed time until it exits the trial. Silence is the longest continuous interval within the attacker’s current gun range without firing. Physical carrier launches are excluded from scripted gap and closing targets.',
    'P and F mean pass and fail across the observed seeds. Ranges give the smallest and largest observations in seconds or percent. One outlier fails a timing or health target. Missing contact or fire fails. A dash means no applicable observation. The final column measures the delay after the last active threat, including surrender. It helps interpret the preceding last-kill test.',
    table('Scene|Tier|Pilot|Wins|HP %|Escape|Sight|Shot|Length|Dead %|Longest|Gap|Hulls/jobs|Closing|Silence|Still|Left|Kill→end|Clear→end',score),
    '## Combat and economy',
    'Arithmetic means across all runs, including losses, except for maximum concurrency and counts of departures. Rates use each run’s own duration. Terrain counts separate the player and opponents. Flight income excludes the returned deposit, resale value and subsequent noncombat work.',
    table('Scene|Tier|Pilot|Outcomes|Alive|Seconds|Search/close/wait|Peak/mean|Taken/near per min|Fired/hit per min|Hull/shield %|Terrain self/NPC|Fled/running at end/ordered|cr|cr/min',rates),
    '<details>\n<summary>Individual trials, including actions and arrival times</summary>',
    'Events show idle, stationary, ever fleeing, still fleeing at the endpoint, unresolved and ordered withdrawals. Actions show missile rounds, break cues and seconds steering for cover. Arrivals give seconds and counts by internal hull ID. A shot is one physical projectile or beam. Hits count direct weapon impacts on ships, excluding rams and splash.',
    table('Scene|Tier|Pilot|Seed|Result|s|Sight|Shot|Search/close/wait|Longest|Gaps|Peak/mean|Taken/near/fired/hit per min|Hull/shield/HP %|Alive|Escape|Events|Terrain self/NPC|Kill→end|Clear→end|cr/per min|Actions|Closing|Max silence|Arrivals',detail),
    '</details>','',
].join('\n\n');
writeFileSync(file.replace('.jsonl','.md'),report);
