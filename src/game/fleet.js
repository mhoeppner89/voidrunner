// Fixed-step battle rules. The observer camera has no physical pilot.
export const FLEET_LIVE_CAP = 20;
export const FLEET_INTERVAL = 45;
export const FLEET_LINES = 6;
export const fighting = h => h.hull > 0 && !h.derelict && !h.surrendered && !h.captured && !h.poweredDown;

export function fleetRoom(session, count = 1) {
    const player=session.save.player;
    // Keep a slot for a rescue. A fresh arrival cannot spend that slot and
    // push the battle over the limit when a pilot comes back online.
    let used = session.arena?.observer || player.dockedAt || player.hull <= 0 ||
        player.poweredDown && !session.squad?.seats[0].recoverable ? 0 : 1;
    for (const ship of session.ships) {
        if (ship.poweredDown && session.squad?.byId.get(ship.squadId)?.recoverable) used++;
        if (!fighting(ship) || ship.race || ship.drone || ship.escapePod) continue;
        if (ship.fleetId || ship.observerTeam || ship.hostile || ship.crewPilot || ship.arenaRunWingman
            || ship.arenaRunEnemy || ship.capitalClass || ship.launchOwner || ship.backup || ship.targetId
            || ship.role === 'patrol' || ship.role === 'escort' || ship.role === 'pirate' || ship.role === 'bounty') used++;
    }
    return used + count <= FLEET_LIVE_CAP;
}

export function fleetReady(side, live, now, warning = 0) {
    return live * 2 <= side.strength || now + warning >= side.arrivedAt + FLEET_INTERVAL - 1e-6;
}

// Keep one record across arrivals. Only delivered optional calls spend budget.
export function joinFleet(ship, id, side, restoring = false) {
    ship.fleetId = id;
    ship.radioGroup = side.radio ??= {size:0, radioOpened:false, optional:0};
    if (!restoring) ship.radioGroup.size++;
}

// A fleet record pins the original draw as well as both live clocks.
// Keep pre-fleet rosters on their own save path.
export function validFleet(f,id,station) {
    if(f?.scale!=='fleet' || f.version!==1 || f.id!==id || f.station!==station ||
        ![2,3].includes(f.tier) || f.attackers?.faction!=='pirates')return false;
    for(const side of [f.attackers,f.defenders]){
        if(!Array.isArray(side?.groups) || side.groups.length!==3 ||
            !Number.isInteger(side.index) || side.index<0 || side.index>3)return false;
        let total=0;
        for(const wave of side.groups){
            if(!Array.isArray(wave) || !wave.length || wave.length>FLEET_LIVE_CAP ||
                !wave.every(spec=>typeof spec?.hullId==='string'))return false;
            total+=wave.length;
        }
        if(total!==side.total || side.index && (!Number.isFinite(side.arrivedAt) ||
            !Number.isInteger(side.strength) || !Number.isInteger(side.radio?.size)))return false;
        if(side.warning && (!Number.isFinite(side.warning.at) || !Array.isArray(side.warning.points)
            || side.warning.points.length!==side.groups[side.index]?.length))return false;
    }
    if(!f.members)return !f.attackers.index && !f.defenders.index;
    return Array.isArray(f.members) && f.members.length<=FLEET_LIVE_CAP && Number.isInteger(f.entityCounter)
        && f.members.every(m=>m?.state?.hull>0 && Array.isArray(m.state.position) && m.state.position.length===3);
}
