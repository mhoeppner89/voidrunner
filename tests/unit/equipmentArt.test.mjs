import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ITEM_SPRITES} from '../../src/game/itemSprites.js';
import {equipmentIcon,dockEquipmentIcon,showSpriteFallback,retryMissingArt} from '../../src/game/itemIcons.js';

const PARTS=['missile-magazine','torpedo-magazine','shield-capacitor','vector-thrusters','radar-decoy','prox-launcher'];
const SIZE=32;
const pixels=([,rle])=>{
 const grid=[];
 for(let i=0;i<rle.length;i+=2)grid.push(...Array(parseInt(rle[i+1],36)).fill(parseInt(rle[i],36)));
 return grid;
};
const size=data=>{
 const kind=data.toString('ascii',12,16);
 if(kind==='VP8X')return [data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1];
 if(kind==='VP8L'){const n=data.readUInt32LE(21);return [(n&0x3fff)+1,(n>>>14&0x3fff)+1];}
 return [data.readUInt16LE(26)&0x3fff,data.readUInt16LE(28)&0x3fff];
};

test('the defence and magazine parts have three distinct sprites that clear the tile edge',()=>{
 const seen=new Set();
 for(const id of PARTS)for(const tier of [1,2,3]){
  const sprite=ITEM_SPRITES.equipment[tier>1?`${id}@${tier}`:id];
  assert.ok(sprite,`${id} tier ${tier}`);
  const grid=pixels(sprite);
  assert.equal(grid.length,SIZE*SIZE,id);
  assert.ok(grid.filter(Boolean).length>250,`${id} fills its tile`);
  grid.forEach((color,i)=>{const x=i%SIZE,y=Math.floor(i/SIZE);if(color)assert.ok(x&&y&&x<SIZE-1&&y<SIZE-1,`${id} tier ${tier} at ${x},${y}`);});
  // Silhouette and paint both count: the tier must read without its pips.
  assert.ok(!seen.has(sprite[1]),`${id} tier ${tier} shares its drawing`);
  seen.add(sprite[1]);
  assert.match(sprite[2],/a/,`${id} can take a signature colour`);
  assert.match(equipmentIcon({id,tier}),new RegExp(`data-icon="${id}" data-tier="${tier}"`));
 }
});

test('the defence and magazine parts ship full-size art and a three-cell strip',async()=>{
 const art=name=>readFile(new URL(`../../art/dock/equipment/${name}.webp`,import.meta.url));
 for(const id of PARTS){
  const tiers=await Promise.all([1,2,3].map(tier=>art(`${id}-${tier}`)));
  for(const data of tiers)assert.deepEqual(size(data),[376,276],id);
  assert.equal(new Set(tiers.map(data=>data.toString('base64'))).size,3,id);
  assert.deepEqual(size(await art(id)),[312,78],id);
 }
});

const element=(localName,attributes,icon)=>{
 const image={localName,isConnected:true,dataset:{},getAttribute:n=>attributes[n]??null,setAttribute(n,v){attributes[n]=String(v);},removeAttribute(n){delete attributes[n];},
  matches:()=>!icon,closest:()=>icon};
 return image;
};
test('missing dock art shows the bundled sprite and returns after reconnecting',()=>{
 const path='./art/dock/equipment/radar-decoy-3.webp';
 assert.ok(dockEquipmentIcon({id:'radar-decoy',tier:3},'fit-part').includes(path));
 const attributes={src:path,width:'376',height:'276'},image=element('img',attributes);
 Object.assign(image.dataset,{icon:'radar-decoy',tier:'3'});
 assert.equal(showSpriteFallback(image),true);
 assert.match(decodeURIComponent(attributes.src),/^data:image\/svg\+xml,<svg .*data-icon="radar-decoy" data-tier="3"/);
 assert.equal(showSpriteFallback(image),false,'a failed fallback cannot loop');
 retryMissingArt();
 assert.deepEqual(attributes,{src:path,width:'376',height:'276'});

 const cell={href:'./art/dock/equipment/prox-launcher.webp',x:'-32',y:'2',width:'96',height:'24'},before={...cell};
 const strip=element('image',cell,{dataset:{icon:'prox-launcher',tier:'2'},matches:()=>true});
 assert.equal(showSpriteFallback(strip),true);
 assert.deepEqual([cell.x,cell.y,cell.width,cell.height],['0','0','32','32']);
 retryMissingArt();
 assert.deepEqual(cell,before);

 const unknown=element('img',{src:path});unknown.dataset.icon='not-an-item';
 assert.equal(showSpriteFallback(unknown),false);
});
