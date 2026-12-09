// Merge Chrome's native trace with the page's timeline using the shared User Timing mark.
// node tools/playtest/probes/device-event-trace.mjs <traced run> <report run>
import { readFile,readdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const [run,report]=process.argv.slice(2);
if(![run,report].every(s=>s&&/^[\w-]+$/.test(s)))throw Error('Two run directory names required.');
const root='output/playtest/devices',dir=join(root,run);
const captures=[];
for(const file of await readdir(dir)){
    if(!/^pixel-.*-trace\.json$/.test(file))continue;
    const event=file.slice(6,-11).replace('concourse','dock');
    const page='pixel-event-'+event+'.json';
    const data=JSON.parse(await readFile(join(dir,page),'utf8'));
    const { traceEvents }=JSON.parse(await readFile(join(dir,file),'utf8'));
    const zero=traceEvents.find(e=>e.name==='voidrunner-event-window-'+event);
    if(!zero)throw Error('Missing clock anchor for '+event);
    const signals=[];
    for(const entry of traceEvents){
        if(!entry.dur)continue;
        const main=entry.pid===zero.pid&&entry.tid===zero.tid;
        let label;
        if(main && ['MajorGC','MinorGC','CommandBufferHelper::Finish','GLES2Implementation::GetProgramiv','FireAnimationFrame','FunctionCall','UpdateLayoutTree','Layout'].includes(entry.name))label=entry.name;
        if(['WebGL','GLES2DecoderPassthroughImpl::DoLinkProgram'].includes(entry.name))label=entry.name;
        if(label)signals.push({label,from:(entry.ts-zero.ts)/1000,to:(entry.ts+entry.dur-zero.ts)/1000});
    }
    const gaps=data.gaps.map(g=>{
        const times={};
        for(const e of signals){
            const lo=Math.max(g.from,e.from),hi=Math.min(g.to,e.to);
            if(hi>lo)(times[e.label]??=[]).push([lo,hi]);
        }
        // Coalescing intervals avoids double-counting nested tasks with the same label.
        for(const [label,pairs] of Object.entries(times)){
            pairs.sort((a,b)=>a[0]-b[0]);let end=-Infinity,ms=0;
            for(const [a,b] of pairs){ms+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);}
            times[label]=Math.round(ms*10)/10;
        }
        const stages=(g.events??[]).filter(e=>e.ms>=4&&!['longtask','long-animation-frame'].includes(e.label))
            .map(e=>({label:e.label,at:e.at,ms:e.ms}));
        return {kind:g.kind,from:g.from,to:g.to,interval:g.interval,times,stages,
            previousFrame:g.previousStages,nextFrame:g.nextStages};
    });
    captures.push({event,source:run+'/'+page,trace:run+'/'+file,gaps,
        action:data.marks.filter(m=>[event,'game.destroyShip','world.spawnShipWreck','game.fireMountedMissiles','missile damage applied','world.weaponImpact'].includes(m.label))});
}
await writeFile(join(root,report,'chrome-event-attribution.json'),JSON.stringify(captures,null,2));
