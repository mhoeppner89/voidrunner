import {join} from 'node:path';
import {readFile, mkdir, rm} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {atomic, author, digest, optionalJson, output, readJson, run, slug, writeJson} from './common.mjs';
import {createClient, model} from './client.mjs';
import {qaWorker} from './qa.mjs';
import {scriptVocabulary} from './transcript.mjs';
import {actorBaseline, addAnchor, bestTake, judgeTake, lockProduction, measurements, reviewReason, savedAnchors} from './production-qa.mjs';
import {reference} from './references.mjs';

const {values} = parseArgs({options:{speaker:{type:'string'}, language:{type:'string'}, threshold:{type:'string', default:'0.80'}}});
const threshold = Number(values.threshold);
if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) throw Error('threshold must be between 0 and 1');
const languages = values.language ? [values.language] : ['en','de'];
if (languages.some(l => !['de','en'].includes(l))) throw Error('Select en or de');
const script = await readJson(join(author, 'script.json'));
const vocabulary = scriptVocabulary(script.lines);
const lines = script.lines.filter(l => !values.speaker || l.speaker === values.speaker || l.voice === values.speaker);
lines.sort((a,b)=>Number(/nodes\.welcome|return-mining|applytutorialtransition.*0$/.test(b.id))-Number(/nodes\.welcome|return-mining|applytutorialtransition.*0$/.test(a.id)));
if (!lines.length) throw Error('No matching script entries');
const refs = new Map(), review = [];
const unlock = await lockProduction(lines.map(l=>l.voice??l.speaker));
let client, qa;
try {
    const checkAudio=job=>{
        qa??=qaWorker();
        return qa.check(job);
    };
    const anchors=await savedAnchors(lines,languages,vocabulary,checkAudio);
    for (const line of lines) for (const language of languages) {
        if(line.recordingId?.[language])continue;
        const folder = join(output, 'lines', slug(line.speaker), language);
        await mkdir(folder, {recursive:true});
        const stem = join(folder, slug(line.id)), statePath = stem + '.json';
        const text = line.spoken?.[language] ?? line.text[language], info = {id:line.id, speaker:line.speaker, language};
        if (!text || line.silent) {
            await rm(stem + '.mp3', {force:true});
            if(!line.silent) review.push({...info, reason:'missing text'});
            continue;
        }
        const actor = (line.voice ?? line.speaker) + (language === 'de' ? '-de' : '');
        const key = actor + '-' + line.register;
        if (!refs.has(key)) {
            try { refs.set(key, await reference(actor, line.register)); }
            catch (e) { if (e.code !== 'ENOENT') throw e; refs.set(key, null); }
        }
        const ref = refs.get(key);
        if (!ref) {
            await rm(stem + '.mp3', {force:true});
            review.push({...info, reason:'missing ' + line.register + ' reference'});
            continue;
        }
        const hash = digest(JSON.stringify([line.hash[language], text, ref.sha256, ref.text, line.register, model, threshold]));
        let state = await optionalJson(statePath);
        if (state?.hash !== hash) {
            await rm(stem + '.mp3', {force:true});
            state = {hash,displayHash:line.hash[language],spoken:text,reference:ref.sha256,attempts:[]};
        }
        const attemptStem = join(folder,hash);
        const panel=(line.voice??line.speaker)+'/'+language;
        const options={text,language,vocabulary,baseline:actorBaseline(anchors,panel),threshold};
        for (const a of state.attempts) {
            if (a.speechSeconds==null) {
                const path=attemptStem+'.take-'+a.n+'.mp3';
                const check=await checkAudio({path,references:[ref.path],acousticOnly:true,production:true});
                Object.assign(a,{takeHash:digest(await readFile(path))},measurements(check,ref.path));
            }
            a.rawEdits??=a.edits;
        }
        state.attempts=state.attempts.map(a=>judgeTake(a,options));
        let good=state.attempts.find(a=>a.passed && a.takeHash===state.audioHash) ?? bestTake(state.attempts);
        for (let n=state.attempts.length+1; !good && n<=3; n++) {
            const path = attemptStem + '.take-' + n + '.mp3';
            // A completed download survives an interrupted QA pass.
            let bytes = await readFile(path).catch(e => { if (e.code !== 'ENOENT') throw e; });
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
                } else bytes = await client.speech(text, ref);
                await atomic(path, bytes);
            }
            const check = await checkAudio({path, text, language, references:[ref.path],production:true});
            const attempt = judgeTake({n,takeHash:digest(bytes),transcript:check.transcript,rawEdits:check.edits,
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
            review.push({...info, reason:reviewReason(state.attempts), attempts:state.attempts, path:attemptStem+'.take-*.mp3'});
        }
        await writeJson(statePath,state);
    }
} catch(error) {
    if(!/request cap reached/i.test(error.message))throw error;
    console.log(error.message+'; saved all completed takes.');
} finally {
    await writeJson(join(output, 'generation-review-' + (values.speaker ? slug(values.speaker) : 'all') + '-' + languages.join('-') + '.json'), review);
    try {client?.close(); if (qa) await qa.close();} finally {unlock();}
}
console.log(review.length + ' line/language entries require review.');
