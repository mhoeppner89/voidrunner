import { receiverView } from './matchSensors.js';
import { SHIPS } from '../data.js';
import { createMultiplayerMatch } from './matchRules.js';
import { MatchField } from './matchField.js';
import { MatchWorld, MATCH_STEP } from './matchWorld.js';

const HOST = 'host';

// Both transports run this authority. Its outbound ordering is also the wire
// ordering: assignment precedes roster, fittings precede the opening world,
// and reliable death events precede shop state.
export class MatchHost {
    constructor(emit) { this.emit = emit; this.wakes = new Map(); }

    receive(message) {
        const {type, id, round} = message;
        if (type === 'open') {
            this.match = createMultiplayerMatch({hostId:HOST, hostName:message.name, seed:message.seed, settings:message.drift ? {mode:'drift',siteId:'mourning-carrier',durationMinutes:10,friendlyFire:true} : {}});
            this.match.selectPaint(HOST, message.paint ?? 0);
            if (message.solo && !message.drift) this.match.addBot(HOST, 'brick');
            this.publishState();
            return;
        }
        const match = this.match;
        if (!match) return;
        if (type === 'join') {
            if (match.players.has(id)) return;
            const result = match.addPlayer(id, message.name);
            if (!result.ok) return this.error(id, result.code);
            match.selectPaint(id, message.paint ?? 0);
            this.emit({type:'assign', id});
            this.publishState();
            return;
        }
        if(type==='handoff' && this.live && match.phase==='playing' && id!==HOST && round===match.round){
            const pilot=match.players.get(id);
            if(!pilot?.connected || pilot.bot)return;
            this.world.handoff(id,message.away,message.lastSequence);
            if (!message.away && Number.isSafeInteger(message.wake)) this.wakes.set(id,message.wake);
            else this.wakes.delete(id);
            this.publishState();
            if(!message.away && pilot.actor)this.fit(id);
            return;
        }
        if (type === 'disconnect') {
            if(this.world?.absent?.has(id))this.world.handoff(id,false);
            this.world?.drift?.depart(id);
            if (!match.removePlayer(id).ok) return;
            if (this.tryRematch()) return;
            this.publishState();
            this.tryLaunch();
            return;
        }
        if (type === 'timeout' && round === match.round && match.phase === 'playing' && !this.live) {
            this.emit({type:'timeout', ids:match.connectedHumans().filter(p => !this.ready.has(p.id)).map(p => p.id)});
            return;
        }
        if (type === 'prepare' && round === match.round && match.phase === 'playing' && !this.world) {
            this.world = new MatchWorld(match, new MatchField(message.field), events => this.events(events), force => this.publishWorld(force), id => this.fit(id));
            if(match.settings.mode==='blackbox' && !this.world.box)return this.emit({type:'failure',reason:'spawn'});
            for (const actor of this.world.actors()) {
                if (!this.world.spawn(actor)) return this.emit({type:'failure', reason:'spawn'});
            }
            if (match.drift && !this.world.drift.stage()) return this.emit({type:'failure',reason:'spawn'});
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
        if(match.players.get(id).away)return;
        if(type==='gate' && round===match.round && this.live)this.world.drift?.activate(id,message.gate,message.burn);
        if(!match.drift && type==='radio' && round===match.round && this.live)this.world.radio(id, message.reply);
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
        if (match.drift && !['drift-ready','paint','configure','start','rematch'].includes(action)) return;
        switch (action) {
            case 'paint': result = match.selectPaint(id, args.paint); break;
            case 'drift-ready': result=match.driftReady(id,args); break;
            case 'configure': result = match.configure(id, args.patch); break;
            case 'role': result = match.selectRole(id, args.roleId); break;
            case 'starter': result = match.selectStarter(id, args.shipId); break;
            case 'starter-gear': result = match.selectStarterGear(id, args.slot, args.itemId); break;
            case 'unready': result = match.confirmStarter(id, false); break;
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
            case 'again': {
                if(match.phase!=='ended' || !match.hasEnoughPilots())return;
                match.players.get(id).again=true;
                if (!this.tryRematch()) this.publishState();
                return;
            }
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

    // A pilot leaving the results screen can complete a pending vote.
    tryRematch() {
        const match = this.match;
        if (match.phase !== 'ended' || match.drift || !match.hasEnoughPilots()) return false;
        const humans = match.connectedHumans();
        if (!humans.length || !humans.every(p => p.again)) return false;
        if (!match.returnToLobby(HOST).ok) return false;
        this.world = undefined;
        for (const pilot of humans) match.confirmStarter(pilot.id);
        this.command(HOST, 'start', {});
        return true;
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
        if (this.match.phase === 'ended' && this.world?.absent?.size) {
            for (const id of this.world.absent.keys()) {
                this.world.handoff(id, false);
                this.match.removePlayer(id);
            }
        }
        const shops = Object.fromEntries(this.match.connectedHumans().map(pilot =>
            [pilot.id, this.match.drift ? null : this.match.shopFor(pilot.id)]));
        this.emit({type:'state', state:this.match.snapshot(), shops});
    }

    publishWorld(force) {
        if (force) this.publishState();
        const frame=this.world.snapshot();
        if(!frame.actors)return this.emit({type:'world',round:this.match.round,snapshot:frame,force});
        const views=this.match.connectedHumans().filter(p=>p.id!==HOST && !p.away)
            .map(p=>({id:p.id,snapshot:receiverView(this.world,frame,p.id),wake:this.wakes.get(p.id)}));
        this.wakes.clear();
        this.emit({type:'world',round:this.match.round,snapshot:receiverView(this.world,frame,HOST),views,force});
    }

    events(events) {
        const round=this.match.round;
        // A radio event can name an opponent. Apply the same sensor boundary
        // as the matching bearing, before the event reaches a guest.
        if (events.some(e=>e.type==='radio')) {
            for (const pilot of this.match.connectedHumans()) {
                if (pilot.away) continue;
                const heard=events.filter(e=>{
                    if (e.type!=='radio') return true;
                    if (e.team!==pilot.team || e.offer && e.helperId!==pilot.id) return false;
                    return e.call!=='mark' && e.call!=='engage' || pilot.actor?.receiver.tracks.has(e.targetId);
                });
                if (heard.length) this.emit({type:'events',round,id:pilot.id,events:heard});
            }
        } else this.emit({type:'events',round,events});
        if (events.some(event => event.type === 'death')) this.publishState();
    }

    stop() {
        this.wakes.clear();
        this.live = false;
        clearInterval(this.clock);
        this.clock = undefined;
    }
}
