import {propPose} from './portPropPose.js';
// The Lantern House: a round canteen on stilts over the tide. Divers and
// growers eat on the open side, and the counter wraps a living kelp column.
import {flyAlong} from './dockHulls.js';
import * as T from 'three';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,pipe,seal,stool,lantern,tumbler,gauge} from './opusHelixProps.js';
import {barFigure} from './barCustomers.js';
import {SIT,PERCH,LEAN,PLANT} from './opusHelixPeople.js';
import {Day} from './azureRoomsDay.js';
import {C,TAU,mix,disc,dome,pylons,bush,vine,planter,petalHouse,turbine,rotor,tray,jar,basket,skiff,flock} from './azureRoomsKit.js';

const {sin,cos,PI,max,min,abs}=Math;
const HUB=[1.5,-.5],OUT=6.55,SEA=-5.2,COL=[2.35,-2.35],TABLE=[-1.35,2.65],BOARD=[-2.75,-3.75,.5];
const MILLS=[[-58,-46,11.5],[-40,-84,13],[-17,-98,12]];
const OPEN=[PI*1.14,PI*1.86],BAYS=6;
const rim=(a,q,y=0)=>[HUB[0]+sin(a)*q,y,HUB[1]+cos(a)*q],bar=(a,q,y=0)=>[COL[0]+sin(a)*q,y,COL[1]+cos(a)*q];
const pulse=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));

function veranda(b,g,marks,r){
    // Slim ribs carry the eaves; the panes above them start at head height.
    const eave=3.12;
    b.ghost(()=>{
        for(const [y,q,w,p] of [[eave,OUT,.10,C.lime],[eave+.16,OUT-.02,.05,C.teal],[4.35,4.2,.06,C.lime]])b.tube(Array.from({length:41},(_,i)=>rim(mix(PI*1.1,PI*2.02,i/40),q,y)),w,8,p);
        for(let i=0;i<=BAYS;i++){
            const a=mix(...OPEN,i/BAYS);
            b.tube([rim(a,OUT,-.1),rim(a,OUT,1.4),rim(a,OUT-.02,2.6),rim(a,OUT-.5,3.5),rim(a,4.2,4.35),rim(a,1.8,4.9)],.09,8,C.lime,[.13,.085,.08,.075,.06,.05],1,5);
            b.at(...rim(a,OUT),()=>{b.lathe(0,0,0,[[.24,0],[.24,.07],[.17,.12],[.15,.34],[.17,.36],[.12,.42]],12,C.teal);b.lathe(0,2.34,0,[[.09,0],[.14,.04],[.14,.09],[.09,.13]],10,P.brass);for(const k of [-1,1])b.tube([[k*.06,2.45,0],[k*.30,2.75,-.02],[k*.72,3.05,-.04]],.032,6,C.teak,undefined,1,4);});
            if(i<BAYS)for(let j=1;j<4;j++){const q=mix(a,mix(...OPEN,(i+1)/BAYS),j/4);b.tube([rim(q,OUT-.03,eave),rim(q,OUT-.5,3.52),rim(q,4.2,4.36)],.018,5,C.lime,undefined,1,3);}
        }
    });
    // Turned balusters and a broad elbow rail over the water.
    b.ghost(()=>{
        const line=(y,w,p,q=OUT-.02)=>b.tube(Array.from({length:49},(_,i)=>rim(mix(OPEN[0],OPEN[1],i/48),q,y)),w,8,p,undefined,.55);
        line(1.04,.085,C.teak);line(.16,.035,C.lime);line(.90,.022,P.brass);
        for(let i=0;i<=72;i++){const a=mix(...OPEN,i/72),p=rim(a,OUT-.02);b.lathe(p[0],.16,p[2],[[.022,0],[.034,.09],[.018,.24],[.018,.50],[.032,.64],[.02,.74]],6,i%6===3?C.teal:C.lime);}
    });
    b.lathe(HUB[0],-.42,HUB[1],[[OUT+.05,0],[OUT+.18,.06],[OUT+.18,.36],[OUT+.06,.43]],72,C.chalk);
    pylons(b,HUB[0],HUB[1],5.4,9,-.4,SEA,.32);
    // Trailing pots hang between the ribs, out of everybody's way.
    for(let i=0;i<BAYS;i++){
        const a=mix(...OPEN,(i+.5)/BAYS),p=rim(a,OUT-.12,2.72);
        b.ghost(()=>{b.lathe(p[0],p[1]-.14,p[2],[[0,0],[.11,0],[.17,.14],[.18,.17],[.15,.17]],11,i%2?C.coral:C.teal);for(let k=0;k<3;k++){const w=k*TAU/3;b.rod([p[0]+sin(w)*.16,p[1]+.02,p[2]+cos(w)*.16],[p[0],eave,p[2]],.005,C.rope,4);}});
        bush(g,p[0],p[1],p[2],.30,r,[C.leaf,C.lime2],8,i%2?paint(0xf0b83c,K.cloth,.2):paint(0xe65f72,K.cloth,.2));for(let k=0;k<4;k++)vine(g,p[0]+r(-.13,.13),p[1]-.02,p[2]+r(-.13,.13),r(.3,.75),r,k%2?0:C.sail);
        for(let k=0;k<5;k++){const q=mix(...OPEN,(i+(k+.3)/5)/BAYS),v=rim(q,OUT-.03,eave-.03);vine(g,...v,r(.14,.42),r);}
    }
    for(const [i,n] of [[1,3],[3,3],[4,2]]){const a=mix(...OPEN,(i+.5)/BAYS),p=rim(a,OUT-.42);planter(b,g,...p,1.5,.42,r,{ry:a,h:.42,size:.46,bloom:n===3?paint(0xefe2c6,K.cloth,.2):paint(0xe8743a,K.cloth,.2)});}
    // A tide star inlaid in the boards shows the way out.
    for(let i=0;i<16;i++)marks.at(HUB[0]-2.7,.006,HUB[1]+.7,()=>marks.sheet(1,1,(u,v)=>[(u-.5)*(1-v)*.24,0,.55+v*(i%2?.45:.95)],i%2?C.coral:C.teal),i*TAU/16);
    disc(marks,HUB[0]-2.7,.005,HUB[1]+.7,.50,C.teal,40,.42);disc(marks,HUB[0]-2.7,.005,HUB[1]+.7,1.72,C.teal,64,1.64);
    disc(marks,HUB[0],.005,HUB[1],OUT-.30,C.teal,96,OUT-.36);disc(marks,HUB[0],.005,HUB[1],OUT-.46,C.coral,96,OUT-.49);
}
function shoreWall(b,g,r){
    const wall=(q,y,h,p,a0=PI*.46,a1=PI*1.12)=>b.lathe(HUB[0],y,HUB[1],[[q+.12,h],[q,h],[q,0]],30,p,a1-a0,a0);
    wall(5.5,0,4.6,paint(0x1d6765,K.metal,.34,0,0,.4));wall(5.42,0,1.05,C.teak);wall(5.36,1.05,.07,C.lime);wall(5.38,0,.16,C.navy);wall(5.34,3.05,.10,C.lime);wall(5.30,2.93,.04,C.hearth);
    for(let i=0;i<14;i++){const a=mix(PI*.5,PI*1.115,i/13),p=rim(a,5.40);b.at(...p,()=>{b.box(0,.56,.03,.055,.96,.05,tint(C.teak,.65),.008);},a+PI);}
    for(const a of [PI*1.115,PI*.955,PI*.79])b.at(...rim(a,5.34),()=>{b.box(0,2,0,.26,4,.24,C.lime,.05);b.box(0,.14,.02,.36,.28,.34,C.chalk,.04);b.box(0,2.82,.02,.36,.16,.34,C.chalk,.03);},a+PI);
    // Two arched larders hold pickles and cordials from every terrace.
    const larder=(a,w,seed)=>b.at(...rim(a,5.36),()=>{
        const s=random(seed);b.box(0,1.92,.0,w,1.55,.06,P.black,.01);b.box(0,1.16,.12,w+.16,.07,.34,C.teak,.015);
        b.ghost(()=>{b.at(0,2.56,.05,()=>b.lathe(0,-.06,0,[[w/2,0],[w/2+.09,0],[w/2+.09,.16],[w/2,.16]],22,C.lime,PI,-PI/2),0,-PI/2);b.at(0,2.56,.03,()=>b.lathe(0,0,0,[[0,0],[w/2,0]],20,P.black,PI,PI/2),0,PI/2);
            for(const k of [-1,1])b.box(k*(w/2+.045),1.86,.05,.09,1.42,.16,C.lime,.02);b.box(0,2.72,.10,w*.6,.035,.03,C.hearth,.004);
            for(const y of [1.20,1.70,2.20]){if(y>1.3)b.box(0,y-.03,.11,w-.03,.04,.24,C.teak,.008);for(let u=-w/2+.13;u<w/2-.08;u+=.175){const q=s();if(q<.12)continue;if(q<.24){basket(b,u,y,.13,.10,floor(s(0,6)),s);continue;}jar(b,u+s(-.015,.015),y,.12+s(-.02,.02),s(.24,.40),[0xd98a22,0x4f8f3a,0xb8412c,0x2f9490,0xe0b33c,0x7a3b78][floor(s(0,5.99))],s(.35,.95));}}});
    },a+PI);
    larder(PI*1.0,1.55,5);larder(PI*.868,1.25,8);
    // The growers' halls keep their seals beside the way in.
    b.at(...rim(PI*1.072,5.30),()=>{
        b.box(0,2.1,.02,.86,1.86,.07,C.teak,.03);b.box(0,2.1,.05,.76,1.74,.03,tint(C.teak,.55),.01);b.box(0,3.06,.05,1.0,.10,.16,C.lime,.03);
        for(const [i,k] of ['trade','salvage','star'].entries())seal(b,0,2.70-i*.58,.075,.25,k,[C.teal,P.bronze,C.coral][i]);
        b.ghost(()=>{for(const k of [-1,1])b.box(k*.36,2.1,.075,.02,1.6,.02,P.brass,.003);});
    },PI*2.072);
}
const floor=Math.floor;
function counter(b,g,r){
    const [x,z]=COL,a0=-2.62,arc=3.75,ring=(pts,p,n=56)=>b.lathe(x,0,z,pts,n,p,arc,a0);
    ring([[2.06,0],[2.06,.13],[1.90,.15],[1.90,.93],[2.02,.98],[2.02,1.02]],C.deep);ring([[1.52,1.02],[1.52,.1]],C.teak);
    ring([[1.46,1.02],[2.17,1.02],[2.215,1.05],[2.17,1.085],[1.46,1.085],[1.46,1.02]],paint(0x6b4024,K.wood,.72,0,0,.5));ring([[2.215,1.035],[2.235,1.05],[2.215,1.065]],P.brass);
    ring([[2.035,.945],[2.05,.965],[2.035,.985]],C.hearth);
    b.ghost(()=>{
        // Removable desalination cartridges behind the glazed counter front.
        for(let i=0;i<9;i++){
            const a=a0+(i+.5)*arc/9;
            b.at(...bar(a,1.975,.55),()=>{
                b.box(0,0,0,.69,.66,.058,C.deep,.035);
                b.box(0,0,.032,.62,.56,.035,i%3?C.teal:C.lime,.024);
                for(const y of [-.13,-.07,-.01])b.box(0,y,.055,.45,.026,.015,C.deep);
                b.box(-.11,.16,.054,.21,.05,.028,P.steel);
                b.box(.18,.16,.054,.085,.05,.028,i%3?C.lagoon:C.hearth);
            },a);
        }
        const n=58;for(let i=0;i<n;i++){const a=a0+(i+.5)*arc/n,p=bar(a,1.915);b.lathe(p[0],.155,p[2],[[.052,0],[.052,.76],[.02,.79]],7,tint(paint([0x2b8d88,0x1e6f74,0x3aa197,0x257f7c][i*7%4],K.metal,.72,0,0,.25),r(.85,1.12)));}
        b.tube(Array.from({length:40},(_,i)=>bar(a0+.05+i*(arc-.1)/39,2.30,.21)),.024,7,P.brass);for(let i=0;i<9;i++){const a=a0+.2+i*(arc-.4)/8;b.rod(bar(a,2.30,.21),bar(a,2.04,.12),.013,P.brass,5);}
    });
    for(let i=0;i<8;i++){const a=a0+(i+.5)*arc/8;b.at(...bar(a,1.8,.52),()=>b.solid(0,0,0,.42,.5,.24),a);}
    // Working clutter, clear of the place where drinks are poured.
    const top=1.085;
    for(const [a,q,k] of [[.72,1.72,1],[-1.05,1.70,4]])basket(b,...bar(a,q,top),.17,k,r);
    for(const [a,h,c] of [[.34,.36,0xd98a22],[.44,.30,0xb8412c],[.55,.40,0x4f8f3a],[-1.95,.36,0xe0b33c],[-2.06,.30,0x2f9490]])jar(b,...bar(a,1.62,top),h,c,.8);
    for(const [a,q,c] of [[.12,1.98,0xd99a30],[-.36,2.0,0x4fae90],[-.46,2.06,0xd99a30]])b.ghost(()=>tumbler(b,...bar(a,q,top),1.05,c));
    b.at(...bar(-.92,1.98,top),()=>{b.lathe(0,0,0,[[0,0],[.13,0],[.15,.02],[.12,.025],[0,.018]],16,C.lime);b.ghost(()=>{for(let i=0;i<4;i++)b.ball(.05*sin(i*1.7),.035,.05*cos(i*1.7),.035,.02,.03,paint(0xd98d3c,K.leather,.4),7);});});
    // Taps for the still: cordial, tea and fresh water off the roof.
    b.at(...bar(.98,1.72,top),()=>{b.box(0,.05,0,.44,.10,.26,P.brass,.02);b.cyl(0,.1,0,.05,.34,P.brass,12);b.box(0,.46,0,.42,.12,.12,C.lime,.04);for(const [i,p] of [C.coral,C.teal,C.corn].entries()){b.rod([-.14+i*.14,.44,.05],[-.14+i*.14,.40,.15],.014,P.steel,6);b.rod([-.14+i*.14,.52,.04],[-.14+i*.14,.66,.06],.016,p,7);}},.98);
    // The harbour radio is bolted to a swivel on the counter.
    b.at(...bar(-1.47,1.86,top),()=>{
        b.box(0,.09,0,.42,.18,.30,C.teak,.03);b.box(0,.19,0,.46,.03,.34,P.brass,.01);b.at(0,.10,.155,()=>{b.box(0,0,0,.30,.11,.02,P.black,.01);b.box(0,0,.012,.27,.085,.006,paint(0x46d8c4,K.screen,.5,2.2),.002);},0,-.1);
        b.ghost(()=>{b.tube(Array.from({length:30},(_,i)=>{const w=i/29*4.6*PI/2+.6,q=.015+.145*(i/29)**1.4;return [sin(w)*q*.9,.40-cos(w)*q,.02+.13*(i/29)**3];}),.05,9,P.brass,[.008,.018,.034,.062,.098]);
            b.at(.0,.0,0,()=>{for(let i=0;i<4;i++)b.ball(-.15+i*.1,.215,.09,.017,.012,.017,[C.coral,C.lagoon,C.hearth,C.lime][i],7);});});
    },-1.47+.22);
    for(const a of [.42,-.18,-.78,-1.86]){const p=bar(a,2.66);stool(b,p[0],p[2],.76,[C.coral,C.teal][a>-.3?0:1]);}
}
function columnStand(b,r){
    const [x,z]=COL;
    // The tank has a saltwater return, filter housing and level sight.
    b.ghost(()=>{
        b.cyl(x,3.09,z,.77,.53,C.deep,24);
        for(const y of [3.15,3.47])b.cyl(x,y,z,.79,.055,C.lime,24);
        for(let i=0;i<16;i++)b.at(x,0,z,()=>{
            b.box(0,3.33,.775,.19,.21,.06,P.iron);
            b.box(0,3.34,.813,.12,.037,.021,i%4?C.lagoon:C.hearth);
        },i*TAU/16);
        for(const a of [-1.16,.65])b.at(x,0,z,()=>{
            b.cyl(0,.63,.831,.071,2.54,C.deep,8);
            for(const y of [.7,1.43,2.39,2.9])b.cyl(0,y,.831,.092,.083,P.steel,8);
            for(let i=0;i<9;i++)b.box(0,1.5+i*.089,.909,.074,.046,.017,i<6?C.lagoon:P.iron);
        },a);
    });
    b.lathe(x,0,z,[[.96,0],[.96,.10],[.88,.16],[.84,.52],[.94,.58],[.94,.68],[.80,.72]],36,C.lime);b.lathe(x,2.92,z,[[.80,0],[.95,.05],[.95,.17],[.84,.24],[.80,.55],[.98,.72],[.98,1.7]],36,C.lime);
    b.ghost(()=>{for(const y of [.60,3.0])b.lathe(x,y,z,[[.945,0],[.965,.02],[.945,.04]],36,P.brass);for(let i=0;i<8;i++){const a=i*TAU/8+.2;b.rod([x+sin(a)*.80,.70,z+cos(a)*.80],[x+sin(a)*.80,2.95,z+cos(a)*.80],.020,P.brass,6);}
        b.lathe(x,.735,z,[[0,0],[.76,0]],24,paint(0xb39c6a,K.rock,.2));
        // Reef rock, sponges and fans keep the fish in sight of the diners.
        for(let i=0;i<13;i++){const a=i*2.4,q=.12+.5*(i%5)/5;b.ball(x+sin(a)*q,.76+.05*(i%3),z+cos(a)*q,r(.09,.17),r(.08,.22),r(.09,.17),paint([0x54636a,0x6d5a63,0x45605c][i%3],K.rock,.2),8);}
        for(let i=0;i<12;i++){const a=i*TAU/12+.3,q=r(.38,.64),h=r(.14,.36);b.lathe(x+sin(a)*q,.78,z+cos(a)*q,[[.02,0],[.028,h*.7],[.05,h],[.03,h*.97]],7,paint([0xff7a4a,0xf2b33a,0xd84f78,0xa866c8][i%4],K.glow,.3,.55));}});
    pipe(b,[[x+.7,3.6,z-.45],[x+1.1,3.75,z-1.0],[x+1.5,3.8,z-2.6]],.06,P.copper,.7);gauge(b,x+.05,.36,z+.90,.075);
}
function table(b,x,z,h=.72,rad=.66){
    b.at(x,0,z,()=>{b.lathe(0,0,0,[[0,0],[.30,0],[.30,.04],[.09,.10],[.065,.3],[.065,h-.14],[.22,h-.06]],16,C.teal);b.lathe(0,h-.06,0,[[0,0],[rad-.03,0],[rad,.02],[rad,.045],[rad-.02,.06],[0,.06]],36,C.teak);
        b.ghost(()=>{b.lathe(0,h-.052,0,[[rad+.003,0],[rad+.02,.02],[rad+.003,.04]],36,C.rope);for(let i=0;i<5;i++)b.box(-.44+i*.22,h+.0012,0,.008,.002,sqrt(max(.01,rad*rad-(-.44+i*.22)**2))*1.94,tint(C.teak,.45),0);});});
}
const sqrt=Math.sqrt;
function lowStool(b,x,z,p){b.at(x,0,z,()=>{b.lathe(0,.38,0,[[0,0],[.18,0],[.20,.03],[.19,.075],[0,.09]],14,p);b.ghost(()=>{for(let i=0;i<3;i++){const a=i*TAU/3;b.rod([sin(a)*.13,.39,cos(a)*.13],[sin(a)*.21,0,cos(a)*.21],.022,C.teak,6);}});});}
function supper(b,x,z,r){
    const y=.722;b.at(x,y,z,()=>{b.ghost(()=>{
        for(const [u,v,q,c] of [[.05,-.30,.13,0xd9702c],[-.24,.36,.10,0x7ea43a],[.36,.18,.115,0xe0b048]]){b.lathe(u,0,v,[[0,0],[q*.5,0],[q,q*.45],[q*1.06,q*.5],[q*.95,q*.47],[0,q*.30]],16,C.lime);b.lathe(u,q*.36,v,[[q*.88,0],[0,.02]],14,paint(c,K.leather,.5));for(let i=0;i<7;i++)b.ball(u+sin(i*2.4)*q*.5*sqrt(i/7),q*.42,v+cos(i*2.4)*q*.5*sqrt(i/7),.018,.014,.018,tint(paint(c,K.leather,.5),r(.8,1.35)),6);}
        b.lathe(.02,0,.03,[[0,0],[.24,0],[.25,.012],[0,.012]],22,C.drift);for(let i=0;i<4;i++)b.at(-.08+i*.065,.04,.02+.02*(i%2),()=>b.ball(0,0,0,.032,.024,.085,paint(0xc08142,K.leather,.35),8),.3);
        tumbler(b,-.40,0,-.14,1.05,0xd99a30);tumbler(b,.30,0,-.36,1.05,0x4fae90);
        b.at(.46,.012,-.10,()=>{for(let i=0;i<5;i++)b.ball(r(-.05,.05),0,r(-.05,.05),.018,.009,.034,C.lime2,5);});
    });lantern(b,-.05,.0,-.06,.92);});
}
function harvestBoard(b,r){
    b.at(BOARD[0],0,BOARD[1],()=>{
        for(const k of [-1,1]){b.rod([k*.88,0,0],[k*.88,2.48,0],.055,C.teak,9);b.lathe(k*.88,0,0,[[.15,0],[.15,.05],[.07,.10]],10,C.teal);b.ball(k*.88,2.52,0,.075,.075,.075,P.brass,9);}
        b.box(0,1.62,0,1.74,1.34,.07,C.teak,.03);b.box(0,1.62,.03,1.60,1.20,.03,paint(0x1c3a3a,K.cloth,.12),.01);
        b.ghost(()=>{
            // Chalk tide lines at the head, then dockets for work going spare.
            b.tube(Array.from({length:15},(_,i)=>[-.68+i*.052,2.06+.055*sin(i*.9),.05]),.007,4,C.sail);b.box(.42,2.10,.05,.50,.022,.006,C.sail,0);b.box(.36,2.03,.05,.36,.022,.006,C.corn,0);
            const inks=[C.sail,paint(0xe3b04a,K.cloth,.1),paint(0x7fc2b4,K.cloth,.1),paint(0xe08a62,K.cloth,.1)];
            for(let i=0;i<4;i++)for(let j=0;j<3;j++){if(i===2&&j===1)continue;b.at(-.60+i*.40+r(-.03,.03),1.78-j*.32,.055+.006*(i%2),()=>{b.box(0,0,0,.29,.25,.006,inks[(i*2+j)%4],.002);b.box(0,.10,.007,.03,.03,.014,j%2?P.red:C.teal,.004);for(let k=0;k<3;k++)b.box(-.02-.02*(k%2),.045-k*.05,.004,.19-.04*k,.012,.003,P.black,0);b.box(.09,-.09,.005,.06,.03,.003,C.coral,0);},0,0,r(-.07,.07));}
            // An old helm from the first supply boat crowns it.
            b.at(0,2.60,.04,()=>{const oval=q=>Array.from({length:25},(_,i)=>[sin(i*TAU/24)*q,cos(i*TAU/24)*q,0]);b.tube(oval(.28),.035,8,C.teak);b.tube(oval(.235),.012,6,P.brass);b.ball(0,0,0,.07,.07,.05,P.brass,10);for(let i=0;i<8;i++){const a=i*TAU/8+.2;b.rod([0,0,0],[sin(a)*.42,cos(a)*.42,0],.018,C.teak,6);}});
            b.box(0,.90,.13,1.62,.05,.20,C.teak,.012);for(let i=0;i<4;i++)b.rod([-.6+i*.05,.92,.14],[-.61+i*.055,1.03,.13],.007,[C.sail,C.coral,C.corn,C.aqua][i],5);
        });basket(b,.55,.925,.13,.085,3,r);
    },BOARD[2]);
}
function lagoon(b,g,r){
    petalHouse(b,g,-12,-3.0,-25,3.9,r,{sea:SEA,crop:0});petalHouse(b,g,-31,-3.1,-15,4.2,r,{sea:SEA,crop:1,open:.6});
    // White roofs of the diving village, one lamp in every window.
    b.at(-36,0,-49,()=>{pylons(b,0,0,11,10,-2.4,SEA,.6);b.lathe(0,-3.1,0,[[12,0],[14.5,.4],[14.6,.9],[13.6,1.2],[0,1.2]],40,C.lime);
        for(const [u,v,q,h] of [[0,-2,5.2,3.2],[7.6,2.4,3.1,2.1],[-7.2,2.6,3.4,2.5],[2.2,6.8,2.4,1.5],[-3.4,7.4,1.9,1.4]]){b.lathe(u,-2,v,[[q*1.03,0],[q*1.03,.3],[q,.35],[q,h]],24,C.lime);for(let i=0;i<9;i++){const a=.68+(i-4)*.34;b.at(u+sin(a)*q,-2+h*.52,v+cos(a)*q,()=>b.box(0,0,0,q*.14,h*.34,.12,i%3?C.hearth:C.teal,.03),a);}dome(b,u,h-2,v,q,{ribs:9,seg:22});}
        for(let i=0;i<8;i++)bush(g,-9+i*2.6,-1.9,9.6-.12*(i-3.5)**2,1.2,r,undefined,7);});
    for(const q of MILLS)turbine(b,q[0],SEA,q[1],q[2]);
    // Distant terraced archipelago headlands softened by sea mist.
    for(const [x,z,q,h] of [[-128,-420,76,22],[-255,-360,92,28]]){const k=[];for(let i=0;i<=10;i++){const v=i/10,w=q*(1-v)**1.5+q*.08;k.push([w,h*v],[w*.985,h*(v+.06)]);}b.lathe(x,SEA,z,k.map(([a,y],i)=>[a,y,i<2?tint(C.sail,.92):tint([C.leaf,C.olive,C.lime2,C.pine][(i>>1)%4],.84)]),24,C.leaf);}
    // A stepped jetty and its boats, right under the rail.
    b.at(-11.5,SEA,-7.5,()=>{b.box(0,.85,0,2.6,.18,15,C.drift,.03);for(let i=0;i<14;i++)b.box(0,.95,-6.9+i*1.06,2.62,.03,.06,tint(C.teak,.6),0);for(let i=0;i<6;i++)for(const k of [-1,1]){b.rod([k*1.35,-1,-7+i*2.8],[k*1.35,1.9,-7+i*2.8],.13,C.teak,8);b.lathe(k*1.35,1.5,-7+i*2.8,[[.15,0],[.17,.05],[.15,.1]],8,C.rope);}for(let i=0;i<5;i++)tray(b,.65,.96+(i%2)*.27,-5+floor(i/2)*1.5,1,.8,i,r);},.42);
}
// Everything alive inside the glass keeps to its own depth and speed.
function* reef(look,day,scene,r){
    const [x,z]=COL,kelp=new Build(62);kelp.occlude=false;
    for(let i=0;i<15;i++){const a=i*2.4,q=.13+.42*((i*7)%10)/10,h=r(1.0,2.0),u=x+sin(a)*q,v=z+cos(a)*q;
        kelp.sheet(2,12,(s,t)=>[u+(s-.5)*.055*(1-t*.6)+.09*sin(t*5+i),.76+h*t,v+.07*cos(t*4+i*2),{...tint(i%3?C.pine:C.leaf,.8+.5*t),a:2+12*t}],C.leaf,true);
        for(let k=1;k<9;k++){const t=k/9,s=k%2?1:-1;kelp.sheet(3,3,(c,d)=>[u+.09*sin(t*5+i)+s*(.02+c*.15),.76+h*t+c*.07+(d-.5)*.05*sin(PI*min(1,c+.1)),v+.07*cos(t*4+i*2)+(i%2?.04:-.04)*c,{...tint(k%3?C.leaf:C.olive,.7+.45*t),a:3+12*t}],C.leaf,true);}}
    kelp.mesh(day.leaves,scene).name='kelp';yield;
    const skins=[[0xff8a34,0xffe0a0],[0x54d6e6,0xeafff8],[0xf4cf4a,0x2a4c74]],fish=skins.map(([body,stripe],i)=>{const b=new Build(63+i);b.ghost(()=>{b.ball(0,0,0,.018,.034,.066,paint(body,K.glow,.4,1.9),8);b.ball(0,.002,.012,.0195,.031,.010,paint(stripe,K.glow,.4,.8),8);b.sheet(2,2,(u,v)=>[0,(v-.5)*.075*u,-.055-.05*u],paint(body,K.glow,.4,.7),true);b.sheet(2,2,(u,v)=>[0,.028+.026*v*sin(PI*u),(u-.5)*.07],paint(stripe,K.glow,.4,.6),true);});return b.geometry();});
    const n=look.lowPower?15:27,shoal=Array.from({length:n},(_,i)=>{const k=i%3,m=new T.Mesh(fish[k],look.surface);scene.add(m);return {m,q:r(.50,.62),y:[1.48,1.93,2.39][k]+r(-.063,.063),w:[.42,-.55,.34][k],a:k*2+floor(i/3)*TAU/(n/3)+r(-.03,.03),p:r(0,9),s:r(1.15,1.9)};});
    // Water: caustic nets, a bright edge and bubbles climbing past the fish.
    const jacket=new Build(66);jacket.ghost(()=>jacket.lathe(x,.72,z,[[.775,0],[.775,2.22]],40,C.pane));
    const water=jacket.mesh(day.own({settings:{transparent:true,depthWrite:false,side:T.DoubleSide},
        vertexShader:'attribute vec3 aUv;varying vec3 vP,vN;varying vec2 vU;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vU=vec2(atan(normal.x,normal.z),position.y);gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader:`varying vec3 vP,vN;varying vec2 vU;uniform sampler2D tGrit;uniform float uTime,uLite;
        void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float face=dot(N,V),edge=pow(1.-abs(face),2.6);
            float a=texture2D(tGrit,vU*vec2(.12,.16)+uTime*vec2(.009,-.006)).r,b=texture2D(tGrit,vU*vec2(.19,.14)-uTime*vec2(.007,.008)).g,net=smoothstep(.10,.0,abs(a-b));
            float up=smoothstep(.6,3.,vP.y);vec3 c=mix(vec3(.010,.13,.17),vec3(.05,.44,.46),up)+vec3(.16,.62,.56)*net*(.10+.34*up);
            float shine=smoothstep(.90,.97,sin(vU.x*1.0+.9))*.5;c+=edge*vec3(.30,.72,.72)+shine*vec3(.5,.62,.6)*step(0.,face);
            float k=face<0.?.80:.13+.55*edge+.22*shine+.10*net;if(uLite>.5){gl_FragColor=vec4(sqrt(c*.25),k);return;}gl_FragColor=vec4(c,k);}`}),scene);
    water.name='reef-water';water.renderOrder=11;const back=new T.Mesh(water.geometry,water.material.clone());look.materials.push(back.material);back.material.uniforms=water.material.uniforms;water.material.side=T.FrontSide;back.material.side=T.BackSide;back.renderOrder=0;scene.add(back);
    return {meshes:shoal.map(f=>f.m),update(t){for(const f of shoal){const a=f.a+t*f.w,q=f.q+.05*sin(t*.6+f.p),d=Math.sign(f.w);f.m.position.set(x+sin(a)*q,f.y+.10*sin(t*.5+f.p),z+cos(a)*q);f.m.rotation.set(.12*cos(t*.5+f.p),a+d*(PI/2+.12)+.14*sin(t*9+f.p*4),0,'YXZ');f.m.scale.setScalar(f.s);}}};
}

// Rin and Tilda's photo finish. A few chips of enamel pick out the two
// jackets and the cup even at the flight renderer's smallest pixel grid.
function raceArchive(b,path) {
    const ink=paint(0x122139,K.cloth,.24), paper=paint(0xffdf9f,K.cloth,.38);
    const blue=paint(0x2257ba,K.metal,.45), skin=paint(0xc67652,K.skin,.16);
    b.ghost(()=>b.at(...bar(-.074,1.77,1.086),()=>{
        b.box(0,.026,0,.64,.052,.245,P.walnut,.009);
        b.box(0,.207,-.028,.585,.341,.045,P.brass,.011);
        b.box(0,.205,.001,.55,.305,.016,paper);
        b.box(0,.216,.013,.51,.245,.01,ink);
        for (const k of [-1,1]) {
            b.box(k*.158,.164,.022,.121,.121,.011,k<0?C.coral:C.teal);
            b.box(k*.155,.245,.023,.079,.077,.011,skin);
            b.box(k*.16,.288,.024,.098,.039,.011,k<0?P.ebony:P.amberPaint);
            b.box(k*.126,.25,.034,.022,.026,.008,C.sail);
            b.box(k*.171,.144,.034,.021,.06,.008,C.sail);
        }
        if(path==='tie'){
            b.cyl(0,.101,.054,.06,.024,P.brass);
            b.cyl(0,.119,.054,.013,.078,P.brass);
            b.cyl(0,.185,.054,.039,.098,P.lampSoft,9,.072);
            for(const k of [-1,1])b.rod([k*.135,.163,.025],[k*.09,.24,.03],.012,skin,6);
        }else if(path==='school'){
            for(let i=0;i<6;i++)b.box(0,.136+.029*i,.031,.13-i*.009,.019,.016,i===5?P.lamp:P.teal);
            for(let i=0;i<10;i++)b.box(i*.054-.24,.321,.032,.054,.021,.012,i%2?P.black:C.sail);
        }else{
            // The commemorative blue tug carries the same white glove.
            b.box(0,.126,.094,.165,.075,.09,blue,.012);
            b.box(-.055,.186,.087,.07,.07,.07,blue,.012);
            b.box(.02,.132,.146,.048,.045,.009,C.sail);
            b.box(.02,.17,.146,.015,.05,.009,C.sail);
            b.box(-.056,.186,.127,.039,.026,.008,P.teal);
        }
    },.15));
}

export function* buildCanteenSteps({scene,camera,people=[],look,seats:guests,life:visitLife}){
    const r=random(61),d=look.lowPower?.74:1,b=new Build(61,d),g=new Build(64,d),marks=new Build(67),glow=new Glows(),has=id=>people.includes(id);
    const day=new Day(look,{sun:[-.60,.46,-.66],colour:[1,.85,.60],power:1.35,sky:.34,ring:[-.24,.74,.62]}),u=look.uniforms;
    g.occlude=false;veranda(b,g,marks,r);yield;
    shoreWall(b,g,r);yield;
    counter(b,g,r);columnStand(b,r);
    if(visitLife?.memory)raceArchive(b,visitLife.memory.path);
    yield;
    table(b,...TABLE);
    if(guests.storyteller)supper(b,...TABLE,r);
    else lantern(b,TABLE[0]-.05,.722,TABLE[1]-.06,.92);
    const seats=[[-2.36,2.98,1.92],[-.98,1.72,-.32],[-.62,3.40,-2.40]];for(const [i,[x,z]] of seats.entries())lowStool(b,x,z,[C.coral,C.aqua,C.corn][i]);
    table(b,-3.35,.05,.72,.52);lowStool(b,-3.95,-.45,C.aqua);lowStool(b,-2.75,.35,C.coral);b.ghost(()=>{lantern(b,-3.35,.722,.05,.92);tumbler(b,-3.15,.722,.22,1.05,0xd99a30);tumbler(b,-3.6,.722,-.10,1.05,0x4fae90);});
    harvestBoard(b,r);
    // Net floats strung across the room, lit from inside at dusk and dawn.
    b.ghost(()=>{for(const [k,[p,q]] of [[rim(PI*1.14,OUT-.2,3.05),[.4,3.05,2.4]],[rim(PI*1.60,OUT-.2,3.05),[1.5,3.2,.2]]].entries()){const pts=Array.from({length:19},(_,i)=>{const t=i/18;return [mix(p[0],q[0],t),mix(p[1],q[1],t)-.42*sin(PI*t),mix(p[2],q[2],t)];});b.tube(pts,.010,5,C.rope);for(let i=2;i<18;i+=2){const c=pts[i],w=.065+.022*(i*3%4)/3,hue=[0xffb257,0x5fe0cd,0xffd98a,0xff8e54][(i/2+k)%4];b.ball(c[0],c[1]-w,c[2],w,w,w,paint(hue,K.glow,.7,1.3),10);b.lathe(c[0],c[1]-.02,c[2],[[.03,0],[.03,.03],[0,.03]],7,P.brass);glow.add(c[0],c[1]-w,c[2],.30,hue,.26,0);}}});
    const lit=[];for(const a of [.30,-.42,-1.62]){const p=bar(a,1.82,2.24);b.ghost(()=>{b.rod([p[0],p[1]+.2,p[2]],[p[0],3.9,p[2]],.008,P.black,5);b.lathe(p[0],p[1],p[2],[[.02,0],[.10,.02],[.135,.10],[.12,.22],[.05,.28]],12,paint(0xffb458,K.glow,.5,2.1,A.flame));for(const y of [.0,.1,.2])b.lathe(p[0],p[1]+y,p[2],[[.10+.035*(y===.1),0],[.115+.035*(y===.1),.012],[.10+.035*(y===.1),.024]],12,P.brass);b.lathe(p[0],p[1]+.24,p[2],[[.17,0],[.13,.05],[.04,.12]],12,C.teal);});glow.add(p[0],p[1]+.1,p[2],.72,0xffa050,.40,A.flame);lit.push(p);}
    yield;b.ghost(()=>lagoon(b,g,r));yield;

    const set=b.mesh(look.surface,scene);set.name='architecture';set.frustumCulled=false;
    const green=g.mesh(day.leaves,scene);green.name='planting';green.frustumCulled=false;marks.mesh(look.surface,scene);
    const boards=new Build(65);disc(boards,HUB[0],0,HUB[1],OUT+.05,paint(0x7d5a3a,K.wood,.62,0,0,.5),72);boards.quad([HUB[0]-5,0,9],[8,0,9],[8,0,1],[HUB[0]-5,0,1],paint(0x7d5a3a,K.wood,.62,0,0,.5));
    const mirror=new Mirror(look,boards.mesh(look.surface,scene),{scale:look.lowPower?.32:.48,wet:.78});
    const glass=new Build(68);for(let i=0;i<BAYS;i++){const a=mix(...OPEN,i/BAYS),c=mix(...OPEN,(i+1)/BAYS);glass.sheet(6,5,(s,t)=>{const w=mix(a,c,s),k=[[OUT-.02,3.14],[OUT-.28,3.36],[OUT-.6,3.54],[5.2,3.92],[4.6,4.2],[4.2,4.34]][Math.round(t*5)]??[4.2,4.34];return rim(w,k[0],k[1]);},C.pane);}
    day.panes(glass,scene);
    day.horizon(scene,{level:SEA,lagoon:[-16,-26,88],farms:[[-22,-40,8,11,.5],[-52,-30,13,16,-.2],[-6,-62,12,14,.15]],foam:[[HUB[0],HUB[1],5.8],[-12,-25,3.1],[-31,-15,3.4],[-36,-49,12],...MILLS.map(([x,z,h])=>[x,z,h*.17])]});
    yield;
    const lamps=[...lit.map(p=>({p:[p[0],p[1]-.05,p[2]],i:2.4,r:4.6,soft:.35})),{p:[TABLE[0]-.05,1.02,TABLE[1]],i:1.1,r:3,soft:.25},{p:[-3.35,1.0,.05],i:.7,r:2.4,soft:.25},...[PI*1.0,PI*.868].map(a=>({p:rim(a,4.95,2.5),i:1.6,r:3,soft:.4})),
        {p:[COL[0]-.2,1.8,COL[1]+1.05],i:2.4,r:3.6,cool:1,soft:.6},{p:[COL[0]-1.1,1.8,COL[1]-.1],i:1.6,r:3.2,cool:1,soft:.6},{cool:1,p:[-9,5,-8],i:62,r:26,soft:4},{cool:1,p:[-8,6,6],i:46,r:26,soft:4},{cool:1,p:[4,7,9],i:16,r:18,soft:3}];
    yield* look.lightSteps({min:[-6.4,0,-6.6],max:[6.8,4.6,8],cell:look.lowPower?.36:.29},b.finishRoom(),lamps,{bounce:.4,ambient:[.016,.12]});
    u.uWarm.value.setRGB(1,.60,.29);u.uCool.value.setRGB(.42,.68,.90);u.uFog.value.setRGB(.44,.71,.79);u.uHaze.value=.0012;u.uFar.value=5;u.uGain.value=.70;
    look.accent(0,[COL[0],1.8,COL[1]],3.4,.05,.42,.42);
    glow.add(COL[0],2.0,COL[1],2.1,0x2ac8c0,.20,0,1.3);
    for(let i=0;i<22;i++){const a=r(0,TAU),q=r(.1,.66);glow.drift(COL[0]+sin(a)*q,.8,COL[1]+cos(a)*q,r(.010,.022),0xbff8f0,.9,r(.16,.34),2.0,.02);}
    for(let i=0;i<30;i++)glow.drift(r(-5,3),r(.3,2),r(-4,5),r(.007,.013),0xffe6b0,.5,r(.02,.06),r(1.2,2),.4);
    // Share the bar's existing light batch. A short fading plume marks the
    // stern of each ship, even when the canopy briefly masks its bow.
    const firstJet=glow.items.length;
    const perShip=6,steps=4;
    for(let i=0;i<2*perShip;i++)for(let j=0;j<steps;j++)
        glow.add(0,0,0,0,j?0x2698ff:0x9feaff,3.4/(1+j),A.flame);
    const jets=glow.mesh(look,scene).geometry.attributes.iA;
    const flame=new T.Vector3();
    function exhaust(craft,start){
        if(!craft.exhaust||!craft.visible)return;
        craft.updateMatrix();
        for(const socket of craft.exhaust){
            for(let j=0;j<steps;j++){
                flame.copy(socket);
                flame.z+=.48+j*1.07;
                flame.applyMatrix4(craft.matrix);
                jets.setXYZW(start++,flame.x,flame.y,flame.z,craft.scale.x*(2.35-.26*j));
            }
        }
        jets.needsUpdate=true;
    }
    const life=yield* reef(look,day,scene,r);yield;
    const boat=(seed,len,p,load)=>{const q=new Build(seed);skiff(q,len,p,load,r);return q.mesh(look.surface,scene);},moor=boat(71,6.4,C.lime,1),launch=boat(72,7.4,C.teal,2);
    const mills=MILLS.map(([x,z,h],i)=>{const m=new Build(73);rotor(m,h);const o=m.mesh(look.surface,scene);o.position.set(x,SEA+h*.9,z+h*.2);o.rotation.y=.35;o.userData.rate=.4+.08*i;return o;});
    const birds=flock(look,scene,look.lowPower?3:6,[-18,4.6,-24],r);yield;

    // ---- The people. Everyone here has come off a shift or is about to start one.
    const anchors={},cast=[],put=(id,x,z,yaw,o={},y=0)=>{const f=barFigure(look,id,o);f.root.position.set(x,y,z);f.root.rotation.y=yaw;scene.add(f.root);cast.push(f);return f;};
    let pot,cup,stream,pod,mug,glassware,slate,spy;
    // Tea is poured from a height, to put the sea air in it.
    const kp=bar(-.62,1.10),keeper=put('docker',kp[0],kp[2],-.62+.12,{phase:1,legs:PLANT,spine:{slouch:.06,twist:-.08},gaze:{pitch:.18,meet:.35},hands:[.95,.35],dress:{vest:paint(0x1f8680,K.cloth,.2),coat:paint(0xd8ceb2,K.cloth,.12),sleeve:0xd2c7a8,roll:.55},
        attention(q,t){const c=t%11,e=pulse(c,1.2,2.6,4.7,5.9);q.lift=e;q.flow=pulse(c,1.55,1.75,5.3,5.55);q.pitch+=.24*(1-e)+.10*e;q.yaw-=.14;q.smile=.55*(1-q.flow)+.2;q.brow+=.4*e;q.torso.rotation.z+=.03*e;},
        move(q){const e=q.lift,f=q.flow,y=1.27+.34*e,tilt=.95*max(f,smooth(0,.6,e)*.4);pot.position.set(-.17,y,.35);pot.rotation.set(0,.0,-tilt,'YXZ');q.right.reach(-.27,y+.005,.33,[.55,.1,.8],[.9,.1,-.3]);
            const spout=[-.17+.20*cos(tilt)-.09*sin(tilt)*-1,y+.09*cos(tilt)-.20*sin(tilt)],low=1.135;stream.visible=f>.05;stream.position.set(.035,low,.42);stream.scale.set(.7+.3*f,max(.01,spout[1]-low),1);
            q.restHand(q.left,.20,1.135,.44,[-.62,-.05,.78],[-.55,-.6,-.2]);cup.position.set(.035,1.09,.42);}});
    pot=keeper.hold(q=>{q.lathe(0,-.09,0,[[0,0],[.055,0],[.085,.05],[.08,.11],[.045,.16],[.03,.175],[.035,.185],[.012,.20],[.014,.215],[0,.225]],14,P.brass);q.tube([[.075,-.03,0],[.13,0,0],[.15,.07,0],[.20,.09,0]],.014,7,P.brass,[.018,.013,.010,.008],1,4);q.tube([[-.06,.07,0],[-.13,.07,0],[-.135,-.02,0],[-.075,-.05,0]],.010,6,C.teak,undefined,1,4);},look.surface);
    cup=keeper.hold(q=>tumbler(q,0,0,0,1.1,0xd99a30),look.surface);stream=keeper.hold(q=>q.rod([0,0,0],[0,1,0],.0055,paint(0xf0b456,K.glow,.6,1.3),5),look.surface);
    yield;
    if(guests.storyteller){
        // The catch grows with every telling. The other two know the story.
        const seat=(id,i,o)=>put(id,...seats[i],{legs:SIT,...o},-.44);
        seat(guests.storyteller,0,{phase:3,spine:{slouch:.12,twist:.10},lean:[.05,0,0],gaze:{yaw:.12,meet:.45},hands:[.12,.12],
            attention(q,t){const c=t%9,e=pulse(c,1.0,1.5,2.3,2.7)*.45+pulse(c,2.7,3.3,6.6,7.5);q.size=e;q.pitch+=.05-.10*e;q.yaw+=.30*sin(t*.7);q.brow+=.9*e;q.smile=.35+.6*pulse(c,4.2,4.8,7.5,8.4);q.torso.rotation.x-=.05*e;},
            move(q,t){const w=.10+.25*q.size,y=1.24+.10*q.size+.012*sin(t*5)*q.size,z=.40-.03*q.size;q.left.reach(w,y,z,[.02,.35,.92],[-1,.05,0]);q.right.reach(-w,y,z,[-.02,.35,.92],[1,.05,0]);}});
        yield;
        const sheller=seat(guests.sheller,1,{phase:7,spine:{slouch:.20,tilt:.05},lean:[.05,0,0],gaze:{pitch:.30,meet:-.2},hands:[.95,.85],
            attention(q,t){const c=(t+1.2)%9,l=pulse(c,4.7,5.3,7.6,8.5);q.up=l;q.pitch-=.30*l;q.yaw-=.34*l;q.smile=.9*l;},
            move(q,t){const k=.5+.5*sin(t*2.6),drop=smooth(.62,.98,k)*(1-q.up);pod.position.set(.035,1.235,.37);pod.rotation.set(.2,.5,.15);q.left.reach(.10,1.215,.345,[-.72,.12,.66],[-.2,.3,-.9]);q.right.reach(-.06-.10*drop,1.245-.05*drop,.375+.05*drop,[.6-.4*drop,-.15,.75],[.3,-.8,-.2]);}});
        pod=sheller.hold(q=>{q.ball(0,0,0,.075,.014,.02,C.lime2,8);for(let i=0;i<4;i++)q.ball(-.045+i*.03,.012,.004,.012,.010,.012,C.corn,6);},look.surface);
        yield;
        if(guests.listener){
            const listener=seat(guests.listener,2,{phase:11,spine:{slouch:.24,tilt:-.06},lean:[.05,0,0],gaze:{yaw:.10,pitch:.06,meet:2.2},hands:[1.05,.3],
                attention(q,t){const c=t%9;q.sip=pulse(c,.4,1.4,2.2,3.0);q.pitch+=.02+.10*q.sip+.05*sin(t*8)*pulse(c,5,5.4,6.8,7.4);q.yaw+=.18;},
                move(q){const s=q.sip,y=1.24+.20*s,z=.38-.13*s;glassware.position.set(-.09+.07*s,y,z);glassware.rotation.x=-.65*s;q.right.reach(-.165+.07*s,y,z-.03,[.55,.1,.75],[.8,0,-.4]);q.restHand(q.left,.18,1.19,.45,[-.4,-.08,.9],[0,-1,.1]);}});
            glassware=listener.hold(q=>tumbler(q,0,-.05,0,1.08,0x4fae90),look.surface);
            yield;
        }
    }
    // Contacts keep their usual haunts; without them the regulars drop in.
    if(has('stock-traffic')||guests.counter){
        const traderHere=has('stock-traffic'),sp=bar(-.78,2.60),drinker=put(traderHere?'stock-traffic':guests.counter,sp[0],sp[2],PI-.78+.75,{legs:PERCH,phase:5,spine:{slouch:.18,tilt:.05},gaze:{yaw:.10,pitch:.10,meet:1.05},hands:[1.0,.3],
            attention(q,t){const c=t%12;q.sip=pulse(c,7,8,9.4,10.4)*(1-q.look);q.pitch+=.10*q.sip;q.yaw+=.25*pulse(c,2,2.8,5.4,6.2);},
            move(q){const s=q.sip,y=1.19+.22*s,z=.36-.10*s;mug.position.set(-.08+.06*s,y,z);mug.rotation.x=-.6*s;q.right.reach(-.155+.06*s,y,z-.03,[.55,.1,.75],[.8,0,-.4]);q.left.reach(.20,.98,.30,[-.4,-.35,.8],[-.2,-1,.2]);},...propPose(look,'mug')},-.13);
        mug=drinker.hold(q=>{q.lathe(0,-.055,0,[[0,0],[.042,0],[.046,.02],[.044,.105],[.038,.105],[.037,.09],[0,.09]],14,C.teal);q.tube([[.042,.035,0],[.078,.03,0],[.078,-.025,0],[.042,-.03,0]],.006,6,C.teal,undefined,1,4);},look.surface);if(traderHere)anchors['stock-traffic']=drinker.mark;
        yield;
    }
    if(has('crew')){
        const f=put('crew',-3.72,-2.55,.95,{phase:2,spine:{slouch:.10,twist:-.10},gaze:{pitch:.38,meet:0},hands:[.4,.85],attention(q,t){const n=pulse(t%10,5,5.7,8,8.8);q.nod=n;q.yaw-=.6*n;q.pitch-=.36*n;},
            move(q,t){slate.position.set(.02,1.13+.02*q.nod,.33);slate.rotation.set(-1,.06,.05);q.left.reach(.14,1.08,.28,[-.45,.3,.8],[-.6,.5,.1]);q.right.reach(-.15+.05*sin(t*3.1)*(1-q.nod),1.20,.24,[.6,-.4,.7],[.25,-1,.2]);},...propPose(look,'read')});
        slate=f.hold(q=>{q.box(0,0,0,.25,.18,.016,C.teak,.006);q.box(0,0,.010,.22,.15,.004,C.lime);for(let i=0;i<5;i++)q.box(-.02,.05-i*.025,.014,.15-i*.013,.007,.002,i%2?C.teal:P.black);},look.surface);anchors.crew=f.mark;yield;
    }
    // The old pilot leans at the rail and counts the boats home.
    const rp=rim(PI*1.45,OUT-.55),watch=put(guests.rail??'lane-patron',rp[0],rp[2],.55,{phase:4,legs:LEAN,lean:[-.02,0,.05],spine:{slouch:.10,twist:-.10},gaze:{yaw:-1.0,pitch:-.02,meet:.05},hands:[.95,.4],
        attention(q,t){const e=pulse(t%14,3,4.2,9,10.2)*(1-q.look);q.spy=e;q.yaw=mix(q.yaw,-.92,e);q.torso.rotation.y-=.28*(1-q.look);},
        move(q){const e=q.spy,x=mix(-.16,-.10,e),y=mix(1.06,1.60,e),z=mix(.30,.20,e);spy.position.set(x,y,z);spy.rotation.set(mix(.5,-.02,e),mix(.3,-.92,e),0,'YXZ');q.right.reach(x-.02,y-.045,z-.02,[-.2+.1*e,.5,.8],[.2,.7,-.2]);q.left.reach(.24,.98,.05,[.2,-.3,.9],[-.9,-.2,.1]);}});
    spy=watch.hold(q=>{q.at(0,0,0,()=>{q.lathe(0,-.05,0,[[0,0],[.017,0],[.017,.11],[.023,.115],[.023,.24],[.030,.245],[.030,.36],[.034,.365],[.034,.39],[0,.385]],10,P.brass);q.lathe(0,.12,0,[[.0245,0],[.0245,.09]],10,C.teak);},0,PI/2);},look.surface);if(has('lane-patron'))anchors['lane-patron']=watch.mark;
    yield;
    // Any other contact takes a free place in plain view of the counter.
    const places=[[-.62,-1.75,.80,LEAN],[.10,1.05,.55,PLANT],[-4.35,1.55,1.15,LEAN],[-2.25,-1.05,.95,PLANT],[1.35,1.75,.20,PLANT],[-1.15,.55,.75,PLANT]],own=new Set(['mara-vek','rin-vek','drifter','docker']);
    const coats=[0x2f5d74,0x8a5a34,0x586b43,0x7a3f3a,0x51507a,0xa58a4a];let k=0,rin;
    for(const id of people){
        if(anchors[id])continue;const [x,z,yaw,legs]=places[k%places.length],i=k++,shift=floor(i/places.length)*.55,look2=own.has(id)?id:['drifter','docker','crew','lane-patron'][i%4],coat=coats[i%6];let drink;
        const f=put(look2,x+shift,z+shift*.4,yaw,{contact:id,phase:2+i*2.7,legs,spine:{slouch:.08+.03*(i%3),tilt:.03*(i%2?1:-1)},gaze:{yaw:i%2?-.3:.25,meet:0},hands:[1,.45],dress:own.has(id)?{}:{coat:paint(coat,K.cloth,.18),sleeve:coat},
            attention(q,t){q.sip=pulse((t+i*3)%13,6,7,8.2,9.2)*(1-q.look);q.pitch+=.08*q.sip;},
            move(q){const s=q.sip,y=1.13+.29*s,z2=.30-.05*s;drink.position.set(-.13+.10*s,y,z2);drink.rotation.x=-.6*s;q.right.reach(-.205+.10*s,y,z2-.03,[.55,.1,.75],[.8,0,-.4]);q.left.reach(.21,.92,.13,[-.35,-.75,.5],[-.85,.1,-.3]);},...propPose(look,'sip')});
        drink=f.hold(q=>tumbler(q,0,-.05,0,1.05,i%2?0xd99a30:0x4fae90),look.surface);f.id=id;anchors[id]=f.mark;if(id==='rin-vek')rin=f;yield;
    }
    for(const m of [set,green])day.cast(m);for(const f of cast)f.root.traverse(o=>{if(o.isMesh)day.cast(o);});day.cover(scene,[-.5,.8,.4],8.6,60);
    const feet=cast.map(f=>{const p=f.root.position,y=f.root.rotation.y;return [p.x+sin(y)*.05,0,p.z+cos(y)*.05,.34,.34,.62];});
    contacts(scene,[...feet,...seats.map(([x,z])=>[x,0,z,.32,.32,.5]),[TABLE[0],0,TABLE[1],.62,.62,.6],[-3.35,0,.05,.5,.5,.5],[-3.95,0,-.45,.3,.3,.5],[-2.75,0,.35,.3,.3,.5],...[.42,-.18,-.78,-1.86].map(a=>[...bar(a,2.66),.3,.3,.6]),[COL[0],0,COL[1]+.2,2.7,2.6,.62],[BOARD[0],0,BOARD[1],1.05,.3,.5,BOARD[2]]]);
    const mark=(id,p)=>{const o=new T.Object3D();o.position.set(...p);scene.add(o);anchors[id]=o;};
    if(visitLife?.memory)mark('keepsake',bar(-.074,1.77,1.77));
    mark('missions',[BOARD[0],2.95,BOARD[1]]);mark('guilds',rim(PI*1.072,5.1,3.18));mark('message',bar(-1.47,1.86,1.78));
    mirror.hidden=[...cast.flatMap(f=>f.trifles),...life.meshes,...mills];day.lampShips(scene,3);
    const eye=new T.Vector3(3.95,2.16,7.5),aim=new T.Vector3(-1.15,1.52,-1.5);
    return {anchors,mirror,rin,
        resize(aspect){const h=T.MathUtils.degToRad(57);camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(Math.tan(h/2)/max(.4,aspect))),28.5,56);camera.aspect=aspect;camera.updateProjectionMatrix();},
        update(t,hovered,pan=0){
            u.uTime.value=t;camera.position.set(eye.x+sin(t*.11)*.045+pan*.3,eye.y+sin(t*.083+1)*.014,eye.z);camera.up.set(0,1,0);camera.lookAt(aim);
            life.update(t);birds(t);for(const f of cast)f.update(t,anchors[hovered]===f.mark);for(const m of mills)m.rotation.z=-t*m.userData.rate;
            moor.position.set(-8.9,SEA+.02+sin(t*.9)*.07,-11.5);moor.rotation.set(sin(t*.7)*.02,.42+sin(t*.23)*.03,sin(t*.83)*.05,'YXZ');
            const a=t*.055;launch.position.set(-9+sin(a)*9,SEA+sin(t*1.3)*.07,-44+cos(a)*8);launch.rotation.set(-.05,Math.atan2(cos(a)*9,-sin(a)*8),.06,'YXZ');
        },
        traffic(t,hauler,escort){
            // Cross the open strip below the roof beam. The two lanes are
            // staggered in depth, clear of the turbine blades and island spires.
            const a=(t*1.85+170)%320,c=(t*3.1+69)%205;
            flyAlong(hauler,a-262,7.8,-69,1,0,0,.18);
            flyAlong(escort,44-c,3.89,-32,-1,0,0,-.32);
            exhaust(hauler,firstJet);
            exhaust(escort,firstJet+perShip*steps);
        },
        dispose(){day.dispose();}};
}
