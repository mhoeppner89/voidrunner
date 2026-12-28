import { MAX_GUESTS } from './matchCapacity.js';
import {roomEndpoint, onlineRooms, newToken, packSignal, unpackSignal, roomRequest, roomCodeFrom, roomTokenFromUrl, TOKEN_PATTERN} from './peerSignal.js';
import {sendPacket, receivePacket, encodeMotion, expandMotion} from './peerPacket.js';
export {roomCodeFrom, roomTokenFromUrl} from './peerSignal.js';

// Only Squadron Run sends binary messages. Keep the protocol and round
// outside the codec so the same session checks apply to both channels.
function squadFrame(data) {
    if (data.byteLength < 5 || data.byteLength > 65536) return;
    const view=new DataView(data);
    if (view.getUint8(0)!==0x53) return;
    return {type:'squad-frame',v:view.getUint8(1),round:view.getUint16(2),data:data.slice(4)};
}

const SIGNAL_TTL = 300_000;
const POLL_MS = 700;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function collectIce(pc, type) {
    const description = type === 'offer' ? await pc.createOffer() : await pc.createAnswer();
    await pc.setLocalDescription(description);
    if (pc.iceGatheringState !== 'complete') {
        await new Promise(resolve => {
            const done = () => {
                clearTimeout(timer);
                pc.removeEventListener('icegatheringstatechange', changed);
                pc.removeEventListener('signalingstatechange', changed);
                resolve();
            };
            const changed = () => {
                if (pc.iceGatheringState === 'complete' || pc.signalingState === 'closed') done();
            };
            const timer = setTimeout(done, 6000);
            pc.addEventListener('icegatheringstatechange', changed);
            pc.addEventListener('signalingstatechange', changed);
            changed();
        });
    }
    if (pc.signalingState === 'closed') throw Error('Connection cancelled.');
    if (!/^a=candidate:/m.test(pc.localDescription?.sdp || ''))
        throw Error('No local network address was available. Check local network access and try again.');
    return pc.localDescription;
}

export class PeerLink {
    constructor({role, onOpen = () => {}, onMessage = () => {}, onClose = () => {},
        onError = () => {}, onRequests = () => {}, canResume = () => false,
        rtcConfig = {iceServers:[]}, endpoint = roomEndpoint ?? './multiplayer',
        pageUrl = globalThis.location?.href} = {}) {
        if (role !== 'host' && role !== 'guest') throw Error('Choose host or guest.');
        if (typeof RTCPeerConnection !== 'function') throw Error('WebRTC is unavailable in this browser. Try opening the game over HTTPS.');
        Object.assign(this, {role, onOpen, onMessage, onClose, onError, onRequests, canResume, rtcConfig, pageUrl});
        this.endpoint = new URL(endpoint, pageUrl);
        if (endpoint !== roomEndpoint && this.endpoint.origin !== new URL(pageUrl).origin) throw Error('The room service must be on the game site.');
        this.peers = new Map();
        this.life = new AbortController();
        this.room = null;
        this.listing = {seats:MAX_GUESTS, listed:true};
    }

    get peerIds() {
        return [...this.peers].filter(([, p]) => p.open).map(([id]) => id);
    }

    requireRole(role) {
        if (this.life.signal.aborted) throw Error('This lobby has closed.');
        if (this.role !== role) throw Error('This action belongs to the ' + role + '.');
    }

    addPeer(id, signalId, internet = false) {
        if (this.life.signal.aborted) throw Error('This lobby has closed.');
        if (this.peers.has(id)) throw Error('This connection already exists.');
        if (this.peers.size >= (this.role === 'host' ? MAX_GUESTS : 1))
            throw Error(this.role === 'host' ? 'All guest seats are reserved.' : 'Leave the current connection before joining another.');
        // Local helper and native sessions stay on the LAN.
        const config = internet ? {...this.rtcConfig, iceServers:[{urls:'stun:stun.l.google.com:19302'}]} : this.rtcConfig;
        const pc = new RTCPeerConnection(config);
        // Both sides create stream 0. Either can make the offer and no in-band
        // channel announcement can arrive ahead of the guest's game handlers.
        let channel;
        try { channel = pc.createDataChannel('voidrunner-1', {negotiated:true, id:0, ordered:true}); }
        catch (error) { pc.close(); throw error; }
        channel.binaryType='arraybuffer';
        const peer = {pc, channel, internet, id, signalId, open:false, grace:0, partial:''};
        // Never fragment across unreliable packets. Opening states, fittings,
        // purchases, bolt births and hits always use the ordered channel.
        try {
            peer.motion=pc.createDataChannel('flight-4',{negotiated:true,id:2,ordered:false,maxRetransmits:0});
            peer.motion.binaryType='arraybuffer';
            peer.motion.onmessage=event=>{
                if(peer.open && this.role==='guest' && event.data instanceof ArrayBuffer && event.data.byteLength<=8192){
                    const frame=squadFrame(event.data);
                    if(frame)this.onMessage(id,frame);
                    return;
                }
                if(!peer.open || typeof event.data!=='string' || event.data.length>8192)return;
                try {
                    const msg=JSON.parse(event.data);
                    if(this.role==='guest' && msg?.type==='world')this.onMessage(id,expandMotion(msg));
                    if(this.role==='host' && msg?.type==='input')this.onMessage(id,msg);
                }catch{/* a disposable sample */}
            };
        } catch { /* use the ordered transport when a second channel is unavailable */ }
        this.peers.set(id, peer);
        const lost = reason => { if (this.peers.get(id) === peer) this.disconnect(id, reason); };
        peer.deadline = setTimeout(() => lost('The connection timed out. Send a fresh invite.'), SIGNAL_TTL);
        channel.onopen = () => {
            if (this.peers.get(id) !== peer) return;
            clearTimeout(peer.deadline);
            peer.open = true;
            this.onOpen(id);
        };
        channel.onmessage = event => {
            if(event.data instanceof ArrayBuffer){
                const frame=this.role==='guest' && !peer.partial && squadFrame(event.data);
                if(!frame)return lost('Invalid game message.');
                this.onMessage(id,frame);
                return;
            }
            let message;
            try { message = receivePacket(peer, event.data); } catch { return lost('Invalid game message.'); }
            if (message?.type==='hello')peer.compact=message.motionFormat===1;
            if (message) this.onMessage(id, message);
        };
        channel.onclose = () => lost('Peer left the session.');
        channel.onerror = () => lost('The game connection failed.');
        pc.oniceconnectionstatechange = () => {
            clearTimeout(peer.grace);
            if (['failed','closed'].includes(pc.iceConnectionState)) lost(internet ? 'No direct route. Try another network or play on the same Wi-Fi.' : 'The direct connection failed. Check that both pilots are on the same Wi-Fi.');
            else if (pc.iceConnectionState === 'disconnected')
                peer.grace = setTimeout(() => lost(internet ? 'Peer lost the connection.' : 'Peer lost the Wi-Fi connection.'), 8000);
        };
        return peer;
    }

    async makeOffer(id, signalId, internet) {
        const peer = this.addPeer(id, signalId, internet);
        try {
            const code = await packSignal(signalId, await collectIce(peer.pc, 'offer'));
            if (this.peers.get(id) !== peer) throw Error('Connection cancelled.');
            if (this.role === 'host') peer.invite = code;
            return code;
        } catch (error) { this.disconnect(id, error.message); throw error; }
    }

    async makeAnswer(id, offer, internet) {
        const peer = this.addPeer(id, offer.id, internet);
        try {
            await peer.pc.setRemoteDescription(offer.description);
            return await packSignal(offer.id, await collectIce(peer.pc, 'answer'));
        } catch (error) { this.disconnect(id, error.message); throw error; }
    }

    async applyAnswer(id, answer) {
        const peer = this.peers.get(id);
        if (!peer || peer.signalId !== answer.id || peer.pc.signalingState !== 'have-local-offer')
            throw Error('This reply belongs to another invite or has already been used.');
        await peer.pc.setRemoteDescription(answer.description);
        peer.invite = undefined;
        if (!peer.open) {
            clearTimeout(peer.deadline);
            peer.deadline = setTimeout(() => this.disconnect(id, peer.internet ? 'No direct route. Try another network or play on the same Wi-Fi.' : 'The direct connection timed out. Check the Wi-Fi network.'), 30_000);
        }
    }

    async createInvite(internet = false) {
        this.requireRole('host');
        const id = newToken();
        return this.makeOffer(id, id, internet);
    }

    async cancelInvite(code) {
        this.requireRole('host');
        const {id} = await unpackSignal(code, 'offer');
        if (this.peers.get(id)?.pc.signalingState === 'have-local-offer') this.disconnect(id, 'Invite cancelled.');
    }

    async acceptInvite(code, internet = false) {
        this.requireRole('guest');
        return this.makeAnswer('host', await unpackSignal(code, 'offer'), internet);
    }

    async acceptReply(code) {
        this.requireRole('host');
        const answer = await unpackSignal(code, 'answer');
        await this.applyAnswer(answer.id, answer);
    }

    request(body) { return roomRequest(this.endpoint, body, this.life.signal); }

    // The four-digit code guests type; empty until the room service answers.
    get roomCode() { return this.room?.code ?? ''; }

    approvedName(id) { return this.peers.get(id)?.approvedName; }

    setListing(seats, listed, away) {
        if (seats===this.listing.seats && listed===this.listing.listed && away===this.away) return;
        this.listing = {seats,listed};
        this.away = away;
        this.wake?.();
    }

    async decide(id, allow) {
        this.requireRole('host');
        if (!this.room) throw Error('This room has expired or closed.');
        const {room,key}=this.room;
        await this.request({action:allow?'approve':'decline',room,key,id});
        this.wake?.();
    }

    async openRoom(name) {
        this.requireRole('host');
        if (!this.room) {
            this.roomOpening ??= this.request({action:'create',name,...this.listing}).then(room => {
                this.requireRole('host');
                this.room = room;
                void this.pollHost(room);
            }).finally(() => { this.roomOpening = null; });
            await this.roomOpening;
        }
        const url = new URL(this.pageUrl);
        url.hash = 'room=' + this.room.room;
        return url.href;
    }

    async pollHost(room) {
        const results = new Map();
        const auth = {room:room.room, key:room.key};
        let failures = 0;
        while (!this.life.signal.aborted && this.room === room) {
            try {
                const listing = this.listing;
                const {requests, offers} = await this.request({...auth,action:'poll',...listing});
                if (this.room !== room) return;
                const waiting = [];
                for (const {id,name,resume} of requests) {
                    if (resume) {
                        const allow=this.canResume(resume);
                        if (allow!==undefined) await this.decide(id,allow);
                    } else if (this.listing.seats) waiting.push({id,name});
                }
                this.onRequests(waiting);
                const pending = new Set(offers.map(o => o.id));
                for (const id of results.keys()) if (!pending.has(id)) results.delete(id);
                for (const {id, offer, name} of offers) {
                    if (!results.has(id)) {
                        try {
                            const answer = await this.makeAnswer(id, await unpackSignal(offer, 'offer'), onlineRooms);
                            const peer = this.peers.get(id);
                            if (peer) {
                                peer.approvedName = name;
                                // A guest can leave after receiving approval. Release
                                // an unanswered seat well before a manual invite expires.
                                clearTimeout(peer.deadline);
                                peer.deadline=setTimeout(()=>this.disconnect(id,'Guest connection has closed.'),30000);
                            }
                            results.set(id, {answer});
                        } catch (error) { results.set(id, {error:error.message}); }
                    }
                    try { await this.request({...auth, action:'answer', id, ...results.get(id)}); }
                    catch (error) {
                        if (error.status !== 409) throw error;
                        this.disconnect(id, 'Guest cancelled the connection.');
                    }
                }
                failures = 0;
                if (this.listing !== listing) continue;
            } catch (error) {
                if (this.life.signal.aborted || this.room !== room) return;
                if (error.status === 410 || error.status === 403) {
                    this.room = null;
                    this.onRequests([]);
                    this.onError(error);
                    return;
                }
                if (++failures === 3) this.onError(error);
            }
            // Keep the code alive during play. Wake immediately for a lost seat.
            if (this.life.signal.aborted) return;
            const delay = failures ? 2500 : this.listing.seats || this.away ? 1400 : 12000;
            await new Promise(resolve => {
                const timer = setTimeout(resolve, delay);
                this.wake = () => { clearTimeout(timer); resolve(); };
            });
            this.wake = undefined;
        }
    }

    async joinRoom(value, name, resume, onApproved = () => {}) {
        this.requireRole('guest');
        const code = roomCodeFrom(value);
        const room = code ? null : TOKEN_PATTERN.test(value) ? value : roomTokenFromUrl(value);
        if (!room && !code) throw Error('This room link is incomplete.');
        const joined = await this.request({action:'join', code, room, name, resume});
        const auth = {room:joined.room, id:joined.id, key:joined.key};
        try {
            const deadline = Date.now() + 55000;
            while (Date.now() < deadline && !this.life.signal.aborted) {
                const result = await this.request({...auth, action:'read'});
                if (result.error) throw Error(result.error);
                if (result.approved) {
                    onApproved();
                    const offer = await this.makeOffer('host', newToken(), onlineRooms);
                    await this.request({...auth,action:'offer',offer});
                }
                if (result.answer) {
                    await this.applyAnswer('host', await unpackSignal(result.answer, 'answer'));
                    return;
                }
                await sleep(POLL_MS);
            }
            throw Error('The host did not answer. Ask them to reopen the lobby.');
        } catch (error) {
            this.disconnect('host', error.message);
            throw error;
        } finally {
            void roomRequest(this.endpoint, {...auth, action:'finish'}).catch(() => {});
        }
    }

    send(id, message, {latest = false} = {}, encode = JSON.stringify) {
        const peer = this.peers.get(id);
        if (!peer?.open || peer.channel.readyState !== 'open') return false;
        if(message.type==='squad-frame'){
            const {data,v,round}=message;
            if(!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength>65532 ||
                !Number.isInteger(round) || round<0 || round>65535 || !Number.isInteger(v) || v<0 || v>255)return false;
            const channel=latest && data.byteLength<=8188 && peer.motion?.readyState==='open' ? peer.motion : peer.channel;
            if(latest && channel.bufferedAmount>16384)return false;
            const packet=new Uint8Array(4+data.byteLength);
            packet[0]=0x53;packet[1]=v;packet[2]=round>>>8;packet[3]=round;
            packet.set(new Uint8Array(data),4);
            try{channel.send(packet.buffer);return true;}catch{return false;}
        }
        if(latest && (message.type==='world'||message.type==='input') && peer.motion?.readyState==='open'){
            // Skip superseded controls instead of queuing stale steering
            // behind a slow transfer. A new held sample follows in 33 ms.
            if(peer.motion.bufferedAmount>(message.type==='input'?1024:16384))return false;
            const data=peer.compact && message.type==='world' ? encodeMotion(message) : encode(message);
            if(data.length<=8192){
                try{peer.motion.send(data);return true;}catch{return false;}
            }
        }
        if (latest && peer.channel.bufferedAmount > 32 * 1024) return false;
        if (peer.channel.bufferedAmount > 512 * 1024) {
            this.disconnect(id, 'The connection could not keep up.');
            return false;
        }
        try {
            sendPacket(peer.channel, encode(message));
            return true;
        } catch (error) {
            this.disconnect(id, error.message);
            return false;
        }
    }

    broadcast(message, options, text) {
        const encode = () => text ??= JSON.stringify(message);
        for (const [id, peer] of this.peers) if (peer.open) this.send(id, message, options, encode);
    }

    disconnect(id, reason = 'Peer left the session.') {
        const peer = this.peers.get(id);
        if (!peer) return;
        this.peers.delete(id);
        clearTimeout(peer.deadline);
        clearTimeout(peer.grace);
        peer.channel.onclose = peer.channel.onopen = peer.channel.onerror = peer.channel.onmessage = null;
        peer.pc.oniceconnectionstatechange = null;
        peer.channel.close();
        peer.pc.close();
        this.onClose(id, reason, peer.invite);
    }

    close() {
        if (this.life.signal.aborted) return;
        this.life.abort();
        this.wake?.();
        if (this.room) {
            const {room, key} = this.room;
            this.room = null;
            void roomRequest(this.endpoint, {action:'close', room, key}).catch(() => {});
        }
        for (const id of this.peers.keys()) this.disconnect(id, 'Lobby closed.');
    }
}
