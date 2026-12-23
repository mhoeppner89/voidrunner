import {logFlight} from './pilotLog.js';
import {localNest} from './frontier.js';
import {SYSTEMS} from './galaxy.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {t} from './i18n.js';

const MAX_DEEDS = 8;
const SECTOR_DELAY = 120;
const LIFETIME = 1800;
const MAX_MENTIONS = 3;
const REPEAT_GAP = 300;

export const DEED_LINES = {
    family: {
        cleared: ["You took on that whole gang? I’m glad you made it home."],
        rival: ["So that pirate is finally dead. I kept expecting you to come home on a tow."],
        warrant: [
            "You actually got that one? I lost a bet on it.",
            "Half the bar was listening when you brought in that bounty.",
            "I heard who you went after. Next time, call me before you take on someone like that.",
        ],
        rescue: ["The crew you saved wanted me to buy you a drink. Sit down."],
        assist: ["A patrol pilot came by to thank you. You should’ve seen the state of that ship."],
        refused: ["You ran from a patrol? Tell me you had a good reason."],
        busted: ["I heard what they took out of your hold. How much did they fine you?"],
    },
    patron: {
        nest: ["Two freighters hit in one night. The Talons have a nest by one of the gates."],
        cleared: ["First time in weeks I’ve flown through here alone. I hear I owe you a drink."],
        rival: ["I hear you killed the pirate who kept coming after you. Think the others will let it go?"],
        warrant: ["Three hunters were after that bounty. You beat them all to it."],
        rescue: ["That crew you pulled out of trouble? They’re still arguing over who called for help."],
        assist: ["Heard you got a patrol out of a tight spot. Usually it’s the other way round."],
        refused: ["Two patrol pilots were in here arguing over why you wouldn’t stop."],
        busted: ["They caught you smuggling? I hope you got paid up front."],
    },
    traffic: {
        nest: ["Watch the gates, pilot. We’ve lost two freighters to the Talons."],
        cleared: ["Convoy’s through safely. Thanks for clearing the gate, pilot."],
        rival: ["Welcome back. Heard you finally shook that pirate for good."],
        warrant: [
            "Good hunting, pilot. Heard you collected quite a bounty.",
            "Welcome back, hunter. The freighter crews send their thanks.",
            "You beat our patrol to that bounty. Nice flying.",
        ],
        rescue: ["Welcome back. We heard that mayday too. Glad you were there."],
        assist: ["Good to hear you, pilot. Patrol says you saved their skins."],
        refused: ["Welcome back. If patrol calls again, answer this time."],
        busted: ["We heard about the seizure, pilot. Hope you’re flying clean today."],
    },
    pirate: {
        rival: ["You killed my wingmate. I owe you one.", "Oh hell. You’re the one who killed my friend."],
        warrant: ["You got lucky on that last hunt.", "You took one of ours. Try me."],
        rescue: ["You spoiled our last catch!"],
        assist: ["Where are your patrol friends now?"],
    },
    patrol: {
        assist: ["You saved one of ours. Go on through.", "Thanks for covering our patrol. You’re clear."],
        refused: ["No running this time. Slow down for inspection.", "You ran last time. Slow down and hold for inspection."],
        busted: ["Caught smuggling once already, eh? Slow down for inspection.", "Let’s see what you’re hauling this time. Slow down for inspection."],
    },
};

export function normalizeDeeds(raw, now) {
    if (!Array.isArray(raw)) return [];
    const deeds = [];
    for (const entry of raw.slice(-MAX_DEEDS)) {
        if (!entry || !Object.hasOwn(DEED_LINES.family, entry.kind) || !Object.hasOwn(SYSTEMS, entry.system)
            || !Number.isFinite(entry.at) || entry.at < 0 || entry.at > now || now - entry.at >= LIFETIME) continue;
        const {kind, system, at} = entry;
        const deed = {kind, system, sector: SYSTEMS[system].sectorId, at, heard: {}};
        if (kind === 'rival' || kind === 'warrant') {
            if (typeof entry.name !== 'string' || !entry.name.trim()) continue;
            deed.name = entry.name.slice(0, 100);
        }
        for (const channel of Object.keys(DEED_LINES)) {
            const time = entry.heard?.[channel];
            if (Number.isFinite(time) && time >= at && time <= now) deed.heard[channel] = time;
        }
        deeds.push(deed);
    }
    return deeds;
}

export function recordDeed(session, kind, name) {
    const {player, world} = session.save;
    if (session.arena || session.activeRace || player.raceReturn || player.dockedAt || isTutorialActive(session.save)) return;
    const system = player.systemId;
    const deeds = world.deeds ??= [];
    const deed = {kind, system, sector: SYSTEMS[system].sectorId, at: world.time, heard: {}};
    if (kind==='rescue') logFlight(session.save,'rescue',{name});
    else if (name) deed.name = name;
    deeds.push(deed);
    while (deeds.length > MAX_DEEDS || world.time - deeds[0].at >= LIFETIME) deeds.shift();
}

function known(save, deed) {
    const age = save.world.time - deed.at;
    const system = save.player.systemId;
    return age >= 0 && age < LIFETIME && (deed.system === system
        || age >= SECTOR_DELAY && deed.sector === SYSTEMS[system]?.sectorId);
}

// Only the most recent report affects the one seeded roll. Reports never
// stack, and a story going quiet does not erase the underlying patrol record.
export function patrolReport(save) {
    return save.world.deeds?.findLast(deed => Object.hasOwn(DEED_LINES.patrol, deed.kind) && known(save, deed));
}
export function routineInspectionChance(report) {
    return !report ? .22 : report.kind === 'assist' ? .15 : .30;
}

// Each group gets at most one telling, so even a new callsign or a reload
// cannot make the same speaker tell a story twice. Looking is side-effect free.
export function recentDeed(save, channel, report) {
    const deeds = save.world.deeds;
    const now = save.world.time;
    const radio = channel === 'traffic' || channel === 'pirate';
    if (radio && deeds?.some(d => now - Math.max(d.heard.traffic ?? -Infinity, d.heard.pirate ?? -Infinity) < 90)) return;
    // A warning stays local and leaves with the band. Unlike a completed
    // deed, it remains relevant even after half an hour.
    if (!report && DEED_LINES[channel].nest) {
        const nest = localNest(save.world, save.player.systemId);
        if (nest && nest.heard[channel] === undefined) return nest;
    }
    if (!deeds?.length) return;
    for (let i = deeds.length - 1; i >= 0; i--) {
        const d = deeds[i];
        if (report && report !== d || !DEED_LINES[channel][d.kind] || !known(save, d)
            || d.heard[channel] !== undefined || Object.keys(d.heard).length >= MAX_MENTIONS) continue;
        if (deeds.some(other => other.kind === d.kind && now - other.heard[channel] < REPEAT_GAP)) continue;
        return d;
    }
}

// Frequent hunters hear different reactions without spending a pilot RNG draw.
export function deedLineIndex(save, deed, pool) {
    return deed.kind === 'warrant' ? Math.floor(save.world.time / REPEAT_GAP) % pool.length : 0;
}

export function barStory(save, person, topic) {
    const family = person.id === 'mara-vek' || person.id === 'rin-vek';
    if (!(family ? topic === 'greeting' : topic === 'rumour' && person.dockRegular && !person.story)) return;
    const channel = family ? 'family' : 'patron';
    const deed = recentDeed(save, channel);
    if (!deed) return;
    const pool = DEED_LINES[channel][deed.kind];
    return {text: t(pool[deedLineIndex(save, deed, pool)], {name: deed.name}), deed, channel};
}
