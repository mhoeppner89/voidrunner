// Helix Freeport as complete three-dimensional rooms.
import {buildRoom} from './dockRoom.js';
import {finishBuild} from './opusHelixKit.js';
import {buildBarSteps} from './opusHelixBar.js';
import {buildPort} from './opusHelixPort.js';

// The caller owns the renderer, the scene and its disposal; this
// module owns the light volumes, the wear map and the floor mirror.
export function createOpusHelix(params){return finishBuild(roomSteps(params));}

export function roomSteps(params){
    const steps=params.room==='bar'?buildBarSteps:params.marketSteps;
    return buildRoom(params,steps??function* (set){return (params.buildMarket??buildPort)(set);});
}
