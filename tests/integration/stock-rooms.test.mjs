import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Mesh,Scene,PerspectiveCamera} from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {stockProfile,buildSetSteps} from '../../src/game/stockRooms.js';
import {finishBuild} from '../../src/game/opusHelixKit.js';
import {buildRoom} from '../../src/game/dockRoom.js';
import {clearance,checkBerthMotion,checkCustomers,checkWalks} from '../helpers/room-clearance.mjs';

const bases=Object.values(LOCATIONS).filter(s=>s.stationTemplate?.startsWith('generic-'));
test('stock interiors cover every flight layout and preserve services',()=>{
    assert.equal(new Set(bases.map(b=>b.stationTemplate)).size,12);
    assert.equal(new Set(bases.map(b=>b.stationLayout)).size,36);
    for(const base of bases){
        const profile=stockProfile(base,'market',7);
        assert.equal(profile.name,base.shortName);
        assert.ok(profile.bays.length);
        assert.equal(profile.dealer,!!base.shipsForSale?.length);
        assert.ok(!profile.sky.planet||Number.isFinite(profile.sky.planet.size));
    }
});
for(const [family,sites] of Object.entries(Object.groupBy(bases,s=>s.stationTemplate))){
    test(family+' builds the berth, local desk and exchange',()=>{
        for(const site of process.env.VR_ALL_BASES?sites:sites.slice(0,1)){
            const people=[...site.people.map(p=>p.id),'crew','stock-traffic','lane-patron'];
            for(const room of ['concourse','bar','market']){
                const scene=new Scene(),camera=new PerspectiveCamera(45,2.1,.1,10000);
                const ship=room==='concourse'?new Mesh(new BoxGeometry(3,2,6)):null;
                const view=finishBuild(buildRoom({port:site.id,scene,camera,room,people,ship,visit:7,barLevel:2},buildSetSteps));
                view.update(3.13,undefined,.8);
                scene.updateMatrixWorld(true);
                const expected=room==='bar'?['missions','guilds',...people]:room==='concourse'?
                    ['ship','bar','market','services']:['equipment','commodities'];
                for(const id of expected)assert.ok(view.anchors[id]?.isObject3D,site.id+' '+id);
                assert.equal(!!view.display,room==='market'&&!!site.services.shipyard);
                assert.equal(!!scene.getObjectByName('atmospheric-shield'),room==='concourse');
                const mesh=scene.getObjectByName('architecture');
                assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
                if(room==='concourse'){
                    // The decorative returns and pressure collars must clear
                    // the widest fitted hull, including its outboard engines.
                    const {x,z}=scene.getObjectByName('atmospheric-shield').position;
                    const clear=clearance(mesh.geometry,76);
                    checkBerthMotion(view,ship,clear,site.id);
                    clear(x,3,z,5.95,4.5,4,site.id+' departure');
                    checkWalks(scene,view,clear,site.id);
                }
                if(room!=='concourse')checkCustomers(scene,clearance(mesh.geometry,14),site.id,room);
                for(const guest of view.customers)assert.equal(view.anchors[guest.id],guest.anchor);
                view.dispose();
                scene.traverse(o=>o.geometry?.dispose());
            }
        }
    });
}
