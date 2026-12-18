// Re-score existing recordings. This command has no generation client.
import {join} from 'node:path';
import {readFile, rm} from 'node:fs/promises';
import {author,output,atomic,digest,readJson,writeJson,optionalJson,slug,voiceArgs,referenceSpeaker,reportPath,readApprovals} from './common.mjs';
import {reference} from './references.mjs';
import {qaWorker} from './qa.mjs';
import {scriptVocabulary,matchTranscript} from './transcript.mjs';
import {lockProduction,measurements,addAnchor,actorBaseline,similarityOptions,judgeTake,bestTake,reviewReason,takesSettled} from './production-qa.mjs';

const {language='de',held:heldOnly,positionals:selected}=voiceArgs(['held']);
const cast=await readJson(join(author,'casting.json'));
const actors=selected.length?[...new Set(selected)]:Object.keys(cast);
if(actors.some(id=>!cast[id]))throw Error('Unknown voice in recheck selection');
const {lines}=await readJson(join(author,'script.json'));
const vocabulary=scriptVocabulary(lines), rows=[], refs=new Map(), anchors=new Map();
const reviews=new Map(actors.map(actor=>[actor,[]]));
// Listener approvals (tools/voice/approve.mjs) outrank the automatic judgement.
const approvals=(await readApprovals())[language];
const cache=new Map(), unlock=await lockProduction(actors);
let qa;
try {
    for (const line of lines.filter(l=>actors.includes(l.voice??l.speaker) && !l.silent && !l.recordingId?.[language])) {
        const actor=line.voice??line.speaker, speaker=referenceSpeaker(actor,language), key=speaker+'-'+line.register;
        const dir=join(output,'lines',line.speaker,language), stem=join(dir,slug(line.id));
        const state=await optionalJson(stem+'.json');
        if(!state || !state.audioHash && !takesSettled(state.attempts,line))continue;
        if (!refs.has(key)) refs.set(key,await reference(speaker,line.register));
        const ref=refs.get(key), text=line.spoken[language];
        if (state.spoken!==text || line.hash[language]!==state.displayHash || state.reference!==ref.sha256)
            throw Error('Script or reference has changed for '+line.id);
        if (state.audioHash && digest(await readFile(stem+'.mp3'))!==state.audioHash)
            throw Error('Selected audio checksum mismatch for '+line.id);
        if (!Object.hasOwn(state,'beforeRecheck')) state.beforeRecheck=state.audioHash??null;
        const path=n=>join(dir,state.hash+'.take-'+n+'.mp3');
        for (const a of state.attempts) {
            const takeHash=digest(await readFile(path(a.n))), cacheKey=takeHash+'/'+ref.sha256;
            if (a.takeHash && a.takeHash!==takeHash) throw Error('Take checksum changed for '+line.id);
            const measured=a.takeHash===takeHash && a.speechSeconds>0 &&
                (a.speechSeconds>=2 || (Number.isFinite(a.windowMedian) && Number.isFinite(a.paddedSimilarity)));
            if (!measured && !cache.has(cacheKey)) {
                qa??=qaWorker();
                const check=await qa.check({path:path(a.n),references:[ref.path],acousticOnly:true,production:true});
                cache.set(cacheKey,measurements(check,ref.path));
            }
            a.rawEdits??=a.edits;
            if (!measured) Object.assign(a,{takeHash},cache.get(cacheKey));
        }
        const original=state.attempts.find(a=>a.takeHash===state.beforeRecheck);
        if (state.beforeRecheck && !original) throw Error('Original take is missing for '+line.id);
        if (!state.beforeRecheck && !takesSettled(state.attempts,line)) throw Error('Incomplete take set for '+line.id);
        if (original?.speechSeconds<2 && !matchTranscript(text,original.transcript,language,original.similarity,vocabulary).edits.length)
            addAnchor(anchors,actor,original);
        if(!heldOnly || !state.audioHash)rows.push({line,actor,text,state,stem,path,original,ref});
    }
    const audit={language,baselines:{},cues:[]};
    for (const actor of actors) audit.baselines[actor]={median:actorBaseline(anchors,actor),samples:anchors.get(actor)?.size??0};
    for (const {line,actor,text,state,stem,path,original,ref} of rows) {
        const baseline=audit.baselines[actor].median;
        state.attempts=state.attempts.map(a=>judgeTake(a,{text,language,vocabulary,baseline,...similarityOptions(ref,language)}));
        const prior=original && state.attempts.find(a=>a.n===original.n);
        const approval=approvals[line.id];
        const approved=approval?.displayHash===line.hash[language] && state.attempts.find(a=>a.takeHash===approval.takeHash);
        const best=approved || (prior?.passed ? prior : bestTake(state.attempts));
        const reason=best ? null : reviewReason(state.attempts);
        if (best) {
            if (best.takeHash!==state.audioHash) await atomic(stem+'.mp3',await readFile(path(best.n)));
            state.audioHash=best.takeHash;
            state.selectedTake=best.n;
        } else {
            delete state.audioHash;
            delete state.selectedTake;
            reviews.get(actor).push({id:line.id,speaker:actor,language,reason,attempts:state.attempts,
                path:path('*')});
        }
        await writeJson(stem+'.json',state);
        if (!best) await rm(stem+'.mp3',{force:true});
        audit.cues.push({id:line.id,speaker:actor,text,originalTake:prior?.n??null,
            originalTranscriptFlag:!!prior?.edits.length,selectedTake:best?.n??null,reason,attempts:state.attempts});
    }
    for (const [actor,list] of reviews) await writeJson(join(output,'generation-review-'+actor+'-'+language+'.json'),list);
    await writeJson(reportPath(heldOnly?'qa-held':'qa-recheck',language),audit);
    console.log(JSON.stringify({baselines:audit.baselines,previouslyHeld:audit.cues.filter(c=>!c.originalTake).length,
        promoted:audit.cues.filter(c=>!c.originalTake && c.selectedTake).length,stillHeld:audit.cues.filter(c=>!c.selectedTake).length,
        transcriptRegressions:audit.cues.filter(c=>c.originalTranscriptFlag).length}));
} finally {
    try { await qa?.close(); } finally {unlock();}
}
