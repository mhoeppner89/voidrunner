// The Last Call. The recorder copy and the chits travel with the pilot, outside
// the market, ship tonnage, trade contracts and ordinary extortion rolls.
import {t} from './i18n.js';
import {validBattle,validSurvivor} from './warrantPlan.js';

export const RELAY = 'meridian:old-relay';
export const COPY = 'recorder-copy';
export const SCRIP = 'haven-scrip';
export const KEY = 'ellida-key';
export const storyCargo = {[COPY]:'Recorder copy', [SCRIP]:'Haven scrip',[KEY]:'Encrypted transponder key'};
export const WRECKS = 'mourning-line';
export const MEETING = 'helios-verge--breakwater-point';
export const TAG_READ = 5;
export const EXTRACTION = 90;
export const SPOOL = 25;
export const COVER = 90;
export const paulAvailable=save=>!save?.story?.ch1.paulDead && (!save?.story?.ch1.enginesOut || save.story.ch2.unlocked);
export const CALL_DELAY = 20 * 60;
export const READ_SECONDS = 20;
export const HOME = 'helios-verge';
export const CLERK = 'gatehouse-twelve';

export function ambush(seed) {
    return {id:'last-call', kind:'story', targetZone:'helix', factionPatrol:true,
        plan:{version:2, tier:1, groups:[[0,1],[2,3],[4,5,6]], slots:['demon','scrapper','demon','scrapper','demon','scrapper','scrapper'].map((hullId,i)=>({
            hullId, grade:i===4?'veteran':'novice', temperament:i===0?'steady':'aggressive', fitSeed:seed+'-last-call-'+i,
        }))}};
}

export function normalizeStory(raw,world={}) {
    const input=raw?.ch1;
    const legacy=input?.version!==2;
    let step=Number.isInteger(input?.step) && input.step>=0 && input.step<=(legacy?8:11) ? input.step : 0;
    // Keep completed chapters complete. An already engaged pair keeps its
    // positions, equipment and paid slots, and gets the additional third wave.
    if(legacy && step>=5)step=step===5 ? (input.raid?.battle?6:5) : [7,10,11][step-6];
    const ch1={version:2,step,elapsed:bounded(input?.elapsed,CALL_DELAY),read:bounded(input?.read,READ_SECONDS),
        cargo:{},loggedByConcord:input?.loggedByConcord===true,copySurrendered:input?.copySurrendered===true,
        foundScrip:input?.foundScrip===true,foundKey:input?.foundKey===true,paulDead:input?.paulDead===true,
        enginesOut:input?.enginesOut===true || step>=7};
    if(step>=2 && step<=9 && !ch1.copySurrendered)ch1.cargo[COPY]=1;
    if(ch1.foundScrip)ch1.cargo[SCRIP]=3;
    if(ch1.foundKey)ch1.cargo[KEY]=1;
    if(input?.outboundVector)ch1.outboundVector=true;
    if(step===7){
        ch1.briefed=input.briefed===true;
        ch1.tag=ch1.briefed && input.tag===true;
        ch1.tagRead=bounded(input.tagRead,TAG_READ);
    }
    if((step===5 || step===8) && input.scene && Array.isArray(input.scene.members)
        && input.scene.members[0]?.state?.storyRole===(step===5?'kestrel':'courier')
        && input.scene.members.length<=(step===5?12:4) && input.scene.members.every(member=>validActor(member?.state))){
        ch1.scene={members:input.scene.members,elapsed:bounded(input.scene.elapsed,step===5?EXTRACTION:SPOOL),
            attacked:input.scene.attacked===true};
    }
    if(step===3){
        ch1.cleared=input.cleared===true;
        if(!ch1.cleared && Array.isArray(input.patrol) && input.patrol.length===2 && input.patrol.every((actor,index)=>
            !actor || validSurvivor(actor,{fitSeed:world.seed+'-relay-'+index}) && (!actor.inspection || vector(actor.inspection.holdPoint))
            && (!actor.search || vector(actor.search.anchor) && (!actor.search.fanPoint || vector(actor.search.fanPoint)))))
            ch1.patrol=input.patrol;
    }
    if(step===6){
        const job=ambush(world.seed);
        let battle=input.raid?.battle;
        if(legacy && battle?.survivors?.length===4){
            battle={...battle,site:job.targetZone,survivors:[...battle.survivors,null,null,null]};
            job.plan.slots[0].hullId='scrapper';
        }
        if(input.raid?.plan?.slots?.[0]?.hullId==='scrapper')job.plan.slots[0].hullId='scrapper';
        if(battle && validBattle({...job,battle},world.time)){
            job.battle=battle;
            ch1.raid=job;
            if(Number.isFinite(input.demandUntil))ch1.demandUntil=input.demandUntil;
        }
        ch1.clearedRaid=input.clearedRaid===true;
        ch1.cover=bounded(input.cover,COVER);
        ch1.clearSeconds=bounded(input.clearSeconds,5);
        if(vector(input.refuge))ch1.refuge=input.refuge;
        if(!ch1.paulDead && input.paul && validSurvivor(input.paul,{fitSeed:world.seed+'-story-paul'})){
            ch1.paul=input.paul;
            if(!Array.isArray(ch1.paul.drones))delete ch1.paul.drones;
            if(legacy && input.paul.poweredDown)ch1.enginesOut=true;
        }
    }
    if(step===10 && input.departed)ch1.departed=true;
    return {ch1,ch2:{unlocked:raw?.ch2?.unlocked===true}};
}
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
        case 1: case 6: case 9: return 'helix';
        case 2: case 4: return CLERK;
        case 3: return RELAY;
        case 5: return WRECKS;
        case 7: return c.tag ? RELAY : c.briefed ? CLERK : 'helix';
        case 8: return MEETING;
    }
}
const objectives=[
    null,'Mara wants to talk at Helix.','Find the relay log at Gatehouse Twelve, Meridian.',
    'Lock onto the old relay buoy in Meridian to read its log.','Take the relay header to Tamsin at Gatehouse Twelve.',
    "Find the flagship's comms core in the Mourning Line.",'Take the log back to Helix.',
    'Talk to Mara at Helix.','Find the unregistered transponder at Breakwater Jump Point.',
    'Meet Rin and Mara in the Helix bar.',null,'The relay says four minutes are missing.',
];
export function storyObjective(save){
    const c=save?.story?.ch1;
    if(c?.step===5 && c.scene)return 'Get clear of the wreck.';
    if(c?.step===6 && c.enginesOut && !c.paulDead)return 'Cover Paul until he reaches the wrecks.';
    if(c?.step===6 && c.raid)return 'Drive off the unmarked ships.';
    if(c?.step===7 && c.tag)return 'Lock onto the old relay buoy in Meridian to read Tamsin’s note.';
    if(c?.step===7 && c.briefed)return 'Ask for Tamsin at Gatehouse Twelve.';
    if(c?.step===8 && c.scene)return 'Disable the courier’s engines before it jumps.';
    return objectives[c?.step];
}

const line=(speaker,en,de,radio=false)=>({speaker,text:{en,de},radio});
export const STORY_LINES={
    call:line('mara',"Got it decoded. Come to the bar so we can talk.",
        "Hab’s entschlüsselt. Komm in die Bar, damit wir reden können.",true),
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
        "Die Wanderer? Warte mal. Du hast ja genau die Augen von Ada Vek."),
    nightShift:line('tamsin-orl',"Your dad too. I was nineteen and new here. Ada and Aron used to bring dinner up to the office so I wouldn't have to eat alone on nights.",
        "Deinen Vater auch. Ich war neunzehn und neu hier. Ada und Aron haben das Abendessen mit ins Büro gebracht, damit ich in der Nachtschicht nicht allein essen musste."),
    favour:line('tamsin-orl',"I owe them one. I can tell you where to find the logs.",
        "Ich schulde den beiden noch was. Ich sag dir, wo du die Protokolle findest."),
    lamp:line('tamsin-orl',"Never got moved to the new system. The old buoy by the gate still has them. Here's the maintenance code. Anyone asks, you were checking its battery.",
        "Die wurden nie ins neue System übernommen. Die alte Boje am Tor hat sie noch. Hier ist der Wartungscode. Falls jemand fragt: Du hast nach der Batterie gesehen."),
    risk:line('tamsin-orl',"But I'd rather nobody saw you there at all. If Concord logs your ship at the buoy, I'm the one who'll have to answer for it.",
        "Mir wär’s lieber, dich sieht da gar keiner. Wenn Concord dein Schiff an der Boje erfasst, muss ich dafür geradestehen."),
    unseen:line('tamsin-orl',"I'd go in with the transponder off. The patrol can't see you behind the gate ring.",
        "Ich würd mit ausgeschaltetem Transponder hinfliegen. Hinter dem Torring sieht dich die Patrouille nicht."),
    match:line('tamsin-orl',"Here. Wanderer to the flagship. The timestamp matches your copy.",
        "Hier. Wanderer an Flaggschiff. Der Zeitstempel passt zu deiner Kopie."),
    missing:line('tamsin-orl',"Length doesn't. The relay logged eleven forty. Yours runs seven forty. Four minutes short.",
        "Die Länge nicht. Das Relais hat elf Minuten vierzig gespeichert. Deine läuft sieben Minuten vierzig. Da fehlen vier Minuten."),
    envelope:line('tamsin-orl',"Relay only keeps the header. The audio's on your recorder, or in the flagship's comms core. Nobody ever pulled it. It's probably still out in the Mourning Line.",
        "Das Relais speichert nur die Verbindungsdaten. Den Ton gibt es nur auf deinem Rekorder oder im Funkspeicher des Flaggschiffs. Den hat nie jemand ausgebaut. Der liegt wahrscheinlich immer noch draußen in der Mourning Line."),
    paulWarning:line('paul',"Get behind a wreck! No salvage crew has guns like that!",
        "Geh in Deckung! Kein Bergungstrupp hat solche Geschütze!",true),
    warning:line('vey-corne',"Wrong wreck, pilot. Turn around.",'Falsches Wrack. Dreh um.',true),
    paulCore:line('paul',"I saw them cutting the comms core out of the flagship. They knew right where to look.",
        "Ich hab gesehen, wie sie den Funkspeicher aus dem Flaggschiff schneiden. Die wussten genau, wo der sitzt.",true),
    paulCover:line('paul',"I'm too far away to cover you. Keep a wreck between you and their guns.",
        "Ich bin zu weit weg, um dir Deckung zu geben. Bleib hinter einem der Wracks.",true),
    cutCore:line('vey-corne',"Cutters, you've got one minute to get that core free.",
        "Ihr habt noch eine Minute, um den Speicher freizuschneiden.",true),
    grappleCore:line('vey-corne',"I'll pull the core out with the grapple. Cover me for one minute.",
        "Ich hol den Speicher mit dem Greifarm raus. Gebt mir eine Minute Deckung.",true),
    screenBridge:line('vey-corne',"Escorts, keep your guns on that ship. Don't let it near the bridge.",
        "Begleitschutz, behaltet das Schiff im Visier. Lasst es nicht an die Brücke ran.",true),
    holdScreen:line('vey-corne',"Hold your positions until the core is aboard. We jump together.",
        "Haltet eure Positionen, bis der Speicher an Bord ist. Wir springen zusammen.",true),
    pursuit:line('paul',"They're on me!",'Die sind hinter mir her!',true),
    guard:line('stock-patrol-concord','Turn back. Last warning.','Dreh um. Letzte Warnung.',true),
    recognize:line('vey-corne',"You're Ada Vek's kid! Thought so.",'Du bist Ada Veks Kind! Dachte ich mir.',true),
    leave:line('vey-corne',"Core's aboard. All ships, prepare to jump.",
        "Speicher ist an Bord. Alle Schiffe: Sprung vorbereiten.",true),
    cleanup:line('pirate-veteran-b',"Got it. Now the ship.",
        "Haben wir. Jetzt das Schiff.",true),
    engines:line('paul',"Engines are out. I'm coasting for the wrecks. Keep them off me!",
        "Triebwerke sind hin. Ich treib rüber zu den Wracks. Halt sie mir vom Hals!",true),
    thanks:line('paul',"That was close. Thanks for the cover.",
        "Das war knapp. Danke für die Deckung.",true),
    certify:line('mara',"The raiders knew you had the copy. Apart from us, only Tamsin knew you were going to the wreck.",
        "Die Angreifer wussten, dass du die Kopie dabeihattest. Außer uns wusste nur Tamsin, dass du zum Wrack fliegst."),
    findTamsin:line('mara',"Either she talked or she's in trouble. Go back to Gatehouse Twelve and find out what's going on.",
        "Entweder hat sie geredet oder sie steckt in Schwierigkeiten. Flieg zurück nach Gatehouse Twelve und finde raus, was los ist."),
    detained:line('relay-clerk',"Orl? Concord took her for questioning last night. You'd better not be the reason.",
        'Orl? Die hat Concord gestern Nacht zur Befragung mitgenommen. Hoffentlich bist du nicht der Grund dafür.'),
    absent:line('relay-clerk',"Orl didn't come in. Her office looked like this when I got here.",
        'Orl ist nicht zur Schicht gekommen. Ihr Büro sah schon so aus, als ich kam.'),
    tag:line('relay-clerk',"There's a maintenance tag for the old buoy on her desk. That's her handwriting.",
        "Auf ihrem Schreibtisch liegt ein Wartungszettel für die alte Boje. Das ist ihre Handschrift."),
    spool:line('courier-captain',"Under fire. Spool the drive!",
        "Wir werden beschossen. Sprungantrieb hochfahren!",true),
    scuttle:line('courier-captain',"Blow the charges. Now!",'Sprengladungen zünden. Sofort!',true),
    demand:line('pirate-veteran-b',"Drop the recorder copy and keep flying. That's all we want.",
        "Rück den Rekorder raus und flieg weiter. Mehr wollen wir nicht.",true),
    help:line('paul',"Heard that from the wrecks. On my way, keep them busy.",
        "Hab’s bei den Wracks mitgehört. Bin unterwegs. Halt sie so lange beschäftigt.",true),
    record:line('rin',"Here is what Concord's record says: 'Wanderer turned away without clearance during the engagement.' Nothing about a call.",
        'Im Bericht von Concord steht: „Wanderer drehte während des Gefechts ohne Freigabe ab.“ Kein Wort von einem Funkspruch.'),
    short:line('rin',"Eleven forty. Ours is seven forty.",'Elf Minuten vierzig. Unsere Aufnahme läuft sieben vierzig.'),
    static:line('mara',"Old recorders drop out. Four minutes of static, most likely.",
        "Alte Rekorder haben Aussetzer. Wahrscheinlich nur vier Minuten Rauschen."),
    doubt:line('rin',"They sent seven ships after you. For static?",
        'Die schicken dir sieben Schiffe hinterher. Wegen Rauschen?'),
    lost:line('rin',"You let them have it? Then Tamsin's log is all we've got.",
        'Du hast ihnen die Kopie gegeben? Dann bleibt uns nur noch Tamsins Protokoll.'),
    scrip:line('mara',"Haven scrip. Whoever paid them wasn't a simple pirate.",
        "Haven-Scrips. Wer die bezahlt hat, war kein einfacher Pirat."),
    ellida:line('rin',"And this key? Can't crack it.",
        "Und der Schlüssel? Den krieg ich nicht geknackt."),
    deny:line('mara',"Leave it with me. I'll get to it.",'Lass ihn bei mir. Ich kümmer mich drum.'),
    repair:line('rin',"Memento's in the repair bay. Paul's banged up. He'll fly again, not soon.",
        "Die Memento steht in der Werkstatt. Paul hat ordentlich was abgekriegt. Er wird wieder fliegen, aber nicht so bald."),
    death:line('rin',"Paul's dead. Over a recording... I can't believe this.",
        "Paul ist tot. Wegen einer Aufnahme... ich kann all das einfach nicht glauben."),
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
        if(c.step===7 && !c.briefed && person==='mara-vek')keys=['certify','findTamsin'];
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
    if(nodes.rook){
        nodes.rook.choices=[{label:{en:"I'll get the Meridian log.",de:'Ich hol das Protokoll aus Meridian.'},complete:true},
            {label:{en:'Why did Concord bury this?',de:'Warum hat Concord das vertuscht?'},next:'strike'}];
        nodes.strike=STORY_LINES.strike;
    }
    if(nodes.inquiry)nodes.inquiry.choices=[{label:{en:"My parents called the flagship from the Wanderer. I need to prove it.",
        de:"Meine Eltern haben von der Wanderer aus das Flaggschiff angefunkt. Das muss ich beweisen."},next:'face'}];
    if(nodes.face)nodes.face.choices=[{label:{en:"You knew my mum?",de:"Du kanntest meine Mutter?"},next:'nightShift'}];
    if(nodes.record)nodes.record.choices=[{label:{en:"Here's the relay header.",de:'Hier sind die Verbindungsdaten.'},next:'short'}];
    return {chapterStep:keys[0]==='patron'?undefined:c.step,start:keys[0],nodes};
}
export function finishStoryScene(save,step){
    const c=save.story?.ch1;
    if(!c || c.step!==step)return;
    if(step===7){
        if(!c.briefed && save.player.dockedAt==='helix')c.briefed=true;
        else if(c.briefed && save.player.dockedAt===CLERK)c.tag=true;
        return;
    }
    if(![1,2,4,9].includes(step) || save.player.dockedAt!==([1,9].includes(step)?'helix':CLERK))return;
    if(step===1)c.cargo[COPY]=1;
    if(step===9)delete c.cargo[COPY];
    c.step++;
}
