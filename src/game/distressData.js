import {validFleet} from './fleet.js';
// Recurring distress encounters: authored variants, persistent lifecycle,
// journal copy and the short comms conversations behind them.
//
// The active record lives in `save.world.distress.active` (one at a time).
// Everything here is data + pure helpers: no GameSession methods, so the save
// hydrator can import this module without pulling in the flight runtime.
import {groupCount, postedEscorts} from './warrantPlan.js';
import {CONVOY_POSITION} from './explorationData.js';
import {cargoFree} from './economy.js';
import {REPAIR_DRONE_RANGE} from './droneData.js';
import {COMMODITIES, LOCATIONS, displaySpeed} from './data.js';
import {ROUTE_RADIO} from './routeRadio.js';
import {rollPilot} from './pilots.js';
import {careerCombatHull,liveRegion} from './careerDanger.js';
import {smuggleOffer, warrantFormation, warrantReward} from './missions.js';
import {getLanguage, t} from './i18n.js';
import {DISTRESS_TRANSFER_SPEED, SITUATIONS, normalizePeople, normalizeScene, situationCard, situationEnding, situationObjective, situationOf} from './distressSituations.js';
import {proceduralCallsign, seededRandom} from './random.js';

export const distressText = text => Array.isArray(text) ? text[getLanguage() === 'de' ? 0 : 1] : text;

export const DISTRESS_PHASES = Object.freeze(['signal', 'discovered', 'involved', 'resolved', 'abandoned']);
export const DISTRESS_ACTIVE_PHASES = Object.freeze(['signal', 'discovered', 'involved']);
export const DISTRESS_FIRST_MIN = 120;
export const DISTRESS_FIRST_MAX = 240;
export const DISTRESS_GAP_MIN = 150;
export const DISTRESS_GAP_MAX = 210;
export const DISTRESS_TYPE_COOLDOWN = 900;
export const DISTRESS_SIGNAL_TIMEOUT = 600;
// What a baited call carries. A genuine crew names its own trouble, so only the
// trap needs borrowed words: it picks one of these maydays and never says what
// is actually wrong. Every line has to be plausible enough that a real casualty
// could have sent it, or the bait would read as bait.
export const DISTRESS_INTERCEPTS = Object.freeze([
    ['Mayday, mayday. Wir treiben antriebslos. Ist da jemand auf dieser Frequenz?',
        'Mayday, mayday. We are drifting without power. Is anyone on this frequency?'],
    ['Hier ist ein ziviler Frachter. Unsere Systeme fallen nacheinander aus. Ich wiederhole: Wir brauchen Hilfe.',
        'This is a civilian freighter. Our systems are failing one after another. I repeat: we need help.'],
    ['Notruf auf offener Frequenz. Wir haben unsere Position verloren. Bitte meldet euch.',
        'Distress call on an open frequency. We have lost our position. Please respond.'],
    ['Ist da wer? Der große Sender ist tot — ich weiß nicht, wie weit das hier trägt.',
        'Is anyone there? The main transmitter is dead — I do not know how far this carries.'],
    ['SOS. Zwei von uns sind verletzt, und wir kommen aus eigener Kraft nicht mehr weg.',
        'SOS. Two of us are hurt, and we cannot get out under our own power.'],
    ['An alle Schiffe im Sektor: Wir brauchen einen Schlepper oder ein paar geschickte Hände. Wir zahlen, was wir haben.',
        'To any ship in the sector: we need a tow or a few steady hands. Paying what I have.'],
    ['Mayday … (Rauschen) … wir halten noch, aber nicht mehr lange.',
        'Mayday … (static) … we are holding, but not for much longer.'],
    ['Hier die Restcrew. Antrieb tot, Lebenserhaltung auf Reserve. Bitte, irgendwer.',
        'This is the surviving crew. Drive dead, life support on reserve. Please, anyone.'],
    ['Notruf. Wir sind keine Gefahr — wir sind nur kaputt. Bitte kommt näher.',
        'Distress call. We are no threat — we are just broken. Please come closer.'],
    ['Wir treiben seit Stunden hier draußen. Hat uns jemand auf dem Schirm?',
        'We have been drifting out here for hours. Does anyone have us on scope?'],
    ['Mayday. Die Brücke ist dicht, der Rest ist Schrott. Holt uns hier raus.',
        'Mayday. The bridge is sealed, the rest is scrap. Get us out of here.'],
    ['An jeden in Reichweite: Wir zahlen für Energie, Teile oder einen Schlepp. Alles, was ihr habt.',
        'To anyone in range: we pay for power, parts or a tow. Whatever you have.'],
    ['Notruf, zivile Kennung. Unser Reaktor läuft heiß, und wir wissen nicht, wie lange noch.',
        'Distress call, civilian ident. Our reactor is running hot and we do not know for how long.'],
    ['Notruf. Wir haben alles abgeschaltet, was Strom zieht. Bitte, wir brauchen jemanden.',
        'Distress call. We shut down everything that draws power. Please, we need someone.'],
    ['Ich habe noch Luft für ein paar Stunden. Danach ist es egal. Bitte beeilt euch.',
        'I have a few hours of air left. After that it does not matter. Please hurry.'],
]);
export const DISTRESS_INTERCEPT_COUNT = DISTRESS_INTERCEPTS.length;
export const DISTRESS_REWARD_PER_SURVIVOR = 1300;
export const DISTRESS_ANSWER_RANGE = 1400;
export const DISTRESS_DISCOVER_RANGE = 2400;
// New signals are logged beyond normal approach range so responding means
// plotting the journal waypoint and making a local hyperdrive jump.
export const DISTRESS_SIGNAL_MIN_DISTANCE = 3000;
export const DISTRESS_SIGNAL_MAX_DISTANCE = 10000;
export const DISTRESS_TRANSFER_RANGE = 650;
export {DISTRESS_TRANSFER_SPEED};
export const DISTRESS_WORK_SECONDS = 12;
export const DISTRESS_REPAIR_RANGE = 900;
// A raider that takes fire breaks off its assigned convoy victim for this
// long. Further hits refresh the window; after it expires the raider resumes
// the encounter's normal target assignment.
export const DISTRESS_RETALIATION_TIME = 45;
export const DISTRESS_HISTORY_LIMIT = 8;
// The debris escort is a timed run: the freighter's nav is dead, so the pilot
// projects the beacons and the transport flies the pilot's trail out of the
// pocket before the solar front arrives.
export const DISTRESS_ESCORT_BURST = 210;
export const DISTRESS_ESCORT_SPINUP = 8;
export const DISTRESS_ESCORT_HALF_WIDTH = 110;
export const DISTRESS_ESCORT_LAG = 150;
export const DISTRESS_ESCORT_JOIN_RANGE = 700;
export const DISTRESS_ESCORT_RANGE = 4000;
export const DISTRESS_BEACON_RANGE = 4000;
export const DISTRESS_BEACON_FAIL_RANGE = 520;
export const DISTRESS_ESCORT_CLEAN_BONUS = 0.25;

const v = (key, name, hullId, role, offset) => ({key, name, hullId, role, offset, faction: 'independents', neutral: true});
const p = (key, name, hullId, offset) => ({key, name, hullId, role: 'pirate', offset, faction: 'pirates', neutral: false});

// Each variant carries two authored setups. A setup varies the caller, hulls,
// names, circumstances and the resource the crew actually needs.
// Radio keys stay in English until playback so the catalogue and script
// extractor share one translation even if the pilot changes language.
function routeCall(caller, radio, context, details) {
    return {caller, vessel: caller, context, radio, get signal() { return t(radio.signal); }, ...details};
}
const duel = (patrol, pirate, hullId) => [
    {key: 'patrol', name: patrol, hullId, role: 'patrol', faction: 'concord', offset: [-210, 30, 0]},
    p('talon', pirate, 'scrapper', [210, -30, 0]),
];
const derelict = (name, commodity) => ({
    commodity, wreck: {name, derelict: 'atlas-freighter', cargo: [{commodity: 'scrap', quantity: 1}]},
    actors: [p('lurker', 'Latch', 'scrapper', [620, 90, -440])],
});

const VARIANTS = [
    {
        id: 'convoy',
        title: ['Konvoi unter Beschuss', 'Convoy under attack'],
        genuine: true,
        weight: 13,
        family: ['Handel', 'Trade'],
        setups: [
            {
                caller: 'Lantern', vessel: ['Prospektorenkonvoi Lantern', 'Lantern prospecting convoy'],
                signal: ['Mayday, hier ist der Konvoi Lantern. Piraten hängen an uns und schneiden uns den Rückweg ab. Wir sind zwei unbewaffnete Frachter. Die Kompanie zahlt euch fünfzehnhundert für jedes Schiff, das hier rauskommt.',
                    'Mayday, this is the Lantern convoy. Raiders are on us and cutting off our way out. We are two unarmed freighters. The company pays fifteen hundred for every ship you get out of here.'],
                context: ['Zwei Piraten greifen die Frachter Hearthward und Last Lantern an.', 'Two pirates are attacking the freighters Hearthward and Last Lantern.'],
                actors: [
                    v('lantern-1', 'Hearthward', 'mule', 'miner', [-230, 40, 0]),
                    v('lantern-2', 'Last Lantern', 'mule', 'miner', [180, -40, 130]),
                    p('cutlass-1', 'Dust Knife', 'scrapper', [-850, 120, -850]),
                    p('cutlass-2', 'Hollow Wager', 'scrapper', [800, -90, -950]),
                ],
                victims: 2, raiders: 2, reward: 1500,
                labels: {
                    help: ['Ich gebe beiden Frachtern Deckung. Fliegt weiter.', 'I’ll cover both freighters. Keep moving.'],
                    decline: ['Ich kann euch nicht decken. Ruft die Patrouille.', 'I can’t cover you. Try the patrol channel.'],
                },
                endings: {
                    rescued: {
                        message: ['Lantern ist durch · {reward}', 'Lantern is clear · {reward}'],
                        farewell: ['Beide Frachter sind raus. Die Kompanie überweist noch heute — und du stehst auf ihrer Liste.', 'Both freighters made it. The company pays today — and you are on their list.'],
                    },
                },
            },
            {
                caller: 'Ash Gambit', vessel: ['Ash-Kurier', 'Ash courier'],
                signal: ['Ash Gambit, Notruf. Die Piraten haben unseren Begleiter rausgeschossen — jetzt kommen sie wegen der Fracht zurück. Ich bin allein und komme kaum vom Fleck.',
                    'Ash Gambit, mayday. The pirates burned our escort — now they are coming back for the cargo. I am alone and barely moving.'],
                context: ['Ein einzelner Frachter hält die Stellung.', 'A lone freighter is holding out.'],
                actors: [
                    v('ash-1', 'Ash Gambit', 'mule', 'trader', [140, -30, 60]),
                    p('red-talon', 'Red Talon', 'scrapper', [-720, 90, -640]),
                ],
                victims: 1, raiders: 1, reward: 1000,
                labels: {
                    help: ['Ich hänge dir den Piraten ab.', 'I’ll get that pirate off your tail.'],
                    decline: ['Ich kann den Kampf nicht riskieren. Ich muss weiter.', 'I can’t risk a fight. I have to keep moving.'],
                },
                endings: {
                    rescued: {
                        message: ['Ash Gambit ist durch · {reward}', 'Ash Gambit is clear · {reward}'],
                        farewell: ['Ich bin raus. Der Escort ist weg, aber die Fracht ist an Bord. Danke, dass du umgedreht hast.', 'I am out. The escort is gone, but the cargo is aboard. Thank you for turning back.'],
                    },
                },
            },
        ],
    },
    {
        id: 'wreck',
        title: ['Zerstörter Frachter', 'Destroyed freighter'],
        genuine: true,
        weight: 12,
        family: ['Bergung', 'Salvage'],
        setups: [
            {
                caller: 'MV Cold Harbor', vessel: ['Frachterwrack Cold Harbor', 'freighter wreck Cold Harbor'],
                signal: ['Automatischer Notruf, Frachter Cold Harbor. Antrieb ausgefallen. Lebenserhaltung kritisch. Eine Rettungskapsel treibt neben dem Wrack.',
                    'Automated distress call, freighter Cold Harbor. Drive failed. Life support critical. One escape pod drifting beside the wreck.'],
                context: ['Ein Wrack sendet noch Lebenszeichen.', 'A wreck is still signalling.'],
                actors: [],
                wreck: {name: 'Cold Harbor', derelict: 'atlas-freighter', cargo: [{commodity: 'electronics', quantity: 2}], survivors: 1, attackers: 0},
                recorder: ['Cold Harbor, letzte Aufnahme. Fracht gesichert, Antrieb tot. Wir gehen in die Kapseln. Wer das hört: Die Kiste gehört der Crew, nicht den Haien.',
                    'Cold Harbor, final recording. Cargo secured, drive dead. We are taking the pods. Whoever hears this: the crate belongs to the crew, not the sharks.'],
                labels: {
                    accept: ['Ich suche auf der Cold Harbor nach Überlebenden.', 'I’ll search the Cold Harbor for survivors.'],
                    decline: ['Ich lasse das Wrack in Ruhe.', 'I’m leaving the wreck alone.'],
                },
                endings: {
                    salvaged: {
                        message: ['Cold Harbor geräumt · Kapsel wird beim Andocken abgerechnet', 'Cold Harbor stripped · pod settled on docking'],
                        farewell: ['Automatik: Frachtraum leer. Aufzeichnung beendet.', 'Automated voice: hold empty. Recording ends.'],
                    },
                },
            },
            {
                caller: 'MV Pale Ledger', vessel: ['Frachterwrack Pale Ledger', 'freighter wreck Pale Ledger'],
                signal: ['Pale Ledger, Notruf … wir hängen ohne Antrieb. Zwei Schiffe drehen gerade wieder auf uns ein. Eine Kapsel ist noch dicht.',
                    'Pale Ledger, mayday … we are dead in space. Two ships are turning back toward us. One pod is still holding.'],
                context: ['Das Wrack flüstert, und jemand kommt zurück.', 'The wreck is whispering, and someone is coming back.'],
                actors: [
                    p('ledger-1', 'Pale Hook', 'scrapper', [-560, 120, -640]),
                    p('ledger-2', 'Wire', 'talon', [640, -80, -520]),
                ],
                wreck: {name: 'Pale Ledger', derelict: 'atlas-freighter', cargo: [{commodity: 'medicine', quantity: 2}], survivors: 1, attackers: 2},
                recorder: ['Pale Ledger, letzte Aufzeichnung. Wir haben die Kennung gelöscht, damit sie nicht auf unser Signal kommen. Der Rest der Crew sitzt in der Kapsel. Falls die Schiffe zurückkommen — sie kommen nicht zum Helfen.',
                    'Pale Ledger, final recording. We wiped the transponder so they would not follow our signal home. The rest of the crew is in the pod. If those ships come back, they are not here to help.'],
                labels: {
                    accept: ['Ich durchsuche das Wrack, bevor sie zurückkommen.', 'I’ll search the wreck before they get back.'],
                    decline: ['Ich lege mich nicht mit ihnen an.', 'I’m staying out of this.'],
                },
                endings: {
                    salvaged: {
                        message: ['Pale Ledger geräumt · Raider vertrieben', 'Pale Ledger stripped · raiders driven off'],
                        farewell: ['Automatik: Frachtraum leer. Keine fremden Signaturen mehr.', 'Automated voice: hold empty. No other contacts.'],
                    },
                },
            },
        ],
    },
    {
        id: 'trap',
        title: ['Falscher Notruf', 'False distress call'],
        genuine: false,
        weight: 15,
        family: ['Täuschung', 'Deception'],
        setups: [
            {
                caller: 'MV Bright Mercy', vessel: ['Frachter Bright Mercy', 'freighter Bright Mercy'],
                signal: ['Bright Mercy, zivile Fracht. Antrieb beschädigt, wir brauchen Hilfe. Bitte kommt näher — wir haben keine Reserve mehr.',
                    'Bright Mercy, civilian freight. Drive damaged, we need assistance. Please come closer — we have no reserve left.'],
                context: ['Die Besatzung meldet einen Antriebsschaden. Du kannst den Frachter aus der Entfernung scannen.', 'The crew reports engine trouble. You can scan the freighter from here.'],
                actors: [
                    {key: 'mercy', name: 'Bright Mercy', hullId: 'mule', role: 'trader', offset: [0, 0, 0], faction: 'independents', neutral: true, disguise: true},
                    p('mercy-1', 'Silent Nail', 'scrapper', [-320, 120, -380]),
                    p('mercy-2', 'Pale Hook', 'talon', [340, -90, -300]),
                ],
                hidden: ['mercy-1', 'mercy-2'],
                clue: ['Die Triebwerke sind kalt, und die Signatur passt nicht zur Fracht.',
                    'The engines are cold, and the signature does not match the manifest.'],
                labels: {
                    scan: ['Ich scanne die Bright Mercy.', 'I am scanning Bright Mercy.'],
                    expose: ['Ich gehe längsseits.', 'I will come alongside.'],
                    decline: ['Ich halte Abstand. Ruft einen Rettungsschlepper.', 'I’m staying clear. Call a rescue tug.'],
                },
                endings: {
                    foughtOff: {
                        message: ['Falle zu · Bright Mercy war nie in Not', 'Trap closed · Bright Mercy was never in trouble'],
                        farewell: ['Nächstes Mal siehst du nicht mal die Kapsel.', 'Next time you will not even see the pod.'],
                    },
                },
            },
            {
                caller: 'Prospektor Vela', vessel: ['Prospektor Vela', 'prospector Vela'],
                signal: ['Prospektor Vela an alle in Reichweite. Mein Abbauantrieb ist hin. Zahle gut, wenn jemand einen Weg kennt.',
                    'Prospector Vela to anyone in range. My mining drive is gone. Pays well if someone knows a way out.'],
                context: ['Die Vela meldet einen Schaden. Im Umkreis treiben keine Trümmer.', 'The Vela reports damage. There’s no debris nearby.'],
                actors: [
                    {key: 'vela', name: 'Vela', hullId: 'prospector', role: 'miner', offset: [0, 0, 0], faction: 'independents', neutral: true, disguise: true},
                    p('vela-1', 'Shrike', 'scrapper', [-280, 80, -360]),
                    p('vela-2', 'Wire', 'talon', [300, -60, -320]),
                ],
                hidden: ['vela-1', 'vela-2'],
                clue: ['Der Ruf kommt von einer Position ohne Trümmer — und der Antrieb ist heiß.',
                    'The call comes from a spot with no debris — and the drive is running hot.'],
                labels: {
                    scan: ['Ich scanne eure Triebwerke von hier aus.', 'I’ll scan your engines from here.'],
                    expose: ['Ich fliege näher ran.', 'I will move in closer.'],
                    decline: ['Vela, such dir jemand anderen.', 'Vela, find someone else.'],
                },
                endings: {
                    foughtOff: {
                        message: ['Shrike und Wire aus dem Gefecht · Velas Falle ist zu', 'Shrike and Wire out of the fight · the Vela trap is closed'],
                        farewell: ['Ein sauberer Scan. Beim nächsten Mal lade ich dich ein.', 'A clean scan. Next time I will invite you in.'],
                    },
                },
            },
        ],
    },
    {
        // A dead reactor: the pilot jump-starts it from their own capacitor.
        id: 'power',
        title: ['Reaktor tot', 'Dead reactor'],
        genuine: true,
        weight: 12,
        family: ['Versorgung', 'Supply'],
        setups: [
            {
                caller: 'MV Tallow', vessel: ['Frachter Tallow', 'freighter Tallow'],
                signal: ['Tallow an alle. Unser Reaktor ist aus. Ein Starthilfestoß aus eurem Kondensator, sonst treiben wir hier ab.',
                    'Tallow to all. Our reactor is dead. A jump-start from your capacitor or we drift.'],
                context: ['Ein Frachter hat noch Luft, aber keinen Strom.', 'A freighter still has air, but no power.'],
                actors: [v('tallow', 'Tallow', 'mule', 'trader', [0, 0, 0])],
                energy: 40, payment: 800,
                labels: {
                    give: ['Für {payment} cr gebe ich euch {energy} Einheiten Energie ab.', 'I can spare {energy} units of power for {payment} cr.'],
                    donate: ['Behaltet euer Geld. Ich gebe euch Starthilfe.', 'Keep your money. I’ll jump-start your reactor.'],
                    decline: ['Tut mir leid, Tallow. Ich brauche den Strom selbst.', 'Sorry, Tallow. I need that power for my own ship.'],
                },
                endings: {
                    supplied: {
                        message: ['Tallow läuft wieder · {energy} Energie gegen {reward}', 'Tallow is running again · {energy} energy for {reward}'],
                        farewell: ['Wenn du je in Rook landest, geht der Kaffee auf mich.', 'If you ever dock in Rook, the coffee is on me.'],
                    },
                    suppliedGift: {
                        message: ['{energy} Energie geschenkt · Tallow läuft wieder', '{energy} energy given away · Tallow is running again'],
                        farewell: ['Du hast nichts verlangt. Das erzähle ich in jeder Bar von Rook.', 'You asked for nothing. I will tell that in every bar in Rook.'],
                    },
                },
            },
            {
                caller: 'Prospektor Nettle', vessel: ['Prospektor Nettle', 'prospector Nettle'],
                signal: ['Nettle hier. Mein Reaktor springt nicht an. Ein Stoß Energie, und ich schaffe es zurück nach Rook. Ich zahle, was ich habe.',
                    'Nettle here. My reactor will not restart. One jolt of power and I can make it back to Rook. Paying what I have.'],
                context: ['Ein Prospektor ohne Reserve, weit draußen.', 'A prospector with no reserve, far out.'],
                actors: [v('nettle', 'Nettle', 'prospector', 'miner', [0, 0, 0])],
                energy: 30, payment: 600,
                labels: {
                    give: ['Ich kann dir {energy} Einheiten Energie geben. Hast du dafür {payment} cr?', 'I’ll transfer {energy} units of power. Can you pay {payment} cr?'],
                    donate: ['Ich gebe dir Starthilfe. Du schuldest mir nichts.', 'I’ll send the power. You don’t owe me anything.'],
                    decline: ['Tut mir leid, Nettle. Ich kann keinen Strom abgeben.', 'Sorry, Nettle. I can’t spare any power.'],
                },
                endings: {
                    supplied: {
                        message: ['Nettle läuft wieder · {energy} Energie gegen {reward}', 'Nettle is running again · {energy} energy for {reward}'],
                        farewell: ['Jetzt schaffe ich es zurück nach Rook.', 'I can make it back to Rook now.'],
                    },
                    suppliedGift: {
                        message: ['{energy} Energie geschenkt · Nettle fliegt nach Rook', '{energy} energy given away · Nettle is heading for Rook'],
                        farewell: ['Ein Stoß Energie und keine Rechnung. Ich schulde dir was, Pilot.', 'One jolt of power and no bill. I owe you one, pilot.'],
                    },
                },
            },
        ],
    },
    {
        id: 'disabled',
        title: ['Manövrierunfähig', 'Disabled ship'],
        genuine: true,
        weight: 12,
        family: ['Reparatur', 'Repair'],
        setups: [
            {
                caller: 'MV Orchard Star', vessel: ['Frachter Orchard Star', 'freighter Orchard Star'],
                signal: ['Orchard Star, Maschinenschaden. Zwei Einheiten Ersatzteile, und die Kühlmittelpumpe läuft wieder.',
                    'Orchard Star, machinery failure. Two units of spare parts and the coolant pump runs again.'],
                context: ['Ein Frachter hängt an einer defekten Pumpe.', 'A freighter is stuck on a broken pump.'],
                actors: [v('orchard', 'Orchard Star', 'mule', 'trader', [0, 0, 0])],
                parts: 2, payment: 1200, repairTarget: 0.62,
                labels: {
                    parts: ['Ich gebe euch für die Pumpe {parts} t Maschinen aus meiner Fracht.', 'I’ll send over {parts} t of machinery for the pump.'],
                    crew: ['Ich gehe längsseits und repariere die Pumpe selbst.', 'I’ll come alongside and fix the pump myself.'],
                    decline: ['Für die Reparatur fehlt mir die Zeit. Ich muss weiter.', 'I can’t stay for repairs. I’m on a deadline.'],
                },
                endings: {
                    repaired: {
                        message: ['Orchard Star läuft wieder · Pumpe dicht · {reward}', 'Orchard Star is under way · pump sealed · {reward}'],
                        farewell: ['Die Pumpe hält. Die Reederei hört davon — im Guten.', 'The pump is holding. The company will hear of this — in a good way.'],
                    },
                },
            },
            {
                caller: 'Prospektor Calder', vessel: ['Prospektor Calder', 'prospector Calder'],
                signal: ['Calder hier. Riss im Förderarm, mir fehlt eine Einheit Ersatzteile.',
                    'Calder here. Crack in the feed arm, one unit of spare parts short.'],
                context: ['Ein Prospektor kann sich nicht mehr bewegen.', 'A prospector cannot move any more.'],
                actors: [v('calder', 'Calder', 'prospector', 'miner', [0, 0, 0])],
                parts: 1, payment: 800, repairTarget: 0.58,
                labels: {
                    parts: ['Für den Förderarm gebe ich dir eine Tonne Maschinen.', 'I have a tonne of machinery you can use.'],
                    crew: ['Ich komme rüber und halte den Arm, während du schweißt.', 'I’ll come alongside. I’ll hold the arm while you weld.'],
                    decline: ['Ich kann dir diesmal nicht helfen, Calder.', 'I can’t stay to help, Calder.'],
                },
                endings: {
                    repaired: {
                        message: ['Calder ist wieder beweglich · Förderarm geflickt · {reward}', 'Calder can move again · feed arm patched · {reward}'],
                        farewell: ['Der Arm hält. Wenn du mal Fracht nach Rook brauchst, Calder fliegt.', 'The arm holds. If you ever need a cargo run to Rook, Calder flies.'],
                    },
                },
            },
        ],
    },
    {
        id: 'debris',
        title: ['Eingeschlossen', 'Trapped in debris'],
        genuine: true,
        weight: 12,
        family: ['Bergung', 'Salvage'],
        setups: [
            {
                caller: 'MV Hollow Tide', vessel: ['Frachter Hollow Tide', 'freighter Hollow Tide'],
                signal: ['Hollow Tide. Der Treffer hat unseren Nav-Rechner zerlegt — wir sehen das Feld, aber wir kommen nicht durch. Und die Sonnenfront ist im Anflug. Flieg uns raus, dann zahlt die Reederei.',
                    'Hollow Tide. The hit took out our nav computer — we can see the field, but we cannot get through it. And the solar front is inbound. Fly us out and the company pays.'],
                context: ['Ein Frachter ohne Navigation, und ein Sturm im Anflug.', 'A freighter with no navigation, and a storm on the way.'],
                actors: [v('tide', 'Hollow Tide', 'mule', 'trader', [0, 0, 0])],
                payment: 1100,
                labels: {
                    accept: ['Ich lotse die Hollow Tide durchs Trümmerfeld.', 'I’ll guide the Hollow Tide through the debris.'],
                    decline: ['Ich fliege nicht in das Feld.', 'I am not flying into that field.'],
                },
                endings: {
                    escapedClean: {
                        message: ['Hollow Tide sauber draußen · Hülle {hull}% · {reward}', 'Hollow Tide out clean · hull {hull}% · {reward}'],
                        farewell: ['Wir sind durch. Ich melde der Reederei, wer uns den Weg gelegt hat.', 'We are through. I will tell the company who laid the path.'],
                    },
                    escapedRough: {
                        message: ['Hollow Tide durchgeschrammt · Hülle {hull}% · {reward}', 'Hollow Tide through, scraped · hull {hull}% · {reward}'],
                        farewell: ['Wir sind durch — mit Beulen. Danke, dass du auf der Spur geblieben bist.', 'We are through — with dents. Thank you for staying on the line.'],
                    },
                    lost: {
                        message: ['Hollow Tide im Trümmerfeld verloren', 'Hollow Tide lost in the debris field'],
                        farewell: ['Wir schaffen es nicht mehr raus. Pass auf dich auf.', 'We are not going to make it out. Take care of yourself.'],
                    },
                },
            },
            {
                caller: 'Prospektor Sable', vessel: ['Prospektor Sable', 'prospector Sable'],
                signal: ['Sable hier. Mein Nav ist Schrott, zwischen mir und dem offenen Raum dreht sich ein Feld, und draußen baut sich ein Sturm auf. Leg mir Bojen, ich fliege deine Spur.',
                    'Sable here. My nav is scrap, there is a field turning between me and open space, and a storm is building outside. Lay me beacons and I will fly your trail.'],
                context: ['Ein Prospektor ohne Nav, zwischen ihm und dem Sprung ein Trümmerfeld.', 'A prospector with no nav, a debris field between it and the jump.'],
                actors: [v('sable', 'Sable', 'prospector', 'miner', [0, 0, 0])],
                payment: 900,
                labels: {
                    accept: ['Folge mir aus dem Trümmerfeld, Sable.', 'Follow me out of the debris, Sable.'],
                    decline: ['Such dir einen anderen Lotsen.', 'Find another pilot.'],
                },
                endings: {
                    escapedClean: {
                        message: ['Sable sauber draußen · Hülle {hull}% · {reward}', 'Sable out clean · hull {hull}% · {reward}'],
                        farewell: ['Wir sind durch. Danke, Pilot — du hast mir den Rückflug gerettet.', 'We are through. Thank you, pilot — you saved my trip home.'],
                    },
                    escapedRough: {
                        message: ['Sable durchgeschrammt · Hülle {hull}% · {reward}', 'Sable through, scraped · hull {hull}% · {reward}'],
                        farewell: ['Das war knapp. Danke, dass du nicht abgedreht bist.', 'That was close. Thank you for not turning away.'],
                    },
                    lost: {
                        message: ['Sable im Trümmerfeld verloren', 'Sable lost in the debris field'],
                        farewell: ['Wir schaffen es nicht mehr raus. Grüß Rook von mir.', 'We are not going to make it out. Say hello to Rook for me.'],
                    },
                },
            },
        ],
    },
    {
        id: 'jettison',
        title: ['Abgeworfene Fracht', 'Jettisoned cargo'],
        genuine: true,
        weight: 12,
        family: ['Handel', 'Trade'],
        setups: [
            {
                caller: 'MV Copper Wren', vessel: ['Frachter Copper Wren', 'freighter Copper Wren'],
                signal: ['Copper Wren, Notruf. Beim Ausweichmanöver sind uns drei Container abgerissen.',
                    'Copper Wren, mayday. Three containers tore loose in the evasive burn.'],
                context: ['Drei Container treiben zwischen den Trümmern.', 'Three containers are drifting among the debris.'],
                actors: [v('wren', 'Copper Wren', 'mule', 'trader', [0, 0, 0])],
                containers: [{commodity: 'electronics', quantity: 3}], returnPayment: 1100,
                labels: {
                    recover: ['Ich bringe euch alle drei Container zurück.', 'I’ll bring all three containers back to you.'],
                    keep: ['Die Elektronik behalte ich für mich.', 'I’m keeping the electronics for myself.'],
                    decline: ['Deine Container, dein Problem.', 'Your containers, your problem.'],
                },
                endings: {
                    returned: {
                        message: ['Drei Container an Bord der Copper Wren · {reward}', 'Three containers aboard Copper Wren · {reward}'],
                        farewell: ['Alles wieder drin. Wenn du in Rook vorbeikommst, geht ein Bier auf mich.', 'All of it is back in. If you pass through Rook, a beer is on me.'],
                    },
                    kept: {
                        message: ['Container behalten · Copper Wren fliegt leer weiter', 'Containers kept · Copper Wren flies on empty'],
                        farewell: ['Dann behalte sie. Ich merke mir deine Kennung.', 'Keep them, then. I will remember your transponder.'],
                    },
                },
            },
            {
                caller: 'Ember', vessel: ['Prospektor Ember', 'prospector Ember'],
                signal: ['Ember hier. Zwei Kisten Medikamente treiben neben mir. Bring sie mir, und du bekommst vierzehnhundert.',
                    'Ember here. Two medical cases are drifting beside me. Bring them in and you get fourteen hundred.'],
                context: ['Embers Greifarm ist kaputt. Zwei Kisten Medikamente treiben im All.', 'Ember’s cargo arm is broken. Two cases of medicine are drifting nearby.'],
                actors: [v('ember', 'Ember', 'prospector', 'miner', [0, 0, 0])],
                containers: [{commodity: 'medicine', quantity: 2}], returnPayment: 1400,
                labels: {
                    recover: ['Ich bringe dir beide Kisten Medikamente zurück.', 'I’ll bring both cases of medicine back to you.'],
                    keep: ['Ich behalte die Medikamente und verkaufe sie selbst.', 'I’ll keep the medicine and sell it myself.'],
                    decline: ['Lass die Kisten treiben.', 'Let the cases drift.'],
                },
                endings: {
                    returned: {
                        message: ['Zwei Kisten bei Ember abgeliefert · {reward}', 'Two cases delivered to Ember · {reward}'],
                        farewell: ['Die Kisten sind drin. Ohne die hätte ich umdrehen müssen.', 'The cases are stowed. Without them I would have had to turn back.'],
                    },
                    kept: {
                        message: ['Zwei Kisten behalten · Ember fliegt ohne Medikamente weiter', 'Two cases kept · Ember flies on without medicine'],
                        farewell: ['Behältst du sie? Viel Glück beim Verkauf.', 'Keeping them? Good luck with the sale.'],
                    },
                },
            },
        ],
    },
    {
        id: 'dispute',
        title: ['Streit um Bergung', 'Disputed salvage'],
        genuine: true,
        weight: 12,
        family: ['Diplomatie', 'Diplomacy'],
        setups: [
            {
                caller: 'Marrow Salvage', vessel: ['Marrow Salvage', 'Marrow Salvage'],
                signal: ['Marrow Salvage an den Piloten da draußen. Gannet Recovery will uns die Bergung wegschnappen. Die Meridian Spindle ist unser Fund — wir waren zuerst da.',
                    'Marrow Salvage to the pilot out there. Gannet Recovery is trying to take our salvage. The Meridian Spindle is our find — we were here first.'],
                context: ['Zwei Bergungscrews streiten über dasselbe Wrack.', 'Two salvage crews are arguing over the same wreck.'],
                actors: [
                    {key: 'marrow', name: 'Marrow Salvage', hullId: 'mule', role: 'trader', offset: [-260, 30, 0], faction: 'independents', neutral: true},
                    {key: 'gannet', name: 'Gannet Recovery', hullId: 'prospector', role: 'miner', offset: [260, -30, 0], faction: 'independents', neutral: true},
                ],
                rival: 'gannet', wreckName: 'Meridian Spindle',
                negotiate: 900, support: 1100,
                labels: {
                    negotiate: ['Teilt das Bergungsgut der Spindle unter euch auf.', 'Split the salvage from the Spindle between you.'],
                    decline: ['Ich halte mich raus. Einigt euch selbst.', 'I’m staying out of this. Work it out yourselves.'],
                },
                endings: {
                    settled: {
                        message: ['Beide Crews teilen sich das Wrack · {reward}', 'Both crews split the salvage · {reward}'],
                        farewell: ['Ein fairer Schnitt. Gannet flucht noch, aber beide fliegen heim.', 'A fair cut. Gannet is still cursing, but both crews fly home.'],
                    },
                    settledSupport: {
                        message: ['{winner} bekommt die Meridian Spindle', '{winner} gets the Meridian Spindle'],
                        farewell: ['Das war deutlich. Die Spindle hat jetzt einen Besitzer.', 'That was clear enough. The Spindle has an owner now.'],
                    },
                },
            },
            {
                caller: 'Blue Hour Collective', vessel: ['Blue Hour Collective', 'Blue Hour Collective'],
                signal: ['Blue Hour an alle. Rook Field Services behauptet, die Spindle gehöre ihnen. Wir waren zuerst hier, und wir gehen nicht.',
                    'Blue Hour to all. Rook Field Services claims the Spindle is theirs. We were here first, and we are not leaving.'],
                context: ['Blue Hour und Rook Field beanspruchen beide die Meridian Spindle.', 'Blue Hour and Rook Field both claim the Meridian Spindle.'],
                actors: [
                    {key: 'blue-hour', name: 'Blue Hour', hullId: 'prospector', role: 'miner', offset: [-280, 40, 40], faction: 'independents', neutral: true},
                    {key: 'rook-field', name: 'Rook Field Services', hullId: 'mule', role: 'trader', offset: [280, -40, -40], faction: 'independents', neutral: true},
                ],
                rival: 'rook-field', wreckName: 'Meridian Spindle',
                negotiate: 1000, support: 1100,
                labels: {
                    negotiate: ['Teilt euch die Ladung. Jeder bekommt die Hälfte.', 'Split the salvage. Half for each crew.'],
                    decline: ['Ich bin kein Schiedsrichter.', 'I am not a referee.'],
                },
                endings: {
                    settled: {
                        message: ['Spindle geteilt · Blue Hour und Rook fliegen beide heim · {reward}', 'Spindle split · Blue Hour and Rook both fly home · {reward}'],
                        farewell: ['Beide Crews sind zufrieden. Das passiert selten genug.', 'Both crews are satisfied. That happens rarely enough.'],
                    },
                    settledSupport: {
                        message: ['Die Meridian Spindle gehört jetzt {winner} · Streit beigelegt', 'The Meridian Spindle now belongs to {winner} · dispute settled'],
                        farewell: ['Die Spindle hat einen Besitzer, und beide fliegen heim.', 'The Spindle has an owner, and both crews fly home.'],
                    },
                },
            },
        ],
    },
    {
        id: 'skirmish', title: ['Gefecht', 'Skirmish'], weight: 12,
        setups: [
            routeCall('Wayward',
                ROUTE_RADIO.skirmish[0],
                ['Concord gegen Red Talons', 'Concord against Red Talons'], {
                    actors: duel('Kite', 'Red Knave', 'talon'),
                }),
            routeCall('Swift Tern',
                ROUTE_RADIO.skirmish[1],
                ['Red Talons gegen Concord', 'Red Talons against Concord'], {
                    actors: duel('Finch', 'Razor', 'blade'),
                }),
        ],
    },
    {
        id: 'handoff', title: ['Schmuggelfracht', 'Smuggler handoff'], weight: 12,
        setups: [
            routeCall('Grey Petrel',
                ROUTE_RADIO.handoff[0],
                ['Versiegelte Elektronik', 'Sealed electronics'], {
                    commodity: 'electronics', actors: [v('courier', 'Grey Petrel', 'mule', 'trader', [0, 0, 0])],
                }),
            routeCall('Little Luck',
                ROUTE_RADIO.handoff[1],
                ['Versiegelte Medikamente', 'Sealed medicine'], {
                    commodity: 'medicine', actors: [v('courier', 'Little Luck', 'mule', 'trader', [0, 0, 0])],
                }),
        ],
    },
    {
        id: 'recorder', title: ['Bordaufzeichnung', 'Derelict recorder'], weight: 12,
        setups: [
            routeCall('Oriole',
                ROUTE_RADIO.recorder[0],
                ['Verlassener Frachter North Star', 'Abandoned freighter North Star'], derelict('North Star', 'medicine')),
            routeCall('Last Ferry',
                ROUTE_RADIO.recorder[1],
                ['Treibendes Wrack Calico', 'Drifting wreck Calico'], derelict('Calico', 'electronics')),
        ],
    },
    {
        id: 'sighting', title: ['Gesuchter Pilot', 'Bounty sighting'], weight: 12,
        setups: [
            routeCall('Copper Rose',
                ROUTE_RADIO.sighting[0],
                ['Gesuchter Pirat', 'Wanted pirate'], {escortCount: 0}),
            routeCall('Green River',
                ROUTE_RADIO.sighting[1],
                ['Piratensichtung', 'Pirate sighting'], {escortCount: 1}),
        ],
    },
];

export const DISTRESS_VARIANTS = Object.freeze(VARIANTS);
export const DISTRESS_VARIANT_IDS = Object.freeze(VARIANTS.map(entry => entry.id));
const BY_ID = new Map(VARIANTS.map(entry => [entry.id, entry]));

export const distressVariant = id => BY_ID.get(id);
export const distressSetup = (variant, setup = 0) => {
    const def = BY_ID.get(variant);
    if (!def) return undefined;
    return def.setups[Math.max(0, Math.min(def.setups.length - 1, Number(setup) | 0))];
};
export const isDistressVariant = id => BY_ID.has(id);

// Variant -> index of the setup that ran last. Kept beside lastVariants so a
// category alternates its callers instead of drawing the same one twice in a row.
function normalizeLastSetups(raw) {
    const result = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
    for (const [variant, setup] of Object.entries(raw)) {
        const def = BY_ID.get(variant);
        if (!def || !Number.isFinite(Number(setup))) continue;
        result[variant] = Math.max(0, Math.min(def.setups.length - 1, Number(setup) | 0));
    }
    return result;
}

// A roster is derived from the authored setup, never trusted from a save. It
// keeps actor identity stable across reloads and lets a variant be replayed in
// the review environment without extra schema.
export const distressRoster = (variant, setup = 0) => (distressSetup(variant, setup)?.actors ?? []).map(entry => ({...entry, offset: [...entry.offset]}));

// ------------------------------------------------------------- caller voice
// The decision labels and the closing words belong to the caller, not to the
// category: two power rescues must not open and close with the same sentences
// just because they are the same kind of rescue. Every setup therefore carries
// its own `labels` and `endings`. Values that only exist at runtime (payout,
// hull percentage, the crew that ends up holding the wreck) are `{tokens}`
// filled at the call site.
const VOICE_TOKEN = /\{(\w+)\}/g;
const fillTokens = (text, values) => (values ? text.map(line => line.replace(VOICE_TOKEN, (match, key) => values[key] ?? match)) : text);

export function distressChoiceLabel(active, key, fallback, values) {
    const label = distressSetup(active?.variant, active?.setup)?.labels?.[key];
    return label ? fillTokens(label, values) : fallback;
}

export function distressEnding(active, key, values) {
    const ending = distressSetup(active?.variant, active?.setup)?.endings?.[key];
    if (!ending) return {};
    return {
        message: ending.message ? fillTokens(ending.message, values) : undefined,
        farewell: ending.farewell ? fillTokens(ending.farewell, values) : undefined,
    };
}

const setupFor = active => distressSetup(active?.variant, active?.setup);

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const tuple = value => Array.isArray(value) && value.length === 3 && value.every(entry => Number.isFinite(Number(entry)))
    ? value.map(entry => Number(entry))
    : undefined;
const record = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const out = {};
    for (const [key, entry] of Object.entries(value).slice(0, 32)) {
        if (typeof key !== 'string' || key.length < 1 || key.length > 40) continue;
        if (typeof entry === 'string' || typeof entry === 'boolean' || Number.isFinite(Number(entry))) out[key] = entry;
    }
    return out;
};
const shortString = (value, max = 80) => typeof value === 'string' ? value.slice(0, max) : '';

export function normalizeDistressActors(candidate) {
    if (!Array.isArray(candidate)) return [];
    const seen = new Set(), out = [];
    for (const raw of candidate.slice(0, 17)) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const key = typeof raw.key === 'string' && /^[a-z0-9-]{1,24}$/.test(raw.key) ? raw.key : undefined;
        if (!key || seen.has(key)) continue;
        const position = tuple(raw.position);
        if (!position) continue;
        seen.add(key);
        out.push({
            key,
            role: shortString(raw.role, 16) || 'trader',
            hullId: shortString(raw.hullId, 32) || undefined,
            name: shortString(raw.name, 48) || key,
            faction: shortString(raw.faction, 16) || 'independents',
            hull: Math.max(0, finite(raw.hull, 0)),
            shield: Math.max(0, finite(raw.shield, 0)),
            maxHull: Math.max(1, finite(raw.maxHull, finite(raw.hull, 1))),
            position,
            rotation: Array.isArray(raw.rotation) && raw.rotation.length === 4 && raw.rotation.every(entry => Number.isFinite(Number(entry)))
                ? raw.rotation.map(entry => Number(entry))
                : undefined,
            velocity: tuple(raw.velocity),
            gunWear: Math.max(0, finite(raw.gunWear, 0)),
            gunsDamaged: raw.gunsDamaged === true,
            snaredUntil: finite(raw.snaredUntil, 0),
            driveWear: Math.max(0, finite(raw.driveWear, 0)),
            driveSide: Math.sign(finite(raw.driveSide, 0)),
            radarWear: Math.max(0, finite(raw.radarWear, 0)),
            crippled: raw.crippled === true,
            destroyed: raw.destroyed === true,
            captured: raw.captured === true,
            poweredDown: raw.poweredDown === true,
            surrendered: raw.surrendered === true,
        });
    }
    return out;
}

function normalizeActive(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const variant = isDistressVariant(raw.variant) ? raw.variant : undefined;
    if (!variant) return null;
    const phase = DISTRESS_ACTIVE_PHASES.includes(raw.phase) ? raw.phase : 'signal';
    const position = tuple(raw.position);
    if (!position) return null;
    const setup = clamp(Number(raw.setup) | 0, 0, distressVariant(variant).setups.length - 1);
    const setupData = distressSetup(variant, setup);
    const now = finite(raw.createdAt, 0);
    return {
        id: /^distress-[a-z0-9-]{1,32}$/.test(String(raw.id ?? '')) ? String(raw.id) : `distress-${Math.floor(finite(raw.createdAt, 0))}`,
        variant, setup,
        seed: finite(raw.seed, 1),
        // Which mayday the drive picked up. Older records have no field, so the
        // index is derived from the seed instead of defaulting every legacy call
        // to the same voice.
        intercept: normalizeIntercept(raw.intercept, raw.seed, raw.createdAt),
        systemId: shortString(raw.systemId, 32) || 'helios-verge',
        instanceId: shortString(raw.instanceId, 32) || undefined,
        position,
        phase,
        caller: raw.caller === 'Prospektor Ember' ? 'Ember' : shortString(raw.caller, 48) || setupData?.caller || 'Unknown',
        vessel: shortString(raw.vessel, 64) || '',
        createdAt: now,
        discoveredAt: finite(raw.discoveredAt, 0),
        involvedAt: finite(raw.involvedAt, 0),
        deadline: Math.max(0, finite(raw.deadline, 0)),
        actors: normalizeDistressActors(raw.actors),
        // A fleet pins both rosters and full carrier checkpoints. Legacy
        // calls retain their original two- or three-flight actor prefixes.
        force: variant==='skirmish' && validFleet(raw.force,raw.id,false)
            ? raw.force : [1,2,3].includes(raw.force?.tier) ? {
            tier:raw.force.tier, drawVersion:raw.force.drawVersion===5?5:4,
            pirates:clamp(raw.force.pirates|0,0,groupCount(raw.force.tier)),
            concord:clamp(raw.force.concord|0,0,groupCount(raw.force.tier)),
            piratesAt:finite(raw.force.piratesAt,now),concordAt:finite(raw.force.concordAt,now),
            start:raw.force.start == null ? undefined : finite(raw.force.start,now),
            work:clamp(finite(raw.force.work,0),0,DISTRESS_WORK_SECONDS),
        } : undefined,
        objectives: record(raw.objectives),
        progress: {
            ...record(raw.progress),
            scanRevealed: raw.progress?.scanRevealed === true,
            exposed: raw.progress?.exposed === true,
            betrayed: raw.progress?.betrayed === true,
            prefight: raw.progress?.prefight === true,
            repaired: finite(raw.progress?.repaired, 0),
            escapeAt: finite(raw.progress?.escapeAt, 0),
            exit: tuple(raw.progress?.exit),
            route: Array.isArray(raw.progress?.route)
                ? raw.progress.route.map(tuple).filter(Boolean).slice(0, 12)
                : [],
            exitYaw: finite(raw.progress?.exitYaw, 0),
            escortAt: finite(raw.progress?.escortAt, 0),
            joinedAt: finite(raw.progress?.joinedAt, 0),
            burstAt: finite(raw.progress?.burstAt, 0),
            burstStage: clamp(Number(raw.progress?.burstStage) | 0, 0, 3),
            jumpAt: finite(raw.progress?.jumpAt, 0),
            straySince: finite(raw.progress?.straySince, 0),
            strayed: raw.progress?.strayed === true,
            beaconsFailed: raw.progress?.beaconsFailed === true,
            escortHull: clamp(finite(raw.progress?.escortHull, 0), 0, 1),
            outOfRangeAt: finite(raw.progress?.outOfRangeAt, 0),
            // The arrival briefing is shown once per event; a reload must not
            // pop the same card in the pilot's face again.
            briefedAt: finite(raw.progress?.briefedAt, 0),
            // The pilot already read the transmission on the hyperdrive leg, so
            // the card that opens on arrival continues the scene instead of
            // replaying the same mayday word for word.
            pickupFollowed: raw.progress?.pickupFollowed === true,
            lastProgressAt: finite(raw.progress?.lastProgressAt, now),
        },
        survivors: {
            total: clamp(Number(raw.survivors?.total) | 0, 0, 4),
            rescued: clamp(Number(raw.survivors?.rescued) | 0, 0, 4),
            delivered: clamp(Number(raw.survivors?.delivered) | 0, 0, 4),
        },
        cargo: record(raw.cargo),
        choices: record(raw.choices),
        settlement: {
            state: ['pending', 'paid', 'forfeited'].includes(raw.settlement?.state) ? raw.settlement.state : 'pending',
            reward: Math.max(0, Math.min(20000, finite(raw.settlement?.reward, 0))),
            paidAt: Math.max(0, finite(raw.settlement?.paidAt, 0)),
        },
        nextReminderAt: Math.max(0, finite(raw.nextReminderAt, 0)),
        nextMonitorAt: Math.max(0, finite(raw.nextMonitorAt, 0)),
        scene: normalizeScene(raw.scene, variant, setup),
        legacy: raw.legacy === 'lantern' ? 'lantern' : undefined,
    };
}

function normalizeHistory(candidate) {
    if (!Array.isArray(candidate)) return [];
    const out = [];
    for (const raw of candidate.slice(0, 64)) {
        if (out.length >= DISTRESS_HISTORY_LIMIT) break;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        if (!isDistressVariant(raw.variant)) continue;
        out.push({
            id: shortString(raw.id, 40) || `distress-archive-${out.length}`,
            variant: raw.variant,
            setup: clamp(Number(raw.setup) | 0, 0, 1),
            ...(LOCATIONS[raw.lead?.port] && COMMODITIES[raw.lead.goods] && Number.isFinite(raw.lead.price) &&
                Number.isFinite(raw.lead.seenAt) ? {lead: raw.lead} : {}),
            outcome: shortString(raw.outcome, 32) || 'archived',
            at: Math.max(0, finite(raw.at, 0)),
            reward: Math.max(0, Math.min(20000, finite(raw.reward, 0))),
            ...(Object.hasOwn(SITUATIONS, raw.situation ?? '') ? {situation: raw.situation} : {}),
            ...(situationEnding(raw.ending) ? {ending: raw.ending} : {}),
            ...(typeof raw.port==='string' && Object.hasOwn(LOCATIONS,raw.port) ? {port:raw.port} : {}),
            ...(Array.isArray(raw.rescued) ? {rescued: normalizePeople(raw.rescued)} : {}),
        });
    }
    return out;
}

function archive(result, {id, variant, setup, outcome, at, reward = 0}) {
    result.history.unshift({id, variant, setup, outcome, at, reward});
    result.history = result.history.slice(0, DISTRESS_HISTORY_LIMIT);
}

// Existing careers may carry an active or resolved Lantern convoy in the
// exploration save. Move it into the recurring lifecycle exactly once: a live
// rescue keeps its damaged actors and deadline, a finished one becomes history
// and is never replayed.
function migrateLantern(result, world) {
    const convoy = world.exploration?.convoy;
    if (!['offered', 'active', 'rewarded', 'failed', 'declined'].includes(convoy)) return;
    const now = Math.max(0, finite(world.time, 0));
    if (result.active) return;
    if (convoy === 'rewarded' || convoy === 'failed' || convoy === 'declined') {
        const outcome = convoy === 'rewarded' ? 'rescued' : convoy === 'declined' ? 'declined' : 'failed';
        archive(result, {
            id: 'distress-lantern-legacy', variant: 'convoy', setup: 0, outcome, at: now,
            reward: Math.max(0, Math.min(4000, finite(world.exploration?.convoyReward, 0))),
        });
        result.lastVariants = ['convoy', ...result.lastVariants.filter(entry => entry !== 'convoy')].slice(0, 3);
        return;
    }
    const setup = distressSetup('convoy', 0);
    const active = {
        id: 'distress-lantern',
        variant: 'convoy', setup: 0, seed: finite(world.seed, 1),
        systemId: 'helios-verge', instanceId: 'mourning-line',
        position: [...CONVOY_POSITION],
        phase: convoy === 'active' ? 'involved' : 'discovered',
        caller: setup.caller, vessel: distressText(setup.vessel),
        createdAt: now, discoveredAt: now, involvedAt: convoy === 'active' ? now : 0,
        deadline: Math.max(0, finite(world.exploration?.convoyDeadline, 0)),
        actors: normalizeDistressActors(world.exploration?.actors?.convoy).map(actor => {
            const roster = distressRoster('convoy', 0);
            const pirate = actor.key.startsWith('raider');
            const match = pirate ? roster.find(entry => entry.key === `cutlass-${actor.key.split('-').at(-1)}`) : roster.find(entry => entry.key === actor.key);
            const key = pirate && match ? `cutlass-${actor.key.split('-').at(-1)}` : actor.key;
            const name = actor.name && actor.name !== actor.key ? actor.name : match?.name ?? actor.name;
            return {...actor, key, role: match?.role ?? actor.role, hullId: match?.hullId ?? actor.hullId, name, faction: match?.faction ?? actor.faction};
        }),
        objectives: {}, progress: {lastProgressAt: now},
        survivors: {total: 0, rescued: 0, delivered: 0}, cargo: {}, choices: {help: convoy === 'active' ? 'accepted' : 'offered'},
        settlement: {state: 'pending', reward: 0, paidAt: 0}, nextReminderAt: 0, legacy: 'lantern',
    };
    result.active = active;
    result.lastVariants = ['convoy', ...result.lastVariants.filter(entry => entry !== 'convoy')].slice(0, 3);
}

export function normalizeDistress(world) {
    const raw = world?.distress && typeof world.distress === 'object' && !Array.isArray(world.distress) ? world.distress : {};
    // The fuel rescue became a dead-reactor jump-start when fuel was removed.
    const renamed = entry => entry && typeof entry === 'object' && entry.variant === 'fuel' ? {...entry, variant: 'power', setup: entry.setup} : entry;
    raw.active = renamed(raw.active);
    if (Array.isArray(raw.history)) raw.history = raw.history.map(renamed);
    if (Array.isArray(raw.lastVariants)) raw.lastVariants = raw.lastVariants.map(v => v === 'fuel' ? 'power' : v);
    const resultHistory = normalizeHistory(raw.history);
    const result = {
        active: normalizeActive(raw.active),
        history: resultHistory,
        nextAt: Math.max(0, finite(raw.nextAt, 0)),
        counter: Math.max(0, Math.min(9999, Number(raw.counter) | 0)),
        lastVariants: Array.isArray(raw.lastVariants)
            ? [...new Set(raw.lastVariants.filter(isDistressVariant))].slice(0, 3)
            : [],
        // Which setup of a variant ran last, so the second caller of the same
        // category is not followed by the first one again.
        lastSetups: normalizeLastSetups(raw.lastSetups),
        // Passes do not appear in the journal. Keep their timestamps separately.
        offeredAt: Object.fromEntries(DISTRESS_VARIANT_IDS.flatMap(id => {
            const at = raw.offeredAt?.[id] ?? (raw.active?.variant === id ? raw.active.createdAt
                : resultHistory.find(entry => entry.variant === id && entry.outcome !== 'survivors-delivered')?.at);
            return Number.isFinite(at) ? [[id, at]] : [];
        })),
        // When each authored situation last played, so it can rest.
        situationsAt: Object.fromEntries(Object.keys(SITUATIONS)
            .flatMap(id => Number.isFinite(raw.situationsAt?.[id]) ? [[id, raw.situationsAt[id]]] : [])),
        migrated: raw.migrated === true,
    };
    if (!result.migrated) {
        migrateLantern(result, world);
        result.migrated = true;
    }
    if (world) world.distress = result;
    return result;
}

const clampIntercept = value => Math.max(0, Math.min(DISTRESS_INTERCEPT_COUNT - 1, Number(value) | 0));
const normalizeIntercept = (value, seed, createdAt) => Number.isFinite(Number(value))
    ? clampIntercept(value)
    : clampIntercept(Math.floor(seededRandom(`${Number(seed) || 1}:intercept:${Number(createdAt) || 0}`)() * DISTRESS_INTERCEPT_COUNT));
export const distressIntercept = active => distressText(DISTRESS_INTERCEPTS[normalizeIntercept(active?.intercept, active?.seed, active?.createdAt)] ?? DISTRESS_INTERCEPTS[0]);
// Only a trap hides behind the shared mayday pool, because a baited call never
// says what is actually wrong. Every genuine call speaks with its own words: a
// crew whose reactor is dead says their reactor is dead.
export const distressPickupLine = active => active?.variant === 'trap'
    ? distressIntercept(active)
    : distressText(distressSetup(active?.variant, active?.setup)?.signal ?? '');

// Only the location reveals what the call really was. A trap stays "a distress
// call" on the monitor, the map and in the journal until the scan or the
// approach exposes it; every other variant is revealed by its briefing card.
export const distressRevealed = active => {
    if (!active) return false;
    if (active.phase === 'involved' || active.phase === 'resolved') return true;
    if (active.variant === 'trap') return active.progress?.exposed === true;
    return Boolean(active.progress?.briefedAt);
};
export const distressLabel = active => distressRevealed(active)
    ? distressVariant(active?.variant)?.title ?? ['Notruf', 'Distress call']
    : ['Notruf', 'Distress call'];

export function createDistressRecord({counter, variant, setup, seed, position, systemId, instanceId, now, caller, vessel, intercept}) {
    const data = distressSetup(variant, setup);
    const number = Math.max(1, Number(counter) | 0);
    return {
        id: `distress-${number}`,
        variant, setup,
        seed: finite(seed, 1),
        systemId: systemId || 'helios-verge',
        instanceId,
        position: [...position],
        phase: 'signal',
        intercept: normalizeIntercept(intercept, seed, now),
        caller: caller || data.caller,
        vessel: vessel || distressText(data.vessel),
        createdAt: now,
        discoveredAt: 0,
        involvedAt: 0,
        deadline: 0,
        actors: [],
        objectives: {},
        progress: {
            scanRevealed: false, exposed: false, betrayed: false, prefight: false, repaired: 0,
            escapeAt: 0, briefedAt: 0, pickupFollowed: false, lastProgressAt: now,
            // Debris escort: the projected route and the storm clock. The trail
            // itself is runtime-only on the ship, never saved.
            route: [], exitYaw: 0, escortAt: 0, joinedAt: 0, burstAt: 0, burstStage: 0,
            jumpAt: 0, straySince: 0, strayed: false, onLine: false, beaconsFailed: false,
            escortHull: 0, outOfRangeAt: 0,
        },
        survivors: {total: data.wreck?.survivors ?? 0, rescued: 0, delivered: 0},
        cargo: {},
        choices: {},
        settlement: {state: 'pending', reward: 0, paidAt: 0},
        nextReminderAt: 0,
        nextMonitorAt: 0,
    };
}

// ---------------------------------------------------------------- objectives

const call = active => active.caller || distressSetup(active.variant, active.setup)?.caller || 'Unknown';
const clock = seconds => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, '0')}`;

// The contents of the hold alone cannot prove a recovery. Ember's seals
// are read only when the pilot collects the cases belonging to this call.
export function recoveryCargo(active, save) {
    const {containers} = distressSetup(active.variant, active.setup);
    const total = containers.reduce((sum, entry) => sum + entry.quantity, 0);
    let remaining = 0;
    for (const wreck of Object.values(save?.world?.combatWrecks ?? {})) {
        if (wreck.distressEventId !== active.id) continue;
        for (const item of wreck.contents) remaining += item.quantity ?? 1;
    }
    if (situationOf(active) === 'relief-seals')
        remaining = Math.max(remaining, total - (active.scene.cases ?? 0));
    const complete = remaining === 0 && containers.every(entry =>
        (save?.player?.cargo?.[entry.commodity] ?? 0) >= entry.quantity);
    return {total, remaining, complete};
}

export function distressObjective(active, save) {
    if (!active) return ['', ''];
    // Until the pilot is on scene the call is just a bearing; naming the
    // variant here would announce a trap from the cockpit glass.
    if (!distressRevealed(active)) return ['Notruf · Peilung folgen', 'Distress call · follow the bearing'];
    const situation = situationObjective(active, save);
    if (situation) return situation;
    const data = distressSetup(active.variant, active.setup);
    if (active.force && active.phase === 'involved' && (active.variant === 'handoff' || active.variant === 'power' || active.progress.method === 'parts')) {
        const label = active.variant === 'handoff' ? ['Frachtübernahme','Cargo transfer']
            : active.variant === 'power' ? ['Starthilfe','Reactor restart'] : ['Reparatur','Repairs'];
        return label.map(text => text+' · '+Math.floor((active.force.work ?? 0)/DISTRESS_WORK_SECONDS*100)+'% · ≤'+DISTRESS_TRANSFER_RANGE+' km · ≤'+displaySpeed(DISTRESS_TRANSFER_SPEED)+' km/s');
    }
    if (data.radio) return data.context;
    const alive = (active.actors ?? []).filter(actor => !actor.destroyed && actor.hull > 0);
    switch (active.variant) {
        case 'convoy': {
            const total = data.victims ?? 0;
            const safe = alive.filter(actor => actor.role !== 'pirate' && !actor.destroyed).length;
            return active.phase === 'involved'
                ? [`Geleitschutz · ${safe}/${total} intakt`, `Escort · ${safe}/${total} intact`]
                : [`Konvoi unter Beschuss · ${distressText(data.vessel)}`, `Convoy under fire · ${distressText(data.vessel)}`];
        }
        case 'wreck': {
            const wreck = save?.world?.combatWrecks?.[`wreck-distress-${active.id}`];
            // A signal has no wreck record yet; report the authored manifest so
            // the journal does not advertise an empty hold before contact.
            const manifest = (data.wreck?.cargo ?? []).reduce((sum, entry) => sum + (entry.quantity ?? 1), 0);
            const remaining = wreck ? wreck.contents.reduce((sum, entry) => sum + (entry.quantity ?? 1), 0) : manifest;
            const pods = Math.max(0, (active.survivors?.total ?? 0) - (active.survivors?.rescued ?? 0));
            return [`Wrack bergen · ${remaining} Einheiten · ${pods} Kapsel${pods === 1 ? '' : 'n'}`, `Recover the wreck · ${remaining} units · ${pods} pod${pods === 1 ? '' : 's'}`];
        }
        case 'trap':
            return active.progress?.exposed
                ? ['Hinterhalt', 'Ambush']
                : ['Signatur stimmt nicht überein', 'Signature mismatch'];
        case 'power': {
            const charge = Math.floor(Number(save?.player?.energy) || 0);
            return [`Starthilfe · ${charge}/${data.energy} Energie · maximal ${displaySpeed(DISTRESS_TRANSFER_SPEED)} km/s`,
                `Jump-start · ${charge}/${data.energy} energy · max ${displaySpeed(DISTRESS_TRANSFER_SPEED)} km/s`];
        }
        case 'disabled': {
            const target = Math.round((data.repairTarget ?? .6) * 100);
            const ship = active.actors?.[0];
            if (!ship) return [`Reparatur · Ziel ${target}% Hülle`, `Repair · target ${target}% hull`];
            const hull = Math.round(ship.hull / Math.max(1, ship.maxHull) * 100);
            const range = active.progress?.method === 'drone' ? REPAIR_DRONE_RANGE : DISTRESS_REPAIR_RANGE;
            return [`Bis auf ${range} km heran · Hülle ${hull}% → ${target}%`, `Stay within ${range} km · Hull ${hull}% → ${target}%`];
        }
        case 'debris': {
            const p = active.progress ?? {};
            const now = Number(save?.world?.time) || 0;
            const hull = Math.round(Math.max(0, Math.min(1, Number(p.escortHull) || 0)) * 100);
            if (p.jumpAt) {
                const left = Math.max(0, Math.ceil(p.jumpAt + DISTRESS_ESCORT_SPINUP - now - 1e-6));
                return [`Sprungkurs · ${left} s · Hülle ${hull}%`, `Jump vector · ${left} s · hull ${hull}%`];
            }
            if (p.method === 'escape' || p.escortAt) {
                const left = p.burstAt ? p.burstAt - now : DISTRESS_ESCORT_BURST;
                // Until the handover the transport is still burning toward the
                // pilot; "follow the beacons" would be a lie for that stretch.
                if (!p.joinedAt) return [`Geh längsseits bei ${call(active)} · Abstand höchstens ${DISTRESS_ESCORT_JOIN_RANGE} km`, `Come alongside ${call(active)} · within ${DISTRESS_ESCORT_JOIN_RANGE} km`];
                return [`Bojen folgen · Hülle ${hull}% · Sturm ${clock(left)}`, `Follow the beacons · hull ${hull}% · storm ${clock(left)}`];
            }
            return ['Schiff durchs Trümmerfeld lotsen', 'Guide the ship through the debris'];
        }
        case 'jettison': {
            const {total, remaining, complete} = recoveryCargo(active, save);
            if (active.phase === 'signal') return [`Container bergen · ${total} Einheiten draußen`, `Recover containers · ${total} units adrift`];
            if (remaining === 0) {
                if (active.progress?.keep === true) return ['Fracht behalten · zurück zum Dock', 'Keep the cargo · return to dock'];
                if (!complete) return ['Fracht unvollständig · prüfe deinen Frachtraum', 'Cargo missing · check your hold'];
                if (active.force && !active.progress.returnClear) return ['Fracht an Bord · Überfall', 'Cargo aboard · under attack'];
                if (situationOf(active) === 'relief-seals') return ['Funke Ember an und entscheide über die Medikamente', 'Hail Ember to decide where the medicine goes'];
                return [`Übergabe ≤${DISTRESS_TRANSFER_RANGE} km · ${call(active)} anfunken`, `Return ≤${DISTRESS_TRANSFER_RANGE} km · hail ${call(active)}`];
            }
            return [`Container bergen · ${Math.max(0, remaining)}/${total} übrig`, `Recover containers · ${Math.max(0, remaining)}/${total} left`];
        }
        case 'dispute': {
            const rival = data.actors.find(actor => actor.key === data.rival);
            const claimant = data.actors.find(actor => actor.key !== data.rival);
            if (active.progress?.sided) {
                const backed = active.progress.side === 'side-a' ? claimant : rival;
                const enemy = active.progress.side === 'side-a' ? rival : claimant;
                return [`${enemy?.name ?? 'Gegner'} bekämpfen · ${backed?.name ?? 'Verbündete'} decken`, `Engage ${enemy?.name ?? 'the rival'} · cover ${backed?.name ?? 'the ally'}`];
            }
            return [`Streit um ${data.wreckName}`, `Dispute over ${data.wreckName}`];
        }
        default:
            return ['Notruf', 'Distress call'];
    }
}

export function distressOpenLine(active) {
    const data = distressSetup(active.variant, active.setup);
    if (data.radio) return t(active.progress?.pickupFollowed ? data.radio.arrival : data.radio.signal);
    return distressText(active.progress?.pickupFollowed ? arrivalLine(active) : data.signal);
}

// The first card a pilot sees is the transmission itself, picked up on a
// hyperdrive leg. Repeating it verbatim once the ship drops out reads as a bug,
// so the arrival briefing opens with a word from the scene instead: the caller
// noticing the ship, the recording running dry, the standoff getting a witness.
// Nobody announces the state of the fight — a crew under fire shouts, it does
// not narrate its own battle.
//
// Two lines per variant, picked by the setup, so the second caller of a category
// does not open with the first one's sentence. `{caller}` is only in the spoken
// versions; narrator lines (a dead freighter) have no one left to speak them.
const ARRIVAL_LINES = Object.freeze({
    convoy: [
        ['{caller}: „Beeil dich, sie greifen an!“',
            '{caller}: “Hurry, they are attacking!”'],
        ['{caller}: „Sie kommen zurück — und ich bin allein hier draußen.“',
            '{caller}: “They are coming back — and I am out here alone.”'],
    ],
    wreck: [
        ['Kein offener Kanal, nur die Aufzeichnung — und ein Rumpf, der noch warm ist.',
            'No live channel, only the recording — and a hull that is still warm.'],
        ['Ein offener Kanal, ein leeres Cockpit — und draußen kreuzen zwei Signaturen.',
            'An open channel, an empty cockpit — and two signatures crossing outside.'],
    ],
    trap: [
        ['{caller}: „Oh. Du bist schneller hier, als ich dachte.“',
            '{caller}: “Oh. You got here faster than I expected.”'],
        ['{caller}: „Na endlich. Ich dachte schon, ich muss das allein hinbekommen.“',
            '{caller}: “There you are. I was starting to think I would have to manage this alone.”'],
    ],
    power: [
        ['{caller}: „Da bist du ja. Ich dachte schon, hier hört uns keiner.“',
            '{caller}: “There you are. I was starting to think no one was listening.”'],
        ['{caller}: „Du hast mich gefunden. Bei uns ist alles dunkel, bis auf die Notbeleuchtung.“',
            '{caller}: “You found me. Everything is dark in here except the emergency lights.”'],
    ],
    disabled: [
        ['{caller}: „Du hast angehalten. Gut. Allein bekommen wir die Maschine nicht mehr an.“',
            '{caller}: “You stopped. Good. We are not getting this engine back on our own.”'],
        ['{caller}: „Vorsicht, der Arm hängt lose. Einer von uns muss raus, wenn das was werden soll.“',
            '{caller}: “Careful, the arm is hanging loose. One of us has to go outside if this is going to work.”'],
    ],
    debris: [
        ['{caller}: „Du bist in Sicht. Sag mir, dass du dich in diesem Feld auskennst.“',
            '{caller}: “We have you in sight. Tell me you know your way through this field.”'],
        ['{caller}: „Ich sehe dich. Mein Nav ist blind — ich brauche deine Spur, nicht deine Meinung.“',
            '{caller}: “I can see you. My nav is blind — I need your trail, not your opinion.”'],
    ],
    jettison: [
        ['{caller}: „Die Container treiben noch. Keiner von uns kommt an sie ran.“',
            '{caller}: “The containers are still drifting. None of us can reach them.”'],
        ['{caller}: „Die Kisten treiben noch. Ich komm nicht ran — der Arm ist im Eimer.“',
            '{caller}: “The crates are still drifting. I cannot reach them — the arm is gone.”'],
    ],
    dispute: [
        ['{caller}: „Endlich ein Dritter. Vielleicht hört jetzt einer zu.“',
            '{caller}: “Finally a third party. Maybe someone will listen now.”'],
        ['{caller}: „Da kommt jemand. Sag diesen Leuten, dass eine Bake keine Lizenz ist.“',
            '{caller}: “Someone is coming. Tell these people a beacon is not a licence.”'],
    ],
});
function arrivalLine(active) {
    if (situationOf(active)==='behind-bulkhead')
        return ['Eine Rettungskapsel treibt neben der Cold Harbor. Ein zweites Lebenszeichen kommt aus dem Wrack.',
            'One escape pod is drifting beside the Cold Harbor. The scanners picked up a second survivor inside the wreck.'];
    const lines = ARRIVAL_LINES[active.variant];
    if (!lines) return ['Der Notruf ist noch auf dem Kanal.', 'The call is still on the channel.'];
    const index = Math.max(0, Math.min(lines.length - 1, Number(active.setup) | 0));
    const speaker = call(active);
    return lines[index].map(line => line.replace('{caller}', speaker));
}

// What the scene says after the opener. A followed call pairs this with the
// arrival line; a call answered straight from the journal pairs it with the
// transmission, so the same card reads correctly either way. Variants whose
// branch writes its own second paragraph (power, disabled) return nothing here.
function sceneTail(active) {
    // These calls already have a reading or a spoken request. The old
    // extra paragraph could contradict the evidence or give away a theft.
    if (situationOf(active)) return undefined;
    switch (active.variant) {
        case 'wreck':
            return ['Der Frachtraum ist noch versiegelt.', 'The hold is still sealed.'];
        case 'debris':
            return ['Wir brauchen eine Bojenspur durch die Trümmer.',
                'We need a trail of beacons through the debris.'];
        case 'jettison':
            return ['Wir wissen, was da drin ist. Bring sie trotzdem zurück.',
                'We know what is inside them. Bring them back anyway.'];
        case 'dispute':
            return ['Sie sind bewaffnet, ich auch. Geschossen hat noch keiner.',
                'They are armed, so am I. No one has fired yet.'];
        default:
            return undefined;
    }
}

export function distressOutcomeText(entry) {
    const title = distressVariant(entry.variant)?.title ?? ['Notruf', 'Distress call'];
    const outcome = entry.outcome;
    const reward = entry.reward > 0 ? ` · ${entry.reward.toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US')} cr` : '';
    const ending = situationEnding(entry.ending);
    if (ending) return ending.map(text => text + reward);
    if (outcome === 'won') return [`${distressText(title)} · gewonnen${reward}`, `${distressText(title)} · won${reward}`];
    if (outcome === 'accepted') return ['Schmuggelfracht übernommen', 'Smuggled cargo aboard'];
    if (outcome === 'claimed') return ['Kopfgeld kassiert', 'Bounty collected'];
    if (outcome === 'recorded') return ['Bordaufzeichnung geborgen', 'Recorder recovered'];
    if (outcome === 'rescued') return [`${distressText(title)} · gerettet${reward}`, `${distressText(title)} · rescued${reward}`];
    if (outcome === 'salvaged') return [`${distressText(title)} · Wrack geborgen${reward}`, `${distressText(title)} · wreck recovered${reward}`];
    if (outcome === 'repaired') return [`${distressText(title)} · repariert${reward}`, `${distressText(title)} · repaired${reward}`];
    if (outcome === 'escaped') return [`${distressText(title)} · freier Kurs${reward}`, `${distressText(title)} · clear vector${reward}`];
    if (outcome === 'lost' && entry.variant !== 'debris') return ['Schiff verloren', 'Ship lost'];
    if (outcome === 'lost') return [`${distressText(title)} · im Sturm verloren`, `${distressText(title)} · lost in the storm`];
    if (outcome === 'supplied') return [`${distressText(title)} · versorgt${reward}`, `${distressText(title)} · supplied${reward}`];
    if (outcome === 'returned') return [`${distressText(title)} · Fracht zurückgegeben${reward}`, `${distressText(title)} · cargo returned${reward}`];
    if (outcome === 'settled') return [`${distressText(title)} · Streit beigelegt${reward}`, `${distressText(title)} · dispute settled${reward}`];
    if (outcome === 'fought-off') return [`${distressText(title)} · Angreifer vertrieben`, `${distressText(title)} · attackers driven off`];
    if (outcome === 'survivors-delivered') return [`${distressText(title)} · Überlebende abgeliefert${reward}`, `${distressText(title)} · survivors delivered${reward}`];
    if (outcome === 'betrayed') return [`${distressText(title)} · Hilfe verweigert, Zahlung entzogen`, `${distressText(title)} · help refused, payment withdrawn`];
    if (outcome === 'declined') return [`${distressText(title)} · abgelehnt`, `${distressText(title)} · declined`];
    if (outcome === 'failed') return [`${distressText(title)} · gescheitert`, `${distressText(title)} · failed`];
    if (outcome === 'withdrawn') return [`${distressText(title)} · abgebrochen`, `${distressText(title)} · withdrawn`];
    return [`${distressText(title)} · unbeantwortet`, `${distressText(title)} · unanswered`];
}

// Pin the hull at pickup. Older sightings use their original two-hull draw.
// Always consume the hull roll before the callsign, even after reloading.
export function routeTerms(active, save, {issue = false} = {}) {
    const {origin, port, rank} = active.progress;
    if (!LOCATIONS[origin]) return;
    const setup = distressSetup(active.variant, active.setup);
    const rng = seededRandom(active.seed + ':terms');
    if (active.variant === 'handoff' && LOCATIONS[port])
        return smuggleOffer(save, {id: active.id, locationId: origin, destination: port,
            commodity: setup.commodity, quantity: 3, issuer: active.caller, rng, rank});
    if (active.variant === 'sighting') {
        const region = liveRegion(save.world, LOCATIONS[origin].systemId, origin);
        const pilot = rollPilot(rng, .35 + region.danger * .3, 'pirates');
        const band = issue && active.force ? {...region,lootTier:active.force.tier} : region;
        const rolled = careerCombatHull('pirates', 'bounty', band, rng, issue ? pilot.tier : undefined, issue ? undefined : 4);
        const hullId = active.progress.hullId ?? rolled;
        const escortCount = active.force ? postedEscorts(active.force.tier) : setup.escortCount;
        return {id: active.id, targetName: proceduralCallsign(rng), pilot, hullId, escortCount,
            reward: warrantReward(origin, origin, pilot.tier, hullId, escortCount, rank, save.world)};
    }
}

export function recorderLeadText(lead, now) {
    return t('{port} · {goods} · {price} cr · {age} s ago', {
        port: LOCATIONS[lead.port].name, goods: t(COMMODITIES[lead.goods].name),
        price: lead.price, age: Math.max(0, Math.round(now - lead.seenAt)),
    });
}

export function distressJournal(save) {
    const data = save?.world?.distress;
    if (!data) return [];
    const rows = [];
    if (data.active) {
        const active = data.active;
        const objective = distressObjective(active, save);
        rows.push({
            title: distressText(distressLabel(active)),
            text: `${active.caller} · ${distressText(objective)}`,
            actions: [
                {id: 'navigate', label: ['Kurs setzen', 'Set course']},
                ...(active.systemId === save?.player?.systemId && active.phase !== 'resolved' && active.phase !== 'abandoned'
                    ? [{id: 'answer', label: ['Notruf beantworten', 'Answer distress call']}]
                    : []),
            ],
        });
    }
    for (const entry of (data.history ?? []).slice(0, 3))
        rows.push({title: distressText(distressVariant(entry.variant)?.title ?? ['Notruf', 'Distress call']), text: entry.lead ? recorderLeadText(entry.lead, save.world.time) : distressText(distressOutcomeText(entry)), actions: []});
    return rows;
}

// ---------------------------------------------------------------- dialogue
// Adventure dialogue expects localized strings. Build with [de,en] pairs and
// flatten at the end so every node and choice shares the same language.

const choice = (label, distressChoice, extra) => ({label, distressChoice, ...extra});
// A drone in storage or aboard another hull cannot answer a repair call.
const hasRepairDrone = ({player}) => player.outfitting?.loadouts?.[player.shipId]?.droneBays?.some(
    bay => bay.mode === 'repair' && bay.unitIds?.some(id => {
        const unit = player.droneFleet?.unitsById?.[id];
        return unit?.type === 'repair' && unit.hull > 0 && unit.state !== 'destroyed';
    })
);

function baseScript(active) {
    return {start: 'main', nodes: {main: {text: '', choices: []}}};
}

function resourceBlocked(save, active) {
    const p = save?.player;
    if (!p) return ['Keine Verbindung zum Schiff.', 'No link to your ship.'];
    const distance = Math.hypot(p.position[0] - active.position[0], p.position[1] - active.position[1], p.position[2] - active.position[2]);
    if (distance > DISTRESS_ANSWER_RANGE)
        return [`Zu viel Rauschen. Komm auf ${Math.round(DISTRESS_ANSWER_RANGE)} km ran.`, `Too much static. Get within ${Math.round(DISTRESS_ANSWER_RANGE)} km.`];
    return undefined;
}

export function distressDialogue(conversationId, save) {
    const active = save?.world?.distress?.active;
    if (!active || active.id !== conversationId) return undefined;
    const data = distressSetup(active.variant, active.setup);
    const script = baseScript(active);
    const node = script.nodes.main;
    const blocked = resourceBlocked(save, active);

    const player = save.player;
    const charge = Math.floor(Number(player.energy) || 0);
    const cargo = player.cargo ?? {};
    const recovery = active.variant === 'jettison' ? recoveryCargo(active, save) : undefined;
    // A pilot who followed the bearing on a hyperdrive leg has already read the
    // transmission; every "discovered" card below opens with the arrival beat
    // instead of the same mayday a second time. The comms log uses the same
    // line, so the channel does not show the transmission twice either.
    const opener = distressOpenLine(active);
    const scene = [opener, distressText(sceneTail(active))].filter(Boolean).join('\n\n');
    const distance = Math.hypot(player.position[0] - active.position[0], player.position[1] - active.position[1], player.position[2] - active.position[2]);

    // A call picked up on a hyperdrive leg opens before the ship has dropped
    // out: the pilot hears the transmission on the emergency band and decides
    // whether to leave the leg now. The scenario card still comes on arrival.
    if (active.progress?.pickup) {
        // The call itself: a genuine crew names its trouble, a trap borrows one
        // of the shared maydays. Either way the caller and the bearing are all
        // the pilot has until the ship drops out.
        const source = distressPickupLine(active);
        const km = Math.round(distance).toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US');
        node.text = [
            `${call(active)}: „${source}“\n\nDie Quelle liegt abseits deiner Flugbahn.`,
            `${call(active)}: “${source}”\n\nThe source sits off your flight path.`,
        ];
        node.choices = [
            choice(['Signal verfolgen.','Follow the signal.'], 'follow'),
            choice(['Weiterfliegen.','Keep flying.'], 'pass'),
        ];
        // No situation row and no portrait on an intercepted call: either one
        // would tell the pilot what is waiting at the source — and a trap caller
        // would look exactly like a wounded freighter on the radio.
        node.mission = {
            kicker: ['FUNK · NOTRUF AUFGEFANGEN', 'COMMS · DISTRESS CALL INTERCEPTED'],
            title: active.caller,
            rows: [{label: ['PEILUNG', 'BEARING'], value: `${km} km`}],
        };
        return localize(script);
    }

    if (blocked) {
        node.text = ['Ich kann dich kaum hören.', 'I can barely hear you.'];
        node.mission = {kicker:['NOTRUF','DISTRESS'], title:call(active), rows:[{label:['FUNK','RADIO'], value:blocked}]};
        // Closing the panel keeps the signal alive; only an explicit decline
        // abandons the rescue.
        node.choices = [choice(['Ich komme näher und melde mich wieder.', 'I’ll get closer and call back.'], 'close')];
        return localize(script);
    }

    switch (active.variant) {
        case 'skirmish':
        case 'handoff':
        case 'recorder':
        case 'sighting': {
            node.text = scene;
            const leave = choice(['Ich halte mich raus.', 'I’ll stay out of it.'], 'decline');
            if (active.phase === 'involved') {
                node.choices = [choice(['Ich bleibe dran.', 'I’m on it.'], 'close'), choice(['Ich drehe ab.', 'I’m breaking off.'], 'withdraw')];
            } else if (active.variant === 'skirmish') {
                node.choices = [choice(['Concord helfen.', 'Back Concord.'], 'concord'),
                    choice(['Den Talons helfen.', 'Back the Talons.'], 'pirates'), leave];
            } else if (active.variant === 'handoff') {
                const offer = routeTerms(active, save);
                const terms = offer && LOCATIONS[offer.destination];
                const ready = terms && cargoFree(player) >= offer.quantity && player.credits >= offer.deposit && save.activeMissions.length < 6;
                if (terms) node.text += '\n\n' + t('{port} · {units} t · {pay} cr · bond {bond} cr', {
                    port: terms.name, units: offer.quantity, pay: offer.reward, bond: offer.deposit,
                });
                node.choices = [ready ? choice(['Ich schmuggle die Kisten für euch am Zoll vorbei.', 'I’ll smuggle the crates through customs for you.'], 'take-cargo')
                    : choice(['Ich kann die Fracht noch nicht übernehmen. Ich melde mich wieder.', 'I can’t take the cargo yet. I’ll call back.'], 'close'), leave];
            } else if (active.variant === 'recorder') {
                node.choices = [choice(['Ich suche am Wrack nach dem Flugschreiber.', 'I’ll search the wreck for the flight recorder.'], 'inspect'), leave];
            } else {
                const warrant = routeTerms(active, save);
                if (warrant) node.text += '\n\n' + warrant.targetName + ' · ' + warrantFormation(warrant) + ' · ' + warrant.reward + ' cr';
                node.choices = [choice(['Ich übernehme das Kopfgeld und verfolge das Schiff.', 'I’ll take the warrant and go after them.'], 'chase'), leave];
            }
            break;
        }
        case 'convoy': {
            if (active.phase === 'involved') {
                const total = data.victims ?? 0;
                const safe = (active.actors ?? []).filter(actor => actor.role !== 'pirate' && !actor.destroyed && actor.hull > 0).length;
                // A roster that has not been snapshotted yet knows nobody alive;
                // "0 of 2 left" would be a lie spoken by a survivor.
                const headcount = safe > 0 && total > 0 ? (safe === total ? ` Wir sind noch ${safe}.` : ` Wir sind nur noch ${safe} von ${total}.`) : '';
                node.text = [`${call(active)}: „Sie lassen nicht locker. Wir halten die Köpfe unten, aber ewig geht das nicht.${headcount}“`,
                    `${call(active)}: “They are not letting up. We keep our heads down, but this cannot last.${headcount ? (safe === total ? ` We are still ${safe}.` : ` We are down to ${safe} of ${total}.`) : ''}”`];
                node.choices = [
                    choice(['Ich halte euch die Piraten weiter vom Leib.', 'I’ll keep the pirates off you.'], 'close'),
                    choice(['Ich muss raus.','I have to break off.'], 'withdraw'),
                ];
            } else {
                node.text = scene;
                node.choices = [
                    choice(distressChoiceLabel(active, 'help', ['Ich gehe rein.','I am going in.']), 'help'),
                    choice(distressChoiceLabel(active, 'decline', ['Nicht meine Schlacht.','Not my fight.']), 'decline'),
                ];
            }
            break;
        }
        case 'wreck': {
            const wreck = save.world.combatWrecks?.[`wreck-distress-${active.id}`];
            const remaining = wreck ? wreck.contents.reduce((sum, entry) => sum + (entry.quantity ?? 1), 0) : 0;
            const pods = Math.max(0, (active.survivors?.total ?? 0) - (active.survivors?.rescued ?? 0));
            if (active.phase === 'involved') {
                const cargoLine = remaining === 1 ? 'Im Frachtraum liegt noch eine Einheit.' : remaining > 1 ? `Im Frachtraum liegen noch ${remaining} Einheiten.` : 'Der Frachtraum ist leer.';
                const podLine = pods > 0 ? 'Neben dem Rumpf treibt eine Kapsel.' : 'Die Kapsel ist geborgen.';
                node.text = [`${cargoLine} ${podLine}`,
                    `${remaining === 1 ? 'There is still one unit in the hold.' : remaining > 1 ? `There are still ${remaining} units in the hold.` : 'The hold is empty.'} ${pods > 0 ? 'One pod is still drifting beside the hull.' : 'The pod is recovered.'}`];
                node.choices = [choice(['Ich suche das Wrack weiter ab.', 'I’ll keep searching the wreck.'], 'close'), choice(['Ich breche die Suche ab.', 'I’m calling off the search.'], 'withdraw')];
            } else {
                node.text = scene;
                node.choices = [
                    choice(distressChoiceLabel(active, 'accept', ['Ich sehe mir das Wrack an.','I will take a look at the wreck.']), 'accept'),
                    choice(distressChoiceLabel(active, 'decline', ['Nicht mein Wrack.','Not my wreck.']), 'decline'),
                ];
            }
            break;
        }
        case 'trap': {
            if (active.progress?.exposed) {
                const clue = situationOf(active) === 'prize-crew'
                    ? ['Die Bright Mercy bereitet den Sprung vor.', 'The Bright Mercy is preparing to jump.']
                    : data.clue;
                node.text = [`${clue[0]}\n\n${call(active)}: „Überraschung. Hände weg von den Waffen.“`,
                    `${clue[1]}\n\n${call(active)}: “Surprise. Hands off your guns.”`];
                node.choices = [
                    choice(['Ich greife die Piraten an.', 'I’ll take on the pirates.'], 'fight'),
                    choice(['Ich drehe ab und fliehe.', 'I’m breaking off and getting out of here.'], 'withdraw'),
                ];
            } else {
                node.text = scene;
                node.choices = [
                    choice(distressChoiceLabel(active, 'scan', ['Sensorcheck.','Run a sensor check.']), 'scan'),
                    choice(distressChoiceLabel(active, 'expose', ['Ich komme näher.','I am coming closer.']), 'expose'),
                    choice(distressChoiceLabel(active, 'decline', ['Nicht heute.','Not today.']), 'decline'),
                ];
            }
            break;
        }
        case 'power': {
            if (active.phase === 'involved' && active.force) {
                node.text = opener;
                node.choices = [choice(['Ich bleibe hier.', 'I’ll stay close.'], 'close'), choice(['Ich muss los.', 'I have to go.'], 'withdraw')];
                break;
            }
            const enough = charge >= data.energy;
            const tokens = {energy: data.energy, payment: data.payment.toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US')};
            // The terms already show the charge needed on first contact.
            node.text = enough && active.phase === 'discovered' ? opener : enough
                ? [`${opener}\n\nMit ${data.energy} aus deinem Kondensator kommen wir wieder in Gang.`,
                    `${opener}\n\n${data.energy} from your capacitor gets us going.`]
                : [`${opener}\n\nDas reicht nicht, um den Reaktor zu starten.`,
                    `${opener}\n\nThat's not enough to restart us.`];
            const decline = choice(distressChoiceLabel(active, 'decline', ['Ich brauche den Strom selbst.', 'I need the power myself.']), 'decline');
            const tooFast = Math.hypot(...(player.velocity ?? [])) > DISTRESS_TRANSFER_SPEED;
            if (!enough || distance > DISTRESS_TRANSFER_RANGE || tooFast) {
                // A transfer cannot start while the ship is too fast or too far
                // out. Closing this call must leave the pilot free to come back.
                const retry = !enough ? ['Ich lade den Kondensator auf und melde mich wieder.', 'I’ll recharge my capacitor and call back.']
                    : [`Ich komme bis auf ${DISTRESS_TRANSFER_RANGE} km ran und bremse auf ${displaySpeed(DISTRESS_TRANSFER_SPEED)} km/s.`,
                        `I’ll get within ${DISTRESS_TRANSFER_RANGE} km and slow to ${displaySpeed(DISTRESS_TRANSFER_SPEED)} km/s.`];
                node.choices = [choice(retry, 'close'),decline];
            } else node.choices = [
                choice(distressChoiceLabel(active, 'give', ['Ich gebe euch {energy} Energie für {payment} cr.', 'I’ll transfer {energy} energy for {payment} cr.'], tokens), 'transfer'),
                choice(distressChoiceLabel(active, 'donate', ['Ich gebe euch die Energie umsonst.', 'I’ll send the power for free.']), 'donate'),
                decline,
            ];
            break;
        }
        case 'disabled': {
            const hasParts = (cargo.machinery ?? 0) >= data.parts;
            const request = hasParts
                ? ['Du hast die Teile? Dann kommen wir hier weg.', "You've got the parts? Then we're running again."]
                : data.parts === 1
                    ? ['Eine Einheit Ersatzteile, dann läuft alles wieder.', "One unit of parts and we're running again."]
                    : [`Noch ${data.parts === 2 ? 'zwei' : data.parts} Einheiten Ersatzteile, dann läuft alles wieder.`, `${data.parts} units of parts and we're running again.`];
            // Only a follow-up needs a reminder. The original signal
            // already asks for the precise number of spares.
            node.text = active.phase === 'discovered' && !active.progress?.pickupFollowed
                ? opener : `${opener}\n\n${distressText(request)}`;
            const crew = choice(distressChoiceLabel(active, 'crew', ['Ich helfe bei der Reparatur.', 'I’ll help with repairs.']), 'crew');
            const drone = hasRepairDrone(save) && choice([`Ich schicke meine Reparaturdrohne und bleibe im Umkreis von ${REPAIR_DRONE_RANGE} km.`,
                `I’ll send my repair drone and stay within ${REPAIR_DRONE_RANGE} km.`], 'drone');
            const parts = hasParts && choice(distressChoiceLabel(active, 'parts',
                ['Ich gebe euch {parts} t Maschinen.', 'I’ll give you {parts} t of machinery.'], {parts: data.parts}), 'parts');
            const leave = choice(distressChoiceLabel(active, 'decline', ['Ich kann nicht bleiben.', 'I cannot stay.']), 'decline');
            if (active.phase === 'involved') {
                node.choices = [
                    choice(['Ich mache mit der Reparatur weiter.', 'I’ll keep working on the repairs.'], 'close'),
                    choice(['Ich muss die Reparatur abbrechen.', 'I have to call off the repairs.'], 'withdraw'),
                ];
            } else if (drone && parts) {
                node.choices = [parts, {label:['Geht es auch ohne Ersatzteile?', 'Can we fix it without spare parts?'], next:'repair'}, leave];
                script.nodes.repair = {
                    silent:true, text:[`Bleib für die Reparatur höchstens ${DISTRESS_REPAIR_RANGE} km vom Schiff entfernt. Deine Drohne muss näher heran.`,
                        `For a manual repair, stay within ${DISTRESS_REPAIR_RANGE} km of the ship. Your drone needs to get closer.`],
                    choices:[crew,drone,leave],
                };
            } else node.choices = [parts || drone, crew, leave].filter(Boolean);
            break;
        }
        case 'debris': {
            const p = active.progress ?? {};
            const left = p.burstAt ? Math.max(0, p.burstAt - (Number(save.world.time) || 0)) : DISTRESS_ESCORT_BURST;
            if (active.phase === 'involved') {
                const hull = Math.round(Math.max(0, Math.min(1, Number(p.escortHull) || 0)) * 100);
                node.text = [p.joinedAt
                        ? `${call(active)}: „Wir sind direkt hinter dir.“`
                        : `${call(active)}: „Wir halten die Position. Kannst du längsseits kommen?“`,
                    p.joinedAt
                        ? `${call(active)}: “We're right behind you.”`
                        : `${call(active)}: “We're holding here. Can you come alongside?”`];
                node.mission = {
                    kicker: ['MISSION LÄUFT', 'MISSION RUNNING'],
                    title: ['Geleit durch das Trümmerfeld', 'Escort through the debris'],
                    rows: [
                        {label: ['AUFGABE', 'OBJECTIVE'], value: p.joinedAt
                            ? ['Flieg die Bojen der Reihe nach ab.', 'Follow the beacons in order.']
                            : [`Flieg bis auf ${DISTRESS_ESCORT_JOIN_RANGE} km an das Schiff heran.`, `Get within ${DISTRESS_ESCORT_JOIN_RANGE} km of the ship.`]},
                        {label: ['STURM', 'STORM'], value: p.joinedAt ? [clock(left), clock(left)] : [`${clock(left)} ab dem Treffen`, `${clock(left)} once you meet`]},
                        {label: ['HÜLLE', 'HULL'], value: [`${hull}%`, `${hull}%`]},
                    ],
                };
                node.choices = [
                    choice(['Weiterfliegen.','Keep flying.'], 'close', {primary: true}),
                    choice(['Ich breche ab.','I am breaking off.'], 'withdraw'),
                ];
            } else {
                const payment = data.payment.toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US');
                const clean = Math.round(data.payment * DISTRESS_ESCORT_CLEAN_BONUS).toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US');
                node.text = scene;
                node.mission = {
                    kicker: ['MISSION · GELEITSCHUTZ', 'MISSION · ESCORT'],
                    title: ['Geleit durch das Trümmerfeld', 'Escort through the debris'],
                    rows: [
                        {label: ['AUFGABE', 'OBJECTIVE'], value: [`Bis auf ${DISTRESS_ESCORT_JOIN_RANGE} km heranfliegen. Dann den Bojen folgen.`, `Get within ${DISTRESS_ESCORT_JOIN_RANGE} km, then follow the beacons out.`]},
                        {label: ['FENSTER', 'WINDOW'], value: [`Ab dem Treffen bleiben ${clock(DISTRESS_ESCORT_BURST)} bis zum Sturm.`, `Once you meet, you have ${clock(DISTRESS_ESCORT_BURST)} before the storm.`]},
                        {label: ['RISIKO', 'RISK'], value: ['Trümmer abseits der Spur', 'Debris outside the trail']},
                        {label: ['BEZAHLUNG', 'PAYMENT'], value: [`Bis zu ${payment} cr je nach Zustand der Hülle. Bleib für ${clean} cr extra auf Kurs.`, `Up to ${payment} cr depending on hull damage. Earn ${clean} cr extra for staying on course.`]},
                    ],
                };
                node.choices = [
                    choice(distressChoiceLabel(active, 'accept', ['Ich lotse euch durchs Feld.', 'I’ll guide you through the debris.']), 'escape', {primary: true}),
                    choice(distressChoiceLabel(active, 'decline', ['ABLEHNEN · nicht mein Fall', 'DECLINE · not my problem']), 'decline'),
                ];
            }
            break;
        }
        case 'jettison': {
            const {remaining, complete: holds} = recovery;
            const free = Math.max(0, Math.floor(cargoFree(save.player)));
            if (active.phase === 'involved') {
                node.text = [`${call(active)}: „${remaining > 0 ? 'Die Container treiben noch da draußen.' : holds ? 'Du hast alles beisammen. Bringst du es zurück?' : 'Da fehlt noch ein Teil. Wir warten.'}“`,
                    `${call(active)}: “${remaining > 0 ? 'The containers are still out there.' : holds ? 'You have all of it. Are you bringing it back?' : 'Some of it is still missing. We are waiting.'}”`];
                const ready = remaining === 0 && !active.progress.keep;
                const canReturn = ready && holds && distance <= DISTRESS_TRANSFER_RANGE && (!active.force || active.progress.returnClear);
                const pay = data.returnPayment.toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US');
                const resume = remaining ? ['Ich suche weiter nach den Containern.', 'I’ll keep looking for the containers.']
                    : holds && !active.progress.keep ? [`Ich komme bis auf ${DISTRESS_TRANSFER_RANGE} km ran und funke euch an.`,
                        `I’ll come within ${DISTRESS_TRANSFER_RANGE} km and hail you.`]
                    : ['Ich melde mich später wieder.', 'I’ll call back later.'];
                node.choices = [
                    canReturn ? choice([`Ich gebe euch die Fracht für ${pay} cr zurück.`, `I’ll return your cargo for ${pay} cr.`], 'handover')
                        : choice(resume, 'close'),
                    ready && choice(distressChoiceLabel(active, 'keep', ['Ich behalte die Ladung.', 'I’m keeping the cargo.']), 'keep'),
                    choice(['Ich breche die Bergung ab.', 'I’m calling off the recovery.'], 'withdraw'),
                ].filter(Boolean);
            } else {
                const room = free >= 1 ? '' : ['\n\nDein Frachtraum ist voll.', '\n\nYour hold is full.'];
                node.text = `${scene}${distressText(room)}`;
                node.choices = [
                    ...(free >= 1 ? [choice(distressChoiceLabel(active, 'recover', ['Ich bringe sie zurück.','I will bring them back.']), 'recover'),
                        choice(distressChoiceLabel(active, 'keep', ['Ich behalte sie.','I am keeping them.']), 'keep')] : [choice(['Ich schaffe erst Platz.','I will make room first.'], 'close')]),
                    choice(distressChoiceLabel(active, 'decline', ['Nicht mein Problem.','Not my problem.']), 'decline'),
                ];
            }
            break;
        }
        case 'dispute': {
            const rival = data.actors.find(actor => actor.key === data.rival);
            const rivalName = rival?.name ?? 'the other crew';
            const claimantName = data.actors.find(actor => actor.key !== data.rival)?.name ?? active.caller;
            const split = choice(distressChoiceLabel(active, 'negotiate', ['Teilt euch das Wrack.', 'Split the salvage.']), 'negotiate');
            const leave = choice(distressChoiceLabel(active, 'decline', ['Klärt das selbst.', 'Settle it yourselves.']), 'decline');
            const decisions = [
                choice([`${claimantName}, ich vertreibe ${rivalName}.`, `${claimantName}, I’ll run ${rivalName} off.`], 'side-a'),
                choice([`${rivalName}, ich vertreibe ${claimantName}.`, `${rivalName}, I’ll run ${claimantName} off.`], 'side-b'),
                split,
            ];
            if (active.phase === 'involved') {
                const backed = active.progress?.side === 'side-b' ? rivalName : active.caller;
                const enemy = active.progress?.side === 'side-b' ? active.caller : rivalName;
                node.text = [`${backed}: „Wir bleiben unten. ${enemy} kommt auf dich zu — Waffen bereit.“`,
                    `${backed}: “We are staying down. ${enemy} is coming for you — guns up.”`];
                node.choices = [
                    choice(['Ich halte sie weiter auf. Bleibt hinter mir.', 'I’ll keep fighting. Stay behind me.'], 'close'),
                    choice(['Ich ziehe mich zurück.','I am pulling out.'], 'withdraw'),
                ];
            } else {
                node.text = scene;
                node.choices = [
                    {label: ['Warum glaubt ihr beide, dass euch das Wrack gehört?', 'Tell me why you each think the wreck is yours.'], next: 'accounts'},
                    split,leave,
                ];
                script.nodes.accounts = {
                    text: [`${claimantName}: „Unsere Bake steht seit dem Sturm hier. Der Greifer hängt noch im Rumpf — willst du da wirklich ran?“\n${rivalName}: „Eine Bake ist keine Lizenz. Wir haben die Bergung heute Morgen gemeldet, mit zwei Leuten im Feld.“`,
                        `${claimantName}: “Our beacon has been here since the storm. Our grapple is still in the hull — do you really want to touch that?”\n${rivalName}: “A beacon is not a licence. We filed the salvage this morning, with two people in the field.”`],
                    choices: decisions,
                };
            }
            break;
        }
        default:
            node.text = ['Der Notruf ist verstummt.', 'The distress call has gone quiet.'];
            node.choices = [choice(['Verstanden.','Understood.'], 'close')];
    }
    if (active.progress?.betrayed) {
        // The forfeit has to come out of the crew's mouth; a card that reads
        // "payment withdrawn" is a receipt, not a transmission.
        node.text = [`${call(active)}: „Wir haben alles mitgehört. Kein Geld — und ruf nicht wieder an.“`,
            `${call(active)}: “We heard all of it. No money — and do not call again.”`];
        node.choices = [choice(['Verstanden.','Understood.'], 'close')];
    }
    // Every call opens with the same scenario card: who is transmitting and
    // what the situation looks like before the pilot commits. The variant
    // title stays out of it — a false distress call must not label itself. The
    // escort supplies its own contract card, so it keeps that instead.
    if (!blocked && active.phase !== 'involved' && !node.mission) {
        // Authored vessel names read mid-sentence ("freighter wreck Cold
        // Harbor"); as a card title the first letter is capitalised.
        const vessel = data.vessel ? distressText(data.vessel) : active.caller;
        node.mission = {
            kicker: ['NOTRUF · KONTAKT', 'DISTRESS · CONTACT'],
            title: vessel ? vessel[0].toUpperCase() + vessel.slice(1) : vessel,
            rows: [{label: ['LAGE', 'SITUATION'], value: active.variant === 'trap' && active.progress?.exposed
                ? ['Das war ein Hinterhalt. Die Piraten haben ihre Tarnung aufgegeben.', 'It was an ambush. The pirates have dropped their disguise.']
                : data.context ?? active.variant}],
        };
    }
    // Offers quote the live terms. Radio recordings should never quote a
    // different amount if the board's rates change again.
    if (!active.progress?.betrayed && active.phase !== 'involved' && node.mission &&
        ['power','disabled','jettison'].includes(active.variant)) {
        const fee = data.returnPayment ?? data.payment;
        const amount = fee.toLocaleString(getLanguage() === 'de' ? 'de-DE' : 'en-US');
        // The hail already describes the incident. Leave the two narrow rows
        // for the price and the action the pilot needs to take.
        node.mission.rows = [{label:['ANGEBOT', 'OFFER'], value: `${amount} cr`}];
        if (active.variant === 'power') {
            const level = charge < data.energy ? `${charge}/${data.energy}` : data.energy;
            node.mission.rows.push({label:['STARTHILFE','JUMP-START'], value:[
                `${level} Energie · höchstens ${DISTRESS_TRANSFER_RANGE} km Abstand und ${displaySpeed(DISTRESS_TRANSFER_SPEED)} km/s`,
                `${level} power · stay within ${DISTRESS_TRANSFER_RANGE} km at ${displaySpeed(DISTRESS_TRANSFER_SPEED)} km/s or less`]});
        } else if (active.variant === 'disabled') {
            const enough = (cargo.machinery ?? 0) >= data.parts;
            node.mission.rows.push({label:['REPARATUR','REPAIR'], value:enough ? [
                `${data.parts} t Maschinen abgeben oder selbst im Umkreis von ${DISTRESS_REPAIR_RANGE} km helfen.`,
                `Give them ${data.parts} t of machinery or stay within ${DISTRESS_REPAIR_RANGE} km to help with repairs.`] : [
                `Dir fehlen Ersatzteile. Bleib für die Reparatur von Hand im Umkreis von ${DISTRESS_REPAIR_RANGE} km.`,
                `You’re short on parts. Stay within ${DISTRESS_REPAIR_RANGE} km to help with repairs by hand.`]});
        } else {
            node.mission.rows.push({label:['RÜCKGABE','RETURN'], value:[
                `Fracht einsammeln, dann ${call(active)} aus höchstens ${DISTRESS_TRANSFER_RANGE} km Entfernung anfunken.`,
                `Collect the cargo and hail ${call(active)} from within ${DISTRESS_TRANSFER_RANGE} km.`]});
        }
    }
    if (!active.progress?.betrayed) situationCard(active, save, node, {nodes: script.nodes, transferRange: DISTRESS_TRANSFER_RANGE,
        recovery});
    return localize(script);
}

function localize(script) {
    for (const node of Object.values(script.nodes)) {
        node.text = distressText(node.text);
        for (const entry of node.choices ?? []) entry.label = distressText(entry.label);
        if (node.mission) {
            node.mission.kicker = distressText(node.mission.kicker);
            node.mission.title = distressText(node.mission.title);
            for (const row of node.mission.rows) {
                row.label = distressText(row.label);
                row.value = distressText(row.value);
            }
        }
    }
    return script;
}
