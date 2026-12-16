// BASE=/path/to/baseline node --expose-gc --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/simulation-cost-pair.mjs
// ROOT selects the candidate. SCENES, STEPS and SEED are shared by both builds.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

if (!process.env.BASE) throw Error('Set BASE to the baseline checkout');
const repeat=Number(process.env.REPEATS??4);
if (!Number.isSafeInteger(repeat) || repeat<1) throw Error('REPEATS must be a positive integer');
const script=fileURLToPath(new URL('./simulation-cost.mjs',import.meta.url));
const scenes=(process.env.SCENES??'carrier,career,carrier-events,career-raid').split(',');
const roots={base:resolve(process.env.BASE),next:resolve(process.env.ROOT??'.')};
for(let trial=1;trial<=repeat;trial++)for(const scene of scenes){
    const children=[];
    try{
        for(const build of trial%2?['base','next']:['next','base']){
            const env={...process.env,ROOT:roots[build],HIRES:build==='base'?process.env.BASE_HIRES??'0':process.env.HIRES??'0',SCENES:scene,PAIRED_STEPS:'1'};
            if(scene==='fleet')env.FLEET_SIZE=build==='base'?process.env.BASE_FLEET_SIZE??'12':process.env.FLEET_SIZE??'20';
            if(env.ATTRIBUTION)env.ATTRIBUTION=resolve(env.ATTRIBUTION,String(trial),build);
            const proc=spawn(process.execPath,[...process.execArgv,script],{
                env,
                stdio:['pipe','pipe','inherit'],
            });
            const finished=once(proc,'exit');
            const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
            const child={build,proc,finished,lines,done:false};
            children.push(child);
            if((await lines.next()).value!=='ready')throw Error(build+' failed to warm up '+scene);
        }
        while(children.some(c=>!c.done))for(const child of children){
            if(child.done)continue;
            child.proc.stdin.write('1');
            const line=await child.lines.next();
            if(line.value==='ready')continue;
            if(line.done)throw Error(child.build+' exited without a result for '+scene);
            const result=JSON.parse(line.value);
            const [code]=await child.finished;
            if(code!==0)throw Error(child.build+' failed in '+scene);
            console.log(JSON.stringify({...result,trial,build:child.build}));
            child.done=true;
        }
    }finally{
        for(const {proc} of children)if(proc.exitCode===null && proc.signalCode===null)proc.kill();
    }
}
