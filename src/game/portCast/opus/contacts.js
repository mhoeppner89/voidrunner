// Named contacts and rescued captains, drawn after their dialogue portraits.
// contactProfile(id) returns the person for barFigure plus the fitted head
// and tailoring hooks, or undefined for anybody without a sheet here.
//   face, skinMap, faceOptions   options for buildHead in head.js
//   dressHead(b,shell,face)      hair, whiskers, headwear on the scalp
//   dressBody(b,skin)            the whole clothed torso, replaces base.dress
import {K,paint,tint,smooth} from '../../opusHelixKit.js';
import {CAPTAIN_RIGS} from '../../barRegulars.js';
import {BLACK,shades,cap,groom,combed,away,toward,sweep,tail,pulled,wisps,bun,plait,bob,curls,puff,afro,cornrows,locs,lock,whiskers,fullBeard,reshaped} from './contactHair.js';
import {ballcap,beanie,goggles,headband,headset,earpiece,templePlate,studs,rings,hoops,spectacles,visor,scar,tailored,patch,pin,radio,pens,stripe,scarf,phones,choker,steel,brass,iron} from './contactGear.js';

const {abs}=Math,PI2=Math.PI/2;
// Reshape the lower face and nose. The eyes, scalp and throat stay fixed, so
// the lids, hair and collar keep their fit.
const shape=({jaw=0,chin=0,cheek=0,nose=0,bridge=0,brow=0}={})=>(x,y,z)=>{
    const k=abs(x),front=smooth(-.015,.045,z);
    const low=smooth(-.030,-.066,y)*smooth(-.122,-.098,y),mid=smooth(.002,-.022,y)*smooth(-.062,-.034,y)*smooth(.026,.050,k);
    const end=smooth(-.074,-.098,y)*smooth(-.128,-.106,y)*front,tip=smooth(-.046,-.034,y)*smooth(.004,-.016,y)*smooth(.026,.010,k)*smooth(.07,.09,z);
    const ridge=smooth(.040,.024,y)*smooth(.004,.014,y)*smooth(.058,.040,k)*smooth(.05,.075,z);
    return [x*(1+jaw*low*smooth(.018,.045,k)+nose*tip)+Math.sign(x)*cheek*mid,y-chin*end,z+bridge*tip+brow*ridge+chin*.25*end];
};
const SILVER=shades(0x777d88,0xc9d3de,0x343a45),GREY=shades(0x4a4d55,0x8f98a4,0x1b1d24),PEPPER=shades(0x2b2d35,0x858d99,0x101218),
    BROWN=shades(0x4a2f20,0x8f6240,0x1c110c),SAND=shades(0x7a5532,0xc49358,0x33200f),AUBURN=shades(0x6b2a17,0xc05c2c,0x280e08),
    RED=shades(0x7e1419,0xd23a30,0x2c0609),BLOND=shades(0xb08b45,0xe9cf86,0x5a421c),INK=shades(0x1c1614,0x5c4a42,0x0a0707);

// A short sweep above each ear, with a continuous underlayer at the nape.
function silverSides(b,s,tone,volume){
    const dark=tint(tone[1],.60);
    b.sheet(32,6,(u,v)=>{
        const az=72+216*u,back=smooth(62,126,180-abs(az-180));
        const el=7-34*back+(8+34*back)*v;
        return [...s(az,el,volume*.006*Math.sin(Math.PI*v)*smooth(0,.12,Math.min(u,1-u))-.002),dark];
    },dark,true);
    groom(b,s,tone,{seed:62,gap:9,len:.052,width:.009,lift:[-1,8*volume,10*volume,4],
        flow:toward(0,-.28,-1),where:(az,el)=>abs(az)>58&&el<21,steps:5,bend:.16});
}
// Recurring cuts.
const crew=(tone,{lift=6,grey}={})=>(b,shell)=>{
    afro(b,shell,tone,{lift,side:.30,rough:.42,streaks:grey&&((az,el,r)=>el<30&&abs(az)>50&&r()>.35?grey:tone)});
    groom(b,shell,tone,{seed:5,gap:11,len:.026,lift:[-1,lift,lift+1.5],width:.0042,flow:away([0,.80,-.6]),where:(az,el,h)=>h>6&&el>28,layers:1,steps:3,bend:.2,thick:.18});
};
// Tapered sides under short standing hair.
const spiked=(tone,{tall=22,lean=[0,.35,.5],sides=tone,seed=13,len=.026}={})=>(b,shell)=>{
    afro(b,shell,sides,{lift:tall*.30,side:.30,rough:.45,seed});
    groom(b,shell,tone,{seed,gap:13,len,lift:t=>-2+tall*t**.75,width:.0090,flow:toward(...lean),where:(az,el)=>el>33,layers:2,steps:6,bend:.25,streak:[.2,.8],thick:.30});
};
// Layered hair that falls from the crown toward the face.
const layered=(tone,{len=.052,fringe=.030,lift=[-1,7,8.5,5],seed=17,gap=12,sides=tone}={})=>(b,shell)=>{
    cap(b,shell,sides[1],{lift:5,side:.6,grain:.2});
    groom(b,shell,sides,{seed:seed+2,gap,len:len*1.0,lift:[-2,5,5,1],width:.0085,flow:toward(0,-1,-.25),where:(az,el)=>el<36&&abs(az)>46,layers:2,steps:5});
    groom(b,shell,tone,{seed,gap,len:(az,el)=>abs(az)<55&&el<62?fringe:len*1.45,lift,width:.0092,flow:away([.10,.84,-.5]),where:(az,el)=>el>26,layers:2,steps:7,bend:.18,streak:[.2,1]});
};
// Waves combed back from the forehead to the nape.
const backswept=(tone,{len=.085,lift=[-1,12,14,8],lean=.25,seed=37,gap=12.5}={})=>(b,shell)=>{
    cap(b,shell,tint(tone[1],.6),{lift:8,side:.7});
    groom(b,shell,tone,{seed,gap,len:len*1.15,lift,width:.0120,flow:(d,t)=>[lean+.2*Math.sin(d[0]*30),d[2]>0?.25:-.9,-1],layers:2,steps:9,bend:.24,streak:[.25,1]});
};

const people={};
function add(ids,p){for(const id of [].concat(ids))people[id]=p;}
// rig selects posture. Men use docker, lane-patron or drifter; women crew or
// stock-traffic, whose torso is cut on the pilot's measurements.
function man(face,o){return {rig:'docker',face,skinMap:'man',...o};}
function woman(face,o){return {rig:'crew',face,skinMap:'woman',...o};}

// ---- Portrait cast -------------------------------------------------------
add('captain-dorne',man('man',{skin:0xb8794c,hair:0x1c1a1e,coat:0x1c2a44,trim:0x9ba3ae,style:'crest',outfit:'officer',
    fit:{jaw:.05,brow:.0015},look:{scalp:.92,frown:.16,smirk:.1,beard:.35},
    head(b,s,f){spiked(shades(0x1d1d24,0x59626f,0x0a0a0e),{tall:19,sides:GREY})(b,s);whiskers(b,f,INK,{cut:'vandyke',length:.015});},
    cut:{collarPaint:0x182338,edge:0x8b94a0,edgeKind:K.metal,shirt:0x1a2236,open:.10,straps:[-1,1],strapMark:0xc07a34,extra:[patch(-.72,1.13,.030,.034,0x8b94a0)]}}));
add('devi-castor',man('amos',{rig:'drifter',skin:0xb67a4a,hair:0x6f6a64,coat:0x243f6d,trim:0xc59a52,style:'watchcap',outfit:'rigging',
    fit:{jaw:-.03,chin:.004,cheek:.001,nose:.05},look:{scalp:.75,frown:.10,eye:2},
    head(b,s,f){groom(b,s,GREY,{seed:6,gap:9,len:.020,lift:[-1,3.5,3],width:.0050,flow:toward(0,-1,-.4),where:(az,el)=>abs(az)>48&&el<24,layers:1,steps:4});ballcap(b,s,{cloth:0x5b5a4c,stitch:0x77735f});whiskers(b,f,INK,{cut:'tuft',length:.022});},
    cut:{collarPaint:0x223a63,lining:0x17243c,edge:0xb88a42,shirt:0x41434a,vee:.055,open:.24,lapel:.34,straps:[-1,1],strap:0x6e4a2a,metal:brass,extra:[pens(.66,1.215,[0x9aa0a8,0x9aa0a8])]}}));
add('doctor-ames',woman('suki',{skin:0xb87c4e,hair:0x14161e,coat:0x20242c,trim:0x1f8088,style:'bob',outfit:'officer',
    fit:{cheek:.001},look:{scalp:.9,raise:[1.1,.9],smirk:.12},
    head(b,s){sweep(b,s,BLACK,{side:1,part:35,height:25,end:[-62,-92],forehead:.9,seed:61});studs(b,steel);
        wisps(b,BLACK,[[[-.074,.030,.030],[-.082,.006,.022],[-.081,-.022,.024],[-.077,-.042,.029]]],.0050);},
    cut:{female:true,yoke:0x1f6f78,collarPaint:0x1b1f27,lining:0x14171d,edge:0x3a414d,edgeKind:K.leather,shirt:0x1f7f88,vee:.070,open:.20,lapel:.30,extra:[patch(-.72,1.262,.052,.050,0xd9d4c4,{emblem:'cross',l:.040})]}}));
add('ivo-senn',man('man',{rig:'lane-patron',skin:0xb87846,hair:0x181519,coat:0x1c5566,trim:0x3fc4cf,style:'crest',outfit:'flight',
    fit:{jaw:-.02,chin:.002},look:{scalp:.9,raise:[1.1,1],eye:2},
    head(b,s){sweep(b,s,INK,{side:1,part:44,height:32,end:[-40,-78],seed:67,flick:.012});headband(b,s,{colour:0x47c6d4});},
    cut:{collarPaint:0x18495a,lining:0x123440,edge:0x3f8f9e,edgeKind:K.leather,shirt:0x17191f,vee:.045,open:.20,wide:.26,straps:[-1,1],strap:0x20242b,strapMark:0x47c6d4,extra:[stripe([[-1.02,1.20],[-.94,1.08]],0x47c6d4),radio(.92,1.13)]}}));
add('kes-ali',man('gage',{rig:'lane-patron',skin:0x9a5f38,hair:0x141216,coat:0x6b4526,trim:0xb58242,style:'shaved',outfit:'bomber',
    fit:{jaw:.03,nose:-.05},look:{scalp:1,frown:.12},
    head(b,s,f){afro(b,s,shades(0x17141a,0x403c48,0x09080b),{lift:8,side:.20,rough:.6});whiskers(b,f,INK,{cut:'vandyke',length:.014});},
    cut:{collarPaint:0x5d3b20,lining:0x2a2019,edge:0xa87a3e,shirt:0x234a78,vee:.060,open:.28,lapel:.34,shoulder:0x28466f,rivets:true,metal:brass}}));
add('linh-sorel',woman('woman',{rig:'stock-traffic',skin:0xc48a5c,hair:0x5a3420,coat:0x1c3c6c,trim:0x9aa5b2,style:'bun',outfit:'flight',
    look:{scalp:.78,lift:.3},fit:{jaw:-.02},
    head(b,s){const t=shades(0x553220,0xa9693d,0x23130b);pulled(b,s,t,{part:12,lift:12,knot:[0,-.012,-.110]});bun(b,t,[0,-.018,-.112],.028);
        wisps(b,t,[[[.066,.050,.048],[.080,.018,.044],[.079,-.026,.040],[.083,-.070,.034]],[[-.066,.050,.048],[-.080,.010,.040],[-.077,-.034,.036]]]);},
    cut:{female:true,collarPaint:0x1b355f,lining:0x15294a,edge:0x47919c,edgeKind:K.leather,shirt:0x7b8088,vee:.085,open:.22,wide:.30,straps:[-1],strap:0x4a4f59,extra:[stripe([[.70,1.09],[.98,1.10]],0x3f9d94,.0060),stripe([[.70,1.070],[.98,1.080]],0x3f9d94,.0060),stripe([[1.0,1.37],[1.25,1.20]],0x9aa5b2,.0040)]}}));
add('oskar-brill',man('gage',{rig:'docker',skin:0xa96a40,hair:0x1a1514,coat:0x1f2b45,trim:0xc07a28,style:'watchcap',outfit:'rigging',
    fit:{jaw:.05,brow:.001},look:{scalp:.9,beard:1.35,frown:.28},
    head(b,s,f){ballcap(b,s,{cloth:0x26354f,brim:0x2c3a52,stitch:0xb07f3d});whiskers(b,f,INK,{length:.021});
        groom(b,s,INK,{seed:6,gap:9,len:.018,lift:[-1,3,3],width:.0050,flow:toward(0,-1,-.4),where:(az,el)=>abs(az)>48&&el<20,layers:1,steps:4});},
    cut:{yoke:0xa9681f,collarPaint:0x9c5f1e,lining:0x22314e,edge:0xc58a3c,shirt:0x1b1e26,open:.10,straps:[-1,1],strap:0x262a33,metal:brass,panel:(a,y)=>y>1.30||abs(a)<.34&&y>1.10?0xa9681f:null}}));
add('ren-iverson',man('man',{rig:'docker',skin:0xb9794b,hair:0x17161b,coat:0x1b2843,trim:0xc58a2c,style:'watchcap',outfit:'rigging',
    fit:{jaw:.04},look:{scalp:.95,frown:.15},
    head(b,s){ballcap(b,s,{cloth:0x18233a,brim:0xc48a2a,band:0xc48a2a,stitch:0x2b3a58,visor:.050});headset(b,s,{side:1,boom:false,band:false,colour:0x22262e});},
    cut:{collarPaint:0x1d2b47,lining:0x141d30,edge:0x53617a,edgeKind:K.leather,shirt:0x24262e,open:.16,wide:.28,straps:[-1,1],strap:0x4d3524,strapMark:0xc48a2a,extra:[radio(-.62,1.17),stripe([[.66,1.10],[.96,1.105]],0xc48a2a,.0058)]}}));
add('sana-kell',woman('suki',{rig:'stock-traffic',skin:0xcb9365,hair:0xa81f22,coat:0x572d1f,trim:0xb58242,style:'crest',outfit:'bomber',
    fit:{jaw:-.02,cheek:.0015},look:{scalp:.62,smirk:.35,raise:[1.2,.8],eye:1},
    head(b,s){sweep(b,s,RED,{side:1,part:33,height:36,drop:[-.052,-.030],seed:73,front:56,back:-70});rings(b,-1);},
    cut:{female:true,leather:true,collar:'fleece',fleece:0xb9a47a,lining:0x3d2016,edge:0x8a5a30,shirt:0x4a4a2e,vee:.105,open:.42,wide:.30,straps:[-1],strap:0x33231a,belt:0x3a271b,metal:brass,extra:[pens(-.62,1.205,[0xaeb4bb,0xaeb4bb,0xb5702c])]}}));
add('tovik',man('amos',{rig:'drifter',skin:0xc58c60,hair:0xc7a050,coat:0x1e1c22,trim:0x8a6236,style:'bob',outfit:'bomber',
    fit:{jaw:.05,brow:.0015},look:{scalp:.55,grey:true,beard:1.2,frown:.22,eye:1},
    head(b,s,f){bob(b,s,BLOND,{part:-10,ends:[-.066,-.094],lift:11,fringe:1,seed:27,flare:.006});whiskers(b,f,shades(0xa88748,0xd9c08a,0x5e4a26),{length:.016,whisk:1.1});
        scar(b,f,[[.040,.062],[.044,.040],[.047,.024]],{colour:0xa3352a,r:.0014});scar(b,f,[[.050,-.018],[.053,-.034],[.050,-.046]],{colour:0xa3352a,r:.0012});},
    cut:{leather:true,collarPaint:0x26232a,lining:0x15151a,edge:0x8a6236,shirt:0x1b2438,open:.14,straps:[-1,1],strap:0x2b2422,metal:steel}}));
add('yara-tan',woman('woman',{rig:'crew',skin:0xc98f60,hair:0x8c3a1c,coat:0x1c2f5c,trim:0xb99255,style:'braid',outfit:'officer',
    look:{scalp:.75,smirk:.25,warmth:.2,eye:1,extras:visor(0x35cfd6)},
    head(b,s){const t=AUBURN;pulled(b,s,t,{part:0,lift:17,knot:[-.012,-.004,-.104],wide:1.15});
        plait(b,[[-.012,-.004,-.108],[-.048,-.036,-.094],[-.084,-.078,-.048],[-.092,-.128,.010],[-.082,-.186,.052]],.0165,t,{turns:5,tie:brass});
        wisps(b,t,[[[.062,.056,.054],[.082,.024,.046],[.079,-.020,.046],[.086,-.062,.036]],[[.060,.058,.050],[.085,.010,.036],[.084,-.046,.030]],[[-.064,.052,.050],[-.082,.010,.044],[-.080,-.036,.042]]]);},
    cut:{female:true,collarPaint:0x5a2130,lining:0x4c1c2a,edge:0xb08a4e,shirt:0x1b2446,vee:.070,open:.20,lapel:.38,lapelPaint:0x1e3365,metal:brass,extra:[pin(-1.05,1.40,'bars',0x9aa5b2)]}}));
add('juno-rell',woman('cass',{rig:'crew',skin:0x8a5434,hair:0x141216,coat:0x1b1e27,trim:0xb5702c,style:'coils',outfit:'rigging',
    look:{scalp:1,smirk:.3,raise:[1.2,.8],eye:2},fit:{cheek:.001},
    head(b,s){const t=shades(0x18161c,0x55576a,0x09080b),c=shades(0x5e2a18,0xb0552a,0x200d07);afro(b,s,t,{lift:12,side:.35});
        curls(b,s,t,{seed:3,gap:12,size:.0085,lift:13,layers:1,low:16,where:(az,el)=>el>44,streaks:(az,el,r)=>az>12&&az<70&&el<72&&r()>.35?c:t});studs(b,steel);},
    cut:{female:true,leather:true,edge:0xc07a34,collarPaint:0x20242d,lining:0x15171e,shirt:0x1a1b21,vee:.085,open:.26,wide:.24,straps:[-1,1],strap:0x14161b,extra:[choker]}}));
add('merrit-voss',man('amos',{rig:'drifter',skin:0xb77c52,hair:0x6f6e70,coat:0x2c3142,trim:0x8a6236,style:'crest',outfit:'rigging',
    fit:{jaw:.03,chin:.002,nose:.06},look:{scalp:.7,grey:true,beard:1.25,frown:.20,eye:2},
    head(b,s,f){spiked(shades(0x5a5653,0xb9b2a6,0x25221f),{tall:23,lean:[.1,.3,.35],seed:43,len:.030})(b,s);goggles(b,s,{el:31,round:false,rim:iron,strap:0x33261d});
        whiskers(b,f,shades(0x5b5854,0xa29d94,0x2b2826),{length:.009});scar(b,f,[[-.026,.050],[-.030,.036],[-.029,.026]],{colour:0x7a3a2a});},
    cut:{collarPaint:0x2f3546,edge:0x5d6376,edgeKind:K.leather,shirt:0x17191e,vee:.045,open:.18,wide:.28,straps:[-1,1],strap:0x4b3323,metal:brass}}));
add('leon-vale',man('man',{rig:'lane-patron',skin:0xc08a5c,hair:0x17181e,coat:0x1b2848,trim:0xc09a55,style:'officer',outfit:'officer',
    fit:{jaw:-.01,cheek:.001},look:{scalp:.92,smirk:.15,warmth:.15,eye:2},
    head(b,s){sweep(b,s,BLACK,{side:1,part:33,height:21,end:[-48,-84],seed:47,wide:1.1});},
    cut:{collar:'band',tall:.062,collarPaint:0x1d2b4c,lining:0x14203a,edge:0xb58f4c,shirt:0xd9d2c2,vee:0,roll:0xd9d2c2,rollHeight:.074,pockets:false,belt:0x1b2230,metal:brass,extra:[stripe([[.02,1.33],[.62,1.38],[1.0,1.40]],0xb58f4c,.0026),stripe([[-.02,1.33],[-.62,1.38],[-1.0,1.40]],0xb58f4c,.0026),pin(.20,1.315,'bars'),pin(.24,1.235,'bars')]}}));
add('sela-orrin',woman('cass',{rig:'stock-traffic',skin:0x7d4a2d,hair:0x100e12,coat:0x21406e,trim:0xc09a55,style:'officer',outfit:'officer',
    look:{scalp:1,frown:.14,eye:2},
    head(b,s){afro(b,s,shades(0x141217,0x3c3a46,0x08070a),{lift:14,side:.42});},
    cut:{female:true,collar:'band',tall:.066,collarPaint:0x234478,edge:0xb9c0ca,edgeKind:K.metal,shirt:0x1b2f52,shoulder:0x9aa2ae,pockets:false,belt:0x1c2434,extra:[pin(0,1.300,'wings',0xc99a48)]}}));
add('tomas-quin',man('man',{rig:'docker',skin:0xb97e50,hair:0x16141a,coat:0x263752,trim:0x8b8f98,style:'crest',outfit:'bomber',
    fit:{cheek:.001},look:{scalp:.9,smirk:.3,warmth:.2,beard:.12,eye:2},
    head(b,s,f){const t=BLACK;backswept(t,{len:.056,lift:[-1,12,16,11],lean:.55,seed:53,gap:12})(b,s);
        for(let i=0;i<5;i++)wisps(b,t,[[[-.028+.017*i,.070,.072],[-.030+.018*i,.075,.088],[-.026+.019*i+.004*(i%2),.053,.095],[-.017+.018*i,.045-.006*(i%2),.091]]],.0052);
        whiskers(b,f,INK,{cut:'tuft',length:.010});whiskers(b,f,INK,{cut:'moustache',whisk:1});earpiece(b,1,{colour:iron});},
    cut:{collarPaint:0x2c405f,edge:0x56657f,edgeKind:K.leather,shirt:0x6f2a22,vee:.070,open:.24,wide:.28,straps:[-1],strap:0x5c5a3a}}));
add('arden-kai',woman('pearl',{rig:'crew',skin:0xc08a62,hair:0x8b919c,coat:0x2c2f33,trim:0xb5532a,style:'bob',outfit:'rigging',
    fit:{jaw:.02,cheek:.001},look:{scalp:.6,grey:true,frown:.10,eye:2},
    head(b,s){bob(b,s,SILVER,{part:22,ends:[-.080,-.088],tuck:1,fringe:-1,lift:13,seed:83});studs(b,steel,[1]);},
    cut:{female:true,collarPaint:0x303338,lining:0x1b1d21,edge:0x4e525a,edgeKind:K.leather,shirt:0x1a1c20,vee:.050,open:.18,wide:.28,shoulder:0x57534b,shoulderSide:1,straps:[-1,1],strap:0x22252a,extra:[patch(.70,1.285,.034,.026,0xc0481f,{l:.046})]}}));
add('mira-kest',woman('suki',{rig:'stock-traffic',skin:0xc08a64,hair:0x12141c,coat:0x23252d,trim:0x1f7f9c,style:'bob',outfit:'officer',
    fit:{jaw:-.03},look:{scalp:.92,smirk:.32,raise:[.9,1.2],eye:1},
    head(b,s){bob(b,s,BLACK,{part:-20,ends:[-.096,-.080],tuck:-1,fringe:1,lift:14,seed:89,flare:.004});templePlate(b,s,-1);studs(b,steel,[-1]);},
    cut:{female:true,tall:.070,flare:.026,collarPaint:0x1b6784,lining:0x185a74,edge:0xaab3bd,edgeKind:K.metal,shirt:0x1a1c22,vee:.095,open:.22,lapel:.42,lapelPaint:0x282b34,pockets:false}}));
add('bram-tel',man('gage',{rig:'docker',skin:0x7a4a2c,hair:0x1a1514,coat:0x2b2d33,trim:0xb5602a,style:'shaved',outfit:'rigging',
    fit:{jaw:.02},look:{scalp:.48,frown:.12,beard:.2,eye:2},
    head(b,s,f){whiskers(b,f,INK,{cut:'vandyke',length:.016});},
    cut:{collar:'ring',edge:0x8f98a4,edgeKind:K.metal,shirt:0x1c1e23,roll:0x1b1d22,straps:[-1,1],strap:0x24272d,strapMark:0x8f98a4,extra:[stripe([[-1.10,1.33],[-.56,1.12],[-.52,.99]],0xa9592a,.0042),stripe([[1.10,1.33],[.56,1.12],[.52,.99]],0xa9592a,.0042)]}}));
add('vesh-orr',woman('pearl',{rig:'crew',skin:0x86512f,hair:0x26232a,coat:0x26242a,trim:0xb58242,style:'braid',outfit:'bomber',
    fit:{jaw:-.02,cheek:.002},look:{scalp:.55,smirk:.28,raise:[.9,1.25],eye:2},
    head(b,s){const t=shades(0x201d24,0x6d6a76,0x0a090c),g=shades(0x55555e,0xb0b4bd,0x24242a);cornrows(b,s,t,{rows:7,reach:33,end:[0,-.02,-.100],streaks:i=>i%3===1?g:t});
        bun(b,t,[0,-.022,-.104],.020);
        for(let i=0;i<6;i++){const k=i-2.5,o=k*.013;plait(b,[[o*.6,-.026,-.110],[o*1.6+(i>3?.030:0),-.085,-.106],[i>3?.090+.010*(i-4):o*2.6,-.142,i>3?-.038:-.108],[i>3?.094+.012*(i-4):o*3,-.205,i>3?.040:-.112]],.0068,i%3===1?g:t,{turns:8,tie:brass,taper:.8,tail:.012});}rings(b,1);studs(b,brass,[-1]);},
    cut:{female:true,leather:true,collarPaint:0x5c1f2a,lining:0x4c1a24,edge:0xb58242,shirt:0x1b1a1e,vee:.02,roll:0x222126,open:.26,lapel:.52,lapelPaint:0x5c1f2a,shoulder:0x2e2b31,pockets:false,metal:brass}}));
add('nara-quill',woman('woman',{rig:'stock-traffic',skin:0xa56b43,hair:0x15151c,coat:0x24232a,trim:0x5e2a3f,style:'bun',outfit:'wrap',
    look:{scalp:.9,frown:.12,eye:2},fit:{jaw:-.01},
    head(b,s){const t=BLACK;pulled(b,s,t,{part:-8,lift:14,knot:[0,.004,-.108],seed:29});bun(b,t,[0,.002,-.114],.031,8);
        wisps(b,t,[[[.052,.066,.058],[.078,.036,.056],[.084,-.006,.050],[.078,-.044,.052],[.088,-.086,.044]],[[.056,.062,.054],[.086,.016,.042],[.089,-.030,.036],[.082,-.070,.034]],[[-.056,.062,.056],[-.080,.022,.050],[-.078,-.022,.048],[-.086,-.060,.040]],[[-.030,.072,.070],[-.056,.056,.074],[-.074,.028,.064]]],.0042);studs(b);},
    cut:{female:true,leather:true,edge:0x8a6236,shirt:0x1b1c22,open:.12,collarPaint:0x26252c,metal:brass,extra:[scarf(0x5c2638,{side:1})]}}));
add('kellan-rusk',man('gage',{rig:'docker',skin:0xb0744a,hair:0x2a2a2f,coat:0x1c1e25,trim:0x7a2420,style:'shaved',outfit:'bomber',
    fit:{jaw:.07,brow:.002,nose:.05},look:{scalp:.75,beard:.62,frown:.38,squint:.12,eye:2},
    head(b,s,f){crew(shades(0x26262c,0x5c5f68,0x0f0f12),{lift:4,grey:GREY})(b,s);scar(b,f,[[-.004,.006],[.004,-.004],[.009,-.012]],{colour:0x7a3426});},
    cut:{leather:true,collarPaint:0x22242c,edge:0x6a6f7a,edgeKind:K.metal,shirt:0x17181d,open:.08,straps:[-1,1],strap:0x691f1d}}));
add('mara-jen',woman('pearl',{rig:'crew',skin:0xc38d62,hair:0x4a4d54,coat:0x3e3526,trim:0xa9803f,style:'officer',outfit:'rigging',
    fit:{jaw:.03,cheek:.002},look:{scalp:.7,smirk:.25,warmth:.3,grey:false,eye:2},
    head(b,s){layered(shades(0x3a3d45,0x969fab,0x15171c),{len:.046,fringe:.040,lift:[-1,8,11,9],seed:97,sides:SILVER})(b,s);studs(b,steel);},
    cut:{female:true,collarPaint:0x463c2b,lining:0x2a251c,edge:0x6d5c3c,edgeKind:K.leather,shirt:0x4a4c4a,vee:.070,open:.22,lapel:.30,straps:[-1],strap:0x4a3a26,metal:brass}}));
add('dax-hollis',man('gage',{rig:'drifter',skin:0x7c4b2e,hair:0x1f1a18,coat:0x322820,trim:0xb5743a,style:'shaved',outfit:'bomber',
    fit:{jaw:.03},look:{scalp:.10,beard:1.35,warmth:.15,smirk:.15,eye:2},
    head(b,s,f){goggles(b,s,{el:35,round:true});whiskers(b,f,INK,{length:.013});whiskers(b,f,shades(0x57514d,0xa8a098,0x25211f),{cut:'tuft',length:.018,seed:4});},
    cut:{leather:true,collarPaint:0x3a2d23,edge:0x7d5835,shirt:0x1c191a,open:.10,shoulder:0x5c4128,rivets:true,belt:0x5c4128,metal:brass,extra:[patch(-.72,1.150,.080,.018,0x6e4c2c,{kind:K.leather}),patch(.72,1.150,.080,.018,0x6e4c2c,{kind:K.leather})]}}));
add('rhea-sol',woman('woman',{rig:'crew',skin:0xb5784e,hair:0x1f1718,coat:0x9c431d,trim:0x8a5a34,style:'braid',outfit:'rigging',
    fit:{cheek:.001},look:{scalp:.60,smirk:.35,warmth:.28,eye:2},
    head(b,s){const t=shades(0x241a1b,0x6e4b40,0x0d0909);sweep(b,s,t,{side:1,part:36,height:27,drop:[-.060,-.066],seed:101,wide:1.1});
        plait(b,[[.076,-.030,-.052],[.096,-.074,-.028],[.104,-.124,.022],[.098,-.180,.066],[.092,-.238,.084]],.0185,t,{turns:5,tie:brass,tail:.030});headset(b,s,{side:-1,boom:true});},
    cut:{female:true,yoke:0x2b2b33,collarPaint:0xa4481f,lining:0x7d3517,edge:0x3b3a42,edgeKind:K.leather,shirt:0x1f222b,vee:.040,open:.20,wide:.24,straps:[-1,1],strap:0x26272d}}));
add('dr-elin-saye',woman('pearl',{rig:'stock-traffic',skin:0x9f6641,hair:0xb9c0cc,coat:0xd4d2ca,trim:0x8fa0b6,style:'coils',outfit:'officer',
    fit:{jaw:-.03,cheek:.002},look:{scalp:.55,grey:true,frown:.05,eye:2},
    head(b,s){const t=shades(0x9aa1b0,0xe4eaf4,0x4b5264);curls(b,s,t,{seed:7,gap:13,size:.0185,lift:15,layers:2,low:-2,hang:.004});studs(b,steel);},
    cut:{female:true,tall:.066,collarPaint:0xe0ded6,lining:0xb9b8b2,edge:0x8f98a6,edgeKind:K.cloth,shirt:0x1c2f55,roll:0x1d3159,vee:.01,open:.26,wide:.30,pockets:false,belt:0x23314c,extra:[b=>b.box(0,1.418,.098,.010,.034,.008,brass,.002)]}}));
add(['pavel-orn','paul'],man('man',{rig:'drifter',skin:0xc48c62,hair:0x7a5532,coat:0x9b978c,trim:0x2e6aa8,style:'crest',outfit:'rigging',
    fit:{jaw:.01,chin:.002},look:{scalp:.6,beard:1.25,smirk:.2,warmth:.32,lift:.3,eye:1},
    head(b,s,f){backswept(SAND,{len:.080,lift:[-1,13,16,10],lean:.30,seed:37})(b,s);whiskers(b,f,shades(0x5c3d24,0xa87a4a,0x2a1a0e),{length:.014});
        wisps(b,SAND,[[[-.070,.036,.040],[-.082,.006,.028],[-.084,-.026,.018],[-.080,-.048,.016]],[[.070,.036,.040],[.082,.006,.028],[.084,-.026,.018],[.080,-.048,.016]]],.0062);},
    cut:{yoke:0x4a4b4c,collarPaint:0x2a62a0,lining:0x24568e,edge:0x2f6fae,edgeKind:K.cloth,shirt:0x1b1c21,roll:0x202127,open:.20,wide:.26,straps:[-1,1],strap:0x35302c,metal:steel,extra:[phones()]}}));
add('tessa-rye',woman('cass',{rig:'crew',skin:0x8a5432,hair:0x1c191d,coat:0xc9c6be,trim:0x2f96a0,style:'coils',outfit:'officer',
    fit:{jaw:.02},look:{scalp:.95,frown:.06,warmth:.12,eye:2},
    head(b,s){const t=shades(0x211e24,0x56535e,0x0c0b0e),w=shades(0x9a9ca4,0xe3e6ec,0x55565e);curls(b,s,t,{seed:15,gap:9.5,size:.0095,lift:17,layers:2,low:0,streaks:(az,el,r)=>az<-22&&az>-78&&el>4&&el<58&&r()>.25?w:t});studs(b);},
    cut:{female:true,tall:.058,collarPaint:0xd2cfc7,lining:0xaeaca6,edge:0x2f96a0,edgeKind:K.cloth,shirt:0x1f3d6b,vee:.055,open:.24,wide:.28,pockets:false,belt:0x2b3a52,extra:[(b,{at})=>{b.at(...at(.52,1.285,.042),()=>{b.box(0,0,0,.032,.040,.012,iron,.004);b.box(0,.004,.007,.020,.016,.002,paint(0x54dfff,K.glow,.4,1.0),0);},.5);b.tube([at(.52,1.262,.040),at(.62,1.222,.038),at(.78,1.250,.036)],.0018,5,paint(0x2f96a0,K.leather,.3),undefined,1,4);}]}}));
add('soren-vek',man('amos',{rig:'docker',skin:0xb98058,hair:0x24242a,coat:0x23262d,trim:0x3f7396,style:'shaved',outfit:'wrap',
    fit:{jaw:.05,cheek:.002,brow:.001},look:{scalp:.85,beard:.30,frown:.22,squint:.10,eye:2},
    head(b,s,f){crew(shades(0x222329,0x5e6672,0x0d0d10),{lift:6,grey:GREY})(b,s);whiskers(b,f,INK,{cut:'tuft',length:.008});whiskers(b,f,INK,{cut:'moustache',whisk:.9});scar(b,f,[[-.055,-.018],[-.048,-.036],[-.046,-.052]],{colour:0x7a4630});},
    cut:{collar:'hood',fleece:0x2c5470,fleeceSize:.022,lining:0x24465e,edge:0x3f6f90,edgeKind:K.leather,shirt:0x17191e,roll:0x1b1e25,straps:[-1,1],strap:0x1b1d23,strapMark:0x3a6c90}}));
add('aya-north',woman('woman',{rig:'crew',skin:0xcf9d72,hair:0x16141a,coat:0x1f4270,trim:0x9a927e,style:'braid',outfit:'flight',
    fit:{jaw:-.04,nose:-.06},look:{scalp:.88,warmth:.05,eye:2},
    head(b,s){const t=shades(0x17161d,0x4f566a,0x08070b);pulled(b,s,t,{part:5,lift:9,knot:[-.010,-.030,-.100],seed:31});
        plait(b,[[-.012,-.032,-.104],[-.056,-.060,-.086],[-.092,-.096,-.044],[-.108,-.146,-.006],[-.106,-.206,.018]],.0175,t,{turns:5,tail:.028});
        wisps(b,t,[[[.040,.072,.062],[.070,.046,.062],[.080,.004,.052],[.076,-.044,.050]],[[.046,.070,.058],[.080,.030,.050],[.085,-.018,.042],[.080,-.064,.040]],[[-.042,.070,.062],[-.071,.044,.060],[-.080,-.002,.050],[-.076,-.050,.048]]],.0044);},
    cut:{female:true,tall:.066,collarPaint:0x8f897a,lining:0x827c6e,edge:0x33578a,edgeKind:K.cloth,shirt:0x1a2f50,roll:0x1c3254,open:.0,shoulder:0x9a927e,pockets:false,extra:[pin(.42,1.255,'gear',0x5f6670)]}}));
add('halden-ree',man('gage',{rig:'drifter',skin:0x74462c,hair:0xc2bfb8,coat:0x24375a,trim:0xb9a47a,style:'watchcap',outfit:'wrap',
    fit:{jaw:.04,nose:.08},look:{scalp:.7,grey:true,beard:1.2,frown:.12,warmth:.1,eye:2},
    head(b,s,f){beanie(b,s,{cloth:0x25324a});const t=shades(0x9d9a94,0xdedbd3,0x55524e);groom(b,s,t,{seed:6,gap:9,len:.020,lift:[-1,4,4],width:.0054,flow:toward(0,-1,-.3),where:(az,el)=>abs(az)>46&&el<22,layers:1,steps:4});whiskers(b,f,t,{length:.026,whisk:1.15});},
    cut:{collar:'hood',fleece:0xb8a988,fleeceSize:.026,lining:0x1a2742,edge:0x3b5078,edgeKind:K.leather,shirt:0x18223a,roll:0x1a2540,straps:[-1,1],strap:0x5d4229,metal:brass}}));
// ---- Yard factors --------------------------------------------------------
add('haven-factor',woman('woman',{rig:'crew',skin:0xc28a66,hair:0x4a4a50,coat:0x2f3946,trim:0xa9762f,style:'coils',outfit:'rigging',
    fit:{jaw:.02},look:{scalp:.6,warmth:.32,smirk:.15,eye:2},
    head(b,s,f){const d=shades(0x36353c,0x82848f,0x141318),g=shades(0x777982,0xd0d3db,0x36373e);
        curls(b,s,d,{seed:19,gap:13,size:.0155,lift:16,layers:2,hang:.010,streaks:(az,el,r)=>r()<(abs(az)<70&&el>25?.62:.25)?g:d});
        for(const k of [-1,1])for(let i=0;i<9;i++){const a=(72+i*12)*Math.PI/180,x=k*Math.sin(a)*.094,z=Math.cos(a)*.094,t=i%3?d:g;wisps(b,t,[[[x*.96,.020,z],[x*1.10,-.008,z+.007],[x*.98,-.030,z-.004],[x*1.12,-.052-.004*(i%4),z+.006],[x*1.02,-.072-.005*(i%3),z-.001]]],.0074);}
        spectacles(b,f);earpiece(b,1);},
    cut:{female:true,collarPaint:0x35404e,edge:0x55606e,edgeKind:K.leather,shirt:0x7e7766,vee:.075,open:.30,lapel:.34,straps:[],extra:[patch(-.95,1.300,.034,.040,0xa9762f),patch(-.62,1.09,.046,.034,0x8f8a72),patch(1.0,1.06,.040,.040,0xa9762f),pin(.55,1.285,'bars',0x9aa0a8)]}}));
add('league-yard-factor',man('amos',{rig:'lane-patron',skin:0xb67e58,hair:0x6d6d70,coat:0x1f2945,trim:0xb99255,style:'officer',outfit:'officer',
    fit:{jaw:.02},look:{scalp:.75,grey:true,beard:1.3,frown:.12,eye:1},
    head(b,s,f){sweep(b,s,GREY,{side:1,part:30,height:14,end:[-46,-80],seed:59});whiskers(b,f,shades(0x5e5c5c,0xb4b1ab,0x2a2928),{length:.013});},
    cut:{yoke:0x4c5261,collarPaint:0x232e4d,lining:0x171f36,edge:0xb99255,shirt:0x17191f,roll:0x1a1c22,open:.22,wide:.22,pockets:false,metal:brass}}));
add('cinderfall-factor',woman('cass',{rig:'stock-traffic',skin:0x8b5638,hair:0x2a1c18,coat:0x2e2826,trim:0xb5522a,style:'watchcap',outfit:'rigging',
    fit:{jaw:.05,cheek:.001},look:{scalp:.9,smirk:.18,eye:2},
    head(b,s){const t=shades(0x2b1c17,0x7a4a34,0x100a08);curls(b,s,t,{seed:23,gap:12,size:.0130,lift:7,layers:2,hang:.010,where:(az,el)=>el<16&&abs(az)>50});
        bun(b,t,[-.018,-.046,-.108],.034,14);wisps(b,t,[[[.072,.024,.040],[.088,-.004,.040],[.080,-.032,.038],[.090,-.062,.034]],[[-.072,.024,.040],[-.088,-.006,.038],[-.080,-.036,.036],[-.088,-.066,.030]]],.0062);
        ballcap(b,s,{cloth:0x3b302c,brim:0x3b302c,band:0x8f4322,stitch:0x6e4a34,visor:.054,patches:(az,v)=>abs(az)>28&&abs(az)<62&&v>.16&&v<.56?0x9c4521:null});},
    cut:{female:true,collarPaint:0x9c4521,lining:0x33291f,edge:0x5b453a,edgeKind:K.leather,shirt:0x2a2624,open:.10,straps:[-1,1],strap:0x3d2f27,metal:brass,panel:(a,y)=>(y>1.19&&y<1.262||y<.985)&&abs(a)>.12?0x9c4521:null,extra:[scarf(0x2f2927,{full:.85,tail:false})]}}));
add(['dealer-mechanic','shipyard-mechanic'],woman('woman',{rig:'crew',skin:0xcc9264,hair:0x5d5a5e,coat:0x24345e,trim:0xa8341f,style:'crest',outfit:'rigging',
    look:{scalp:.65,smirk:.35,warmth:.2,eye:1},
    head(b,s){const t=shades(0x46403f,0xd7d2cc,0x1d1816);sweep(b,s,t,{side:1,part:30,height:30,end:[-70,-100],seed:71,forehead:.5,flick:.018});studs(b);},
    cut:{female:true,yoke:0xa2321e,collarPaint:0x24345e,lining:0x1c2747,edge:0xc9bfa6,edgeKind:K.cloth,shirt:0xd2c7ac,vee:.095,open:.30,wide:.24,straps:[],belt:0x2b2420,metal:brass,panel:(a,y)=>y>1.30&&y<1.345?0xcfc5ad:a>.45&&a<1.0&&y>1.13&&y<1.24?0xa2321e:null,extra:[phones(0x9a6a2a)]}}));

// ---- Contacts known from the radio and the concourse ---------------------
// Their transmissions show a helmet. Age and manner come from the recordings.
add('mara-quill',woman('pearl',{rig:'stock-traffic',skin:0xb98058,hair:0x3a2a22,coat:0x5b5340,trim:0xc0702c,style:'bun',outfit:'rigging',
    look:{scalp:.8,frown:.16,raise:[1.3,.8],eye:2},fit:{jaw:-.02},
    head(b,s){const t=shades(0x3b2a21,0x8b6448,0x170f0b);pulled(b,s,t,{part:-14,lift:14,knot:[0,.048,-.098]});bun(b,t,[0,.052,-.110],.036,5);headset(b,s,{side:1,boom:true,band:false,colour:0x3a3f48});},
    cut:{female:true,edge:0x7d7152,edgeKind:K.leather,collarPaint:0x675e48,shirt:0x2a2f38,vee:.055,open:.20,straps:[-1],strap:0x2c2a28,strapMark:0xc0702c,extra:[pens(.60,1.215,[0xc0702c,0x9aa0a8])]}}));
add('elias-neve',man('man',{rig:'lane-patron',skin:0x9a623c,hair:0x201814,coat:0x5e2c33,trim:0xc09a55,style:'coils',outfit:'officer',
    look:{scalp:.85,beard:1.25,warmth:.42,smirk:.2,lift:.35,eye:2},fit:{cheek:.001,jaw:-.02},
    head(b,s,f){curls(b,s,shades(0x231915,0x745140,0x0e0908),{seed:21,gap:12,size:.0142,lift:13,layers:2});whiskers(b,f,INK,{length:.007});studs(b,brass,[-1]);},
    cut:{edge:0xb58f4c,collarPaint:0x6a323a,lining:0x3b1c22,shirt:0xc9bea4,vee:.060,open:.30,lapel:.40,pockets:false,metal:brass,extra:[pin(.70,1.31,'disc',0xc99a48)]}}));
add('sana-veyr',woman('woman',{rig:'crew',skin:0x86502f,hair:0x17121a,coat:0x1f5a5a,trim:0xc9a05a,style:'bun',outfit:'wrap',
    look:{scalp:.95,warmth:.36,smirk:.1,lift:.32,eye:2},
    head(b,s){const t=shades(0x19141b,0x5a4e60,0x09070a);pulled(b,s,t,{part:0,lift:13,knot:[0,-.004,-.106]});bun(b,t,[0,-.004,-.118],.038,6);hoops(b,brass,.0135);},
    cut:{female:true,edge:0xc09a55,collarPaint:0x246868,lining:0x174343,shirt:0xd2c39c,vee:.090,open:.34,lapel:.46,pockets:false,metal:brass}}));
add('ren-cair',man('gage',{rig:'docker',skin:0xb77a50,hair:0x2b2420,coat:0xa84a20,trim:0xd8cfb8,style:'officer',outfit:'rigging',
    look:{scalp:.9,beard:1.3,warmth:.18,eye:1},fit:{jaw:.03},
    head(b,s,f){curls(b,s,shades(0x3f281c,0x8f6245,0x190e09),{seed:19,gap:12.5,size:.0125,lift:9,layers:2});whiskers(b,f,BROWN,{length:.009});},
    cut:{edge:0xd0c6ac,edgeKind:K.cloth,collarPaint:0xb5531f,lining:0x5e2912,shirt:0x23303e,vee:.040,open:.16,straps:[-1,1],strap:0x2b2d33,strapMark:0xd8cfb8,extra:[radio(-.62,1.17,0x7cff9a),patch(.72,1.270,.046,.044,0xd9d4c4,{emblem:'cross',l:.046})]}}));
add('ida-tell',woman('cass',{rig:'crew',skin:0xb98462,hair:0x8a8a90,coat:0x36455c,trim:0xb58242,style:'watchcap',outfit:'rigging',
    fit:{jaw:.04,cheek:.001},look:{scalp:.65,grey:true,frown:.18,eye:1},
    head(b,s,f){const g=shades(0x666b75,0xb4bcc8,0x2b2f38);curls(b,s,SILVER,{seed:33,gap:12.5,size:.0150,lift:11,layers:2,streaks:(az,el,r)=>r()>.6?g:SILVER});for(const [x,y,l] of [[.030,-.020,.026],[.036,-.036,.020],[-.040,-.022,.018]])scar(b,f,[[x,y],[x+Math.sign(x)*l*.45,y-l*.45],[x+Math.sign(x)*l*.62,y-l]],{colour:0x7d4a38,r:.0009});goggles(b,(a,e,l=0)=>s(a,e,l+.013),{el:44,round:true,rim:steel,strap:0x3a2a1e});studs(b,steel);},
    cut:{female:true,edge:0x65758f,edgeKind:K.leather,collarPaint:0x3e4f69,shirt:0x6a6350,vee:.050,open:.22,straps:[-1,1],strap:0x5a3d26,metal:brass,extra:[pens(.60,1.215,[0xaeb4bb,0xb5702c])]}}));
add('elin-rua',woman('suki',{rig:'stock-traffic',skin:0xb9794f,hair:0x2a1c1a,coat:0xe0dccf,trim:0xc56a5c,style:'bun',outfit:'officer',
    look:{scalp:.88,frown:.06,hood:.16,eye:2},
    head(b,s){const t=shades(0x2a1d1b,0x7c5546,0x100a09);pulled(b,s,t,{part:16,lift:14,knot:[0,.016,-.106]});bun(b,t,[0,.016,-.116],.038,4);wisps(b,t,[[[.056,.062,.054],[.080,.026,.048],[.080,-.020,.046]],[[-.058,.060,.052],[-.081,.018,.044],[-.078,-.034,.042]]]);studs(b,paint(0xe9e4da,K.skin,.7),[-1,1],.0042);},
    cut:{female:true,collar:'band',edge:0xc56a5c,edgeKind:K.cloth,tall:.066,collarPaint:0xe6e2d6,shirt:0x55606a,open:0,belt:0x8a4a40,extra:[patch(-.70,1.292,.040,.024,0xc56a5c)]}}));
add('ottil-veen',man('amos',{rig:'lane-patron',skin:0xc79872,hair:0xc9c7c2,coat:0x4b3f4c,trim:0xa98a58,style:'officer',outfit:'officer',
    fit:{jaw:-.07,chin:.004,cheek:-.001,nose:.08},look:{scalp:0,widowsPeak:true,frown:.14,hood:.18,eye:1},
    head(b,s,f){const t=shades(0xa3a19c,0xe6e3db,0x5b5955);silverSides(b,s,t,1.45);
        whiskers(b,f,t,{cut:'moustache',whisk:1.15});spectacles(b,f,{rim:brass,w:.0225,h:.0175,y:-.0105,out:.0285});},
    cut:{edge:0x8a7048,collarPaint:0x554857,shirt:0xb9b09a,vee:.05,open:.22,lapel:.36,metal:brass,extra:[pens(.56,1.215,[0x23262d,0xb58242])]}}));
add('corin-noll',man('man',{rig:'docker',skin:0xc79870,hair:0x5b3d26,coat:0x3d2447,trim:0xd0a860,style:'bob',outfit:'officer',
    fit:{jaw:-.05,chin:.003,cheek:.001},look:{scalp:.8,smirk:.38,raise:[1.4,.7],lift:.32,eye:1},
    head(b,s,f){backswept(shades(0x5b3c25,0xb58455,0x24160c),{len:.092,lift:[-1,15,18,9],lean:.05,seed:87,gap:12})(b,s);whiskers(b,f,BROWN,{cut:'moustache',whisk:1.1});studs(b,brass,[1]);},
    cut:{tall:.070,edge:0xc9a05a,collarPaint:0x4d2d59,lining:0x7a3344,shirt:0xe2dac6,vee:.03,roll:0xe2dac6,open:.24,lapel:.50,lapelPaint:0x6e2f42,pockets:false,metal:brass,extra:[pin(0,1.392,'disc',0xd0a860)]}}));
add('nis-kern',man('gage',{rig:'drifter',skin:0xa36a44,hair:0x3c2a1c,coat:0x4f5f3a,trim:0xb59a5a,style:'beret',outfit:'wrap',
    fit:{jaw:.02},look:{scalp:.8,beard:1.35,warmth:.35,eye:1},
    head(b,s,f){curls(b,s,shades(0x402a1b,0x916440,0x190f09),{seed:51,gap:12.5,size:.0150,lift:13,layers:2,low:-3,hang:.012});whiskers(b,f,shades(0x3a2518,0x7c5233,0x170d08),{length:.026,whisk:1.1});},
    cut:{edge:0x76804f,edgeKind:K.cloth,collarPaint:0x5b6c43,shirt:0xb0a27c,vee:.065,open:.34,straps:[-1,1],strap:0x5c4630,metal:brass,extra:[pens(-.60,1.215,[0x5f8a45,0x8b919b])]}}));
add('sela-orr',woman('woman',{rig:'crew',skin:0xcb9468,hair:0xb07a3c,coat:0x6c8a72,trim:0xd8c08a,style:'bob',outfit:'wrap',
    look:{scalp:.5,warmth:.42,lift:.4,smirk:.1,eye:1},fit:{jaw:-.03},
    head(b,s){const t=shades(0x946522,0xe6b559,0x4a2e0e);combed(b,s,t,{side:1,top:44});sweep(b,s,t,{side:-1,part:30,height:27,drop:[-.092,-.104],seed:39,front:56,back:-86,wide:.98});studs(b);},
    cut:{female:true,edge:0xd8c08a,edgeKind:K.cloth,collarPaint:0x7b9a80,lining:0x4f6a55,shirt:0xe0d6bc,vee:.085,open:.32,lapel:.40,pockets:false,metal:brass}}));
add('lale-fras',woman('cass',{rig:'stock-traffic',skin:0x9c623e,hair:0x3a1f18,coat:0xb0741f,trim:0x2b2d33,style:'braid',outfit:'flight',
    fit:{jaw:.06,cheek:.002},look:{scalp:.88,warmth:.5,smirk:.15,lift:.35,eye:2},
    head(b,s){const t=shades(0x3b2019,0x8f5238,0x170b08);pulled(b,s,t,{part:0,lift:12,knot:[0,-.030,-.100],n:32,wide:1.2});curls(b,s,t,{bald:true,seed:8,gap:12,size:.0120,lift:7,where:(az,el)=>el<2&&abs(az)>112});puff(b,t,[0,-.040,-.098],.034,8);headband(b,s,{colour:0xa83a20,el:27,back:4,h:.0120,l:.0125});hoops(b,brass,.0075);},
    cut:{female:true,leather:true,collar:'fleece',fleece:0xcbb98f,edge:0x5e4122,shirt:0x2b3440,vee:.050,open:.30,straps:[-1],strap:0x2d2a28,metal:steel,extra:[patch(.74,1.27,.044,.036,0x2b2d33,{l:.036})]}}));
add('mira-bas',woman('suki',{rig:'crew',skin:0xb77f5a,hair:0x6a6c72,coat:0x39453a,trim:0xb99255,style:'officer',outfit:'officer',
    fit:{jaw:.03,cheek:.001},look:{scalp:.8,grey:true,frown:.24,eye:1},
    head(b,s,f){spiked(shades(0x63676f,0xc0c7d0,0x2a2d34),{tall:19,lean:[.35,.35,.30],seed:63,len:.034,sides:shades(0x4b4e56,0x8d94a0,0x202228)})(b,s);scar(b,f,[[.034,.046],[.038,.030]],{colour:0x7a4030});studs(b,steel,[-1]);},
    cut:{female:true,collar:'band',edge:0x9a8450,shirt:0x252b26,collarPaint:0x3f4c40,shoulder:0x4d5a4c,extra:[pin(.70,1.30,'bars',0xb99255),stripe([[-.52,1.302],[-.86,1.304]],0xb99255,.0036)]}}));
add('ari-tovin',man('amos',{rig:'drifter',skin:0x6d4228,hair:0xbdb8ae,coat:0x6a4a32,trim:0x8c9a6a,style:'turban',outfit:'wrap',
    fit:{jaw:-.03,nose:.10},look:{scalp:0,grey:true,beard:1.1,warmth:.28,hood:.17,eye:2},
    head(b,s,f){const t=shades(0xa09b92,0xe5e0d6,0x57534d);silverSides(b,s,t,.9);fullBeard(b,f,t,{tip:-.123,rows:4,seed:11});whiskers(b,f,t,{cut:'moustache',whisk:1.3});},
    cut:{edge:0x8c7448,edgeKind:K.cloth,shirt:0x7f7862,vee:.04,open:.32,pockets:false,metal:brass,extra:[scarf(0x5e6b45,{side:-1})]}}));
add('oss-perrin',man('gage',{rig:'docker',skin:0xc08a68,hair:0x7a3f22,coat:0x2c5560,trim:0xd09a32,style:'watchcap',outfit:'rigging',
    fit:{jaw:.10,nose:.14,cheek:.002},look:{scalp:.55,beard:1.3,warmth:.22,frown:.10,eye:1},
    head(b,s,f){const t=shades(0x86401a,0xdc8240,0x38180a);beanie(b,s,{cloth:0xb87a22,cuff:.030});whiskers(b,f,t,{length:.034,whisk:1.3});groom(b,s,t,{seed:6,gap:9,len:.018,lift:[-1,4,4],width:.0056,flow:toward(0,-1,-.3),where:(az,el)=>abs(az)>48&&el<20,layers:1,steps:4});},
    cut:{edge:0xc48a2a,edgeKind:K.cloth,collarPaint:0x33616d,shirt:0x2a2624,vee:.045,open:.20,straps:[-1,1],strap:0xb07a26,metal:steel,panel:(a,y)=>y>1.10&&y<1.135?0xd8cfa8:null}}));
add('rae-gonto',man('man',{rig:'lane-patron',skin:0xc0895c,hair:0x1b1b22,coat:0x3b4a5c,trim:0x66c4d0,style:'crest',outfit:'officer',
    fit:{jaw:-.05,chin:.002},look:{scalp:.85,lift:.45,raise:[1.2,1.1],warmth:.2,eye:2},
    head(b,s,f){spiked(BLACK,{tall:30,lean:[.18,.45,-.30],seed:77,len:.042})(b,s);spectacles(b,f,{rim:steel,w:.0235,h:.0165});},
    cut:{edge:0x66a8b4,edgeKind:K.cloth,collarPaint:0x465870,shirt:0xc2c0b6,vee:.05,open:.24,lapel:.32,extra:[(b,{at})=>{for(const [k,y] of [[-.66,1.262],[-.46,1.240]])b.at(...at(k,y,.046),()=>{b.lathe(0,-.004,0,[[0,0],[.017,0],[.018,.004],[.015,.008],[0,.007]],18,brass);b.box(0,.0084,-.004,.0016,.001,.012,iron,0);b.box(.004,.0084,0,.009,.001,.0016,iron,0);},k,PI2);},pens(.60,1.215)]}}));
add('jules-kell',woman('suki',{rig:'stock-traffic',skin:0xc08a60,hair:0x1c1c26,coat:0x3c3d5e,trim:0x8f9fc4,style:'bob',outfit:'wrap',
    fit:{jaw:-.05,nose:-.05},look:{scalp:.85,hood:.22,warmth:.10,eye:1},
    head(b,s){const t=shades(0x20222f,0x6b7ba6,0x0c0d14);bob(b,s,t,{part:0,ends:[-.062,-.072],fringe:0,lift:13,seed:45,flare:.004});
        for(let i=0;i<11;i++){const x=-.052+.0104*i;wisps(b,t,[[[x*.55,.092,.048],[x*.9,.080,.080],[x*1.03,.056,.092-Math.abs(x)*.28],[x*1.05,.027+.004*(i%3),.093-Math.abs(x)*.36]]],.0072);}},
    cut:{female:true,edge:0x6f7ba0,edgeKind:K.cloth,collarPaint:0x474a70,shirt:0x23253a,open:.28,vee:.03,roll:0x8a90ac,pockets:true,extra:[phones(0x20232b)]}}));
add('mei-val',woman('woman',{rig:'crew',skin:0xbe895c,hair:0x17171e,coat:0xb9c4c0,trim:0x4d8f80,style:'bob',outfit:'officer',
    fit:{jaw:-.04,nose:-.06},look:{scalp:.9,warmth:.16,lift:.3,eye:2},
    head(b,s,f){bob(b,s,BLACK,{part:-12,ends:[-.074,-.066],tuck:-1,fringe:1,lift:17,seed:57});spectacles(b,f,{rim:brass,w:.0215,h:.0195});},
    cut:{female:true,edge:0x4d8f80,edgeKind:K.cloth,collarPaint:0xc6d0cc,lining:0x8fa09a,shirt:0x2d5a58,vee:.060,open:.22,lapel:.30,extra:[pens(.58,1.215,[0x4d8f80,0x9aa0a8]),patch(-.70,1.290,.040,.022,0x4d8f80)]}}));
add('vitti-dall',man('amos',{rig:'drifter',skin:0xa8704a,hair:0x4c4846,coat:0x4a3426,trim:0x7a2a20,style:'beret',outfit:'bomber',
    fit:{jaw:-.02,chin:.003,nose:.14,brow:.002,cheek:-.001},look:{scalp:.6,beard:1.3,frown:.30,squint:.22,smirk:.45,eye:1},
    head(b,s,f){const t=shades(0x3f3a38,0x8d8680,0x171413);const g=shades(0x6b6661,0xb5afa6,0x2a2725);curls(b,s,t,{bald:true,seed:12,gap:10,size:.0145,lift:7,layers:2,hang:.008,where:(az,el)=>el<16&&abs(az)>56,streaks:(az,el,r)=>r()>.5?g:t});
        ballcap(b,s,{cloth:0x5a4632,brim:0x43321f,visor:.054,tall:.015});whiskers(b,f,t,{length:.013,whisk:1.1});rings(b,-1);},
    cut:{leather:true,edge:0x6f4d30,edgeKind:K.leather,shirt:0x3b3a34,open:.26,straps:[-1],strap:0x2a1f18,metal:brass,extra:[scarf(0x6a231c,{full:.8,side:1})]}}));
add('lis-aru',woman('suki',{rig:'stock-traffic',skin:0x8b5535,hair:0x1c1618,coat:0x2d6b8a,trim:0xe0a23c,style:'coils',outfit:'flight',
    fit:{jaw:-.03,cheek:.001},look:{scalp:.95,warmth:.45,smirk:.42,lift:.4,eye:2},
    head(b,s){const t=shades(0x211a1c,0x6a5450,0x0d0a0a);pulled(b,s,t,{part:0,lift:5,knot:[0,.088,-.070],n:30});
        for(const k of [-1,1])puff(b,t,[k*.047,.112,-.050],.043,k+7);headband(b,s,{colour:0xd9952c,el:33,back:14,h:.0065,l:.0125});studs(b);},
    cut:{female:true,edge:0xe0a23c,edgeKind:K.cloth,collarPaint:0x347a9c,yoke:0x24566f,shirt:0x23262e,vee:.055,open:.18,wide:.24,extra:[stripe([[-1.12,1.345],[-.10,1.255],[.10,1.255],[1.12,1.345]],0xe0a23c,.0050)]}}));
add('orin-mae',man('gage',{rig:'docker',skin:0x70432a,hair:0x191417,coat:0x43505a,trim:0x6fa05a,style:'braid',outfit:'rigging',
    fit:{jaw:-.02},look:{scalp:.95,beard:1.25,warmth:.5,smirk:.25,hood:.18,eye:2},
    head(b,s,f){const t=shades(0x1f181a,0x5f4c48,0x0c0909);locs(b,s,t,{rings:brass});whiskers(b,f,INK,{length:.010});},
    cut:{edge:0x7a8894,edgeKind:K.leather,collarPaint:0x4e5c68,shirt:0x5e7a4c,vee:.060,open:.26,straps:[1],strap:0x5a4028,metal:brass,extra:[pens(-.60,1.215,[0xb5702c,0x9aa0a8])]}}));
add('ira-venn',woman('pearl',{rig:'crew',skin:0xc0906e,hair:0x9c8a7a,coat:0x7a5a6a,trim:0xd0b080,style:'bun',outfit:'wrap',
    fit:{jaw:.02},look:{scalp:.5,grey:true,warmth:.34,hood:.17,lift:.3,eye:1},
    head(b,s){const t=shades(0x8f8178,0xdccfbf,0x463d37);pulled(b,s,t,{part:-10,lift:18,knot:[0,-.002,-.106],wide:1.15});bun(b,t,[0,-.004,-.118],.040,12);wisps(b,t,[[[.056,.062,.054],[.081,.022,.048],[.080,-.030,.044]],[[-.056,.062,.054],[-.081,.020,.048],[-.081,-.034,.042]]]);studs(b,brass,[-1,1],.0040);},
    cut:{female:true,edge:0xcbb080,edgeKind:K.cloth,shirt:0xd9ccb0,vee:.075,open:.32,lapel:.38,pockets:false,metal:brass,extra:[scarf(0xb08a5a,{full:.75,tail:false})]}}));
add('juno-reed',man('man',{rig:'docker',skin:0xc08a5e,hair:0x2c1c16,coat:0xc8bfa8,trim:0x2f6f64,style:'coils',outfit:'officer',
    look:{scalp:.85,warmth:.5,lift:.42,smirk:.1,eye:2},fit:{jaw:-.02},
    head(b,s,f){curls(b,s,shades(0x38241a,0x8a5f43,0x160d08),{seed:41,gap:12.5,size:.0155,lift:13,layers:2});whiskers(b,f,BROWN,{cut:'moustache',whisk:1.1});},
    cut:{edge:0x2f6f64,edgeKind:K.cloth,collarPaint:0x2f6f64,lining:0x24584f,shirt:0xe0d9c6,vee:.06,open:.24,lapel:.34,metal:brass}}));
// The relay office of Gatehouse Twelve.
add('tamsin-orl',woman('cass',{rig:'stock-traffic',skin:0xb78360,hair:0x57514e,coat:0x4a5566,trim:0x8fa0b6,style:'bob',outfit:'wrap',
    fit:{cheek:-.0015,chin:.002},look:{scalp:.75,hood:.24,frown:.10,smirk:.28,eye:1},
    head(b,s){const t=shades(0x4d4540,0x9a8f86,0x1f1a18);pulled(b,s,t,{part:18,lift:17,knot:[.004,.010,-.104],seed:91});bun(b,t,[.004,.010,-.116],.038,21);
        wisps(b,t,[[[.050,.066,.058],[.080,.030,.052],[.082,-.016,.048],[.078,-.060,.046]],[[-.054,.064,.056],[-.082,.022,.048],[-.080,-.028,.044],[-.086,-.070,.038]],[[-.026,.074,.070],[-.052,.060,.076],[-.070,.032,.068]]],.0050);earpiece(b,-1,{colour:iron});},
    cut:{female:true,edge:0x7d8ca4,edgeKind:K.cloth,collarPaint:0x566277,shirt:0x2c3038,vee:.060,open:.30,pockets:true,extra:[patch(.72,1.292,.040,.022,0x8fa0b6),pens(-.60,1.215,[0x23262d])]}}));
add('relay-clerk',man('amos',{rig:'lane-patron',skin:0xc29070,hair:0x4e4a48,coat:0x33435f,trim:0x8fa0b6,style:'officer',outfit:'officer',
    fit:{jaw:.06,nose:.06},look:{scalp:.5,frown:.20,hood:.20,squint:.10,beard:.35,eye:1},
    head(b,s,f){const t=shades(0x47423f,0x8d857e,0x1b1816);backswept(t,{len:.066,lift:[-1,8,10,6],lean:.10,seed:18,gap:12})(b,s);const g=shades(0x6d6963,0xb0aaa0,0x2c2a28);groom(b,s,g,{seed:10,gap:12,len:.036,lift:[2,8,8,3],width:.0060,flow:toward(0,-.35,-1),where:(az,el)=>abs(az)>62&&abs(az)<130&&el<34,layers:1,steps:5});whiskers(b,f,t,{cut:'moustache',whisk:1.1});earpiece(b,1,{colour:iron});},
    cut:{collar:'band',edge:0x8fa0b6,edgeKind:K.cloth,collarPaint:0x394b6a,shirt:0x24303f,extra:[patch(.72,1.292,.040,.022,0x8fa0b6),pin(-.66,1.29,'bars',0x9aa5b2)]}}));

// ---- Rescued captains ----------------------------------------------------
// They keep the rigs and colours of their cockpit portraits, helmet off.
const captains=[
    man('amos',{rig:CAPTAIN_RIGS[0],skin:0xb17b53,hair:0xb9b2a4,coat:0x5a4331,trim:0xa8482c,style:'watchcap',outfit:'bomber',fit:{jaw:.03,nose:.08},look:{scalp:.6,grey:true,beard:1.2,frown:.12,eye:1},
        head(b,s,f){const t=shades(0x98928a,0xdcd6ca,0x504b45);groom(b,s,t,{seed:6,gap:9,len:.024,lift:[-1,5,5],width:.0056,flow:toward(0,-1,-.4),where:(az,el)=>abs(az)>48&&el<24,layers:1,steps:4});
            beanie(b,s,{cloth:0x4a3a2e,cuff:.026});goggles(b,s,{el:42,round:true});whiskers(b,f,t,{length:.024,whisk:1.1});},
        cut:{leather:true,edge:0x7a5a3c,edgeKind:K.leather,open:.18,shirt:0x4b4a30,straps:[-1,1],strap:0x4d5230,metal:brass,extra:[scarf(0xa8482c)]}}),
    man('gage',{rig:CAPTAIN_RIGS[1],skin:0x8a5a3c,hair:0x2b211c,coat:0xb9aa8c,trim:0x5a6238,style:'shaved',outfit:'flight',look:{scalp:.95,beard:1.3,warmth:.15,eye:2},
        head(b,s,f){crew(shades(0x2a201b,0x5c4a40,0x100b09),{lift:4})(b,s);whiskers(b,f,INK,{length:.010});earpiece(b,1);},
        cut:{collar:'ring',edge:0xb9aa8c,edgeKind:K.metal,shirt:0x2b2c28,roll:0x2b2c28,yoke:0x5a6238,straps:[-1,1],strap:0x4b4a36,panel:(a,y)=>abs(a)<.62&&y<1.36?0x5a6238:null,extra:[patch(-1.12,1.30,.050,.050,0xa0522c)]}}),
    man('man',{rig:CAPTAIN_RIGS[2],skin:0xc08a5e,hair:0x2a1d18,coat:0x2f5558,trim:0x6a6a3a,style:'coils',outfit:'rigging',look:{scalp:.9,beard:.25,smirk:.2,eye:1},
        head(b,s,f){curls(b,s,shades(0x2c1e18,0x7d5a45,0x110b08),{seed:61,gap:13,size:.0165,lift:14,layers:2});whiskers(b,f,INK,{cut:'vandyke',length:.010});},
        cut:{edge:0x4d7578,edgeKind:K.leather,open:.16,shirt:0x26282c,shoulder:0x7d6a3c,shoulderSide:-1,rivets:true,straps:[-1,1],strap:0x5c5c34,metal:brass}}),
    woman('woman',{rig:CAPTAIN_RIGS[3],skin:0xc48c66,hair:0xa93c1c,coat:0x5f5646,trim:0x8c8671,style:'braid',outfit:'flight',look:{scalp:.62,warmth:.2,lift:.3,eye:1},
        head(b,s,f){scar(b,f,[[-.040,-.020],[-.048,-.032],[-.052,-.046]],{colour:0x8a3a28});scar(b,f,[[-.054,-.022],[-.046,-.036]],{colour:0x8a3a28,r:.0009});const t=shades(0x86301a,0xdb6e38,0x35110a);pulled(b,s,t,{part:10,lift:15,knot:[.012,-.028,-.100]});plait(b,[[.012,-.030,-.104],[.064,-.058,-.082],[.102,-.082,-.028],[.100,-.098,.040],[.076,-.130,.104],[.066,-.190,.132],[.062,-.262,.142]],.0200,t,{turns:6,tie:iron,tail:.034});
            wisps(b,t,[[[-.052,.066,.056],[-.080,.028,.050],[-.079,-.024,.046],[-.085,-.064,.038]],[[.056,.064,.054],[.081,.020,.048],[.080,-.034,.042]]]);},
        cut:{female:true,edge:0x8c8671,edgeKind:K.leather,collarPaint:0x565a34,shirt:0x4e5430,vee:.080,open:.26,straps:[-1,1],strap:0x4b4a30,extra:[patch(-1.10,1.30,.046,.046,0x8c7046)]}}),
    man('amos',{rig:CAPTAIN_RIGS[4],skin:0xa06a48,hair:0xcfcac0,coat:0x4d4b37,trim:0x6b6a3b,style:'turban',outfit:'wrap',fit:{jaw:-.03,cheek:.001},look:{scalp:.5,grey:true,beard:1.2,hood:.17,eye:2},
        head(b,s,f){const t=shades(0xaaa69d,0xece7dc,0x5c5852);curls(b,s,shades(0x88847c,0xd8d3c8,0x45423d),{seed:71,gap:12.5,size:.0150,lift:10,layers:2,hang:.004});whiskers(b,f,t,{length:.015});b.at(0,0,0,()=>headband(b,s,{colour:0x555a34,el:30,back:10,h:.0105,l:.0135}));},
        cut:{collar:'hood',fleece:0x5d5c3a,fleeceSize:.024,edge:0x6b6a3b,edgeKind:K.cloth,shirt:0x33342a,roll:0x2f3027,straps:[-1,1],strap:0x5c4228,metal:brass}}),
    woman('suki',{rig:CAPTAIN_RIGS[5],skin:0xab6c42,hair:0xb3221b,coat:0x2f3f60,trim:0xd9c9a2,style:'bun',outfit:'bomber',look:{scalp:.62,smirk:.3,raise:[1.2,.9],eye:1},
        head(b,s){const t=shades(0x741a14,0xbc4430,0x2a0806);pulled(b,s,t,{part:0,lift:14,knot:[-.010,.070,-.090],wide:1.1});tail(b,t,[[-.012,.074,-.094],[-.030,.112,-.128],[-.070,.090,-.140],[-.094,.020,-.118],[-.100,-.045,-.094],[-.094,-.105,-.080]],{r:.024,n:24,band:iron});studs(b,brass,[-1,1],.0030);},
        cut:{female:true,collar:'ring',edge:0xd9c9a2,edgeKind:K.metal,shirt:0x1d2230,roll:0x1d2230,straps:[-1,1],strap:0x55603a,panel:(a,y)=>abs(a)>.30&&abs(a)<.95&&y>1.08&&y<1.33?0xc4b48c:null,metal:brass}})
];

const finished=new Map();
function finish(p){
    const {fit,look,head,cut,...person}=p,bend=fit&&shape(fit);
    // Glasses, scars and whiskers follow the reshaped face.
    let raw,own;
    return {...person,masked:false,
        faceOptions:{eye:2,...look,...(bend?{fit:bend}:{})},
        dressHead(b,shell,face){if(raw!==face){raw=face;own=reshaped(face,bend);}b.wearer=own;head(b,shell,own);},
        dressBody(b,skin){tailored(b,skin,{...cut,coat:cut.coat??p.coat});}};
}
export const contactIds=Object.freeze(Object.keys(people));
export function contactProfile(id){
    const captain=/^captain-([0-5])-/.exec(id)?.[1],source=captain!==undefined?captains[captain]:Object.hasOwn(people,id)?people[id]:undefined;
    if(!source)return;
    const key=captain!==undefined?'captain-'+captain:id;
    if(!finished.has(key))finished.set(key,finish(source));
    return {...finished.get(key)};
}
