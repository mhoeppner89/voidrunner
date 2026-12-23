// Helix Freeport as complete three-dimensional rooms.
import {prepareRoomViews} from './helixVisibility.js';
import {Look} from './opusHelixKit.js';
import {buildBar} from './opusHelixBar.js';
import {buildPort} from './opusHelixPort.js';

// Synchronous. The caller owns the renderer, the scene and its disposal; this
// module owns the light volumes, the wear map and the floor mirror.
export function createOpusHelix({scene,camera,room,people=[],ship=null,buildMarket,roomLights}){
    const lowPower=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
    // Lamp positions and blockers are fixed during a station visit.
    // The occupied stool is the one change to the bar's baked geometry.
    const lightKey=room+':'+lowPower+':'+(room==='bar'&&people.includes('lane-patron'));
    const look=new Look({lowPower,roomLights,lightKey}),set=(buildMarket??(room==='bar'?buildBar:buildPort))({scene,camera,people,ship,look});
    const resize=aspect=>{set.resize(aspect);};
    resize(camera.aspect||16/9);set.update(0,undefined);
    prepareRoomViews(scene,camera,set.mirror,room==='bar'?.37:room==='market'?.69:1.06);
    return {anchors:set.anchors,display:set.display,resize,update:set.update,...(set.flight?{flight:set.flight}:{}),dispose(){set.dispose?.();set.mirror?.dispose();look.dispose();}};
}
