import {join} from 'node:path';
import {atomic,author,output,readJson} from './common.mjs';

const stockNotes = {
    'traffic':'Independent civilian traffic. Freighters report their cargo on approach.',
    'traffic-control':'Approach controllers give directions and clear working traffic.',
    'local-radio':'Regional broadcasts from survey crews, local stations and salvage operators.',
    'wing':'Hired wing pilots acknowledge orders and call threats during fights.',
    'range':'Arena range control calls waves, objectives and sweep timers.',
    'false-distress':'A pirate poses as a civilian to lure a ship off its route.',
    'distress':'Crews of damaged transports, prospectors and salvage operations. Recorded calls can outlive their crew.',
    'kestrel':'The Kestrel Nine crew leave three recordings while trying to shake a pursuing ship.',
    'convoy':'A freighter captain directs escorts and calls when the ship jumps clear.',
    'claimant':'A rival miner claims the seam and warns the pilot off.',
};
const characterNotes = {
    'ada-vek':'Lanewright engineer aboard the hostile ship. Heard on the Wanderer recording.',
    'aron-vek':'Lanewright engineer asking the flagship for cover.',
    'concord-flagship':'Fleet officer answering the Wanderer during the battle at Helios.',
    'tamsin-orl':'Night clerk at Gatehouse Twelve. Compares the gate relay log with the copy.',
    'mother-ione':'Elder of the Listeners at Unmoored. Keeps the night receivers.',
    rin:'The pilot’s sister. She flies the Valkyrie, teaches the pilot to fly and fights alongside them. She is looking for their missing parents.',
    mara:'Helix bartender and rumour broker. She kept the key to the mother’s Hestia and takes the recorder for decoding. She is the pilot’s maternal aunt.',
    paul:'An experienced salvage pilot aboard the Freya. He repays a rescue by flying escort. His drones repair allied ships and he remembers the Concord carrier in service.',
    sera:'Speaks for the Driftglass salvage crew. Offers a share of the Kestrel Nine cargo and expects the pilot to honour the deal.',
    'ash-moth':'A prologue raider demanding the pilot’s ore. Threatens to take it by force.',
    wanderer:'Guidance attributed to the Wanderer during the pilot’s solo survey.',
};
export const grouped = lines => Map.groupBy(lines,l=>l.speaker);
export function details(id,cast,casting) {
    const group=id.replace(/^stock-/,'');
    const name=casting[id]?.name??cast[id]?.name??group.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ');
    const notes=characterNotes[id]??cast[id]?.notes??stockNotes[group]??(group.startsWith('pirate-')?
        'Red Talon raiders. Temperament determines their threats, surrender and reaction to damage. Experienced rivals remember earlier fights.':
        'Jurisdiction patrol pilots exchange hails, inspect cargo, enforce warrants and provide backup.');
    return {name,notes};
}
export function summary(pool) {
    return {en:pool.filter(l=>l.text.en).length,de:pool.filter(l=>l.text.de).length,
        calm:pool.filter(l=>l.register==='calm').length,urgent:pool.filter(l=>l.register==='urgent').length,flagged:pool.filter(l=>l.flags.length).length};
}
export async function writeInventory(lines,cast) {
    const casting=await readJson(join(author,'casting.json'));
    const out=['# Voidrunner voice cast','','Counts are per speaker and source cue. Shared lines appear under each eligible speaker. Examples come from the English script. Age and gender are left open where the game gives no cue.'];
    for (const stock of [false,true]) {
        out.push('',stock?'## Seeded stock voices':'## Named speakers and ship guidance','');
        if(stock)out.push('Each group shares its lines across its assigned voices.','');
        for (const [id,pool] of grouped(lines)) {
            if (id.startsWith('stock-')!==stock) continue;
            const {name,notes}=details(id,cast,casting);
            const n=summary(pool), displays=[...new Set(pool.map(l=>l.display).filter(Boolean))];
            out.push('### '+name+' · `'+id+'`','',notes,
                ...(casting[id]?['','Casting direction '+casting[id].description]:[]),
                ...(displays.length?['','Also displayed as '+displays.join(', ')]:[]),
                '',`${n.en} EN · ${n.de} DE · ${n.calm} calm · ${n.urgent} urgent · ${n.flagged} flagged · ${[...new Set(pool.map(l=>l.context))].join(' and ')}`,'');
            const distinct=[...new Set(pool.map(l=>l.text.en))];
            const count=Math.min(6,distinct.length);
            for (let i=0;i<count;i++) out.push('- '+distinct[count===1?0:Math.round(i*(distinct.length-1)/(count-1))]);
        }
    }
    await atomic(join(output,'cast.md'),out.join('\n')+'\n');
}
