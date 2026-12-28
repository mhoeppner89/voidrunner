// One writer per guest and round. The ordered stream defines IDs and births.
// Every datagram contains a complete roster, poses and list of surviving
// ordnance. There are no deltas against a previous (possibly lost) pose.
// Steady state has one ordered update per tick at most. A new stream
// needs its full state and motion *before* clients can attach any effects.
export function sendSquadFrame(link,peer,v,round,view,events,reset){
    const {motion,reliable,wake}=view;
    // Keep private cockpit notices out of other pilots' ordered streams.
    if(events.some(e=>e.to!=null&&e.to!==view.id))events=events.filter(e=>e.to==null||e.to===view.id);
    if(reset){
        link.send(peer,{v,type:'squad-sync',round,reset:true,wake,d:reliable});
        link.send(peer,{v,type:'squad-frame',round,data:motion});
        if(events.length)link.send(peer,{v,type:'events',round,events});
    }else{
        if(reliable||events.length)link.send(peer,{v,type:'squad-sync',round,d:reliable,e:events.length?events:undefined});
        link.send(peer,{v,type:'squad-frame',round,data:motion},{latest:true});
    }
}
const MAX_ACTORS=64, MAX_SHOTS=2048, MAX_FRAME=65532, MAX_NAMES=65534;
// LE header: stream u32, tick u32, viewer u16, actors u8, shots u16,
// actor revision u32. A delayed pre-wake frame can't claim new definitions.
const HEADER=17, BIRTH=28, NONE=65535;
const dynamic=new Set(['position','rotation','velocity','throttle','hull','shield','afterburning','dark',
    'poweredDown','justDeployed','targetId','deployTicks','angularVelocity','energy','ack','cm','lockProgress','rescue',
    'damageMask','targetPart','revives','knockedOut','group']);
const quant=(v,scale,lo,hi)=>Math.min(hi,Math.max(lo,Math.round((v??0)*scale)));
const byte=v=>quant(v,255,0,255);
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const name=v=>typeof v==='string' && v.length>0 && v.length<=256;
const record=v=>v && typeof v==='object' && !Array.isArray(v);
const guided=shot=>!!shot.launcherId || shot.kind==='missile' || shot.kind==='rocket' || shot.kind==='flak' || shot.kind==='torpedo';
let nextStream=Date.now()>>>0;

function putPosition(view,p,v) {
    for(let i=0;i<3;i++)view.setFloat32(p+i*4,v[i],true);
}
function getPosition(view,p) {
    const x=view.getFloat32(p,true),y=view.getFloat32(p+4,true),z=view.getFloat32(p+8,true);
    if(!Number.isFinite(x+y+z))throw Error('Invalid position');
    return [x,y,z];
}
function putVelocity(view,p,v,scale=16) {
    for(let i=0;i<3;i++)view.setInt16(p+i*2,quant(v[i],scale,-32768,32767),true);
}
function getVelocity(view,p,scale=16) {
    return [view.getInt16(p,true)/scale,view.getInt16(p+2,true)/scale,view.getInt16(p+4,true)/scale];
}

// Choose the sign that makes the omitted component positive. Each of the
// three remaining components lies in [-1/sqrt(2),1/sqrt(2)].
const ROOT=511*Math.SQRT2;
function rotationBits(q) {
    let largest=0;
    for(let i=1;i<4;i++)if(Math.abs(q[i])>Math.abs(q[largest]))largest=i;
    const sign=q[largest]<0?-ROOT:ROOT;
    let bits=largest;
    for(let i=0;i<4;i++)if(i!==largest)bits=bits<<10 | (511+quant(q[i],sign,-511,511));
    return bits;
}
function quaternion(bits) {
    const omitted=bits>>>30, q=[0,0,0,0];
    let sum=0;
    for(let i=3;i>=0;i--)if(i!==omitted){
        const n=((bits&1023)-511)/ROOT;
        q[i]=n;sum+=n*n;bits>>>=10;
    }
    if(sum>.76)throw Error('Invalid rotation');
    q[omitted]=Math.sqrt(1-sum);
    return q;
}

// Compare only definition fields. Rebuilt arrays of turret kinds, paint
// records and unchanged rack values must not turn into 20 Hz JSON updates.
function same(a,b) {
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    for(const k in a)if(!same(a[k],b[k]))return false;
    for(const k in b)if(!(k in a))return false;
    return true;
}
// Common definition keys are implied by a bit set. Extra and future
// fields stay named, so a custom livery or loadout survives unchanged.
const actorKeys=['id','name','shipId','hullId','variant','life','scale','team','maxHull','maxShield',
    'arenaRunEnemy','faction','role','voiceId','turretKinds','capitalClass','arenaAlly','arenaLaunched',
    'arenaRunWingman','livery','lockTargetId','locked','lockCue','capitalMountHull','capitalAttack','rack','missiles'];
const gunKeys=['kind','ownerId','weaponId','launcherId','tint','mountId'];
const knownActors=new Set(actorKeys);
function pack(fields,keys){
    const row=[0];
    for(let i=0;i<keys.length;i++){
        const value=fields[keys[i]];
        if(value!==undefined){row[0]|=1<<i;row.push(value);}
    }
    if(keys===actorKeys){
        let extra;
        for(const k in fields)if(!knownActors.has(k))(extra??={})[k]=fields[k];
        if(extra)row.push(extra);
    }
    return row;
}
function unpack(row,keys){
    if(!Array.isArray(row)||!integer(row[0],(1<<keys.length)-1))throw Error('Invalid squadron definition');
    const fields={};
    let p=1;
    for(let i=0;i<keys.length;i++)if(row[0]&(1<<i))fields[keys[i]]=row[p++];
    if(p===row.length)return fields;
    if(keys===actorKeys&&p+1===row.length&&record(row[p]))return {...fields,...row[p]};
    throw Error('Incomplete squadron definition');
}

// A lock or subsystem change only replaces the changed fields. Definitions
// follow the ordered channel, so this never depends on a previous datagram.
function writeDefinition(actor,old,id,delta,actors) {
    let patch,removed;
    for(const k in actor){
        if(dynamic.has(k)||actor[k]===undefined||old&&same(actor[k],old[k]))continue;
        (patch??={})[k]=actor[k];
    }
    if(old)for(const k in old)if(actor[k]===undefined)(removed??=[]).push(k);
    if(!patch&&!removed)return;
    const values=patch?structuredClone(patch):{};
    const next=old?{...old,...values}:values;
    if(removed)for(const k of removed)delete next[k];
    actors.set(id,next);
    const row=pack(values,actorKeys);
    (delta.a??=[]).push(removed?[id,row,removed]:[id,row]);
}

// Fighter IDs are normally below 255, even across several reinforcement
// waves. Keep a wide escape for long sessions and explicit null targets.
function putRef(v,p,id){
    if(id<255){v.setUint8(p,id);return p+1;}
    v.setUint8(p,255);v.setUint16(p+1,id,true);return p+3;
}
function getRef(v,p){
    const first=v.getUint8(p);
    if(first!==255)return first;
    const wide=v.getUint16(p+1,true);
    if(wide<255)throw Error('Invalid squadron ID');
    return wide;
}

// The first ship is an absolute Float32 origin for this frame alone.
// Nearby coordinates usually differ in only the bottom two or three bytes.
// Transmit signed differences of the bit patterns, preserving every float
// exactly even across exponent boundaries and world-space origin crossings.
const scratch=new DataView(new ArrayBuffer(4));
function putActorPosition(v,p,xyz,base){
    if(!base){putPosition(v,p,xyz);return p+12;}
    const tag=p++;
    let mask=0;
    for(let i=0;i<3;i++){
        v.setFloat32(p,xyz[i],true);
        const diff=(v.getInt32(p,true)-v.getInt32(base+4*i,true))|0;
        const n=diff===0?0:(diff<<16>>16)===diff?2:(diff<<8>>8)===diff?3:4;
        if(n)v.setInt32(p,diff,true);
        mask|=(n?n-1:0)<<(2*i);
        p+=n;
    }
    v.setUint8(tag,mask);
    return p;
}
function readActorPosition(v,p,a,base){
    if(!base){a.position=getPosition(v,p);return p+12;}
    const mask=v.getUint8(p++),pos=a.position=[0,0,0];
    if(mask>63)throw Error('Invalid position width');
    for(let i=0;i<3;i++){
        const code=(mask>>>(2*i))&3;
        const diff=code===0?0:code===1?v.getInt16(p,true):code===2?v.getInt32(p,true)<<8>>8:v.getInt32(p,true);
        scratch.setInt32(0,v.getInt32(base+4*i,true)+diff,true);
        pos[i]=scratch.getFloat32(0,true);
        if(code)p+=code+1;
    }
    if(!Number.isFinite(pos[0]+pos[1]+pos[2]))throw Error('Invalid position');
    return p;
}
function writeActor(v,p,a,target,viewer,base) {
    p=putActorPosition(v,p,a.position,base);
    v.setUint32(p,rotationBits(a.rotation),true);
    putVelocity(v,p+4,a.velocity);
    // Keep a surviving pilot or a sliver of shield distinct from zero.
    v.setUint8(p+10,a.hull>0?Math.max(1,byte(a.hull/(a.maxHull||1))):0);
    v.setUint8(p+11,a.shield>0?Math.max(1,byte(a.shield/(a.maxShield||1))):0);
    v.setUint8(p+12,byte(Math.abs(a.throttle)));
    // The pilot flag implies zero rescue progress and zero revives until
    // either counter changes. NPCs have neither field.
    const extra=(a.damageMask!=null?1:0)|(a.targetPart!=null?2:0)|(a.rescue?4:0)|
        (a.revives?8:0)|(a.knockedOut!=null?16:0)|(a.knockedOut?32:0)|(Math.max(0,GROUP.indexOf(a.group))<<6);
    v.setUint8(p+13,(a.afterburning?1:0)|(a.dark?2:0)|(a.poweredDown?4:0)|(a.justDeployed?8:0)|
        (a.deployTicks?16:0)|(target?32:0)|(a.throttle<0?64:0)|(extra?128:0));
    p+=14;
    if(a.deployTicks){v.setUint16(p,a.deployTicks,true);p+=2;}
    if(target)p=putRef(v,p,target);
    if(extra){
        v.setUint8(p++,extra);
        if(extra&1){v.setUint32(p,a.damageMask,true);p+=4;}
        if(extra&2){v.setInt16(p,a.targetPart,true);p+=2;}
        if(extra&4)v.setUint8(p++,byte(a.rescue));
        if(extra&8)v.setUint8(p++,a.revives);
    }
    if(viewer){
        // Full health values and the input acknowledgement feed reconciliation.
        putVelocity(v,p,a.angularVelocity??ZERO,4096);
        v.setInt32(p+6,a.ack??-1,true);
        v.setFloat32(p+10,a.hull,true);v.setFloat32(p+14,a.shield,true);
        v.setFloat32(p+18,a.energy??0,true);
        v.setUint16(p+22,quant(a.cm,1000,0,65535),true);
        v.setUint8(p+24,byte(a.lockProgress));
        p+=25;
    }
    return p;
}
const ZERO=[0,0,0], GROUP=[undefined,'A','B','ALL'];
function readActor(v,p,a,names,viewer,base) {
    p=readActorPosition(v,p,a,base);
    a.rotation=quaternion(v.getUint32(p,true));
    a.velocity=getVelocity(v,p+4);
    a.hull=v.getUint8(p+10)*(a.maxHull||1)/255;
    a.shield=v.getUint8(p+11)*(a.maxShield||1)/255;
    const flags=v.getUint8(p+13);
    a.throttle=v.getUint8(p+12)/(flags&64?-255:255);
    a.afterburning=!!(flags&1);a.dark=!!(flags&2);
    a.poweredDown=!!(flags&4);a.justDeployed=!!(flags&8);
    p+=14;
    a.deployTicks=flags&16?v.getUint16(p,true):0;
    if(flags&16)p+=2;
    if(flags&32){const id=getRef(v,p);a.targetId=id===NONE?null:names[id];p+=id<255?1:3;}
    if(flags&128){
        const extra=v.getUint8(p++);
        if(extra&1){a.damageMask=v.getUint32(p,true);p+=4;}
        if(extra&2){a.targetPart=v.getInt16(p,true);p+=2;}
        if(extra&4)a.rescue=v.getUint8(p++)/255;
        if(extra&8)a.revives=v.getUint8(p++);
        if(extra&16){
            a.knockedOut=!!(extra&32);
            a.rescue??=0;a.revives??=0;
        }
        if(extra>>>6)a.group=GROUP[extra>>>6];
    }
    if(viewer){
        a.angularVelocity=getVelocity(v,p,4096);
        a.ack=v.getInt32(p+6,true);
        a.hull=v.getFloat32(p+10,true);a.shield=v.getFloat32(p+14,true);
        a.energy=v.getFloat32(p+18,true);
        if(!Number.isFinite(a.hull+a.shield+a.energy))throw Error('Invalid pilot state');
        a.cm=v.getUint16(p+22,true)/1000;
        a.lockProgress=v.getUint8(p+24)/255;
        p+=25;
    }
    return p;
}

// Ordered packets are JSON on both transports. Bundle compact trajectory
// records inside one base64 string, including a catch-up batch after a wake.
function base64(bytes) {
    let raw='';
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(raw);
}
export class SquadWriter {
    stream=++nextStream>>>0;
    ids=new Map();
    actors=new Map();
    guns=new Map();
    live=new Map();
    serial=0;
    revision=0;
    frame=new DataView(new ArrayBuffer(MAX_FRAME));
    births=new DataView(new ArrayBuffer(BIRTH*MAX_SHOTS));

    ref(id,delta) {
        if(id===undefined)return 0;
        if(id===null)return NONE;
        let n=this.ids.get(id);
        if(n===undefined){
            n=this.ids.size+1;
            if(n>MAX_NAMES || !name(id))throw Error('Invalid squadron ID');
            this.ids.set(id,n);
            (delta.n??=[]).push(id);
        }
        return n;
    }

    birth(shot,delta,offset) {
        const {id,ownerId,kind,weaponId,launcherId,tint,salvo,mountId}=shot;
        const key=[ownerId,kind,weaponId,launcherId,tint,mountId].join('\0');
        let gun=this.guns.get(key);
        if(gun===undefined){
            gun=this.guns.size;
            this.guns.set(key,gun);
            (delta.g??=[]).push(pack(shot,gunKeys));
        }
        const v=this.births,serial=Number(id.slice(2));
        if(!integer(serial,0xfffffffe)||'p-'+serial!==id)(delta.i??=[]).push([offset/BIRTH,id]);
        if(salvo!==undefined)(delta.l??=[]).push([offset/BIRTH,salvo]);
        v.setUint32(offset,serial,true);
        v.setUint16(offset+4,gun,true);
        v.setUint16(offset+6,this.ref(shot.targetId,delta),true);
        putPosition(v,offset+8,shot.position);
        putVelocity(v,offset+20,shot.velocity,8);
        v.setUint16(offset+26,quant(shot.life,1000,0,65535),true);
    }

    encode({tick,actors,projectiles,viewerId}) {
        if(actors.length>MAX_ACTORS || projectiles.length>MAX_SHOTS || !integer(tick,0xffffffff))throw Error('Invalid squadron frame');
        const delta={},v=this.frame,viewer=this.ref(viewerId,delta);
        v.setUint32(0,this.stream,true);v.setUint32(4,tick,true);v.setUint16(8,viewer,true);
        v.setUint8(10,actors.length);v.setUint16(11,projectiles.length,true);
        let p=HEADER,base=0;
        for(const actor of actors){
            const id=this.ref(actor.id,delta);
            writeDefinition(actor,this.actors.get(id),id,delta,this.actors);
            const start=putRef(v,p,id);
            p=writeActor(v,start,actor,this.ref(actor.targetId,delta),id===viewer,base);
            base||=start;
        }
        let bytes=0,run=0,last=0;
        for(const shot of projectiles){
            let rec=this.live.get(shot.id);
            if(!rec){
                this.birth(shot,delta,bytes);bytes+=BIRTH;
                rec={index:++this.serial,guided:guided(shot)};
                this.live.set(shot.id,rec);
            }
            rec.seen=tick;
            // A contiguous burst needs just one starting serial and count.
            // Zero count denotes one guided round with a full motion update.
            if(!rec.guided && run && rec.index===last+1 && v.getUint8(run)<255){
                v.setUint8(run,v.getUint8(run)+1);
            }else{
                run=rec.guided?0:p;
                v.setUint8(p++,rec.guided?0:1);
                v.setUint16(p,Math.min(NONE,rec.index),true);p+=2;
                if(rec.index>=NONE){v.setUint32(p,rec.index,true);p+=4;}
                if(rec.guided){
                    putPosition(v,p,shot.position);putVelocity(v,p+12,shot.velocity,8);
                    v.setUint16(p+18,quant(shot.life,1000,0,65535),true);
                    v.setUint16(p+20,this.ref(shot.targetId,delta),true);
                    v.setUint8(p+22,shot.lostTrack?1:0);p+=23;
                }
            }
            last=rec.index;
        }
        if(this.live.size!==projectiles.length)for(const [id,rec] of this.live)if(rec.seen!==tick)this.live.delete(id);
        if(bytes)delta.b=base64(new Uint8Array(this.births.buffer,0,bytes));
        let reliable;
        if(delta.a)this.revision++;
        v.setUint32(13,this.revision,true);
        if(delta.a||delta.n||bytes||!this.sent){
            delta.s=this.stream;delta.t=tick;
            reliable=delta;this.sent=true;
        }
        return {reliable,motion:v.buffer.slice(0,p)};
    }
}

function readBirths(delta,reader,guns) {
    if(typeof delta.b!=='string'||delta.b.length>Math.ceil(MAX_SHOTS*BIRTH/3)*4)throw Error();
    const raw=atob(delta.b),count=raw.length/BIRTH;
    if(!count || !integer(count,MAX_SHOTS) || (delta.i && (!Array.isArray(delta.i)||delta.i.length>count)) ||
        (delta.l && (!Array.isArray(delta.l)||delta.l.length>count)))throw Error();
    const v=new DataView(new ArrayBuffer(raw.length));
    for(let i=0;i<raw.length;i++)v.setUint8(i,raw.charCodeAt(i));
    const births=[];
    for(let i=0;i<count;i++){
        const p=i*BIRTH,gun=v.getUint16(p+4,true),target=v.getUint16(p+6,true);
        const info=reader.guns[gun]??guns?.[gun-reader.guns.length];
        if(!info)throw Error();
        const targetId=target===NONE?null:reader.names[target]??delta.n?.[target-reader.names.length];
        if(target && target!==NONE && !targetId)throw Error();
        births.push({tick:delta.t, shot:{...info,id:'p-'+v.getUint32(p,true),targetId,
            position:getPosition(v,p+8),velocity:getVelocity(v,p+20,8),life:v.getUint16(p+26,true)/1000}});
    }
    for(const [index,id] of delta.i??[]){
        if(!integer(index,count-1)||!name(id))throw Error();
        births[index].shot.id=id;
    }
    for(const [index,salvo] of delta.l??[]){
        if(!integer(index,count-1)||(!Number.isFinite(salvo)&&!name(salvo)))throw Error();
        births[index].shot.salvo=salvo;
    }
    return births;
}

export class SquadReader {
    names=[undefined];
    guns=[];
    actors=new Map();
    rowIds=new Uint16Array(MAX_ACTORS);
    shots=new Map();
    serial=0;
    revision=0;
    tick=-1;
    deltaTick=-1;

    receive(d) {
        if(!record(d)||!integer(d.s,0xffffffff)||!integer(d.t,0xffffffff)||d.t<=this.deltaTick ||
            this.stream!==undefined && d.s!==this.stream)return false;
        // Parse the entire batch before publishing anything. A broken birth
        // cannot advance the serial and relabel every following projectile.
        try{
            if(d.n!==undefined && (!Array.isArray(d.n)||d.n.length+this.names.length>MAX_NAMES+1||!d.n.every(name)))return false;
            if(d.g!==undefined && (!Array.isArray(d.g)||d.g.length+this.guns.length>MAX_NAMES))return false;
            const guns=d.g?.map(row=>unpack(row,gunKeys));
            if(guns&&!guns.every(g=>name(g.kind)))return false;
            let definitions;
            if(d.a!==undefined){
                if(!Array.isArray(d.a)||!d.a.length||d.a.length>MAX_ACTORS)return false;
                definitions=[];
                for(const [id,row,removed] of d.a){
                    if(!integer(id,MAX_NAMES)||!id)return false;
                    const fields=unpack(row,actorKeys);
                    const old=this.actors.get(id);
                    const meta=old?{...old,...fields}:fields;
                    if(removed!==undefined){
                        if(!old||!Array.isArray(removed)||!removed.every(name))return false;
                        for(const key of removed)delete meta[key];
                    }
                    if(!name(meta.id)||
                        (this.names[id]??d.n?.[id-this.names.length])!==meta.id ||
                        !Number.isFinite(meta.maxHull)||meta.maxHull<=0||!Number.isFinite(meta.maxShield)||meta.maxShield<0)return false;
                    definitions.push([id,meta]);
                }
            }
            if(d.b===undefined && (d.l||d.i||d.g))return false;
            const born=d.b===undefined?[]:readBirths(d,this,guns);
            if(d.n)this.names.push(...d.n);
            if(guns)this.guns.push(...guns);
            if(d.a){
                for(const [id,meta] of definitions)this.actors.set(id,meta);
                this.revision++;
            }
            for(const rec of born)this.shots.set(++this.serial,rec);
            this.stream=d.s;this.deltaTick=d.t;
            // Keep storage bounded even while the motion channel is stalled.
            if(this.shots.size>MAX_SHOTS*2){
                for(const [id,rec] of this.shots){
                    if(rec.tick<d.t-60 && (d.t-rec.tick)/60>rec.shot.life+1)this.shots.delete(id);
                }
                while(this.shots.size>MAX_SHOTS*2)this.shots.delete(this.shots.keys().next().value);
            }
            return true;
        }catch{return false;}
    }

    decode(buffer) {
        if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<HEADER||buffer.byteLength>MAX_FRAME)return null;
        const v=new DataView(buffer);
        const tick=v.getUint32(4,true),viewer=v.getUint16(8,true),count=v.getUint8(10),numShots=v.getUint16(11,true);
        if(v.getUint32(0,true)!==this.stream || tick<=this.tick || count>MAX_ACTORS || numShots>MAX_SHOTS ||
            v.getUint32(13,true)!==this.revision)return null;
        const actors=[],projectiles=[];
        let p=HEADER,base=0;
        try{
            for(let i=0;i<count;i++){
                const id=getRef(v,p),meta=this.actors.get(id);
                if(!meta)return null;
                for(let j=0;j<i;j++)if(this.rowIds[j]===id)return null;
                this.rowIds[i]=id;
                const actor={...meta};
                const start=p+(id<255?1:3);
                p=readActor(v,start,actor,this.names,id===viewer,base);
                base||=start;
                actors.push(actor);
            }
            // Births and poses can arrive in either order. Unknown bolts are
            // skipped only until the ordered channel catches up. A newer
            // birth is never discarded by an earlier surviving datagram.
            for(let left=numShots;left>0;){
                const run=v.getUint8(p++);
                let first=v.getUint16(p,true);p+=2;
                if(first===NONE){first=v.getUint32(p,true);p+=4;}
                if(!first || run>left || (!run && p+23>buffer.byteLength))return null;
                left-=run||1;
                if(!run){
                    const rec=this.shots.get(first);
                    if(rec && rec.tick<=tick){
                        const target=v.getUint16(p+20,true);
                        projectiles.push({...rec.shot,position:getPosition(v,p),velocity:getVelocity(v,p+12,8),
                            life:v.getUint16(p+18,true)/1000,targetId:target===NONE?null:this.names[target],lostTrack:!!v.getUint8(p+22)});
                        rec.seen=tick;
                    }
                    p+=23;
                }else for(let i=0;i<run;i++){
                    const rec=this.shots.get(first+i);
                    if(!rec || rec.tick>tick)continue;
                    const shot=rec.shot,pos=shot.position,vel=shot.velocity,dt=(tick-rec.tick)/60;
                    projectiles.push({...shot,life:Math.max(0,shot.life-dt),
                        position:[pos[0]+vel[0]*dt,pos[1]+vel[1]*dt,pos[2]+vel[2]*dt]});
                    rec.seen=tick;
                }
            }
        }catch{return null;}
        if(p!==buffer.byteLength)return null;
        if(this.shots.size>projectiles.length)for(const [id,rec] of this.shots)if(rec.tick<=tick && rec.seen!==tick)this.shots.delete(id);
        this.tick=tick;
        return {tick,viewerId:this.names[viewer],actors,projectiles};
    }
}
