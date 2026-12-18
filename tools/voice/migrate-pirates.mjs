// Offline. Run after rebuilding the script, before production. Old cue files
// stay intact, so an interrupted migration or a newer delivery can be replayed.
import {join,basename} from 'node:path';
import {readFile,readdir} from 'node:fs/promises';
import {author,output,root,atomic,digest,optionalJson,readJson,readApprovals,writeJson,lockJob} from './common.mjs';
import {actorOf} from './cast-references.mjs';
import {lockProduction,reviewReason,takesSettled} from './production-qa.mjs';

const apply=process.argv.includes('--apply');
const {lines}=await readJson(join(author,'script.json'));
const actors=[...new Set(lines.map(actorOf).filter(v=>v.startsWith('pirate-')))];
const approvalPath=join(author,'approvals.json'), deliveryPath=join(output,'delivery.json');
const release=await lockJob('phase3-runner');
let unlock;
try {
    unlock=await lockProduction(actors);
    const allApprovals=await readApprovals(approvalPath),approvals=allApprovals.de,delivery=await optionalJson(deliveryPath)??{};
    const refs=new Map(),bank=new Map();
    for(const actor of actors)for(const register of ['calm','urgent']){
        const ref=await optionalJson(join(author,'refs',actor+'-de-'+register+'.json'));
        if(ref)refs.set(ref.sha256,{actor,register});
    }
    const key=(actor,displayHash,spoken)=>JSON.stringify([actor,displayHash,spoken]);
    for(const group of ['stock-pirate-novice','stock-pirate-veteran','stock-pirate-ace','stock-false-distress']){
        const dir=join(output,'lines',group,'de');
        for(const file of await readdir(dir).catch(e=>{if(e.code!=='ENOENT')throw e;return [];})){
            if(!file.endsWith('.json'))continue;
            const id=basename(file,'.json'),state=await readJson(join(dir,file));
            const ref=refs.get(state.reference);
            if(!ref)throw Error('Unknown pirate reference for '+id);
            const k=key(ref.actor,state.displayHash,state.spoken);
            if(!bank.has(k))bank.set(k,[]);
            bank.get(k).push({id,dir,state,...ref});
        }
    }
    const counts={}, assigned=[],reviews=new Map(actors.map(v=>[v,[]])),accepted=new Set(),attempts=new Set();
    const priority=c=>c.state.audioHash ? approvals[c.id]?.takeHash===c.state.audioHash ? 3 : 2 : 1;
    for(const line of lines){
        const actor=actorOf(line);
        if(!actors.includes(actor) || line.silent || line.recordingId?.de)continue;
        const row=counts[actor]??={recorded:0,held:0,toRecord:0,rivalRecorded:0,rivalHeld:0,rivalToRecord:0};
        const rival=line.source.key.startsWith('MEMORY_LINES.');
        const dir=join(output,'lines',line.speaker,'de'),stem=join(dir,line.id);
        const existing=await optionalJson(stem+'.json');
        const matches=bank.get(key(actor,line.hash.de,line.spoken.de))??[];
        const source=matches.filter(c=>c.register===line.register).sort((a,b)=>priority(b)-priority(a))[0];
        if(!source && matches.length)throw Error('Resolve register of matching take for '+line.id);
        if(existing && (existing.displayHash!==line.hash.de || existing.spoken!==line.spoken.de ||
            refs.get(existing.reference)?.actor!==actor))throw Error('Conflicting destination '+line.id);
        const copy=source && source.id!==line.id && (!existing || !existing.audioHash && source.state.audioHash);
        const state=copy?source.state:existing;
        if(!state?.audioHash && line.reuseOnly && !state?.attempts?.length)continue;
        const status=state?.audioHash?'recorded':state && takesSettled(state.attempts,line)?'held':'toRecord';
        row[status]++;
        if(rival)row['rival'+status[0].toUpperCase()+status.slice(1)]++;
        if(status==='held')reviews.get(actor).push({id:line.id,speaker:actor,language:'de',reason:reviewReason(state.attempts),
            attempts:state.attempts,path:join(dir,state.hash+'.take-*.mp3')});
        if(!source)continue;
        if(copy || source.state.hash===state?.hash){
            const approval=approvals[source.id];
            const selectedApproval=approval?.takeHash===state.audioHash && approval?.displayHash===line.hash.de;
            if(source.id!==line.id)assigned.push({from:source.id,to:line.id,selected:state.audioHash??null,approval:!!selectedApproval,attempts:state.attempts.length});
            for(const a of state.attempts){
                const name=state.hash+'.take-'+a.n+'.mp3',bytes=await readFile(join(copy?source.dir:dir,name));
                if(digest(bytes)!==a.takeHash)throw Error('Attempt checksum mismatch '+name);
                attempts.add(a.takeHash);
                if(copy && apply)await atomic(join(dir,name),bytes);
            }
            if(state.audioHash){
                const bytes=await readFile(copy?join(source.dir,source.id+'.mp3'):stem+'.mp3');
                if(digest(bytes)!==state.audioHash)throw Error('Selected checksum mismatch '+line.id);
                accepted.add(state.audioHash);
                if(copy && apply)await atomic(stem+'.mp3',bytes);
                const meter=delivery[source.id];
                if(meter?.input===state.audioHash){
                    if(!meter.file.startsWith('assets/audio/voice/de/'+actor+'/') || digest(await readFile(join(root,meter.file)))!==meter.sha256)
                        throw Error('Delivery checksum mismatch '+source.id);
                    delivery[line.id]=meter;
                }
                if(selectedApproval)approvals[line.id]=approval;
            }
            if(copy && apply)await writeJson(stem+'.json',state);
        }
    }
    const held=[...reviews.values()].flat().map(r=>r.id);
    const report={counts,mappedCueIds:assigned.length,mappedApprovals:assigned.filter(a=>a.approval).length,
        selectedAudioHashes:accepted.size,attemptHashes:attempts.size,held,assignments:assigned};
    if(apply){
        for(const [actor,rows] of reviews)await writeJson(join(output,'generation-review-'+actor+'-de.json'),rows);
        await writeJson(approvalPath,allApprovals);
        await writeJson(deliveryPath,delivery);
        await writeJson(join(output,'pirate-migration.json'),report);
    }
    console.table(counts);
    console.log(JSON.stringify({...report,counts:undefined,held:held.length,assignments:undefined}));
}finally{unlock?.();release();}
