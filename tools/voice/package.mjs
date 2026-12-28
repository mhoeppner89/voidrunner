// Publish only accepted takes whose source text and checked audio still match.
import {join,relative} from 'node:path';
import {readFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {actorOf,productionOrder} from './cast-references.mjs';
import {author,output,root,digest,atomic,optionalJson,readJson,writeJson,run,pooled,isMain,voiceArgs,reportPath,referenceSpeaker} from './common.mjs';

async function meter(path) {
    const {stderr}=await run('ffmpeg',['-hide_banner','-nostats','-i',path,'-af','ebur128=peak=true','-f','null','-']);
    const last=re=>Number([...stderr.matchAll(re)].at(-1)?.[1]);
    return {lufs:last(/I:\s+(-?[\d.]+) LUFS/g),peak:last(/Peak:\s+(-?[\d.]+) dBFS/g)};
}

async function packageLanguage(lang,lines,scope,ids) {
    const prefix='assets/audio/voice/'+lang+'/',assets=join(root,prefix);
    const moduleName=lang==='de'?'voiceManifest.js':'voiceManifest-en.js';
    const {voiceManifest:packaged}=await import('../../src/game/'+moduleName);
    const manifest={},meters={},references=new Map(),prior=await optionalJson(reportPath('delivery',lang))??{};
    // Older saves can have a returning actor whose original rank recordings are
    // outside today's temperament script. Keep the published audio for those pilots.
    for(const [id,cue] of Object.entries(packaged))if((ids && !ids.has(id)) || (scope && !scope.has(cue.speaker)) || /^stock-pirate-(ace|veteran|novice)\./.test(id)){
        manifest[id]=cue;
        if(prior[id])meters[id]=prior[id];
    }
    await mkdir(output,{recursive:true});
    const temp=await mkdtemp(join(output,'delivery-'));
    try {
        await pooled(lines,async line=>{
            if(line.recordingId?.[lang])return;
            const sound=line.provider?.[lang]==='sound';
            const stem=join(output,sound?'sound':'lines',line.speaker,lang,line.id);
            const src=stem+(sound?'.wav':'.mp3');
            const state=await optionalJson(stem+'.json');
            if(line.provider?.[lang] && !state){
                // These bilingual radio sessions have local masters, including
                // a hand-spliced clearance. Preserve matching shipped takes.
                const cue=packaged[line.id];
                if(cue?.hash===line.hash[lang] && cue.text===line.text[lang] && cue.speaker===line.speaker){
                    manifest[line.id]=cue;
                    if(prior[line.id])meters[line.id]=prior[line.id];
                }
                return;
            }
            if(!state?.audioHash || state.displayHash!==line.hash[lang] || state.spoken!==line.spoken[lang])return;
            if(!sound){
                const ref=referenceSpeaker(actorOf(line),lang)+'-'+line.register;
                if(!references.has(ref))references.set(ref,optionalJson(join(author,'refs',ref+'.json')));
                if(!state.reference || state.reference!==(await references.get(ref))?.sha256)return;
            }
            const bytes=await readFile(src);
            if(state.audioHash!==digest(bytes))throw Error('Take checksum mismatch: '+line.id);
            const speaker=line.voice??line.speaker,name=line.id.slice(line.speaker.length+1)+'.mp3';
            let info=prior[line.id];
            const reused=info?.input===state.audioHash && info.file.startsWith(prefix+speaker+'/');
            const path=reused?join(root,info.file):join(assets,speaker,line.speaker.startsWith('pirate-')?'pilot-'+name:name);
            const file=relative(root,path);
            const existing=reused && info.master===2 && await readFile(path).catch(()=>null);
            if(!existing || digest(existing)!==info.sha256){
                const tmp=join(temp,line.id+'.mp3');
                const input=await meter(src);
                let gain=-18-input.lufs, ceiling=-2.2, level, audio, best=null;
                for(let pass=0;pass<6;pass++){
                    // Limit oversampled peaks before encoding, then meter the actual decoded MP3.
                    const filter='aresample=96000,volume='+gain+'dB,alimiter=limit='+10**(ceiling/20)+':attack=5:release=50:level=0:latency=1,aresample=24000';
                    await run('ffmpeg',['-y','-v','error','-i',src,'-af',filter,'-ac','1','-ar','24000','-map_metadata','-1','-codec:a','libmp3lame','-b:a','48k',tmp]);
                    level=await meter(tmp);
                    // Gated loudness of a clip under two seconds can jump with small gain steps,
                    // so keep the closest valid pass instead of whichever pass came last.
                    if(level.peak<=-1.5&&(!best||Math.abs(level.lufs+18)<Math.abs(best.level.lufs+18)))best={level,audio:await readFile(tmp)};
                    if(Math.abs(level.lufs+18)<=.25&&level.peak<=-1.5)break;
                    gain+=-18-level.lufs;
                    if(level.peak>-1.5)ceiling-=level.peak+1.8;
                }
                if(best){level=best.level;audio=best.audio;await atomic(tmp,audio);}
                if(!(level.peak<=-1.5&&Math.abs(level.lufs+18)<=.4))throw Error('Invalid MP3 level: '+line.id+' '+JSON.stringify(level));
                const duration=Number((await run('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',tmp])).stdout);
                info={file,master:2,input:state.audioHash,sha256:digest(audio),duration,...level};
                await atomic(path,audio);
            }
            meters[line.id]=info;
            manifest[line.id]={file,hash:line.hash[lang],text:line.text[lang],duration:info.duration,speaker,context:line.context};
        });
        for(const line of lines){
            const source=line.recordingId?.[lang];
            if(!source || !manifest[source])continue;
            meters[line.id]=meters[source];
            manifest[line.id]={...manifest[source],hash:line.hash[lang],text:line.text[lang],context:line.context};
        }
        const recast=new Set(Object.entries(manifest).filter(([id])=>id.startsWith('pirate-')).map(([,c])=>c.speaker+'/'+c.hash));
        for(const [id,cue] of Object.entries(manifest))if(!ids && id.startsWith('stock-pirate-') && recast.has(cue.speaker+'/'+cue.hash)){
            delete manifest[id];
            delete meters[id];
        }
        const sorted=entries=>Object.fromEntries(Object.entries(entries).sort(([a],[b])=>a.localeCompare(b,'en')));
        await atomic(join(root,'src/game',moduleName),'// Generated by tools/voice/package.mjs. Loaded when '+(lang==='de'?'a German':'an English')+' cue is needed.\nexport const voiceManifest = '+JSON.stringify(sorted(manifest),null,2)+';\n');
        const liveFiles=new Set(Object.values(manifest).map(m=>m.file));
        for(const [id,m] of Object.entries(prior)) {
            if(ids && !ids.has(id)){meters[id]??=m;continue;}
            if(!liveFiles.has(m.file)&&m.file.startsWith(prefix))await rm(join(root,m.file),{force:true});
        }
        await writeJson(reportPath('delivery',lang),sorted(meters));
        console.log(Object.keys(manifest).length+' '+lang+' cues packaged.');
    } finally { await rm(temp,{recursive:true,force:true}); }
}

// A scene-only delivery must preserve even the unbuilt actors in a partial
// checkout. Pass exact cue IDs to limit edits to those manifest entries.
export async function packageVoices({language,phase3,cueIds}) {
    const scope=phase3?new Set(productionOrder(await readJson(join(author,'casting.json')))):null;
    const ids=cueIds && new Set(cueIds);
    const lines=(await readJson(join(author,'script.json'))).lines.filter(l=>!l.silent && (!ids || ids.has(l.id)) && (!scope || scope.has(actorOf(l))));
    if(ids && (!ids.size || lines.length!==ids.size))throw Error('Unknown, silent or out-of-scope cue');
    for(const lang of language?[language]:['de','en'])await packageLanguage(lang,lines,scope,ids);
    await import('./review-index.mjs');
}

if(isMain(import.meta.url)){
    const args=voiceArgs(['phase3']);
    await packageVoices({...args,cueIds:args.positionals.length?args.positionals:undefined});
}
