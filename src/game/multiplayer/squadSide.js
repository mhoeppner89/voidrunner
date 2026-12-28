// Allegiance of piloted Squadron Run fighters. GameSession registers one flight
// per ship id in `squadFlights`. Solo, career and LAN sessions never have it.

// True when a round must pass through this actor. Pilots spare the host, each
// other, hired wings and allies. The host's own shots spare the other pilots.
export function squadFriendly(session, ownerId, actor) {
    const flights = session.squadFlights;
    if (!flights || !actor) return false;
    if (ownerId === 'player') return flights.has(actor.id);
    if (!flights.has(ownerId)) return false;
    return actor === session.save.player || actor.id !== ownerId && !actor.hostile && !actor.arenaRunEnemy;
}

// A drone shares the allegiance of the ship that carries it.
export function squadDrone(session, ownerId, unit) {
    if (!session.squadFlights) return false;
    return squadFriendly(session, ownerId, unit.ownerId ? session.ships.find(ship => ship.id === unit.ownerId) : session.save.player);
}

// Two owner ids on the pilots' side, the host included.
export function squadSide(session, a, b) {
    const flights = session.squadFlights;
    return Boolean(flights) && (a === 'player' || flights.has(a)) && (b === 'player' || flights.has(b));
}
