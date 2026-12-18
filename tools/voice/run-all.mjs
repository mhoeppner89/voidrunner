// Run once per UTC day. Downloaded clips and every completed QA decision survive restarts.
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {author,output,root,lockJob,readJson,optionalJson,writeJson,reportPath} from './common.mjs';
import {takesSettled} from './production-qa.mjs';
import {Ledger} from './client.mjs';
import {actorOf,eligible,eligibleFor,englishProductionOrder,germanRegisters,lockGermanCast,productionOrder,withVoiceServices} from './cast-references.mjs';

// Record only text that has reached main: every later rewrite of a recorded
// line costs a new take. The checkout may carry the generated voice manifests.
const git=(...args)=>spawnSync('git',args,{cwd:root,encoding:'utf8'});
const fetched=git('fetch','-q','origin','main');
const sourceDiff=git('diff','--name-only','origin/main','--','src',':(exclude)src/game/voiceManifest.js',':(exclude)src/game/voiceManifest-en.js');
const onMain=fetched.status===0 && sourceDiff.status===0 && !sourceDiff.stdout.trim();
if(onMain)await child('extract-script');
else console.log('Cannot confirm script source matches origin/main. Recording nothing new.\n'+(fetched.stderr||sourceDiff.stdout||sourceDiff.stderr||'').trim());
const cast=await readJson(join(author,'casting.json')), {lines}=await readJson(join(author,'script.json'));
const groups=Map.groupBy(lines,l=>actorOf(l));
// A newly cast voice waits for its audition pick and its script lines.
const voices=productionOrder(cast).filter(v=>cast[v].pick && groups.get(v)?.some(eligible));
// The leads keep their own English-derived references; production only adds new lines.
const leads=['rin','mara','paul'].filter(v=>cast[v]?.pick && groups.get(v)?.some(eligible));
const english=englishProductionOrder(cast).filter(v=>cast[v].pick && groups.get(v)?.some(l=>eligibleFor(l,'en')));
if(!voices.length && !leads.length && !english.length){
    console.log('No voices with a selected audition and production lines.');
    process.exit(0);
}
// An existing production checkout may first see the new script during the
// scheduled run. Migrate its local takes before either generation or packaging.
if(!await optionalJson(join(output,'pirate-migration.json')))await child('migrate-pirates',['--apply']);
const release=await lockJob('phase3-runner');
process.env.VOICE_BATCH??='phase3';
const day=new Date().toISOString().slice(0,10);
process.env.VOICE_RUN_DAY=day;
const ledger=new Ledger();
const startUsed=ledger.used(day);
const batchUsed=()=>ledger.db.prepare('SELECT count(*) AS n FROM requests WHERE batch=?').get(ledger.batch).n;
const full=()=>!onMain || new Date().toISOString().slice(0,10)!==day || ledger.used(day)>=ledger.cap ||
    (Number.isFinite(ledger.batchCap) && batchUsed()>=ledger.batchCap);
async function child(name,args=[]){
    const p=spawn(process.execPath,[join(root,'tools/voice',name+'.mjs'),...args],{stdio:'inherit'});
    await new Promise((ok,fail)=>{p.once('error',fail);p.once('exit',(code,signal)=>code===0?ok():fail(Error(name+' exited '+(signal??code))));});
}
async function progress(language,actors){
    const delivery=await optionalJson(reportPath('delivery',language))??{}, counts={};
    for(const speaker of actors){
        const references={},cues=groups.get(speaker).filter(l=>eligibleFor(l,language) || l.reuseOnly && delivery[l.id] && !l.recordingId?.[language]);
        for(const register of new Set(cues.map(l=>l.register))){
            const base=await optionalJson(join(author,'refs',speaker+'-'+register+'.json'));
            const de=await optionalJson(join(author,'refs',speaker+'-de-'+register+'.json'));
            references[register]={anchorToPick:base?.similarityToPick??null,germanToAnchor:de?.similarity??null,germanToPick:de?.similarityToPick??null};
        }
        let done=0,held=0,attempts=0;
        for(const l of cues){
            const state=await optionalJson(join(output,'lines',l.speaker,language,l.id+'.json'));
            if(delivery[l.id])done++;
            else if(state && takesSettled(state.attempts,l))held++;
            attempts+=state?.attempts?.length??0;
        }
        counts[speaker]={done,held,pending:cues.length-done-held,attempts,references};
    }
    await writeJson(reportPath('progress',language),{day,dailyCap:ledger.cap,requestsUsedToday:ledger.used(day),
        phaseRequests:batchUsed(),voices:counts});
}
try{
    try{
        await withVoiceServices(async services=>{
            for(const step of [lockGermanCast,germanRegisters]){
                for(const v of voices){if(full())return; await step(v,cast[v],groups.get(v),services,{keepLocked:v.startsWith('pirate-')});}
            }
        });
    }catch(error){if(!/request cap reached/i.test(error.message))throw error;console.log(error.message);}
    if(onMain && voices.length)await child('generate',['--phase3','--cached-only','--language','de']);
    if(!full() && voices.length)await child('generate',['--phase3','--language','de']);
    for(const lead of leads)if(!full())await child('generate',['--speaker',lead,'--language','de']);
    if(!full() && english.length)await child('generate',['--language','en',...english.flatMap(id=>['--speaker',id])]);
}finally{
    try{
        const german=[...leads,...voices];
        if(german.length)await child('recheck',['--language','de','--held',...german]);
        if(english.length)await child('recheck',['--language','en','--held',...english]);
        await child('package',leads.length?[]:['--phase3']);
        await progress('de',german);
        await progress('en',english);
        console.log('UTC requests',ledger.used(day),'of',ledger.cap,'including',ledger.used(day)-startUsed,'this run');
    }finally{ledger.close();release();}
}
