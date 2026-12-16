import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {SHIPS,LOCATIONS} from '../../src/game/data.js';
import {careerCombatHull} from '../../src/game/careerDanger.js';
import {createEnemyLoadout} from '../../src/game/enemyLoadouts.js';
import {FIGHTER_PAINTS,resolveFleetPaint,fleetPaintPath,fighterPaintMaps} from '../../src/game/fleetPaintCatalog.js';
import {isFlyableHull} from '../../src/game/shipPool.js';
import {quoteShipTrade} from '../../src/game/shipTrade.js';
import {RUN_WAVES,upgradeRunWingman} from '../../src/game/arenaRun.js';
import {wreckLayouts} from '../../src/game/wreckLayouts.js';

test('ordinary fighters split the existing draw within the held equipment tier',()=>{
    for(const lootTier of [1,2,3])for(const faction of ['pirates','independents']){
        const counts={},region={danger:.9,demonChance:.5,lootTier};
        let draws=0;
        for(let i=0;i<1800;i++){
            const id=careerCombatHull(faction,'escort',region,()=>{draws++;return (i+.5)/1800;},'ace');
            assert.ok(SHIPS[id].tier<=lootTier,id);
            counts[id]=(counts[id]??0)+1;
        }
        assert.equal(draws,1800);
        const light=faction==='pirates'?'scrapper':'speedster';
        assert.equal(counts[light],counts.jackal*2);
        if(lootTier>=2)assert.equal(counts.demon+(counts.legionary??0),counts.maul*2);
        if(lootTier===3){
            assert.ok(counts.longshot>0);
            assert.equal(counts.reaver,counts.longshot);
        }
    }
});

test('each raider has a combat fit, wreck and three Arena appearances but no player or hiring path',()=>{
    for(const [id,guns,racks,turrets] of [['jackal',2,0,0],['maul',2,2,0],['reaver',4,2,3],['longshot',3,0,0]]){
        assert.ok(SHIPS[id].npcOnly);
        assert.equal(isFlyableHull(id),false);
        assert.equal(quoteShipTrade({shipId:'wayfarer'},id).code,'unknown-ship');
        assert.equal(upgradeRunWingman({arenaRun:{}},0,{hullId:id}),null);
        assert.ok(!Object.values(LOCATIONS).some(port=>port.shipsForSale?.includes(id)));
        assert.ok(RUN_WAVES.filter(w=>w.enemies.some(e=>e.hullId===id)).length>=3);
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
