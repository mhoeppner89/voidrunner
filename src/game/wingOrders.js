// Standing orders for a player-commanded wing. The Arena Run's hired veterans
// and the campaign's story companion share this vocabulary and these gates, so
// a wing behaves the same whether it is flying a gauntlet wave or the family
// prologue. Every wingman carries its OWN order (a hired pair can fly different
// tactics side by side); the arena run keeps a run-wide default for legacy
// saves, the Y key and the save migration. Distances are world units
// (1 unit = 1 km), and every gate is measured from the PILOT rather than from
// the wingman: a chase is reined in by the pilot's own position, so a wing
// cannot be dragged across the map by a running opponent.
import {t} from './i18n.js';
import {voicedIndex} from './shipVoices.js';
import {combatTargetEligible} from './combatTargeting.js';

export const WING_ORDERS=['aggressive','defensive','drawfire','breakoff'];
export const WING_ORDER_LABEL={aggressive:'ATTACK',defensive:'COVER ME',drawfire:'DRAW FIRE',breakoff:'BREAK OFF'};
export const WING_ORDER_SHORT={aggressive:'ATK',defensive:'CVR',drawfire:'DRAW',breakoff:'OFF'};
export const WING_ORDER_HINT={
    aggressive:'Attack my mark or the nearest hostile.',
    defensive:'Stay close and clear my tail.',
    drawfire:'Pull attackers off my ship.',
    breakoff:'Leave the fight.',
};

export const WING_REPLIES = {
    rin: {
        aggressive:["On your mark.", "I have the shot."],
        defensive:["Covering you.", "Right on your wing."],
        drawfire:["I'll pull them off you.", "Let them chase me."],
        breakoff:["Breaking away.", "I'm clear."],
    },
    crew: {
        aggressive:["Engaging.", "Taking the shot."],
        defensive:["Watching your six.", "Got your tail."],
        drawfire:["Coming across their nose.", "I'll take the heat."],
        breakoff:["Disengaging.", "Coming out."],
    },
};
export function acknowledgeWing(session, ship, order, crewName) {
    const pool = WING_REPLIES[ship?.storyPersonId === 'rin' ? 'rin' : 'crew'][order];
    const speaker=ship?.name??crewName;
    const voices=session.wingReplies??=new Map();
    const counts=voices.get(speaker)??{};
    const index=counts[order]??ship?.portraitIndex??0;
    counts[order]=index+1;voices.set(speaker,counts);
    if (ship) {
        const line=pool[ship.crewPilot?voicedIndex(session.voice,ship,pool,index%pool.length):index%pool.length];
        ship.pendingWingReply=session.sayPilotLine(ship,line) ? null : line;
    }
    else session.ui.showPilotLine?.(crewName, t(pool[index % pool.length]), 'ally', 6000);
}
// acquire: how close to the pilot a target must be to be taken on. release: how
// far it may drift while the lock is held. That gap is the hysteresis which
// stops a target hovering on the boundary from making the wing break and
// re-commit every second.
export const WING_ORDER_GATE={aggressive:{acquire:1000,release:1500},defensive:{acquire:600,release:1000},drawfire:{acquire:Infinity,release:Infinity}};
// Orders shipped before the range gates were named engage/formation.
const LEGACY_WING_ORDER={engage:'aggressive',formation:'defensive'};
export const normalizeWingOrder=value=>WING_ORDERS.includes(value)?value:LEGACY_WING_ORDER[value]??WING_ORDERS[0];
export const nextWingOrder=value=>WING_ORDERS[(WING_ORDERS.indexOf(normalizeWingOrder(value))+1)%WING_ORDERS.length];
export const wingOrderGate=order=>WING_ORDER_GATE[normalizeWingOrder(order)];

// Which live ships a wing may legally engage is the caller's rule — the arena
// spawns its opponents hostile, the prologue marks its raider — so it arrives
// as a predicate. The shared part is that a candidate must be shootable at all.
const defaultOpponent=entry=>entry.hostile===true;
export const wingOrderPilotDistance=(entry,pilotPosition)=>Math.hypot(
    entry.position[0]-pilotPosition[0],entry.position[1]-pilotPosition[1],entry.position[2]-pilotPosition[2]);
// The closest live hostile to the wingman itself, used by every break-off leg.
export const nearestWingThreat=(session,ship)=>{
    let best,bestDistance=Infinity;
    for(const other of session.ships??[]){
        if(other===ship||other.hull<=0||!other.hostile)continue;
        const distance=(other.position[0]-ship.position[0])**2+(other.position[1]-ship.position[1])**2+(other.position[2]-ship.position[2])**2;
        if(distance<bestDistance){bestDistance=distance;best=other;}
    }
    return best;
};

// The single opponent a range-gated order allows, or undefined when the wing
// should re-form. A target the wing already holds (heldId) is kept out to the
// release gate while a fresh one must be inside the acquire gate. break off has
// no gate at all: it never engages.
export const wingOrderTarget=(session,ship,order,heldId,options)=>{
    const isOpponent=options?.isOpponent??defaultOpponent;
    const gate=wingOrderGate(order);
    if(!gate)return undefined;
    const player=session.save.player, now=session.save.world.time;
    let best, bestPriority=Infinity, bestDistance=Infinity;
    for(const entry of session.ships) {
        if(entry===ship || !combatTargetEligible(entry) || !isOpponent(entry))continue;
        // Dark formation: wait for the lead to open fire, or defend against
        // a real attack. A searcher's intent alone is not an attack.
        if(player.transponder===false && order!=='drawfire' &&
            !(session.lastWingFire+10>now || session.lastWingThreat+10>now ||
            ship.combatThreatUntil>now || (entry.targetId===ship.id || entry.targetId==='player') && entry.emissionHeat>0))continue;
        const distance=wingOrderPilotDistance(entry,player.position);
        if(distance>gate.release)continue;
        const inRange=distance<=(entry.id===heldId ? gate.release : gate.acquire);
        let priority;
        if(order==='drawfire'){
            if(!inRange)continue;
            if(entry.targetId==='player')priority=0;
            else if(entry.targetId===ship.id)priority=1;
            else continue;
        }else if(order==='defensive' && entry.id===ship.coverTailId && entry.targetId==='player' && inRange)priority=0;
        else if(inRange && entry.id===player.currentTargetId)priority=1;
        else if(entry.targetId===ship.id || entry.id===ship.combatThreatId && now<ship.combatThreatUntil)priority=2;
        else if(inRange && order==='aggressive')priority=3;
        else continue;
        if(priority<bestPriority || priority===bestPriority && distance<bestDistance){
            best=entry;bestPriority=priority;bestDistance=distance;
        }
    }
    return best;
};

// A tail warning needs a hostile with a firing track behind the pilot. The
// wingman also needs a clear view of that hostile to make the call.
export function wingTailThreat(session, wingman, wingPosition, playerPosition, nose, contact) {
    const player = session.save.player;
    const [x,y,z,w] = player.rotation;
    nose.set(-2*(x*z+w*y), -2*(y*z-w*x), 2*(x*x+y*y)-1);
    for (const enemy of session.ships) {
        if (!enemy.hostile || enemy.targetId !== 'player' || !combatTargetEligible(enemy)
            || !session.shipTracksPlayer(enemy)) continue;
        contact.fromArray(enemy.position).sub(playerPosition);
        const range = contact.length();
        if (range > Math.min(500, enemy.fireRange ?? 500) || contact.dot(nose) > -range * .5) continue;
        const [ex,ey,ez,ew] = enemy.rotation;
        const towardPilot = 2*(ex*ez+ew*ey)*contact.x + 2*(ey*ez-ew*ex)*contact.y + (1-2*(ex*ex+ey*ey))*contact.z;
        if (towardPilot < range * .5) continue;
        contact.fromArray(enemy.position);
        if (!session.lineBlocked(wingPosition, contact, wingman.id)) return enemy.id;
    }
}

// Reserve attention on a real shot. Only the two most recent live engagements
// can hold a target against other incoming fire.
export function drawingWing(session, enemy) {
    const wing=enemy.drawnBy;
    if(!wing || wing.drawFirst!==enemy && wing.drawSecond!==enemy || wing.wingOrder!=='drawfire' || !combatTargetEligible(wing)
        || session.save.world.time >= enemy.drawnUntil || wingOrderPilotDistance(wing,enemy.position)>800)return;
    return wing;
}
export function drawWingFire(session, wing, enemy) {
    if(!enemy?.hostile || !combatTargetEligible(enemy) || wingOrderPilotDistance(wing,enemy.position)>800)return;
    if(enemy.targetId!=='player' && enemy.targetId!==wing.id)return;
    if(enemy.drawnBy!==wing && drawingWing(session,enemy))return;
    if(enemy!==wing.drawFirst && enemy!==wing.drawSecond) {
        if(!wing.drawFirst || drawingWing(session,wing.drawFirst)!==wing || wing.drawFirst.hull<=0)wing.drawFirst=enemy;
        else if(!wing.drawSecond || drawingWing(session,wing.drawSecond)!==wing || wing.drawSecond.hull<=0)wing.drawSecond=enemy;
        else return;
    }
    if(wing.crewPilot && (enemy.targetId==='player' || enemy===wing.intercepting)) recordWingDraw(wing,enemy);
    enemy.drawnBy=wing;
    enemy.drawnUntil=session.save.world.time+5;
}

// A slow escort can draw a pursuer's fire before getting a gun on it.
// Record the diversion without extending the enemy's forced targeting timer.
export function recordWingDraw(wing,enemy) {
    const drawn=wing.crewPilot.flight.drawn??=[];
    if(!drawn.includes(enemy.id))drawn.push(enemy.id);
    if(enemy.targetId===wing.id)wing.divertedFire=true;
}

export const CAREER_WING_LINES = {
    retreat: "I'm hit. Pulling out.",
    eject: "I'm out!",
    thanks: "I owe you one.",
    rival: "That pirate again.",
};
