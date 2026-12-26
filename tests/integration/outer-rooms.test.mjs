import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Mesh,Scene,PerspectiveCamera} from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {loadPortBuilder} from '../../src/game/portRooms.js';
import {buildRoom} from '../../src/game/dockRoom.js';
import {finishBuild} from '../../src/game/opusHelixKit.js';
import {clearance,checkBerthMotion,checkWalks,checkCustomers} from '../helpers/room-clearance.mjs';

const ports=Object.values(LOCATIONS).filter(s=>s.services?.market&&s.systemId!=='helios-verge'&&!s.stationTemplate);
const systems=new Set(ports.map(s=>s.systemId));
test('the frontier includes every bespoke orbital and surface port',()=>{
    assert.equal(ports.filter(s=>s.kind==='planet').length,7);
    assert.equal(ports.filter(s=>s.kind!=='planet').length,11);
    assert.ok(systems.size>5);
});

for(const site of ports){
    const port=site.id;
    for(const room of ['concourse','bar','market'])test(port+' '+room+' keeps services and routes accessible',async()=>{
        const buildSetSteps=await loadPortBuilder(port);
        const scene=new Scene(),camera=new PerspectiveCamera(45,2.1,.1,10000);
        const ship=room==='concourse'?new Mesh(new BoxGeometry(3,2,6)):null;
        const people=[...(site.people??[]).map(p=>p.id),'crew','stock-traffic'];
        const view=finishBuild(buildRoom({port,scene,camera,room,people,ship,visit:7,barLevel:2},buildSetSteps));
        try{
            view.update(3.13,undefined,.8);
            scene.updateMatrixWorld(true);
            const expected=room==='bar'?['missions','guilds',...people]:room==='concourse'?
                ['ship','bar','market','services']:['equipment','commodities'];
            const dealer=room==='market'&&!!site.shipsForSale?.length;
            if(dealer)expected.push('shipyard');
            for(const id of expected)assert.ok(view.anchors[id]?.isObject3D,port+' '+id);
            for(const guest of view.customers){
                assert.ok(guest.anchor?.isObject3D,guest.id+' has no body');
                assert.equal(view.anchors[guest.id],guest.anchor);
            }
            assert.equal(!!view.display,dealer);
            const geo=scene.getObjectByName('architecture').geometry;
            assert.ok(geo.attributes.position.array.every(Number.isFinite));
            if(room==='concourse'){
                const clear=clearance(geo,85);
                checkBerthMotion(view,ship,clear,port);
                const shield=scene.getObjectByName('atmospheric-shield');
                if(shield)clear(shield.position.x,3.54,-38,5.98,4.35,32,port+' clear runway');
                checkWalks(scene,view,clear,port);
            }else{
                // Stools and counters can support a figure. Its chest
                // and head must never be embedded in the static set.
                const clear=clearance(geo,24);
                if(room==='market')checkWalks(scene,view,clear,port);
                checkCustomers(scene,clear,port,room);
            }
        }finally{
            view.dispose();
            scene.traverse(o=>o.geometry?.dispose());
        }
    });
}
