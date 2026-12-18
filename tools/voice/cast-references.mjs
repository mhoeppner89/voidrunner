// German auditions already provide a recording and transcript in the production language.
import {join, basename} from 'node:path';
import {readFile} from 'node:fs/promises';
import {atomic,author,digest,lockJob,optionalJson,output,pooled,readJson,run,writeJson} from './common.mjs';
import {reference} from './references.mjs';

export const actorOf = line => line.voice ?? line.speaker;
export const eligibleFor = (line,language) => !line.reuseOnly && !line.silent && line.spoken?.[language] && !line.recordingId?.[language];
export const eligible = line => eligibleFor(line,'de');
export function productionOrder(cast) {
    const first=['ash-moth','sera','pirate-novice-a','pirate-novice-b','pirate-veteran-a','pirate-veteran-b',
        'concord-a','concord-b','alliance-a','alliance-b','civil-a','civil-b','civil-c','civil-d',
        'wing-a','wing-b','pirate-ace-a','pirate-ace-b','announcer-a','announcer-b'];
    return [...first,...Object.keys(cast).filter(v=>!first.includes(v)&&!['rin','mara','paul'].includes(v)).sort()];
}
export function englishProductionOrder(cast) {
    const story=['rin','mara','paul','tamsin-orl','vey-corne','relay-clerk','ada-vek','aron-vek',
        'concord-flagship','courier-captain','mother-ione','ash-moth','sera','ira-venn','juno-reed'];
    const rest=productionOrder(cast).filter(v=>cast[v] && !story.includes(v));
    return [...story.filter(v=>cast[v]),...rest.filter(v=>!cast[v].groups),...rest.filter(v=>cast[v].groups)];
}
const duration=async path=>Number((await run('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',path])).stdout.trim());
async function publish(stem,clip,metadata){
    const bytes=await readFile(clip.path);
    await atomic(stem+'.mp3',bytes);
    await writeJson(stem+'.json',{...metadata,text:clip.text,sha256:digest(bytes),duration:await duration(clip.path)});
}
async function current(stem,hash){
    const prior=await optionalJson(stem+'.json');
    if(prior?.inputHash!==hash)return false;
    const bytes=await readFile(stem+'.mp3').catch(e=>{if(e.code!=='ENOENT')throw e;});
    return bytes && digest(bytes)===prior.sha256;
}
// A script recast can rename every excerpt. Production must keep cloning from
// the locked audition, or all accepted takes would acquire a new input hash.
async function lockedPick(stem,pick) {
    const meta=await optionalJson(stem+'.json');
    return meta?.take===pick.take && meta.sha256===digest(await readFile(stem+'.mp3'));
}
export async function selectedAudition(speaker,actor,take=actor.pick,transcript){
    if(!/^(urgent-)?take-[1-9]\d*\.mp3$/.test(take))throw Error('Invalid casting pick for '+speaker);
    const dir=join(output,'auditions',speaker),path=join(dir,take);
    const meta=await readJson(path+'.json'),sha256=digest(await readFile(path));
    if(meta.sha256!==sha256)throw Error('Audition checksum mismatch for '+speaker);
    const entry=(await readJson(join(dir,'index.json'))).find(a=>a.file===take);
    if(!entry || entry.text!==meta.text || entry.register!==meta.register)throw Error('Audition metadata mismatch for '+speaker);
    return {path,take,sha256,register:entry.register,text:transcript?.trim()||entry.transcript||entry.text,scriptText:entry.text};
}
function excerpts(lines,register,actor){
    const own=lines.filter(l=>eligible(l)&&l.register===register);
    const priority=l=>{
        // Use an ordinary station greeting or patrol hail among the clone samples.
        if(/\.lines\.0$/.test(l.id)&&l.context==='station' || /patrol_(?:stop|search)_lines\.(?:hail|firm)/.test(l.id))return 0;
        if(l.id===actor.auditionCue)return 1;
        if(l.id.includes('.tactical_lines.') || l.id.includes('memory_lines.backup.'))return 2;
        return 3;
    };
    own.sort((a,b)=>priority(a)-priority(b)||Math.abs(a.spoken.de.split(/\s+/).length-10)-Math.abs(b.spoken.de.split(/\s+/).length-10));
    const unique=new Map();
    for(const l of own)if(!unique.has(l.spoken.de))unique.set(l.spoken.de,{text:l.spoken.de,cue:l.id});
    return [...unique.values()].slice(0,3);
}
async function clone(path,text,anchor,direction,services){
    let bytes=await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
    if(!bytes){bytes=await services.speech(direction+text,anchor);await atomic(path,bytes);}
    return {path,text,sha256:digest(bytes)};
}
export async function lockGermanCast(speaker,actor,lines,services,{take,transcript,keepLocked=false}={}){
    const release=await lockJob('reference-'+speaker);
    try{
        const pick=await selectedAudition(speaker,actor,take,transcript);
        const registers=new Set([pick.register,...lines.filter(eligible).map(l=>l.register)]);
        for(const register of registers){
            const stem=join(author,'refs',speaker+'-'+register);
            if(keepLocked && await lockedPick(stem,pick))continue;
            const texts=(actor.referenceLines??excerpts(lines,register,actor).map(l=>l.text)).slice(0,2);
            const inputHash=digest(JSON.stringify([pick.sha256,pick.text,register,texts]));
            if(await current(stem,inputHash))continue;
            let source=pick,similarityToPick=1;
            if(register!==pick.register){
                const folder=join(output,'reference-builds',speaker+'-'+register+'-'+inputHash.slice(0,12));
                const jobs=texts.flatMap((text,i)=>[1,2].map(n=>({text,path:join(folder,i+'-'+n+'.mp3')})));
                await pooled(jobs,async j=>Object.assign(j,await clone(j.path,j.text,pick,'['+register+'] ',services)));
                for(const j of jobs){
                    const check=await services.check({...j,language:'de',references:[pick.path]});
                    j.similarity=check.scores[pick.path];j.transcript=check.transcript;
                }
                await writeJson(join(folder,'takes.json'),jobs);
                source=jobs.filter(j=>j.transcript.trim()).sort((a,b)=>b.similarity-a.similarity)[0];
                if(!source)throw Error('No intelligible reference candidate for '+speaker+' '+register);
                similarityToPick=source.similarity;source={...source,text:source.transcript};
            }
            await publish(stem,source,{speaker,register,language:'de',take:pick.take,inputHash,similarityToPick,chosenCandidate:basename(source.path)});
        }
    }finally{release();}
}
export async function germanRegisters(speaker,actor,lines,services,{keepLocked=false}={}){
    const pick=await selectedAudition(speaker,actor);
    for(const register of new Set(lines.filter(eligible).map(l=>l.register))){
        const release=await lockJob('de-reference-'+speaker+'-'+register);
        try{
            const stem=join(author,'refs',speaker+'-de-'+register);
            if(keepLocked && await lockedPick(stem,pick))continue;
            const ref=await reference(speaker,register);
            const samples=excerpts(lines,register,actor);
            // A one-line role has only one independent excerpt. Where possible
            // split its sentences to avoid repeating the same recording.
            if(samples.length===1 && samples[0].text.split(/(?<=[.!?])\s+/).length>1){
                const [sample]=samples;
                samples.splice(0,1,...sample.text.split(/(?<=[.!?])\s+/).slice(0,3).map(text=>({text})));
            }
            // A three-word range call cannot calibrate the two-second QA windows
            // by itself. Read other lines by this performer in the target register.
            if(samples.length===1 && samples[0].text.split(/\s+/).length<8){
                const other=register==='urgent'?'calm':'urgent';
                for(const excerpt of excerpts(lines,other,actor).slice(0,2))samples.push({text:excerpt.text,direction:'['+register+'] '});
            }
            const inputHash=digest(JSON.stringify([ref.sha256,ref.text,pick.sha256,samples]));
            if(await current(stem,inputHash))continue;
            const folder=join(output,'reference-builds',speaker+'-de-'+register+'-'+inputHash.slice(0,12));
            const jobs=samples.flatMap(({text,cue,direction},i)=>[1,2].map(n=>({text,cue,direction,i,n,path:join(folder,i+'-'+n+'.mp3')})));
            await pooled(jobs,async j=>{
                if(j.n===1 && pick.register===register && pick.scriptText===j.text){
                    await atomic(j.path,await readFile(pick.path));
                }else await clone(j.path,j.text,ref,j.direction??'',services);
            });
            for(const job of jobs){
                const result=await services.check({...job,language:'de',references:[pick.path,ref.path]});
                Object.assign(job,{similarity:result.scores[pick.path],similarityToRegister:result.scores[ref.path],transcript:result.transcript});
            }
            const parts=samples.map((_,i)=>jobs.filter(j=>j.i===i && j.transcript.trim()).sort((a,b)=>b.similarity-a.similarity)[0]);
            if(parts.some(p=>!p))throw Error('Empty German reference excerpt for '+speaker);
            await writeJson(join(folder,'takes.json'),jobs);
            const path=join(folder,'joined.mp3');
            await run('ffmpeg',['-y','-v','error',...parts.flatMap(j=>['-i',j.path]),'-filter_complex',
                parts.map((_,i)=>'['+i+':a]').join('')+'concat=n='+parts.length+':v=0:a=1[a]','-map','[a]','-ac','1','-ar','44100','-b:a','128k',path]);
            const text=parts.map(p=>p.transcript).join(' ');
            const score=await services.check({path,acousticOnly:true,references:[pick.path,ref.path]});
            await publish(stem,{path,text},{speaker,register,language:'de',inputHash,take:pick.take,similarity:score.scores[ref.path],
                similarityToPick:score.scores[pick.path],parts:parts.map(j=>({cue:j.cue,take:j.n,similarity:j.similarity,transcript:j.transcript}))});
            console.log('German reference',speaker,register,score.scores[pick.path]);
        }finally{release();}
    }
}
export async function withVoiceServices(job){
    const {createClient}=await import('./client.mjs'),{qaWorker}=await import('./qa.mjs');
    let client,qa;
    const services={speech:async(...args)=>(await (client??=createClient())).speech(...args),check:args=>(qa??=qaWorker()).check(args)};
    try{return await job(services);}finally{try{if(client)(await client).close();}finally{await qa?.close();}}
}
