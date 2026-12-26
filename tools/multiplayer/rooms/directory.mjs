// SQLite on the local helper and in a single Durable Object. All changes for
// a request are synchronous, including the hand-off of the last free seat.
const token = () => crypto.randomUUID().replaceAll('-', '');
const fail = (status, message) => { throw Object.assign(Error(message), {status}); };
const nameOf = value => typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0,24) : '';
const signal = value => typeof value === 'string' && /^VR1\.[A-Za-z0-9_-]{1,24000}$/.test(value);
const validKey = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
const full = 'All three guest seats are reserved.';
const closed = 'This room has expired or closed.';
const denied = 'The host declined your request.';
const inactive = 'Guest connection has closed.';

// One IPv6 /64 per hint, including compressed addresses. Never use a
// network match as authorization to exchange connection descriptions.
export function networkPrefix(ip) {
    if (!ip || /[^a-fA-F0-9:.]/.test(ip)) return '';
    if (!ip.includes(':')) return ip;
    const [left,right] = ip.toLowerCase().split('::');
    const words = s => s ? s.split(':') : [];
    const a=words(left), b=words(right);
    if (a.length+b.length>8) return '';
    return [...a,...Array(8-a.length-b.length).fill('0'),...b].slice(0,4)
        .map(n => parseInt(n,16).toString(16)).join(':') + '::/64';
}

export class Directory {
    constructor(exec) {
        this.sql = exec;
        exec(`CREATE TABLE IF NOT EXISTS rooms (
            id TEXT PRIMARY KEY, secret TEXT, code TEXT UNIQUE, network TEXT,
            name TEXT, seats INTEGER, listed INTEGER, seen INTEGER)`);
        exec(`CREATE TABLE IF NOT EXISTS guests (
            id TEXT PRIMARY KEY, room TEXT REFERENCES rooms(id) ON DELETE CASCADE,
            secret TEXT, name TEXT, resume TEXT, status TEXT, offer TEXT, result TEXT, expires INTEGER)`);
        exec('CREATE INDEX IF NOT EXISTS guest_room ON guests(room)');
        exec('CREATE TABLE IF NOT EXISTS attempts (network TEXT PRIMARY KEY, count INTEGER, expires INTEGER)');
    }

    prune(now=Date.now()) {
        this.sql('DELETE FROM rooms WHERE seen <= ?',now-90000);
        this.sql('DELETE FROM guests WHERE expires <= ?',now);
        this.sql('DELETE FROM attempts WHERE expires <= ?',now);
        return this.sql('SELECT 1 FROM rooms UNION ALL SELECT 1 FROM attempts LIMIT 1').length > 0;
    }

    run(body, network, now=Date.now(), address=network) {
        const {sql} = this;
        const {action, id, key} = body;
        if (action === 'list') {
            return {rooms:sql(`SELECT id,name,seats FROM rooms WHERE network=? AND listed=1
                AND seats>0 AND seen>? ORDER BY id LIMIT 12`,network,now-20000)};
        }
        const seats = Number.isInteger(body.seats) && body.seats >= 0 && body.seats <= 3 ? body.seats : 0;
        if (action === 'create') {
            this.prune(now);
            if (sql('SELECT count(*) n FROM rooms')[0].n >= 256 ||
                sql('SELECT count(*) n FROM rooms WHERE network=?',network)[0].n >= 12)
                fail(503,'Room service is full.');
            const room=token(), secret=token();
            let code;
            do {
                code=String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4,'0');
            } while (sql('SELECT 1 FROM rooms WHERE code=?',code).length);
            sql('INSERT INTO rooms VALUES(?,?,?,?,?,?,?,?)',room,secret,code,network,
                nameOf(body.name)||'Host',seats,Number(body.listed===true),now);
            return {room, key:secret, code};
        }
        const joining = action === 'join';
        if (joining) {
            const [limit] = sql('SELECT count FROM attempts WHERE network=? AND expires>?',address,now);
            if (limit?.count >= 20) fail(429,'Too many requests. Wait a minute and try again.');
            sql(`INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(network) DO UPDATE SET
                count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,
                expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END`,address,now+60000,now,now);
        }
        const byCode = joining && typeof body.code === 'string' && /^\d{4}$/.test(body.code);
        const [room] = byCode ? sql('SELECT * FROM rooms WHERE code=?',body.code)
            : validKey(body.room) ? sql('SELECT * FROM rooms WHERE id=?',body.room) : [];
        if (!room || room.seen<=now-90000) {
            if (byCode) fail(404,'No open room has this code. Check the code on the host’s screen.');
            fail(410,closed);
        }
        if (joining) {
            // A rejoin ticket is separate from the game's private seat token.
            const resume = validKey(body.resume) ? body.resume : null;
            if (!resume && (!room.seats || room.seen<=now-20000)) fail(409,room.seats ? closed : full);
            if (sql("SELECT count(*) n FROM guests WHERE room=? AND status IN ('pending','approved','offered') AND expires>?",room.id,now)[0].n >= 5) fail(409,full);
            const guest=token(), secret=token();
            sql('INSERT INTO guests VALUES(?,?,?,?,?,?,NULL,NULL,?)',guest,room.id,secret,nameOf(body.name)||'Pilot',
                resume,'pending',now+60000);
            return {id:guest,key:secret,room:room.id};
        }
        const [guest] = validKey(id) ? sql('SELECT * FROM guests WHERE id=? AND room=? AND expires>?',id,room.id,now) : [];
        if (['read','offer','finish'].includes(action)) {
            if (!guest || guest.secret!==key) fail(403,inactive);
            if (action==='finish') {
                sql('DELETE FROM guests WHERE id=?',id);
                return {};
            }
            if (action==='offer') {
                if (guest.status!=='approved' || !signal(body.offer)) fail(403,inactive);
                sql("UPDATE guests SET status='offered',offer=? WHERE id=?",body.offer,id);
                return {};
            }
            return guest.result ? JSON.parse(guest.result) : {approved:guest.status==='approved'};
        }
        if (room.secret!==key) fail(403,'Only the host can manage this room.');
        if (action==='close') {
            sql('DELETE FROM rooms WHERE id=?',room.id);
            return {};
        }
        if (action==='poll') {
            const listed=Number(body.listed===true);
            if (room.seats!==seats || room.listed!==listed || room.network!==network || room.seen<=now-6000)
                sql('UPDATE rooms SET network=?,seats=?,listed=?,seen=? WHERE id=?',network,seats,listed,now,room.id);
            if (!seats && room.seats)
                sql("UPDATE guests SET status='done',result=?,offer=NULL WHERE room=? AND status IN ('pending','approved','offered') AND resume IS NULL",JSON.stringify({error:full}),room.id);
            return {
                requests:sql("SELECT id,name,resume FROM guests WHERE room=? AND status='pending' AND expires>? ORDER BY rowid",room.id,now),
                offers:sql("SELECT id,name,offer FROM guests WHERE room=? AND status='offered' AND expires>?",room.id,now),
            };
        }
        if (!guest) fail(409,inactive);
        if (action==='approve' && guest.status==='pending' && (room.seats || guest.resume)) {
            // Do not open two connections for the last available seat.
            if (!guest.resume && sql(`SELECT count(*) n FROM guests WHERE room=? AND
                resume IS NULL AND status IN ('approved','offered') AND expires>?`,room.id,now)[0].n >= room.seats)
                fail(409,full);
            sql("UPDATE guests SET status='approved' WHERE id=?",id);
            return {};
        }
        if (action==='decline' && guest.status==='pending') {
            sql("UPDATE guests SET status='done',result=? WHERE id=?",JSON.stringify({error:denied}),id);
            return {};
        }
        if (action==='answer') {
            if (guest.status==='done') return {};
            if (guest.status!=='offered') fail(409,inactive);
            let result;
            if (signal(body.answer)) {
                result={answer:body.answer};
            } else result={error:body.error===full ? full : 'The game connection failed.'};
            sql("UPDATE guests SET status='done',offer=NULL,result=? WHERE id=?",JSON.stringify(result),id);
            return {};
        }
        fail(409,inactive);
    }
}
