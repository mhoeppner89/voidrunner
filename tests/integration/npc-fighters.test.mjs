import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {SHIPS,LOCATIONS} from '../../src/game/data.js';
import {careerCombatHull} from '../../src/game/careerDanger.js';
import {createEnemyLoadout} from '../../src/game/enemyLoadouts.js';
import {FIGHTER_PAINTS,resolveFleetPaint,fleetPaintPath,fighterPaintMaps} from '../../src/game/fleetPaintCatalog.js';
import {isFlyableHull} from '../../src/game/shipPool.js';
import {quoteShipTrade} from '../../src/game/shipTrade.js';
import {RUN_ACTS,RUN_WAVES,upgradeRunWingman} from '../../src/game/arenaRun.js';
import {wreckLayouts} from '../../src/game/wreckLayouts.js';

test('raiders take a third of the existing pirate and independent draws',()=>{
    for(const lootTier of [1,2,3]){
        const draw=(faction,role)=>{
            const counts={},region={danger:.6,demonChance:.5,lootTier};
            let draws=0;
            for(let i=0;i<1800;i++){
                const id=careerCombatHull(faction,role,region,()=>{draws++;return (i+.5)/1800;});
                counts[id]=(counts[id]??0)+1;
            }
            assert.equal(draws,1800);
            return counts;
        };
        const pirates=draw('pirates','escort');
        assert.equal(pirates.scrapper,pirates.jackal*2);
        assert.equal(pirates.demon,pirates.maul*2);
        if(lootTier===3)assert.equal(pirates.reaver,pirates.longshot);
        else assert.equal((pirates.reaver??0)+(pirates.longshot??0),0);
        const independents=draw('independents','patrol');
        const raiders=['jackal','maul','reaver','longshot'].reduce((n,id)=>n+(independents[id]??0),0);
        assert.equal(raiders,600);
        for(const id of Object.keys(independents))
            if(SHIPS[id].npcOnly)assert.ok(SHIPS[id].tier<=lootTier,id);
    }
});

test('each raider has a combat fit, wreck and Arena appearances with pirates or independents but no player or hiring path',()=>{
    for(const [id,guns,racks,turrets] of [['jackal',2,0,0],['maul',2,2,0],['reaver',4,2,3],['longshot',3,0,0]]){
        assert.ok(SHIPS[id].npcOnly);
        assert.equal(isFlyableHull(id),false);
        assert.equal(quoteShipTrade({shipId:'wayfarer'},id).code,'unknown-ship');
        assert.equal(upgradeRunWingman({arenaRun:{}},0,{hullId:id}),null);
        assert.ok(!Object.values(LOCATIONS).some(port=>port.shipsForSale?.includes(id)));
        const levels=RUN_WAVES.filter(w=>w.enemies.some(e=>e.hullId===id));
        assert.ok(levels.length>=1);
        assert.ok(levels.every(w=>['pirates','independents'].includes(w.faction??RUN_ACTS.find(a=>a.waves.includes(w)).faction)),id);
        assert.ok(Object.keys(wreckLayouts).some(key=>key.startsWith(id+'-')));
        const fit=createEnemyLoadout({hullId:id,pilot:{tier:'veteran'}},1);
        assert.deepEqual([fit.guns,fit.launchers,fit.turrets].map(items=>items.filter(Boolean).length),[guns,racks,turrets]);
        if(id==='longshot'){
            assert.equal(fit.weapons[fit.attackOrder[0]],'gauss');
            assert.equal(fit.profile.range,410);
        }
    }
});

test('both pirate paints follow the ship id and independent pilots use their own atlas',()=>{
    for(const [id,{paints}] of Object.entries(FIGHTER_PAINTS)){
        const pirate=n=>resolveFleetPaint(id,{id:'ship-'+n,faction:'pirates'});
        assert.deepEqual(new Set([pirate(1),pirate(2)]),new Set(['original',paints[1].id]));
        assert.equal(pirate(1),pirate(1));
        assert.equal(resolveFleetPaint(id,{id:'ship-1',faction:'independents'}),paints[2].id);
        assert.equal(fleetPaintPath(id,'original'),null);
        for(const {id:paint} of paints.slice(1)){
            assert.equal(fleetPaintPath(id,paint),fighterPaintMaps(id,paint).map);
            for(const model of id==='reaver'?[id,'reaver-dorsal']:[id])
                for(const path of Object.values(fighterPaintMaps(model,paint)))assert.ok(existsSync(path),path);
        }
    }
});

test('flight fetches just the selected raider paint, sharing hull and dorsal work across arrivals',async t=>{
    const {SpaceRenderer}=await import('../../src/game/render.js');
    const {readFile}=await import('node:fs/promises');
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{
        glbShipLoading:new Map(),glbShipModels:new Map(),shipMeshes:new Map(),
    });
    const requests=[];
    const bitmap=globalThis.createImageBitmap;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{if(bitmap)globalThis.createImageBitmap=bitmap;else delete globalThis.createImageBitmap;});
    t.mock.method(globalThis,'fetch',async url=>{
        const file=String(url).slice(String(url).indexOf('assets/models/'));
        requests.push(file);
        return new Response(await readFile(file));
    });
    r.ensureGlbShipModel('reaver');
    const base=await r.glbShipLoading.get('reaver');
    assert.ok(base);
    assert.deepEqual(requests,['assets/models/ships/reaver.glb','assets/models/turrets/reaver-dorsal.glb']);
    assert.equal(r.requestFighterPaint('reaver',{livery:'original'}),undefined);
    const pilot={livery:'night-raider',faction:'pirates'};
    const job=r.requestFighterPaint('reaver',pilot);
    assert.ok(job);
    assert.equal(r.requestFighterPaint('reaver',pilot),job);
    await job;
    assert.equal(r.requestFighterPaint('reaver',pilot),undefined);
    const maps=['reaver','reaver-dorsal'].flatMap(id=>Object.values(fighterPaintMaps(id,'night-raider')));
    assert.deepEqual(requests.slice(2).sort(),maps.sort());
    const painted=r.glbShipPaintModels.get('reaver:night-raider');
    assert.ok(painted);
    const gun=painted.getObjectByName('mount_dorsal').children.at(-1);
    const gunMap=gun.getObjectByProperty('isMesh',true).material.map.name;
    assert.equal(gunMap,fighterPaintMaps('reaver-dorsal','night-raider').map);
    const colourMaps=root=>new Set(root.getObjectsByProperty('isMesh',true).map(m=>m.material.map.name));
    assert.deepEqual(colourMaps(painted),new Set([gunMap,fighterPaintMaps('reaver','night-raider').map]));
    for(const name of colourMaps(base))assert.ok(!maps.includes(name));
    await r.requestFighterPaint('reaver',{id:'hired',faction:'independents'});
    assert.equal(requests.length,2+maps.length+2);
    assert.ok(r.glbShipPaintModels.has('reaver:independent-mercenary'));
});
