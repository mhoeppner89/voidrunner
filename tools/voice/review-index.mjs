import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {reviewReason,takesSettled} from './production-qa.mjs';
import {atomic,author,output,readJson,optionalJson,writeJson,reportPath,referenceSpeaker} from './common.mjs';
const casting=await readJson(join(author,'casting.json')),lines=(await readJson(join(author,'script.json'))).lines;
const languages=['de','en'],delivery={},index={};
for(const lang of languages)delivery[lang]=await optionalJson(reportPath('delivery',lang))??{};
for(const [id,actor] of Object.entries(casting)){
    const base='output/voice/auditions/'+id+'/';
    const takes=(await optionalJson(join(output,'auditions',id,'index.json'))??[]).map(t=>({...t,file:base+t.file}));
    const refs=[],production=[],review=[];
    for(const lang of ['en','de'])for(const register of ['calm','urgent']){
        const stem=referenceSpeaker(id,lang)+'-'+register,meta=await optionalJson(join(author,'refs',stem+'.json'));
        if(meta)refs.push({...meta,role:lang==='en'?'casting':'production',file:'authoring/voice/refs/'+stem+'.mp3'});
    }
    const own=lines.filter(l=>(l.voice??l.speaker)===id&&!l.silent);
    for(const lang of languages)for(const l of own){
        if(l.recordingId?.[lang])continue;
        const asset=delivery[lang][l.id];
        const dir=join(output,'lines',l.speaker,lang);
        const state=await optionalJson(join(dir,l.id+'.json'));
        if(asset && (!state || asset.input===state.audioHash)){
            const selected=state?.attempts.find(t=>t.n===state.selectedTake);
            const qa=selected && {minor:selected.minor,similarity:selected.similarity,paddedSimilarity:selected.paddedSimilarity,
                shortBaseline:selected.shortBaseline,speechSeconds:selected.speechSeconds};
            production.push({id:l.id,language:lang,text:l.text[lang],file:asset.file,qa});
        }else if(state && takesSettled(state.attempts,l) && !state.audioHash && l.hash[lang]===state.displayHash && l.spoken[lang]===state.spoken){
            const reason=state.attempts.every(t=>typeof t.passed==='boolean') ? reviewReason(state.attempts) : null;
            review.push({id:l.id,language:lang,text:l.spoken[lang],reason,takes:state.attempts.map(t=>({...t,
                file:'output/voice/lines/'+l.speaker+'/'+lang+'/'+state.hash+'.take-'+t.n+'.mp3'}))});
        }
    }
    index[id]={...actor,takes,refs,production,review};
}
await writeJson(join(output,'listening.json'),index);
// The listener can open the held cues directly from disk without an HTTP server.
const pending=await readFile(new URL('../playtest/voice-review/pending.html',import.meta.url),'utf8');
const held=Object.values(index).flatMap(a=>a.review.map(c=>({...c,name:a.name})));
const data=JSON.stringify(held).replaceAll('<','\\u003c');
await atomic(join(output,'at-hand.html'),pending.replace('<!-- held cues -->',()=>'<script type="application/json" id="held">'+data+'</script>'));
