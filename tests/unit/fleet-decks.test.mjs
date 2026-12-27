import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {SHIPS} from '../../src/game/data.js';
import {APPROVED_COCKPIT_LAYOUT as layout,cockpitDesignFor} from '../../src/game/cockpitDefinitions.js';
import {HestiaFlight} from '../../src/game/cockpits/hestiaFlight.js';
import {deckFinish} from '../../src/game/cockpits/deckPaint.js';
import {editablePaint} from '../../src/game/paintDesign.js';
import {FLEET_PAINTS} from '../../src/game/fleetPaintCatalog.js';
import {matchPaint} from '../../src/game/multiplayer/matchPaint.js';
import {displayPlane} from '../../src/game/cockpits/fleetInstruments.js';
import {FOCAL,at} from '../../src/game/cockpits/flightDeckKit.js';

const ships=Object.values(SHIPS).filter(ship=>!ship.npcOnly);
test('normal entry selects 3D for every playable hull and keeps the painted override',()=>{
    for(const {id} of ships){
        assert.equal(cockpitDesignFor(id),'opus',id);
        assert.equal(cockpitDesignFor(id,'3d'),'opus',id);
        assert.equal(cockpitDesignFor(id,'paint'),undefined,id);
        for(const design of ['astra','carbon'])
            assert.equal(cockpitDesignFor(id,design),id==='wayfarer'?design:undefined,id);
    }
});

function seat(t){
    const deck=new HestiaFlight({}, {root:new Group(),mountStick(){}});
    t.after(()=>deck.dispose());
    return deck;
}

test('the flight deck accepts each hull’s store finishes and local match palettes',()=>{
    for(const {id} of ships){
        for(const {id:paint} of FLEET_PAINTS[id].paints){
            const finish=deckFinish(id,paint);
            if(paint==='original'){
                const civilian=id==='demon'||id==='scrapper';
                assert.deepEqual(finish,civilian?editablePaint(paint,id):null,id);
            }
            else{
                assert.ok(finish?.colors.every(Number.isInteger),id+' / '+paint);
                assert.ok(finish.pattern);
            }
        }
        for(let i=1;i<=20;i++)assert.deepEqual(deckFinish(id,matchPaint(i)),matchPaint(i),id);
    }
    assert.deepEqual(deckFinish('wayfarer','independent-bands').colors,[0x287679,0xd0c6aa,0x91babe]);
    assert.deepEqual(deckFinish('atlas','concord').colors,[0x182d4d,0xe3e5df,0xd8ad56]);
    assert.deepEqual(deckFinish('scrapper','independent-surveyor').colors,[0xe3ded1,0x18777f,0xf5bb55]);
    assert.equal(deckFinish('iris','independent-bands'),null);
    assert.equal(deckFinish('iris',{pattern:'stripes',colors:['red','green','blue']}),null);
});

test('all four layouts are distinct, reversible and leave instruments and glass alone',async t=>{
    const deck=seat(t),player={shipPaints:{}};
    for(const {id} of ships){
        await deck.select('opus',id);
        deck.syncPaint(player);
        const shell=deck.current;
        const color=kind=>shell.getObjectByName('hestia-'+kind).geometry.attributes.color;
        const factory=shell.children.map(p=>p.geometry.attributes.color.array.slice());
        const patterns=[];
        for(const key of [1,6,11,16]){
            player.shipPaints[id]=matchPaint(key);
            deck.syncPaint(player);
            const copy=color('paint').array.slice();
            assert.ok(copy.every(Number.isFinite),id);
            for(const other of patterns)assert.ok(copy.some((v,i)=>other[i]!==v),id+' distinct layouts');
            patterns.push(copy);
            const version=color('paint').version;
            deck.syncPaint(player);
            assert.equal(color('paint').version,version,id+' steady flight skips uploads');
        }
        for(const [i,p] of shell.children.entries()){
            const changed=p.geometry.attributes.color.array.some((v,n)=>v!==factory[i][n]);
            assert.equal(changed,['hestia-paint','hestia-edge','hestia-metal'].includes(p.name),id+' / '+p.name);
        }
        delete player.shipPaints[id];
        deck.syncPaint(player);
        for(const [i,p] of shell.children.entries())assert.deepEqual(p.geometry.attributes.color.array,factory[i],id+' / '+p.name);
        assert.equal(deck.current,shell);
        assert.equal(shell.children.length,6);
    }
});

test('paint belongs to the active ship, including edits and returning to a cached interior',async t=>{
    const deck=seat(t);
    const colors=['#000000','#ffffff','#00ff00'];
    const player={shipPaints:{wayfarer:{pattern:'panels',colors}}};
    await deck.select('opus');
    const frame=deck.current.getObjectByName('hestia-paint').geometry.attributes.color;
    const factory=frame.array.slice();
    deck.syncPaint(player);
    const dark=frame.array.slice();
    colors[0]='#f44646';
    deck.syncPaint(player);
    assert.ok(frame.array.some((v,i)=>v!==dark[i]));
    await deck.select('paint');
    player.shipPaints.wayfarer='original';
    await deck.select('opus');
    deck.syncPaint(player);
    assert.deepEqual(frame.array,factory);
    player.shipPaints.wayfarer='independent-repairs';
    deck.syncPaint(player);
    assert.ok(frame.array.some((v,i)=>v!==factory[i]));
    await deck.select('opus','iris');
    deck.syncPaint(player);
    assert.equal(deck.current.getObjectByName('hestia-paint').geometry.attributes.color.version,0);
});

test('split paint follows the side of the hull motif after orienting each native model',async t=>{
    const deck=seat(t);
    const paint={pattern:'asymmetric',colors:['#ff0000','#00ff00','#0000ff']};
    // Hestia is +X, Morrigan is +Z, Iris is -Z and Loki is -X with its
    // stripe on the other native side. Inspect the mid-height canopy posts.
    for(const [id,greenLeft] of [['wayfarer',true],['demon',false],['iris',true],['speedster',true]]){
        await deck.select('opus',id);
        deck.syncPaint({shipPaints:{[id]:paint}});
        const {position,color}=deck.current.getObjectByName('hestia-paint').geometry.attributes;
        const totals=[0,0];
        for(let i=0;i<position.count;i++){
            const y=425+FOCAL*position.getY(i)/position.getZ(i);
            if(y>160&&y<440)totals[Number(position.getX(i)>0)]+=color.getY(i)-color.getX(i);
        }
        assert.ok(totals[0]*totals[1]<0,id+' has contrasting posts');
        assert.equal(totals[0]>0,greenLeft,id);
    }
});

test('each flyable hull uses its own frame, switches and mounted damage with a single pilot rig',async t=>{
    const deck=seat(t),frames=new Set(),sun=new Vector3(1,.4,.3).normalize();
    let pivot,retired=0;
    for(const {id} of ships){
        await deck.select('opus',id);
        const shell=deck.current,{stickPivot,damageModel,triangles,updatePanel}=shell.userData;
        const {legends}=shell.userData.layoutHardware(1851,850);
        assert.deepEqual(legends.map(l=>l.text).sort(),['ALERT','ARM','DRIVE','XPDR'],id);
        assert.equal(shell.userData.layoutHardware(812,375).legends,legends,'reuse seat projection when resizing');
        for(const {text,letters,transform} of legends){
            assert.equal(letters.length,text.length);
            assert.ok(letters.every(d=>d?.startsWith('M')&&d.endsWith('Z')),id+' '+text);
            assert.doesNotMatch(transform,/NaN|Infinity/);
        }
        assert.equal(deck.shells.size,1,id);
        assert.equal(shell.children.length,6,id);
        assert.equal(retired,frames.size*6,id+' releases previous hull buffers');
        let indices=0,vertices=0;
        for(const part of shell.children){
            part.geometry.addEventListener('dispose',()=>retired++);
            const {index,attributes}=part.geometry;
            assert.ok(index.array instanceof Uint16Array,id+' fits in 16-bit indices');
            assert.ok(index.array.every(i=>i<attributes.position.count),id+' valid facet indices');
            indices+=index.count;
            vertices+=attributes.position.count;
            for(const a of Object.values(part.geometry.attributes)){
                assert.equal(a.count,part.geometry.attributes.position.count,id);
                assert.ok(a.array.every(Number.isFinite),id);
            }
        }
        assert.equal(indices,triangles*3,id);
        assert.ok(vertices<indices*.8,id+' shares corners inside each flat face');
        assert.ok(triangles<38000,id+' stays within the interior geometry budget');
        pivot??=stickPivot.toArray();
        assert.deepEqual(stickPivot.toArray(),pivot,id);
        const {seams,vents,paneProjection}=damageModel;
        assert.equal(vents.length,4,id);
        assert.equal(seams.length,2,id);
        for(const {x,y} of vents)assert.ok(x>0&&x<1&&y>0&&y<1,id);
        for(const [x,y] of seams)assert.ok(x>0&&x<1&&y>0&&y<1&&Math.abs(x-.5)>.18,id);
        frames.add(vents.map(v=>Math.round(v.x*1851)+','+Math.round(v.y*850)).join('/'));
        for(const [x,y] of [[15,45],[104,59],[177,24],[254,41],[334,76]]){
            const project=paneProjection(x,y,371,170);
            const [px,py]=project(0,0,[]);
            assert.ok(Math.hypot(px-x,py-y)<1e-6,id);
            assert.ok(project(-8,12,[]).every(Number.isFinite),id);
        }
        const metal=shell.getObjectByName('hestia-metal').geometry;
        const systems={xpdr:false,damage:0,caution:1};
        const tick=()=>updatePanel(systems,1/60,sun,.7,true);
        tick();
        const pos=metal.attributes.position,neutral=pos.version,clean=metal.drawRange.count;
        systems.xpdr=true;
        tick();
        assert.ok(pos.version>neutral,id+' has a working transponder lever');
        for(const stage of [1,2,3,4]){
            const before=metal.drawRange.count;
            systems.damage=stage;
            tick();
            assert.ok(metal.drawRange.count>before,id);
        }
        assert.equal(metal.drawRange.count,metal.index.count,id);
        systems.damage=0;
        tick();
        assert.equal(metal.drawRange.count,clean,id+' repairs without remeshing');
    }
    assert.equal(frames.size,ships.length);
});

test('each canted readout matches all four projected glass corners on desktop and phones',()=>{
    for(const {id} of ships)for(const key of ['own','target']){
        const {x,y,width,height}=layout.monitors[key];
        const panel=displayPlane({id},{id:key,glass:[x,y,x+width,y+height]});
        if(!panel)continue;
        const cx=x+width/2,cy=y+height/2;
        for(const [w,h] of [[1440,900],[844,390],[568,320]]){
            const sx=w/layout.width,sy=h/layout.height;
            const css=new Matrix4().fromArray(panel.transform(sx,sy).slice(9,-1).split(',').map(Number));
            for(const u of [x,x+width])for(const v of [y,y+height]){
                const p=at(u,v,900).applyMatrix4(panel.matrix);
                const q=new Vector3((u-cx)*sx,(v-cy)*sy,0).applyMatrix4(css);
                const dx=(layout.width/2-FOCAL*p.x/p.z-cx)*sx-q.x;
                const dy=(layout.height/2+FOCAL*p.y/p.z-cy)*sy-q.y;
                assert.ok(Math.hypot(dx,dy)<1e-6,id+' '+key+' at '+w);
            }
        }
    }
});

test('a late import cannot put a previous hull in the pilot seat',async t=>{
    const deck=seat(t);
    await Promise.all([deck.select('opus','demon'),deck.select('opus','iris')]);
    assert.equal(deck.current.name,'iris-cockpit-opus');
    assert.equal(deck.shells.size,1);
    await Promise.all([deck.select('opus','atlas'),deck.select('paint','atlas')]);
    assert.equal(deck.id,'paint');
    assert.equal(deck.current,undefined);
    assert.equal(deck.shells.size,0);
    await deck.select('opus','atlas');
    assert.equal(deck.current.name,'atlas-cockpit-opus');
});
