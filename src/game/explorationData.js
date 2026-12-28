// Authored discoveries use world kilometres. Loot is collected by the normal
// swept-hull/collector mechanic; these records never grant a remote pickup.
import {LOCATIONS} from './data.js';
import {getLanguage} from './i18n.js';
export const explorationText = text => Array.isArray(text) ? text[getLanguage()==='de'?0:1] : text;
const at=(field,offset)=>offset.map((v,i)=>v+LOCATIONS[field].position[i]);
export const FREIGHTER_LOGS = Object.freeze([
 {id:'wake',position:at('shardbelt',[100,-177,-1192]),commodity:'electronics',quantity:1,
  title:['Kestrel Nine · Log 1/3','Kestrel Nine · log 1/3'],
  text:['Sie sind seit Azure hinter uns. Wir haben einen Frachtbehälter im ersten Tunnel abgeworfen. Vielleicht folgen sie dem Signal statt uns. Im Querbruch versuchen wir es noch einmal.','They have followed us since Azure. We dropped a cargo pod in the first tunnel. Perhaps they will follow its signal instead of ours. We will try again in the crosscut.']},
 {id:'silence',position:at('shardbelt',[1114,101,261]),commodity:'medicine',quantity:1,
  title:['Kestrel Nine · Log 2/3','Kestrel Nine · log 2/3'],
  text:['Transponder aus. Die Piraten sind über uns hinweggeflogen, aber ihr Suchschiff kehrt zurück. Wir steigen durch den engen Schacht auf. Nur noch ein Behälter, dann sind unsere falschen Spuren aufgebraucht.','Transponder off. The pirates flew over us, but their search ship is coming back. We are climbing through the narrow shaft. One more pod, then we are out of false trails.']},
 {id:'last-light',position:at('shardbelt',[230,750,931]),commodity:'gold',quantity:1,
  title:['Kestrel Nine · Log 3/3','Kestrel Nine · log 3/3'],
  text:['Sie haben den Antrieb getroffen. Wir kommen noch aus dem Feld, dann treiben wir. Die Crew geht in die Rettungskapseln. Ich lasse den letzten Behälter mit unserer Peilung zurück.','They hit the drive. We can clear the field, then we will be drifting. The crew is taking the escape pods. I am leaving the last pod with our bearing.']},
]);
// Recesses near broken capital hulls. Deliberately off the racing line.
export const GRAVEYARD_CACHES = Object.freeze([
 {id:'carrier',position:at('mourning-line',[-840,889,-1586]),commodity:'electronics',quantity:2},
 {id:'battleship',position:at('mourning-line',[516,-408,1997]),commodity:'gold',quantity:1},
 {id:'cruiser',position:at('mourning-line',[2911,893,-1448]),commodity:'machinery',quantity:2},
]);
export const FREIGHTER_POSITION=at('shardbelt',[12500,4800,-11800]);
export const FREIGHTER_WRECK_ID='wreck-exploration-kestrel-nine';
export const CONVOY_POSITION=at('mourning-line',[3500,500,2100]);
export const explorationLootId=id=>'wreck-exploration-'+id;
export function normalizeExploration(world){
 const raw=world.exploration??{};
 const finalStates=['locked','available','fighting','shared','won'];
 const convoyStates=['unseen','offered','active','rewarded','failed','declined'];
 const known=[...FREIGHTER_LOGS,...GRAVEYARD_CACHES].map(p=>p.id).concat('finale');
 const recovered=[...new Set((Array.isArray(raw.recovered)?raw.recovered:[]).filter(id=>known.includes(id)))];
 const finale=finalStates.includes(raw.finale)?raw.finale:'locked';
 const actors={};
 for(const group of ['salvagers','convoy'])if(Array.isArray(raw.actors?.[group]))actors[group]=raw.actors[group].slice(0,4).filter(a=>a&&typeof a.key==='string'&&Number.isFinite(a.hull)&&Array.isArray(a.position)&&a.position.length===3&&a.position.every(Number.isFinite)).map(a=>({...a}));
 world.exploration={recovered,finale:finale==='locked'&&FREIGHTER_LOGS.every(p=>recovered.includes(p.id))?'available':finale,
  convoy:convoyStates.includes(raw.convoy)?raw.convoy:'unseen',actors,
  convoyDeadline:Number.isFinite(raw.convoyDeadline)?raw.convoyDeadline:0,
  convoyReward:Math.max(0,Math.min(4000,Number(raw.convoyReward)||0))};
 return world.exploration;
}
// The logs can be recovered in any order. Keep the recorded account intact
// and append a separate instruction based on what the pilot has found.
function recoveryHint(state) {
 const remaining = FREIGHTER_LOGS.filter(p=>!state?.recovered?.includes(p.id)).length;
 if (remaining === 1) return ['Flieg in der Shattered Crown dicht an den letzten Frachtbehälter heran, um sein Log zu bergen.',
  'Fly close to the last cargo container in the Shattered Crown to recover its log.'];
 if (remaining) return [`Suche in den Tunneln der Shattered Crown nach den übrigen Frachtbehältern. Noch ${remaining} Logs fehlen.`,
  `Search the tunnels in the Shattered Crown for the remaining cargo containers. You still need ${remaining} logs.`];
 return ['Die Position der Kestrel Nine ist bekannt. Öffne im Flug das Logbuch und wähle unter „Entdeckungen“ die Kestrel Nine als Ziel.',
  'You’ve located the Kestrel Nine. In flight, open the journal and target the wreck under Discoveries.'];
}
function explorationScript(id,save){
 const log=FREIGHTER_LOGS.find(p=>id==='exploration-log-'+p.id);
 if(log){
  const hint = recoveryHint(save?.world.exploration);
  return {start:'log',nodes:{log:{text:log.text.map((line,i)=>line+'\n\n'+hint[i]),next:'@end'}}};
 }
 if(id==='exploration-salvagers')return {start:'offer',nodes:{offer:{
  text:['Hier Sera, Driftglass. Wir haben schon mit der Bergung begonnen. Du suchst offenbar dieselbe Fracht. Mein Angebot: Du nimmst den Reaktor und zwei Barren Gold, wir den Rest. Oder willst du wirklich alles?',
        'Sera, Driftglass. We have already started salvaging here. You seem to be after the same cargo. My offer: you take the reactor and two gold bars, we take the rest. Or do you really want all of it?'],
  choices:[{label:['Abgemacht. Ich nehme den Reaktor und zwei Goldbarren.','Deal. I’ll take the reactor and two gold bars.'],explorationChoice:'share'},{label:['Ich nehme alles. Wenn ihr bleibt, schieße ich.','I’m taking it all. Stay and I’ll open fire.'],explorationChoice:'fight'}]}}};
}
export function explorationJournal(save){
 const state=save.world.exploration;if(!state)return [];
 const logs=FREIGHTER_LOGS.filter(log=>state.recovered.includes(log.id));
 const rows=logs.map(log=>({title:explorationText(log.title),text:explorationText(log.text)}));
 if (state.finale==='locked') {
  if (rows.length) rows.at(-1).text+='\n\n'+explorationText(recoveryHint(state));
  return rows;
 }
 const recovered=state.recovered.includes('finale');
 const status=recovered ? ['Die Fracht der Kestrel Nine ist geborgen.', 'You recovered the cargo from the Kestrel Nine.']
  : state.finale==='shared' ? ['Du hast mit Driftglass geteilt. Hol deinen Anteil am Wrack ab.', 'You agreed to split the cargo with Driftglass. Fly to the wreck to pick up your share.']
  : state.finale==='won' ? ['Die Bergungscrew hat aufgegeben. Hol die Fracht am Wrack ab.', 'The salvage crew is out of the fight. Return to the wreck to collect the cargo.']
  : state.finale==='fighting' ? ['Driftglass verteidigt das Wrack. Schalte beide Bergungsschiffe aus, um an die Fracht zu kommen.',
   'Driftglass is defending the wreck. Disable both salvage ships to reach the cargo.']
  : ['Die Kestrel Nine treibt vor der Shattered Crown in Helios Verge. Visiere das Wrack im Flug an und nähere dich bis auf 450 km.',
   'The Kestrel Nine is adrift outside the Shattered Crown in Helios Verge. Target the wreck in flight and approach within 450 km.'];
 rows.push({title:'Kestrel Nine',text:explorationText(status),action:recovered?undefined:'navigate'});
 return rows;
}

// Adventure dialogue expects strings or {de,en} pairs, never tuple arrays.
export function explorationDialogue(id,save){
 const script=explorationScript(id,save);if(!script)return;
 for(const node of Object.values(script.nodes)){node.text=explorationText(node.text);for(const choice of node.choices??[])choice.label=explorationText(choice.label);}
 return script;
}
