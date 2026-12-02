import { SHIPS } from '../data.js';
import { createMultiplayerMatch } from './matchRules.js';
import { MatchField } from './matchField.js';
import { MatchWorld, MATCH_STEP } from './matchWorld.js';

const HOST = 'host';

// Both transports run this authority. Its outbound ordering is also the wire
// ordering: assignment precedes roster, fittings precede the opening world,
// and reliable death events precede shop state.
export class MatchHost {
    constructor(emit) { this.emit = emit; }

    receive(message) {
        const {type, id, round} = message;
        if (type === 'open') {
            this.match = createMultiplayerMatch({hostId:HOST, hostName:message.name, seed:message.seed});
            if (message.solo) this.match.addBot(HOST, 'brick');
            this.publishState();
            return;
        }
        const match = this.match;
        if (!match) return;
        if (type === 'join') {
            if (match.players.has(id)) return;
            const result = match.addPlayer(id, message.name);
            if (!result.ok) return this.error(id, result.code);
            this.emit({type:'assign', id});
            this.publishState();
            return;
        }
        if (type === 'disconnect') {
            if (!match.removePlayer(id).ok) return;
            this.publishState();
            this.tryLaunch();
            return;
        }
        if (type === 'timeout' && round === match.round && match.phase === 'playing' && !this.live) {
            this.emit({type:'timeout', ids:match.connectedHumans().filter(p => !this.ready.has(p.id)).map(p => p.id)});
            return;
        }
        if (type === 'prepare' && round === match.round && match.phase === 'playing' && !this.world) {
            this.world = new MatchWorld(match, new MatchField(message.field), events => this.events(events), force => this.publishWorld(force));
            for (const actor of this.world.actors()) {
                if (!this.world.spawn(actor)) return this.emit({type:'failure', reason:'spawn'});
            }
            this.ready.add(HOST);
            this.tryLaunch();
            return;
        }
        if (type === 'clock' && round === match.round && this.live && !this.clock) {
            let last = performance.now();
            this.clock = setInterval(() => {
                const now = performance.now();
                this.world.advance((now - last) / 1000);
                last = now;
            }, MATCH_STEP * 1000);
            return;
        }
        if (!match.players.get(id)?.connected || match.players.get(id).bot) return;
        if (type === 'command') this.command(id, message.action, message.args ?? {});
        if (round !== match.round || match.phase !== 'playing') return;
        if (type === 'ready') {
            this.ready.add(id);
            this.tryLaunch();
        }
        if (type === 'input' && this.live) this.world.receiveInput(id, message.input);
    }

    command(id, action, args) {
        const match = this.match;
        let result, spawnPoint;
        switch (action) {
            case 'configure': result = match.configure(id, args.patch); break;
            case 'starter': result = match.selectStarter(id, args.shipId); break;
            case 'starter-gear': result = match.selectStarterGear(id, args.slot, args.itemId); break;
            case 'confirm-loadout':
                result = match.confirmStarter(id);
                if (result.ok && args.launch && id === HOST && match.canStart() && match.connectedHumans().length === 1)
                    return this.command(id, 'start', {});
                break;
            case 'team': result = match.setTeam(id, args.team); break;
            case 'add-bot': result = match.addBot(id, args.characterId); break;
            case 'remove-bot': result = match.removeBot(id, args.id); break;
            case 'fill-bots': result = match.fillBotSeats(id); break;
            case 'bot-difficulty': result = match.setBotDifficulty(id, args.id, args.difficulty); break;
            case 'bot-team': result = match.setBotTeam(id, args.id, args.team); break;
            case 'start': result = match.start(id); break;
            case 'rematch': result = match.returnToLobby(id); break;
            case 'buy-hull': result = match.buyHull(id, args.shipId); break;
            case 'buy-equipment': result = match.buyEquipment(id, args.itemId, args.slot, args.index); break;
            case 'respawn': {
                const pilot = match.players.get(id);
                if (!this.live || !match.canRefit(pilot)) break;
                spawnPoint = this.world.chooseSpawn({id, team:pilot.team, variant:SHIPS[pilot.shipId].variant});
                result = spawnPoint ? match.respawn(id) : {ok:false, code:'no-clear-spawn'};
                break;
            }
            default: return;
        }
        if (!result?.ok) return this.error(id, result?.code);
        if (action === 'start') this.ready = new Set();
        if (action === 'rematch') this.world = undefined;
        if (action === 'respawn') {
            this.world.spawn(result.actor, spawnPoint);
            this.fit(id);
        }
        this.publishState();
    }

    tryLaunch() {
        if (this.live || !this.world || this.match.phase !== 'playing') return;
        const humans = this.match.connectedHumans();
        if (!humans.every(pilot => this.ready.has(pilot.id))) return;
        this.live = true;
        for (const pilot of humans) this.fit(pilot.id);
        this.publishWorld(true);
    }

    fit(id) { this.emit({type:'fit', id, round:this.match.round, fit:this.world.fittingFor(id)}); }
    error(id, code) { this.emit({type:'error', id, code}); }

    publishState() {
        if (this.match.phase !== 'playing') this.stop();
        const shops = Object.fromEntries(this.match.connectedHumans().map(pilot => [pilot.id, this.match.shopFor(pilot.id)]));
        this.emit({type:'state', state:this.match.snapshot(), shops});
    }

    publishWorld(force) {
        if (force) this.publishState();
        this.emit({type:'world', round:this.match.round, snapshot:this.world.snapshot(), force});
    }

    events(events) {
        this.emit({type:'events', round:this.match.round, events});
        if (events.some(event => event.type === 'death')) this.publishState();
    }

    stop() {
        this.live = false;
        clearInterval(this.clock);
        this.clock = undefined;
    }
}
