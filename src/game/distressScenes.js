// The flight side of the situations in distressSituations.js. Each one hangs
// on the ordinary call: distressEvents.js still owns spawning, settlement and
// the save, and asks here when a call has more to it.
import {combatWreckNode} from './careerLoot.js';
import {launchPod} from './careerEjection.js';
import {placeWreck} from './lootSeparation.js';
import {LOCATIONS, marketLocationIdsForSystem} from './data.js';
import {recordSortieCredit} from './careerMetrics.js';
import {marketPrice} from './economy.js';
import {recordDeed} from './worldDeeds.js';
import {clamp, formatCredits, seededRandom} from './random.js';
import {t} from './i18n.js';
import {DISTRESS_TRANSFER_SPEED, distressEnding, distressSetup, distressText, recoveryCargo} from './distressData.js';
import {forcePending} from './distressWaves.js';
import {
    AIR_SECONDS, BULKHEAD_SECONDS, CORE_BLAST_DAMAGE, CORE_BLAST_RANGE, CORE_SECONDS, CORE_WARNING, CUT_RANGE,
    DOSE_LIST, HATCH_SECONDS, ORE_CRATES, ORE_PENALTY, POD_AIR_SECONDS, PRIZE_BOUNTY, PRIZE_HULL, PRIZE_REWARD, PRIZE_SECONDS, PROVEN_REWARD,
    RELIEF_REWARD, SILENCE_REWARD, SITUATION_COOLDOWN, TRUCE_REWARD, captainOf, crewName, falseClaimant, harborCrew, honestClaimant,
    oreLeft, situationEnding, situationFor, situationOf, situationReading,
} from './distressSituations.js';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nowOf = s => Number(s.save.world.time) || 0;
// How close the pod's gauge can be read, and when its passenger gives up lying.
const POD_READ_RANGE = 350, POD_AIR_LOW = 20;
// The hijackers spring the trap when a ship comes this close.
const PRIZE_SPRING = 300;
// A freighter below this share of its hull lets go of its ore.
const ORE_PANIC = .45;
const wreckId = active => `wreck-distress-${active.id}`;
const eventShips = (s, active) => s.ships.filter(ship => ship.distressEventId === active.id && ship.hull > 0);
const raidersLeft = (s, active) => forcePending(active) || eventShips(s, active)
    .some(ship => ship.distressRole === 'pirate' && !ship.surrendered && !ship.captured && !ship.poweredDown && !ship.breakOffAt);
// One of the people in the scene. The comms bar keeps the pilot flying; a story
// line would open another panel after a reply. None of these are recorded.
const says = (s, name, line) => s.ui?.showPilotLine?.(name, distressText(line), 'neutral', 6500);
const withPay = (ending, reward) => situationEnding(ending).map(text => `${text} · ${formatCredits(reward)}`);

// ------------------------------------------------------------------- setup
// A new situation always plays the first time its caller turns up. After that
// it needs two hours of rest and a coin toss, on its own seed so the ordinary
// draws stay where they were.
export function pinSituation(s, active, now, forced) {
    const id = forced ?? situationFor(active.variant, active.setup);
    if (!id || situationFor(active.variant, active.setup) !== id) return;
    const last = s.save.world.distress.situationsAt?.[id];
    if (!forced && last != null && (now - last < SITUATION_COOLDOWN || seededRandom(active.seed + ':situation')() >= .5)) return;
    const scene = {id};
    if (id === 'relief-seals') {
        const port = marketLocationIdsForSystem(active.systemId).filter(key => LOCATIONS[key].faction !== 'pirates')
            .sort((a, b) => distance(active.position, LOCATIONS[a].position) - distance(active.position, LOCATIONS[b].position))[0];
        if (!port) return;
        scene.port = port;
        scene.portName = LOCATIONS[port].name.slice(0, 40);
    }
    active.scene = scene;
}

function scatter(s, active, index, count, radius) {
    const yaw = seededRandom(active.seed + ':scatter')() * Math.PI * 2 + index / count * Math.PI * 2;
    let point;
    for (let attempt = 0; attempt < 12; attempt++) {
        const angle = yaw + (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * .16;
        const reach = radius - (attempt > 6 ? 120 : 0);
        point = [active.position[0] + Math.cos(angle) * reach, active.position[1] + (index - 1) * 45, active.position[2] + Math.sin(angle) * reach];
        if (s.distressPointClear(point)) break;
    }
    return point;
}

function addCrate(s, active, slot, position, commodity) {
    const id = `${wreckId(active)}-c${slot}`, wrecks = s.save.world.combatWrecks ??= {};
    if (wrecks[id]) return;
    const crate = {
        id, name: `${active.caller} · ${distressText(['Frachtcontainer', 'cargo container'])}`,
        position: [...position], radius: 3, velocity: [0, 0, 0], systemId: active.systemId, instanceId: active.instanceId,
        sensorRange: 650, scanned: false, distressEventId: active.id,
        contents: [{id: `distress-cargo-${active.id}-c${slot}`, kind: 'cargo', commodity, quantity: 1}],
    };
    placeWreck(s, crate);
    wrecks[id] = crate;
    const node = combatWreckNode(crate);
    (s.wreckNodes ??= []).push(node);
    s.renderer?.addCombatLootNode?.(node);
}

function removeProp(s, id) {
    if (!s.save.world.combatWrecks?.[id]) return;
    delete s.save.world.combatWrecks[id];
    const index = s.wreckNodes?.findIndex(node => node.id === id) ?? -1;
    if (index >= 0) s.wreckNodes.splice(index, 1);
    s.renderer?.removeCombatLootNode?.(id);
    if (s.save.player.currentTargetId === id) s.save.player.currentTargetId = undefined;
}

// Called once the ordinary contact is resolved. Only then does the pilot see
// the situation, so only then does it count as played.
export function discoverSituation(s, active, now) {
    const id = situationOf(active);
    if (!id) return false;
    (s.save.world.distress.situationsAt ??= {})[id] = now;
    if (id !== 'behind-bulkhead') return false;
    const setup = distressSetup(active.variant, active.setup);
    // A token lump of scrap keeps the locked hull on the mission markers.
    s.addDistressWreck(active, {wreck: {...setup.wreck, cargo: [{commodity: 'scrap', quantity: 1}], locked: true}});
    for (let slot = 0; slot < 2; slot++) addCrate(s, active, slot, scatter(s, active, slot, 3, 420), 'electronics');
    keepPods(s, active);
    return true;
}

// -------------------------------------------------------------------- pods
// `out` pods drift, `saved` pods are in the pilot's hold. The pickups are not
// saved, so a pod that is out and missing after a reload is put back.
const PODS = {
    'behind-bulkhead': ['passenger', 'engineer'],
    'someone-inside': ['inside'],
};
// Save the passenger's identity at pickup. The next 2 Hz check may be after
// a reload, when there are no live pickup IDs to tell the two pods apart.
export function boardDistressPod(player, active, pickup) {
    const key = pickup.distressPod, scene = active.scene;
    if (!PODS[scene?.id]?.includes(key) || scene[key] !== 'out') return;
    scene[key] = 'saved';
    if (scene.podFirst && key === 'passenger' && !scene.freed && player.currentTargetId === pickup.id)
        player.currentTargetId = wreckId(active);
}
const livePod = (s, active, key) => s.pickups?.find(p => p.distressEventId === active.id && p.distressPod === key && p.life > 0);
function podPoint(s, active, key) {
    return key === 'passenger' ? scatter(s, active, 2, 3, 420) : [active.position[0], active.position[1] + 34, active.position[2]];
}
function keepPods(s, active) {
    const {scene} = active;
    if (active.variant === 'wreck') scene.passenger ??= 'out';
    const keys = PODS[scene.id];
    let collected = active.survivors.rescued - keys.filter(key => scene[key] === 'saved').length;
    for (const key of keys) {
        if (scene[key] !== 'out' || livePod(s, active, key)) continue;
        if (collected > 0) {
            scene[key] = 'saved';
            collected--;
            continue;
        }
        const pod = s.spawnPickup?.('medicine', podPoint(s, active, key), 'distress', 1);
        if (!pod) continue;
        Object.assign(pod, {distressSurvivor: true, distressEventId: active.id, distressPod: key, life: 900});
    }
}
function releasePod(s, active, key, total) {
    active.scene[key] = 'out';
    active.survivors.total = total;
    keepPods(s, active);
    s.playWorldSound?.('eject', 1, ...active.position);
}

// Cutting needs the pilot alongside and nearly still.
function cutting(s, active) {
    const {player} = s.save;
    return distance(player.position, active.position) <= CUT_RANGE && Math.hypot(...player.velocity) <= DISTRESS_TRANSFER_SPEED;
}
function cut(s, active, limit) {
    const {scene} = active;
    if (scene.freed || !cutting(s, active)) return false;
    scene.work = Math.min(limit, (scene.work ?? 0) + .5);
    s.audio?.play?.('repair', .4);
    if (scene.work < limit) return false;
    return scene.freed = true;
}

const involve = (s, active, now) => {
    active.phase = 'involved';
    active.involvedAt = now;
    active.choices.help = 'accepted';
    active.progress.lastProgressAt = now;
};
const showMonitor = (s, active, now) => {
    active.progress.lastProgressAt = now;
    s.setDistressMonitor(active);
};

// ----------------------------------------------------------------- choices
// Undefined hands the choice back to the ordinary call.
export function chooseSituation(s, active, choice, now) {
    const id = situationOf(active);
    if (!id) return;
    const {scene} = active, {player} = s.save;
    if (id === 'behind-bulkhead' && ['cut', 'strip', 'accept'].includes(choice)) {
        if (active.phase !== 'discovered') return {ok: false};
        startCore(s, active, now);
        const pod = livePod(s, active, 'passenger');
        scene.podFirst = choice === 'strip' && !!pod;
        player.currentTargetId = scene.podFirst ? pod.id : wreckId(active);
    } else if (id === 'dump-ore' && choice === 'dump') {
        if (active.phase !== 'discovered') return {ok: false};
        const result = s.chooseDistress('help');
        if (!result.ok) return result;
        dropOre(s, active, haulers(s, active));
        s.retargetDistress(active);
    } else if (id === 'prize-crew' && choice === 'approach') {
        // Nothing happens yet. The scanner needs to get close first.
        const ship = prizeShip(s, active);
        if (active.phase !== 'discovered' || !ship) return {ok: false};
        scene.probe = true;
        player.currentTargetId = ship.id;
    } else if (id === 'prize-crew' && choice === 'release') {
        const ship = prizeShip(s, active);
        if (active.phase !== 'discovered' || active.progress.exposed || !scene.seen || scene.state || !ship) return {ok: false};
        scene.state = 'gone';
        ship.breakOffAt = now + 2;
        s.snapshotDistressActor(active, ship);
    } else if ((id === 'false-claim' || id === 'someone-inside') && choice === 'probe') {
        if (active.phase !== 'discovered') return {ok: false};
        scene.probe = true;
        player.currentTargetId = wreckId(active);
    } else if (id === 'false-claim' && choice === 'closer') {
        if (active.phase !== 'discovered' || !scene.seen) return {ok: false};
        scene.closer = true;
        player.currentTargetId = wreckId(active);
    } else if (id === 'false-claim' && ['show', 'sell'].includes(choice)) {
        if (active.phase !== 'discovered' || !scene.close) return {ok: false};
        if (choice === 'show') {
            scene.proven = true;
            s.unlockDistressWreck(active);
            const winner = distressSetup(active.variant, active.setup).actors.find(actor => actor.key === honestClaimant(active)).name;
            const {farewell} = distressEnding(active, 'settledSupport', {winner});
            s.finishDistress(active, 'settled', {reward: PROVEN_REWARD, message: withPay('claim-proven', PROVEN_REWARD), farewell});
            return {ok: true};
        }
        const result = s.chooseDistress(falseClaimant(active) === 'marrow' ? 'side-a' : 'side-b');
        if (!result.ok) return result;
        scene.sold = true;
        const {reputation} = player;
        reputation.independents = clamp((reputation.independents ?? 0) - 4, -100, 100);
    } else if (id === 'someone-inside' && ['truce', 'bury'].includes(choice)) {
        if (active.phase !== 'discovered' || !scene.seen) return {ok: false};
        if (choice === 'bury') return s.chooseDistress('negotiate');
        involve(s, active, now);
        openHatch(s, active, now);
        says(s, 'Rook Field', ['Unser Seil ist los. Beeil dich.', 'Our cable’s off. Hurry.']);
    } else if (id === 'relief-seals' && choice === 'relief') {
        const {containers} = distressSetup(active.variant, active.setup), {cargo} = player;
        if (active.phase !== 'involved' || active.progress.keep || raidersLeft(s, active)
            || (active.force && !active.progress.returnClear) || !recoveryCargo(active, s.save).complete) return {ok: false};
        for (const entry of containers) {
            cargo[entry.commodity] -= entry.quantity;
            if (cargo[entry.commodity] <= 0) delete cargo[entry.commodity];
        }
        (player.sealedCargo ??= []).push({missionId: `distress-relief-${scene.port}`,
            label: distressText(['Hilfsgüter', 'Relief cases']), units: containers.reduce((sum, entry) => sum + entry.quantity, 0), mass: 1});
        scene.relief = true;
        player.navTargetId = scene.port;
        const {farewell} = distressEnding(active, 'kept');
        s.finishDistress(active, 'salvaged', {message: situationEnding('relief-aboard').map(text => `${text} · ${scene.portName}`), farewell});
        return {ok: true};
    } else return;
    s.updateAssetWarmup?.(true);
    showMonitor(s, active, now);
    s.persistSave?.();
    return {ok: true};
}

// ------------------------------------------------------------------- ticks
// Runs at 2 Hz. True means the situation has taken over the call's own rules.
export function tickSituation(s, active, now) {
    const id = situationOf(active), {scene} = active;
    if (id === 'behind-bulkhead') {
        tickCore(s, active, now);
        return true;
    }
    const {player} = s.save;
    // A finding opens the channel once, as soon as no other panel is up.
    const found = key => {
        scene[key] = true;
        showMonitor(s, active, now);
        s.hailDistress(active);
    };
    if (id === 'dump-ore') {
        // A captain who can take no more drops the ore without asking.
        if (active.phase === 'involved' && !(scene.dumped && !scene.ore)) for (const ship of haulers(s, active)) {
            if (ship.hull >= ship.maxHull * ORE_PANIC || scene[oreKey(ship)]) continue;
            dropOre(s, active, [ship]);
            says(s, captainOf(ship.distressActor), ['Das halten wir nicht mehr aus. Ich werf das Erz ab!', 'We can’t take much more. I’m dropping the ore!']);
            s.retargetDistress(active);
            showMonitor(s, active, now);
        }
        return false;
    }
    if (id === 'prize-crew') {
        if (active.progress.exposed) {
            startPrize(s, active, now);
            tickPrize(s, active, now);
            return true;
        }
        const ship = prizeShip(s, active), away = distance(player.position, active.position);
        if (scene.state) {
            if (!ship) s.finishDistress(active, 'failed', {message: ['Die Bright Mercy ist gesprungen. Eine Rettungskapsel hat sie nicht ausgesetzt.',
                'The Bright Mercy has jumped. No escape pod came out.'], tone: 'danger'});
        } else if (s.ui?.adventure || !ship) return true;
        else if (!scene.seen && ship.scanned) found('seen');
        else if (active.progress.briefedAt && away < PRIZE_SPRING) s.exposeDistressTrap(active, now);
        else if (now - active.createdAt > 900 || away > 8000) s.abandonDistress(active, 'withdrawn');
        return true;
    }
    if (id === 'relief-seals') {
        // Leaving with a case aboard is an answer too.
        const away = distance(player.position, active.position);
        if (active.phase !== 'involved' || !scene.seen || active.progress.keep || away < (raidersLeft(s, active) ? 9000 : 5000)) return false;
        s.finishDistress(active, 'salvaged', distressEnding(active, 'kept'));
        return true;
    }
    if (id === 'false-claim' || id === 'someone-inside') {
        if (id === 'someone-inside' && active.progress.sided && !scene.until) {
            // With one crew driven off, the other lets go and the hatch is clear.
            const enemy = eventShips(s, active).find(ship => ship.distressRole !== 'pirate' && ship.hostile && !ship.surrendered && !ship.captured);
            if (enemy && distance(enemy.position, active.position) < 9000) return false;
            const ally = eventShips(s, active).find(ship => ship.distressRole !== 'pirate' && !ship.hostile);
            if (!ally) return false;
            openHatch(s, active, now);
            says(s, ally.name, ['Da klopft noch jemand an der Luke! Unser Seil ist los.', 'Someone’s still knocking at that hatch! Our cable’s off.']);
        }
        if (scene.until) {
            tickTruce(s, active, now);
            return true;
        }
        if (active.phase !== 'discovered' || s.ui?.adventure) return false;
        if (!scene.seen) {
            if (!s.save.world.combatWrecks?.[wreckId(active)]?.scanned) return false;
            player.currentTargetId = active.id;
            found('seen');
        } else if (id === 'false-claim' && !scene.close && distance(player.position, active.position) <= CUT_RANGE) {
            player.currentTargetId = active.id;
            found('close');
        }
    }
    return false;
}

// Shooting at one of two squabbling crews takes the other one's side. The
// pilot does not have to say so on the radio first.
export function situationHit(s, active, ship) {
    if (!['false-claim', 'someone-inside'].includes(situationOf(active)) || active.phase !== 'discovered' || ship.distressRole === 'pirate') return false;
    return s.chooseDistress(ship.distressActor === distressSetup(active.variant, active.setup).rival ? 'side-a' : 'side-b').ok;
}

function startCore(s, active, now) {
    involve(s, active, now);
    active.scene.until = now + CORE_SECONDS;
    active.scene.air = now + POD_AIR_SECONDS;
}
// The passenger swears the pod is fine. Its own gauge says otherwise once the
// pilot is near, and with the last of the air the passenger owns up.
function tickPod(s, active, now) {
    const {scene} = active, {engineer, passenger} = harborCrew(active);
    if (scene.passenger === 'saved' && scene.engineer === 'saved' && !scene.thanked) {
        scene.thanked = true;
        says(s, engineer, [`Wenn deine Kapsel das nächste Mal leckt, ${passenger}, dann sag es einfach.`, `Next time your pod’s leaking, ${passenger}, just say so.`]);
    }
    if (!scene.air || scene.passenger !== 'out') return;
    const pod = livePod(s, active, 'passenger');
    if (now >= scene.air) {
        scene.passenger = 'lost';
        if (pod) pod.life = 0;
        if (pod && s.save.player.currentTargetId === pod.id) s.save.player.currentTargetId = wreckId(active);
        s.ui?.pushEvent?.(distressText([`${passenger} antwortet nicht mehr.`, `${passenger} has stopped answering.`]), 'danger', 5600, t('DISTRESS UPDATE'));
        s.persistSave?.();
    } else if (!scene.leak && scene.air - now <= POD_AIR_LOW) {
        scene.leak = true;
        says(s, passenger, ['Na gut, ich hab gelogen. Ich krieg kaum noch Luft.', 'Okay, I lied. I’m almost out of air.']);
    } else if (!scene.leak && pod && distance(podPoint(s, active, 'passenger'), s.save.player.position) < POD_READ_RANGE) {
        scene.leak = true;
        const left = Math.round((scene.air - now) / 5) * 5;
        s.ui?.pushSensor?.(distressText([`Die Kapsel verliert Luft. Sie reicht noch etwa ${left} Sekunden.`, `The pod is losing air. About ${left} seconds left.`]), 'warning', 5600, t('SCAN RESULT'));
    }
}
function tickCore(s, active, now) {
    const {scene} = active;
    keepPods(s, active);
    if (!scene.until) {
        const taken = scene.passenger === 'saved' || [0, 1].some(slot => !s.save.world.combatWrecks?.[`${wreckId(active)}-c${slot}`]?.contents.length);
        if (taken || active.progress.briefedAt && distance(s.save.player.position, active.position) < 300 && !s.ui?.adventure) startCore(s, active, now);
        else if (now - active.createdAt > 1200) return s.abandonDistress(active, 'withdrawn');
        else return;
    }
    if (now >= scene.until) return breachCore(s, active);
    tickPod(s, active, now);
    if (cut(s, active, BULKHEAD_SECONDS)) {
        releasePod(s, active, 'engineer', 2);
        const {engineer} = harborCrew(active);
        s.ui?.pushEvent?.(distressText([`Die Tür ist offen. Hol die Kapsel mit ${engineer} an Bord.`, `The door is open. Pick up ${engineer}’s pod.`]), 'success', 4200, t('DISTRESS UPDATE'));
        s.persistSave?.();
    }
    if (!scene.warned && scene.until - now <= CORE_WARNING) {
        scene.warned = true;
        s.ui?.pushSensor?.(distressText([`Noch ${CORE_WARNING} Sekunden! Halte ${CORE_BLAST_RANGE} km Abstand zum Wrack.`, `${CORE_WARNING} seconds to detonation! Stay ${CORE_BLAST_RANGE} km clear of the wreck.`]), 'danger', 5200, t('DISTRESS UPDATE'));
        s.audio?.play?.('warning');
    }
    showMonitor(s, active, now);
}
function breachCore(s, active) {
    const {player} = s.save, at = [...active.position];
    for (const pod of s.pickups ?? []) if (pod.distressEventId === active.id && pod.life > 0) {
        pod.life = 0;
        if (player.currentTargetId === pod.id) player.currentTargetId = undefined;
    }
    s.renderer?.spawnExplosion?.(at, true, 3);
    s.playWorldSound?.('capitalExplosion', 1, ...at);
    removeProp(s, wreckId(active));
    const away = distance(player.position, at);
    if (away < CORE_BLAST_RANGE) s.damagePlayer?.(CORE_BLAST_DAMAGE * (1 - away / CORE_BLAST_RANGE), 'blast damage', true, {}, undefined, at);
    const saved = active.scene.passenger === 'saved' || active.scene.engineer === 'saved';
    s.finishDistress(active, saved ? 'rescued' : 'failed', {message: situationEnding(situationResult(active, 'rescued', s.save)), tone: saved ? 'success' : 'danger'});
}

// Ore falls astern, two crates from each freighter that lets go of its own.
const haulers = (s, active) => eventShips(s, active).filter(ship => ship.distressRole !== 'pirate');
const oreKey = ship => ship.distressActor.endsWith('1') ? 'oreA' : 'oreB';
function dropOre(s, active, ships) {
    const {scene} = active;
    for (const ship of ships) {
        const key = oreKey(ship);
        if (scene[key]) continue;
        scene[key] = scene.dumped = true;
        scene.ore = (scene.ore ?? 0) + 2;
        const goal = ship.destination ?? ship.position;
        const back = [ship.position[0] - goal[0], ship.position[2] - goal[2]], length = Math.hypot(...back) || 1;
        for (let i = 0; i < 2; i++) {
            const reach = 70 + i * 90, side = i ? 24 : -24;
            addCrate(s, active, i * 2 + Number(key === 'oreB'), [ship.position[0] + back[0] / length * reach + side, ship.position[1] - 12, ship.position[2] + back[1] / length * reach], 'ore');
        }
    }
}
const oreCrates = (s, active) => Object.values(s.save.world.combatWrecks ?? {}).filter(w => w.distressEventId === active.id && w.contents.length);

// Everyone but the first pilot of each flight would rather have the ore.
export function situationTarget(s, active, ship) {
    const {scene} = active;
    if (scene?.dumped) {
        if (ship.breakOffAt) return true;
        const slot = Number(ship.distressActor.split('-').at(-1)) - Number(ship.distressActor.startsWith('cutlass'));
        const size = active.force?.tier >= 2 ? 3 : 2;
        if (!(slot % size)) return false;
        const claimed = new Set(s.ships.filter(other => other !== ship && other.distressCrate && other.hull > 0 && !other.breakOffAt).map(other => other.distressCrate));
        const crate = oreCrates(s, active).filter(w => !claimed.has(w.id))
            .sort((a, b) => distance(a.position, ship.position) - distance(b.position, ship.position))[0];
        ship.distressCrate = crate?.id;
        if (!crate) return false;
        ship.distressTargetId = ship.targetId = undefined;
        ship.destination = [...crate.position];
        return true;
    }
    if (scene?.id === 'someone-inside' && scene.until && ship.distressActor.split('-').at(-1) !== '0') {
        // The rest of the flight goes for the crews at the hatch.
        const crew = eventShips(s, active).filter(other => other.distressRole !== 'pirate')
            .sort((a, b) => distance(a.position, ship.position) - distance(b.position, ship.position))[0];
        if (!crew) return false;
        ship.distressTargetId = crew.id;
        return true;
    }
    return false;
}

// Once per simulation step: a crate changes hands as the looter passes it, and
// the prize crew quits on the hit that breaks them. Both are too fast for 2 Hz.
export function stepSituation(s, active) {
    const {scene} = active ?? {};
    if (!scene || active.phase !== 'involved') return;
    if (scene.dumped) for (const ship of s.ships) {
        if (!ship.distressCrate || ship.distressEventId !== active.id || ship.hull <= 0 || ship.breakOffAt || ship.distressTargetId) continue;
        const crate = s.save.world.combatWrecks[ship.distressCrate];
        if (!crate || distance(crate.position, ship.position) > 45) continue;
        ship.distressOre = Number(crate.id.split('-c').at(-1)) + 1;
        ship.distressCrate = undefined;
        removeProp(s, crate.id);
        const now = nowOf(s), {player} = s.save;
        const away = [ship.position[0] - player.position[0], ship.position[2] - player.position[2]], length = Math.hypot(...away) || 1;
        Object.assign(ship, {breakOffAt: now + 4, holdFire: true, pursuitHoldFire: true, targetId: undefined,
            destination: [ship.position[0] + away[0] / length * 4000, ship.position[1] + 120, ship.position[2] + away[1] / length * 4000]});
        showMonitor(s, active, now);
    }
    if (scene.id === 'prize-crew' && scene.until && !scene.state) {
        const ship = s.ships.find(other => other.distressEventId === active.id && other.distressActor === 'mercy');
        if (ship?.hull > 0 && ship.hull <= ship.maxHull * PRIZE_HULL) freePrize(s, active, ship);
    }
}

// A looter shot down with a crate aboard drops it again.
export function situationDefeat(s, active, ship) {
    if (!active.scene || !ship.distressOre) return;
    addCrate(s, active, ship.distressOre - 1, ship.position, 'ore');
    ship.distressOre = undefined;
}

// ------------------------------------------------------------- Bright Mercy
function runPrize(s, active, ship) {
    const {player} = s.save;
    const away = [ship.position[0] - player.position[0], ship.position[2] - player.position[2]], length = Math.hypot(...away) || 1;
    Object.assign(ship, {hostile: true, authorizedTarget: true, noSurrender: true, standingDown: false, poweredDown: false, bountyValue: 0,
        destination: [ship.position[0] + away[0] / length * 12000, ship.position[1] + 300, ship.position[2] + away[1] / length * 12000]});
}
const prizeShip = (s, active) => eventShips(s, active).find(ship => ship.distressActor === 'mercy');
export function startPrize(s, active, now) {
    const {scene} = active;
    if (situationOf(active) !== 'prize-crew' || scene.until) return;
    const ship = prizeShip(s, active);
    if (!ship) return;
    scene.until = now + PRIZE_SECONDS;
    runPrize(s, active, ship);
    s.save.player.currentTargetId = ship.id;
    s.ui?.pushSensor?.(distressText(situationReading(active)), 'danger', 6200, t('SCAN RESULT'));
}
// A reload rebuilds the ship as a parked caller.
export function restoreSituationShip(s, active, ship) {
    if (active.scene?.id === 'prize-crew' && active.scene.until && !active.scene.state && ship.distressActor === 'mercy') runPrize(s, active, ship);
}
function freePrize(s, active, ship) {
    active.scene.state = 'freed';
    const pod = launchPod(s, ship);
    pod.name = distressText(['Entführer', 'Hijackers']);
    pod.recognitionName = 'Bright Mercy hijackers';
    pod.bonus = PRIZE_BOUNTY;
    Object.assign(ship, {hostile: false, authorizedTarget: false, standingDown: true, targetId: undefined, destination: [...ship.position]});
    if (s.save.player.currentTargetId === ship.id) s.save.player.currentTargetId = undefined;
    s.ui?.pushEvent?.(distressText(['Feuer einstellen! Die Crew hat die Bright Mercy zurück.',
        'Cease fire! The crew has taken back the Bright Mercy.']), 'success', 5600, t('DISTRESS UPDATE'));
    s.persistSave?.();
}
function tickPrize(s, active, now) {
    const {scene} = active, ship = prizeShip(s, active);
    if (ship) active.position = [...ship.position];
    const lost = state => {
        scene.state = state;
        s.ui?.pushEvent?.(distressText(situationEnding('prize-' + (state === 'gone' ? 'escaped' : 'destroyed'))), 'danger', 5600, t('DISTRESS UPDATE'));
    };
    if (!ship && !scene.state) {
        lost('dead');
        const {reputation} = s.save.player;
        reputation.concord = clamp((reputation.concord ?? 0) - 5, -100, 100);
    } else if (ship && !scene.state && now >= scene.until) {
        // The jump itself runs through the shared departure.
        lost('gone');
        ship.breakOffAt = now;
        s.snapshotDistressActor(active, ship);
    } else if (ship && scene.state === 'freed') ship.destination = [...ship.position];
    showMonitor(s, active, now);
    if (!raidersLeft(s, active)) {
        if (scene.state === 'freed') s.finishDistress(active, 'rescued', {reward: PRIZE_REWARD, message: withPay('prize-freed', PRIZE_REWARD)});
        else if (scene.state) s.finishDistress(active, 'failed', {tone: 'info'});
    } else if (now - active.involvedAt > 600) s.abandonDistress(active, 'withdrawn');
}

// --------------------------------------------------------- Meridian Spindle
function openHatch(s, active, now) {
    active.scene.until = now + AIR_SECONDS;
    s.save.player.currentTargetId = wreckId(active);
}
function tickTruce(s, active, now) {
    const {scene} = active;
    const crews = eventShips(s, active).filter(ship => ship.distressRole !== 'pirate' && !ship.hostile);
    keepPods(s, active);
    if (!scene.freed && now >= scene.until)
        return s.finishDistress(active, 'failed', {message: situationEnding('truce-late'), tone: 'danger'});
    if (cut(s, active, HATCH_SECONDS)) {
        releasePod(s, active, 'inside', 1);
        s.ui?.pushEvent?.(distressText(['Die Luke ist offen. Hol die Rettungskapsel an Bord.', 'The hatch is open. Pick up the escape pod.']), 'success', 4200, t('DISTRESS UPDATE'));
        s.persistSave?.();
    }
    if (active.force && scene.work >= 3) active.force.start ??= now + 2;
    // Both crews carry guns and use them on whoever is closest.
    const raiders = eventShips(s, active).filter(ship => ship.distressRole === 'pirate' && !ship.breakOffAt && !ship.poweredDown);
    for (const ship of crews) {
        const foe = raiders.filter(other => distance(other.position, ship.position) < 1500)
            .sort((a, b) => distance(a.position, ship.position) - distance(b.position, ship.position))[0];
        ship.distressAlly = !!foe;
        ship.distressTargetId = foe?.id;
        ship.standingDown = !foe;
        if (!foe) ship.destination = [...ship.position];
    }
    showMonitor(s, active, now);
    if (scene.inside === 'saved' && !raidersLeft(s, active)) {
        const reward = crews.length * TRUCE_REWARD;
        s.unlockDistressWreck(active);
        s.finishDistress(active, 'rescued', {reward, message: reward ? withPay('truce-freed', reward) : situationEnding('truce-freed')});
    } else if (now - active.createdAt > 1200 || distance(active.position, s.save.player.position) > 8000) s.abandonDistress(active, 'withdrawn');
}

// ------------------------------------------------------------------ results
export function situationLoot(s, active) {
    const {scene} = active;
    if (situationOf(active) !== 'relief-seals' || scene.cases > 1) return;
    scene.seen = true;
    scene.cases = (scene.cases ?? 0) + 1;
    // The seal is on the first case, the list is in the second.
    s.ui?.pushSensor?.(distressText(scene.cases > 1 ? DOSE_LIST : situationReading(active)), 'info', 6200, t('SCAN RESULT'));
    if (active.phase !== 'discovered') return;
    // Picking up a case is as good as saying yes.
    const now = nowOf(s);
    involve(s, active, now);
    active.progress.keep = false;
    if (active.force) active.force.start = now + 4;
}
const oreLost = (active, save) => active.scene?.dumped ? (active.scene.ore ?? ORE_CRATES) - oreLeft(active, save) : 0;
export const convoyReward = (active, save, reward) => Math.max(0, reward - oreLost(active, save) * ORE_PENALTY);
// Say what became of the ore next to the smaller payment.
export const convoyMessage = (active, save, reward) => oreLost(active, save) > 0 ? withPay('ore-lost', reward) : undefined;
export const supportReward = (active, reward) => active.scene?.sold ? SILENCE_REWARD : reward;

// The key the journal, the news and later visits read.
export function situationResult(active, outcome, save) {
    const {scene} = active;
    switch (situationOf(active)) {
        case 'behind-bulkhead':
            if (!scene.until) return;
            if (scene.engineer === 'saved') return scene.passenger === 'saved' ? 'crew-freed' : 'engineer-freed';
            return scene.passenger === 'saved' ? 'pod-saved' : 'nobody-saved';
        case 'dump-ore':
            return scene.dumped && outcome === 'rescued' ? oreLost(active, save) > 0 ? 'ore-lost' : 'ore-kept' : undefined;
        case 'prize-crew':
            if (scene.state === 'freed') return outcome === 'rescued' ? 'prize-freed' : undefined;
            return scene.state === 'dead' ? 'prize-destroyed' : scene.until || scene.seen ? 'prize-escaped' : undefined;
        case 'false-claim':
            return scene.proven ? 'claim-proven' : scene.sold && outcome === 'settled' ? 'claim-sold' : undefined;
        case 'someone-inside':
            if (scene.inside === 'saved') return 'truce-freed';
            if (scene.until) return scene.freed ? undefined : 'truce-late';
            // The knocking was real, whether or not the pilot went to look.
            return scene.seen || outcome === 'settled' ? 'left-inside' : undefined;
        case 'relief-seals':
            if (scene.relief) return 'relief-aboard';
            return !scene.seen ? undefined : outcome === 'returned' ? 'seals-returned' : ['salvaged', 'withdrawn'].includes(outcome) ? 'seals-kept' : undefined;
    }
}
export function situationPeople(active) {
    const {scene} = active;
    if (scene?.id === 'behind-bulkhead') return [
        ...(scene.engineer === 'saved' ? [{key: 'engineer', name: crewName(active), role: 'engineer', vessel: 'Cold Harbor'}] : []),
        ...(scene.passenger === 'saved' ? [{key: 'passenger', name: crewName(active, 1), role: 'crew', vessel: 'Cold Harbor'}] : [])];
    if (scene?.id === 'someone-inside' && scene.inside === 'saved')
        return [{key: 'inside', name: crewName(active), role: 'crew', vessel: 'Meridian Spindle'}];
    return [];
}
const RESCUES = new Set(['crew-freed', 'engineer-freed', 'pod-saved', 'prize-freed', 'truce-freed']);
export function closeSituation(s, active, ending) {
    if (!active.scene) return;
    if (RESCUES.has(ending)) recordDeed(s, 'rescue', active.caller);
    for (const pod of s.pickups ?? []) if (pod.distressEventId === active.id && pod.distressPod) {
        pod.life = 0;
        if (s.save.player.currentTargetId === pod.id) s.save.player.currentTargetId = undefined;
    }
    for (const ship of s.ships) if (ship.distressEventId === active.id) ship.distressAlly = false;
}

// Docking at the port on the seals hands the cases over.
export function deliverRelief(s) {
    const {player, world} = s.save, port = player.dockedAt;
    const mine = item => item.missionId === `distress-relief-${port}`;
    const cases = (player.sealedCargo ?? []).filter(mine);
    if (!port || !cases.length || !LOCATIONS[port]) return;
    const units = cases.reduce((sum, item) => sum + Math.max(0, Number(item.units) || 0), 0), now = nowOf(s), {faction} = LOCATIONS[port];
    player.sealedCargo = player.sealedCargo.filter(item => !mine(item));
    player.credits += RELIEF_REWARD;
    recordSortieCredit(s.save, RELIEF_REWARD, 'rescues');
    if (Number.isFinite(player.reputation?.[faction])) player.reputation[faction] = clamp(player.reputation[faction] + 3, -100, 100);
    const shelf = world.market?.[port]?.medicine;
    if (Number.isFinite(shelf?.supply)) {
        shelf.supply += units;
        shelf.lastPrice = marketPrice(port, 'medicine', shelf, world.seed, world.economyClock, world);
    }
    s.ui?.pushEvent?.(distressText(withPay('relief-delivered', RELIEF_REWARD)), 'success', 5600, t('DISTRESS UPDATE'));
    s.audio?.play?.('reward');
    return {id: `distress-relief-${Math.floor(now)}`, variant: 'jettison', setup: 1, outcome: 'returned', at: now, reward: RELIEF_REWARD,
        situation: 'relief-seals', ending: 'relief-delivered', rescued: []};
}
