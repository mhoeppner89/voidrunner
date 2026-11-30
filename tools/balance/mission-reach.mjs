// node --import ./tests/helpers/offline-imports.mjs tools/balance/mission-reach.mjs
import {mkdir, writeFile} from 'node:fs/promises';
import {createNewSave} from '../../src/game/save.js';
import {createOutfittingState} from '../../src/game/outfitting.js';
import {LOCATIONS, MISSION_LOCATION_IDS, SHIPS} from '../../src/game/data.js';
import {SYNDICATE_DEN_FAVOR} from '../../src/game/economy.js';
import {SYSTEMS, systemHops} from '../../src/game/galaxy.js';
import {contractDangerCeiling, contractRegionDanger, generateMissionOffers} from '../../src/game/missions.js';

const seeds = [11, 29, 47];
const cycles = 20;
const results = [];
function median(values) {
    values.sort((a, b) => a - b);
    return (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
}
for (const hull of ['wayfarer', 'talon', 'lancer']) {
    const sectors = new Map();
    for (const seed of seeds) {
        const save = createNewSave(seed);
        save.world.underworld = {helix: SYNDICATE_DEN_FAVOR};
        if (hull !== 'wayfarer') {
            save.player.shipId = hull;
            save.player.ownedShips = [hull];
            save.player.outfitting = createOutfittingState([hull]);
        }
        const ceiling = contractDangerCeiling(save.player);
        for (const port of MISSION_LOCATION_IDS) {
            const home = SYSTEMS[LOCATIONS[port].systemId];
            if (!sectors.has(home.sectorId))
                sectors.set(home.sectorId, {system:0, sector:0, galaxy:0, above:0, rewards:[], hops:[]});
            const totals = sectors.get(home.sectorId);
            for (let cycle = 0; cycle < cycles; cycle++) {
                for (const mission of generateMissionOffers(port, save, 7, cycle)) {
                    if (mission.authored || !['delivery','transport','smuggle','bounty'].includes(mission.kind)) continue;
                    const id = mission.targetZone ?? mission.destination;
                    const zone = LOCATIONS[id];
                    const target = SYSTEMS[zone.systemId];
                    const reach = target === home ? 'system' : target.sectorId === home.sectorId ? 'sector' : 'galaxy';
                    totals[reach]++;
                    const danger = mission.kind === 'bounty' ? zone.security.danger : contractRegionDanger(port, id);
                    if (danger > ceiling) totals.above++;
                    totals.hops.push(systemHops(home.id, target.id));
                    totals.rewards.push(mission.reward);
                }
            }
        }
    }
    for (const [sector, totals] of sectors) {
        const offers = totals.rewards.length;
        const percent = count => +(100 * count / offers).toFixed(2);
        results.push({ship: SHIPS[hull].name, sector, offers, systemPct:percent(totals.system),
            sectorPct:percent(totals.sector), otherPct:percent(totals.galaxy), medianJumps:median(totals.hops),
            overCeilingPct:percent(totals.above), medianCredits:median(totals.rewards)});
    }
}
const dir = 'output/mission-reach';
await mkdir(dir, {recursive:true});
await writeFile(dir + '/distribution.json', JSON.stringify({boardLocations:MISSION_LOCATION_IDS.length, missionPorts:MISSION_LOCATION_IDS.filter(id=>LOCATIONS[id].services?.missions).length, openDen:'helix',seeds,cycles,results}, null, 2) + '\n');
console.table(results);
