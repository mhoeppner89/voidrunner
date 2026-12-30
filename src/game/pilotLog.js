import {COMMODITIES, GUILD_RANK_NAMES, LOCATIONS, SHIPS} from './data.js';
import {getRoute, SYSTEMS} from './galaxy.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {shipModel} from './shipInstances.js';

// Only free-flight events belong here. The campaign and prologue have their
// own dialogue, receipts and timing. Store facts so a language change works.
export function independentFlight(save) {
    const chapter = save?.story?.ch1?.step;
    return !!save?.world && !save.arena && !isTutorialActive(save) && !(chapter > 0 && chapter < 11);
}

const LIMIT = 12;
function clean(entry, now) {
    if (!entry || !Number.isFinite(entry.at) || entry.at < 0 || entry.at > now ||
        typeof entry.system!=='string' || !Object.hasOwn(SYSTEMS, entry.system)) return;
    const {at, kind, system, id, port, rank, level} = entry;
    if (kind!=='rescue' && typeof id!=='string') return;
    if ((kind==='supply' || kind==='ship') && (typeof port!=='string' || !Object.hasOwn(LOCATIONS,port))) return;
    const base = {at,kind,system};
    if ((kind==='rescue' || kind==='supply') && entry.read===true) base.read=true;
    switch (kind) {
        case 'rescue':
            return {...base, name: typeof entry.name === 'string' ? entry.name.trim().slice(0,64) : ''};
        case 'mail':
            if (id==='night-mail' && (port==='cairn' || port==='rook') && LOCATIONS[port].systemId===system) return {...base,id,port};
            break;
        case 'passage':
            if (getRoute(id)?.kind==='ungated' && getRoute(id).id===id) return {...base,id};
            break;
        case 'ship':
            if (Object.hasOwn(SHIPS,shipModel(id))) return {...base,id,port};
            break;
        case 'promotion':
            if (Object.hasOwn(GUILD_RANK_NAMES,id) && Number.isInteger(rank) && GUILD_RANK_NAMES[id][rank] && rank>0)
                return {...base,id,rank};
            break;
        case 'supply':
            if (Object.hasOwn(COMMODITIES,id) && ['strike','blockade','convoy'].includes(entry.shortage))
                return {...base,id,port,shortage:entry.shortage};
            break;
        case 'find':
            if (id.length && id.length<=80 && ['rare','epic','named'].includes(level))
                return {...base,id,level,tier:[1,2,3].includes(entry.tier)?entry.tier:1};
    }
}

export function restorePilotLog(entries, now) {
    return Array.isArray(entries) ? entries.slice(-LIMIT).map(e=>clean(e,now)).filter(Boolean) : [];
}

export function logFlight(save, kind, details) {
    if (!independentFlight(save)) return;
    const {world, player} = save;
    const entry = clean({...details,kind,at:world.time,system:player.systemId}, world.time);
    if (!entry) return;
    const log = world.pilotLog ??= [];
    if (kind==='rescue' && log.some(e=>e.kind===kind && e.system===entry.system && world.time-e.at<60)) return;
    log.push(entry);
    if (log.length>LIMIT) log.shift();
    return entry;
}

// A premium during a strike, blockade or missing convoy indicates a real
// shortage. Don't thank pilots for low stock they created at this counter.
export function noteSupply(save,port,id) {
    const event=save.world.marketEvents?.active?.find(e=>e.port===port && e.goods?.[id]>0
        && ['strike','blockade','convoy'].includes(e.kind) && save.world.time<=e.until);
    if (!event || event.supplier) return;
    if (logFlight(save,'supply',{port,id,shortage:event.kind})) event.supplier=true;
}

export function localThanks(save, port) {
    if (!independentFlight(save)) return;
    return save.world.pilotLog?.findLast(entry => !entry.read && save.world.time-entry.at < 900 &&
        (entry.kind==='supply' && entry.port===port || entry.kind==='rescue' && entry.system===LOCATIONS[port]?.systemId));
}
