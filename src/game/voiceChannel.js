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
const indexedManifests=new WeakMap();
function indexManifest(manifest) {
    let index=indexedManifests.get(manifest);
    if(index)return index;
    const bySpeaker=new Map(),byStock=new Map(),distress=[];
    const entries=Object.entries(manifest);
    for(const entry of entries){
        const [key,cue]=entry;
        if(!cue)continue;
        let list=bySpeaker.get(cue.speaker);
        if(!list)bySpeaker.set(cue.speaker,list=[]);
        list.push(entry);
        const dot=key.indexOf('.');
        if(dot>0&&key.startsWith('stock-')){
            const stock=key.slice(0,dot);
            let group=byStock.get(stock);
            if(!group)byStock.set(stock,group=[]);
            group.push(entry);
            if(stock==='stock-distress'||stock==='stock-false-distress')distress.push(entry);
        }
    }
    index={bySpeaker,byStock,distress,entries};
    indexedManifests.set(manifest,index);
    return index;
}
export function findCue(manifest,speaker,hash,id,text) {
    // The runtime uses the exact displayed text. Authoring tools can also
    // verify a cue against its recorded digest in the full source manifest.
    const match=(key,c)=>c && (speaker.startsWith('stock-')?key.startsWith(speaker+'.'):c.speaker===speaker)
        && (hash ? c.hash===hash : typeof text==='string' && c.text===text);
    if(id)return match(id,manifest[id])?manifest[id]:undefined;
    const {bySpeaker,byStock,distress}=indexManifest(manifest);
    const candidates=speaker.startsWith('stock-')?byStock.get(speaker):bySpeaker.get(speaker);
    const exact=candidates?.find(([key,c])=>match(key,c))?.[1];
    if(exact || !text || !/^(?:stock-(?:false-)?distress$|civil-|pirate-)/.test(speaker))return exact;
    // The encounter card can put a caller's quoted speech beside silent
    // narration. Compare complete displayed quotes or paragraphs verbatim.
    for(const paragraph of text.split('\n\n')){
        const quote=paragraph.match(/^[^„“”]*„([^„“”]+)“$/u) ?? paragraph.match(/^[^„“”]*“([^„“”]+)”$/u);
        const wording=quote?.[1]??paragraph;
        if(wording===text)continue;
        const segment=distress.find(([key,c])=>(key.startsWith(speaker+'.') || c.speaker===speaker) && c.text===wording);
        if(segment)return segment[1];
    }
}
// The returning rival can append a drive and/or gun remark to its greeting.
// Match the entire displayed transmission, including spaces, before playback.
function rivalTransmission(manifest,speaker,text) {
    if(!speaker.startsWith('pirate-'))return;
    const pool=(indexManifest(manifest).bySpeaker.get(speaker)??[]).filter(([id])=>id.includes('.careermemory.memory_lines.'));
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
    'fly-vesper':['companionradio.steady','companionradio.approach','companionradio.glide','companionradio.align','tutorialflightguidance.practice','tutorialflightguidance.beat-rin','tutorialflightguidance.rin-won',
        'tutorialflightguidance.boost-','tutorialflightguidance.brake'],
    'mine-shardbelt':['companionradio.rock','companionradio.mining','fieldlessons.seam','tutorialflightguidance.mining-range','tutorialflightguidance.deploy'],
    'return-mining':['companionradio.course','companionradio.signal','companionradio.blue','companionradio.jump','fieldlessons.charge','fieldlessons.buoy','applytutorialtransition.showpilotline.0'],
    'raider-standoff':['applytutorialtransition.showpilotline.1'],
    'defeat-raider':['announceminingreserve.','adventuredialogues.combat.','adventuredialogues.ejection.','tutorialflightguidance.pod','tutorialflightguidance.select-raider'],
    'land-mining':['adventuredialogues.loot.'],
    'paul-sos':['applytutorialtransition.showpilotline.2'],
    'rescue-paul':['companionradio.repair','tutorialflightguidance.incoming','tutorialflightguidance.regroup',
        'tutorialflightguidance.search','tutorialruntime.praise'],
    'talk-paul':['adventuredialogues.paul-rescue.'],
    'salvage-black-box':['companionradio.cover','companionradio.scan','companionradio.scoop','companionradio.full','tutorialflightguidance.salvage'],
    'cairn-escort':['companionradio.escort','companionradio.range','companionradio.help','companionradio.saved'],
    'black-box-fight':['companionradio.draw','tutorialruntime.praise'],
    'survey-carrier':['companionradio.dark','companionradio.brake','fieldlessons.coast','fieldlessons.slow','fieldlessons.contact','adventuredialogues.paul-hide.','updatetutorialcampaignruntime.showpilotline.0','pauldrivewarning.showpilotline.0','pauldrivewarning.showpilotline.1'],
    'carrier-wait':['fieldlessons.contact','adventuredialogues.paul-hide.'],
    'hide-patrol':['companionradio.dark','companionradio.brake','companionradio.lost','adventuredialogues.paul-hide.','hidingconversation.','warnsurveyfleet.','tutorialflightguidance.cover','tutorialflightguidance.escape'],
    'return-helix':['fieldlessons.hidden','companionradio.beacon','pauldrivewarning.showpilotline.0','pauldrivewarning.showpilotline.2'],
    'helix-patrol':['adventuredialogues.helix-patrol.'],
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
            const {entries}=indexManifest(voiceManifest);
            this.barkTexts=new Map();
            for(const [id,cue] of entries)if(id.startsWith('stock-') || cue.speaker.startsWith('pirate-') || id.includes('.game.tactical_lines.')){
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
                const bytes=await r.arrayBuffer();
                // Keep the 24 kHz mono recordings at their native rate.
                const b=await (this.audio.bank?.decode ? this.audio.bank.decode(bytes,24000) : ctx.decodeAudioData(bytes));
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
    // Keep only the most recent room's warmup. Real dialogue and tutorial
    // cues always take priority over predictions for the people at a dock.
    waitForStation(){
        this.cancelStation?.();
        return new Promise(resolve=>{
            let timer;
            const finish=ready=>{clearTimeout(timer);this.cancelStation=undefined;resolve(ready);};
            const check=()=>{
                if(!this.available() || !this.audio.stationMode)return finish(false);
                if(this.audio.networkHold())timer=setTimeout(check,250);
                else finish(this.audio.context.state!=='suspended');
            };
            this.cancelStation=()=>finish(false);
            timer=setTimeout(check,400);
        });
    }
    async warm(select,options){
        const net=globalThis.navigator?.connection;
        if(!this.available()||net?.saveData||['slow-2g','2g'].includes(net?.effectiveType))return;
        if(options?.stationOnly && this.audio.networkHold && !await this.waitForStation())return;
        const request=this.manifest(),manifest=await request;
        if(request!==this.index || !this.available() || (options?.stationOnly && this.audio.stationMode===false))return;
        for(const [id,cue] of indexManifest(manifest).entries)if(select(id,cue)&&!this.buffers.has(cue.file)){this.queue.add(cue);if(cue.context==='radio')void this.audio.bank?.load('voice');}
        if(this.warming)return;
        this.warming=true;
        try{
            while(this.queue.size&&this.available()){
                const pair=[];
                for(const cue of this.queue){
                    this.queue.delete(cue);
                    if(this.audio.stationMode===false && cue.context==='station')continue;
                    pair.push(cue);
                    if(pair.length===2)break;
                }
                await Promise.allSettled(pair.map(c=>this.buffer(c)));
            }
        }finally{this.warming=false;}
    }
    station(people){
        const cues=people.map(({person,scene,text})=>({speaker:speakerId(person),scene,text,count:0}));
        return this.warm((id,c)=>{
            if(c.context!=='station')return false;
            const entry=cues.find(({speaker,scene,text,count})=>c.speaker===speaker &&
                (scene ? count<2 && id.includes('.adventuredialogues.'+scene+'.') : text===c.text));
            if(!entry)return false;
            entry.count+=1;
            return true;
        },{stationOnly:true});
    }
    step(step){const terms=stepCues[step];if(terms)void this.warm(id=>terms.some(t=>id.includes('.'+t)));}
    prepareRadio(){
        this.cancelStation?.();
        if(!this.available() || this.audio.context.state==='suspended')return;
        // The first encounter needs the line index and squelch, never two
        // arbitrary recordings from every pilot's pool.
        void this.manifest();
        void this.audio.bank?.load('voice');
    }
    pilot(speaker){
        if(!speaker || speaker.startsWith('announcer-') || this.index || this.audio.stationMode)return;
        this.prepareRadio();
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
        // Optional barks expire quickly. Dialogue owns its page until dismissed
        // and can survive a cold manifest fetch plus a slow first decode.
        const grace=story ? 4000 : 500;
        const cutoff=performance.now()+grace;
        ticket.deadline=setTimeout(()=>this.stop(ticket),grace);
        void (async()=>{
            const manifest=await this.manifest();
            const cue=findCue(manifest,speaker,null,id,text);
            const clips=cue?[cue]:!id && rivalTransmission(manifest,speaker,text);
            if(!clips || this.current!==ticket)return this.stop(ticket);
            radio=radio||clips[0].context==='radio';
            ticket.radio=radio;
            // The squelch is optional. Its download must never hold up speech.
            if(radio)void this.audio.bank?.load('voice')?.catch(()=>{});
            const buffers=await Promise.all(clips.map(c=>this.buffer(c)));
            if(this.current!==ticket||performance.now()>=cutoff||!this.available()||this.audio.context.state!=='running')return this.stop(ticket);
            let buffer=buffers[0];
            if(buffers.length>1){
                // Packaged voice clips are mono and share one sample rate.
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
    dispose(){
        this.closed=true;
        this.cancelStation?.();
        this.unsubscribe();
        this.stop();
        this.queue.clear();
        this.buffers.clear();
    }
}
