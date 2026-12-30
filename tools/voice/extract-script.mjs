import {COMPANION_CALLS} from '../../src/game/companionRadio.js';
import {join} from 'node:path';
import {STORY_LINES} from '../../src/game/storyCampaign.js';
import {BAR_MESSAGES} from '../../src/game/localContracts.js';
import {ADVENTURE_DIALOGUES} from '../../src/game/adventureDialogues.js';
import {TRAVEL_RADIO} from '../../src/game/tutorialRadio.js';
import {TUTORIAL_FLIGHT_LESSONS, TUTORIAL_STEPS, tutorialGuide} from '../../src/game/tutorialCampaign.js';
import {LOCATIONS, MARKET_LOCATION_IDS} from '../../src/game/data.js';
import {goodsAt, marketLine, MARKET_RADIO, MARKET_RUMOURS} from '../../src/game/marketEvents.js';
import {DE_CATALOG} from '../../src/game/i18n-de.js';
import {getLanguage,setLanguage} from '../../src/game/i18n.js';
import {passages,passageRumour} from '../../src/game/passageDiscovery.js';
import {pirateVoicePools,rivalVoices,rivalReading,stockVoicePools} from '../../src/game/shipVoices.js';
import {DEED_LINES} from '../../src/game/worldDeeds.js';
import {PILOT_CUES} from '../../src/game/pilots.js';
import {FREIGHTER_LOGS,explorationDialogue} from '../../src/game/explorationData.js';
import {RUN_WAVES} from '../../src/game/arenaRun.js';
import {author,digest,isMain,optionalJson,readJson,writeJson} from './common.mjs';
import {walk,source,literal,declaration,callName,owner,prop,branches,keyName} from './source.mjs';
import {regularScript} from './regular-script.mjs';
import {CAST,regularId} from '../../src/game/barRegulars.js';
import {distressScript} from './distress-script.mjs';
import {editorial,linkPirateRecordings,splitStock} from './editorial.mjs';
import {writeInventory} from './inventory.mjs';

const aliases = {'rin-vek':'rin','mara-vek':'mara','Rin Vek':'rin','Mara Vek':'mara',Paul:'paul','Ash Moth':'ash-moth','Kestrel Nine':'stock-kestrel',Sera:'sera'};
const pirates = Object.values(pirateVoicePools).flat();
const patrols = ['stock-patrol-concord','stock-patrol-alliance'];
const wing = ['stock-wing','rin','paul'];
const tactical = [...wing,...pirates,...patrols];
const radioScenes = new Set(['combat','ejection','loot','mara-cairn','paul-rescue','paul-farewell','paul-hide','paul-clear','helix-patrol','flight']);
const tidy = s => s.replace(/[^\w.-]+/g,'-').toLowerCase();
export function makeLine(file,key,speaker,value,options={}) {
    const text = typeof value==='string' ? {en:value,de:DE_CATALOG[value]??null}
        : Array.isArray(value) ? {de:value[0],en:value[1]} : {de:value.de,en:value.en};
    if (!text.en || (text.de!=null && typeof text.de!=='string')) throw Error('Invalid text at '+file+'.'+key);
    const flags = [];
    const both = [text.en,text.de].filter(Boolean).join('\n');
    if (/\{(?!ui\.)[^{}]+\}/.test(both)) flags.push('placeholder');
    if (options.device || /\b(desktop|phone|smartphone|keyboard|gamepad|computer|touchscreen|joystick|WASD|arrow keys|tap or click)\b/i.test(both)) flags.push('device');
    if ((options.tutorial || /^(adventureDialogues|tutorialRuntime|tutorialCampaign)$/.test(file))
        && Math.max(...[text.en,text.de??''].map(s=>s.trim().split(/\s+/).length)) >= 40) flags.push('long-tutorial');
    if (!text.de) flags.push('missing-de');
    if (/\((?:static|rauschen)\)|^Automated voice:/im.test(both)) flags.push('stage-direction');
    const hash = Object.fromEntries(Object.entries(text).map(([lang,s])=>[lang,s?digest(s):null]));
    return {id:[speaker,tidy(file),tidy(key)].join('.'),speaker,context:options.context??'radio',
        register:options.urgent?'urgent':'calm',source:{file:'src/game/'+file+'.js',key},text,hash,flags};
}
export function adventureScript(scripts, add) {
    for (const [scene,script] of Object.entries(scripts)) {
        const speaker = scene.startsWith('paul-')?'paul':/^(mara|delivery|debrief)/.test(scene)?'mara':'rin';
        const options = {context:radioScenes.has(scene)?'radio':'station',urgent:['combat','ejection','paul-hide'].includes(scene)};
        for (const [id,node] of Object.entries(script.nodes)) {
            const key = scene+'.nodes.'+id;
            if (node.text) add('adventureDialogues',key+'.text',node.speaker??speaker,node.text,options);
            if (node.noPrologue?.text) add('adventureDialogues',key+'.noPrologue.text',node.speaker??speaker,node.noPrologue.text,options);
        }
    }
}
function leaves(value, path, visit) {
    if (value === undefined) return; // Retired pilot cue. Keep subsequent indices intact.
    if (typeof value==='string') visit(path,value);
    else for (const [k,v] of Object.entries(value)) leaves(v,path+'.'+k,visit);
}
function stationScript(add,cast) {
    const people = new Map();
    const active = Object.values(LOCATIONS).flatMap(loc=>(loc.people??[]).map(p=>({...p,port:loc.id})));
    for (const file of ['data','genericStationPorts','heliosMarch','meridianCore','acheronReach','paleSurvey','redwakeExpanse']) {
        for (const {node} of walk(source(file))) {
            if (node.type!=='ObjectExpression' || !prop(node,'lines') || !prop(node,'id')) continue;
            const authoredID = literal(prop(node,'id')), id=aliases[authoredID]??authoredID;
            const person = active.find(p=>p.id===authoredID);
            const name=literal(prop(node,'name')), role=literal(prop(node,'role'));
            const affiliation=person?.affiliation??prop(node,'portraitFaction')?.value;
            const notes=[role,affiliation,person?.port && LOCATIONS[person.port].name,person?.relationship].filter(Boolean).join(' · ');
            cast[id]={name,notes};
            literal(prop(node,'lines')).forEach((v,i)=>add(file,authoredID+'.lines.'+i,id,v,{context:'station'}));
            if (person) people.set(id,person);
        }
    }
    people.set('paul',{id:'paul',port:'cairn'});
    const station = {context:'station'};
    const responseKeys = new Map();
    for (const {node,parents} of walk(source('ui'))) {
        if (node.type!=='CallExpression' || callName(node)!=='t' || owner(parents)!=='dialogueResponse') continue;
        const text = node.arguments[0]?.value;
        const response = parents.toReversed().find(n=>n.type==='Property');
        if (!text || keyName(response?.key)!=='text') continue;
        if (responseKeys.has(text)) continue;
        const key = 'dialogueResponse.'+responseKeys.size;
        responseKeys.set(text,key);
        for (const [id,p] of people) {
            if (parents.some(n=>n.type==='IfStatement' && n.test.right?.value==='market') && !p.marketTipster) continue;
            add('ui',key,id,text,station);
        }
    }
    const rumourLines=literal(declaration('passageDiscovery','rumourLines'));
    const lang=getLanguage();setLanguage('en');
    try {
        for (const [id,p] of people) for (const route of passages) {
            const save = {world:{discoveredRouteIds:passages.filter(r=>r!==route).map(r=>r.id),npcMemory:{}}};
            if (passageRumour(save,p.port,p)) rumourLines[route.id].forEach((v,i)=>add('passageDiscovery','rumourLines.'+route.id+'.'+i,id,v,station));
        }
    } finally {setLanguage(lang);}
}
function chatterScript(add) {
    for(const [actor,text] of Object.entries(literal(declaration('captainFlight','CAPTAIN_CALLS'))))
        add('captainFlight','arrival',actor,text,{urgent:true});
    for(const [key,text] of Object.entries(literal(declaration('crewFlight','WING_STORY_CALLS'))))
        add('crewFlight','personal.'+key,['wing-a','wing-b'],text,{urgent:true});
    for (const stmt of source('game').body) for (const d of stmt.declarations??[]) {
        const pool=d.id.name;
        if (!pool?.endsWith('_LINES')) continue;
        leaves(literal(d.init),pool,(path,text)=>{
            let who=pirates,urgent=true;
            if (pool.startsWith('PATROL_')) {who=patrols;urgent=/firm|refusal|BUST|ARREST/.test(path);}
            if (pool==='PIRATE_CHASE_LINES') who=pirateVoicePools[path.split('.')[1]];
            if (pool==='TACTICAL_LINES') who=path.includes('.tail.') || path.includes('.saved.') ? wing : tactical;
            if (pool==='RESCUE_GRATITUDE_LINES') {who='stock-traffic';urgent=false;}
            if (pool==='CLAIM_DISPUTE_LINES') who='stock-claimant';
            if (pool==='GOLD_DEMAND_LINES') {
                const seconds=literal(declaration('game','MUG_STANDOFF_SECONDS'));
                text={en:text.replace('{seconds}',seconds),de:DE_CATALOG[text].replace('{seconds}',seconds)};
            }
            add('game',path,who,text,{urgent});
        });
    }
    for (const [temperament,events] of Object.entries(PILOT_CUES)) for (const [event,lines] of Object.entries(events)) {
        const who=temperament==='ace'?pirates:[...pirateVoicePools[temperament],...(event==='greet'?['stock-traffic']:[])];
        leaves(lines,'PILOT_LINES.'+temperament+'.'+event,(path,text)=>add('pilots',path,who,text,{urgent:!['greet','deference','wary'].includes(event)}));
    }
    for (const [event,lines] of Object.entries(literal(declaration('careerMemory','MEMORY_LINES')))) {
        const patrol=['backup','hunter','friendly','cold'].includes(event);
        leaves(lines,'MEMORY_LINES.'+event,(p,t)=>add('careerMemory',p,patrol?patrols:Object.values(rivalVoices),t,{urgent:['backup','hunter','cold','escape','death'].includes(event)}));
    }
    for(const [key,text] of Object.entries(literal(declaration('wingOrders','CAREER_WING_LINES'))))
        add('wingOrders','CAREER_WING_LINES.'+key,['wing-a','wing-b'],text,{urgent:true});
    for(const [key,text] of Object.entries(literal(declaration('squadRadio','SQUAD_RADIO'))))
        add('squadRadio','SQUAD_RADIO.'+key,stockVoicePools['stock-wing'],text,{urgent:true});
    for (const [who,orders] of Object.entries(literal(declaration('wingOrders','WING_REPLIES'))))
        leaves(orders,'WING_REPLIES.'+who,(k,t)=>add('wingOrders',k,who==='rin'?'rin':['paul','stock-wing'],t,{urgent:true}));
    for (const item of TRAVEL_RADIO) add('tutorialRadio','TRAVEL_RADIO.'+item.id,
        item.speaker.includes('traffic control')?'stock-traffic-control':'stock-local-radio',item.text,{display:item.speaker});
}
function marketScript(add) {
    for (const [kind, line] of Object.entries(MARKET_RUMOURS))
        add('marketEvents', 'MARKET_RUMOURS.' + kind, 'stock-traffic', line, {context:'station'});
    for (const [kind, line] of Object.entries(MARKET_RADIO))
        if (kind !== 'convoy') add('marketEvents', 'MARKET_RADIO.' + kind, 'stock-traffic-control', line);
    // Only the convoy request names a commodity. Record each import once.
    const lang = getLanguage();
    try {
        for (const port of MARKET_LOCATION_IDS) {
            const goods = goodsAt(port, 'convoy');
            if (!goods) continue;
            const text = ['de', 'en'].map(language => {
                setLanguage(language);
                return marketLine({kind:'convoy', goods}, 'traffic');
            });
            add('marketEvents', 'MARKET_RADIO.convoy.' + Object.keys(goods)[0], 'stock-traffic-control', text);
        }
    } finally {setLanguage(lang);}
}
function deedScript(add) {
    const regulars = Object.values(LOCATIONS).flatMap(loc => loc.people ?? [])
        .filter(p => p.dockRegular && !p.story).map(p => aliases[p.id] ?? p.id);
    const speakers = {family:['mara','rin'], patron:[...regulars,...CAST.map(regularId)], traffic:'stock-traffic-control',
        pirate:pirates, patrol:'stock-patrol-concord'};
    for (const [channel, pool] of Object.entries(DEED_LINES)) {
        const station = channel === 'family' || channel === 'patron';
        leaves(pool, 'DEED_LINES.' + channel, (key, text) =>
            add('worldDeeds', key, speakers[channel], text, {context:station ? 'station' : 'radio', urgent:channel === 'pirate'}));
    }
}
export function flightGuidance(add) {
    for(const [key,[actor,en,de]] of Object.entries(COMPANION_CALLS))
        add('companionRadio',key,actor,{en,de},{urgent:['draw','dark','help'].includes(key)});
    const guide=(step,key)=>{const name=tutorialGuide(step,key);return aliases[name]??name.toLowerCase();};
    const rescue=new Set(['incoming','regroup','search']);
    const hide=new Set(['cover','escape']);
    for (const {node} of walk(source('tutorialRuntime'))) {
        if (node.type!=='CallExpression'||callName(node)!=='say') continue;
        const key=node.arguments[0]?.value, value=node.arguments[1]?.value;
        if (!key||!value) continue;
        const who=key==='station-dock'?['rin','paul']:
            rescue.has(key)?guide('rescue-paul',key):hide.has(key)?'paul':guide('flight-checks',key);
        add('tutorialRuntime','tutorialFlightGuidance.'+key,who,value,{urgent:hide.has(key)||['pod','select-raider'].includes(key)});
    }
    for (const [key,v] of Object.entries(literal(declaration('tutorialRuntime','oneTask'))))
        add('tutorialRuntime','oneTask.'+key,guide(key,key),v);
    for (const [key,text] of Object.entries(literal(declaration('tutorialRuntime','fieldLessons'))))
        add('tutorialRuntime','fieldLessons.'+key,['coast','hidden','slow','contact'].includes(key)?'paul':'rin',text);
    for (const [who,text] of Object.entries(literal(declaration('tutorialRuntime','praise'))))
        add('tutorialRuntime','praise',who,text,{urgent:true});
    for (const [key,,v] of literal(declaration('tutorialRuntime','hidingConversation')))
        add('tutorialRuntime','hidingConversation.'+key,'paul',v);
    // Input-specific instructions are silent. No cockpit recording should
    // direct a player to controls that are absent on their device.
    for (const l of TUTORIAL_FLIGHT_LESSONS.filter(l=>l.id!=='ship-monitor'))
        add('tutorialCampaign','flightLesson.'+l.id+(l.id==='thrust'?'.hint':''),guide('flight-checks',l.id),l.detail);
    const station = {context:'station'};
    add('tutorialCampaign','fit-pdc.detail','rin',TUTORIAL_STEPS['fit-pdc'].detail,station);
    for (const {node} of walk(declaration('tutorialCampaign','tutorialDialogue'))) {
        if (node.type!=='IfStatement' || node.consequent.type!=='ReturnStatement') continue;
        const test=[...walk(node.test)].map(v=>v.node.value);
        const actor=test.find(s=>['mara-vek','rin-vek','paul'].includes(s));
        if (actor && typeof node.consequent.argument?.value==='string') {
            const key=test.filter(t=>typeof t==='string').join('.');
            add('tutorialCampaign','tutorialDialogue.'+key,aliases[actor]??actor,node.consequent.argument.value,station);
        }
    }
}
function inlineScript(add) {
    for (const file of ['game','tutorialRuntime','campaignWing','arenaRunSession','exploration','arenaSweep','arenaBattle','missions','frigateEncounters']) {
        const seq = new Map();
        for (const {node,parents} of walk(source(file))) {
            if (node.type!=='CallExpression') continue;
            const call=callName(node), caller=owner(parents);
            // The sweep warning keeps its original key when sent once per pilot.
            const method=file==='arenaSweep' && caller==='sweepPilot' && call==='runRadio' ? 'updateArenaSweep' : caller;
            // This notification opens a scripted conversation. Its third-person
            // caller label never enters an NPC dialogue node.
            if (method==='playTutorialBriefing') continue;
            const range=call==='runRadio'||call==='logObjective';
            if (!range && !['playStoryLine','showStoryLine','showPilotLine','sayPilotLine','sayGroupLine'].includes(call)) continue;
            const names=branches(node.arguments[0]);
            const lines=branches(node.arguments[call==='runRadio'?0:1]);
            for (const [i,text] of lines.entries()) {
                let who=names.length===lines.length?[names[i]]:names;
                if (range) who=['stock-range'];
                if (!who.length) who=file==='arenaRunSession'?['stock-wing']:pirates;
                if (typeof text==='string' && /Brigid taking|Convoy under attack/.test(text)) who=['stock-convoy'];
                const key=method+'.'+call, index=seq.get(key)??0;seq.set(key,index+1);
                const urgent=range || ['campaignWing','arenaRunSession'].includes(file) && !method?.includes('powerUp') ||
                    /Mayday|Nice cargo|Watch your line|Hull breach|all right! Drive|under attack|taking heavy fire|Another one!/i.test(text);
                add(file,key+'.'+index,who.map(s=>aliases[s]??s),text,{urgent});
            }
        }
    }
    for (const {node} of walk(source('arenaBattle'))) {
        if (node.type==='VariableDeclarator' && node.id.name==='line' && branches(node.init).length)
            add('arenaBattle','thank.line','stock-convoy',branches(node.init)[0]);
        if (node.type==='Property' && keyName(node.key)==='line') {
            for (const v of branches(node.value)) if (typeof v==='string' && /inbound/i.test(v))
                add('arenaBattle','warning.'+(v.startsWith('Group')?'group':v.startsWith('Hunters')?'hunters':'fighter'),'stock-range',v,{urgent:true});
        }
    }
    for (const [i,wave] of RUN_WAVES.entries()) if (wave.objective) add('arenaRun','wave.'+(i+1)+'.hint','stock-range',wave.hint);
    for (const l of FREIGHTER_LOGS) add('explorationData','FREIGHTER_LOGS.'+l.id,'stock-kestrel',l.text,{urgent:true});
    const lang=getLanguage();
    try {
        const offer=['de','en'].map(l=>{setLanguage(l);return explorationDialogue('exploration-salvagers',{}).nodes.offer.text;});
        add('explorationData','exploration-salvagers.offer','sera',offer);
    } finally {setLanguage(lang);}
}

// Keyed dialogue nodes already have permanent IDs. Unkeyed bark arrays can
// gain or move entries. Match surviving recordings before assigning IDs to
// changed slots, using the checked-in script as the identity record.
export function preservePoolIds(lines, previous=[]) {
    const family = line => line.speaker + '/' + line.source.file + '/' + line.source.key.replace(/\.\d+$/, '.[]');
    const old = Map.groupBy(previous, family);
    for (const [group, rows] of Map.groupBy(lines, family)) {
        const prior = old.get(group);
        if (!group.endsWith('.[]') || !prior?.length) continue;
        const remaining = new Set(prior), assigned = new Set();
        function match(row, entry) {
            if (!entry || !remaining.delete(entry)) return;
            row.id = entry.id;
            assigned.add(row);
        }
        const sameText = (a,b) => a.hash.en===b.hash.en && a.hash.de===b.hash.de;
        for (const row of rows) match(row,prior.find(p=>p.source.key===row.source.key && sameText(p,row)));
        for (const row of rows) if (!assigned.has(row)) match(row,[...remaining].find(p=>sameText(p,row)));
        for (const row of rows) if (!assigned.has(row)) match(row,[...remaining].find(p=>p.source.key===row.source.key));
        const reserved = new Set(prior.map(p=>p.id));
        for (const row of rows) if (!assigned.has(row)) {
            const base = row.id;
            for (let n=1; reserved.has(row.id); n++) row.id=base+'.new-'+n;
            reserved.add(row.id);
        }
    }
    return lines;
}
export async function extract() {
    const cast={}, ids=new Map(), overrides=await readJson(join(author,'overrides.json'));
    function add(file,key,who,value,opts={}) {
        for (const speaker of [].concat(who)) {
            const line=makeLine(file,key,speaker,value,opts);
            if (opts.display) line.display=opts.display;
            if (opts.provider) line.provider=opts.provider;
            const existing=ids.get(line.id);
            if (existing && JSON.stringify(existing)!==JSON.stringify(line)) throw Error('Conflicting source at '+line.id);
            ids.set(line.id,line);
        }
    }
    adventureScript(ADVENTURE_DIALOGUES,add);
    for(const [key,line] of Object.entries(STORY_LINES))
        add('storyCampaign',key,line.speaker,line.text,{context:line.radio?'radio':'station',urgent:['paulWarning','pursuit','demand','cleanup','engines','spool','bayLost','recoverKey'].includes(key)});
    for (const job of BAR_MESSAGES.values()){
        const speaker=aliases[job.personId]??job.personId;
        add('localContracts',job.id+'.briefing',speaker,job.briefing,{context:'station'});
        add('localContracts',job.id+'.answer',speaker,job.answer,{context:'station'});
    }
    const radioProviders={en:'sound',de:'openrouter'};
    for (const [lead,[,text]] of Object.entries(literal(declaration('sideFlights','fragments'))))
        add('sideFlights',lead,'intercept-'+lead,text,{provider:radioProviders});
    for (const {actor,...calls} of Object.values(literal(declaration('approachRadio','APPROACH_CALLS'))))
        for (const [key,text] of Object.entries(calls))
            add('approachRadio',key,actor,text,{provider:radioProviders});
    regularScript(add,cast);
    stationScript(add,cast);chatterScript(add);flightGuidance(add);inlineScript(add);distressScript(add);deedScript(add);marketScript(add);
    const previous=await optionalJson(join(author,'script.json'));
    const lines=preservePoolIds([...ids.values()],previous?.lines && [...new Map(previous.lines.map(l=>[l.templateId??l.id,l.templateId?{...l,id:l.templateId}:l])).values()]);
    const byId=new Map(lines.map(line=>[line.id,line]));
    if (byId.size!==lines.length) throw Error('Duplicate voice IDs');
    for (const [id,{register}] of Object.entries(overrides)) {
        if (!byId.has(id)) throw Error('Unknown voice override '+id);
        if (!['urgent','calm'].includes(register)) throw Error('Invalid register for '+id);
        byId.get(id).register=register;
    }
    lines.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    const edited=lines.flatMap(editorial);
    splitStock(edited,await readJson(join(author,'casting.json')),previous?.lines);
    for (const row of edited) {
        if (!row.speaker.startsWith('pirate-') || !row.source.key.startsWith('MEMORY_LINES.')) continue;
        const [,event,index]=row.source.key.split('.');
        if (+index!==rivalReading(row.speaker,event,row.system)) row.reuseOnly=true;
    }
    linkPirateRecordings(edited);
    return {script:{version:2,lines:edited},cast};
}
if (isMain(import.meta.url)) {
    const {script,cast}=await extract();
    await writeJson(join(author,'script.json'),script);
    await writeInventory(script.lines,cast);
    console.log(script.lines.length+' bilingual speaker lines');
}
