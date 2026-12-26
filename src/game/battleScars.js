// Lasting battle damage on NPC hulls. Each struck hull keeps up to twelve
// marks in its own frame and its own paint program draws them: soot, stripped
// armour, torn plates with machinery behind them, cooling metal and failing
// lamps. The marks add no draw, texture or per-frame allocation.
//
// Ownership: every material starts on the shared empty block. Only a mesh
// inside a struck ship binds marks, at its own draw, and never through paint
// flagged `shared`. Previews, exhibits, turret batches and wreck clones keep
// the empty block even though they run the same program.
import * as THREE from 'three';
import {finishHull} from './flightArt.js';

export const SCAR_LIMIT = Object.freeze({desktop: 12, phone: 8});
export const SCAR_PROGRAM = ':battle-scars-v1';
const SLOTS = SCAR_LIMIT.desktop, STRIDE = 12;
const X = 0, RADIUS = 3, NX = 4, TURN = 7, DEPTH = 8, HEAT = 9, STYLE = 10, REACH = 11;
// Depth from which a plate is torn open instead of scorched.
export const BREACH_DEPTH = .75;
export const STYLE_ID = Object.freeze({burn: 0, punch: 1, blast: 2, ion: 3});
// Depth added per hit, mark size relative to the hull's own, look.
const HITS = Object.freeze({
    pdc: [.05, .5, STYLE_ID.burn], ripper: [.13, .62, STYLE_ID.punch], laser: [.27, .95, STYLE_ID.burn],
    ion: [.16, 1.1, STYLE_ID.ion], gauss: [.46, .85, STYLE_ID.punch],
    mortar: [.62, 1.25, STYLE_ID.blast], missile: [.85, 1.4, STYLE_ID.blast],
});
const EMPTY = new Float32Array(SLOTS * STRIDE);
const NO_STATE = new THREE.Vector4(0, 1, 0, 0), NO_VIEW = new THREE.Matrix4();

const uniformsFor = new WeakMap();   // material -> its own three uniform slots
const hooks = new WeakSet();         // compilers installed here, shared with material copies
const hulls = new WeakMap();         // ship root -> marks

const DECLARE = /* glsl */`
uniform vec4 battleScar[${SLOTS * 3}];
uniform vec4 battleState; // marks, texel size, lamp failure, clock
uniform mat4 battleView;  // view space to the hull's own frame
float scarHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float scarNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(scarHash(i),scarHash(i+vec2(1.,0.)),f.x),mix(scarHash(i+vec2(0.,1.)),scarHash(i+vec2(1.,1.)),f.x),f.y);
}
float scarBayer(vec2 m){
    vec2 a=mod(m,2.),b=mod(floor(m*.5),2.);
    return (mod(2.*a.x+3.*a.y,4.)*4.+mod(2.*b.x+3.*b.y,4.)+.5)/16.;
}
// Cooling steel in five flat steps. Ion residue cools through blue.
vec3 scarHeat(float h,float ion){
    vec3 c=h>.82?vec3(2.4,1.9,1.):h>.6?vec3(1.9,.8,.12):h>.38?vec3(1.05,.23,.014):h>.18?vec3(.4,.042,.003):vec3(.13,.01,.002);
    return h<=.02?vec3(0.):mix(c,c.zyx*vec3(.55,.9,1.),ion);
}
// Ribs, conduits and housings behind a torn plate, on the mark's own texels.
vec3 scarMachinery(vec2 m,float seed,float clock,out vec3 lamp){
    vec2 cell=floor(m/vec2(7.,5.)),at=mod(m,vec2(7.,5.));
    float kind=scarHash(cell+seed);
    vec3 c=kind<.38?vec3(.115,.135,.155):kind<.7?vec3(.06,.075,.095):vec3(.17,.125,.07);
    c*=at.y>3.5?1.7:at.y<.5?.35:1.;
    if(at.x<1.)c*=.3;
    float row=mod(m.y+floor(seed),11.);
    if(row<3.)c=(row<1.?vec3(.1,.04,.018):row<2.?vec3(.32,.145,.065):vec3(.18,.075,.034));
    lamp=vec3(0.);
    if(row>=3.&&kind>.8&&at.x>2.5&&at.x<4.5&&at.y>1.5&&at.y<3.5){
        float on=step(.42,scarHash(vec2(kind*91.+seed,floor(clock*(3.+kind*5.)))));
        lamp=(kind>.9?vec3(.3,1.4,1.7):vec3(1.9,.5,.06))*on;
    }
    return c;
}
`;
const APPLY = /* glsl */`
    if(battleState.x>.5){
        vec3 scarP=(battleView*vec4(-vViewPosition,1.)).xyz;
        vec3 scarN=normalize(mat3(battleView)*nonPerturbedNormal);
        vec3 scarEye=normalize(battleView[3].xyz-scarP);
        // Texels double with distance so a mark never falls below one pixel.
        float scarFoot=max(length(dFdx(scarP)),length(dFdy(scarP)));
        float px=battleState.y*exp2(max(0.,ceil(log2(max(scarFoot,1e-5)/battleState.y))));
        vec3 paint=diffuseColor.rgb,heatGlow=vec3(0.);
        // Lamps fail by hull section: some die, others stutter.
        vec3 bay=floor(scarP/(battleState.y*26.));
        float circuit=scarHash(bay.xy+bay.z*17.3),fail=battleState.z,lampPower=1.;
        if(circuit<fail*.55)lampPower=0.;
        else if(circuit<fail)lampPower=.12+.88*step(.45,scarHash(vec2(circuit*77.,floor(battleState.w*9.))));
        for(int i=0;i<${SLOTS};i++){
            if(float(i)>=battleState.x)break;
            vec4 spot=battleScar[i*3],face=battleScar[i*3+1],info=battleScar[i*3+2];
            vec3 d=scarP-spot.xyz;
            float R=spot.w,axial=dot(d,face.xyz),lateral=dot(d,d)-axial*axial;
            if(lateral>R*R*2.6||abs(axial)>info.w)continue;
            float depth=info.x,heat=info.y,ion=step(2.5,info.z),blast=step(1.5,info.z)*(1.-ion),punch=step(.5,info.z)*(1.-step(1.5,info.z));
            if(depth>.5)lampPower*=smoothstep(.75,1.4,sqrt(max(lateral,0.))/R);
            float facing=dot(scarN,face.xyz);
            if(facing<.08)continue;
            vec3 t=normalize(cross(face.xyz,abs(face.y)<.85?vec3(0.,1.,0.):vec3(0.,0.,1.))),b=cross(face.xyz,t);
            float cs=cos(face.w),sn=sin(face.w);
            vec3 u=t*cs+b*sn,v=b*cs-t*sn;
            vec2 m=floor(vec2(dot(d,u),dot(d,v))/px),g=(m+.5)*px/R;
            float seed=floor(fract(face.w*7.13+face.x*3.7)*97.),texel=px/R,dither=scarBayer(m);
            // Soot smears downstream of the shot.
            vec2 s=vec2(g.x*(g.x>0.&&blast<.5?.66:1.12),g.y*(blast>.5?1.05:1.25));
            float r=length(s)+(scarNoise(g*3.3+seed)-.5)*.46+(scarNoise(g*9.+seed)-.5)*.14;
            float soot=clamp((1.12-r)*1.5,0.,1.)*(.55+.45*min(depth*1.6,1.));
            soot=min(1.,floor(soot*4.+dither)/4.);
            paint=mix(paint,vec3(.006,.006,.008)+paint*.05,soot*(ion>.5?.6:.97));
            // Blistered paint: loose primer chips keep the edge legible on dark hulls.
            if(r>.78&&r<1.06&&scarHash(m+seed+31.)>.86)paint=mix(paint,vec3(.2,.175,.15),.6);
            // Stripped armour: brushed steel, one lit and one shadowed lip.
            float strength=min(depth,1.25),core=depth>.1?.24+.3*strength:0.;
            if(r<core){
                float brushed=.72+.5*scarHash(vec2(m.y,seed));
                vec3 steel=mix(vec3(.11,.12,.135),vec3(.225,.235,.245),step(.55,scarHash(floor(m*.5)+seed)))*brushed;
                if(core-r<texel*1.5)steel=g.y-g.x*.4>0.?vec3(.43,.44,.44):vec3(.014,.016,.022);
                paint=steel;metalnessFactor=mix(metalnessFactor,.55,.8);roughnessFactor=max(roughnessFactor,.52);
            }
            // A slug splits the plate around its hole.
            if(punch>.5&&depth>.3){
                float ray=abs(fract((atan(g.y,g.x)+scarNoise(g*4.+seed)*.8)*.796+seed*.13)-.5)*length(g)*1.25;
                if(ray<max(texel*.55,.018)&&length(g)<core*1.75)paint=vec3(.008,.009,.012);
            }
            float reach=core*1.22+.07;
            float hot=max(0.,heat-.05)*clamp(1.2-r/reach,0.,1.);
            // The breach opens with depth. Shift its floor along the view.
            float open=depth<${BREACH_DEPTH}?0.:min(.5,.17+.42*(depth-${BREACH_DEPTH}));
            float jag=length(g*vec2(.82,1.12))+(scarNoise(g*5.5+seed+9.)-.5)*.26;
            if(jag<open){
                vec2 slide=vec2(dot(scarEye,u),dot(scarEye,v))/max(dot(scarEye,face.xyz),.34);
                vec2 deep=floor((vec2(dot(d,u),dot(d,v))-slide*R*.2)/px),h=(deep+.5)*texel;
                float inner=length(h*vec2(.82,1.12))+(scarNoise(h*5.5+seed+9.)-.5)*.26;
                vec3 lamp=vec3(0.);
                if(inner<open){
                    paint=scarMachinery(deep,seed,battleState.w,lamp);
                    // Fire inside keeps the recess readable against the soot.
                    float ember=(.04+.2*fail+heat)*(.7+.3*scarHash(vec2(seed,floor(battleState.w*7.))));
                    heatGlow+=paint*(vec3(.34,.33,.31)+vec3(1.7,.55,.12)*ember)+lamp;
                }else paint=vec3(.016,.017,.022)*(1.+2.*step(0.,h.y));
                metalnessFactor=.2;roughnessFactor=.8;hot*=.35;
            }else if(jag<open+texel*1.6){
                paint=g.y>0.?vec3(.5,.49,.46):vec3(.03,.032,.04);
                // Torn edges hold a dull red after the plate has gone dark.
                hot=max(max(hot,heat*.9),fail>0.?.2*step(dither,fail*.8):0.);
            }
            // Ion residue crawls over the plate before it dies.
            if(ion>.5){
                float vein=abs(scarNoise(g*4.2+seed+floor(battleState.w*8.)*.37*step(.05,heat))-.5);
                hot=vein<.055+texel*.25&&r<.95?heat*(1.1-r*.6):hot*.35;
            }
            hot=floor(hot*7.+dither*.8)/7.;
            heatGlow=max(heatGlow,scarHeat(hot,ion));
        }
        diffuseColor.rgb=paint;
        totalEmissiveRadiance=totalEmissiveRadiance*lampPower+heatGlow;
    }
`;

function scarUniforms(material) {
    let slots = uniformsFor.get(material);
    if (!slots) uniformsFor.set(material, slots = {marks: {value: EMPTY}, state: {value: NO_STATE}, view: {value: NO_VIEW}});
    return slots;
}

// Flight hulls, warmup representatives and their clones share one program:
// the key names the shader, never the marks.
export function finishFlightHull(material, flashes) {
    if (!material || hooks.has(material.onBeforeCompile)) return;
    finishHull(material, flashes);
    if (!material.isMeshStandardMaterial || material.transparent) return;
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + SCAR_PROGRAM;
    material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        const slots = scarUniforms(this);
        shader.uniforms.battleScar = slots.marks;
        shader.uniforms.battleState = slots.state;
        shader.uniforms.battleView = slots.view;
        shader.fragmentShader = DECLARE + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + APPLY);
    };
    hooks.add(material.onBeforeCompile);
}

const canScar = material => Boolean(material) && !material.userData.shared && hooks.has(material.onBeforeCompile);

const inverse = new THREE.Matrix4(), point = new THREE.Vector3(), axis = new THREE.Vector3(), shot = new THREE.Vector3(),
    side = new THREE.Vector3(), other = new THREE.Vector3(), turn = new THREE.Quaternion(), box = new THREE.Box3(), part = new THREE.Box3();

// Called for each draw of a struck ship. The first mesh of a pass resolves
// the camera; the rest reuse it.
function bindScars(hull) {
    return function (renderer, scene, camera, geometry, material) {
        if (!canScar(material)) return;
        const frame = renderer.info.render.frame;
        if (hull.frame !== frame || hull.camera !== camera) {
            hull.frame = frame; hull.camera = camera;
            hull.view.multiplyMatrices(inverse.copy(hull.root.matrixWorld).invert(), camera.matrixWorld);
        }
        const slots = scarUniforms(material);
        slots.marks.value = hull.marks;
        slots.state.value = hull.state;
        slots.view.value = hull.view;
    };
}

function hullFor(root, phone = false) {
    let hull = hulls.get(root);
    if (hull !== undefined) return hull;
    const meshes = [];
    root.traverse(node => {
        if (node.isMesh && node.onBeforeRender === THREE.Object3D.prototype.onBeforeRender &&
            (Array.isArray(node.material) ? node.material.some(canScar) : canScar(node.material))) meshes.push(node);
    });
    if (!meshes.length) { hulls.set(root, null); return null; }
    const known = root.userData.fractureBounds;
    if (known) box.copy(known);
    else {
        root.updateWorldMatrix(true, true);
        box.makeEmpty();
        for (const mesh of meshes) {
            mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
            box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(inverse.copy(root.matrixWorld).invert().multiply(mesh.matrixWorld)));
        }
    }
    const extent = box.getSize(new THREE.Vector3()), span = Math.max(1, extent.x, extent.y, extent.z);
    hull = {
        root, count: 0, limit: phone ? SCAR_LIMIT.phone : SCAR_LIMIT.desktop, fraction: 1,
        marks: new Float32Array(SLOTS * STRIDE),
        // Size of a laser mark and of one painted texel in hull units.
        radius: Math.min(8, Math.max(1.1, Math.pow(span, .62) * .3)),
        half: extent.multiplyScalar(.5), centre: box.getCenter(new THREE.Vector3()),
        state: new THREE.Vector4(0, Math.min(.34, Math.max(.11, span / 190)), 0, 0),
        view: new THREE.Matrix4(), frame: -1, camera: null,
    };
    const bind = bindScars(hull);
    for (const mesh of meshes) mesh.onBeforeRender = bind;
    hulls.set(root, hull);
    return hull;
}

export const battleScars = root => hulls.get(root) ?? undefined;

// Repeated hits on one plate deepen its mark. A full hull gives up its
// shallowest, coldest mark, so a breach outlives the fight around it.
function placeMark(hull, depth, size, style, heat, angle, reach) {
    const marks = hull.marks, radius = hull.radius * size;
    let slot = -1, best = Infinity;
    for (let i = 0; i < hull.count; i++) {
        const at = i * STRIDE;
        if (marks[at + NX] * axis.x + marks[at + NX + 1] * axis.y + marks[at + NX + 2] * axis.z < .25) continue;
        const dx = marks[at] - point.x, dy = marks[at + 1] - point.y, dz = marks[at + 2] - point.z;
        const share = (dx * dx + dy * dy + dz * dz) / (.62 * Math.max(radius, marks[at + RADIUS])) ** 2;
        if (share < 1 && share < best) { best = share; slot = at; }
    }
    if (slot >= 0) {
        marks[slot + DEPTH] = Math.min(1.5, marks[slot + DEPTH] + depth);
        marks[slot + RADIUS] = Math.min(hull.radius * 1.75, Math.max(marks[slot + RADIUS], radius) * (1 + depth * .14));
        marks[slot + HEAT] = Math.max(marks[slot + HEAT], heat);
        if (style !== STYLE_ID.ion && (depth >= .4 || marks[slot + STYLE] === STYLE_ID.ion)) marks[slot + STYLE] = style;
        return slot;
    }
    if (hull.count < hull.limit) slot = hull.count++ * STRIDE;
    else for (let i = 0; i < hull.count; i++) {
        const value = marks[i * STRIDE + DEPTH] + marks[i * STRIDE + HEAT] * .3;
        if (value < best) { best = value; slot = i * STRIDE; }
    }
    marks[slot + X] = point.x; marks[slot + 1] = point.y; marks[slot + 2] = point.z;
    marks[slot + RADIUS] = radius;
    marks[slot + NX] = axis.x; marks[slot + NX + 1] = axis.y; marks[slot + NX + 2] = axis.z;
    marks[slot + TURN] = angle; marks[slot + DEPTH] = depth; marks[slot + HEAT] = heat;
    marks[slot + STYLE] = style; marks[slot + REACH] = reach;
    hull.state.x = hull.count;
    return slot;
}

// The shader builds the same frame from the axis alone.
function shotAngle() {
    side.crossVectors(axis, Math.abs(axis.y) < .85 ? other.set(0, 1, 0) : other.set(0, 0, 1)).normalize();
    other.crossVectors(axis, side);
    return Math.atan2(shot.dot(other), shot.dot(side));
}

// Mark a hull hit given in world space. Returns false when this visual has no
// paint of its own to mark, so the caller can fall back to a glow sprite.
export function scarHull(root, position, normal, direction, kind = 'laser') {
    const hull = root && hullFor(root);
    if (!hull) return false;
    // The shot met the simulated pose; the mesh still shows an earlier one.
    const actor = root.presentationActor;
    if (actor?.position && actor.rotation) {
        point.set(position[0] - actor.position[0], position[1] - actor.position[1], position[2] - actor.position[2]);
        turn.fromArray(actor.rotation).invert();
    } else {
        point.fromArray(position).sub(root.position);
        turn.copy(root.quaternion).invert();
    }
    point.applyQuaternion(turn).divide(root.scale);
    shot.fromArray(direction).applyQuaternion(turn);
    // The struck plate always faces the shot, whatever the ellipsoid says.
    axis.fromArray(normal).applyQuaternion(turn).addScaledVector(shot, -1.1);
    if (axis.lengthSq() < 1e-6) axis.copy(shot).negate();
    axis.normalize();
    const [depth, size, style] = HITS[kind] ?? HITS.laser;
    placeMark(hull, depth, size, style, 1, shotAngle(), hull.radius * (1.1 + size * .6));
    return true;
}

// Damage that never touched a plate here (blasts, a restored checkpoint)
// still shows. The hull's id picks the same cold plates each time.
function seedMarks(hull, id, count, depth) {
    let seed = 2166136261;
    for (const c of String(id)) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    const next = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1013904223 | 0; return (seed >>> 0) / 4294967296; };
    for (let i = 0; i < count; i++) {
        // Broad upper and flank plates, off the nose and the drive.
        const z = next() * 1.1 - .55, x = (i % 2 ? 1 : -1) * (.12 + next() * .4), up = i % 3 === 2 ? -1 : 1;
        point.set(x * hull.half.x, up * hull.half.y * .45, z * hull.half.z).add(hull.centre);
        axis.set(x * .35, up, 0).normalize();
        placeMark(hull, depth, 1 + next() * .5, i % 2 ? STYLE_ID.burn : STYLE_ID.blast, 0, next() * 6.283, hull.half.y * 1.3 + hull.radius);
    }
}

// Breaches a hull shows at least at damage stages 1, 2 and 3.
const BREACHES = [0, 1, 2, 4];
export function syncScars(root, entity, dt, stage, phone = false) {
    const fraction = entity.hull / Math.max(1, entity.maxHull);
    let hull = hulls.get(root);
    if (!hull) {
        if (hull === null || !(fraction < .8)) return;
        hull = hullFor(root, phone);
        if (!hull) return;
    }
    if (phone) hull.limit = SCAR_LIMIT.phone;
    // A yard that restores the hull restores its paint.
    if (fraction >= .999 && hull.fraction < .999) hull.count = 0;
    hull.fraction = fraction;
    if (!hull.count && fraction < .8) seedMarks(hull, entity.id, 2 + Math.floor((1 - fraction) * 4), .3 + (1 - fraction) * .5);
    const marks = hull.marks, state = hull.state;
    let torn = 0, deepest = -1;
    if (hull.count) {
        const cool = Math.exp(-dt / 2.6), slow = Math.exp(-dt / 4.2);
        for (let i = 0; i < hull.count; i++) {
            const at = i * STRIDE, depth = marks[at + DEPTH];
            // Heavy metal stays hot longer.
            marks[at + HEAT] *= depth >= BREACH_DEPTH ? slow : cool;
            if (depth >= BREACH_DEPTH) torn++;
            else if (deepest < 0 || depth > marks[deepest + DEPTH]) deepest = at;
        }
        // A losing fight opens the worst plates, one per frame at most.
        if (torn < BREACHES[stage] && deepest >= 0) {
            marks[deepest + DEPTH] = BREACH_DEPTH + .18 + stage * .08;
            marks[deepest + RADIUS] = Math.max(marks[deepest + RADIUS], hull.radius * 1.25);
        }
    }
    state.x = hull.count;
    state.z = stage * .24;
    state.w = (state.w + dt) % 60;
}

// A streamed hull replaces its placeholder mid-fight with the same wounds.
export function carryScars(from, to) {
    const old = hulls.get(from), hull = old?.count && hullFor(to);
    if (!hull) return;
    const ratio = (from.userData.baseScale ?? 1) / (to.userData.baseScale ?? 1);
    hull.marks.set(old.marks);
    for (let i = 0; i < old.count; i++) {
        const at = i * STRIDE;
        for (const field of [0, 1, 2, RADIUS, REACH]) hull.marks[at + field] *= ratio;
    }
    hull.count = old.count; hull.limit = old.limit; hull.fraction = old.fraction;
    hull.state.x = old.count;
}
