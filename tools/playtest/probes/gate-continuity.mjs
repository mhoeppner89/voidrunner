// Count the projected metalwork of each gate separately, including occlusion
// by the real aperture and tunnel. Use one fixed-step sample per 1/60 s.
// Run with VR_BASE_URL=... node tools/playtest/probes/gate-continuity.mjs
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

export async function gateContinuity(page,dir,view) {
    const trace=await page.evaluate(async view=>{
        const T=await import('three');
        const {passSeconds,approachSeconds}=await import('./transit.js');
        const {LOCATIONS}=await import('/src/game/data.js');
        const r=document.querySelector('iframe').contentWindow.__VOID_PRIVATEER__.getRuntime().renderer;
        const w=Math.round(180*r.camera.aspect),h=180,gl=r.renderer;
        const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType});
        const pixels=new Float32Array(w*h*4);
        const origin=document.querySelector('#route').value,exit=LOCATIONS[origin].destinationLocationId;
        const paints=[new T.MeshBasicMaterial(),new T.MeshBasicMaterial()];
        paints[0].color.setRGB(128,0,0);paints[1].color.setRGB(0,128,0);
        const saved=new Map(),rows=[];
        try {
            for(let tick=-264;tick<=270;tick++){
                window.reviewMoment(view,(approachSeconds+tick/60)/passSeconds);
                for(const v of r.jumpPointVisuals){
                    if(v.id!==origin&&v.id!==exit)continue;
                    v.frame.traverse(m=>{
                        if(!m.isMesh||m.material.transparent||saved.has(m))return;
                        saved.set(m,m.material);m.material=paints[Number(v.id===exit)];
                    });
                }
                gl.setRenderTarget(target);
                r.drawFlightScene();
                gl.readRenderTargetPixels(target,0,0,w,h,pixels);
                gl.setRenderTarget(null);
                let a=0,b=0;
                for(let i=0;i<pixels.length;i+=4){
                    if(pixels[i]>64 && pixels[i+1]<8)a++;
                    if(pixels[i+1]>64 && pixels[i]<8)b++;
                }
                rows.push({tick,origin:a/(w*h),exit:b/(w*h),tunnel:r.gateTunnel.visible,system:r.systemId});
            }
        }finally{
            gl.setRenderTarget(null);target.dispose();
            for(const [mesh,material] of saved)mesh.material=material;
            for(const paint of paints)paint.dispose();
        }
        return rows;
    },view);
    await writeFile(dir+'/area-'+view+'.json',JSON.stringify(trace));
    const key=view==='pass'?'exit':'origin';
    assert.ok(trace.some(row=>row.tunnel && row[key]>.12),'Missing '+key+' mouth in '+view);
    for(const id of ['origin','exit']){
        let peak=0,at=0;
        for(let i=1;i<trace.length;i++){
            const delta=Math.abs(trace[i][id]-trace[i-1][id]);
            if(delta>peak){peak=delta;at=trace[i].tick;}
        }
        console.log(dir,view,id,(peak*100).toFixed(2)+' pp at '+at+'/60 s');
        assert.ok(peak<.03,id+' structure changed by '+(peak*100).toFixed(2)+' percentage points in one frame at '+at+'/60 s');
    }
    return trace;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
    const {reviewTransit}=await import('../location-review/capture-transit.mjs');
    await reviewTransit(false,gateContinuity);
}
