import {LEAGUE_FITS} from './leagueContent.js';
import {HULL_HARDPOINTS, OUTFIT_ITEMS,canonicalOutfitId, itemFitsMount} from './outfitting.js';
import {LAUNCHERS, WEAPONS, launcherIdForOutfit, weaponRange, weaponIdForOutfit,weaponForOutfit} from './weapons.js';
import {getEffectiveShipStats} from './shipStats.js';
// Approved hulls have a recognizable stock fit; explicit observer/scenario fits override it.
export const HULL_NPC_FITS = Object.freeze({
 ...LEAGUE_FITS,
 jackal:{guns:['pulse-cannon','pulse-cannon']},
 maul:{guns:['pulse-cannon','pulse-cannon'],launcher:'seeker-launcher'},
 reaver:{guns:['pulse-cannon','pulse-cannon','pulse-cannon','pulse-cannon'],launcher:'seeker-launcher',turret:'pdc'},
 // NPC gunnery selects the last gun first and uses it to set pass range.
 longshot:{guns:['pulse-cannon-t3','pulse-cannon-t3','gauss-cannon'],utilities:['recovery-shield','shield-mk2','armor-mk2']},
 scrapper:{guns:['pulse-cannon','pulse-cannon','pulse-cannon','pulse-cannon'],launcher:'seeker-launcher'},
 demon:{guns:['pulse-cannon','pulse-cannon','ripper','ripper'],launcher:'seeker-launcher'},
 mule:{guns:['pulse-cannon','pulse-cannon'],turret:'pdc',launcher:'seeker-launcher'},
 wayfarer:{guns:['beam-emitter','beam-emitter'],turret:'pdc',launcher:'seeker-launcher'},
 iris:{guns:['pulse-cannon','ion-blaster'],launcher:'seeker-launcher'},
 talon:{guns:['pulse-cannon','pulse-cannon','ion-blaster'],launcher:'shield-seeker-launcher'},
 lancer:{guns:['pulse-cannon-t2','pulse-cannon-t2','ion-blaster'],launchers:['seeker-launcher','shield-seeker-launcher'],turret:'pdc',drive:'thrusters-mk2'},
 prospector:{guns:['pulse-cannon','pulse-cannon'],turret:'pdc',launcher:'seeker-launcher'},
 // A hauler mans the turret mounts its civilian crew can actually crew (`false`
 // leaves a reviewed hardpoint empty) and keeps its regulation point defence.
 // The hull keeps every mount; the stock NPC fit fills fewer of them, which is
 // what puts a tier-3 hauler at the tier-2 combat level instead of ahead of it
 // (see .freebuff/balance/main-loadouts.mjs).
 atlas:{guns:['gauss-cannon','gauss-cannon'],turrets:['pdc','pdc',false,false],launcher:'seeker-launcher',defense:'shield-mk2'},
 vanguard:{guns:['pulse-cannon-t2','mortar','pulse-cannon-t2'],launchers:['torpedo-launcher','torpedo-launcher','swarm-launcher'],turret:'pdc',defense:'shield-mk2'},
 blade:{guns:['pulse-cannon-t2','pulse-cannon-t2','gauss-cannon','gauss-cannon'],launcher:'seeker-launcher',turret:'pdc',power:'sustained-reactor'},
});
// A career ace can win a pursuit with just the close-range gun and one rack.
// Keep the full Artemis fit for regular fleets, authored ships and Arena.
export const PIRATE_ACE_FIT = Object.freeze({fitId:'lancer-pirate', guns:['ion-blaster'], launchers:['seeker-launcher']});
export const pirateFleetOptions = hullId => hullId === 'lancer'
    ? {faction: 'pirates', hullId, livery: 'pirates', fit: PIRATE_ACE_FIT}
    : {faction: 'pirates', hullId};

// Observer presets are deliberately expressed as real outfitting item ids.
// createEnemyLoadout checks each choice against the hull's current physical
// mounts. Weapon size is unrestricted; demanding fits share the same energy
// and handling rules as the player.
const OBSERVER_FITS = Object.freeze({
    balanced: Object.freeze({ guns: ['pulse-cannon', 'pulse-cannon', 'gauss-cannon'], turret: 'pdc', launcher: 'seeker-launcher' }),
    assault: Object.freeze({ guns: ['ripper', 'ripper', 'ion-blaster'], turret: 'tracking-turret', launcher: 'swarm-launcher', drive: 'engine-mk2', defense: 'recovery-shield' }),
    support: Object.freeze({ guns: ['pulse-cannon', 'pulse-cannon', 'mortar'], turret: 'pdc', launcher: 'seeker-launcher', power: 'capacitor-bank', defense: 'shield-mk2' }),
    beam: Object.freeze({ guns: ['beam-emitter', 'beam-emitter', 'beam-emitter'], turret: 'tracking-turret', launcher: 'seeker-launcher', power: 'sustained-reactor' }),
});
// The Wayfarer supports its crew and nearby allies with repairs. Its PDC
// turret remains its automatic weapon; the drone competes for reactor energy.
// Civilian industrial crews man only part of their available PDC drone bays.
const NPC_DRONE_DEFAULTS = Object.freeze({
    wayfarer: Object.freeze(['repair']),
    prospector: Object.freeze(['pdc']),
    atlas: Object.freeze(['pdc', 'pdc']),
});
export function createEnemyLoadout(ship, index, arenaFit) {
    const hullId = ship.hullId ?? (ship.role === 'bounty' ? 'lancer' : ship.role === 'trader' ? 'atlas' : ship.role === 'miner' ? 'prospector' : ship.role === 'escort' ? 'wayfarer' : ship.role === 'patrol' ? 'vanguard' : 'scrapper');
    const spec=HULL_HARDPOINTS[hullId];
    const explicit=arenaFit&&typeof arenaFit==='object';
    const observerFit=explicit?arenaFit:(OBSERVER_FITS[arenaFit]??HULL_NPC_FITS[hullId]);
    const guns=spec.guns.map((mount,i)=>{
        const item=observerFit?.guns?.[i] ?? (!explicit && OBSERVER_FITS[arenaFit] ? observerFit.guns.at(-1) : null);
        if(!item)return null;
        return itemFitsMount(OUTFIT_ITEMS[item],mount)?canonicalOutfitId(item):'pulse-cannon';
    });
    const turrets=spec.turrets.map((mount,i)=>{
        const item=observerFit?.turrets?.[i] ?? observerFit?.turret ?? null;
        return item && itemFitsMount(OUTFIT_ITEMS[item],mount) ? item : null;
    });
    const launchers=spec.launchers.map((mount,i)=>{
        const choice=observerFit?.launchers?.[i] ?? observerFit?.launcher;
        const item=LAUNCHERS[choice] ? `${choice}-launcher` : choice;
        return item && itemFitsMount(OUTFIT_ITEMS[item],mount) ? item : null;
    });
    const gunIndices=guns.flatMap((id,i)=>id?[i]:[]);
    const weapons=gunIndices.map(i=>weaponIdForOutfit(guns[i]));
    // Weapon choice defines close-range interceptor versus ranged fighter doctrine.
    const profile=profileForWeapons(weapons.filter(Boolean),ship.pilot?.tier);
    const equipmentLoadout={mountSchema:5,guns,launchers,turrets,
        power:spec.power.map((mount)=>observerFit?.power && itemFitsMount(OUTFIT_ITEMS[observerFit.power],mount)?observerFit.power:null),
        drive:spec.drive.map((mount)=>observerFit?.drive && itemFitsMount(OUTFIT_ITEMS[observerFit.drive],mount)?observerFit.drive:null),
        defense:spec.defense.map((mount)=>observerFit?.defense && itemFitsMount(OUTFIT_ITEMS[observerFit.defense],mount)?observerFit.defense:null),
        utility:spec.utility.map((mount)=>observerFit?.utility && itemFitsMount(OUTFIT_ITEMS[observerFit.utility],mount)?observerFit.utility:null),
        fireGroups:{activeGroup:'ALL',assignments:Object.fromEntries(spec.guns.map((mount)=>[mount.id,'A']))}};
    const utilities=observerFit?.utilities??(Array.isArray(observerFit?.utility)?observerFit.utility:[observerFit?.utility,observerFit?.power,observerFit?.drive,observerFit?.defense].filter(Boolean));
    // Only a few high-skill stock fighters carry the recoverable computer.
    // NPC fire control continues to use the pilot's gunnery profile.
    if(!arenaFit && (hullId==='demon'||hullId==='talon') &&
        (ship.pilot?.tier==='ace'||ship.pilot?.tier==='veteran') && index%4===0)utilities.push('fire-control');
    equipmentLoadout.utility=spec.utility.map((mount,i)=>utilities?.[i]&&itemFitsMount(utilities[i],mount)?utilities[i]:null);
    const stats=observerFit
        ? getEffectiveShipStats({shipId:hullId,outfitting:{schema:6,locker:{},loadouts:{[hullId]:equipmentLoadout}}})
        : getEffectiveShipStats({shipId:hullId,equipment:[]});
    const launcher=launcherIdForOutfit(launchers.find(Boolean));
    let remaining=explicit && Number.isFinite(arenaFit.missiles) ? Math.max(0,Math.floor(arenaFit.missiles)) : Infinity;
    const racks=[];
    for(const [index,itemId] of launchers.entries()){
        if(!itemId)continue;
        const id=launcherIdForOutfit(itemId),missiles=Math.min(remaining,LAUNCHERS[id].capacity);
        racks.push({index,launcher:id,itemId,missiles});
        remaining-=missiles;
    }
    return {hullId,guns,weapons,gunIndices,weaponDefinitions:gunIndices.map(i=>weaponForOutfit(guns[i])),turrets,launchers,power:equipmentLoadout.power,drive:equipmentLoadout.drive,defense:equipmentLoadout.defense,utility:equipmentLoadout.utility,fitId:explicit ? arenaFit.fitId ?? 'scenario' : OBSERVER_FITS[arenaFit]?arenaFit:`${hullId}-standard`,profile,stats,attackOrder:[...weapons.keys()].filter(i=>weapons[i]).reverse(),resources:{...stats,shield:stats.shield},fireAt:weapons.map(()=>0),
        launcher,
        racks:racks.length?racks:undefined,
        missiles:racks.reduce((sum,rack)=>sum+rack.missiles,0),
        droneTypes:NPC_DRONE_DEFAULTS[hullId]};
}

// Shared by live NPC fitting and controlled balance fixtures.
export function profileForWeapons(weapons,tier='veteran') {
    const main=WEAPONS[weapons.at(-1)]??WEAPONS.pulse;
    // Tactical pass spacing is distinct from maximum weapon reach. Scatter/ion
    // fits still close to exploit pellet density; longer reach must not make
    // every fighter hang back like artillery. Firing uses weaponRange directly.
    const preferred={pulse:235,beam:240,gauss:tier==='ace'?560:tier==='novice'?300:410,mortar:300,ion:85,ripper:85};
    const range=Math.min(weaponRange(main),preferred[main.id]??240);
    const role=range>=300?'gunship':range<100?'interceptor':'fighter';
    return {role,range,projectileSpeed:main.speed,life:main.life,interval:main.cooldown,
        pass:Math.max(30,range*0.3),reset:Math.max(140,range*0.8),extend:role==='gunship'?7:3,standoff:12};
}
