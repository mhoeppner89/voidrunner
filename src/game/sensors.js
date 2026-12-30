// Sensor and emission model shared by the live game and deterministic tests.
// All helpers are scalar-only so the per-ship AI can use them without
// allocating vectors or temporary objects in its hot path.

export const CONTACT_MEMORY_SECONDS = 3;
export const SENSOR_HORIZON = 2000;
export const SENSOR_CONTACT_THRESHOLD = 0.16;
export const SENSOR_TRACK_THRESHOLD = 0.52;
export const SENSOR_IDENTIFY_THRESHOLD = 0.82;
export const SENSOR_CLOSE_VISUAL_RANGE = 70;

export const HULL_SIGNATURES = Object.freeze({
    iris:600,
    kestrel:1000, talon:1000, scrapper:1000, demon:1000, lancer:1000, warden:1000,
    blade:1000, jackal:1000, maul:1000, reaver:1000, longshot:1000, speedster:1000,
    legionary:1000, andromeda:1000, torsas:1000, astra:1000, lighter:1000,
    aegir:2000, 'aegir-alpha':2000, 'aegir-beta':2000,
    portunus:2000, 'portunus-alpha':2000, 'portunus-beta':2000,
    ran:2000, 'ran-alpha':2000, 'ran-beta':2000,
    theia:2000, 'theia-alpha':2000, 'theia-beta':2000,
    dvergr:1000, 'dvergr-alpha':1000, 'dvergr-beta':1000,
    khepri:1000, 'khepri-alpha':1000, 'khepri-beta':1000,
    hermod:1000, 'hermod-alpha':1000, 'hermod-beta':1000,
    daedalus:1000, 'daedalus-alpha':1000, 'daedalus-beta':1000,
    mule:2000, prospector:2000, 'atlas-freighter':2000,
    drover:2000, ironjaw:2000, barge:2000, siege:2000, picket:2000,
    caravan:4000, rookery:4000, skidbladnir:4000, 'concord-frigate':4000,
    'concord-cruiser':8000, 'concord-carrier':8000, 'concord-battleship':8000,
});
export const baseSignatureForVariant = variant => HULL_SIGNATURES[variant] ?? 1000;
const clamp01 = value => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
export const radarGain = stats => (stats?.radarRange || SENSOR_HORIZON) / SENSOR_HORIZON;

// Both sides lose the debris return as they leave the dense core. In the
// Keelworks slot, overlapping ice shelves scatter more of the return. Fade
// the extra masking over the shelf ends and above/below their open sides.
export function fieldSignatureMask(field,position) {
    if (!field || (field.kind!=='field' && field.kind!=='rings' && field.kind!=='graveyard')) return 1;
    const dx=position[0]-field.position[0],dy=position[1]-field.position[1],dz=position[2]-field.position[2];
    if (dx*dx+dy*dy+dz*dz>=field.radius*field.radius) return 1;
    if (field.id!=='keelworks:outer-ice-belt') return .84;
    const depth=Math.min((2150-Math.abs(dx))/1000,(1500-Math.abs(dy))/800,(5500-Math.abs(dz))/1050);
    return .84-.2*clamp01(depth);
}

// 300 heat units add one base signature. Acceleration is immediately audible.
// Cutting power cannot shed the previous burn in a single simulation tick.
export function stepDriveHeat(current, speedFraction, afterburning, dt) {
    const demand = afterburning ? 450 : 150 * clamp01(speedFraction * 2 - 1);
    return Math.max(demand, (current || 0) - 100 * Math.max(0, dt));
}
export function stepEmissionHeat(current,dt) {
    // Muzzle flash fades fast, residual heat cools at the usual rate.
    const heat=current||0, flash=Math.max(0,heat-220), elapsed=Math.max(0,dt);
    return Math.max(0,heat-Math.min(flash,elapsed*500)-Math.max(0,elapsed-flash/500)*78);
}
export const addEmissionHeat = (current, amount) => Math.min(1600, Math.max(0, current || 0) + Math.max(0, amount || 0));

// Kilometres against a standard receiver. Masking applies last. The receiver's
// gain belongs to the observer, never to the ship being detected.
export function physicalSignatureRangeValues(variant, driveHeat=0, emissionHeat=0, utility=false,
    jumping=false, damage=0, mask=1, dark=true) {
    const hull = baseSignatureForVariant(variant) * (dark ? .5 : 2) * (1 + driveHeat / 300);
    const emissions = emissionHeat + (utility ? 1000 : 0) + clamp01(damage) * 300;
    return Math.max(jumping ? 6000 : 0, hull + emissions) * mask;
}
export function physicalSignatureRange({variant,driveHeat,emissionHeat,utilityActive,hyperdriveActive,damagedFraction,environmentMask,dark}){
    return physicalSignatureRangeValues(variant,driveHeat,emissionHeat,utilityActive,hyperdriveActive,damagedFraction,environmentMask,dark);
}
export function npcPhysicalSignatureRangeValues(variant, speed=0, maxSpeed=1, emissionHeat=0, burning=false, dark=true) {
    const heat = stepDriveHeat(0, speed/Math.max(1,maxSpeed), burning, 0);
    return physicalSignatureRangeValues(variant,heat,emissionHeat,false,false,0,1,dark);
}
export function npcPhysicalSignatureRange({variant,speed,maxSpeed,emissionHeat,burning,dark}){
    return npcPhysicalSignatureRangeValues(variant,speed,maxSpeed,emissionHeat,burning,dark);
}

export const PULSE_COOLDOWN = 10;
export const ECHO_SECONDS = 4;
export const pulseReach = (signature, gain=1) => Math.min(4000, 4 * signature) * gain;
export const interceptReach = (gain=1) => 8000 * gain;
export const combinedRange = (sum, largest) => Math.max(largest, Math.min(8000,sum));
export const isWing = ship => Boolean(ship.crewPilot || ship.arenaRunWingman || ship.practiceWingman || ship.tutorialCompanion && !ship.awaitingRescue && !ship.hostile);
export const distanceSq = (a,b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;

// Snapshot only. Neither echo nor warning carries an actor ID, velocity or
// affiliation. A listener receives a bearing, never the emitter's distance.
export function echoAt(position, variant, now) {
    const base=baseSignatureForVariant(variant);
    return {position:[...position],size:base>=4000?3:base>=2000?2:1,until:now+ECHO_SECONDS};
}
export function bearingAt(listener, emitter, now) {
    const d=Math.sqrt(distanceSq(listener,emitter))||1;
    return {direction:emitter.map((v,i)=>(v-listener[i])/d),until:now+ECHO_SECONDS};
}

// Group only clear, unresolved returns. Anchor on the first member so a chain
// of passing ships cannot join the entire sector. Retain the previous grouping
// across the 400–600 km boundary. Run at sensor cadence, never per draw.
export function formationReturns(candidates, previous, gain=1) {
    const groups=[], returns=[];
    for(const c of candidates){
        const prior=previous.get(c.id);
        let group;
        for(const g of groups){
            const join=prior!==undefined && g.prior===prior ? 600 : 400;
            if(distanceSq(c.position,g.anchor)<=join*join){group=g;break;}
        }
        if(!group){
            group={id:c.id,prior,anchor:c.position,position:[0,0,0],count:0,sum:0,largest:0};
            groups.push(group);
        }
        c.group=group.id;
        group.count++;
        group.sum+=c.signature;
        group.largest=Math.max(group.largest,c.signature);
        for(let i=0;i<3;i++)group.position[i]+=c.position[i]*c.signature;
    }
    previous.clear();
    for(const c of candidates)previous.set(c.id,c.group);
    for(const g of groups){
        if(g.count<2 || !g.sum)continue;
        const p=g.position;
        for(let i=0;i<3;i++)p[i]/=g.sum;
        // Keep only a coarse signal strength. No roster or hull count goes on the wire.
        returns.push({position:p,range:combinedRange(g.sum,g.largest)*gain,
            strength:g.sum>=8000 ? 3 : g.sum>=4000 ? 2 : 1});
    }
    return returns;
}

export function signatureBand(range, horizon = SENSOR_HORIZON) {
    const fraction = Math.max(0, range) / Math.max(1, horizon);
    if (fraction < 0.28)
        return 'low';
    if (fraction < 0.62)
        return 'medium';
    return 'high';
}

export function awarenessState(awareness) {
    if (awareness >= SENSOR_IDENTIFY_THRESHOLD)
        return 'identified';
    if (awareness >= SENSOR_TRACK_THRESHOLD)
        return 'tracked';
    if (awareness >= SENSOR_CONTACT_THRESHOLD)
        return 'contact';
    return 'hidden';
}

// A transponder resolves identity immediately once its signal has a clear path.
// A dark signature instead builds from a faint contact into a firing-quality
// track. At the edge this takes several seconds; close passes resolve quickly.
// Cover and leaving the signature envelope bleed the track away rather than
// popping it on/off in one frame.
export function stepSensorAwareness(current, distance, signatureRange, occluded, identityBroadcasting, dt) {
    let next = clamp01(current);
    const closeVisual = distance <= SENSOR_CLOSE_VISUAL_RANGE;
    const inside = distance <= Math.max(SENSOR_CLOSE_VISUAL_RANGE, signatureRange);
    if (!occluded && inside) {
        if (identityBroadcasting)
            return 1;
        const proximity = closeVisual ? 1 : clamp01(1 - distance / Math.max(1, signatureRange));
        const gain = 0.12 + proximity * proximity * 1.55;
        next = Math.max(SENSOR_CONTACT_THRESHOLD, next + gain * Math.max(0, dt));
    }
    else {
        // Occlusion sheds a firing solution faster than an out-of-range signal,
        // but retains a brief last-known trace for search behavior.
        const decay = occluded ? 0.24 : 0.14;
        next -= decay * Math.max(0, dt);
    }
    return clamp01(next);
}
