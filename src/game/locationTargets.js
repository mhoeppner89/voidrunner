import {DOCK_LOCATION_IDS, LOCATIONS, locationIdsForSystem} from './data.js';
import {unresolvedSignal} from './passageDiscovery.js';
import {storyDestination} from './storyCampaign.js';
import {isTutorialActive, tutorialStep} from './tutorialCampaign.js';

const ports = new Set(DOCK_LOCATION_IDS);
export const locationCharted = (site, save) => !!site && (!site.discoveryRouteId
    || !!save.world.discoveredRouteIds?.includes(site.discoveryRouteId));

// Geography, collision, scenery and traffic still use the full catalogue.
// A potential contract on a board does not put its site on the pilot's radar.
export function locationTargetable(site, save) {
    if (!locationCharted(site, save)) return false;
    const {id} = site, {world} = save;
    if (ports.has(id) || site.kind === 'jump-point' || id === 'shardbelt' || id === 'mourning-line') return true;
    if (unresolvedSignal(save, site)) return true;
    if (id === 'coppercut:crucible' && world.depletedWrecks?.['crucible-drive-spindle'] !== 0) return true;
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

export function targetIdsForSystem(systemId, save) {
    return locationIdsForSystem(systemId).filter(id => locationTargetable(LOCATIONS[id], save));
}
