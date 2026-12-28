import{test}from'node:test';import assert from'node:assert/strict';
import*as T from'../../vendor/three.module.min.js';
import{FACTION_NAMES,FACTION_IDS,canonicalFaction,factionsOpposed,GUILD_FACTIONS,GUILD_SHIP_PREFERENCES,preferredNpcHull,migrateFactionTags}from'../../src/game/factions.js';
import{LOCATIONS,SHIPS}from'../../src/game/data.js';import{createNewSave,hydrateSave,SAVE_VERSION}from'../../src/game/save.js';import{HULL_HARDPOINTS,OUTFIT_ITEMS,itemFitsMount}from'../../src/game/outfitting.js';import{createEnemyLoadout,HULL_NPC_FITS}from'../../src/game/enemyLoadouts.js';import{paintShipMaterial}from'../../src/game/shipLivery.js';import{fixture}from'../helpers/session.mjs';import{GameUI}from'../../src/game/ui.js';import{setLanguage}from'../../src/game/i18n.js';
test('four political factions own locations; guilds have independent affiliation, presence and valid ship preferences',()=>{
 assert.deepEqual(Object.keys(FACTION_NAMES),['concord','alliance','independents','pirates']);for(const l of Object.values(LOCATIONS)){assert.ok(FACTION_IDS.includes(l.faction),l.id);for(const g of l.guilds??[]){assert.equal(GUILD_FACTIONS[g],'independents');assert.ok(l.guildPresence[g]>0);}}
 assert.deepEqual(GUILD_SHIP_PREFERENCES.bounty,['demon','lancer','legionary']);for(const ids of Object.values(GUILD_SHIP_PREFERENCES))for(const h of ids)assert.ok(SHIPS[h]);assert.equal(LOCATIONS.vesper.faction,'independents');assert.equal(LOCATIONS['league-yard'].faction,'alliance');assert.equal(LOCATIONS.blackglass.faction,'pirates');assert.ok(LOCATIONS.vesper.guildPresence.mining>.75);
});
test('old faction standings, active contracts and ledgers migrate once without losing guild progress',()=>{
 const s=createNewSave(88,{tutorial:false});s.version=18;s.player.reputation={concord:25,'frontier-league':18,'free-merchants':36,'frontier-miners':12,'salvage-union':-6,'red-talons':-55};s.player.guildRep={merchant:41,bounty:72,mining:15,salvage:38,syndicate:9};s.player.guildRank={merchant:1,bounty:2,mining:0,salvage:1,syndicate:0};s.player.shipId='mule';s.player.ownedShips=['mule'];s.activeMissions=[{id:'legacy',kind:'delivery',origin:'helix',destination:'vesper',faction:'free-merchants',guild:'merchant',commodity:'food',quantity:1,reward:1000,deposit:0,guildRep:2,deadline:1000}];s.world.sortieHistory=[];const before=JSON.stringify(s),a=hydrateSave(s),b=hydrateSave(JSON.parse(JSON.stringify(a)));assert.equal(JSON.stringify(s),before);assert.deepEqual(a.player.reputation,{concord:25,alliance:18,independents:14,pirates:-55});assert.deepEqual(a.player.reputation,b.player.reputation);assert.deepEqual(a.player.guildRep,s.player.guildRep);assert.deepEqual(a.player.guildRank,s.player.guildRank);assert.equal(a.activeMissions[0].faction,'independents');assert.equal(a.player.shipId,'mule');assert.equal(a.version,SAVE_VERSION);
 const ledger={startSnapshot:{reputation:s.player.reputation},reputationDelta:{'free-merchants':2,'frontier-miners':3,'salvage-union':-1,'frontier-league':5}};migrateFactionTags(ledger);assert.deepEqual(ledger.startSnapshot.reputation,a.player.reputation);assert.deepEqual(ledger.reputationDelta,{concord:0,alliance:5,independents:4,pirates:0});
 assert.equal(canonicalFaction('frontier-league'),'alliance');assert.equal(canonicalFaction('salvage-union'),'independents');
});
test('stock fits keep their guns, magazines and flight stats across pilot tiers',()=>{
 for(const id of Object.keys(SHIPS)){
  assert.ok(HULL_NPC_FITS[id],id);
  const baseline=createEnemyLoadout({hullId:id,role:'patrol',pilot:{tier:'novice'}},0);
  for(const tier of ['novice','veteran','ace'])for(const index of [0,1,3,17]){
   const f=createEnemyLoadout({hullId:id,role:'patrol',pilot:{tier}},index);
   for(const key of ['guns','turrets','launchers','power','drive','defense','racks'])assert.deepEqual(f[key],baseline[key],id);
   const computer=['demon','talon'].includes(id)&&tier!=='novice'&&index%4===0;
   const utility=[...baseline.utility],stats={...baseline.stats};
   if(computer){
    utility[utility.indexOf(null)]='fire-control';
    stats.fireControlTier=1;
    stats.equipmentMass+=OUTFIT_ITEMS['fire-control'].mass;
    stats.assistMultiplier=OUTFIT_ITEMS['fire-control'].effects.assistMultiplier;
   }
   assert.deepEqual(f.utility,utility,id);assert.deepEqual(f.stats,stats,id);
   for(const k of ['guns','turrets','launchers','power','drive','defense','utility'])
    f[k].forEach((item,i)=>{if(item)assert.ok(itemFitsMount(OUTFIT_ITEMS[item],HULL_HARDPOINTS[id][k][i]),id+' '+k+' '+item);});
   assert.ok(Number.isFinite(f.stats.maxSpeed));assert.ok(f.missiles>=0);assert.match(f.fitId,/standard/);
  }
 }
 const custom=createEnemyLoadout({hullId:'talon'},0,{guns:['ripper',null,'ion-blaster'],turrets:[],launcher:'seeker',missiles:2});assert.deepEqual(custom.guns,['ripper',null,'ion-blaster'],'gun slots keep their authored positions and unused bays');assert.equal(custom.missiles,2);assert.deepEqual(custom.racks,[{index:0,launcher:'seeker',itemId:'seeker-launcher',missiles:2}]);assert.equal(custom.fitId,'scenario');
});
test('local pirates fly Balor, Morrigan, Badb or Cethlenn; independent hunters never acquire an unprovoking player',()=>{
 const s=fixture();s.arena=undefined;s.save.player.dockedAt=undefined;s.canSee=()=>true;s.shipTracksPlayer=()=>true;s.deferentialPilot=()=>false;
 for(let i=0;i<12;i++)for(const role of ['pirate','escort','bounty']){const p=s.spawnShip(role,[500+i*30,0,0],undefined,undefined,undefined,{faction:'pirates'});assert.ok(['scrapper','demon','jackal','maul'].includes(p.hullId));assert.ok(p.hostile);}
 s.ships=[];const hunters=[];for(let i=0;i<3;i++)hunters.push(s.spawnShip('bounty',[0,0,50+i*20]));assert.ok(hunters.every(h=>['demon','lancer','legionary','jackal'].includes(h.hullId)));for(const h of hunters){assert.equal(h.faction,'independents');assert.equal(h.guild,'bounty');assert.equal(h.hostile,false);assert.equal(h.dark,false);s.resolveShipTarget(h);assert.notEqual(h.targetId,'player');assert.equal(h.mugCapable,false);}
 const warrant=s.spawnShip('bounty',[0,0,240],'warrant',undefined,undefined,{faction:'pirates'});assert.equal(warrant.dark,false);assert.equal(warrant.guild,undefined);assert.ok(['scrapper','demon','jackal','maul'].includes(warrant.hullId));
 const traffic=s.leagueTrafficOptions('bounty','rook',()=>.99);assert.equal(traffic.faction,'independents');assert.equal(traffic.guild,'bounty');assert.equal(traffic.hullId,'jackal');
 const pirate=s.spawnShip('pirate',[0,0,180]);pirate.position[2]=180;s.resolveShipTarget(hunters[0]);assert.equal(hunters[0].targetId,pirate.id);assert.ok(s.projectileCanHitShip({ownerId:hunters[0].id,faction:'independents'},pirate));
 for(const [faction,allowed]of[['concord',['talon','blade','vanguard']],['alliance',['legionary','speedster','andromeda','lancer']]])for(let i=0;i<20;i++)assert.ok(allowed.includes(preferredNpcHull(faction,'patrol',i)));
});
test('independent affiliation stays unpainted while political liveries and opponents remain distinct',()=>{
 const m=new T.MeshStandardMaterial({map:new T.Texture()}),before=m.onBeforeCompile;assert.equal(paintShipMaterial(m,'independents',new T.Matrix4(),'lancer'),false);assert.equal(m.onBeforeCompile,before);
 assert.ok(paintShipMaterial(m,'alliance',new T.Matrix4(),'legionary'));assert.equal(m.userData.livery,'alliance');
 const pirate=new T.MeshStandardMaterial({map:new T.Texture()});assert.ok(paintShipMaterial(pirate,'pirates',new T.Matrix4(),'legionary'));assert.equal(pirate.userData.livery,'pirates');
 assert.ok(factionsOpposed('concord','alliance'));assert.ok(factionsOpposed('pirates','independents'));assert.equal(factionsOpposed('independents','concord'),false);assert.equal(factionsOpposed('independents','alliance'),false);
});
test('guild terminal displays independent affiliation, strong local presence and preferred hulls in both languages',()=>{
 const ui=Object.create(GameUI.prototype);ui.save=createNewSave(88,{tutorial:false});ui.save.player.dockedAt='rook';ui.localGuildIds=()=>['bounty'];ui.guildRepresentative=()=>undefined;ui.renderBountyRegistry=()=>'';for(const lang of ['en','de']){setLanguage(lang);const html=ui.renderGuilds();for(const id of GUILD_SHIP_PREFERENCES.bounty)assert.ok(html.includes(SHIPS[id].name));assert.match(html,lang==='en'?/Independent guild/:/Unabhängige Gilde/);}setLanguage('en');
});

test('standings show the inclusive relation and hull gates and the next earned guild rank',()=>{
 setLanguage('en');
 const save=createNewSave(88,{tutorial:false}),ui=Object.create(GameUI.prototype);ui.save=save;
 Object.assign(save.player.reputation,{alliance:-1,concord:30,pirates:-30,independents:-29});
 Object.assign(save.player.guildRep,{merchant:43,bounty:145});Object.assign(save.player.guildRank,{merchant:1,bounty:3});
 const html=ui.renderStandings();
 for(const standing of ['Wary · −1','Friendly · +30','Hostile · −30','Neutral · −29','Next rank · Broker','43 / 65','Warrant Marshal','MAXIMUM STANDING'])assert.ok(html.includes(standing),standing);
 assert.equal((html.match(/role="meter"/g)??[]).length,4);
 save.player.reputation.alliance=0;assert.ok(ui.renderStandings().includes('Neutral · 0'));
});
