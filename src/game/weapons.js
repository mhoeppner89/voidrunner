import {shipModel} from './shipInstances.js';
import {PDC_RECOVERY_SECONDS} from './pdcFireControl.js';
import {modifiedWeapon,equipmentBaseId} from './equipmentCatalog.js';
// Weapon registry — the shared source of truth for player and NPC weapons.
// Each entry describes one weapon's sim personality: projectile speed, fire
// cadence, damage profile, projectile lifetime, aim-assist generosity, ammo
// economy, and (for the magrail) over-penetration. The numbers ARE the
// playstyle: a roster where every gun is "fine everywhere" fails the bar (see
// docs/bar-everspace2-weapons.md — engagement envelope is the identity).
//
// kinds map onto renderer mesh branches (render.js syncProjectiles) and audio
// voices (audio.js play()). kind is immutable per projectile slot lifetime.
//
// The outfitting registry owns which item is installed in a hardpoint.  This
// module only owns the flight personality of that installed item.  Keeping the
// two tables separate means a duplicated gun mount can share one projectile
// definition without making the save format weapon-specific.
import { HULL_HARDPOINTS, OUTFIT_ITEMS, canonicalOutfitId } from './outfitting.js';
// A shared speed also means a shared lead solution. Values are km/s in the
// simulation; firing-platform velocity is inherited by every physical round.
export const WEAPON_DAMAGE_SCALE = 0.8;
export const PROJECTILE_SPEEDS=Object.freeze({normal:500,gauss:1200,plasma:300});
export const WEAPONS = {
    pulse:{id:'pulse',nameKey:'PULSE LASER',hudNameKey:'PULSE',kind:'laser',slot:1,
        speed:PROJECTILE_SPEEDS.normal,range:450,cooldown:.17,damageFlat:15,energyCost:3.2,assist:1,audioKey:'laser'},
    beam:{id:'beam',nameKey:'BEAM EMITTER',hudNameKey:'BEAM',kind:'beam',slot:7,
        speed:100000,range:350,cooldown:.4,damageFlat:13,energyCost:3.5,assist:.98,audioKey:'beam'},
    gauss:{id:'gauss',nameKey:'MAGRAIL',hudNameKey:'MAGRAIL',kind:'gauss',slot:2,
        speed:PROJECTILE_SPEEDS.gauss,range:600,cooldown:1.1,damageFlat:56,energyCost:14,shieldBypass:.15,assist:.5,audioKey:'gauss'},
    pdc:{id:'pdc',nameKey:'POINT-DEFENSE CLUSTER',hudNameKey:'PDC',kind:'pdc',slot:3,equipmentId:'pdc-cluster',
        speed:PROJECTILE_SPEEDS.normal,range:300,cooldown:.07,damageFlat:1.2,energyCost:.6,shieldMul:.15,assist:1,audioKey:'pdc',
        burstSize:10,shotInterval:.07,burstPause:1,interceptInterval:.6,interceptEnergy:4},
    ripper:{id:'ripper',nameKey:'RIPPER SCATTERGUN',hudNameKey:'RIPPER',kind:'ripper',slot:4,equipmentId:'ripper-scattergun',
        speed:PROJECTILE_SPEEDS.normal,range:350,cooldown:.72,damageFlat:7,energyCost:9,hullMul:1.35,pellets:7,spreadRad:.018,assist:1,audioKey:'ripper'},
    ion:{id:'ion',nameKey:'ION PROJECTOR',hudNameKey:'ION',kind:'ion',slot:5,equipmentId:'ion-lance',
        speed:PROJECTILE_SPEEDS.normal,range:400,cooldown:.62,damageFlat:6,energyCost:9,shieldMul:12,jamSeconds:1.0,assist:1,audioKey:'ion'},
    mortar:{id:'mortar',nameKey:'SUNLANCE PLASMA MORTAR',hudNameKey:'PLASMA MORTAR',kind:'mortar',slot:6,equipmentId:'sunlance-mortar',
        speed:PROJECTILE_SPEEDS.plasma,range:500,cooldown:1.5,damageFlat:100,energyCost:18,splashRadius:18,splashMin:4,splashDamage:28,assist:.35,audioKey:'mortar'},
};
WEAPONS['frigate-battery']={id:'frigate-battery',nameKey:'CAPITAL ANTI-FIGHTER CANNON',hudNameKey:'CAP CANNON',kind:'laser',speed:520,range:600,cooldown:1.4,damageFlat:72,energyCost:40,assist:.7,audioKey:'laser'};
WEAPONS['cruiser-battery']={id:'cruiser-battery',nameKey:'CAPITAL RAIL BATTERY',hudNameKey:'CAP RAIL',kind:'gauss',speed:900,range:1900,cooldown:7,damageFlat:200,energyCost:80,shieldMul:.8,hullMul:1.3,assist:.3,audioKey:'gauss'};
const descriptions={
    pulse:'Normal-speed fire. Shares its lead with pulse, ion and scatterguns. 450 km range.',
    gauss:'Very fast precision shots bypass 15% of shields. Slow firing; 600 km range.',
    ripper:'Normal-speed pellet spread deals extra hull damage. Shares the standard lead; 350 km range.',
    ion:'Normal-speed shots strip shields and briefly halve exposed weapon fire rate and double energy per shot. Shares the standard lead; 400 km range.',
    mortar:'Slow plasma rewards accurate direct hits with high damage and energy efficiency. Small blast; 500 km range.',
    pdc:'Missiles first. Ten-round bursts at selected hostiles; 15% shield damage. 300 km range against ships and missiles.',
    beam:'Instant beam pulses make aiming easy. Moderate damage and efficient sustained fire; 350 km range.',
};
for(const weapon of Object.values(WEAPONS)){
    weapon.damageFlat *= WEAPON_DAMAGE_SCALE;
    if (weapon.splashDamage != null) weapon.splashDamage *= WEAPON_DAMAGE_SCALE;
    if (weapon.splashMin != null) weapon.splashMin *= WEAPON_DAMAGE_SCALE;
    weapon.life=weapon.range/weapon.speed;
    weapon.ammoId=null;weapon.pierce=0;
    weapon.descriptionKey=weapon.envelopeKey=descriptions[weapon.id];
}
// Read-only compatibility for old weapon-ID callers; no separate roster entry.
WEAPONS['pulse-mk2']={...WEAPONS.pulse,id:'pulse',nameKey:'Pulse Laser II',hudNameKey:'PULSE II',damageFlat:WEAPONS.pulse.damageFlat*27/23,energyCost:WEAPONS.pulse.energyCost*1.125,legacyOnly:true};
export const PDC_TURRET=Object.freeze({...WEAPONS.pdc,damageFlat:2.2*WEAPON_DAMAGE_SCALE,shotInterval:.14,burstPause:2,interceptInterval:PDC_RECOVERY_SECONDS});
export const CORVETTE_BROADSIDE=Object.freeze({id:'corvette-broadside',kind:'laser',damageFlat:35,cooldown:.8,range:550,speed:416,life:550/416,energyCost:10});
export const ROOKERY_BROADSIDE=Object.freeze({...CORVETTE_BROADSIDE,damageFlat:50,cooldown:1.2,speed:520,life:550/520});
export const TRACKING_LASER=Object.freeze({id:'tracking-turret',kind:'beam',range:300,speed:100000,damageFlat:8*WEAPON_DAMAGE_SCALE,energyCost:3,cooldown:.7});
export const weaponRange=weapon=>weapon?.range??(weapon?.speed??0)*(weapon?.life??0);
export const weaponShotDamage=weapon=>weapon?.damageFlat??0;
// Launcher records are kept beside guns because they share target and
// projectile plumbing, but they use per-mount magazines and their own
// selection cycle. A swarm canister is one magazine round that opens into
// four micro-warheads simultaneously at launch.
export const LAUNCHERS = {
    seeker: {
        id: 'seeker',
        nameKey: 'SEEKER MISSILE RACK',
        category: 'launcher',
        speed: 200,
        homingSpeed: 200,
        trackRate: 60, homingTurn: 40*Math.PI/180,
        acceleration: 520, lockTime: 2, seekerCone: 45, lockRange: 800,
        damage: 60,
        hullMul: 2,
        life: 8,
        cooldown: 1.1,
        capacity: 4,
        ordnanceId: 'seeker-missile',
        ordnanceNameKey: 'SEEKER MISSILE',
        shortCode: 'SKR',
        unitCost: 240,
        volley: 1,
        spreadRad: 0,
        audioKey: 'missile',
    },
    snare: {
        id: 'snare', nameKey: 'Snare rack', category: 'launcher',
        speed: 240, homingSpeed: 240, trackRate: 60, homingTurn: 35*Math.PI/180,
        acceleration: 600, lockTime: 2, seekerCone: 45, lockRange: 1600,
        damage: 5, shieldBypass: 1, snareSeconds: 8,
        life: 14, cooldown: 2, capacity: 2,
        ordnanceId: 'snare-missile', ordnanceNameKey: 'Snare',
        shortCode: 'SNR', unitCost: 480, volley: 1, spreadRad: 0, audioKey: 'missile',
    },
    swarm: {
        id: 'swarm',
        nameKey: 'SWARM MISSILE RACK',
        category: 'launcher',
        speed: 220,
        homingSpeed: 220,
        trackRate: 60, homingTurn: 45*Math.PI/180,
        acceleration: 650, lockTime: 1, seekerCone: 30, lockRange: 600,
        damage: 15,
        hullMul: 2,
        life: 4,
        cooldown: 1.3,
        capacity: 4,
        ordnanceId: 'swarm-canister',
        ordnanceNameKey: 'SWARM CANISTER',
        shortCode: 'SWM',
        unitCost: 240,
        volley: 4,
        spreadRad: 3*Math.PI/180,
        audioKey: 'missile',
    },
    'shield-seeker': {
        id: 'shield-seeker', nameKey: 'ANTI-SHIELD MISSILE RACK', category: 'launcher',
        speed: 200, homingSpeed: 200, trackRate: 60, homingTurn: 40*Math.PI/180,
        acceleration: 520, lockTime: 2, seekerCone: 45, lockRange: 800, damage: 60, shieldMul: 2,
        life: 8, cooldown: 1.1, capacity: 4,
        ordnanceId: 'shield-seeker-missile', ordnanceNameKey: 'ANTI-SHIELD MISSILE',
        shortCode: 'ASM', unitCost: 240, volley: 1, spreadRad: 0, audioKey: 'missile',
    },
    'shield-swarm': {
        id: 'shield-swarm', nameKey: 'ANTI-SHIELD SWARM RACK', category: 'launcher',
        speed: 220, homingSpeed: 220, trackRate: 60, homingTurn: 45*Math.PI/180,
        acceleration: 650, lockTime: 1, seekerCone: 30, lockRange: 600, damage: 15, shieldMul: 2,
        life: 4, cooldown: 1.3, capacity: 4,
        ordnanceId: 'shield-swarm-canister', ordnanceNameKey: 'ANTI-SHIELD SWARM CANISTER',
        shortCode: 'ASW', unitCost: 240, volley: 4, spreadRad: 3*Math.PI/180, audioKey: 'missile',
    },
    torpedo: {
        id: 'torpedo',
        nameKey: 'TORPEDO TUBE',
        category: 'launcher',
        // Slow on purpose: a pilot can shoot one down (game.js torpedo sweep).
        speed: 90,
        homingSpeed: 90,
        homingTurn: 10*Math.PI/180,
        // Heavy torpedoes punch through corvette and capital shield bubbles;
        // small-craft shields absorb them like any other hit.
        capitalShieldBypass: 1,
        projectileShield: 12,
        acceleration: 140, lockTime: 3, seekerCone: 30, lockRange: 600,
        damage: 360,
        // World units/s and radians/s. Both limits use the target's current motion.
        fullLockSpeed: 40, zeroLockSpeed: 60,
        fullLockAngularRate: 5*Math.PI/180, zeroLockAngularRate: 15*Math.PI/180,
        life: 12,
        cooldown: 2.6,
        capacity: 2,
        ordnanceId: 'heavy-torpedo',
        ordnanceNameKey: 'HEAVY TORPEDO',
        shortCode: 'TOR',
        unitCost: 480,
        volley: 1,
        spreadRad: 0,
        splashRadius: 20,
        splashMin: 60,
        audioKey: 'missile',
    },
    prox: {
        id:'prox', nameKey:'PROXIMITY CHARGES', category:'launcher', shortCode:'PROX',
        ordnanceId:'proximity-charge', ordnanceNameKey:'PROXIMITY CHARGE',
        damage:160, damageFlat:160, splashRadius:70, cooldown:1.2, life:25,
        capacity:4, unitCost:240, energyCost:8, volley:1, speed:0, lockRange:0, lockTime:0,
    },
};
for (const launcher of Object.values(LAUNCHERS)) {
    if(launcher.trackRate){
        // A long terminal phase widens the window in which a break defeats the
        // round (tests/helpers/missile-flight.mjs): about 1.25 s for a seeker.
        launcher.terminalRange=600;
        launcher.plumeFraction=.025;
    }
    if (launcher.splashMin != null) launcher.splashMin *= WEAPON_DAMAGE_SCALE;
}
export const WEAPON_ORDER = ['pulse', 'gauss', 'pdc', 'ripper', 'ion', 'mortar', 'beam'];
export const LAUNCHER_ORDER = ['seeker', 'shield-seeker', 'swarm', 'shield-swarm', 'torpedo', 'snare', 'prox'];
// Ammo pool capacities keyed by ammoId (null-ammo weapons are energy-pooled
// or heat-gated and never run dry — pressure comes from cadence/heat).
export const AMMO_CAPACITY = Object.freeze({});
export const AMMO_UNIT_COST = Object.freeze({});
// Migration only: obsolete ammunition is exchanged once, at its former price.
export const LEGACY_GUN_AMMO = Object.freeze({slugs: [48,26], shells: [36,18], cells: [60,22], pods: [10,40]});
export const ammoCapacity = (ammoId) => (ammoId ? AMMO_CAPACITY[ammoId] ?? 0 : 0);
export const weaponForSlot = (slot) => slot===8?WEAPONS.beam:WEAPONS[WEAPON_ORDER[slot - 1]];
export const launcherForId = (id) => LAUNCHERS[id];

const legacyEquipmentForWeapon = Object.freeze({
    pdc: 'pdc-cluster',
    ripper: 'ripper-scattergun',
    ion: 'ion-lance',
    mortar: 'sunlance-mortar',
    'pulse-mk2': 'pulse-mk2',
});

/** Resolve the flight weapon represented by an outfitting item. */
export const weaponIdForOutfit = (itemOrId) => {
    const rawId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
    const id = canonicalOutfitId(rawId);
    const item = OUTFIT_ITEMS[id];
    if(item?.category==='turret')return undefined;
    const candidate = item?.weaponId ?? item?.effects?.weaponId;
    return candidate && WEAPONS[candidate] ? candidate : (WEAPONS[id] ? id : undefined);
};
export const launcherIdForOutfit = (itemOrId) => {
    const rawId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
    const id = canonicalOutfitId(rawId);
    const item = OUTFIT_ITEMS[id];
    const candidate = item?.weaponId ?? item?.effects?.weaponId;
    return candidate && LAUNCHERS[candidate] ? candidate : (LAUNCHERS[id] ? id : undefined);
};
export const weaponForOutfit = (itemOrId) => {
    const id = weaponIdForOutfit(itemOrId);
    return id ? modifiedWeapon(WEAPONS[id],OUTFIT_ITEMS[typeof itemOrId==='string'?itemOrId:itemOrId?.id]) : undefined;
};
export const launcherForOutfit = (itemOrId) => {
    const id = launcherIdForOutfit(itemOrId);
    return id ? modifiedWeapon(LAUNCHERS[id],OUTFIT_ITEMS[typeof itemOrId==='string'?itemOrId:itemOrId?.id]) : undefined;
};

for(const [id,cost] of Object.entries({seeker:10,snare:10,swarm:14,torpedo:28,'shield-seeker':12,'shield-swarm':16}))LAUNCHERS[id].energyCost=cost;

const directLoadout = (player, shipId = player?.shipId) => {
    const loadout = player?.outfitting?.loadouts?.[shipId];
    return loadout && typeof loadout === 'object' ? loadout : undefined;
};

/** True only when the weapon is installed in a gun mount on this hull. */
export const weaponOwned = (player, weaponId) => {
    const loadout = directLoadout(player);
    const spec = HULL_HARDPOINTS[player?.shipId];
    if (loadout && spec) {
        for (const [index, mount] of spec.guns.entries()) {
            const itemWeaponId = weaponIdForOutfit(loadout.guns?.[index]);
            if (itemWeaponId === weaponId)
                return true;
        }
        return false;
    }
    // Lightweight combat probes and pre-schema callers may not carry the new
    // state yet. Keep their old standard-issue/acquisition semantics as a
    // boundary fallback; hydrated careers always take the branch above.
    if (STANDARD_ISSUE.includes(weaponId))
        return true;
    const legacy = legacyEquipmentForWeapon[weaponId];
    return Boolean(legacy && (player?.equipment ?? []).includes(legacy));
};

/** Iterate fitted gun slots without cloning a loadout in the flight loop. */
export const mountedGunEntries = (player, shipId = player?.shipId) => {
    const loadout = directLoadout(player, shipId);
    const spec = HULL_HARDPOINTS[shipModel(shipId)];
    if (!loadout || !spec)
        return [];
    const result = [];
    for (const [index, mount] of spec.guns.entries()) {
        const itemId = loadout.guns?.[index];
        const weaponId = weaponIdForOutfit(itemId);
        if (weaponId && WEAPONS[weaponId])
            result.push({ index, mount, itemId, weaponId, weapon: weaponForOutfit(itemId), group: loadout.fireGroups?.assignments?.[mount.id] === 'B' ? 'B' : 'A' });
    }
    return result;
};

/** Iterate fitted launcher slots. Used for capacity, refill and firing. */
export const mountedLauncherEntries = (player, shipId = player?.shipId) => {
    const loadout = directLoadout(player, shipId);
    const spec = HULL_HARDPOINTS[shipModel(shipId)];
    if (!loadout || !spec)
        return [];
    const result = [];
    for (const [index, mount] of spec.launchers.entries()) {
        const itemId = loadout.launchers?.[index];
        const launcherId = launcherIdForOutfit(itemId);
        if (!launcherId || !LAUNCHERS[launcherId]) continue;
        const rack = launcherForOutfit(itemId);
        const key = launcherId === 'torpedo' ? 'torpedoSlots' : 'missileSlots';
        let bonus = 0;
        if (launcherId !== 'prox') for (const id of loadout.utility ?? [])
            bonus = Math.max(bonus, OUTFIT_ITEMS[id]?.effects[key] ?? 0);
        // Never mutate a cached launcher shared by two pilots or mounts.
        const launcher = bonus ? {...rack, capacity:rack.capacity + bonus} : rack;
        result.push({index, mount, itemId, launcherId, launcher});
    }
    return result;
};

export const missileCapacityForPlayer = (player, shipId = player?.shipId) => mountedLauncherEntries(player, shipId).reduce((total, entry) => total + entry.launcher.capacity, 0);

const magazineRecords = (player) => player?.launcherMagazines
    && typeof player.launcherMagazines === 'object'
    && !Array.isArray(player.launcherMagazines)
    ? player.launcherMagazines
    : {};
const magazineRounds = (value, capacity) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.min(capacity, Math.floor(number))) : 0;
};

/** Read every fitted rack together with its own typed magazine. Careers from
 * before save schema 10 have only the aggregate `player.missiles` field; until
 * hydration migrates them, that pool is distributed across mounts in order. */
export const launcherMagazineEntries = (player, shipId = player?.shipId) => {
    const mounted = mountedLauncherEntries(player, shipId);
    const records = magazineRecords(player);
    const hasCanonicalMagazine = mounted.some((entry) => records[entry.mount.id]?.launcherId === entry.launcherId);
    let legacyRemaining = hasCanonicalMagazine ? 0 : magazineRounds(player?.missiles, missileCapacityForPlayer(player, shipId));
    const selectedMountId = mounted.some((entry) => entry.mount.id === player?.activeLauncherMountId)
        ? player.activeLauncherMountId
        : mounted[0]?.mount.id;
    return mounted.map((entry) => {
        const record = records[entry.mount.id];
        let rounds = 0;
        if (record?.launcherId === entry.launcherId)
            rounds = magazineRounds(record.rounds, entry.launcher.capacity);
        else if (!hasCanonicalMagazine) {
            rounds = Math.min(entry.launcher.capacity, legacyRemaining);
            legacyRemaining -= rounds;
        }
        return {
            ...entry,
            magazineId: entry.mount.id,
            ordnanceId: entry.launcher.ordnanceId,
            rounds,
            capacity: entry.launcher.capacity,
            selected: entry.mount.id === selectedMountId,
        };
    });
};

/** Reconcile persistent magazines with the current hardpoints. Matching racks
 * retain their rounds. A newly installed/different rack starts empty unless
 * this is a new commission (`fill`) or an old shared pool is being migrated. */
export const normalizeLauncherMagazines = (player, { legacyMissiles, fill = false } = {}) => {
    if (!player || typeof player !== 'object')
        return [];
    if (!['alternating','together','single'].includes(player.launcherFireMode)) player.launcherFireMode = 'alternating';
    const mounted = mountedLauncherEntries(player);
    const records = magazineRecords(player);
    const hasCanonicalMagazine = mounted.some((entry) => records[entry.mount.id]?.launcherId === entry.launcherId);
    const hasLegacyPool = !hasCanonicalMagazine && legacyMissiles !== undefined;
    let legacyRemaining = hasLegacyPool ? magazineRounds(legacyMissiles, missileCapacityForPlayer(player)) : 0;
    const next = {};
    for (const entry of mounted) {
        const record = records[entry.mount.id];
        let rounds = 0;
        if (record?.launcherId === entry.launcherId)
            rounds = magazineRounds(record.rounds, entry.launcher.capacity);
        else if (hasLegacyPool) {
            rounds = Math.min(entry.launcher.capacity, legacyRemaining);
            legacyRemaining -= rounds;
        }
        else if (fill)
            rounds = entry.launcher.capacity;
        next[entry.mount.id] = {
            launcherId: entry.launcherId,
            ordnanceId: entry.launcher.ordnanceId,
            rounds,
        };
    }
    player.launcherMagazines = next;
    const selectedStillMounted = mounted.some((entry) => entry.mount.id === player.activeLauncherMountId);
    if (!selectedStillMounted)
        player.activeLauncherMountId = mounted.find((entry) => next[entry.mount.id]?.rounds > 0)?.mount.id ?? mounted[0]?.mount.id ?? null;
    player.missiles = Object.values(next).reduce((total, record) => total + record.rounds, 0);
    return launcherMagazineEntries(player);
};

export const fillLauncherMagazines = (player) => {
    const entries = normalizeLauncherMagazines(player);
    for (const entry of entries)
        player.launcherMagazines[entry.mount.id].rounds = entry.launcher.capacity;
    player.missiles = missileCapacityForPlayer(player);
    return launcherMagazineEntries(player);
};

export const clearLauncherMagazines = (player) => {
    const entries = normalizeLauncherMagazines(player);
    for (const entry of entries)
        player.launcherMagazines[entry.mount.id].rounds = 0;
    player.missiles = 0;
    return launcherMagazineEntries(player);
};

export const activeLauncherMagazine = (player) => launcherMagazineEntries(player).find((entry) => entry.selected);

export const syncLauncherMissileTotal = (player) => {
    const total = launcherMagazineEntries(player).reduce((sum, entry) => sum + entry.rounds, 0);
    player.missiles = total;
    return total;
};
// Guns are GAINED, not granted (bar pattern: acquisition economy). New hulls
// receive their factory pulse/gauss mounts through outfitting state. The
// fallback list remains solely for old tests/imported saves at the boundary.
export const STANDARD_ISSUE = ['pulse', 'gauss'];

// Keep a steady correction for small tracking errors, then ease out to
// zero at the cone edge. Narrow weapons always have room for the falloff.
function aimWeight(angle, cone) {
    if (angle >= cone) return 0;
    const inner = Math.min(.045, cone * .5);
    if (angle <= inner) return 1;
    const t = (cone - angle) / (cone - inner);
    return t * t * (3 - 2 * t);
}

export function projectileConvergence(angle, cone, assist, enhanced) {
    if (angle >= cone) return 0;
    const standard = .65 + .30 * (assist - 1);
    // Let the touch bonus fade before PrecisionAim drops its eight-degree track.
    const bonus = enhanced ? .17 * aimWeight(angle, Math.min(.14, cone)) : 0;
    return Math.min(.9, standard * aimWeight(angle, cone) + bonus);
}
export const weaponAssistCone = weapon => 0.18 * (weapon?.assist ?? 1);
