// Adapt Node's worker_threads port to the module worker's browser globals.
import { parentPort } from 'node:worker_threads';
globalThis.self = globalThis;
self.location = new URL('../../src/game/multiplayer/matchHostWorker.js?test', import.meta.url);
self.postMessage = data => parentPort.postMessage(data);
await import(self.location.href);
parentPort.on('message', data => self.onmessage({data}));
