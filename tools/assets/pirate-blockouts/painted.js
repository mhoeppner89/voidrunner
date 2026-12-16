import * as THREE from 'three';
import {loadGlb,decodeModelImage} from '/src/game/glbLoader.js';
import {GLB_SHIP_CONFIG,npcShipScaleForVariant} from '/src/game/render.js';
import {createSpaceEnvironment} from '/src/game/spaceLighting.js';
import {createTurretModel} from '/src/game/turretModels.js';
import {fighterPaintMaps,REVIEW_FIGHTER_PAINTS} from '../review-fighter-paints.mjs';

export function light(scene,renderer) {
    scene.environment=createSpaceEnvironment();
    scene.environmentIntensity=.58;
    renderer.toneMapping=THREE.NeutralToneMapping;
    renderer.toneMappingExposure=1.09;
    scene.background=new THREE.Color(0x132029);
}
// Clone only the material slots that change. Every object keeps the same
// geometry, pivot, UVs and tangent basis as the validated game GLB.
async function palettes(root,id) {
    const originals=new Map(),sets=new Map([['original',originals]]);
    root.traverse(o=>{if(o.isMesh)originals.set(o,o.material)});
    return async paint=>{
        if(!sets.has(paint)){
            const maps={};
            await Promise.all(Object.entries(fighterPaintMaps(id,paint)).map(async ([slot,url])=>{
                const response=await fetch('/'+url);
                if(!response.ok)throw Error('Missing atlas '+url);
                const image=await decodeModelImage(await response.blob());
                const template=originals.values().next().value[slot==='orm'?'roughnessMap':slot];
                const texture=template.clone();
                texture.source=new THREE.Source(image);
                texture.needsUpdate=true;
                maps[slot]=texture;
            }));
            const set=new Map();
            for(const [object,material] of originals){
                const m=material.clone();m.map=maps.map;
                if(maps.emissiveMap)m.emissiveMap=maps.emissiveMap;
                if(maps.orm)m.roughnessMap=m.metalnessMap=m.aoMap=maps.orm;
                set.set(object,m);
            }
            sets.set(paint,set);
        }
        for(const [o,m] of sets.get(paint))o.material=m;
    };
}
export async function painted(id,data,detail) {
    const group=new THREE.Group();
    const model=await loadGlb(detail?'output/pirate-fighters-v3/.work/longshot-'+detail+'-raw.glb':'assets/models/ships/'+id+'.glb');
    model.rotation.y=Math.PI;group.add(model);
    const apply=[await palettes(model,id)];
    let rig;
    for(const s of data.sockets.filter(s=>s.model)){
        const seat=model.getObjectByName(s.name);
        if(s.model==='reaver-dorsal'){
            rig=await loadGlb('assets/models/turrets/reaver-dorsal.glb');
            const yaw=rig.getObjectByName('yaw'),pitch=rig.getObjectByName('pitch');
            yaw.matrixAutoUpdate=pitch.matrixAutoUpdate=true;
            seat.add(rig);
            apply.push(await palettes(rig,s.model));
        }else{
            const turret=createTurretModel(s.model,s.size);
            const k=s.width*data.scale/.96;
            turret.rotation.y=Math.PI;turret.scale.setScalar(k);turret.position.y=.59*k-.012;
            seat.add(turret);
        }
    }
    return {data,group,rig,paint:key=>Promise.all(apply.map(fn=>fn(key)))};
}
export function checkRig(rig) {
    const [base,yaw,pitch]=['base','yaw','pitch'].map(name=>rig.getObjectByName(name));
    if(pitch.parent!==yaw||yaw.parent!==base)return false;
    const pose=()=>{
        base.updateWorldMatrix(true,true);
        return [base,yaw,pitch].map(o=>o.matrixWorld.clone());
    };
    const a=pose();yaw.rotation.y=.6;const b=pose();pitch.rotation.x=.3;const c=pose();
    yaw.rotation.y=pitch.rotation.x=0;pose();
    return a[0].equals(b[0])&&!a[1].equals(b[1])&&b[1].equals(c[1])&&!b[2].equals(c[2]);
}
export async function lineup(scene,ren,load) {
    const ids=['jackal','maul','reaver','longshot','scrapper','demon','lancer','warden'];
    const names=['Jackal','Maul','Reaver','Longshot','Balor','Morrigan','Artemis','Bellona'];
    const fleet=new THREE.Group(),result=[];
    scene.add(fleet);
    for(const [i,id] of ids.entries()){
        const c=GLB_SHIP_CONFIG[id];
        let o,scale;
        if(!c){
            const entry=await load(id);await entry.paint('original');
            entry.group.visible=false;
            o=entry.group.clone();o.visible=true;o.rotation.set(0,0,0);scale=1.6;
        }else{
            o=await loadGlb('assets/models/ships/'+c.file);
            o.rotation.y=c.yaw;scale=c.scale*npcShipScaleForVariant(id)*(c.baseScale??1);
        }
        o.scale.setScalar(scale);fleet.add(o);
        const box=new THREE.Box3().setFromObject(o,true),size=box.getSize(new THREE.Vector3());
        const centre=box.getCenter(new THREE.Vector3());
        o.position.set((i%4-1.5)*26,0,i<4?-17.6:14.4).sub(centre);
        result.push({name:names[i],scale,width:size.x,length:size.z});
    }
    const camera=new THREE.OrthographicCamera(-52,52,34,-34,.1,500);
    camera.up.set(0,0,-1);camera.position.y=140;camera.lookAt(0,0,0);
    ren.setSize(2496,1632,false);ren.render(scene,camera);
    const sheet=document.createElement('canvas');sheet.width=2496;sheet.height=1632;
    const ctx=sheet.getContext('2d');ctx.drawImage(ren.domElement,0,0);
    ctx.strokeStyle='#32434a';ctx.lineWidth=2;
    for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(i*624,28);ctx.lineTo(i*624,1545);ctx.stroke()}
    ctx.beginPath();ctx.moveTo(20,801);ctx.lineTo(2476,801);ctx.stroke();
    ctx.textAlign='center';
    result.forEach(({name,length},i)=>{
        const x=(i%4+.5)*624,y=i<4?772:1539;
        ctx.font='600 29px system-ui';ctx.fillStyle='#eee6d4';ctx.fillText(name,x-46,y);
        ctx.font='24px ui-monospace, monospace';ctx.fillStyle='#dfae74';ctx.fillText(length.toFixed(1),x+103,y);
    });
    ctx.textAlign='left';ctx.fillStyle='#b8cacf';ctx.fillRect(50,1592,240,3);
    for(const x of [50,170,290])ctx.fillRect(x,1583,3,20);
    ctx.font='23px system-ui';ctx.fillText('10 flight units     /     All eight hulls at 24 pixels per unit',315,1601);
    fleet.visible=false;
    return {png:sheet.toDataURL().split(',')[1],result};
}
export function choose(id,current,change,rig,draw) {
    const sel=document.createElement('select');sel.setAttribute('aria-label','Paint scheme');
    for(const {id:key,name} of REVIEW_FIGHTER_PAINTS[id].paints)sel.add(new Option(name,key));
    sel.value=current;
    sel.onchange=async()=>{
        sel.disabled=true;
        try{await change(sel.value)}finally{sel.disabled=false}
    };
    sel.style.cssText='position:fixed;right:18px;top:18px;padding:12px;background:#1f313b;color:white;border:1px solid #53656e;border-radius:4px;font:15px system-ui';
    document.body.append(sel);
    if(!rig)return;
    const controls=document.createElement('div');
    controls.style.cssText='position:fixed;right:18px;bottom:18px;display:grid;grid-template-columns:auto auto;gap:8px 14px;padding:12px;background:#0d191fde;color:#eee6d4;border-radius:4px;font:14px system-ui';
    for(const [text,part,axis,min,max] of [['Traverse','yaw','y',-180,180],['Elevation','pitch','x',0,60]]){
        const label=document.createElement('label'),bar=document.createElement('input');
        label.htmlFor=bar.id=part;label.textContent=text;
        Object.assign(bar,{type:'range',min,max,value:0});
        bar.style.accentColor='#e7ad77';
        bar.oninput=()=>{
            rig.getObjectByName(part).rotation[axis]=(axis==='x'?-1:1)*THREE.MathUtils.degToRad(+bar.value);
            draw();
        };
        controls.append(label,bar);
    }
    document.body.append(controls);
}
