// What is really going on aboard some of the ships that call for help.
//
// A situation sits on top of an existing caller. The recorded lines stay as
// they are, and everything written here is silent: readings, card rows, the
// pilot's own choices, the monitor and the journal. The active record keeps
// its progress in `scene`. Data and pure helpers only, because the save
// hydrator imports this module. The flight side is in distressScenes.js.
import {getLanguage} from './i18n.js';
import {displaySpeed} from './data.js';
import {seededRandom} from './random.js';

export const CORE_SECONDS = 90;
export const CORE_WARNING = 20;
export const POD_AIR_SECONDS = 60;
export const CORE_BLAST_RANGE = 600;
export const CORE_BLAST_DAMAGE = 70;
export const BULKHEAD_SECONDS = 12;
export const CUT_RANGE = 150;
export const DISTRESS_TRANSFER_SPEED = 45;
const CUT_SPEED = displaySpeed(DISTRESS_TRANSFER_SPEED);
export const ORE_CRATES = 4;
export const ORE_PENALTY = 500;
export const PRIZE_SECONDS = 75;
export const PRIZE_HULL = .6;
export const PRIZE_REWARD = 1100;
export const PRIZE_BOUNTY = 300;
export const PROVEN_REWARD = 1100;
export const SILENCE_REWARD = 1800;
export const AIR_SECONDS = 150;
export const HATCH_SECONDS = 20;
export const TRUCE_REWARD = 500;
export const RELIEF_REWARD = 500;
// A caller's situation returns at most every two flight hours. In between the
// same caller has the ordinary trouble.
export const SITUATION_COOLDOWN = 7200;

export const SITUATIONS = Object.freeze({
    'behind-bulkhead': {variant: 'wreck', setup: 0},
    'dump-ore': {variant: 'convoy', setup: 0},
    'prize-crew': {variant: 'trap', setup: 0},
    'false-claim': {variant: 'dispute', setup: 0},
    'someone-inside': {variant: 'dispute', setup: 1},
    'relief-seals': {variant: 'jettison', setup: 1},
});

export function situationFor(variant, setup) {
    return Object.keys(SITUATIONS).find(id => SITUATIONS[id].variant === variant && SITUATIONS[id].setup === setup);
}
export function situationOf(active) {
    const id = active?.scene?.id, def = Object.hasOwn(SITUATIONS, id ?? '') ? SITUATIONS[id] : undefined;
    return def?.variant === active.variant && def.setup === active.setup ? id : undefined;
}

export function normalizeScene(raw, variant, setup) {
    if (!raw || typeof raw !== 'object' || situationOf({variant, setup, scene: raw}) === undefined) return undefined;
    const scene = {id: raw.id};
    for (const [key, value] of Object.entries(raw).slice(0, 24))
        if (/^[a-zA-Z]{1,16}$/.test(key) && (typeof value === 'boolean' || Number.isFinite(value) || typeof value === 'string' && value.length <= 40))
            scene[key] = value;
    return scene;
}

// ------------------------------------------------------------------ people
// The person at the controls, by actor key. Prospectors call under their own
// name, so theirs is also the name of the ship.
const CAPTAINS = Object.freeze({
    'lantern-1': 'Ada Fenn', 'lantern-2': 'Bo Tamsen', 'ash-1': 'Mila Roth',
    tallow: 'Henrik Dahl', nettle: 'Nettle', orchard: 'Ruth Calloway', calder: 'Calder',
    tide: 'Piet Sorensen', sable: 'Sable', wren: 'Jonas Weir', ember: 'Ember', mercy: 'Leonie Marsh',
});
export const captainOf = key => CAPTAINS[key];

// Two names per call, never the same person twice.
const CREW = ['Ines Varga', 'Tomas Reuel', 'Odile Kant', 'Jory Pell', 'Nadia Brandt', 'Emil Sorge', 'Runa Lindqvist', 'Sam Okoro'];
export function crewName(active, second = 0) {
    const index = Math.floor(seededRandom(active.seed + ':crew')() * CREW.length);
    return CREW[(index + second * 3) % CREW.length];
}

// The survivors of a finished call. Role and vessel let a later visit
// introduce the same person again.
const HELPED = new Set(['rescued', 'repaired', 'supplied', 'escaped', 'returned']);
export function helpedCaptains(active, outcome, ships) {
    if (!HELPED.has(outcome)) return [];
    return ships.filter(ship => captainOf(ship.distressActor)).map(ship => ({
        key: ship.distressActor, name: captainOf(ship.distressActor), role: 'captain', vessel: ship.name,
        hullId: ship.hullId ?? ship.variant,
        ...(ship.voiceId && active.variant !== 'trap' ? {voiceId: ship.voiceId} : {}),
        ...(Number.isInteger(ship.portraitIndex) && active.variant !== 'trap' ? {portraitIndex: ship.portraitIndex} : {}),
    }));
}
export function normalizePeople(raw) {
    if (!Array.isArray(raw)) return [];
    const text = value => typeof value === 'string' && value.length > 0 && value.length <= 48;
    return raw.filter(p => p && text(p.key) && text(p.name) && text(p.vessel) && ['captain', 'engineer', 'crew'].includes(p.role))
        .slice(0, 4).map(p => ({key: p.key, name: p.name, role: p.role, vessel: p.vessel,
            ...(text(p.hullId) ? {hullId: p.hullId} : {}), ...(text(p.voiceId) ? {voiceId: p.voiceId} : {}),
            ...(Number.isInteger(p.portraitIndex) ? {portraitIndex: p.portraitIndex} : {})}));
}

// ----------------------------------------------------------------- wording
const number = value => value.toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US');
const clock = seconds => {
    const left = Math.max(0, Math.ceil(seconds - 1e-6));
    return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
};
// Freed or taken crates leave the record, so the world itself keeps count.
export const oreLeft = (active, save) => Object.values(save?.world?.combatWrecks ?? {})
    .filter(wreck => wreck.distressEventId === active.id && wreck.contents?.length).length;
// Tell the pilot which control to change before showing progress.
function cutHint(active, save) {
    const {position, velocity = [0, 0, 0]} = save?.player ?? {};
    if (!position) return;
    const at = active.position;
    if (Math.hypot(position[0]-at[0],position[1]-at[1],position[2]-at[2]) > CUT_RANGE)
        return [`Bis auf ${CUT_RANGE} km ran`, `Close to ${CUT_RANGE} km`];
    if (Math.hypot(...velocity) > DISTRESS_TRANSFER_SPEED)
        return [`Auf ${CUT_SPEED} km/s bremsen`, `Slow to ${CUT_SPEED} km/s`];
}
const percent = (value, whole) => Math.min(100, Math.floor(value / whole * 100)) + '%';

// Both claims are heard on the radio. Only the hull settles which one is true.
export const falseClaimant = active => seededRandom(active.seed + ':claim')() < .5 ? 'marrow' : 'gannet';
const claimName = key => key === 'marrow' ? 'Marrow Salvage' : 'Gannet Recovery';
export const honestClaimant = active => falseClaimant(active) === 'marrow' ? 'gannet' : 'marrow';
const first = name => name.split(' ')[0];
// The two people aboard the Cold Harbor, by first name.
export const harborCrew = active => ({engineer: first(crewName(active)), passenger: first(crewName(active, 1))});

// What the pilot can see from here. Readings give facts and leave the
// conclusion to the pilot. People add their own version in quotes.
const HOSTAGES = [`Drei Geiseln im Frachtraum. Bei ${PRIZE_HULL * 100} % Hülle das Feuer einstellen!`,
    `Three hostages in the hold. Stop firing at ${PRIZE_HULL * 100}% hull.`];
const BEACON = {
    marrow: ['Das Protokoll der Bake am Rumpf beginnt vor 40 Minuten.', 'The log on the hull beacon starts 40 minutes ago.'],
    gannet: ['Das Protokoll der Bake am Rumpf beginnt vor elf Tagen.', 'The log on the hull beacon starts eleven days ago.'],
};
const CLOSE_LOOK = {
    marrow: ['Am Rumpf steht die Nummer 4417, wie in Gannets Anmeldung. Für die Bake gibt es nur einen Satz Bohrlöcher, und der ist frisch.',
        'The hull number is 4417, the same as on Gannet’s claim. There’s only one set of bolt holes for a beacon, and they’re fresh.'],
    gannet: ['Am Rumpf steht die Nummer 4471. Gannets Anmeldung gilt für 4417.', 'The hull number is 4471. Gannet’s claim is for 4417.'],
};
export function situationReading(active) {
    const {scene} = active;
    switch (situationOf(active)) {
        case 'prize-crew': return active.progress?.exposed ? HOSTAGES
            : ['Die Triebwerke sind warm und unbeschädigt. Im Frachtraum sind drei Menschen eingesperrt. Rettungskapseln hat das Schiff keine mehr.',
                'The engines are warm and undamaged. Three people are locked in the hold. All the escape pods are missing.'];
        case 'false-claim': return (scene.close ? CLOSE_LOOK : BEACON)[falseClaimant(active)];
        case 'someone-inside': {
            const air = clock(AIR_SECONDS);
            return [`Hinter der Luke lebt noch jemand. Die Luft reicht für ${air}. Beide Schleppseile liegen quer über der Luke.`,
                `Someone is alive behind the hatch, with air for ${air}. Both tow cables run right across it.`];
        }
        case 'relief-seals': return scene.cases > 1
            ? [`Die Klinik in ${scene.portName} hat die Kisten vor neun Tagen als gestohlen gemeldet. Dort fehlen sie. In einem Deckel steckt eine Liste mit elf Namen.`,
                `The clinic at ${scene.portName} reported these cases stolen nine days ago. It has none left. Tucked inside one lid is a list of eleven names.`]
            : [`Siegel der Klinik in ${scene.portName}. Vor neun Tagen als gestohlen gemeldet, dort gibt es keine mehr.`,
                `Sealed by the clinic at ${scene.portName}. Reported stolen nine days ago. The clinic has none left.`];
    }
}
export const DOSE_LIST = ['Im Deckel steckt eine Liste. Elf Namen, daneben jeweils eine Dosis.',
    'There’s a list inside the lid. Eleven names, each with a dose.'];

const driftingPodFirst = scene => scene.podFirst && scene.passenger === 'out' && !scene.work;
const podsLeft = scene => ['passenger', 'engineer', 'inside'].filter(key => scene[key] === 'out').length;
const TO_THE_WRECK = ['Zum Scannen ans Wrack fliegen', 'Fly closer to scan the wreck'];

export function situationObjective(active, save) {
    const id = situationOf(active), {scene} = active;
    if (id === 'behind-bulkhead' && !scene.until) return ['Cold Harbor · Zwei Menschen retten', 'Cold Harbor · Rescue two survivors'];
    if (!id || active.phase !== 'involved' && !scene.probe && !scene.closer) return undefined;
    const now = Number(save?.world?.time) || 0, left = clock((scene.until ?? now) - now);
    const alive = (active.actors ?? []).filter(actor => actor.role !== 'pirate' && !actor.destroyed && actor.hull > 0).length;
    if (id === 'behind-bulkhead') {
        const done = percent(scene.work ?? 0, BULKHEAD_SECONDS);
        const pods = podsLeft(scene), air = scene.leak && scene.passenger === 'out' ? clock(scene.air - now) : undefined;
        const next = driftingPodFirst(scene) ? ['Treibende Kapsel bergen', 'Collect the drifting pod']
            : !scene.freed ? cutHint(active,save) ?? [`Tür öffnen ${done}`, `Opening door ${done}`]
            : pods > 1 ? ['Beide Kapseln bergen', 'Collect both pods']
            : pods === 1 ? ['Kapsel bergen', 'Collect the pod']
            : [`${CORE_BLAST_RANGE} km Abstand halten`, `Stay ${CORE_BLAST_RANGE} km clear`];
        return [`Explosion in ${left} · ${air ? `Luft in der Kapsel ${air} · ` : ''}${next[0]}`,
            `Blast in ${left} · ${air ? `Pod air ${air} · ` : ''}${next[1]}`];
    }
    if (id === 'dump-ore' && scene.dumped) {
        const ore = oreLeft(active, save), all = scene.ore ?? ORE_CRATES;
        return [`Frachter schützen (${alive}/2) · Erzkisten ${ore}/${all}`, `Defend the freighters (${alive}/2) · Ore crates ${ore}/${all}`];
    }
    if (id === 'prize-crew') {
        if (!active.progress?.exposed) return scene.seen ? undefined : ['Flieg näher ran und scanne die Bright Mercy', 'Close in and scan the Bright Mercy'];
        if (!scene.until) return undefined;
        if (scene.state) return ['Übrige Piraten abwehren', 'Fight off the remaining pirates'];
        const ship = active.actors.find(actor => actor.key === 'mercy');
        const hull = Math.ceil((ship ? ship.hull / Math.max(1, ship.maxHull) : 1) * 100);
        return [`Bei ${PRIZE_HULL * 100} % Feuer einstellen · Hülle ${hull} % · Sprung in ${left}`,
            `Cease fire at ${PRIZE_HULL * 100}% hull · Now ${hull}% · Jump in ${left}`];
    }
    if (scene.probe && !scene.seen) return TO_THE_WRECK;
    if (scene.closer && !scene.close && active.phase === 'discovered')
        return [`Bis auf ${CUT_RANGE} km an den Rumpf heran`, `Close to ${CUT_RANGE} km to look at the hull`];
    if (id === 'someone-inside' && scene.until) {
        if (scene.freed) return (active.survivors?.rescued ?? 0) < 1 ? ['Kapsel bergen', 'Collect the pod'] : ['Piraten abwehren', 'Fight off the pirates'];
        const done = percent(scene.work ?? 0, HATCH_SECONDS);
        const next = cutHint(active,save) ?? [`Luke öffnen ${done}`, `Opening hatch ${done}`];
        return [`Luft für ${left} · ${next[0]}`, `Air left ${left} · ${next[1]}`];
    }
}

// ------------------------------------------------------------------- cards
const pick = (label, distressChoice, extra) => ({label, distressChoice, ...extra});
const ask = (label, next) => ({label, next});
const row = (label, value) => ({label, value});
const reading = active => row(['BEFUND', 'READINGS'], situationReading(active));

// A call is a short conversation. Nobody announces what a reply will lead to:
// the people on the radio say what they want and what it would cost them, the
// readings say what is there. Never more than three replies at a time. The
// pilot can also answer with the ship, by flying closer, shooting or leaving.
export function situationCard(active, save, node, {nodes, recovery, transferRange}) {
    const id = situationOf(active), {scene} = active;
    if (!id) return;
    // The ordinary dispute brings its own statements.
    delete nodes.accounts;
    const involved = active.phase === 'involved';
    const card = (kicker, title, extra) => {node.mission = {kicker, title, rows: extra};};
    const quiet = text => {node.text = text; node.silent = true;};
    const say = (key, text, ...choices) => {nodes[key] = {silent: true, text, choices};};
    const leave = pick(['Weiterfliegen.', 'Leave the scene.'], 'decline');
    const running = [pick(['Weitermachen.', 'Continue.'], 'close', {primary: true}), pick(['Hilfe abbrechen.', 'Stop helping.'], 'withdraw')];
    const status = () => row(['STATUS', 'STATUS'], situationObjective(active, save));

    if (id === 'behind-bulkhead') {
        const {engineer, passenger} = harborCrew(active);
        if (involved) {
            const pods = podsLeft(scene);
            if (driftingPodFirst(scene)) quiet(['Hol zuerst die treibende Kapsel an Bord. Flieg dann zum Heck der Cold Harbor.',
                'Pick up the drifting pod first. Then fly to the stern of the Cold Harbor.']);
            else if (!scene.freed) quiet([`Bremse auf höchstens ${CUT_SPEED} km/s. Bleib ${BULKHEAD_SECONDS} Sekunden lang im Umkreis von ${CUT_RANGE} km, um die Tür zu öffnen.`,
                `Slow to ${CUT_SPEED} km/s or less. Stay within ${CUT_RANGE} km of the wreck for ${BULKHEAD_SECONDS} seconds to open the door.`]);
            else if (pods) quiet(pods === 1 ? [`Hol die letzte Kapsel an Bord. Geh dann auf mindestens ${CORE_BLAST_RANGE} km Abstand.`,
                `Pick up the last pod. Then get at least ${CORE_BLAST_RANGE} km from the wreck.`]
                : [`Hol beide Rettungskapseln an Bord. Geh dann auf mindestens ${CORE_BLAST_RANGE} km Abstand.`,
                    `Pick up both pods. Then get at least ${CORE_BLAST_RANGE} km from the wreck.`]);
            else quiet(scene.passenger === 'lost' ? [`Halte mindestens ${CORE_BLAST_RANGE} km Abstand zum Wrack.`, `Stay at least ${CORE_BLAST_RANGE} km from the wreck.`]
                : [`Beide sind an Bord. Halte mindestens ${CORE_BLAST_RANGE} km Abstand zum Wrack.`,
                    `Both survivors are aboard. Stay at least ${CORE_BLAST_RANGE} km from the wreck.`]);
            card(['RETTUNG', 'RESCUE'], 'Cold Harbor', [status()]);
            node.choices = running;
            return;
        }
        const limit = clock(CORE_SECONDS);
        node.mission.rows = [row(['WARNUNG', 'WARNING'], [`Der Reaktor explodiert in ${limit}. Im Heck ist noch jemand eingeschlossen.`,
            `The reactor will explode in ${limit}. Someone is still trapped in the stern.`])];
        node.choices = [ask(['Hört mich da drüben jemand?', 'Can anyone over there hear me?'], 'voices'), leave];
        // Each of them wants the other one out first. The pod itself tells
        // the pilot who is lying.
        say('voices', [`${engineer}: „Ich sitze hinter der Hecktür fest. Hol erst die Kapsel mit ${passenger}. Die war beim Start schon undicht.“\n${passenger}: „Ist sie nicht! Mir geht’s gut. Hol ${engineer} da raus.“`,
            `${engineer}: “I’m stuck behind the stern door. Get ${passenger}’s pod first. It was leaking when it launched.”\n${passenger}: “It was not! I’m fine. Get ${engineer} out of there.”`],
        pick([`Ich hole erst die Kapsel mit ${passenger}.`, `I’m picking up ${passenger} first.`], 'strip'),
        pick([`Halt durch, ${engineer}. Ich öffne die Tür.`, `Hang on, ${engineer}. I’ll get that door open.`], 'cut'));
    } else if (id === 'dump-ore') {
        if (involved) {
            if (scene.dumped) card(['GELEITSCHUTZ', 'ESCORT'], 'Lantern', [status()]);
            node.choices = running;
            return;
        }
        node.choices = [pick(['Ich gebe beiden Frachtern Deckung.', 'I’ll cover both freighters.'], 'help'), ask(['Was wollen die von euch?', 'What are they after?'], 'ore'), leave];
        say('ore', ['Bo: „Unser Erz. Vier Kisten, außen am Rumpf. Wenn wir die abwerfen, fliegen ein paar von denen hinterher.“\nAda: „Das sind zwei Monate Arbeit, Bo. Wovon sollen wir dann noch wen bezahlen?“',
            'Bo: “The ore. Four crates, strapped to the outside. If we drop it, some of them will go after it.”\nAda: “That’s two months’ work, Bo. What are we supposed to pay anyone with?”'],
        pick(['Wirf das Erz ab, Ada. Ich decke euren Rückzug.', 'Drop the ore, Ada. I’ll cover your escape.'], 'dump'),
        pick(['Behaltet es. Ich halte sie euch vom Leib.', 'Keep it. I’ll keep them off you.'], 'help'));
    } else if (id === 'prize-crew') {
        if (!active.progress?.exposed) {
            if (scene.state) {
                quiet(['Die Bright Mercy macht sich zum Sprung bereit.', 'The Bright Mercy is getting ready to jump.']);
                node.mission = undefined;
                node.choices = [running[0]];
                return;
            }
            if (!scene.seen) {
                const approach = pick(['Ich komme näher und scanne eure Triebwerke.', 'I’ll move in and scan your engines.'], 'approach');
                node.mission.rows = [row(['LAGE', 'SITUATION'], ['Die Besatzung meldet einen Antriebsschaden.', 'The crew reports engine trouble.'])];
                node.choices = [ask(['Was ist mit eurem Antrieb?', 'What happened to your drive?'], 'drive'), approach, leave];
                say('drive', ['Bright Mercy: „Der … ging einfach aus. Ist doch egal. Bist du allein da draußen?“',
                    'Bright Mercy: “It just … quit. What does it matter? Are you out there on your own?”'], approach, leave);
                return;
            }
            quiet(situationReading(active));
            node.mission = undefined;
            node.choices = [ask(['Wen habt ihr da eingesperrt?', 'Who have you got locked in there?'], 'offer'), leave];
            say('offer', ['Bright Mercy: „Na schön. Das ist die Crew. Unser eigenes Schiff ist Schrott, wir brauchen nur das hier. Lass uns springen, dann setzen wir alle drei in eine Rettungskapsel.“',
                'Bright Mercy: “All right. That’s the crew. Our own ship’s scrap and we need this one, that’s all. Let us jump and we’ll put all three of them in an escape pod.”'],
            pick(['Lasst die Besatzung sofort frei, sonst schieße ich.', 'Release the crew now or I’ll open fire.'], 'fight'), pick(['Ich lasse euch springen. Haltet euer Wort und setzt die Crew in der Kapsel aus.', 'I’ll let you jump. You’d better keep your word about that pod.'], 'release'));
            return;
        }
        if (scene.state) {
            quiet(situationEnding(scene.state === 'freed' ? 'prize-freed' : scene.state === 'gone' ? 'prize-escaped' : 'prize-destroyed'));
            node.choices = running;
            return;
        }
        card(['ENTFÜHRUNG', 'HIJACKING'], 'Bright Mercy', [reading(active)]);
        node.choices = [pick(['Ich hindere sie am Sprung.', 'I’ll keep them from jumping.'], 'close', {primary: true}), pick(['Ich breche die Verfolgung ab.', 'I’m breaking off the pursuit.'], 'withdraw')];
    } else if (id === 'false-claim') {
        if (involved) return;
        const [marrow, gannet] = [pick(['Ich helfe Marrow und vertreibe Gannet.', 'I’ll back Marrow and drive Gannet off.'], 'side-a'), pick(['Ich helfe Gannet und vertreibe Marrow.', 'I’ll back Gannet and drive Marrow off.'], 'side-b')];
        const judge = ask(['Ich entscheide jetzt, wem das Wrack zusteht.', 'I’m ready to settle the claim.'], 'judge');
        say('judge', ['Beide haben die Waffen scharf gemacht. Von allein fliegt hier keiner weg.', 'They’ve both armed their guns. Neither of them is going to just leave.'],
            marrow, gannet, pick(['Teilt das Bergungsgut gerecht auf und sichert die Waffen.', 'Split the salvage equally and stand down.'], 'negotiate'));
        if (!scene.seen) {
            const probe = pick(['Ich fliege näher ran und scanne das Wrack.', 'I’ll fly closer and scan the wreck.'], 'probe');
            node.choices = [ask(['Einer nach dem anderen. Was ist los?', 'One at a time. What’s going on?'], 'accounts'), probe, leave];
            say('accounts', ['Marrow: „Vor elf Tagen haben wir hier eine Bake angebracht. Die hängt noch.“\nGannet: „Vor elf Tagen haben wir das Wrack angemeldet. Nummer 4417. Von einer Bake war da nichts zu sehen.“',
                'Marrow: “We put a beacon on this wreck eleven days ago. It’s still there.”\nGannet: “We filed for it eleven days ago. Number 4417. There was no beacon.”'], probe, judge);
            return;
        }
        quiet(situationReading(active));
        node.mission = undefined;
        if (!scene.close) {
            const closer = pick(['Ich fliege näher ran und prüfe die Rumpfnummer.', 'I’ll check the hull number up close.'], 'closer');
            node.choices = [ask(['Wie erklärt ihr das?', 'How do you explain that?'], 'beacon'), closer, leave];
            say('beacon', falseClaimant(active) === 'marrow' ? ['Marrow: „Die alte war kaputt. Wir haben sie getauscht.“\nGannet: „Welche alte?“',
                'Marrow: “The old one died. We swapped it out.”\nGannet: “What old one?”']
                : ['Gannet: „Dann hängt sie eben an unserem Wrack. Angemeldet haben wir es.“\nMarrow: „Seid ihr sicher, dass es dieses ist?“',
                    'Gannet: “Then it’s bolted to our wreck. We’re the ones with a claim.”\nMarrow: “Sure it’s for this one?”'], closer, judge);
            return;
        }
        const talk = key => ask([`${first(claimName(key))}, was sagt ihr zu dem Scan?`, `${first(claimName(key))}, can you explain what I found?`], key);
        node.choices = [talk('marrow'), talk('gannet'), leave];
        const liar = falseClaimant(active), honest = honestClaimant(active);
        if (honest === 'gannet') say('gannet', ['Gannet: „Seit elf Tagen warten wir auf einen Schlepper. Frag doch mal Marrow, seit wann die hier sind.“',
            'Gannet: “We’ve been waiting on a tug for eleven days. Go ask Marrow when they got here.”'],
        ask(['Ich frage Marrow, wann sie angekommen sind.', 'I’ll ask Marrow when they arrived.'], liar),
        pick(['Die Rumpfnummer stimmt. Gannet bekommt das Wrack.', 'The hull number matches. The wreck goes to Gannet.'], 'show'));
        else say('marrow', ['Marrow: „Elf Tage hocken wir schon hier. Lass dir von Gannet mal die Nummer auf ihrer Anmeldung vorlesen.“',
            'Marrow: “We’ve been sitting here for eleven days. Ask Gannet to read you the number on their claim.”'],
        ask(['Ich frage Gannet nach der Nummer.', 'I’ll check the number on Gannet’s claim.'], liar),
        pick(['Gannet hat ein anderes Wrack angemeldet. Das hier gehört Marrow.', 'Gannet filed for a different wreck. This one belongs to Marrow.'], 'show'));
        // The offer matches SILENCE_REWARD.
        say(liar, liar === 'marrow' ? ['Marrow: „Na gut, wir sind erst seit heute hier. Uns fehlen drei Raten für das Schiff. Behalt es für dich, und du kriegst achtzehnhundert. Gannet müsstest du aber selbst verjagen.“',
            'Marrow: “All right, we only got here today. We’re three payments behind on the ship. Keep it to yourself and I’ll give you eighteen hundred. You’d have to chase Gannet off, though.”']
            : ['Gannet: „Da hat jemand die falsche Nummer eingetragen. Gemerkt haben wir es erst hier. Meine Leute warten seit zwei Monaten auf ihr Geld. Behalt es für dich, und du kriegst achtzehnhundert. Marrow müsstest du aber selbst verjagen.“',
                'Gannet: “Somebody put down the wrong number. We didn’t notice till we got here. My people haven’t been paid in two months. Keep it to yourself and I’ll give you eighteen hundred. You’d have to chase Marrow off, though.”'],
        pick([`Ich zeige ${first(claimName(honest))} die Beweise. Das Wrack gehört ihnen.`, `I’ll show ${first(claimName(honest))} the evidence. It’s their wreck.`], 'show'),
        pick([`Bezahlt mich und ich vertreibe ${first(claimName(honest))}.`, `Pay me and I’ll drive off ${first(claimName(honest))}.`], 'sell'),
        pick(['Behaltet euer Geld. Ihr teilt euch das Wrack.', 'Keep your money. Split the salvage between you.'], 'negotiate'));
    } else if (id === 'someone-inside') {
        if (involved) {
            if (!scene.until) return;
            quiet(scene.freed && podsLeft(scene) === 0 ? ['Die Rettungskapsel ist an Bord. Wehr die Piraten ab.', 'The survivor is aboard. Fight off the pirates.']
                : scene.freed ? ['Hol die Rettungskapsel an Bord und wehr die Piraten ab.', 'Pick up the escape pod and fight off the pirates.']
                : [`Bleib ${HATCH_SECONDS} s lang höchstens ${CUT_RANGE} km vom Wrack entfernt. Bremse auf ${CUT_SPEED} km/s, um die Luke zu öffnen.`,
                    `Stay within ${CUT_RANGE} km of the wreck at ${CUT_SPEED} km/s or less for ${HATCH_SECONDS} seconds to open the hatch.`]);
            card(['RETTUNG', 'RESCUE'], 'Meridian Spindle', [status()]);
            node.choices = running;
            return;
        }
        if (!scene.seen) {
            const probe = pick(['Ich scanne das Wrack nach Lebenszeichen.', 'I’ll scan the wreck for signs of life.'], 'probe');
            node.choices = [ask(['Wer hatte das Wrack zuerst am Haken?', 'Who got a cable on it first?'], 'accounts'), pick(['Ich fliege näher ran und scanne das Wrack.', 'I’ll fly closer and scan the wreck.'], 'probe'), leave];
            say('accounts', ['Blue Hour: „Unser Schleppseil war zuerst dran. Macht eures los!“\nRook Field: „Wartet mal. Hört ihr das Klopfen an der Luke? Ich dachte, das wäre euer Seil.“',
                'Blue Hour: “We hooked up first. Cut your line!”\nRook Field: “Wait. Hear that knocking at the hatch? I thought it was your cable.”'],
            probe, pick(['Da klappert nur ein Seil. Teilt es euch.', 'It’s just a loose cable. Split the wreck.'], 'negotiate'));
            return;
        }
        quiet(situationReading(active));
        node.mission = undefined;
        // The bribe is the thousand every split of this wreck pays.
        const open = pick(['Seile los, beide! Ich mach die Luke jetzt auf.', 'Drop the cables, both of you! I’m opening it now.'], 'truce');
        node.choices = [open, ask(['Warum lasst ihr nicht los?', 'Why won’t you let go?'], 'cables'), leave];
        say('cables', ['Blue Hour: „Wer zuerst loslässt, geht leer aus.“\nRook Field: „Die Werft kriegt die Luke in einer Stunde auf. Lass uns das Wrack teilen, dann sind tausend für dich drin.“',
            'Blue Hour: “Whoever lets go first goes home with nothing.”\nRook Field: “The yard can have that hatch open in an hour. Let us split the wreck and there’s a thousand in it for you.”'],
        open, pick(['Gut. Teilt es und schleppt es zur Werft.', 'All right. Split it and tow it to the yard.'], 'bury'));
    } else if (id === 'relief-seals') {
        if (!involved) {
            node.choices = [...node.choices.filter(entry => entry.distressChoice === 'close'),
                ...(node.choices.some(entry => entry.distressChoice === 'recover') ? [pick(['Ich bringe dir beide Kisten Medikamente zurück.', 'I’ll bring both cases of medicine back to you.'], 'recover')] : []), leave];
            return;
        }
        if (!recovery.complete || active.progress.keep || active.force && !active.progress.returnClear) {
            if (recovery.remaining === 1) {
                quiet(['Ember: „Eine hast du. Die zweite Kiste treibt noch draußen.“',
                    'Ember: “You’ve got one. The other case is still out there.”']);
                card(['MEDIKAMENTE', 'MEDICINE'], 'Ember', [reading(active)]);
            } else if (recovery.complete && active.force && !active.progress.returnClear) {
                quiet(['Ember: „Erst müssen wir die Piraten loswerden. Dann können wir reden.“',
                    'Ember: “Get those pirates off us first. Then we can talk.”']);
            }
            node.choices = running;
            return;
        }
        const near = node.choices.some(c => c.distressChoice === 'handover');
        const decide = [near ? pick(['Hier, Ember. Ich gebe dir beide Kisten.', 'Here, Ember. Both cases are yours.'], 'handover')
            : pick([`Ich bringe sie dir. (Bis auf ${transferRange} km heranfliegen)`, `I’ll bring them over. (Fly within ${transferRange} km)`], 'close'),
        pick([`Ich bringe die Medikamente zur Klinik in ${scene.portName}.`, `I’ll deliver the medicine to the clinic at ${scene.portName}.`], 'relief')];
        quiet(['Ember: „Hast du beide? Dann bring sie rüber. Da warten Leute drauf.“', 'Ember: “Got them both? Then bring them over. People are waiting.”']);
        card(['MEDIKAMENTE', 'MEDICINE'], 'Ember', [reading(active)]);
        node.choices = [ask(['Die Kisten wurden einer Klinik gestohlen. Wofür brauchst du sie?', 'These were stolen from a clinic. Why do you need them?'], 'why'), ...decide];
        say('why', ['Ember: „Ich weiß, was auf dem Siegel steht. In meinem Camp liegen elf Leute mit Fieber. Die Klinik sagt, in drei Wochen vielleicht.“',
            'Ember: “I know what it says on the seal. I’ve got eleven people down with fever at my camp. The clinic told me maybe in three weeks.”'], ...decide);
    }
}

// Evidence comes off the pilot's own scanner, never out of a claimant's mouth.
export const situationHail = active => active.phase === 'discovered' && active.scene?.seen && ['false-claim', 'someone-inside', 'prize-crew'].includes(situationOf(active))
    ? {name: active.variant === 'trap' ? 'Bright Mercy' : 'Meridian Spindle', text: situationReading(active)} : undefined;

// ----------------------------------------------------------------- endings
const ENDINGS = {
    'crew-freed': ['Cold Harbor · Beide Überlebenden gerettet', 'Cold Harbor · Both survivors rescued'],
    'engineer-freed': ['Cold Harbor · Eine Person aus dem Heck gerettet. Die treibende Kapsel ging verloren.', 'Cold Harbor · Engineer rescued. The drifting pod was lost.'],
    'pod-saved': ['Cold Harbor · Kapsel geborgen. Für die Person im Heck kam die Hilfe zu spät.', 'Cold Harbor · Drifting pod recovered. The engineer died.'],
    'nobody-saved': ['Cold Harbor · Niemand hat die Explosion überlebt.', 'Cold Harbor · No one survived the explosion.'],
    'ore-kept': ['Lantern · Gesamte Erzladung gerettet', 'Lantern · All of the ore recovered'],
    'ore-lost': ['Lantern · Ein Teil der Erzladung ging verloren.', 'Lantern · The convoy lost some of its ore.'],
    'prize-freed': ['Bright Mercy · Die Crew hat ihr Schiff zurück.', 'Bright Mercy · The crew has its ship back.'],
    'prize-escaped': ['Bright Mercy · Piraten sind mit der Crew als Geiseln entkommen.', 'Bright Mercy · The pirates escaped with the crew as hostages.'],
    'prize-destroyed': ['Bright Mercy · Das Schiff wurde mit der Crew an Bord zerstört.', 'Bright Mercy · Ship destroyed with the crew aboard'],
    'claim-proven': ['Meridian Spindle · Die Beweise haben den Streit geklärt.', 'Meridian Spindle · The evidence settled the dispute.'],
    'claim-sold': ['Meridian Spindle · Du hast die Beweise für Geld verschwiegen.', 'Meridian Spindle · You took money to hide the evidence.'],
    'truce-freed': ['Meridian Spindle · Eine Person aus dem Wrack gerettet', 'Meridian Spindle · One survivor rescued from the wreck'],
    'truce-late': ['Meridian Spindle · Die Luft im Wrack reichte nicht bis zur Rettung.', 'Meridian Spindle · The survivor ran out of air before help arrived.'],
    'left-inside': ['Meridian Spindle · Hinter der Luke war noch jemand. Niemand hat sie rechtzeitig geöffnet.', 'Meridian Spindle · Someone was still behind the hatch. No one opened it in time.'],
    'seals-returned': ['Ember hat die gestohlenen Medikamente bekommen.', 'You gave Ember the stolen medicine.'],
    'seals-kept': ['Du hast die gestohlenen Medikamente behalten.', 'You kept the stolen medicine.'],
    'relief-aboard': ['Medikamente zur Klinik bringen', 'Deliver the medicine to the clinic'],
    'relief-delivered': ['Medikamente bei der Klinik abgeliefert', 'Medicine delivered to the clinic'],
};
export const situationEnding = ending => Object.hasOwn(ENDINGS, ending ?? '') ? ENDINGS[ending] : undefined;
export const SITUATION_ENDINGS = Object.freeze(Object.keys(ENDINGS));
export const claimantName = claimName;
