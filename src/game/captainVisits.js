// A rescued captain gets home, and after that has a life ashore. Visits follow
// fixed flight time, so the same person is there again after a reload at the
// dock. Each captain has two stories to tell, and tells each of them once.
import {SYSTEMS} from './galaxy.js';
import {independentFlight} from './pilotLog.js';
import {CAPTAIN_RIGS, RIGS, castSeats, regularKey} from './barRegulars.js';
import {getLanguage} from './i18n.js';

const HOMEWARD = 240, SHIFT = 900;
const say = (en, de) => getLanguage() === 'de' ? de : en;

// The rescue is one story, the later favour another. A captain who is still
// expected home, lost or angry has neither.
function story(c, now) {
    const open = talk => c.heard?.[talk] === undefined || c.heard[talk] === now;
    if (c.state === 'returned' && Number.isFinite(c.resolvedAt) && open('cover')) return {talk:'cover', since:c.resolvedAt};
    if (['ready', 'returned'].includes(c.state) && open('rescue')) return {talk:'rescue', since:c.at};
}

export function captainAshore(save, port) {
    if (!independentFlight(save) || save.player.raceReturn || save.player.dockedAt !== port) return;
    const now = save.world.time;
    return save.world.captains?.findLast(c => {
        const news = c.port === port && c.aloftAt !== now && story(c, now);
        const rest = news && now - news.since - HOMEWARD;
        // Two shifts in port, one out on a run.
        return news && rest >= 0 && Math.floor(rest / SHIFT) % 3 < 2;
    });
}

// The portrait index travels in the id, so the room can dress the same pilot.
export function captainId(c) {
    let hash = 7;
    for (const letter of c.key) hash = Math.imul(hash, 31) + letter.charCodeAt(0) | 0;
    return `captain-${c.portraitIndex}-${(hash >>> 0).toString(36)}`;
}

// Only offer a chair that is really free. Contacts and the cast come first.
export function captainContact(save, port, contacts) {
    const c = contacts.length < 6 && captainAshore(save, port);
    if (!c) return;
    const id = captainId(c), cast = contacts.map(regularKey).filter(Boolean);
    const others = contacts.filter(other => !regularKey(other));
    const seats = castSeats(port, others, cast, key => RIGS[key], {id, rig:CAPTAIN_RIGS[c.portraitIndex]});
    if (Object.keys(seats).length <= cast.length) return;
    const role = c.person !== c.vessel ? c.vessel : say('Freighter pilot', c.portraitIndex === 3 || c.portraitIndex === 5 ? 'Frachterpilotin' : 'Frachterpilot');
    return {id, name:c.person, role, relationship:role, portraitFaction:'independents', portraitIndex:c.portraitIndex, captain:c};
}

const THANKS = {
    pirates:['You got those pirates off me in {system}.', 'Du hast mir in {system} die Piraten vom Hals geschafft.'],
    hijack:['You got my ship back from those hijackers in {system}.', 'Du hast in {system} die Entführer von meinem Schiff vertrieben.'],
    power:['You got my reactor running again in {system}.', 'Du hast in {system} meinen Reaktor wieder zum Laufen gebracht.'],
    repair:['You got my ship moving again in {system}.', 'Du hast mein Schiff in {system} wieder flottgemacht.'],
    debris:['You led me out of that debris in {system}.', 'Du hast mich in {system} aus den Trümmern gelotst.'],
    cargo:['You brought my cargo back in {system}. You could have kept it.', 'Du hast mir in {system} die Fracht zurückgebracht. Du hättest sie auch behalten können.'],
};

// We saw the manifest during the rescue. We don't know how much cargo
// survived the rest of the trip, or who eventually took delivery.
const freight = {
    water: ['Water. Know what I kept staring at while they were shooting? The pressure gauge on the tanks.',
        'Wasser. Weißt du, worauf ich die ganze Zeit gestarrt hab, während die auf mich geschossen haben? Auf die Druckanzeige der Tanks.'],
    food: ['Protein. A whole hold full of food. And I’d left my lunch back at the dock.',
        'Protein. Ein ganzer Laderaum voll Essen. Und mein Mittagessen lag noch am Dock.'],
    medicine: ['Medigel. The clinic kept calling to ask where I was. The second time, I left the mic on so they could hear for themselves.',
        'Medigel. Die Klinik hat zweimal nachgefragt, wo ich bleibe. Beim zweiten Mal hab ich das Mikro angelassen. Da konnten sie’s selber hören.'],
    electronics: ['Electronics. Each crate has a little tab that turns red if you knock it too hard. I hate those things.',
        'Elektronik. An jeder Kiste klebt so ein Streifen, der bei einem harten Stoß rot wird. Ich hasse die Dinger.'],
    machinery: ['Machinery. One of the straps snapped. After that, all I could think about was the other three.',
        'Maschinen. Ein Spanngurt ist gerissen. Danach hab ich nur noch gehofft, dass die anderen drei halten.'],
    ore: ['Ore. I was still trying to slow down when you got there.',
        'Erz. Als du dazukamst, war ich immer noch am Bremsen.'],
    gold: ['Gold. I even folded the manifest so nobody on the dock could read it. Lot of good that did.',
        'Gold. Den Frachtbrief hab ich extra so gefaltet, dass ihn am Dock keiner lesen konnte. Hat ja viel gebracht.'],
    scrap: ['Scrap. They spent more on ammunition than the whole load was worth.',
        'Schrott. Die haben mehr für Munition ausgegeben, als die ganze Ladung wert war.'],
    luxuries: ['Crystal glasses for a hotel. Every time I turned, I could hear them clink.',
        'Kristallgläser für ein Hotel. Bei jeder Kursänderung hab ich die Dinger klirren gehört.'],
};

export function captainConversation(save, c) {
    const now = save.world.time, {talk} = story(c, now) ?? {talk:'rescue'};
    const named = c.person !== c.vessel, ship = c.vessel.replace(/^MV /, '');
    const bye = {label:say('Fly safe.', 'Guten Flug.'), complete:true};
    const nodes = {}, choices = [];
    const ask = (id, label, text) => {
        choices.push({label, next:id});
        nodes[id] = {silent:true, text, returnTo:'hello'};
    };
    let hello;
    if (talk === 'cover') {
        // After a power or repair call, the cover flight was the first fight.
        const fought = ['pirates', 'hijack'].includes(c.how);
        hello = c.heard?.rescue !== undefined
            ? say('There you are. We’re both still in one piece, so the drinks are on me again.',
                'Da bist du ja. Wir sind beide noch heil, also geht die Runde wieder auf mich.')
            : (named ? say(`I’m ${c.person}, from the ${ship}.`, `Ich bin ${c.person}, von der ${ship}.`)
                : say(`I’m ${c.person}.`, `Ich bin ${c.person}.`)) + ' '
                + (fought ? say('Two fights together, and we’ve only ever talked over the radio.', 'Zwei Kämpfe zusammen, und wir kennen uns nur über Funk.')
                    : say('We’ve been through a fight together, and we’ve only ever talked over the radio.', 'Wir haben zusammen gekämpft und kennen uns trotzdem nur über Funk.'))
                + ' ' + say('Sit down, the drinks are on me.', 'Setz dich, die Runde geht auf mich.');
        ask('why', say('You didn’t have to come.', 'Du hättest nicht kommen müssen.'),
            say('You didn’t have to stop for me either. I call that even.', 'Du hättest damals auch nicht anhalten müssen. Jetzt sind wir quitt.'));
        ask('next', say('What will you do now?', 'Und was machst du jetzt?'),
            say('Haul freight, same as always. But when somebody calls for help now, I don’t turn the radio down.',
                'Fracht fliegen, wie immer. Aber wenn jetzt jemand um Hilfe ruft, drehe ich den Funk nicht mehr leiser.'));
    } else {
        const thanks = THANKS[c.how] ?? ['You answered my call in {system}.', 'Du hast in {system} auf meinen Ruf geantwortet.'];
        hello = (named ? say(`I’m ${c.person} from the ${ship}.`, `Ich bin ${c.person} von der ${ship}.`)
                : say(`I’m ${c.person}.`, `Ich bin ${c.person}.`))
            + ' ' + say(...thanks).replace('{system}', SYSTEMS[c.system].name)
            + ' ' + say('Sit down. This round’s on me.', 'Setz dich. Die Runde geht auf mich.');
        if (named) ask('ship', say(`How’s the ${ship}?`, `Wie geht’s der ${ship}?`),
            c.worn ? say('Patched up. Count the fresh welds and you’ll know how many times they hit me.',
                'Wieder dicht. Zähl die frischen Schweißnähte, dann weißt du, wie oft sie getroffen haben.')
            : c.how === 'pirates' ? say('Some burnt paint, that’s all. A minute later and I wouldn’t be sitting here.',
                'Ein bisschen verbrannter Lack, mehr nicht. Eine Minute später, und ich säße jetzt nicht hier.')
            : say('She’s running fine. I still listen to every noise she makes.',
                'Sie läuft wieder. Ich horche trotzdem noch bei jedem Geräusch auf.'));
        if (c.how === 'pirates' && Object.hasOwn(freight,c.good)) {
            ask('cargo', say('What were you hauling?', 'Was hattest du geladen?'), say(...freight[c.good]));
        }
        if (c.state === 'ready') {
            nodes.promise = {silent:true, choices:[bye], text:say('Leave your transponder on out there. If pirates go after you around here, I want to be able to find you.',
                'Lass da draußen den Transponder an. Wenn dich hier in der Gegend Piraten angreifen, will ich dich finden können.')};
            choices.push({label:say('Thanks for the drink. I have to go.', 'Danke für den Drink. Ich muss los.'), next:'promise'});
        }
    }
    if (!nodes.promise) choices.push(bye);
    nodes.hello = {silent:true, text:hello, choices, deed:c, channel:talk};
    nodes.again = {silent:true, text:say('Another round?', 'Noch eine Runde?'), returnTo:'hello'};
    return {start:c.heard?.[talk] === now ? 'again' : 'hello', nodes};
}
