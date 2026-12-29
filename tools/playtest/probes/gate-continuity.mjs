// Measure the real depth-tested metal at 60 Hz. From the side the ring is
// visible on the plane, so compare its silhouette as well as its total area.
// Run with VR_BASE_URL=... node tools/playtest/probes/gate-continuity.mjs
// VR_CAPTURE=seam records the side, up and oblique views of both outbound trips.
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

// Draw only the membrane. The metal can hide a detached edge, particularly
// at 88°. Compare the alpha mask with rays through the two physical caps.
async function outsideContinuity(page,dir) {
    const trace=await page.evaluate(async()=>{
        const T=await import('three');
        const {captures}=await import('./transit.js');
        const {GATE_APERTURE}=await import('/src/game/gateGeometry.js');
        const {LOCATIONS}=await import('/src/game/data.js');
        const r=document.querySelector('iframe').contentWindow.__VOID_PRIVATEER__.getRuntime().renderer;
        const gl=r.renderer,h=180,w=2*Math.round(h*r.camera.aspect/2);
        const target=new T.WebGLRenderTarget(w,h),pixels=new Uint8Array(w*h*4);
        const rows=[],alpha=gl.getClearAlpha();
        try {
            const views=Object.values(captures).filter(name=>/^(front|back)-/.test(name)).map(name=>[name,.5,1]);
            // Looking back inside the protected sphere and again at 391
            // units, after rearming. Both must fit the same two caps.
            views.push(['wake-side',0,-1],['wake-side',.5,1]);
            for(const [view,fraction,face] of views){
                window.reviewMoment(view,fraction);
                const gate=r.jumpPointVisuals.find(v=>v.portal.visible);
                if(!gate || gate.portal.material.uniforms.face.value!==face)throw Error('Missing exterior at '+view);
                gl.setRenderTarget(target);gl.setClearAlpha(0);gl.clear();
                gl.render(gate.portal,r.camera);
                gl.readRenderTargetPixels(target,0,0,w,h,pixels);
                gl.setRenderTarget(null);
                const radius=LOCATIONS[gate.id].radius*GATE_APERTURE;
                const center=gate.landmark.getWorldPosition(new T.Vector3());
                const axis=gate.landmark.getWorldDirection(new T.Vector3());
                const cap=sign=>new T.Sphere(center.clone().addScaledVector(axis,sign*2.4*radius),2.6*radius);
                const a=cap(1),b=cap(-1),ray=new T.Ray(r.camera.position),hit=new T.Vector3();
                let expected=0,missing=0,spill=0;
                for(let y=0;y<h;y++)for(let x=0;x<w;x++){
                    ray.direction.set((2*x+1)/w-1,(2*y+1)/h-1,.5).unproject(r.camera).sub(ray.origin).normalize();
                    const inside=ray.intersectSphere(a,hit)&&b.containsPoint(hit) || ray.intersectSphere(b,hit)&&a.containsPoint(hit);
                    const lit=pixels[(y*w+x)*4+3]>0;
                    if(inside){expected++;if(!lit)missing++;}
                    else if(lit)spill++;
                }
                rows.push({view,fraction,expected,missing,spill});
            }
        }finally{gl.setRenderTarget(null);gl.setClearAlpha(alpha);target.dispose();}
        return rows;
    });
    await writeFile(dir+'/outside.json',JSON.stringify(trace,null,2));
    assert.equal(trace.length,14);
    for(const row of trace)assert.ok(row.expected>0 && row.spill+row.missing<=Math.max(4,row.expected*.002),
        dir+' incorrect membrane silhouette '+JSON.stringify(row));
    console.log(dir,trace.length,'exterior masks passed');
}

// Measure the sky behind the frame as well. At the swap the metal can hide
// the whole join between the two hemispheres from a sideways camera.
export async function lensContinuity(page,dir) {
    const trace=await page.evaluate(async()=>{
        const T=await import('three');
        const {gateViews,passSeconds,approachSeconds}=await import('./transit.js');
        const r=document.querySelector('iframe').contentWindow.__VOID_PRIVATEER__.getRuntime().renderer;
        const gl=r.renderer,h=180,w=2*Math.round(h*r.camera.aspect/2);
        const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType});
        const on=new Float32Array(w*h*4),off=new Float32Array(on.length),before=new Float32Array(on.length);
        function draw(pixels){
            gl.setRenderTarget(target);
            r.drawFlightScene();
            gl.readRenderTargetPixels(target,0,0,w,h,pixels);
            for(let i=0;i<pixels.length;i++){
                if(!Number.isFinite(pixels[i]))throw Error('Non-finite sky pixel');
                pixels[i]=Math.sqrt(Math.max(0,Math.min(1,pixels[i])));
            }
        }
        function jump(p,i,d){
            return Math.max(Math.abs(p[i]-p[i-d]),Math.abs(p[i+1]-p[i+1-d]),Math.abs(p[i+2]-p[i+2-d]));
        }
        // Count isolated steps over 2% of display range along each line.
        // Discount the plain sky and the slopes of broad, bright lens rings.
        function worst(lines,length,d,stride){
            let fraction=0,line=0;
            for(let k=2;k<lines-1;k++){
                let count=0;
                for(let j=0,i=k*d;j<length;j++,i+=stride){
                    const background=Math.max(jump(off,i,d),jump(on,i-d,d),jump(on,i+d,d));
                    if(jump(on,i,d)>background+.02)count++;
                }
                if(count>fraction*length){fraction=count/length;line=k;}
            }
            return {line,fraction};
        }
        const rows=[];
        try {
            for(const view of [...gateViews,'angle25','angle45','angle60','offset'])for(const t of [-1.7,-.1,-.00001,0,.15,.35]){
                window.reviewMoment(view,(approachSeconds+t)/passSeconds);
                const gate=r.jumpPointVisuals.find(v=>v.portal.visible);
                if(!gate || r.warpLens.uniforms.warp.value.x!==0 || r.warpStreaks.visible)
                    throw Error('Expected only the gate membrane at '+view+' '+t);
                const covered=r.gateCoversSky;
                // This target contains the sky alone, without the opaque
                // cockpit that normally covers the instrument depth mask.
                // Draw those pixels too, instead of comparing clear colours.
                const coverFlight=r.coverFlight;
                try {
                    r.coverFlight=false;
                    gate.frame.visible=false;
                    draw(on);
                    gate.portal.visible=false;r.gateCoversSky=false;
                    draw(off);
                }finally{
                    gl.setRenderTarget(null);
                    r.coverFlight=coverFlight;
                    gate.frame.visible=gate.portal.visible=true;r.gateCoversSky=covered;
                }
                // Facing away from the aperture should leave the live scene
                // clear. Compare the actual split on both sides of the swap
                // with the metal hidden so even a one-frame hole is visible.
                if(((t<0 && view==='pass') || (t>=0 && view==='aft')) && !on.some((v,i)=>Math.abs(v-off[i])>.02))
                    throw Error('Missing portal at '+view+' '+t);
                if(t===-.00001)before.set(on);
                if(t===0){
                    let changed=0;
                    for(let i=0;i<on.length;i+=4){
                        if(Math.max(Math.abs(on[i]-before[i]),Math.abs(on[i+1]-before[i+1]),Math.abs(on[i+2]-before[i+2]))>.04)changed++;
                    }
                    if(changed>w*h*.002)throw Error(view+' sky jumped at swap on '+changed+' pixels of '+w*h);
                }
                rows.push({view,t,column:worst(w,h,4,w*4),row:worst(h,w,w*4,4)});
            }
        }finally{target.dispose();}
        return rows;
    });
    await writeFile(dir+'/lens.json',JSON.stringify(trace,null,2));
    for(const {view,t,column,row} of trace)for(const [axis,{line,fraction}] of Object.entries({column,row}))
        assert.ok(fraction<.5,dir+' '+view+' '+t+' s, discontinuity across '+(100*fraction).toFixed(1)+'% of '+axis+' '+line);
    console.log(dir,trace.length,'portal poses passed');
}

export async function gateContinuity(page,dir,view) {
    if(view==='pass'){
        await outsideContinuity(page,dir);
        await lensContinuity(page,dir);
    }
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
    await reviewTransit(['1','seam'].includes(process.env.VR_CAPTURE),gateContinuity);
}
