// Read the unexpanded prompt so all destinations share one editorial decision.
import {flightGuidance, makeLine} from '../voice/extract-script.mjs';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const path = relative => new URL(relative, import.meta.url);
const groups = [
    ['First flight', 'map select-vesper thrust target-monitor ship-monitor practice beat-rin rin-won'],
    ['Navigation', 'drive station-dock'],
    ['Vesper approach', 'boost-thrust boost-approach brake'],
    ['Mining', 'mining-range deploy mining'],
    ['Combat', 'select-raider pod'],
    ['Paul’s rescue', 'incoming regroup search rescue-paul talk-paul'],
    ['Carrier flyby', 'carrier-wait cover escape'],
    ['Black box', 'salvage black-box-fight'],
];
const lines=[];
flightGuidance((file,key,speakers,text)=>{
    for(const speaker of [].concat(speakers))lines.push(makeLine(file,key,speaker,text));
});
const byKey = new Map();
for (const {source, speaker, text} of lines) {
    if (!/^(tutorialFlightGuidance|oneTask|flightLesson)\./.test(source.key)) continue;
    const key = source.key.split('.')[1];
    const row = byKey.get(key) ?? {id:source.key, speakers:[], ...text};
    if (row.id!==source.key || row.en!==text.en || row.de!==text.de || !row.en || !row.de)
        throw Error('Check bilingual guidance for '+key);
    row.speakers.push(speaker);
    byKey.set(key,row);
}
const rows = groups.flatMap(([section,keys])=>keys.split(' ').map(key=>{
    const row=byKey.get(key);
    if (!row) throw Error('Unknown or repeated guidance key '+key);
    byKey.delete(key);
    return {section,...row};
}));
if (byKey.size) throw Error('Assign new guidance to a section: '+[...byKey.keys()].join(', '));
const revision=createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0,16);
const portraits={};
for(const [speaker,name] of [['rin','rin-vek'],['paul','pavel-orn']]){
    const file=await readFile(path('../../art/portraits/simplified/'+name+'-hd-v1.webp'));
    portraits[speaker]='data:image/webp;base64,'+file.toString('base64');
}
const source=await readFile(path('tutorial-guidance-review.template.html'),'utf8');
const data=JSON.stringify({revision,rows,portraits}).replaceAll('<','\\u003c');
const out=path('../../output/tutorial-guidance/review.html');
await mkdir(new URL('.',out),{recursive:true});
await writeFile(out,source.replace('/*REVIEW_DATA*/',()=>data));
console.log(rows.length+' bilingual lines in '+fileURLToPath(out));
