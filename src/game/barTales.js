// Conversations with the six regulars in barRegulars.js. A script is rebuilt
// from the saved facts after every decision, so closing the panel is always safe.
import {CAST, NAMES, has, metRegular, note, regularState, regularsActive, settleRegulars, since, whereIs, whereNext, RUN_SITE} from './barRegulars.js';
import {deal, finish, purse, stakesOpen, swapCard, table} from './barWager.js';
import {activateMission, filterShipmentBriefing} from './missions.js';
import {localNest} from './frontier.js';
import {recentDeed, DEED_LINES, deedLineIndex} from './worldDeeds.js';
import {marketReport} from './marketEvents.js';
import {COMMODITIES, LOCATIONS} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {cargoFree} from './economy.js';
import {recordSortieCredit} from './careerMetrics.js';
import {createEquipmentRecord, receiveEquipment, refreshInventoryProjection, registerInventoryDefinitions} from './equipmentInventory.js';
import {formatCredits} from './random.js';
import {getLanguage, t} from './i18n.js';
import {dialogueText} from './adventureDialogues.js';

const T = (en, de) => ({en, de});
const PLACES = {
    helix: T('at Helix', 'auf Helix'), rook: T('at Rookhaven', 'auf Rookhaven'), vesper: T('on Vesper', 'auf Vesper'),
    azure: T('on Azure', 'auf Azure'), cairn: T('at Cairn Yard', 'auf Cairn'),
    [RUN_SITE]: T('out by the Crosswind jump point', 'draußen am Crosswind-Sprungpunkt'),
};
const JOB = 'kit-filters';
export const PRICES = {licence:2500, pump:1500, run:4000, runCut:2500, clinic:2000, loan:4000, hush:3000, sheet:1000, tell:500, market:300, nest:400, mark:500, filters:200};

// ——— Building blocks ———
const say = (text, choices, extra) => ({text, ...(choices ? {choices} : {returnTo:'start'}), ...extra});
const go = (label, next) => ({label, next});
const act = (label, regular, next) => ({label, regular, next});
const back = (label = T('Let’s talk about something else.', 'Reden wir über etwas anderes.')) => ({label, next:'hub', back:true});
const leave = (label = T('I should get going.', 'Ich muss dann mal los.')) => ({label, complete:true});

function money(save, credits, category = 'other') {
    save.player.credits += credits;
    recordSortieCredit(save, credits, category);
}

// Everybody can say where the others are, because they really are there.
// Somebody the pilot has only heard about can be asked for as well.
const MENTIONED = {gage:'suki-won', suki:'gage-past', amos:'pearl-asked', pearl:'named-pearl'};
function seekNodes(c, nodes) {
    const known = CAST.filter(key => key !== c.key && (metRegular(c.save, key) || c.f(MENTIONED[key])));
    if (!known.length) return;
    nodes.seek = say(c.formal ? T('Certainly. Whom do you need?', 'Gern. Wen suchen Sie denn?') : T('Sure. Who do you need?', 'Klar. Wen suchst du denn?'),
        known.map(key => go(T(NAMES[key], NAMES[key]), 'seek-' + key)).concat(back()));
    for (const key of known) {
        const name = NAMES[key].split(' ')[0], at = whereIs(c.save, key), next = whereNext(c.save, key);
        const place = PLACES[at], onward = next && PLACES[next];
        nodes['seek-' + key] = say(at === c.port
            ? T(`${name}? Right here, unless you know another one. Try the other side of the room.`, `${name}? Ist doch hier. Schau mal auf der anderen Seite.`)
            : onward ? T(`${name} should be ${place.en} just now. After that it’s usually ${onward.en.replace(/^(at|on) /, '')}.`,
                `${name} müsste gerade ${place.de} sein. Danach geht es meistens weiter ${onward.de.replace(/^auf /, 'nach ')}.`)
                : T(`You’ll find ${name} ${place.en}. No plans to move on, as far as I know.`, `${name} findest du ${place.de}. Soweit ich weiß, auch noch länger.`));
    }
    c.topics.push(go(T('I’m looking for somebody.', 'Ich suche jemanden.'), 'seek'));
}

// News about the others travels by table talk. Each speaker tells the newest
// piece once. After that the ordinary deeds of the pilot come up.
const TALK = {
    'azure-sick': {not:['kit'], text:T('Two divers from the reef crew are in the clinic on Azure. Their filters gave out while they were asleep in the habitat. The labels said they were new.',
        'Zwei Taucher vom Riff liegen auf Azure in der Klinik. Ihre Filter haben versagt, während sie im Habitat geschlafen haben. Auf dem Etikett stand, sie wären neu.')},
    'kit-reported': {not:['kit', 'amos'], text:T('Customs walked into Kit Sayer’s lock-up and carried out every box. Kit stood there and held the door for them. What else can you do?',
        'Der Zoll war in Kit Sayers Lager und hat jede einzelne Kiste rausgetragen. Kit stand daneben und hat ihnen die Tür aufgehalten. Was willst du auch sonst machen?')},
    'run-saved': {not:['suki', 'cass'], text:T('The Marigold made it out through Crosswind with raiders all over her. I heard somebody sat there with Suki the whole time. That was you, wasn’t it?',
        'Die Marigold ist bei Crosswind rausgekommen, obwohl ihr die Piraten schon am Heck hingen. Angeblich ist jemand die ganze Zeit bei Suki geblieben. Das warst du, oder?')},
    'run-lost': {not:['suki', 'gage'], text:T('They’ve taken the Marigold off the board at the traffic desk. The crew are all right. I keep looking for her name anyway.',
        'In der Verkehrsleitung haben sie die Marigold von der Tafel genommen. Der Crew geht es gut. Ich suche den Namen trotzdem jedes Mal.')},
    'marigold-sold': {not:['suki', 'gage'], text:T('Gage Okoro has his ship back. He’s given up the card table at Helix and moved into the yard at Cairn with her. Suki didn’t stay to watch.',
        'Gage Okoro hat sein Schiff wieder. Den Kartentisch auf Helix hat er aufgegeben, er wohnt jetzt bei ihr in der Werft auf Cairn. Suki wollte sich das nicht mit ansehen.')},
    'gage-confessed': {not:['pearl', 'gage', 'amos'], text:T('Gage and Pearl had a long talk at Helix, and she threw a drink at him. The next evening they were at the same table again. Nobody’s been brave enough to ask.',
        'Gage und Pearl haben auf Helix lange geredet, und dann hat sie ihm ein Glas ins Gesicht gekippt. Am nächsten Abend saßen sie wieder am selben Tisch. Bisher hat sich niemand getraut zu fragen.')},
    'cass-licensed': {not:['cass'], text:T('Have you seen Cass Ward since she got her licence? She shows it to people. She showed it to me twice in one evening.',
        'Hast du Cass Ward gesehen, seit sie den Flugschein hat? Sie zeigt ihn allen. Mir hat sie ihn an einem Abend zweimal gezeigt.')},
    'cass-caught': {not:['cass', 'kit'], text:T('Cass Ward was stopped with somebody else’s cargo in her hold. They’ve barred her from the licence for five years. She won’t say whose cargo it was.',
        'Cass Ward ist mit fremder Ladung erwischt worden. Fünf Jahre Sperre für den Flugschein. Und sie sagt niemandem, wem die Ladung gehört hat.')},
};
function gossipNodes(c, nodes) {
    const {save, key} = c, heard = regularState(save).heard;
    for (const [id, item] of Object.entries(TALK)) nodes['talk-' + id] = say(item.text);
    const news = Object.keys(TALK).filter(id => has(save, id) && !TALK[id].not.includes(key) && !heard.includes(key + ':' + id))
        .sort((a, b) => regularState(save).facts[b] - regularState(save).facts[a])[0];
    const label = T('Have you heard anything?', 'Hast du was Neues gehört?');
    if (news) return c.topics.push(act(label, `talk:${key}:${news}`, 'talk-' + news));
    const deed = recentDeed(save, 'patron');
    if (!deed) return;
    const pool = DEED_LINES.patron[deed.kind];
    nodes.deed = say(t(pool[deedLineIndex(save, deed, pool)], {name:deed.name}), undefined, {deed, channel:'patron'});
    c.topics.push(go(label, 'deed'));
}

// ——— The card table ———
const plain = result => T(`${result} credits`, `${result} Credits`);
function wagerNodes(c, nodes) {
    const {save} = c, view = table(save), n = regularState(save).wager.n;
    const open = stakesOpen(save);
    nodes.rules = say(T('Three cards each. You may throw one back and draw another, and then we bet. Three of a kind beats a run, a run beats a pair, and if nobody has anything, the highest card takes it. If one of us raises, the other pays the same again or folds.',
        'Jeder kriegt drei Karten. Eine darfst du tauschen, danach wird gesetzt. Ein Drilling schlägt eine Folge, eine Folge schlägt ein Paar, und wenn keiner was hat, gewinnt die höchste Karte. Wer erhöht, zwingt den anderen, noch mal dasselbe draufzulegen oder auszusteigen.'));
    nodes.stakes = say(open.length ? T('Gladly. What are we playing for?', 'Gern. Um wie viel spielen wir?')
        : save.player.credits < 200 ? T('Keep your money tonight. I don’t take a pilot’s last two hundred credits. I’ve been on the other end of that.',
            'Behalt dein Geld heute. Ich nehme keinem die letzten zweihundert Credits ab. Ich weiß, wie sich das anfühlt.')
            : T('You’ve cleaned me out. Give me a little while to win it back from somebody else.', 'Du hast mich ausgenommen. Gib mir ein bisschen Zeit, dann hole ich es mir bei jemand anderem zurück.'),
    open.map(stake => act(plain(stake), 'deal:' + stake)).concat(back(T('Maybe later.', 'Vielleicht später.'))));
    if (view) {
        const cards = {mine:view.mine};
        nodes[`swap-${n}`] = say(T('Gage deals three each and turns his own up at the corner. “Do you want to change one?”', 'Gage gibt jedem drei Karten und hebt bei seinen kurz die Ecken an. „Willst du eine tauschen?“'),
            view.mine.flatMap((card, i) => view.mine.indexOf(card) < i ? [] : act(T(`Throw away the ${card}.`, `Die ${card} abwerfen.`), 'swap:' + i))
                .concat(act(T('I’ll keep these.', 'Ich behalte sie.'), 'swap:none')), {cards, silent:true});
        const tell = view.fidgets
            ? T('Gage squares up the deck, although nobody has touched it.', 'Gage schiebt den Stapel gerade, obwohl ihn niemand angefasst hat.')
            : T('Gage looks at his cards once and leaves them alone.', 'Gage sieht seine Karten einmal an und lässt sie dann liegen.');
        const afford = save.player.credits >= view.stake;
        nodes[`bet-${n}`] = say(view.raises
            ? T(`${tell.en} “I’ll put in another ${view.stake}.”`, `${tell.de} „Ich lege noch mal ${view.stake} drauf.“`)
            : T(`${tell.en} “I’m happy with what’s on the table.”`, `${tell.de} „Mir reicht, was auf dem Tisch liegt.“`),
        (view.raises
            ? [...afford ? [act(T(`I’ll see you. ${view.stake} more.`, `Ich gehe mit. Noch mal ${view.stake}.`), 'play:call')] : [],
                act(T('I fold.', 'Ich steige aus.'), 'play:fold')]
            : [act(T('Let’s see them.', 'Dann zeig mal.'), 'play:show'),
                ...afford ? [act(T(`I’ll raise. ${view.stake} more.`, `Ich erhöhe. Noch mal ${view.stake}.`), 'play:raise')] : []]), {cards, silent:true});
    }
    const last = c.result;
    if (last) {
        const words = {
            won: T(`“That’s yours.” He pushes ${last.bet * 2} credits across.${last.bluff ? ' “I had nothing. You knew that, didn’t you?”' : ''}`,
                `„Das ist deins.“ Er schiebt dir ${last.bet * 2} Credits rüber.${last.bluff ? ' „Ich hatte gar nichts. Das hast du gewusst, oder?“' : ''}`),
            lost: T('“Not this time.” He collects the money without looking pleased about it. “You played that properly. The cards didn’t.”',
                '„Diesmal nicht.“ Er streicht das Geld ein, ohne sich groß zu freuen. „Gespielt hast du das richtig. Lag an den Karten.“'),
            split: T('“Well, look at that.” Gage slides your stake back to you. “I don’t see that twice in a month.”', '„Na, sieh mal einer an.“ Gage schiebt dir deinen Einsatz zurück. „Das habe ich keine zweimal im Monat.“'),
            folded: T('He takes the pot and puts his cards back into the deck, face down. “Sensible. Or not. I’ll let you wonder.”', 'Er nimmt den Pott und steckt seine Karten verdeckt zurück in den Stapel. „Vernünftig. Oder auch nicht. Darüber darfst du jetzt nachdenken.“'),
            'backed-down': T(`He looks at the money for a while and turns his cards over. “No. I don’t believe you, but not for that much.” You take ${last.bet * 2} credits.`,
                `Er sieht sich das Geld eine Weile an und dreht die Karten um. „Nein. Ich glaube dir nicht, aber so viel ist es mir nicht wert.“ Du nimmst ${last.bet * 2} Credits.`),
        };
        nodes[`done-${last.n}`] = say(words[last.result], [
            ...open.length ? [{label:T('Another hand.', 'Noch eine Runde.'), next:'stakes', back:true}] : [],
            back(T('That’s enough cards for now.', 'Genug Karten für heute.'))], {silent:true,
            cards:{mine:last.mine, ...(last.result === 'folded' ? {} : {his:last.his})}});
    }
}
const wagerNode = save => {
    const {n, hand} = regularState(save).wager;
    return hand ? (hand.phase === 'swap' ? 'swap-' : 'bet-') + n : undefined;
};

// ——— Gage Okoro ———
function gage(c) {
    const {save, f} = c, nodes = {}, played = regularState(save).wager.n > 0;
    const soured = f('statement-sold');
    c.hub = T('What else can I do for you?', 'Was kann ich sonst noch für dich tun?');
    let hello;
    if (!c.met) hello = T('Good evening. That chair’s free, if you’d like it. I’m Gage. I deal three-card here most nights, for small money and decent company.',
        'Guten Abend. Der Stuhl ist frei, wenn du magst. Ich bin Gage. Ich spiele hier fast jeden Abend Dreikarten, um kleines Geld und mit netten Leuten.');
    else if (f('sale-known')) hello = T('I told Pearl myself, in the end. I told her what I’d paid you to keep quiet, too. It cost me three thousand credits to find out that I could have done it for nothing.',
        'Am Ende habe ich es Pearl selbst gesagt. Auch, was ich dir fürs Schweigen gezahlt habe. Dreitausend Credits hat es mich gekostet, um zu merken, dass ich es umsonst haben konnte.');
    else if (soured) hello = T('You’ve had your money. I don’t think we have anything else to talk about.', 'Dein Geld hast du bekommen. Ich wüsste nicht, was wir noch zu besprechen hätten.');
    else if (c.once('pearl-truth', f('pearl-truth'))) hello = T('Pearl wrote to me. It was one line long. “I know, Gage.” I packed the same night. You were right to tell her. I only wish I’d had the nerve to save you the trouble.',
        'Pearl hat mir geschrieben. Eine einzige Zeile. „Ich weiß es, Gage.“ Noch in derselben Nacht habe ich gepackt. Es war richtig, dass du es ihr gesagt hast. Ich wünschte nur, ich hätte dir das abgenommen.');
    else if (c.once('gage-confessed', f('gage-confessed'))) hello = T('I told her. I’d been afraid of that conversation for eight years, and it was over in the time it takes to play a hand. She says I’m to go on dealing. I don’t think she means it kindly. I think she wants to be able to see me.',
        'Ich hab es ihr gesagt. Acht Jahre hatte ich Angst vor diesem Gespräch, und dann war es so schnell vorbei wie eine Runde Karten. Sie will, dass ich weiter gebe. Nett gemeint ist das wohl nicht. Ich glaube, sie will mich im Blick behalten.');
    else if (c.once('marigold-sold', f('marigold-sold'))) hello = T('She’s mine again. I’ve got half the panels off and I keep finding my own repairs. Suki shook my hand when she signed. I’d have felt better if she’d hit me.',
        'Sie gehört wieder mir. Die halbe Verkleidung ist runter, und überall finde ich meine eigenen Reparaturen. Suki hat mir beim Unterschreiben die Hand gegeben. Eine Ohrfeige wäre mir lieber gewesen.');
    else if (c.once('run-lost', f('run-lost'))) hello = T('Suki got everybody out, they tell me. That’s the main thing. I looked after that ship for nineteen years, and I still catch myself working out which part will need replacing next.',
        'Suki hat alle rausbekommen, sagt man mir. Das ist die Hauptsache. Neunzehn Jahre habe ich mich um das Schiff gekümmert, und ich ertappe mich immer noch dabei, wie ich überlege, was als Nächstes fällig wäre.');
    else if (c.once('run-saved', f('run-saved') && f('pump-delivered'))) hello = T('I had the traffic channel on when she went out. Two minutes on the clock and not a cough from that drive. I’m not much of a drinker, but I bought the whole table one. Thank you.',
        'Ich hatte den Verkehrsfunk an, als sie rausging. Zwei Minuten auf der Uhr, und der Antrieb hat nicht einmal gehustet. Ich trinke ja kaum, aber da habe ich dem ganzen Tisch einen ausgegeben. Danke dir.');
    else if (c.once('pump-truth', f('pump-truth'))) hello = T('Suki came in, put a drink down in front of me and walked out again. She didn’t say one word. It’s the longest conversation we’ve had in two years.',
        'Suki kam rein, hat mir einen Drink hingestellt und ist wieder gegangen. Kein einziges Wort. So lange haben wir seit zwei Jahren nicht mehr miteinander geredet.');
    else if (c.once('pump-sold', f('pump-sold') && since(save, 'pump-sold') > 0)) hello = T('Suki counted fifteen hundred credits onto this table last night. She said that’s what my present had cost her. I hadn’t known I was selling it.',
        'Suki hat mir gestern Abend fünfzehnhundert Credits auf den Tisch gezählt. So viel hätte mein Geschenk sie gekostet, meinte sie. Ich wusste gar nicht, dass ich es verkaufe.');
    else if (c.once('pump-delivered', f('pump-delivered'))) hello = T('Suki has a new pump, I hear, from a friend who won’t give a name. She looked straight at me when she told the bar about it. I dropped a card.',
        'Suki hat eine neue Pumpe, hört man. Von jemandem, der seinen Namen nicht nennen will. Als sie es an der Bar erzählt hat, hat sie mich direkt angesehen. Mir ist eine Karte runtergefallen.');
    else if (f('pump-taken')) hello = T('Is she still flying on the old pump? I don’t want to nag you. It’s only that I’ve started listening to the traffic channel at night.',
        'Fliegt sie immer noch mit der alten Pumpe? Ich will dich nicht drängen. Aber ich höre inzwischen nachts den Verkehrsfunk ab.');
    else hello = played ? T('There you are. Sit down. The last lot played as if they had a ship to catch.', 'Da bist du ja wieder. Setz dich. Die Letzten haben gespielt, als müssten sie gleich los.')
        : T('Evening. The chair’s still free.', 'Guten Abend. Der Stuhl ist immer noch frei.');

    if (!soured) {
        wagerNodes(c, nodes);
        const running = wagerNode(save);
        c.topics.push(running ? {label:T('Let’s finish that hand.', 'Spielen wir die Runde zu Ende.'), next:running, back:true}
            : {label:T('Deal me in.', 'Ich spiele mit.'), next:'stakes', back:true});
        if (!played) c.topics.push(go(T('How does the game work?', 'Wie geht das Spiel?'), 'rules'));
    }
    nodes.past = say(T('I flew a hauler called the Marigold for nineteen years. Two years ago I put her on this table against Suki Ahn’s savings, and Suki won. She kept my engineer on, and she keeps the ship clean. It could have gone to somebody worse.',
        'Neunzehn Jahre lang bin ich einen Frachter geflogen, die Marigold. Vor zwei Jahren habe ich sie hier am Tisch gegen Suki Ahns Erspartes gesetzt, und Suki hat gewonnen. Meinen Maschinisten hat sie behalten, und das Schiff hält sie in Ordnung. Es hätte schlimmer kommen können.'),
    [go(T('You bet your own ship?', 'Du hast dein eigenes Schiff gesetzt?'), 'bet-ship'), back()]);
    nodes['bet-ship'] = say(T('I was two payments behind and I’d had a good week at cards. I’d like to tell you there was more thinking in it than that.',
        'Ich war mit zwei Raten im Rückstand und hatte eine gute Woche am Tisch. Ich würde dir gern erzählen, dass ich mir mehr dabei gedacht habe.'));
    if (!soured && !f('marigold-sold')) c.topics.push(act(T('What did you do before this?', 'Was hast du früher gemacht?'), 'hear:gage-past', 'past'));

    // The pump. He wants to do the decent thing and he wants his ship.
    const pumpOpen = (f('gage-past') || f('suki-won')) && c.returning && !f('pump-taken') && !f('pump-silent') && !f('run-saved') && !f('run-lost');
    nodes.pump = say(T('It’s the Marigold. Her transfer pump cracks every four thousand hours. I changed it twice and never put it in the log, because the insurer would have asked questions. By my count Suki is a hundred hours short of the next one.',
        'Es geht um die Marigold. Alle viertausend Stunden reißt bei ihr die Förderpumpe. Zweimal habe ich sie getauscht und nie ins Logbuch geschrieben, sonst hätte die Versicherung Fragen gestellt. Nach meiner Rechnung fehlen Suki noch hundert Stunden bis zum nächsten Mal.'),
    [go(T('Have you told her?', 'Hast du es ihr gesagt?'), 'pump-told'), back()]);
    const decide = [
        act(T('Give me a new pump. I’ll take it to Suki before she leaves.', 'Gib mir eine neue Pumpe. Ich bringe sie Suki vor dem Abflug.'), 'pump-take', 'pump-given'),
        act(T('Say nothing. Buy the Marigold back when the pump breaks.', 'Sag Suki nichts. Wenn die Pumpe ausfällt, kaufst du die Marigold zurück.'), 'pump-wait', 'pump-waits'),
        go(T('You should tell her yourself.', 'Sag es ihr doch selbst.'), 'pump-self'),
        back(T('I need to think about it.', 'Darüber muss ich nachdenken.')),
    ];
    nodes['pump-told'] = say(T('I’ve written her three letters and burned three letters. It reads like a man who wants his ship back. And I do want her back. If that pump goes, the repair will cost more than Suki has, and I’d finally be able to afford the Marigold. So I sit here and deal another hand.',
        'Drei Briefe habe ich ihr geschrieben, und alle drei habe ich verbrannt. Es klingt nach einem Mann, der sein Schiff zurückwill. Und das will ich ja auch. Wenn die Pumpe reißt, kostet die Reparatur mehr, als Suki hat, und dann könnte ich mir die Marigold endlich leisten. Also sitze ich hier und gebe die nächste Runde.'), decide);
    nodes['pump-self'] = say(T('I should. She was sitting over there last week. I got as far as standing up, and then I went and bought a drink I didn’t want.',
        'Müsste ich. Letzte Woche saß sie gleich da drüben. Ich bin sogar aufgestanden. Und dann habe ich mir etwas zu trinken geholt, das ich gar nicht wollte.'), decide);
    nodes['pump-given'] = say(T('There’s one in my locker. I bought it the week I lost the ship, if you can believe that. Take it now, before I change my mind. And please don’t say it’s from me. She’d send it straight back.',
        'In meinem Spind liegt eine. Gekauft habe ich sie in der Woche, in der ich das Schiff verloren habe, falls du mir das glaubst. Nimm sie gleich mit, bevor ich es mir anders überlege. Und sag bitte nicht, dass sie von mir ist. Sie würde sie sofort zurückschicken.'));
    nodes['pump-waits'] = say(T('You’re the first one to say it out loud. I’ve been thinking it for a year, and it sounds worse from somebody else. All right. I’ll wait, and I’ll keep my mouth shut.',
        'Du sprichst es als Erstes laut aus. Ich denke seit einem Jahr daran, aber von jemand anderem klingt es schlimmer. Gut. Ich warte ab und halte den Mund.'));
    if (pumpOpen) c.topics.push(go(T('Something’s bothering you.', 'Dich beschäftigt doch was.'), 'pump'));

    // The statement.
    const settled = f('pearl-truth') || f('gage-willing') || f('statement-sold') || f('statement-given') || f('pearl-lied') || f('pearl-refused');
    const trusts = f('pump-delivered') || f('pump-taken') || regularState(save).wager.n >= 3;
    nodes.named = say(T('Then you know what I paid for the Marigold. Pike wanted one name or he’d take the ship. I gave him Tobin Rowan. He was twenty-four, and he’d bought me breakfast that morning.',
        'Dann weißt du ja, was die Marigold mich gekostet hat. Pike wollte einen Namen, sonst hätte er das Schiff genommen. Ich habe ihm Tobin Rowan genannt. Der war vierundzwanzig und hatte mir am selben Morgen das Frühstück ausgegeben.'), [
        go(T('Suki says you folded a winning hand.', 'Suki sagt, du bist mit dem besseren Blatt ausgestiegen.'), 'sevens'),
        trusts ? act(T('Tell Pearl yourself. She ought to hear it from you.', 'Sag es Pearl selbst. Sie sollte es von dir hören.'), 'gage-willing', 'willing')
            : go(T('Tell Pearl yourself. She ought to hear it from you.', 'Sag es Pearl selbst. Sie sollte es von dir hören.'), 'unwilling'),
        act(T('Here. It’s your signature. You decide what happens to it.', 'Hier. Es ist deine Unterschrift. Entscheide du, was damit passiert.'), 'statement-give', 'given'),
        act(T('This paper could stay in my pocket for three thousand credits.', 'Für dreitausend Credits bleibt das Papier in meiner Tasche.'), 'statement-sell', 'sold'),
        back(T('I haven’t decided what to do with it.', 'Ich weiß noch nicht, was ich damit mache.')),
    ]);
    nodes.sevens = say(T('Three sevens. I couldn’t sit in that cockpit any more without hearing him say good morning. Then Suki put her savings down, and I saw a way to be rid of the ship and call it bad luck.',
        'Drei Siebenen. Ich konnte nicht mehr in dem Cockpit sitzen, ohne zu hören, wie er guten Morgen sagt. Dann legte Suki ihr Erspartes auf den Tisch, und ich dachte: So wirst du das Schiff los und kannst es Pech nennen.'), nodes.named.choices.slice(1));
    nodes.willing = say(T('She sits across the room from me and asks after my back. Every week. All right. The next time we’re both here, I’ll do it before she can take her coat off. Hold on to the paper until then, in case I lose my nerve.',
        'Sie sitzt da drüben und fragt mich, wie es meinem Rücken geht. Jede Woche. Na gut. Wenn wir das nächste Mal beide hier sind, sage ich es ihr, bevor sie den Mantel ausgezogen hat. Behalt das Papier so lange. Falls mich der Mut verlässt.'));
    nodes.unwilling = say(T('With you standing behind me to make sure? I hardly know you. Come and sit down for a few hands first. Then ask me again.',
        'Und du stehst hinter mir und passt auf? Ich kenne dich doch kaum. Setz dich erst mal ein paar Runden zu mir. Dann kannst du mich noch mal fragen.'));
    nodes.given = say(T('He folds the page until it’s small enough to disappear in his hand. “You could have done anything with this. I don’t know what I’ll do either. But I’ll have to look at it now, and that’s more than I’ve managed so far.”',
        'Er faltet das Blatt so klein, dass es in seiner Hand verschwindet. „Du hättest alles Mögliche damit machen können. Ich weiß auch noch nicht, was ich tue. Aber jetzt muss ich es ansehen, und das ist mehr, als ich bisher geschafft habe.“'));
    nodes.sold = say(T('He counts it out twice, slowly. “That’s what I had put by for the Marigold. Take it. And find yourself another table.”',
        'Er zählt das Geld langsam ab, zweimal. „Das war für die Marigold zurückgelegt. Nimm es. Und such dir einen anderen Tisch.“'), [leave(T('Goodbye, Gage.', 'Mach’s gut, Gage.'))]);
    if (f('statement-taken') && !settled) c.topics.push(go(T('I’ve read what you signed for Amos Pike.', 'Ich habe gelesen, was du für Amos Pike unterschrieben hast.'), 'named'));
    return {hello, nodes};
}

// ——— Suki Ahn ———
function suki(c) {
    const {save, f} = c, nodes = {};
    c.hub = T('What else?', 'Was noch?');
    const pay = f('pump-sold') ? PRICES.runCut : PRICES.run;
    const stalledWithPump = f('run-saved') && f('run-stalled') && f('pump-taken') && !f('pump-delivered');
    const debt = f('run-saved') && f('run-stalled') && !f('suki-lent') && !f('marigold-sold');
    let hello;
    if (!c.met) hello = T('If you’re selling something, I’ve already got one. … Sorry. Suki Ahn, I run the Marigold. It’s been a long week, and I’ve started answering people before they speak.',
        'Falls du was verkaufen willst: Hab ich schon. … Entschuldige. Suki Ahn, mir gehört die Marigold. Die Woche war lang, und inzwischen antworte ich den Leuten, bevor sie was gesagt haben.');
    else if (f('run-left')) hello = T('I watched your drive light go. I had two crewmen in the pod with me, and one of them asked when you’d be back. Sit somewhere else, please.',
        'Ich habe gesehen, wie dein Antrieb angesprungen ist. Zwei von meinen Leuten saßen neben mir in der Kapsel, und einer hat gefragt, wann du wiederkommst. Setz dich bitte woanders hin.');
    else if (c.once('run-lost', f('run-lost'))) hello = T('You stayed until there was nothing left to stay for. I haven’t forgotten that. I fly for the colony now. It’s regular hours and somebody else’s ship. I still wake up because the pumps aren’t running.',
        'Du bist geblieben, bis es nichts mehr zu verteidigen gab. Das vergesse ich dir nicht. Ich fliege jetzt für die Kolonie. Geregelte Zeiten, fremdes Schiff. Nachts wache ich immer noch auf, weil ich keine Pumpen höre.');
    else if (c.once('marigold-sold', f('marigold-sold'))) hello = T('I sold her. The yard wanted eleven thousand and I had seven, and Gage paid what I asked without looking at the figure. He cried a bit. I was too tired to mind.',
        'Ich habe sie verkauft. Die Werft wollte elftausend, ich hatte sieben, und Gage hat bezahlt, ohne auf den Preis zu schauen. Ein bisschen geweint hat er auch. Ich war zu müde, um mich daran zu stören.');
    else if (stalledWithPump && !f('told-pump')) hello = T('Gage asked me how the new pump was running. I said, what new pump? So he told me who he’d given it to. We sat out there for a minute without a drive, and it was in your hold the whole time.',
        'Gage hat mich gefragt, wie die neue Pumpe läuft. Ich so: welche neue Pumpe? Da hat er mir erzählt, wem er sie gegeben hat. Wir lagen da draußen eine Minute ohne Antrieb, und die ganze Zeit war sie in deinem Laderaum.');
    else if (f('suki-lent')) hello = since(save, 'suki-lent') >= 1800 && !f('suki-repaid')
        ? T('Good, you’re here. I’ve got your money. There’s five hundred on top, and I don’t want to hear a word about it.', 'Gut, dass du da bist. Ich habe dein Geld. Es sind fünfhundert mehr, und darüber will ich kein Wort hören.')
        : T('She’s running again. I’ve paid the yard, I’ve paid the crew, and you’re next on the list.', 'Sie fliegt wieder. Die Werft ist bezahlt, die Crew auch, und du bist als Nächstes dran.');
    else if (debt) hello = T('We got out. I want to say that first, because the rest isn’t so good. The transfer pump split and took the feed lines with it. The yard wants eleven thousand. I have seven.',
        'Wir sind rausgekommen. Das muss ich zuerst sagen, denn der Rest ist weniger schön. Die Förderpumpe ist gerissen und hat die Zuleitungen gleich mitgenommen. Die Werft will elftausend. Ich habe sieben.');
    else if (c.once('run-saved', f('run-saved'))) hello = T('All the stores arrived, and so did all three of my crew. The loader cried, but he’ll tell you he had something in his eye. I’ve put your name on the list by the airlock. You can come aboard whenever you like.',
        'Die Ladung ist angekommen, und meine drei Leute auch. Der Lademeister hat geweint, aber dir wird er sagen, er hatte was im Auge. Dein Name steht jetzt auf der Liste an der Schleuse. Du kannst an Bord, wann du willst.');
    else if (c.once('pump-sold', f('pump-sold') && since(save, 'pump-sold') > 0)) hello = T('There’s a G and an O scratched on the inside of that pump. He gave it to you to give to me, didn’t he? I’ve paid him the fifteen hundred as well. If you want to fly for me, it’s less money now.',
        'Innen in der Pumpe sind ein G und ein O eingeritzt. Er hat sie dir gegeben, damit du sie mir gibst, stimmt’s? Die fünfzehnhundert habe ich ihm auch noch gezahlt. Wenn du für mich fliegen willst, kriegst du jetzt weniger.');
    else if (f('run-accepted')) hello = T('We leave when you do. I’ll wait for you by the Crosswind jump point.', 'Wir fliegen los, wenn du losfliegst. Ich warte am Crosswind-Sprungpunkt auf dich.');
    else hello = T('Hello again. I’ve got ten minutes and half a sandwich. What do you need?', 'Hallo noch mal. Ich habe zehn Minuten und ein halbes Brot. Was gibt’s?');

    if (f('run-left')) return {hello, nodes, closed:true};
    nodes.week = say(T('Three runs out of Helios this month, and three times there were raiders waiting where I stopped to charge the drive. I don’t post a schedule and I don’t chat on the radio. So either they’re lucky, or somebody’s telling them.',
        'Dreimal bin ich diesen Monat aus Helios raus, und dreimal haben Piraten genau da gewartet, wo ich den Antrieb aufladen musste. Ich hänge keinen Flugplan aus, und ich plaudere nicht über Funk. Entweder die haben Glück, oder jemand sagt es ihnen.'), [
        act(T('Who knows your route?', 'Wer kennt deine Route?'), 'hear:named-pearl', 'crew'),
        go(T('Do you need an escort to Crosswind?', 'Brauchst du Geleitschutz bis Crosswind?'), 'offer'), back()]);
    nodes.crew = say(T('My engineer, my loader and the woman at the traffic desk. I’d trust the first two with my life. And if it’s for sale, it’ll be on Pearl Rowan’s table. She just won’t tell me who brought it.',
        'Mein Maschinist, mein Lademeister und die Frau in der Verkehrsleitung. Den ersten beiden würde ich mein Leben anvertrauen. Und wenn der Plan zu kaufen ist, liegt er bei Pearl Rowan auf dem Tisch. Von wem sie ihn hat, sagt sie mir aber nicht.'));
    nodes.won = say(T('I won her from Gage Okoro at Helix. He folded, and I turned his cards over after he’d gone to the bar. Three sevens. He had me beaten. I’ve never asked him about it, and he’s never asked me whether I looked.',
        'Von Gage Okoro, auf Helix, beim Kartenspielen. Er ist ausgestiegen, und als er an der Bar war, habe ich seine Karten umgedreht. Drei Siebenen. Er hätte gewonnen. Ich habe ihn nie danach gefragt, und er mich nie, ob ich nachgesehen habe.'));
    nodes.offer = say(T(`I’m taking medical stores out through Crosswind. With a full hold my drive needs two minutes to charge, and that’s a long time to sit still. I can pay ${formatCredits(pay)} to somebody who’ll sit there with me.`,
        `Ich bringe Medizinvorräte über Crosswind raus. Mit vollem Laderaum braucht mein Antrieb zwei Minuten zum Aufladen, und das ist lange, wenn man nur dasitzt. ${formatCredits(pay)} kann ich zahlen, wenn jemand so lange bei mir bleibt.`), [
        act(T('I’ll be there. I’ll cover you at Crosswind until you can jump.', 'Ich decke dich am Crosswind-Sprungpunkt, bis du springen kannst.'), 'run-accept', 'accepted'),
        back(T('Not today.', 'Heute nicht.'))]);
    nodes.accepted = say(T('Good. We’ll be waiting at the Crosswind jump point. I won’t start the drive until I can see you. If you know anybody else who can shoot, I won’t complain.',
        'Gut. Wir warten am Crosswind-Sprungpunkt. Ich fahre den Antrieb erst hoch, wenn ich dich sehe. Und falls du noch jemanden kennst, der schießen kann: Ich beschwere mich nicht.'));
    const runDone = f('run-accepted') || f('run-saved') || f('run-lost');
    if (!f('run-saved') && !f('run-lost')) c.topics.push(f('suki-raids') && !runDone ? go(T('About that escort. Where would we meet?', 'Wegen des Geleitschutzes. Wo treffen wir uns?'), 'offer')
        : act(T('What kind of week?', 'Was war denn los?'), 'hear:suki-raids', 'week'));
    if (!f('run-lost') && !f('marigold-sold')) c.topics.push(act(T('How did you come by your ship?', 'Wie bist du an dein Schiff gekommen?'), 'hear:suki-won', 'won'));

    // Handing over the pump.
    nodes.part = say(T('She turns it over and reads the number on the side. “That’s for an old Holt drive. Nobody keeps those in stock. Who told you I’d need one?”',
        'Sie dreht das Teil um und liest die Nummer an der Seite. „Die ist für einen alten Holt-Antrieb. So was hat doch keiner mehr auf Lager. Wer sagt dir, dass ich eine brauche?“'), [
        act(T('Gage sent it. Your pump’s about to crack. This one’s yours.', 'Die ist von Gage. Deine Pumpe reißt bald. Hier, nimm die neue.'), 'pump-truth', 'part-truth'),
        act(T('The pump’s a gift. They asked me not to say who sent it.', 'Die Pumpe ist geschenkt. Wer sie schickt, soll ich nicht sagen.'), 'pump-anon', 'part-anon'),
        act(T('I’ll sell you the pump for 1,500 credits.', 'Für 1.500 Credits gehört die Pumpe dir.'), 'pump-sell', 'part-sold'),
        back(T('Let me hold on to it for now.', 'Ich behalte sie erst mal.'))]);
    nodes['part-truth'] = say(T('He knew that? And he’s been sitting across the room from me for two years? … No, wait. He also went and bought me a pump. All right. I’ll be angry until tonight, and then I’ll get him a drink.',
        'Das hat er gewusst? Und sitzt seit zwei Jahren im selben Raum wie ich? … Nein, warte. Er hat mir auch eine Pumpe gekauft. Na schön. Bis heute Abend bin ich sauer, und dann gebe ich ihm einen aus.'));
    nodes['part-anon'] = say(T('I don’t like presents without a name on them. I like drifting around without a drive even less. Tell them it’s going in tonight. And tell them I’ll find out who it was.',
        'Ich mag keine Geschenke, auf denen kein Name steht. Aber ohne Antrieb herumtreiben mag ich noch weniger. Sag Bescheid, dass sie heute Abend eingebaut wird. Und dass ich rausfinde, von wem sie ist.'));
    nodes['part-sold'] = say(T('Fifteen hundred, for a part nobody knew I needed. That’s the crew’s dinner for a month. … No, it’s fine. I’d rather have it than not. Here.',
        'Fünfzehnhundert für ein Teil, von dem niemand wusste, dass ich es brauche. Davon isst die Crew einen Monat. … Nein, schon gut. Lieber so als gar nicht. Hier.'));
    if (f('pump-taken') && !f('pump-delivered') && !f('run-saved') && !f('run-lost')) c.topics.unshift(go(T('I’ve brought you a transfer pump.', 'Ich habe dir eine Förderpumpe mitgebracht.'), 'part'));

    // The leak.
    nodes.sheet = say(T('Give me that. … That’s my loader’s handwriting. His rent went up. He told me about it himself, and I said I was sorry to hear it and changed the subject.',
        'Zeig mal her. … Das ist die Handschrift von meinem Lademeister. Seine Miete ist gestiegen. Er hat es mir sogar erzählt, und ich hab gesagt, das tut mir leid, und das Thema gewechselt.'),
    [go(T('What will you do with him?', 'Was machst du jetzt mit ihm?'), 'loader'), back()]);
    nodes.loader = say(T('Pay him properly, and not let him near the charts for a while. Then I’ll take a different line into Crosswind. Whoever has the old one can sit there and wait for me.',
        'Ihn anständig bezahlen und ihn eine Weile nicht an die Karten lassen. Und dann fliege ich Crosswind anders an. Wer den alten Plan hat, kann dort gern auf mich warten.'));
    if ((f('sheet-bought') || f('sheet-seen')) && !f('sheet-told') && !f('run-saved') && !f('run-lost'))
        c.topics.unshift(act(f('sheet-bought') ? T('Pearl Rowan was selling your run sheet. I bought it.', 'Pearl Rowan wollte deinen Flugplan verkaufen. Ich habe ihn gekauft.')
            : T('Pearl Rowan has your run sheet, and it’s for sale.', 'Pearl Rowan hat deinen Flugplan, und sie verkauft ihn.'), 'sheet-tell', f('sheet-bought') ? 'sheet' : 'sheet-word'));
    nodes['sheet-word'] = say(T('For sale? How much? No, don’t tell me. Only three people have seen that sheet, and one of them had his rent put up last month. I’ll talk to him. And I’ll take a different line into Crosswind.',
        'Sie verkauft ihn? Für wie viel? Nein, sag’s mir nicht. Den Plan kennen nur drei Leute, und einem davon haben sie letzten Monat die Miete erhöht. Ich rede mit ihm. Und Crosswind fliege ich anders an.'));

    nodes['pump-sorry'] = say(T('I believe you. I’d like to say it doesn’t matter, because nobody got hurt. Next time somebody gives you something for me, bring it to me the same day.',
        'Das glaube ich dir. Und eigentlich ist es ja egal, es ist niemand verletzt worden. Aber wenn dir das nächste Mal jemand etwas für mich gibt, dann bring es am selben Tag.'));
    nodes['pump-hard'] = say(T('I see. Well, I’ve never had anybody tell me that to my face. I don’t know whether to thank you.', 'Aha. Das hat mir noch keiner ins Gesicht gesagt. Ich weiß gar nicht, ob ich mich bedanken soll.'));
    if (stalledWithPump && !f('told-pump')) c.topics.unshift(
        act(T('I should have given it to you. I’m sorry.', 'Ich hätte sie dir geben müssen. Es tut mir leid.'), 'hear:told-pump', 'pump-sorry'),
        act(T('I wanted to see whether he was right.', 'Ich wollte sehen, ob er recht hat.'), 'hear:told-pump', 'pump-hard'));
    nodes.loan = say(T('Four thousand? You’ve already been shot at on my account. … I’ll take it. I’m not proud enough to lose her over it. You’ll have it back.',
        'Viertausend? Du hast dich doch schon für mich beschießen lassen. … Ich nehme es an. So stolz bin ich nicht, dass ich sie dafür hergebe. Du kriegst es zurück.'));
    if (debt && save.player.credits >= PRICES.loan) c.topics.unshift(act(T('I can lend you the four thousand.', 'Die viertausend kann ich dir leihen.'), 'suki-loan', 'loan'));
    nodes.repaid = say(T('There. Now we’re even, and I can stop hiding when I see you coming.', 'So. Jetzt sind wir quitt, und ich muss mich nicht mehr verstecken, wenn ich dich kommen sehe.'));
    if (f('suki-lent') && !f('suki-repaid') && since(save, 'suki-lent') >= 1800) c.topics.unshift(act(T('Thank you.', 'Danke dir.'), 'suki-repay', 'repaid'));
    return {hello, nodes};
}

// ——— Pearl Rowan ———
export function tips(save) {
    const f = fact => has(save, fact), bought = regularState(save).heard, list = [];
    const factor = f('pearl-truth') || f('gage-confessed') ? 0 : f('pearl-refused') || f('truth-late') ? 2 : 1;
    const offer = (id, price, label, text, regular) => list.push({id, price:price * factor, label, text, regular});
    if (f('suki-raids') && !f('run-saved') && !f('run-lost') && !f('sheet-told')) offer('sheet', PRICES.sheet, T('The Marigold’s run sheet', 'Den Flugplan der Marigold'),
        T('It gives the point where she stops to charge and how long she’ll be there. Two people asked for it before you. Now it’s yours, and I won’t sell it a second time.',
            'Da steht drauf, wo sie zum Aufladen hält und wie lange. Vor dir haben schon zwei andere gefragt. Jetzt gehört er dir, und ich verkaufe ihn kein zweites Mal.'), 'sheet-bought');
    if (metRegular(save, 'kit') && !f('filters-known') && !f('kit-reported')) offer('filters', PRICES.filters, T('What Kit Sayer keeps in those crates', 'Was in Kit Sayers Kisten ist'),
        T('Filters for breathing sets. They’re four years past their date, and Kit has taken the stamps off. The buyers on Azure think they’re getting new ones.',
            'Filter für Atemgeräte. Vier Jahre über dem Datum, und Kit hat die Stempel entfernt. Die Käufer auf Azure glauben, sie kriegen neue Ware.'), 'filters-known');
    if (regularState(save).wager.n > 0 && !f('statement-sold')) offer('tell', PRICES.tell, T('How to beat Gage at cards', 'Wie man Gage beim Kartenspielen schlägt'),
        T('Watch his hands when he raises. If he starts tidying the deck, he usually has nothing. If he leaves everything where it is, believe him. He doesn’t know he does it, and I’d be grateful if it stayed that way.',
            'Achte auf seine Hände, wenn er erhöht. Wenn er den Stapel zurechtrückt, hat er meistens nichts. Wenn er alles liegen lässt, glaub ihm. Er merkt das selbst nicht, und ich wäre dir dankbar, wenn es so bliebe.'));
    const event = marketReport(save, 'tip');
    if (event) {
        const up = Object.keys(event.goods).filter(id => event.goods[id] > 0), down = Object.keys(event.goods).filter(id => event.goods[id] < 0);
        const names = (ids, language) => ids.map(id => t(COMMODITIES[id].name)).map(name => language === 'en' ? name.toLowerCase() : name).join(language === 'de' ? ' und ' : ' and ');
        const place = LOCATIONS[event.port].name;
        const en = [up.length && `They’re short of ${names(up, 'en')} at ${place}, and they’ll pay well over the usual price.`, down.length && `${place} has more ${names(down, 'en')} than it can store. You can fill a hold there cheaply.`].filter(Boolean).join(' ');
        const de = [up.length && `Auf ${place} fehlt es an ${names(up, 'de')}. Dafür zahlen sie gerade deutlich mehr als sonst.`, down.length && `Auf ${place} liegt mehr ${names(down, 'de')} herum, als ins Lager passt. Da kriegst du den Laderaum günstig voll.`].filter(Boolean).join(' ');
        offer(`market-${event.port}-${Math.floor(event.at)}`, PRICES.market, T('Where to sell this week', 'Wo sich gerade ein Geschäft lohnt'), T(en, de), 'market');
    }
    const nest = localNest(save.world, save.player.systemId) ?? save.world.frontier?.sectors[SYSTEMS[save.player.systemId]?.sectorId]?.nest;
    if (nest?.plan) {
        const place = LOCATIONS[nest.zone].name, count = nest.plan.slots.length;
        offer('nest-' + nest.id, PRICES.nest, T('Which gate to avoid', 'Welches Tor man meiden sollte'),
            T(`There’s a band sitting on ${place} in ${SYSTEMS[nest.system].name}. ${count} ships, and they don’t all show themselves at once.`,
                `Bei ${place} in ${SYSTEMS[nest.system].name} sitzt eine Bande. ${count} Schiffe, und die zeigen sich nicht alle auf einmal.`));
    }
    const mark = save.activeMissions.find(m => m.kind === 'bounty' && m.plan?.slots?.length > 1);
    if (mark) {
        const others = mark.plan.slots.length - 1, flights = mark.plan.groups.length;
        offer('mark-' + mark.id, PRICES.mark, T(`Who flies with ${mark.targetName}`, `Wer mit ${mark.targetName} fliegt`),
            T(others === 1 ? 'One other ship. They trust each other, so don’t expect the second to run when the first is hit.' : `${others} others${flights > 1 ? `, and they come in ${flights} separate flights. If it looks too easy, the rest are still on the way` : ', all in one flight'}.`,
                others === 1 ? 'Ein zweites Schiff. Die beiden vertrauen sich, also rechne nicht damit, dass das andere abhaut, wenn du eins triffst.' : `${others} weitere Schiffe${flights > 1 ? `, und sie kommen in ${flights} Gruppen. Wenn es dir zu leicht vorkommt, ist der Rest noch unterwegs` : ', alle zusammen in einer Gruppe'}.`));
    }
    for (const tip of list) tip.bought = bought.includes('tip:' + tip.id) || !!tip.regular && tip.regular !== 'market' && f(tip.regular);
    return list;
}
function pearl(c) {
    const {save, f} = c, nodes = {};
    c.hub = T('Was there something else, dear?', 'War sonst noch etwas, Herzchen?');
    const friend = f('pearl-truth') || f('gage-confessed');
    let hello;
    if (!c.met) hello = T('Sit where I can see you, would you? My neck isn’t what it was. I’m Pearl Rowan. People tell me things, and I pass them on to whoever needs them most. That’s usually whoever pays.',
        'Setz dich so, dass ich dich sehen kann, ja? Mein Nacken macht nicht mehr alles mit. Pearl Rowan. Die Leute erzählen mir Dinge, und ich gebe sie an die weiter, die sie am nötigsten brauchen. Meistens sind das die, die bezahlen.');
    else if (f('sale-known') && !f('truth-late')) hello = T('Gage told me. He told me about the three thousand credits as well. You had my brother in your pocket, and you sold him a second time. We’re closed.',
        'Gage hat es mir gesagt. Auch das mit den dreitausend Credits. Du hattest meinen Bruder in der Tasche und hast ihn ein zweites Mal verkauft. Wir haben geschlossen.');
    else if (f('lie-found') && !f('truth-late')) hello = f('ambush-met')
        ? T('So they found you. I did wonder. Amos came to see how I’d taken the news, you see, and there wasn’t any. I’d have accepted it if you’d said you didn’t want to tell me. I don’t sell guesses, and I don’t like being handed one.',
            'Sie haben dich also gefunden. Ich war mir nicht sicher. Amos wollte nämlich wissen, wie ich die Nachricht aufgenommen habe. Nur hatte ich gar keine. Hättest du gesagt, du willst es mir nicht verraten, hätte ich das akzeptiert. Ich verkaufe keine Vermutungen, und ich lasse mir auch keine andrehen.')
        : T('Amos came to ask how I’d taken the news. I told him there wasn’t any. I’d have accepted it if you’d said you didn’t want to tell me. I sold your flight plan this morning. I thought you should hear it from me.',
            'Amos war hier und wollte wissen, wie ich die Nachricht aufgenommen habe. Ich habe ihm gesagt, dass es keine gab. Hättest du gesagt, du willst es mir nicht verraten, hätte ich das akzeptiert. Heute früh habe ich deinen Flugplan verkauft. Das solltest du von mir erfahren.');
    else if (c.once('gage-confessed', f('gage-confessed'))) hello = T('He told me before I’d got my coat off. I threw his own drink at him. Then I bought him another, because he’d started to shake. I haven’t forgiven him. But he’s here every week, and I let him deal.',
        'Er hat es mir gesagt, da hatte ich den Mantel noch an. Ich habe ihm sein eigenes Glas ins Gesicht gekippt. Dann habe ich ihm ein neues bestellt, weil er so gezittert hat. Verziehen habe ich ihm nicht. Aber er ist jede Woche hier, und ich lasse ihn geben.');
    else if (c.once('pearl-truth', f('pearl-truth'))) hello = T('I wrote to Gage. I had eight years’ worth to say, and in the end it was one line. He’s at Cairn now. I haven’t decided whether I’ll go. Sit down. You don’t pay at this table any more.',
        'Ich habe Gage geschrieben. Acht Jahre lang hatte sich etwas angestaut, und am Ende war es eine einzige Zeile. Er ist jetzt auf Cairn. Ob ich hinfahre, weiß ich noch nicht. Setz dich. An diesem Tisch zahlst du nichts mehr.');
    else if (c.once('truth-late', f('truth-late'))) hello = T('You came back and said it to my face. That counts for something. It doesn’t count for a discount.', 'Du bist zurückgekommen und hast es mir ins Gesicht gesagt. Das ist etwas wert. Aber keinen Rabatt.');
    else if (f('pearl-refused')) hello = T('It’s the pilot who keeps secrets. You’re welcome to sit down. It’s double for you, as I said.', 'Ach, die Verschwiegenheit in Person. Setz dich ruhig. Für dich kostet es das Doppelte, wie gesagt.');
    else if (c.once('pearl-lied', f('pearl-lied') && since(save, 'pearl-lied') > 0)) hello = T('Hello, dear. No, nothing new about Tobin. I’ve asked Amos to come and see me. Perhaps he’ll tell me what he wouldn’t tell you.',
        'Hallo, Herzchen. Nein, wegen Tobin gibt es nichts Neues. Ich habe Amos gebeten, mal vorbeizukommen. Vielleicht erzählt er mir, was er dir nicht sagen wollte.');
    else if (f('statement-taken') && !f('gage-willing') && !f('statement-given') && !f('statement-sold') && !f('pearl-lied')) hello = T('You’ve been to see Amos Pike. Don’t look so surprised, you keep touching your jacket. Take your time.', 'Du warst bei Amos Pike. Schau nicht so überrascht, du fasst dir ständig an die Jacke. Lass dir Zeit.');
    else hello = T('Back again? Then something I told you must have been true.', 'Schon wieder da? Dann muss ja etwas gestimmt haben, was ich dir erzählt habe.');

    const shut = (f('sale-known') || f('lie-found')) && !f('truth-late');
    if (!shut) {
        const list = tips(save), open = list.filter(tip => !tip.bought);
        const price = tip => tip.price ? ` · ${formatCredits(tip.price)}` : '';
        nodes.tips = say(open.length ? friend ? T('Let me see what I have for you.', 'Mal sehen, was ich für dich habe.') : T('I have a few things this evening. You pay first, and you don’t ask where I got it.', 'Ein paar Sachen habe ich heute. Bezahlt wird vorher, und woher ich es weiß, wird nicht gefragt.')
            : T('Nothing tonight. If I made something up you’d only be cross with me later.', 'Heute nichts. Und wenn ich mir etwas ausdenke, bist du mir hinterher nur böse.'),
        open.map(tip => tip.price > save.player.credits ? go(T(tip.label.en + price(tip), tip.label.de + price(tip)), 'poor')
            : act(T(tip.label.en + price(tip), tip.label.de + price(tip)), 'tip:' + tip.id, 'tip-' + tip.id)).concat(back()));
        // The tip itself can be gone from the list once it has been paid for.
        const sold = c.result?.tip;
        for (const tip of sold ? [...list, sold] : list) nodes['tip-' + tip.id] = say(tip.text, open.some(o => o.id !== tip.id)
            ? [{label:T('What else do you have?', 'Was hast du noch?'), next:'tips', back:true}, back()] : undefined);
        nodes.poor = say(T('Come back when you can afford it. I don’t run a tab. I know too much about people who do.', 'Komm wieder, wenn du es dir leisten kannst. Anschreiben gibt es bei mir nicht. Ich weiß zu viel über Leute, die das machen.'), [{label:T('Fair enough.', 'Verstehe.'), next:'tips', back:true}]);
        c.topics.push(f('suki-raids') && !f('sheet-bought') && !f('sheet-told') && !f('run-saved') && !f('run-lost')
            ? act(T('What do you have tonight?', 'Was hast du heute?'), 'hear:sheet-seen', 'tips') : go(T('What do you have tonight?', 'Was hast du heute?'), 'tips'));
        nodes.honest = say(T('Always. I sold a man a guess once, and he bet his boat on it. If I don’t know a thing, I’ll say so, and you can keep your money.',
            'Immer. Einmal habe ich jemandem eine Vermutung verkauft, und er hat sein Boot darauf gewettet. Wenn ich etwas nicht weiß, sage ich das, und du behältst dein Geld.'));
        if (!c.returning) c.topics.push(go(T('Is it always true, what you sell?', 'Stimmt es denn immer, was du verkaufst?'), 'honest'));
    }

    nodes.tobin = say(T('Because there’s one thing I’ve never been able to buy. Eight years ago my brother Tobin put a crate aboard a hauler called the Marigold. The inspector at Rookhaven opened it, and somebody on that ship gave him Tobin’s name. He died in prison in the third winter.',
        'Weil es etwas gibt, das ich nie kaufen konnte. Vor acht Jahren hat mein Bruder Tobin eine Kiste auf einem Frachter untergebracht, der Marigold. Der Zöllner auf Rookhaven hat sie geöffnet, und jemand von dem Schiff hat ihm Tobins Namen genannt. Im dritten Winter ist er im Gefängnis gestorben.'), [
        go(T('What was in the crate?', 'Was war in der Kiste?'), 'crate'),
        go(T('What would you do with the name?', 'Was würdest du mit dem Namen machen?'), 'name'),
        act(T('Who was the inspector?', 'Wer war der Zöllner?'), 'hear:pearl-asked', 'inspector'), back()]);
    nodes.crate = say(T('Rifles. I won’t dress it up for you. He was twenty-four and he owed money to people who weren’t patient. He should have done six years and come home.',
        'Gewehre. Ich will dir nichts vormachen. Er war vierundzwanzig und hatte Schulden bei Leuten, die nicht gern warten. Sechs Jahre hätte er absitzen müssen, dann wäre er nach Hause gekommen.'), nodes.tobin.choices.slice(1));
    nodes.name = say(T('I’ve had eight years to think about that, and I don’t have an answer I’d like to hear myself say. I’m telling you now so that you don’t find it out afterwards.',
        'Darüber denke ich seit acht Jahren nach, und eine Antwort, die ich gern laut sagen würde, habe ich nicht gefunden. Ich sage dir das lieber jetzt, als dass du es hinterher merkst.'), nodes.tobin.choices.slice(2));
    nodes.inspector = say(T('Amos Pike. He’s retired. He doesn’t answer my letters, and I’ve stopped sending them. He might talk to somebody who isn’t Tobin’s sister.',
        'Amos Pike. Er ist im Ruhestand. Auf meine Briefe antwortet er nicht, und irgendwann habe ich aufgehört zu schreiben. Vielleicht redet er ja mit jemandem, der nicht Tobins Schwester ist.'));
    const done = f('pearl-truth') || f('gage-confessed') || f('gage-willing') || f('pearl-refused') || f('pearl-lied') || f('statement-sold');
    if (c.returning && !done && !f('statement-taken')) c.topics.push(f('pearl-asked') ? go(T('Tell me again who the inspector was.', 'Wie hieß der Zöllner noch mal?'), 'inspector')
        : go(T('Why do you do this?', 'Warum machst du das eigentlich?'), 'tobin'));

    // The answer.
    nodes.answer = say(T('Then he did talk to you. … I’ve rehearsed this so often, and now I don’t know where to put my hands. Go on. Who was it?',
        'Dann hat er also mit dir geredet. … Ich habe mir das so oft vorgestellt, und jetzt weiß ich nicht, wohin mit den Händen. Na los. Wer war es?'), [
        act(T('Gage Okoro. He signed the statement against your brother.', 'Gage Okoro. Er hat die Aussage gegen deinen Bruder unterschrieben.'), 'pearl-truth', 'truth'),
        act(T('I know the name. I’m not going to tell you.', 'Ich kenne den Namen. Aber ich sage ihn dir nicht.'), 'pearl-refuse', 'refused'),
        act(T('There’s no name on it. Pike never wrote it down.', 'Da steht kein Name. Pike hat ihn nie aufgeschrieben.'), 'pearl-lie', 'lied')]);
    nodes.truth = say(T('Gage. … He asks after my neck. He keeps that chair for me when it’s busy. Thank you. I think I’d like to sit here on my own for a while.',
        'Gage. … Er fragt mich immer, wie es meinem Nacken geht. Wenn es voll ist, hält er mir den Stuhl frei. Danke. Ich glaube, ich möchte jetzt eine Weile allein hier sitzen.'), [leave(T('Of course.', 'Natürlich.'))]);
    nodes.refused = say(T('That’s an honest answer, and it’s a hard one. I won’t ask you again. From now on you pay double, though. I’d like you to remember every time that I’m still waiting.',
        'Das ist eine ehrliche Antwort. Und eine bittere. Ich frage dich nicht noch einmal. Aber ab jetzt zahlst du das Doppelte. Du sollst jedes Mal daran denken, dass ich noch warte.'));
    nodes.lied = say(T('Nothing at all? He kept a blank paper for eight years? … Well. Thank you for going to the trouble, dear. When are you flying out?',
        'Gar nichts? Er hat acht Jahre lang ein leeres Blatt aufgehoben? … Na gut. Danke, dass du dir die Mühe gemacht hast, Herzchen. Wann fliegst du denn weiter?'));
    if (f('statement-taken') && !done && !f('statement-given')) c.topics.unshift({label:T('Amos Pike gave me the statement.', 'Amos Pike hat mir die Aussage gegeben.'), next:'answer', back:true});
    nodes.kept = say(T('So he has it himself? Then he’s had it out on the table in front of him all week, whatever it is. … You’re telling me to go and ask him what he’s reading. All right. I’ll think about that.',
        'Er hat es jetzt selbst? Dann war es das, was er die ganze Woche vor sich liegen hatte. … Du willst, dass ich ihn frage, was er da liest. Gut. Ich denke darüber nach.'));
    if (f('statement-given') && !done) c.topics.unshift(act(T('I gave the statement to Gage Okoro.', 'Ich habe die Aussage Gage Okoro gegeben.'), 'gage-prompted', 'kept'));
    nodes.late = say(T('I know, dear. I’ve known for a while. But I wanted to see whether you’d ever come and say it. You can buy from me again. You pay double.',
        'Ich weiß, Herzchen. Schon eine ganze Weile. Aber ich wollte sehen, ob du es mir irgendwann selbst sagst. Du kannst wieder bei mir kaufen. Zum doppelten Preis.'));
    if (shut) c.topics.push(act(T('It was Gage Okoro. I should have told you.', 'Es war Gage Okoro. Ich hätte es dir sagen müssen.'), 'hear:truth-late', 'late'));
    return {hello, nodes, closed:false, quiet:shut};
}

// ——— Amos Pike ———
function amos(c) {
    const {save, f} = c, nodes = {};
    c.formal = true;
    c.hub = T('Is there anything else?', 'Kann ich sonst noch etwas für Sie tun?');
    const elsewhere = T('Let’s leave that for now.', 'Lassen wir das erst einmal.');
    let hello;
    if (!c.met) hello = T('Good evening. You’re welcome to the seat, though I’m told I’m poor company. Amos Pike. Thirty-one years with customs at Rookhaven. I’m retired, so you may relax about your hold.',
        'Guten Abend. Setzen Sie sich gern, auch wenn ich angeblich kein guter Gesellschafter bin. Amos Pike. Einunddreißig Jahre beim Zoll auf Rookhaven. Ich bin im Ruhestand, wegen Ihres Laderaums brauchen Sie sich also keine Sorgen zu machen.');
    else if (c.once('gage-confessed', f('gage-confessed'))) hello = T('Mrs Rowan has written to me. She’d like the case number, so that her brother’s file can be put next to the right name. I filled in the form myself. It’s the first one in years I’ve been glad to sign.',
        'Frau Rowan hat mir geschrieben. Sie möchte das Aktenzeichen haben, damit in der Akte ihres Bruders endlich der richtige Name steht. Das Formular habe ich selbst ausgefüllt. Zum ersten Mal seit Jahren habe ich gern etwas unterschrieben.');
    else if (c.once('pearl-truth', f('pearl-truth'))) hello = T('Mrs Rowan thanked me. I had prepared myself for a good many things, but not for that. I’d like to have been a man who deserved it.',
        'Frau Rowan hat sich bei mir bedankt. Auf vieles war ich vorbereitet, darauf nicht. Ich wäre gern jemand, der das verdient hat.');
    else if (c.once('lie-found', f('lie-found'))) hello = T('I asked Mrs Rowan how she had taken the news. She looked at me and said, “What news?” I didn’t know what to say to her. I still don’t know what to say to you.',
        'Ich habe Frau Rowan gefragt, wie sie die Nachricht aufgenommen hat. Sie sah mich an und fragte: „Welche Nachricht?“ Ich wusste nicht, was ich ihr sagen soll. Und was ich Ihnen sagen soll, weiß ich auch nicht.');
    else if (c.once('statement-taken', f('statement-taken'))) hello = T('You still have the paper. I can see that you’ve read it. I’m sorry. It weighs more than it looks, doesn’t it?', 'Sie haben das Papier noch. Und gelesen haben Sie es auch, das sehe ich. Es tut mir leid. Es wiegt mehr, als man denkt, nicht wahr?');
    else if (c.once('kit-reported', f('kit-reported'))) hello = T('They found four hundred of those filters. The young officer wanted to know how I’d known. I said that I’d listened to somebody for once.', 'Man hat vierhundert von diesen Filtern gefunden. Der junge Kollege wollte wissen, woher ich das wusste. Ich habe gesagt, ich hätte ausnahmsweise jemandem zugehört.');
    else hello = T('Good evening. I’ve kept your seat warm, in a manner of speaking. Nobody else wanted it.', 'Guten Abend. Ich habe Ihnen den Platz freigehalten, sozusagen. Es wollte ihn sonst niemand.');

    nodes.nervous = say(T('They empty their pockets while I’m ordering a drink. I’ve been shown things this year that I never once found when I was looking.',
        'Die Leute leeren ihre Taschen, während ich mir etwas zu trinken bestelle. Dieses Jahr hat man mir Dinge gezeigt, die ich im Dienst nie gefunden habe.'));
    if (!c.returning) c.topics.push(go(T('Do you still make people nervous?', 'Machen Sie die Leute immer noch nervös?'), 'nervous'));

    nodes.marigold = say(T('Yes. She wrote to me every month for a year. I have the statement. It belongs in an archive, and I took it home with me instead. A captain had to choose between his ship and a boy he hardly knew. I made him choose because it was late and I wanted to close the case.',
        'Ja. Ein Jahr lang hat sie mir jeden Monat geschrieben. Die Aussage habe ich noch. Sie gehört ins Archiv, aber ich habe sie mit nach Hause genommen. Ein Kapitän musste sich zwischen seinem Schiff und einem jungen Mann entscheiden, den er kaum kannte. Dazu habe ich ihn gezwungen, weil es spät war und ich den Fall abschließen wollte.'), [
        go(T('Who was the captain?', 'Wer war der Kapitän?'), 'captain'), back(elsewhere)]);
    nodes.captain = say(T('I’d like you to read it for yourself. I’ve had eight years to decide whether she ought to know, and I’ve only managed not to decide. Perhaps it needs somebody who wasn’t in the room.',
        'Lesen Sie es bitte selbst. Acht Jahre lang hätte ich entscheiden können, ob sie es erfahren soll, und ich habe mich nur davor gedrückt. Vielleicht muss das jemand tun, der damals nicht dabei war.'), [
        act(T('I’ll take the statement. I want to read what Gage signed.', 'Geben Sie mir die Aussage. Ich will lesen, was Gage unterschrieben hat.'), 'statement-take', 'paper'),
        back(T('I don’t want to carry that around.', 'Das will ich nicht mit mir herumtragen.'))]);
    nodes.paper = say(T('Two lines in neat handwriting. “The crate was brought aboard by Tobin Rowan, who paid me in cash. I did not ask what was in it.” Signed: Gage Okoro, master of the Marigold.',
        'Zwei Zeilen in ordentlicher Handschrift. „Die Kiste hat Tobin Rowan an Bord gebracht und bar bezahlt. Nach dem Inhalt habe ich nicht gefragt.“ Unterschrieben: Gage Okoro, Kapitän der Marigold.'), undefined, {silent:true});
    if (f('pearl-asked') && !f('statement-taken')) c.topics.push(go(T('Pearl Rowan wants to know who named her brother.', 'Pearl Rowan möchte wissen, wer ihren Bruder verraten hat.'), 'marigold'));

    // Kit's filters.
    const carrying = save.activeMissions.some(m => m.id === JOB) && !f('kit-clean');
    nodes.filters = say(T('You understand what a filter like that does? It doesn’t fail while you’re looking at it. It fails when somebody’s asleep. Leave this with me. I still know which door to knock on.',
        'Wissen Sie, was so ein Filter macht? Er versagt nicht, solange man hinsieht. Er versagt, wenn jemand schläft. Überlassen Sie das mir. Ich weiß noch, an welche Tür man da klopft.'));
    nodes['filters-given'] = say(T('You have them aboard? Then I’ll have them collected before you’ve finished your drink, and nobody will ask how they got there. There’s a reward for this sort of thing. One thousand. Take it, please. It makes the paperwork easier.',
        'Sie haben sie an Bord? Dann lasse ich sie abholen, bevor Ihr Glas leer ist, und niemand fragt, wie sie dorthin gekommen sind. Für so etwas gibt es eine Belohnung. Tausend. Nehmen Sie sie bitte. Das macht den Papierkram einfacher.'));
    nodes['filters-late'] = say(T('So it was you who flew them. … Thank you for saying so. I’ll have the rest taken off the shelves tonight. You could go and see those two divers. I never did that sort of thing, and I should have.',
        'Dann haben Sie sie also hingeflogen. … Danke, dass Sie das sagen. Den Rest lasse ich heute Nacht aus den Regalen holen. Sie könnten die beiden Taucher besuchen. Ich habe so etwas nie gemacht, und das war ein Fehler.'));
    if (f('filters-known') && !f('kit-reported') && !f('kit-clean')) c.topics.push(f('filters-dirty')
        ? act(T('Those filters on Azure. I flew them in.', 'Die Filter auf Azure. Die habe ich hingebracht.'), 'kit-report', 'filters-late')
        : carrying ? act(T('Kit sent me with expired filters. You can take all six crates.', 'Kit hat mir abgelaufene Filter mitgegeben. Nehmen Sie alle sechs Kisten mit.'), 'kit-report', 'filters-given')
        : act(T('Kit Sayer is selling old breathing filters as new.', 'Kit Sayer verkauft alte Atemfilter als neue.'), 'kit-report', 'filters'));

    // A favour.
    nodes['patrol-yes'] = say(T('Raiders at Crosswind, three times in a month? That should have been on somebody’s desk long ago. I’ll speak to the duty officer. She used to carry my bag. Two ships, and they’ll come when they’re needed.',
        'Piraten bei Crosswind, dreimal in einem Monat? Das hätte längst auf irgendeinem Schreibtisch liegen müssen. Ich rede mit der Diensthabenden. Sie hat mir früher die Tasche getragen. Zwei Schiffe, und sie kommen, wenn man sie braucht.'));
    nodes['patrol-no'] = say(T('I’d like to help, but I’m only a pensioner with opinions. If I could walk into that office with something solid, they’d owe me a favour. As it is, they’d offer me tea.',
        'Ich würde gern helfen, aber ich bin nur ein Rentner mit Meinungen. Wenn ich etwas Handfestes mitbringen könnte, wären sie mir einen Gefallen schuldig. So würden sie mir höchstens einen Tee anbieten.'));
    if (f('suki-raids') && !f('amos-patrol') && !f('run-saved') && !f('run-lost')) c.topics.push(f('kit-reported')
        ? act(T('Suki Ahn needs a patrol at Crosswind.', 'Suki Ahn braucht eine Patrouille bei Crosswind.'), 'amos-patrol', 'patrol-yes')
        : go(T('Suki Ahn needs a patrol at Crosswind.', 'Suki Ahn braucht eine Patrouille bei Crosswind.'), 'patrol-no'));
    nodes.charge = say(T('I flew the customs launch for six years. If a smuggler slowed down and let me have his tail, I always gave him plenty of room. The young officers thought I was being polite. I hear somebody followed you rather closely the other day, and found out what you’d dropped.',
        'Sechs Jahre lang bin ich das Zollboot geflogen. Wenn ein Schmuggler langsamer wurde und mir sein Heck hinhielt, habe ich immer viel Abstand gelassen. Die jungen Kollegen hielten das für Höflichkeit. Neulich ist Ihnen wohl jemand etwas zu dicht gefolgt und hat gemerkt, was Sie da abgeworfen hatten.'));
    if (f('used-charge') && !f('told-charge')) c.topics.push(act(T('Did you ever chase smugglers yourself?', 'Haben Sie selbst mal Schmuggler gejagt?'), 'hear:told-charge', 'charge'));
    return {hello, nodes};
}

// ——— Kit Sayer ———
function kit(c) {
    const {save, f} = c, nodes = {};
    c.hub = T('Anything else? I’ve got all evening, and none of it’s planned.', 'Sonst noch was? Ich habe den ganzen Abend Zeit und nichts vor.');
    const closed = f('kit-job') || f('kit-refused') || f('kit-reported');
    let hello;
    if (!c.met) hello = T('You’ve got a ship, and you’re not staring at the mask. I like you already. Kit Sayer. A seal went on me once, down on Azure, and since then I’ve brought my own air.',
        'Du hast ein Schiff, und du starrst nicht auf die Maske. Du gefällst mir jetzt schon. Kit Sayer. Mir ist auf Azure mal eine Dichtung geplatzt, und seitdem bringe ich meine Luft selbst mit.');
    else if (f('kit-reported')) hello = f('kit-told') ? T('No hard feelings. Well, some. But at least you said it to my face, and that’s more than I did for the people on Azure.', 'Schwamm drüber. Na ja, fast. Aber du hast es mir wenigstens ins Gesicht gesagt. Bei den Leuten auf Azure habe ich mich das nicht getraut.')
        : T('Somebody talked to Pike. They took the filters and the shelves, and then they came back for the trolley. I liked that trolley. You wouldn’t know anything about it, I suppose?',
            'Jemand hat mit Pike geredet. Die Filter haben sie mitgenommen und die Regale auch, und dann sind sie noch mal wegen der Sackkarre gekommen. Ich mochte die Sackkarre. Du weißt nicht zufällig was darüber?');
    else if (f('filters-clean') && !f('decoy-given')) hello = T('The clinic on Azure wrote to thank me. On actual paper. I read it four times, and then I lost money framing it. Hold on, don’t go anywhere. I’ve got something for you.',
        'Die Klinik auf Azure hat mir einen Dankesbrief geschrieben. Auf richtigem Papier. Viermal habe ich ihn gelesen und dann auch noch Geld für einen Rahmen ausgegeben. Bleib mal kurz sitzen, ich habe was für dich.');
    else if (c.once('filters-clean', f('filters-clean'))) hello = T('Have a look at me. I’m a respectable trader. I’ve got invoices. It’s terrible for my income, and I’m sleeping like a baby.', 'Sieh mich an. Ich bin jetzt seriös. Ich schreibe Rechnungen. Für die Kasse ist das eine Katastrophe, aber ich schlafe wie ein Baby.');
    else if (c.once('clinic-paid', f('clinic-paid'))) hello = T('The two divers are out of bed. I took them soup. One of them asked me what I do for a living, and I said I was between things.', 'Die beiden Taucher sind wieder auf den Beinen. Ich habe ihnen Suppe gebracht. Einer wollte wissen, was ich beruflich mache. Ich habe gesagt, ich orientiere mich gerade neu.');
    else if (f('azure-sick')) hello = T('You’ve heard about Azure. Two of the reef crew are in the clinic. I keep telling myself it could have been something else. A bad valve. There are a lot of bad valves.',
        'Das mit Azure hast du gehört. Zwei Leute vom Riff liegen in der Klinik. Ich rede mir die ganze Zeit ein, dass es auch was anderes gewesen sein kann. Ein kaputtes Ventil. Es gibt viele kaputte Ventile.');
    else if (c.once('filters-lost', f('filters-lost'))) hello = T('So the crates are gone. That was everything I had, in six boxes. I’m not blaming you. I’m just going to sit here and look at the wall for a bit.', 'Die Kisten sind also weg. Das war alles, was ich hatte, in sechs Kartons. Ich mache dir keinen Vorwurf. Ich schaue jetzt nur eine Weile die Wand an.');
    else if (f('filters-dirty')) hello = T('Delivered, paid and forgotten. That’s how I like it. … You didn’t open one, did you? No. Good.', 'Geliefert, bezahlt, vergessen. So mag ich das. … Du hast keine aufgemacht, oder? Nein. Gut.');
    else if (f('kit-job')) hello = T('Still got my crates? Lovely. Azure’s the wet one, in case you were wondering.', 'Hast du meine Kisten noch? Wunderbar. Azure ist der mit dem vielen Wasser, nur falls du suchst.');
    else if (c.once('kit-refused', f('kit-refused'))) hello = T('It’s all right, I found somebody else. No questions, no conscience and no conversation either. I’d rather have had you.', 'Schon gut, ich habe jemand anderen gefunden. Keine Fragen, kein Gewissen und leider auch kein Gespräch. Du wärst mir lieber gewesen.');
    else hello = T('My favourite pilot. I say that to all of them, but I looked pleased just now, didn’t I? You can’t tell. I was.', 'Von allen, die hier landen, bist du mir am liebsten. Das sage ich zwar jedem, aber gerade habe ich mich wirklich gefreut. Sieht man nur nicht.');

    const room = cargoFree(save.player) >= 6 && save.activeMissions.length < 6;
    const dirty = label => room ? act(label, 'kit-dirty', 'loaded') : go(label, 'full');
    nodes.full = say(T('Load them where? I’ve seen your hold. Make some room for six crates and one more job, and then come back.', 'Laden? Wohin denn? Ich habe deinen Laderaum gesehen. Schaff Platz für sechs Kisten und einen weiteren Auftrag, dann komm wieder.'));
    nodes.work = say(T('Six sealed crates for Azure Reach. Four thousand when they arrive. I’d take them myself, but I owe the clinic there an embarrassing amount of money.',
        'Sechs versiegelte Kisten nach Azure Reach. Viertausend, wenn sie ankommen. Ich würde sie ja selbst hinbringen, aber der Klinik dort schulde ich peinlich viel Geld.'), [
        dirty(T('Load them up. I’ll get all six past customs.', 'Lad sie ein. Ich bringe alle sechs Kisten am Zoll vorbei.')),
        go(T('What’s in the crates?', 'Was ist in den Kisten?'), 'inside'), back(T('Not for me.', 'Nichts für mich.'))]);
    nodes.inside = say(T('Dry goods. … Don’t look at me like that. Filters, all right? For breathing sets. They’re a bit old. Everything out here’s a bit old.',
        'Trockenware. … Schau mich nicht so an. Filter, ja? Für Atemgeräte. Sie sind ein bisschen alt. Hier draußen ist doch alles ein bisschen alt.'), [
        act(T('How old?', 'Wie alt?'), 'hear:filters-known', 'old'),
        dirty(T('Load them up. I’ll smuggle the filters into Azure.', 'Lad sie ein. Ich schmuggle die Filter nach Azure.'))]);
    const known = [
        room ? act(T('Then swap them for new ones. I’ll take those to Azure for 1,500.', 'Dann tausch sie gegen neue aus. Die fliege ich für 1.500 nach Azure.'), 'kit-clean', 'clean') : go(T('Then swap them for new ones. I’ll take those to Azure for 1,500.', 'Dann tausch sie gegen neue aus. Die fliege ich für 1.500 nach Azure.'), 'full'),
        dirty(T('Load them up. I’ll take the expired filters to Azure.', 'Lad sie ein. Ich bringe die abgelaufenen Filter nach Azure.')),
        act(T('I’m not carrying those.', 'Die fliege ich nicht.'), 'kit-refuse', 'refused')];
    nodes.old = say(T('Four years past the date. I took the stamps off. They’ll probably be fine. They’re usually fine.', 'Vier Jahre drüber. Die Stempel habe ich abgemacht. Wahrscheinlich ist alles in Ordnung. Meistens ist es das.'), [
        go(T('You wear that mask because of a bad seal.', 'Du trägst die Maske wegen einer kaputten Dichtung.'), 'shame'), ...known]);
    nodes.shame = say(T('That isn’t fair. … It’s true, but it isn’t fair. I put everything I had into that stock before I saw the dates. If I throw it away, I’m finished.',
        'Das ist unfair. … Es stimmt, aber es ist unfair. Ich habe alles, was ich hatte, in die Ware gesteckt, bevor ich das Datum gesehen habe. Wenn ich sie wegwerfe, bin ich erledigt.'), known);
    nodes.loaded = say(T('That’s what I like to hear. If a patrol asks, you’ve never met me, and I’ve never been this good-looking. Azure Reach, harbour side.', 'So mag ich das. Falls eine Patrouille fragt: Du kennst mich nicht, und ich sah auch nie so gut aus. Azure Reach, Hafenseite.'));
    nodes.clean = say(T('There’s a supplier who’d take the housings back and give me fresh ones. That leaves about enough for lunch. … Fine. Fifteen hundred for you, and you never tell anybody I did this. I’ve got a reputation.',
        'Es gibt einen Händler, der nimmt die Gehäuse zurück und gibt mir frische. Dann bleibt mir gerade genug fürs Mittagessen. … Also gut. Fünfzehnhundert für dich, und du erzählst niemandem davon. Ich habe einen Ruf zu verlieren.'));
    nodes.refused = say(T('Then I’ll find somebody who doesn’t ask. No, don’t say anything. I’m doing quite well at not thinking about it, and you’re not helping.', 'Dann suche ich mir jemanden, der nicht fragt. Nein, sag nichts. Ich schaffe es gerade ganz gut, nicht darüber nachzudenken, und du hilfst mir nicht dabei.'));
    if (!closed) c.topics.push(f('filters-known') ? go(T('Those filters are four years out of date.', 'Deine Filter sind vier Jahre abgelaufen.'), 'shame') : go(T('Do you have any work?', 'Hast du Arbeit?'), 'work'));

    nodes.gift = say(T('It’s a radar decoy. A man gave it to me instead of money. You throw it out, and whatever’s chasing you chases that. Nobody’s shooting at me these days, so you’d better have it.',
        'Ein Radartäuscher. Den hat mir jemand statt Geld gegeben. Du wirfst ihn ab, und was dich verfolgt, verfolgt dann ihn. Auf mich schießt zurzeit niemand, also nimm du ihn.'));
    if (f('filters-clean') && !f('decoy-given')) c.topics.unshift(act(T('What have you got?', 'Was hast du denn?'), 'decoy-take', 'gift'));
    nodes.call = say(T('That lot? They buy their air from me. I could mention that I’d heard about a patrol out at Crosswind. They won’t all believe it, but some of them have families. Leave it with me.',
        'Die Truppe? Die kauft ihre Luft bei mir. Ich könnte ja erwähnen, dass ich was von einer Patrouille bei Crosswind gehört habe. Alle glauben das nicht, aber ein paar von ihnen haben Familie. Überlass das mir.'));
    if (f('filters-clean') && f('suki-raids') && !f('kit-call') && !f('run-saved') && !f('run-lost')) c.topics.push(act(T('Do you know who’s been raiding Suki Ahn?', 'Weißt du, wer Suki Ahn überfällt?'), 'kit-call', 'call'));
    nodes.told = say(T('… Right. Well. I did wonder why you went so quiet. I’d like to be angrier than I am. Give me a week.', '… Aha. Ich habe mich schon gewundert, warum du auf einmal so still warst. Ich wäre gern wütender, als ich bin. Gib mir eine Woche.'));
    if (f('kit-reported') && !f('kit-told')) c.topics.unshift(act(T('It was me. I told Pike.', 'Das war ich. Ich habe es Pike erzählt.'), 'hear:kit-told', 'told'));
    nodes.sick = say(T('I know it was. You don’t have to say it as well. … The clinic wants four thousand for the two of them. I’ve got half. I counted it this morning, and then I put it back in the drawer.',
        'Ich weiß. Du musst es nicht auch noch sagen. … Die Klinik will für die beiden viertausend. Die Hälfte habe ich. Heute früh habe ich das Geld gezählt und dann wieder in die Schublade gelegt.'), [
        ...save.player.credits >= PRICES.clinic ? [act(T('I’ll pay the other half. That’s 2,000 credits for the clinic.', 'Ich zahle die andere Hälfte. Hier sind 2.000 Credits für die Klinik.'), 'clinic-pay', 'clinic')] : [],
        act(T('Give the clinic your half now. Talk to them about the rest.', 'Zahl der Klinik jetzt deinen Anteil. Über den Rest redest du mit ihnen.'), 'hear:clinic-half', 'half'),
        back(T('I don’t want to know.', 'Das will ich gar nicht wissen.'))]);
    nodes.clinic = say(T('You mean it? Then I’m taking it over there myself. If they throw me out, at least they’ll have the money. And I’m burning the rest of that stock.',
        'Meinst du das ernst? Dann bringe ich es selbst rüber. Wenn sie mich rauswerfen, haben sie wenigstens das Geld. Und den Rest von der Ware verbrenne ich.'));
    nodes.half = say(T('Start with that. … Yes. I suppose you’re allowed to turn up with half.', 'Damit anfangen. … Ja. Mit der Hälfte darf man wahrscheinlich auch auftauchen.'));
    if (f('azure-sick') && !f('clinic-paid') && !f('clinic-half') && !f('kit-reported')) c.topics.unshift(go(T('It was the filters.', 'Es waren die Filter.'), 'sick'));
    nodes.decoy = say(T('I heard you had somebody chasing a piece of tin halfway across the system. I laughed so hard I fogged the mask up.', 'Ich habe gehört, hinter dir ist jemand einem Stück Blech hinterhergeflogen. Ich habe so gelacht, dass mir die Maske beschlagen ist.'));
    if (f('used-decoy') && !f('told-decoy')) c.topics.push(act(T('What are you grinning about?', 'Was grinst du so?'), 'hear:told-decoy', 'decoy'));
    return {hello, nodes};
}

// ——— Cass Ward ———
function cass(c) {
    const {save, f} = c, nodes = {};
    c.hub = T('What else have you got?', 'Und sonst?');
    const placed = f('cass-lent') || f('cass-suki') || f('cass-kit');
    let hello;
    if (!c.met) hello = T('Is that your ship out on the pad? One of the thrusters is out of time with the others. I can hear it from here. Sorry. I’m Cass. I fix things that belong to other people.',
        'Ist das dein Schiff da draußen? Eine von den Düsen läuft nicht im Takt. Das höre ich bis hierher. Entschuldigung. Ich bin Cass. Ich repariere Sachen, die anderen Leuten gehören.');
    else if (f('cass-caught')) hello = T('They opened one crate, and then they opened all of them. I’m barred from the licence for five years. I sweep the hangar now. You said it was easy money. I’d like you to go away before I say something.',
        'Eine Kiste haben sie aufgemacht und danach alle. Fünf Jahre Sperre für den Flugschein. Ich fege jetzt den Hangar. Du hast gesagt, das wäre leicht verdientes Geld. Geh bitte, bevor ich was sage.');
    else if (f('cass-licensed') && !f('cass-repaid')) hello = T('Look at this! That’s my name, spelled correctly and everything. The examiner said my landing was “energetic”. And I’ve got your money. I told you I would.',
        'Schau dir das an! Mein Name, sogar richtig geschrieben. Der Prüfer hat gesagt, meine Landung wäre „schwungvoll“ gewesen. Und dein Geld habe ich auch. Hab ich doch versprochen.');
    else if (c.once('cass-licensed', f('cass-licensed'))) hello = f('cass-wing') && f('run-saved') ? T('Did you see me out there? I was so frightened I forgot to be frightened. Suki sent me a cake with a Balor on it. It was meant to be a Balor.',
        'Hast du mich da draußen gesehen? Ich hatte solche Angst, dass ich vergessen habe, Angst zu haben. Suki hat mir einen Kuchen mit einem Balor drauf geschickt. Sollte jedenfalls ein Balor sein.')
        : T('The yard lets me take the old Balor out now, as long as I bring it back the same colour. I’ve been to the ring and back. For nothing! Just to look at it.', 'Die Werft gibt mir jetzt den alten Balor, solange er hinterher noch dieselbe Farbe hat. Ich war am Ring und wieder zurück. Einfach so! Nur zum Anschauen.');
    else if (c.once('cass-suki', f('cass-suki'))) hello = f('run-lost') ? T('I got the loader into the pod, and then I went back for the logbook. Suki shouted at me for that. She’s kept it, though.', 'Ich habe den Lademeister in die Kapsel geschoben und bin dann noch mal zurück, das Logbuch holen. Suki hat mich dafür angebrüllt. Aber sie hat es behalten.')
        : f('run-saved') ? T('I had my arm in that drive up to the shoulder while they were shooting at us. Suki says I swore the whole time. I don’t remember that, but it sounds right.', 'Ich steckte bis zur Schulter in dem Antrieb, während die auf uns geschossen haben. Suki sagt, ich hätte die ganze Zeit geflucht. Weiß ich nicht mehr, passt aber.')
            : T('I’ve got my own bunk and my own toolbox, and the Marigold’s drive hates me personally. I’ve never been so happy. Thank you for putting in a word.', 'Ich habe eine eigene Koje und einen eigenen Werkzeugkasten, und der Antrieb der Marigold hasst mich persönlich. So gut ging es mir noch nie. Danke, dass du was gesagt hast.');
    else if (c.once('cass-lent', f('cass-lent'))) hello = T('The exam’s booked. I’ve been flying the chair in my room. My neighbour has complained about the noises.', 'Die Prüfung ist gebucht. Bis dahin fliege ich den Stuhl in meinem Zimmer. Der Nachbar hat sich schon über die Geräusche beschwert.');
    else if (f('cass-kit')) hello = T('I’m seeing Kit about that job tonight. One flight, and that’s the whole licence paid for. I can’t sit still.', 'Heute Abend rede ich mit Kit über den Job. Ein Flug, und der ganze Flugschein ist bezahlt. Ich kann gar nicht stillsitzen.');
    else hello = T('Hello! I’ve been listening for that thruster. You still haven’t had it looked at, have you?', 'Hallo! Ich hab die Düse schon gehört. Du hast sie immer noch nicht nachsehen lassen, oder?');

    if (f('cass-caught')) return {hello, nodes, closed:true};
    const offers = [
        ...save.player.credits >= PRICES.licence ? [act(T('I’ll lend you the money. 2,500 credits.', 'Ich leihe dir das Geld. 2.500 Credits.'), 'cass-lend', 'lent')] : [],
        ...metRegular(save, 'suki') && !f('run-lost') && !f('run-saved') ? [act(T('I’ll put your name forward for the engine room on Suki’s ship.', 'Ich empfehle dich Suki für den Maschinenraum der Marigold.'), 'cass-suki', 'aboard')] : [],
        ...metRegular(save, 'kit') && !f('kit-reported') && !f('kit-clean') ? [act(T('Talk to Kit Sayer about a cargo run. He pays well if you don’t ask questions.', 'Frag Kit Sayer nach einem Frachtauftrag. Er zahlt gut, solange du keine Fragen stellst.'), 'cass-kit', 'crates')] : [],
        back(T('You’ll get there.', 'Das schaffst du schon.'))];
    nodes.licence = say(T('I’ve passed everything except the part where you pay them. Two and a half thousand for the licence. I’ve had it saved up twice. The first time my sister got married, and the second time she got divorced.',
        'Ich habe alles bestanden, bis auf den Teil, bei dem man bezahlt. Zweieinhalbtausend kostet der Flugschein. Zweimal hatte ich das Geld schon zusammen. Beim ersten Mal hat meine Schwester geheiratet, und beim zweiten Mal hat sie sich scheiden lassen.'), offers);
    nodes.lent = say(T('You don’t even know me. … No, I’m not arguing. I’m leaving before you can think about it. You’ll get every credit back!', 'Du kennst mich doch gar nicht. … Nein, ich widerspreche nicht. Ich gehe, bevor du es dir überlegst. Du kriegst jeden Credit zurück!'));
    nodes.aboard = say(T('The Marigold? With the old Holt drive? I’d sleep in the engine room. I’d sleep in the engine. Do you think she’d take me? I’ll go and find her now. No, I’ll wash my hands first.',
        'Die Marigold? Mit dem alten Holt-Antrieb? Da würde ich im Maschinenraum schlafen. Ich würde in der Maschine schlafen. Meinst du, sie nimmt mich? Ich gehe sie gleich suchen. Nein, erst wasche ich mir die Hände.'));
    nodes.crates = say(T('How much is “well”? … For one trip? That’s the licence! What’s the catch? No, don’t tell me. You said not to ask.', 'Wie viel ist denn „gut“? … Für einen Flug? Das ist ja der ganze Flugschein! Wo ist der Haken? Nein, sag nichts. Man soll ja nicht fragen.'));
    if (!placed) c.topics.push(go(T('You’d rather be flying.', 'Du würdest lieber fliegen.'), 'licence'));
    nodes.repaid = say(T('Two and a half thousand. Count it. No, don’t, I counted it nine times. If you ever need somebody on your wing who’s very keen and slightly dangerous, you know where I am.',
        'Zweieinhalbtausend. Zähl nach. Nein, lass, ich hab neunmal gezählt. Und wenn du mal jemanden an deiner Seite brauchst, der sehr motiviert und leicht gefährlich ist: Du weißt, wo du mich findest.'));
    if (f('cass-licensed') && !f('cass-repaid')) c.topics.unshift(act(T('Thanks, Cass. That’s the whole loan paid back.', 'Danke, Cass. Damit ist das Darlehen zurückgezahlt.'), 'cass-repay', 'repaid'));
    nodes.wing = say(T('Out at Crosswind? With real raiders? … Yes. Yes, obviously. I’ll tell the yard it’s a test flight. That isn’t even a lie.', 'Draußen bei Crosswind? Mit echten Piraten? … Ja. Na klar. In der Werft sage ich, es ist ein Testflug. Das ist nicht mal gelogen.'));
    if (f('cass-licensed') && f('suki-raids') && !f('cass-wing') && !f('run-saved') && !f('run-lost')) c.topics.push(act(T('Will you fly with me to cover Suki’s freighter at Crosswind?', 'Deckst du mit mir Sukis Frachter am Crosswind-Sprungpunkt?'), 'cass-wing', 'wing'));
    return {hello, nodes};
}

const PEOPLE = {gage, suki, pearl, amos, kit, cass};

export function regularConversation(save, key, port, result) {
    settleRegulars(save);
    const memory = save.world.npcMemory?.['regular-' + key];
    const c = {save, key, port, result, f:fact => has(save, fact), met:metRegular(save, key),
        // Trust takes a second visit. A long evening at one table is still one visit.
        returning:memory?.met === true && save.world.time > memory.metAt, topics:[],
        // News about somebody's life opens one conversation, then things go on as usual.
        once(id, happened) {
            if (!happened || regularState(save).heard.includes(key + ':hello-' + id)) return false;
            c.greeting = key + ':hello-' + id;
            return true;
        }};
    const {hello, nodes, closed, quiet} = PEOPLE[key](c);
    if (!closed && !quiet) {
        gossipNodes(c, nodes);
        seekNodes(c, nodes);
    }
    const next = whereNext(save, key), first = memory?.metAt === save.world.time || !c.met;
    const parting = closed ? [leave(T('All right.', 'Gut.'))] : [first && next && !has(save, 'bye-' + key)
        ? act(c.formal ? T('It was good to meet you.', 'Hat mich gefreut.') : T('Good to meet you. I should get going.', 'Hat mich gefreut. Ich muss dann mal los.'), 'hear:bye-' + key, 'bye')
        : leave(c.formal ? T('Good evening, Mr Pike.', 'Auf Wiedersehen, Herr Pike.') : undefined)];
    const there = next && PLACES[next];
    if (there) nodes.bye = say(c.formal
        ? T(`Good evening. I move about a good deal, for a pensioner. If you’d like company, I’ll be ${there.en} next.`, `Auf Wiedersehen. Für einen Rentner bin ich viel unterwegs. Falls Sie Gesellschaft suchen: Als Nächstes bin ich ${there.de}.`)
        : T(`Safe flight. I’ll be here a little longer, and then I’m ${there.en}, if you’re passing.`, `Guten Flug. Ein bisschen bleibe ich noch hier. Danach findest du mich ${there.de}, falls du mal vorbeikommst.`),
    [{label:T('Goodbye.', 'Bis dann.'), complete:true}]);
    nodes.hub = say(c.hub);
    nodes.start = {text:hello, choices:[...c.topics, ...parting]};
    return {regular:key, start:'start', nodes, greeting:c.greeting};
}

function mission(save, port, clean) {
    const offer = {
        id:JOB, kind:clean ? 'transport' : 'smuggle', status:'offered', title:'Six crates for Azure', titleKey:'Six crates for Azure', issuer:NAMES.kit,
        origin:port, destination:'azure', ...(clean ? {cargoLabel:'Breathing filters'} : {commodity:'medicine'}), quantity:6,
        reward:clean ? 1500 : 4000, deposit:0, deadline:save.world.time + 5400, guild:clean ? 'merchant' : 'syndicate', guildRep:6,
        faction:clean ? 'independents' : 'pirates', regular:'kit',
        briefing:filterShipmentBriefing(clean),
    };
    const result = activateMission(save, offer, port);
    if (result.ok) {
        const crate = save.player.sealedCargo.find(item => item.missionId === JOB);
        crate.label = 'Breathing filters';
        delete crate.commodity;
    }
    return result.ok;
}

// Carry out one choice. The return value may name the next node or hand the
// interface something to show, such as the hand on the table or a trade tip.
export function chooseRegular(save, action, port) {
    const [verb, argument] = action.split(/:(.*)/s), state = regularState(save), f = fact => has(save, fact);
    const pays = credits => {
        if (save.player.credits < credits) return false;
        money(save, -credits);
        return true;
    };
    switch (verb) {
        case 'hear': note(save, argument); return {};
        // The speaker is part of the key, so each of them tells it once.
        case 'talk': state.heard.push(argument); return {};
        case 'deal': return deal(save, Number(argument)) ? {next:wagerNode(save)} : {next:'stakes'};
        case 'swap': swapCard(save, argument === 'none' ? undefined : Number(argument)); return {next:wagerNode(save)};
        case 'play': {
            const result = finish(save, argument);
            return result ? {result, next:'done-' + result.n} : {next:wagerNode(save)};
        }
        case 'tip': {
            const tip = tips(save).find(entry => entry.id === argument);
            if (!tip || tip.bought || !pays(tip.price)) return {next:'poor'};
            state.heard.push('tip:' + tip.id);
            const market = tip.regular === 'market' ? marketReport(save, 'tip') : undefined;
            if (tip.regular && tip.regular !== 'market') note(save, tip.regular);
            return {result:{tip}, market};
        }
        case 'pump-take': note(save, 'pump-taken'); return {};
        case 'pump-wait': note(save, 'pump-silent'); return {};
        case 'pump-truth': case 'pump-anon': note(save, 'pump-delivered'); note(save, verb); return {};
        case 'pump-sell': note(save, 'pump-delivered'); note(save, 'pump-sold'); money(save, PRICES.pump); return {};
        case 'sheet-tell': note(save, 'sheet-told'); return {};
        case 'run-accept':
            note(save, 'run-accepted');
            save.player.navTargetId = RUN_SITE;
            save.player.currentTargetId = RUN_SITE;
            return {};
        case 'suki-loan': if (pays(PRICES.loan)) note(save, 'suki-lent'); return {};
        case 'suki-repay': if (!f('suki-repaid')) { note(save, 'suki-repaid'); money(save, PRICES.loan + 500); } return {};
        case 'statement-take': note(save, 'statement-taken'); return {};
        case 'statement-give': note(save, 'statement-given'); return {};
        case 'statement-sell': if (!f('statement-sold')) { note(save, 'statement-sold'); money(save, PRICES.hush); } return {};
        case 'gage-willing': case 'pearl-truth': note(save, verb); return {};
        // Holding his own statement, he only needs her to ask.
        case 'gage-prompted': note(save, 'gage-willing'); return {};
        case 'pearl-refuse': note(save, 'pearl-refused'); return {};
        case 'pearl-lie': note(save, 'pearl-lied'); state.ambushAt = save.world.time + 600; return {};
        case 'kit-dirty': if (!mission(save, port, false)) return {next:'full'}; note(save, 'kit-job'); return {};
        case 'kit-clean': if (!mission(save, port, true)) return {next:'full'}; note(save, 'kit-job'); note(save, 'kit-clean'); return {};
        case 'kit-refuse': note(save, 'kit-refused'); return {};
        case 'kit-report': {
            note(save, 'kit-reported');
            const held = save.activeMissions.find(m => m.id === JOB);
            if (held) {
                note(save, 'filters-surrendered');
                save.activeMissions = save.activeMissions.filter(m => m !== held);
                save.player.sealedCargo = save.player.sealedCargo.filter(item => item.missionId !== JOB);
                money(save, 1000);
            }
            return {};
        }
        case 'amos-patrol': case 'kit-call': case 'cass-wing': case 'cass-suki': case 'cass-kit': note(save, verb); return {};
        case 'cass-lend': if (pays(PRICES.licence)) note(save, 'cass-lent'); return {};
        case 'cass-repay': if (!f('cass-repaid')) { note(save, 'cass-repaid'); money(save, PRICES.licence); } return {};
        case 'clinic-pay': if (pays(PRICES.clinic)) note(save, 'clinic-paid'); return {};
        case 'decoy-take':
            if (!f('decoy-given')) {
                // A full hold cannot refuse a present. It waits in the locker here.
                const item = createEquipmentRecord('radar-decoy', {id:'eq-kit-decoy'}), {player} = save;
                if (!receiveEquipment(player, item).ok) {
                    registerInventoryDefinitions({items:{[item.id]:item}});
                    (player.inventory ??= {version:1, items:{}}).items[item.id] = {...item, location:{kind:'station', stationId:port}};
                    refreshInventoryProjection(player);
                }
                note(save, 'decoy-given');
            }
            return {};
    }
    return {};
}

// The pilot's own notes: who is where, and what is still open between them.
export function regularNotes(save) {
    if (!regularsActive(save)) return [];
    const f = fact => has(save, fact), over = f('run-saved') || f('run-lost');
    const pump = f('pump-taken') && !f('pump-delivered') && !over && !f('run-accepted');
    const looking = f('pearl-asked') && !f('statement-taken');
    const open = {
        gage: pump && !metRegular(save,'suki') && T('Find Suki Ahn in the bar. Gage gave me a pump for her freighter.', 'Finde Suki Ahn in der Bar. Gage hat mir eine Pumpe für ihren Frachter mitgegeben.'),
        suki: f('run-accepted') && !over ? T('Meet the Marigold at the Crosswind jump point in Helios Verge. Protect Suki until she jumps.', 'Triff die Marigold am Crosswind-Sprungpunkt in Helios Verge. Beschütze Suki, bis sie springt.')
            : pump ? T('Give Suki the new pump before she leaves for Crosswind.', 'Suki braucht die neue Pumpe vor dem Abflug nach Crosswind.')
                : f('sheet-bought') && !f('sheet-told') && !over ? T('Show Suki the copy of her flight plan that Pearl sold me.', 'Zeig Suki die Kopie ihres Flugplans, die Pearl verkauft hat.')
                : f('suki-lent') && !f('suki-repaid') && T('She owes me 4,000 credits.', 'Sie schuldet mir 4.000 Credits.'),
        pearl: looking ? T('Ask Amos Pike who named Pearl’s brother in the smuggling case.', 'Frag Amos Pike, wer Pearls Bruder im Schmuggelverfahren belastet hat.')
            : f('statement-taken') && !['pearl-truth', 'pearl-refused', 'pearl-lied', 'gage-willing', 'statement-sold'].some(f)
                && (f('statement-given')
                    ? T('Tell Pearl I gave the statement back to Gage.', 'Sag Pearl, dass ich Gage die Aussage zurückgegeben habe.')
                    : T('Gage signed the statement. I can talk to him first or take it straight to Pearl.', 'Gage hat die Aussage unterschrieben. Ich kann erst mit ihm reden oder direkt zu Pearl gehen.')),
        amos: looking && T('Ask him for the statement against Tobin Rowan.', 'Frag ihn nach der Aussage gegen Tobin Rowan.'),
        kit: save.activeMissions.some(m => m.id === JOB) && (f('kit-clean')
            ? T('Take the six crates of new filters to Azure Reach.', 'Bring die sechs Kisten mit den neuen Atemfiltern nach Azure Reach.')
            : T('Smuggle six crates past customs to Azure Reach.', 'Schmuggle sechs Kisten am Zoll vorbei nach Azure Reach.')),
        cass: f('cass-lent') && !f('cass-repaid') && T('She owes me 2,500 credits.', 'Sie schuldet mir 2.500 Credits.'),
    };
    return CAST.filter(key => metRegular(save, key)).map(key => {
        const next = whereNext(save, key);
        return {key, place:whereIs(save, key), text:open[key] ? dialogueText(open[key], getLanguage()) : next ? t('Next: {place}', {place:LOCATIONS[next].shortName}) : ''};
    });
}

export function meetRegular(save, key, greeting) {
    const memory = (save.world.npcMemory ??= {})['regular-' + key] ??= {met:true, metAt:save.world.time, lastTalkedAt:0, talks:0, topics:{}};
    memory.met = true;
    memory.talks++;
    memory.lastTalkedAt = save.world.time;
    if (greeting) regularState(save).heard.push(greeting);
}
