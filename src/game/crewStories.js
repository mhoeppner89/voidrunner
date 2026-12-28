import {LOCATIONS} from './data.js';
import {independentFlight} from './pilotLog.js';

// Only the hired pilot owns the note. No separate job, inventory item or
// respawnable quest giver. Two pilots with the same voice still get different lives.
const endings={reel:['class','private'],knocks:['bell','family']};
export function restoreCrewStory(pilot,raw,others) {
    delete pilot.story;
    if (!raw || typeof raw.kind!=='string' || !Object.hasOwn(endings,raw.kind) ||
        others.some(p=>p.story?.kind===raw.kind) || !['note','flying','answer','sent','home'].includes(raw.stage)) return;
    const {kind,stage,choice,port}=raw;
    if (['sent','home'].includes(stage) && !endings[kind].includes(choice)) return;
    if (typeof port!=='string' || !Object.hasOwn(LOCATIONS,port)) return;
    pilot.story={kind,stage,port};
    if (stage==='sent' || stage==='home') pilot.story.choice=choice;
    if (stage==='home' && raw.read===true) pilot.story.read=true;
}

export function settleCrewStory(save,pilot,port) {
    if (!independentFlight(save) || !pilot.ship) return;
    const {flight,story}=pilot;
    if (story?.stage==='flying' && flight?.recorded) {
        story.stage='answer';
    } else if (flight?.job || flight?.fight) {
        if (story?.stage==='sent') story.stage='home';
        if (!story) {
            const used=save.wing.pilots.find(p=>p.story)?.story.kind;
            const kind=used ? (used==='reel'?'knocks':'reel') : pilot.voiceId==='wing-a'?'reel':'knocks';
            pilot.story={kind,stage:'note',port};
        }
    }
}

export function answerCrewStory(save,pilot,choice) {
    if (!independentFlight(save) || !save.player.dockedAt || !pilot?.story) return false;
    const s=pilot.story;
    if (s.stage==='home' && choice==='file' && !s.read) {
        s.read=true;
        return true;
    }
    if (s.stage==='note' && choice==='agree') {
        s.stage='flying';
        return true;
    }
    if (s.stage!=='answer' || !endings[s.kind].includes(choice)) return false;
    s.choice=choice;
    s.stage='sent';
    if (choice==='private') {
        pilot.sorties+=2;
        pilot.tier=pilot.sorties>=30?'ace':pilot.sorties>=10?'veteran':'novice';
    }
    return true;
}

export function waitingLetter(save) {
    if (!save.wing?.pilots.length || !independentFlight(save)) return;
    return save.wing.pilots.find(p=>p.story?.stage==='note' || p.story?.stage==='answer' ||
        p.story?.stage==='home' && !p.story.read);
}

// Helix flight school pays half the instructor's maintenance bill.
export function schoolService(save,berth) {
    const s=save.wing?.pilots.find(p=>p.id===berth.wingId)?.story;
    return s?.kind==='reel' && s.choice==='class' && save.player.dockedAt==='helix';
}

export function shiftSignal(save,port) {
    const pilot=save.wing?.pilots.find(p=>p.story?.kind==='knocks');
    const story=pilot?.story;
    return story?.choice==='bell' && port==='helix' ||
        story?.choice==='family' && save.wing.deployed.includes(pilot.id) && !!pilot.ship;
}

// Written by the pilot, delivered between flights. The note stays in their
// file in both languages and never has to compete with an open comms channel.
export function crewLetter(pilot,de) {
    const {kind,stage,choice,read}=pilot.story;
    const say=(en,ger)=>de?ger:en;
    const reel=kind==='reel', choices=[];
    const title=reel?say('A recording for Ben','Eine Aufnahme für Ben'):say('Two knocks','Zweimal klopfen');
    let body,detail,preview;
    if (stage==='note' || stage==='flying') {
        if (stage==='flying') {
            body=reel?say("I’ll start recording when I draw your pursuer away. Ben needs to hear how I calm myself down.",
                'Ich starte die Aufnahme, sobald ich deinen Verfolger abgelenkt habe. Ben soll hören, wie ich mich beruhige.')
              :say("The mine still has the recording of Dad’s last shift. A radar pulse will get the relay to send it to us.",
                'Die Mine hat die Aufnahme von Papas letzter Schicht noch. Ein Radarimpuls reicht, dann schickt uns das Funkrelais die Aufnahme.');
        } else if (reel) {
            preview=say('Can I record our next fight for a student at Helix?', 'Darf ich unseren nächsten Kampf für einen Flugschüler auf Helix aufnehmen?');
            body=say("Ben’s learning to fly at Helix. He asked how I keep my hands steady under fire. Mine shake too. Can I record our next fight so he can hear what helps?",
                'Ben lernt auf Helix fliegen. Er wollte wissen, wie ich unter Beschuss die Hände ruhig halte. Meine zittern auch. Darf ich unseren nächsten Kampf aufnehmen? Dann hört er, was mir hilft.');
        } else {
            preview=say('Will you help me get a recording of Dad’s last shift at the mine?', 'Hilfst du mir, die Aufnahme von Papas letzter Schicht in der Mine zu holen?');
            body=say("Dad worked in the Shattered Crown. He’d knock twice on a pipe to call me over for lunch. The mine recorded his last shift. Can we get that recording for his birthday?",
                'Papa hat in der Shattered Crown gearbeitet. Wenn es Mittagessen gab, hat er immer zweimal gegen ein Rohr geklopft. Die Mine hat seine letzte Schicht aufgenommen. Holen wir ihm die Aufnahme zum Geburtstag?');
        }
        detail=reel?say('When an enemy chases you, give me the DRAW FIRE order. Once they turn on me, land with me at any port.',
            'Wenn dich jemand verfolgt, gib mir den Befehl FEUER ZIEHEN. Sobald dein Verfolger mich angreift, können wir zusammen landen.')
          :say('Fly with me to the Shattered Crown in Helios Verge. Send a radar pulse inside the asteroid belt, then land with me.',
            'Flieg mit mir zur Shattered Crown in Helios Verge. Sende im Asteroidengürtel einen Radarimpuls. Lande danach mit mir.');
        if (stage==='note') choices.push(['agree',reel?say('Yes, record the fight.','Ja, nimm den Kampf auf.'):say('Let’s get the recording.','Holen wir die Aufnahme.')]);
    } else if (stage==='answer') {
        preview=reel?say('Can Ben’s instructor play our recording for the whole class?', 'Darf Bens Fluglehrer die Aufnahme der ganzen Klasse vorspielen?')
          :say('Helix wants to use Dad’s knock as a docking signal. What do you think?', 'Helix will Papas Klopfen als Signal beim Andocken nutzen. Was meinst du?');
        body=reel?say("I counted my breaths right up to the first shot. That’s how I steady my hands. I promised Ben the recording. You’re on it too. ",
            'Bis zum ersten Schuss hab ich meine Atemzüge gezählt. So krieg ich die Hände ruhig. Ich hab Ben die Aufnahme versprochen. Du bist auch zu hören. ')+preview
          :say("Hear those three little taps after Dad knocks twice? That’s me tapping back. Dad’s happy to share the recording. ",
            'Hörst du die drei leisen Schläge, nachdem Papa zweimal klopft? Da klopfe ich zurück. Papa ist einverstanden, dass wir die Aufnahme weitergeben. ')+preview;
        if (reel) choices.push(
            ['private',say('Send the recording to Ben. Keep it between us and him.','Schick die Aufnahme nur an Ben. Sie soll unter uns bleiben.')],
            ['class',say('Let the whole class hear it.','Spiel sie der ganzen Klasse vor.')]);
        else choices.push(
            ['family',say('Keep the recording in your family. I’d turn Helix down.','Behaltet die Aufnahme in der Familie. Ich würde Helix absagen.')],
            ['bell',say('Let Helix play both sets of knocks when ships dock.','Helix darf beim Andocken beides abspielen, Papas Klopfen und deine Antwort.')]);
    } else {
        const sent=stage==='sent';
        if (choice==='private') {
            body=sent?say("Ben has the only copy. I’ve booked two lessons with him this week. He wants to practise landing.",
                'Ben hat die einzige Kopie. Diese Woche fliege ich zweimal mit ihm. Er will Landungen üben.')
              :say("Ben landed on his own today. His hands were still shaking when he asked if he could take us up again.",
                'Ben ist heute ganz allein gelandet. Seine Hände haben noch gezittert, als er gefragt hat, ob wir gleich wieder starten können.');
            detail=say('I got credit for two training flights.','Mir wurden zwei Übungsflüge angerechnet.');
        } else if (choice==='class') {
            body=sent?say("I sent the recording to Ben’s instructor. He’ll play it for the class tomorrow.",
                'Ich hab die Aufnahme an Bens Fluglehrer geschickt. Morgen spielt er sie der Klasse vor.')
              :say("After the class heard the recording, Ben asked who else gets scared in the cockpit. His instructor put his hand up first.",
                'Als die Aufnahme zu Ende war, hat Ben gefragt, wer im Cockpit auch manchmal Angst hat. Sein Fluglehrer hat sich als Erster gemeldet.');
            detail=say("Helix pays half the cost of repairs and ammo for my ship.",'Helix übernimmt bei meinem Schiff die Hälfte der Kosten für Reparaturen und Munition.');
        } else if (choice==='family') {
            body=sent?say("I played the recording for Dad on his birthday. He asked me to play it again so he could hear me tapping back.",
                'Ich hab Papa die Aufnahme zum Geburtstag vorgespielt. Er wollte sie gleich noch mal hören. Besonders die Stelle, an der ich zurückklopfe.')
              :say("Dad called while we were landing. He heard the recording and knocked twice on his kitchen table. I tapped back.",
                'Papa hat angerufen, als wir gerade gelandet sind. Er hat die Aufnahme gehört und zweimal auf den Küchentisch geklopft. Ich hab zurückgeklopft.');
            detail=say('The recording plays when we land together.','Die Aufnahme läuft, wenn wir zusammen landen.');
        } else {
            body=sent?say("I sent the recording to Helix. They asked if the three quiet taps were a mistake. Dad told them that was his favourite part.",
                'Ich hab die Aufnahme an Helix geschickt. Die wollten wissen, ob die drei leisen Schläge ein Versehen waren. Papa hat gesagt, genau die mag er am liebsten.')
              :say("Dad went to Helix to hear the recording. When he knocked twice on the table at the bar, three people tapped back.",
                'Papa ist extra nach Helix geflogen, um die Aufnahme zu hören. Als er in der Bar zweimal auf den Tisch geklopft hat, haben drei Leute zurückgeklopft.');
            detail=say('Helix plays the recording every time you land there.','Helix spielt die Aufnahme bei jeder Landung ab.');
        }
        // The reply is personal. Bring the practical details back in the
        // next letter, once the pilot has flown again.
        if(sent)detail=undefined;
        if(!sent && !read) choices.push(['file',say('Keep the letter','Brief aufheben')]);
    }
    return {title,body,detail,preview:preview??body,choices,play:!reel && (stage==='answer' || !!choice)};
}
