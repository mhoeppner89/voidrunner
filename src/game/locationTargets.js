import {DOCK_LOCATION_IDS, LOCATIONS, locationIdsForSystem} from './data.js';
import {unresolvedSignal} from './passageDiscovery.js';
import {storyDestination} from './storyCampaign.js';
import {isTutorialActive, tutorialStep} from './tutorialCampaign.js';

const ports = new Set(DOCK_LOCATION_IDS);
// Permanent mining and recovery grounds remain charted when a particular
// job or historic wreck is exhausted. Most other belts are scenery.
const fields = new Set(['shardbelt','mourning-line','coppercut:crucible','keelworks:outer-ice-belt','kestrel-gap:kestrel-belt']);
export const expeditionSite = id => fields.has(id);
// Quarries also name an anchor in the chart. Only a planet or moon with
// separate surface ports is a shortcut to a landing pad.
export const isSurfaceHost = site => site?.kind === 'planet' && !site.dockRadius && !!site.surfaceLandingPortIds?.length;
export const locationCharted = (site, save) => !!site && (!site.discoveryRouteId
    || !!save.world.discoveredRouteIds?.includes(site.discoveryRouteId));

// Geography, collision, scenery and traffic still use the full catalogue.
// A potential contract on a board does not put its site on the pilot's radar.
export function locationTargetable(site, save) {
    if (!locationCharted(site, save)) return false;
    const {id} = site, {world} = save;
    if (ports.has(id) || isSurfaceHost(site) || site.kind === 'jump-point' || expeditionSite(id)) return true;
    if (unresolvedSignal(save, site)) return true;
    if ((id === 'wardline-minefield' || id === 'wardline:picket-recorder')
        && world.depletedWrecks?.['wardline:picket-recorder'] !== 0) return true;
    if (id === 'keelworks:battleship-berth' && (!world.drydockPalletsIssued ||
        Object.values(world.combatWrecks ?? {}).some(w => w.instanceId === id && w.contents?.length))) return true;
    if (storyDestination(save) === id || (isTutorialActive(save) && tutorialStep(save)?.destinationId === id)) return true;
    const call = world.distress?.active?.progress;
    if (call?.port === id || call?.origin === id) return true;
    // Keep both ends of a live lane selectable, even when the briefing
    // currently points to the other end. This includes four planetary fixes.
    for (const job of save.activeMissions ?? []) {
        // Chart contracts store the first fix even after it has been scanned.
        // unresolvedSignal above admits each remaining fix independently.
        if (job.kind === 'chart') continue;
        if (job.destination === id || job.targetZone === id || job.laneFrom === id || job.targetNodeId === id) return true;
    }
    return false;
}

// A globe is another way to pick a port. Never store its centre as the
// destination or give the same pad a second radar contact or cycle slot.
export function resolveLocationId(id, save) {
    const host = LOCATIONS[id];
    if (!isSurfaceHost(host)) return id;
    const pads = host.surfaceLandingPortIds;
    if (pads.length === 1) return pads[0];
    const planned = save.world.plannedDestinationId;
    if (pads.includes(planned)) return planned;
    const job = save.activeMissions?.find(m => pads.includes(m.destination));
    if (job) return job.destination;
    const [x,y,z] = save.player.position;
    const distance = key => {
        const [px,py,pz] = LOCATIONS[key].position;
        return (px-x)**2 + (py-y)**2 + (pz-z)**2;
    };
    return pads.reduce((a,b) => distance(a) <= distance(b) ? a : b);
}

export function targetIdsForSystem(systemId, save) {
    return locationIdsForSystem(systemId).filter(id => {
        const site = LOCATIONS[id];
        return !isSurfaceHost(site) && locationTargetable(site, save);
    });
}
