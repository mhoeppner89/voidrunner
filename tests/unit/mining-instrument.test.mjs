import test from 'node:test';
import assert from 'node:assert/strict';
import {miningInstrument} from '../../src/game/ui.js';
import {t} from '../../src/game/i18n.js';

const model={target:{scanned:true,mining:{id:'rock',total:6,cut:4}},cargo:3,cargoCapacity:30};
const drones={phase:'running',targetId:'rock',inboundCargo:2,running:1};
test('claim progress separates pending cuts and delivered cargo, including extra loads',()=>{
    const display=miningInstrument(model,drones);
    assert.equal(display.delivered,2);assert.equal(display.pending,2);
    assert.equal(display.hold,'');
    assert.equal(miningInstrument(model,{...drones,targetId:'other'}).pending,0);
    const rock={...model.target.mining,cut:8};
    const read=()=>miningInstrument({...model,target:{scanned:true,mining:rock}},drones);
    assert.equal(read().status,t('QUOTA MET'));assert.equal(read().pending,0);
    rock.delivered=3; // A lost load still counts as a cut, but Rin needs the ore aboard.
    assert.equal(read().value,'3');assert.equal(read().pending,2);
});
test('mining prompts respect scan state, actual hold space, range, recall and unclaimed veins',()=>{
    const target={distance:600,scanned:false,mining:{id:'rock',scanRange:200}};
    const idle={phase:'idle',action:{code:'out-of-range',range:150}};
    const read=()=>miningInstrument({...model,target},idle);
    assert.equal(read().value,'600 km');assert.equal(read().status,t('SCAN AT {range} km',{range:200}));
    target.scanned=true;Object.assign(target.mining,{gold:true,remaining:14});
    assert.equal(read().value,'14');assert.equal(read().total,0);assert.equal(read().title,t('GOLD VEIN'));
    assert.equal(read().status,t('CLOSE TO {range} km',{range:150}));
    assert.equal(miningInstrument({...model,cargo:30},drones).status,t('CARGO FULL'));
    assert.equal(miningInstrument({...model,cargo:28},drones).hold,'28/30');
    assert.equal(miningInstrument({}, {...drones,phase:'recalling'}).status,t('RETURNING'));
    idle.action.code='no-stock';assert.equal(read().status,t('NO MINERS'));
});
test('the approach shows a single range, even when a previously scanned claim is under drive',()=>{
    const target={distance:87556,scanned:false,mining:{...model.target.mining,marker:'Rin',scanRange:500}};
    const read=()=>miningInstrument({...model,target,cargo:29,autopilot:true},{action:{code:'hyperdrive',label:'EXIT HYPERDRIVE BEFORE DEPLOYING'}});
    assert.equal(read().title,'Rin');
    assert.match(read().value,/^87[.,]556 km$/);
    assert.equal(read().status,t('SCAN AT {range} km',{range:500}));
    target.scanned=true;
    assert.equal(read().status,t('HYPERDRIVE'));
    assert.equal(read().hold,'');
    assert.equal(read().total,0);
});
