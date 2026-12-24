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
function buildBits(fields) {
    const bits = Object.create(null);
    for (let i = 0; i < fields.length; i++) bits[fields[i]] = 1 << i;
    return bits;
}
const pilotBits = buildBits(pilotFields);
const missileBits = buildBits(missileFields);

function packPilot(record, row) {
    let mask = 0;
    for (const key in record) {
        const bit = pilotBits[key];
        if (bit === undefined) return record;
        if (record[key] !== undefined) mask |= bit;
    }
    let len = 1;
    row[0] = mask;
    if (mask & 1) row[len++] = record.id;
    if (mask & 2) row[len++] = record.name;
    if (mask & 4) row[len++] = record.team;
    if (mask & 8) row[len++] = record.life;
    if (mask & 16) row[len++] = record.ack;
    if (mask & 32) row[len++] = record.cm;
    if (mask & 64) row[len++] = record.deployTicks;
    if (mask & 128) row[len++] = record.justDeployed;
    if (mask & 256) row[len++] = record.shipId;
    if (mask & 512) row[len++] = record.variant;
    if (mask & 1024) row[len++] = record.scale;
    if (mask & 2048) row[len++] = record.position;
    if (mask & 4096) row[len++] = record.rotation;
    if (mask & 8192) row[len++] = record.velocity;
    if (mask & 16384) row[len++] = record.angularVelocity;
    if (mask & 32768) row[len++] = record.throttle;
    if (mask & 65536) row[len++] = record.afterburning;
    if (mask & 131072) row[len++] = record.dark;
    if (mask & 262144) row[len++] = record.shield;
    if (mask & 524288) row[len++] = record.maxShield;
    if (mask & 1048576) row[len++] = record.hull;
    if (mask & 2097152) row[len++] = record.maxHull;
    if (mask & 4194304) row[len++] = record.energy;
    if (mask & 8388608) row[len++] = record.weaponId;
    if (mask & 16777216) row[len++] = record.group;
    if (mask & 33554432) row[len++] = record.missiles;
    if (mask & 67108864) row[len++] = record.targetId;
    if (mask & 134217728) row[len++] = record.lockProgress;
    if (mask & 268435456) row[len++] = record.rack;
    if (mask & 536870912) row[len++] = record.identifiedByPlayer;
    if (mask & 1073741824) row[len++] = record.scanned;
    row.length = len;
    return row;
}

function unpackPilot(row) {
    if (!Array.isArray(row)) return row;
    const mask = row[0];
    const result = {};
    let j = 1;
    if (mask & 1) result.id = row[j++];
    if (mask & 2) result.name = row[j++];
    if (mask & 4) result.team = row[j++];
    if (mask & 8) result.life = row[j++];
    if (mask & 16) result.ack = row[j++];
    if (mask & 32) result.cm = row[j++];
    if (mask & 64) result.deployTicks = row[j++];
    if (mask & 128) result.justDeployed = row[j++];
    if (mask & 256) result.shipId = row[j++];
    if (mask & 512) result.variant = row[j++];
    if (mask & 1024) result.scale = row[j++];
    if (mask & 2048) result.position = row[j++];
    if (mask & 4096) result.rotation = row[j++];
    if (mask & 8192) result.velocity = row[j++];
    if (mask & 16384) result.angularVelocity = row[j++];
    if (mask & 32768) result.throttle = row[j++];
    if (mask & 65536) result.afterburning = row[j++];
    if (mask & 131072) result.dark = row[j++];
    if (mask & 262144) result.shield = row[j++];
    if (mask & 524288) result.maxShield = row[j++];
    if (mask & 1048576) result.hull = row[j++];
    if (mask & 2097152) result.maxHull = row[j++];
    if (mask & 4194304) result.energy = row[j++];
    if (mask & 8388608) result.weaponId = row[j++];
    if (mask & 16777216) result.group = row[j++];
    if (mask & 33554432) result.missiles = row[j++];
    if (mask & 67108864) result.targetId = row[j++];
    if (mask & 134217728) result.lockProgress = row[j++];
    if (mask & 268435456) result.rack = row[j++];
    if (mask & 536870912) result.identifiedByPlayer = row[j++];
    if (mask & 1073741824) result.scanned = row[j++];
    if (j !== row.length) throw Error('Incomplete motion sample');
    return result;
}

function packMissile(record, row) {
    let mask = 0;
    for (const key in record) {
        const bit = missileBits[key];
        if (bit === undefined) return record;
        if (record[key] !== undefined) mask |= bit;
    }
    let len = 1;
    row[0] = mask;
    if (mask & 1) row[len++] = record.id;
    if (mask & 2) row[len++] = record.ownerId;
    if (mask & 4) row[len++] = record.targetId;
    if (mask & 8) row[len++] = record.kind;
    if (mask & 16) row[len++] = record.weaponId;
    if (mask & 32) row[len++] = record.launcherId;
    if (mask & 64) row[len++] = record.position;
    if (mask & 128) row[len++] = record.velocity;
    if (mask & 256) row[len++] = record.life;
    if (mask & 512) row[len++] = record.tint;
    if (mask & 1024) row[len++] = record.salvo;
    if (mask & 2048) row[len++] = record.lostTrack;
    row.length = len;
    return row;
}

function unpackMissile(row) {
    if (!Array.isArray(row)) return row;
    const mask = row[0];
    const result = {};
    let j = 1;
    if (mask & 1) result.id = row[j++];
    if (mask & 2) result.ownerId = row[j++];
    if (mask & 4) result.targetId = row[j++];
    if (mask & 8) result.kind = row[j++];
    if (mask & 16) result.weaponId = row[j++];
    if (mask & 32) result.launcherId = row[j++];
    if (mask & 64) result.position = row[j++];
    if (mask & 128) result.velocity = row[j++];
    if (mask & 256) result.life = row[j++];
    if (mask & 512) result.tint = row[j++];
    if (mask & 1024) result.salvo = row[j++];
    if (mask & 2048) result.lostTrack = row[j++];
    if (j !== row.length) throw Error('Incomplete motion sample');
    return result;
}

const pilotRowPool = [];
const missileRowPool = [];
const scratchActors = [];
const scratchProjectiles = [];
let encodingMotion = false;

export function encodeMotion(message) {
    const s = message.snapshot;
    const srcActors = s.actors;
    const srcProjectiles = s.projectiles;
    const reuse = !encodingMotion;
    const actors = reuse ? scratchActors : new Array(srcActors.length);
    const projectiles = reuse ? scratchProjectiles : new Array(srcProjectiles.length);
    if (reuse) encodingMotion = true;
    try {
        actors.length = srcActors.length;
        for (let i = 0; i < srcActors.length; i++) {
            const row = reuse ? (pilotRowPool[i] ??= []) : [];
            actors[i] = packPilot(srcActors[i], row);
        }
        projectiles.length = srcProjectiles.length;
        for (let i = 0; i < srcProjectiles.length; i++) {
            const row = reuse ? (missileRowPool[i] ??= []) : [];
            projectiles[i] = packMissile(srcProjectiles[i], row);
        }
        return JSON.stringify({ ...message, rows: 1, snapshot: { ...s, actors, projectiles } });
    } finally {
        if (reuse) {
            for (let i = 0; i < actors.length; i++) {
                actors[i] = null;
                if (pilotRowPool[i]) pilotRowPool[i].length = 0;
            }
            for (let i = 0; i < projectiles.length; i++) {
                projectiles[i] = null;
                if (missileRowPool[i]) missileRowPool[i].length = 0;
            }
            actors.length = 0;
            projectiles.length = 0;
            encodingMotion = false;
        }
    }
}

export function expandMotion(message) {
    if (message.rows === 1) {
        const s = message.snapshot;
        const actors = s.actors;
        for (let i = 0; i < actors.length; i++) actors[i] = unpackPilot(actors[i]);
        const projectiles = s.projectiles;
        for (let i = 0; i < projectiles.length; i++) projectiles[i] = unpackMissile(projectiles[i]);
        delete message.rows;
    }
    return message;
}
