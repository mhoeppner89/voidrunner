import test from 'node:test';
import assert from 'node:assert/strict';
import {SquadReader,SquadWriter} from '../../src/game/multiplayer/squadWire.js';

const seconds=30, hz=20;
const id=i=>'squad-pilot-'+i;
const makeActors=()=>Array.from({length:20},(_,i)=>({
    id:id(i),name:'Pilot '+i,life:1,team:i<4?'blue':'red',faction:i<4?'player':'pirates',
    role:i<4?'pilot':'escort',shipId:i===19?'rookery':'blade',variant:i===19?'rookery':'blade',
    capitalClass:i===19?'frigate':undefined,turretKinds:i===19?['pdc','laser','laser','broadside']:[],
    arenaRunEnemy:i>=4,scale:1,position:[43000+i*29,240,-73000+i*50],rotation:[0,0,0,1],
    velocity:[1.22*i,-i*.571,-74],throttle:.87,hull:i===19?4500:225,maxHull:i===19?4500:225,
    shield:130,maxShield:140,afterburning:false,dark:false,poweredDown:false,targetId:id((i+7)%20),deployTicks:0,
}));
const mean=times=>times.reduce((a,b)=>a+b)/times.length;
const p95=times=>times.sort((a,b)=>a-b)[Math.floor(times.length*.95)];

test('20 active ships, 60 bolts/s, guided fire, 5% and 15% loss stay within Squadron snapshot budget',()=>{
    const writer=new SquadWriter(),actors=makeActors(),viewerId=actors[0].id;
    const readers=[new SquadReader(),new SquadReader()],received=[0,0];
    const encode=[],decode=[];
    let bytes=0,native=0,serial=0,projectiles=[];
    for(let i=0;i<seconds*hz;i++){
        const tick=i*3;
        for(let j=0;j<20;j++){
            const a=actors[j],angle=.031*i+j;
            a.rotation[1]=Math.sin(angle);a.rotation[3]=Math.cos(angle);
            for(let d=0;d<3;d++)a.position[d]+=a.velocity[d]/hz;
            a.afterburning=(i+j)%12<3;
            a.shield=(130+i+j)%140;
        }
        Object.assign(actors[0],{angularVelocity:[.16,.22,0],energy:100-i%75,cm:(i%40)/20,ack:i*2,
            weaponId:'laser',group:'ALL',rack:{mountId:'rack-1',rounds:4},missiles:4,targetPart:-1,revives:1,rescue:0});
        projectiles=projectiles.filter(s=>s.life>.051);
        for(const s of projectiles){
            s.life-=1/hz;
            if(s.launcherId)s.velocity[1]+=.43;
            for(let d=0;d<3;d++)s.position[d]+=s.velocity[d]/hz;
        }
        for(let j=0;j<(i%hz===0?4:3);j++){
            const owner=actors[(i*3+j)%20],guided=j===3;
            projectiles.push({id:'p-'+ ++serial,ownerId:owner.id,targetId:owner.targetId,kind:guided?'missile':'laser',
                launcherId:guided?'seeker':undefined,weaponId:guided?undefined:'laser',position:[...owner.position],
                velocity:[-103.2,11.43,-570],life:guided?3:1.5,tint:0xffe217});
        }
        const start=performance.now();
        const {reliable,motion}=writer.encode({tick,actors,projectiles,viewerId});
        const text=reliable?JSON.stringify({type:'squad-sync',v:8,round:25,d:reliable}):'';
        encode.push(performance.now()-start);
        bytes+=motion.byteLength+4+Buffer.byteLength(text);
        native+=Buffer.byteLength(JSON.stringify({type:'squad-frame',v:8,round:25,data:Buffer.from(motion).toString('base64')}))+Buffer.byteLength(text);
        for(let j=0;j<readers.length;j++){
            const reader=readers[j];
            if(text)assert.equal(reader.receive(JSON.parse(text).d),true);
            // Consecutive losses force a full 200 ms gap on the poorer link.
            if(i%20<(j===0?1:3))continue;
            const begin=performance.now();
            const got=reader.decode(motion);
            decode.push(performance.now()-begin);
            received[j]++;
            assert.equal(got.tick,tick);assert.equal(got.actors.length,20);
            assert.equal(got.actors[0].ack,i*2);
            assert.equal(got.projectiles.length,projectiles.length);
            for(let k=0;k<projectiles.length;k++){
                const live=projectiles[k],remote=got.projectiles[k];
                assert.equal(remote.id,live.id);
                for(let d=0;d<3;d++)assert.ok(Math.abs(live.position[d]-remote.position[d])<.11);
            }
        }
    }
    assert.deepEqual(received,[570,510]);
    console.log('Squadron payload B/s', {rtc:Math.round(bytes/seconds),native:Math.round(native/seconds)},
        'codec ms',{encode:mean(encode),p95Encode:p95(encode),decode:mean(decode),p95Decode:p95(decode)});
    assert.ok(bytes/seconds<=25000);
});
