// A fight with many scattergun pellets can exceed the SCTP message size a
// browser advertises. Ordered delivery keeps all fragments contiguous.
const CHUNK_CHARS = 8 * 1024;
const MAX_CHARS = 256 * 1024;

export function sendPacket(channel, text) {
    if (typeof text !== 'string' || text.length > MAX_CHARS) throw Error('The game message is too large.');
    if (text.length <= CHUNK_CHARS) {
        channel.send(text);
        return;
    }
    let start = 0;
    while (start < text.length) {
        let end = Math.min(start + CHUNK_CHARS, text.length);
        const last = text.charCodeAt(end - 1);
        if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--;
        channel.send((end === text.length ? '=' : '+') + text.slice(start, end));
        start = end;
    }
}

export function receivePacket(peer, text) {
    if (typeof text !== 'string' || text.length > CHUNK_CHARS + 1) throw Error();
    if (text[0] === '+' || text[0] === '=') {
        // Require full-size leading fragments. This also bounds fragment count
        // and copying work for an incomplete message.
        if (text.length < 2 || (text[0] === '+' && text.length < CHUNK_CHARS) ||
            peer.partial.length + text.length - 1 > MAX_CHARS) throw Error();
        peer.partial += text.slice(1);
        if (text[0] === '+') return null;
        text = peer.partial;
        peer.partial = '';
    } else if (peer.partial) throw Error();
    const object = JSON.parse(text);
    if (!object || typeof object !== 'object' || Array.isArray(object)) throw Error();
    return object;
}

// Negotiated per connection. Each sample is self-contained, so a dropped
// datagram can't strand a delta or resurrect a contact the sensors just lost.
// Keep the field order fixed for version 1. Unknown layouts stay as objects.
const pilotFields = [
    'id','name','team','life','ack','cm','deployTicks','justDeployed','shipId','variant','scale',
    'position','rotation','velocity','angularVelocity','throttle','afterburning','dark',
    'shield','maxShield','hull','maxHull','energy','weaponId','group','missiles','targetId',
    'lockProgress','rack','identifiedByPlayer','scanned',
];
const missileFields = [
    'id','ownerId','targetId','kind','weaponId','launcherId','position','velocity','life','tint','salvo','lostTrack',
];
function layout(fields) {
    const keys=new Set(fields);
    return {
        pack(record){
            for(const key in record)if(!keys.has(key))return record;
            const row=[0];
            for(let i=0;i<fields.length;i++){
                const v=record[fields[i]];
                if(v===undefined)continue;
                row[0]|=1<<i;
                row.push(v);
            }
            return row;
        },
        unpack(row){
            if(!Array.isArray(row))return row;
            const result={},mask=row[0];
            let j=1;
            for(let i=0;i<fields.length;i++)if(mask & (1<<i))result[fields[i]]=row[j++];
            if(j!==row.length)throw Error('Incomplete motion sample');
            return result;
        },
    };
}
const pilots=layout(pilotFields),missiles=layout(missileFields);

export function encodeMotion(message) {
    const s=message.snapshot;
    return JSON.stringify({...message,rows:1,snapshot:{...s,
        actors:s.actors.map(pilots.pack),projectiles:s.projectiles.map(missiles.pack)}});
}

export function expandMotion(message) {
    if(message.rows===1){
        const s=message.snapshot;
        s.actors=s.actors.map(pilots.unpack);
        s.projectiles=s.projectiles.map(missiles.unpack);
        delete message.rows;
    }
    return message;
}
