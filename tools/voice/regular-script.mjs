// Take only the NPC side of each conversation. Most nodes are built on
// every visit, even when their choices are still locked by the story.
import {CAST, NAMES, ROLES, RUN_SITE, STAY, regularId, regularState, whereIs, whereNext} from '../../src/game/barRegulars.js';
import {regularConversation} from '../../src/game/barTales.js';
import {createNewSave} from '../../src/game/save.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import {stockVoicePools} from '../../src/game/shipVoices.js';
import {callName, declaration, keyName, literal, owner, prop, source, walk} from './source.mjs';

export function regularScript(add, cast) {
    for (const [key,line] of Object.entries(literal(declaration('barFlight','LINES')))) {
        const voices = stockVoicePools[line.speaker] ?? regularId(line.speaker);
        add('barFlight','LINES.'+key,voices,line,{urgent:['contact','alone','pump','bypass','hurt','wing','hit','lost'].includes(key)});
    }
    const station = (key,id,text) => add('barTales','nodes.'+id,regularId(key),text,{context:'station'});
    const talk = new Map(declaration('barTales','TALK').properties.map(p => [keyName(p.key),literal(prop(p.value,'not'))]));
    // A single start node has many mutually exclusive return greetings.
    // Use the same preserved pool IDs as other unkeyed dialogue variants.
    const greetings = new Map();
    for (const {node,parents} of walk(source('barTales'))) {
        if (node.type !== 'AssignmentExpression' || node.left.name !== 'hello') continue;
        const key = owner(parents);
        for (const {node:call} of walk(node.right)) {
            if (call.type !== 'CallExpression' || callName(call) !== 'T') continue;
            const n = greetings.get(key) ?? 0;
            greetings.set(key,n+1);
            const [en,de] = call.arguments.map(literal);
            station(key,n ? 'greeting.'+n : 'start',{en,de});
        }
    }

    const save = createNewSave(42,{tutorial:false});
    const state = regularState(save);
    const visit = key => regularConversation(save,key,whereIs(save,key)).nodes;
    // Game currency is formatted in the active locale, even inside T().
    const offer = (price, facts) => {
        state.facts = facts;
        const language = getLanguage();
        try {
            setLanguage('de');
            const de = visit('suki').offer.text.de;
            setLanguage('en');
            station('suki','offer.'+price,{en:visit('suki').offer.text.en,de});
        } finally { setLanguage(language); }
    };
    for (const key of CAST) {
        cast[regularId(key)] = {name:NAMES[key],notes:ROLES[key]+' · Helios Verge'};
        for (const [id,node] of Object.entries(visit(key))) {
            if (node.silent || ['start','bye','offer'].includes(id)) continue;
            if (id.startsWith('talk-') && talk.get(id.slice(5)).includes(key)) continue;
            station(key,id,node.text);
        }
    }
    save.player.credits=0;
    station('gage','stakes.poor',visit('gage').stakes.text);
    save.player.credits=4000;
    state.wager.purse=0;
    station('gage','stakes.empty',visit('gage').stakes.text);
    offer('full',{});
    offer('cut',{'pump-sold':0});

    // Only the three fixed tips are speech. Live markets, fleet counts and
    // generated names are readouts. Never record their labels or prices.
    state.facts={'suki-raids':0};
    state.wager.n=1;
    save.world.npcMemory=Object.fromEntries(CAST.map(k=>[regularId(k),{met:true,metAt:0}]));
    const pearl=visit('pearl');
    for (const id of ['sheet','filters','tell']) station('pearl','tip-'+id,pearl['tip-'+id].text);
    station('pearl','tips.open',pearl.tips.text);
    state.facts['pearl-truth']=0;
    station('pearl','tips.friend',visit('pearl').tips.text);

    // Enumerate the actual routes, including people who stop moving,
    // switch to the Marigold's route or wait at the jump point.
    for (const facts of [[],['pearl-truth'],['run-lost'],['cass-caught'],['cass-suki'],
        ['run-accepted'],['run-accepted','cass-suki'],['pearl-truth','cass-suki']]) {
        state.facts=Object.fromEntries(facts.map(f=>[f,0]));
        for (let i=0;i<4;i++) {
            save.world.time=i*STAY;
            for (const key of CAST) {
                const port=whereIs(save,key);
                if (port===RUN_SITE) continue;
                const nodes=visit(key);
                if (nodes.bye) station(key,'bye.'+whereNext(save,key),nodes.bye.text);
                if (!nodes.seek) continue;
                station(key,'seek',nodes.seek.text);
                for (const other of CAST) if (other!==key) {
                    const at=whereIs(save,other);
                    const route=at===port?'here':at+'.'+(whereNext(save,other)??'stay');
                    station(key,'seek-'+other+'.'+route,nodes['seek-'+other].text);
                }
            }
        }
    }
}
