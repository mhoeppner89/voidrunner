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

const objectives=[
    null,'Mara wants to talk at Helix.','Find the relay log at Gatehouse Twelve, Meridian.',
    'Read the old relay buoy near the Meridian gate.','Take the relay header to Tamsin at Gatehouse Twelve.',
    "Find the flagship's comms core in the Mourning Line.",'Take the log back to Helix.',
    'Talk to Mara at Helix.','Find the unregistered transponder at Breakwater Jump Point.',
    'Meet Rin and Mara in the Helix bar.',null,'The relay says four minutes are missing.',
];
export function storyObjective(save){
    const c=save?.story?.ch1;
    if(c?.step===5 && c.scene)return 'Get clear of the wreck.';
    if(c?.step===6 && c.enginesOut && !c.paulDead)return 'Cover Paul until he reaches the wrecks.';
    if(c?.step===6 && c.raid)return 'Drive off the unmarked ships.';
    if(c?.step===7 && c.tag)return 'Read Tamsin’s note on the old relay buoy.';
    if(c?.step===7 && c.briefed)return 'Ask for Tamsin at Gatehouse Twelve.';
    if(c?.step===8 && c.scene)return 'Disable the courier’s engines before it jumps.';
    return objectives[c?.step];
}

const line=(speaker,en,de,radio=false)=>({speaker,text:{en,de},radio});
export const STORY_LINES={
    call:line('mara',"Got it open. Come to the bar. Not over the radio.",
        "Hab’s geknackt. Komm in die Bar. Nicht über Funk.",true),
    // The recorder runs in the cockpit before the call. Keep these private
    // lines human and vague: no word on what "it" is.
    close:line('aron-vek',"That's as close as she goes. Any closer and we're scraping paint.",
        "Näher geht’s nicht. Noch ein Stück, und wir zerkratzen uns den Lack.",true),
    enough:line('ada-vek',"Then it's close enough. Aron… if this goes wrong…",
        "Dann reicht das. Aron … falls das schiefgeht …",true),
    pancakes:line('aron-vek',"It won't. Mara's got the kids till Sunday. We promised them pancakes.",
        "Wird es nicht. Mara hat die Kinder bis Sonntag. Wir haben ihnen Pfannkuchen versprochen.",true),
    channel:line('ada-vek',"Pancakes. Right. Open the channel.",
        "Pfannkuchen. Na gut. Mach den Kanal auf.",true),
    conduit:line('ada-vek',"Flagship, Wanderer. Ada Vek here, Aron's with me. We're alongside it. We can stop it from here.",
        "Flaggschiff, hier Wanderer. Ada Vek, Aron ist bei mir. Wir liegen längsseits. Von hier aus können wir es aufhalten.",true),
    cover:line('aron-vek',"We need forty seconds and no fire on this section.",
        'Wir brauchen vierzig Sekunden. Und kein Feuer auf diesen Abschnitt.',true),
    repeat:line('concord-flagship',"Wanderer, say again. You are alongside the hostile?",
        "Wanderer, wiederholen Sie. Sie liegen längsseits am Gegner?",true),
    withdraw:line('ada-vek',"Forty seconds. Then pull your ships back from it. All of them.",
        'Vierzig Sekunden. Danach ziehen Sie Ihre Schiffe ab. Alle.',true),
    hold:line('concord-flagship',"Copy, Wanderer. All ships, check fire on the dorsal section. Good luck.",
        "Verstanden, Wanderer. An alle Einheiten: Feuer auf die obere Sektion einstellen. Viel Glück.",true),
    mum:line('rin',"That's Mum.",'Das ist Mama.'),
    clearance:line('mara',"Concord called them deserters. That was the flagship clearing them.",
        "Concord hat sie Deserteure genannt. Das eben war die Freigabe vom Flaggschiff."),
    builders:line('rin',"Stop what?",'Was aufhalten?'),
    janus:line('mara',"It breaks off there. That's all the recorder kept.",
        'Da bricht es ab. Mehr hat der Rekorder nicht gespeichert.'),
    fake:line('rin',"One recording against Concord's word. They'll say it's fake.",
        "Eine Aufnahme gegen das Wort von Concord. Die erklären sie einfach für gefälscht."),
    relay:line('mara',"Then get a second copy. That call went through the gate relay. Gatehouse Twelve keeps the logs.",
        "Dann besorgt euch eine zweite Kopie. Der Funkspruch lief über das Torrelais, und die Protokolle liegen auf Gatehouse Twelve."),
    rook:line('rin',"I'll pull Concord's own record at Rookhaven. You take Meridian.",
        'Ich hol mir auf Rookhaven den Bericht von Concord. Du übernimmst Meridian.'),
    strike:line('mara',"Ask them. I'd like to know too.",
        'Frag sie selbst. Das würde mich auch interessieren.'),
    inquiry:line('tamsin-orl',"Relay logs from fifteen years back? Nobody's asked for those since the inquiry.",
        'Relaisprotokolle von vor fünfzehn Jahren? Danach hat seit der Untersuchung keiner mehr gefragt.'),
    lamp:line('tamsin-orl',"Never got moved to the new system. The old buoy by the gate still has them. Here's the maintenance code. Anyone asks, you were checking the lamp.",
        "Die wurden nie ins neue System übernommen. Die alte Boje am Tor hat sie noch. Hier ist der Wartungscode. Falls jemand fragt: Du hast nach der Lampe gesehen."),
    match:line('tamsin-orl',"Here. Wanderer to the flagship. The timestamp matches your copy.",
        "Hier. Wanderer an Flaggschiff. Der Zeitstempel passt zu deiner Kopie."),
    missing:line('tamsin-orl',"Length doesn't. The relay logged eleven forty. Yours runs seven forty. Four minutes short.",
        "Die Länge nicht. Das Relais hat elf Minuten vierzig gespeichert. Deine läuft sieben Minuten vierzig. Da fehlen vier Minuten."),
    envelope:line('tamsin-orl',"Relay only keeps the header. The audio's on your recorder, or in the flagship's comms core. Nobody ever pulled it. It's still out in the Mourning Line.",
        "Das Relais speichert nur die Verbindungsdaten. Den Ton gibt es nur auf deinem Rekorder oder im Funkspeicher des Flaggschiffs. Den hat nie jemand ausgebaut. Der liegt immer noch draußen in der Mourning Line."),
    warning:line('vey-corne',"Wrong wreck, pilot. Turn around.",'Falsches Wrack. Dreh um.',true),
    pursuit:line('paul',"They're on me!",'Die sind hinter mir her!',true),
    guard:line('stock-patrol-concord','Turn back. Last warning.','Dreh um. Letzte Warnung.',true),
    recognize:line('vey-corne',"Ada Vek's kid. Thought so.",'Ada Veks Kind. Dachte ich mir.',true),
    leave:line('vey-corne',"Core's aboard. All ships, jump.",
        "Speicher ist an Bord. Alle Schiffe: Sprung.",true),
    cleanup:line('pirate-veteran-b',"Got it. Now the ship.",
        "Haben wir. Jetzt das Schiff.",true),
    engines:line('paul',"Engines are out. I'm coasting for the wrecks. Keep them off me!",
        "Triebwerke sind hin. Ich treib rüber zu den Wracks. Halt sie mir vom Hals!",true),
    certify:line('mara',"We need that header signed off before someone wipes the buoy. Go back to Gatehouse Twelve. Find Tamsin.",
        "Die Verbindungsdaten müssen beglaubigt werden, bevor jemand die Boje löscht. Flieg zurück nach Gatehouse Twelve und such Tamsin."),
    detained:line('relay-clerk',"Orl? Concord took her for questioning last night. You'd better not be the reason.",
        'Orl? Die hat Concord gestern Nacht zur Befragung mitgenommen. Hoffentlich bist du nicht der Grund dafür.'),
    absent:line('relay-clerk',"Orl didn't come in. Her office looked like this when I got here.",
        'Orl ist nicht zur Schicht gekommen. Ihr Büro sah schon so aus, als ich kam.'),
    tag:line('relay-clerk',"There's a maintenance tag for the old buoy on her desk. Her handwriting.",
        "Auf ihrem Schreibtisch liegt ein Wartungszettel für die alte Boje. Ihre Handschrift."),
    spool:line('courier-captain',"Under fire. Spool the drive!",
        "Wir werden beschossen. Sprungantrieb hochfahren!",true),
    scuttle:line('courier-captain',"Blow the charges. Now!",'Sprengladungen zünden. Sofort!',true),
    demand:line('pirate-veteran-b',"Drop the recorder copy and keep flying. That's all we want.",
        "Rück die Rekorderkopie raus und flieg weiter. Mehr wollen wir nicht.",true),
    help:line('paul',"Heard that from the wrecks. On my way, keep them busy.",
        "Hab’s bei den Wracks mitgehört. Bin unterwegs. Halt sie so lange beschäftigt.",true),
    record:line('rin',"Concord's record: 'Wanderer turned away without clearance during the engagement.' Nothing about a call.",
        'Im Bericht von Concord steht: „Wanderer drehte während des Gefechts ohne Freigabe ab.“ Kein Wort von einem Funkspruch.'),
    short:line('rin',"Eleven forty. Ours is seven forty.",'Elf Minuten vierzig. Unsere Aufnahme läuft sieben vierzig.'),
    static:line('mara',"Old recorders drop out. Four minutes of static, most likely.",
        "Alte Rekorder haben Aussetzer. Wahrscheinlich nur vier Minuten Rauschen."),
    doubt:line('rin',"They sent seven ships after you. For static?",
        'Die schicken dir sieben Schiffe hinterher. Wegen Rauschen?'),
    lost:line('rin',"You let them have it? Then Tamsin's log is all we've got.",
        'Du hast ihnen die Kopie gegeben? Dann bleibt uns nur noch Tamsins Protokoll.'),
    scrip:line('mara',"Haven scrip. Whoever paid them wasn't a Talon.",
        "Haven-Marken. Wer die bezahlt hat, war kein Talon."),
    ellida:line('rin',"And this key? Can't crack it.",
        "Und der Schlüssel? Den krieg ich nicht geknackt."),
    deny:line('mara',"Leave it with me.",'Lass ihn mal bei mir.'),
    repair:line('rin',"Memento's in the repair bay. Paul's banged up. He'll fly again, not soon.",
        "Die Memento steht in der Werkstatt. Paul hat ordentlich was abgekriegt. Er wird wieder fliegen, aber nicht so bald."),
    death:line('rin',"Paul's dead. Over a recording.",
        "Paul ist tot. Wegen einer Aufnahme."),
    rest:line('mara',"Go get some rest. Both of you.",'Ruht euch aus. Alle beide.'),
    lanes:line('mother-ione',"Lane seven, open. Lane twelve, open. Lane nineteen, open. We are listening.",
        "Route sieben, offen. Route zwölf, offen. Route neunzehn, offen. Wir hören zu.",true),
    patron:line('announcer-b',"That's the lane readers from Unmoored. They call the gates all night.",
        "Das sind die Routenrufer aus Unmoored. Die sagen die ganze Nacht die Tore an."),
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
        if(c.step===1)keys=['close','enough','pancakes','channel','conduit','cover','repeat','withdraw','hold','mum','clearance','builders','janus','fake','relay','rook'];
        if(c.step===7 && !c.briefed && person==='mara-vek')keys=['certify'];
        if(c.step===9)keys=['record','short','static',c.copySurrendered?'lost':'doubt',...(c.foundScrip?['scrip']:[]),
            ...(c.foundKey?['ellida','deny']:[]),c.paulDead?'death':'repair','rest'];
    }
    if(port===CLERK&&person==='tamsin-orl'){
        if(c.step===2)keys=['inquiry','lamp'];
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
