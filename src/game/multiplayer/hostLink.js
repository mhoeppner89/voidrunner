// Queue commands while the worker's module graph (including packed colliders)
// loads. Only replay before its listening handshake, never after a live match.
export class HostLink {
    constructor(onMessage, onFailure, test = false) {
        this.test = test;
        this.pending = [];
        this.onMessage = onMessage;
        this.onFailure = onFailure;
        try {
            const url = new URL('./matchHostWorker.js', import.meta.url);
            if (test) url.searchParams.set('test', '1');
            const worker = this.worker = new Worker(url, {type:'module', name:'Voidrunner match'});
            worker.onmessage = ({data}) => {
                if (this.closed || worker !== this.worker) return;
                if (data.type === 'listening') this.connect(worker);
                else onMessage(data);
            };
            worker.onerror = event => {
                event.preventDefault();
                if (this.closed || worker !== this.worker) return;
                worker.terminate();
                this.worker = undefined;
                if (this.pending) void this.fallback();
                else onFailure(event.message);
            };
        } catch { void this.fallback(); }
    }

    async fallback() {
        try {
            const {MatchHost} = await import('./matchHost.js');
            if (this.closed) return;
            // MessageChannel preserves FIFO and structured-clone isolation on
            // older WebKit too. In particular field transforms cannot alias.
            const channel = new MessageChannel();
            this.local = new MatchHost(data => channel.port2.postMessage(data));
            if (this.test) {
                const {enableHostDebug} = await import('./matchHostDebug.js');
                if (this.closed) { channel.port1.close(); channel.port2.close(); return; }
                enableHostDebug(this.local);
            }
            this.localPort = channel.port2;
            channel.port2.onmessage = ({data}) => this.local.receive(data);
            channel.port1.onmessage = ({data}) => this.onMessage(data);
            this.connect(channel.port1);
        } catch (error) { if (!this.closed) this.onFailure(error.message); }
    }

    connect(port) {
        this.port = port;
        for (const data of this.pending) port.postMessage(data);
        this.pending = null;
    }

    send(data) {
        if (this.closed) return;
        if (this.pending) this.pending.push(data);
        else this.port.postMessage(data);
    }

    close() {
        this.closed = true;
        this.worker?.terminate();
        this.local?.stop();
        this.localPort?.close();
        this.port?.close?.();
        this.pending = null;
    }
}
