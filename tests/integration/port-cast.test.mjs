import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {withCastAssets} from '../helpers/port-cast.mjs';
import {loadHeads} from '../../src/game/portCast/opus/head.js';
import {loadCast} from '../../src/game/portCast/opus/rider.js';
import {barPortrait} from '../../src/game/barPortraitArt.js';
import {CAST,regularId} from '../../src/game/barRegulars.js';
import {LOCATIONS} from '../../src/game/data.js';
import {barFigure} from '../../src/game/barCustomers.js';
import {K,Look} from '../../src/game/opusHelixKit.js';

test('Hair and hat bands stay on the scalp across both temples',async()=>{
    const {heads}=await withCastAssets(loadHeads);
    for(const {name,shell} of Object.values(heads)){
        for(let az=-180;az<=180;az+=5)for(let el=-25;el<=90;el+=5){
            if(Math.abs(az)<60&&el<10)continue;
            const [x,y,z]=shell(az,el),radius=Math.hypot(x,y-.012,z-.002);
            assert.ok(radius>.059&&radius<.155,`${name} at ${az}°, ${el}° has radius ${radius}`);
        }
    }
});

test('Long braids stay on the coat when the wearer turns to talk',async()=>{
    const cast=await withCastAssets(loadCast);
    for(const lowPower of [false,true]){
        const look=new Look({lowPower});
        look.wardrobe=cast.forRoom('cairn','bar',[]);
        for(const contact of ['crew','captain-3-probe','regular-cass']){
            const actor=barFigure(look,'docker',{contact,move(){}});
            const {position:p,aM}=actor.head.geometry.attributes;
            let tip=-1;
            for(let i=0;i<p.count;i++)if(aM.getX(i)===K.hair&&(tip<0||p.getY(i)<p.getY(tip)))tip=i;
            assert.ok(tip>=0&&p.getY(tip)<-.18,contact);
            function at(yaw,pitch,t){
                actor.base.yaw=yaw;actor.base.pitch=pitch;
                actor.update(t,false);actor.root.updateMatrixWorld(true);
                return new Vector3().fromBufferAttribute(p,tip).applyMatrix4(actor.head.matrix).applyMatrix4(actor.neck.matrix);
            }
            const left=at(-.65,.27,1),right=at(.65,-.16,2);
            assert.ok(actor.neck.rotation.y>.4);
            assert.ok(left.distanceTo(right)<.001,contact+' moved through its collar');
            actor.root.traverse(n=>n.geometry?.dispose());
        }
        look.dispose();
    }
});

test('Bar portraits cover speaking guests, preserving captain identity and existing leads',()=>{
    const locals=Object.values(LOCATIONS).flatMap(s=>s.people??[]).map(p=>p.id).filter(id=>!id.endsWith('-vek'));
    const ids=[...locals,...CAST.map(regularId),'tamsin-orl','relay-clerk','ira-venn','juno-reed','crew','lane-patron','stock-traffic'];
    for(let i=0;i<6;i++){
        ids.push('captain-'+i+'-abc');
        assert.equal(barPortrait(ids.at(-1)),barPortrait('captain-'+i+'-12za'));
    }
    const paths=new Set();
    for(const id of ids){
        const path=barPortrait(id);
        assert.ok(path,id);
        assert.ok(!paths.has(path),id);
        paths.add(path);
        assert.equal(readFileSync(new URL('../../'+path,import.meta.url)).toString('ascii',8,12),'WEBP',id);
    }
    for(const id of ['rin-vek','mara-vek','paul','captain-dorne','captain-6-xyz','captain-1-','docker'])assert.equal(barPortrait(id),undefined);
});

test('A speaking contact keeps their face and outfit on a borrowed room pose',async()=>{
    const cast=await withCastAssets(loadCast);
    const look=new Look({lowPower:true});
    look.wardrobe=cast.forRoom('cairn','bar',['paul','crew']);
    for(const id of ['paul','crew','elin-rua','captain-3-as8']){
        const model=look.wardrobe('docker',{contact:id});
        assert.equal(model.identity,id);
        assert.deepEqual(model.look,cast(id).look);
        const actor=barFigure(look,'docker',{contact:id});
        assert.equal(actor.root.userData.castId,id);
        actor.update(1,true);
        actor.update(1.3,true);
        actor.root.traverse(node=>{
            if(node.geometry)assert.ok(node.geometry.attributes.position.array.every(Number.isFinite),id);
            node.geometry?.dispose();
        });
    }
    const apron=cast.forRoom('cairn','market',[]);
    const a=apron('crew',{}),b=apron('crew',{});
    assert.notEqual(a.identity,'crew');
    assert.notEqual(a.identity,b.identity);
    assert.deepEqual(a.look,cast.forRoom('cairn','market',[])('crew',{}).look);
    look.dispose();
});
