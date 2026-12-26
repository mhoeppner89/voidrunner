import { equipmentRecord, registerEquipmentDefinition } from '../equipmentCatalog.js';
import { stockMultiplayerFit } from './matchShop.js';

export const isQuickMode = mode => mode === 'quick-dm' || mode === 'quick-tdm';
export const isFreeForAll = mode => mode === 'ffa' || mode === 'quick-dm';
export const QUICK_KILL_POINTS = 100;
export const QUICK_RESPAWN_SECONDS = 3;

// Mercury can keep its nose on target for longer. Give its three emitters
// a lighter shot without changing the lasers sold in Classic or Career.
const pulse = equipmentRecord('pvp-pulse-cannon-t2');
const lightPulse = 'pvp-light-pulse-t2';
registerEquipmentDefinition(lightPulse, Object.freeze({
    ...pulse, id: lightPulse, name: 'Light Pulse Laser · II',
    modifiers: { ...pulse.modifiers, damage: pulse.modifiers.damage * .8 },
}));

// Put the versatile ship first. Every kit uses the same Tier II seekers and
// fire control, with one trigger for all its guns.
export const MATCH_ROLES = Object.freeze({
    interceptor: { name: 'Interceptor', shipId: 'talon', bot: 'wisp', gun: lightPulse,
        utility: ['fire-control', 'capacitor-bank'], hint: 'Fast passes', weapon: 'Light pulse' },
    brawler: { name: 'Brawler', shipId: 'demon', bot: 'brick', gun: 'pvp-ripper-t2',
        utility: ['fire-control', 'shield-mk2'], hint: 'Get in close', weapon: 'Ripper' },
    marksman: { name: 'Marksman', shipId: 'legionary', bot: 'latch', gun: 'pvp-gauss-cannon-t2', gunCount: 3,
        utility: ['fire-control', 'armor-mk2', 'capacitor-bank'], hint: 'Keep your distance', weapon: 'Magrail' },
});

export function defaultRole(characterId) {
    return Object.keys(MATCH_ROLES).find(id => MATCH_ROLES[id].bot === characterId) ?? 'interceptor';
}

export function roleFit(roleId) {
    const role = MATCH_ROLES[roleId];
    const outfit = stockMultiplayerFit(role.shipId);
    const loadout = outfit.loadouts[role.shipId];
    const count = role.gunCount ?? loadout.guns.length;
    loadout.guns.fill(role.gun, 0, count).fill(null, count);
    loadout.utility = role.utility.map(item => 'pvp-' + item + '-t2');
    loadout.fireGroups.activeGroup = 'ALL';
    return outfit;
}
