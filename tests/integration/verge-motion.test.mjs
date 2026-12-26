import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Mesh,Scene,PerspectiveCamera,Vector3} from 'three';
import {Look,finishBuild} from '../../src/game/opusHelixKit.js';
import {buildSetSteps as station} from '../../src/game/stationRooms.js';
import {buildSetSteps as azure} from '../../src/game/azureRooms.js';
import {buildSetSteps as vesper} from '../../src/game/vesperRooms.js';
import {buildSetSteps as stock} from '../../src/game/stockRooms.js';
import {clearance,checkBerthMotion} from '../helpers/room-clearance.mjs';

// Read the instance transforms sent to the shader so a route change, a
// shifted stall or a new conversation group can all break the same test.
for(const [port,build] of Object.entries({rook:station,cairn:station,azure,vesper,
    'march-crosswind-exchange':stock,'glass-wash-clinic':stock,'verdant-verdant-reserve':stock,'harrow-range-office':stock})){
    for(const room of build===station||build===stock?['concourse']:['concourse','market']){
        test(port+' '+room+' pedestrians clear the set and each other',()=>{
            const scene=new Scene(),camera=new PerspectiveCamera(),ship=new Mesh(new BoxGeometry(3,2,6));
            const look=new Look({lowPower:true});
            const set=finishBuild(build({scene,camera,room,people:[],ship,look,port}));
            set.resize(2);
            const clear=clearance(scene.getObjectByName('architecture').geometry,room==='concourse'?85:32);
            if(room==='concourse'&&build!==stock)checkBerthMotion(set,ship,clear,port);
            const batches=scene.children.map(m=>m.geometry?.attributes.iPose).filter(Boolean);
            const actors=scene.children.filter(m=>m.name==='helix-actor').map(m=>m.position);
            const walkers=batches.flatMap(b=>Array.from({length:b.count},()=>new Vector3()));
            const all=[...walkers,...actors],cart=scene.getObjectByName('produce-cart');
            const baskets=scene.children.filter(m=>m.name==='produce-basket');
            const harvester=scene.getObjectByName('harvester');
            const pallet=scene.getObjectByName('harvest-pallet'),cable=scene.getObjectByName('harvest-cable');
            if(port==='azure'){
                if(room==='market')assert.ok(baskets.length>=6);
                else assert.ok(harvester&&pallet&&cable);
            }
            const previous=baskets.map(()=>new Vector3());
            let yaw;
            assert.ok(walkers.length>=5);
            for(let tick=0;tick<=600;tick++){
                const t=tick/10;
                set.update(t);
                for(const [i,basket] of baskets.entries()){
                    if(tick)assert.ok(basket.position.distanceTo(previous[i])<.17,'basket jumped rails at '+t);
                    previous[i].copy(basket.position);
                }
                if(harvester){
                    const angle=harvester.rotation.y;
                    if(tick)assert.ok(Math.abs(Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw)))<.10,'harvester pivot at '+t);
                    yaw=angle;
                    assert.ok(Math.abs(cable.position.y-pallet.position.y-1.6)<1e-5);
                    assert.ok(Math.abs(cable.position.y+cable.scale.y-6.91)<1e-5,'hoist cable pulled off its pulley');
                    clear(pallet.position.x,pallet.position.y,pallet.position.z,.85,1.3,.74,'hoist at '+t);
                }
                let n=0;
                for(const batch of batches)for(let k=0;k<batch.count;k++)walkers[n++].fromBufferAttribute(batch,k);
                for(const [i,p] of walkers.entries()){
                    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<31);
                    clear(p.x,p.y+.09,p.z,.29,1.70,.29,'walker '+i+' at '+t);
                    for(let j=i+1;j<all.length;j++){
                        const q=all[j];
                        if(Math.abs(p.y-q.y)<1.76)
                            assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.74,'actors '+i+' and '+j+' at '+t);
                    }
                }
                if(cart){
                    const {x,z}=cart.position,c=Math.cos(cart.rotation.y),s=Math.sin(cart.rotation.y);
                    for(const p of all)if(Math.abs(p.y)<1.76){
                        const dx=p.x-x,dz=p.z-z;
                        assert.ok(Math.abs(dx*c-dz*s)>1.01||Math.abs(dx*s+dz*c)>1.64,'cart meets a pedestrian at '+t);
                    }
                    for(const a of [-.42,0,.42])for(const b of [-1,0,1])
                        clear(x+a*c+b*s,.245,z-a*s+b*c,.27,1.14,.27,'produce cart at '+t);
                }
            }
            set.dispose?.();set.mirror.dispose();look.dispose();
        });
    }
}
