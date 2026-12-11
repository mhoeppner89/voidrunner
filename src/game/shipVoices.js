import {t} from './i18n.js';

// Casting stays stable as new recordings are packaged on later production days.
export const pirateVoicePools = {
    aggressive: ['pirate-novice-a', 'pirate-veteran-a', 'pirate-aggressive-c'],
    flamboyant: ['pirate-novice-b', 'pirate-ace-b', 'pirate-flamboyant-c'],
    steady: ['pirate-veteran-b', 'pirate-ace-a', 'pirate-steady-c'],
    timid: ['pirate-timid-a', 'pirate-timid-b', 'pirate-timid-c'],
};
export const rivalVoices = {
    aggressive: 'pirate-veteran-a', flamboyant: 'pirate-ace-b',
    steady: 'pirate-veteran-b', timid: 'pirate-timid-a',
};
// One guaranteed reading per situation. The other readings can be used as
// soon as an existing take in this actor's voice is available.
export function rivalReading(voice, event, system = '') {
    if (voice === rivalVoices.aggressive) return ({death: 2, drive: 1, guns: 1})[event] ?? 0;
    if (voice === rivalVoices.steady || voice === rivalVoices.flamboyant)
        return event === 'death' || event === 'escape' ? 1 : 0;
    if (voice === rivalVoices.timid) {
        let n = 0;
        for (const c of system) n += c.charCodeAt(0);
        return n % 3;
    }
}
export const stockVoicePools = {
    ...Object.fromEntries(Object.entries(pirateVoicePools).map(([type, voices])=>['stock-pirate-'+type, voices])),
    'stock-false-distress':['pirate-veteran-a','pirate-veteran-b','pirate-ace-b'],
    'stock-patrol-concord':['concord-a','concord-b'],
    'stock-patrol-alliance':['alliance-a','alliance-b'],
    'stock-distress':['civil-a','civil-b','civil-c','civil-d'],
    'stock-convoy':['civil-a','civil-b'],
    'stock-claimant':['civil-a','civil-c'],
    'stock-kestrel':['civil-d'],
    'stock-traffic-control':['announcer-a','announcer-b'],
    'stock-local-radio':['announcer-a','announcer-b'],
    'stock-range':['announcer-a','announcer-b'],
    'stock-traffic':['announcer-b'],
    'stock-wing':['wing-a','wing-b'],
};
export function voiceFor(pilot, pools=stockVoicePools) {
    if(!pilot)return null;
    if(pilot.storyPersonId)return pilot.storyPersonId;
    if(pilot.voiceId==='sera' || pilot.voiceId==='ash-moth' || pilot.voiceId==='paul' || pilot.voiceId==='rin')return pilot.voiceId;
    const group=pilot.voiceGroup ?? pilot.group ?? (
        pilot.arenaRunWingmanId || pilot.wingman ? 'stock-wing' :
        pilot.faction==='pirates' ? 'stock-pirate-'+(pilot.pilot?.temperament??pilot.temperament??'steady') :
        pilot.role==='patrol' ? 'stock-patrol-'+pilot.faction : 'stock-traffic');
    const choices=pools[group];
    if(!choices?.length)return null;
    if(choices.includes(pilot.voiceId))return pilot.voiceId;
    let seed=2166136261;
    for(const c of String(pilot.voiceSeed??pilot.seed??pilot.recognitionName??pilot.name??pilot.id))seed=Math.imul(seed^c.charCodeAt(0),16777619);
    return choices[(seed>>>0)%choices.length];
}

// Keep the original seeded draw and try equivalent lines in that same bark pool.
export function voicedIndex(channel,ship,lines,start,params) {
    const texts=channel?.barkTexts?.get(ship?.voiceId);
    if(!texts)return start;
    for(let i=0;i<lines.length;i++){
        const index=(start+i)%lines.length;
        if(texts.has(t(lines[index],params)))return index;
    }
    return start;
}
