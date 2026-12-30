// Visible damage on NPC hulls. One shared, pooled world-space particle system
// draws every ship's smoke trails, fire, sparks and failing-drive puffs in a
// single call. Particles are written once into a ring buffer (birth position,
// drift, birth time, kind) and animated entirely in the shader, so a frame
// uploads only the instances it emitted.
import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {createStreakBurst, createShockRing, coneDirections} from './impactFx.js';
import {capitalHull} from './capitalHulls.js';
import {syncScars} from './battleScars.js';
import {EMBER_SECONDS, derelictLamp, derelictSeed, derelictVent} from './derelictHull.js';

export const DRIVE_CRIPPLE_WEAR = .18; // weaponFlight.js wearFighterDrive
// Hull fraction below which each damage stage starts.
export const DAMAGE_STAGE_LIMITS = Object.freeze([.65, .4, .2]);
export const DAMAGE_POOL = Object.freeze({desktop:1024, phone:384});
export const DAMAGE_EMIT_RANGE = 1800;
export const KIND = Object.freeze({light:0, dark:1, fire:2, spark:3, puff:4, arc:5, coldGas:6, dust:7});
const SITES = 3;
const gunNormal = new THREE.Vector3(0, .3, -1).normalize();

// 0 intact, 1 light smoke, 2 dark smoke and sparks, 3 fire and black smoke.
export function hullDamageStage(fraction) {
    if (!Number.isFinite(fraction)) return 0;
    let stage = 0;
    for (const limit of DAMAGE_STAGE_LIMITS) if (fraction < limit) stage++;
    return stage;
}

// Visible drive failure: nothing below 30% of the cripple threshold, then a
// rise to 1 at the moment the drive gives out.
export function driveWearLevel(wear, crippled = false) {
    if (crippled) return 1;
    const share = (Number.isFinite(wear) ? wear : 0) / DRIVE_CRIPPLE_WEAR;
    return Math.min(1, Math.max(0, (share - .3) / .7));
}

// Particles per second for one ship. Phones emit half as many, larger.
export function emissionRates(stage, wearLevel, {phone = false, crippled = false} = {}, out = {}) {
    const k = phone ? .5 : 1;
    const nozzle = crippled ? 0 : wearLevel;
    out.light=(stage===1 ? 18 : 0)*k;
    out.dark=(stage===2 ? 14 : stage===3 ? 12 : 0)*k;
    out.fire=(stage===3 ? 40 : 0)*k;
    out.spark=(stage===3 ? 5 : 0)*k;
    out.arc=stage===2 ? 1.1 : 0;
    out.puff=nozzle*18*k;
    out.nozzleSpark=(nozzle>.43 ? (nozzle-.43)/.57*9 : 0)*k;
    return out;
}

// Smoke emission multiplier for a ship moving at `speed` units per second.
export const trailDensity = speed => Math.min(2.5, Math.max(1, speed / 45));

// Flare stutter for a wearing drive: brief dropouts that grow with wear.
export function driveStutter(wearLevel, time, index = 0) {
    if (!(wearLevel > 0)) return 1;
    const wave = Math.sin(time * 23 + index * 1.7) + Math.sin(time * 37.3 + index * 4.1) + Math.sin(time * 61.7 + index);
    const dropout = wave > 2.6 - wearLevel * 2.2 ? .12 : 1;
    return dropout * (1 - wearLevel * .25 * (.5 + .5 * Math.sin(time * 47 + index)));
}

// Dirty instance ranges for a ring buffer written from `start` for `count`.
const uploadSpans = () => ({spans: [], first: [0,0], second: [0,0]});
export function ringRanges(start, count, capacity, {spans, first, second} = uploadSpans()) {
    spans.length = 0;
    if (count <= 0) return spans;
    if (count >= capacity) { start = 0; count = capacity; }
    first[0] = start;
    first[1] = Math.min(count, capacity - start);
    spans.push(first);
    if (count > first[1]) {
        second[1] = count - first[1];
        spans.push(second);
    }
    return spans;
}

const scratch = {q:new THREE.Quaternion(), v:new THREE.Vector3(), n:new THREE.Vector3()};
// Hull hit sites in the mesh's local frame. The newest three hits emit smoke.
export function recordDamageSite(mesh, position, normal) {
    if (!mesh?.userData || !position) return;
    const data = mesh.userData;
    const sites = data.damageSites ??= [];
    let site;
    if (sites.length < SITES) sites.push(site = {position:new THREE.Vector3(), normal:new THREE.Vector3()});
    else site = sites[(data.damageSiteNext = ((data.damageSiteNext ?? 0) + 1) % SITES)];
    mesh.updateWorldMatrix(true, false);
    site.position.fromArray(position);
    mesh.worldToLocal(site.position);
    mesh.getWorldQuaternion(scratch.q).invert();
    site.normal.fromArray(normal ?? [0, 1, 0]).applyQuaternion(scratch.q).normalize();
}

const VERTEX = `attribute vec2 corner;attribute vec4 birth;attribute vec4 motion;attribute vec2 kindScale;
uniform float time;uniform vec3 lightDir;
varying vec2 vUv;varying float vT;varying float vKind;varying float vSeed;varying vec3 vLight;
float lifeOf(float k){return k<.5?2.6:k<1.5?3.4:k<2.5?.55:k<3.5?.5:k<4.5?1.5:k<5.5?.22:.78;}
void main(){
    float kind=kindScale.x,scale=kindScale.y,age=time-birth.w,life=lifeOf(kind)*mix(.85,1.2,fract(motion.w*7.3));
    if(age<0.||age>life){gl_Position=vec4(2.,2.,2.,1.);return;}
    float t=age/life,seed=motion.w;
    bool spark=kind>2.5&&kind<3.5||kind>4.5&&kind<5.5;
    float k=spark?2.2:1.15;
    vec3 p=birth.xyz+motion.xyz*(1.-exp(-k*age))/k;
    if(!spark)p+=vec3(sin(seed*37.+age*1.3),cos(seed*53.+age*1.1),sin(seed*71.+age*.9))*age*.55*scale;
    float grow=sqrt(t);
    float size=kind<.5?mix(2.6,6.4,grow):kind<1.5?mix(2.4,8.4,grow):kind<2.5?mix(1.5,3.,sqrt(t)):!spark?mix(1.5,4.8,grow):.09;
    size*=scale;
    vec4 view=modelViewMatrix*vec4(p,1.);
    vec2 offset;
    if(spark){
        vec3 v=(modelViewMatrix*vec4(motion.xyz*exp(-k*age),0.)).xyz;
        float len=length(v.xy);vec2 dir=len>1e-4?v.xy/len:vec2(1.,0.);
        float stretch=clamp(len*.045,.25,2.4)*scale;
        offset=dir*corner.x*stretch+vec2(-dir.y,dir.x)*corner.y*size;
    }else{
        float a=seed*6.283+age*(seed-.5)*.8;
        offset=mat2(cos(a),-sin(a),sin(a),cos(a))*corner*size;
    }
    view.xy+=offset;
    gl_Position=projectionMatrix*view;
    vUv=corner;vT=t;vKind=kind;vSeed=seed;vLight=lightDir;
}`;
const FRAGMENT = `precision highp float;
varying vec2 vUv;varying float vT;varying float vKind;varying float vSeed;varying vec3 vLight;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
    float r=length(vUv);
    if(r>1.)discard;
    vec3 rgb;float alpha;vec3 glow=vec3(0.);
    if(vKind>6.5){
        float dust=(1.-smoothstep(.0,.95,r))*smoothstep(.0,.09,vT)*(1.-smoothstep(.21,1.,vT));
        gl_FragColor=vec4(mix(vec3(.24,.18,.12),vec3(.94,.82,.59),vSeed)*dust*.43,dust*.34);
        return;
    }
    if(vKind>2.5&&vKind<3.5||vKind>4.5&&vKind<5.5){
        float shape=(1.-abs(vUv.y))*(1.-vUv.x*vUv.x);
        vec3 hot=vKind>4.5?mix(vec3(.45,.75,1.),vec3(.95,1.,1.),shape):mix(vec3(1.,.42,.1),vec3(1.,.93,.7),shape);
        gl_FragColor=vec4(hot*shape*(1.-vT*.7)*1.6,0.);return;
    }
    // Colours are linear (the frame is encoded to sRGB afterwards).
    float n=noise(vUv*2.3+vSeed*17.+vT*.8)*.62+noise(vUv*5.1+vSeed*9.-vT*.5)*.38;
    float edge=clamp((exp(-3.*r*r)*(.45+.85*n)-.1)*1.7,0.,1.)*(1.-smoothstep(.82,1.,r));
    // Side-lit only: a view-axis term turns backlit puffs into rings.
    vec2 sun=length(vLight.xy)>1e-3?normalize(vLight.xy):vec2(0.,1.);
    float shade=.85+.3*dot(vUv,sun)+.15*(n-.5);
    float fade=smoothstep(0.,.07,vT)*(1.-smoothstep(.4,1.,vT));
    if(vKind<.5){rgb=vec3(.24,.25,.27)*shade;alpha=edge*fade*.3;}
    else if(vKind<1.5){rgb=vec3(.028,.028,.03)*shade;alpha=edge*fade*.68;}
    else if(vKind<2.5){
        float heat=1.-smoothstep(.0,.8,vT);
        vec3 flame=mix(vec3(1.,.25,.03),vec3(1.,.72,.32),heat*(1.-r));
        glow=flame*edge*heat*1.1;
        rgb=vec3(.008);alpha=edge*smoothstep(.25,.9,vT)*(1.-smoothstep(.8,1.,vT))*.55;
    }else if(vKind>5.5){rgb=vec3(.88,.94,1.)*shade;alpha=edge*fade*.48;}
    else{rgb=vec3(.19,.19,.2)*shade;alpha=edge*fade*.32;}
    gl_FragColor=vec4(rgb*alpha+glow,alpha);
}`;

function damageMaterial(time, lightDir) {
    return createFlightEffectMaterial({
        uniforms:{time, lightDir}, vertexShader:VERTEX, fragmentShader:FRAGMENT,
        transparent:true, depthWrite:false, toneMapped:false,
        blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
    });
}

function poolGeometry(capacity) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('corner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
    const birth = new Float32Array(capacity * 4);
    for (let i = 0; i < capacity; i++) birth[i * 4 + 3] = -1e6;
    const attribute = (array, size) => new THREE.InstancedBufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('birth', attribute(birth, 4));
    geometry.setAttribute('motion', attribute(new Float32Array(capacity * 4), 4));
    geometry.setAttribute('kindScale', attribute(new Float32Array(capacity * 2), 2));
    geometry.instanceCount = capacity;
    return geometry;
}

// Upload the live smoke attributes with one expired puff. A separate
// instance count keeps wave preparation independent of the visible pool.
export function createShipDamageWarmup(pool) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(pool.geometry.index);
    for (const [name, attribute] of Object.entries(pool.geometry.attributes))
        geometry.setAttribute(name, attribute);
    geometry.instanceCount = 1;
    const mesh = new THREE.Mesh(geometry, damageMaterial(pool.time, pool.lightDir));
    mesh.frustumCulled = false;
    mesh.raycast = () => undefined;
    return mesh;
}

const rand = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };

export class ShipDamageFx {
    constructor(scene, {phone = false} = {}) {
        this.phone = phone;
        this.capacity = phone ? DAMAGE_POOL.phone : DAMAGE_POOL.desktop;
        this.time = {value:0};
        this.lightDir = {value:new THREE.Vector3(.3, .7, .6).normalize()};
        this.geometry = poolGeometry(this.capacity);
        this.birth = this.geometry.attributes.birth;
        this.motion = this.geometry.attributes.motion;
        this.kind = this.geometry.attributes.kindScale;
        this.uploads = [this.birth, this.motion, this.kind].map(attribute => ({
            attribute, ranges: [{start:0, count:0}, {start:0, count:0}],
        }));
        this.uploadSpans = uploadSpans();
        this.geometry.instanceCount = 0;
        this.previousLapUntil = 0;
        this.mesh = new THREE.Mesh(this.geometry, damageMaterial(this.time, this.lightDir));
        this.mesh.name = 'Ship damage smoke';
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 2;
        this.mesh.raycast = () => undefined;
        scene.add(this.mesh);
        this.head = 0;
        this.written = 0;
        this.live = 0;
        this.random = rand(0x5eed);
        this.frustum = new THREE.Frustum();
        this.matrix = new THREE.Matrix4();
        this.sphere = new THREE.Sphere();
        this.world = new THREE.Vector3();
        this.step = new THREE.Vector3();
        this.out = new THREE.Vector3();
        this.drift = new THREE.Vector3();
        this.back = new THREE.Vector3(0, 0, 1);
    }
    begin(dt, camera, sunDirection) {
        this.time.value += dt;
        this.dt = dt;
        this.camera = camera;
        this.frameStart = this.head;
        this.written = 0;
        this.mesh.visible = this.live > this.time.value;
        this.sunDirection = sunDirection;
        this.viewReady = false;
        if (camera && this.mesh.visible) this.prepareView();
    }
    prepareView() {
        const camera = this.camera;
        camera.updateWorldMatrix(true, false);
        this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        this.frustum.setFromProjectionMatrix(this.matrix);
        if (this.sunDirection) this.lightDir.value.copy(this.sunDirection).transformDirection(camera.matrixWorldInverse);
        this.viewReady = true;
    }
    emitDust(position, velocity, offset, scale, light) {
        this.emit(KIND.dust,position,velocity,offset,scale*.32);
        if(light>.54 && this.random()<.22)this.emit(KIND.spark,position,velocity,offset,.72);
    }
    emit(kind, position, velocity, birthOffset = 0, scale = 1) {
        const i = this.head, t = this.time.value - birthOffset;
        this.birth.array[i * 4] = position.x; this.birth.array[i * 4 + 1] = position.y; this.birth.array[i * 4 + 2] = position.z;
        this.birth.array[i * 4 + 3] = t;
        this.motion.array[i * 4] = velocity.x; this.motion.array[i * 4 + 1] = velocity.y; this.motion.array[i * 4 + 2] = velocity.z;
        this.motion.array[i * 4 + 3] = this.random();
        this.kind.array[i * 2] = kind; this.kind.array[i * 2 + 1] = scale;
        this.head = (i + 1) % this.capacity;
        this.written++;
        this.live = Math.max(this.live, t + 4.2);
        if (this.head === 0) this.previousLapUntil = this.live;
        this.mesh.visible = true;
    }
    end() {
        // Keep draw order across a wrap until all slots from that lap expire.
        this.geometry.instanceCount = this.previousLapUntil > this.time.value ? this.capacity : this.head;
        if (!this.written) return;
        // Three consumes these ranges on upload. If a draw was skipped, the
        // next submission must also carry the writes from that earlier frame.
        if (!this.birth.updateRanges.length) {
            this.pendingStart = this.frameStart;
            this.pendingWrites = 0;
        }
        this.pendingWrites = Math.min(this.capacity, this.pendingWrites + this.written);
        const spans = ringRanges(this.pendingStart, this.pendingWrites, this.capacity, this.uploadSpans);
        for (const {attribute, ranges} of this.uploads) {
            const size = attribute.itemSize;
            attribute.clearUpdateRanges();
            for (let i = 0; i < spans.length; i++) {
                ranges[i].start = spans[i][0] * size;
                ranges[i].count = spans[i][1] * size;
                attribute.updateRanges.push(ranges[i]);
            }
            attribute.needsUpdate = true;
        }
    }
    clear() {
        const birth = this.birth.array;
        for (let i = 0; i < this.capacity; i++) birth[i * 4 + 3] = -1e6;
        this.birth.clearUpdateRanges();
        this.birth.needsUpdate = true;
        this.head = this.written = 0;
        this.live = this.previousLapUntil = this.geometry.instanceCount = 0;
        this.mesh.visible = false;
    }
    dispose() {
        this.mesh.removeFromParent();
        this.geometry.dispose();
        this.mesh.material.dispose();
    }
    // Local point on the mesh to world space, with the mesh's current pose.
    toWorld(mesh, local, out) {
        return out.copy(local).multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position);
    }
    nozzle(mesh) {
        const data = mesh.userData;
        if (data.damageNozzle !== undefined) return data.damageNozzle;
        const port = data.engineFlares?.[0];
        if (!port) return (data.damageNozzle = null);
        mesh.updateWorldMatrix(true, true);
        return (data.damageNozzle = mesh.worldToLocal(port.getWorldPosition(new THREE.Vector3())));
    }
    sites(mesh) {
        const data = mesh.userData;
        if (data.damageSites?.length) return data.damageSites;
        // Damage without a recorded hull hit (blasts, restored checkpoints):
        // seed two points ahead of the drive along the spine.
        if (!data.damageFallback) {
            const nozzle = this.nozzle(mesh), back = nozzle ? nozzle.z : 4;
            data.damageFallback = [
                {position:new THREE.Vector3(back * .2, Math.abs(back) * .12, back * .3), normal:new THREE.Vector3(.4, .9, 0).normalize()},
                {position:new THREE.Vector3(-back * .25, Math.abs(back) * .08, back * .1), normal:new THREE.Vector3(-.5, .85, 0).normalize()},
            ];
        }
        return data.damageFallback;
    }
    // Emit `rate`/s particles from a local site, spread along this frame's
    // flight path so a fast ship leaves a continuous trail, not clumps.
    stream(mesh, data, slot, rate, kind, local, normal, velocity, spread, scale) {
        const acc = (data.damageAcc ??= []);
        // A fast ship spaces puffs further apart; emit more so the trail
        // stays continuous, up to two and a half times the base rate.
        if (kind !== KIND.spark && kind !== KIND.arc) rate *= trailDensity(this.dt > 0 ? data.damageMove.length() / this.dt : 0);
        const carry = (acc[slot] ?? this.random()) + rate * this.dt;
        const count = Math.floor(carry);
        acc[slot] = carry - count;
        if (!count) return;
        const world = this.toWorld(mesh, local, this.world);
        const n = this.out.copy(normal).applyQuaternion(mesh.quaternion);
        for (let i = 0; i < count; i++) {
            const f = (i + this.random()) / count;
            const p = this.step.copy(data.damageMove).multiplyScalar(f - 1).add(world);
            const v = this.drift.set(velocity[0], velocity[1], velocity[2]).multiplyScalar(kind === KIND.spark || kind === KIND.arc ? .6 : .22)
                .addScaledVector(n, spread * (.6 + this.random()));
            v.x += (this.random() - .5) * spread; v.y += (this.random() - .5) * spread; v.z += (this.random() - .5) * spread;
            this.emit(kind, p, v, this.dt * (1 - f), scale);
        }
    }
    burst(mesh, kind, count, local, normal, velocity, speed, scale = 1) {
        const world = this.toWorld(mesh, local, this.world);
        const n = this.out.copy(normal).applyQuaternion(mesh.quaternion);
        for (let i = 0; i < count; i++) {
            const v = this.drift.set(velocity[0], velocity[1], velocity[2]).multiplyScalar(.3)
                .addScaledVector(n, speed * (.3 + this.random()));
            const j = speed * 1.4;
            v.x += (this.random() - .5) * j; v.y += (this.random() - .5) * j; v.z += (this.random() - .5) * j;
            this.emit(kind, world, v, this.random() * .05, scale);
        }
    }
    // Returns the drive stutter for the flares and whether the drive just blew.
    syncShip(mesh, entity, coverage) {
        const data = mesh.userData, dt = this.dt;
        const crippled = Boolean(entity.crippled), wasCrippled = data.damageCrippled;
        data.damageCrippled = crippled;
        const wear = entity.capitalClass ? 0 : driveWearLevel(entity.driveWear, crippled);
        data.driveWearLevel = crippled ? 0 : wear;
        const blowout = crippled && wasCrippled === false;
        const last = data.damageLast ??= new THREE.Vector3().copy(mesh.position);
        const move = data.damageMove ??= new THREE.Vector3();
        move.subVectors(mesh.position, last);
        last.copy(mesh.position);
        if (!(dt > 0) || !this.camera || move.lengthSq() > 400 * 400) move.set(0, 0, 0);
        const fraction = entity.hull / Math.max(1, entity.maxHull);
        const stage = entity.capitalClass ? 0 : hullDamageStage(fraction);
        // Marks cool and lamps fail even while the smoke is out of range.
        if (mesh.visible) syncScars(mesh, entity, dt, hullDamageStage(fraction), this.phone);
        const emitting = mesh.visible && coverage > .05 && entity.stationDock?.phase !== 'docked' && !entity.surrendered && (!entity.dark || entity.gunWear && !entity.poweredDown);
        if (!(dt > 0) || !emitting || !this.camera) return blowout;
        if (!stage && !wear && !entity.gunWear && !entity.gunsDamaged && !entity.capitalClass && !entity.derelict && !blowout) return false;
        const distanceSq = mesh.position.distanceToSquared(this.camera.position);
        if (distanceSq > DAMAGE_EMIT_RANGE ** 2) return blowout;
        if (!this.viewReady) this.prepareView();
        this.sphere.center.copy(mesh.position); this.sphere.radius = 90;
        if (!this.frustum.intersectsSphere(this.sphere)) return blowout;
        const velocity = entity.velocity ?? [0, 0, 0];
        // Far ships emit fewer, larger puffs; the trail still reads.
        const far = Math.min(1, Math.sqrt(distanceSq) / DAMAGE_EMIT_RANGE);
        const thin = 1 - far * .55, grow = (1 + far * .8) * (this.phone ? 1.25 : 1);
        if (entity.capitalClass) { this.syncCapital(mesh, entity, data, velocity, thin, grow); return blowout; }
        if (entity.derelict) { this.syncDerelict(mesh, entity, data, velocity, thin, grow); return blowout; }
        const guns = driveWearLevel(entity.gunWear, entity.gunsDamaged);
        if (guns > 0) {
            const nose = data.damageGun ??= new THREE.Vector3(0, .25, -Math.abs(this.nozzle(mesh)?.z ?? 4));
            this.stream(mesh, data, 14, guns * (this.phone ? 5 : 10) * thin, KIND.spark, nose, gunNormal, velocity, 20, grow);
        }
        if(entity.dark)return blowout;
        const options=this.rateOptions??={phone:this.phone};options.crippled=crippled;
        const rates=emissionRates(stage,wear,options,this.rates??={});
        if (stage) {
            const sites = this.sites(mesh), active = Math.min(sites.length, stage);
            for (let s = 0; s < active; s++) {
                const site = sites[s], share = thin / active;
                if (rates.light) this.stream(mesh, data, s, rates.light * share, KIND.light, site.position, site.normal, velocity, 1.6, grow);
                if (rates.dark) this.stream(mesh, data, 3 + s, rates.dark * share, KIND.dark, site.position, site.normal, velocity, 1.9, grow);
                if (rates.fire) this.stream(mesh, data, 6 + s, rates.fire * share, KIND.fire, site.position, site.normal, velocity, 1.2, grow);
                if (rates.spark) this.stream(mesh, data, 9 + s, rates.spark / active, KIND.spark, site.position, site.normal, velocity, 22, 1);
            }
            if (rates.arc && this.random() < rates.arc * dt) {
                const site = sites[Math.floor(this.random() * active)];
                this.burst(mesh, KIND.arc, 5 + Math.floor(this.random() * 4), site.position, site.normal, velocity, 16);
            }
        }
        const vent = !entity.capitalClass && !entity.dark && !entity.derelict && fraction<.65 &&
            Math.sin(this.time.value*3.1+mesh.id)>.76;
        const nozzle = (wear > 0 || blowout || vent) && this.nozzle(mesh);
        if (nozzle) {
            const back = this.back;
            if (vent) this.stream(mesh,data,15,(this.phone?7:13)*thin,KIND.coldGas,nozzle,back,velocity,4,grow*.72);
            if (rates.puff) this.stream(mesh, data, 12, rates.puff * thin, KIND.puff, nozzle, back, velocity, 1.3, grow * (.7 + .5 * wear));
            if (rates.nozzleSpark) this.stream(mesh, data, 13, rates.nozzleSpark, KIND.spark, nozzle, back, velocity, 26, 1);
            if (blowout) {
                this.burst(mesh, KIND.fire, 10, nozzle, back, velocity, 14, 1.2);
                this.burst(mesh, KIND.dark, 12, nozzle, back, velocity, 12, .9);
                this.burst(mesh, KIND.spark, 18, nozzle, back, velocity, 40);
            }
        }
        return blowout;
    }
    // An empty hull burns out within seconds, then only breathes: cabin air
    // from the torn plates and a spark whenever a circuit catches.
    syncDerelict(mesh, entity, data, velocity, thin, grow) {
        const age = entity.derelictAge ?? 0, seed = data.derelictSeed ??= derelictSeed(entity.id);
        const sites = this.sites(mesh), site = sites[0], k = (this.phone ? .5 : 1) * thin;
        const ember = Math.max(0, 1 - age / EMBER_SECONDS);
        if (ember) {
            this.stream(mesh, data, 6, 15 * ember * k, KIND.fire, site.position, site.normal, velocity, 2.4, grow * .42);
            this.stream(mesh, data, 3, 7 * ember * k, KIND.dark, site.position, site.normal, velocity, 1.5, grow * .8);
        }
        const air = derelictVent(age, seed);
        if (air > .18) {
            // A narrow jet, so it reads as pressure behind a small hole. It
            // swings with the tumbling hull.
            const breach = sites[1] ?? site, due = (data.derelictAir ?? 0) + 38 * air * k * this.dt, puffs = Math.floor(due);
            data.derelictAir = due - puffs;
            if (puffs) {
                const from = this.toWorld(mesh, breach.position, this.world);
                const out = this.out.copy(breach.normal).applyQuaternion(mesh.quaternion);
                for (let i = 0; i < puffs; i++) {
                    const v = this.drift.set(velocity[0], velocity[1], velocity[2]).addScaledVector(out, 13 + 9 * this.random() * air);
                    v.x += (this.random() - .5) * 3; v.y += (this.random() - .5) * 3; v.z += (this.random() - .5) * 3;
                    this.emit(KIND.coldGas, from, v, this.random() * this.dt, grow * .18);
                }
            }
        }
        const lit = derelictLamp(age, seed) > 0;
        if (lit && !data.derelictLit) {
            const live = sites[Math.floor(this.random() * sites.length)];
            this.burst(mesh, KIND.arc, 3, live.position, live.normal, velocity, 9, .8);
            if (age < 120) this.burst(mesh, KIND.spark, this.phone ? 2 : 4, live.position, live.normal, velocity, 11, .8);
        }
        data.derelictLit = lit;
    }
    // Destroyed or badly hurt engines and generators smoke from their mounts.
    syncCapital(mesh, entity, data, velocity, thin, grow) {
        const hull = entity.capitalMountHull && capitalHull(entity);
        if (!hull) return;
        const scale = grow * 2.6, local = data.damageMount ??= new THREE.Vector3(), up = data.damageUp ??= new THREE.Vector3(0, 1, 0);
        for (const mount of hull.mounts) {
            if (mount.kind !== 'engine' && mount.kind !== 'generator') continue;
            const health = (entity.capitalMountHull[mount.index] ?? mount.hull) / Math.max(1, mount.hull);
            if (health > .5) continue;
            // Mount positions are in game units around the ship's centre; the
            // mesh carries its own scale, so place them without it.
            local.fromArray(mount.localPosition).divide(mesh.scale);
            const dead = health <= 0;
            this.stream(mesh, data, 14 + mount.index * 2, (dead ? 7 : 4) * thin * (this.phone ? .5 : 1), dead ? KIND.dark : KIND.light, local, up, velocity, 2.4, scale);
            if (dead) this.stream(mesh, data, 15 + mount.index * 2, 5 * thin * (this.phone ? .5 : 1), KIND.fire, local, up, velocity, 1.5, scale * .8);
        }
    }
}

// One-shot drive blowout through the shared LaserFx effect list: a flash, a
// spark fan out of the nozzle and a ring. Chips use the existing rock burst.
export function driveBlowout(laserFx, position, back, velocity) {
    laserFx.flash(position, 0xffc070, 9, .3, '#fff4dc');
    laserFx.add(createStreakBurst({position, count:26, direction:coneDirections(back, 1.1), speedMin:20, speedMax:60, drag:2.2,
        lifeMin:.3, lifeMax:.75, width:.12, lag:.05, hot:0xfff1c4, cool:0xff5a18, velocity}));
    laserFx.add(createShockRing({position, normal:back, radius:7, life:.35, hex:0xffb070, opacity:.6}));
    laserFx.rockBurst?.(position, [position[0] - back[0], position[1] - back[1], position[2] - back[2]], 0x5d6168, 8, 8, 24, 1.4, .55, .95, 1.4);
}
