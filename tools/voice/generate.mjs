import {basename,join} from 'node:path';
import {readFile, mkdir, rm} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {atomic, author, digest, optionalJson, output, readJson, readApprovals, referenceSpeaker, run, slug, writeJson} from './common.mjs';
import {createClient, model} from './client.mjs';
import {qaWorker} from './qa.mjs';
import {scriptVocabulary} from './transcript.mjs';
import {actorBaseline, addAnchor, bestTake, canRetakeHeld, judgeTake, lockProduction, measurements, reviewReason, savedAnchors, similarityOptions, takesSettled} from './production-qa.mjs';
import {actorOf,productionOrder,selectedAudition} from './cast-references.mjs';
import {piratePriority} from './production-order.mjs';
import {reference} from './references.mjs';

const {values} = parseArgs({options:{
    phase3:{type:'boolean'},'cached-only':{type:'boolean'},'retake-held':{type:'boolean'},natural:{type:'boolean'},
    speaker:{type:'string',multiple:true},cue:{type:'string',multiple:true},language:{type:'string'},threshold:{type:'string',default:'0.80'},
}});
const retake=values['retake-held'],natural=values.natural;
if(natural && !retake)throw Error('Use --natural only with --retake-held');
if(retake && (!values.cue || !values.language || values['cached-only'] || values.threshold!=='0.80'))
    throw Error('Use --retake-held with --language and individual --cue IDs at the standard threshold');
const threshold = Number(values.threshold);
if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) throw Error('threshold must be between 0 and 1');
const languages = values.language ? [values.language] : ['en','de'];
if (languages.some(l => !['de','en'].includes(l))) throw Error('Select en or de');
const script = await readJson(join(author, 'script.json'));
const vocabulary = scriptVocabulary(script.lines);
const cast=await readJson(join(author,'casting.json'));
const phase3=new Set(productionOrder(cast)),cachedOnly=values['cached-only'];
const approvals=await readApprovals();
// A nightly English batch shares one QA worker. Finish each requested actor
// in order, while keeping combat barks ahead of place names within that actor.
const speakers=values.speaker,requestedOrder=new Map(speakers?.map((id,i)=>[id,i]));
const order=line=>requestedOrder.get(actorOf(line))??requestedOrder.get(line.speaker)??0;
// A scene can share actors with much larger pools. Record only the requested
// cues, in the director's order, without consuming quota for the other pools.
const cues = values.cue && new Map(values.cue.map((id,i)=>[id,i]));
const lines = script.lines.filter(l => languages.some(lang=>l.provider?.[lang]!=='sound') && (!cues || cues.has(l.id)) && (!values.phase3 || phase3.has(actorOf(l)) && cast[actorOf(l)]?.pick) &&
    (!speakers || requestedOrder.has(l.speaker) || requestedOrder.has(l.voice)));
if(cues && lines.length!==cues.size)throw Error('Unknown cue or cue outside selected cast');
const castOrder=new Map([...phase3].map((actor,index)=>[actor,index]));
const openingCue=line=>Number(/nodes\.welcome|return-mining|applytutorialtransition.*0$/.test(line.id));
lines.sort((a,b)=>cues ? cues.get(a.id)-cues.get(b.id) : order(a)-order(b) || piratePriority(a)-piratePriority(b)
    || (castOrder.get(actorOf(a))??0)-(castOrder.get(actorOf(b))??0)
    || openingCue(b)-openingCue(a));
if (!lines.length) throw Error('No matching script entries');
const refs = new Map(), review = [];
// Recordings made while building German references can already cover complete
// script lines. Only audition or alternate readings outside the production
// reference itself enter QA, with the same take allowance as fresh speech.
const readBanks=new Map();
async function localReadings(line,ref){
    const speaker=actorOf(line),key=speaker+'-de-'+line.register;
    if(!readBanks.has(key)){
        const bank=new Map(),add=(text,path,origin)=>{
            if(!bank.has(text))bank.set(text,[]);
            bank.get(text).push({path,origin});
        };
        const actor=cast[speaker],pick=await selectedAudition(speaker,actor);
        const dir=join(output,'reference-builds',key+'-'+ref.inputHash.slice(0,12));
        const jobs=await readJson(join(dir,'takes.json'));
        const inReference=job=>ref.parts[job.i]?.take===job.n;
        const usedHashes=new Set();
        for(const job of jobs)if(inReference(job))usedHashes.add(digest(await readFile(job.path)));
        for(const job of jobs)if(!inReference(job)){
            const sha=digest(await readFile(job.path));if(usedHashes.has(sha))continue;
            add(job.text,job.path,'German reference alternate '+(job.i+1)+'/'+job.n);usedHashes.add(sha);
        }
        const base=await reference(speaker,line.register);
        if(base.register===pick.register){
            if(!usedHashes.has(pick.sha256))add(pick.scriptText,pick.path,'selected audition '+pick.take);
        }else if(base.inputHash && !base.parts){
            // A composite copied from the German slot has its excerpt bank
            // above, but no separate register audition folder for that hash.
            const folder=join(output,'reference-builds',speaker+'-'+line.register+'-'+base.inputHash.slice(0,12));
            for(const job of (await readJson(join(folder,'takes.json'))).sort((a,b)=>b.similarity-a.similarity)){
                if(basename(job.path)===base.chosenCandidate || usedHashes.has(job.sha256))continue;
                add(job.text,job.path,'register audition alternate '+basename(job.path));usedHashes.add(job.sha256);
            }
        }
        readBanks.set(key,bank);
    }
    return readBanks.get(key).get(line.spoken.de)??[];
}
const unlock = await lockProduction(lines.map(l=>l.voice??l.speaker));
let client, qa;
try {
    const checkAudio=job=>{
        qa??=qaWorker();
        return qa.check(job);
    };
    const actors=new Set(lines.map(actorOf));
    const panelLines=cues ? script.lines.filter(l=>actors.has(actorOf(l))) : lines;
    const anchors=await savedAnchors(panelLines,languages,vocabulary,checkAudio);
    for (const line of lines) recording: for (const language of languages) {
        if(line.provider?.[language]==='sound' || line.reuseOnly || line.recordingId?.[language])continue;
        const folder = join(output, 'lines', slug(line.speaker), language);
        await mkdir(folder, {recursive:true});
        const stem = join(folder, slug(line.id)), statePath = stem + '.json';
        const text = line.spoken?.[language] ?? line.text[language], info = {id:line.id, speaker:line.speaker, language};
        if (!text || line.silent) {
            if(retake)continue;
            await rm(stem + '.mp3', {force:true});
            if(!line.silent) review.push({...info, reason:'missing text'});
            continue;
        }
        const actor = referenceSpeaker(actorOf(line),language);
        const key = actor + '-' + line.register;
        if (!refs.has(key)) {
            try { refs.set(key, await reference(actor, line.register)); }
            catch (e) { if (e.code !== 'ENOENT') throw e; refs.set(key, null); }
        }
        const ref = refs.get(key);
        if (!ref) {
            if(cachedOnly || retake)continue;
            await rm(stem + '.mp3', {force:true});
            review.push({...info, reason:'missing ' + line.register + ' reference'});
            continue;
        }
        const hash = digest(JSON.stringify([line.hash[language], text, ref.sha256, ref.text, line.register, model, threshold]));
        let state = await optionalJson(statePath);
        const approval=approvals[language][line.id];
        if(retake && !canRetakeHeld(state,line,hash,approval,natural))continue;
        if (state?.hash !== hash) {
            if(state){await rm(stem + '.mp3', {force:true});await rm(statePath,{force:true});}
            state = {hash,displayHash:line.hash[language],spoken:text,reference:ref.sha256,attempts:[]};
        }
        // A selected take (including a listener approval) has already finished production.
        if(state.audioHash && state.selectedTake && digest(await readFile(stem+'.mp3'))===state.audioHash)continue;
        const local=cachedOnly && cast[actorOf(line)]?.language==='de' && language==='de' ? await localReadings(line,ref) : [];
        if(cachedOnly && (!local.length || state.attempts.length>=local.length && !state.attempts.some(a=>a.passed)))continue;
        const attemptStem = join(folder,hash);
        const panel=(line.voice??line.speaker)+'/'+language;
        const options={text,language,vocabulary,baseline:actorBaseline(anchors,panel),
            ...similarityOptions(ref,language,threshold)};
        for (const a of state.attempts) {
            if (a.speechSeconds==null) {
                const path=attemptStem+'.take-'+a.n+'.mp3';
                const check=await checkAudio({path,references:[ref.path],acousticOnly:true,production:true});
                Object.assign(a,{takeHash:digest(await readFile(path))},measurements(check,ref.path));
            }
            a.rawEdits??=a.edits;
        }
        state.attempts=state.attempts.map(a=>judgeTake(a,options));
        let good=(approval?.displayHash===line.hash[language] && state.attempts.find(a=>a.takeHash===approval.takeHash)) || state.attempts.find(a=>a.passed && a.takeHash===state.audioHash) || bestTake(state.attempts);
        const nextTake=state.attempts.length+1;
        for (let n=nextTake; !good && (retake ? n===nextTake : !takesSettled(state.attempts,line)); n++) {
            const path = attemptStem + '.take-' + n + '.mp3';
            // A completed download survives an interrupted QA pass.
            let bytes = await readFile(path).catch(e => { if (e.code !== 'ENOENT') throw e; });
            let origin;
            if(!bytes && cachedOnly){
                const next=local[n-1];
                if(!next)break;
                origin=next.origin;
                bytes=await readFile(next.path);
                await atomic(path,bytes);
            }
            // The identical cough gives away the forgery. Only a staged edit
            // can supply it. A fresh, uncut performance would lose the clue.
            if(!bytes && line.speaker==='intercept-echo'){
                review.push({...info,reason:'Splice the same clearance and cough before both berth numbers',path});
                continue recording;
            }
            if (!bytes) {
                client ??= await createClient();
                if(n===3 && line.flags.includes('long-tutorial')) {
                    const sentences=Array.from(new Intl.Segmenter(language,{granularity:'sentence'}).segment(text),s=>s.segment.trim());
                    const files=[];
                    for(const [i,sentence] of sentences.entries()){
                        const part=attemptStem+'.s'+i+'.mp3';
                        try { await readFile(part); } catch(e) { if(e.code!=='ENOENT')throw e;await atomic(part,await client.speech(sentence,ref)); }
                        files.push(part);
                    }
                    const filter=files.map((_,i)=>'['+i+':a]aresample=24000'+(i<files.length-1?',apad=pad_dur=0.25':'')+'[s'+i+']').join(';')+';'+files.map((_,i)=>'[s'+i+']').join('')+'concat=n='+files.length+':v=0:a=1[a]';
                    const {stdout}=await run('ffmpeg',['-v','error',...files.flatMap(f=>['-i',f]),'-filter_complex',filter,'-map','[a]','-f','mp3','pipe:1'],{encoding:'buffer',maxBuffer:8000000});
                    bytes=stdout;
                } else {
                    // Direct the performance only. QA uses the unchanged spoken script.
                    let direction='';
                    if(natural)direction=line.register==='urgent'?'[urgent, steady voice] ':'[conversational, unhurried] ';
                    else if(retake)direction='['+line.register+', clear diction, distinct words] ';
                    bytes = await client.speech(direction+text, ref);
                }
                await atomic(path, bytes);
            }
            const check = await checkAudio({path, text, language, references:[ref.path],production:true});
            if(retake)origin=natural?'Natural alternative':'Directed alternative';
            const attempt = judgeTake({n,...(origin?{origin}:{}),takeHash:digest(bytes),transcript:check.transcript,rawEdits:check.edits,
                ...measurements(check,ref.path)},options);
            state.attempts.push(attempt);
            await writeJson(statePath,state);
            if (attempt.passed) good = attempt;
        }
        if (good) {
            const bytes = await readFile(attemptStem + '.take-' + good.n + '.mp3');
            if (digest(bytes)!==good.takeHash) throw Error('Take checksum mismatch: '+line.id);
            const current=await readFile(stem+'.mp3').catch(e=>{if(e.code!=='ENOENT')throw e;});
            if (!current || digest(current)!==good.takeHash) await atomic(stem+'.mp3',bytes);
            state.audioHash=good.takeHash;
            state.selectedTake=good.n;
            if (!Object.hasOwn(state,'beforeRecheck')) addAnchor(anchors,panel,good);
        } else {
            delete state.audioHash;
            delete state.selectedTake;
            await rm(stem+'.mp3',{force:true});
            if(cachedOnly && !takesSettled(state.attempts,line))continue;
            review.push({...info, reason:reviewReason(state.attempts), attempts:state.attempts, path:attemptStem+'.take-*.mp3'});
        }
        await writeJson(statePath,state);
    }
} catch(error) {
    if(!/request cap reached/i.test(error.message))throw error;
    console.log(error.message+'; saved all completed takes.');
} finally {
    if(!cachedOnly && cues){
        for(const [actor,rows] of Map.groupBy(lines,actorOf))for(const lang of languages){
            if(rows.every(l=>l.provider?.[lang]==='sound'))continue;
            const path=join(output,'generation-review-'+slug(actor)+'-'+lang+'.json');
            const held=new Map((await optionalJson(path)??[]).map(r=>[r.id,r]));
            for(const line of rows){
                const item=review.find(r=>r.id===line.id && r.language===lang);
                if(item)held.set(line.id,item);
                else if(held.has(line.id) && (await optionalJson(join(output,'lines',line.speaker,lang,line.id+'.json')))?.audioHash)held.delete(line.id);
            }
            await writeJson(path,[...held.values()]);
        }
    }else if(!cachedOnly)await writeJson(join(output, 'generation-review-' + (speakers?.length===1 ? slug(speakers[0]) : 'all') + '-' + languages.join('-') + '.json'), review);
    try {client?.close(); if (qa) await qa.close();} finally {unlock();}
}
console.log(review.length + ' line/language entries require review.');
