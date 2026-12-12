import {SKIRMISH_THANKS} from '../../src/game/routeRadio.js';
import {stockVoicePools} from '../../src/game/shipVoices.js';
import {DISTRESS_VARIANTS, DISTRESS_INTERCEPTS, distressDialogue} from '../../src/game/distressData.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import {createNewSave} from '../../src/game/save.js';
import {declaration, literal, walk, source, callName, branches, owner} from './source.mjs';

const crew = 'stock-distress';
const pirate = 'stock-false-distress';
const quoted = value => Array.from(value.matchAll(/[„“]([^„“”]+?)[“”](?=\s|$)/g), m => m[1]);

export function distressScript(add) {
    const row = (key, text, urgent=false, speaker=crew, caller) =>
        add('distressData', key, speaker, text, {urgent, display:caller});
    DISTRESS_INTERCEPTS.forEach((v,i) => row('intercepts.' + i, v, true, pirate));
    const arrivals = literal(declaration('distressData','ARRIVAL_LINES'));
    for (const variant of DISTRESS_VARIANTS) {
        variant.setups.forEach((setup,index) => {
            const id = variant.id + '.' + index;
            if (setup.radio) {
                for (const [cue, line] of Object.entries(setup.radio)) add('routeRadio', id+'.'+cue, crew, line, {display:setup.caller});
                return;
            }
            const speaker = variant.id==='trap' ? pirate : crew;
            row(id+'.signal', setup.signal, /^(convoy|wreck|debris)$/.test(variant.id), speaker, setup.caller);
            if (setup.recorder) row(id+'.recorder', setup.recorder, true, crew, setup.caller);
            if (variant.id!=='wreck') row(id+'.arrival', arrivals[variant.id][index].map(s => quoted(s)[0]), variant.id==='convoy', speaker, setup.caller);
            for (const [k,v] of Object.entries(setup.endings)) if (v.farewell) row(id+'.endings.'+k+'.farewell',v.farewell,false,speaker,setup.caller);
        });
    }

    // A surviving pilot speaks in the actual ship's voice.
    for (const [side, group] of [['concord','stock-patrol-concord'], ['pirates','stock-pirate-steady']])
        add('routeRadio', 'skirmish.thanks.'+side, stockVoicePools[group], SKIRMISH_THANKS[side]);

    // Exercise both halves of conditional speech. Sentinel values in the
    // simulated save are restored to placeholders before entering the script.
    const save = createNewSave(17);
    const original = getLanguage();
    function scene(variant, key, edit=()=>{}, select=val=>val, options={}) {
        const setup = DISTRESS_VARIANTS.find(v=>v.id===variant).setups[options.setup??0];
        const active = {id:'voice',variant,setup:options.setup??0, position:[0,0,0], phase:'involved',
            progress:{}, caller:'{caller}', actors:[]};
        save.world.distress = {active};
        save.world.combatWrecks = {};
        save.player.position = [0,0,0]; save.player.energy = 789; save.player.cargo = {};
        edit(active, save, setup);
        try {
            const pair = ['de','en'].map(lang=>{
                setLanguage(lang);
                const script = distressDialogue('voice',save);
                const value = select(script.nodes[options.node??'main'].text,lang,setup);
                if (!value) throw Error('Missing distress dialogue ' + key);
                return value;
            });
            row('dialogue.'+variant+'.'+key,pair,options.urgent,options.speaker);
        } finally {setLanguage(original);}
    }
    const last = text=>text.split('\n\n').at(-1);
    const words = text=>quoted(text)[0];
    const urgent = {urgent:true};
    scene('convoy','weak',(a,s)=>{s.player.position=[3000,0,0];});
    scene('convoy','betrayed',a=>{a.progress.betrayed=true;},words);
    for (const [key,count] of [['unknown',0],['partial',1],['all',2]]) {
        scene('convoy',key,a=>{a.actors=Array.from({length:count},()=>({role:'trader',hull:50}));},
            text=>words(text).replace(/(We are down to |Wir sind nur noch |We are still |Wir sind noch )\d+/,'$1{safe}').replace(/( of | von )\d+/,'$1{total}'),urgent);
    }
    scene('trap','exposed',a=>{a.progress.exposed=true;},words,{urgent:true,speaker:pirate});
    for (const enough of [true,false]) {
        scene('power',enough?'charged':'low',(a,s)=>{s.player.energy=enough?789:3;},
            (v,lang,setup)=>last(v).replace(enough?'789':'3','{charge}').replace(String(setup.energy),'{energy}'));
        for (const i of [0,1]) scene('disabled',(enough?'supplied':'short')+'.'+i,(a,s)=>{s.player.cargo.machinery=enough?10:0;},
            (v,lang,setup)=>setup.parts===1 ? last(v) : last(v).replace(lang==='de'&&setup.parts===2?'zwei':String(setup.parts),'{parts}'),{setup:i});
    }
    for (const joined of [true,false]) scene('debris',joined?'joined':'waiting',a=>{a.progress={joinedAt:joined?1:0,escortHull:.73};},
        v=>words(v).replace('73%','{hull}%').replace(/\d+:\d\d/,'{clock}'),urgent);
    for (const [key,mode] of [['floating',0],['aboard',1],['missing',2]]) scene('jettison',key,(a,s,setup)=>{
        if (mode===0) s.world.combatWrecks.w={distressEventId:'voice',contents:[{quantity:1}]};
        if (mode===1) for (const item of setup.containers) s.player.cargo[item.commodity]=item.quantity;
    },words);
    scene('jettison','full',(a,s)=>{a.phase='discovered'; s.player.cargo.ore=10000;},last);
    for (const variant of ['debris','jettison','dispute']) scene(variant,'scene-tail',a=>{a.phase='discovered';},last);
    scene('dispute','backed',()=>{},(v,lang,setup)=>words(v).replace(setup.actors.find(a=>a.key===setup.rival).name,'{enemy}'),urgent);
    for (const i of [0,1]) scene('dispute','account.'+i,a=>{a.phase='discovered';},v=>quoted(v)[i],{node:'accounts'});

    const counts = new Map();
    for (const {node,parents} of walk(source('distressEvents'))) {
        if (node.type!=='CallExpression' || !['playDistressLine','showStoryLine','showPilotLine'].includes(callName(node))) continue;
        const method = owner(parents);
        const choice = parents.filter(n=>n.type==='SwitchCase').at(-1)?.test?.value;
        const stem = [method,choice,callName(node)].filter(Boolean).join('.');
        for (const pair of branches(node.arguments[1])) {
            const index = counts.get(stem)??0; counts.set(stem,index+1);
            const hostile = choice==='expose' || pair[1]==='Clever pilot. Too clever.' || pair[1]==='You should have kept flying.';
            add('distressEvents',stem+'.'+index,hostile?pirate:crew,pair,{urgent:hostile || choice==='help' || /front|storm|seconds|metal|too wide/i.test(pair[1])});
        }
    }
}
