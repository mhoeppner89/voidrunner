// Publish only accepted takes whose source text and checked audio still match.
import {join,relative} from 'node:path';
import {readFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {voiceManifest as packaged} from '../../src/game/voiceManifest.js';
import {actorOf,productionOrder} from './cast-references.mjs';
import {author,output,root,digest,atomic,optionalJson,readJson,writeJson,run,pooled} from './common.mjs';
const lang='de',assets=join(root,'assets/audio/voice',lang);
const cast=await readJson(join(author,'casting.json'));
const scope=process.argv.includes('--phase3')?new Set(productionOrder(cast)):null;
const lines=(await readJson(join(author,'script.json'))).lines.filter(l=>!l.silent && (!scope || scope.has(actorOf(l))));
const manifest={},meters={},references=new Map(),prior=await optionalJson(join(output,'delivery.json'))??{};
// Older saves can have a returning actor whose original rank recordings are
// outside today's temperament script. Keep the published audio for those pilots.
for(const [id,cue] of Object.entries(packaged))if((scope && !scope.has(cue.speaker)) || /^stock-pirate-(ace|veteran|novice)\./.test(id)){
    manifest[id]=cue;
    if(prior[id])meters[id]=prior[id];
}
await mkdir(output,{recursive:true});
const temp=await mkdtemp(join(output,'delivery-'));
async function meter(path) {
    const {stderr}=await run('ffmpeg',['-hide_banner','-nostats','-i',path,'-af','ebur128=peak=true','-f','null','-']);
    const last=re=>Number([...stderr.matchAll(re)].at(-1)?.[1]);
    return {lufs:last(/I:\s+(-?[\d.]+) LUFS/g),peak:last(/Peak:\s+(-?[\d.]+) dBFS/g)};
}
try {
    await pooled(lines,async line=>{
        if(line.recordingId?.de)return;
        const src=join(output,'lines',line.speaker,lang,line.id);
        const state=await optionalJson(src+'.json');
        if(!state?.audioHash || state.displayHash!==line.hash.de || state.spoken!==line.spoken.de)return;
        const ref=actorOf(line)+'-de-'+line.register;
        if(!references.has(ref))references.set(ref,optionalJson(join(author,'refs',ref+'.json')));
        if(state.reference!==(await references.get(ref))?.sha256)return;
        const bytes=await readFile(src+'.mp3');
        if(state.audioHash!==digest(bytes))throw Error('Take checksum mismatch: '+line.id);
        const speaker=line.voice??line.speaker,name=line.id.slice(line.speaker.length+1)+'.mp3';
        let info=prior[line.id];
        const reused=info?.input===state.audioHash && info.file.startsWith('assets/audio/voice/de/'+speaker+'/');
        const path=reused?join(root,info.file):join(assets,speaker,line.speaker.startsWith('pirate-')?'pilot-'+name:name);
        const file=relative(root,path);
        const existing=info?.master===2 && info?.input===state.audioHash && await readFile(path).catch(()=>null);
        if(!existing || digest(existing)!==info.sha256){
            const tmp=join(temp,line.id+'.mp3');
            const input=await meter(src+'.mp3');
            let gain=-18-input.lufs, ceiling=-2.2, level, audio, best=null;
            for(let pass=0;pass<6;pass++){
                // Limit oversampled peaks before encoding, then meter the actual decoded MP3.
                const filter='aresample=96000,volume='+gain+'dB,alimiter=limit='+10**(ceiling/20)+':attack=5:release=50:level=0:latency=1,aresample=24000';
                await run('ffmpeg',['-y','-v','error','-i',src+'.mp3','-af',filter,'-ac','1','-ar','24000','-map_metadata','-1','-codec:a','libmp3lame','-b:a','48k',tmp]);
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
        manifest[line.id]={file,hash:line.hash.de,text:line.text.de,duration:info.duration,speaker,context:line.context};
    });
    for(const line of lines){
        const source=line.recordingId?.de;
        if(!source || !manifest[source])continue;
        meters[line.id]=meters[source];
        manifest[line.id]={...manifest[source],hash:line.hash.de,text:line.text.de,context:line.context};
    }
    const recast=new Set(Object.entries(manifest).filter(([id])=>id.startsWith('pirate-')).map(([,c])=>c.speaker+'/'+c.hash));
    for(const [id,cue] of Object.entries(manifest))if(id.startsWith('stock-pirate-') && recast.has(cue.speaker+'/'+cue.hash)){
        delete manifest[id];
        delete meters[id];
    }
    const sorted=entries=>Object.fromEntries(Object.entries(entries).sort(([a],[b])=>a.localeCompare(b,'en')));
    await atomic(join(root,'src/game/voiceManifest.js'),'// Generated by tools/voice/package.mjs. Loaded when a German cue is needed.\nexport const voiceManifest = '+JSON.stringify(sorted(manifest),null,2)+';\n');
    const liveFiles=new Set(Object.values(manifest).map(m=>m.file));
    for(const m of Object.values(prior)) if(!liveFiles.has(m.file)&&m.file.startsWith('assets/audio/voice/de/'))await rm(join(root,m.file),{force:true});
    await writeJson(join(output,'delivery.json'),sorted(meters));
    await import('./review-index.mjs');
    console.log(Object.keys(manifest).length+' German cues packaged.');
} finally { await rm(temp,{recursive:true,force:true}); }
