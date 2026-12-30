// The Last Call. The recorder copy, survey log and chits travel with the pilot, outside
// the market, ship tonnage, trade contracts and ordinary extortion rolls.
import {t} from './i18n.js';
import {validBattle,validSurvivor} from './warrantPlan.js';

export const RELAY = 'meridian:old-relay';
export const COPY = 'recorder-copy';
export const SURVEY = 'paul-survey';
export const SCRIP = 'haven-scrip';
export const KEY = 'ellida-key';
export const storyCargo = {[COPY]:'Recorder copy',[SURVEY]:"Paul's survey log", [SCRIP]:'Haven scrip',[KEY]:'Encrypted transponder key'};
export const WRECKS = 'mourning-line';
export const MEETING = 'helios-verge--breakwater-point';
export const TAG_READ = 5;
export const EXTRACTION = 90;
export const SPOOL = 25;
export const YARD = 'cairn';
export const MEETING_CALLS = ['meetPaul','survey','pings','copyLog','patch'];
export const CONTACT_CALL = MEETING_CALLS.indexOf('copyLog');
export const paulAvailable=save=>!save?.story?.ch1.paulDead && (!save?.story?.ch1.enginesOut || save.story.ch2.unlocked);
export const CALL_DELAY = 20 * 60;
export const READ_SECONDS = 20;
export const HOME = 'helios-verge';
export const CLERK = 'gatehouse-twelve';

export function ambush(seed) {
    return {id:'last-call', kind:'story', targetZone:WRECKS, factionPatrol:true,
        // Two pairs while Paul fights, then two weaker escort flights:
        // a Balor with two Badb interceptors, then a veteran Cethlenn bomber
        // with two more Badbs.
        plan:{version:2, tier:1, groups:[[0,1],[2,3],[4,5,6],[7,8,9]],
            slots:['demon','scrapper','demon','scrapper','scrapper','jackal','jackal','maul','jackal','jackal'].map((hullId,i)=>({
                hullId, grade:i===7?'veteran':'novice', temperament:i===0?'steady':'aggressive', fitSeed:seed+'-last-call-'+i,
            }))}};
}

// Keep every paid slot of an old Helix interception. The old final trio,
// if already present, stays a single live flight instead of spawning again.
function restoreRaid(input,world){
    const job=ambush(world.seed);
    let battle=input.raid?.battle;
    if(!battle)return;
    const previous=input.version!==3;
    if(previous && ![4,7].includes(battle.survivors?.length))return;
    if(input.raid?.plan?.slots?.[0]?.hullId==='scrapper' || previous && battle.survivors.length===4)
        job.plan.slots[0].hullId='scrapper';
    if(battle.index===3 && battle.survivors?.length===7){
        job.plan.groups=[[0,1],[2,3],[4,5,6]];
        job.plan.slots=job.plan.slots.slice(0,7);
        Object.assign(job.plan.slots[4],{hullId:'demon',grade:'veteran'});
        for(const i of [5,6])Object.assign(job.plan.slots[i],{hullId:'scrapper',grade:'novice'});
    }
    if(previous){
        const survivors=job.plan.slots.map((_,i)=>battle.survivors[i]??null);
        battle={...battle,site:WRECKS,survivors,suspendedAt:world.time};
        delete battle.warning;
    }
    if(validBattle({...job,battle},world.time))return {...job,battle};
}

export function normalizeStory(raw,world={}) {
    const input=raw?.ch1;
    const legacy=!input?.version || input.version===1;
    let step=Number.isInteger(input?.step) && input.step>=0 && input.step<=(legacy?8:11) ? input.step : 0;
    if(legacy && step>=5)step=step===5 ? (input.raid?.battle?6:5) : [7,10,11][step-6];
    const ch1={version:3,step,elapsed:bounded(input?.elapsed,CALL_DELAY),read:bounded(input?.read,READ_SECONDS),
        cargo:{},loggedByConcord:input?.loggedByConcord===true,copySurrendered:input?.copySurrendered===true,
        foundScrip:input?.foundScrip===true,foundKey:input?.foundKey===true,paulDead:input?.paulDead===true,
        enginesOut:input?.enginesOut===true || step>=7};
    if(step>=2 && step<=9 && !ch1.copySurrendered)ch1.cargo[COPY]=1;
    if((step===6 && ch1.paulDead && input.cargo?.[SURVEY]===1) || (step===7 && !input.briefed))ch1.cargo[SURVEY]=1;
    if(ch1.foundScrip)ch1.cargo[SCRIP]=3;
    if(ch1.foundKey)ch1.cargo[KEY]=1;
    if(input?.outboundVector)ch1.outboundVector=true;
    if(step===7){
        ch1.briefed=input.briefed===true;
        ch1.tag=ch1.briefed && input.tag===true;
        ch1.tagRead=bounded(input.tagRead,TAG_READ);
    }
    const scene=input?.scene;
    if((step===5 || step===8) && Array.isArray(scene?.members)
        && (step===5 ? scene.members[0]?.state?.storyRole==='kestrel'
            : (scene.members[0]?.state?.storyRole==='courier' || typeof scene.keyId==='string')
                && scene.members.every(m=>courierRoles.includes(m?.state?.storyRole)))
        && scene.members.length<=(step===5?12:4) && scene.members.every(member=>validActor(member?.state))){
        ch1.scene={members:input.scene.members,elapsed:bounded(input.scene.elapsed,step===5?EXTRACTION:SPOOL),
            attacked:input.scene.attacked===true};
        if(step===8){
            if(typeof scene.keyId==='string')ch1.scene.keyId=scene.keyId;
            if(scene.keyLost)ch1.scene.keyLost=true;
            if(Number.isFinite(scene.orderAt))ch1.scene.orderAt=scene.orderAt;
            if(scene.lock && (scene.lock===scene.keyId || scene.members.some(m=>m.state.id===scene.lock))){
                ch1.scene.lock=scene.lock;
                if(Number.isInteger(scene.mount))ch1.scene.mount=scene.mount;
            }
        }
    }
    if(step===9 && Array.isArray(input.departures) && input.departures.length<=3 && input.departures.every(m=>
        validActor(m?.state) && courierRoles.includes(m.state.storyRole) && Number.isFinite(m.state.breakOffAt)))
        ch1.departures=input.departures;
    if(step===3){
        ch1.cleared=input.cleared===true;
        if(!ch1.cleared && Array.isArray(input.patrol) && input.patrol.length===2 && input.patrol.every((actor,index)=>
            !actor || validSurvivor(actor,{fitSeed:world.seed+'-relay-'+index}) && (!actor.inspection || vector(actor.inspection.holdPoint))
            && (!actor.search || vector(actor.search.anchor) && (!actor.search.fanPoint || vector(actor.search.fanPoint)))))
            ch1.patrol=input.patrol;
    }
    if(step===6){
        for(const key of ['heard-range','heard-escort','heard-help','heard-saved'])if(input[key]===true)ch1[key]=true;
        const raid=restoreRaid(input,world);
        if(raid){
            ch1.raid=raid;
            if(!ch1.copySurrendered && Number.isFinite(input.demandUntil))ch1.demandUntil=input.demandUntil;
        }
        ch1.clearedRaid=!raid && input.clearedRaid===true;
        if(ch1.clearedRaid)ch1.clearSeconds=bounded(input.clearSeconds,5);
        ch1.meeting=raid || ch1.clearedRaid || ch1.paulDead ? MEETING_CALLS.length : Math.floor(bounded(input.meeting,MEETING_CALLS.length));
        ch1.radioAt=bounded(input.radioAt,world.time+10);
        ch1.warned=input.warned===true || (input.version!==3 && !!raid);
        ch1.escortDistance=bounded(input.escortDistance,1000000)||3000;
        if(!ch1.paulDead && input.paul && validSurvivor(input.paul,{fitSeed:world.seed+'-story-paul'})){
            ch1.paul=input.paul;
            if(!Array.isArray(ch1.paul.drones))delete ch1.paul.drones;
            if(legacy && input.paul.poweredDown)ch1.enginesOut=true;
        }
        if(input.version!==3 && (raid || ch1.clearedRaid)){
            ch1.relocate=true;
            ch1.enginesOut=!!(ch1.clearedRaid || raid?.battle.index>=3);
        }else if(input.relocate)ch1.relocate=true;
    }
    if(step===10 && input.departed)ch1.departed=true;
    const story={ch1,ch2:{unlocked:raw?.ch2?.unlocked===true}};
    // Only new careers that explicitly declined the lessons have this lead.
    // An older career with no tutorial record keeps its Chapter One clock.
    if(!step && raw?.awaitingSurvey===true)story.awaitingSurvey=true;
    return story;
}
const courierRoles=['courier','heimdall','guard-0','guard-1'];
function validActor(h){
    if(!h?.storyRole || !vector(h.position) || !vector(h.velocity) || !vector(h.rotation,4)
        || !(h.hull>0) || !h.combatFit || !h.pilot || !h.task)return false;
    if(h.capitalClass && (!['siege','drover','rookery','barge','ironjaw'].includes(h.variant) || !Array.isArray(h.capitalMountHull)))return false;
    return !h.lance || vector(h.lance.origin) && vector(h.lance.direction) && Number.isFinite(h.lance.readyAt);
}
const bounded=(value,max)=>Number.isFinite(value)?Math.min(max,Math.max(0,value)):0;
const vector=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);

// The destination stays charted even when the pilot drops the flight lock.
// Combat scenes use the site, never a live enemy as their navigation fix.
export function storyDestination(save){
    const c=save.story?.ch1;
    switch(c?.step){
        case 1: case 9: return 'helix';
        case 6: return c.enginesOut && !c.paulDead && !c.relocate && c.raid?.battle.suspendedAt==null ? YARD : WRECKS;
        case 2: case 4: return CLERK;
        case 3: return RELAY;
        case 5: return WRECKS;
        case 7: return c.tag ? RELAY : c.briefed ? CLERK : 'helix';
        case 8: return c.foundKey || c.scene?.keyLost ? 'helix' : MEETING;
    }
}
const objectives=[
    null,'Mara wants to talk at Helix.','Find the relay log at Gatehouse Twelve, Meridian.',
    'Lock onto the old relay buoy in Meridian to read its log.','Take the relay header to Tamsin at Gatehouse Twelve.',
    "Find the flagship's comms core in the Mourning Line.","Meet Paul by the wrecked frigate nearest Cairn Yard.",
    'Talk to Mara at Helix.','Find the unregistered transponder at Breakwater Jump Point.',
    'Meet Rin and Mara in the Helix bar.',null,'The relay says four minutes are missing.',
];
export function storyObjective(save){
    const c=save?.story?.ch1;
    if(c?.step===5 && c.scene)return 'Hide in the wreck.';
    if(c?.step===6){
        if(c.paulDead && !c.cargo[SURVEY])return "Recover Paul's survey log from his wreck.";
        if(c.relocate || c.raid?.battle.suspendedAt!=null)return 'Return to the fight in Helios Verge.';
        if(c.enginesOut && !c.paulDead)return 'Cover Paul on the way to Cairn Yard.';
        if(c.raid || c.paulDead)return 'Drive off the unmarked ships.';
        if(c.meeting===CONTACT_CALL)return 'Fly within 200 km of Paul at the frigate wreck.';
        if(c.meeting>CONTACT_CALL)return 'Stay within 200 km of Paul while he copies the log.';
    }
    if(c?.step===7 && c.tag)return 'Lock onto the old relay buoy in Meridian to read Tamsin’s note.';
    if(c?.step===7 && c.briefed)return 'Ask for Tamsin at Gatehouse Twelve.';
    if(c?.step===8 && c.scene){
        if(c.foundKey)return 'Get away with the key.';
        if(c.scene.keyLost)return 'Get clear of the escort.';
        if(c.scene.keyId)return 'Pick up the transponder key.';
        return 'Destroy the marked cargo bay before the courier jumps.';
    }
    return objectives[c?.step];
}

const line=(speaker,en,de,radio=false)=>({speaker,text:{en,de},radio});
export const STORY_LINES={
    call:line('mara',"Got the recorder decoded. Come to the bar so we can talk.",
        "Hab den Rekorder entschlüsselt. Komm in die Bar, damit wir reden können.",true),
    welcome:line('mara',"Hey, you two! Glad you could make it.",
        "Na, ihr zwei! Schön, dass ihr da seid."),
    impatient:line('rin',"Don't keep us in suspense, Mara. Play the recording!",
        "Spann uns doch nicht so auf die Folter, Mara. Spiel die Aufnahme ab!"),
    playback:line('mara',"All right, all right. Here we go.",
        "Schon gut, schon gut. Ich lass sie laufen."),
    conduit:line('ada-vek',"Wanderer to Concord flagship. Ada Vek here, Aron's with me. We're alongside it and have a plan to stop it.",
        "Wanderer an das Concord-Flaggschiff. Hier ist Ada Vek, Aron ist bei mir. Wir liegen längsseits und haben eine Idee, wie wir es stoppen können.",true),
    cover:line('aron-vek',"Cover us and do not fire on this section.",
        'Wir brauchen Deckung und bitte schießt nicht auf unseren Bereich.',true),
    repeat:line('concord-flagship',"Wanderer, say again. Where are you?",
        "Wanderer, bitte wiederholen Sie. Wo liegen Sie?",true),
    dorsal:line('aron-vek',"We're right up against the dorsal section.",
        "Wir liegen direkt an der oberen Sektion.",true),
    withdraw:line('ada-vek',"Give us a minute. Then pull your ships back from it. All of them. This is gonna blow.",
        'Gebt uns eine Minute. Danach zieht alle Schiffe ab. Wirklich alle. Das wird einen Knall geben.',true),
    hold:line('concord-flagship',"Copy, Wanderer. All ships, check fire on the dorsal section. Good luck.",
        "Verstanden, Wanderer. An alle Einheiten: Feuer auf die obere Sektion einstellen. Viel Glück.",true),
    mum:line('rin',"That's Mum and Dad.",'Das sind Mama und Papa.'),
    clearance:line('mara',"But in the official records Concord called them deserters? Something is fishy.",
        "Aber in den offiziellen Archiven hat Concord sie Deserteure genannt? Da stimmt doch was nicht."),
    builders:line('rin',"What did they want to stop?",'Was wollten sie aufhalten?'),
    janus:line('mara',"I don't know, it breaks off there. That's all the recorder kept.",
        'Ich weiß es nicht, da bricht die Aufnahme ab. Mehr hat der Rekorder nicht gespeichert.'),
    fake:line('rin',"What are we doing? One recording against Concord's word. They'll say it's fake.",
        "Was machen wir? Eine Aufnahme gegen das Wort von Concord. Die erklären das einfach für gefälscht."),
    relay:line('mara',"Then get a second copy. That call went through the gate relay. Gatehouse Twelve keeps the logs.",
        "Dann besorgt euch eine zweite Kopie. Der Funkspruch lief über das Torrelais, und die Protokolle liegen auf Gatehouse Twelve."),
    rook:line('rin',"I'll pull Concord's own record at Rookhaven. You take Meridian.",
        'Ich hol mir auf Rookhaven den Bericht von Concord. Du übernimmst Meridian.'),
    strike:line('mara',"Ask them. I'd like to know too.",
        'Frag sie selbst. Das würde mich auch interessieren.'),
    inquiry:line('tamsin-orl',"Relay logs from fifteen years ago? I can't just hand those out. What exactly are you looking for?",
        "Relaisprotokolle von vor fünfzehn Jahren? Die geb ich nicht einfach so raus. Was genau suchst du?"),
    face:line('tamsin-orl',"The Wanderer? Wait a minute. You've got Ada Vek's eyes.",
        "Die Wanderer? Warte mal. Du hast ja genau die Augen von Ada."),
    nightShift:line('tamsin-orl',"Your dad too. I was nineteen and new here. Ada and Aron used to bring dinner up to the office and we would work together all night.",
        "Deinen Vater auch. Ich war neunzehn und neu hier. Ada und Aron haben immer Abendessen mit ins Büro gebracht, und wir haben ganze Nächte durchgearbeitet."),
    favour:line('tamsin-orl',"I owe them one... Okay, I'll help you.",
        "Ich schulde den beiden noch was... Okay, ich helfe dir."),
    lamp:line('tamsin-orl',"The logs never got moved to the new system. The old buoy by the gate should still have them saved. Here's the maintenance code. If anyone asks, you were checking its battery.",
        "Die Protokolle wurden nie ins neue System übernommen. Die alte Boje am Sprungtor sollte sie noch gespeichert haben. Hier ist der Wartungscode. Falls jemand fragt: Du hast nach der Batterie gesehen."),
    risk:line('tamsin-orl',"But I'd rather nobody saw you there at all. If Concord logs your ship at the buoy, I'm the one who'll have to answer for it.",
        "Mir wär’s lieber, dich sieht da gar keiner. Wenn Concord dein Schiff an der Boje erfasst, muss ich dafür geradestehen."),
    unseen:line('tamsin-orl',"I'd go in with the transponder off. If it comes to that, you can hide behind the gate.",
        "Ich würd mit ausgeschaltetem Transponder hinfliegen. Im Fall der Fälle kannst du dich hinter dem Tor verstecken."),
    match:line('tamsin-orl',"Here. Wanderer to the flagship. The timestamp matches your copy.",
        "Hier. Wanderer an Flaggschiff. Der Zeitstempel passt zu deiner Kopie."),
    missing:line('tamsin-orl',"Length doesn't. The relay logged eleven forty. Yours runs seven forty. Four minutes short.",
        "Die Länge allerdings nicht. Das Relais hat elf Minuten vierzig gespeichert. Deine läuft sieben Minuten vierzig. Da fehlen vier Minuten."),
    envelope:line('tamsin-orl',"Relay only keeps the header. The audio's on your recorder, or in the flagship's comms core. Nobody ever pulled it. It's probably still out in the Mourning Line.",
        "Das Relais speichert nur die Verbindungsdaten. Den Ton gibt es nur auf deinem Rekorder oder im Funkspeicher des Flaggschiffs. Den hat nie jemand ausgebaut. Der liegt wahrscheinlich immer noch draußen in der Mourning Line."),
    paulWarning:line('paul',"Oy, what are you doing here? Get behind a wreck and hide! No salvage crew has guns like that!",
        "Oy, was machst du denn hier?! Geh in Deckung und versteck dich! Kein Bergungstrupp hat solche Geschütze!",true),
    warning:line('vey-corne',"Wrong wreck, pilot. Turn around.",'Falsches Wrack. Dreh um.',true),
    cutCore:line('vey-corne',"Cutters, hurry and get that core free.",
        "Beeilt euch und schneidet den Speicher frei.",true),
    guard:line('stock-patrol-concord','Turn back. Last warning.','Dreh um. Letzte Warnung.',true),
    leave:line('vey-corne',"Core's aboard. All ships, prepare to jump.",
        "Speicher ist an Bord. Alle Schiffe: Sprung vorbereiten.",true),
    meetPaul:line('paul',"It's Paul. Meet me by the wrecked frigate closest to Cairn Yard. I'm sending you my position.",
        "Hier ist Paul. Komm zu dem Fregattenwrack, das am nächsten an Cairn Yard liegt. Ich schick dir meine Position.",true),
    survey:line('paul',"I was looking for salvage. I caught them on camera cutting into the flagship to get at the comms core.",
        "Ich hab nach Ersatzteilen gesucht und dabei mitbekommen, wie sie sich zum Funkspeicher des Flaggschiffs durchschneiden.",true),
    pings:line('paul',"They picked up my survey pings. One of them called me and told me to erase my log.",
        "Die haben meine Messsignale aufgefangen. Einer hat mich angefunkt und verlangt, dass ich meine Logs lösche.",true),
    copyLog:line('paul',"I got their hull numbers and transponder codes. I'll make you a copy of my log.",
        "Ich hab ihre Schiffsnummern und Transpondercodes. Ich mach dir eine Kopie von meinen Logs.",true),
    patch:line('paul',"Hold still for a minute. I'll send my drones over to patch up your hull.",
        "Halt kurz still. Ich schick dir meine Drohnen rüber, die flicken deinen Rumpf.",true),
    intact:line('paul',"Your hull looks fine. Stay close till I've finished copying.",
        "Dein Rumpf sieht gut aus. Bleib in der Nähe, bis ich mit der Kopie fertig bin.",true),
    demand:line('pirate-veteran-b',"Drop the recorder copy and keep flying. That's all we want.",
        "Rück den Rekorder raus und flieg weiter. Mehr wollen wir nicht.",true),
    cleanup:line('pirate-veteran-b',"Got it. Now the ship.",
        "Haben wir. Jetzt das Schiff.",true),
    pursuit:line('paul',"I know that voice. He's come back for my log. I'll send it to you once we're clear.",
        "Die Stimme kenn ich. Der ist hinter meinen Logs her. Ich schick sie dir, sobald wir die Kerle los sind.",true),
    engines:line('paul',"My drive's giving out. I can make it to Cairn Yard if you cover me.",
        "Mein Antrieb macht schlapp. Wenn du mir Deckung gibst, schaff ich’s bis Cairn Yard.",true),
    thanks:line('paul',"Thanks for covering me. I've sent you my survey log. Can you take it to Mara while I get the drive fixed?",
        "Danke für die Deckung. Ich hab dir meine Logs geschickt. Bringst du sie zu Mara, während ich den Antrieb reparieren lasse?",true),
    surveySafe:line('mara',"Paul's pictures show them taking the core. I'll keep his survey log here.",
        "Auf Pauls Bildern sieht man, wie sie den Speicher ausbauen. Ich behalte sein Log hier."),
    surveyLost:line('mara',"I'm so sorry about Paul. His pictures show the ships that took the core. I'll keep his log safe.",
        "Das mit Paul tut mir so leid. Auf seinen Bildern sieht man die Schiffe, die den Speicher mitgenommen haben. Ich passe gut auf sein Log auf."),
    certify:line('mara',"Those pilots knew you had a copy of the recording. Who did you show it to in Meridian?",
        "Die Piloten wussten, dass du eine Kopie der Aufnahme hast. Wem hast du sie in Meridian gezeigt?"),
    findTamsin:line('mara',"They might come after her too. Get back to Gatehouse Twelve and warn her.",
        "Vielleicht sind sie auch hinter ihr her. Flieg zurück nach Gatehouse Twelve und warn sie."),
    checkTamsin:line('mara',"If Concord asks her what you were doing at the buoy, she's in trouble. Go back to Gatehouse Twelve and check on her.",
        "Wenn Concord sie fragt, was du an der Boje gemacht hast, steckt sie in Schwierigkeiten. Flieg zurück nach Gatehouse Twelve und sieh nach ihr."),
    detained:line('relay-clerk',"Concord took Orl in for questioning. I hope you had nothing to do with that.",
        "Concord hat Orl zum Verhör mitgenommen. Ich hoffe, du hast nichts damit zu tun."),
    absent:line('relay-clerk',"Orl didn't show up for work. When I got here, the drawers from her desk were on the floor.",
        "Orl ist nicht zur Arbeit gekommen. Als ich hier ankam, lagen die Schubladen von ihrem Schreibtisch auf dem Boden."),
    tag:line('relay-clerk',"There's a maintenance tag for the old buoy on her desk. That's her handwriting.",
        "Auf ihrem Schreibtisch liegt ein Wartungszettel für die alte Boje. Das ist ihre Handschrift."),
    spool:line('courier-captain',"Under fire. Spool the drive!",
        "Wir werden beschossen. Sprungantrieb hochfahren!",true),
    bayLost:line('courier-captain',"We've lost the cargo! Jump as soon as you can!",
        "Die Fracht ist weg! Springt, sobald ihr könnt!",true),
    recoverKey:line('stock-patrol-alliance',"Get that key back. No witnesses.",
        "Holt den Schlüssel zurück. Keine Zeugen.",true),
    record:line('rin',"Here is what Concord's record says: 'Wanderer turned away without clearance during the engagement.' Nothing about a call.",
        'Im Bericht von Concord steht: „Wanderer drehte während des Gefechts ohne Freigabe ab.“ Kein Wort von einem Funkspruch.'),
    short:line('rin',"Eleven forty. Ours is seven forty.",'Elf Minuten vierzig. Unsere Aufnahme läuft sieben vierzig.'),
    static:line('mara',"Old recorders drop out. Four minutes of static, most likely.",
        "Alte Rekorder haben Aussetzer. Wahrscheinlich nur vier Minuten Rauschen."),
    doubt:line('rin',"Why would anyone send that many ships after you over a few minutes of static?",
        "Wer hetzt dir denn wegen ein paar Minuten Rauschen so viele Schiffe auf den Hals?"),
    lost:line('rin',"They already had your copy. Why go after Paul too if it was just static?",
        "Die hatten deine Kopie doch schon. Warum sind sie dann noch hinter Paul her, wenn da nur Rauschen war?"),
    scrip:line('mara',"Haven scrip. Whoever paid them wasn't a simple pirate.",
        "Haven-Scrips. Wer die bezahlt hat, war kein einfacher Pirat."),
    ellida:line('rin',"And this key? Can't crack it.",
        "Und der Schlüssel? Den krieg ich nicht geknackt."),
    deny:line('mara',"Leave it with me. I'll get to it.",'Lass ihn bei mir. Ich kümmer mich drum.'),
    repair:line('rin',"Paul called. He's all right. It'll take the crew at Cairn Yard a while to fix his drive.",
        "Paul hat angerufen. Ihm geht’s gut. Die Leute auf Cairn Yard brauchen eine Weile, bis der Antrieb wieder läuft."),
    death:line('rin',"I keep wanting to call Paul and tell him what we found.",
        "Ich will immer wieder Paul anrufen und ihm erzählen, was wir rausgefunden haben."),
    rest:line('mara',"Go get some rest. Both of you.",'Ruht euch aus. Alle beide.'),
    lanes:line('mother-ione',"Lane seven, open. Lane twelve, open. Lane nineteen, open. We are listening.",
        "Route sieben, offen. Route zwölf, offen. Route neunzehn, offen. Wir hören zu.",true),
    patron:line('announcer-b',"That's the lane readers from Unmoored. They call the gates all night. Lunatics if you ask me. They believe in some type of machine god.",
        "Das sind die Routenrufer aus Unmoored. Die rufen die ganze Nacht die Tore an. Verrückte, wenn du mich fragst. Die glauben an irgendeinen Maschinengott."),
};

const family=id=>id==='mara-vek'||id==='rin-vek';
export function storyPeople(save,port){
    const step=save?.story?.ch1.step;
    const people=[];
    if(port===CLERK && (step===2||step===4))
        people.push({id:'tamsin-orl',name:'Tamsin Orl',role:'Relay office',portraitFaction:'concord',portraitIndex:2});
    if(port===CLERK && step===7 && save.story.ch1.briefed && !save.story.ch1.tag)
        people.push({id:'relay-clerk',name:t('Duty clerk'),role:'Relay office',portraitFaction:'concord',portraitIndex:4});
    if(save?.story?.ch2.unlocked)people.push({id:'lane-patron',name:t('Bar patron'),role:'Unmoored',portraitFaction:'independents',portraitIndex:4});
    return people;
}
export function storyConversation(save,person,port){
    const c=save?.story?.ch1;
    if(!c||port!==save.player.dockedAt)return;
    let keys;
    if(person==='lane-patron'&&save.story.ch2.unlocked)keys=['patron'];
    if(port==='helix'&&family(person)){
        if(c.step===1)keys=['welcome','impatient','playback','conduit','cover','repeat','dorsal','withdraw','hold','mum','clearance','builders','janus','fake','relay','rook'];
        if(c.step===7 && !c.briefed && person==='mara-vek')keys=[c.paulDead?'surveyLost':'surveySafe','certify',c.loggedByConcord?'checkTamsin':'findTamsin'];
        if(c.step===9)keys=['record','short','static',c.copySurrendered?'lost':'doubt',...(c.foundScrip?['scrip']:[]),
            ...(c.foundKey?['ellida','deny']:[]),c.paulDead?'death':'repair','rest'];
    }
    if(port===CLERK&&person==='tamsin-orl'){
        if(c.step===2)keys=['inquiry','face','nightShift','favour','lamp','risk','unseen'];
        if(c.step===4)keys=['match','missing','envelope'];
    }
    if(port===CLERK && person==='relay-clerk' && c.step===7 && c.briefed && !c.tag)
        keys=[c.loggedByConcord?'detained':'absent','tag'];
    if(!keys)return;
    const nodes=Object.fromEntries(keys.map((key,i)=>[key,{...STORY_LINES[key],next:keys[i+1]}]));
    // The pilot's replies carry the missing context without replaying the
    // prologue or changing the family's recorded lines.
    if(nodes.welcome)nodes.welcome.noPrologue={choices:[{label:{
        en:"I found that recorder by the frigate where I picked up Paul's SOS. What's on it?",
        de:"Den Rekorder hab ich bei der Fregatte gefunden, wo ich Pauls Notruf empfangen hab. Was ist drauf?",
    },next:'impatient'}]};
    if(nodes.rook){
        nodes.rook.choices=[{label:{en:"I'll get the Meridian log.",de:'Ich hol das Protokoll aus Meridian.'},complete:true},
            {label:{en:'Why did Concord bury this?',de:'Warum hat Concord das vertuscht?'},next:'strike'}];
        nodes.strike=STORY_LINES.strike;
    }
    if(nodes.inquiry)nodes.inquiry.choices=[{label:{en:"My parents called the flagship from the Wanderer. I need to prove it.",
        de:"Meine Eltern haben von der Wanderer aus das Flaggschiff angefunkt. Das muss ich beweisen."},next:'face'}];
    if(nodes.face)nodes.face.choices=[{label:{en:"You knew my mum?",de:"Du kanntest meine Mutter?"},next:'nightShift'}];
    if(nodes.certify)nodes.certify.choices=[{label:c.loggedByConcord
        ? {en:"Tamsin Orl at Gatehouse Twelve. Concord stopped me at the buoy, too.",de:'Tamsin Orl auf Gatehouse Twelve. Concord hat mich auch an der Boje angehalten.'}
        : {en:"Tamsin Orl at Gatehouse Twelve.",de:'Tamsin Orl auf Gatehouse Twelve.'},next:nodes.certify.next}];
    if(nodes.record){
        nodes.record.choices=[{label:{en:"Here's the relay header.",de:'Hier sind die Verbindungsdaten.'},next:'short'}];
        nodes.static.choices=[{label:c.loggedByConcord
            ? {en:"Just static? Concord spotted me at the buoy. Now they've taken Tamsin in for questioning.",
                de:"Nur Rauschen? Concord hat mich an der Boje erwischt. Jetzt haben sie Tamsin zum Verhör mitgenommen."}
            : {en:"Then why is Tamsin missing? The clerk found her desk drawers scattered across the floor.",
                de:"Und warum ist Tamsin verschwunden? Die Schubladen von ihrem Schreibtisch lagen alle auf dem Boden."},
            next:nodes.static.next}];
        const evidence=nodes.scrip ?? nodes.lost ?? nodes.doubt;
        if(c.outboundVector && !c.foundKey){
            // Mara can still work with the bearing if the key got away.
            nodes.trace={...STORY_LINES.deny,next:evidence.next};
            evidence.choices=[{label:{
                en:"The courier got away with the key. I recorded the jump bearing. Can you trace it?",
                de:"Der Kurier ist mit dem Schlüssel entkommen. Ich hab den Sprungkurs aufgezeichnet. Kannst du die Spur verfolgen?",
            },next:'trace'}];
        }
    }
    return {chapterStep:keys[0]==='patron'?undefined:c.step,start:keys[0],nodes};
}
export function finishStoryScene(save,step){
    const c=save.story?.ch1;
    if(!c || c.step!==step)return;
    if(step===7){
        if(!c.briefed && save.player.dockedAt==='helix'){c.briefed=true;delete c.cargo[SURVEY];}
        else if(c.briefed && save.player.dockedAt===CLERK)c.tag=true;
        return;
    }
    if(![1,2,4,9].includes(step) || save.player.dockedAt!==([1,9].includes(step)?'helix':CLERK))return;
    if(step===1)c.cargo[COPY]=1;
    if(step===9)delete c.cargo[COPY];
    c.step++;
}
