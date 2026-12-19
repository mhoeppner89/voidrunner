// Align full utterances. A spelling match must account for every word on both sides.
import aliases from '../../authoring/voice/transcript-aliases.json' with {type:'json'};
import {spokenText} from './editorial.mjs';

function tokens(text, language) {
    const numeric=language==='de' ? /\b\d{1,3}(?:\.\d{3})+\b|\b\d+\b/g : /\b\d{1,3}(?:,\d{3})+\b|\b\d+\b/g;
    // The TTS editor also strips stage directions. A recognizer that actually
    // heard one must report the extra words, so share only number expansion.
    const normalized=text.normalize('NFKC').toLowerCase().replace(/(\d)(km\b)/g,'$1 $2')
        .replace(numeric, digits=>spokenText(digits,language)).replace(/\bkm\b/g,language==='de'?'kilometer':'kilometres').replaceAll('ß','ss')
        .replace(/(?<=\p{L})['’](?=\p{L})/gu,'');
    return normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
}

function capitalized(text) {
    return text?.match(/(?<![\p{L}\p{N}])\p{Lu}[\p{L}\p{N}]*/gu) ?? [];
}

export function scriptVocabulary(lines) {
    const names = new Set(), nouns = new Set(), de = new Set(), en = new Set();
    for (const {text} of lines) {
        const english = new Set(capitalized(text.en));
        // Mid-sentence capitals identify German nouns without treating imperatives as nouns.
        for (const match of (text.de??'').matchAll(/(?<=[\p{L}\p{N}]\s)(\p{Lu}[\p{L}\p{N}]*)/gu)) nouns.add(match[1].toLowerCase());
        for (const word of capitalized(text.de)) if (english.has(word)) names.add(word.toLowerCase());
        for (const [lang, words] of [['de', de], ['en', en]]) {
            for (const word of text[lang]?.toLowerCase().match(/\p{L}+/gu) ?? []) words.add(word);
        }
    }
    // Shared sentence-openers and labels are not names.
    for (const word of ['bring','oh','en','au','sorry','i','ii','iii']) names.delete(word);
    return {names, nouns, de, en};
}

function editDistance(a,b) {
    let row = Array.from({length:b.length+1}, (_,i)=>i);
    for (let i=0; i<a.length; i++) {
        const next = [i+1];
        for (let j=0; j<b.length; j++)
            next.push(Math.min(row[j+1]+1, next[j]+1, row[j]+Number(a[i]!==b[j])));
        row = next;
    }
    return row[b.length];
}

// Only spelling differences with close pronunciations qualify for ordinary words.
// Vowels, verb endings, and prefixes carry meaning even in very long compounds.
function sound(word, language) {
    let key = word.replace(/([^aeiouäöü])\1+/g,'$1');
    if (language==='de') key = key.replace(/ph/g,'f').replace(/th/g,'t').replace(/ck/g,'k')
        .replace(/tz/g,'z').replace(/([aäeioöuü])h(?=[^aeiouäöü]|$)/g,'$1');
    return key;
}

// Cologne phonetics (German). Keep vowels during duplicate removal, then
// drop their code except at the beginning. X can contribute two consonants.
function cologne(word) {
    const letters=word.toUpperCase().replaceAll('Ä','A').replaceAll('Ö','O').replaceAll('Ü','U');
    let codes='';
    for (let i=0; i<letters.length; i++) {
        const c=letters[i], prev=letters[i-1]??'', next=letters[i+1]??'';
        if (/[AEIJOUY]/.test(c)) codes+='0';
        else if (c==='B' || (c==='P' && next!=='H')) codes+='1';
        else if (/[DT]/.test(c) && !/[CSZ]/.test(next)) codes+='2';
        else if (/[FPVW]/.test(c)) codes+='3';
        else if (/[GKQ]/.test(c)) codes+='4';
        else if (c==='C') {
            const hard=i===0 ? /[AHKLOQRUX]/.test(next) : !/[SZ]/.test(prev) && /[AHKOQUX]/.test(next);
            codes+=hard?'4':'8';
        } else if (c==='X') codes+=/[CKQ]/.test(prev)?'8':'48';
        else if (c==='L') codes+='5';
        else if (/[MN]/.test(c)) codes+='6';
        else if (c==='R') codes+='7';
        else if (/[DSTZ]/.test(c)) codes+='8';
    }
    return codes.replace(/(.)\1+/g,'$1').replace(/(?!^)0/g,'');
}

const minorStems = new Set('hab kenn dreh flieg geh bleib bau schalt such hol komm zeig meld hör wart folg mach schau sag pass sammel leg schick spiel nimm gib lies hilf lass'.split(' '));
function minorEnding(want, got, language, vocab, previous) {
    if (language!=='de') return false;
    const stem = want.length<got.length ? want : got;
    const long = want.length<got.length ? got : want;
    if (long!==stem+'e') {
        if (stem!==want || long!==stem+'t') return false;
        if (/^(ich|du|er|sie|es|wir|ihr|man)$/.test(previous)) return false;
    }
    return minorStems.has(stem) || (vocab.de.has(stem+'en') && vocab.de.has(stem+'st'));
}

const protectedWords = /^(?:nicht|nichts|nie|niemals|niemand\p{L}*|kein\p{L}*|ohne|weder|noch|nein|no|not|never|none|nor|without|nothing|nobody|(?:is|are|was|were|do|does|did|ca|could|wo|would|should|must|has|have|had|need)nt)$/u;
const compounds = new Set(['hangar','drohnen','backbord','concord','pdc']);
function aliasIndex(language, records) {
    const joined = [], phrases = [];
    for (const [key, variants] of Object.entries(records)) {
        const left = tokens(key,language);
        for (const variant of variants) {
            const right = tokens(variant,language);
            if (left.some(w=>protectedWords.test(w)) || right.some(w=>protectedWords.test(w))) continue;
            // Preserve directional matches across spelling and spacing changes
            // such as Nav-Rechner written as one German compound.
            joined.push([left.join(''),right.join('')]);
            if (left.length>1 || right.length>1) phrases.push([left,right],[right,left]);
        }
    }
    return {joined, phrases:Map.groupBy(phrases, ([from])=>from[0])};
}
const entries = Object.fromEntries(Object.entries(aliases).map(([lang, records])=>[lang,aliasIndex(lang,records)]));

function alias(want, got, language) {
    return entries[language].joined.some(([key, variant])=>{
        if (want===key) return got===variant;
        if (language!=='de' || !compounds.has(key)) return false;
        return (want.startsWith(key) && got===variant+want.slice(key.length))
            || (want.endsWith(key) && got===want.slice(0,-key.length)+variant);
    });
}

const emptyVocabulary = {names:new Set(), nouns:new Set(), de:new Set(), en:new Set()};
function wordMatch(want, got, language, similarity, vocab, previous) {
    if (protectedWords.test(want) || protectedWords.test(got)) return null;
    if (minorEnding(want,got,language,vocab,previous)) return similarity>=0.85 ? 'minor' : null;
    // A different script word, numeral or inflection needs an explicit exception.
    if (vocab[language].has(got) || Math.min(want.length,got.length)<5 ||
        /\d/u.test(want+got) || /^(?:un|non)/.test(want)!==/^(?:un|non)/.test(got)) return null;
    if (editDistance(want,got)/Math.max(want.length,got.length)>0.34) return null;
    if (sound(want,language)===sound(got,language)) return 'spelling';
    if (language==='de' && vocab.nouns.has(want) && !vocab.names.has(want) &&
        want[0]===got[0] && want.slice(-2)===got.slice(-2) && cologne(want)===cologne(got)) return 'phonetic';
    // Avoid turning another spoken word, changed endings, or a truncated name into a match.
    if (vocab.names.has(want) && !vocab.names.has(got) && want[0]===got[0] &&
        want.at(-1)===got.at(-1)) return 'name';
    return null;
}

function spans(words) {
    return words.map((word,i)=>{
        const choices=[word];
        if (!protectedWords.test(word)) for (let k=i+1; k<Math.min(words.length,i+5); k++) {
            if (protectedWords.test(words[k])) break;
            choices.push(choices.at(-1)+words[k]);
        }
        return choices;
    });
}

export function matchTranscript(text, transcript, language, similarity, vocab=emptyVocabulary) {
    const expected = tokens(text,language), heard = tokens(transcript,language);
    const edits=[], minor=[], matches=[];
    if (expected.length===heard.length && expected.every((w,i)=>w===heard[i])) return {edits,minor,matches};
    const {phrases}=entries[language];
    const left=spans(expected), right=spans(heard);
    const rows=Array.from({length:expected.length+1},()=>Array(heard.length+1));
    rows[0][0]={cost:0};
    for (let i=0; i<=expected.length; i++) for (let j=0; j<=heard.length; j++) {
        const node=rows[i][j];
        if (!node) continue;
        function advance(a,b,type,penalty) {
            const cost=node.cost+penalty;
            if (!(rows[i+a][j+b]?.cost<=cost)) rows[i+a][j+b]={cost,i,j,type};
        }
        if (i<expected.length) advance(1,0,'edit',100);
        if (j<heard.length) advance(0,1,'edit',100);
        if (i===expected.length || j===heard.length) continue;
        advance(1,1,'edit',100);
        // Consume an entire listed phrase before pruning ordinary compounds.
        // The two sides can share endpoints and have different word counts.
        for (const [from,to] of phrases.get(expected[i]) ?? []) {
            if (from.every((word,k)=>word===expected[i+k]) && to.every((word,k)=>word===heard[j+k]))
                advance(from.length,to.length,'alias',0.1+(from.length+to.length-2)*0.01);
        }
        for (const [a,want] of left[i].entries()) for (const [b,got] of right[j].entries()) {
            if (a && b && (expected[i]===heard[j] || expected[i+a]===heard[j+b])) continue;
            if (want===got) advance(a+1,b+1,a||b?'compound':'exact',a||b?0.02:0);
            else if (alias(want,got,language)) advance(a+1,b+1,'alias',0.1+(a+b)*0.01);
            else if (!a && !b) {
                const type=wordMatch(want,got,language,similarity,vocab,expected[i-1]);
                if (type) advance(1,1,type,type==='minor'?1:0.2);
            }
        }
    }
    for (let i=expected.length,j=heard.length; i||j;) {
        const step=rows[i][j];
        const diff={expected:expected.slice(step.i,i),heard:heard.slice(step.j,j)};
        if (step.type==='edit') edits.unshift(diff);
        else if (step.type==='minor') minor.unshift(diff);
        else if (step.type!=='exact') matches.unshift({...diff,type:step.type});
        i=step.i; j=step.j;
    }
    return {edits,minor,matches};
}
