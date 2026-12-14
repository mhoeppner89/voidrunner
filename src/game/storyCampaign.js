// The Last Call. The recorder copy and the chits travel with the pilot, outside
// the market, ship tonnage, trade contracts and ordinary extortion rolls.
import {t} from './i18n.js';
import {validBattle,validSurvivor} from './warrantPlan.js';

export const RELAY = 'meridian:old-relay';
export const COPY = 'recorder-copy';
export const SCRIP = 'haven-scrip';
export const KEY = 'ellida-key';
export const storyCargo = {[COPY]:'Recorder copy', [SCRIP]:'Haven scrip',[KEY]:'League transponder key · Ellida'};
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
    if(c?.step===7 && c.tag)return 'Read Tamsin’s flag at the old relay buoy.';
    if(c?.step===7 && c.briefed)return 'Ask for Tamsin at Gatehouse Twelve.';
    if(c?.step===8 && c.scene)return 'Disable the courier’s engines before it jumps.';
    return objectives[c?.step];
}

const line=(speaker,en,de,radio=false)=>({speaker,text:{en,de},radio});
export const STORY_LINES={
    call:line('mara',"It's done. Come to the bar when you can. Not over the radio.",
        'Ich hab’s geknackt. Komm in die Bar, wenn du Zeit hast. Über Funk sag ich nichts.',true),
    conduit:line('ada-vek',"Flagship, this is Wanderer, docked on the coordinator's hull. Lanewright engineers Ada and Aron Vek. The conduit feeding its device has a fault we built in. We can overload it from here.",
        'Flaggschiff, hier Wanderer. Wir haben am Rumpf des Koordinators angedockt. Ada und Aron Vek, Technikteam von Lanewright. Die Zuleitung zu seinem Gerät hat eine Schwachstelle. Die haben wir selbst eingebaut. Wir können die Leitung von hier aus überlasten.',true),
    cover:line('aron-vek',"We need forty seconds and no fire on this section.",
        'Wir brauchen vierzig Sekunden. Kein Feuer auf diesen Abschnitt.',true),
    repeat:line('concord-flagship',"Wanderer, say again. You are aboard the hostile?",
        'Wanderer, bitte wiederholen. Sie sind an Bord des feindlichen Schiffs?',true),
    withdraw:line('ada-vek',"Forty seconds. Then pull your ships back from it. All of them.",
        'Vierzig Sekunden. Dann ziehen Sie Ihre Schiffe ab. Alle.',true),
    hold:line('concord-flagship',"Understood, Wanderer. All ships, hold fire on the dorsal section. God help you.",
        'Verstanden, Wanderer. An alle Schiffe, Feuer auf die Oberseite einstellen. Gott steh Ihnen bei.',true),
    mum:line('rin',"That's Mum.",'Das ist Mama.'),
    clearance:line('mara',"Concord's record says they turned away without clearance. Deserters. You just heard the flagship clear them.",
        'Laut Concord sind sie ohne Freigabe abgedreht. Deserteure. Dabei hast du gerade gehört, wie das Flaggschiff ihnen die Freigabe erteilt hat.'),
    builders:line('rin',"Lanewright. The gate builders?",'Lanewright. Die haben doch die Tore gebaut?'),
    janus:line('mara',"Before Concord broke them up. And 'the coordinator' was their traffic mind. They called it Janus.",
        'Ja, bevor Concord den Konzern zerschlagen hat. Und der „Koordinator“ war die Intelligenz, die den Verkehr lenkte. Sie nannten sie Janus.'),
    keys:line('mara',"The encryption took old keys. I had help from friends who still have them.",
        'Zum Entschlüsseln brauchte ich die alten Schlüssel. Ein paar Freunde haben sie noch. Die haben mir geholfen.'),
    fake:line('rin',"One recording against Concord's word. They'll say it's fake.",
        'Eine Aufnahme gegen das Wort von Concord. Die werden sagen, sie ist gefälscht.'),
    relay:line('mara',"Then find a second copy. A call like that went through the gate relay. Gatehouse Twelve keeps the relay logs.",
        'Dann sucht eine zweite Kopie. So ein Funkspruch lief über das Torrelais. Die Protokolle liegen auf Gatehouse Twelve.'),
    rook:line('rin',"I'll pull Concord's own record at Rookhaven. You take Meridian.",
        'Ich besorg uns auf Rookhaven den Bericht von Concord. Du fliegst nach Meridian.'),
    strike:line('mara',"A League strike is a better story than a gate company's machine killing a fleet.",
        'Ein Angriff der Liga klingt besser als eine Maschine der Torbetreiber, die eine ganze Flotte vernichtet.'),
    inquiry:line('tamsin-orl',"Relay logs from fifteen years back? Nobody's asked for those since the inquiry.",
        'Relaisprotokolle von vor fünfzehn Jahren? Seit der Untersuchung hat niemand mehr danach gefragt.'),
    lamp:line('tamsin-orl',"They were never moved to the new system. The old relay buoy by the gate still holds them. I can give you the maintenance code. If anyone asks, you were checking its lamp.",
        'Die hat nie jemand ins neue System übertragen. Auf der alten Relaisboje am Tor sind sie noch drauf. Ich geb dir den Wartungscode. Falls jemand fragt, du hast die Lampe überprüft.'),
    fault:line('tamsin-orl',"Funny you're asking now. When your gate went dark last month, the fault didn't come from our side. It came in on the old coordination channel. That channel's been dead since Lanewright.",
        'Komisch, dass du ausgerechnet jetzt fragst. Als euer Tor letzten Monat ausfiel, lag der Fehler nicht auf unserer Seite. Er kam über den alten Koordinationskanal rein. Der ist tot, seit es Lanewright nicht mehr gibt.'),
    match:line('tamsin-orl',"Here. Wanderer to the flagship, sixteen minutes past the hour. That matches your copy.",
        'Hier. Wanderer an das Flaggschiff, sechzehn nach der vollen Stunde. Das stimmt mit deiner Kopie überein.'),
    missing:line('tamsin-orl',"Length doesn't. The relay carried eleven minutes and forty seconds. Your copy runs seven forty. Four minutes are missing.",
        'Die Länge stimmt nicht. Über das Relais liefen elf Minuten und vierzig Sekunden. Deine Kopie dauert sieben vierzig. Da fehlen vier Minuten.'),
    envelope:line('tamsin-orl',"The relay only kept the envelope. The words are on your recorder, or in the flagship's comms core. Nobody ever pulled that. It's still out in the Mourning Line.",
        'Das Relais hat nur die Verbindungsdaten gespeichert. Das Gespräch selbst ist auf deinem Rekorder oder im Funkspeicher des Flaggschiffs. Den hat nie jemand geborgen. Er liegt noch draußen in der Mourning Line.'),
    warning:line('vey-kestrel',"Wrong wreck, pilot. Turn around.",'Falsches Wrack. Dreh um.',true),
    recognize:line('vey-kestrel',"I know that transponder. Wanderer.",'Die Kennung kenne ich. Wanderer.',true),
    leave:line('vey-kestrel',"You were never here. Keep it that way.",'Du warst nie hier. Dabei bleibt’s.',true),
    cleanup:line('pirate-veteran-b',"Got it. Now clean up.",'Hab sie. Jetzt räumt auf.',true),
    engines:line('paul',"Engines are gone. I'm making for the wrecks. Don't let them finish me.",
        'Die Triebwerke sind hin. Ich versuch’s bis zu den Wracks. Halt sie mir vom Hals!',true),
    certify:line('mara',"We need that header certified before word gets out. Go back to Gatehouse Twelve. Ask for Tamsin.",
        'Wir brauchen die Verbindungsdaten mit Stempel, bevor sich das rumspricht. Flieg noch mal nach Gatehouse Twelve. Frag nach Tamsin.'),
    detained:line('relay-clerk',"Orl? Concord took her for questioning last night. You'd better not be the reason.",
        'Orl? Concord hat sie letzte Nacht zum Verhör abgeholt. Hoffentlich nicht deinetwegen.'),
    absent:line('relay-clerk',"Orl didn't come in. Her office looked like this when I got here.",
        'Orl ist nicht zur Schicht gekommen. Ihr Büro sah schon so aus, als ich kam.'),
    tag:line('relay-clerk',"That maintenance tag on her desk is for the old buoy. That's her handwriting.",
        'Der Wartungszettel auf ihrem Schreibtisch ist für die alte Boje. Das ist ihre Handschrift.'),
    spool:line('courier-captain',"We're under fire. Start the jump.",'Wir stehen unter Beschuss. Sprung einleiten.',true),
    scuttle:line('courier-captain',"Blow the charges. Now!",'Zündet die Ladungen. Sofort!',true),
    demand:line('pirate-veteran-b',"You've got a recorder copy aboard. Drop it and fly on. Nobody needs to get hurt.",
        'Du hast eine Kopie der Aufzeichnung an Bord. Wirf sie ab und flieg weiter. Dann passiert niemandem was.',true),
    help:line('paul',"Heard that from the wrecks. On my way, keep them busy.",
        'Das hab ich bis zu den Wracks gehört. Bin unterwegs. Halt sie hin.',true),
    record:line('rin',"Concord's record: 'Wanderer turned away without clearance during the engagement.' Nothing about a call.",
        'Im Bericht von Concord steht: „Wanderer drehte während des Gefechts ohne Freigabe ab.“ Kein Wort von einem Funkspruch.'),
    short:line('rin',"Eleven forty. Ours is seven forty.",'Elf vierzig. Unsere geht sieben vierzig.'),
    static:line('mara',"Old recorders drop frames. Four minutes of static, most likely.",
        'Alte Rekorder haben Aussetzer. Wahrscheinlich waren das vier Minuten Rauschen.'),
    doubt:line('rin',"They sent seven ships after you. For static?",
        'Sie haben dir sieben Schiffe auf den Hals gehetzt. Wegen ein bisschen Rauschen?'),
    lost:line('rin',"You let them have it? Then Tamsin's log is all we've got.",
        'Du hast ihnen die Kopie gegeben? Dann bleibt uns nur Tamsins Protokoll.'),
    scrip:line('mara',"Haven scrip. Whoever paid them wasn't a Talon.",
        'Geldscheine aus Haven. Bezahlt hat die keiner von den Talons.'),
    ellida:line('rin',"Ellida. That's a ship's name.",'Ellida. So heißt doch ein Schiff.'),
    deny:line('mara',"Never heard of it.",'Nie gehört.'),
    repair:line('rin',"Paul's in the repair bay. He'll fly again. Not soon.",'Paul ist in der Werkstatt. Er wird wieder fliegen. Aber das dauert.'),
    death:line('rin',"Paul's gone. They killed him for a recording.",'Paul ist tot. Wegen einer Aufnahme haben sie ihn umgebracht.'),
    rest:line('mara',"Go get some rest. Both of you.",'Legt euch erst mal hin. Ihr beide.'),
    lanes:line('mother-ione',"Lane seven, open. Lane twelve, open. Lane nineteen, open. We are listening.",
        'Route sieben, offen. Route zwölf, offen. Route neunzehn, offen. Wir lauschen.',true),
    patron:line('announcer-b',"That's the lane readers from Unmoored. They read the gates all night.",
        'Das sind die Routenleser von Unmoored. Die ganze Nacht lesen sie die Tore vor.'),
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
        if(c.step===1)keys=['conduit','cover','repeat','withdraw','hold','mum','clearance','builders','janus','keys','fake','relay','rook'];
        if(c.step===7 && !c.briefed && person==='mara-vek')keys=['certify'];
        if(c.step===9)keys=['record','short','static',c.copySurrendered?'lost':'doubt',...(c.foundScrip?['scrip']:[]),
            ...(c.foundKey?['ellida','deny']:[]),c.paulDead?'death':'repair','rest'];
    }
    if(port===CLERK&&person==='tamsin-orl'){
        if(c.step===2)keys=['inquiry','lamp','fault'];
        if(c.step===4)keys=['match','missing','envelope'];
    }
    if(port===CLERK && person==='relay-clerk' && c.step===7 && c.briefed && !c.tag)
        keys=[c.loggedByConcord?'detained':'absent','tag'];
    if(!keys)return;
    const nodes=Object.fromEntries(keys.map((key,i)=>[key,{...STORY_LINES[key],next:keys[i+1]}]));
    if(nodes.rook){
        nodes.rook.choices=[{label:{en:"We'll prove it.",de:'Wir werden es beweisen.'},complete:true},
            {label:{en:'Why did Concord bury this?',de:'Warum hat Concord das vertuscht?'},next:'strike'}];
        nodes.strike=STORY_LINES.strike;
    }
    if(nodes.record)nodes.record.choices=[{label:{en:'Hand over the relay header.',de:'Die Verbindungsdaten übergeben.'},next:'short'}];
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
