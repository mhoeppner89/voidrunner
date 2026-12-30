// The scope receives only contacts the pilot can see. Work in CSS pixels
// so a high-DPI phone gets the same spacing and stroke weights as desktop.
import { EQUIPMENT_RARITIES } from './equipmentCatalog.js';
import { distanceSq, ECHO_SECONDS } from './sensors.js';

const amber = '#ffc15c', cyan = '#81e5ff', gold = '#ffda65', glass = '#03141e';
const colors = {
    hostile:'#ff604b', friendly:cyan, neutral:'#c1ccce', unknown:amber,
    unresolved:amber, formation:amber, echo:'#78f5fa', intercept:'#ffa063',
    missile:'#ffb45c', mine:'#c17164', 'armed-mine':'#ff7765',
    location:'#83a9b0', exit:'#79edd7', gap:'#d4b7ff', signal:gold, resource:'#c4d985', wreck:'#a8d7c8',
    pickup:'#f2df91', distress:'#ff9d51', objective:gold, drift:gold,
};

function ink(c) {
    if (c.raceGate) return c.raceGathering ? '#5be4d0' : c.raceShortcut ? '#c894ff'
        : c.raceGate.state === 'next' ? '#3dff6e' : gold;
    if (c.objective || (c.selected && c.type === 'location')) return gold;
    return EQUIPMENT_RARITIES[c.lootRarity]?.color ?? colors[c.type] ?? colors.neutral;
}

function layer(c) {
    if (c.type === 'missile') return 9;
    if (c.selected) return 8;
    if (c.ghost) return 1;
    if (c.type === 'hostile' || c.type === 'armed-mine') return 7;
    if (c.objective || c.waypoint || c.raceGate || c.distress || c.type === 'intercept') return 6;
    if (c.type === 'unknown' || c.wing || c.missionShip) return 5;
    if (c.type === 'friendly' || c.type === 'neutral') return 4;
    if (c.type === 'formation' || c.type === 'unresolved') return 3;
    if (c.type === 'echo') return 2;
    return 0;
}
const paintOrder = (a,b) => a.layer - b.layer;

const echoOpacity = life => Math.max(0, Math.min(1, life / (ECHO_SECONDS * .4)));

function opacity(c, combat, echoLife) {
    if (c.ghost) return c.lostAlpha ?? .8;
    if (c.type === 'echo') return echoOpacity(echoLife);
    if (!combat || c.selected || c.objective || c.missionShip) return 1;
    switch (c.type) {
        case 'neutral': return .52;
        case 'exit': case 'gap': case 'location': case 'resource': case 'wreck': case 'pickup':
            return c.lootRarity && c.lootRarity !== 'common' ? .74 : .34;
        default: return 1;
    }
}

// Reuse the projected entries on the dial. Keep the simulation list intact
// and order the paint only after mode-specific filtering and jamming.
export function projectMarks(pool, contacts, radius, radialScale) {
    let count = 0, formations = false;
    for (const contact of contacts) {
        const mark = pool[count++] ??= {};
        const scale = radialScale(contact.x,contact.y) * radius;
        mark.x = contact.x * scale;
        mark.y = contact.y * scale;
        mark.contact = contact;
        mark.layer = layer(contact);
        mark.folded = false;
        mark.acquiring = false;
        if (contact.type === 'formation') formations = true;
    }
    pool.length = count;
    pool.sort(paintOrder);
    if (!formations) return;
    // A distant group can occupy just a few pixels. Only fold a cluster
    // of echoes local to its anonymous fix, never another ship on the same
    // bearing. The cyan centre fades with the original pulse.
    for (const group of pool) {
        if (group.contact.type !== 'formation' || !group.contact.fix) continue;
        let first;
        for (const echo of pool) {
            if (echo.layer > 2) break;
            if (echo.folded || echo.contact.type !== 'echo' || !echo.contact.fix ||
                (echo.x-group.x)**2 + (echo.y-group.y)**2 > 4**2 ||
                distanceSq(group.contact.fix,echo.contact.fix) > 350**2) continue;
            if (!first) first = echo;
            else group.folded = first.folded = echo.folded = true;
        }
    }
}

function circle(ctx,x,y,r,fill=false) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    if (fill) ctx.fill(); else ctx.stroke();
}

function diamond(ctx,x,y,r,fill) {
    ctx.beginPath();
    ctx.moveTo(x,y-r); ctx.lineTo(x+r,y);
    ctx.lineTo(x,y+r); ctx.lineTo(x-r,y);
    ctx.closePath();
    if (fill) ctx.fill(); else ctx.stroke();
}

function brackets(ctx,x,y) {
    ctx.beginPath();
    for (let dx=-1; dx<=1; dx+=2) for (let dy=-1; dy<=1; dy+=2) {
        ctx.moveTo(x+dx*2.7,y+dy*5.5);
        ctx.lineTo(x+dx*5.5,y+dy*5.5);
        ctx.lineTo(x+dx*5.5,y+dy*2.7);
    }
    ctx.lineWidth=2.8; ctx.strokeStyle=glass; ctx.stroke();
    ctx.lineWidth=1.35; ctx.strokeStyle='#fff4ce'; ctx.stroke();
}

// Keep the tip on the correct side even when the dial is only 70 px wide.
// A four-degree dead band avoids toggling at level flight.
export function radarAltitudeTick({y,ratio=1,direction,magnitude,size=3,canvasHeight,radius}) {
    if (magnitude < .07) return;
    const startY = y + direction * (size+1.6)*ratio;
    const room = (canvasHeight ?? radius*2)/2 - direction*startY - ratio;
    const length = Math.min(room, (2.1+1.5*magnitude)*ratio);
    if (length >= 1.5*ratio) return {startY,length};
}

function drawCourse(ctx,mark,pool) {
    const {x,y,contact:c}=mark;
    if (c.trailX==null) return;
    // Show course, not speed. Separate the two past samples visually even
    // on the compressed outer part of the dial.
    ctx.fillStyle=ink(c);
    let start=c.type==='formation'?8:6;
    if (c.groupLeader) {
        // Put both dots behind the last blip on the measured course. A
        // close crossing can spread escorts well beyond the lead hull.
        for (const other of pool) {
            if (other.contact.bearingGroup!==c.bearingGroup) continue;
            const dx=other.x-x,dy=other.y-y;
            if (Math.abs(dx*c.trailY-dy*c.trailX)<5)
                start=Math.max(start,dx*c.trailX+dy*c.trailY+5);
        }
    }
    for(let i=0;i<2;i++){
        const d=start+i*4,px=x+c.trailX*d,py=y+c.trailY*d;
        ctx.globalAlpha=i ? .39 : .76;
        circle(ctx,px,py,i?1.05:1.35,true);
    }
}

function elevation(ctx,mark,ratio) {
    const {x,y,contact:c}=mark;
    if (c.ghost || c.groupMember || !(Math.abs(c.altitude)>=.07)) return;
    if (c.surveyFlyby && !c.groupLeader && !c.surveyPass) return;
    if (!(c.selected || c.raceGate || c.waypoint || c.objective || c.type==='missile' ||
          c.type==='hostile' || c.type==='friendly' || c.type==='unknown' ||
          c.type==='unresolved' || c.type==='formation')) return;
    const direction=c.altitude>0?-1:1;
    const tick=radarAltitudeTick({y,direction,magnitude:Math.abs(c.altitude),
        size:c.type==='formation'?3.5+.55*c.strength:3,canvasHeight:ctx.canvas.height/ratio});
    // At twelve or six o'clock there may be no room outside the
    // contact. Keep the arrow pointing up/down alongside it instead.
    const cx=tick ? x : x+(x>0?-9:9);
    const base=tick?.startY ?? y-direction*1.4;
    ctx.beginPath();
    ctx.moveTo(cx-2.6,base);
    ctx.lineTo(cx,base+direction*(tick?.length ?? 2.8));
    ctx.lineTo(cx+2.6,base);
    ctx.lineWidth=3.4;ctx.strokeStyle=glass;ctx.stroke();
    ctx.lineWidth=1.6;ctx.strokeStyle=ink(c);ctx.stroke();
}

function glyph(ctx,mark,echoLife) {
    const {x,y,contact:c} = mark;
    if (c.ghost) {
        ctx.beginPath();
        ctx.moveTo(x-2.5,y-2.5); ctx.lineTo(x+2.5,y+2.5);
        ctx.moveTo(x-2.5,y+2.5); ctx.lineTo(x+2.5,y-2.5);
        ctx.stroke();
    } else if (c.wing) {
        ctx.lineWidth=1.9; ctx.beginPath();
        ctx.moveTo(x-3,y+1.6); ctx.lineTo(x,y-1.6); ctx.lineTo(x+3,y+1.6);
        ctx.stroke();
    } else if (c.distress || c.objective || c.waypoint) {
        diamond(ctx,x,y,3.6,true);
        if (c.distress) {
            ctx.fillStyle=glass;
            ctx.fillRect(x-.65,y-2,1.3,2.4); ctx.fillRect(x-.65,y+1,1.3,1.2);
        }
    } else if (c.raceGate) {
        ctx.lineWidth=c.raceGate.state==='next'?2:1.2;
        circle(ctx,x,y,3.8);
    } else switch (c.type) {
        case 'hostile':
            diamond(ctx,x,y,c.surveyFlyby ? (c.capitalClass?2.6:1.5) : 3.2,true);
            break;
        case 'friendly': circle(ctx,x,y,2.4,true); break;
        case 'neutral': circle(ctx,x,y,1.8,true); break;
        case 'unknown': case 'unresolved':
            circle(ctx,x,y,3);
            if (c.type==='unknown') circle(ctx,x,y,1.1,true);
            break;
        case 'formation':
            circle(ctx,x,y,3.5+.55*c.strength);
            circle(ctx,x,y,1.65);
            if (mark.folded) {
                ctx.fillStyle=colors.echo;
                ctx.globalAlpha=echoOpacity(echoLife);
                circle(ctx,x,y,2.35,true);
            }
            break;
        case 'echo': {
            const size=1.75+.65*c.strength;
            ctx.lineWidth=1.4;
            ctx.strokeRect(x-size,y-size,size*2,size*2);
            break;
        }
        case 'intercept': {
            const a=Math.atan2(y,x);
            ctx.lineWidth=2.5;ctx.beginPath();
            ctx.arc(0,0,Math.hypot(x,y)*.9,a-.19,a+.19);ctx.stroke();
            break;
        }
        case 'missile':
            ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(-y,-x));
            ctx.beginPath();
            ctx.moveTo(-.5,-3);ctx.lineTo(2.5,0);ctx.lineTo(-.5,3);
            ctx.moveTo(-4.5,-3);ctx.lineTo(-1.5,0);ctx.lineTo(-4.5,3);
            ctx.lineWidth=3.3;ctx.strokeStyle=glass;ctx.stroke();
            ctx.lineWidth=1.7;ctx.strokeStyle='#ffbe68';ctx.stroke();
            ctx.restore();
            break;
        case 'mine': case 'armed-mine':
            diamond(ctx,x,y,2.5,c.type==='armed-mine');
            break;
        case 'exit': case 'gap':
            // Paired posts echo the real buoys, even at phone scale.
            ctx.beginPath();
            ctx.moveTo(x-2.2,y+2.6);ctx.lineTo(x-2.2,y-2.6);
            ctx.moveTo(x+2.2,y+2.6);ctx.lineTo(x+2.2,y-2.6);
            ctx.stroke();
            break;
        case 'location': case 'signal':
            diamond(ctx,x,y,2.7,c.type==='signal'||c.selected);
            break;
        default: {
            const size=c.selected?4.5:3;
            ctx.fillRect(x-size/2,y-size/2,size,size);
        }
    }
}

// A local iris on the new blip. The gaps leave the altitude tick clear
// and distinguish it from the continuous pulse and exposure rings.
export function drawAcquisitions(ctx,pool,radius,reduced) {
    let count=0;
    const compact=radius<62;
    for (let i=0;i<pool.length && count<3;i++) {
        const mark=pool[i],age=mark.contact.arrivalAge;
        if (age==null || age >= (reduced?1.2:1.6)) continue;
        let nearby=false;
        for (let j=0;j<i;j++) {
            const other=pool[j];
            if (other.acquiring && Math.abs(age-other.contact.arrivalAge)<.4 &&
                (mark.x-other.x)**2+(mark.y-other.y)**2<144) {nearby=true;break;}
        }
        if (nearby) continue;
        mark.acquiring=true;
        count++;
        const step=reduced?0:Math.max(0,6-Math.floor(age*6/.45));
        const r=6+step*(compact?5:8)/6;
        ctx.globalAlpha=reduced?1:age>.75 && age<.88 ? .38 : Math.min(1,(1.6-age)/.4);
        ctx.beginPath();
        for (let q=0;q<4;q++) {
            const a=q*Math.PI/2+.24;
            ctx.moveTo(mark.x+r*Math.cos(a),mark.y+r*Math.sin(a));
            ctx.arc(mark.x,mark.y,r,a,a+Math.PI/2-.48);
        }
        ctx.lineWidth=3.5;ctx.strokeStyle=glass;ctx.stroke();
        ctx.lineWidth=1.65;ctx.strokeStyle=amber;ctx.stroke();
    }
    return count;
}

export function drawRadarMarks(ctx,pool,contacts,radius,ratio,radialScale,combat,echoLife,reduced=false) {
    ctx.save();
    ctx.scale(ratio,ratio);
    projectMarks(pool,contacts,radius/ratio,radialScale);
    for (const mark of pool) drawCourse(ctx,mark,pool);
    drawAcquisitions(ctx,pool,radius/ratio,reduced);
    for (const mark of pool) {
        const {contact:c,x,y}=mark;
        if (c.type==='echo' && (mark.folded || echoLife<=0)) continue;
        ctx.globalAlpha=opacity(c,combat,echoLife);
        if (c.selected || c.type==='hostile' && (!c.surveyFlyby || c.capitalClass)) {
            ctx.fillStyle=glass;
            circle(ctx,x,y,c.selected?5:3.65,true);
        }
        ctx.fillStyle=ctx.strokeStyle=ink(c);
        ctx.lineWidth=1.25;
        if ((c.beyond || c.waypoint?.beyond || c.raceGate?.beyond) && !c.ghost) {
            const r=Math.hypot(x,y)||1;
            ctx.beginPath();
            ctx.moveTo(x*(1-4/r),y*(1-4/r));ctx.lineTo(x*(1-8/r),y*(1-8/r));ctx.stroke();
        }
        glyph(ctx,mark,echoLife);
        if (c.selected) brackets(ctx,x,y);
        elevation(ctx,mark,ratio);
    }
    ctx.restore();
}
