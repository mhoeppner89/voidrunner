import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {loadoutFor} from '../../src/game/outfitting.js';
import {refitPools} from '../../src/game/combatResources.js';

test('refit pools move with their ceiling, keep damage and cannot be repaired by swapping',()=>{
 const p={hull:60,shield:0,energy:30};
 refitPools(p,{hull:100,shield:50,energyCapacity:100},{hull:140,shield:90,energyCapacity:160});
 assert.deepEqual([p.hull,p.shield,p.energy],[100,40,90]);
 refitPools(p,{hull:140,shield:90,energyCapacity:160},{hull:100,shield:50,energyCapacity:100});
 assert.deepEqual([p.hull,p.shield,p.energy],[60,0,30],'removal is the exact inverse');
 const low={hull:10,shield:0,energy:0};
 refitPools(low,{hull:100,shield:0,energyCapacity:100},{hull:60,shield:0,energyCapacity:100});
 assert.equal(low.hull,1,'removing plating never destroys the ship');
});

test('fitting hull reinforcement, a shield booster and energy storage at the dock fills the added capacity',()=>{
 const s=session(),p=s.save.player;p.dockedAt='rook';p.credits=1e6;
 s.arena=undefined;s.persistSave=()=>{};s.handleTutorialEvent=()=>{};
 const before=s.playerStats();p.hull=before.hull-20;p.shield=before.shield;p.energy=before.energyCapacity;
 // The starter carries its systems in three utility sockets.
 const fit=loadoutFor(p),ids=['armor-mk2','shield-mk2','capacitor-bank'],purchases={};
 assert.deepEqual(fit.utility,[null,null,null]);
 fit.utility=[...ids];for(const id of ids)purchases[id]=1;
 const quote=s.previewOutfitting(p.shipId,fit,{purchases});
 assert.equal(quote.ok,true,quote.code);assert.equal(s.applyOutfitting(quote).ok,true);
 const after=s.playerStats();
 assert.ok(after.hull>before.hull&&after.shield>before.shield&&after.energyCapacity>before.energyCapacity);
 assert.equal(p.hull,after.hull-20,'missing hull stays missing');
 assert.equal(p.shield,after.shield);assert.equal(p.energy,after.energyCapacity);
});
