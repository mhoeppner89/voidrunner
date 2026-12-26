// What Helix, Rookhaven and Cairn see beyond their docks. Bearings come from
// the flight chart, in degrees right of and above the launch axis (-Z).
// Everything at infinity is one quad. Nearby landmarks go into a room mesh.
import * as T from 'three';
import {Build,K,paint,random} from './opusHelixKit.js';

const {PI,sin,cos}=Math,TAU=2*PI,DEG=PI/180;
export const bearing=(right,up)=>new T.Vector3(sin(right*DEG)*cos(up*DEG),sin(up*DEG),-cos(right*DEG)*cos(up*DEG));
// Where a landmark on this bearing sits for a camera at the given eye.
export const sighted=(eye,right,up,distance)=>bearing(right,up).multiplyScalar(distance).add(new T.Vector3(...eye)).toArray();

// The finishes on the outside of each hull, shared with its own dock.
export const cream=paint(0xe6dcbd,K.metal,.34,0,0,.78),sage=paint(0x66796c,K.metal,.36,0,0,.82);
export const plate=paint(0xbccad9,K.metal,.38,0,0,.55),steel=paint(0x6d8797,K.metal,.4,0,0,.86);

const AMBER=[.42,.19,.052],ROSE=[.23,.052,.066];
const AZURE={lit:[.018,.075,.13],land:[.09,.115,.05],haze:[.10,.26,.42],cloud:1,ring:[-.40,.83,.39]};
const VESPER={lit:[.34,.085,.025],land:[.15,.036,.014],haze:[.30,.10,.045],cloud:0};
// Helios shines past Helix's gate. Rookhaven and Cairn open away from it.
export const VIEWS={
    helix:{
        concourse:{sun:[19.2,9.3],clouds:[[29,-3,17,7,18,AMBER,.5]]},
        market:{sun:[19.2,9.3],clouds:[[-27,7,17,8,-24,AMBER,.62]]},
        // The lounge windows run along the launch face.
        bar:{sun:[-61,5.6],clouds:[[-48,-5,18,8,14,AMBER,.55]]}
    },
    rook:{
        concourse:{clouds:[[6.4,8,11,13,-22,AMBER,1.05],[-9,17,17,8,28,ROSE,.7]]},
        bar:{clouds:[[4,7,17,9,-18,AMBER,.8]],planet:{...VESPER,at:[-3,4.3],size:3.5,light:[-.72,.16,.67]}},
        market:{clouds:[[4,8,17,10,-20,AMBER,.95]]}
    },
    cairn:{
        concourse:{clouds:[[-13,5,21,12,24,AMBER,1]],planet:{...AZURE,at:[12.4,.5],size:4,light:[.35,.16,.92]}},
        bar:{clouds:[[-3,8,18,9,20,AMBER,.8]]},
        market:{clouds:[[-15,8,20,11,24,AMBER,1]],planet:{...AZURE,at:[-11.6,2.2],size:4,light:[.35,.16,.92]}}
    }
};

const SKY=`
uniform sampler2D tGrit;uniform vec2 uRes;uniform float uLite,uGain;
uniform vec3 uCloudX[2],uCloudY[2],uCloudZ[2];uniform vec4 uCloud[2];
varying vec3 vP;
#ifdef SUN
uniform vec3 uSun;
#endif
#ifdef PLANET
uniform vec3 uPX,uPY,uPZ,uPLight,uPLit,uPLand,uPHaze;uniform float uPCloud; uniform vec2 uPMap;
#endif
#ifdef RING
uniform vec3 uPRing;
#ifdef BANDS
uniform sampler2D tBands;
uniform vec3 uBandLimits,uMineral,uIce;
#endif
#endif
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
    vec3 d=normalize(vP-cameraPosition),a=abs(d);
    vec2 q=a.z>a.x&&a.z>a.y?d.xy/a.z:a.x>a.y?d.zy/a.x+7.3:d.xz/a.y+3.1;
    vec3 c=mix(vec3(.0035,.0066,.024),vec3(.005,.0125,.049),smoothstep(-.3,.45,d.y));
    c+=vec3(.004,.009,.03)*smoothstep(.36,.68,texture(tGrit,q*.13+.2).a);
    float veil=0.;
    for(int i=0;i<2;i++){
        vec2 p=vec2(dot(d,uCloudX[i]),dot(d,uCloudY[i]));float r=dot(p,p);
        if(r>1.||dot(d,uCloudZ[i])<0.)continue;
        // Folded filaments with a torn edge, as painted across the real sky.
        vec2 g=p*.17+float(i)*.37;float w=texture(tGrit,g*.8).a;
        float n=texture(tGrit,g+w*.21).a*.5+texture(tGrit,g*2.3-w*.16).r*.30+texture(tGrit,g*5.3+w*.2).r*.2;
        float body=smoothstep(.45,.63,n+.26*(1.-r)-.13),fold=1.-smoothstep(.0,.055,abs(n-.5));
        float k=(1.-r)*(1.-r)*uCloud[i].a*body*(.34+.66*n+.55*fold);
        c+=uCloud[i].rgb*k;veil=max(veil,k);
    }
    for(int i=0;i<2;i++){
        float s=i==0?88.:178.;vec2 g=q*s,f=floor(g);float h=hash(f+float(i)*17.);
        if(h>.87){vec2 o=vec2(hash(f+3.1),hash(f+7.7))*.6+.2;float b=pow(hash(f+11.),5.);
            c+=smoothstep(.16+.1*b,0.,length(fract(g)-o))*(b*4.+.1)*(1.-.75*min(1.,veil*2.))*mix(vec3(.55,.75,1.),vec3(1.,.75,.5),hash(f+5.));}
    }
    #ifdef SUN
    float s=max(0.,dot(d,uSun));
    c+=vec3(1.,.72,.42)*(pow(s,9000.)*30.+pow(s,1800.)*.83+pow(s,180.)*.05+pow(s,20.)*.003);
    #endif
    #ifdef PLANET
    vec2 p=vec2(dot(d,uPX),dot(d,uPY));float r=length(p),facing=step(0.,dot(d,uPZ));
    #ifdef RING
    #ifdef BANDS
    // Intersect the viewing ray with the inclined ring plane. Close to a
    // large world the near edge can extend right across the window.
    float den=dot(d,uPZ)*uPRing.z-dot(p,uPRing.xy)*uBandLimits.z;
    float t=uPRing.z/(abs(den)>.0001?den:.0001);
    float z=(1.-t*dot(d,uPZ))/uBandLimits.z;
    vec3 point=vec3(p*t,z);
    float rho=(length(point)-uBandLimits.x)*uBandLimits.y;
    // The last mip contains the mean density, including at the clamped
    // endpoints. Reject rays outside the annulus even at grazing angles.
    float band=texture(tBands,vec2(rho,.5)).r*step(0.,t)*step(0.,rho)*step(rho,1.);
    vec3 away=point-uPLight*min(0.,dot(point,uPLight));
    vec3 lane=mix(uMineral*.087,uIce*.39,smoothstep(.94,1.08,length(away)));
    #else
    float z=-dot(p,uPRing.xy)/uPRing.z,rho=length(vec3(p,z));
    float band=smoothstep(1.34,1.4,rho)*smoothstep(3.7,3.6,rho)*(1.-.8*smoothstep(.07,.03,abs(rho-2.35)))*(1.-.6*smoothstep(.05,.02,abs(rho-3.1)));
    // The far half passes behind the globe and its shadow crosses the near one.
    vec3 lane=vec3(.15,.185,.215)*(.72+.42*texture(tGrit,vec2(rho*.9,.3)).r);
    band*=facing*.78;
    #endif
    if(z<0.)c=mix(c,lane,band);
    #endif
    if(r<1.&&facing>0.){
        vec3 n=vec3(p,sqrt(1.-r*r));float day=smoothstep(-.12,.62,dot(n,uPLight));
        vec2 m=n.xy/(.55+.45*n.z);
        vec3 ball;
        if(uPMap.x<0.){
            vec2 uv=m*.19;
            ball=mix(uPLit,uPLand,smoothstep(.47,.6,texture(tGrit,uv+.31).r));
            ball=mix(ball,vec3(.55,.62,.66),uPCloud*smoothstep(.52,.72,texture(tGrit,uv*vec2(1.3,3.2)+.11).a+.1*abs(n.y)));
        }else{
            // The metal grain atlas already contains fractional noise,
            // high frequency streaks and a coarse warp in separate channels.
            vec4 field=texture(tGrit,m*.69+uPMap.x);
            vec2 uv=m+vec2(field.a-.5,field.r-.5)*.12;
            vec4 fine=texture(tGrit,uv*2.7-uPMap.x);
            if(uPMap.y>.5){
                float north=n.y*.94+n.x*(uPMap.x-.5)*.55+(field.r-.5)*.06;
                vec4 flow=texture(tGrit,vec2(uv.x*.19,north*.93+uPMap.x));
                float belts=flow.g*.63+field.r*.17+fine.r*.2;
                ball=mix(uPLit,uPLand,smoothstep(.28,.65,belts));
                ball+=uPHaze*.27*smoothstep(.55,.73,belts);
            }else{
                float relief=field.r*.52+fine.r*.32+field.a*.16;
                float high=smoothstep(.437,.559,relief);
                ball=mix(uPLit,uPLand,high)*(.53+.81*relief+.19*fine.g);
                if(uPCloud>0.){
                    float fog=texture(tGrit,uv*vec2(1.14,2.4)+uPMap.x).r;
                    ball=mix(ball,vec3(.55,.62,.66),uPCloud*smoothstep(.5,.71,fog*.79+fine.r*.21+.08*abs(n.y)));
                }
            }
        }
        ball=ball*(.04+1.25*day)+uPHaze*pow(1.-n.z,2.6)*(.15+.9*day);
        c=mix(ball,c,smoothstep(1.-fwidth(r)*1.4,1.,r));
    }
    #ifdef RING
    if(z>=0.)c=mix(c,lane,band);
    #endif
    #endif
    if(uLite>.5){gl_FragColor=vec4(sqrt(min(c,vec3(4.))*.25),1.);return;}
    vec2 e=gl_FragCoord.xy/uRes-.5;
    gl_FragColor=vec4(c*uGain*(1.-dot(e,e)*.95)*1.42,1.);
}`;

// Stands in for the plain star quad: still one draw, without marching the
// light volume. Extra walls continue the same directions around a corner.
export function orbitSky(look,scene,port,room,walls=[[0,0,-420,1400,0]],view=VIEWS[port][room]){
    const u=look.uniforms,defines={};
    const uniforms={tGrit:u.tGrit,uRes:u.uRes,uLite:u.uLite,uGain:u.uGain,
        uCloudX:{value:[]},uCloudY:{value:[]},uCloudZ:{value:[]},uCloud:{value:[]}};
    const basis=([right,up],width,height,roll=0)=>{
        const z=bearing(right,up),x=new T.Vector3(cos(right*DEG),0,sin(right*DEG)),y=new T.Vector3().crossVectors(x,z);
        x.applyAxisAngle(z,-roll*DEG).divideScalar(sin(width*DEG));y.applyAxisAngle(z,-roll*DEG).divideScalar(sin(height*DEG));
        return [x,y,z];
    };
    for(let i=0;i<2;i++){
        const [right,up,width,height,roll,colour,power]=view.clouds[i]??[0,0,1,1,0,AMBER,0];
        const [x,y,z]=basis([right,up],width,height,roll);
        uniforms.uCloudX.value.push(x);uniforms.uCloudY.value.push(y);uniforms.uCloudZ.value.push(z);
        uniforms.uCloud.value.push(new T.Vector4(...colour,power));
    }
    // Also steers the daylight on landmarks beyond the baked room.
    if(view.sun){u.uSun.value.copy(bearing(...view.sun));uniforms.uSun=u.uSun;defines.SUN=1;}
    if(view.planet){
        const p=view.planet,[x,y,z]=basis(p.at,p.size/2,p.size/2);
        defines.PLANET=1;
        const light=new T.Vector3(...p.light),axes=[x,y,z.clone().negate()].map(v=>v.clone().normalize());
        Object.assign(uniforms,{uPX:{value:x},uPY:{value:y},uPZ:{value:z},
            uPLight:{value:new T.Vector3(...axes.map(v=>v.dot(light))).normalize()},
            uPLit:{value:new T.Vector3(...p.lit)},uPLand:{value:new T.Vector3(...p.land)},
            uPHaze:{value:new T.Vector3(...p.haze)},uPCloud:{value:p.cloud},
            uPMap:{value:new T.Vector2(p.grain??-1,p.giant?1:0)}});
        if(p.bands){
            // A filtered 512-byte radial profile from the flight art, baked
            // once on arrival. No ring geometry or extra scene pass.
            const {inner,outer,depth,shade,light}=p.bands;
            const map=look.texture(depth,()=>{
                const pixels=new Uint8Array(512);
                for(let i=1;i<pixels.length-1;i++){
                    const u=(i+.5)/pixels.length;
                    pixels[i]=Math.round(230*(1-Math.exp(-depth(u)*1.48)));
                }
                const bands=new T.DataTexture(pixels,pixels.length,1,T.RedFormat);
                bands.generateMipmaps=true;
                bands.minFilter=T.LinearMipmapLinearFilter;bands.magFilter=T.LinearFilter;
                bands.needsUpdate=true;
                return bands;
            });
            defines.BANDS=1;
            Object.assign(uniforms,{tBands:{value:map},uMineral:{value:new T.Vector3(...shade)},
                uIce:{value:new T.Vector3(...light)},uBandLimits:{value:new T.Vector3(inner,1/(outer-inner),sin(p.size*DEG/2))}});
        }
        if(p.ring){defines.RING=1;uniforms.uPRing={value:new T.Vector3(...p.ring).normalize()};}
    }
    const material=new T.ShaderMaterial({defines,uniforms,fragmentShader:SKY,
        vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'});
    look.materials.push(material);
    const b=new Build(2);
    for(const [x,y,z,w,ry] of walls)b.at(x,y,z,()=>b.quad([-w/2,-400,0],[w/2,-400,0],[w/2,400,0],[-w/2,400,0],paint(0)),ry);
    const mesh=b.mesh(material,scene);
    mesh.name='orbit-sky';mesh.frustumCulled=false;
    return mesh;
}

// The Shattered Crown from the freeport: a split shield of slate with ochre
// faults meeting off-centre and a loose skirt of rubble.
export function crown(b,x,y,z,s,ry=0){
    const slate=paint(0x6c82a9,K.rock,.1,0,0,1),fault=paint(0xe0782f,K.metal,.1,.22,0,1),r=random(44);
    b.ghost(()=>b.at(x,y,z,()=>{
        b.at(0,0,0,()=>{
            const edge=Array.from({length:27},(_,i)=>1+.045*sin(i*4.7)+.035*sin(i*2.1+1));
            edge[26]=edge[0];
            b.sheet(26,5,(u,v)=>{
                const a=-u*TAU,k=edge[Math.round(u*26)],R=v*k;
                return [sin(a)*R,.31*(1-v**2.4)+.018*sin(a*5+v*9)*(1-v),cos(a)*R];
            },slate);
            b.sheet(26,2,(u,v)=>{
                const a=u*TAU,k=edge[Math.round(u*26)]*(1-.55*v);
                return [sin(a)*k,-.24*v,cos(a)*k];
            },slate,true);
            for(const [a,l] of [[-.02,.93],[2.18,.95],[4.35,.94]]){
                const at=t=>[sin(a+.17*sin(t*5))*t,.338*(1-t**2.4)+.012,cos(a+.17*sin(t*5))*t];
                b.tube([.05,.3,.56,.78,l].map(at),.022,4,fault,[.036,.026,.017]);
            }
        },0,.74,0);
        for(let i=0;i<44;i++){
            const a=r(0,TAU),R=r(1.07,1.24)+r()**3*.75,k=r(.35,1)**3*.085+.008;
            b.at(cos(a)*R,sin(a)*R*.52+r(-.05,.05),r(-.4,.4),()=>b.ball(0,0,0,k,k*r(.6,1),k*.8,slate,5),r(0,6),r(0,6));
        }
    },ry,0,-.06,s));
}

// The Mourning Line from Cairn, sunlit from behind the yard. Placement is
// [right, up, size, turn, roll] by bearing, so each room can frame its share.
const parts={
    // The flagship: a long hull broken at bow and stern, open flight deck.
    flagship(b,{hull,dark,scar}){
        b.box(0,0,0,5.6,.74,1.1,hull,.06);b.box(.1,.44,-.05,4.5,.2,.7,hull,.04);
        b.box(0,.02,.57,4.7,.24,.06,dark,0);
        for(let i=0;i<9;i++)b.box(i*.56-2.24,.04,.6,.09,.5,.12,i%4?hull:scar,.01);
        for(let i=0;i<5;i++)b.box(i*.85-1.6,-.42,.1,.5,.14,.8,i%2?dark:hull,.02);
        b.box(.9,.72,-.1,.8,.42,.5,hull,.04);b.box(1.0,1.0,-.1,.34,.3,.3,dark,.02);
        b.at(-4.15,-.12,.1,()=>{b.prism([[.62,.38],[.2,.36],[-.95,.02],[-.6,-.22],[.42,-.36],[.7,-.08]],.8,hull);},.12,0,.09);
        b.at(4.2,-.2,.05,()=>{
            b.box(0,0,0,1.15,.72,.9,hull,.05);
            for(const k of [-1,1])b.at(.6,k*.19,.12,()=>b.lathe(0,0,0,[[.16,0],[.21,.36],[.15,.36],[.08,.05]],8,dark),0,0,-PI/2);
            for(let i=0;i<4;i++)b.box(-.68,.27-i*.18,.1+(i%2)*.14,.4+.13*(i%3),.05,.07,scar,0);
        },.3,0,-.16);
    },
    // A battleship's drive section, tanks and torn citadel.
    drives(b,{hull,dark,scar}){
        b.box(0,0,0,1.9,1,1.1,hull,.08);b.box(.1,.72,-.1,1,.6,.7,hull,.06);b.box(.35,1.2,-.1,.44,.5,.4,dark,.04);
        for(const k of [-1,1])b.at(-1.02,k*.3,.2,()=>b.lathe(0,0,0,[[.24,0],[.34,.5],[.29,.6],[.12,.12]],10,dark),0,0,PI/2);
        for(const k of [-1,1])b.at(1.12,-.15,k*.32,()=>b.lathe(0,-.5,0,[[0,0],[.31,.08],[.36,.5],[.31,.92],[0,1]],9,scar));
        for(let i=0;i<6;i++)b.box(-.75+i*.3,0,.58,.07,1.12,.08,i%3?dark:scar,.01);
    },
    // Hull ribs still held by the keel.
    ribs(b,{hull,dark,scar}){
        b.box(0,-.5,0,2.1,.2,.4,hull,.03);
        for(let i=0;i<6;i++)b.at(-.9+i*.36,0,0,()=>{
            for(const k of [-1,1]){b.rod([0,-.45,0],[0,.02,k*.52],.05,i%2?scar:dark,5);if((i*3+k)%5)b.rod([0,.02,k*.52],[.05*k,.55,k*.36],.045,dark,5);}
        });
        b.at(-.3,.12,.5,()=>b.box(0,0,0,.95,.5,.07,hull,.02),0,.2,.14);
    },
    shard(b,{hull,scar}){
        b.prism([[-.5,-.12],[-.2,.24],[.3,.16],[.56,-.02],[.1,-.2]],.2,hull);
        b.rod([.4,.03,0],[.85,.16,.04],.035,scar,5);
    }
};
export function mourningLine(b,eye,list,distance=150,dust=70){
    const old=paint(0x788caa,K.metal,.16,0,0,1),paints={hull:old,dark:paint(0x4c5462,K.metal,.14,0,0,1),scar:paint(0x9a5e3b,K.metal,.14,0,0,1)};
    const r=random(956),span=[Infinity,-Infinity];
    b.ghost(()=>{
        for(const [kind,right,up,size,turn=0,roll=0] of list){
            span[0]=Math.min(span[0],right);span[1]=Math.max(span[1],right);
            const half={flagship:5,drives:1.5,ribs:1.1,shard:.7}[kind];
            b.at(...sighted(eye,right,up,distance),()=>parts[kind](b,paints),turn-right*DEG,0,roll,distance*size*DEG/(2*half));
        }
        // Loose plating between the hulls catches the sun as small chips.
        for(let i=0;i<dust;i++){
            const s=distance*DEG*(.05+.24*r()**4);
            b.at(...sighted(eye,r(span[0]-5,span[1]+7),r(-4,15),distance*r(.9,1.25)),()=>
                b.box(0,0,0,s*2,s*.5,s*1.1,i%3?old:paints.scar,0),r(0,6),r(0,6),r(0,6));
        }
    });
}

// Rookhaven's chamfered armour panel, recessed port and gold tally marks.
export function armour(b,x,y,z,w,h,{port=true,gold,dark}={}){
    const c=Math.min(w,h)*.17,cut=(W,H,k)=>[[-W+k,-H],[W-k,-H],[W,-H+k],[W,H-k],[W-k,H],[-W+k,H],[-W,H-k],[-W,-H+k]];
    b.prism(cut(w/2,h/2,c),.34,plate,x,y,z);
    if(port)b.prism(cut(w*.29,h*.31,c*.5),.1,dark,x,y,z+.18);
    if(gold)for(const k of [-1,1])b.box(x+k*w*.31,y,z+.2,w*.06,h*.46,.07,gold,.02);
}
