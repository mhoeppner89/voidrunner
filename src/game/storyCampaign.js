// The Last Call. The recorder copy and the chits travel with the pilot, outside
// the market, ship tonnage, trade contracts and ordinary extortion rolls.
import {t} from './i18n.js';
import {validBattle,validSurvivor} from './warrantPlan.js';

export const RELAY = 'meridian:old-relay';
export const COPY = 'recorder-copy';
export const SCRIP = 'haven-scrip';
export const storyCargo = {[COPY]:'Recorder copy', [SCRIP]:'Haven scrip'};
export const CALL_DELAY = 20 * 60;
export const READ_SECONDS = 20;
export const HOME = 'helios-verge';
export const CLERK = 'gatehouse-twelve';

export function ambush(seed) {
    return {id:'last-call', kind:'story', targetZone:'verge-meridian-point', factionPatrol:true,
        plan:{version:2, tier:1, groups:[[0,1],[2,3]], slots:['scrapper','scrapper','demon','scrapper'].map((hullId,i)=>({
            hullId, grade:'novice', temperament:i===0?'steady':'aggressive', fitSeed:seed+'-last-call-'+i,
        }))}};
}

export function normalizeStory(raw,world={}) {
    const input=raw?.ch1;
    const step=Number.isInteger(input?.step) && input.step>=0 && input.step<=8 ? input.step : 0;
    const ch1={step, elapsed:Math.min(CALL_DELAY,Number.isFinite(input?.elapsed)?Math.max(0,input.elapsed):0),
        read:Math.min(READ_SECONDS,Number.isFinite(input?.read)?Math.max(0,input.read):0),
        cargo:{}, loggedByConcord:input?.loggedByConcord===true, copySurrendered:input?.copySurrendered===true,
        foundScrip:input?.foundScrip===true};
    if(step>=2 && step<=6 && !ch1.copySurrendered)ch1.cargo[COPY]=1;
    if(ch1.foundScrip)ch1.cargo[SCRIP]=3;
    if(step===3){
        ch1.cleared=input.cleared===true;
        if(!ch1.cleared && Array.isArray(input.patrol) && input.patrol.length===2 && input.patrol.every((actor,index)=>
            !actor || validSurvivor(actor,{fitSeed:world.seed+'-relay-'+index}) && (!actor.inspection || vector(actor.inspection.holdPoint))
            && (!actor.search || vector(actor.search.anchor) && (!actor.search.fanPoint || vector(actor.search.fanPoint)))))
            ch1.patrol=input.patrol;
    }
    if(step===5){
        ch1.exited=input.exited===true;
        const job=ambush(world.seed);
        if(input.raid?.battle && validBattle({...job,battle:input.raid.battle},world.time)){
            job.battle=input.raid.battle;
            ch1.raid=job;
            if(Number.isFinite(input.demandUntil))ch1.demandUntil=input.demandUntil;
            if(input.paul && validSurvivor(input.paul,{fitSeed:world.seed+'-story-paul'}))ch1.paul=input.paul;
        }
    }
    if(step===7 && input.departed)ch1.departed=true;
    return {ch1,ch2:{unlocked:raw?.ch2?.unlocked===true}};
}
const vector=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);

const objectives=[
    null,'Mara wants to talk at Helix.','Find the relay log at Gatehouse Twelve, Meridian.',
    'Read the old relay buoy near the Meridian gate.','Take the relay header to Tamsin at Gatehouse Twelve.',
    'Take the log back to Helix.','Meet Rin and Mara in the Helix bar.',null,'The relay says four minutes are missing.',
];
export const storyObjective=save=>objectives[save?.story?.ch1.step];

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
    envelope:line('tamsin-orl',"The relay only kept the envelope. Whatever was in those four minutes, it's on the recorder or nowhere.",
        'Das Relais hat nur die Verbindungsdaten gespeichert. Was in den vier Minuten gesagt wurde, findest du auf dem Rekorder oder gar nicht.'),
    demand:line('pirate-veteran-b',"You've got a recorder copy aboard. Drop it and fly on. Nobody needs to get hurt.",
        'Du hast eine Kopie der Aufzeichnung an Bord. Wirf sie ab und flieg weiter. Dann passiert niemandem was.',true),
    help:line('paul',"Heard that from the wrecks. On my way, keep them busy.",
        'Das hab ich bis zu den Wracks gehört. Bin unterwegs. Halt sie hin.',true),
    record:line('rin',"Concord's record: 'Wanderer turned away without clearance during the engagement.' Nothing about a call.",
        'Im Bericht von Concord steht: „Wanderer drehte während des Gefechts ohne Freigabe ab.“ Kein Wort von einem Funkspruch.'),
    short:line('rin',"Eleven forty. Ours is seven forty.",'Elf vierzig. Unsere geht sieben vierzig.'),
    static:line('mara',"Old recorders drop frames. Four minutes of static, most likely.",
        'Alte Rekorder haben Aussetzer. Wahrscheinlich waren das vier Minuten Rauschen.'),
    doubt:line('rin',"Someone just tried to take it off you at the gate. For static?",
        'Am Tor wollte sie dir gerade jemand abnehmen. Wegen ein bisschen Rauschen?'),
    lost:line('rin',"You let them have it? Then Tamsin's log is all we've got.",
        'Du hast ihnen die Kopie gegeben? Dann bleibt uns nur Tamsins Protokoll.'),
    scrip:line('mara',"Haven scrip. Whoever paid them wasn't a Talon.",
        'Geldscheine aus Haven. Bezahlt hat die keiner von den Talons.'),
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
        if(c.step===6)keys=['record','short','static',c.copySurrendered?'lost':'doubt',...(c.foundScrip?['scrip']:[]),'rest'];
    }
    if(port===CLERK&&person==='tamsin-orl'){
        if(c.step===2)keys=['inquiry','lamp','fault'];
        if(c.step===4)keys=['match','missing','envelope'];
    }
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
    if(!c || c.step!==step || ![1,2,4,6].includes(step) || save.player.dockedAt!==([1,6].includes(step)?'helix':CLERK))return;
    if(step===1)c.cargo[COPY]=1;
    if(step===6)delete c.cargo[COPY];
    c.step++;
}
