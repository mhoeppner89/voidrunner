export const DRYDOCK = 'keelworks:battleship-berth';
export const staging = {
    pilot:[760,470,-235], aim:[0,28,165],
    stern:[[105,150,955],[-190,-40,880],[-245,100,705]],
    overhead:[[205,650,530],[95,730,660],[-105,570,580]],
};

export function dockPortals(origin){
    const chains=[];
    for(const x of [-223,223,0]){
        const chain=[];
        for(let z=x===0?-90:-900;z<=950;z+=110)chain.push([x,25,z]);
        chains.push(chain);
    }
    for(const z of [-92,140,372,604])chains.push([[-430,31,z],[-220,31,z],[0,31,z],[220,31,z],[430,31,z]]);
    return chains.map(chain=>chain.map(p=>p.map((v,i)=>v+origin[i])));
}

// Alternating middle bays have an armour panel. The opposite gallery keeps
// the corresponding bay open so pilots can cross the dock behind a plate.
export const platedBay = (side, index) => (index + (side < 0 ? 1 : 0)) % 3 === 1;
export const lampsAt = [-770,-330,330,770];
export const beamLength = 400;
export const beamSlope = 0.19;
export const beamDown = 0.24;
export const beamAcross = Math.sqrt(1 - beamDown * beamDown);
export const closeInShadow = 145;
export const exposedRange = 2200;

export function dockLight(session, p) {
    if (session.activeInstanceId !== DRYDOCK || !session.drydock || !p) return 0;
    const origin = session.drydock.origin;
    const x = (p.x ?? p[0]) - origin[0], y = (p.y ?? p[1]) - origin[1], z = (p.z ?? p[2]) - origin[2];
    if (y > 75 && y < 260 && Math.abs(z) < 850) {
        for (const lampZ of lampsAt) {
            const dz = z - lampZ;
            if (Math.abs(dz) > beamLength * beamSlope) continue;
            for (let side = -1; side <= 1; side += 2) {
                const inward = 315 - x * side, down = 249 - y;
                const along = inward * beamAcross + down * beamDown;
                const cross = down * beamAcross - inward * beamDown;
                if (along > 0 && along <= beamLength && cross*cross + dz*dz <= (along*beamSlope)**2) return 1;
            }
        }
    }
    const ribs = z > -170 && z < 690 && Math.abs(x) < 130 && y > -84 && y < 70;
    const keel = z > -620 && z < 690 && Math.abs(x) < 155 && y >= -175 && y <= -70;
    return ribs || keel ? -1 : 0;
}

export function dockSensorRange(light, normal) {
    return light > 0 ? Math.max(exposedRange, normal) : light < 0 ? closeInShadow : normal;
}

// A ship can see out of shadow without giving the pursuer a firing solution.
export function dockConceals(session, subject, eye) {
    if(dockLight(session,subject)>=0)return false;
    const dx=(subject.x??subject[0])-(eye.x??eye[0]);
    const dy=(subject.y??subject[1])-(eye.y??eye[1]);
    const dz=(subject.z??subject[2])-(eye.z??eye[2]);
    return dx*dx+dy*dy+dz*dz>closeInShadow**2;
}

export function inCover(session, subject, eye, id) {
    return dockConceals(session,subject,eye) || session.lineBlocked(subject,eye,id);
}

export function dockLockDistance(session, subject, distance) {
    const light=dockLight(session,subject);
    if(light<0 && distance>closeInShadow)return Infinity;
    return light>0 ? distance/1.35 : distance;
}

// Choose the gallery on the pilot's side of the hull. The current sighting,
// or the last-known search anchor, supplies the bearing along the gallery.
export function upperHuntPoint(session, ship, start, sighting, out) {
    if(session.activeInstanceId!==DRYDOCK || !session.drydock || ship.pilot?.tier!=='ace'
        || ship.arenaRunWingman || ship.wingOrder || ship.shield<ship.maxShield*.6)return false;
    const [x,y,z]=session.drydock.origin;
    if(Math.abs(sighting.x-x)>420 || Math.abs(sighting.z-z)>815 || Math.abs(sighting.y-y)>275)return false;
    const side=start.x<x?-1:1;
    out.set(x+side*212,y+206,z+Math.max(-670,Math.min(670,sighting.z-z)));
    return start.distanceToSquared(out)>75**2;
}
