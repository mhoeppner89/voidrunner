export const DEPLOYMENT_SECONDS = 2;
export const DEPLOYMENT_DISTANCE = 1200;
// An Arena Run arrival spans its whole 3-2-1 countdown, so the pilot is
// already streaking in when the first number shows (no still first second).
export const ARENA_COUNTDOWN_SECONDS = 3;
// Quadratic ease-out: fast out of hyperspace, still visibly moving in the
// last second (a cubic over 3 s crawled ~40 units through it).
export const DEPLOYMENT_EASE = 2;
export const ARRIVAL_DROP_SECONDS = .45;
const SHIP_ARRIVAL_WINDOW = .8;

// Warming meshes or loading terrain can put the first draw after the arrival.
// Consume the cue once and leave stale traffic in ordinary flight.
export function takeShipJumpArrival(ship, now) {
    const at = ship.jumpArrivalAt;
    if (at === undefined || at > now) return false;
    ship.jumpArrivalAt = undefined;
    return now - at <= SHIP_ARRIVAL_WINDOW && ship.hull > 0 && !ship.jumpPursuit
        && !ship.launchOwner && !ship.carrierLaunch && !ship.stationDock && !ship.race
        && (!ship.tutorialCompanion || ship.storyWing);
}

// The player flies the approach. At the plane the system changes in one
// step, then the ship coasts under its own momentum for 18 ticks.
export const GATE_LENS_LEAD = .2;
export const GATE_SETTLE_SECONDS = .3;
