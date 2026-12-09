// node tools/playtest/probes/device-capacity-report.mjs [run directory name]
import { readFile,readdir,rename,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withinMargin } from './device-capacity.mjs';

const root='output/playtest/devices',id=process.argv[2]||'capacity-20261209';
if(!/^[\w-]+$/.test(id))throw Error('Invalid run directory.');
const dir=join(root,id),files=await readdir(dir);
async function publish(filename,contents){
    const target=join(root,filename),temp=target+'.'+process.pid+'.tmp';
    await writeFile(temp,contents);
    await rename(temp,target);
}
const scenes=['open','shardbelt','dogfight','station','thunderhead','veil','breakup'];
const rows=[],extras=[],errors=[],coldGaps=[],firstEvents=[];
const traceFile='pixel-concourse-trace.json';
let dockTrace=[];
if(files.includes(traceFile)){
    const { traceEvents }=JSON.parse(await readFile(join(dir,traceFile),'utf8'));
    const zero=traceEvents.find(e=>e.name==='voidrunner-event-window-dock');
    if(zero)dockTrace=traceEvents.filter(e=>e.pid===zero.pid&&e.tid===zero.tid&&e.dur>=2000)
        .map(e=>({name:e.name,at:(e.ts-zero.ts)/1000,ms:e.dur/1000,source:e.args?.data?.functionName??e.args?.data?.url}));
}
for(const file of files){
    if(file.endsWith('.error.txt')&&!files.includes(file.replace(/\.error\.txt$/,'.json')))errors.push({file,message:await readFile(join(dir,file),'utf8')});
    if(!/^(iphone|pixel)-/.test(file)||!file.endsWith('.json')||file.endsWith('-trace.json'))continue;
    const d=JSON.parse(await readFile(join(dir,file),'utf8'));
    if(!d.settings){
        if (d.event && d.id==='event-'+d.event && d.event!=='dock') {
            const action=d.marks.find(m=>m.label===d.event);
            const impact=d.marks.find(m=>m.label==='world.weaponImpact');
            const peak=d.frames.reduce((a,b)=>a.jsMs>b.jsMs?a:b);
            const stages=Object.entries(peak.stages??{}).map(([name,value])=>({name,ms:value.ms})).sort((a,b)=>b.ms-a.ms);
            firstEvents.push({device:d.name,event:d.event,source:id+'/'+file,actionMs:action?.ms,peakJs:peak.jsMs,peakStages:stages,
                impact:impact?{at:impact.at,ms:impact.ms,gapsOver50:d.gaps.filter(g=>g.events.some(m=>m.label==='world.weaponImpact')).length}:undefined,
                gaps:d.gaps.length,worstGap:d.gaps.length?Math.max(...d.gaps.map(g=>g.interval)):null});
        }
        for(const g of d.gaps??[]){
            // Entries are inclusive. Keep nested stages separate from wall-clock intervals.
            const trace=d.id==='event-dock'?dockTrace.filter(e=>e.at<=g.to&&e.at+e.ms>=g.from):[];
            const work=[...(g.events??[]),...trace.map(e=>({...e,label:e.name}))].filter(e=>e.ms>=2)
                .sort((a,b)=>Math.min(g.to,b.at+b.ms)-Math.max(g.from,b.at)-(Math.min(g.to,a.at+a.ms)-Math.max(g.from,a.at)));
            coldGaps.push({device:d.name,event:d.event,source:id+'/'+file,from:g.from,to:g.to,kind:g.kind,interval:g.interval,
                previousJs:g.previousJs,nextJs:g.nextJs,previousStages:g.previousStages,nextStages:g.nextStages,stages:work.slice(0,8).map(e=>({name:e.label,ms:e.ms,at:e.at,detail:e.detail??e.source})),
                marks:(g.events??[]).filter(e=>e.ms<2).map(e=>e.label)});
        }
        extras.push({id:d.id,name:d.name,source:id+'/'+file,gaps:d.gaps?.length,worst:d.gaps?.reduce((max,g)=>Math.max(max,g.interval),0),
            timing:d.timing,map:d.map,batch:d.batch,pose:d.pose,thermal:d.windows?.map(w=>({start:w.start,timing:w.timing,shots:w.shots})),width:d.width});
        continue;
    }
    const {draws,callbackIntervals,...row}=d;
    const t=d.timing,budget=1000/d.settings.fps;
    const missRate=t.missedTargetSlots/(t.frames+t.missedTargetSlots);
    const pass=withinMargin(t,d.settings.fps);
    const callbackFps=callbackIntervals.length*1000/callbackIntervals.reduce((sum,n)=>sum+n,0);
    const estimate=missRate<.02?'Cadence met. GPU time unmeasured.':d.settings.fps===60&&callbackFps-t.averageFps>1?'The cap skipped available callbacks.':t.jsP95>=.8*budget?'Main-thread work reaches the frame budget.':
        'Misses with short JS. GPU, compositor or scheduling pressure possible.';
    rows.push({...row,callbackFps,missRate,pass,estimate,source:id+'/'+file});
}
const widths=scenes.map(scene=>{
    const candidates=rows.filter(r=>r.name==='iphone'&&r.scene===scene&&!r.bloom);
    const best=fps=>Math.max(0,...candidates.filter(r=>r.settings.fps===fps&&r.pass).map(r=>r.canvas[0]))||null;
    return {scene,at60:best(60),at30:best(30),bloom60:Math.max(0,...rows.filter(r=>r.name==='iphone'&&r.scene===scene&&r.bloom&&r.settings.fps===60&&r.pass).map(r=>r.canvas[0]))||null,tested60:candidates.filter(r=>r.settings.fps===60).length,tested30:candidates.filter(r=>r.settings.fps===30).length};
});
const quality='Largest tested width meeting 98% of cap, at most 2% missed target slots, p95 interval within 2 ms of budget and JS p95 below 80% of budget. The capture counts render submissions. A capped interval does not measure spare GPU milliseconds.';
const correctedReadback=await readFile(join(dir,'desktop-shadow-readback.json'),'utf8').then(JSON.parse,()=>null);
const receiverVisibility=await readFile(join(dir,'desktop-rock-visibility.json'),'utf8').then(JSON.parse,()=>null);
const desktop={correctedReadback,receiverVisibility,source:correctedReadback?id+'/'+correctedReadback.source:null,cause:'System lighting resets the sun to a unit vector near the origin while its shadow target stays at Shardbelt. All terrain lies past the 12,000-unit far plane. Three r179 accepts negative receiver Z on reversed depth, so the clear map produces a false shadow. Normal/log depth rejects the same far receivers.',patch:'shardbelt-field-shadows.patch'};
const historical={iphoneBrigid:{firstMs:210,repeatedMs:43,firstPostKillCallbackWorkMs:201,repeatedCallbackWorkMs:41,
    note:'Both peak work samples were callback 61. The initial interval ended with only 6 ms of callback work. The baseline did not profile the previous frame by stage.',
    sources:['baseline-20261209/first-pass/iphone-breakup.json','baseline-20261209/iphone-breakup.json']},
    pixelConcourse:{gapsMs:[117.8,115.7],maxConcourseDrawMs:[4.5,4.6],adjacentDrawMs:[[1.8,1.8],[1.1,1.8]],maxAnimationCallbackIntervalMs:[66.6,66.6],
    note:'The 20 fps idle budget intentionally spaces draws by 50 ms. The two anomalous submissions followed a delayed browser callback. The old capture did not record other main-thread work or compositor waits.',
    sources:['baseline-20261209/pixel-concourse.json','baseline-20261209/first-pass/pixel-concourse.json']}};
const bloomPairs=[];
for(const on of rows.filter(r=>r.name==='iphone'&&r.bloom)){
    const off=rows.find(r=>r.name===on.name&&r.scene===on.scene&&!r.bloom&&r.settings.fps===on.settings.fps&&r.canvas[0]===on.canvas[0]);
    if(off)bloomPairs.push({scene:on.scene,width:on.canvas[0],fps:on.settings.fps,offFps:off.timing.averageFps,onFps:on.timing.averageFps,
        offP95:off.timing.p95Ms,onP95:on.timing.p95Ms,batchOffMs:off.batch?.medianMs,batchOnMs:on.batch?.medianMs,pass:on.pass});
}
const shadowCost=[];
for(const e of extras.filter(e=>e.id.endsWith('-corrected'))){
    const base=e.id.slice(0,-'corrected'.length);
    const off=extras.find(x=>x.name===e.name&&x.id===base+'off');
    const stock=extras.find(x=>x.name===e.name&&x.id===base+'stock');
    if(!off||!stock)continue;
    shadowCost.push({device:e.name,width:Number(base.split('-')[1]),stockDrawMs:stock.batch.medianMs,offDrawMs:off.batch.medianMs,
        correctedDrawMs:e.batch.medianMs,addedMs:e.batch.medianMs-off.batch.medianMs,offFps:off.timing.averageFps,
        correctedFps:e.timing.averageFps,correctedP95:e.timing.p95Ms,occupied:e.map.populated,total:e.map.total});
}
shadowCost.sort((a,b)=>a.device.localeCompare(b.device)||a.width-b.width);
const veilRechecks=extras.filter(e=>e.id.startsWith('veil-control-')).map(e=>{
    const [, ,size,mode]=e.id.split('-'),width=Number(size),bloom=mode==='bloom';
    const original=rows.find(r=>r.name==='iphone'&&r.scene==='veil'&&r.settings.fps===60&&r.canvas[0]===width&&r.bloom===bloom);
    return {width,bloom,firstFps:original?.timing.averageFps,repeatFps:e.timing.averageFps,batchMs:e.batch.medianMs,repeatPass:withinMargin(e.timing,60),pose:e.pose,source:e.source};
});
if(veilRechecks.length){
    const summary=widths.find(w=>w.scene==='veil');
    for(const [field,bloom] of [['at60',false],['bloom60',true]]){
        const passing=rows.filter(r=>r.name==='iphone'&&r.scene==='veil'&&r.settings.fps===60&&r.bloom===bloom&&r.pass);
        summary[field]=Math.max(0,...passing.filter(r=>!veilRechecks.some(c=>c.width===r.canvas[0]&&c.bloom===bloom&&!c.repeatPass)).map(r=>r.canvas[0]))||null;
    }
}
const thermal=extras.find(e=>e.thermal?.length===12);
function summarizeMinute(windows){
    const frames=windows.reduce((sum,w)=>sum+w.timing.frames,0);
    const measuredMs=windows.reduce((sum,w)=>sum+w.timing.frames*1000/w.timing.averageFps,0);
    return {fps:frames*1000/measuredMs,misses:windows.reduce((sum,w)=>sum+w.timing.missedTargetSlots,0),
        worstMs:Math.max(...windows.map(w=>w.timing.worstMs)),shots:windows.reduce((sum,w)=>sum+w.shots,0)};
}
const thermalDrift=thermal?{width:thermal.width,minutes:[0,4,8].map(i=>summarizeMinute(thermal.thermal.slice(i,i+4)))}:null;
const dockGc=coldGaps.filter(g=>g.event==='dock'&&g.kind==='concourse-submission'&&g.interval>85)
    .map(g=>({interval:g.interval,majorGcMs:g.stages.find(s=>s.name==='MajorGC')?.ms})).filter(g=>g.majorGcMs);
const controls=[];
const controlRun=id.replace(/^capacity-/,'capacity-cold-control-');
for(const device of ['pixel','iphone'])for(const event of ['fighter','missile','brigid']){
    const source=device==='pixel'?controlRun+'/pixel-event-'+event+'.json':id+'/iphone-event-'+event+'-settled.json';
    const data=await readFile(join(root,source),'utf8').then(JSON.parse,()=>null);
    if(data?.hullSettleMs)controls.push({device,event,source,settleMs:data.hullSettleMs,count:data.gaps.length,
        worst:Math.max(0,...data.gaps.map(g=>g.interval)),action:data.marks.filter(m=>[event,'world.weaponImpact','missile damage applied'].includes(m.label))});
}
const followup=files.includes('chrome-event-attribution.json')?JSON.parse(await readFile(join(dir,'chrome-event-attribution.json'),'utf8')):[];
const priorDir=join(dir,'production-deadline'),pacing=[];
for(const file of await readdir(priorDir).catch(()=>[])){
    const before=JSON.parse(await readFile(join(priorDir,file),'utf8'));
    const after=rows.find(r=>r.source===id+'/'+file);
    if(after)pacing.push({scene:after.scene,width:after.canvas[0],bloom:after.bloom,productionFps:before.timing.averageFps,
        stableFps:after.timing.averageFps,before:id+'/production-deadline/'+file,after:after.source});
}
const eventFindings=await readFile(join(dir,'event-findings.json'),'utf8').then(JSON.parse,()=>[]);
const report={schema:1,eventFindings,firstEvents,shadowCost,thermalDrift,veilRechecks,pacing,followup,controls,dockGc,historical,coldGaps,bloomPairs,run:id,generated:new Date().toISOString(),criteria:quality,scope:'Stock scene graph, 8 s warmup, 15 s per configuration, seed 718. Pixel sizing stops at native CSS resolution. No above-CSS integer tier.',rows,widths,extras,errors,desktop,expectedCapacityRows:70,completedCapacityRows:rows.filter(r=>!r.settings.candidateBloom).length,additionalBloomRows:rows.filter(r=>r.settings.candidateBloom).length};
await publish('capacity.json',JSON.stringify(report,null,2));
const esc=x=>String(x??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const table=(heads,body)=>'<table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const source=f=>'<a href="'+esc(f)+'">raw</a>';
function gapEvidence(g){
    const stages=g.stages.map(s=>{
        const scripts=Array.isArray(s.detail)?[...new Set(s.detail.map(v=>v.source?.split('/').at(-1)).filter(Boolean))]:[];
        return s.name+' '+pretty(s.ms)+(scripts.length?' ('+scripts.join(', ')+')':'');
    });
    const frame=Object.entries(g.previousStages??{}).filter(([,v])=>v.ms>=2).sort((a,b)=>b[1].ms-a[1].ms).slice(0,4)
        .map(([name,value])=>name+' '+pretty(value.ms));
    if(frame.length)stages.push('Preceding frame: '+frame.join(', '));
    if(g.marks.length)stages.push(...new Set(g.marks));
    return esc(stages.join(' · ')||'No measured work in gap');
}

const pretty=(n,digits=1)=>n==null?'—':Number(n).toFixed(digits);
const pixelCapacity=rows.filter(r=>r.name==='pixel');
const pixelChart=pixelCapacity.map(r=>'<tr><th scope="row">'+esc(r.scene)+'</th><td><meter min="0" max="60" value="'+r.timing.averageFps+'"></meter></td><td>'+pretty(r.timing.averageFps)+'</td><td>'+pretty(r.timing.p95Ms)+'</td></tr>').join('');
const minuteTable=thermalDrift?'<p>Throughput drift over three minutes, without a device temperature reading. The same seeded three-fighter encounter restarted every 15 seconds. Each minute contains four consecutive windows at '+thermalDrift.width+' pixels.</p>'+table(['Minute','fps','Missed slots','Worst interval (ms)','Shots'],thermalDrift.minutes.map((m,i)=>[i+1,pretty(m.fps),m.misses,pretty(m.worstMs),m.shots])):'';

await publish('capacity.html','<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Voidrunner device capacity</title><style>body{font:15px/1.45 system-ui;color:#162636;background:#fafbfc;margin:2rem}th,td{padding:.35rem .65rem;text-align:left}th{background:#e2ebf0}tr:nth-child(even){background:#edf2f5}table{border-collapse:collapse;font-variant-numeric:tabular-nums}a{color:#07507a}</style><main><h1>Voidrunner device capacity</h1><p>'+report.completedCapacityRows+' of 70 pinned configurations recorded, plus '+report.additionalBloomRows+' candidate-width bloom runs. Seven flight scenes. Eight seconds of warmup and fifteen seconds of capture per configuration.</p><h2>iPhone 11 widths with margin</h2><p>'+esc(quality)+'</p>'+table(['Scene','60 fps width','30 fps width','60 fps width with bloom','Base configurations sampled (60 / 30)'],widths.map(w=>[w.scene,esc(w.at60),esc(w.at30),esc(w.bloom60),w.tested60+' / '+w.tested30]))+
    '<h2>Pixel 8a at native CSS width</h2><table><thead><tr><th>Scene</th><th>Frames per second, 0–60</th><th>fps</th><th>p95 (ms)</th></tr></thead><tbody>'+pixelChart+'</tbody></table><h2>Earlier baseline evidence</h2><p>The first iPhone Brigid kill had a 210 ms interval and a 201 ms callback at the kill. The repeat recorded 43 and 41 ms. The next callback in the first run took only 6 ms. Substage attribution requires a profile. Pixel idle concourse draws normally run 50 ms apart. Around the two exceptional 117.8 and 115.7 ms gaps, adjacent draws each took at most 1.8 ms, and the longest browser callback interval in each trace was 66.6 ms.</p>'+
    '<h2>Physical-device captures</h2>'+table(['Device','Scene','Canvas','Cap','Clock','Bloom','Callback Hz','Submitted fps','p50','p95','p99','Worst (ms)','Missed slots','Missed 60 Hz refreshes¹','JS mean / p95 (ms)','Timing inference','Evidence'],
    rows.map(r=>{const t=r.timing;return [r.name,r.scene,r.canvas.join('×'),r.settings.fps,r.settings.stableDeadline?'Fixed':'Production',r.bloom?'on':'off',pretty(r.callbackFps),t.averageFps,t.medianMs,t.p95Ms,t.p99Ms,t.worstMs,t.missedTargetSlots,t.missed60HzRefreshes,pretty(t.averageJsWorkMs)+' / '+pretty(t.jsP95),esc(r.estimate),source(r.source)];}))+
    (pacing.length?'<h2>iPhone timing gate</h2><p>These configurations had available display callbacks but missed submissions. The repeat kept a fixed deadline with 2 ms of tolerance for integer timestamps. All other matrix columns use the recorded clock for that capture.</p>'+table(['Scene','Width','Bloom','Production clock fps','Fixed deadline fps','Original'],pacing.map(r=>[r.scene,r.width,r.bloom?'on':'off',r.productionFps,r.stableFps,source(r.before)])):'')+
    '<h2>Quarter-resolution bloom on the iPhone</h2>'+table(['Scene','Width','Cap','fps off / on','p95 off / on (ms)','Batch cost off / on (ms)','Margin with bloom'],
    bloomPairs.map(r=>[r.scene,r.width,r.fps,r.offFps+' / '+r.onFps,r.offP95+' / '+r.onP95,pretty(r.batchOffMs)+' / '+pretty(r.batchOnMs),r.pass?'Yes':'No']))+
    (veilRechecks.length?'<h2>Veil width repeat</h2><p>The same station-keeping camera stayed inside the visible volume. Each configuration received a fresh 8 s warmup. A width must pass on both runs for the conservative recommendation.</p>'+table(['Width','Bloom','First fps','Repeat fps','Repeat batch ms/draw','Repeat margin'],veilRechecks.map(r=>[r.width,r.bloom?'on':'off',pretty(r.firstFps),pretty(r.repeatFps),pretty(r.batchMs,2),r.repeatPass?'Yes':'No'])):'')+
    '<p>Batch cost uses six groups of 16 frozen-view draws, with one synchronous readback per group. It includes JS submission, driver and GPU work.</p>'+
    '<p>¹ At a 30 fps cap, every other 60 Hz refresh is intentionally skipped. Missed slots use the requested cadence.</p><h2>Hitches, lighting and thermal captures</h2>'+
    table(['Device','Capture','Intervals over 50 ms','Worst (ms)','fps','Source'],extras.map(e=>[e.name,e.id,esc(e.gaps),pretty(e.worst),pretty(e.timing?.averageFps),source(e.source)]))+
    (dockGc.length?'<p>On the Pixel, the three reproduced long idle gaps overlapped V8 major collections on the renderer main thread. The gap / collection durations were '+dockGc.map(x=>pretty(x.interval)+' / '+pretty(x.majorGcMs)+' ms').join(', ')+'. The original two captures had no native trace. '+source(id+'/pixel-concourse-trace.json')+'</p>':'')+
    '<h2>Cold flight events</h2><p>Each event starts in a fresh document and WebGL context, after normal loading-screen shader preparation. The OS or driver may retain compiled programs. Callback and submission clocks can describe the same gap. The action column measures the synchronous call.</p>'+
    table(['Device','First event','Action (ms)','Missile impact (ms / gaps over 50 ms)','Worst interval over 50 ms','Peak callback (ms)','Stages in that callback (inclusive ms)'],firstEvents.map(e=>[e.device,e.event,pretty(e.actionMs),e.impact?pretty(e.impact.ms)+' / '+e.impact.gapsOver50:'—',pretty(e.worstGap),pretty(e.peakJs),esc(e.peakStages.slice(0,4).map(s=>s.name+' '+pretty(s.ms)).join(', '))]))+
    (eventFindings.length?table(['Event','Attribution','Evidence'],eventFindings.map(e=>[esc(e.event),esc(e.finding),e.sources.map((s,i)=>'<a href="'+esc(id+'/'+s)+'">'+(i+1)+'</a>').join(' ')])):'')+
    (controls.length?'<h2>First events after the hull settled</h2><p>No effect was fired during the settle. The 15 s Brigid control uses the baseline Auto cadence.</p>'+table(['Device','First event','Settle (s)','Intervals over 50 ms','Worst above threshold','Events'],controls.map(c=>[c.device,c.event,c.settleMs/1000,c.count,c.count?pretty(c.worst):'—',source(c.source)])):'')+
    '<details><summary>Every captured interval over 50 ms, including matching stage and browser events</summary>'+
    table(['Device','Event','Clock','Start (ms)','Interval (ms)','Coincident work (inclusive ms)','Raw capture'],
    coldGaps.map(g=>[g.device,g.event,g.kind,pretty(g.from),pretty(g.interval),gapEvidence(g),source(g.source)]))+'</details>'+
    (followup.length?'<details><summary>Pixel cold-event replay with native Chrome tracing</summary><p>Durations are wall-clock overlap on the same timeline. GPU and main-thread intervals can coincide. A GPU command flush can include driver program linking.</p>'+
    table(['Event','Clock','Start (ms)','Gap (ms)','WebGL flush (ms)','Driver link (ms)','Main-thread GPU wait (ms)','Major GC (ms)','rAF work (ms)','Trace'],
    followup.flatMap(e=>e.gaps.map(g=>[e.event,g.kind,pretty(g.from),pretty(g.interval,1),pretty(g.times.WebGL),
    pretty(g.times['GLES2DecoderPassthroughImpl::DoLinkProgram']),pretty(g.times['CommandBufferHelper::Finish']),pretty(g.times.MajorGC),pretty(g.times.FireAnimationFrame),source(e.trace)])))+'</details>':'')+
    (extras.some(e=>e.thermal)?'<h2>Three-minute iPhone dogfight</h2>'+minuteTable+table(['Window','Width','fps','p95 (ms)','JS mean (ms)','Shots'],extras.filter(e=>e.thermal).flatMap(e=>e.thermal.map((w,i)=>[i+1,e.width,w.timing.averageFps,w.timing.p95Ms,pretty(w.timing.averageJsWorkMs),w.shots]))):'')+
    '<h2>Shardbelt shadow diagnosis</h2><p>'+esc(desktop.cause)+' <a href="'+desktop.patch+'">Proposed patch</a>.</p>'+(correctedReadback?'<p>After the patch, '+correctedReadback.nonclearPixelsOnEachPath.toLocaleString('en-US')+' of '+correctedReadback.mapPixels.toLocaleString('en-US')+' shadow texels contained rock on each depth path. The corrected rock crop agreed to within '+Math.max(...correctedReadback.correctedMeanAbsoluteRgbDifference).toFixed(3)+' of one 8-bit level per channel on average. '+source(desktop.source)+'</p>':'')+
    (receiverVisibility?.reverse?.sunFacingExterior?'<p>Direct shader readback kept the light fixed and encoded its visibility on receiving rock. Removing the casters made every exterior rock sample fully lit. '+source(id+'/desktop-rock-visibility.json')+'</p>'+
    table(['Depth path','Camera / control','Rock samples','Fully lit','Partly shadowed','Fully shadowed'],Object.entries(receiverVisibility).flatMap(([path,v])=>[['Tunnel',v],['Sun-facing exterior',v.sunFacingExterior],['Exterior, casters removed',v.castersRemoved]].map(([label,row])=>[path,label,row.visible,row.lit,row.penumbra,row.occluded]))):'')+
    table(['Device','Configuration','fps','p95 (ms)','Batch ms/draw','Occupied shadow texels'],extras.filter(e=>e.map).map(e=>[e.name,e.id,e.timing.averageFps,e.timing.p95Ms,pretty(e.batch?.medianMs),e.map.populated]))+
    (shadowCost.length?table(['Device','Width','Off / corrected fps','Corrected p95 (ms)','Off / corrected batch ms per draw','Corrected minus off (ms)'],shadowCost.map(s=>[s.device,s.width,pretty(s.offFps)+' / '+pretty(s.correctedFps),pretty(s.correctedP95),pretty(s.offDrawMs,2)+' / '+pretty(s.correctedDrawMs,2),pretty(s.addedMs,2)])):'')+
    (errors.length?'<h2>Incomplete samples</h2>'+table(['Capture','Reason'],errors.map(e=>[esc(e.file),esc(e.message)])):'')+'</main></html>');
