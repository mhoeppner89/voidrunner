// Measure the real depth-tested metal at 60 Hz. From the side the ring is
// visible on the plane, so compare its silhouette as well as its total area.
// Run with VR_BASE_URL=... node tools/playtest/probes/gate-continuity.mjs
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

export async function gateContinuity(page,dir,view) {
    const trace=await page.evaluate(async view=>{
        const T=await import('three');
        const {passSeconds,approachSeconds,firstTick,lastTick}=await import('./transit.js');
        const {LOCATIONS}=await import('/src/game/data.js');
        const r=document.querySelector('iframe').contentWindow.__VOID_PRIVATEER__.getRuntime().renderer;
        const w=Math.round(180*r.camera.aspect),h=180,gl=r.renderer;
        const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType});
        const pixels=new Float32Array(w*h*4),mask=new Uint8Array(w*h);
        const origin=document.querySelector('#route').value,exit=LOCATIONS[origin].destinationLocationId;
        const paints=[new T.MeshBasicMaterial(),new T.MeshBasicMaterial()];
        paints[0].color.setRGB(128,0,0);paints[1].color.setRGB(0,128,0);
        const saved=new Map(),rows=[];
        try {
            // Keep looking aft until there is room to see the return ring.
            const end=view==='aft'?Math.round((passSeconds-approachSeconds)*60):lastTick;
            for(let tick=firstTick;tick<=end;tick++){
                window.reviewMoment(view,(approachSeconds+tick/60)/passSeconds);
                let frame;
                for(const v of r.jumpPointVisuals){
                    if(v.id!==origin&&v.id!==exit)continue;
                    if(!v.landmark.parent.visible)continue;
                    if(frame || !v.frame.visible)throw Error('Expected exactly one live ring');
                    frame=v.id;
                    v.frame.traverse(m=>{
                        if(!m.isMesh||m.material.transparent)return;
                        saved.set(m,m.material);m.material=paints[Number(v.id===exit)];
                    });
                }
                gl.setRenderTarget(target);
                r.drawFlightScene();
                gl.readRenderTargetPixels(target,0,0,w,h,pixels);
                gl.setRenderTarget(null);
                for(const [mesh,material] of saved)mesh.material=material;
                saved.clear();
                let a=0,b=0,changed=0;
                for(let i=0;i<pixels.length;i+=4){
                    const near=pixels[i]>64 && pixels[i+1]<8, far=pixels[i+1]>64 && pixels[i]<8;
                    if(near)a++;
                    if(far)b++;
                    const covered=Number(near||far);
                    if(mask[i>>2]!==covered)changed++;
                    mask[i>>2]=covered;
                }
                rows.push({tick,inStrip:tick<=lastTick,origin:a/(w*h),exit:b/(w*h),delta:changed/(w*h),frame,
                    expected:tick<0?origin:exit,system:r.systemId});
            }
        }finally{
            gl.setRenderTarget(null);target.dispose();
            for(const [mesh,material] of saved)mesh.material=material;
            for(const paint of paints)paint.dispose();
        }
        return rows;
    },view);
    await writeFile(dir+'/area-'+view+'.json',JSON.stringify(trace));
    const area=row=>row.origin+row.exit;
    let peak=0,at=0;
    for(const [i,row] of trace.entries()){
        assert.equal(row.frame,row.expected,'wrong physical frame at '+row.tick);
        assert.equal(row.tick<0?row.exit:row.origin,0,'extra gate at '+row.tick);
        if(!i)continue;
        const delta=Math.abs(area(row)-area(trace[i-1]));
        if(delta>peak){peak=delta;at=row.tick;}
    }
    const swap=trace.find(row=>row.tick===0);
    if(view==='side'){
        assert.ok(trace.filter(row=>Math.abs(row.tick)<=6).every(row=>area(row)>.04),'ring vanished on the plane');
        assert.ok(swap.delta<.015,'ring silhouette jumped at swap');
    }else if(view==='pass'){
        assert.ok(trace.some(row=>row.origin>.1),'missing approach ring');
        assert.ok(trace.every(row=>!row.exit),'a second gate appeared ahead');
    }else assert.ok(trace.some(row=>row.exit>.1),'missing return ring');
    console.log(dir,view,(peak*100).toFixed(2)+' pp at '+at+'/60 s, swap mask Δ '+(swap.delta*100).toFixed(2)+' pp');
    assert.ok(peak<.03,'structure changed by '+(peak*100).toFixed(2)+' percentage points in one frame at '+at+'/60 s');
    return trace.filter(row=>row.inStrip);
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
    const {reviewTransit}=await import('../location-review/capture-transit.mjs');
    await reviewTransit(process.env.VR_CAPTURE==='1',gateContinuity);
}
