import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,Mesh,PerspectiveCamera,Scene,Vector3} from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {loadPortBuilder} from '../../src/game/portRooms.js';
import {buildRoom} from '../../src/game/dockRoom.js';
import {Look,finishBuild} from '../../src/game/opusHelixKit.js';
import {CRAFT_SLOTS,CraftLight,drawOpening,laneEnds,laneFade,openingMask} from '../../src/game/roomCraftLight.js';

async function visit(port,room){
    const scene=new Scene(),camera=new PerspectiveCamera(45,2.1,.1,10000);
    const ship=room==='concourse'?new Mesh(new BoxGeometry(3,2,6)):null;
    const view=finishBuild(buildRoom({port,scene,camera,room,people:[],ship,visit:7,barLevel:2},await loadPortBuilder(port)));
    // Two hulls that have finished loading, on the port's own routes.
    const lane=new Group();
    for(let i=0;i<2;i++){const craft=new Group();craft.add(new Mesh(new BoxGeometry(2,2,6)));lane.add(craft);}
    const route=t=>view.traffic(t,...lane.children);
    const u=scene.getObjectByName('architecture').material.uniforms;
    const brightness=()=>{let sum=0;for(let i=0;i<u.uCraftN.value;i++){const c=u.uCraftC.value[i];sum+=c.r+c.g+c.b;}return sum;};
    return {scene,view,lane,route,u,brightness,close(){view.dispose();scene.traverse(o=>o.geometry?.dispose());}};
}

// One port of every construction: planets, open platforms, sealed hangars.
const ports=['rook','cairn','vesper','azure','haven','league-yard','cinderfall','argent-argent','nacre','hushstep-torchwell',
    'meridian-prime','siltbank-colony','boreal-boreal',Object.values(LOCATIONS).find(s=>s.stationTemplate&&s.services?.market).id];
for(const port of ports)for(const room of ['concourse','bar','market'])test(port+' '+room+' light follows real ships without blinking',async()=>{
    const p=await visit(port,room);
    try{
        // Sealed rooms without a window have no traffic to look at.
        if(!p.view.traffic){p.view.wash(null);assert.equal(p.u.uCraftN.value,0);return;}
        const {lane,route,view,u,brightness}=p;
        assert.equal(p.scene.getObjectsByProperty('name','craft-wash').length,room==='concourse'||view.display?1:0);
        // Sweep a whole loop of both routes. The light may never step, even
        // on the frame where a ship is sent back to the start of its lane.
        const [a,b]=lane.children;let last=null,peak=0;
        for(let t=0;t<420;t+=.25){
            route(t);view.wash(lane,route);
            const now=brightness();
            if(last!==null)assert.ok(Math.abs(now-last)<.25,port+' '+room+' jumps by '+(now-last)+' at '+t);
            assert.ok(u.uCraftN.value<=CRAFT_SLOTS);
            last=now;peak=Math.max(peak,now);
        }
        assert.ok(peak>.2,'no ship ever lights this room');
        // Hulls that are still loading, or held off camera, stay dark.
        route(0);a.visible=false;b.clear();view.wash(lane,route);
        assert.equal(u.uCraftN.value,0);
        if(room!=='concourse')return;
        for(const landing of [false,true]){
            view.flight(.4,landing);view.wash(null);
            assert.equal(u.uCraftN.value,2,'plume and landing lamps');
            assert.equal(u.uGuide.value.y,landing?-1:1);
            assert.ok(u.uGuide.value.z>.9);
        }
        view.flight(0,false);view.wash(null);
        assert.equal(u.uCraftN.value,0,'a parked ship is dark');
        assert.equal(u.uGuide.value.z,0,'approach lamps return to standby');
    }finally{p.close();}
});

test('a repeating lane is dark at both ends and bright in between',()=>{
    const craft=new Group();
    const route=t=>craft.position.set((t*3+40)%200-100,5,-60);
    craft.position.set(7,8,9);
    const [ends]=laneEnds(route,[craft]);
    assert.deepEqual(craft.position.toArray(),[7,8,9]);
    assert.equal(laneFade(ends,ends[0]),0);assert.equal(laneFade(ends,ends[1]),0);
    assert.equal(laneFade(ends,new Vector3(0,5,-60)),1);
});

test('the end wall casts its own window frame into the room',()=>{
    const solid=(x,y,z,hx,hy,hz,pane)=>({m:new Group().matrixWorld,x,y,z,hx,hy,hz,pane});
    const mask=openingMask([solid(-4,2,-5,3,2,.2),solid(4,2,-5,3,2,.2),solid(0,3.6,-5,7,.4,.2),solid(0,1.6,-5,1,1.6,.05,true)],[-7,0,-7],[7,6,6]);
    const at=(x,y)=>mask.data[Math.floor(y/6*mask.ny)*mask.nx+Math.floor((x+7)/14*mask.nx)];
    assert.ok(Math.abs(mask.d+5)<.4);
    assert.equal(at(0,1.5),255);assert.equal(at(-4,1.5),0);assert.equal(at(4,1.5),0);
    assert.equal(at(0,5.5),0,'the gap over the lintel is roof');
});

test('a side window admits only light from beyond its own wall',()=>{
    const mask=drawOpening({at:[-6,1,2],n:[1,0],w:8,h:2});
    const light=Object.assign(Object.create(CraftLight.prototype),{mask});
    const inside=new Vector3(-3,.5,2);
    assert.ok(light.reach(inside,new Vector3(-26,8,2))>.6);
    assert.equal(light.reach(inside,new Vector3(-26,8,60)),0);
    assert.equal(light.reach(inside,new Vector3(0,4,2)),1);
});

test('neither end of a flight switches the room',()=>{
    // Takeoff covers the route in about 50 frames and a landing in 77.
    const scene=new Scene(),look=new Look({lowPower:true}),berth=new Group(),mount=new Group(),ship=new Group();
    berth.add(mount);mount.add(ship);scene.add(berth);berth.position.set(0,2,-4);
    const light=new CraftLight(look,scene,{room:'concourse',ship}),u=look.uniforms;
    const power=()=>{let sum=0;for(let i=0;i<u.uCraftN.value;i++){const c=u.uCraftC.value[i];sum+=c.r+c.g+c.b;}return sum;};
    for(const [landing,frames] of [[false,50],[true,77]]){
        let last=0,guide=0,peak=0;
        for(let k=0;k<=frames;k++){
            light.flight(landing?1-k/frames:k/frames,landing);light.update(null);
            const now=power();peak=Math.max(peak,now);
            assert.ok(Math.abs(now-last)<1.1,`light steps by ${Math.abs(now-last).toFixed(2)} at frame ${k}`);
            assert.ok(Math.abs(u.uGuide.value.z-guide)<.16);
            last=now;guide=u.uGuide.value.z;
        }
        assert.equal(last,0);assert.equal(guide,0);assert.ok(peak>3,'the ship lights the deck');
    }
    light.dispose();look.dispose();
});
