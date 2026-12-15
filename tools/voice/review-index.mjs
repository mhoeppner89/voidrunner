import {join} from 'node:path';
import {reviewReason,takesSettled} from './production-qa.mjs';
import {author,output,readJson,optionalJson,writeJson} from './common.mjs';
const casting=await readJson(join(author,'casting.json')),lines=(await readJson(join(author,'script.json'))).lines;
const delivery=await optionalJson(join(output,'delivery.json'))??{},index={};
for(const [id,actor] of Object.entries(casting)){
    const base='output/voice/auditions/'+id+'/';
    const takes=(await optionalJson(join(output,'auditions',id,'index.json'))??[]).map(t=>({...t,file:base+t.file}));
    const refs=[],production=[],review=[];
    for(const lang of ['en','de'])for(const register of ['calm','urgent']){
        const stem=id+(lang==='de'?'-de':'')+'-'+register,meta=await optionalJson(join(author,'refs',stem+'.json'));
        if(meta)refs.push({...meta,role:lang==='en'?'casting':'production',file:'authoring/voice/refs/'+stem+'.mp3'});
    }
    for(const l of lines.filter(l=>(l.voice??l.speaker)===id&&!l.silent&&!l.recordingId?.de)){
        const asset=delivery[l.id];
        const dir=join(output,'lines',l.speaker,'de');
        const state=await optionalJson(join(dir,l.id+'.json'));
        if(asset){
            const selected=state?.attempts.find(t=>t.n===state.selectedTake);
            const qa=selected && {minor:selected.minor,similarity:selected.similarity,paddedSimilarity:selected.paddedSimilarity,
                shortBaseline:selected.shortBaseline,speechSeconds:selected.speechSeconds};
            production.push({id:l.id,text:l.text.de,file:asset.file,qa});
        }else if(state && takesSettled(state.attempts,l) && !state.audioHash && l.hash.de===state.displayHash){
            const reason=state.attempts.every(t=>typeof t.passed==='boolean') ? reviewReason(state.attempts) : null;
            review.push({id:l.id,text:l.spoken.de,reason,takes:state.attempts.map(t=>({...t,
                file:'output/voice/lines/'+l.speaker+'/de/'+state.hash+'.take-'+t.n+'.mp3'}))});
        }
    }
    index[id]={...actor,takes,refs,production,review};
}
await writeJson(join(output,'listening.json'),index);
