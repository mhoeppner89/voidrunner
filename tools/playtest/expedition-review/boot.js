// Standalone review flights. The game, autosaves, backups and settings in
// this document only ever see our in-memory store, including on pagehide.
const url=new URL(location.href), params=url.searchParams;
const lang=params.get('lang')==='en'?'en':'de', pick=(en,de)=>lang==='en'?en:de;
const memory=new Map([['voidrunner-lang',lang],['wws-touch-guide-v2','1'],
    ['void-privateer-settings-v1',JSON.stringify({language:lang,music:0,effects:0})]]);
Storage.prototype.getItem=key=>memory.get(String(key))??null;
Storage.prototype.setItem=(key,value)=>memory.set(String(key),String(value));
Storage.prototype.removeItem=key=>{ memory.delete(String(key)); };
Storage.prototype.clear=()=>memory.clear();

const field='mourning-line',ice='keelworks:outer-ice-belt',kestrel='kestrel-gap:kestrel-belt',mine='coppercut:crucible';
const scenes=[
    ['arrival',field,pick('Jump to the buoy','Sprung zur Boje'),pick('Press J or tap the drive. You’ll come out at North Crossing, facing the wrecks.','Drücke J oder tippe auf den Antrieb. Du kommst an der Nordpassage an und blickst auf die Wracks.'),[8000,-1500,-16800],[0,0,0]],
    ['nave',field,pick('The broken spine','Gebrochener Kiel'),pick('Fly between the ribs. Tap the drive or press J to find a buoy.','Flieg zwischen den Spanten hindurch. Mit J oder einem Tipp auf den Antrieb findest du eine Boje.'),[-795,135,210],[-727,-215,432]],
    ['undertow',field,pick('Under the battleship','Unter dem Schlachtschiff'),pick('Follow the long route in the shadow of the hull.','Folge der langen Route im Schatten des Rumpfs.'),[-1140,-1000,880],[-1476,-1170,1066]],
    ['north',field,pick('North Crossing','Nordpassage'),pick('Fly between the buoys, then line up with Helix.','Flieg zwischen den Bojen hindurch und dreh auf Helix zu.'),[0,-376,-3200],[0,-520,-4350]],
    ['charge',field,pick('Jump back to Helix','Zurück nach Helix'),pick('Charge with J or a tap. When the lights turn blue, press again to jump.','Lade die Boje mit J oder per Fingertipp. Sobald sie blau leuchtet, drücke erneut für den Sprung.'),[0,-480,-4015]],
    ['outer',field,pick('Above the wrecks','Über den Wracks'),pick('Keep flying to clear the interference. Watch for patrols. J plots the way back to a buoy.','Flieg weiter, bis der Antrieb wieder geht. Achte auf Patrouillen. J zeigt den Rückweg zur Boje.'),[2100,5010,-180],[4570,8780,-380]],
    ['hollow',field,pick('Cruiser Hollow','Kreuzermulde'),pick('Pulse the radar to find the hidden buoy behind the cruisers.','Spüre die verborgene Boje hinter den Kreuzern mit einem Radarimpuls auf.'),[900,-450,-2420],[1350,-1250,-2150]],
    ['crown','shardbelt',pick('The Shattered Crown','Die zersplitterte Krone'),pick('Lock the seam and use the mining drones.','Wähle die Ader als Ziel und setze die Bergbaudrohnen ein.'),[-308,-244,593],[-442,-124,705]],
    ['crucible',mine,pick('The Crucible','Der Schmelztiegel'),pick('Fly into the crusher. The west gallery splits to the left.','Flieg zum Brecher. Links zweigt der Weststollen ab.'),[0,90,2450],[0,0,800]],
    ['west',mine,pick('West gallery','Weststollen'),pick('Mind the machinery as you mine the glittering seam.','Achte beim Abbau der Goldader auf die Maschinen.'),[-480,30,605],[-532,65,557]],
    ['ice',ice,pick('Keelworks ice belt','Eisgürtel der Keelworks'),pick('Follow the slot between the shelves to the gold.','Folge dem Spalt zwischen den Eisplatten bis zum Gold.'),[0,40,2650],[-470,180,1840]],
    ['kestrel',kestrel,pick('Kestrel Gap','Kestrel Gap'),pick('Slip through the arches or race down the exposed centre.','Wechsle durch die Bögen die Seite oder flieg direkt durch die Mitte.'),[0,0,2800],[-450,-420,1770]],
    ['marta',field,'Quiet Marta',pick('Scan the tender. Take the locker or risk a closer look at its drive.','Scanne das Schiff. Öffne das Frachtfach oder untersuche den Antrieb aus der Nähe.')],
    ['miners','shardbelt','Ida Bell',pick('Two miners are calling for help beside a gold seam.','Zwei Bergleute rufen neben einer Goldader um Hilfe.')],
    ['prototype',field,'VX-17',pick('You have competition for the test fighter.','Auch andere haben den Versuchsjäger entdeckt.')],
    ['rivals',field,pick('Salvage rights','Bergungsrechte'),pick('Another crew is cutting into the wreck.','Eine andere Crew schneidet das Wrack auf.')],
    ['flotilla',field,pick('Silent crossing','Leise Passage'),pick('Watch the patrol pass from cover.','Beobachte aus der Deckung, wie die Patrouille vorbeizieht.')],
    ['reactor',mine,'Caldera',pick('Get behind cover between radiation bursts.','Geh zwischen den Strahlungsschüben in Deckung.')],
    ['vein',ice,'Sun Dog',pick('Follow the assay beacon to a new seam.','Folge der Erzsonde zu einer frischen Ader.')],
    ['bait',field,'Mercy Run',pick('Listen carefully to the distress call.','Hör dir den Notruf genau an.')],
];
const dispatch=document.querySelector('#dispatch'), guide=document.querySelector('#guide');
const scene=scenes.find(([id])=>id===params.get('scene'));
const targetURL=(id,language=lang)=>{
    const link=new URL(url);
    link.searchParams.set('lang',language);
    if (id) link.searchParams.set('scene',id);
    else link.searchParams.delete('scene');
    return link.href;
};
document.documentElement.lang=lang;
const toggle=dispatch.querySelector('.lang');
toggle.href=targetURL(scene?.[0],pick('de','en'));
toggle.textContent=pick('DEUTSCH','ENGLISH');
dispatch.querySelector('h1').textContent=scene?.[2]??pick('Field flights','Testflüge');
function showMenu() {
    guide.textContent=pick('These flights use temporary saves. Reload to try again, or go back to choose another flight.','Diese Flüge nutzen einen eigenen, flüchtigen Spielstand. Lade neu, um es noch einmal zu versuchen, oder gehe zurück zur Auswahl.');
    const flights=document.querySelector('#flights');
    let nav;
    for (const [id,,name,description] of scenes) {
        const heading={arrival:'Mourning Line',crown:pick('Mining fields','Bergbaugebiete'),marta:pick('Signals','Funksignale')}[id];
        if (heading) {
            const h=document.createElement('h2');
            h.textContent=heading;
            nav=document.createElement('nav');
            flights.append(h,nav);
        }
        const a=document.createElement('a'),strong=document.createElement('b');
        a.href=targetURL(id);
        strong.textContent=name;
        a.append(strong,description);
        nav.append(a);
    }
}
async function waitFor(predicate) {
    const until=performance.now()+90000;
    for (;;) {
        if (predicate()) return;
        if (performance.now()>until) throw Error(pick('Flight startup timed out','Flug konnte nicht geladen werden'));
        await new Promise(resolve=>setTimeout(resolve,70));
    }
}
async function start([id,site,,description,eye,aim]) {
    guide.textContent=description;
    const {Vector3,Quaternion}=await import('three');
    const {createNewSave,saveGame}=await import('../../../src/game/save.js');
    const {LOCATIONS,DEFAULT_DOCK_LOCATION_BY_SYSTEM}=await import('../../../src/game/data.js');
    const {miningNodes}=await import('../../../src/game/deepMining.js');
    const {entryBuoy}=await import('../../../src/game/fieldBuoys.js');
    const seed=Number(params.get('seed')||718);
    if (!Number.isSafeInteger(seed)) throw Error('Invalid seed');
    const save=createNewSave(seed,{tutorial:false}), p=save.player;
    const loc=LOCATIONS[site], origin=new Vector3(...loc.position);
    const fromLocal=a=>origin.clone().add(new Vector3(...a));
    const look=(from,to)=>new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),to.clone().sub(from).normalize()).toArray();
    const at=eye ? fromLocal(eye) : fromLocal([0,0,loc.radius-100]);
    const port=DEFAULT_DOCK_LOCATION_BY_SYSTEM[loc.systemId];
    if (id==='charge') at.fromArray(entryBuoy(site,LOCATIONS[port].position).arrival);
    const focus=id==='arrival' ? new Vector3(...entryBuoy(site,at.toArray()).arrival)
        : id==='charge' ? new Vector3(...LOCATIONS[port].position)
        : aim ? fromLocal(aim) : origin;
    if (id==='outer') save.world.fieldVoyage={field:site};
    save.world.fieldExitTip=true;
    Object.assign(save.settings,{language:lang,music:0,effects:0});
    Object.assign(p,{systemId:loc.systemId,lastDockedAt:port,dockedAt:undefined,position:at.toArray(),
        rotation:look(at,focus),velocity:[0,0,0],angularVelocity:[0,0,0],throttle:0,
        navTargetId:id==='arrival'?site:port,currentTargetId:id==='arrival'?site:['outer','charge','nave'].includes(id)?port:undefined,transponder:id==='outer'});
    save.story.awaitingSurvey=false;
    if (site===field) save.world.scannedNodes.push(site);
    save.world.fieldIncidents={draw:0,serial:0,visit:site,nextAt:120};
    saveGame(save);
    await import('../../../src/main.js');
    const resume=()=>document.querySelector('[data-ui-command="resume"]');
    await waitFor(()=>resume() && !resume().hidden);
    resume().click();
    const get=()=>window.__VOID_PRIVATEER__?.getRuntime();
    await waitFor(()=>get()?.flightPrepared && document.querySelector('#loading-screen')?.classList.contains('is-hidden'));
    const rt=get(), player=rt.save.player;
    rt.audio.setVolumes(0,0);
    // Give each demonstration its opening without an unrelated random intercept.
    rt.hyperdriveEncounterCooldownUntil=rt.save.world.time+35;
    rt.nextEncounterAt=rt.save.world.time+35;
    rt.ui.actions.quitToTitle=()=>location.assign(targetURL());
    if (!eye) {
        const contact=rt.startFieldIncident(id);
        if (!contact) throw Error(pick('No clear site for this seed.','Für diesen Startwert ist kein Platz frei.'));
        const center=new Vector3(...contact.position), obstacles=rt.activeFieldObstacles();
        const range=id==='marta'?155:id==='rivals'?880:id==='prototype'?1300:id==='flotilla'?1220:id==='reactor'?860:470;
        let found=false;
        for (let radius=range;radius>=120&&!found;radius*=.8) {
            for (let k=0;k<36;k++) {
                // Look along the tender's long axis so both the locker and the
                // crippled hull are visible beyond the targeting bracket.
                const angle=k===0 ? -.38 : k*2.39996, y=k===0 ? .12 : 1-2*(k+.5)/36,d=Math.sqrt(1-y*y);
                const point=new Vector3(d*Math.sin(angle),y,d*Math.cos(angle)).multiplyScalar(radius).add(center);
                if (!rt.entryPositionClear(point,obstacles,30,site==='shardbelt') || rt.lineBlocked(point,center,contact.id)) continue;
                player.position=point.toArray();
                player.rotation=look(point,center);
                found=true;
                break;
            }
        }
        if(!found) throw Error('No safe approach');
        rt.updateActiveInstance(true);
        rt.selectTarget('wreck',contact.id);
    } else if (['crown','west','ice','kestrel'].includes(id)) {
        const point=fromLocal(aim);
        const deposit=miningNodes(rt).filter(n=>n.remaining>0).sort((a,b)=>point.distanceToSquared(new Vector3(...a.position))-point.distanceToSquared(new Vector3(...b.position)))[0];
        if (deposit) rt.selectTarget('asteroid',deposit.id);
    } else if (id==='north') rt.selectTarget('waypoint','field-exit-north');
    else if (id==='charge' || id==='nave' || id==='outer') rt.selectTarget('location',port);
    else if (id==='arrival') rt.selectTarget('location',site);
    rt.resetPlayerInterpolation(true);
    rt.snapshotInterpolationState();
    rt.syncRender(0,performance.now());
    if(site===field && id!=='arrival') await rt.renderer.ensureGraveyardModels(player.position);
    await rt.ui.cockpitArtwork?.ready;
    if (!eye) {
        const node=rt.renderer.combatLootMeshes?.get(rt.save.world.fieldIncidents.active.id);
        if (node) await waitFor(()=>node.userData.derelictEffect);
    }
    dispatch.hidden=true;
    window.expeditionReady=id;
}
if (!scene) showMenu();
else start(scene).catch(error=>{console.error(error);guide.textContent=error.message;window.expeditionError=error.message;});
