// Offline wardrobe study. Extract src/, services/ and package.json from
// https://github.com/azakhary/humanoit/tree/7be097b523e7ee72f44a9f1845c4f15da371e1f5
// into output/human/. First run python3 tools/assets/helix-cast.py
// with NumPy, then node tools/assets/helix-rider.mjs.
// Use the game's MPFB sections as the fitter's collision surface. No
// Companion, downloaded character rig, or cloth runtime is needed.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {cut,regions} from '../../output/human/src/clothing/night/motoJacket.js';
import {jacketBuilder} from '../../output/human/src/clothing/jacket-builder.js';
import {pilot} from '../../src/game/helixTailoring.js';
import {cheekCorrective} from '../../output/human/src/head/smile.js';
import {cheekSites} from '../../output/human/src/head/symmetry.js';
import {createCheekVolume} from '../../output/human/src/head/cheek-volume.js';
import {JOINTS,HEAD} from '../../output/human/src/head/archive.js';

const joints={neck_01:[0,1.46,0]};
for(const side of ['r','l']){
    const sign=side==='r'?-1:1;
    joints['upperarm_'+side]=[sign*pilot.shoulder,1.36,.004];
    joints['lowerarm_'+side]=[sign*(pilot.shoulder+.28),1.35,.007];
    joints['hand_'+side]=[sign*(pilot.shoulder+.53),1.35,.021];
}
const positions=[],triangles=[];
const count=32;
for(const [y,w,d,z] of pilot.rows){
    for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count,x=Math.sin(a),s=Math.cos(a);
        const j=positions.length/3,k=i===count-1?j+1-count:j+1;
        positions.push(w*Math.sign(x)*Math.abs(x)**.86,y,z+d*Math.sign(s)*Math.abs(s)**.86);
        if(j>=count)triangles.push(j-count,k-count,j,j,k-count,k);
    }
}
const frame={joints:Object.values(joints).flat(),positions:new Float32Array(positions)};
const b=jacketBuilder(frame);
b.waist=1.13;
const starts=[];
const v=b.vertex;
b.vertex=(name,...args)=>{
    if(!starts.length||starts.at(-1).name!==name)starts.push({i:b.positions.length/3,name});
    return v(name,...args);
};
cut(b,{jointNames:Object.keys(joints),triangles},frame,{regions});
const mesh=b.finish();

// The cut builds separate regular patches. Sample after relaxation and
// before shading. Keep both sides, since the fastening is asymmetric.
// Rebuild the smaller fittings at the game's pixel scale in the viewer.
starts.push({i:mesh.positions.length/3});
const groups=name=>starts.filter((s,i)=>s.name===name&&starts[i+1].i>s.i);
const shells=groups('body'),folds=groups('lapels');
assert.equal(shells.length,4);
assert.equal(folds.length,4);
const data=[];
function panel(start,width,height,nu,nv){
    data.push(nu,nv);
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
        const index=start+Math.round(j*height/nv)*(width+1)+Math.round(i*width/nu);
        for(let k=0;k<3;k++)data.push(Math.round(mesh.positions[3*index+k]*4000));
        data.push(Math.round((b.occlusion[index]||0)*255));
    }
}
for(const side of [0,2]){
    assert.equal(starts[starts.indexOf(shells[side])+1].i-shells[side].i,45*105);
    panel(shells[side].i,44,104,11,26);
    panel(shells[side+1].i,64,104,16,26);
    panel(folds[side].i,26,46,6,12);
    panel(folds[side+1].i,20,12,5,3);
    panel(folds[side+1].i+21*13+21*11,28,22,7,6);
}
// Adapt Humanoit's cheek volume and smile to the actual MPFB surface.
// The source template indices are scratch landmark slots, never character data.
const cast=JSON.parse(readFileSync('output/mpfb/cast.json'));
const pack=values=>{
    const bytes=Buffer.alloc(values.length*2);
    values.forEach((v,i)=>bytes.writeInt16LE(v,i*2));
    return bytes;
};
const pieces=[pack(data),pack([cast.keys.length,cast.faces.length]),pack(cast.keys),pack(cast.faces)];
for(const key of ['blink','brow','smile'])pieces.push(pack(cast[key].map(v=>Math.round(v*100))));
for(const role of ['rin','mara','pilot','miner','officer','crew']){
    const {skin,leg}=cast[role];
    const anchor=new Float64Array(HEAD*3),mask=new Uint8Array(HEAD);
    mask.fill(1,0,skin.length/3);
    for(let i=0;i<skin.length;i+=3){
        anchor[i]=skin[i]/1000;
        anchor[i+1]=skin[i+1]/1000+1.6;
        anchor[i+2]=skin[i+2]/1000+.020;
    }
    const sculpt=createCheekVolume({mask,fit:[1,0,0,0,0,1,0,0,0,0,1,0]},anchor);
    const settings={buccalExtension:role==='miner'?52:20,malarVolume:role==='rin'?52:25,cheekTransfer:role==='mara'?-30:20};
    const shape=sculpt(new Float64Array((JOINTS+HEAD)*3),{left:settings,right:settings});
    const pose=new Float64Array(HEAD*3);
    pose.set(skin.map((v,i)=>v*.001+.01*shape[3*JOINTS+i]));
    const mirror={};
    const landmarks=[[.013,-.042,.098],[.026,-.064,.088],[.043,-.014,.078]];
    cheekSites.forEach((id,j)=>{
        const [x,y,z]=landmarks[j];
        pose.set([x,y,z],3*id);
        mirror[id]=HEAD-j-1;
        pose.set([-x,y,z],3*mirror[id]);
    });
    const smile=cheekCorrective(pose,mirror)(pose.slice(),{
        smileL:1,smileR:.83,cheekL:1,cheekR:.86,squeezeL:.6,squeezeR:.45,jawOpen:0
    });
    pieces.push(pack(leg.flat().map(n=>Math.round(n*10))));
    pieces.push(pack(pose.slice(0,skin.length).map(x=>Math.round(x*100000))));
    const moves=[];
    for(let i=0;i<skin.length;i+=3){
        const d=[0,1,2].map(k=>Math.round((smile[i+k]-pose[i+k])*100000));
        if(d.some(Boolean))moves.push(i,...d);
    }
    pieces.push(pack([moves.length]),pack(moves));
}
pieces.push(readFileSync('output/mpfb/hands.bin'));
const bytes=Buffer.concat(pieces);
writeFileSync('src/game/portCast/cast.bin',bytes);
console.log(bytes.length,'bytes');
