import { pilotLimit } from './matchCapacity.js';
import { isQuickMode, roleFit } from './matchRoles.js';
import { loadMatchPaint, saveMatchPaint, validPaint, matchPaint } from './matchPaint.js';
import { t } from '../i18n.js';
import { arenaSite } from '../arenaSites.js';
import { HostLink } from './hostLink.js';
import { SQUAD_REJOIN_KEY } from '../storageKeys.js';
import { SquadHost } from './squadHost.js';
import { SquadReader, sendSquadFrame } from './squadWire.js';
import { readSquadCheckpoint, readSquadCheckpoints, saveSquadCheckpoint, registerSquadLoadout } from './squadRun.js';
import { arenaRecord, recordArenaRun } from '../arenaRun.js';
import { matchFieldData } from './matchFieldData.js';
import { starterMultiplayerFit } from './matchShop.js';
import { createPilotFitting } from './pilotFitting.js';
import { PeerLink, roomCodeFrom, roomTokenFromUrl } from './peerLink.js';
import { NativeLink, nativeBridgeAvailable } from './nativeLink.js';
import { MultiplayerView, matchClock } from './multiplayerView.js';

import { MotionReader, MotionWriter, packBolts } from './motion.js';
import { internetOffer, inviteLink, newToken, roomEndpoint, onlineRooms, roomRequest } from './peerSignal.js';
import { DRIFT_FINISH } from './driftRules.js';
import { abandonDrift, driftLoadout, driftTrade, launchDrift, loadDriftHangar, saveDriftHangar, settleDrift } from './driftHangar.js';
export const PROTOCOL = 10;
const HOST = 'host';
const COMMAND_ERRORS = {
    'not-enough-pilots': 'More pilots are needed to start.',
    'loadouts-not-ready': 'Waiting for every pilot to confirm their loadout.',
    'team-full': 'That team is full.',
    'lobby-closed': 'This round has already started.',
    'lobby-full': 'This room is full.',
    'unknown-bot': 'That bot or difficulty is unavailable.',
    'insufficient-credits': 'You need more credits for this upgrade.',
    'shop-closed': 'The shop opens after your ship is lost.',
    'no-clear-spawn': 'No clear spawn is available. Try relaunching again.',
};

export class Multiplayer {
    constructor(ui, startFlight, stopFlight) {
        this.ui = ui;
        this.startFlight = startFlight;
        this.stopFlight = stopFlight;
        this.view = new MultiplayerView(ui, (action, args) => void this.act(action, args));
        this.screen = '';
        this.name = '';
        this.paint = loadMatchPaint();
        this.joinCode = '';
        this.reply = '';
        this.remainingSeconds = 0;
        this.native = nativeBridgeAvailable();
        this.nativeRooms = [];
        this.roomEndpoint = roomEndpoint;
        this.discovery = !this.native && !!this.roomEndpoint && typeof RTCPeerConnection==='function';
        this.onlineRooms = onlineRooms;
        this.listed = true;
        this.requests = [];
        this.lastPressure=0;
        document.addEventListener('visibilitychange',()=>{
            this.watchRooms();
            this.presence(document.hidden);
        });
    }

    presence(away) {
        if (this.host || !this.live || !this.flight || this.state?.phase!=='playing') return;
        const message={type:'presence',round:this.state.round,away};
        if (this.canWake) {
            this.suspended=away;
            this.flight.clearControls();
            if (!away) {
                this.wakeSequence=(this.wakeSequence ?? 0)+1;
                this.waitingFrame=message.wake=this.wakeSequence;
                message.lastSequence=this.flight.sequence-1;
                this.motionReader=new MotionReader();
            }
        }
        this.send(HOST,message);
    }

    // Keep the seat through a reload, never in the shared run or a URL.
    rememberFlight() {
        if (this.native || this.host || !this.seat || !this.resume ||
            this.state?.settings.mode!=='squad' || this.state.phase!=='playing') return;
        try {
            sessionStorage.setItem(SQUAD_REJOIN_KEY, JSON.stringify({
                name:this.name, seat:this.seat, resume:this.resume, room:this.rejoinRoom,
                until:this.rejoinUntil ?? Date.now()+60000,
            }));
        } catch { /* Private tabs may disable storage. */ }
    }

    takeFlight() {
        try {
            const ticket=JSON.parse(sessionStorage.getItem(SQUAD_REJOIN_KEY));
            sessionStorage.removeItem(SQUAD_REJOIN_KEY);
            if (ticket && Number.isFinite(ticket.until) && ticket.until>Date.now() &&
                typeof ticket.name==='string' && /^[a-f0-9]{32}$/.test(ticket.seat) &&
                /^[a-f0-9]{32}$/.test(ticket.resume) &&
                (!ticket.room || typeof ticket.room==='string' && (roomCodeFrom(ticket.room) || roomTokenFromUrl(ticket.room))))
                return ticket;
        } catch { /* A missing ticket leaves the ordinary join screen available. */ }
    }

    open(fromInvite) {
        if (this.link || this.authority) return;
        const ticket=this.takeFlight();
        if (ticket && !fromInvite && !this.native) {
            this.name=ticket.name;
            this.seat=ticket.seat;
            this.resume=ticket.resume;
            this.rejoinRoom=ticket.room;
            this.rejoinUntil=ticket.until;
            this.joinCode=ticket.room ?? '';
            this.screen='reconnect';
            this.status='';
            this.render();
            if (this.rejoinRoom) void this.act('join-code');
            return;
        }
        this.roomToken = !this.native && fromInvite ? roomTokenFromUrl() : undefined;
        this.joinCode = !this.native && fromInvite && internetOffer(location.href) ? location.href : '';
        this.prefilledInvite = !!this.joinCode;
        if (this.joinCode) history.replaceState(null, '', location.pathname + location.search);
        this.screen = this.roomToken || this.joinCode ? 'join' : 'welcome';
        this.status = '';
        this.render();
    }

    watchRooms() {
        if (!this.discovery || this.screen!=='welcome' || this.host || document.hidden) {
            this.browse?.abort();
            this.browse = undefined;
            this.rooms = undefined;
            return;
        }
        if (this.browse) return;
        const controller = this.browse = new AbortController();
        const refresh = async () => {
            let rooms;
            try {
                rooms = (await roomRequest(this.roomEndpoint,{action:'list'},controller.signal)).rooms;
            } catch { rooms = null; }
            if (controller.signal.aborted) return;
            if (JSON.stringify(this.rooms)!==JSON.stringify(rooms)) {
                this.rooms = rooms;
                this.view.updateRooms(this);
            }
            const timer = setTimeout(refresh,rooms ? 5000 : 15000);
            controller.signal.onabort = () => clearTimeout(timer);
        };
        void refresh();
    }

    render() {
        this.watchRooms();
        this.view.render({ ...this, pilot: this.localPilot(), soloReady: this.soloReady(), busy: Boolean(this.busy || this.authority && !this.state) });
    }

    localPilot() {
        return this.state?.players.find(pilot => pilot.id === this.localId);
    }

    soloReady() {
        return this.host && this.state?.hasEnoughPilots && !isQuickMode(this.state.settings.mode) && this.state.players.every(pilot => !pilot.connected || pilot.bot || pilot.id === HOST);
    }

    openLoadout(launchAfterLoadout = false) {
        this.screen = 'loadout';
        this.loadoutStage = 'hull';
        this.launchAfterLoadout = launchAfterLoadout;
        this.status = '';
        this.render();
    }

    saveHangar(next) {
        this.hangar = next;
        this.storageWarning = !saveDriftHangar(undefined,next);
    }

    openHangar() {
        if (this.hangar) return;
        this.hangar = loadDriftHangar();
        if (this.hangar.pending) this.saveHangar(abandonDrift(this.hangar));
    }

    back() {
        if(this.view.closeSheet?.())return;
        if(this.screen==='squad'){this.screen='welcome';this.status='';return this.render();}
        if (this.screen==='join' && this.waiting) {
            this.closeLink();
            if (roomTokenFromUrl()) history.replaceState(null,'',location.pathname+location.search);
            this.busy = this.waiting = this.roomToken = this.nearbyName = undefined;
            this.screen='welcome';
            this.status='';
            return this.render();
        }
        if (this.paintBay) {
            this.paintBay = undefined;
            return this.render();
        }
        if (this.confirmLeave) {
            this.confirmLeave=false;
            return this.render();
        }
        if (this.screen==='drift-shop' || this.screen==='drift') {
            this.screen = this.screen==='drift' ? 'welcome' : this.state?.phase ?? 'drift';
            this.status = '';
            return this.render();
        }
        if (this.state?.settings.mode==='drift' && this.state.phase==='playing' && this.screen!=='score') {
            if (this.screen==='drift-result' && (!this.host || this.localOnly)) return this.leave();
            if (this.screen==='reconnect') return this.leave();
            return;
        }
        if (this.pickingSite) {
            this.pickingSite = false;
            return this.render();
        }
        if (this.screen === 'loadout') {
            this.screen = 'lobby';
            this.launchAfterLoadout = false;
            this.status = '';
            this.render();
        } else if (this.screen === 'score') {
            this.screen = 'flight';
            this.render();
        } else if (this.screen === 'join' && !this.link && !this.roomToken) {
            this.screen = 'welcome';
            this.status = '';
            this.render();
        } else this.leave();
    }

    flightMenu(panel='course') {
        if (!this.flight) return false;
        if (['flight', 'score'].includes(this.screen)) {
            this.confirmLeave=false;
            this.dropItem=undefined;
            if(this.screen==='flight' && this.flight.signals?.drift){
                this.driftSelection=this.flight.signals.drift.dest;
                this.driftPanel=panel;
                if(panel==='log')this.flight.signals.drift.unread=false;
            }
            this.screen = this.screen === 'score' ? 'flight' : 'score';
            this.status = '';
            this.render();
        }
        return true;
    }

    async act(action, args = {}) {
        if (action === 'field') {
            if (args.key === 'invite') {
                this.joinCode = args.value;
                const note = this.view.panel.querySelector('.internet-note');
                if (note) note.hidden = !internetOffer(this.joinCode.trim()) && !(onlineRooms && (roomCodeFrom(this.joinCode) || roomTokenFromUrl(this.joinCode)));
            }
            else if (args.key === 'name') this.name = args.value;
            else if (args.key === 'reply') this.reply = args.value;
            return;
        }
        if (action === 'paint-open' && (this.screen === 'drift' || this.state?.phase === 'lobby')) {
            const shipId = this.screen === 'drift' || this.state.settings.mode === 'drift'
                ? this.hangar.shipId : this.localPilot().starterShipId;
            this.status = '';
            const paint=this.localPilot()?.paint;
            this.paintBay = { shipId, draft: paint===DRIFT_FINISH ? this.paint : paint ?? this.paint };
            return this.render();
        }
        if (action === 'paint-select' && this.paintBay) {
            const paint = Number(args.matchId);
            if (validPaint(paint)) this.paintBay.draft = paint;
            return this.render();
        }
        if (action === 'paint-apply' && this.paintBay) {
            if(this.hangar?.paint && (this.screen==='drift'||this.state?.settings.mode==='drift'))
                this.saveHangar(driftTrade(this.hangar,{type:'paint',id:null}));
            this.paint = this.paintBay.draft;
            saveMatchPaint(this.paint);
            this.paintBay = undefined;
            if (this.state?.phase === 'lobby') this.command('paint', { paint: this.paint });
            return this.render();
        }
        if (action==='squad') {
            const saved=readSquadCheckpoints().map(c=>({seed:c.seed,wave:c.wave,hard:c.hard,size:c.roster.length,
                crew:c.roster.filter(p=>p.index!==c.mine).map(p=>p.name).join(' · ')}));
            this.squadResume=saved[0];
            this.earlierSquads=saved.slice(1);
            this.squadHard=!!arenaRecord().unlockedHard;
            this.screen='squad';
            this.status='';
            return this.render();
        }
        if(['squad-host','squad-resume','squad-hard'].includes(action)&&this.screen==='squad'){
            const checkpoint=action==='squad-resume'?readSquadCheckpoint(undefined,args.matchId==null?undefined:Number(args.matchId)):undefined;
            if(action==='squad-resume'&&!checkpoint||action==='squad-hard'&&!this.squadHard)return;
            return this.hostRoom(false,false,{checkpoint,hard:action==='squad-hard'});
        }
        if(this.state?.settings.mode==='squad'){
            if(action==='squad-run'){
                const verb=args.runAction??args.action;
                const value=args.runValue??args.value;
                if(verb==='fitting'||verb==='mount'){
                    if(verb==='fitting')this.ui.runFitOpen=!this.ui.runFitOpen;
                    else this.ui.runMountId=value;
                    this.ui.runFitNotice='';
                    return this.render();
                }
                this.ui.runFitNotice='';
                if(verb==='equip')this.ui.runFitOpen=true;
                return this.command(action,{action:verb,value,key:args.runKey??args.key,index:args.runIndex??args.index});
            }
            if(['squad-ready','squad-start'].includes(action))return this.command(action);
            if(action==='squad-stay'){this.confirmLeave=false;return this.render();}
            if(action==='squad-forfeit'&&this.confirmLeave)return this.leave();
            if(action==='leave'&&this.state.phase==='playing'&&this.screen==='score'){
                this.confirmLeave=true;
                return this.render();
            }
        }
        if (action==='drift') {
            this.openHangar();
            this.screen='drift';
            this.status='';
            return this.render();
        }
        if (action==='drift-practice' && this.screen==='drift') return this.hostRoom(true,true,undefined,true);
        if (action==='drift-solo' || action==='drift-host') return this.hostRoom(action==='drift-solo',true);
        if (action==='drift-ready') return this.command(action,{...driftLoadout(this.hangar),ready:!this.localPilot().starterReady});
        if (action==='drift-mode') return this.command('configure',{patch:{friendlyFire:!this.state.settings.friendlyFire}});
        if (action==='drift-shop' || action==='drift-tab') {
            this.screen='drift-shop';
            this.driftTab=args.matchId ?? (this.state?.phase==='ended'?'cargo':'ships');
            this.status='';
            return this.render();
        }
        if (action==='drift-trade' && this.screen==='drift-shop') {
            this.saveHangar(driftTrade(this.hangar,{type:args.type,id:args.matchId??null,slot:args.matchSlot}));
            return this.render();
        }
        if (this.screen==='score' && this.flight?.signals?.drift && action.startsWith('drift-') && !this.confirmLeave) {
            const drift=this.flight.signals.drift;
            const key=args.matchId;
            if(action==='drift-select' && drift.destination(key)){
                this.driftSelection=key;
                this.driftPanel='course';
            }else if(action==='drift-panel'){
                this.dropItem=undefined;
                this.driftPanel=key;
                if(key==='log')drift.unread=false;
            }else if(action==='drift-drop'){
                if(this.dropItem!==key)this.dropItem=key;
                else {this.dropItem=undefined;this.gate(key,'drop');}
            }
            else if(action==='drift-hail')this.gate(key??'','hail');
            else if(action==='drift-plot'){
                if(drift.setCourse(this.driftSelection,key==='covered'))return this.flightMenu();
            }else if(action==='drift-coast'){
                this.flight.toggleCoast();
                return this.flightMenu();
            }else if(action==='drift-tool'){
                drift.useTool(this);
                return this.flightMenu();
            }else if(action==='drift-xpdr'){
                this.flight.pendingActions.transponder=true;
                return this.flightMenu();
            }
            return this.render();
        }
        if (action==='drift-stay') {
            this.confirmLeave=false;
            return this.render();
        }
        if (action==='drift-forfeit' && this.confirmLeave) return this.leave();
        if (action === 'leave') {
            if (this.state?.settings.mode==='drift' && this.state.phase==='playing'
                && ['score','drift-result'].includes(this.screen) && (this.host && !this.localOnly || this.localPilot()?.alive)) {
                this.confirmLeave=true;
                return this.render();
            }
            return this.leave();
        }
        if (action === 'toggle-ready' && this.screen === 'lobby' && this.state.settings.mode !== 'drift')
            return this.command(this.localPilot().starterReady ? 'unready' : 'confirm-loadout');
        if (action === 'format' && this.host && this.screen === 'lobby')
            return this.command('configure', { patch: { mode: args.matchId } });
        if (action === 'role' && this.screen === 'lobby') return this.command('role', { roleId: args.matchId });
        if (action === 'open-loadout' && this.screen === 'lobby' && !isQuickMode(this.state.settings.mode)) return this.openLoadout();
        if (this.screen === 'loadout') {
            if (action === 'loadout-equipment' || action === 'loadout-hull') {
                this.loadoutStage = action === 'loadout-equipment' ? 'equipment' : 'hull';
                return this.render();
            }
            if (action === 'starter') return this.command(action, { shipId: args.matchId });
            if (action === 'starter-gear') return this.command(action, { slot: args.matchSlot, itemId: args.matchId || null });
            if (action === 'confirm-loadout') {
                const launch = this.launchAfterLoadout;
                this.launchAfterLoadout = false;
                this.screen = 'lobby';
                this.render();
                this.command(action, {launch});
                return;
            }
        }
        if (action==='visibility' && this.discovery && this.screen==='welcome') {
            this.listed=!this.listed;
            this.render();
            return;
        }
        if ((action==='approve' || action==='decline') && this.host && this.requests.some(r=>r.id===args.matchId)) {
            const link=this.link;
            try {
                await link.decide(args.matchId, action==='approve');
                if (this.link!==link) return;
                this.requests=this.requests.filter(r=>r.id!==args.matchId);
                this.status='';
            } catch (error) {
                if (this.link!==link) return;
                this.status=t(error.message);
            }
            return this.render();
        }
        if (action==='join-nearby' && this.discovery && !this.busy && this.screen==='welcome') {
            const room=this.rooms?.find(room=>room.id===args.matchId);
            if (!room) return;
            this.screen='join';
            this.roomToken=room.id;
            this.nearbyName=room.name;
            return this.act('join-code');
        }
        if (action === 'show-join') {
            this.prefilledInvite = false;
            this.screen = 'join';
            this.status = '';
            return this.render();
        }
        if (action === 'refresh-nearby' && this.native && !this.host) {
            this.nativeRooms = [];
            this.status = '';
            (this.link ?? this.makeLink('guest')).browse();
            return this.render();
        }
        if (action === 'join-nearby' && this.native && !this.host && !this.joiningNearby
            && this.nativeRooms.some(room => room.id === args.matchId)) {
            this.joiningNearby = args.matchId;
            this.status = t('Connecting to the host…');
            if (!this.link?.join(args.matchId)) this.joiningNearby = undefined;
            return this.render();
        }
        if(action==='again')return this.command('again');
        if(action==='qr'){
            this.qr=!this.qr;
            return this.render();
        }
        if(action.startsWith('share-')){
            const key=action.slice(6);
            const value=key==='room'?this.roomUrl:key==='invite'?this.inviteUrl||this.invite:this.guestReply;
            try{await navigator.share(key==='room'||key==='invite'&&this.inviteUrl?{url:value}:{text:value});}
            catch(err){if(err.name!=='AbortError')this.status=t('Select and copy the code.');}
            return this.render();
        }
        if (action.startsWith('copy-')) {
            const copied = await this.view.copy(action.slice(5));
            this.status = copied ? t('Copied.') : t('Select and copy the code.');
            return this.render();
        }
        if (action === 'open-sites' && this.host && this.screen === 'lobby') {
            this.pickingSite = true;
            return this.render();
        }
        if (action === 'setting') {
            const { key, value, id } = args;
            if (key === 'team') return this.command('team', { team: value || null });
            if (key === 'bot-difficulty') return this.command('bot-difficulty', { id, difficulty: value });
            if (key === 'bot-team') return this.command('bot-team', { id, team: value || null });
            if (key === 'siteId') this.pickingSite = false;
            const typed = key === 'durationMinutes' || key === 'teamSize' ? Number(value) : key === 'friendlyFire' ? value === 'true' : value;
            return this.command('configure', { patch: { [key]: typed } });
        }
        if (action === 'add-bot' && this.screen === 'lobby') {
            return this.command(action, { characterId: args.matchId });
        }
        if (action === 'remove-bot') return this.command(action, { id: args.matchId });
        if (action === 'fill-bots') return this.command(action);
        if (action === 'buy-hull') return this.command(action, { shipId: args.matchId });
        if (action === 'buy-equipment') return this.command(action, { itemId: args.matchId, slot: args.matchSlot, index: Number(args.matchIndex) });
        if (action === 'start' && this.state.settings.mode!=='drift' && this.screen === 'lobby' && this.soloReady() && !this.localPilot()?.starterReady)
            return this.openLoadout(true);
        if (['start', 'rematch', 'respawn'].includes(action)) return this.command(action);
        if (this.busy || this.authority && !this.state) return;
        const task = this.busy = {};
        this.status = '';
        this.render();
        try {
            if (action === 'host') this.hostRoom();
            if (action === 'solo-bots') this.hostRoom(true);
            if (action === 'join-code') await this.joinRoom();
            if ((action === 'make-invite' || action === 'make-internet' && !this.native) && this.link) {
                const internet = action === 'make-internet';
                this.status = t('Preparing invite…');
                this.render();
                const invite = await this.link.createInvite(internet);
                if (this.busy !== task) return;
                if ((this.state.phase === 'lobby' && this.state.players.length < pilotLimit(this.state.settings)) || this.state.players.some(p=>p.away)) {
                    this.status = '';
                    this.invite = invite;
                    this.inviteUrl = internet ? inviteLink(invite) : '';
                }
                else await this.link.cancelInvite(invite);
            }
            if ((action === 'accept-reply' || action === 'cancel-invite') && this.link) {
                if (action === 'accept-reply') await this.link.acceptReply(this.reply.trim());
                else await this.link.cancelInvite(this.invite);
                if (this.busy === task) this.invite = this.inviteUrl = this.reply = '';
            }
        } catch (error) {
            if (this.busy === task) this.status = t(error.message);
        } finally {
            if (this.busy === task) {
                this.busy = undefined;
                this.render();
            }
        }
    }

    makeLink(role) {
        const Transport = this.native ? NativeLink : PeerLink;
        const link = new Transport({
            role,
            onOpen: id => { if (this.link === link) this.connected(id); },
            onMessage: (id, message) => { if (this.link === link) this.receive(id, message); },
            onClose: (id, reason, invite) => { if (this.link === link) this.disconnected(id, reason, invite); },
            canResume: token => {
                // A returning pilot can miss a checkpoint while the room
                // service is still establishing a fresh connection.
                const lobby=this.state?.phase==='lobby' && this.state.settings.mode==='squad';
                if (!lobby && this.state?.phase!=='playing') return false;
                const seat=[...this.seats.values()].find(slot=>slot.resume===token);
                // The returning phone may notice a broken link before the Mac.
                if (seat?.peer) return undefined;
                return !!seat;
            },
            onRequests: requests => {
                if (this.link!==link || JSON.stringify(this.requests)===JSON.stringify(requests)) return;
                this.requests=requests;
                if (this.screen==='lobby') this.render();
            },
            onRooms: rooms => {
                if (this.link !== link || this.screen !== 'welcome' && this.screen!=='reconnect') return;
                this.nativeRooms = rooms;
                this.render();
            },
            onHosting: () => {
                if (this.link !== link) return;
                this.nativeHosting = true;
                this.status = '';
                if (this.screen === 'lobby') this.render();
            },
            onError: error => {
                if (this.link === link) {
                    if (this.native) {
                        this.joiningNearby = undefined;
                        this.nativeHosting = false;
                        this.status = error.code === 'permission'
                            ? t('Allow Wild Wild Space to access the local network, then try again.')
                            : t('Could not connect on Wi-Fi. Check the network and try again.');
                        this.render();
                        return;
                    }
                    if (this.host && error.status === 410) {
                        this.roomUrl = '';
                        this.roomCode = '';
                        if (this.screen === 'lobby') void this.openRoomLink(link);
                        return;
                    }
                    if (this.host && this.state?.phase!=='lobby') return;
                    this.status = t(error.message);
                    this.render();
                }
            },
        });
        this.link = link;
        return link;
    }

    hostRoom(localOnly = false, drift = false, squad, driftPractice = false) {
        if (this.authority) return;
        this.closeLink();
        const link = localOnly ? undefined : this.makeLink('host');
        this.seats=new Map();
        this.localOnly = localOnly;
        this.host = true;
        this.localId = HOST;
        const Link=squad?SquadHost:HostLink;
        const authority = this.authority = new Link(
            message => { if (this.authority === authority) this.hostMessage(message); },
            reason => { if (this.authority === authority) this.hostFailure(reason); },
            new URLSearchParams(location.search).get('multiplayer-test') === '1',
        );
        authority.send({type:'open', name:this.name, paint:this.paint, seed:Math.floor(Math.random() * 0x100000000), solo:localOnly, drift,
            ...(drift?{driftPractice,driftSeed:Math.floor(Math.random()*0x100000000)}:{}),...squad});
    }

    openRoomLink(link) {
        if (!this.roomEndpoint) {
            this.status=t('Invite a friend with a private link or a pair of codes.');
            return this.render();
        }
        void link.openRoom(this.localPilot()?.name).then(url => {
            if (this.link !== link) return;
            this.roomUrl = url;
            this.roomCode = link.roomCode;
            if (this.screen === 'lobby') this.render();
        }).catch(() => {
            if (this.link !== link || this.screen !== 'lobby') return;
            this.status = t('Invite a friend with a private link or a pair of codes.');
            this.render();
        });
    }

    async joinRoom() {
        const value = this.joinCode.trim();
        const offer = !this.native && internetOffer(value);
        const room = this.roomToken ?? roomCodeFrom(value) ?? roomTokenFromUrl(value);
        if (!room && !value) throw new Error(t('Enter the room code, a room link or an invite code.'));
        if (!room && /^[0-9\s]+$/.test(value)) throw new Error(t('Room codes have four digits.'));
        if (room && !this.roomEndpoint) throw Error('This site uses invite and reply codes.');
        const link = this.makeLink('guest');
        this.host = false;
        this.waiting = !!room && this.screen==='join';
        this.status = room && !this.resume ? t('Waiting for host approval…') : t('Connecting to the host…');
        this.render();
        try {
            this.rejoinRoom = this.roomToken ? new URL('#room='+room,location.href).href : room ? value : undefined;
            if (room) await link.joinRoom(room, this.name, this.resume, () => {
                if (this.link!==link) return;
                this.status=t('Connecting to the host…');
                this.render();
            });
            else {
                const reply = await link.acceptInvite(offer || value, !!offer);
                if (this.link !== link) return;
                this.guestReply = reply;
                this.status = '';
            }
        } catch (error) {
            if (this.link === link) {
                this.link = undefined;
                link.close();
                this.waiting=false;
                if (this.nearbyName) {
                    this.nearbyName=this.roomToken=undefined;
                    this.screen='welcome';
                }
                throw error;
            }
        }
    }

    connected(id) {
        if (!this.host) {
            const claims=readSquadCheckpoints().map(c=>({seed:c.seed,index:c.mine}));
            this.send(id, { type:'hello', name:this.name, paint:this.paint, seat:this.seat, motionFormat:1,
                squad:true,inFlight:!!this.flight?.session,claim:claims[0],claims:claims.length>1?claims:undefined });
        }
    }

    // Transport IDs change on reconnect. Keep match IDs stable for already
    // fired rounds, scoring and the live actor. The seat token stays on WebRTC.
    // A separate resume ticket only permits another connection attempt.
    pilotId(peer){
        for(const [id,slot] of this.seats??[])if(slot.peer===peer)return id;
        return peer;
    }

    send(id, message, latest = false) {
        if(this.host && this.seats?.has(id)){
            id=this.seats.get(id).peer;
            if(!id)return false;
        }
        return this.link?.send(id, { v: PROTOCOL, ...message }, { latest });
    }

    broadcast(message, latest = false) {
        // An open transport may still be negotiating its seat. Keep the
        // single-encode fast path once all connected peers have been assigned.
        if (this.seats && this.link?.peerIds.some(peer => this.seats.get(this.pilotId(peer))?.peer !== peer)) {
            for (const [id, seat] of this.seats) if (seat.peer) this.send(id, message, latest);
            return;
        }
        this.link?.broadcast({ v: PROTOCOL, ...message }, { latest });
    }

    receive(id, message) {
        if (message.v !== PROTOCOL) {
            const text = t('Reload both devices to the same build.');
            if (this.host) {
                this.send(id, { v: message.v, type: 'error', text });
                return;
            }
            message = { type: 'error', text };
        }
        if (this.host) {
            if (id === HOST) return;
            if(message.type==='hello'){
                if(this.state?.settings.mode==='squad'&&message.squad!==true){
                    this.link.send(id,{v:PROTOCOL,type:'error',text:t('Reload both devices to the same build.')});
                    return;
                }
                const slot=message.seat&&[...(this.seats??[])].find(([,s])=>s.token===message.seat&&!s.peer);
                const receipt=slot && this.state?.phase==='ended' && this.state.settings.mode==='drift'
                    && this.state.players.some(p=>p.id===slot[0]&&p.away);
                if(this.state?.phase==='playing'||receipt){
                    if(!slot || !this.state.players.some(p=>p.id===slot[0]&&p.connected)){
                        this.link.send(id,{v:PROTOCOL,type:'error',text:t('This round has already started.')});
                        return;
                    }
                    slot[1].peer=id;
                    this.send(slot[0],{type:'assign',id:slot[0],seat:message.seat,resume:slot[1].resume,fastInput:true,canWake:true});
                    this.pilotWriters?.delete(slot[0]);
                    this.motionWriter=undefined;
                    // A reloaded tab has no scene yet. Leave its pilot under
                    // AI control until the new renderer can accept a baseline.
                    slot[1].rejoining=this.state.settings.mode==='squad' && !message.inFlight;
                    if (slot[1].rejoining) this.authority.send({type:'rejoin',id:slot[0],round:this.state.round});
                    else this.authority.send({type:'handoff',id:slot[0],round:this.state.round,away:false,wake:0});
                }else this.authority.send({type:'join', id, name:this.link.approvedName?.(id) ?? message.name,
                    paint:message.paint,claim:Array.isArray(message.claims)?message.claims.slice(0,3).find(c=>c?.seed===this.state?.seed):message.claim,returningId:slot?.[0]});
                return;
            }
            if (this.seats && this.seats.get(this.pilotId(id))?.peer !== id) return;
            id=this.pilotId(id);
            if(message.type==='presence' && this.live && message.round===this.state.round)
                this.authority.send({type:'handoff',id,round:message.round,away:!!message.away,
                    wake:message.wake,lastSequence:message.lastSequence});
            if (message.type==='reception' && message.round===this.state?.round && [0,1,2].includes(message.level)) {
                const writer=this.pilotWriters?.get(id);
                if (writer) writer.pressure=message.level;
            }
            if(message.type==='gate')this.authority.send({type:'gate',id,round:message.round,gate:message.gate,verb:message.verb});
            if(message.type==='radio')this.authority.send({type:'radio',id,round:message.round,reply:message.reply});
            if (message.type === 'command') this.authority.send({type:'command', id, action:message.action, args:message.args});
            if (message.type === 'ready') {
                const slot=this.seats?.get(id);
                if (slot?.rejoining && message.round===this.state?.round) {
                    slot.rejoining=false;
                    this.authority.send({type:'handoff',id,round:message.round,away:false,wake:0});
                } else this.authority.send({type:'ready', id, round:message.round});
            }
            if(message.type==='leave'){
                const peer=this.seats?.get(id)?.peer??id;
                this.seats?.delete(id);
                this.authority.send({type:'disconnect',id});
                this.link.disconnect(peer);
            }
            if(message.type==='squad-echo'&&this.state?.settings.mode==='squad'){
                const peer=this.seats?.get(id);
                if(peer&&peer.ping===message.time&&peer.ping!=null){
                    peer.delay=Math.min(.15,.08+(performance.now()-peer.ping)/2000);
                    peer.ping=undefined;
                }
            }
            if (message.type === 'input' && this.live && message.round === this.state.round)
                this.authority.send({type:'input', id, round:message.round, input:message.input,delay:this.seats?.get(id)?.delay??.1});
            return;
        }

        if(this.state?.settings.mode==='squad'&&this.localId){
            if(message.type==='squad-clock')return this.squadClock(message);
            if(message.type==='squad-pick-error')return this.pickError(message);
            if(message.type==='squad-checkpoint'&&message.round===this.state.round){
                this.storeSquad(message.checkpoint);
                return;
            }
            if(message.type==='squad-ping')return this.send(HOST,{type:'squad-echo',time:message.time});
            if(message.round===this.state.round&&this.flight?.session){
                if(message.type==='squad-sync'){
                    if(this.suspended||this.waitingFrame!=null&&message.wake!==this.waitingFrame)return;
                    if(message.reset){
                        this.squadReader=new SquadReader();
                        this.squadWake=message.wake;
                    }
                    if(message.d&&!this.squadReader?.receive(message.d))return;
                    if(Array.isArray(message.e))this.flight.presentEvents(message.e);
                    return;
                }
                if(message.type==='squad-frame'){
                    if(this.suspended||this.waitingFrame!=null&&this.squadWake!==this.waitingFrame)return;
                    const snapshot=this.squadReader?.decode(message.data);
                    if(!snapshot)return;
                    if(this.waitingFrame!=null){this.flight.resumeMotion();this.waitingFrame=undefined;}
                    return this.applyWorld(snapshot);
                }
            }
        }
        if (message.type === 'expired') this.live = false;
        if (message.type === 'error') {
            if (!this.localId || this.screen==='reconnect') {
                const link = this.link;
                this.closeLink();
                this.guestReply = '';
                this.joiningNearby = undefined;
                if (this.native && link) this.makeLink('guest').browse();
            }
            this.status = typeof message.text === 'string' ? message.text : t('The room is unavailable.');
            this.render();
        } else if (message.type === 'assign') {
            this.localId = message.id;
            this.seat=message.seat;
            this.waiting=false;
            this.resume=message.resume;
            // Hosts predating the input channel only listen on stream zero.
            this.fastInput=message.fastInput===true;
            this.canWake=message.canWake===true;
            if (this.flight && this.canWake) {
                this.suspended=false;
                this.waitingFrame=0;
                this.flight.clearControls();
                this.motionReader=new MotionReader();
            }
            this.rejoinUntil=undefined;
            this.guestReply='';
            this.busy=undefined;
            this.status = '';
        } else if (message.type === 'state' && this.localId) {
            this.applyState(message.state, message.shop);
        } else if (this.state?.round === message.round && this.flight) {
            if (message.type === 'fit') this.flight.setFitting(message.fit);
            if (this.suspended || this.waitingFrame!=null && message.wake!==this.waitingFrame) return;
            if(message.type==='survey')this.applySurvey(message.sector);
            if(message.type==='bolts')this.motionReader?.receiveBursts(message.bursts);
            if(message.type==='world' && message.snapshot.tick>this.flight.matchTick) {
                if (this.waitingFrame!=null) {
                    this.flight.resumeMotion();
                    this.waitingFrame=undefined;
                }
                this.applyWorld(message.snapshot.ids ? this.motionReader.decode(message.snapshot,true) : message.snapshot);
            }
            if (message.type === 'events') this.flight.presentEvents(message.events);
        }
    }

    stageTestDuel() {
        if (!this.host || !this.live || arenaSite(this.state.settings.siteId).instanceId ||
            this.state.players.filter(pilot => pilot.alive).length !== 2) return false;
        this.authority.send({type:'test-duel'});
        return true;
    }

    command(action, args = {}) {
        this.status = '';
        if (this.host) {
            if(action==='rematch' && this.state?.phase==='ended' && this.state.settings.mode==='drift'){
                // Keep connected background tabs. Only release absent seats
                // without a transport once the host leaves the debrief.
                for(const [id,seat] of this.seats??[])if(!seat.peer){
                    this.seats.delete(id);
                    this.authority.send({type:'disconnect',id});
                }
            }
            this.authority.send({type:'command', id:HOST, action, args});
        }
        else this.send(HOST, { type: 'command', action, args });
    }

    pickError(message){
        const code=message.code;
        this.ui.runFitNotice=code==='hull'?t('That hull cannot take your forward guns. Choose another.')
            :code==='wingman'?t('That pilot is no longer on the roster.')
            :t('That fitting exceeds the limits or leaves no forward gun.');
        this.render();
    }

    squadClock({round,seconds}){
        if(this.state?.round!==round||this.state.phase!=='lobby'||!Number.isInteger(seconds))return;
        this.state.seconds=seconds;
        this.view.setSquadClock(seconds);
    }
    storeSquad(checkpoint){
        if(!saveSquadCheckpoint(checkpoint,this.localId,undefined,this.state?.seed))this.status=t('Squadron checkpoint could not be saved.');
    }

    hostMessage(message) {
        const {type, id, round} = message;
        if(type==='assign'){
            const seat=newToken(), resume=newToken();
            (this.seats??=new Map()).set(id,{peer:id,token:seat,resume});
            return this.send(id,{type,id,seat,resume,fastInput:true,canWake:true});
        }
        if (type === 'error') {
            const text = t(COMMAND_ERRORS[message.code] ?? 'That action is unavailable.');
            if (id !== HOST) return this.send(id, {type, text});
            this.status = text;
            return this.render();
        }
        if (type === 'failure') return this.hostFailure(message.detail);
        if(type==='squad-pick-error')return id===HOST?this.pickError(message):this.send(id,message);
        if(type==='squad-clock'){
            this.squadClock(message);
            return this.broadcast(message);
        }
        if(type==='squad-checkpoint'){
            this.storeSquad(message.checkpoint);
            this.broadcast(message);
            return;
        }
        if (type === 'timeout') {
            for (const peer of message.ids) this.link?.disconnect(peer, 'Arena loading timed out.');
            return;
        }
        if (type === 'state') {
            const {state, shops} = message;
            if(state.settings.mode==='squad'&&state.phase==='lobby'){
                for(const [pilot,slot] of this.seats??[]){
                    slot.rejoining=false;
                    if(!slot.peer&&!Object.hasOwn(shops,pilot))this.seats.delete(pilot);
                }
            }
            const accepting = (state.phase==='lobby' && state.players.length < pilotLimit(state.settings)) || state.players.some(p=>p.away);
            if (!accepting && this.invite) {
                void this.link?.cancelInvite(this.invite);
                this.invite = this.inviteUrl = this.reply = '';
            }
            if (this.native && this.link) {
                if (!this.state) this.link.host(state.players[0].name);
                this.link.setVisibility(accepting);
            }
            if (this.discovery && this.link) {
                const seats=state.phase==='lobby' ? Math.max(0, pilotLimit(state.settings) - state.players.filter(p=>state.settings.mode!=='squad'||!p.away).length) : 0;
                this.link.setListing(seats,this.listed,state.players.some(p=>p.away));
                if (!seats) this.requests=[];
            }
            const openingLobby = !this.state && state.phase === 'lobby';
            this.applyState(state, shops[HOST]);
            if (openingLobby && state.settings.mode==='drift') {
                this.command('drift-ready',{...driftLoadout(this.hangar),ready:true});
                if(this.localOnly)this.command('start');
            }
            if (openingLobby && this.link && !this.native) void this.openRoomLink(this.link);
            for (const peer of this.link?.peerIds ?? []) {
                if (this.state !== state) break;
                const pilot=this.pilotId(peer);
                if (Object.hasOwn(shops, pilot)) this.send(pilot, {type,state:message.guestStates?.[pilot]??state,shop:shops[pilot]});
                else if (this.seats?.get(pilot)?.peer === peer) {
                    this.send(pilot, {type:'expired'});
                    this.seats.delete(pilot);
                    this.link.disconnect(peer);
                }
            }
            return;
        }
        if (!this.flight || this.state?.round !== round) return;
        if(type==='squad-world'){
            const opening=!this.live;
            for(const view of message.views){
                const slot=this.seats?.get(view.id);
                if(!slot?.peer)continue;
                const reset=!!view.reliable&&slot.stream!==view.reliable.s;
                if(view.reliable)slot.stream=view.reliable.s;
                sendSquadFrame(this.link,slot.peer,PROTOCOL,round,view,message.events,reset);
                if(!slot.nextPing||performance.now()>=slot.nextPing){
                    slot.ping=performance.now();slot.nextPing=slot.ping+4000;
                    this.send(view.id,{type:'squad-ping',time:slot.ping});
                }
            }
            this.applyWorld(message.snapshot);
            if(message.events.length)this.flight.presentEvents(message.events);
            if(opening&&this.live){
                clearTimeout(this.loadTimeout);
                this.authority.send({type:'clock',round});
            }
            return;
        }
        if(type==='survey'){
            if(id===HOST)this.applySurvey(message.sector);
            else this.send(id,{type,round,sector:message.sector});
            return;
        }
        if (type === 'fit') {
            if (id === HOST) this.flight.setFitting(message.fit);
            else this.send(id, {type, round, fit:message.fit});
        } else if (type === 'events') {
            const events=message.events;
            if (id && id!==HOST) return this.send(id,{type,round,events});
            if (!id && this.link) {
                if (this.state.players.some(p=>p.away)) {
                    for (const p of this.state.players) {
                        if (!p.bot && p.id!==HOST && p.connected && !p.away) this.send(p.id,{type,round,events});
                    }
                } else this.broadcast({type,round,events});
            }
            this.flight.presentEvents(events);
        } else if (type === 'world') {
            const opening = !this.live && this.state.phase === 'playing';
            if(this.link && message.views){
                const writers=this.pilotWriters??=new Map();
                const shared=message.views.length>1 ? {} : null;
                for(const view of message.views){
                    const wake=view.wake;
                    let writer=writers.get(view.id);
                    // Re-seed every surviving bolt, then send one ordered pose
                    // after the returning guest's current fitting.
                    if(!writer || wake!=null) writers.set(view.id,writer=new MotionWriter());
                    const reliable=message.force || wake!=null;
                    const {fresh,motion}=writer.encode(view.snapshot,shared,reliable ? undefined : view.id);
                    if(fresh.length)this.send(view.id,{type:'bolts',round,wake,bursts:packBolts(fresh,shared)});
                    if (!this.send(view.id,{type,round,wake,snapshot:motion},!reliable))
                        writer.congestedUntil=motion.tick+120;
                }
            }else if(this.link && message.snapshot.actors){
                const {fresh,motion}=(this.motionWriter??=new MotionWriter()).encode(message.snapshot);
                if(fresh.length)this.broadcast({type:'bolts',round,bursts:packBolts(fresh)});
                this.broadcast({type,round,snapshot:motion},!message.force);
            }else if(this.link)this.broadcast({type,round,snapshot:message.snapshot},!message.force);
            this.applyWorld(message.snapshot);
            if (opening && this.live && this.state.round === round) {
                clearTimeout(this.loadTimeout);
                this.authority.send({type:'clock', round});
            }
        }
    }

    hostFailure(detail) {
        if (detail) console.error('Multiplayer host:', detail);
        this.leave();
        this.screen = 'disconnected';
        this.status = t(detail ? 'Could not load the arena.' : 'Could not find a clear launch position.');
        this.render();
    }

    applyState(state, shop) {
        if (!state?.players?.some(pilot => pilot.id === this.localId)) return;
        const previous = this.state;
        if (state.phase !== 'playing' || state.round !== previous?.round) this.pendingRound = undefined;
        if(previous && state.round!==previous.round && this.flight)this.clearFlight();
        if (state.phase!=='playing') this.confirmLeave=false;
        if (state.phase !== 'lobby') this.paintBay = undefined;
        this.state = state;
        this.shop = shop;
        if(state.settings.mode==='squad'){
            registerSquadLoadout(shop);
            if(previous?.phase!==state.phase||this.localPilot()?.starterReady){
                this.ui.runFitOpen=false;this.ui.runFitNotice='';this.ui.runMountId=undefined;
            }
            if(state.phase==='ended'&&previous?.phase!=='ended'){
                recordArenaRun({...shop,arena:{run:true}});
                if(this.flight)this.clearFlight();
            }
        }
        if (state.settings.mode==='drift') {
            this.openHangar();
            const sortie=this.localPilot().sortie;
            if (!state.settings.driftPractice && sortie?.outcome && this.hangar.pending) {
                this.saveHangar(settleDrift(this.hangar,{runId:state.runId,playerId:this.localId,
                    extracted:sortie.outcome==='extracted',cargo:sortie.cargo,toolUsed:sortie.toolUsed,intel:sortie.intel}));
            }
        }
        this.remainingSeconds = state.remainingSeconds;
        if (state.phase === 'lobby') {
            // Only a pilot with a seat needs the flight and collision graph.
            // A reconnect may go straight to play and await it in prepareRound.
            if (previous?.phase !== 'lobby') void this.loadFlightClass().catch(() => {});
            if (previous?.phase !== 'lobby' && this.flight) this.clearFlight();
            if (isQuickMode(state.settings.mode) || previous?.phase !== 'lobby' || !['loadout','drift-shop'].includes(this.screen)) this.screen = 'lobby';
            if (!this.native && this.host && this.link && previous?.phase === 'ended' && !this.roomUrl) void this.openRoomLink(this.link);
        } else if (state.phase === 'ended') {
            this.live = false;
            clearTimeout(this.loadTimeout);
            if (previous?.phase!=='ended' || this.screen!=='drift-shop') this.screen = 'ended';
        } else if (state.phase === 'playing') {
            if (!this.flight) void this.prepareRound(state);
            else if (this.localPilot().sortie?.outcome) this.screen='drift-result';
            else if (state.settings.mode!=='squad' && !this.localPilot().alive && !isQuickMode(state.settings.mode)) {
                const remaining=(this.lossAt??-2000)+1050-performance.now();
                if(remaining>0 && this.screen==='flight'){
                    clearTimeout(this.refitTimer);
                    this.refitTimer=setTimeout(()=>{
                        if(this.state?.phase==='playing' && !this.localPilot()?.alive){
                            this.screen='shop';
                            this.render();
                        }
                    },remaining);
                    return;
                }
                this.screen='shop';
            }
            else if ((this.live || this.screen==='reconnect') && this.screen !== 'score') this.screen = 'flight';
        }
        if (this.screen !== 'flight' || !this.view.panel.classList.contains('is-hidden')) this.render();
    }

    async loadFlightClass() {
        const mode=this.state?.settings.mode;
        // A solo launch can arrive one task after its lobby. Let both await
        // the same graph. Some WebKit versions expose uninitialised exports
        // on a second concurrent import of a still-loading class.
        if(!this.importingFlight || this.importingFlight.mode!==mode){
            const ready=mode==='squad'?import('./squadFlight.js'):
                mode==='drift'?import('./driftFlight.js'):import('./matchFlight.js');
            this.importingFlight={mode,ready};
        }
        const loading=this.importingFlight;
        try{
            const flight=await loading.ready;
            if(mode!==this.state?.settings.mode)return;
            this.Flight=mode==='squad'?flight.SquadFlight:flight.MatchFlight;
            this.DriftFlight=flight.DriftFlight;
            this.flightMode=mode==='squad'||mode==='drift'?mode:'arena';
        }finally{
            if(this.importingFlight===loading)this.importingFlight=undefined;
        }
    }

    async prepareRound(state) {
        if (this.pendingRound) return;
        const squad=state.settings.mode==='squad';
        if (!this.Flight||(this.flightMode??'arena')!==(squad?'squad':state.settings.mode==='drift'?'drift':'arena')) {
            // State snapshots may arrive repeatedly while loading. An ended
            // round, a rematch or leaving the room invalidates this start.
            this.pendingRound = state;
            this.screen = 'preparing';
            this.render();
            try {
                await this.loadFlightClass();
            } catch (error) {
                if (this.pendingRound === state) this.hostFailure(error);
                return;
            }
            if (this.pendingRound !== state) return;
            this.pendingRound = undefined;
        }
        const { starterShipId, starterGear, roleId } = this.localPilot();
        const fit = squad?{player:structuredClone(this.shop.player)}:createPilotFitting(starterShipId, roleId ? roleFit(roleId) : starterMultiplayerFit(starterShipId, starterGear));
        fit.player.shipPaints = { [starterShipId]: matchPaint(this.localPilot().paint) };
        this.pilotWriters=undefined;
        this.motionReader=new MotionReader();
        this.motionWriter=undefined;
        this.squadReader=undefined;
        this.squadWake=undefined;
        const flight = new this.Flight(this);
        this.driftSelection=undefined;
        this.driftPanel='course';
        this.flight = flight;
        this.screen = 'preparing';
        this.render();
        // Session startup is shared by the title and the arena. Let a cancelled load
        // finish and dispose its session before a rematch requests a new one.
        if (this.loadingFlight) {
            await this.loadingFlight;
            if (this.flight !== flight || this.state?.phase !== 'playing') return;
        }
        const loading = this.loadingFlight = this.startFlight({
            multiplayer: flight, scenario: 'free-flight', site: state.settings.siteId, seed: state.seed, starterPlayer: fit.player,
        });
        const session = await loading;
        this.loadingFlight = undefined;
        if (this.flight !== flight || this.state?.phase !== 'playing') {
            if (session) this.stopFlight(session);
            if (this.flight === flight) this.flight = undefined;
            if (this.screen) this.render();
            return;
        }
        if (!session) {
            this.leave();
            this.screen = 'disconnected';
            this.status = t('Could not load the arena.');
            this.render();
            return;
        }
        flight.attach(session);
        // Wait for solid raid hardware before signalling that we can fly.
        // On slower devices construction yields between individual parts.
        if (flight.signals?.drift) {
            await flight.signals.drift.ready;
            if(this.flight!==flight || this.state?.phase!=='playing')return;
        }
        if (this.host) {
            this.loadTimeout = setTimeout(() => this.authority?.send({type:'timeout', round:state.round}), 90_000);
            this.authority.send({type:'prepare', round:state.round, field:squad?undefined:matchFieldData(session)});
        } else this.send(HOST, { type: 'ready', round: state.round });
    }

    applyWorld(snapshot) {
        if (!this.live && this.state.phase==='playing' && !this.state.settings.driftPractice && this.localPilot()?.sortie && !this.hangar.pending) {
            const pilot=this.localPilot(), h=this.hangar;
            if (pilot.shipId!==h.shipId || pilot.starterGear.guns!==h.gear.guns || pilot.starterGear.utility!==h.gear.utility || pilot.sortie.tool!==h.tool) return this.leave();
            if (!pilot.sortie.outcome) this.saveHangar(launchDrift(h,{runId:this.state.runId,playerId:this.localId}));
        }
        const wakingHidden=!this.live && !this.host && this.canWake && document.hidden;
        if (this.state.phase === 'playing') this.live = true;
        else if (!this.live && this.state.phase !== 'ended') return;
        const now = performance.now();
        const jumpChanged = this.flight.updateSnapshot(snapshot, now);
        if (wakingHidden) this.presence(true);
        if (!this.host && this.live && this.flight.clock && this.lastPressure!==this.flight.clock.pressure) {
            // Ordered, on a level change only. A guest affects only its own writer.
            this.lastPressure=this.flight.clock.pressure;
            this.send(HOST,{type:'reception',round:this.state.round,level:this.lastPressure});
        }
        if (this.screen === 'preparing' && this.live) {
            this.screen = 'flight';
            this.render();
        }
        // Draw the boundary once when visible, even if the frame scheduler
        // is still waking up after the load or refit screen. The host starts
        // its round timer only after submitting this first cockpit frame.
        const session = this.flight.session;
        if (jumpChanged && !document.hidden && !session.ui.isModalOpen) session.syncRender(0, now);
        if (this.screen === 'score' || this.screen==='drift-result') {
            const displayedTime = matchClock(this.remainingSeconds);
            if (this.screen==='score' && this.flight.signals?.drift && displayedTime !== this.displayedTime && !this.confirmLeave)this.render();
            else if (this.state.settings.mode !== 'blackbox' && displayedTime !== this.displayedTime) this.view.setClock(displayedTime);
            this.displayedTime = displayedTime;
        }
    }

    applySurvey(sector){
        if(!sector || this.state?.settings.mode!=='drift' || !this.localPilot()?.alive)return;
        this.state.sector=sector;
        this.localPilot().sortie.intel=sector.intel;
    }

    gate(gate,verb) {
        const message={type:'gate',round:this.state.round,gate,verb};
        if(this.host)this.authority.send({...message,id:HOST});
        else this.send(HOST,message);
    }

    radio(reply){
        if(this.state?.settings.mode==='squad')return this.flight?.call();
        const message={type:'radio',round:this.state.round,reply};
        if(this.host)this.authority.send({...message,id:HOST});
        else this.send(HOST,message);
    }

    sendInput(input, reliable) {
        if (this.host) this.authority.send({type:'input', id:HOST, round:this.state.round, input});
        else this.send(HOST, { type: 'input', round: this.state.round, input }, this.fastInput && !reliable);
    }

    disconnected(id, reason, invite) {
        if (this.host) {
            // Only a pending offer can expire. A departing pilot must not clear a newer invite.
            if (invite && this.invite === invite) this.invite = this.inviteUrl = this.reply = '';
            id=this.pilotId(id);
            const seat=this.seats?.get(id);
            if(seat?.peer && this.state?.phase==='playing' && (this.live || this.state.settings.mode==='squad')){
                seat.peer=null;
                this.authority.send({type:'handoff',id,round:this.state.round,away:true});
                return;
            }
            this.seats?.delete(id);
            this.authority?.send({type:'disconnect', id});
            if (!this.state?.players.some(pilot => pilot.id === id) && this.screen === 'lobby' && reason !== 'Invite cancelled.') {
                this.status = t(reason);
                this.render();
            }
        } else {
            if(this.screen==='reconnect' && this.seat && (!this.state || this.state.phase==='playing')){
                this.closeLink();
                this.guestReply='';
                this.busy=undefined;
                this.status=t(reason || 'The room is unavailable.');
                if(this.native)this.makeLink('guest').browse();
                this.render();
                return;
            }
            if(this.seat && this.state?.phase==='playing' && (this.live || this.state.settings.mode==='squad')){
                this.closeLink();
                this.nearbyName=undefined;
                if (!this.flight?.session) {
                    this.pendingRound=undefined;
                    if (this.flight) this.clearFlight();
                }
                this.live=false;
                this.screen='reconnect';
                this.rejoinUntil=Date.now()+60000;
                this.guestReply='';
                this.prefilledInvite=false;
                this.roomToken=undefined;
                this.joinCode=this.rejoinRoom??'';
                this.status='';
                this.render();
                if(this.rejoinRoom && !this.native)void this.act('join-code');
                if(this.native){this.joiningNearby=undefined;this.makeLink('guest').browse();}
                return;
            }
            this.leave();
            this.screen = 'disconnected';
            this.status = t(reason || 'The host left the room.');
            this.render();
        }
    }

    clearFlight() {
        this.loss = this.lossAt = undefined;
        this.suspended=false;
        this.waitingFrame=undefined;
        this.lastPressure=0;
        clearTimeout(this.loadTimeout);
        clearTimeout(this.refitTimer);
        this.flight?.dispose?.();
        this.squadReader=undefined;
        this.flight?.signals?.dispose();
        this.flight = undefined;
        this.live = false;
        this.stopFlight();
    }

    closeLink() {
        const link = this.link;
        this.link = undefined;
        link?.close();
    }

    leave() {
        this.pendingRound = undefined;
        if (this.hangar?.pending) this.saveHangar(abandonDrift(this.hangar,{intel:this.localPilot()?.sortie?.intel}));
        this.confirmLeave=false;
        this.qr=false;
        this.seat=this.seats=this.rejoinRoom=undefined;
        this.pickingSite = false;
        if (this.link && !this.host) this.send(HOST, { type: 'leave' });
        this.closeLink();
        this.authority?.close();
        this.authority = undefined;
        if (this.flight) this.clearFlight();
        Object.assign(this, {
            paintBay: undefined, state: undefined, shop: undefined, host: false, localId: undefined,
            localOnly: false, launchAfterLoadout: false,
            status: '', screen: '', invite: '', inviteUrl:'', rejoinUntil:undefined, reply: '', roomUrl: '', roomCode: '', roomToken: undefined, guestReply: '', busy: undefined,
            waiting:false, resume:undefined, nearbyName:undefined, requests:[], nativeRooms: [], nativeHosting: false, joiningNearby: undefined,
        });
        if (roomTokenFromUrl()) history.replaceState(null, '', location.pathname + location.search);
        this.render();
        this.ui.root.querySelector('[data-ui-command="multiplayer"]')?.focus({ preventScroll: true });
    }
}
