// Populate a group when its first production bank ships. Auditions alone are private.
export const stockVoicePools = {};
export function voiceFor(pilot, pools=stockVoicePools) {
    if(!pilot)return null;
    if(pilot.storyPersonId)return pilot.storyPersonId;
    const group=pilot.voiceGroup ?? pilot.group ?? (
        pilot.arenaRunWingmanId || pilot.wingman ? 'stock-wing' :
        pilot.faction==='pirates' ? 'stock-pirate-'+(pilot.pilot?.tier??pilot.tier??'novice') :
        pilot.role==='patrol' ? 'stock-patrol-'+pilot.faction : 'stock-traffic');
    const choices=pools[group];
    if(!choices?.length)return null;
    if(choices.includes(pilot.voiceId))return pilot.voiceId;
    let seed=2166136261;
    for(const c of String(pilot.voiceSeed??pilot.seed??pilot.recognitionName??pilot.name??pilot.id))seed=Math.imul(seed^c.charCodeAt(0),16777619);
    return choices[(seed>>>0)%choices.length];
}
