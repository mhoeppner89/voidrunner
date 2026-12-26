// Weather and ground outside the seven remaining planet ports. The room
// surfaces keep the shadowed daylight that was written for Azure Reach. Each
// world adds its own sky, its own ground plane and the colour of its star.
import * as T from 'three';
import {Day} from './azureRoomsDay.js';

// A bright day keeps its colour when the shade falls away below a pivot:
// uGrade holds that pivot, the saturation and the slope.
const TONE=`vec3 tone(vec3 c,float k){float l=max(dot(c,vec3(.25,.62,.13)),.0008);
    return max(mix(vec3(l),c,uGrade.y),vec3(0.))*clamp(pow(l/uGrade.x,uGrade.z*k),.06,1.22);}`;
// The room shader ends with its gain. Grade the same linear radiance there.
const graded=material=>{
    const f=material.fragmentShader,end='c*=uGain*(1.-dot(s,s)*.95);';
    if(!f.includes(end))throw new Error('Planet grade no longer matches the room shader');
    material.fragmentShader=f.replace('vec3 lin(vec3 c)',()=>'uniform vec3 uGrade;\n'+TONE+'\nvec3 lin(vec3 c)').replace(end,end+'c=tone(c,1.);');
    return material;
};

const COMMON=`
uniform sampler2D tGrit;uniform vec3 uSun,uDayC,uGrade;uniform float uTime,uLite;
${TONE}
float mist(vec2 p){return texture2D(tGrit,p).r;}
float fbm(vec2 p){return mist(p)*.46+mist(p*2.3+.37)*.32+mist(p*5.9+.11)*.22;}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 orbN;
// Coverage of a globe in the sky. Its facing normal is left in orbN.
float orb(vec3 d,vec3 at,float R){
    at=normalize(at);float b=dot(d,at),q=b*b-1.+R*R;
    if(b<0.||q<0.)return 0.;
    orbN=(d*(b-sqrt(q))-at)/R;return smoothstep(0.,R*R*.018,q);
}
float crater(vec2 p,float r){float d=length(p)/r;return smoothstep(1.25,1.,d)*(smoothstep(.72,1.,d)*1.6-.55*smoothstep(1.,.6,d));}
vec3 starry(vec3 d,float n){
    vec3 a=abs(d);vec2 q=(a.z>a.x&&a.z>a.y?d.xy/a.z:a.x>a.y?d.zy/a.x+7.3:d.xz/a.y+3.1)*110.;
    vec2 f=floor(q);float h=h21(f+17.);if(h<1.-n)return vec3(0.);
    float r=length(fract(q)-vec2(h21(f+3.1),h21(f+7.7))*.6-.2),b=h21(f+11.);
    return smoothstep(.24,0.,r)*(.12+2.4*b*b*b*b)*mix(vec3(.6,.78,1.),vec3(1.,.8,.6),h21(f+5.));
}
// Billowing banks along the horizon: x is density, y how much light reaches it.
vec2 banks(vec3 d,float low,float high,float seed,float speed){
    float u=atan(d.x,-d.z)*.42+uTime*speed+seed;vec2 q=vec2(u,d.y*.62);
    float top=low+high*smoothstep(.40,.68,texture2D(tGrit,vec2(u*.61+.13,.27+seed)).a);
    float f=fbm(q*1.2),body=(f-.5)*.36+(top-d.y)*(d.y<top?.55:1.5);
    vec2 o=q+vec2(sign(dot(uSun.xz,vec2(-d.z,d.x)))*.012,.014);
    return vec2(smoothstep(0.,.036,body)*smoothstep(-.02,.015,d.y),clamp(.5+(f-fbm(o*1.2))*5.+(d.y-top*.4)*2.,0.,1.));
}
vec4 radiance(vec3 c){c=max(c,vec3(0.));return uLite>.5?vec4(sqrt(min(c,vec3(4.))*.25),1.):vec4(tone(c,.7),1.);}
`;

// portSky(direction, 1 for the visible dome / 0 for reflections)
// portGround(position, view, distance) on a plane at the site's level.
const WORLDS={
    // Meridian Prime at the blue hour: the last orange over the ocean, the
    // cratered moon Patera, and the amber line of the coastal cities.
    'meridian-prime':{
        orb:[.42,.17,-.95],dusk:[.08,-1],
        sun:[-.62,.30,-.72],colour:[1,.50,.30],power:.62,shade:.42,cool:[.20,.30,.62],fog:[.085,.075,.17],haze:.0011,far:7,gain:.86,
        ship:{key:0xffa070,keyPower:2.1,rim:0x6d8cff,rimPower:2.3,up:0x4a5fa8,down:0x5b3a34,hemi:1.7,top:[24,34,82],mid:[120,72,92],low:[52,34,40]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.),w=max(0.,dot(normalize(d.xz),normalize(DUSK)));
            vec3 c=mix(vec3(.060,.082,.225),vec3(.0095,.018,.075),smoothstep(.02,.58,h));
            c+=vec3(.95,.27,.07)*exp(-h*13.)*(.07+.50*w*w*w)+vec3(.34,.075,.17)*exp(-h*6.4)*(.07+.24*w*w);
            if(full>.5)c+=starry(d,.10)*smoothstep(.12,.45,h)*.9;
            float m=orb(d,ORB,.088);
            if(m>0.){
                float lit=smoothstep(-.12,.5,dot(orbN,normalize(vec3(-.75,-.18,.45))));vec2 q=orbN.xy;
                float land=.62+.7*(fbm(q*.31+.2)-.45)+.34*(crater(q-vec2(-.35,.2),.30)+crater(q-vec2(.18,-.34),.22)+crater(q-vec2(-.1,.62),.15)+crater(q-vec2(-.56,-.28),.17));
                c=mix(c,vec3(.050,.058,.115)+vec3(1.02,.80,.62)*land*lit,m);
            }
            if(h<.4){
                float u=atan(d.x,-d.z);
                for(int i=0;i<3;i++){
                    float f=float(i),y=.075+f*.085+.018*sin(u*2.1+f*2.);
                    float s=smoothstep(.46,.66,fbm(vec2(u*.33+f*.31+uTime*.0004,(d.y-y)*2.6+f*.2)))*smoothstep(.055,.0,abs(d.y-y));
                    c=mix(c,mix(vec3(.105,.070,.150),vec3(1.05,.36,.17),(.25+.75*w)*smoothstep(.02,-.03,d.y-y)),s*.86);
                }
            }
            return c;
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            float a=texture2D(tGrit,p*.0016).a,shore=-430.+p.x*.34+110.*sin(p.x*.0052)+120.*(a-.5);
            if(p.y>shore){
                // Avenues and cross streets, seen down between the towers.
                vec2 q=p*mat2(.94,-.34,.34,.94);vec2 s=abs(fract(q/vec2(46.,31.))-.5)*vec2(46.,31.);
                vec2 w=max(vec2(.6),vec2(D*.0026));
                float road=max(smoothstep(23.-3.1-w.x,23.-2.2,s.x),smoothstep(15.5-2.4-w.y,15.5-1.7,s.y));
                float cars=.55+.9*step(.62,fract(q.y*.045+uTime*.18*(h21(floor(q/46.))>.5?1.:-1.)));
                vec3 c=vec3(.016,.016,.034)+vec3(.022,.018,.02)*fbm(p*.02);
                c+=vec3(1.5,.62,.20)*road*(.42+.35*cars);
                vec2 id=floor(p/7.);c+=mix(vec3(1.3,.68,.28),vec3(.45,.9,1.2),step(.8,h21(id+9.)))*step(.86,h21(id))*.32*(1.-road);
                c+=vec3(1.4,.62,.2)*smoothstep(26.,0.,p.y-shore)*.9;
                return c;
            }
            vec4 e=texture2D(tGrit,p*.011+uTime*vec2(.0021,.0013)),k=texture2D(tGrit,p*.037-uTime*vec2(.0027,.0021));
            vec3 N=normalize(vec3((e.r-e.a+k.r-k.a)*.34,1.,(k.a-e.r)*.34)),R=reflect(V,N);R.y=abs(R.y)+.02;
            vec3 c=mix(vec3(.008,.019,.045),portSky(R,0.),.62);
            // The amber waterfront is drawn out across the bay.
            c+=vec3(1.3,.52,.15)*smoothstep(230.,0.,shore-p.y)*(.10+.65*smoothstep(.50,.66,k.r))*smoothstep(.35,.65,mist(vec2(p.x*.009,.4)));
            return c;
        }`,
        horizon:[.27,.125,.20],fade:.00072,
    },
    // Rimewall. The pads stand in the polar basin's shadow. The mirror path
    // crosses overhead and the gas giant Eider fills the gap in the ice.
    'tideglass-cooperative':{
        orb:[-.26,.27,-1],
        sun:[.50,.62,.36],colour:[.62,.86,1],power:.54,shade:.36,cool:[.26,.50,.66],fog:[.018,.052,.075],haze:.0014,far:7,gain:.92,
        ship:{key:0xd6f0ff,keyPower:2.3,rim:0xffc890,rimPower:1.7,up:0x4f8aa6,down:0x16313d,hemi:1.9,top:[20,46,66],mid:[82,128,140],low:[18,40,48]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.);
            vec3 c=mix(vec3(.050,.150,.190),vec3(.0045,.016,.036),smoothstep(0.,.42,h));
            if(full>.5)c+=starry(d,.17)*smoothstep(.04,.3,h);
            float m=orb(d,ORB,.285);
            if(m>0.){
                vec3 n=orbN;n.xy=mat2(.94,-.34,.34,.94)*n.xy;
                float y=n.y+.035*(mist(vec2(n.x*.22,n.y*.7))-.5),fine=texture2D(tGrit,vec2(.37,y*.42)).g,wide=texture2D(tGrit,vec2(.71,y*.17)).r;
                float curl=fbm(vec2(n.x*.34+fine*.05+uTime*.0002,y*1.7));
                vec3 g=mix(vec3(.30,.115,.055),vec3(.93,.70,.44),smoothstep(.30,.68,.52*wide+.30*fine+.24*curl));
                g=mix(g,vec3(.98,.86,.66),.5*smoothstep(.09,.0,abs(y-.16))*smoothstep(.35,.6,curl));
                float storm=length((vec2(n.x-.24,y+.27))*vec2(1.,2.3));g=mix(g,vec3(.70,.20,.085),smoothstep(.20,.07,storm));
                float lit=smoothstep(-.30,.75,dot(orbN,normalize(vec3(.62,.38,.58))));
                g*=.018+1.15*lit*lit;g*=.55+.45*smoothstep(0.,.45,orbN.z);
                c=mix(c,g,m*smoothstep(-.02,.05,d.y));
            }
            float rim=length(normalize(d)-normalize(ORB));
            c+=vec3(.85,.55,.30)*.10*smoothstep(.40,.285,rim)*(1.-m);
            return c+vec3(.10,.24,.28)*exp(-h*22.)*.5;
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            float a=fbm(p*.006),b=fbm(p*.031+a),k=texture2D(tGrit,p*.018).a;
            vec3 c=mix(vec3(.012,.026,.036),vec3(.042,.082,.10),smoothstep(.38,.62,b));
            // Wind-blown frost lies in ripples over the dark basin floor.
            float ripple=smoothstep(.40,.62,fbm(vec2(p.x*.013+p.y*.02,p.y*.055)));c=mix(c,vec3(.16,.27,.31),ripple*smoothstep(.42,.62,a)*.62);
            float crack=smoothstep(.022,.0,abs(k-.5)*(.6+a));c=mix(c,vec3(.05,.34,.42),crack*.55*smoothstep(900.,60.,D));
            float F=pow(1.-max(-V.y,0.),6.);return c+portSky(vec3(V.x,abs(V.y)+.02,V.z),0.)*F*.30;
        }`,
        horizon:[.050,.150,.185],fade:.0011,
    },
    // The Black Mare, seen from its floor. An orange dwarf hangs in dust.
    'siltbank-colony':{
        sun:[-.34,.50,-.80],colour:[1,.58,.31],grade:[.55,1.12,.28],power:1.5,shade:.40,cool:[.50,.42,.44],fog:[.34,.215,.155],haze:.0013,far:6,gain:.80,
        ship:{key:0xffb27a,keyPower:3,rim:0x86a2c8,rimPower:1.1,up:0xb08a74,down:0x33201c,hemi:1.7,top:[94,70,66],mid:[190,132,92],low:[44,30,28]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.),s=max(dot(d,uSun),0.);
            vec3 c=mix(vec3(.84,.50,.31),vec3(.30,.235,.235),smoothstep(0.,.42,h));
            c+=vec3(1.,.44,.15)*(pow(s,6.)*.30+pow(s,60.)*.5);
            if(full>.5)c+=vec3(1.,.62,.30)*smoothstep(.9988,.9994,s)*5.;
            float f=fbm(vec2(atan(d.x,-d.z)*.38+uTime*.0011,d.y*1.5));
            return mix(c,vec3(.52,.345,.25),smoothstep(.45,.62,f)*smoothstep(.5,.04,h)*.62);
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            float a=fbm(p*.0045),b=fbm(p*.026+a*.4),e=fbm(p*.12);
            vec3 c=mix(vec3(.026,.025,.028),vec3(.088,.078,.076),smoothstep(.36,.64,b*.6+e*.4));
            float r=length(p-vec2(70.,-330.))/120.+(b-.5)*.25;c+=vec3(.12,.095,.08)*smoothstep(.10,.0,abs(r-1.))-vec3(.02)*smoothstep(1.,.7,r);
            r=length(p-vec2(-150.,-250.))/62.+(b-.5)*.2;c+=vec3(.13,.10,.085)*smoothstep(.12,.0,abs(r-1.));
            // Haul tracks scored into the charcoal floor.
            float t=abs(p.x+26.*sin(p.y*.011)-8.);c=mix(c,vec3(.19,.135,.105),smoothstep(.9,.3,abs(t-3.))*.75+smoothstep(6.,3.,t)*.25);
            return c*(.85+.35*uSun.y)+vec3(.34,.15,.065)*pow(max(0.,dot(normalize(vec3(V.x,-V.y,V.z)),uSun)),7.)*.7;
        }`,
        horizon:[.72,.43,.275],fade:.0016,
    },
    // Netloft hangs from the crater rim, in clear air above a lake of dust.
    'netloft-workshop':{
        orb:[.55,.22,-1],
        sun:[-.66,.36,-.44],colour:[1,.68,.40],grade:[.62,1.22,.55],power:1.75,shade:.30,cool:[.46,.53,.62],fog:[.70,.50,.35],haze:.0010,far:6,gain:.72,
        ship:{key:0xffca92,keyPower:3.3,rim:0x9ec6e8,rimPower:1.3,up:0xb9c1c4,down:0x7c4c32,hemi:1.8,top:[104,130,148],mid:[230,182,134],low:[122,76,48]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.),s=max(dot(d,uSun),0.);
            vec3 c=mix(vec3(.98,.71,.46),vec3(.42,.55,.59),smoothstep(0.,.20,h));c=mix(c,vec3(.13,.235,.32),smoothstep(.16,.68,h));
            c+=vec3(1.,.50,.18)*(pow(s,5.)*.24+pow(s,46.)*.55);
            if(full>.5)c+=vec3(1.,.70,.38)*smoothstep(.9989,.9995,s)*9.;
            float m=orb(d,ORB,.115);
            if(m>0.){float lit=smoothstep(-.1,.8,dot(orbN,normalize(vec3(-.7,.1,.55))));float y=orbN.y*.95+orbN.x*.3;
                c=mix(c,mix(c,vec3(.62,.76,.84)*(.8+.3*texture2D(tGrit,vec2(.3,y*.25)).g),lit*.62),m);}
            float u=atan(d.x,-d.z),w=smoothstep(.47,.66,fbm(vec2(u*.27+uTime*.0005+d.y*.35,d.y*2.8)));
            return mix(c,vec3(1.02,.79,.58),w*.50*smoothstep(.02,.12,h)*smoothstep(.62,.3,h));
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            // The settled dust moves like water, far below the spans.
            float a=fbm(p*.0024+uTime*vec2(.0007,.0004)),b=fbm(p*.0080+a*.55-uTime*vec2(.0010,.0006));
            float f=fbm(p*.0024+vec2(.009,.006)+uTime*vec2(.0007,.0004)),g=fbm((p+vec2(-9.,-6.))*.0080+f*.55-uTime*vec2(.0010,.0006));
            float lit=clamp(.5+(a-f)*5.+(b-g)*3.4,0.,1.);
            vec3 c=mix(vec3(.33,.205,.150),vec3(.96,.665,.415),lit*.72+.28*smoothstep(.40,.62,b));
            return c+vec3(.42,.20,.06)*pow(max(0.,dot(normalize(vec3(V.x,-V.y,V.z)),uSun)),8.);
        }`,
        horizon:[.97,.70,.46],fade:.0013,
    },
    // The White Eye: glare from the salt, brine in pans, and a standing wall
    // of tan dust where the clean air ends.
    'serein-colony':{
        orb:[-.42,.24,-1],
        sun:[.56,.70,.10],colour:[1,.94,.82],grade:[.80,1.30,.62],power:1.72,shade:.36,cool:[.55,.68,.80],fog:[.90,.86,.78],haze:.0008,far:7,gain:.60,
        ship:{key:0xfff2d8,keyPower:3.9,rim:0xffc6b0,rimPower:1,up:0xe6eef0,down:0xd9cbbb,hemi:2.1,top:[160,196,206],mid:[242,232,214],low:[214,200,184]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.),s=max(dot(d,uSun),0.);
            vec3 c=mix(vec3(1.02,.95,.82),vec3(.46,.71,.77),smoothstep(.02,.34,h));c=mix(c,vec3(.17,.45,.60),smoothstep(.24,.80,h));
            c+=uDayC*(pow(s,7.)*.20+pow(s,70.)*.6);
            float u=atan(d.x,-d.z);
            // Three folds of the dust front, each paler with distance.
            for(int i=0;i<3;i++){
                float f=float(i),top=.052+.046*(2.-f)*(.35+smoothstep(.36,.66,texture2D(tGrit,vec2(u*.19+f*.27+uTime*.00018,.31+f*.21)).a));
                float q=fbm(vec2(u*.85+f*.4,d.y*2.9-uTime*.0010)),dens=smoothstep(.0,.030,top-d.y+(q-.5)*.085)*smoothstep(-.02,.0,d.y);
                float g=fbm(vec2(u*.85+f*.4+.013,d.y*2.9+.022-uTime*.0010));
                vec3 dust=mix(vec3(.50,.315,.215),vec3(1.03,.80,.60),clamp(.42+(q-g)*6.+d.y*3.,0.,1.));
                c=mix(c,mix(dust,vec3(1.,.90,.76),.46-.20*f),dens*.94);
            }
            float m=orb(d,ORB,.050);
            if(m>0.)c=mix(c,vec3(.93,.95,.94),m*.55*smoothstep(-.2,.6,dot(orbN,uSun)));
            return c;
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            float a=fbm(p*.010),b=fbm(p*.07),near=smoothstep(420.,40.,D);
            vec3 c=mix(vec3(.56,.53,.47),vec3(.86,.82,.73),smoothstep(.34,.62,a*.5+b*.5));
            // Polygon cracks dry into the salt crust.
            vec2 q=p*.115+(a-.5)*1.2,id=floor(q);float e=9.,f=9.;
            for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=id+vec2(i,j);float r=length(o+.5+.42*(vec2(h21(o),h21(o+4.))*2.-1.)-q);if(r<e){f=e;e=r;}else f=min(f,r);}
            c*=1.-.24*near*smoothstep(.10,.02,f-e);
            // Evaporation pans: one long terrace of numbered colours.
            vec2 w=(p-vec2(-14.,-46.))*mat2(.970,-.243,.243,.970);
            if(w.x>-150.&&w.x<150.&&w.y<0.&&w.y>-168.){
                vec2 cell=vec2(30.,21.),g=floor(w/cell),k=abs(fract(w/cell)-.5)*cell;float edge=min(cell.x*.5-k.x,cell.y*.5-k.y);
                float n=h21(g+2.),age=clamp(-w.y/168.+(n-.5)*.55,0.,1.);
                vec3 brine=age<.36?mix(vec3(.07,.50,.56),vec3(.24,.68,.64),age*2.7):age<.66?mix(vec3(.90,.55,.47),vec3(.80,.23,.30),(age-.36)*3.3):mix(vec3(.80,.23,.30),vec3(.98,.72,.66),(age-.66)*3.);
                float rip=texture2D(tGrit,p*.05+uTime*vec2(.006,.004)).r;
                vec3 R=normalize(vec3(V.x+(rip-.5)*.10,abs(V.y),V.z));float F=.05+.75*pow(1.-max(-V.y,0.),5.);
                brine=mix(brine*(.82+.3*rip),portSky(R,0.),F*.72)+uDayC*pow(max(dot(R,uSun),0.),60.)*1.4;
                c=mix(c*1.02,brine,smoothstep(1.3,1.8,edge));
                c=mix(c,vec3(.64,.60,.54),smoothstep(1.3,1.15,edge)*smoothstep(.85,1.05,edge)*.55);
            }
            return c;
        }`,
        horizon:[1.0,.91,.78],fade:.0011,
    },
    // Crownlight at first sun. Low light finds the islands one at a time.
    'crownlight-city':{
        orb:[.40,.20,-1],
        sun:[-.80,.33,-.42],colour:[1,.70,.42],grade:[.66,1.24,.58],power:1.85,shade:.28,cool:[.38,.52,.80],fog:[.86,.66,.54],haze:.0009,far:7,gain:.70,
        ship:{key:0xffce94,keyPower:3.5,rim:0x8fb6ff,rimPower:1.5,up:0xa3bbe0,down:0x4a5a78,hemi:1.8,top:[84,116,176],mid:[250,196,150],low:[42,78,112]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.),s=max(dot(d,uSun),0.),w=max(0.,dot(normalize(d.xz),normalize(uSun.xz)));
            vec3 c=mix(mix(vec3(.78,.60,.62),vec3(1.12,.72,.40),w*w),vec3(.42,.52,.72),smoothstep(0.,.26,h));c=mix(c,vec3(.085,.175,.42),smoothstep(.18,.74,h));
            c+=uDayC*(pow(s,6.)*.26+pow(s,60.)*.55);if(full>.5)c+=vec3(1.,.8,.5)*smoothstep(.9989,.9995,s)*12.;
            // Porcelain, with the stepped crater that catches the light.
            float m=orb(d,ORB,.120);
            if(m>0.){
                float lit=smoothstep(-.18,.65,dot(orbN,normalize(vec3(-.80,.18,.42))));vec2 q=orbN.xy-vec2(-.18,.12);
                // Terraced scar with a broken, sunlit lip. Perspective
                // shortens the slope on the far side of the basin.
                vec2 rock=vec2(q.x*.91,q.y*1.26+q.x*.16);
                float r=length(rock)+.108*(fbm(q*.92)-.47);
                float bowl=1.-smoothstep(.31,.43,r);
                float facing=dot(normalize(rock+vec2(.0001)),vec2(-.73,.45));
                float shelves=.5+.5*cos(r*r*115.);
                vec3 g=vec3(.98,.93,.86)*(.67+.88*(fbm(orbN.xy*.42)-.45));
                g*=mix(1.,.75-.21*facing+.17*shelves,bowl);
                g+=vec3(.37,.31,.25)*(1.-smoothstep(.012,.068,abs(r-.4)))*max(.05,facing+.3);
                g+=vec3(.094,.085,.075)*(crater(q+vec2(.27,.53),.14)+crater(q-vec2(.59,.16),.21));
                c=mix(c,mix(c,g,.12+.88*lit),m);
            }
            vec2 k=banks(d,.012,.105,.21,.0004);
            c=mix(c,mix(vec3(.46,.42,.58),vec3(1.22,.87,.60),k.y*k.y*(3.-2.*k.y)),k.x*.90);
            float u=atan(d.x,-d.z),ci=smoothstep(.46,.68,fbm(vec2(u*.23+d.y*.5+uTime*.0004,d.y*3.1)));
            return mix(c,vec3(1.16,.78,.62),ci*.55*smoothstep(.10,.24,h)*smoothstep(.62,.34,h));
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            float near=1./(1.+D*.010);
            vec4 a=texture2D(tGrit,p*.018+uTime*vec2(.0046,.0030)),b=texture2D(tGrit,p*.061+a.r*.06-uTime*vec2(.0078,-.0058)),e=texture2D(tGrit,p*.18+b.r*.08+uTime*vec2(.016,.010));
            vec2 g=vec2(a.r-a.a+b.r-b.a,b.r-a.r+e.r-e.a)*(.28+.5*near)+vec2(e.r-.5,b.a-.5)*.45*near;
            vec3 N=normalize(vec3(g.x*.4,1.,g.y*.4)),R=reflect(V,N);R.y=abs(R.y)+.02;
            float F=min(.03+.97*pow(1.-max(dot(N,-V),0.),5.),.68);
            vec3 c=mix(mix(vec3(.010,.050,.135),vec3(.018,.155,.265),smoothstep(.40,.64,a.r*.6+b.r*.4)),portSky(R,0.),F);
            float s=max(dot(R,uSun),0.);return c+uDayC*(pow(s,190.)*8.*(.3+1.4*step(.52,e.r))+pow(s,20.)*.36);
        }`,
        horizon:[.96,.71,.56],fade:.00085,
    },
    // Boreal's bore field in driving snow. Skeld is a pale shape behind it.
    'boreal-boreal':{
        orb:[.34,.25,-1],
        sun:[.42,.60,-.42],colour:[.74,.88,1],grade:[.60,1.24,.62],power:.95,shade:.40,cool:[.42,.57,.72],fog:[.42,.54,.63],haze:.0022,far:7.5,gain:.80,
        ship:{key:0xd8ecff,keyPower:2.3,rim:0xffb478,rimPower:1.4,up:0xaecbe0,down:0x5b7a90,hemi:2,top:[110,142,168],mid:[186,206,218],low:[120,146,166]},
        sky:`
        vec3 portSky(vec3 d,float full){
            float h=max(d.y,0.);vec3 c=mix(vec3(.55,.67,.75),vec3(.205,.325,.46),smoothstep(0.,.55,h));
            float m=orb(d,ORB,.215);
            if(m>0.){float lit=smoothstep(-.3,.8,dot(orbN,normalize(vec3(.55,.55,.35)))),y=orbN.y*.9-orbN.x*.42;
                vec3 g=vec3(.62,.82,.90)*(.70+.42*texture2D(tGrit,vec2(.45,y*.14)).r+.12*texture2D(tGrit,vec2(.2,y*.5)).g);c=mix(c,mix(c*.92,g,lit*.62),m*smoothstep(.02,.22,d.y));}
            float u=atan(d.x,-d.z),f=fbm(vec2(u*.42+uTime*.0032,d.y*1.3+u*.1)),g=fbm(vec2(u*.42+uTime*.0032+.02,d.y*1.3+u*.1+.03));
            c=mix(c,mix(vec3(.235,.325,.425),vec3(.80,.88,.92),clamp(.5+(f-g)*5.,0.,1.)),smoothstep(.40,.60,f)*(.22+.5*smoothstep(.5,.1,h)));
            float drift=fbm(vec2(u*.7+uTime*.012,d.y*4.));return mix(c,vec3(.72,.80,.85),smoothstep(.17,.0,d.y)*(.45+.6*(drift-.3)));
        }`,
        ground:`
        vec3 portGround(vec2 p,vec3 V,float D){
            float a=fbm(p*.009),b=fbm(p*.045+a),r=fbm(vec2(p.x*.02+p.y*.035,p.y*.11-p.x*.05));
            vec3 c=mix(vec3(.43,.56,.67),vec3(.90,.95,.98),smoothstep(.34,.64,b*.5+r*.5));
            // Old fractures fork away under the snow.
            float k=abs(p.x*.52+p.y*.21+42.*sin(p.y*.013)+38.*(a-.5)-46.);c=mix(c,vec3(.045,.34,.56),smoothstep(7.,1.5,k)*.85);
            k=abs(p.x*.8-p.y*.42+30.*sin(p.y*.017+2.)+40.*(b-.5)+128.);c=mix(c,vec3(.06,.38,.60),smoothstep(5.,1.,k)*.75);
            float sn=fbm(vec2(p.x*.03-uTime*.05,p.y*.012));return mix(c,vec3(.86,.92,.96),smoothstep(.50,.62,sn)*.5);
        }`,
        horizon:[.62,.72,.79],fade:.0034,
    },
};

const VERT='varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const v3=a=>'vec3('+a.map(x=>x.toFixed(4)).join(',')+')';
export class Climate extends Day {
    constructor(look,port,over={}){
        const w={...WORLDS[port],...over};
        look.uniforms.uGrade={value:new T.Vector3(...(w.grade??[1,1,0]))};
        super(look,{sun:w.sun,colour:w.colour,power:w.power,sky:w.shade});
        look.surface.uniforms.uGrade=look.uniforms.uGrade;graded(look.surface);this.leaves.uniforms.uGrade=look.uniforms.uGrade;graded(this.leaves);
        const make=look.material.bind(look);look.material=(...a)=>graded(make(...a));
        this.world=w;const swap=q=>q.replaceAll('ORB',v3(w.orb??[0,1,0])).replaceAll('DUSK','vec2('+(w.dusk??[0,-1]).map(x=>x.toFixed(3)).join(',')+')');
        this.lib=COMMON+swap(w.sky);this.haze=`c=mix(c,${v3(w.horizon)},1.-exp(-D*${w.fade.toFixed(6)}));`;
        const u=look.uniforms;
        u.uWarm.value.setRGB(1,.60,.29);u.uCool.value.setRGB(...w.cool);u.uFog.value.setRGB(...w.fog);
        u.uHaze.value=w.haze;u.uFar.value=w.far;u.uGain.value=w.gain;
    }
    outdoors(scene,level=-7){
        const sky=new T.Mesh(new T.SphereGeometry(900,24,14),this.own({settings:{side:T.BackSide,depthWrite:false},
            vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
            fragmentShader:'varying vec3 vD;'+this.lib+'void main(){gl_FragColor=radiance(portSky(normalize(vD),1.));}'}));
        sky.name='planet-sky';sky.frustumCulled=false;sky.renderOrder=5;scene.add(sky);
        if(level===null)return;
        const plane=new T.PlaneGeometry(9000,9000);plane.rotateX(-Math.PI/2);
        const land=new T.Mesh(plane,this.own({settings:{depthWrite:false},vertexShader:VERT,
            fragmentShader:'varying vec3 vP;'+this.lib+this.world.ground+`
            void main(){vec3 V=vP-cameraPosition;float D=length(V);V/=D;vec3 c=portGround(vP.xz,V,D);${this.haze}gl_FragColor=radiance(c);}`}));
        land.name='planet-ground';land.position.y=level;land.frustumCulled=false;land.renderOrder=6;scene.add(land);
    }
    // Whole districts in one draw. Windows are ruled on in world metres and
    // melt into an average glow once a storey is thinner than a pixel.
    skyline(build,scene,{cell=[3.1,3.7],lit=.42,glow=1,warm=[1.35,.66,.25],cool=[.42,.86,1.15],mix=.16,up=[.3,.3,.4],edge=[.3,.2,.2],from=[-.42,.1,-.9],pane=.18}={}){
        const mesh=build.mesh(this.own({
            vertexShader:'attribute vec3 aUv;attribute vec4 aC;varying vec3 vP,vN,vU;varying vec4 vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vU=aUv;vC=aC;gl_Position=projectionMatrix*viewMatrix*w;}',
            fragmentShader:'varying vec3 vP,vN,vU;varying vec4 vC;'+this.lib+`
            void main(){
                vec3 n=normalize(vN),V=vP-cameraPosition;float D=length(V);vec3 base=vC.rgb*vC.rgb;
                float sun=max(0.,dot(n,uSun)),side=max(0.,dot(n,normalize(${v3(from)})));
                vec3 c=base*(${v3(up)}*(.62+.38*n.y)+${v3(edge)}*side+uDayC*sun*${(this.world.power*.8).toFixed(3)});
                c*=.82+.36*mist(vec2(vP.x+vP.z,vP.y)*.013+vU.z);
                if(abs(n.y)<.5&&vC.a>.02){
                    vec2 q=vec2(dot(vP.xz,vec2(n.z,-n.x))/${cell[0].toFixed(2)}+vU.z*7.,vP.y/${cell[1].toFixed(2)}),f=fract(q),id=floor(q);
                    float row=h21(vec2(id.y,floor(vU.z*91.))),h=h21(id+floor(vU.z*57.)),on=step(1.-${lit.toFixed(3)}*(.45+1.1*row),h);
                    float glass=step(${pane.toFixed(2)},f.x)*step(f.x,1.-${pane.toFixed(2)})*step(.24,f.y)*step(f.y,.80);
                    vec2 w2=fwidth(q);float far=smoothstep(.38,1.1,max(w2.x,w2.y));
                    vec3 lampC=mix(${v3(warm)},${v3(cool)},step(1.-${mix.toFixed(3)},h21(id+31.)));
                    c=mix(c,c*.42,glass*(1.-on)*(1.-far)*.8);
                    c+=lampC*(mix(glass*on*(.5+.8*h21(id+7.)),.30*${lit.toFixed(3)}*(.45+1.1*row),far))*vC.a*${glow.toFixed(2)};
                }
                ${this.haze}gl_FragColor=radiance(c);
            }`}),scene);
        mesh.name='skyline';mesh.frustumCulled=false;return mesh;
    }
    // Vehicle lights and drifting grains on straight lanes, in one draw.
    // [from, to, count, metres a second, size, colour, power]
    streams(scene,list,r){
        const n=list.reduce((k,q)=>k+q[2],0),g=new T.InstancedBufferGeometry(),a=new Float32Array(n*4),b=new Float32Array(n*4),c=new Float32Array(n*4),col=new T.Color();let k=0;
        g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
        for(const [from,to,count,speed,size,hex,power] of list){const l=Math.hypot(...to.map((v,i)=>v-from[i]));col.setHex(hex);
            for(let i=0;i<count;i++,k++){a.set([...from,(i+r(0,.7))/count],k*4);b.set([...to,speed/l],k*4);c.set([col.r,col.g,col.b,size*power>=0?size:0],k*4);c[k*4]*=power;c[k*4+1]*=power;c[k*4+2]*=power;}}
        g.setAttribute('iA',new T.InstancedBufferAttribute(a,4));g.setAttribute('iB',new T.InstancedBufferAttribute(b,4));g.setAttribute('iC',new T.InstancedBufferAttribute(c,4));g.instanceCount=n;
        const mesh=new T.Mesh(g,this.own({settings:{transparent:true,depthWrite:false,blending:T.AdditiveBlending},
            vertexShader:'attribute vec4 iA,iB,iC;uniform float uTime;varying vec2 vQ;varying vec3 vC;void main(){vQ=position.xy;float t=fract(iA.w+uTime*iB.w);vC=iC.rgb*smoothstep(0.,.04,t)*smoothstep(1.,.96,t);vec4 v=viewMatrix*vec4(mix(iA.xyz,iB.xyz,t),1.);v.xy+=position.xy*max(iC.w,-v.z*.0014);gl_Position=projectionMatrix*v;}',
            fragmentShader:'uniform float uLite;varying vec2 vQ;varying vec3 vC;void main(){float r=length(vQ);if(r>1.)discard;float e=1.-r;vec3 c=vC*(e*e*.6+pow(e,6.)*2.);gl_FragColor=vec4(uLite>.5?c*.4:c,1.);}'}));
        mesh.name='traffic-lights';mesh.frustumCulled=false;mesh.renderOrder=16;scene.add(mesh);return mesh;
    }
    // Sheets of light and vapour. Strength comes in through the gloss channel.
    beams(build,scene,colour=[1,1,1]){
        const mesh=build.mesh(this.own({settings:{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide},
            vertexShader:'attribute vec3 aUv;attribute vec4 aC;varying vec3 vP,vU;varying vec4 vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vU=aUv;vC=aC;gl_Position=projectionMatrix*viewMatrix*w;}',
            fragmentShader:'varying vec3 vP,vU;varying vec4 vC;'+COMMON+`void main(){
                float a=sin(3.14159*clamp(vU.x,0.,1.));a*=a*vC.a*(.62+.75*mist(vP.xy*.045+vec2(uTime*.006,uTime*.004)));
                vec3 c=vC.rgb*vC.rgb*${v3(colour)}*a;gl_FragColor=uLite>.5?vec4(c*.4,1.):vec4(c,1.);}`}),scene);
        mesh.name='light-shafts';mesh.renderOrder=14;mesh.frustumCulled=false;return mesh;
    }
    panes(build,scene,tint=[.30,.45,.55],dirt=.24){
        const mesh=build.mesh(this.own({uniforms:{uGlass:{value:new T.Color().setRGB(...tint)}},settings:{transparent:true,depthWrite:false,side:T.DoubleSide},
            vertexShader:'attribute vec3 aUv;varying vec3 vP,vN,vU;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vU=aUv;gl_Position=projectionMatrix*viewMatrix*w;}',
            fragmentShader:'varying vec3 vP,vN,vU;uniform vec3 uGlass;'+this.lib+`
            void main(){vec3 V=normalize(vP-cameraPosition),N=normalize(vN);if(dot(N,V)>0.)N=-N;
                float f=pow(1.-max(0.,dot(N,-V)),4.),grime=smoothstep(.48,.78,texture2D(tGrit,vU.xy*.23+vU.z).a)*texture2D(tGrit,vU.xy*vec2(.9,.16)+vU.z).g;
                vec3 R=reflect(V,N);R.y=abs(R.y);float s=max(dot(R,uSun),0.);
                vec3 c=uGlass*.5+portSky(R,0.)*(.2+f)+uDayC*pow(s,180.)*4.;float a=.07+.55*f+${dirt.toFixed(2)}*grime+.7*pow(s,180.);
                if(uLite>.5){gl_FragColor=vec4(sqrt(min(c,vec3(4.))*.25),a*.6);return;}gl_FragColor=vec4(c,min(.8,a));}`}),scene);
        mesh.name='planet-glass';mesh.renderOrder=12;return mesh;
    }
    lampShips(scene){
        const q=this.world.ship,sun=new T.DirectionalLight(q.key,q.keyPower),rim=new T.DirectionalLight(q.rim,q.rimPower);
        sun.position.copy(this.dir).multiplyScalar(40);rim.position.set(-this.dir.x*20,7,14);
        scene.add(sun,rim,new T.HemisphereLight(q.up,q.down,q.hemi));
        const W=32,H=16,px=new Uint8Array(W*H*4);
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            const e=y/(H-1)*2-1,k=Math.abs(e)**.6,far=e<0?q.low:q.top,o=(x+y*W)*4;
            for(let i=0;i<3;i++)px[o+i]=q.mid[i]+(far[i]-q.mid[i])*k;px[o+3]=255;
        }
        const env=new T.DataTexture(px,W,H);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;env.magFilter=T.LinearFilter;env.needsUpdate=true;
        scene.environment=env;scene.environmentIntensity=.75;this.env=env;this.scene=scene;
    }
}
