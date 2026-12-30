// The review runs in a private storage namespace. Never read or replace a
// real career, including on an automatic save or a page visibility change.
const url = new URL(location.href), params = url.searchParams, lang = params.get('lang') === 'en' ? 'en' : 'de';
const pick = (de,en) => lang === 'de' ? de : en;
const memory = new Map([
    ['voidrunner-lang',lang],
    ['wws-touch-guide-v2','1'],
    ['void-privateer-settings-v1',JSON.stringify({ language: lang, music: 0, effects: 0 })]
]);
Storage.prototype.getItem = key => memory.get(String(key)) ?? null;
Storage.prototype.setItem = (key,v) => memory.set(String(key),String(v));
Storage.prototype.removeItem = key => { memory.delete(String(key)); };
Storage.prototype.clear = () => memory.clear();
const scenes = {
    courier: [pick('Der Kurier','The courier'),pick('Folge der Trümmerspur. Nähere dich der Pipit auf 145 km.','Follow the debris. Pass within 145 km of Pipit.')],
    pallet: [pick('Versiegelte Fracht','Sealed cargo'),pick('Schieße auf die Klammern oder halte den Schalter für Bordstrom.','Shoot the clamps or hold the drive switch to supply power.')],
    approach: [pick('Sternwarte über Tern','Observatory above Tern'),pick('Flieg durch den Wartungsgang. Das Relais sitzt an der Seitenwand.','Enter the maintenance gallery. Look for the wall relay.')],
    lab: [pick('Larkspur · Stromausfall','Larkspur · Blackout'),pick('Halte J oder den Schalter über dem Radar. Achte auf die Beleuchtung.','Hold J or the switch above the radar. Watch the lights come on.')],
    carrier: [pick('Der Träger','The carrier'),pick('Flieg durch den Riss im Hangardach. Der Tresor liegt am Rand.','Fly through the breach in the hangar roof. The safe is off to one side.')],
    archive: [pick('46 Nachrichten','46 messages'),pick('Öffne das Archiv. Wähle im Logbuch, wer die Aufnahmen bekommt.','Open the archive. Choose who gets the recordings in your journal.')],
    delivery: [pick('Übergabe in Cairn','Delivery at Cairn'),pick('Lies die Nachrichten und entscheide, ob du sie hier abgibst.','Read the messages and decide whether to entrust them to the yard.')],
    captain: [pick('Wiedersehen in Rookhaven','Back in Rookhaven'), pick('Sprich in der Bar mit Sofie Marchetti. Im Hafenfunk meldet Vesper eine ausgebliebene Lieferung.','Catch up with Sofie Marchetti in the bar. Check the wire for a missing delivery at Vesper.')],
    rival: [pick('Alte Rechnung','An old score'), pick('Ash Moth ist dir beim letzten Mal entwischt. Diesmal kommt Verstärkung mit.','Ash Moth escaped your first fight. This time there’s a second ship.')],
    drive: [pick('Treffer am Heck','A hit to the stern'), pick('Gib Schub. Flieg dann fünf Sekunden ohne Nachbrenner oder Waffen. Öffne das linke Display.','Accelerate, then give the bypass five seconds without boost or weapons. Open the left display.')],
    guns: [pick('Defekte Kanone','A damaged gun'), pick('Halte den Abzug. Eine Kanone lädt langsamer nach. Lass los, um sie zu stabilisieren.','Hold the trigger. One gun cycles slowly. Let go to let the bypass engage.')],
    radar: [pick('Aussetzer auf dem Radar','Radar dropout'), pick('Achte auf den fernen Kontakt. Ein Radarimpuls funktioniert weiterhin.','Watch the distant contact. You can still send a radar pulse.')],
    hunters: [pick('Concord fängt dich ab','Concord intercept'), pick('Flieg quer zur Patrouille. Ein Pilot setzt nach, der andere schneidet dir den Weg ab.','Cross their flight path. One pilot pursues as the other cuts ahead.')],
    shakedown: [pick('Überfall der Talons','Talon shakedown'), pick('Halte die Eskorte im Blick, während der Anführer Geld fordert.','Watch the escorts move wide while their leader makes a demand.')],
    league: [pick('Deckung der Grenzliga','League cover'),pick('Ein Pilot nimmt einen angeschlagenen Kameraden in Schutz.','Watch the patrol turn on a pirate who hit their wingman.')],
    drift: [pick('Trainingsflug','Practice flight'),pick('Starte mit abgeschaltetem Transponder. Die Instrumente zeigen dir das nächste Ziel und die passende Aktion.','Start with your transponder off. Watch the instruments for the next destination and available action.')],
    aftermath: [pick('Nach dem Gefecht','After the guns fall silent'), pick('Beobachte die Patrouille und die Rettungskapseln. Lass die Waffen ruhen.','Watch the patrol and escape pods. Give them room, and hold your fire.')],
};
const panel = document.querySelector('#dispatch'), ready = document.querySelector('#ready');
const requested = params.get('scene');
function index() {
    panel.querySelector('h1').textContent=pick('Testflüge','Test flights');
    ready.textContent=pick('Eigener Teststand. Dein Karrierespielstand bleibt unberührt.','These flights use a separate save. Your career is untouched.');
    const sections={
        courier:pick('Nach dem Signalton · Erkundung','After the Tone · Exploration'),
        captain:pick('Wiederkehrende Begegnungen','Returning encounters'),
        drive:pick('Bordsysteme','Fighter damage'),
        hunters:pick('Staffeltaktik','Squadron tactics'),
        drift:pick('The Drift','The Drift'),
        aftermath:pick('Nach dem Gefecht','Combat aftermath')
    };
    for (const [id,[title,body]] of Object.entries(scenes)) {
        if (sections[id]) {
            const h=document.createElement('h2');
            h.textContent=sections[id];panel.querySelector('nav').append(h);
        }
        const a=document.createElement('a'),strong=document.createElement('b');
        const href = new URL(location.href);
        href.searchParams.set('scene',id);a.href=href;strong.textContent=title;
        a.append(strong,document.createTextNode(body));panel.querySelector('nav').append(a);
    }
    const a=document.createElement('a');
    url.searchParams.set('lang',pick('en','de'));a.href=url.href;a.textContent=pick('English','Deutsch');
    panel.querySelector('footer').append(pick('Mit „Zurück“ zur Auswahl.  ','Use Back to return here.  '),a);
}
async function waitFor(fn) {
    const end=performance.now()+90000;
    while (!fn()) {
        if (performance.now()>end) throw Error('Flight startup timed out');
        await new Promise(resolve=>setTimeout(resolve,70));
    }
}
async function portSave() {
    const {createNewSave}=await import('../../../src/game/save.js');
    const {convoyLost}=await import('../../../src/game/marketEvents.js');
    const {CAREER_KEY}=await import('../../../src/game/storageKeys.js');
    const save=createNewSave(4242,{tutorial:false});
    const {world, player}=save;
    save.story.awaitingSurvey=false;
    Object.assign(save.settings,{language:lang,music:0,effects:0});
    if (requested === 'delivery') {
        player.dockedAt=player.navTargetId='cairn';
        world.nightMail={seen:['pipit','lab','safe'],recorder:true,key:true,archive:true,clamps:0};
        memory.set(CAREER_KEY,JSON.stringify(save));
        return;
    }
    delete player.dockedAt;
    world.time=100;
    world.market.vesper.machinery.supply=40;
    convoyLost({save}, {variant:'drover',role:'trader',name:'Long Haul',hull:0,cargo:{machinery:12},schedule:{destinationId:'vesper'}});
    world.time=400;
    player.dockedAt=player.navTargetId='rook';
    world.captains=[{key:'MV Silent Orbit',name:'MV Silent Orbit',vessel:'MV Silent Orbit',
        system:'helios-verge',voiceId:'announcer-b',portraitIndex:3,hullId:'mule',person:'Sofie Marchetti',
        port:'rook',how:'pirates',good:'water',worn:true,at:100,state:'ready',heard:{}}];
    memory.set(CAREER_KEY,JSON.stringify(save));
}
async function flight() {
    const T = await import('three');
    const {MAIL_SITES,carrierPoint} = await import('../../../src/game/nightMailSites.js');
    const {DEFAULT_NAV_LOCATION_BY_SYSTEM} = await import('../../../src/game/data.js');
    panel.querySelector('h1').textContent=scenes[requested][0];
    ready.textContent=pick('Flugsysteme werden vorbereitet …','Preparing flight…');
    const combat = new Set(['rival','hunters','shakedown','league','aftermath']).has(requested);
    if (combat) {
        const test = new URL(location.href);
        test.searchParams.set('test','combat');
        test.searchParams.set('scene',requested==='league'?'raid2':requested);
        test.searchParams.set('seed','718');
        history.replaceState(null,'',test);
    }
    const port = requested === 'captain' ? 'rook' : requested === 'delivery' ? 'cairn' : null;
    if (port) await portSave();
    await import('../../../src/main.js');
    const back=()=>location.assign(url.pathname+'?lang='+lang);
    if (combat) {
        await waitFor(()=>window.__COMBAT_TEST_READY__);
        history.replaceState(null,'',url);
        const rt=window.__VOID_PRIVATEER__.getRuntime();
        rt.audio.setVolumes(0,0);
        rt.ui.actions.quitToTitle=back;
        if(requested==='league') {
            const pirate=rt.ships.find(h=>h.role==='pirate' && h.faction==='pirates');
            const add=x=>rt.spawnShip('patrol',pirate.position.map((v,i)=>v+[x,0,290][i]),
                undefined,undefined,{tier:'veteran', temperament:'steady'},
                {faction:'alliance',hullId:'legionary',placed:true});
            add(115);
            const ally=add(-65);
            rt.damageShip(ally,ally.shield+2,pirate.id,ally.position,{},pirate.position,true);
        }
        // Face the opening, wherever the seeded flight entered.
        const first=rt.ships.find(h=>h.hostile && !h.derelict) ?? rt.ships[0];
        if (first && requested!=='aftermath') {
            const player=rt.save.player;
            const aim=new T.Vector3(...first.position).sub(new T.Vector3(...player.position)).normalize();
            player.rotation.splice(0,4,...new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),aim).toArray());
            rt.resetPlayerInterpolation(true);
        }
        panel.hidden=true;
        window.frontierReview={ready:true};
        return;
    }
    const button = id => document.querySelector('[data-ui-command="'+id+'"]');
    await waitFor(()=>window.__VOID_PRIVATEER__ && button('new'));
    if(requested==='drift') {
        button('multiplayer').click();
        for (const id of ['drift','drift-practice']) {
            const item=()=>document.querySelector('[data-match-action="'+id+'"]');
            await waitFor(()=>item() && !item().disabled);
            item().click();
        }
        await waitFor(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0);
        panel.hidden=true;window.frontierReview={ready:true};
        return;
    }
    if (port) {
        await waitFor(()=>!button('resume').hidden);
        button('resume').click();
        await waitFor(()=>window.__VOID_PRIVATEER__.getRuntime()?.save.player.dockedAt===port
            && document.querySelector('#loading-screen').classList.contains('is-hidden'));
        const rt=window.__VOID_PRIVATEER__.getRuntime();
        rt.ui.actions.quitToTitle=back;
        if (requested === 'captain') rt.ui.switchToTerminal('bar');
        else {
            rt.ui.shipMenuTab='journal';rt.ui.showShipMenu();
            document.querySelector('[data-exploration-action="mail-cairn"]')?.scrollIntoView({block:'center'});
        }
        panel.hidden=true;window.frontierReview={ready:true};
        return;
    }
    button('new').click();
    await waitFor(()=>button('skip-new-career'));button('skip-new-career').click();
    await waitFor(()=>window.__VOID_PRIVATEER__.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
    const rt=window.__VOID_PRIVATEER__.getRuntime(),p=rt.save.player,w=rt.save.world;
    rt.audio.setVolumes(0,0);
    rt.save.story.awaitingSurvey=false;
    const modal=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(rt.ui),'isModalOpen').get;
    Object.defineProperty(rt.ui,'isModalOpen',{get(){return !panel.hidden||modal.call(this);}});
    for(const name of ['updateDynamicEncounters','updateBountySpawns','updateStationTraffic','updateCapitalTraffic','spawnInitialTraffic'])rt[name]=()=>{};
    await rt.launch();rt.ships.length=0;
    rt.ui.hideShipMenu();
    rt.ui.actions.quitToTitle=back;
    if (['drive','guns','radar'].includes(requested)) {
        const {WEAPONS}=await import('../../../src/game/weapons.js');
        p.currentTargetId=undefined;
        p.shield=0;
        p.velocity.fill(0);p.angularVelocity.fill(0);p.throttle=0;
        const world=offset=>new T.Vector3(...offset).applyQuaternion(new T.Quaternion(...p.rotation))
            .add(new T.Vector3(...p.position)).toArray();
        const [from,at]={
            guns:[[-.4,0,-80],[-.3,0,-6]], drive:[[.5,0,80],[.5,0,6]], radar:[[80,0,0],[3,0,0]]
        }[requested];
        if (requested==='radar') {
            // A still, broadcasting contact in the intermittent band.
            const patrol=rt.spawnShip('patrol',world([0,0,-720]),undefined,undefined,
                {tier:'veteran',temperament:'steady'},{hullId:'talon',placed:true,physical:true});
            patrol.dark=false;
            patrol.playerSensorAwareness=1;
            patrol.velocity.fill(0);
            patrol.task={kind:'guard',position:patrol.position.slice()};
            w.inspectionHoldUntil=w.time+30;
        }
        rt.damagePlayer(rt.playerStats().hull*.48,'weapons fire',true,WEAPONS.pulse,world(at),world(from));
        rt.resetPlayerInterpolation(true);
        panel.hidden=true;window.frontierReview={ready:true};
        return;
    }
    const add=(a,b)=>a.map((v,i)=>v+b[i]);
    async function stage(id) {
        const {pipit,pallet,lab,safe}=MAIL_SITES;
        const [site,from,aim] = {
            courier:[pipit,add(pipit.position,[-84,60,282]),add(pipit.position,[40,-10,35])],
            pallet:[pallet,add(pallet.position,[33,16,49])],
            approach:[lab,lab.surfaceArrival,add(lab.position,[-38,20,0])],
            lab:[lab,add(lab.position,[-38,20,-55])],
            carrier:[safe,safe.surfaceArrival],
            archive:[safe,carrierPoint([.15,-.019,.005])],
        }[id];
        panel.hidden=false;
        rt.ui.hideShipMenu();
        if (p.systemId!==site.systemId) {
            p.systemId=site.systemId;rt.renderer.setSystem(p.systemId);rt.activeInstanceId=undefined;
        }
        p.navTargetId=DEFAULT_NAV_LOCATION_BY_SYSTEM[p.systemId] || (p.systemId==='crosswind'?'march-lantern-promenade':'cairn');
        p.position.splice(0,3,...from);
        p.velocity.fill(0);p.angularVelocity.fill(0);p.throttle=0;
        const forward=new T.Vector3(...(aim??site.position)).sub(new T.Vector3(...from)).normalize();
        p.rotation.splice(0,4,...new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),forward).toArray());
        if (w.combatWrecks?.['wreck-pipit-freight']) {
            delete w.combatWrecks['wreck-pipit-freight'];
            rt.renderer.removeCombatLootNode?.('wreck-pipit-freight');
            rt.wreckNodes = rt.wreckNodes.filter(n => n.id !== 'wreck-pipit-freight');
        }
        w.nightMail={seen:[],recorder:site===lab||site===safe,key:site===safe,archive:false,clamps:0};
        rt.initNightMail();
        rt.resetPlayerInterpolation(true);rt.updateActiveInstance(true);rt.obstacleGridBuiltAt=-Infinity;
        rt.nextMailSweep=0;
        rt.updateNightMail();
        if (!rt.selectMail(site.id)) throw Error('Contact not available at '+id);
        rt.warmMailArt(p.position);
        await rt.mailArtReady;
        if(!rt.mailArt)throw Error('Missing discovery art');
        rt.nextEncounterAt=Infinity;
        rt.simAccumulator=0;
        panel.hidden=true;
        return id;
    }
    await stage(requested);
    window.frontierReview={ stage, ready:true };
}
if (Object.hasOwn(scenes,requested)) flight().catch(e=>{ready.textContent=e.message; console.error(e);window.reviewError=e.stack;});
else index();
