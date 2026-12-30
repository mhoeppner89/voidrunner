// NPCs use independent combat flags. The player's emergency bus can handle
// one fault at a time. Both belong to the hull, even if a different pilot
// takes it out before the owner can pay for service.
export const FAILURE_WEAR = .18;
export const FAILURE_HULL = .55;
export const BYPASS_DELAY = 5;

// Shared by the match worker's sensor graph. Keep it independent of the
// cockpit, hull geometry and the document's Three.js import map.
export const receiverSweep = time => time % 3.2 < 1.2 ? .38 : .78;
export const radarDamaged = ship => ship.radarWear >= FAILURE_WEAR && ship.hull <= FAILURE_HULL * ship.maxHull;

// Escort, captain and rival checkpoints travel with the same damage as
// the pilot saw before the save. Discard invalid values on old saves.
const positive = value => Number.isFinite(value) ? Math.max(0,value) : 0;
export function fighterWearSnapshot(ship) {
    return {
        snaredUntil:positive(ship.snaredUntil), driveWear:positive(ship.driveWear),
        driveSide:Number.isFinite(ship.driveSide) ? Math.sign(ship.driveSide) : 0,
        radarWear:positive(ship.radarWear), gunWear:positive(ship.gunWear),
        crippled:ship.crippled===true, gunsDamaged:ship.gunsDamaged===true
    };
}

export function crewWear(berth) {
    // A crew checkpoint is newer than the pilot state on file.
    if (berth.wear) return berth.wear;
    const d = berth.resources.fighterDamage;
    if (!d) return;
    return {
        driveWear:d.drive, gunWear:d.guns,
        radarWear:d.kind==='radar' ? Math.max(FAILURE_WEAR,d.radar || 0) : d.radar,
        driveSide:d.kind==='drive' ? d.side : undefined,
        crippled:d.kind==='drive', gunsDamaged:d.kind==='guns'
    };
}

export function inheritedDamage(wear, previous, hull, maxHull, guns) {
    if (!wear) return previous;
    const drive=wear.driveWear || 0, radar=wear.radarWear || 0, gunWear=wear.gunWear || 0;
    const kind = previous?.kind ?? (wear.crippled ? 'drive' : wear.gunsDamaged ? 'guns'
        : radar >= FAILURE_WEAR && hull <= FAILURE_HULL*maxHull ? 'radar' : undefined);
    if (!kind && !drive && !radar && !gunWear) return;
    const d = {drive, radar, guns:gunWear, quiet:previous?.quiet ?? 0};
    if (kind) {
        d.kind = kind;
        // The hit which originally tripped a circuit was already counted.
        // Never trip it again just because the pilot changed seats.
        d[kind] = previous?.[kind] ?? 0;
        if (kind==='drive') d.side = wear.driveSide ?? previous?.side ?? 0;
        if (kind==='guns') {
            d.mount = guns?.[previous?.mount] ? previous.mount : Math.max(0,guns?.findIndex(Boolean) ?? 0);
            d.side = previous?.side ?? 0;
        }
    }
    return d;
}
