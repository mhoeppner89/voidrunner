import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {digest, lockJob, optionalJson, output, referenceSpeaker} from './common.mjs';
import {reference} from './references.mjs';
import {matchTranscript} from './transcript.mjs';

export function measurements(check, ref) {
    return {similarity:check.scores[ref],speechSeconds:check.speechSeconds,...check.short?.[ref]};
}

export function median(values) {
    if (!values.length) return null;
    const sorted=values.toSorted((a,b)=>a-b), mid=Math.floor(sorted.length/2);
    return sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}

// A German audition cloned into English scores lower against the original.
// Keep this floor out of the take hash and apply it on offline rechecks too.
export function similarityOptions(ref,language,threshold=0.8) {
    return (ref.language??'en')===language ? {threshold} : {threshold:Math.min(threshold,0.65),crossLanguage:true};
}

export function judgeTake(attempt, {text,language,vocabulary,baseline,threshold=0.8,crossLanguage=false}) {
    const {speechSeconds,similarity}=attempt;
    if (!(speechSeconds>0) || !Number.isFinite(similarity)) throw Error('Missing voiced audio or similarity');
    const {edits,minor,matches}=matchTranscript(text,attempt.transcript,language,similarity,vocabulary);
    const short=speechSeconds<2;
    const shortBaseline=short ? baseline ?? attempt.windowMedian : null;
    if (short && (!Number.isFinite(shortBaseline) || !Number.isFinite(attempt.paddedSimilarity)))
        throw Error('Short take is missing its reference measurement');
    // A cross-language clone sits lower against its reference on every cue,
    // so the short-cue window baseline cannot ask more than the full-line floor.
    const shortMinimum=short ? Number((shortBaseline-0.10).toFixed(6)) : null;
    const minimum=short ? (crossLanguage ? Math.min(shortMinimum,threshold) : shortMinimum) : threshold;
    const passed=edits.length===0 && similarity>=minimum;
    return {...attempt,edits,minor,matches,minimum,shortBaseline,passed,
        baselineSource:short ? baseline==null?'reference windows':'accepted short cues' : null};
}

export function bestTake(attempts) {
    return attempts.filter(a=>a.passed).sort((a,b)=>a.minor.length-b.minor.length ||
        b.similarity-a.similarity || (b.paddedSimilarity??0)-(a.paddedSimilarity??0) || a.n-b.n)[0];
}

// A word Whisper hears wrongly on two takes usually is how the speech engine
// says it, so a third take rarely helps. Hold the line for the listener instead.
// Long tutorial lines keep their third, sentence-by-sentence take.
export function repeatedMishearing(attempts) {
    if (attempts.length!==2 || attempts.some(a=>a.passed || !a.edits?.length)) return false;
    const key=e=>e.expected.join(' ')+'→'+(e.expected.length?'':e.heard.join(' '));
    const first=new Set(attempts[0].edits.map(key));
    return attempts[1].edits.some(e=>first.has(key(e)));
}

// The daily quota is precious (owner): an ordinary line gets one retake, then
// waits for the listener. Long tutorial lines keep their sentence-by-sentence third take.
export function takesSettled(attempts, line) {
    return attempts.length>=(line?.flags?.includes('long-tutorial') ? 3 : 2);
}

// Normal production still stops at two. A listener can request a natural
// reading after the first two takes or after a diction-focused alternative.
// Each extra performance can only be recorded once.
export function canRetakeHeld(state,line,hash,approval,natural=false) {
    if (!state || approval || state.hash!==hash || state.audioHash || state.listenerApproved ||
        !takesSettled(state.attempts,line) || state.attempts.some(a=>a.passed!==false)) return false;
    return state.attempts.length===2 || (natural && state.attempts.length===3 &&
        state.attempts[2].origin==='Directed alternative');
}

export function reviewReason(attempts) {
    // Point the listener at the closest take and the words to check.
    const [a]=[...attempts].sort((a,b)=>a.edits.length-b.edits.length ||
        Number(b.similarity>=b.minimum)-Number(a.similarity>=a.minimum) || b.similarity-a.similarity);
    const parts=[];
    for (const edit of a.edits) {
        const want=edit.expected.join(' '),heard=edit.heard.join(' ');
        parts.push(!heard?'Whisper missed “'+want+'”':!want?'Whisper added “'+heard+'”':
            'Whisper heard “'+heard+'” for “'+want+'”');
    }
    if (a.similarity<a.minimum)
        parts.push('compare the timbre to the reference (raw '+a.similarity.toFixed(4)+', minimum '+a.minimum.toFixed(5)+')');
    return 'Take '+a.n+' — '+parts.join('. ');
}

export function addAnchor(anchors,key,attempt) {
    if (attempt?.speechSeconds<2) {
        if (!anchors.has(key)) anchors.set(key,new Map());
        // Repeated dialogue IDs can point to the same recording.
        anchors.get(key).set(attempt.takeHash,attempt.similarity);
    }
}
export function actorBaseline(anchors,key) {
    return median([...(anchors.get(key)?.values()??[])]);
}

// Freeze the comparison panel for a run. A previously held take cannot lower
// its own baseline. Retain the original panel on repeat runs of the offline audit.
export async function savedAnchors(lines,languages,vocabulary,checkAudio) {
    const anchors=new Map();
    for (const line of lines.filter(l=>!l.silent)) for (const language of languages) {
        const dir=join(output,'lines',line.speaker,language);
        const state=await optionalJson(join(dir,line.id+'.json'));
        if (!state?.audioHash || line.hash[language]!==state.displayHash) continue;
        const hash=Object.hasOwn(state,'beforeRecheck') ? state.beforeRecheck : state.audioHash;
        if (!hash) continue;
        const actor=line.voice??line.speaker, panel=actor+'/'+language;
        let take=state.attempts.find(a=>a.takeHash===hash);
        if (!take) {
            // Older accepted states store only the final checksum. Identify the
            // original take and measure speech before scoring the first new cue.
            const ref=await reference(referenceSpeaker(actor,language),line.register).catch(error=>{
                if (error.code!=='ENOENT') throw error;
            });
            if (!ref || state.reference!==ref.sha256) continue;
            for (const a of state.attempts) {
                const path=join(dir,state.hash+'.take-'+a.n+'.mp3');
                if (digest(await readFile(path))!==hash) continue;
                const result=await checkAudio({path,references:[ref.path],acousticOnly:true,production:true});
                take={...a,takeHash:hash,...measurements(result,ref.path)};
                break;
            }
        }
        if (take?.speechSeconds<2 &&
            !matchTranscript(state.spoken,take.transcript,language,take.similarity,vocabulary).edits.length)
            addAnchor(anchors,panel,take);
    }
    return anchors;
}

export async function lockProduction(actors) {
    const locks=[];
    const release=()=>{ for (const unlock of locks) unlock(); };
    try {
        for (const actor of [...new Set(actors)].sort()) locks.push(await lockJob('production-'+actor));
        return release;
    } catch (error) {
        release();
        throw error;
    }
}
