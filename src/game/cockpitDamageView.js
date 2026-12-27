import {APPROVED_COCKPIT_LAYOUT} from './cockpitDefinitions.js';
// Hull damage drawn into the painted cockpit itself. Glass cracks grow from
// the hull's own frame: they are traced in the cached frame alpha, stop at its
// struts and sit beneath the painting, so every canopy breaks along its own
// panes. Scorch is clipped to the painted metal. The painting's indicator
// lamps die, flicker and turn red, its seams spark and its console vents smoke
// (anchors from tools/assets/cockpit-damage-marks.py). Every layer redraws only
// when a crack appears or the cockpit is resized; the flight loop reads one
// dataset value and runs a timer.
import {COCKPIT_DAMAGE_MARKS} from './cockpitDamageMarks.js';

export const ALPHA_WIDTH = 371, ALPHA_HEIGHT = 170;
// Cracks per hull stage (hull above 75 %, 50 %, 25 %, 10 % and below).
export const CRACK_SITES = [0, 1, 3, 5, 8];
const MAX_PIXELS = 2.2e6;
const SIDES = ['left', 'right', 'top'];

export function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
        a = a + 0x6D2B79F5 >>> 0;
        let t = a;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
export const hashString = text => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
};

// A hull hit in ship-local axes (x right, y up, z forward negative) picks the
// canopy side that breaks. Hits from behind still crack the glass somewhere.
export function hitSide(x, y, z, random = Math.random) {
    const length = Math.hypot(x, y, z);
    if (!(length > 0)) return SIDES[Math.floor(random() * 3)];
    x /= length; y /= length; z /= length;
    if (z > .55) return SIDES[Math.floor(random() * 3)];
    if (y > .45 && Math.abs(x) < .6) return 'top';
    return x < 0 ? 'left' : 'right';
}

// The pilot keeps a clear sight line: no crack enters the aim zone before the
// last stage, and only the outer part of it then.
export function inSightZone(u, v, stage) {
    const rx = stage >= 4 ? .12 : .19, ry = stage >= 4 ? .14 : .21;
    const du = (u - .5) / rx, dv = (v - .44) / ry;
    return du * du + dv * dv < 1;
}

// Glass grid cells close to the frame, sorted into canopy sides once per
// painting. Monitor openings are glass in the alpha map but not canopy.
export function crackAnchors(alpha, monitors, width, blocked = monitorCells(monitors, width)) {
    const anchors = {left: [], right: [], top: []};
    for (let y = 2; y < ALPHA_HEIGHT - 2; y++) for (let x = 2; x < ALPHA_WIDTH - 2; x++) {
        const i = y * ALPHA_WIDTH + x;
        if (alpha[i] >= 40 || blocked[i]) continue;
        const u = x / ALPHA_WIDTH, v = y / ALPHA_HEIGHT;
        if (inSightZone(u, v, 0) || v > .8) continue;
        let frame = false;
        for (let dy = -3; dy <= 3 && !frame; dy++) for (let dx = -3; dx <= 3; dx++) {
            if (alpha[(y + dy) * ALPHA_WIDTH + x + dx] > 200) { frame = true; break; }
        }
        if (!frame) continue;
        const side = v < .3 && u > .26 && u < .74 ? 'top' : u < .5 ? 'left' : 'right';
        anchors[side].push(x, y);
    }
    return anchors;
}

function monitorCells(monitors, width) {
    const blocked = new Uint8Array(ALPHA_WIDTH * ALPHA_HEIGHT), scale = ALPHA_WIDTH / width;
    for (const m of Object.values(monitors ?? {})) {
        const x0 = Math.floor(m.x * scale) - 1, x1 = Math.ceil((m.x + m.width) * scale) + 1;
        const y0 = Math.floor(m.y * scale) - 1, y1 = Math.ceil((m.y + m.height) * scale) + 1;
        for (let y = Math.max(0, y0); y < Math.min(ALPHA_HEIGHT, y1); y++)
            for (let x = Math.max(0, x0); x < Math.min(ALPHA_WIDTH, x1); x++) blocked[y * ALPHA_WIDTH + x] = 1;
    }
    return blocked;
}

// One fracture: radial cracks from a crushed core with spider-web rings, or
// (the first, quiet stage) stress cracks running off the frame. Paths are in
// alpha-grid cells; each segment carries its width and its share of the
// growth, so a new crack can spread outward over a few frames.
export function growFracture({alpha, blocked, x, y, kind, stage, random, project}) {
    // All branching decisions are made in the pane's tangent frame.
    // Only the visibility test and the final cached paths use screen space.
    const projected=[0,0];
    const glass = (px, py) => {
        if (project) {
            project(px-x, py-y, projected);
            px=projected[0]; py=projected[1];
        }
        const gx = Math.floor(px), gy = Math.floor(py);
        if (gx < 1 || gy < 1 || gx >= ALPHA_WIDTH - 1 || gy >= ALPHA_HEIGHT - 1) return false;
        const i = gy * ALPHA_WIDTH + gx;
        return alpha[i] < 110 && !blocked[i] && !inSightZone(px / ALPHA_WIDTH, py / ALPHA_HEIGHT, stage);
    };
    const paths = [], rings = [];
    function finish(core) {
        const site={x,y,kind,paths,rings,core};
        if(!project)return site;
        for(const points of [...paths.map(p=>p.points),...rings]){
            for(let i=0;i<points.length;i+=2){
                project(points[i]-x,points[i+1]-y,projected);
                points[i]=projected[0]; points[i+1]=projected[1];
            }
        }
        // Tangents also foreshorten the crushed centre and its light spill.
        const u=project(1,0,[]),v=project(0,1,[]);
        site.basis=[u[0]-x,u[1]-y,v[0]-x,v[1]-y];
        return site;
    }
    // Away from the frame: the mean direction to nearby glass.
    let ax = 0, ay = 0;
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        if ((dx || dy) && glass(x + dx, y + dy)) { ax += dx; ay += dy; }
    }
    const away = Math.atan2(ay, ax || 1e-6);
    const branching = kind === 'stress' ? .05 : .022, maxDepth = kind === 'stress' ? 2 : 1;
    const walk = (sx, sy, angle, length, width, start, depth) => {
        const path = [sx, sy];
        let px = sx, py = sy, heading = angle;
        const step = .55, steps = Math.ceil(length / step);
        for (let s = 1; s <= steps; s++) {
            // Glass breaks in straight runs with sharp kinks, not wiggles.
            heading += (random() - .5) * .07 + (random() < .07 ? (random() < .5 ? -1 : 1) * (.25 + random() * .4) : 0);
            const nx = px + Math.cos(heading) * step, ny = py + Math.sin(heading) * step;
            if (!glass(nx, ny)) {
                // Run the last fraction into the frame; the painting covers it.
                if (project) path.push(px,py);
                else path.push(px + Math.cos(heading) * step * 2, py + Math.sin(heading) * step * 2);
                break;
            }
            px = nx; py = ny;
            if (s % 3 === 0 || s === steps) path.push(px, py);
            if (depth < maxDepth && s > 5 && random() < (depth ? branching / 2 : branching)) {
                const branch = heading + (random() < .5 ? -1 : 1) * (.42 + random() * .4);
                walk(px, py, branch, (length - s * step) * (.35 + random() * .4), width * .6, start + s / steps * .7, depth + 1);
            }
        }
        if (path.length >= 4) paths.push({points: path, width, start});
        return path;
    };
    if (kind === 'stress') {
        const count = 2 + Math.floor(random() * 2);
        for (let k = 0; k < count; k++) walk(x, y, away + (random() - .5) * 1.4, (22 + random() * 30)*(project?1.6:1), (.75 + random() * .3)*(project?1.6:1), 0, 0);
        return finish(0);
    }
    const rays = 7 + Math.floor(random() * 5), reach = (stage >= 4 ? 40 : stage >= 3 ? 30 : 22) + random() * 16;
    const spokes = [];
    const offset = random() * Math.PI * 2;
    for (let k = 0; k < rays; k++) {
        const angle = offset + k / rays * Math.PI * 2 + (random() - .5) * .5;
        // Rays heading into the frame stay short; the open glass takes the rest.
        const into = Math.cos(angle - away) < -.2;
        const stretch=project?(k%3===0?2.15:1.28):1;
        spokes.push(walk(x, y, angle, (into ? .3 : 1) * reach * (.55 + random() * .6)*stretch, (1 + random() * .45)*(project?1.3:1), 0, 0));
    }
    // Spider-web rings join neighbouring spokes at two radii.
    for (const radius of [3.5 + random() * 1.5, 7.5 + random() * 3, 13 + random() * 4]) {
        const marks = spokes.map(points => {
            for (let i = 2; i < points.length; i += 2)
                if (Math.hypot(points[i] - x, points[i + 1] - y) >= radius) return [points[i], points[i + 1]];
            return null;
        });
        for (let k = 0; k < marks.length; k++) {
            const a = marks[k], b = marks[(k + 1) % marks.length];
            if (!a || !b || random() < .25) continue;
            const bow = 1 + (random() - .3) * .35;
            const mx=x+((a[0]+b[0])/2-x)*bow,my=y+((a[1]+b[1])/2-y)*bow;
            if(project && !glass(mx,my))continue;
            rings.push([a[0], a[1], mx, my, b[0], b[1]]);
        }
    }
    return finish(2 + random() * 1.6);
}

export class CockpitDamageView {
    constructor(instruments, frame, under = frame) {
        this.instruments = instruments; this.frame = frame;
        this.glass = document.createElement('canvas'); this.glass.className = 'cockpit-crack-layer';
        this.metal = document.createElement('canvas'); this.metal.className = 'cockpit-scorch-layer';
        this.alert = document.createElement('canvas'); this.alert.className = 'cockpit-alert-layer';
        this.fx = document.createElement('div'); this.fx.className = 'cockpit-damage-fx';
        for (const el of [this.glass, this.metal, this.alert, this.fx]) el.setAttribute('aria-hidden', 'true');
        // Beneath the painting (and any exterior armour), which hides every
        // crack end that runs into a strut.
        under.before(this.glass);
        frame.after(this.metal, this.alert, this.fx);
        this.bursts = Array.from({length: 3}, () => {
            const burst = document.createElement('span'); burst.className = 'cockpit-spark-burst';
            burst.innerHTML = '<b></b>' + '<i></i>'.repeat(9);
            this.fx.append(burst);
            return burst;
        });
        this.nextBurst = 0;
        this.reset();
    }
    reset() {
        this.sites = []; this.pendingSides = []; this.stage = 0; this.drawnStage = -1; this.growing = 0;
        this.ambientAt = 0; this.size = null;
        this.fx.querySelectorAll('.cockpit-lamp-fault,.cockpit-smoke,.cable-ember').forEach(el => el.remove());
        this.lamps = []; this.smoke = [];
        this.model?.smoke?.setLevel(0);
        for (const canvas of [this.glass, this.metal, this.alert]) { canvas.width = canvas.height = 0; canvas.hidden = true; }
        this.fx.hidden = true;
    }
    activate(id, definition) {
        this.reset();
        this.id = id; this.definition = definition; this.marks = COCKPIT_DAMAGE_MARKS[id] ?? {lamps: [], seams: [], vents: []};
        this.alpha = undefined; this.anchors = undefined;
        this.seed = hashString(id);
        const random = mulberry(this.seed ^ 0x51ed);
        // Each lamp fails at its own point; the master caution lamps survive.
        this.lampFate = this.marks.lamps.map(() => random());
        this.brokenSeam = this.marks.seams.length ? Math.floor(random() * this.marks.seams.length) : -1;
    }
    // A model supplies its own lamps, scorch and exposed cable ends. Only
    // use painted fault decals on shells with the matching artwork.
    setModel(model) {
        if(this.model===model)return;
        this.model?.smoke?.clear();
        this.model=model;
        this.alpha=undefined;
        this.reset();
    }
    setAlpha(alpha) {
        this.alpha = alpha;
        const {monitors,width}=this.model?APPROVED_COCKPIT_LAYOUT:this.definition;
        const excluded=this.model ? [...Object.values(monitors),...this.model.clearance] : monitors;
        this.blocked = monitorCells(excluded, width);
        this.anchors = crackAnchors(alpha, monitors, width, this.blocked);
        this.drawnStage = -1;
    }
    deactivate() { this.reset(); this.definition = undefined; }
    hit(x, y, z, strength = 0) {
        if (!this.definition) return;
        const side = hitSide(x, y, z);
        this.pendingSides.push(side);
        if (this.pendingSides.length > 4) this.pendingSides.shift();
        if (!this.reduced && this.stage > 0 || strength > .04) this.spark(side, Math.min(1, .45 + strength * 6));
    }
    // Called every flight frame; work happens only on change.
    update(stage, reduced, width, height, now) {
        if (!this.definition) return;
        const modeChanged=this.reduced!==reduced || this.smokeMotion?.matches!==this.smokeReduced;
        this.reduced = reduced;
        if (stage !== this.stage) this.setStage(stage);
        else if(this.model && modeChanged && stage)this.updateSmoke();
        if (!this.alpha || this.stage === 0) return;
        if (!this.size || this.size.width !== width || this.size.height !== height) { this.size = {width, height}; this.drawnStage = -1; }
        if (this.drawnStage !== this.stage || this.growing > 0) this.draw(now);
        if (this.stage >= 3 && !reduced && now >= this.ambientAt && (this.model || this.brokenSeam >= 0)) {
            const random = Math.random;
            this.ambientAt = now + (this.stage >= 4 ? 900 : 1700) + random() * 2600;
            this.spark(null, this.stage >= 4 ? .75 : .45, this.model ? undefined : this.brokenSeam);
        }
    }
    setStage(stage) {
        const previous = this.stage;
        this.stage = stage;
        if (stage === 0) { this.reset(); this.stage = 0; return; }
        if (stage < previous) this.sites.length = Math.min(this.sites.length, CRACK_SITES[stage]);
        this.drawnStage = -1;
        this.fx.hidden = false;
        if (!this.model) this.updateLamps();
        this.updateSmoke();
        this.fx.dataset.stage = String(stage);
    }
    addSites(now) {
        const want = CRACK_SITES[this.stage];
        let added = false;
        while (this.sites.length < want) {
            const index = this.sites.length;
            const random = mulberry(this.seed + index * 7919);
            const side = this.pendingSides.shift() ?? SIDES[Math.floor(random() * 3)];
            const pool = this.anchors?.[side]?.length ? this.anchors[side] : this.anchors?.[SIDES.find(s => this.anchors[s].length)];
            if (!pool?.length) break;
            let x = 0, y = 0;
            for (let attempt = 0; attempt < 24; attempt++) {
                const k = Math.floor(random() * pool.length / 2) * 2;
                x = pool[k]; y = pool[k + 1];
                if(this.model && attempt<20 && y<22)continue;
                if (this.sites.every(site => Math.hypot(site.x - x, site.y - y) > 22)) break;
            }
            // Alternate edge tension and impact sites on the 3D shell.
            const kind = index === 0 || (this.model && index%3===0) ? 'stress' : 'impact';
            // Strikes land a little off the frame, into the open glass.
            if (kind === 'impact') {
                const site = growFracture({alpha: this.alpha, blocked: this.blocked, x, y, kind: 'stress', stage: this.stage, random: mulberry(this.seed + index)});
                const lead = site.paths[0]?.points;
                if (lead && lead.length >= 6) { const i = Math.min(lead.length - 2, 6 + Math.floor(random() * 3) * 2); x = lead[i]; y = lead[i + 1]; }
            }
            const project=this.model?.paneProjection(x,y,ALPHA_WIDTH,ALPHA_HEIGHT);
            const fracture = growFracture({alpha: this.alpha, blocked: this.blocked, x, y, kind, stage: this.stage, random, project});
            if(project && kind==='stress'){
                // Join the fault to its actual gasket, a few cells away
                // from the seed. The underlying glass is above WebGL.
                let best=Infinity,edgeX=x,edgeY=y;
                for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
                    const dist=dx*dx+dy*dy;
                    if(dist<best && this.alpha[(y+dy)*ALPHA_WIDTH+x+dx]>200){
                        best=dist;edgeX=x+dx;edgeY=y+dy;
                    }
                }
                fracture.paths.push({points:[edgeX,edgeY,x,y],width:1.55,start:0});
            }
            fracture.born = now; fracture.side = side;
            this.sites.push(fracture);
            added = true;
        }
        if (added) this.growing = 1;
    }
    resize(canvas, width, height) {
        const ratio = Math.min(globalThis.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)));
        const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        canvas.hidden = false;
        return {ctx: canvas.getContext('2d'), sx: w / ALPHA_WIDTH, sy: h / ALPHA_HEIGHT, ratio};
    }
    draw(now) {
        this.addSites(now);
        const {width, height} = this.size;
        const glass = this.resize(this.glass, width, height);
        const {ctx, sx, sy, ratio} = glass;
        ctx.clearRect(0, 0, this.glass.width, this.glass.height);
        let growing = false;
        for (const site of this.sites) {
            const grown = Math.min(1, (now - site.born) / 220);
            if (grown < 1) growing = true;
            drawFracture(ctx, site, sx, sy, ratio, grown, this.stage);
        }
        this.growing = growing ? 1 : 0;
        if (!this.model && (!growing || this.drawnStage !== this.stage)) this.drawMetal();
        this.drawnStage = this.stage;
    }
    drawMetal() {
        const {width, height} = this.size;
        const {ctx, sx, sy, ratio} = this.resize(this.metal, width, height);
        const w = this.metal.width, h = this.metal.height;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, w, h);
        const random = mulberry(this.seed ^ 0xa11);
        // Scorch where each fracture meets the frame, and on the console.
        const scorch = (x, y, radius, strength) => {
            // Soot: a dark core with streaks blown outward, neutral grey-black.
            const g = ctx.createRadialGradient(x, y, 0, x, y, radius * .6);
            g.addColorStop(0, `rgba(6,6,6,${.85 * strength})`); g.addColorStop(.6, `rgba(14,13,12,${.4 * strength})`); g.addColorStop(1, 'rgba(14,13,12,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, radius * .6, 0, Math.PI * 2); ctx.fill();
            const rays = 9 + Math.floor(random() * 6);
            for (let k = 0; k < rays; k++) {
                const a = k / rays * Math.PI * 2 + random() * .5, l = radius * (.55 + random() * .65), spread = .07 + random() * .1;
                const ray = ctx.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
                ray.addColorStop(0, `rgba(8,8,8,${.55 * strength})`); ray.addColorStop(1, 'rgba(8,8,8,0)');
                ctx.fillStyle = ray; ctx.beginPath(); ctx.moveTo(x, y);
                ctx.lineTo(x + Math.cos(a - spread) * l, y + Math.sin(a - spread) * l); ctx.lineTo(x + Math.cos(a + spread) * l, y + Math.sin(a + spread) * l);
                ctx.closePath(); ctx.fill();
            }
            // Gouges: a few parallel scrapes of bare metal.
            if (random() < .7) {
                const a = random() * Math.PI, cx = x + (random() - .5) * radius * .8, cy = y + (random() - .5) * radius * .5, l = radius * (.35 + random() * .4);
                ctx.lineWidth = Math.max(.7, ratio * .75);
                for (let k = 0; k < 2 + Math.floor(random() * 3); k++) {
                    const ox = -Math.sin(a) * k * ratio * 2.2, oy = Math.cos(a) * k * ratio * 2.2;
                    ctx.strokeStyle = `rgba(206,212,216,${(.45 + random() * .3) * strength})`;
                    ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy); ctx.lineTo(cx + ox + Math.cos(a) * l * (.6 + random() * .4), cy + oy + Math.sin(a) * l * (.6 + random() * .4)); ctx.stroke();
                }
            }
        };
        // Rounds that came through: a punched hole, torn petals and soot.
        const hole = (x, y, radius) => {
            scorch(x, y, radius * 4.5, .8);
            const g = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.6);
            g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.55, 'rgba(6,4,3,.95)'); g.addColorStop(.75, 'rgba(150,140,128,.85)'); g.addColorStop(1, 'rgba(40,30,22,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, radius * 1.6, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(225,228,230,.75)'; ctx.lineWidth = Math.max(.8, ratio * .9);
            for (let k = 0; k < 6; k++) {
                const a = random() * Math.PI * 2, r0 = radius * .9, r1 = radius * (1.6 + random() * .9);
                ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
            }
        };
        // Console panels below the monitors' tops, away from the glass.
        const consolePoint = () => {
            for (let attempt = 0; attempt < 60; attempt++) {
                const u = random() < .5 ? .03 + random() * .2 : .77 + random() * .2, v = .7 + random() * .27;
                if (this.alpha[Math.floor(v * ALPHA_HEIGHT) * ALPHA_WIDTH + Math.floor(u * ALPHA_WIDTH)] > 250) return [u * w, v * h];
            }
            return null;
        };
        if (this.stage >= 2) for (const site of this.sites) scorch(site.x * sx, site.y * sy, (site.kind === 'impact' ? 11 : 7) * sx, site.kind === 'impact' ? 1 : .7);
        const holes = [0, 0, 2, 4, 6][this.stage];
        for (let k = 0; k < holes; k++) { const p = consolePoint(); if (p) hole(p[0], p[1], (1 + random() * .7) * sx); }
        if (this.stage >= 3) {
            const count = this.stage >= 4 ? 5 : 3;
            for (let k = 0; k < count; k++) {
                const seam = this.marks.seams[Math.floor(random() * this.marks.seams.length)];
                if (seam) scorch(seam[0] * w, seam[1] * h, (10 + random() * 8) * sx, .95);
            }
            for (const [x, y] of this.marks.vents) scorch(x * w, y * h, 15 * sx, this.stage >= 4 ? 1 : .65);
        }
        // Keep everything on the painted metal.
        ctx.globalCompositeOperation = 'destination-in';
        if (this.frame.complete && this.frame.naturalWidth) ctx.drawImage(this.frame, 0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        // Emergency lighting washes the frame red from below at the last stage.
        if (this.stage >= 4) {
            const alert = this.resize(this.alert, width, height).ctx;
            alert.globalCompositeOperation = 'source-over';
            alert.clearRect(0, 0, this.alert.width, this.alert.height);
            // Light from the console floor: it reaches the panels, not the canopy struts.
            const g = alert.createLinearGradient(0, this.alert.height, 0, this.alert.height * .6);
            g.addColorStop(0, 'rgba(255,40,24,.9)'); g.addColorStop(.55, 'rgba(220,30,20,.35)'); g.addColorStop(1, 'rgba(160,20,16,0)');
            alert.fillStyle = g; alert.fillRect(0, 0, this.alert.width, this.alert.height);
            alert.globalCompositeOperation = 'destination-in';
            if (this.frame.complete && this.frame.naturalWidth) alert.drawImage(this.frame, 0, 0, this.alert.width, this.alert.height);
        } else if (!this.alert.hidden) { this.alert.width = this.alert.height = 0; this.alert.hidden = true; }
    }
    updateLamps() {
        for (const el of this.lamps) el.remove();
        this.lamps = [];
        const stage = this.stage;
        this.marks.lamps.forEach(([x, y, r], index) => {
            const fate = this.lampFate[index];
            const state = stage >= 4 ? fate < .5 ? 'dead' : 'alarm'
                : stage >= 3 ? fate < .4 ? 'dead' : fate < .65 ? 'flicker' : ''
                : stage >= 2 ? fate < .25 ? 'dead' : fate < .4 ? 'flicker' : '' : '';
            if (!state) return;
            const el = document.createElement('i');
            el.className = 'cockpit-lamp-fault'; el.dataset.state = state;
            const size = Math.max(r * 2.6, .006);
            Object.assign(el.style, {left: `${x * 100}%`, top: `${y * 100}%`, width: `${size * 100}%`});
            el.style.setProperty('--lamp-delay', `${-(fate * 3).toFixed(2)}s`);
            this.fx.append(el); this.lamps.push(el);
        });
    }
    updateSmoke() {
        for (const el of this.smoke) el.remove();
        this.smoke = [];
        if (this.model) {
            // The leaks are part of the 3D interior. Here they only follow
            // the hull stage, with a small ember seated in each tear.
            this.smokeMotion??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
            this.smokeReduced=this.smokeMotion?.matches;
            if(this.reduced||this.smokeReduced)this.model.smoke.clear();
            else this.model.smoke.setLevel(this.stage);
            this.fx.hidden=this.reduced || this.stage<2;
            if(this.fx.hidden)return;
            for(const {x,y,stage} of this.model.vents){
                if(stage>this.stage)continue;
                const duration=4.8-.4*this.stage+x;
                const ember=document.createElement('i');
                ember.className='cable-ember';
                Object.assign(ember.style,{left:x*100+'%',top:y*100+'%',animationDelay:-duration+'s'});
                this.fx.append(ember);this.smoke.push(ember);
            }
            return;
        }
        if (this.stage < 3) return;
        this.marks.vents.forEach(([x, y], index) => {
            if (this.stage < 4 && index % 2) return;
            for (let k = 0; k < 2; k++) {
                const el = document.createElement('i');
                el.className = 'cockpit-smoke';
                Object.assign(el.style, {left: `${x * 100}%`, top: `${y * 100}%`});
                // Custom properties need setProperty; style assignment ignores them.
                el.style.setProperty('--smoke-delay', `${-(index * 1.7 + k * 3.1).toFixed(1)}s`);
                el.style.setProperty('--smoke-drift', `${(x < .5 ? 1 : -1) * (14 + k * 10)}px`);
                this.fx.append(el); this.smoke.push(el);
            }
        });
    }
    // A short spray from a seam on the struck side, pointing into the glass.
    spark(side, strength, seamIndex) {
        if (this.model && this.stage < 3) return;
        const seams = this.model?.seams ?? this.marks.seams;
        if (!seams.length || this.reduced || !this.definition) return;
        let seam = this.model && this.stage === 3 ? seams[0] : seams[seamIndex];
        if (!seam && this.model && !side) seam = seams[Math.floor(Math.random() * seams.length)];
        if (!seam) {
            const pick = seams.filter(([x, y]) => side === 'top' ? y < .62 : side === 'left' ? x < .5 : x >= .5);
            const pool = pick.length ? pick : seams;
            seam = pool[Math.floor(Math.random() * pool.length)];
        }
        const burst = this.bursts[this.nextBurst++ % this.bursts.length];
        burst.style.left = `${seam[0] * 100}%`; burst.style.top = `${seam[1] * 100}%`;
        const base = Math.atan2(seam[3], seam[2]) * 180 / Math.PI;
        this.fx.hidden = false;
        if (typeof burst.animate !== 'function') return;
        const flash = burst.firstElementChild;
        flash.animate([{opacity: .95, transform: 'translate(-50%,-50%) scale(.6)'}, {opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)'}],
            {duration: 180 + 120 * strength, easing: 'ease-out'});
        for (const streak of burst.querySelectorAll('i')) {
            const angle = base + (Math.random() - .5) * 110, reach = (26 + Math.random() * 70) * strength;
            const fall = 6 + Math.random() * 18;
            streak.animate([
                {opacity: 1, transform: `rotate(${angle}deg) translateX(0) scaleX(.25)`},
                {opacity: .9, offset: .35, transform: `rotate(${angle + 4}deg) translateX(${reach * .55}px) scaleX(1)`},
                {opacity: 0, transform: `rotate(${angle + 9}deg) translate(${reach}px, ${fall}px) scaleX(.4)`},
            ], {duration: 260 + Math.random() * 300 * strength, easing: 'cubic-bezier(.15,.7,.35,1)', delay: Math.random() * 40});
        }
    }
}

function drawFracture(ctx, site, sx, sy, ratio, grown, stage) {
    const line = Math.max(1, ratio * 1.05);
    function localGlass() {
        ctx.save();
        if (!site.basis)return;
        const [ux,uy,vx,vy]=site.basis,cx=site.x*sx,cy=site.y*sy;
        ctx.translate(cx,cy);
        ctx.transform(ux,uy*sy/sx,vx*sx/sy,vy,0,0);
        ctx.translate(-cx,-cy);
    }
    // Milky delamination around strikes once the canopy is failing.
    if (site.kind === 'impact') {
        localGlass();
        const cx = site.x * sx, cy = site.y * sy, haze = (stage >= 4 ? 30 : stage >= 3 ? 18 : 11) * sx * grown;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, haze);
        g.addColorStop(0, `rgba(205,222,228,${stage >= 3 ? .2 : .13})`); g.addColorStop(1, 'rgba(205,222,228,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, haze, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }
    const trace = (points, start) => {
        const span = Math.max(0, Math.min(1, (grown - start) / Math.max(.05, 1 - start)));
        if (span <= 0) return false;
        const count = Math.max(2, Math.ceil(points.length / 2 * span));
        ctx.beginPath(); ctx.moveTo(points[0] * sx, points[1] * sy);
        for (let i = 1; i < count; i++) ctx.lineTo(points[i * 2] * sx, points[i * 2 + 1] * sy);
        return true;
    };
    ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
    // Slivers of separated laminate alternate between reflecting the sky
    // and showing the dark interlayer along the long faults.
    if(site.basis && grown>.45)for(const [i,path] of site.paths.entries()){
        const p=path.points;
        if(p.length<12 || i%3===2 || path.start>grown)continue;
        const end=Math.min(p.length-2,2*Math.floor(4+grown*6));
        const dx=p[end]-p[0],dy=p[end+1]-p[1],size=Math.hypot(dx,dy);
        if(size<2)continue;
        const scale=(i%2?1:-1)*Math.min(1.7,size*.16)/size;
        ctx.beginPath();
        for(let j=0;j<=end;j+=2)ctx.lineTo(p[j]*sx,p[j+1]*sy);
        ctx.lineTo((p[4]-dy*scale)*sx,(p[5]+dx*scale)*sy);
        ctx.closePath();
        ctx.fillStyle=i%2?'rgba(181,226,240,.29)':'rgba(6,23,36,.48)';
        ctx.fill();
    }
    // The broken planes catch light in a soft band either side of a crack.
    for (const path of site.paths) {
        if (!trace(path.points, path.start)) continue;
        ctx.strokeStyle = 'rgba(190,226,238,.1)'; ctx.lineWidth = line * path.width * 5; ctx.stroke();
    }
    // Dark refraction edge, then the bright hairline above it.
    for (const pass of [0, 1]) {
        ctx.save();
        if (!pass) ctx.translate(line * .9, line * 1.1);
        for (const path of site.paths) {
            if (!trace(path.points, path.start)) continue;
            ctx.strokeStyle = pass ? `rgba(222,240,245,${.42 + .32 * path.width / 1.45})` : 'rgba(3,9,13,.5)';
            ctx.lineWidth = line * path.width * (pass ? 1 : 1.6);
            ctx.stroke();
        }
        if (grown > .45) for (const r of site.rings) {
            ctx.beginPath(); ctx.moveTo(r[0] * sx, r[1] * sy); ctx.quadraticCurveTo(r[2] * sx, r[3] * sy, r[4] * sx, r[5] * sy);
            ctx.strokeStyle = pass ? 'rgba(220,238,242,.62)' : 'rgba(3,9,13,.42)';
            ctx.lineWidth = line * (pass ? .75 : 1.3); ctx.stroke();
        }
        ctx.restore();
    }
    // Glints catch the light on a few long cracks.
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = line * .55;
    site.paths.forEach((path, index) => {
        if (index % 3 || path.points.length < 8 || !trace(path.points.slice(2, 8), path.start)) return;
        ctx.stroke();
    });
    // The crushed core of a strike.
    if (site.core) {
        localGlass();
        const cx = site.x * sx, cy = site.y * sy, r = site.core * sx;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.4);
        g.addColorStop(0, 'rgba(236,246,248,.85)'); g.addColorStop(.45, 'rgba(206,226,232,.5)'); g.addColorStop(1, 'rgba(206,226,232,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(250,253,255,.85)'; ctx.lineWidth = line * .7;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
            const a = k / 7 * Math.PI * 2 + site.x, rr = r * (.55 + (k * 37 % 10) / 22);
            const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
            if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
        ctx.restore();
    }
}
