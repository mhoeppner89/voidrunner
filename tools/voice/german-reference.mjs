// Three independent readings keep the new language anchored to the chosen actor.
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {author,output,readJson,optionalJson,atomic,writeJson,digest,lockJob,pooled,run} from './common.mjs';
import {createClient} from './client.mjs';
import {reference} from './references.mjs';
import {qaWorker} from './qa.mjs';

const selections = {
    'rin-calm':['adventuredialogues.vesper-arrival.nodes.smooth.text','adventuredialogues.rin.nodes.trade.noprologue.text','adventuredialogues.reactor-ready.nodes.bar.text'],
    'rin-urgent':['adventuredialogues.loot-surrender-killed.nodes.reproach.text','game.damageship.playstoryline.0','game.tactical_lines.flank.1'],
    'mara-calm':['adventuredialogues.debrief.nodes.call.text','adventuredialogues.delivery.nodes.box.text','data.mara-vek.lines.0'],
    'paul-calm':['adventuredialogues.paul-rescue.nodes.route.text','tutorialruntime.hidingconversation.hidedebt','tutorialruntime.hidingconversation.hidememory'],
    'paul-urgent':['campaignwing.powerdownessentialcompanion.showpilotline.0','game.tactical_lines.flank.1','tutorialruntime.applytutorialtransition.showpilotline.2'],
};
const lines = (await readJson(join(author,'script.json'))).lines;
const cast=await readJson(join(author,'casting.json'));
const requested=process.argv[2];
if(requested&&!cast[requested])throw Error('Unknown casting entry '+requested);
const {germanRegisters,actorOf,withVoiceServices}=await import('./cast-references.mjs');
await withVoiceServices(async services=>{
    for(const [speaker,actor] of Object.entries(cast))if(actor.language==='de'&&(!requested||requested===speaker))
        await germanRegisters(speaker,actor,lines.filter(l=>actorOf(l)===speaker),services);
});
for (const [key,ids] of Object.entries(selections)) {
    const [speaker,register]=key.split('-');
    if (process.argv[2] && process.argv[2]!==speaker) continue;
    const unlock=await lockJob('de-reference-'+key);
    let qa,client;
    try {
        const ref=await reference(speaker,register);
        const cues=ids.map(id=>lines.find(l=>l.id===speaker+'.'+id));
        const texts=cues.map(l=>l.spoken?.de ?? l.text.de);
        const hash=digest(JSON.stringify([ref.sha256,texts]));
        const stem=join(author,'refs',speaker+'-de-'+register);
        if ((await optionalJson(stem+'.json'))?.inputHash===hash && await reference(speaker+'-de',register)) continue;
        const folder=join(output,'reference-builds',key+'-de-'+hash.slice(0,12));
        const jobs=texts.flatMap((text,i)=>[1,2].map(n=>({i,n,text,path:join(folder,i+'-'+n+'.mp3')})));
        client=await createClient();
        await pooled(jobs,async job=>{
            try {await readFile(job.path);return;} catch (err) {if(err.code!=='ENOENT')throw err;}
            await atomic(job.path,await client.speech(job.text,ref));
        });
        qa=qaWorker();
        for (const job of jobs) {
            const result=await qa.check({...job,language:'de',references:[ref.path]});
            job.similarity=result.scores[ref.path];job.transcript=result.transcript;job.edits=result.edits;
        }
        await writeJson(join(folder,'takes.json'),jobs);
        const parts=texts.map((_,i)=>jobs.filter(j=>j.i===i).sort((a,b)=>b.similarity-a.similarity)[0]);
        const path=join(folder,'joined.mp3');
        await run('ffmpeg',['-y','-v','error',...parts.flatMap(j=>['-i',j.path]),'-filter_complex',
            '[0:a][1:a][2:a]concat=n=3:v=0:a=1[a]','-map','[a]','-ac','1','-ar','44100','-b:a','128k',path]);
        const text=texts.join(' ');
        const score=await qa.check({path,text,language:'de',references:[ref.path]});
        const bytes=await readFile(path);
        await atomic(stem+'.mp3',bytes);
        await writeJson(stem+'.json',{speaker,register,language:'de',text,inputHash:hash,sha256:digest(bytes),
            duration:Number((await run('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',path])).stdout),
            similarity:score.scores[ref.path],parts:parts.map(j=>({cue:cues[j.i].id,take:j.n,similarity:j.similarity,transcript:j.transcript}))});
    } finally {client?.close(); if(qa)await qa.close();unlock();}
}
