import {propPose} from './portPropPose.js';
// Shared sky, relativistic Acheron black-hole shader, Shattered Crown belt
// landmarks, Alliance banners, hull lighting, berth choreography, showroom
// cradles and bar cast helpers for the three Acheron ports.
import * as T from 'three';
import {dockShield} from './dockShield.js';
import {fitDockHull} from './dockHulls.js';
import {Build,Glows,K,A,paint,random,smooth} from './opusHelixKit.js';
import {P,lettering,span,tumbler} from './opusHelixProps.js';
import {barFigure} from './barCustomers.js';
import {PLANT,SIT,PERCH,LEAN} from './opusHelixPeople.js';

const {PI,sin,cos,abs,min,max,hypot}=Math;
export const TAU=PI*2,DEG=PI/180;

export const bearing=(right,up)=>new T.Vector3(
    sin(right*DEG)*cos(up*DEG),
    sin(up*DEG),
    -cos(right*DEG)*cos(up*DEG)
);
export const sighted=(eye,right,up,distance)=>
    bearing(right,up).multiplyScalar(distance).add(new T.Vector3(...eye)).toArray();

// Leave enough off-screen travel for the oblique window cameras, including
// the whole ship at either end of the run on an ultrawide display.
export function crossing(t,speed,start,reach){
    return (t*speed+reach+start)%(2*reach)-reach;
}

export function acheronSign(b,text,x,y,z,h,p,thick=h*.052){
    const left=x-span(text,h)/2;
    lettering(b,text,left,y,z,h,p,thick);
}

export function screenPanel(b,x,y,z,w,h,hex=0x52dcff,frame=P.hullDark,wear=0){
    b.box(x,y,z,w+.12,h+.12,.1,frame,.03);
    b.at(x,y,z+.055,()=>b.quad(
        [-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],
        paint(hex,K.screen,.42,2.3,0,wear)
    ));
}

export function flapBoard(b,x,y,z,w,h,frame=P.hullDark,trim=P.brass){
    b.box(x,y,z,w+.16,h+.16,.12,frame,.035);
    b.box(x,y+h/2+.05,z+.05,w+.16,.05,.07,trim,.012);
    b.box(x,y-h/2-.05,z+.05,w+.16,.05,.07,trim,.012);
    b.at(x,y,z+.066,()=>b.quad(
        [-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],
        paint(0xffad42,K.flap,.4,2.9)
    ));
}

// Alliance & station vertical banners:
//   'haven'      -> Freeport ringed-orb & descending beacon spire
//   'unity'      -> Alliance 4-pointed naval compass star
//   'cinderfall' -> Diagonal furnace-gold & oxide smelter shift chevron
export function acheronBanner(b,x,y,z,w,h,kind,field,accent,glow){
    b.at(x,y,z,()=>{
        b.box(0,h/2+.08,0,w+.22,.14,.24,P.iron,.03);
        // Slightly swallowtail or beveled banner drop
        const hw=w/2,hh=h/2;
        b.prism([
            [-hw,hh],[hw,hh],[hw,-hh+.14*w],[0,-hh],[-hw,-hh+.14*w]
        ],.08,field);
        for(const s of [-1,1]){
            b.box(s*(hw-.055*w),0,.048,w*.045,h*.92,.025,accent,0);
        }
        if(kind==='haven'){
            const r=w*.23,cy=h*.08;
            b.at(0,cy,.055,()=>b.lathe(0,0,0,[[r,0],[r,.026],[r*.78,.026],[r*.78,0]],24,accent),0,PI/2);
            b.at(0,cy,.062,()=>b.lathe(0,0,0,[[r*.46,0],[0,.025]],20,glow??accent),0,PI/2);
            b.prism([[-w*.045,cy-r*.6],[w*.045,cy-r*.6],[0,cy-r*2.45]],.032,accent,0,0,.055);
            b.rod([-w*.34,cy,.058],[w*.34,cy,.058],w*.022,accent,6);
        }else if(kind==='unity'){
            const cy=h*.06,long=w*.39,short=w*.13,waist=w*.068;
            b.prism([
                [0,cy+long],[waist,cy+waist],[long*.82,cy],[waist,cy-waist],
                [0,cy-long*1.12],[-waist,cy-waist],[-long*.82,cy],[-waist,cy+waist]
            ],.038,accent,0,0,.056);
            b.prism([
                [0,cy+short*1.4],[short,cy],[0,cy-short*1.4],[-short,cy]
            ],.046,glow??accent,0,0,.064);
        }else{
            for(let i=0;i<2;i++){
                const dy=-h*.08+i*w*.32;
                b.prism([
                    [-hw*.82,dy-w*.12],[hw*.82,dy+w*.22],
                    [hw*.82,dy+w*.38],[-hw*.82,dy+w*.04]
                ],.032,i===0?accent:(glow??accent),0,0,.055);
            }
        }
    });
}

// ---- Relativistic Acheron Black Hole + Outer-Rim Nebula Sky Shader ---------
const ACHERON_SKY_FRAG=`
uniform sampler2D tGrit;
uniform vec2 uRes;
uniform float uLite,uGain,uTime;
uniform vec3 uCloudX[2],uCloudY[2],uCloudZ[2];
uniform vec4 uCloud[2];
uniform vec3 uBHX,uBHY,uBHZ;
uniform float uBHRad,uBHInc,uBHDoppler;
varying vec3 vP;

float sq(float x){return x*x;}
float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}

vec3 outerRimSky(vec3 d){
    vec3 a=abs(d);
    vec2 q=a.z>a.x&&a.z>a.y?d.xy/a.z:a.x>a.y?d.zy/a.x+7.3:d.xz/a.y+3.1;
    // Sparse Acheron Reach outer-rim void: deep indigo-obsidian with subtle galactic veil.
    vec3 c=mix(vec3(.0024,.0042,.015),vec3(.0046,.0092,.031),smoothstep(-.35,.5,d.y));
    float dust=texture(tGrit,q*.12+.19).a*texture(tGrit,q*.29+.07).r;
    float gal=exp(-sq(d.y*1.9+d.x*.48-.16)*3.4);
    c+=vec3(.011,.015,.038)*smoothstep(.16,.54,dust)*(.22+.78*gal);
    float veil=0.;
    for(int i=0;i<2;i++){
        vec2 p=vec2(dot(d,uCloudX[i]),dot(d,uCloudY[i]));
        float r=dot(p,p);
        if(r>1.||dot(d,uCloudZ[i])<0.)continue;
        vec2 g=p*.18+float(i)*.39;
        float w=texture(tGrit,g*.82).a;
        float n=texture(tGrit,g+w*.21).a*.5+texture(tGrit,g*2.3-w*.15).r*.3+texture(tGrit,g*5.1+w*.19).r*.2;
        float body=smoothstep(.46,.65,n+.25*(1.-r)-.13);
        float fold=1.-smoothstep(.0,.055,abs(n-.5));
        float k=(1.-r)*(1.-r)*uCloud[i].a*body*(.32+.68*n+.5*fold);
        c+=uCloud[i].rgb*k;
        veil=max(veil,k);
    }
    for(int i=0;i<2;i++){
        float s=i==0?84.:172.;
        vec2 g=q*s,f=floor(g);
        float h=hash(f+float(i)*19.);
        if(h>.885){
            vec2 o=vec2(hash(f+3.1),hash(f+7.7))*.6+.2;
            float b=pow(hash(f+11.),5.);
            vec3 tintCol=mix(vec3(.58,.76,1.),vec3(1.,.76,.52),hash(f+5.));
            c+=smoothstep(.15+.1*b,0.,length(fract(g)-o))*(b*3.8+.09)*(1.-.72*min(1.,veil*2.))*tintCol;
        }
    }
    return c;
}

vec4 accretionPlasma(float r,float az,float vel){
    float spin=az-uTime*.14/(r*sqrt(max(r,1.)));
    vec2 uv=vec2(spin*.15915494,(r-1.)/3.45);
    float n1=texture(tGrit,uv*vec2(2.,3.2)).r;
    float n2=texture(tGrit,uv*vec2(5.,9.5)+vec2(.17,.43)).g;
    float knot=pow(texture(tGrit,uv*vec2(3.,4.4)+.31).a,3.);
    float gap1=exp(-sq((r-2.16)/.085))*.78;
    float gap2=exp(-sq((r-2.94)/.13))*.68;
    float lanes=clamp(1.-gap1-gap2,0.08,1.);
    float thread=.26+.54*n1+.46*n2*n2+1.1*knot;
    float beam=clamp(vel,-1.,1.);
    float tr=r-beam*.28-knot*.22;
    vec3 ember=vec3(.28,.014,.003);
    vec3 copper=vec3(.96,.21,.018);
    vec3 gold=vec3(1.18,.62,.07);
    vec3 hot=vec3(3.9,3.15,1.55);
    vec3 col=mix(ember,copper,1.-smoothstep(2.3,3.7,tr));
    col=mix(col,gold,1.-smoothstep(1.62,2.45,tr));
    col=mix(col,hot,1.-smoothstep(1.06,1.44,tr));
    float body=smoothstep(1.02,1.11,r)*(1.-smoothstep(2.65,4.32,r));
    float alpha=clamp(body*lanes*mix(.34,.96,1.-smoothstep(1.75,3.5,r)),0.,1.);
    return vec4(col*thread*(.92+.58*beam),alpha);
}

void main(){
    vec3 d=normalize(vP-cameraPosition);
    float facing=dot(d,uBHZ);
    vec2 p=vec2(dot(d,uBHX),dot(d,uBHY))/uBHRad;
    float b=length(p);
    float aa=clamp(fwidth(b),.006,.075);

    // Gravitational deflection & Einstein-ring magnification outside the shadow cone.
    vec3 skyRay=d;
    float mag=1.;
    float shadow=0.;
    if(facing>0.){
        shadow=1.-smoothstep(1.-aa,1.+aa,b);
        float lens=1.-smoothstep(2.2,5.6,b);
        if(lens>.001&&b>.7){
            vec3 radial=(uBHX*p.x+uBHY*p.y)/max(b,.001);
            float bend=uBHRad*lens*(1.35/max(b,.85)+1.15/max(.75,b*b*b));
            skyRay=normalize(d-radial*bend);
            mag=1.+1.9*exp(-1.9*abs(b-1.38))*lens;
        }
    }
    vec3 c=outerRimSky(skyRay)*mag*(1.-shadow);

    if(facing>0.&&b<4.6){
        // Returning lensed upper & lower arches + razor-sharp photon ring around shadow.
        if(b>.84&&b<2.25){
            float elev=abs(p.y);
            float upper=step(0.,p.y*uBHInc);
            float center=1.035+elev*mix(.27,.58,upper);
            float width=.024+elev*mix(.048,.098,upper);
            float off=(b-center)/width;
            float alt=smoothstep(.02,.42,elev);
            float arch=exp(-off*off)*alt;
            float vel=clamp(-p.x/max(b,.15)*uBHDoppler,-1.,1.);
            vec4 farGas=accretionPlasma(1.26+.34*clamp(off,-.5,2.),atan(p.y,p.x+.0001),vel);
            float rw=max(.016,aa*.72);
            float ring=exp(-sq((b-1.012)/rw));
            float rim=exp(-sq((b-1.055)/(.036+.022*elev)));
            float sideBoost=.86+.48*vel;
            vec3 lensed=farGas.rgb*arch*mix(.68,1.,upper)
                +sideBoost*(vec3(3.8,2.75,1.25)*ring+vec3(.88,.34,.045)*rim)*(1.-.35*shadow);
            c=c*(1.-clamp(arch*.85+ring*.55,0.,1.)*(1.-shadow))+lensed*(1.-shadow*.92);
        }
        // Tilted accretion disk plane: near half crosses in front of the black shadow,
        // far half sits behind the shadow cone.
        float inc=abs(uBHInc)<.045?(.045*(uBHInc<0.?-1.:1.)):uBHInc;
        vec2 dp=vec2(p.x,p.y/inc);
        float rDisk=length(dp);
        if(rDisk>1.04&&rDisk<4.38){
            float nearHalf=step(0.,-p.y*inc);
            float vis=mix(1.-shadow,1.,nearHalf);
            if(vis>.002){
                float vel=clamp(-dp.x/max(rDisk,.1)*uBHDoppler,-1.,1.);
                vec4 gas=accretionPlasma(rDisk,atan(dp.y,dp.x+.0001),vel);
                // Grazing thickening when viewed nearly edge-on (Cinderfall).
                float graze=mix(1.32,1.,smoothstep(.08,.32,abs(inc)));
                float op=clamp(gas.a*graze,0.,1.)*vis;
                c=mix(c,gas.rgb,op);
            }
        }
    }

    if(uLite>.5){
        gl_FragColor=vec4(sqrt(min(c,vec3(4.))*.25),1.);
        return;
    }
    vec2 e=gl_FragCoord.xy/uRes-.5;
    gl_FragColor=vec4(max(c*uGain*(1.-dot(e,e)*.95)*1.42,vec3(0.)),1.);
}`;

const VIOLET=[.17,.085,.34],AMBER=[.38,.17,.052];
export function acheronSky(look,scene,{
    hole=[12,15],
    radiusDeg=1.35,
    inclination=.24,
    rollDeg=-16,
    doppler=1,
    clouds=[[-18,9,26,13,18,VIOLET,.78],[22,12,22,10,-20,AMBER,.66]],
    walls=[[0,0,-420,1600,0]],
}={}){
    const u=look.uniforms;
    const basis=([right,up],width,height,roll=0)=>{
        const z=bearing(right,up);
        const x=new T.Vector3(cos(right*DEG),0,sin(right*DEG));
        const y=new T.Vector3().crossVectors(x,z);
        x.applyAxisAngle(z,-roll*DEG).divideScalar(sin(width*DEG));
        y.applyAxisAngle(z,-roll*DEG).divideScalar(sin(height*DEG));
        return [x,y,z];
    };
    const bhZ=bearing(hole[0],hole[1]);
    const bhX=new T.Vector3(cos(hole[0]*DEG),0,sin(hole[0]*DEG)).applyAxisAngle(bhZ,-rollDeg*DEG).normalize();
    const bhY=new T.Vector3().crossVectors(bhZ,bhX).normalize();
    u.uSun.value.copy(bhZ);

    const uniforms={
        tGrit:u.tGrit,uRes:u.uRes,uLite:u.uLite,uGain:u.uGain,uTime:u.uTime,
        uCloudX:{value:[]},uCloudY:{value:[]},uCloudZ:{value:[]},uCloud:{value:[]},
        uBHX:{value:bhX},uBHY:{value:bhY},uBHZ:{value:bhZ},
        uBHRad:{value:sin(radiusDeg*DEG)},
        uBHInc:{value:inclination},
        uBHDoppler:{value:doppler},
    };
    for(let i=0;i<2;i++){
        const [right,up,w,h,roll,col,pwr]=clouds[i]??[0,0,1,1,0,VIOLET,0];
        const [x,y,z]=basis([right,up],w,h,roll);
        uniforms.uCloudX.value.push(x);
        uniforms.uCloudY.value.push(y);
        uniforms.uCloudZ.value.push(z);
        uniforms.uCloud.value.push(new T.Vector4(...col,pwr));
    }
    const material=new T.ShaderMaterial({
        uniforms,
        vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader:ACHERON_SKY_FRAG,
    });
    look.materials.push(material);
    const sb=new Build(5);
    for(const [x,y,z,w,ry] of walls){
        sb.at(x,y,z,()=>sb.quad([-w/2,-420,0],[w/2,-420,0],[w/2,420,0],[-w/2,420,0],paint(0)),ry);
    }
    const mesh=sb.mesh(material,scene);
    mesh.name='acheron-sky';
    mesh.frustumCulled=false;
    return mesh;
}

// ---- PBR Hull Lights & Acheron Accretion Reflection Environment ------------
export function addAcheronHullLights(scene,look,{
    keyColor=0xffd29a,keyPower=3.55,keyPos=[10,16,-14],
    fillColor=0x66b8e8,fillPower=2.45,fillPos=[-12,8,10],
    hemiSky=0x9fc4eb,hemiGround=0x3a2b24,hemiPower=1.55,
    warmHorizon=[168,104,54],coolSky=[36,64,104],
}={}){
    const key=new T.DirectionalLight(keyColor,keyPower);
    key.position.set(...keyPos);
    const fill=new T.DirectionalLight(fillColor,fillPower);
    fill.position.set(...fillPos);
    const hemi=new T.HemisphereLight(hemiSky,hemiGround,hemiPower);
    scene.add(key,fill,hemi);

    // The disk reflected by the hardware is the same outside every
    // window. Three can reuse the filtered environment throughout a visit.
    scene.environment=look.texture('acheron',()=>{
        const W=64,H=32,px=new Uint8Array(W*H*4);
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            const e=y/H,o=(x+y*W)*4;
            const band=Math.exp(-Math.pow((e-.52)*6.2,2));
            const diskSpot=Math.exp(-(Math.pow((x/W-.56)*5.4,2)+Math.pow((e-.62)*6.5,2)));
            const top=smooth(.36,.72,e);
            px[o]=min(255,Math.round(24*(1-top)+coolSky[0]*top+warmHorizon[0]*band*.62+diskSpot*165));
            px[o+1]=min(255,Math.round(22*(1-top)+coolSky[1]*top+warmHorizon[1]*band*.58+diskSpot*116));
            px[o+2]=min(255,Math.round(30*(1-top)+coolSky[2]*top+warmHorizon[2]*band*.52+diskSpot*62));
            px[o+3]=255;
        }
        const env=new T.DataTexture(px,W,H);
        env.mapping=T.EquirectangularReflectionMapping;
        env.colorSpace=T.SRGBColorSpace;
        env.magFilter=T.LinearFilter;
        env.needsUpdate=true;
        return env;
    });
    scene.environmentIntensity=1.05;
    return ()=>{scene.environment=null;};
}

// ---- Shattered Crown Mineral Belt & Old Machinery Fragments ----------------
export function crownfallBelt(b,eye,clusters,{distance=165,dust=42,seed=611}={}){
    const slate=paint(0x4f5a6b,K.rock,.12,0,0,1);
    const copperVein=paint(0xd87634,K.metal,.32,.18,0,1);
    const relic=paint(0x637385,K.metal,.24,0,0,1);
    const r=random(seed);
    let minR=Infinity,maxR=-Infinity;
    b.ghost(()=>{
        for(const [right,up,size,kind='rock',turn=0,roll=0] of clusters){
            minR=min(minR,right);maxR=max(maxR,right);
            const s=distance*size*DEG*.5;
            b.at(...sighted(eye,right,up,distance),()=>{
                if(kind==='truss'){
                    b.box(0,0,0,2.8,.28,.34,relic,.03);
                    for(let i=-2;i<=2;i++){
                        b.rod([i*.54,-.12,0],[i*.54+.24,.55,.28],.065,i%2?copperVein:relic,5);
                    }
                }else{
                    b.prism([
                        [-.95,-.38],[-.42,-.82],[.36,-.72],[.98,-.14],
                        [.68,.64],[-.18,.88],[-.86,.44]
                    ],.92,slate,0,0,0,slate);
                    b.tube([
                        [-.64,-.18,.48],[-.12,.14,.49],[.44,.28,.47],[.76,.02,.46]
                    ],.065,5,copperVein);
                }
            },turn-right*DEG,0,roll,s);
        }
        if(minR<maxR){
            for(let i=0;i<dust;i++){
                const s=distance*DEG*(.06+.24*Math.pow(r(),3.4));
                b.at(...sighted(eye,r(minR-6,maxR+6),r(-3,16),distance*r(.88,1.26)),()=>{
                    b.box(0,0,0,s*1.8,s*1.1,s*1.3,i%4===0?copperVein:slate,s*.18);
                },r(0,6),r(0,6),r(0,6));
            }
        }
    });
}

// ---- Docked Player Ship Berth & Departure Flight Choreography --------------
export function createAcheronBerth(scene,look,ship,{
    pad=[0,0],
    parkYaw=2.26,
    restY=.40,
    liftTo=4.35,
    travelZ=66,
    shield={x:0,z:-17.5,w:18,h:13,cut:1.2,sill:0},
}={}){
    const berth=new T.Group();
    berth.position.set(pad[0],restY,pad[1]);
    berth.rotation.y=parkYaw;
    scene.add(berth);

    const updateShield=shield?dockShield(scene,shield):null;
    let tall=3.0,long=9.0,mountY=1.5;
    if(ship){
        const fit=fitDockHull(ship);
        berth.add(fit.mount);
        tall=fit.tall;
        long=fit.long;
        mountY=fit.mount.position.y;
    }

    const burn=new Glows();
    burn.add(0,0,long*.5,2.5,0x52adff,1.55,A.flame);
    const jet=burn.mesh(look,scene);
    jet.visible=false;
    const tail=new T.Vector3();

    let aloft=0,inbound=false;
    function flight(f,landing){
        if(f<=0)inbound=false;
        if(f>=.999)inbound=true;
        if(landing!==undefined)inbound=landing;
        aloft=f;
        const up=smooth(0,.29,f),yaw=smooth(.115,.385,f),go=smooth(.385,1,f);
        // The camera cuts to flight while the hull is still in the open throat.
        berth.position.set(pad[0],restY+up*(liftTo-mountY*.42),pad[1]-go*travelZ);
        updateShield?.(berth.position,tall,long,inbound);
        const targetYaw=inbound?(parkYaw<0?-PI:PI):0;
        berth.rotation.set(0,parkYaw+(targetYaw-parkYaw)*yaw,(inbound?-.09:.09)*sin(PI*yaw),'YXZ');
        const lit=f>.1;
        jet.visible=lit;
        if(lit){
            berth.updateMatrix();
            tail.set(0,mountY,long*.5).applyMatrix4(berth.matrix);
            const pos=jet.geometry.attributes.iA;
            pos.setXYZW(0,tail.x,tail.y,tail.z,2.5*smooth(.1,.22,f));
            pos.needsUpdate=true;
        }
    }
    flight(0,false);
    return {
        berth,tall,long,
        get aloft(){return aloft;},
        idle(t){
            if(aloft>0)return;
            berth.position.set(pad[0],restY+.028*sin(t*.82),pad[1]);
            berth.rotation.set(0,parkYaw,.004*sin(t*.56),'YXZ');
        },
        flight,
    };
}

// Lowest part of the fitted hull over the rectangular jack plate.
const DEALER_STROKE={speedster:.1905,astra:.1785};
export function buildDealerCradle(b,{
    x=7.95,z=-1.75,yaw=2.15,dealer='speedster',
    basePaint=P.iron,trimPaint=P.amberPaint,glowPaint=P.ice,
    railZ=2.05,
    guardRailFn=null,
}={}){
    const liftScale=.78;
    const stroke=DEALER_STROKE[dealer]??0;
    const deckTop=2.56; // unscaled local Y of the base cradle top
    b.at(x,0,z,()=>{
        // Stepped circular turntable base
        b.lathe(0,0,0,[
            [0,0],[2.58,0],[2.58,.18],[2.32,.36],[2.24,.54],[1.92,.62],[0,.62]
        ],32,basePaint);
        b.lathe(0,.40,0,[[2.33,0],[2.33,.08]],32,glowPaint);
        for(let i=0;i<16;i++)b.at(0,0,0,()=>{
            b.box(0,.28,2.42,.34,.32,.28,P.hullLight,.04);
            b.box(0,.46,2.45,.18,.04,.14,trimPaint);
        },TAU*i/16);
        // Outboard twin hydraulic scissor beams (kept at +/-1.18m, well below outboard pods)
        for(const k of [-1,1]){
            b.box(k*1.18,1.16,0,.76,1.12,2.52,P.hull,.08);
            b.box(k*1.18,1.18,1.27,.52,.84,.1,trimPaint,.03);
            b.box(k*1.18,1.92,0,.58,.42,2.24,P.steel,.04);
            b.box(k*1.18,2.16,0,.94,.22,4.28,basePaint,.05);
            for(const s of [-1,1])b.box(k*1.18,2.16,s*2.15,.76,.08,.06,glowPaint);
        }
        // Crossbeam & central hydraulic keel ram (narrow 1.02m pad seats flush on centreline keel)
        b.box(0,2.28,0,3.8,.18,1.18,P.hullLight,.04);
        b.cyl(0,2.37,0,.46,.19+stroke/liftScale,P.steel,16);
        b.box(0,deckTop+stroke/liftScale-.07,0,1.02,.14,1.16,basePaint,.03);
        b.box(0,deckTop+stroke/liftScale-.05,.59,.96,.045,.04,trimPaint);
    },yaw-PI,0,0,[1,liftScale,1]);

    if(guardRailFn)guardRailFn(b,x-.35,railZ,5.35,trimPaint);

    const display=new T.Object3D();
    display.position.set(x,deckTop*liftScale,z);
    display.rotation.y=yaw;
    return display;
}

// ---- Expressive Bar Cast Builder (Staff + Regulars + All Dynamic Contacts) -
function beat(t,a,b,c,d){return smooth(a,b,t)*(1-smooth(c,d,t));}

export function* buildBarCast({
    scene,look,people=[],seats={},anchors,
    staff,contactSlots,guestSlots,extraSlots,
}){
    const cast=[];
    const put=(person,slot,pose)=>{
        const f=barFigure(look,person,pose);
        f.root.position.set(slot.x,slot.y??0,slot.z);
        f.root.rotation.y=slot.yaw;
        scene.add(f.root);
        cast.push(f);
        return f;
    };

    // 1. Always-present house barkeep / mess cook / quartermaster behind the counter
    if(staff){
        let vessel,clothProp;
        const keeper=put(staff.rig??'docker',staff,{
            legs:PLANT,
            spine:{slouch:.08,twist:-.06,tilt:.03},
            hands:[.76,.98],
            dress:staff.dress,
            attention(g,t,p){
                const lookUp=beat(t,3.0,3.8,6.0,6.8);
                g.pitch=.22-.20*lookUp;
                g.yaw=g.yaw*.35-.10+.46*lookUp;
                g.smile=.68*lookUp;
                g.rub=(1-lookUp)*smooth(-.65,.3,sin(p*.9)+.2*sin(p*1.7));
            },
            move(g,t,p){
                const s=p*4.0,a=sin(s)*g.rub,c=cos(s)*g.rub;
                const y=1.18+sin(p*.8)*.008;
                vessel.position.set(.06,y,.30);
                vessel.rotation.set(-.26+sin(p*.5)*.08,0,-.28);
                g.left.reach(.12,y-.03,.26,[-.72,.34,.46],[-.55,-.1,.6]);
                const rx=-.07+.024*a,ry=y+.07+c*.014;
                g.right.reach(rx,ry,.26,[.68,.06,.6],[.6,-.35,-.1]);
                clothProp.position.set(rx+.075,ry,.29);
                clothProp.rotation.set(.14+c*.1,a*.2,-.32);
            },
        });
        vessel=keeper.hold(q=>{
            q.lathe(0,-.055,0,[[0,0],[.036,0],[.040,.014],[.044,.115],[.039,.115],[.035,.02]],14,
                staff.mugPaint??paint(0xb8d4de,K.glass,.96,.55));
        },look.surface);
        clothProp=keeper.hold(q=>{
            q.sheet(10,6,(u,v)=>[(u-.5)*.085,.032-v*.12,sin(u*9+v*3)*.007+.045*smooth(.1,.5,v)],
                staff.towelPaint??paint(0xcbb48c,K.cloth,.1),true,1);
        },look.surface);
        yield;
    }

    // 2. Speaking contacts from `people` (guaranteed distinct anchor + rig)
    let extraIdx=0;
    for(const id of people){
        const slot=contactSlots[id]??extraSlots[extraIdx++%extraSlots.length];
        const rig=['mara-vek','rin-vek','crew','stock-traffic','lane-patron','docker','drifter'].includes(id)
            ?id:(slot.rig??'crew');
        const poseKind=slot.pose??(id==='crew'?'pad':id==='rin-vek'?'sip':'drink');
        let prop;
        const f=put(rig,slot,{
            contact:id,legs:slot.legs??STAND_OR_LEAN(slot),
            phase:1.4+cast.length*2.37,
            spine:slot.spine??{slouch:.13,twist:.06,tilt:-.03},
            gaze:{yaw:slot.gazeYaw??0,pitch:poseKind==='pad'?.32:.08,meet:slot.meet??.15},
            hands:poseKind==='pad'?[.38,.78]:[.92,.44],
            dress:rig===id&&(id==='mara-vek'||id==='rin-vek')?undefined:slot.dress,
            attention(g,t,p){
                const look=beat(t,2.6,3.4,5.8,6.6);
                g.act=look;
                g.pitch+=(poseKind==='pad'?-.18:.12)*look+.05*sin(p*.65);
                g.yaw+=(slot.turnDir??.34)*look;
                g.smile=.55*look;
            },
            move(g,t,p,k){
                if(poseKind==='pad'){
                    const tap=beat(t,.8,1.0,1.2,1.5)+beat(t,4.6,4.8,5.0,5.3);
                    const y=1.14+.04*g.act+.025*k;
                    prop.position.set(.025,y,.33);
                    prop.rotation.set(-.96+.2*g.act,.1,.04);
                    g.left.reach(.14,y-.045,.28,[-.45,.32,.78],[-.6,.58,.1]);
                    g.right.reach(-.15+.055*tap,y+.09-.025*tap,.22,[.62,-.3,.75],[.25,-1,.18]);
                }else if(slot.legs===SIT){
                    const s=sin(p*.85)*.012;
                    if(prop){prop.position.set(-.11,1.218+s,.38);prop.rotation.set(0,0,0);}
                    g.restHand(g.right,-.14,1.235+s,.41,[.38,-.1,.88],[0,-1,.1]);
                    g.restHand(g.left,.17,1.22,.43,[-.34,-.08,.92],[0,-1,.1]);
                }else{
                    const lift=max(0,sin(p*.36+1.5))**6*(1-k);
                    const y=1.10+lift*.12;
                    prop.position.set(-.03,y,.32-lift*.04);
                    prop.rotation.x=-lift*.42;
                    g.right.reach(-.10,y-.01,.28-lift*.03,[.58,.08,.62],[.76,0,-.2]);
                    g.left.reach(.18,.99,.24,[-.52,-.28,.74],[-.3,-.88,.16]);
                }
            },
            ...propPose(look,poseKind==='pad'?'read':slot.legs===SIT?null:'sip')
        });
        if(poseKind==='pad'){
            prop=f.hold(q=>{
                q.box(0,0,0,.25,.175,.016,P.iron,.007);
                q.box(0,0,.01,.22,.145,.004,P.black);
                for(let i=0;i<4;i++)q.box(-.018,.042-i*.027,.014,.14-i*.014,.008,.002,i===0?P.lamp:P.teal);
            },look.surface);
        }else{
            prop=f.hold(q=>tumbler(q,0,-.045,0,1.04,slot.drinkHex??0xc66e1e),look.surface);
        }
        f.contact=id;
        anchors[id]=f.mark;
        yield;
    }

    // 3. Visiting regulars from `barRoster` (`seats`) — each sets userData.customerId & guest.anchor
    const guests=Object.values(seats??{});
    for(let i=0;i<guests.length;i++){
        const guest=guests[i];
        const slot=guestSlots[i%guestSlots.length];
        const seated=slot.legs===SIT;
        let mug;
        const f=put(guest,slot,{
            legs:slot.legs??PERCH,
            phase:2.1+i*2.9,
            spine:{slouch:seated?.19:.16,twist:i%2?-.08:.08,tilt:.04},
            gaze:{yaw:slot.gazeYaw??0,pitch:.10,meet:0},
            hands:[.48,.62],
            attention(g,t){
                const chat=beat(t,1.8+i,2.6+i,4.8+i,5.6+i);
                g.yaw+=(i%2?-.26:.26)*chat;
                g.pitch+=.12-.15*chat;
                g.smile=.65*chat;
            },
            move(g,t,p){
                if(seated){
                    const nod=sin(p*.82)*.018;
                    g.restHand(g.right,-.15,1.23+nod,.42,[.38,-.09,.89],[0,-1,.1]);
                    g.restHand(g.left,.17,1.222,.43,[-.34,-.08,.92],[0,-1,.1]);
                }else{
                    const y=1.11+.014*sin(p*.75);
                    if(mug)mug.position.set(-.04,y,.33);
                    g.right.reach(-.11,y-.015,.28,[.56,.08,.64],[.75,0,-.2]);
                    g.left.reach(.17,1.02,.34,[-.36,-.22,.88],[-.2,-1,.2]);
                }
            },
            ...propPose(look,!seated&&!guest.masked?'sip':null)
        });
        if(!seated&&!guest.masked){
            mug=f.hold(q=>tumbler(q,0,-.045,0,1.02,0xb86420),look.surface);
        }
        yield;
    }
    return cast;
}

function STAND_OR_LEAN(slot){return slot.legs??LEAN;}
