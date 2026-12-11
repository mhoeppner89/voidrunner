// Sort the whole picked cast together so tomorrow resumes at the same priority.
export function piratePriority(line) {
    if (line.system && line.source.key.startsWith('MEMORY_LINES.')) return 8;
    if (!line.speaker.startsWith('pirate-')) return 7;
    const event=line.source.key.split('.')[2];
    return ({contact:0,threat:1,taunt:1,gloat:2,pressed:3,surrender:4,plead:5})[event]
        ?? (line.source.key.startsWith('damageShip.sayPilotLine') ? 4 : 6);
}
