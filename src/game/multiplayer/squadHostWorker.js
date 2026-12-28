import { SquadSimulation } from './squadSimulation.js';

const simulation=new SquadSimulation((data,transfers)=>postMessage(data,transfers??[]));
self.onmessage=({data})=>void simulation.receive(data);
// Packed colliders and the language catalogue use top-level await. A
// pre-handshake postMessage can arrive before this handler exists.
self.postMessage({type:'listening'});
