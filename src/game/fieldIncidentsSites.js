// A signal owns one cargo manifest. The ship is the same fractured, collidable
// hull used at Kestrel Nine. The marker sits on the loose compartment.
import {Vector3} from 'three';
import {LOCATIONS} from './data.js';
import {SHARDBELT_PASSAGES} from './asteroidRoutes.js';
import {miningNodes} from './worldData.js';
import {seededRandom} from './random.js';
import {distanceSq} from './sensors.js';
import {createEquipmentRecord} from './equipmentInventory.js';
import {explorationText as tr} from './explorationData.js';

export const INCIDENTS = {
    marta: {name: 'Quiet Marta', hull: 'atlas-freighter', label: ['Bergungsschiff', 'Salvage tender'],
        call: ['Schwacher Notruf der Quiet Marta. Ihr defekter Antrieb verhindert Sprünge im Umkreis von 1.500 km.', 'Faint distress call from Quiet Marta. Her damaged drive blocks jumps within 1,500 km.']},
    prototype: {name: 'VX-17', hull: 'warden', label: ['Militärprototyp', 'Military prototype'],
        call: ['Versuchsjäger VX-17 vermisst. Ein Bergungsschiff hat die Kennung ebenfalls empfangen.', 'Missing test fighter VX-17. A salvage ship has picked up its beacon too.']},
    miners: {name: 'Ida Bell', hull: 'prospector', label: ['Grubenunglück', 'Mine collapse'],
        call: ['Notruf der Ida Bell. Die Mannschaft sitzt an einer Goldader fest.', 'Ida Bell is calling for help. Her crew are trapped at a gold seam.']},
    bait: {name: 'Mercy Run', hull: 'kestrel', label: ['Notruf', 'Distress call'],
        call: ['Mayday von der Mercy Run. Die Besatzung bittet um Schlepphilfe.', 'Mayday from Mercy Run. Crew requesting a tow.']},
    reactor: {name: 'Caldera', hull: 'atlas-freighter', label: ['Reaktorleck', 'Reactor leak'],
        call: ['Reaktor der Caldera instabil. Deckung hinter Felsen oder Wracks suchen.', 'Caldera’s reactor is failing. Take cover behind rock or wreckage.']},
    rivals: {name: 'Orison', hull: 'atlas-freighter', label: ['Bergungsstelle', 'Salvage site'],
        call: ['Eine Bergungscrew hat den Frachtraum der Orison geöffnet. Sie bietet dir die Hälfte an.', 'A salvage crew has cut open Orison’s hold. They’re offering you half.']},
    flotilla: {name: 'Last Toll', hull: 'scrapper', label: ['Piratendepot', 'Pirate cache'],
        call: ['Versteck der Roten Klauen. Mehrere Schiffe kreuzen das Trümmerfeld.', 'Red Talon cache. Several ships are crossing the field.']},
    vein: {name: 'Sun Dog', hull: 'prospector', label: ['Erzsonde', 'Assay beacon'],
        call: ['Eine Felsspalte hat eine Goldader freigelegt. Die Sonde der Sun Dog sendet noch.', 'A fracture has exposed a gold seam. Sun Dog’s assay beacon is still transmitting.']},
};

export const FIELDS = {
    'mourning-line': ['marta','prototype','rivals','bait','reactor','flotilla'],
    shardbelt: ['miners','vein','bait','flotilla','reactor'],
    'coppercut:crucible': ['reactor','miners','rivals','vein'],
    'keelworks:outer-ice-belt': ['miners','vein','bait','prototype'],
    'kestrel-gap:kestrel-belt': ['vein','flotilla','rivals','miners'],
};

export function report(s, incident, line, tone = 'info') {
    s.ui?.pushSensor?.(tr(line), tone, 6200, INCIDENTS[incident.kind].name);
}

function manifest(event, rng) {
    const {id,kind} = event;
    if (kind === 'marta' || kind === 'prototype') {
        const prototype = kind === 'prototype';
        const item = createEquipmentRecord(prototype ? 'pulse-cannon' : 'engine-mk2', {
            id:'eq-'+id, tier:2, rarity:'rare', location:{kind:'wreck'},
            affixes:prototype ? ['piercing','rapid'] : ['tuned','light'], rolls:[.65+.35*rng(),.65+.35*rng()],
        });
        return [{id:item.id,kind:'equipment',item}];
    }
    const [commodity,quantity] = {
        bait:['electronics',3], miners:['gold',2], vein:['gold',3],
        reactor:['gold',4], rivals:['gold',6], flotilla:['luxuries',5],
    }[kind];
    return [{id:id+'-cargo',kind:'cargo',commodity,quantity}];
}

export function incidentWreck(event,spent=false) {
    const def = INCIDENTS[event.kind];
    return {id:event.id, fieldIncident:event.id, name:def.name, derelict:def.hull, position:event.position, velocity:[0,0,0],
        radius:4, systemId:LOCATIONS[event.site].systemId, instanceId:event.site, sensorRange:2000,
        locked:!spent, scanned:spent, contents:spent ? [] : manifest(event,seededRandom(event.seed+':hold'))};
}

export function seamFor(s, event) {
    return event.seam && miningNodes(s).find(node => node.id === event.seam && node.remaining > 0);
}

const gapSq = (p,a) => (p.x-a[0])**2 + (p.y-a[1])**2 + (p.z-a[2])**2;
export function clearPoint(s, point, obstacles, radius) {
    return s.entryPositionClear(point,obstacles,radius,s.activeInstanceId === 'shardbelt') &&
        !s.ships.some(ship => ship.hull > 0 && gapSq(point,ship.position) < (radius+40)**2);
}

// A compact sphere at the compartment and a second one at the render model's
// fixed 65 km offset. Keep the space between them open for pod recovery.
function compartment(s, point, obstacles) {
    if (gapSq(point,s.save.player.position) < 400**2 || !clearPoint(s,point,obstacles,52)) return false;
    const hull = point.clone();
    hull.z -= 65;
    return clearPoint(s,hull,obstacles,55) && !s.lineBlocked(point,hull);
}

function offset(rng, origin, r) {
    const angle=rng()*Math.PI*2;
    return new Vector3(Math.cos(angle)*r,(rng()-.5)*r*.58,Math.sin(angle)*r).add(origin);
}

export function placeIncident(s, event) {
    const {site,kind} = event, rng = seededRandom(event.seed+':site');
    const center = new Vector3(...LOCATIONS[site].position), obstacles = s.activeFieldObstacles();
    if (kind === 'marta') {
        // Use the ordinary node's collider, face damage, salvage stock and
        // depletion ledger. An already stripped locker can never be reissued.
        const lockers = s.wreckNodes.filter(n => !n.combatLoot && n.remaining > 0 && !n.insideWreckId &&
            (n.instanceId ?? 'mourning-line') === site && n.salvage !== 'scrap' &&
            distanceSq(n.position,LOCATIONS[site].position) < 3300**2);
        if (!lockers.length) return false;
        const first = Math.floor(rng()*lockers.length);
        for (let i=0; i<Math.min(lockers.length,20); i++) {
            const locker=lockers[(first+i)%lockers.length], base=new Vector3(...locker.position);
            for (let j=0; j<5; j++) {
                const p=offset(rng,base,115+j*15);
                if (!compartment(s,p,obstacles) || s.lineBlocked(p,base,locker.id)) continue;
                event.locker=locker.id;
                event.position=p.toArray();
                return true;
            }
        }
        return false;
    }
    if (kind === 'miners' || kind === 'vein') {
        const deposits=miningNodes(s).filter(n => n.richGold > 0 && n.remaining > 0);
        if (!deposits.length) return false;
        const seam=deposits[Math.floor(rng()*deposits.length)];
        event.seam=seam.id;
        event.stock=seam.remaining;
    }
    // Regional layouts reserve a pocket on the approach to the interior.
    // In the Crown, sample the actual surveyed bores near a known outcrop.
    const crown=site==='shardbelt';
    if (crown) {
        const seam=seamFor(s,event);
        const choices=SHARDBELT_PASSAGES.flatMap(route=>route.points)
            .filter(p=>Math.hypot(...p)<1250).map(p=>new Vector3(...p).add(center));
        if (seam) choices.sort((a,b)=>gapSq(a,seam.position)-gapSq(b,seam.position));
        const first=Math.floor(rng()*(seam ? 4 : choices.length));
        for (let i=0;i<choices.length;i++) {
            const p=choices[(first+i)%choices.length];
            // Centre the whole assembly on the bore, leaving room on either side.
            p.z+=32;
            if (!compartment(s,p,obstacles)) continue;
            event.position=p.toArray();
            return true;
        }
        return false;
    }
    const origin=center.clone();
    if (site!=='mourning-line') origin.z+=site==='coppercut:crucible' ? 2150 : 2600;
    for (let i=0; i<32; i++) {
        const r=site==='mourning-line' ? 550+rng()*1900 : rng()*230;
        const p=offset(rng,origin,r);
        if (!compartment(s,p,obstacles)) continue;
        event.position=p.toArray();
        return true;
    }
    return false;
}
