// Record a listener's approval of held takes and publish them.
// Usage: node tools/voice/approve.mjs [--language de|en] --all            (every cue on the review lists, suggested take)
//        node tools/voice/approve.mjs <cue-id>[=take] … (named cues, optional take number)
// Approvals live in authoring/voice/approvals.json (language → cue id → take hash), so a later
// re-check keeps the approved recording instead of holding the cue again.
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {lockProduction} from './production-qa.mjs';
import {lockJob,author,output,atomic,digest,readJson,writeJson,optionalJson,slug,voiceArgs,referenceSpeaker,readApprovals} from './common.mjs';
import {packageVoices} from './package.mjs';

const {language='de',all,positionals:args}=voiceArgs(['all']);
const actors=Object.keys(await readJson(join(author,'casting.json')));
if (!all && !args.length) throw Error('Name cue ids or pass --all');
const release=await lockJob('approve');
let unlock;
try{
    unlock=await lockProduction(actors);
    const approvalsPath=join(author,'approvals.json');
    const approvals=await readApprovals(approvalsPath);
    const reviews=new Map();
    for (const actor of actors) reviews.set(actor,await optionalJson(join(output,`generation-review-${actor}-${language}.json`))??[]);
    const held=[...reviews.values()].flat();
    const wanted=all
        ? held.map(item=>[item.id,null])
        : args.map(arg=>{const [id,take]=arg.split('=');return [id,take?Number(take):null];});
    const {lines}=await readJson(join(author,'script.json'));
    const byId=new Map(lines.map(line=>[line.id,line]));
    const today=new Date().toISOString().slice(0,10);
    for (const [id,take] of wanted) {
        const item=held.find(entry=>entry.id===id);
        const line=byId.get(id);
        if (!item || !line) throw Error('Not on a review list: '+id);
        const n=take ?? Number(/Take (\d+)/.exec(item.reason)?.[1]);
        if (!Number.isInteger(n)) throw Error('No suggested take for '+id+'; pass '+id+'=<take>');
        const dir=join(output,'lines',line.speaker,language), stem=join(dir,slug(id));
        const state=await readJson(stem+'.json');
        const ref=await readJson(join(author,'refs',referenceSpeaker(line.voice??line.speaker,language)+'-'+line.register+'.json'));
        if(state.reference!==ref.sha256)throw Error('Voice reference changed since recording: '+id);
        if (state.spoken!==line.spoken[language] || state.displayHash!==line.hash[language])
            throw Error('Script changed since recording: '+id);
        const audio=await readFile(join(dir,state.hash+'.take-'+n+'.mp3'));
        const takeHash=digest(audio);
        const attempt=state.attempts.find(a=>a.n===n);
        if (!attempt || (attempt.takeHash && attempt.takeHash!==takeHash)) throw Error('Take mismatch for '+id);
        approvals[language][id]={language,take:n,takeHash,displayHash:line.hash[language],approved:today};
        approvals[language]=Object.fromEntries(Object.entries(approvals[language]).sort(([a],[b])=>a.localeCompare(b,'en')));
        await writeJson(approvalsPath,approvals);
        await atomic(stem+'.mp3',audio);
        Object.assign(state,{audioHash:takeHash,selectedTake:n,listenerApproved:true});
        await writeJson(stem+'.json',state);
        for (const [actor,list] of reviews) reviews.set(actor,list.filter(entry=>entry.id!==id));
        console.log('approved',id,'take',n);
    }
    for (const [actor,list] of reviews) await writeJson(join(output,`generation-review-${actor}-${language}.json`),list);
    await packageVoices({language});
}finally{unlock?.();release();}
