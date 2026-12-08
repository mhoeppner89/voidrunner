import {basename, join} from 'node:path';
import {mkdir, readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {atomic, author, digest, integer, lockJob, optionalJson, output, readJson, run, slug, writeJson} from './common.mjs';
import {createClient} from './client.mjs';
import {qaWorker} from './qa.mjs';

const {values, positionals:[speaker, choice]} = parseArgs({allowPositionals:true, options:{transcript:{type:'string'}}});
const actor = (await readJson(join(author,'casting.json')))[slug(speaker)];
if(!actor)throw Error('Unknown speaker '+speaker);
const take=choice===undefined?actor.pick:/^[0-9]+$/.test(choice)?'take-'+integer(choice,'take',1,100)+'.mp3':choice;
if(!/^(urgent-)?take-[1-9]\d*\.mp3$/.test(take))throw Error('Invalid casting pick');
const lines = (await readJson(join(author,'script.json'))).lines.filter(l => (l.voice??l.speaker) === speaker);
if(actor.language==='de'){
    const {lockGermanCast,withVoiceServices}=await import('./cast-references.mjs');
    await withVoiceServices(services=>lockGermanCast(speaker,actor,lines,services,{take,transcript:values.transcript}));
    process.exit(0);
}
const base = join(output, 'auditions', speaker, take);
const meta = await readJson(base + '.json');
if (meta.sha256 && meta.sha256 !== digest(await readFile(base))) throw Error('Damaged chosen take');
const locked=await optionalJson(join(author,'refs',speaker+'-calm.json'));
if(locked?.take===take && !values.transcript && locked.sha256===digest(await readFile(join(author,'refs',speaker+'-calm.mp3')))){
    const urgent=await optionalJson(join(author,'refs',speaker+'-urgent.json'));
    if(!actor.urgent || urgent?.sha256===digest(await readFile(join(author,'refs',speaker+'-urgent.mp3')).catch(()=>Buffer.alloc(0)))){
        console.log('Already locked',speaker,take);process.exit(0);
    }
}
const chosen = {path:base, text:values.transcript?.trim() || meta.text};
const parent = join(output, 'reference-builds');
await mkdir(parent, {recursive:true});
const stage = join(parent, speaker + '-' + digest(JSON.stringify([chosen.text,meta.sha256,actor.referenceLines])).slice(0,12));
const duration = async path => Number((await run('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0',path])).stdout.trim());
const baseDuration = await duration(base);
const wordCount = text => text.trim().split(/\s+/).length;
const spokenWords = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const target = Math.max(4, (15 - baseDuration) * wordCount(chosen.text) / baseDuration / 2);
const eligible = [...new Set(lines.filter(l => !l.flags.length && l.register === 'calm').map(l => l.text.en))]
    .filter(text => spokenWords(text) !== spokenWords(chosen.text) && wordCount(text) >= 3)
    .sort((a,b) => Math.abs(wordCount(a)-target) - Math.abs(wordCount(b)-target));
const extra = actor.referenceLines ?? eligible.slice(0,2);
if (extra.length !== 2 || new Set([chosen.text,...extra]).size !== 3) throw Error('Provide two distinct referenceLines in casting.json');
const needsUrgent = actor.urgent || lines.some(l => l.register === 'urgent');
const urgentText = actor.urgent || lines.find(l => l.register === 'urgent' && !l.flags.length)?.text.en;
if (needsUrgent && !urgentText) throw Error('Add an urgent audition line to casting.json');

const release = await lockJob('reference-' + speaker);
const client = await createClient();
const qa = qaWorker();
const results = [];
async function candidate(label, text, ref, direction = '') {
    const path = join(stage, label + '.mp3');
    const recipe = digest(JSON.stringify([text,ref.text,meta.sha256,direction]));
    const prior = await optionalJson(path+'.json');
    if(prior?.recipe!==recipe || prior.sha256!==digest(await readFile(path).catch(()=>Buffer.alloc(0)))){
        const bytes=await client.speech(direction+text,ref);
        await atomic(path,bytes);
        await writeJson(path+'.json',{recipe,sha256:digest(bytes)});
    }
    return {path, text};
}
async function inspect(clip, ref) {
    const score = await qa.check({...clip, language:'en', references:[ref.path]});
    const result = {...clip, transcript:score.transcript, edits:score.edits, similarity:score.scores[ref.path]};
    results.push(result);
    await writeJson(join(stage,'qa.json'), results);
    return result;
}
async function publish(register, ref) {
    const bytes = await readFile(ref.path);
    const stem = join(author,'refs',speaker + '-' + register);
    await atomic(stem + '.mp3', bytes);
    await writeJson(stem + '.json', {speaker, register, language:'en', take, text:ref.text,
        duration:await duration(ref.path), sha256:digest(bytes),
        ...(register==='urgent'?{chosenCandidate:basename(ref.path),similarityToCalm:ref.similarity}:{})});
}
try {
    const parts = [chosen];
    for (const [i,text] of extra.entries()) {
        let good;
        for (let attempt=1; attempt<=3 && !good; attempt++) {
            const clip = await candidate('extra-' + i + '-' + attempt, text, chosen);
            const result = await inspect(clip, chosen);
            // Whisper spells the nautical homophone as “birth” and expands km.
            const sameSound = result.edits.every(e => [['berth','birth'], ['km','kilometers']].some(
                ([from,to]) => e.expected.join(' ') === from && e.heard.join(' ') === to));
            if (sameSound && result.similarity >= 0.80) good = clip;
        }
        if (!good) throw Error('Calm reference extension needs review: ' + stage);
        parts.push(good);
    }
    const calm = {path:join(stage,'calm.mp3'), text:parts.map(p => p.text).join(' ')};
    await run('ffmpeg', ['-y','-v','error',...parts.flatMap(p => ['-i',p.path]),'-filter_complex',
        '[0:a][1:a][2:a]concat=n=3:v=0:a=1[a]','-map','[a]','-ac','1','-ar','44100','-b:a','128k',calm.path]);
    const seconds = await duration(calm.path);
    if (seconds < 12 || seconds > 18) throw Error(
        'Combined calm reference is ' + seconds.toFixed(1) + ' s. Adjust referenceLines to reach 12–18 s. Preview: ' + calm.path);
    let urgent;
    if (needsUrgent) {
        const auditions = await readJson(join(output, 'auditions', speaker, 'index.json'));
        const clips = auditions.filter(a => a.register === 'urgent').map(a => ({
            path:join(output, 'auditions', speaker, a.file), text:a.text
        }));
        const scores = [];
        for (const clip of clips) scores.push(await inspect(clip, calm));
        urgent = scores.filter(r => !r.edits.length).sort((a,b) => b.similarity - a.similarity)[0];
        if (!urgent) throw Error('Urgent reference needs review: ' + stage);
    }
    await publish('calm', calm);
    if (urgent) await publish('urgent', urgent);
    console.log('Locked', speaker, 'from', take, '·', (await duration(calm.path)).toFixed(1), 'seconds calm');
} finally { try { client.close(); await qa.close(); } finally {release();} }
