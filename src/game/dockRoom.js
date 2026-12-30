// Shared lighting, reflection and visibility setup for a single port visit.
import {roomViewSteps} from './helixVisibility.js';
import {barRoster} from './barCustomers.js';
import {Look} from './opusHelixKit.js';
import {CraftLight} from './roomCraftLight.js';

export function* buildRoom({wardrobe,scene,camera,room,people=[],ship=null,roomLights,roomTextures,port,visit,barLevel,worldSeed,life},steps){
    const lowPower=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
    const seats=room==='bar'?barRoster(port,people,visit,barLevel):undefined;
    const customers=seats?Object.values(seats):[];
    // A regular with dialogue keeps their existing place and body.
    if(customers.length)people=people.filter(id=>!customers.some(c=>c.id===id));
    // Lamp positions and blockers are fixed during a station visit.
    // The occupied stool is the one change to the bar's baked geometry.
    const lightKey=room+':'+lowPower+':'+(room==='bar'&&people.includes('lane-patron'));
    const look=new Look({lowPower,roomLights,roomTextures,lightKey});
    look.crowdHead=wardrobe?.crowdHead;
    look.wardrobe=wardrobe?.forRoom?.(port,room,people);
    const params={wardrobe,scene,camera,room,people,ship,look,port,seats,worldSeed,life};
    yield;
    const set=yield* steps(params);
    yield;
    const craft=new CraftLight(look,scene,{room,ship,display:set.display});
    const flight=set.flight&&((f,landing)=>{set.flight(f,landing);craft.flight(f,landing);});
    const resize=aspect=>{set.resize(aspect);};
    resize(camera.aspect||16/9);set.update(0,undefined);
    yield* roomViewSteps(scene,camera,set.mirror,room==='bar'?.37:room==='market'?.69:1.06);
    for(const c of customers)set.anchors[c.id]=c.anchor;
    return {customers,traffic:set.traffic,anchors:set.anchors,rin:set.rin,display:set.display,resize,update:set.update,...(flight?{flight}:{}),
        // Light from the ships in their current poses, once a frame.
        wash:(lane,route,off)=>craft.update(lane,route,off),dispose(){craft.dispose();set.dispose?.();set.mirror?.dispose();look.dispose();}};
}
