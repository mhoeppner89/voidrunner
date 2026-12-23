// Helix Freeport as complete three-dimensional rooms.
import {Look} from './opusHelixKit.js';
import {buildBar} from './opusHelixBar.js';
import {buildPort} from './opusHelixPort.js';

// Synchronous. The caller owns the renderer, the scene and its disposal; this
// module owns the light volumes, the wear map and the floor mirror.
export function createOpusHelix({scene,camera,room,people=[],ship=null,buildMarket}){
    const lowPower=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
    const look=new Look({lowPower}),set=(buildMarket??(room==='bar'?buildBar:buildPort))({scene,camera,people,ship,look});
    const resize=aspect=>{set.resize(aspect);};
    resize(camera.aspect||16/9);set.update(0,undefined);
    return {anchors:set.anchors,display:set.display,resize,update:set.update,...(set.flight?{flight:set.flight}:{}),dispose(){set.dispose?.();set.mirror?.dispose();look.dispose();}};
}
