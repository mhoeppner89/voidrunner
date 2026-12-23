import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.min.js';
import {MineKit} from '../../src/game/locations/crucibleKit.js';
import {mineSurfaceSampler} from '../../src/game/locations/crucibleStone.js';
import {machineWorks} from '../../src/game/locations/crucibleMachinery.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {CRUCIBLE,heads,west,east,galleryBypass,DRILL,drillPose} from '../../src/game/locations/crucibleLayout.js';
import {tickMine,mineEscape,mineWarrantPosition} from '../../src/game/locations/crucibleFlight.js';
import {advanceFieldRoadmap,corridorClear,planCombatRoute} from '../../src/game/fieldRoadmap.js';
import {generateMissionOffers} from '../../src/game/missions.js';

test('Crucible galleries are hull-wide checked corridors around solid pillars',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const point=p=>new T.Vector3(...s.crucible.origin).add(new T.Vector3(...p));
    while(!s.fieldRoadmap.ready)advanceFieldRoadmap(s,100);
    for(const chain of [west,east]){
        for(let i=1;i<chain.length;i++)
            assert.ok(corridorClear(s,point(chain[i-1]),point(chain[i])));
        const start=point(chain[1]),goal=point(chain.at(-1));
        assert.ok(s.lineBlocked(start,goal));
        const route=planCombatRoute(s,{id:'courier'},start,goal,90);
        assert.ok(route?.length>=2);
        // Each solution must go around the pillar on its own gallery's side.
        assert.ok(route.some(p=>(p[0]-s.crucible.origin[0])*Math.sign(chain[1][0])>400));
    }
    for(const entrance of [[0,0,1570],[145,0,-1500]]){
        const pilot=point(entrance),guard=mineWarrantPosition(s,pilot,new T.Vector3());
        assert.ok(guard);
        assert.ok(s.entryPositionClear(guard,s.crucible.obstacles,36));
        assert.ok(!s.lineBlocked(pilot,guard));
    }
    const cut=s.firstObstacleHitInfo(point([0,0,600]),point([540,0,600]));
    assert.ok(cut.obstacle.mineSurface);
    assert.ok(s.fieldRoadmap.portals.length>=3);
});

test('a drill warns for two seconds before its sweep damages pilot and NPC hulls',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const mine=s.crucible,head=heads[0],origin=mine.origin;
    const player=s.save.player, ship={hull:50,velocity:[0,0,0],pilot:{tier:'veteran'},variant:"kestrel",rotation:[0,0,0,1]};
    const step=()=>tickMine(s,1/60,n=>n.variant,()=>1);
    player.position=origin.map((v,i)=>v+head[i]+(i===0?45:0));
    ship.position=[...player.position];s.ships=[ship];
    let klaxons=0,pilotDamage=0,npcDamage=0;
    s.playWorldSound=id=>{assert.equal(id,'mineKlaxon');klaxons++;};
    s.damagePlayer=n=>pilotDamage+=n;s.damageShip=(_,n)=>npcDamage+=n;
    for(let i=0;i<119;i++)step();
    assert.equal(klaxons,1);assert.equal(npcDamage+pilotDamage,0);
    assert.ok(mineEscape(mine,ship,new T.Vector3()));
    for(let i=0;i<182;i++)step();
    assert.ok(pilotDamage>0&&npcDamage>0);
    assert.equal(mine.stats.pilot,1);
    assert.equal(mine.stats.other,1);
    assert.equal(mine.moving[1].box.qy,Math.sin(mine.time*.045/2));
});

test('Coppercut recovery board identifies the spindle inside the mine',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const claim=generateMissionOffers('coppercut-coppercut-quarry',s.save).find(m=>m.kind==='salvage');
    assert.equal(claim?.targetZone,CRUCIBLE);
    assert.equal(claim.targetNodeId,'crucible-drive-spindle');
});

test('drills alternate across the centreline with a two-second safe interval',()=>{
    for(let i=0;i<120;i++){
        const t=i/10;
        const phases=[drillPose(t,0,{}),drillPose(t,1,{})];
        const active=phases.filter(p=>p.phase>=DRILL.warning && p.phase<DRILL.warning+DRILL.sweep);
        assert.equal(active.length,t%6<2?0:1);
    }
    for(const i of [0,1]){
        const mid=drillPose(i*6+4,i,{});
        assert.ok(Math.abs(mid.dz)<.001 && Math.abs(mid.dx*mid.length)>Math.abs(heads[i][0]));
    }
});

test('experienced pilots brake for a cut or bait a closing pursuer across it',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const mine=s.crucible,origin=new T.Vector3(...mine.origin);
    const point=(x,y,z)=>new T.Vector3(x,y,z).add(origin);
    mine.time=2.85;
    for(let i=0;i<2;i++)drillPose(mine.time,i,mine.beams[i]);
    const goal=new T.Vector3(),pursuer=point(-20,12,-85);
    for(const tier of ['veteran','ace','novice']){
        const ship={id:tier,pilot:{tier},position:point(0,12,175).toArray(),velocity:[0,0,20]};
        assert.equal(mineEscape(mine,ship,goal,pursuer,new T.Vector3(0,0,-45)),undefined);
        const bait=mineEscape(mine,ship,goal,pursuer,new T.Vector3(0,0,45));
        if(tier==='novice'){assert.equal(bait,undefined);continue;}
        assert.ok(bait.z>ship.position[2]+60);
        assert.equal(mine.events.at(-1).ship,tier);
        assert.equal(mine.events.at(-1).drill,1);
        const committed=bait.clone();
        assert.ok(mineEscape(mine,ship,goal,pursuer,new T.Vector3()).equals(committed));
        ship.mineBaitUntil=0;ship.position=point(0,12,140).toArray();ship.velocity=[0,0,-55];
        assert.ok(mineEscape(mine,ship,goal));
        assert.equal(ship.mineHold,true);
    }
    assert.equal(mine.stats.baits,2);
});

test('the gallery bypass clears both moving conveyors and the entire drill cycle',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const mine=s.crucible,origin=new T.Vector3(...mine.origin);
    const a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3(),pose={};
    for(let i=1;i<galleryBypass.length;i++){
        a.fromArray(galleryBypass[i-1]);b.fromArray(galleryBypass[i]);
        for(let j=0;j<=32;j++){
            p.lerpVectors(a,b,j/32);
            for(const conveyor of mine.moving.slice(1,3)){
                const vertical=Math.abs(p.y-(conveyor.y-origin.y))-conveyor.box.hy;
                const horizontal=Math.hypot(p.x-(conveyor.x-origin.x),p.z-(conveyor.z-origin.z))-Math.hypot(conveyor.box.hx,conveyor.box.hz);
                assert.ok(Math.max(vertical,horizontal)>17);
            }
            for(let t=0;t<DRILL.period;t+=.1)for(let k=0;k<heads.length;k++){
                drillPose(t,k,pose);
                if(pose.phase<DRILL.warning || pose.phase>=DRILL.warning+DRILL.sweep)continue;
                const head=heads[k],x=p.x-head[0],z=p.z-head[2],d=Math.max(0,Math.min(pose.length,x*pose.dx+z*pose.dz));
                const horizontal=Math.max(0,Math.hypot(x-d*pose.dx,z-d*pose.dz)-DRILL.halfWidth);
                assert.ok(Math.hypot(horizontal,Math.max(0,Math.abs(p.y-head[1])-DRILL.halfHeight))>17);
            }
        }
        assert.ok(corridorClear(s,a.add(origin),b.add(origin)));
    }
});

test('a continuous drill crossing costs at most one quarter of a stock Mercury per sweep',()=>{
    const s=fieldWorld();s.stageArenaSite('crucible');
    const mine=s.crucible,actor=s.save.player;
    actor.shipId='talon';actor.position=mine.origin.map((v,i)=>v+heads[0][i]+(i===0?2:0));
    s.ships=[];s.playWorldSound=()=>{};let damage=0;
    s.damagePlayer=amount=>damage+=amount;
    for(let i=0;i<360;i++)tickMine(s,1/60,n=>n.variant,()=>1);
    assert.equal(damage,112.5);assert.equal(mine.stats.pilot,1);
    for(let i=0;i<720;i++)tickMine(s,1/60,n=>n.variant,()=>1);
    assert.equal(damage,225);assert.equal(mine.stats.pilot,2);
});

test('the mine lights the rock struck by each cutter and goes dark during warnings',()=>{
    const root=new T.Group(),metal=new T.MeshBasicMaterial(),impact=new T.Vector4();
    const sampler=mineSurfaceSampler(),kit=new MineKit(root,metal);
    const update=machineWorks(root,metal,sampler,true,impact,kit);
    kit.finish();
    for(let i=0;i<2;i++){
        const start=i*DRILL.period/2+DRILL.warning;
        update(start-.01);
        assert.equal(impact.w,0);
        for(const fraction of [0,.25,.5,.75,.99]){
            const t=start+fraction*DRILL.sweep;
            update(t);
            const {dx,dz}=drillPose(t,i,{});
            const hit=sampler.hit(heads[i],[dx,0,dz]);
            assert.ok(impact.w>0);
            assert.ok(Math.hypot(impact.x-hit[0],impact.y-hit[1],impact.z-hit[2])<4);
        }
        update(start+DRILL.sweep);
        assert.equal(impact.w,0);
    }
    sampler.dispose();
});
