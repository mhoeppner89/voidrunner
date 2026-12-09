import * as T from 'three';
import {volumeNoise} from '../volumeNoise.js';
import {radius, eyeRadius, lanes, sheets, halfHeight} from './veil.js';
import {SIGMA} from './veilGas.js';

// The Veil as an emission nebula, ray-marched with the shared volume pass.
// The clear eye is the light source: it floods the inner walls, which glow
// teal, and fades with depth into rust and crimson gas. The two authored dust
// lanes are billowing smoke whose faces toward the eye burn gold, and they
// throw radial shadows outward. Hot and spent gas stay apart and the glow
// lives in sparse filaments with clear pockets between: summed along a sight
// line, teal and red would average to grey. Embedded stars light bubbles.
// A lobed, domain-warped outline keeps the cloud from reading as a ball.
// The ion sheets are aurora curtains: each span is integrated exactly where
// a ray crosses its plane, so they stay sharp at any stride.
//
// Gameplay visibility stays with veilDepth (veilGas.js); the gas uses the
// same SIGMA, so the eye's glow reaches the Arena start through the murk.
const BOUND = radius * 1.22;
const STARS = [
    [760, 180, -560, .08, .78, .9, 1.6],
    [-1080, -280, 340, 1.1, .5, .14, 1.1],
    [260, 520, 1180, 1.1, .45, .12, .8],
    [-420, -560, -1050, .3, .35, 1.2, .9],
];
const spans = sheets.flatMap((sheet, index) => sheet.spans.map(span => ({span, index})));

const MARCH_GLSL = `
precision highp sampler3D;
uniform sampler3D uShape,uDetail;
uniform vec3 uEyeLocal,uFlashPos,uBeaconPos;
uniform vec4 uStars[4],uStarColour[4];
uniform vec4 uSpanA[${spans.length}],uSpanB[${spans.length}];
uniform vec4 uSheet[${sheets.length}];
uniform vec4 uLaneA[2],uLaneB[2];
uniform float uTime,uFlash,uBeacon;
vec2 sphereHit(vec3 ro,vec3 rd,float r){
 float b=dot(ro,rd),c=dot(ro,ro)-r*r,h=b*b-c;
 if(h<0.)return vec2(1.,0.);
 h=sqrt(h);return vec2(-b-h,-b+h);
}
// Fraction of the eye's light reaching p past the two dust lanes.
float laneShadow(vec3 p,float n){
 float lit=1.;
 for(int k=0;k<2;k++){
  vec3 o=-uLaneA[k].xyz/uLaneB[k].xyz,d=p/uLaneB[k].xyz;
  float s=clamp(-dot(o,d)/dot(d,d),0.,1.);
  vec3 c=o+d*s;
  lit*=smoothstep(.35,1.4,dot(c,c)+(n-.5)*.7);
 }
 return lit;
}
// Ion sheet emission where the ray crosses one span's plane, per unit area.
vec3 sheetGlow(int k,vec3 p,vec3 rd){
 vec4 a=uSpanA[k],b=uSpanB[k];
 vec2 dir=b.xz-a.xz;float len=length(dir);dir/=len;
 float along=dot(p.xz-a.xz,dir);
 float u=along/len;
 if(u<-.02||u>1.02)return vec3(0.);
 float centre=mix(a.y,b.y,clamp(u,0.,1.));
 float dy=(p.y-centre)/${halfHeight.toFixed(1)};
 // Aurora: a bright lower hem, rays rising and thinning upwards.
 float column=smoothstep(1.25,.55,abs(dy+.15))*smoothstep(0.,.06,u)*smoothstep(1.,.94,u);
 vec4 st=uSheet[int(b.w)];
 float s=a.w+along;
 float fold=texture(uShape,vec3(s/900.,dy*.12+uTime*.01,b.w*.37)).g-.5;
 float rays=texture(uShape,vec3((s+fold*220.*(dy+1.))/240.,dy*.22-uTime*.02,b.w*.37)).g;
 float rays2=texture(uShape,vec3(s/170.,dy*.3+uTime*.04,b.w*.37+.5)).b;
 float hem=exp(-16.*(dy+.72)*(dy+.72))*(.6+.6*rays2);
 float curtain=(.25+1.1*rays*rays+.15*rays2)*smoothstep(1.1,-.7,dy)*(.6+.4*sin(s*.021+uTime*.4+b.w))+hem;
 float pulse=.5+.5*cos(s*.045-uTime*(2.5+st.y*3.));
 vec3 base=mix(vec3(.05,.55,.5),vec3(.22,.75,.95),st.x)*(.06+st.x*.3);
 vec3 warn=vec3(.5,.85,1.4)*st.y*(.5+1.8*smoothstep(.35,.9,pulse));
 vec3 flash=vec3(.75,.8,1.2)*st.z*5.;
 float facing=1./max(abs(dot(rd,vec3(dir.y,0.,-dir.x))),.18);
 return (base+warn+flash)*curtain*column*facing*42.;
}
vec4 marchVolume(vec3 eyeWorld,vec3 rd,float tMax,float jitter){
 vec3 ro=uEyeLocal;
 vec2 span=sphereHit(ro,rd,${BOUND.toFixed(1)});
 float t0=max(span.x,0.),t1=min(span.y,tMax);
 if(t1<=t0)return vec4(0.,0.,0.,1.);
 vec3 colour=vec3(0.);float trans=1.,depthSum=0.,depthWeight=0.;
 vec4 starTrans=vec4(-1.);
 float t=t0+jitter*(14.+t0*.012);
 vec3 prev=ro+rd*t0;
 for(int i=0;i<STEPS;i++){
  if(t>=t1||trans<.008)break;
  vec3 p=ro+rd*t;
  float ds=14.+t*.012;
  float r=length(p);
  // Domain warp: every feature below is folded the same way.
  vec4 w=texture(uShape,p/1700.+vec3(.13,.71,.37));
  vec3 q=p+(w.gba-.5)*520.;
  // A thick, lobed lens rather than a ball, and the clear eye in its middle.
  float lobe=texture(uShape,q/3600.+vec3(.4,.1,.7)).r*.7+texture(uShape,q/1500.+vec3(.1,.5,.3)).g*.3;
  float rw=${radius.toFixed(1)}*(.5+.75*lobe);
  float rn=length(p*vec3(.86,1.65,1.))/rw;
  float envelope=clamp(1.-rn*rn,0.,1.);
  float eye=${eyeRadius.toFixed(1)}*(.85+.5*w.r);
  float hollow=smoothstep(eye*.8,eye*1.35,r);
  float gas=0.,dust=0.,sheet=0.,veil=0.;
  if(rn<1.2){
   // Large pockets and walls to fly through, not an even murk.
   vec4 s=texture(uShape,q/2100.);
   float billow=s.r*.5+s.g*.3+s.b*.2;
   gas=envelope*hollow*smoothstep(.5,.68,billow+envelope*.18-.04);
   // Crumpled shock sheets: thin shells wrinkled by the noise. Face-on they
   // are a faint veil; where they fold or turn edge-on they become the
   // braided filaments the nebula is named for.
   vec4 c=texture(uShape,q/820.+vec3(.3,.6,.1));
   float wrinkle=(c.r-.5)*.2+(c.g-.5)*.1;
   for(int k=0;k<3;k++){
    float x=(rn-(.98-.12*float(k))+wrinkle*(1.+.4*float(k)))/(.014+.006*float(k));
    float layer=exp(-x*x);
    sheet+=layer*(k==0?1.:k==1?.75:.55);
    veil=max(veil,layer*(k==0?1.:k==1?.5:0.));
   }
   // The blast front only survives on one side: arcs, not a ring.
   float side=smoothstep(-.35,.45,dot(p/max(r,1.),vec3(-.62,.28,.73)));
   sheet*=smoothstep(.22,.6,texture(uDetail,q/900.+vec3(.4,.8,.15)).r)*hollow*side;
  }else ds*=1.8;
  // The authored dust lanes: opaque cores with frayed, curling edges.
  for(int k=0;k<2;k++){
   vec3 l=(q*.35+p*.65-uLaneA[k].xyz)/uLaneB[k].xyz;
   float u=length(l)+(w.r-.5)*.4+(texture(uShape,q/520.+vec3(.2,.9,.4)).g-.5)*.45;
   dust=max(dust,smoothstep(1.45,.75,u));
  }
  float extinction=gas*${SIGMA.toFixed(4)}+sheet*.002+dust*.016;
  if(gas+dust+sheet>.002){
   // Light from the clear eye: it floods the inner wall and fades with depth
   // into the gas. Dust lanes throw long radial shadows outward.
   float ion=laneShadow(p,w.r)*exp(-max(r-eye*1.05,0.)/(200.+260.*w.g));
   vec4 d=texture(uDetail,q/820.);
   float far=smoothstep(1500.,5000.,t);
   float ridge=pow(d.a,mix(8.,3.,far))*mix(1.,.35,far);
   float closeBy=1.-smoothstep(150.,700.,t);
   float fine=pow(texture(uDetail,q/260.+d.rgb*.15).a,8.)*(1.-smoothstep(1200.,3500.,t));
   float fil=ridge*2.5+fine*(ridge*1.5+closeBy*.8);
   float region=texture(uShape,q/5200.+vec3(.8,.3,.2)).b;
   // Oxygen teal where the light is hard, hydrogen red where it is spent.
   vec3 hot=mix(vec3(.01,.42,.75),vec3(.1,.85,.8),smoothstep(.55,1.,ion));
   vec3 cool=mix(vec3(.75,.04,.13),vec3(.5,.03,.32),smoothstep(.3,.7,region));
   vec3 hue=mix(cool,hot,smoothstep(.12,.55,ion));
   float glow=gas*(.01+ion*ion*.08+(.05+ion*ion*.45)*fil);
   vec3 sheetHue=mix(vec3(.9,.14,.32),vec3(.08,.85,.78),max(veil,ion));
   // Ionisation fronts: the edge of the dust facing the light burns gold.
   float front=dust*(1.-dust)*4.;front*=front*front;
   vec3 emit=hue*glow+sheetHue*sheet*(.02+.5*ion)*(.3+fil)+vec3(1.,.6,.24)*front*ion*.7*(.4+ridge);
   // Hot embedded stars light bubbles around them.
   vec3 starLight=vec3(0.);
   for(int k=0;k<4;k++){
    vec3 o=uStars[k].xyz-p;
    float near=uStars[k].w/(1.+dot(o,o)/(400.*400.));
    starLight+=uStarColour[k].rgb*near;
   }
   emit+=starLight*(gas*(.01+.15*fil)+sheet*.05+front*.3);
   vec3 o=p-uFlashPos;
   emit+=vec3(.55,.75,1.2)*uFlash*(gas+sheet)*.8/(1.+dot(o,o)/(260.*260.));
   o=p-uBeaconPos;
   emit+=vec3(1.,.62,.3)*uBeacon*gas*.2/(1.+dot(o,o)/(380.*380.));
   // Dust is smoke: its lit face catches a little warm light.
   emit=mix(emit,vec3(.025,.012,.006)*ion*(.5+fil)+vec3(.001,.0015,.003),dust*.95);
   float e=exp(-extinction*ds);
   colour+=trans*emit*ds*.012*(extinction>1e-6?(1.-e)/(extinction*ds):1.);
   depthSum+=t*trans*(1.-e);depthWeight+=trans*(1.-e);
   trans*=e;
  }
  // Aurora sheets crossed during this stride.
  vec3 next=ro+rd*min(t+ds,t1);
  for(int k=0;k<${spans.length};k++){
   vec2 dir=normalize(uSpanB[k].xz-uSpanA[k].xz);
   vec2 n=vec2(dir.y,-dir.x);
   float a=dot(p.xz-uSpanA[k].xz,n),b=dot(next.xz-uSpanA[k].xz,n);
   if(a*b>0.)continue;
   float f=a/(a-b);
   vec3 c=mix(p,next,f);
   colour+=trans*sheetGlow(k,c,rd)*.012;
  }
  // Remember the light that survives to each star's closest approach.
  for(int k=0;k<4;k++){
   float ts=dot(uStars[k].xyz-ro,rd);
   if(starTrans[k]<0.&&ts<t+ds&&ts>=t)starTrans[k]=trans;
  }
  t+=ds;
 }
 // Star cores: a sharp point with a soft halo, seen through the gas in front.
 for(int k=0;k<4;k++){
  vec3 o=uStars[k].xyz-ro;
  float ts=dot(o,rd);
  if(ts<=0.||ts>tMax)continue;
  float seen=starTrans[k]<0.?trans:starTrans[k];
  float d=length(o-rd*ts)/ts;
  colour+=uStarColour[k].rgb*uStars[k].w*seen*(.0000045/(d*d+.0000012)+.004/(1.+d*d*5e4));
 }
 if(depthWeight>.03)volumeDistance=depthSum/depthWeight;
 return vec4(colour,trans);
}`;

export function createVeilVolume({phone}) {
    const stars = STARS.map(s => new T.Vector4(s[0], s[1], s[2], s[6]));
    const starColour = STARS.map(s => new T.Vector4(s[3], s[4], s[5], 1));
    let offset = 0;
    const spanA = spans.map(({span}) => {
        const v = new T.Vector4(span.a[0], span.a[1], span.a[2], offset);
        offset += span.length + 40;
        return v;
    });
    const spanB = spans.map(({span, index}) => new T.Vector4(span.b[0], span.b[1], span.b[2], index));
    const sheetState = sheets.map(sheet => new T.Vector4(sheet.initial, 0, 0, 0));
    const laneA = lanes.map(l => new T.Vector4(l.x, l.y, l.z, 0));
    const laneB = lanes.map(l => new T.Vector4(l.rx * 1.25, l.ry * 1.25, l.rz * 1.25, 0));
    const uniforms = {
        uShape: {value: null}, uDetail: {value: null}, uEyeLocal: {value: new T.Vector3()},
        uStars: {value: stars}, uStarColour: {value: starColour},
        uSpanA: {value: spanA}, uSpanB: {value: spanB}, uSheet: {value: sheetState},
        uLaneA: {value: laneA}, uLaneB: {value: laneB},
        uFlashPos: {value: new T.Vector3()}, uBeaconPos: {value: new T.Vector3(-2, 6, 5)},
        uTime: {value: 0}, uFlash: {value: 0}, uBeacon: {value: .3},
    };
    const provider = {
        ready: false, uniforms,
        // Keep the ray depth samples and temporal reconstruction. Only the
        // diffuse gas image uses fewer pixels on phones.
        marchScale: phone ? 1 / 3 : undefined,
        defines: {STEPS: phone ? 64 : 128},
        glsl: MARCH_GLSL,
        origin: new T.Vector3(),
        prepare(renderer) {
            if (provider.ready) return;
            const noise = volumeNoise(renderer);
            uniforms.uShape.value = noise.shape;
            uniforms.uDetail.value = noise.detail;
            provider.ready = true;
        },
        update(camera) {
            uniforms.uEyeLocal.value.setFromMatrixPosition(camera.matrixWorld).sub(provider.origin);
        },
        // Per sheet: charge, warning progress and flash, as the curtains drew.
        setSheet(index, charge, warning, flash) {
            sheetState[index].set(charge, warning, flash, 0);
        },
        setLights(time, flash, flashPosition, beacon) {
            uniforms.uTime.value = time % 1024;
            uniforms.uFlash.value = flash;
            uniforms.uFlashPos.value.copy(flashPosition);
            uniforms.uBeacon.value = beacon;
        },
        dispose() {},
    };
    return provider;
}
