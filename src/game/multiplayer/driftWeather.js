// Storms, radar sweeps and radiation in The Drift, drawn as things in space:
// blown dust, forked lightning, a turning wire fan and a wind of hot particles
// that breaks on the wrecks. Everything is a depth-tested streak or a thin
// curtain. The vertex shaders move them, so a frame only writes uniforms.
import * as THREE from 'three';
import { createFlightEffectMaterial } from '../flightDepth.js';
import { seededRandom } from '../random.js';
import { compileScenePrograms, prepareLinkedPrograms } from '../renderWork.js';

const { clamp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2, PREPARE_LIMIT = 4;
const fract = v => v - Math.floor(v);
const noPick = () => {};

// Streak modes. DUST, WIND and SPECKS ride in a box that wraps around the
// camera. The rest belong to the event itself.
const DUST = 0, WIND = 1, SPECKS = 2, FLOW = 3, SKIN = 4, FAN = 5, CORE = 6, BOLT = 7, SPLASH = 8;
const FAN_SPOKES = 15, FAN_PIECES = 14, FAN_ARCS = 5, FAN_STEPS = 22;
// Exact rays across the fan. They cut it on the hulls and trace its outline.
const FAN_RAYS = 43, FAN_LIFT = 2.5, FAN_LINES = FAN_SPOKES * FAN_PIECES + FAN_ARCS * FAN_STEPS, FAN_COUNT = FAN_LINES + FAN_RAYS - 1;
const BOLTS = 3, TRUNK = 30, FORK = 9, BOLT_PARTS = TRUNK + FORK * 2;
const SEEDS = 720;

const INK = {
    storm: [0x7a63ff, 0xd9e6ff], sweep: [0x2fb9c9, 0xc8fbff], radiation: [0xff6a10, 0xffd27a], warning: [0xf08a1e, 0xffdc9a],
};
const RADIUS = { storm: 1450, sweep: 900, radiation: 900, warning: 900 };
const SWEEP_SECONDS = 9, ONSET = 2.2, WAVE = 260;

// Directional cover around a source ---------------------------------------

const MAP = 64, STRIDES = [8, 4, 2, 1];
const from = new THREE.Vector3(), to = new THREE.Vector3(), ray = new THREE.Vector3(), eye = new THREE.Vector3(), start = new THREE.Vector3();
// How far each direction reaches before it meets a hull. An octahedral map
// filled coarse to fine, a few rays per frame.
class Shade {
    constructor() {
        this.data = new Uint8Array(MAP * MAP).fill(255);
        this.texture = new THREE.DataTexture(this.data, MAP, MAP, THREE.RedFormat);
        this.texture.unpackAlignment = 1;
        this.texture.needsUpdate = true;
        this.origin = new THREE.Vector3(NaN);
        this.pass = STRIDES.length;
    }
    aim(origin, radius) {
        if (this.origin.equals(origin) && this.radius === radius) return;
        this.origin.copy(origin);
        this.radius = radius;
        this.restart();
        this.data.fill(255);
        this.texture.needsUpdate = true;
    }
    restart() { this.pass = this.next = 0; }
    step(trace, budget) {
        while (budget > 0 && this.pass < STRIDES.length) {
            const stride = STRIDES[this.pass], side = MAP / stride, x = this.next % side, y = Math.floor(this.next / side);
            if (++this.next === side * side) { this.next = 0; this.pass++; this.texture.needsUpdate = true; }
            // The coarser pass has already traced every other one.
            if (stride < STRIDES[0] && !(x & 1 || y & 1)) continue;
            budget--;
            // The middle of the final texel, so refinement never moves a ray.
            const u = (x * stride + .5) / MAP * 2 - 1, v = (y * stride + .5) / MAP * 2 - 1;
            ray.set(u, v, 1 - Math.abs(u) - Math.abs(v));
            if (ray.z < 0) {
                const fold = ray.x;
                ray.x = (1 - Math.abs(ray.y)) * (fold < 0 ? -1 : 1);
                ray.y = (1 - Math.abs(fold)) * (ray.y < 0 ? -1 : 1);
            }
            ray.normalize();
            const hit = trace(from.copy(this.origin), to.copy(this.origin).addScaledVector(ray, this.radius));
            const reach = hit === undefined ? 255 : Math.floor(clamp(hit, 0, 1) * 253);
            for (let j = 0; j < stride; j++) for (let i = 0; i < stride; i++) this.data[(y * stride + j) * MAP + x * stride + i] = reach;
        }
    }
}

// Shaders --------------------------------------------------------------------

const common = /* glsl */`
    float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
    float hash2(vec2 p){ return fract(sin(dot(p,vec2(41.31,289.17)))*24634.6345); }`;

const streakVertex = /* glsl */`
    attribute vec4 seed;
    uniform int uMode;
    uniform vec3 uEye,uShift,uWind,uInk,uHot;
    uniform vec4 uGlow,uFrom[${BOLTS}],uTo[${BOLTS}];
    uniform float uTime,uBox,uRadius,uFront,uPower,uPixel,uPhase,uUrgent,uShaded,uLit[${BOLTS}]; uniform vec2 uReach[${FAN_RAYS}];
    uniform sampler2D uShade;
    varying vec3 vInk; varying vec2 vAt; varying float vShape;
    ${common}
    float lee(vec3 p){
        if(uShaded<.5) return 1.;
        float r=length(p);
        vec3 d=p/max(r,.001); d/=abs(d.x)+abs(d.y)+abs(d.z);
        vec2 uv=d.z<0. ? (1.-abs(d.yx))*vec2(d.x<0.?-1.:1.,d.y<0.?-1.:1.) : d.xy;
        float reach=texelFetch(uShade,clamp(ivec2((uv*.5+.5)*${MAP}.),ivec2(0),ivec2(${MAP - 1})),0).r;
        return reach>.996 ? 1. : 1.-smoothstep(0.,22.,r-reach*uRadius);
    }
    vec3 texelRay(ivec2 cell){
        vec2 q=(vec2(cell)+.5)/${MAP}.*2.-1.;
        vec3 d=vec3(q,1.-abs(q.x)-abs(q.y));
        if(d.z<0.) d.xy=(1.-abs(d.yx))*vec2(d.x<0.?-1.:1.,d.y<0.?-1.:1.);
        return normalize(d);
    }
    vec3 sphere(vec2 s){
        float y=s.x*2.-1., a=s.y*${TAU}, r=sqrt(max(0.,1.-y*y));
        return vec3(cos(a)*r,y,sin(a)*r);
    }
    // A front of brighter wind leaves the source about once a second.
    float front(float r){ float f=fract(r/${WAVE}.-uPhase); return .3+.95*f*f*f; }
    vec3 bolt(vec3 a, vec3 b, float t, float salt){
        vec3 d=b-a, off=vec3(0.);
        float size=.17, step=4.;
        for(int i=0;i<4;i++){
            float k=floor(t*step), f=fract(t*step), s=salt+float(i)*17.;
            vec3 p=vec3(hash(k+s),hash(k+s+5.3),hash(k+s+9.1)), q=vec3(hash(k+1.+s),hash(k+s+6.3),hash(k+s+10.1));
            off+=(mix(p,q,f)-.5)*size; size*=.52; step*=2.;
        }
        return a+d*t+off*length(d)*min(1.,min(t,1.-t)*9.);
    }
    void main(){
        vec3 a=vec3(0.), b=vec3(0.), ink=uInk;
        float width=.2, power=uPower;
        int id=gl_InstanceID;
        vShape=0.;
        if(uMode<=${SPECKS}){
            vec3 local=(fract(seed.xyz+uShift)-.5)*uBox, p=uEye+local;
            float r=length(p), d=length(local);
            power*=1.-smoothstep(uBox*.36,uBox*.5,d);
            if(uMode==${DUST}){
                vec3 run=normalize(uWind+(vec3(hash(seed.w*91.),hash(seed.w*57.),hash(seed.w*23.))-.5)*.34);
                float len=3.+seed.w*seed.w*20.;
                a=p-run*len; b=p; width=.16;
                power*=(1.-smoothstep(uRadius*.86,uRadius,r))*(.3+.75*seed.w);
                // Lightning shows up on the dust around it.
                float lit=uGlow.w*exp(-length(p-uGlow.xyz)/210.);
                ink=mix(ink,uHot,clamp(seed.w*seed.w*.7+lit,0.,1.)); power*=1.+lit*4.;
            }else if(uMode==${WIND}){
                vec3 run=p/max(r,1.);
                a=p-run*(6.+seed.w*16.); b=p; width=.2;
                float wave=front(r);
                power*=smoothstep(110.,190.,r)*(1.-smoothstep(uRadius*.97,uRadius,r))*step(r,uFront)*lee(p)*wave;
                ink=mix(ink,uHot,clamp(wave*.75-.2+seed.w*.3,0.,1.));
            }else{
                vShape=1.;
                a=p; width=.35+seed.w*.45;
                float lag=fract(uPhase-atan(p.z,p.x)/${TAU});
                float lit=exp(-lag*7.);
                power*=(1.-smoothstep(uRadius*.95,uRadius,r))*lee(p)*(.07+2.2*lit);
                ink=mix(ink,uHot,lit*lit);
            }
        }else if(uMode==${FLOW}){
            vec3 dir=sphere(seed.xy);
            // uUrgent is positive while the source is still drawing in.
            float inward=step(.001,uUrgent), t=fract(seed.z+(1.-2.*inward)*uPhase*(.22+.14*seed.w));
            float reach=mix(uRadius,uRadius*.4,inward), r=18.+t*(reach-18.);
            float len=mix(20.+34.*seed.w,10.+22.*t,inward);
            a=dir*max(8.,r-len); b=dir*r; if(inward>.5){vec3 s=a;a=b;b=s;}
            width=1.+.9*seed.w;
            power*=smoothstep(14.,60.,r)*(1.-smoothstep(reach*.8,reach,r))*step(r,uFront)*lee(dir*r);
            power*=inward>.5 ? .6+.7*uUrgent : front(r)*(.65+.6*seed.w);
            ink=mix(ink,uHot,1.-smoothstep(40.,reach*.45,r));
        }else if(uMode==${SKIN}){
            // Flecks standing on the edge. Only the near side is worth drawing.
            float n=float(id)+.5, y=1.-2.*n/${SEEDS}., t=n*2.399963, q=sqrt(1.-y*y);
            vec3 dir=normalize(vec3(cos(t)*q,y,sin(t)*q)+(seed.xyz-.5)*.07);
            a=dir*(uRadius-10.-16.*seed.w); b=dir*(uRadius+2.); width=.9;
            float d=length(b-uEye);
            float blink=uUrgent>0. ? .45+.55*smoothstep(.0,.25,sin((uPhase+seed.w*.12)*${TAU})) : .8;
            power*=(.2+1.25*(1.-smoothstep(300.,1000.,d)))*blink*step(uRadius,uFront)*lee(dir*(uRadius-20.));
            ink=mix(ink,uHot,.35);
        }else if(uMode==${FAN}){
            float turn=uPhase*${TAU};
            vec3 level=vec3(cos(turn),0.,sin(turn));
            float cut;
            if(id<${FAN_SPOKES * FAN_PIECES}){
                int spoke=id/${FAN_PIECES};
                float k=float(id%${FAN_PIECES}), e=(float(spoke)/${FAN_SPOKES - 1}.-.5)*${FAN_LIFT};
                vec3 dir=level*cos(e)+vec3(0.,sin(e),0.);
                float r0=30.+k/${FAN_PIECES}.*(uRadius-30.), r1=24.+(k+1.)/${FAN_PIECES}.*(uRadius-30.);
                cut=uReach[spoke*3].x*uRadius;
                a=dir*min(r0,cut); b=dir*min(r1,cut); width=spoke%7==0 ? 1. : .6;
                power*=(spoke%7==0 ? .8 : .42)*step(r0,cut);
            }else if(id<${FAN_LINES}){
                int j=id-${FAN_SPOKES * FAN_PIECES};
                float arc=float(j/${FAN_STEPS})+1., k=float(j%${FAN_STEPS}), r=arc/${FAN_ARCS}.*uRadius;
                float e0=(k/${FAN_STEPS}.-.5)*${FAN_LIFT}, e1=((k+.8)/${FAN_STEPS}.-.5)*${FAN_LIFT};
                cut=uReach[int((k+.4)/${FAN_STEPS}.*${FAN_RAYS - 1}.+.5)].x*uRadius;
                a=(level*cos(e0)+vec3(0.,sin(e0),0.))*r; b=(level*cos(e1)+vec3(0.,sin(e1),0.))*r;
                width=.8; power*=(arc>${FAN_ARCS - 1}.5 ? 1.1 : .5)*step(r-1.,cut);
            }else{
                // The line it draws across the wrecks.
                int j=id-${FAN_LINES};
                vec2 h0=uReach[j], h1=uReach[j+1]; float r0=h0.x, r1=h1.x;
                float e0=(float(j)/${FAN_RAYS - 1}.-.5)*${FAN_LIFT}, e1=(float(j+1)/${FAN_RAYS - 1}.-.5)*${FAN_LIFT};
                a=vec3(cos(h0.y)*cos(e0),sin(e0),sin(h0.y)*cos(e0))*(r0*uRadius-1.6); b=vec3(cos(h1.y)*cos(e1),sin(e1),sin(h1.y)*cos(e1))*(r1*uRadius-1.6);
                width=1.7; power*=max(r0,r1)<.999 && length(a-b)<150. ? 2.6 : 0.; ink=uHot;
            }
            vShape=2.;
            if(id<${FAN_LINES}) ink=mix(ink,uHot,.3);
        }else if(uMode==${CORE}){
            vec3 dir=sphere(seed.xy);
            float beat=hash(floor(uTime*9.+seed.w*9.)+seed.z*50.);
            float len=mix(18.+44.*beat,12.+34.*uUrgent*beat,step(.001,uUrgent));
            a=dir*len; b=dir; width=1.9; power*=.7+.9*beat;
            ink=uHot;
        }else if(uMode==${SPLASH}){
            // Hot specks where the wind meets metal. The map's own rays land
            // exactly on a hull, so nothing floats. A new set for each front.
            vShape=1.;
            float turn=floor(uPhase*.5+seed.w), reach=1.;
            ivec2 cell=ivec2(0);
            // Most directions are open sky. Take the first of a few that isn't.
            for(int i=0;i<5&&reach>.996;i++){
                int at=int(hash(float(id)*1.37+turn*3.1+float(i)*7.7)*${MAP * MAP}.);
                cell=ivec2(at%${MAP},at/${MAP});
                reach=texelFetch(uShade,cell,0).r;
            }
            float r=reach*${(255 / 253).toFixed(6)}*uRadius;
            float wave=front(r);
            a=texelRay(cell)*(r-2.2); b=a; width=.6+1.4*seed.x*seed.x;
            power*=uShaded*step(reach,.996)*step(r,uFront)*max(0.,wave-.32)*4.*(1.-.5*r/uRadius);
            ink=mix(ink,uHot,wave*.7);
        }else{
            int slot=id/${BOLT_PARTS}, k=id%${BOLT_PARTS};
            vec4 A=uFrom[slot], B=uTo[slot];
            float age=A.w, salt=B.w, t0, t1;
            // The path jumps once, on the return stroke.
            salt+=floor(clamp(age/.17,0.,1.))*31.;
            if(k<${TRUNK}){
                t0=float(k)/${TRUNK}.; t1=float(k+1)/${TRUNK}.;
                a=bolt(A.xyz,B.xyz,t0,salt); b=bolt(A.xyz,B.xyz,t1,salt); width=9.;
            }else{
                int n=(k-${TRUNK})/${FORK}; float j=float((k-${TRUNK})%${FORK});
                float root=(floor((.22+.3*float(n)+.16*hash(salt+float(n)))*${TRUNK}.))/${TRUNK}.;
                vec3 s=bolt(A.xyz,B.xyz,root,salt), d=B.xyz-A.xyz;
                vec3 e=s+d*(.2+.12*hash(salt+3.))+(vec3(hash(salt+float(n)*7.),hash(salt+2.+float(n)*7.),hash(salt+4.+float(n)*7.))-.5)*length(d)*.55;
                t0=j/${FORK}.; t1=(j+1.)/${FORK}.;
                a=bolt(s,e,t0,salt+60.+float(n)*9.); b=bolt(s,e,t1,salt+60.+float(n)*9.);
                width=6.*(1.-.55*t0); power*=.6; t0=root+t0*.4;
            }
            vShape=3.;
            power*=age<0. ? 0. : step(t0,age/.1)*uLit[slot];
        }
        // Expand the segment on screen. A thin streak keeps a pixel of width
        // and gives up light instead, so it never crawls.
        vec3 va=(modelViewMatrix*vec4(a,1.)).xyz, vb=(modelViewMatrix*vec4(b,1.)).xyz;
        if(vShape==1.) vb=va;
        vec3 mid=(va+vb)*.5;
        float depth=max(.5,-mid.z), least=depth*uPixel, wide=max(width,least);
        float close=length(va-vb)<.01 ? length(va) : length(va+(vb-va)*clamp(dot(-va,vb-va)/dot(vb-va,vb-va),0.,1.));
        // Nothing crosses the canopy.
        power*=smoothstep(15.,45.,close)*min(1.,width/least*1.4);
        if(uMode==${FAN}) power*=smoothstep(40.,150.,close);
        power*=1.-smoothstep(4500.,6500.,depth);
        if(power<.004||va.z>-.5&&vb.z>-.5){ gl_Position=vec4(2.,2.,2.,0.); vInk=vec3(0.); vAt=vec2(0.); return; }
        vec3 at;
        if(vShape==1.) at=va+vec3(position.x,position.y*2.-1.,0.)*wide;
        else{
            vec3 along=vb-va, side=cross(along,mid);
            float l=length(side); side=l>.0001 ? side/l : vec3(1.,0.,0.);
            at=mix(va,vb,position.y)+side*position.x*wide;
        }
        vInk=ink*power; vAt=position.xy;
        gl_Position=projectionMatrix*vec4(at,1.);
    }`;
const streakFragment = /* glsl */`
    varying vec3 vInk; varying vec2 vAt; varying float vShape;
    void main(){
        float x=abs(vAt.x), glow;
        if(vShape<.5) glow=(1.-x*x)*vAt.y*vAt.y*(1.+.8*smoothstep(.86,.95,vAt.y));
        else if(vShape<1.5) glow=1.;
        else if(vShape<2.5) glow=1.-x*x;
        else{ float s=1.-x; glow=s*s*s*.34+smoothstep(.76,.9,s)*1.9; }
        vec3 ink=vInk*glow;
        // The channel of a bolt is white hot.
        if(vShape>2.5) ink+=vec3(.7,.78,1.)*smoothstep(.76,.9,1.-x)*max(vInk.r,vInk.b);
        gl_FragColor=vec4(ink,1.);
    }`;

// Tall folded sheets that hang near the edge of a storm.
const CURTAINS = 6;
const curtainVertex = /* glsl */`
    uniform vec3 uEye; uniform float uTime,uRadius;
    varying vec2 vAt; varying float vFade,vSeed;
    ${common}
    vec3 sheet(float u, float v, float n){
        float r=uRadius*(mod(n,2.)<.5 ? .86 : .56), a=n*2.51+(u-.5)*(mod(n,2.)<.5 ? 1.05 : 1.3)+uTime*.006*(mod(n,2.)<.5?1.:-1.);
        r+=sin(u*9.+n*3.+uTime*.11)*85.+sin(u*23.-uTime*.17+n)*26.;
        float base=(hash(n+2.)-.5)*uRadius*.7-260.;
        return vec3(cos(a)*r+sin(v*2.2+u*6.+uTime*.13)*24.,base+sin(u*7.+n)*70.+v*(560.+260.*hash(n+7.)),sin(a)*r);
    }
    void main(){
        float n=float(gl_InstanceID);
        vec3 p=sheet(position.x,position.y,n), across=normalize(cross(sheet(position.x+.01,position.y,n)-p,vec3(0.,1.,0.)));
        vec3 look=uEye-p; float d=length(look);
        // Open up around the ship, and thin out edge on.
        vFade=smoothstep(320.,900.,d)*(1.-smoothstep(4200.,6000.,d))*smoothstep(.02,.4,abs(dot(across,look/d)));
        vAt=position.xy; vSeed=n;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
const curtainFragment = /* glsl */`
    uniform vec3 uInk,uHot; uniform float uPower,uTime;
    varying vec2 vAt; varying float vFade,vSeed;
    ${common}
    void main(){
        float fade=vFade*uPower; if(fade<.004) discard;
        // Rays in hard columns, each on its own slow clock.
        float x=vAt.x*150.+vSeed*37., k=floor(x), t=uTime*.45+hash(k)*9.;
        float ray=mix(hash2(vec2(k,floor(t))),hash2(vec2(k,floor(t)+1.)),smoothstep(0.,1.,fract(t)));
        float broad=.5+.5*sin(vAt.x*17.+vSeed*4.+uTime*.21)*sin(vAt.x*6.-uTime*.13);
        float top=.3+.7*ray*broad, y=vAt.y/top;
        float body=smoothstep(0.,.05,vAt.y)*max(0.,1.-y); body*=body;
        float ends=smoothstep(0.,.14,vAt.x)*smoothstep(1.,.86,vAt.x);
        float hem=smoothstep(.0,.03,vAt.y)*(1.-smoothstep(.04,.14,vAt.y));
        gl_FragColor=vec4((uInk*body*(.25+.75*ray)+mix(uInk,uHot,.6)*hem*ray*.7)*broad*ends*fade,1.);
    }`;

const additive = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };

// Scene pieces ----------------------------------------------------------------

function instanced(position, items, index, seeds) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), items));
    geometry.setIndex(index);
    if (seeds) geometry.setAttribute('seed', seeds);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    return geometry;
}

// One event and everything that can be shown for it.
class Stage {
    constructor(root, name, seeds, modes, density) {
        this.group = new THREE.Group();
        this.group.name = name;
        this.group.matrixAutoUpdate = false;
        this.shade = new Shade();
        this.center = new THREE.Vector3();
        this.drift = new THREE.Vector3();
        this.power = 0; this.phase = 0; this.kind = null; this.source = null;
        const u = this.uniforms = {
            uEye: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(1, 0, 0) }, uInk: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
            uGlow: { value: new THREE.Vector4() }, uLit: { value: new Float32Array(BOLTS) }, uReach: { value: Array.from({ length: FAN_RAYS }, () => new THREE.Vector2(1, 0)) }, uTime: { value: 0 }, uRadius: { value: 1 }, uFront: { value: 1 }, uPower: { value: 0 }, uPixel: { value: .001 },
            uPhase: { value: 0 }, uUrgent: { value: 0 }, uShaded: { value: 0 }, uShade: { value: this.shade.texture },
            uFrom: { value: Array.from({ length: BOLTS }, () => new THREE.Vector4(0, 0, 0, -1)) }, uTo: { value: Array.from({ length: BOLTS }, () => new THREE.Vector4()) },
        };
        this.parts = {};
        for (const [mode, count, box = 0] of modes) {
            const geometry = instanced([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3, [0, 1, 2, 0, 2, 3], seeds);
            // Counted shapes stay whole. Loose dust thins out on a phone.
            geometry.instanceCount = mode === FAN || mode === BOLT || mode === SKIN ? count : Math.round(count * density);
            const material = createFlightEffectMaterial({ ...additive, vertexShader: streakVertex, fragmentShader: streakFragment,
                uniforms: { ...u, uMode: { value: mode }, uBox: { value: box }, uShift: { value: new THREE.Vector3() } } });
            this.add(mode, geometry, material, box);
        }
        root.add(this.group);
    }
    add(key, geometry, material, box = 0) {
        const mesh = this.parts[key] = new THREE.Mesh(geometry, material);
        mesh.name = this.group.name + ' ' + key;
        mesh.raycast = noPick;
        mesh.matrixAutoUpdate = mesh.visible = false;
        mesh.frustumCulled = !box; // A wrapped box is always around the camera.
        mesh.renderOrder = 2;
        mesh.userData.box = box;
        this.group.add(mesh);
        return mesh;
    }
    // Take over a new event. Nothing is allocated here, only moved.
    adopt(kind, source, live) {
        this.kind = kind; this.source = source;
        this.center.fromArray(source.position);
        this.group.position.copy(this.center);
        this.group.updateMatrix();
        this.group.updateMatrixWorld(true);
        const radius = this.radius = source.radius ?? RADIUS[kind], { uniforms: u } = this;
        u.uRadius.value = radius;
        u.uInk.value.setHex(INK[kind][0]); u.uHot.value.setHex(INK[kind][1]);
        this.age = live ? 0 : Infinity;
        this.phase = 0;
        for (const key in this.parts) {
            const { geometry } = this.parts[key];
            geometry.boundingSphere.radius = +key === CORE ? 60 : radius * 1.35;
        }
        for (const a of u.uFrom.value) a.w = -1;
        const parts = VISIBLE[kind];
        for (const key in this.parts) this.parts[key].visible = parts.includes(key === 'sheet' ? key : +key);
        if (kind !== 'storm') this.shade.aim(this.center, radius);
    }
    dispose() {
        this.group.removeFromParent();
        for (const key in this.parts) { this.parts[key].geometry.dispose(); this.parts[key].material.dispose(); }
        this.shade.texture.dispose();
    }
}

const same = (stage, kind, source) => stage.kind === kind && source && stage.center.x === source.position[0]
    && stage.center.y === source.position[1] && stage.center.z === source.position[2] && stage.radius === (source.radius ?? RADIUS[kind]);
const phone = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const VISIBLE = { storm: [DUST, BOLT, 'sheet'], sweep: [SPECKS, FAN], radiation: [WIND, FLOW, SKIN, CORE, SPLASH], warning: [FLOW, SKIN, CORE] };

export class DriftWeather {
    constructor(scene, { density = phone() ? .6 : 1 } = {}) {
        // Set these after construction. trace(from, to) returns the first hull
        // along a segment as 0 to 1, or undefined.
        this.trace = null;
        this.nextRay = -1;
        this.fresh = true;
        this.calm = still();
        const random = seededRandom('drift-weather'), values = new Float32Array(SEEDS * 4);
        for (let i = 0; i < values.length; i++) values[i] = random();
        this.seeds = new THREE.InstancedBufferAttribute(values, 4);
        this.root = new THREE.Group();
        this.root.name = 'Drift weather';
        this.root.matrixAutoUpdate = false;
        this.event = new Stage(this.root, 'Drift event', this.seeds, [
            [DUST, 700, 400], [WIND, 460, 400], [SPECKS, 720, 700], [FLOW, 560], [SKIN, SEEDS], [SPLASH, 640], [FAN, FAN_COUNT], [CORE, 26], [BOLT, BOLTS * BOLT_PARTS],
        ], density);
        this.alarm = new Stage(this.root, 'Drift warning', this.seeds, [[FLOW, 260], [SKIN, SEEDS], [CORE, 20]], density);
        const position = [], index = [], cols = 60, rows = 4;
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) position.push(i / cols, j / rows, 0);
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const a = j * (cols + 1) + i, b = a + cols + 1;
            index.push(a, a + 1, b + 1, a, b + 1, b);
        }
        const sheet = instanced(position, 3, index);
        sheet.instanceCount = density < 1 ? CURTAINS - 1 : CURTAINS;
        this.event.add('sheet', sheet, createFlightEffectMaterial({ ...additive, vertexShader: curtainVertex, fragmentShader: curtainFragment, uniforms: this.event.uniforms }));
        this.strikes = Array.from({ length: BOLTS }, () => ({ index: -1, valid: false }));
        scene.add(this.root);
    }

    // Link both programs before the first event. Same view as DriftArt.prepare.
    async prepare(view) {
        const { renderer, scene, camera } = view ?? {};
        if (this.disposed || !renderer?.compile || !renderer.getRenderTarget) return !this.disposed;
        const alive = () => !this.disposed && !view.disposed && !view.contextLost;
        try {
            const target = view.bloomSceneTarget ?? view.pixelSceneTarget ?? null;
            const programs = compileScenePrograms(renderer, this.root, camera, target, scene);
            return await prepareLinkedPrograms(renderer, programs, { timeoutMs: PREPARE_LIMIT * 1000, shouldCancel: () => !alive() });
        } catch (error) {
            console.warn('Drift weather could not be prepared', error);
            return false;
        }
    }

    // Cover has moved. The old map stays in use while the new one fills in.
    refresh() { this.event.shade.restart(); this.alarm.shade.restart(); }

    update(activity, warning, camera, time, remaining) {
        if (this.disposed) return;
        const first = this.time === undefined, jump = first || time < this.time || time - this.time > 2;
        const dt = first ? 0 : clamp(time - this.time, 0, .25);
        this.time = time;
        // Reactors and distress calls also travel as activities.
        const kind = activity?.position && (activity.kind === 'storm' || activity.kind === 'sweep' || activity.kind === 'radiation') ? activity.kind : null;
        this.steer(this.event, kind, activity, kind ? remaining - activity.endsAt : 0, dt, jump);
        const armed = warning?.position && !(kind === 'radiation' && same(this.event, 'radiation', warning)) ? 'warning' : null;
        this.steer(this.alarm, armed, warning, armed ? remaining - warning.startsAt : 0, dt, jump);
        const pixel = 2 * Math.tan(camera.fov * Math.PI / 360) / 440;
        this.present(this.event, camera, time, dt, pixel);
        this.present(this.alarm, camera, time, dt, pixel);
        if (!this.trace) return;
        // One map at a time. A live hazard comes before the next one.
        const stage = this.event.kind && this.event.kind !== 'storm' && this.event.shade.pass < STRIDES.length ? this.event : this.alarm;
        if (stage.kind) stage.shade.step(this.trace, 32);
    }

    // Ease a stage in and out. A different event waits until the old one is gone.
    steer(stage, kind, source, left, dt, jump) {
        const wanted = Boolean(kind);
        if (wanted && !same(stage, kind, source) && (stage.power <= 0 || jump)) {
            // The alarm has usually mapped this source already. Swap the maps.
            if (stage === this.event && kind === 'radiation' && same(this.alarm, 'warning', source)) {
                const shade = stage.shade;
                stage.shade = this.alarm.shade; this.alarm.shade = shade;
                stage.uniforms.uShade.value = stage.shade.texture; this.alarm.uniforms.uShade.value = shade.texture;
            }
            stage.adopt(kind, source, !jump);
            this.fresh = true;
            stage.power = jump ? 1 : 0;
        }
        const on = wanted && same(stage, kind, source);
        stage.left = on ? left : 0;
        if (jump) stage.power = +on;
        else stage.power = clamp(stage.power + (on ? dt / (stage.kind === 'radiation' ? .3 : 1.6) : -dt / 1.1), 0, 1);
        if (stage.power <= 0 && !on) stage.kind = null;
        stage.age += dt;
    }

    present(stage, camera, time, dt, pixel) {
        const { group, uniforms: u, kind } = stage;
        group.visible = Boolean(kind);
        if (!kind) return;
        const alarm = kind === 'warning';
        eye.setFromMatrixPosition(camera.matrixWorld).sub(stage.center);
        u.uEye.value.copy(eye);
        u.uPixel.value = pixel;
        // Fold the clock so the shader keeps its precision late in a session.
        u.uTime.value = time % 1200;
        u.uShaded.value = kind !== 'storm' && this.trace ? 1 : 0;
        const urgent = alarm ? clamp(1 - stage.left / 20, .02, 1) : 0;
        u.uUrgent.value = urgent;
        u.uPower.value = smoothstep(stage.power, 0, 1) * (alarm ? .5 + .5 * urgent : smoothstep(stage.left, 0, 3) * .85 + .15);
        const open = stage.age / ONSET;
        u.uFront.value = kind === 'radiation' && open < 1 ? stage.radius * (1 - (1 - open) ** 2) : 1e6;
        stage.phase += dt * (alarm ? .35 + 1.5 * urgent * urgent : 1);
        // Every pilot sees the fan on the same bearing.
        u.uPhase.value = kind === 'sweep' ? fract(time / SWEEP_SECONDS) : stage.phase % 1000;
        const { uWind } = u, r = Math.max(1, eye.length());
        let speed = 0;
        if (kind === 'storm') {
            // The storm turns around the wreck and gusts as it goes.
            const flat = Math.max(1, Math.hypot(eye.x, eye.z));
            uWind.value.set(-eye.z / flat, .16 * Math.sin(time * .19), eye.x / flat).normalize();
            speed = 62 + 26 * Math.sin(time * .37) * Math.sin(time * .23);
            this.lightning(stage, time);
        } else if (kind === 'radiation') { uWind.value.copy(eye).divideScalar(r); speed = 150; }
        if (kind === 'sweep') this.scan(stage);
        if (speed) stage.drift.addScaledVector(uWind.value, speed * dt);
        for (const key in stage.parts) {
            const { box } = stage.parts[key].userData;
            if (!box) continue;
            stage.parts[key].material.uniforms.uShift.value.set(fract((stage.drift.x - eye.x) / box), fract((stage.drift.y - eye.y) / box), fract((stage.drift.z - eye.z) / box));
        }
    }

    // Follow the turning fan with real rays, so it stops on what it touches. A
    // third of them per frame. Each keeps the bearing it was traced on, and the
    // outline stays on the hull.
    scan({ center, radius, uniforms: { uReach, uPhase } }) {
        if (!this.trace) return;
        const turn = uPhase.value * TAU, x = Math.cos(turn), z = Math.sin(turn);
        for (let n = this.fresh ? FAN_RAYS : Math.ceil(FAN_RAYS / 3); n > 0; n--) {
            const i = this.nextRay = (this.nextRay + 1) % FAN_RAYS;
            const lift = (i / (FAN_RAYS - 1) - .5) * FAN_LIFT, flat = Math.cos(lift) * radius;
            to.set(x * flat, Math.sin(lift) * radius, z * flat).add(center);
            uReach.value[i].set(this.trace(center, to) ?? 1, turn);
        }
        this.fresh = false;
    }

    // Three staggered cells. Every strike follows from the clock, so a paused
    // or repeated frame shows the same bolt.
    lightning(stage, time) {
        const { uFrom, uTo, uGlow, uLit } = stage.uniforms;
        uGlow.value.w = 0;
        for (let i = 0; i < BOLTS; i++) {
            const period = 5.1 + i * 1.7, clock = time / period + i * .37, index = Math.floor(clock), age = (clock - index) * period;
            const strike = this.strikes[i], a = uFrom.value[i], b = uTo.value[i];
            if (strike.index !== index || strike.source !== stage.source) {
                strike.index = index; strike.source = stage.source;
                strike.valid = this.place(stage, a, b, index * 7 + i * 131);
            }
            const shown = strike.valid && age < 1.1;
            a.w = shown ? age : -1;
            // A leader, one return stroke, then the channel cools.
            const light = !shown ? 0 : this.calm ? smoothstep(age, 0, .25) * Math.exp(-age * 2.6) * .7
                : age < .17 ? .45 * smoothstep(age, 0, .08) : Math.exp(-(age - .17) * 5.2);
            uLit.value[i] = light;
            if (light > uGlow.value.w) uGlow.value.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, light);
        }
    }

    // Choose where a bolt runs, out where the pilot can see its whole shape.
    place({ center, radius }, a, b, salt) {
        const h = k => fract(Math.sin((salt + k) * 12.9898) * 43758.5453);
        const bearing = h(1) * TAU, range = 430 + h(2) * 520;
        from.set(Math.cos(bearing) * range, (h(3) - .3) * 420, Math.sin(bearing) * range);
        if (eye.length() < radius * 1.1) from.add(eye);
        if (from.length() > radius * .92) from.setLength(radius * (.45 + .45 * h(4)));
        ray.set((h(5) - .5) * 460, -(340 + h(6) * 380), (h(7) - .5) * 460);
        // Two in three look for metal near the wreck to ground on.
        if (this.trace && h(8) < .67) {
            const reach = from.length() * 1.15;
            start.copy(from).add(center);
            to.copy(from).multiplyScalar(-1.15).add(start);
            const hit = this.trace(start, to);
            if (hit !== undefined && hit * reach > 120 && hit * reach < 900) ray.copy(from).multiplyScalar(-1.15 * hit);
        }
        a.set(from.x, from.y, from.z, -1);
        b.set(from.x + ray.x, from.y + ray.y, from.z + ray.z, h(9) * 90);
        // Never through the cockpit.
        const t = clamp(to.copy(eye).sub(from).dot(ray) / ray.lengthSq(), 0, 1);
        return to.copy(from).addScaledVector(ray, t).distanceTo(eye) > 260 + ray.length() * .12;
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        this.event.dispose();
        this.alarm.dispose();
        this.root.removeFromParent();
        this.trace = null;
    }
}
