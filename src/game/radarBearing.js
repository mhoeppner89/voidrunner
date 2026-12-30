// Presentation only. Work on the pilot's final HUD list, after multiplayer
// filtering. Anonymous returns have no identity, hull count or true velocity.
import {Quaternion, Vector3} from 'three';
import {distanceSq} from './sensors.js';

const inverse = new Quaternion(), offset = new Vector3(), eye = new Vector3();
const rank = c => c.selected ? 4 : c.capitalClass === 'frigate' ? 3 : c.capitalClass ? 2 : 1;
const clamp = x => Math.max(0, Math.min(1, x));

// A loose group keeps one elevation indicator. Keep all the actual blips,
// using a selected member first, then the largest visible hull as the anchor.
function groupsFor(scope, contacts, player) {
    const groups = scope.bearingGroups ??= [];
    groups.length = 0;
    for (const c of contacts) {
        if (!c.fix || c.ghost || c.type === 'echo') continue;
        if (c.type === 'formation' || c.surveySignal) {
            groups.push(c);
            continue;
        }
        if (c.type !== 'hostile' || c.surveyFlyby && !c.surveyPass) continue;
        // Nearby dogfighters need their own elevation, even on a crossing pass.
        if (!c.surveyPass && distanceSq(c.fix,player.position)<450**2) continue;
        let leader;
        for (const g of groups) {
            if (g.type !== 'hostile' || !!g.surveyPass !== !!c.surveyPass) continue;
            if (c.surveyPass || distanceSq(g.fix,c.fix) < 400**2) { leader = g; break; }
        }
        if (!leader) {
            c.bearingGroup = groups.length;
            groups.push(c);
            continue;
        }
        c.bearingGroup = leader.bearingGroup;
        if (rank(c) > rank(leader)) {
            groups[c.bearingGroup] = c;
            leader.groupMember = true;
            c.groupLeader = true;
        } else {
            c.groupMember = true;
            leader.groupLeader = true;
        }
    }
    return groups;
}

// Keep a short world-space history. Turning, rolling, zooming and flying
// past a stationary return must never produce a spurious inbound trail.
function sample(track, mark, now, player) {
    const p = mark.fix, samples = track.samples;
    if (!samples.length || now - samples.at(-1).time >= .5) {
        const sample = samples.length < 7 ? {point:[0,0,0]} : samples.shift();
        sample.time = now;
        for (let i=0;i<3;i++) sample.point[i] = p[i];
        samples.push(sample);
    }
    const start = samples[0];
    if (now - start.time < .8) return;
    const past = start.point;
    const moved = distanceSq(p,past);
    if (moved < 12**2) { track.inbound=false; return; }
    const here = player.position;
    const closing = (past[0]-p[0])*(p[0]-here[0]) + (past[1]-p[1])*(p[1]-here[1]) + (past[2]-p[2])*(p[2]-here[2]);
    track.inbound = closing > .25 * Math.sqrt(moved * distanceSq(p,here));
    inverse.fromArray(player.rotation).invert();
    offset.set(past[0]-p[0],past[1]-p[1],past[2]-p[2]).applyQuaternion(inverse);
    const length = Math.hypot(offset.x,offset.z);
    if (length > .2*Math.sqrt(moved)) {
        mark.trailX = offset.x/length;
        mark.trailY = offset.z/length;
    }
}

function trackFor(scope, mark, now) {
    const tracks = scope.bearingTracks;
    const id = mark.surveySignal || mark.surveyPass ? 'survey-convoy' : mark.trackId;
    let track = tracks.find(t=>!t.used && t.id === id && (id != null || distanceSq(t.fix,mark.fix)<300**2));
    if (!track) {
        track = {id, samples:[], fix:[0,0,0]};
        tracks.push(track);
    }
    if (track.last != null && (now-track.last > 1 || distanceSq(track.fix,mark.fix)>300**2 ||
        track.resolved !== (mark.type==='hostile') || track.anchor !== mark.bearingId)) {
        // Never paint a course between two different members on identification.
        track.samples.length = 0;
        track.inbound = false;
        track.checkAt = undefined;
        track.facingAt = undefined;
    }
    track.used = true;
    track.last = now;
    track.anchor = mark.bearingId;
    track.resolved = mark.type==='hostile';
    for (let i=0;i<3;i++) track.fix[i] = mark.fix[i];
    return track;
}

export function updateBearing(scope, contacts, player, now, camera, hiding, clearView) {
    const tracks = scope.bearingTracks ??= [];
    for (let i=tracks.length-1;i>=0;i--) {
        const t = tracks[i];
        if (now < t.last || now-t.last > (t.id == null ? 1 : 15)) tracks.splice(i,1);
        else t.used = false;
    }
    let chosen, best = -Infinity;
    for (const mark of groupsFor(scope,contacts,player)) {
        const survey = mark.surveySignal || mark.surveyPass;
        if (!survey && !mark.capitalClass && !mark.groupLeader && mark.type !== 'formation') continue;
        const t = trackFor(scope,mark,now);
        sample(t,mark,now,player);
        // A broad return alone cannot identify a hostile. Only draw attention
        // to a strong closing signal or an incoming hostile group/heavy hull.
        const km = Math.sqrt(distanceSq(player.position,mark.fix));
        if (!survey && (!t.inbound || km<450 || mark.selected || t.seen ||
            (mark.type==='formation' && mark.strength<2))) continue;
        t.calledAt ??= now;
        if (!survey && now-t.calledAt>14) continue;
        const priority = (survey ? 10 : 0) + (scope.bearingFocus===t ? 3 : 0) + (t.resolved ? 1 : 0) - Math.min(1,km/5000);
        if (priority>best) {chosen=t;best=priority;}
    }
    scope.bearingFocus = chosen;
    if (!chosen || !camera?.matrixWorldInverse) return;
    const t = chosen;
    if (hiding && !t.hiding) { t.seen = false; t.facingAt = undefined; }
    t.hiding = hiding;
    if (t.seen) return;
    offset.fromArray(t.fix).applyMatrix4(camera.matrixWorldInverse);
    const lateral = Math.hypot(offset.x,offset.y);
    const angle = Math.atan2(lateral,-offset.z);
    // Behind the pilot, retain the previous turn close to dead astern.
    if (angle > .045 && angle < Math.PI-.06 || t.angle == null) {
        if (lateral > .0001) t.angle = Math.atan2(-offset.y,offset.x);
        else t.angle ??= Math.PI/2;
    }
    const survey = t.id==='survey-convoy';
    let fade = 1;
    if (angle < .38 && t.resolved) {
        // A bulkhead between pilot and formation isn't a successful sighting.
        if (t.checkAt==null || now>=t.checkAt) {
            t.clear = clearView(eye.fromArray(player.position),offset.fromArray(t.fix),t.anchor??t.id,survey);
            t.checkAt = now+.2;
        }
        if (t.clear) {
            t.facingAt ??= now;
            fade = 1-clamp((now-t.facingAt-.45)/.85);
            if (!fade) {t.seen=true;return;}
        } else t.facingAt=undefined;
    } else t.facingAt=undefined;
    t.opacity = fade * (survey && !hiding ? .66 : .9);
    return t;
}
