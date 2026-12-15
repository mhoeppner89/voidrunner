import test from 'node:test';
import assert from 'node:assert/strict';
import {career,hire} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {LOCATIONS} from '../../src/game/data.js';
import {createEquipmentRecord,equipmentAction,junkQuote,refreshInventoryProjection,sellJunk} from '../../src/game/equipmentInventory.js';
import {formatCredits} from '../../src/game/random.js';
import {t} from '../../src/game/i18n.js';

function part(player,base='pulse-cannon',options={}){
 const item=createEquipmentRecord(base,options);
 player.inventory.items[item.id]=item;
 item.recovered=true;
 return item;
}
const junkIds=p=>junkQuote(p).parts.map(part=>part.id);
function raiseGuns(p,tier){
 for(const id of p.outfitting.loadouts[p.shipId].guns)p.inventory.items[id].tier=tier;
 refreshInventoryProjection(p);
}

test('junk includes only local, unbound common and uncommon salvage, including legacy drops',()=>{
 const p=createNewSave(42,{tutorial:false}).player;
 raiseGuns(p,3);
 const common=part(p),uncommon=part(p,'gauss-cannon',{rarity:'uncommon',location:{kind:'station',stationId:p.dockedAt}});
 const legacy=part(p,'ion-blaster',{id:'loot-legacy'});
 delete legacy.recovered;
 for(const rarity of ['rare','epic','named'])part(p,'pulse-cannon',{rarity});
 part(p,'ripper',{factory:true});
 part(p,'gauss-cannon',{location:{kind:'station',stationId:'vesper'}});
 p.credits=50000;
 assert.ok(equipmentAction(p,'buy',{baseId:'pulse-cannon'}).ok);
 assert.deepEqual(junkIds(p),[common.id,uncommon.id,legacy.id]);
});

test('weakest compatible socket protects upgrades and free sockets',()=>{
 const p=createNewSave(17,{tutorial:false}).player,fit=p.outfitting.loadouts[p.shipId];
 const equal=part(p,'gauss-cannon'),better=part(p,'ripper',{rarity:'uncommon'});
 part(p,'seeker-launcher');
 part(p,'sustained-reactor');
 p.inventory.items[fit.guns[0]].tier=3;
 refreshInventoryProjection(p);
 assert.deepEqual(junkIds(p),[equal.id]);
 raiseGuns(p,2);
 assert.deepEqual(junkIds(p),[equal.id,better.id]);
 fit.guns[1]=null;
 refreshInventoryProjection(p);
 assert.deepEqual(junkIds(p),[]);
});

test('active, stored and hired pilot equipment stays protected even with stale locker entries',()=>{
 const {save}=career(),p=save.player;
 const ids=Object.values(p.outfitting.loadouts).map(fit=>fit.guns[0]);
 for(const id of ids){
  Object.assign(p.inventory.items[id],{recovered:true,factory:false,location:{kind:'cargo'}});
  p.outfitting.locker[id]=1;
 }
 const spare=part(p);
 assert.deepEqual(junkIds(p),[spare.id]);
 hire(save);
 assert.deepEqual(junkIds(p),[spare.id]);
});

test('Keep belongs to one copy and survives a save round trip without changing older records',()=>{
 const s=career(),p=s.save.player;
 const first=part(p),other=part(p);
 refreshInventoryProjection(p);
 assert.deepEqual(junkIds(p),[first.id,other.id]);
 assert.ok(s.inventoryCommand('keep',{id:first.id}).keep);
 const loaded=hydrateSave(JSON.parse(JSON.stringify(s.save)));
 assert.deepEqual(junkIds(loaded.player),[other.id]);
 assert.equal(loaded.player.inventory.items[first.id].keep,true);
 assert.equal(loaded.player.inventory.items[other.id].keep,undefined);
});

test('sale rechecks standing and selection, credits one batch, saves once and shows one receipt',()=>{
 const s=career(),p=s.save.player,receipts=[];
 let saves=0;
 s.persistSave=()=>saves++;
 s.ui.showToast=(message,tone)=>receipts.push([message,tone]);
 const a=part(p),b=part(p,'gauss-cannon',{location:{kind:'station',stationId:p.dockedAt}});
 const kept=part(p);
 kept.keep=true;
 refreshInventoryProjection(p);
 const before=p.credits,count=Object.keys(p.outfitting.locker).length;
 const sale={ids:[a.id,b.id],total:2700};
 assert.equal(junkQuote(p).total,sale.total);
 const faction=LOCATIONS[p.dockedAt].faction;
 p.reputation[faction]=-30;
 assert.equal(junkQuote(p).open,false);
 assert.equal(s.inventoryCommand('sell-junk',sale).ok,false);
 p.reputation[faction]=-29;
 assert.equal(sellJunk(p,{...sale,ids:[a.id,a.id]}).ok,false);
 assert.equal(sellJunk(p,{...sale,total:1}).ok,false);
 b.keep=true;
 assert.equal(s.inventoryCommand('sell-junk',sale).ok,false);
 assert.equal(p.credits,before);
 assert.equal(Object.keys(p.outfitting.locker).length,count);
 b.keep=false;
 const fresh=part(p);
 const result=s.inventoryCommand('sell-junk',sale);
 assert.deepEqual(result,{ok:true,count:2,credit:sale.total});
 assert.equal(p.credits,before+sale.total);
 assert.equal(Object.keys(p.outfitting.locker).length,count-2+1);
 assert.ok(p.outfitting.locker[kept.id]&&p.outfitting.locker[fresh.id]);
 assert.equal(p.inventory.items[a.id],undefined);
 assert.equal(p.inventory.items[b.id],undefined);
 assert.equal(s.inventoryCommand('sell-junk',sale).ok,false);
 assert.equal(saves,1);
 assert.deepEqual(receipts,[[t('Sold {count} parts for {credits}.',{count:2,credits:formatCredits(sale.total)}),'success']]);
});
