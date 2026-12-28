import {UI_TERMS} from '../../src/game/interfaceTerms.js';
import {DE_CATALOG} from '../../src/game/i18n-de.js';
import {interfaceText} from '../../src/game/i18n.js';
import {DRONE_RULES} from '../../src/game/droneData.js';
import {LOCATIONS,SHIPS,GUILD_RANK_NAMES} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {digest} from './common.mjs';

const german=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn'];
const english=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
function number(n,de) {
    if(n<20)return (de?german:english)[n];
    const tens=(de?['zwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig']:['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']);
    if(n<100){const ten=tens[Math.floor(n/10)-2],one=n%10;
        return !one?ten:de?(one===1?'ein':german[one])+'und'+ten:ten+'-'+english[one];}
    if(n>=1000000)return String(n);
    const unit=n>=1000?1000:100, whole=Math.floor(n/unit),rest=n%unit;
    return (de&&whole===1?'ein':number(whole,de))+(de?(unit===1000?'tausend':'hundert'):(unit===1000?' thousand':' hundred'))+(rest?(de?'':' ')+number(rest,de):'');
}
export function spokenText(text,lang,{expandTiers=true}={}) {
    if(!text)return text;
    const de=lang==='de';
    for (const raw of [...Object.values(UI_TERMS),'DOCK HALL','DOCKHALLE']) {
        const label=de?(DE_CATALOG[raw]??raw):raw;
        if(label.length>1&&label===label.toUpperCase()) text=text.replaceAll(label,label[0]+label.slice(1).toLowerCase());
    }
    // German says the ship name Thor like the word "Tor" (user).
    if(de)text=text.replace(/\bThor\b/g,'Tor');
    return text.replace(/\bXPDR\b/g,'Transponder').replace(/\bPDC\b/g,'P-D-C').replace(/\bcr\b/gi,'Credits')
        .replace(/\bkm\b/g,de?'Kilometer':'kilometres').replace(/\b(?:III|II|I)\b/g,(m,at,s)=>!expandTiers || !de&&m==='I'&&!/(tier|and)\s+$/i.test(s.slice(0,at))?m:number(m.length,de))
        .replace(de?/\b\d{1,3}(?:\.\d{3})+\b|\b\d+\b/g:/\b\d{1,3}(?:,\d{3})+\b|\b\d+\b/g,m=>number(Number(m.replace(/[.,]/g,'')),de))
        .replace(/\((?:static|Rauschen)\)|^(?:Automated voice|Automatische Stimme):\s*/gi,'').trim();
}
const closed={rank:GUILD_RANK_NAMES.bounty,system:Object.values(SYSTEMS).map(s=>s.name),ship:Object.values(SHIPS).filter(s=>!s.npcOnly).map(s=>s.name)};
// Expand only destinations reachable with this guide. Keep the ship's own
// messages silent and never send a placeholder to speech production.
const guideDestinations = {
    rin:['vesper','cairn','helix','shardbelt','mourning-line'],
    paul:['helix','mourning-line'],
};
export function editorial(line) {
    for(const lang of ['en','de'])line.text[lang]=interfaceText(line.text[lang],lang);
    const key=line.source.key;
    const tokens=[...new Set(Object.values(line.text).flatMap(text=>Array.from((text??'').matchAll(/\{([^}]+)\}/g),m=>m[1])))];
    const guidance=/^(oneTask|tutorialFlightGuidance|flightLesson)\./.test(key);
    const values=key==='tutorialFlightGuidance.drive'
        ?{destination:(guideDestinations[line.speaker]??[]).map(id=>LOCATIONS[id].shortName)}
        :key==='tutorialFlightGuidance.mining-range'?{range:[String(DRONE_RULES.operatingRange)]}:closed;
    const unknown=tokens.find(token=>!Object.hasOwn(values,token));
    let reason;
    if(line.speaker==='wanderer'||key==='fit-pdc.detail'||key.endsWith('.hint')||key.includes('.logObjective.'))reason='objective or step hint';
    else if(/dialogueResponse\.[014]$/.test(key))reason='live board or price readout';
    else if(unknown)reason='runtime value: '+unknown;
    else if(!line.text.de)reason='missing translation';
    const hardware=/\b(on desktop|on (?:your|a) phone|tap or click|press [a-z]\b|am (?:Computer|Smartphone)|Leertaste|Feuertaste)\b/i;
    if(!reason && key!=='tutorialFlightGuidance.search' && Object.values(line.text).some(text=>hardware.test(text)))throw Error('Move the hardware instruction from '+line.id+' into its silent step hint.');
    let variants=[{id:line.id,text:{...line.text}}];
    if(!reason)for(const token of tokens)variants=variants.flatMap(({id,text})=>[...new Set(values[token])].map(value=>({
        id:id+'.'+token+'-'+digest(value).slice(0,12),
        ...(token==='system' && line.speaker.startsWith('pirate-')?{system:value}:{}),
        text:Object.fromEntries(Object.entries(text).map(([lang,t])=>[lang,t.replaceAll('{'+token+'}',lang==='de'&&token!=='system'?DE_CATALOG[value]??value:value)])),
    })));
    return variants.map(({id,text,system})=>{
        const speak=lang=>{
            let words=text[lang];
            // Keep the entire display string for playback verification. Only
            // the final quote belongs to the actor on these narrated cards.
            if(line.source.file==='src/game/barTales.js' && ['nodes.given','nodes.sold','nodes.part'].includes(key)){
                const quote=words.match(lang==='de'?/„([^„“]+)“$/u:/“([^“”]+)”$/u);
                if(!quote)throw Error('Missing spoken quote for '+line.id);
                words=quote[1];
            }
            // The ferry's repeated cough is an audio edit, never a spoken word.
            if(lang==='de' && line.speaker==='intercept-echo')words=words.replaceAll('… [Husten] …','…');
            // These conversations use "and I" as a pronoun, never a tier list.
            const conversation=/\/bar(?:Tales|Flight)\.js$/.test(line.source.file);
            let value=spokenText(words,lang,{expandTiers:!conversation});
            if(guidance)value=value.replace(/\b(HYPERDRIVE|VESPER|CAIRN|HELIX|CROWN|MOURNING)\b/g,word=>word[0]+word.slice(1).toLowerCase());
            return value;
        };
        return {...line,id,...(system?{system}:{}),...(id!==line.id?{templateId:line.id}:{}),text,hash:Object.fromEntries(Object.entries(text).map(([k,v])=>[k,v?digest(v):null])),
            flags:line.flags.filter(f=>f!=='placeholder'||Object.values(text).some(t=>t?.includes('{'))),
            ...(reason?{silent:true,reason}:{spoken:{de:speak('de'),en:speak('en')}})};
    });
}

// A repeated line belongs to the same voice even when two source pools use it.
export function splitStock(lines,casting,previous=[]) {
    // Cutting a broadcast must not switch the actors on later recordings.
    const castById=new Map(previous.filter(l=>l.voice).map(l=>[l.id,l.voice]));
    for(const [group,rows] of Map.groupBy(lines.filter(l=>!l.silent&&l.speaker.startsWith('stock-')),l=>l.speaker)){
        const voices=Object.keys(casting).filter(id=>casting[id].groups?.includes(group));
        if(!voices.length)continue;
        const assigned=new Map(),total=voices.map(()=>0),kinds=new Map(),recordings={en:new Map(),de:new Map()};
        for(const row of rows){
            const kind=row.source.key.replace(/\.\d+(?:\.new-\d+)?$/,'').split('.').at(-1);
            if(!kinds.has(kind))kinds.set(kind,voices.map(()=>0));
            // The same witness calls twice, once on the route and again on arrival.
            const counts=kinds.get(kind),key=row.source.file==='src/game/routeRadio.js' ? row.display : row.text.de;
            let index=assigned.get(key);
            if(index===undefined){
                index=voices.indexOf(castById.get(row.id));
                if(index<0)index=voices.map((_,i)=>i).sort((a,b)=>counts[a]-counts[b]||total[a]-total[b]||a-b)[0];
                assigned.set(key,index);total[index]++;
            }
            counts[index]++;row.voice=voices[index];
            for(const lang of ['en','de']){
                const key=row.voice+'\n'+row.spoken[lang],previous=recordings[lang].get(key);
                if(previous){row.recordingId??={};row.recordingId[lang]=previous;}
                else recordings[lang].set(key,row.id);
            }
        }
    }
}

// The same performer may encounter a line in several contexts. Always let a
// required reading own the recording before considering optional rival variants.
export function linkPirateRecordings(lines) {
    const banks={en:new Map(),de:new Map()};
    const rows=lines.filter(l=>l.speaker.startsWith('pirate-')&&!l.silent);
    rows.sort((a,b)=>Number(!!a.reuseOnly)-Number(!!b.reuseOnly));
    for(const row of rows)for(const lang of ['en','de']){
        const bank=banks[lang],key=row.speaker+'\n'+row.spoken[lang];
        if(bank.has(key))(row.recordingId??={})[lang]=bank.get(key);
        else bank.set(key,row.id);
    }
}
