import { isFreeForAll, MAX_PILOTS, pilotLimit, TEAM_SIZES } from './matchCapacity.js';
import { defaultRole, isQuickMode, MATCH_ROLES, QUICK_KILL_POINTS, roleFit } from './matchRoles.js';
import { DRIFT_FINISH, RAID_MINUTES } from './driftRules.js';
import { DRIFT_INTEL, DRIFT_TOOLS } from './driftHangar.js';
import { validPaint } from './matchPaint.js';
import { newToken } from './peerSignal.js';
import { ARENA_SITE_IDS } from '../arenaSites.js';
import { SHIPS } from '../data.js';
import { BOT_CHARACTERS, BOT_DIFFICULTIES, BOT_SEATS } from './botProfiles.js';
import { createPilotFitting, MULTIPLAYER_STARTER_IDS } from './pilotFitting.js';
import {
    MULTIPLAYER_DEATH_CREDITS, multiplayerKillPoints, multiplayerScorePreview, multiplayerShopFor,
    purchaseMultiplayerEquipment, purchaseMultiplayerHull, starterMultiplayerFit, STARTER_GEAR,
} from './matchShop.js';

export { MULTIPLAYER_DEATH_CREDITS, MULTIPLAYER_STARTER_IDS };
export const MULTIPLAYER_MODES = Object.freeze(['ffa', 'teams', 'blackbox', 'drift', 'quick-dm', 'quick-tdm']);
export const MULTIPLAYER_TEAMS = Object.freeze(['red', 'blue']);
export const MULTIPLAYER_DURATIONS = Object.freeze([5, 10]);
export const DEFAULT_MULTIPLAYER_SETTINGS = Object.freeze({
    mode: 'ffa', teamSize: 2, durationMinutes: 5, friendlyFire: false, siteId: 'verge-lanes',
});

const slots = Array.from({ length: MAX_PILOTS }, (_, i) => i);
const fail = code => ({ ok: false, code });
const pass = fields => ({ ok: true, code: 'ok', ...fields });
const validPlayerId = id => typeof id === 'string' && id.length > 0 && id.length <= 64;
const pilotName = (name, slot) => (typeof name === 'string' && name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24))
    || `Pilot ${slot + 1}`;
const legalSettings = settings => MULTIPLAYER_MODES.includes(settings.mode)
    && TEAM_SIZES.includes(settings.teamSize)
    && (settings.mode === 'drift' ? settings.durationMinutes===RAID_MINUTES : MULTIPLAYER_DURATIONS.includes(settings.durationMinutes))
    && typeof settings.friendlyFire === 'boolean'
    && ARENA_SITE_IDS.includes(settings.siteId);

function settingsWithPatch(settings, patch) {
    const next = { ...settings };
    for (const key of Object.keys(next)) if (Object.hasOwn(patch, key)) next[key] = patch[key];
    if (isQuickMode(next.mode)) next.friendlyFire = false;
    if (next.mode === 'drift') {
        if (patch.driftPractice===true) next.driftPractice=true;
        next.durationMinutes = RAID_MINUTES;
        next.siteId = 'mourning-carrier';
    }
    return legalSettings(next) ? Object.freeze(next) : null;
}

function clearPilotRound(pilot) {
    pilot.shipId = MATCH_ROLES[pilot.roleId]?.shipId ?? pilot.starterShipId;
    pilot.outfitting = pilot.roleId ? roleFit(pilot.roleId) : starterMultiplayerFit(pilot.shipId, pilot.starterGear);
    pilot.starterReady = Boolean(pilot.bot);
    pilot.ownedFits = new Map([[pilot.shipId, pilot.outfitting]]);
    pilot.spareEquipment = new Map();
    pilot.paidMounts = new Set();
    pilot.credits = 0;
    pilot.score = 0;
    pilot.kills = 0;
    pilot.assists = pilot.saves = pilot.deliveries = 0;
    pilot.loss = undefined;
    pilot.radioAt = 0;
    pilot.again = false;
    pilot.sortie = undefined;
    pilot.away = false;
    pilot.deaths = 0;
    pilot.life = 0;
    pilot.pointsByLife = [];
    pilot.actor = null;
    pilot.alive = false;
}

function killValue(pilot) {
    return pilot.roleId ? QUICK_KILL_POINTS : multiplayerKillPoints(pilot.shipId, pilot.outfitting);
}

function spawnPilot(pilot) {
    // The cockpit can cycle fire groups during a life. Restore the preset on relaunch.
    if (pilot.roleId) pilot.outfitting.loadouts[pilot.shipId].fireGroups.activeGroup = 'ALL';
    const fitting = createPilotFitting(pilot.shipId, pilot.outfitting);
    pilot.life += 1;
    pilot.pointsByLife[pilot.life] = killValue(pilot);
    pilot.actor = {
        ...fitting.player, stats: fitting.stats, id: pilot.id, team: pilot.team, life: pilot.life,
        position: [0, 0, 0], velocity: [0, 0, 0], rotation: [0, 0, 0, 1], angularVelocity: [0, 0, 0],
        throttle: 0, variant: SHIPS[pilot.shipId].variant, targetId: null,
    };
    pilot.alive = true;
    return pilot.actor;
}

function pilotSnapshot(pilot, viewer, drift) {
    const { id, name, slot, team, starterShipId, shipId, credits, score, kills, deaths, connected, alive, life } = pilot;
    // The Drift has no score table. A public seat needs the hull and paint
    // for warmup, never another pilot’s equipped modules or recovered items.
    if(drift) return {
        id,name,slot,team,shipId,connected,alive,life,paint:pilot.paint??0,
        away:pilot.away,starterReady:pilot.starterReady,bot:pilot.bot?true:undefined,
        starterShipId:id===viewer?starterShipId:undefined,
        starterGear:id===viewer?{...pilot.starterGear}:undefined,
        sortie:pilot.sortie && (id===viewer ? { ...pilot.sortie,cargo:[...pilot.sortie.cargo],intel:[...pilot.sortie.intel] }
            : {outcome:pilot.sortie.outcome}),
    };
    const points = alive ? pilot.pointsByLife[life] : killValue(pilot);
    return {
        id, name, slot, team, shipId, credits, score, kills, deaths, connected, alive, life,
        paint: pilot.paint ?? 0,
        again:pilot.again, assists:pilot.assists, saves:pilot.saves, deliveries:pilot.deliveries, loss:pilot.loss, away:pilot.away,
        ...(pilot.roleId ? { roleId: pilot.roleId, starterShipId: shipId } : { starterShipId, starterGear: { ...pilot.starterGear } }),
        starterReady: pilot.starterReady,
        ...(pilot.bot ? { bot: { ...pilot.bot } } : {}),
        ...multiplayerScorePreview(points),
    };
}

function scoreLeaders(rows) {
    const highScore = Math.max(...rows.map(row => row.score));
    return rows.filter(row => row.score === highScore).map(row => row.id);
}

class MultiplayerMatch {
    constructor(hostId, hostName, settings, seed) {
        this.hostId = hostId;
        this.seed = Number.isInteger(seed) ? seed >>> 0 : 1;
        this.round = 0;
        this.phase = 'lobby';
        this.settings = settings;
        this.players = new Map();
        this.remainingSeconds = 0;
        this.result = null;
        this.addPlayer(hostId, hostName);
    }

    get quick() { return isQuickMode(this.settings.mode); }
    get drift() { return this.settings.mode === 'drift'; }

    // Wardens have ordinary combat actors but no network seat or hangar.
    addRaider(seatId, name, rival = false, difficulty = 'novice') {
        const {characterId} = BOT_SEATS[seatId];
        const profile = BOT_CHARACTERS[characterId];
        const pilot = { id:'bot:'+seatId, slot:this.players.size, name, team:rival ? null : 'talons', connected:true,
            bot:{characterId,difficulty}, starterShipId:rival && seatId==='latch' ? 'speedster' : profile.starterShipId,
            starterGear:rival ? {guns:null,utility:'recovery-shield'} : {...profile.starterGear} };
        clearPilotRound(pilot);
        if (rival) pilot.sortie={cargo:[],outcome:null,intel:[],tool:null,toolUsed:false};
        this.players.set(pilot.id,pilot);
    }

    driftReady(id, {shipId,gear,ready,tool=null,intel=[],paint=null}) {
        const pilot=this.players.get(id);
        if (!this.drift || this.phase !== 'lobby' || !pilot?.connected || pilot.bot
            || !['wayfarer','scrapper','speedster'].includes(shipId) || !gear
            || (tool!==null && (typeof tool!=='string' || !Object.hasOwn(DRIFT_TOOLS,tool)))
            || !Array.isArray(intel) || intel.length>Object.keys(DRIFT_INTEL).length
            || !intel.every(key=>typeof key==='string' && Object.hasOwn(DRIFT_INTEL,key))
            || !Object.entries(STARTER_GEAR).every(([slot,ids])=>gear[slot]===null || ids.includes(gear[slot])))
            return fail('invalid-starter');
        pilot.driftKit={tool,intel:[...new Set(intel)]};
        if(paint==='recorder'){
            if(pilot.paint!==DRIFT_FINISH)pilot.basePaint=pilot.paint;
            pilot.paint=DRIFT_FINISH;
        }else if(pilot.paint===DRIFT_FINISH)pilot.paint=pilot.basePaint??0;
        pilot.starterShipId=shipId;
        pilot.starterGear={guns:gear.guns,utility:gear.utility};
        clearPilotRound(pilot);
        pilot.starterReady=ready===true;
        return pass();
    }

    checkEvacuation() {
        if (this.drift && this.phase==='playing' && !this.connectedHumans().some(p=>p.alive)) this.finish('evacuated');
    }

    addPlayer(id, name) {
        if (!validPlayerId(id) || id.startsWith('bot:')) return fail('invalid-player');
        return this.addPilot(id, name);
    }

    addPilot(id, name, bot) {
        if (this.phase !== 'lobby') return fail('lobby-closed');
        if (this.players.has(id)) return fail('already-joined');
        if (this.players.size >= pilotLimit(this.settings)) return fail('lobby-full');
        const used = new Set(Array.from(this.players.values(), pilot => pilot.slot));
        const slot = slots.find(value => !used.has(value));
        if (slot === undefined) return fail('lobby-full');
        const team = this.drift ? (this.settings.friendlyFire ? null : 'crew') : !isFreeForAll(this.settings.mode) ? this.availableTeam() : null;
        const character = bot && BOT_CHARACTERS[bot.characterId];
        const pilot = { id, name: pilotName(name, slot), slot, team, connected: true, bot,
            roleId: this.quick ? defaultRole(bot?.characterId) : undefined,
            starterShipId: character?.starterShipId ?? MULTIPLAYER_STARTER_IDS[0],
            starterGear: { guns: null, utility: null, ...character?.starterGear } };
        clearPilotRound(pilot);
        this.players.set(id, pilot);
        return pass();
    }

    addBot(hostId, seatId) {
        if (hostId !== this.hostId) return fail('host-only');
        if (this.drift || typeof seatId !== 'string' || !Object.hasOwn(BOT_SEATS, seatId)) return fail('unknown-bot');
        const { characterId, name } = BOT_SEATS[seatId];
        return this.addPilot('bot:' + seatId, name, { characterId, difficulty: 'veteran' });
    }

    fillBotSeats(hostId) {
        if (hostId !== this.hostId) return fail('host-only');
        if (this.phase !== 'lobby' || this.drift) return fail('lobby-closed');
        for (const seatId of Object.keys(BOT_SEATS)) {
            if (this.players.size >= pilotLimit(this.settings)) break;
            if (!this.players.has('bot:' + seatId)) this.addBot(hostId, seatId);
        }
        return pass();
    }

    removeBot(hostId, id) {
        if (hostId !== this.hostId) return fail('host-only');
        if (this.phase !== 'lobby') return fail('lobby-closed');
        if (!this.players.get(id)?.bot) return fail('unknown-bot');
        return this.removePlayer(id);
    }

    setBotDifficulty(hostId, id, difficulty) {
        if (hostId !== this.hostId) return fail('host-only');
        if (this.phase !== 'lobby') return fail('lobby-closed');
        const bot = this.players.get(id)?.bot;
        if (!bot || !BOT_DIFFICULTIES.includes(difficulty)) return fail('unknown-bot');
        bot.difficulty = difficulty;
        return pass();
    }

    setBotTeam(hostId, id, team) {
        if (hostId !== this.hostId) return fail('host-only');
        if (!this.players.get(id)?.bot) return fail('unknown-bot');
        return this.setTeam(id, team);
    }

    removePlayer(id) {
        const pilot = this.players.get(id);
        if (!pilot?.connected) return fail('unknown-player');
        if (id === this.hostId) {
            this.phase = 'closed';
            for (const member of this.players.values()) this.disconnectPilot(member);
        } else if (this.phase === 'lobby') {
            this.players.delete(id);
        } else {
            this.disconnectPilot(pilot);
            if (this.drift) this.checkEvacuation();
            else if (this.phase === 'playing') {
                const connected = this.connectedPlayers();
                const teams = new Set(connected.map(member => member.team));
                if (connected.length < 2 || (!isFreeForAll(this.settings.mode) && teams.size < 2))
                    this.finish('players-left');
            }
        }
        return pass();
    }

    disconnectPilot(pilot) {
        pilot.connected = false;
        pilot.alive = false;
        pilot.actor = null;
    }

    connectedPlayers() {
        return [...this.players.values()].filter(pilot => pilot.connected);
    }

    connectedHumans() {
        return this.connectedPlayers().filter(pilot => !pilot.bot);
    }

    availableTeam() {
        const members = this.connectedPlayers();
        const red = members.filter(pilot => pilot.team === 'red').length;
        const blue = members.filter(pilot => pilot.team === 'blue').length;
        return red <= blue ? 'red' : 'blue';
    }

    configure(id, patch) {
        if (id !== this.hostId) return fail('host-only');
        if (this.phase !== 'lobby') return fail('lobby-closed');
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return fail('invalid-settings');
        // Switching a large free-for-all to teams must keep every occupied seat.
        const minSide = Math.ceil(this.players.size / 2);
        if (patch.mode && !isFreeForAll(patch.mode) && !Object.hasOwn(patch, 'teamSize') && minSide > this.settings.teamSize)
            patch = { ...patch, teamSize: minSide };
        const next = settingsWithPatch(this.settings, patch);
        if (next && this.players.size > pilotLimit(next)) return fail('lobby-full');
        if (!next || next.mode==='drift' && !this.drift) return fail('invalid-settings');
        if (this.drift) {
            if (Object.keys(patch).some(key=>key!=='friendlyFire')) return fail('invalid-settings');
            for (const pilot of this.connectedHumans()) {
                pilot.team=next.friendlyFire ? null : 'crew';
                pilot.starterReady=false;
            }
        }
        if (next.mode === this.settings.mode && next.teamSize < this.settings.teamSize && !isFreeForAll(next.mode)) {
            for (const team of MULTIPLAYER_TEAMS) {
                const side = this.connectedPlayers().filter(p => p.team === team);
                for (const extra of side.slice(next.teamSize)) extra.team = this.availableTeam();
            }
        }
        if (next.mode !== this.settings.mode) {
            for (const [index, pilot] of this.connectedPlayers().entries()) {
                pilot.team = isFreeForAll(next.mode) ? null : MULTIPLAYER_TEAMS[index % MULTIPLAYER_TEAMS.length];
                if (this.quick || isQuickMode(next.mode)) {
                    // Preserve the classic starter and gear when trying a role.
                    pilot.roleId = isQuickMode(next.mode) ? pilot.roleId ?? defaultRole(pilot.bot?.characterId) : undefined;
                    clearPilotRound(pilot);
                }
            }
        }
        this.settings = next;
        return pass();
    }

    selectPaint(id, paint) {
        if (this.phase !== 'lobby') return fail('lobby-closed');
        const pilot = this.players.get(id);
        if (!pilot?.connected || pilot.bot) return fail('unknown-player');
        if (!validPaint(paint)) return fail('invalid-paint');
        pilot.paint = paint;
        return pass();
    }

    selectRole(id, roleId) {
        if (this.phase !== 'lobby') return fail('lobby-closed');
        const pilot = this.players.get(id);
        if (!pilot?.connected || pilot.bot) return fail('unknown-player');
        if (!this.quick || typeof roleId !== 'string' || !Object.hasOwn(MATCH_ROLES, roleId)) return fail('invalid-starter');
        pilot.roleId = roleId;
        clearPilotRound(pilot);
        pilot.starterReady = true;
        return pass();
    }

    selectStarter(id, shipId) {
        if (this.quick) return fail('invalid-starter');
        if (this.phase !== 'lobby') return fail('lobby-closed');
        const pilot = this.players.get(id);
        if (!pilot?.connected) return fail('unknown-player');
        if (!MULTIPLAYER_STARTER_IDS.includes(shipId)) return fail('invalid-starter');
        if (pilot.starterShipId === shipId) return pass();
        pilot.starterShipId = shipId;
        clearPilotRound(pilot);
        return pass();
    }

    selectStarterGear(id, slot, itemId) {
        if (this.quick) return fail('invalid-starter-gear');
        if (this.phase !== 'lobby') return fail('lobby-closed');
        const pilot = this.players.get(id);
        if (!pilot?.connected) return fail('unknown-player');
        if (typeof slot !== 'string' || !Object.hasOwn(STARTER_GEAR, slot)
            || (itemId !== null && !STARTER_GEAR[slot].includes(itemId)))
            return fail('invalid-starter-gear');
        if (pilot.starterGear[slot] === itemId) return pass();
        pilot.starterGear[slot] = itemId;
        clearPilotRound(pilot);
        return pass();
    }

    confirmStarter(id, ready = true) {
        if (this.phase !== 'lobby') return fail('lobby-closed');
        const pilot = this.players.get(id);
        if (!pilot?.connected) return fail('unknown-player');
        pilot.starterReady = ready;
        return pass();
    }

    setTeam(id, team) {
        if (this.phase !== 'lobby') return fail('lobby-closed');
        if (isFreeForAll(this.settings.mode)) return fail('not-team-mode');
        const pilot = this.players.get(id);
        if (!pilot?.connected) return fail('unknown-player');
        if (team !== null && !MULTIPLAYER_TEAMS.includes(team)) return fail('unknown-team');
        if (team !== null && this.connectedPlayers().filter(member => member.id !== id && member.team === team).length >= this.settings.teamSize)
            return fail('team-full');
        pilot.team = team;
        return pass();
    }

    hasEnoughPilots() {
        const members = this.connectedPlayers();
        if (this.drift) return this.connectedHumans().length>0;
        if (isFreeForAll(this.settings.mode)) return members.length >= 2;
        return MULTIPLAYER_TEAMS.every(team => members.filter(pilot => pilot.team === team).length === this.settings.teamSize);
    }

    canStart() {
        return this.phase === 'lobby' && this.hasEnoughPilots() && this.connectedPlayers().every(pilot => pilot.starterReady);
    }

    start(id) {
        if (id !== this.hostId) return fail('host-only');
        if (this.phase !== 'lobby') return fail('lobby-closed');
        if (!this.hasEnoughPilots()) return fail('not-enough-pilots');
        if (!this.canStart()) return fail('loadouts-not-ready');
        this.phase = 'playing';
        this.round += 1;
        if (this.drift) {
            this.runId=newToken();
            const pilots=this.connectedHumans();
            for (const p of pilots) p.sortie={cargo:[],outcome:null,tool:p.driftKit?.tool??null,toolUsed:false,intel:[...p.driftKit?.intel??[]]};
            if (pilots.length<3) this.addRaider('latch','Latch',true);
            if (pilots.length===1) this.addRaider('flint','Flint',true);
            this.addRaider('wisp','Kite',false,'veteran');
            this.addRaider('brick','Rook');
            this.addRaider('quill','Quill',false,'veteran');
            this.addRaider('comet','Comet',false,'veteran');
        }
        this.deliveries = {red:0,blue:0};
        this.remainingSeconds = this.settings.mode==='blackbox' ? 0 : this.settings.durationMinutes * 60;
        return pass({ actors: this.connectedPlayers().map(spawnPilot) });
    }

    tick(dtSeconds) {
        if (this.phase !== 'playing' || !Number.isFinite(dtSeconds) || dtSeconds <= 0) return false;
        if(this.settings.mode==='blackbox')return false;
        this.remainingSeconds = Math.max(0, this.remainingSeconds - dtSeconds);
        if (this.remainingSeconds > 1e-8) return false;
        this.remainingSeconds = 0;
        this.finish('time');
        return true;
    }

    teamStandings() {
        if (this.drift || isFreeForAll(this.settings.mode)) return [];
        return MULTIPLAYER_TEAMS.map(id => {
            const standings = { id, score: 0, kills: 0, deaths: 0 };
            for (const pilot of this.players.values()) {
                if (pilot.team !== id) continue;
                standings.score += pilot.score;
                standings.kills += pilot.kills;
                standings.deaths += pilot.deaths;
            }
            if(this.settings.mode==='blackbox')standings.score=this.deliveries?.[id]??0;
            return standings;
        });
    }

    finish(reason) {
        if (this.drift) for (const p of this.connectedPlayers()) {
            if (p.sortie && !p.sortie.outcome) p.sortie.outcome='stranded';
            p.actor=null;
            p.alive=false;
        }
        const pilots = this.connectedPlayers();
        const teams = this.teamStandings().filter(team => pilots.some(pilot => pilot.team === team.id));
        this.result = {
            reason,
            winnerIds: isFreeForAll(this.settings.mode) ? scoreLeaders(pilots) : [],
            winnerTeams: scoreLeaders(teams),
        };
        this.phase = 'ended';
    }

    canDamage(sourceId, targetId) {
        if (this.phase !== 'playing' || sourceId === targetId) return false;
        const source = this.players.get(sourceId);
        const target = this.players.get(targetId);
        return Boolean(source?.connected && target?.connected && target.alive
            && (this.drift ? !source.team || source.team!==target.team : isFreeForAll(this.settings.mode) || this.settings.friendlyFire || source.team !== target.team));
    }

    recordDeath(victimId, killerId, { victimLife, killerLife, round } = {}) {
        if (this.phase !== 'playing') return fail('round-inactive');
        const victim = this.players.get(victimId);
        if (!victim?.alive || (victimLife !== undefined && victim.life !== victimLife)
            || (round !== undefined && this.round !== round)) return fail('stale-life');
        const killer = this.players.get(killerId);
        const eligible = killer?.connected && killer.id !== victimId
            && (this.drift && !killer.team || isFreeForAll(this.settings.mode) || killer.team !== victim.team);
        const sourceLife = killerLife ?? killer?.life;
        const points = eligible && Number.isSafeInteger(sourceLife) ? killer.pointsByLife[sourceLife] ?? 0 : 0;
        if (points) {
            killer.kills += 1;
            killer.score += points;
        }
        const actor = victim.actor;
        victim.actor = null;
        victim.alive = false;
        victim.deaths += 1;
        // Insurance covers combat losses, never a self-inflicted crash.
        if(this.drift && victim.sortie)victim.sortie.outcome='destroyed';
        if(!this.quick && !this.drift && killer && killer!==victim)victim.credits += MULTIPLAYER_DEATH_CREDITS;
        return pass({ actor, victimId, killerId: points ? killerId : null, points, credits: victim.credits });
    }

    canRefit(pilot) {
        return !this.quick && this.canRespawn(pilot);
    }

    canRespawn(pilot) {
        return !this.drift && this.phase === 'playing' && pilot?.connected && !pilot.alive;
    }

    respawn(id) {
        const pilot = this.players.get(id);
        if (!this.canRespawn(pilot)) return fail('respawn-unavailable');
        return pass({ actor: spawnPilot(pilot) });
    }

    shopFor(id) {
        const pilot = this.players.get(id);
        return this.canRefit(pilot) ? multiplayerShopFor(pilot) : null;
    }

    buyHull(id, shipId) {
        const pilot = this.players.get(id);
        return this.canRefit(pilot) ? purchaseMultiplayerHull(pilot, shipId) : fail('shop-closed');
    }

    buyEquipment(id, itemId, slot, index) {
        const pilot = this.players.get(id);
        return this.canRefit(pilot) ? purchaseMultiplayerEquipment(pilot, itemId, slot, index) : fail('shop-closed');
    }

    returnToLobby(id) {
        if (id !== this.hostId) return fail('host-only');
        if (this.phase !== 'ended') return fail('round-unfinished');
        for (const [pilotId, pilot] of this.players) {
            if (pilot.connected && !(this.drift && pilot.bot)) clearPilotRound(pilot);
            else this.players.delete(pilotId);
        }
        this.phase = 'lobby';
        this.runId=undefined;
        this.sector=undefined;
        this.deliveries=undefined;
        this.remainingSeconds = 0;
        this.result = null;
        return pass();
    }

    snapshot(viewer=this.hostId,sector) {
        const players = [...this.players.values()].map(p=>pilotSnapshot(p,viewer,this.drift));
        players.sort((a, b) => a.slot - b.slot);
        return {
            sector, runId:this.runId, hostId: this.hostId, seed: this.seed, round: this.round, phase: this.phase,
            settings: { ...this.settings }, players, remainingSeconds: this.remainingSeconds,
            canStart: this.canStart(), hasEnoughPilots: this.hasEnoughPilots(),
            standings: this.drift ? undefined : { players: [...players].sort((a, b) => b.deliveries - a.deliveries || b.score - a.score), teams: this.teamStandings() },
            result: this.result && {
                reason: this.result.reason, winnerIds: [...this.result.winnerIds], winnerTeams: [...this.result.winnerTeams],
            },
        };
    }
}

export function createMultiplayerMatch({ hostId, hostName, settings = {}, seed = 1 } = {}) {
    const configured = settings && typeof settings === 'object' && !Array.isArray(settings)
        && settingsWithPatch(DEFAULT_MULTIPLAYER_SETTINGS, settings);
    if (!validPlayerId(hostId) || hostId.startsWith('bot:') || !configured) return null;
    return new MultiplayerMatch(hostId, hostName, configured, seed);
}
