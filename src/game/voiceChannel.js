import {getLanguage,onLanguageChange} from './i18n.js';
const manifests={
    de:()=>import('./voiceManifest.js'),
    en:()=>import('./voiceManifest-en.js'),
};
const aliases={'ash moth':'ash-moth','kestrel nine':'civil-d','rin vek':'rin','rin-vek':'rin','mara vek':'mara','mara-vek':'mara'};
export function speakerId(name) {
    const key=String(name??'').split(' · ')[0].trim().toLowerCase();
    return aliases[key]??key;
}
export async function voiceHash(text) {
    if(!globalThis.crypto?.subtle)return null;
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export function findCue(manifest,speaker,hash,id,text) {
    // LAN HTTP may lack SubtleCrypto. The packaged text is the exact hash
    // input, so it can also be compared directly on those origins.
    const match=(key,c)=>c && (speaker.startsWith('stock-')?key.startsWith(speaker+'.'):c.speaker===speaker)
        && (hash ? c.hash===hash : typeof text==='string' && c.text===text);
    if(id)return match(id,manifest[id])?manifest[id]:undefined;
    const entries=Object.entries(manifest);
    const exact=entries.find(([key,c])=>match(key,c))?.[1];
    if(exact || !text || !/^(?:stock-(?:false-)?distress$|civil-|pirate-)/.test(speaker))return exact;
    // The encounter card can put a caller's quoted speech beside silent
    // narration. Compare complete displayed quotes or paragraphs verbatim.
    for(const paragraph of text.split('\n\n')){
        const quote=paragraph.match(/^[^„“”]*„([^„“”]+)“$/u) ?? paragraph.match(/^[^„“”]*“([^„“”]+)”$/u);
        const wording=quote?.[1]??paragraph;
        if(wording===text)continue;
        const segment=entries.find(([key,c])=>/^stock-(?:false-)?distress\./.test(key) &&
            (key.startsWith(speaker+'.') || c.speaker===speaker) && c.text===wording);
        if(segment)return segment[1];
    }
}
// The returning rival can append a drive and/or gun remark to its greeting.
// Match the entire displayed transmission, including spaces, before playback.
function rivalTransmission(manifest,speaker,text) {
    if(!speaker.startsWith('pirate-'))return;
    const pool=Object.entries(manifest).filter(([id,c])=>c.speaker===speaker && id.includes('.careermemory.memory_lines.'));
    const opening=pool.find(([id,c])=>id.includes('.system-') && text.startsWith(c.text+' '));
    if(!opening)return;
    const cues=[opening[1]];
    let rest=text.slice(opening[1].text.length);
    for(const kind of ['drive','guns']){
        const next=pool.find(([id,c])=>id.includes('.memory_lines.'+kind+'.') &&
            (rest===' '+c.text || rest.startsWith(' '+c.text+' ')));
        if(next){cues.push(next[1]);rest=rest.slice(1+next[1].text.length);}
    }
    if(!rest)return cues;
}
const stepCues={
    'plot-vesper':['tutorialflightguidance.map','tutorialflightguidance.select-vesper'],
    'flight-checks':['flightlesson.','tutorialflightguidance.ship-monitor'],
    'fly-vesper':['tutorialflightguidance.practice','tutorialflightguidance.beat-rin','tutorialflightguidance.rin-won',
        'tutorialflightguidance.boost-','tutorialflightguidance.brake'],
    'mine-shardbelt':['tutorialflightguidance.mining','tutorialflightguidance.deploy'],
    'return-mining':['applytutorialtransition.showpilotline.0'],
    'raider-standoff':['applytutorialtransition.showpilotline.1'],
    'defeat-raider':['adventuredialogues.combat.','adventuredialogues.ejection.','tutorialflightguidance.pod','tutorialflightguidance.select-raider'],
    'land-mining':['adventuredialogues.loot.'],
    'rescue-paul':['applytutorialtransition.showpilotline.2','tutorialflightguidance.incoming','tutorialflightguidance.regroup',
        'tutorialflightguidance.search','tutorialflightguidance.select-raider'],'talk-paul':['adventuredialogues.paul-rescue.'],
    'survey-carrier':['updatetutorialcampaignruntime.showpilotline.0'],
    'hide-patrol':['adventuredialogues.paul-hide.','hidingconversation.','warnsurveyfleet.','tutorialflightguidance.cover','tutorialflightguidance.escape'],'return-helix':['adventuredialogues.paul-clear.'],
    'deliver-black-box':['adventuredialogues.paul-farewell.'],'meet-cairn':['adventuredialogues.mara-cairn.'],
    'complete':['applytutorialtransition.showpilotline.3'],
};
export class VoiceChannel {
    constructor(audio){
        this.audio=audio;
        this.buffers=new Map();
        this.loading=new Map();
        this.queue=new Set();
        this.unsubscribe=onLanguageChange(()=>{
            this.stop();
            this.index=null;
            this.barkTexts=undefined;
            this.queue.clear();
        });
    }
    manifest(){
        if(this.index)return this.index;
        const request=manifests[getLanguage()]().then(({voiceManifest})=>{
            if(this.index!==request || this.closed)return {};
            this.barkTexts=new Map();
            for(const [id,cue] of Object.entries(voiceManifest))if(id.startsWith('stock-') || cue.speaker.startsWith('pirate-')){
                if(!this.barkTexts.has(cue.speaker))this.barkTexts.set(cue.speaker,new Set());
                this.barkTexts.get(cue.speaker).add(cue.text);
            }
            return voiceManifest;
        }).catch(()=>{if(this.index===request)this.index=null;return {};});
        return this.index=request;
    }
    available(){return !this.closed&&!!manifests[getLanguage()]&&this.audio.voiceVolume>0&&!!this.audio.context;}
    async buffer(cue) {
        const key=cue.file,cache=this.buffers;
        if(cache.has(key)){const b=cache.get(key);cache.delete(key);cache.set(key,b);return b;}
        if(!this.loading.has(key)){
            const ctx=this.audio.context;
            const job=fetch(new URL('../../'+key,import.meta.url)).then(async r=>{
                if(!r.ok)throw Error('Missing voice');
                const b=await ctx.decodeAudioData(await r.arrayBuffer());
                if(!this.closed){
                    cache.set(key,b);
                    this.samples=(this.samples??0)+b.length;
                    while(this.samples>24000*120 && cache.size>1){const first=cache.keys().next().value;this.samples-=cache.get(first).length;cache.delete(first);}
                }
                return b;
            }).finally(()=>this.loading.delete(key));
            this.loading.set(key,job);
        }
        return this.loading.get(key);
    }
    async warm(select){
        const net=globalThis.navigator?.connection;
        if(!this.available()||net?.saveData||['slow-2g','2g'].includes(net?.effectiveType))return;
        const request=this.manifest(),manifest=await request;
        if(request!==this.index || !this.available())return;
        for(const [id,cue] of Object.entries(manifest))if(select(id,cue)&&!this.buffers.has(cue.file)){this.queue.add(cue);if(cue.context==='radio')void this.audio.bank?.load('voice');}
        if(this.warming)return;
        this.warming=true;
        try{
            while(this.queue.size&&this.available()){
                const pair=[...this.queue].slice(0,2);
                for(const cue of pair)this.queue.delete(cue);
                await Promise.allSettled(pair.map(c=>this.buffer(c)));
            }
        }finally{this.warming=false;}
    }
    station(people){
        const cues=people.map(({person,scene,text})=>({speaker:speakerId(person),scene,text}));
        return this.warm((id,c)=>c.context==='station'&&cues.some(({speaker,scene,text})=>
            c.speaker===speaker&&(scene?id.includes('.adventuredialogues.'+scene+'.'):text===c.text)));
    }
    step(step){const terms=stepCues[step];if(terms)void this.warm(id=>terms.some(t=>id.includes('.'+t)));}
    pilot(speaker){
        if(!speaker)return;
        // A veteran has hundreds of ship- and system-name variants. Warm two
        // ordinary barks at spawn and fetch specific variants when they occur.
        let count=0;
        void this.warm((id,c)=>c.speaker===speaker&&c.context==='radio'&&!id.includes('.adventuredialogues.')&&
            !id.includes('.tutorialruntime.')&&!/\.(?:ship|system)-[a-f0-9]{12}/.test(id)&&count++<2);
    }
    stop(ticket=this.current){
        if(!ticket||this.current!==ticket)return;
        this.current=null;
        clearTimeout(ticket.deadline);
        if(ticket.source){ticket.source.onended=null;try{ticket.source.stop();}catch{}ticket.source.disconnect();this.audio.endSpeech(ticket.radio);}
        ticket.finish(Boolean(ticket.source));
    }
    play(name,text,{radio=false,story=true,id}={}){
        if(!story&&this.current?.story)return;
        this.stop();
        if(!this.available()||this.audio.context.state!=='running')return;
        const speaker=speakerId(name),ticket={story,radio};
        ticket.done=new Promise(resolve=>ticket.finish=resolve);
        this.current=ticket;
        const cutoff=performance.now()+500;
        ticket.deadline=setTimeout(()=>this.stop(ticket),500);
        void (async()=>{
            const [manifest,hash]=await Promise.all([this.manifest(),voiceHash(text)]);
            const cue=findCue(manifest,speaker,hash,id,text);
            const clips=cue?[cue]:!id && rivalTransmission(manifest,speaker,text);
            if(!clips || this.current!==ticket)return this.stop(ticket);
            radio=radio||clips[0].context==='radio';
            ticket.radio=radio;
            const [buffers]=await Promise.all([Promise.all(clips.map(c=>this.buffer(c))),radio && this.audio.bank?.load('voice')]);
            if(this.current!==ticket||performance.now()>=cutoff||!this.available()||this.audio.context.state!=='running')return this.stop(ticket);
            let buffer=buffers[0];
            if(buffers.length>1){
                // Packaged voice clips are mono and decode at the context rate.
                buffer=this.audio.context.createBuffer(1,buffers.reduce((sum,b)=>sum+b.length,0),buffer.sampleRate);
                let offset=0;
                for(const part of buffers){buffer.copyToChannel(part.getChannelData(0),0,offset);offset+=part.length;}
            }
            if(performance.now()>=cutoff)return this.stop(ticket);
            clearTimeout(ticket.deadline);
            ticket.source=this.audio.startSpeech(buffer,radio);
            ticket.file=clips[0].file;
            ticket.source.onended=()=>this.stop(ticket);
        })().catch(()=>this.stop(ticket));
        return ticket;
    }
    dispose(){this.closed=true;this.unsubscribe();this.stop();this.queue.clear();this.buffers.clear();}
}
