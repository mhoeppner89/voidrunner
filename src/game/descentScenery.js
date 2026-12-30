// Sky, weather and ground around a landing or a launch. One quad behind the
// hull traces the planet through the film's real camera, so the limb, the
// terrain and the port share a perspective with the ship at every height.
// A second quad lays the near side of the cloud deck over the hull.
import * as THREE from 'three';
import {paintBands} from './flightArt.js';
import {transitNoise} from './transitSky.js';
import {TILE,bakeLand,landHeight} from './descentTerrain.js';
import {PORT_SHADOW} from './descentMaterials.js';
import {landOf} from './descentWorlds.js';

// The film planet has a radius of about four thousand units.
export const CURVE=1/4000;
const vertex=`uniform vec3 uRight,uUp,uAhead;varying vec3 vRay;
void main(){vRay=uAhead+position.x*uRight+position.y*uUp;gl_Position=vec4(position.xy,1.,1.);}`;

// Aerial perspective shared by the ground, the port and its lamps.
export const AIR_GLSL=`
// The shared resolve inks every step in depth. Past sixty units the film packs
// distance together, so a ridge keeps its line and a far plain has none.
float filmDepth(float z){return z<60.?z:60.*(1.+.13*log(z/60.));}
uniform vec3 uSun,uSunColour,uRayleigh,uDust,uAir;
#define uSkyGlow vec3(.62,.70,.86)
#define CURVE ${CURVE.toFixed(8)}
#define AIR_GAIN .30
// Dusk arrives at half its true rate, or a small world shows mostly night.
#define TERMINATOR (CURVE*.5)
// uAir: scale height, thickness of the extinction, forward dust glow.
float altitude(float y,float rise,float t){return y+rise*t+.5*CURVE*(1.-rise*rise)*t*t;}
vec3 airlight(float y,vec3 d,float near,float far,float jitter,out vec3 through){
    vec3 total=vec3(0.),extinction=uRayleigh+uDust*.55+uAir.y;
    float mu=dot(d,uSun),depth=0.,dt=(far-near)/float(AIR_STEPS);
    float forward=pow(max(0.,mu),6.)*.9+pow(max(0.,mu),40.)*1.6;
    vec3 scatter=uRayleigh*(.62+.46*mu*mu)+uDust*(.42+uAir.z*forward);
    float lean=TERMINATOR*dot(uSun.xz,d.xz);
    for(int i=0;i<AIR_STEPS;i++){
        float t=near+(float(i)+jitter)*dt,h=max(0.,altitude(y,d.y,t)),rho=exp(-h/uAir.x);
        // Local height of the star, and how much air its light has crossed.
        float star=uSun.y+lean*t,day=smoothstep(-.05,.09,star+sqrt(2.*CURVE*h));
        vec3 sun=exp(-extinction*rho*uAir.x/(max(star,0.)*2.+.22));
        // The first few hundred metres stay clear enough to read a port.
        float mass=rho*dt*mix(.22,1.,smoothstep(15.,260.,t));
        vec3 left=exp(-extinction*(depth+.5*mass));
        total+=left*mass*day*(scatter*sun*uSunColour+uRayleigh*uSkyGlow+uDust*.045*uSunColour)*AIR_GAIN;
        depth+=mass;
    }
    through=exp(-extinction*depth);
    return total;
}
// Where a ray crosses a level above the datum. x is the way down, y the way up.
vec2 crossing(float y,float rise,float level){
    float c=.5*CURVE*(1.-rise*rise),gap=y-level,q=rise*rise-4.*c*gap;
    if(q<0.)return vec2(-1.);
    q=sqrt(q);
    return vec2(rise<0.&&gap>0.?2.*gap/(q-rise):-1.,gap<0.?-2.*gap/(rise+q):(q-rise)/(2.*c));
}
`;
export const NOISE_GLSL=`
uniform sampler2D uNoise;
float grain(vec2 p,float lod){return textureLod(uNoise,p,lod).r;}
`;
// Coverage at one point in the deck, and how much brighter its sunward side is.
export const CLOUD_GLSL=`
uniform vec4 uDeck,uGrain;uniform vec3 uCloud,uShade;uniform float uClock,uPixel;
// uDeck: middle, half height, coverage, opacity. uGrain: size, stretch, wind.
float deckMap(vec2 p,float lod){
    vec2 q=vec2(p.x*.83+p.y*.56,(p.y*.83-p.x*.56)*uGrain.y)*uGrain.x+uGrain.zw*uClock;
    float n=grain(q,lod),m=grain(q*3.7+n*.45,lod+1.9),wide=grain(q.yx*vec2(.137,.211)+.37,0.);
    return n*.58+m*.32+wide*.30-.10;
}
// Flat bases, domed tops. Sides lean and billow with height.
float deckAt(vec2 p,float y,float lod){
    float v=(y-uDeck.x)/uDeck.y;
    if(abs(v)>=1.)return 0.;
    float swell=grain(vec2(p.x*.031+y*.045,p.y*.031-y*.038),lod+2.5)-.5;
    float n=deckMap(p+vec2(.42,-.31)*uDeck.y*v,lod)-uDeck.z-.040-.105*max(0.,v)*max(0.,v)-.05*v+swell*.13;
    return clamp(n*7.,0.,1.)*smoothstep(-1.,-.72,v);
}
vec4 deck(vec3 ro,vec3 d,float a,float b,float jitter,out float middle){
    vec3 colour=vec3(0.);float clear=1.,seen=0.;middle=0.;
    float dt,forward=pow(max(0.,dot(d,uSun)),5.);
    vec2 sunward=normalize(uSun.xz)*uDeck.y;
    // The deck thins into the haze before it is seen edge on.
    float brink=sqrt(2.*(abs(ro.y-uDeck.x)+uDeck.y)/CURVE),span=b-a;
    for(int i=0;i<DECK_STEPS;i++){
        float u=(float(i)+.2+.6*jitter)/float(DECK_STEPS),t=a+span*u*(.45+.55*u),y=altitude(ro.y,d.y,t),v=(y-uDeck.x)/uDeck.y;
        vec2 p=ro.xz+d.xz*t;
        // Read the noise no finer than one stride, or neighbouring rays land in
        // unrelated clouds. The longest strides near the limb use their average.
        dt=span*(.45+1.1*u)/float(DECK_STEPS);float stride=dt*uGrain.x*256.,coarse=smoothstep(12.,46.,stride);
        float lod=max(clamp(log2(t*uPixel*uGrain.x*420.+.001),0.,2.6),clamp(log2(stride*.45+.001),0.,3.));
        float density=(1.-smoothstep(.62,1.08,t/brink))*mix(deckAt(p,y,lod),(.60-uDeck.z*.80)*max(0.,1.-v*v),coarse);
        if(density<=.004)continue;
        float toward=deckAt(p+sunward*.9,y+uDeck.y*.10,lod)*.5+deckAt(p+sunward*3.2,y+uDeck.y*.40,lod+.5)*.5,high=v*.5+.5;
        float lit=clamp(.05+high*.42+.95*(1.-toward)-.30*density,0.,1.1);
        float star=smoothstep(-.02,.10,uSun.y+TERMINATOR*dot(uSun.xz,d.xz)*t+.09);
        vec3 light=(mix(uShade,uCloud,smoothstep(.12,1.,lit))+uCloud*forward*(1.-density)*.7)*star;
        // Thin the nearest wisps, so a pass through the deck keeps its shapes.
        float solid=1.-exp(-density*uDeck.w*dt/uDeck.y*3.4*mix(.22,1.,smoothstep(4.,46.,t)));
        colour+=clear*solid*light;middle+=clear*solid*t;seen+=clear*solid;clear*=1.-solid;
        if(clear<.02)break;
    }
    middle=seen>0.?middle/seen:b;
    return vec4(colour,1.-clear);
}
`;
const groundFragment=`
precision highp float;
${paintBands}
varying vec3 vRay;
uniform vec3 uShip,uForward,uGroundSun,uGroundSky,uLow,uMid,uHigh,uMark,uSeaColour,uShoal,uLampColour;
uniform vec4 uLandShape,uOrb,uWash;uniform vec3 uOrbLit,uOrbShade,uRingNormal,uRingColour;
uniform sampler2D uLand,uSurface;uniform mat4 projectionMatrix;
uniform vec2 uChart,uRingSpan,uPortAxis;uniform float uClockwise,uHasSurface,uCity,uHalo,uStars,uOrbKind,uInk;
${NOISE_GLSL}${AIR_GLSL}${PORT_SHADOW}
#ifdef DECK
${CLOUD_GLSL}
#else
uniform float uPixel;
#endif
#define RELIEF uLandShape.x
#define SEA uLandShape.y
vec4 landAt(vec2 p,float t){return textureLod(uLand,p/${TILE.toFixed(1)}+.5,log2(max(1.,t*uPixel*uLandShape.z)));}
float hash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}

// How much of a pixel a ring or a neighbouring world covers.
float hung=0.;
vec3 space(vec3 d){
    float turn=atan(d.x,-d.z);vec2 q=vec2(turn*.92,d.y);
    float dust=grain(vec2(turn*.31831,q.y*.6)+.13,0.),mist=grain(vec2(turn*.79577,q.y*.93)+dust*.17,0.),belt=exp(-abs(q.y-.42*sin(turn+.6)+dust*.34-.22)*5.);
    vec3 sky=mix(vec3(.002,.003,.012),vec3(.008,.017,.050),dust);
    sky+=mix(vec3(.024,.11,.26),vec3(.17,.055,.11),smoothstep(.38,.67,dust))*belt*smoothstep(.22,.78,mist)*smoothstep(.18,.62,dust);
    vec2 cell=q*uStars,id=floor(cell);float seed=hash(id),bright=step(.978,seed)*(.35+1.3*hash(id+7.));
    sky+=mix(vec3(.55,.76,1.),vec3(1.,.80,.52),hash(id+19.))*bright*(1.-smoothstep(.16,.46,length(fract(cell)-.5)));
    float mu=dot(d,uSun);
    #ifdef RINGED
    // The ring plane passes through the planet's centre. Intersect it from
    // the pilot's place on the surface, in planet radii.
    vec3 eye=vec3(0.,1.+uShip.y*CURVE,0.);float slope=dot(d,uRingNormal),along=-dot(eye,uRingNormal)/(abs(slope)<.0004?.0004:slope);
    if(along>0.){
        vec3 at=eye+d*along;float r=length(at);
        if(r>uRingSpan.x&&r<uRingSpan.y){
            float u=(r-uRingSpan.x)/(uRingSpan.y-uRingSpan.x);
            float bands=.42+.75*grain(vec2(u*1.7,.31),1.5)+.35*(grain(vec2(u*7.3,.62),1.)-.5);
            bands*=smoothstep(0.,.035,u)*smoothstep(1.,.93,u)*(1.-.93*smoothstep(.022,.008,abs(u-.61)))*(1.-.5*smoothstep(.03,.0,abs(u-.27)));
            float across=dot(at,uSun);vec3 off=at-uSun*across;
            float shade=across<0.?smoothstep(.97,1.04,length(off)):1.;
            sky=mix(sky,uRingColour*(.25+.75*shade)*(.55+.6*bands),clamp(bands,0.,1.)*.86*(.12+.88*shade));
            hung=clamp(bands,0.,1.)*shade;
        }
    }
    #endif
    if(uOrb.w>0.){
        vec3 side=normalize(cross(vec3(0.,1.,0.),uOrb.xyz)),top=cross(uOrb.xyz,side);
        vec2 p=vec2(dot(d,side),dot(d,top))/uOrb.w;float r=dot(p,p);
        if(r<1.&&dot(d,uOrb.xyz)>0.){
            vec3 n=vec3(p,sqrt(1.-r));vec3 world=side*n.x+top*n.y-uOrb.xyz*n.z;
            float lit=smoothstep(-.10,.55,dot(world,uSun)),mark;
            if(uOrbKind>.5){
                float y=n.y*.94+n.x*.30;mark=grain(vec2(.37+n.x*.03,y*.31),0.)*.6+grain(vec2(.71+n.x*.09,y*1.05+.04*grain(n.xy*.7,0.)),0.)*.55;
                mark=smoothstep(.34,.78,mark);
            }else{
                mark=.62*grain(n.xy*.19+.37,0.)+.38*grain(n.xy*.83+.11,0.);mark=smoothstep(.32,.68,mark);
            }
            vec3 disc=mix(uOrbShade,uOrbLit,mark)*(.012+1.25*lit)*(.62+.38*sqrt(n.z));
            sky=mix(sky,disc,smoothstep(1.,.965,r));hung=max(hung,smoothstep(1.,.965,r)*lit);
        }else sky+=uOrbLit*.05*exp(-(sqrt(r)-1.)*9.)*step(0.,dot(d,uOrb.xyz));
    }
    float star=acos(clamp(mu,-1.,1.));
    sky+=uSunColour*(.95*exp(-star*62.)+.05*exp(-star*9.)+4.2*(1.-smoothstep(.0125,.0165,star)));
    // Ice crystals throw a ring at twenty-two degrees with a dog on each side.
    float crystals=uHalo*smoothstep(75.,18.,uShip.y);
    if(crystals>0.){
        float arc=smoothstep(.020,.0,abs(star-.384)),level=exp(-abs(d.y-uSun.y)*26.);
        sky+=uSunColour*crystals*(arc*(.035+.34*level)*mix(vec3(1.,.55,.30),vec3(.5,.8,1.),smoothstep(.372,.400,star))+.022*level*exp(-abs(star-.384)*7.));
    }
    return sky;
}
float trace(vec3 ro,vec3 d,out float ended){
    float floorLevel=max(SEA,0.),t=0.;ended=-1.;
    if(ro.y>RELIEF){t=crossing(ro.y,d.y,RELIEF).x;if(t<0.)return -1.;}
    vec2 low=crossing(ro.y,d.y,floorLevel);
    float end=low.x>0.?low.x:crossing(ro.y,d.y,RELIEF).y;
    if(end<0.)return -1.;
    float last=t;
    for(int i=0;i<LAND_STEPS;i++){
        float y=altitude(ro.y,d.y,t),h=max(floorLevel,RELIEF*landAt(ro.xz+d.xz*t,t*.6).r),gap=y-h;
        if(gap<.0012*t+.015){
            float a=last,b=t;
            for(int k=0;k<5;k++){
                float m=.5*(a+b);
                if(altitude(ro.y,d.y,m)>max(floorLevel,RELIEF*landAt(ro.xz+d.xz*m,m*.6).r))a=m;else b=m;
            }
            return b;
        }
        last=t;t+=max(gap*LAND_STRIDE,.012*t+.08);
        if(t>=end)return low.x>0.?low.x:-1.;
    }
    ended=1.;return low.x>0.?min(t,low.x):t;
}
vec3 surface(vec3 ro,vec3 d,float t){
    vec2 p=ro.xz+d.xz*t;float y=altitude(ro.y,d.y,t);
    vec4 land=landAt(p,t);float h=land.r*RELIEF,span=t*uPixel;
    // Three scales of grain. Each leaves before it is thinner than a pixel.
    float lodA=log2(max(1.,span*5.4)),lodB=log2(max(1.,span*29.)),lodC=log2(max(1.,span*150.));
    float a=grain(p*.0211,lodA),b=grain(p*.113+a*.9,lodB),c=mix(grain(mat2(.8,-.6,.6,.8)*p*.47+b*.8,lodC),.5,smoothstep(2.4,4.6,lodC));
    vec2 step1=uSun.xz*.022;
    float slope=(grain(p*.113+a*.9-step1,lodB)-b)*3.0*(1.-smoothstep(3.6,5.6,lodB))+(b-.5)*(c-.5)*2.2;
    float star=uSun.y+TERMINATOR*dot(uSun.xz,d.xz)*t,day=smoothstep(-.045,.05,star);
    float lift=clamp(star/uSun.y,0.,3.2);
    float light=land.g*land.g*lift*max(0.,1.+slope*2.);
    float x=land.r+(a-.5)*.16+(b-.5)*.09;
    vec3 ground=mix(uLow,uMid,smoothstep(.20,.46,x));ground=mix(ground,uHigh,smoothstep(.52,.84,x));
    ground=mix(ground,uMark,land.a);
    ground*=.70+.42*b+.30*c+.34*(a-.5);
    if(uHasSurface>.5){
        // Seen from orbit, take the broad colour from the chart the pilot
        // has just been flying toward.
        vec3 chart=texture2D(uSurface,uChart+vec2(p.x*CURVE*.15915,-p.y*CURVE*.31831)).rgb;
        float tone=max(.04,dot(chart,vec3(.25,.62,.13)));
        ground=mix(ground,chart*(dot(ground,vec3(.25,.62,.13))/tone),.55*smoothstep(170.,700.,t));
    }
    vec3 colour;
    float wet=SEA>0.?smoothstep(.10,-.10,h-SEA-(b-.5)*.5):0.;
    float shade=1.;
    #ifdef DECK
    // The deck's shadow falls far down-sun of the cloud that throws it.
    vec2 thrown=p+uSun.xz/max(uSun.y,.07)*(uDeck.x-h)*.72;
    shade=1.-.68*uDeck.w*clamp((deckMap(thrown,log2(max(1.,span*uGrain.x*256.)))-uDeck.z)*8.,0.,1.);
    #endif
    float shelter=portShade(vec3(p.x,max(h,SEA),p.y));
    shade*=1.-.94*shelter;
    colour=ground*(uGroundSun*max(0.,light)*shade+uGroundSky*day*land.b*land.b*1.5*(1.-.26*shelter));
    if(wet>0.){
        float depth=clamp((SEA-h)*.34,0.,1.),chop=smoothstep(900.,20.,t);
        vec2 drift=vec2(uClockwise*.011,-uClockwise*.007);
        vec2 ripple=vec2(grain(p*.071+drift,lodB)-grain(p*.071+drift+.013,lodB),grain(p*.083-drift,lodB)-grain(p*.083-drift+.017,lodB))*(.55+.9*chop)
            +vec2(grain(p*.41+drift*5.,lodC)-.5,grain(p*.37-drift*4.,lodC)-.5)*.10*chop;
        vec3 n=normalize(vec3(ripple.x,1.,ripple.y)),r=reflect(d,n);r.y=abs(r.y);
        float fresnel=.03+.75*pow(1.-clamp(dot(n,-d),0.,1.),5.);
        vec3 sea=mix(uShoal,uSeaColour,smoothstep(0.,.85,depth))*(uGroundSun*.16*lift*shade+uGroundSky*day*.75);
        sea=mix(sea,uGroundSky*day*mix(1.1,.55,clamp(r.y*2.,0.,1.)),fresnel)*(1.-.38*shelter);
        float glint=max(0.,dot(r,uSun));
        sea+=uGroundSun*shade*day*(pow(glint,260.)*1.7*smoothstep(.34,.62,c)+pow(glint,30.)*.24);
        sea+=uGroundSun*.11*lift*shade*smoothstep(.76,1.,1.-abs(h-SEA)*1.1)*smoothstep(.45,.62,b)*smoothstep(420.,60.,t);
        colour=mix(colour,sea,wet);
    }
    if(uCity>0.&&wet<.9){
        // Streets and windows from the shore inland. Past a pixel's width the
        // grid melts into its own average.
        float built=smoothstep(520.,60.,length(p))*smoothstep(.355,.375,land.r)*(1.-smoothstep(.50,.62,land.r))*smoothstep(.34,.52,a+.12);
        // Use the same streets as the physical buildings. Varying block
        // density breaks up the grid past the last rows of real rooftops.
        vec2 q=vec2(dot(p,uPortAxis),dot(p,vec2(-uPortAxis.y,uPortAxis.x)));
        vec2 block=floor((q+vec2(5.,0.))/10.),cell=abs(fract((q+vec2(5.,0.))/10.)-.5)*10.;
        float dist=5.-max(cell.x,cell.y),coverage=hash(block);
        float px=max(.04,span),near=1.-smoothstep(.24,1.52,span);
        float avenue=1.-smoothstep(.44-px*.5,.57+px,dist);
        float traffic=(1.-smoothstep(.06,.11+px,abs(dist-.31)))*smoothstep(.24,.74,hash(floor(q*.85)));
        float blockGlow=step(.68,hash(floor(q*.81)))*step(.32,coverage)*(1.-avenue);
        float suburbs=smoothstep(64.,134.,length(p));
        colour*=1.+built*mix(.64*(coverage-.5)-.28,-.48,avenue)*near;
        colour+=uLampColour*built*uCity*mix(.032,mix(.16,.39,suburbs)*blockGlow+traffic*.50+avenue*.041,near);
    }
    if(uWash.z>0.){
        // Exhaust strikes the ground under the hull and runs outward along it.
        vec2 q=p-uShip.xz;float r=length(q),turn=atan(q.y,q.x)*.95;
        float fan=grain(vec2(turn,r*.045-uClockwise*.55),1.)*.65+grain(vec2(turn*3.,r*.09-uClockwise*.9),1.)*.35;
        float sheet=uWash.z*smoothstep(.36,.66,fan+.12)*exp(-r*uWash.x)*smoothstep(.4,2.6,r);
        colour=mix(colour,mix(uMark,uHigh,.5)*(uGroundSun*uWash.y*.55+uGroundSky*.9),clamp(sheet,0.,.85));
        colour+=vec3(.10,.42,1.)*uWash.w*exp(-r*r*.10);
    }
    return colour;
}
void main(){
    vec3 d=normalize(vRay),ro=uShip+cameraPosition;
    float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float ended,t=trace(ro,d,ended),depth,far=5200.;
    vec3 colour;
    if(t>0.){
        colour=surface(ro,d,t);
        // Real depth lets the port stand behind a ridge.
        far=t*dot(d,uForward);
    }else colour=space(d);
    float reach=far;
    float shell=uAir.x*6.5,near=ro.y>shell?crossing(ro.y,d.y,shell).x:0.;far=t>0.?t:crossing(ro.y,d.y,shell).y;
    #ifdef DECK
    vec4 cloud=vec4(0.);float middle=far;
    float top=uDeck.x+uDeck.y,bottom=uDeck.x-uDeck.y,a=-1.,b=-1.;
    vec2 high=crossing(ro.y,d.y,top),low=crossing(ro.y,d.y,bottom);
    if(ro.y>top){a=high.x;b=low.x>0.?low.x:high.y;}
    else if(ro.y>bottom){a=0.;b=low.x>0.?low.x:high.y;}
    else{a=low.y;b=high.y;}
    if(t>0.)b=min(b,t);
    b=min(b,a+uDeck.y*170.);
    if(a>=0.&&b>a)cloud=deck(ro,d,a,b,jitter,middle);
    #endif
    #ifdef DECK
    if(cloud.a<.985)
    #endif
    if(far>near&&near>=0.){
        vec3 through,light=airlight(ro.y,d,near,far,jitter,through);
        // A bright sky drowns the stars behind it. Sunlit rings and moons
        // still show through it by day.
        if(t<0.)colour*=1.-(1.-.62*hung)*smoothstep(.03,.22,dot(light,vec3(.25,.62,.13)));
        colour=colour*through+light;
    }
    #ifdef DECK
    // Cloud and background each keep the air in front of them. One shared
    // distance would strip the haze from the background at every soft edge.
    if(cloud.a>0.){
        vec3 through=vec3(1.),light=vec3(0.);
        if(middle>near&&near>=0.)light=airlight(ro.y,d,near,middle,jitter,through);
        colour=colour*(1.-cloud.a)+cloud.rgb*through+light*cloud.a;
    }
    #endif
    // Air dissolves the horizon line. Without air it stays sharp.
    reach=min(reach,uInk);
    depth=clamp(.5*(projectionMatrix[3][2]/filmDepth(reach)-projectionMatrix[2][2])+.5,0.,1.);
    // Step the brightness the way the flight scenes paint their worlds.
    float luma=max(0.,dot(colour,vec3(.25,.62,.13))),band=paintBand(sqrt(luma),13.);
    colour*=mix(1.,(.008+band*band)/(.008+luma),.40*smoothstep(.006,.09,luma)*(1.-smoothstep(.75,1.6,luma)));
    gl_FragColor=vec4(max(colour,vec3(0.)),1.);
    gl_FragDepth=depth;
}`;
const veilFragment=`
precision highp float;
varying vec3 vRay;uniform vec3 uShip;uniform float uReach;
${NOISE_GLSL}${AIR_GLSL}${CLOUD_GLSL}
void main(){
    vec3 d=normalize(vRay),ro=uShip+cameraPosition;
    float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float middle;vec4 cloud=deck(ro,d,.4,uReach,jitter,middle);
    if(cloud.a<.004)discard;
    gl_FragColor=cloud;
}`;

const colour=hex=>new THREE.Color(hex);
const vec=(hex,k=1)=>{const c=colour(hex);return new THREE.Vector3(c.r*k,c.g*k,c.b*k);};
// Scattering tints keep their hue and give up their brightness to the numbers.
const tint=(hex,k)=>{const v=vec(hex);return v.multiplyScalar(k/Math.max(v.x,v.y,v.z,.001));};

export class DescentScenery{
    constructor({lite=false}={}){
        this.lite=lite;this.size=lite?384:512;this.lands=new Map();
        const v3=()=>({value:new THREE.Vector3()}),v4=()=>({value:new THREE.Vector4()}),n=(value=0)=>({value});
        this.air={uSun:v3(),uSunColour:v3(),uRayleigh:v3(),uDust:v3(),uAir:v3()};
        const view={uRight:v3(),uUp:v3(),uAhead:v3(),uShip:v3(),uNoise:{value:transitNoise()}};
        const deck={uDeck:v4(),uGrain:v4(),uCloud:v3(),uShade:v3(),uClock:n()};
        this.uniforms={...this.air,...view,...deck,uForward:v3(),uGroundSun:v3(),uGroundSky:v3(),uLow:v3(),uMid:v3(),uHigh:v3(),uMark:v3(),uSeaColour:v3(),uShoal:v3(),uLampColour:v3(),
            uLandShape:v4(),uOrb:v4(),uWash:v4(),uOrbLit:v3(),uOrbShade:v3(),uRingNormal:v3(),uRingColour:v3(),uPortShadow:n(null),uPortLight:v3(),uPortAxis:{value:new THREE.Vector2()},uLand:n(null),uSurface:n(null),uChart:{value:new THREE.Vector2()},uRingSpan:{value:new THREE.Vector2()},
            uClockwise:deck.uClock,uHasSurface:n(),uPixel:n(.002),uCity:n(),uHalo:n(),uStars:n(300),uOrbKind:n(),uInk:n(5200),uReach:n(8)};
        this.geometry=new THREE.PlaneGeometry(2,2);
        const settings={uniforms:this.uniforms,vertexShader:vertex,toneMapped:false,fog:false};
        this.steps={LAND_STEPS:lite?44:64,LAND_STRIDE:lite?'.62':'.52',AIR_STEPS:lite?7:9,DECK_STEPS:lite?9:15};
        this.ground=new THREE.ShaderMaterial({...settings,fragmentShader:groundFragment,depthTest:false,depthWrite:true,defines:{...this.steps}});
        this.ground.depthTest=true;this.ground.depthFunc=THREE.AlwaysDepth;
        this.veil=new THREE.ShaderMaterial({...settings,fragmentShader:veilFragment,depthTest:false,depthWrite:false,transparent:true,premultipliedAlpha:true,
            blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,defines:{AIR_STEPS:2,DECK_STEPS:lite?4:6}});
        this.background=new THREE.Mesh(this.geometry,this.ground);this.background.name='Descent world';this.background.renderOrder=-100;
        this.foreground=new THREE.Mesh(this.geometry,this.veil);this.foreground.name='Descent near cloud';this.foreground.renderOrder=100;
        this.background.frustumCulled=this.foreground.frustumCulled=false;
        // Detail fades by the width of a pixel in whichever buffer is drawn.
        this.size2=new THREE.Vector2();this.background.onBeforeRender=(renderer,scene,camera)=>this.resize(renderer.getRenderTarget()?.height??renderer.getDrawingBufferSize(this.size2).y,camera);
    }
    configure(world,palette,sun,sunColour,chart,surface){
        this.world=world;const u=this.uniforms,[rayleigh,dust,height]=world.scatter,sea=world.sea?world.sea*world.relief:-1;
        // A low star is warm, but its light still has to show the ground's own hue.
        const airless=world.air==='vacuum',star=colour(sunColour).lerp(colour(0xffffff),airless?.42:.36),sky=colour(palette.sky),haze=colour(world.pall??palette.haze);
        const strength=new THREE.Vector3(star.r,star.g,star.b).multiplyScalar(3.4);
        u.uSun.value.copy(sun);u.uSunColour.value.copy(strength);
        u.uRayleigh.value.copy(tint(palette.sky,rayleigh*.86/height)).multiply(new THREE.Vector3(.50,.60,1.18));
        u.uDust.value.copy(tint(world.pall??palette.haze,dust*.62/height));u.uAir.value.set(height,airless?.002/height:.010/height,airless?.55:1.05);
        // Sunlight that is left at the ground, and the sky it leaves behind.
        const extinct=u.uRayleigh.value.clone().addScaledVector(u.uDust.value,.55).addScalar(u.uAir.value.y).multiplyScalar(height),mass=1/(sun.y+.075);
        const low=.16/Math.max(.10,sun.y);
        u.uGroundSun.value.set(...['x','y','z'].map(k=>strength[k]*Math.exp(-extinct[k]*mass*.20)*.92*low*(world.glare??1)));
        const dome=airless?haze.multiplyScalar(.03+dust*.16):sky.lerp(haze,.30).multiplyScalar(.95);
        u.uGroundSky.value.set(dome.r,dome.g,dome.b).addScalar(airless?.018:.03);
        if(world.orb)u.uGroundSky.value.addScaledVector(vec(world.orb.colour),world.orb.size*.10);
        for(const [k,hex] of [['uLow',world.ground[0]],['uMid',world.ground[1]],['uHigh',world.ground[2]],['uMark',world.mark],['uLampColour',world.lamp]])u[k].value.copy(vec(hex));
        u.uSeaColour.value.copy(vec(palette.sea,.62));u.uShoal.value.copy(vec(world.mark,1.05));u.uCity.value=world.city??0;u.uHalo.value=world.halo??0;
        u.uLandShape.value.set(world.relief,sea,this.size/TILE,0);
        const key=`${world.recipe}:${sun.x.toFixed(3)},${sun.z.toFixed(3)}`;let land=this.lands.get(key);
        if(!land){
            // Keep one landscape. Leaving a port reuses the one it was reached over.
            for(const old of this.lands.values())old.texture.dispose();this.lands.clear();
            land=bakeLand(landOf(world),sun,this.size);
            const texture=land.texture=new THREE.DataTexture(land.pixels,this.size,this.size);
            texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
            this.lands.set(key,land);
        }
        this.land=land;u.uLand.value=land.texture;
        u.uSurface.value=surface??null;u.uHasSurface.value=surface?.image?1:0;u.uChart.value.copy(chart);
        const cloud=world.cloud;u.uDeck.value.w=0;this.drift=cloud?.drift??0;
        if(cloud){
            u.uDeck.value.set(cloud.at,cloud.half,cloud.cover,cloud.solid);u.uGrain.value.set(cloud.grain,cloud.stretch,.0011,-.0006);
            const tone=vec(palette.cloud),glow=u.uGroundSun.value;
            u.uCloud.value.copy(tone).multiply(glow.clone().multiplyScalar(.86/glow.x)).addScaledVector(u.uGroundSky.value,.25);
            u.uShade.value.copy(tone).multiply(u.uGroundSky.value).multiplyScalar(.85).addScaledVector(u.uCloud.value,.10);
        }
        const ring=world.ring;
        if(ring){u.uRingSpan.value.set(ring.inner,ring.outer);u.uRingColour.value.copy(vec(ring.colour,.80));}
        this.define(this.ground,'DECK',cloud);this.define(this.ground,'RINGED',ring);
        this.foreground.visible=Boolean(cloud);
        return this;
    }
    // Stand the ring over the port. at: bearing left of the arrival course,
    // tilt: how far the planet's equator lies from the port.
    turnRing(course,hand){
        const ring=this.world.ring;if(!ring)return;
        const yaw=course+hand*ring.at,flat=Math.cos(ring.tilt);
        this.uniforms.uRingNormal.value.set(Math.sin(yaw)*flat,Math.sin(ring.tilt),Math.cos(yaw)*flat);
    }
    define(material,name,on){
        if(Boolean(on)===(name in material.defines))return;
        if(on)material.defines[name]=1;else delete material.defines[name];
        material.needsUpdate=true;
    }
    // Hang the neighbouring world where the camera will actually see it.
    placeOrb(yaw,rise){
        const orb=this.world.orb,u=this.uniforms;
        if(!orb){u.uOrb.value.w=0;return;}
        const flat=Math.cos(rise);u.uOrb.value.set(-Math.sin(yaw)*flat,Math.sin(rise),-Math.cos(yaw)*flat,orb.size);
        u.uOrbLit.value.copy(vec(orb.colour,.72));u.uOrbShade.value.copy(vec(orb.shade,.72));u.uOrbKind.value=orb.kind;
    }
    height(x,z){return Math.max(this.uniforms.uLandShape.value.y,landHeight(this.land,x,z));}
    update(camera,flight,seconds,reach){
        const u=this.uniforms,e=camera.matrixWorld.elements,tall=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))/camera.zoom,broad=tall*camera.aspect;
        u.uRight.value.set(e[0],e[1],e[2]).multiplyScalar(broad);u.uUp.value.set(e[4],e[5],e[6]).multiplyScalar(tall);
        u.uAhead.value.set(-e[8],-e[9],-e[10]);u.uForward.value.copy(u.uAhead.value);
        u.uShip.value.set(flight.x,flight.altitude,flight.z);u.uClock.value=seconds+this.drift;u.uReach.value=reach;
        const vacuum=this.world.air==='vacuum',dry=vacuum||!this.world.sea;
        u.uWash.value.set(vacuum?.085:.13,1,flight.wash*(dry?1:.45),flight.wash*(flight.gap<12?1-flight.gap/12:0)*.5);
        const deck=u.uDeck.value,eye=flight.altitude+camera.position.y;
        u.uInk.value=vacuum?5200:Math.sqrt(2*Math.max(1,eye)/CURVE);
        if(this.world.cloud)this.foreground.visible=Math.min(eye,flight.altitude)<deck.x+deck.y+1&&Math.max(eye,flight.altitude)>deck.x-deck.y-1;
    }
    resize(height,camera){this.uniforms.uPixel.value=2*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))/camera.zoom/height;this.uniforms.uStars.value=Math.min(420,.62/this.uniforms.uPixel.value);}
    release(){this.uniforms.uSurface.value=null;this.uniforms.uHasSurface.value=0;}
    dispose(){this.release();this.uniforms.uNoise.value.dispose();for(const land of this.lands.values())land.texture.dispose();this.lands.clear();this.geometry.dispose();this.ground.dispose();this.veil.dispose();}
}
