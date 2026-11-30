import { LOCATIONS } from './data.js';
import { JUMP_ROUTES } from './galaxy.js';
import { tutorialGateOpen } from './tutorialCampaign.js';
import { t } from './i18n.js';

export const SIGNAL_RANGE = 3000;
export const passages = JUMP_ROUTES.filter(route => route.kind === 'ungated');
const sites = Object.values(LOCATIONS).filter(site => site.scanRouteId);
function indexSites(key) {
    const index = new Map();
    for (const site of sites) {
        if (!index.has(site[key])) index.set(site[key], []);
        index.get(site[key]).push(site);
    }
    return index;
}
export const sitesByRoute = indexSites('scanRouteId');
export const sitesBySystem = indexSites('systemId');
export const passageOpen = (save, id) => !save.arena && (id !== 'helios-verge--keelward' || tutorialGateOpen(save));
export const unresolvedSignal = (save, site) => site.scanRouteId && passageOpen(save, site.scanRouteId)
    && !save.world.discoveredRouteIds?.includes(site.scanRouteId) && !save.world.scannedNodes?.includes(site.id);

// A relay scans at its hull and Mourning Line at the edge of its wreck field.
export function signalScanDistance(site, position) {
    return Math.max(0, Math.hypot(position[0] - site.position[0], position[1] - site.position[1],
        position[2] - site.position[2]) - site.radius);
}

export function signalDetails(save, site) {
    if (!site?.scanRouteId || !passageOpen(save, site.scanRouteId)) return;
    if (unresolvedSignal(save, site)) {
        const teaser = site.kind === 'graveyard' ? 'A transmitter is calling from the wreckage.'
            : site.id.includes('relay') ? 'An old relay is still answering calls.'
            : site.id.includes('recorder') ? 'A recorder is broadcasting its recovery tone.'
            : 'A faint pulse repeats at regular intervals.';
        return {state:'unknown', mark:'?', name:t('Unidentified signal'), detail:t(teaser)};
    }
    const fixes = sitesByRoute.get(site.scanRouteId);
    const charted = save.world.discoveredRouteIds?.includes(site.scanRouteId);
    const progress = charted ? t('Passage charted') : t('Fix {done}/{total}', {
        done:fixes.filter(fix => save.world.scannedNodes.includes(fix.id)).length, total:fixes.length});
    return {state:charted ? 'charted' : 'fixed', mark:charted ? '✓' : '◇', name:site.name,
        progress, detail:t(site.description)};
}

const rumourLines = {
    "helios-verge--keelward": [
        "My sister towed scrap out of Mourning Line. Swore she heard a Keelward tug on the short band.",
        "Listen at the edge of Mourning Line sometime. Those dead ships still get an answer from somewhere."
    ],
    "siltbank--kestrel-gap": [
        "Both relays in the Kestrel cleft still answer roll call. My gran used to run evacuees through there.",
        "The shelter lost its charts in the evacuation. The old distress sets along the cleft are still bolted down, though."
    ],
    "dovetail--argent": [
        "A tug rolled a foundry tender over in Demolition Pocket. Its recorder light was still on.",
        "The foundry crews got to Argent before the pay boat did. Ask what they left in Demolition Pocket."
    ],
    "keelworks--acheron": [
        "That transfer boat at Tenon Reserve made the Acheron run. Nobody ever stripped its flight recorder.",
        "Look under the open cowling at Tenon. The ferry pilot kept a record of every crossing."
    ],
    "harrowbank--morrow": [
        "They swept Dead Straight after the trials. Funny how nobody went past the last gate to look for the pod.",
        "I worked the far gate at Dead Straight. That last test boat came back from the Morrow side a pod short."
    ],
    "sidereal--longwatch": [
        "My watch lost a minute at Vernier Range. The two buoys kept perfect time with each other.",
        "The clock that slipped its mooring at Vernier used to set the Longwatch ferries straight."
    ],
    "triskel--torchline": [
        "A sampler broke loose in the Petrel Plumes. Last time it drifted off, a Torchline tanker brought it home.",
        "Listen outside the ice at Petrel. That ticking is a buoy calling for the crew that dropped it."
    ],
    "ember-drift--hushstep": [
        "We lost the repair crew behind Anchor. By supper they were buying rounds in Ember Drift.",
        "Deadwater crews never lit their way home. They left a marker where Anchor blocks the light."
    ],
    "ironlock--watchfire": [
        "The relief shuttle came through Truce Gap flying light. Its distress pod is still out past neutral space.",
        "A Watchfire pilot got medicine through Truce Gap in one shift. Her spare log went out with the pod."
    ]
};

const touches = (route, system) => route.fromSystemId === system || route.toSystemId === system;
export function passageRumour(save, port, person) {
    if (!person?.dockRegular || person.story) return;
    const personId = person.id;
    const system = LOCATIONS[port]?.systemId;
    const nearby = passages.filter(route => passageOpen(save, route.id) && !save.world.discoveredRouteIds?.includes(route.id)
        && (touches(route, system) || JUMP_ROUTES.some(gate => gate.kind !== 'ungated' && touches(gate, system)
            && touches(route, gate.fromSystemId === system ? gate.toSystemId : gate.fromSystemId))));
    if (!nearby.length) return;
    const visits = save.world.npcMemory?.[personId]?.topics?.rumour ?? 0;
    const offset = [...personId].reduce((sum, char) => sum + char.charCodeAt(0), 0) + visits;
    const route = nearby[offset % nearby.length];
    return t(rumourLines[route.id][Math.floor(offset / nearby.length) % 2]);
}
