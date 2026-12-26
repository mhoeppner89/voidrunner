// Shared lighting, reflection and visibility setup for a single port visit.
import {prepareRoomViews} from './helixVisibility.js';
import {barRoster} from './barCustomers.js';
import {Look} from './opusHelixKit.js';

export function* buildRoom({scene,camera,room,people=[],ship=null,roomLights,roomTextures,port,visit,barLevel,worldSeed},steps){
    const lowPower=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
    const seats=room==='bar'?barRoster(port,people,visit,barLevel):undefined;
    const customers=seats?Object.values(seats):[];
    // A regular with dialogue keeps their existing place and body.
    if(customers.length)people=people.filter(id=>!customers.some(c=>c.id===id));
    // Lamp positions and blockers are fixed during a station visit.
    // The occupied stool is the one change to the bar's baked geometry.
    const lightKey=room+':'+lowPower+':'+(room==='bar'&&people.includes('lane-patron'));
    const look=new Look({lowPower,roomLights,roomTextures,lightKey});
    const params={scene,camera,room,people,ship,look,port,seats,worldSeed};
    yield;
    const set=yield* steps(params);
    yield;
    const resize=aspect=>{set.resize(aspect);};
    resize(camera.aspect||16/9);set.update(0,undefined);
    prepareRoomViews(scene,camera,set.mirror,room==='bar'?.37:room==='market'?.69:1.06);
    for(const c of customers)set.anchors[c.id]=c.anchor;
    return {customers,traffic:set.traffic,anchors:set.anchors,rin:set.rin,display:set.display,resize,update:set.update,...(set.flight?{flight:set.flight}:{}),dispose(){set.dispose?.();set.mirror?.dispose();look.dispose();}};
}
