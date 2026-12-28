// Run from the checkout. All storage is private to this document. Install
// the replacements before loading even the first game module.
function temporaryStorage() {
    const slots=new Map();
    return {
        getItem:key=>slots.get(String(key))??null,
        setItem:(key,value)=>slots.set(String(key),String(value)),
        removeItem:key=>slots.delete(String(key)),
        clear:()=>slots.clear(),
        key:i=>[...slots.keys()][i]??null,
        get length(){return slots.size;}
    };
}
for(const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{value:temporaryStorage()});

const url=new URL(location.href), de=(url.searchParams.get('lang')||navigator.language).startsWith('de');
const lang=de?'de':'en', say=(en,ger)=>de?ger:en;
const launcher=document.querySelector('#launcher main');
const groups=[
    [say('A question of trust','Vertrauenssache'),[
        ['concord',say('Concord Customs','Concord-Zoll'),say('You know the patrol. Three tonnes are missing from your manifest.','Die Streife kennt dich. Drei Tonnen fehlen auf deiner Frachtliste.')],
        ['customs-a',say('Mid-scan · Open Vigil','Während des Scans · Open Vigil'),say('Two patrol ships. Ask to declare cargo, then offer the officer money.','Zwei Schiffe der Streife. Frage, ob du Fracht nachmelden kannst, und biete dann Geld an.')],
        ['customs-b',say('Mid-scan · Second watch','Während des Scans · Zweite Schicht'),say('Same cargo, a different watch. Try the same offer.','Gleiche Fracht, andere Schicht. Versuch es mit demselben Angebot.')],
        ['statement',say('A private message','Persönliche Post'),say('A later stop at Rookhaven. Someone has been looking for you.','Später auf Rookhaven. Jemand sucht dich.')],
        ['clinic',say('The Blackglass run','Kurs auf Blackglass'),say('You rescued a shuttle pilot at Redwake. Now you’re flying medical supplies.','Du hast bei Redwake einen Piloten gerettet. Jetzt hast du Verbandszeug an Bord.')],
        ['alliance',say('Frontier League','Grenzliga'),say('A patrol is looking for a missing shipment.','Eine Patrouille sucht eine vermisste Lieferung.')],
        ['independents',say('Port warden','Hafenaufsicht'),say('Your transponder is off. There’s a queue at the port.','Dein Transponder ist aus. Am Hafen stauen sich die Frachter.')]
    ]],
    [say('Before you sign','Vor der Zusage'),[
        ['mara-bell-2','Lene',say('Mara sent a cheque for the work.','Mara hat einen Scheck geschickt.')],
        ['foundry-audit-3',say('Night shift','Nachtschicht'),say('An apprentice pulls you aside before her exam.','Eine Auszubildende nimmt dich vor der Prüfung beiseite.')],
        ['paul-tag-2','Paul',say('The tug’s former owner has a request.','Die frühere Besitzerin des Schleppers hat eine Bitte.')],
        ['mourning-ledger-3','Nell',say('Six crew members. Two ports.','Sechs Besatzungsmitglieder. Zwei Häfen.')],
        ['rin-film-2','Rin',say('The sports desk wants two photos.','Die Sportredaktion will zwei Fotos.')],
        ['quiet-signal-3','Tessa',say('A voice on a recording.','Eine Stimme auf einer Aufnahme.')],
        ['cinder-crown-3','Cinder',say('A small favour for the visiting team.','Ein Gefallen für die Gäste.')]
    ]],
    [say('Familiar faces','Bekannte Gesichter'),[
        ['helix',say('Opening time','Schichtbeginn'),say('Drop by Mara’s bar after the refit.','Schau nach dem Umbau in Maras Bar vorbei.')],
        ['wire',say('Back at Helix','Zurück auf Helix'),say('Open dispatches after the rescue.','Lies nach der Rettung die Meldungen.')],
        ['cover','Bright Mercy',say('Keep your transponder on. A radar pulse brings help sooner.','Lass den Transponder an. Mit einem Radarimpuls kommt die Hilfe früher.')],
        ['reel',say('A recording for Ben','Eine Aufnahme für Ben'),say('Can the class hear your recording?','Darf die Klasse deine Aufnahme hören?')],
        ['knocks',say('Two knocks','Zweimal klopfen'),say('Play the recording and decide who gets it.','Hör dir die Aufnahme an und entscheide, wer sie bekommt.')],
        ['draw',say('Fly the intercept','Abfangmanöver'),say('Order your wingmate to draw fire.','Gib deiner Staffel den Befehl „Feuer ziehen“.')]
    ]],
    [say('On the emergency band','Auf der Notfrequenz'),[
        ['behind-bulkhead','Cold Harbor',say('Two people need help. Who do you reach first?','Zwei Menschen brauchen Hilfe. Wen rettest du zuerst?')],
        ['dump-ore','Lantern',say('Two miners are calling for help.','Zwei Bergleute rufen um Hilfe.')],
        ['prize-crew','Bright Mercy',say('A freighter reports engine trouble.','Ein Frachter meldet einen Antriebsschaden.')],
        ['false-claim','Marrow & Gannet',say('Two crews claim the same wreck.','Zwei Crews erheben Anspruch auf dasselbe Wrack.')],
        ['someone-inside','Blue Hour',say('Two cables pull the wreck in opposite directions.','Zwei Seile ziehen in entgegengesetzte Richtungen.')],
        ['relief-seals','Ember',say('A crew has lost its cargo.','Eine Crew hat ihre Ladung verloren.')]
    ]],
    [say('After the job','Nach dem Auftrag'),[
        ['azure','Azure',say('A photograph from the race.','Ein Foto vom Rennen.')],
        ['rook','Rook',say('Who gets to land Paul’s tug?','Wer darf Pauls Schlepper landen?')],
        ['cairn','Cairn',say('There’s news about the Nell.','Es gibt Neuigkeiten von der Nell.')],
        ['nacre','Nacre',say('Look for the apprentice’s chess pieces.','Such die Schachfiguren der Auszubildenden.')],
        ['boreal-boreal','Boreal',say('Listen in when the ferry comes home.','Hör zu, wenn die Fähre zurückkommt.')],
        ['blackglass','Blackglass',say('Can the fans still spell CINDER?','Sitzen die Cinder-Fans in der richtigen Reihenfolge?')],
        ['unmoored-assembly','Unmoored Assembly',say('What grew from the orange seeds?','Was ist aus den Orangenkernen geworden?')]
    ]]
];
const route=(scene,language=lang)=>url.pathname+'?lang='+language+(scene?'&scene='+scene:'');
const selected=groups.flatMap(([,items])=>items).find(([id])=>id===url.searchParams.get('scene'));
document.documentElement.lang=lang;
if(!selected) {
    launcher.innerHTML=`<header><b>WILD WILD SPACE · PASS G</b>
      ${['en','de'].map(l=>`<a href="${route('',l)}" ${l===lang?'aria-current="true"':''}>${l.toUpperCase()}</a>`).join('')}</header>
      <h1>${say('After the call','Nach dem Funkruf')}</h1>
      <p>${say('Each scene starts with its own temporary save. Reload to try again or go back to choose another scene.',
        'Jede Szene hat einen eigenen Spielstand auf Zeit. Lade die Seite für einen neuen Versuch neu. Mit „Zurück“ kommst du zur Auswahl.')}</p>
      ${groups.map(([group,items])=>`<h2>${group}</h2><nav>${items.map(([id,title,copy])=>`<a href="${route(id)}"><strong><b>${title}</b><small>${copy}</small></strong></a>`).join('')}</nav>`).join('')}`;
} else {
    launcher.querySelector('h1').textContent=selected[1];
    const status=document.createElement('p');
    status.textContent=say('Preparing flight…','Flug wird vorbereitet…');
    launcher.append(status);
    window.addEventListener('keydown',e=>{if(e.key==='F8')location.replace(route(''));});
    try {
        await start(selected[0]);
        launcher.parentElement.remove();
        document.documentElement.dataset.ready=selected[0];
    } catch (error) {
        console.error(error);
        status.className='error';
        status.textContent=String(error.message??error);
    }
}

async function start(id) {
    const {LANGUAGE_KEY,SETTINGS_KEY}=await import('../../../src/game/storageKeys.js');
    localStorage.setItem(LANGUAGE_KEY,lang);
    localStorage.setItem(SETTINGS_KEY,JSON.stringify({language:lang,music:.15,effects:.42,voices:1}));
    const {createNewSave,saveGame}=await import('../../../src/game/save.js');
    const {LOCATIONS}=await import('../../../src/game/data.js');
    const {startMarketEvent}=await import('../../../src/game/marketEvents.js');
    const {SITUATIONS}=await import('../../../src/game/distressSituations.js');
    const save=createNewSave(id==='customs-b'?6:42,{tutorial:false}), {world:w,player:p}=save;
    const {LOCAL_CONTRACT_CATALOG}=await import('../../../src/game/localContracts.js');
    const contract=LOCAL_CONTRACT_CATALOG.find(c=>c.id===id);
    w.time=428;
    const ports={
        helix:['mara-bell-2','partners'],azure:['rin-film-2','tie'],rook:['paul-tag-2','call'],
        cairn:['mourning-ledger-3','union'],nacre:['foundry-audit-3','erase'],blackglass:['cinder-crown-3','flag'],
        'boreal-boreal':['quiet-signal-3','private'],'unmoored-assembly':['fruit',true]
    };
    const startPort=contract?.origin??({'customs-a':'meridian-prime','customs-b':'meridian-prime',concord:'meridian-prime',alliance:'haven',independents:'bonded-pier',clinic:'cinder',statement:'rook'})[id];
    if(startPort){
        p.dockedAt=p.lastDockedAt=startPort;
        p.systemId=LOCATIONS[startPort].systemId;
        p.credits=15000;
    }
    if(contract){
        const {refreshMissionOffers}=await import('../../../src/game/missions.js');
        w.localContractProgress={[contract.chainId]:contract.stageIndex-1};
        w.sideStories={leads:{books:true,range:true,lap:true,rescue:true,echo:true},record:'saved',beacon:'saved'};
        w.localContractOffersDirty=true;
        refreshMissionOffers(save,true);
    }
    if(id==='statement'){
        const {normalizePatrolNegotiation,signPatrolManifest,settlePatrolPromise}=await import('../../../src/game/patrolRecords.js');
        const job={id:'review-run',kind:'smuggle',commodity:'arms'};
        w.patrolNegotiation=normalizePatrolNegotiation();
        save.activeMissions.push(job);
        signPatrolManifest(save,{name:'CPV Open Vigil',portraitIndex:1},{faction:'concord',smuggledCrates:[{missionId:job.id}]});
        settlePatrolPromise(save,job,'delivered');
        save.activeMissions.pop();
    }
    if(ports[id] || id==='wire'){
        const port=ports[id]?id:'helix';
        p.dockedAt=p.lastDockedAt=port;
        p.systemId=LOCATIONS[port].systemId;
        const [key,path]=ports[port];
        w.sideStories={visits:{[port]:2},[key]:path};
        if(port==='helix')startMarketEvent(w,'festival','helix');
        if(port==='blackglass')startMarketEvent(w,'blockade','blackglass');
    }
    if(['reel','knocks','wire','draw'].includes(id))await setWing(save,id);
    if(['cover','wire'].includes(id)){
        w.captains=[{state:'ready',at:320,key:'mercy',name:'Leonie Marsh',vessel:'Bright Mercy',
            hullId:'mule',system:p.systemId,voiceId:'announcer-b',portraitIndex:0}];
        w.distress={history:[{port:'helix',id:'review-mercy',variant:'trap',setup:0,at:320,
            situation:'prize-crew',ending:'prize-freed',outcome:'rescued',reward:1100}]};
    }
    if(!saveGame(save))throw Error('Could not prepare the temporary career.');
    await import('../../../src/main.js');
    const game=window.__VOID_PRIVATEER__;
    await game.resume();
    const s=game.getRuntime();
    if(!s)throw Error('No flight session.');
    if(contract){
        s.ui.switchToTerminal('bar','missions');
        if(!s.save.world.offers[contract.origin]?.some(o=>o.id===id) || !s.ui.openStoryTerms(id))throw Error('Missing contract '+id);
        return;
    }
    if(id==='statement'){
        s.ui.root.querySelector('[data-ui-command="port-wire"]').click();
        return;
    }
    if(ports[id])return s.ui.switchToTerminal('bar');
    if(id==='wire')return;
    if(id==='reel'||id==='knocks')return s.ui.switchToTerminal('bar','crew');
    await s.launch();
    const end=performance.now()+45000;
    while(s.playerDocking || s.save.player.dockedAt || s.ui.launchBlocked?.() || !s.flightPrepared ||
        !document.querySelector('#loading-screen').classList.contains('is-hidden')){
        if(performance.now()>end)throw Error('Launch did not finish.');
        await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    s.ships=s.ships.filter(h=>h.crewPilot);
    const player=s.save.player;
    player.position=[10000,0,10000];player.velocity=[0,0,0];player.throttle=0;
    player.rotation=[0,0,0,1];
    s.resetPlayerInterpolation(true);
    for(const wing of s.ships){
        wing.position=[10050,8,10020];wing.rotation=[0,0,0,1];wing.velocity=[0,0,0];
        wing.prevPosition?.set(wing.position);wing.prevRotation?.set(wing.rotation);
    }
    if(SITUATIONS[id]){
        const {variant,setup}=SITUATIONS[id];
        if(!s.debugStartDistress(variant,setup,{situation:id,seed:718,position:[10000,0,9300]}))throw Error(id);
        const active=s.save.world.distress.active;
        active.progress.briefedAt=s.save.world.time+1e-6;
        s.hailDistress(active);
    }else if(id==='cover'||id==='draw'){
        const pirate=s.spawnShip('pirate',[10020,0,9440],undefined,'Smiler',
            {tier:'novice',temperament:'aggressive'},{placed:true,hullId:'jackal'});
        pirate.targetId='player';pirate.playerAwareness=1;
        s.save.player.currentTargetId=pirate.id;
        s.stageRaid(pirate,[],s.careerRegionAt(player.position),pirate.aiRng,false,1);
    }else openInspection(s,id);
}

async function setWing(save,id) {
    const {crewAction,crewOffers}=await import('../../../src/game/careerCrew.js');
    const {createOutfittingState}=await import('../../../src/game/outfitting.js');
    const {normalizeEquipmentInventory}=await import('../../../src/game/equipmentInventory.js');
    const {getEffectiveShipStats}=await import('../../../src/game/shipStats.js');
    const {fillLauncherMagazines}=await import('../../../src/game/weapons.js');
    const p=save.player;
    p.shipId='lancer';p.ownedShips=['lancer','talon'];p.credits=250000;
    p.outfitting=createOutfittingState(p.ownedShips);
    p.inventory=undefined;normalizeEquipmentInventory(p);
    for(const shipId of p.ownedShips){
        const hull={...p,shipId},stats=getEffectiveShipStats(hull);
        fillLauncherMagazines(hull);
        const resources={hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity,missiles:hull.missiles,
            launcherMagazines:hull.launcherMagazines,ammo:{}};
        if(shipId===p.shipId)Object.assign(p,resources);
        else p.storedShips[shipId]={locationId:'helix',resources};
    }
    if(!crewAction(save,'hire',crewOffers(save)[1].id,'talon'))throw Error('Hire failed.');
    p.credits=18892;
    const pilot=save.wing.pilots[0];
    pilot.story={kind:id==='knocks'?'knocks':'reel',stage:id==='draw'?'flying':id==='wire'?'note':'answer',port:'helix'};
    if(id==='draw')pilot.order='breakoff';
}

function openInspection(s,id) {
    const clinic=id==='clinic';
    const midway=id==='customs-a' || id==='customs-b';
    const faction=clinic||midway?'concord':id;
    const {player:p,world:w}=s.save;
    p.credits=4200;
    p.transponder=faction!=='independents';
    p.reputation[faction]=faction==='independents'?5:38;
    if(faction==='concord'){
        const cargo=clinic?'medicine':'arms', missionId=clinic?'cinder-crown-3':'review-run';
        if(clinic)w.sideStories={leads:{rescue:true}};
        s.save.activeMissions.push({id:missionId,kind:'smuggle',status:'active',title:'Sealed run',faction:'pirates',
            guild:'syndicate',guildRep:8,destination:clinic?'blackglass':'rook',reward:3200,deposit:400,units:3,quantity:3,commodity:cargo});
        p.sealedCargo=[{missionId,smuggled:true,units:3,commodity:cargo}];
    } else if(faction==='alliance'){
        p.cargo={medicine:3};
        w.bountyKills=['Iron Jack','Red Vane'];
    }
    const ship=s.spawnShip('patrol',[10000,0,9820],undefined,undefined,{tier:'veteran',temperament:'steady'},
        {faction,hostile:false,placed:true});
    if(faction==='concord'){
        ship.name=id==='customs-b'?'CPV Second Watch':'CPV Open Vigil';
        ship.portraitIndex=1;
    }
    ship.playerAwareness=ship.playerSensorAwareness=1;
    ship.playerIdentified=p.transponder;
    if(midway){
        // Two reproducible campaign seeds. Let the ordinary hail make the
        // draw, independent of how long the device needed to launch.
        w.time=428.05;
        const wing=s.spawnShip('patrol',[10150,0,9810],undefined,'CPV Pursuit',
            {tier:'veteran',temperament:'steady'},{faction,hostile:false,placed:true});
        wing.playerAwareness=wing.playerSensorAwareness=1;
    }
    s.beginPatrolInspection(ship);
    if(midway)s.updatePatrolInspection(ship,ship.inspection.scanDuration/2,true);
    if(!s.openPatrolInspection())throw Error('Could not open the radio.');
}
