import { MAX_GUESTS } from './matchCapacity.js';
// Installed apps supply the socket and Bonjour bridge before the game starts.
// A host can also invite browsers directly, without running a room service.
const MAX_MESSAGE = 256 * 1024;
const MAX_ROOMS = 64;

// The installed bridge passes JSON strings. Only encode the binary body,
// keeping the same latest-sample queue and ordered event delivery as PvP.
function payloadFor(message) {
    if(message.type!=='squad-frame')return JSON.stringify(message);
    const bytes=new Uint8Array(message.data);
    let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return JSON.stringify({...message,data:btoa(binary)});
}

export function nativeBridgeAvailable(target = globalThis.window) {
    return typeof target?.VoidrunnerNative?.postMessage === 'function';
}

export class NativeLink {
    constructor({ role, onOpen, onMessage, onClose, onError, onRooms, onHosting, target = window }) {
        if (!nativeBridgeAvailable(target)) throw Error('Native LAN is unavailable.');
        if (role !== 'host' && role !== 'guest') throw Error('Choose host or guest.');
        Object.assign(this, { role, onOpen, onMessage, onClose, onError, onRooms, onHosting, target });
        this.session = Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
        this.peers = new Set();
        this.receiver = value => this.receive(value);
        target.__voidrunnerNativeReceive = this.receiver;
    }

    get peerIds() {
        return this.web ? [...this.peers, ...this.web.peerIds] : [...this.peers];
    }

    async createInvite() {
        // displayMode imports this module on the title screen, before multiplayer loads.
        const { PeerLink } = await import('./peerLink.js');
        if (this.closed || this.role !== 'host' || !this.visible) throw Error('This lobby has closed.');
        this.web ??= new PeerLink({
            role: 'host',
            onOpen: id => {
                // A nearby pilot or bot may have taken the last seat during the exchange.
                if (!this.visible || this.peerIds.length > MAX_GUESTS) this.web.disconnect(id);
                else this.onOpen?.(id);
            },
            onMessage: this.onMessage,
            onClose: this.onClose,
        });
        return this.web.createInvite();
    }

    acceptReply(code) {
        return this.web.acceptReply(code);
    }

    cancelInvite(code) {
        return this.web.cancelInvite(code);
    }

    post(type, args = {}) {
        if (this.closed) return false;
        try {
            this.target.VoidrunnerNative.postMessage(JSON.stringify({ session: this.session, type, ...args }));
            return true;
        } catch {
            this.onError?.(Error('Could not reach the local network service.'));
            return false;
        }
    }

    browse() {
        if (this.role === 'guest' && !this.peers.has('host')) return this.post('browse');
        return false;
    }

    host(name) {
        if (this.role !== 'host') return false;
        this.visible = true;
        return this.post('host', { name });
    }

    join(roomId) {
        if (this.role !== 'guest' || !roomId || this.peers.has('host')) return false;
        return this.post('join', { roomId });
    }

    setVisibility(visible) {
        if (this.role !== 'host' || this.visible === visible) return;
        this.visible = visible;
        this.post('visibility', { visible });
    }

    send(peerId, message, options) {
        if (!this.peers.has(peerId)) return this.web?.send(peerId, message, options) ?? false;
        return this.sendPayload(peerId, payloadFor(message), options);
    }

    sendPayload(peerId, payload, { latest = false } = {}) {
        if (payload.length > MAX_MESSAGE) {
            this.disconnect(peerId);
            return false;
        }
        return this.post('send', { peerId, payload, latest });
    }

    broadcast(message, options) {
        // Reuse the same encoded snapshot across Wi-Fi sockets and data channels.
        const payload = this.peers.size ? payloadFor(message) : undefined;
        for (const id of this.peers) this.sendPayload(id, payload, options);
        this.web?.broadcast(message, options, payload);
    }

    disconnect(peerId) {
        if (this.peers.has(peerId)) this.post('disconnect', { peerId });
        else this.web?.disconnect(peerId);
    }

    close() {
        this.post('close');
        this.closed = true;
        this.peers.clear();
        this.web?.close();
        if (this.target.__voidrunnerNativeReceive === this.receiver)
            delete this.target.__voidrunnerNativeReceive;
    }

    receive(value) {
        if (this.closed || typeof value !== 'string' || value.length > MAX_MESSAGE * 6) return;
        let event;
        try { event = JSON.parse(value); }
        catch { return; }
        if (event?.session !== this.session) return;
        const { type, peerId } = event;
        if (type === 'rooms' && this.role === 'guest' && Array.isArray(event.rooms)) {
            const rooms = new Map();
            for (const room of event.rooms.slice(0, MAX_ROOMS)) {
                if (typeof room?.id !== 'string' || !room.id || room.id.length > 160 || typeof room.name !== 'string') continue;
                rooms.set(room.id, { id: room.id, name: room.name.slice(0, 80) });
            }
            this.onRooms?.([...rooms.values()].sort((a, b) => a.name.localeCompare(b.name)));
        } else if (type === 'hosting' && this.role === 'host') {
            this.onHosting?.();
        } else if (type === 'error') {
            this.onError?.(Object.assign(new Error(String(event.message || 'Local network unavailable.')), { code: event.code }));
        } else if (typeof peerId === 'string' && peerId.length > 0 && peerId.length <= 64) {
            if (type === 'open') {
                if (this.peers.has(peerId)) return;
                if (this.role === 'guest' ? peerId !== 'host' : peerId === 'host' || this.visible === false || this.peerIds.length >= MAX_GUESTS) {
                    this.post('disconnect', { peerId });
                    return;
                }
                this.peers.add(peerId);
                this.onOpen?.(peerId);
            } else if (type === 'close' && this.peers.delete(peerId)) {
                this.onClose?.(peerId, String(event.reason || 'Peer left the room.'));
            } else if (type === 'message' && this.peers.has(peerId)) {
                let message;
                try {
                    if (typeof event.payload !== 'string' || event.payload.length > MAX_MESSAGE) throw Error();
                    message = JSON.parse(event.payload);
                    if (message?.type==='squad-frame') {
                        if (this.role!=='guest' || typeof message.data!=='string' || !message.data.length ||
                            message.data.length>87376 || !Number.isInteger(message.round) || message.round<0 || message.round>65535) throw Error();
                        const raw=atob(message.data), bytes=new Uint8Array(raw.length);
                        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
                        message.data=bytes.buffer;
                    }
                    if (!message || typeof message !== 'object' || Array.isArray(message)) throw Error();
                } catch {
                    this.disconnect(peerId);
                    return;
                }
                this.onMessage?.(peerId, message);
            }
        }
    }
}
