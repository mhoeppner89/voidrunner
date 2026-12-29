// The Helix bar: a dark-timber saloon bolted inside a freeport hull. A panorama
// of the Shattered Crown to the left, Mara's counter running away to the right.
import * as THREE from 'three';
import {porterTrip,samplePerson,progress} from './helixMotion.js';
import {Build,Glows,Mirror,finishBuild,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,lettering,span,bottle,tumbler,lantern,pendant,stool,pipe,gauge,seal,longhorn,crate,filterBank} from './opusHelixProps.js';
import {barFigure,barRoster} from './barCustomers.js';
import {SIT,PERCH,LEAN} from './opusHelixPeople.js';
import {orbitSky,crown,sighted,cream,sage} from './stationOrbit.js';

const {sin,cos,PI,abs,min,max}=Math,TAU=PI*2;
const CARDS=[-1.5,3.05],SEATS=[[-2.42,2.72,1.25],[-1.02,2.12,-.42],[-1.2,3.98,2.85]];
const TOP=1.08,CEIL=3.45,BACK=-3.35,LEFT=-6.6;

// A moment with a fast onset, a hold and a slower release. The gestures
// below share events, but each participant reacts at a different time.
function beat(t,a,b,c,d){
    return smooth(a,b,t)*(1-smooth(c,d,t));
}

const cardStock=paint(0xe4cfa4,K.cloth,.09);
const cardRed=paint(0xa32c1c,K.cloth,.08),cardBlue=paint(0x224069,K.cloth,.14);
function playingCard(b,i){
    b.box(0,0,0,.057,.086,.0019,cardStock);
    const ink=i%2?cardRed:cardBlue;
    // A bordered back towards the other players and pips towards the owner.
    b.box(0,0,.0013,.049,.077,.0006,cardBlue);
    b.at(0,0,.0018,()=>b.box(0,0,0,.023,.023,.0006,P.brass),0,0,PI/4);
    for(const k of [-1,1]){
        b.box(k*.018,k*.031,-.0013,.008,.012,.0006,ink);
        b.at(k*.007,k*.009,-.0014,()=>b.box(0,0,0,.013,.013,.0007,ink),0,0,PI/4);
    }
}

// The hand and its fan share a wrist frame. Fingers fold under the
// short edge onto the blue backs. The thumb presses against the faces.
const fanOffset=side=>new THREE.Vector3(-side*.026,.045,.073);
function cardGrip(b,side,{skin,glove,tipless}){
    const p=glove??skin,tip=tipless?skin:p,offset=fanOffset(side);
    b.ball(0,0,0,.028,.026,.027,p,10);
    b.at(...offset.toArray(),()=>{
        // Round the hand over the knuckles where the fingers turn up.
        b.ball(.003*side,-.028,.018,.042,.016,.013,p,12);
        b.sheet(16,8,(u,v)=>{
            const a=u*TAU,w=.025+.018*smooth(.05,.81,v),d=.021-.006*v;
            return [side*(.026-.023*v)-w*sin(a),-.045+.017*v+d*cos(a),-.089+.11*v,
                tint(p,1-.23*smooth(.52,1,v)+.08*cos(a))];
        },p);
        for(let i=0;i<4;i++){
            const x=side*(i-1.5)*.0205,h=[.035,.041,.032,.019][i];
            const pad=.015+.075*x;
            const joints=[[x,-.029,.009],[x,-.018,.031],[x+.003*side,h*.28,.033],
                [x*.93,h-.009,pad+.006],[x*.84,h,pad]];
            b.tube(joints,.01,7,tip,[.011,.010,.0105,.0085,.007],1,2);
            if(tipless)b.tube(joints.slice(0,2),.012,7,p);
            b.ball(x*.84,h,pad,.007,.007,.007,tint(tip,1.08),6);
        }
        b.tube([[-side*.009,-.039,-.055],[-side*.027,-.02,-.04],
            [-side*.029,.008,-.022],[-side*.010,.024,-.011]],.014,8,tip,[.018,.016,.013,.010],1,3);
    });
}

function shell(b,g){
    const r=random(12);
    // Rear wall: stacked hull plates between ribs.
    b.box(-.8,CEIL/2,BACK-.12,12.4,CEIL,.2,P.hullDark,0);
    for(let x=-5;x<4.4;x+=1.18){
        b.box(x+.59,.5,BACK+.02,1.1,.9,.06,P.hull,.02);b.box(x+.59,1.75,BACK+.01,1.1,1.45,.05,tint(P.hull,.85),.02);b.box(x+.59,2.95,BACK+.03,1.1,.8,.08,P.hullDark,.02);
        b.box(x,CEIL/2,BACK+.07,.13,CEIL,.16,P.hullLight,.03);b.box(x,1.02,BACK+.13,.19,.12,.1,P.iron,.02);
        for(let k=0;k<4;k++)b.ball(x+.12+k*.31,.94,BACK+.055,.012,.012,.01,P.steel,6);
    }
    // Ceiling grid, trunking and cables.
    b.box(-.8,CEIL+.12,2.6,13.4,.2,12.4,P.black,0);
    for(let x=-5.8;x<4.5;x+=1.45){b.box(x,CEIL-.09,2.4,.16,.26,11.8,P.hull,.03);b.box(x,CEIL-.24,2.4,.26,.045,11.8,P.hullLight,.012);for(let z=-3;z<6;z+=.55)b.box(x,CEIL-.08,z,.2,.18,.05,P.hullDark,.01);}
    for(const z of [-2.7,-1.3,.15,1.6,3.1,4.6])b.box(-.8,CEIL-.05,z,12,.16,.11,P.hullDark,.02);
    pipe(b,[[-6.4,3.13,-2.25],[-3.4,3.13,-2.25],[-2.9,3.13,-2.4],[-2.75,3.13,-3.1],[-2.75,2.95,-3.2],[-2.75,1.2,-3.2]],.055,P.copper);
    pipe(b,[[-6.4,3.02,-1.9],[-1.6,3.02,-1.9],[-1.2,3.0,-2.1],[-1.05,2.9,-2.6]],.04,P.iron,1.1);
    pipe(b,[[-6.4,3.18,-.35],[4.2,3.18,-.35]],.09,P.hullLight,1.5);pipe(b,[[-6.4,3.2,-.1],[4.2,3.2,-.1]],.035,P.copper,1.2);
    for(let i=0;i<5;i++){const x=-5.4+i*1.35,z=-.9+r(-.3,.3);b.tube([[x,3.28,z],[x+.35,2.98-r(0,.16),z+.05],[x+.75,2.98-r(0,.16),z+.12],[x+1.2,3.28,z+.1]],.011,5,P.black,undefined,1,5);}
    // Panorama: canted frame, sill with a bench below it, three heavy mullions.
    const wall=(x,z,ry,len,n)=>b.at(x,0,z,()=>{
        b.box(0,.33,-.1,len,.66,.3,P.hullDark,.03);b.box(0,.7,.02,len,.1,.36,P.hullLight,.025);b.box(0,.6,.09,len-.1,.03,.03,P.lampSoft,.004);
        b.box(0,3.22,-.1,len,.46,.34,P.hullDark,.03);b.box(0,2.98,.03,len,.06,.3,P.hullLight,.02);
        for(let i=0;i<=n;i++){const u=-len/2+len*i/n;b.prism([[-.2,.72],[.2,.72],[.1,1.15],[.1,2.55],[.2,3.0],[-.2,3.0],[-.1,2.55],[-.1,1.15]],.24,P.hull,u,0,0);b.box(u,1.85,.13,.07,1.3,.05,P.hullLight,.01);b.box(u,1.85,.16,.018,.9,.012,P.ice,.003);for(const y of [.9,1.08,2.62,2.82])b.ball(u,y,.13,.022,.022,.014,P.steel,8);}
        for(let i=0;i<n;i++){const u=-len/2+len*(i+.5)/n;b.box(u,.98,0,len/n,.022,.04,P.iron,.004);}
    },ry);
    wall(LEFT,2.2,PI/2,11.1,6);wall(-6.08,BACK+.02,0,1.05,1);
    // Buttoned bench under the glass.
    b.at(LEFT+.42,0,1.4,()=>{b.box(0,.2,0,8.4,.4,.5,P.ebony,.02);for(let i=0;i<7;i++){b.box(-3.6+i*1.2,.46,.01,1.16,.14,.5,P.ox,.05);b.box(-3.6+i*1.2,.74,-.2,1.16,.42,.12,P.ox,.05);for(const k of [-.3,0,.3])b.ball(-3.6+i*1.2+k,.76,-.135,.014,.014,.01,P.brass,6);}},PI/2);
}
function roundTable(b,x,z,h=.74,r=.42){
    b.at(x,0,z,()=>{b.lathe(0,0,0,[[0,0],[.27,0],[.27,.03],[.08,.07],[.05,.14],[.045,h-.14],[.14,h-.05]],18,P.iron);b.lathe(0,h-.05,0,[[0,0],[r,0],[r+.012,.016],[r,.034],[0,.035]],28,P.walnut);b.tube(Array.from({length:29},(_,i)=>[sin(i*TAU/28)*(r+.006),h-.034,cos(i*TAU/28)*(r+.006)]),.009,6,P.brass);});
}
function chair(b,x,z,yaw,p=P.walnut){
    b.at(x,0,z,()=>{
        b.lathe(0,.405,0,[[0,0],[.19,0],[.2,.02],[.19,.045],[0,.05]],18,p);
        for(const [u,v] of [[-.15,.14],[.15,.14],[-.14,-.15],[.14,-.15]])b.rod([u*1.18,0,v*1.18],[u,.41,v],.017,p,7,.014);
        for(const k of [-1,1])b.rod([k*.165,.16,.155],[k*.155,.16,-.165],.009,p,5);
        const rim=Array.from({length:15},(_,i)=>{const a=-1.45+2.9*i/14;return [sin(a)*.2,.84-.05*abs(a)**2*.6,-cos(a)*.19-.03];});b.tube(rim,.021,7,p);
        for(let i=0;i<7;i++){const q=rim[1+i*2];b.rod([q[0]*.86,.44,q[2]*.86+.01],q,.0095,p,5);}
    },yaw);
}
function counter(b){
    const x0=-1.9,x1=4.3,mid=(x0+x1)/2,len=x1-x0;
    // The oak cap sits over insulated cold lockers with recessed handles.
    b.box(mid,.54,-.74,len,1.0,.56,P.hullDark,.01);b.box(mid,.075,-.44,len,.15,.06,P.iron,.01);b.box(mid,.955,-.435,len,.05,.05,P.brass,.012);
    b.box(mid,.985,-.40,len,.014,.018,P.lamp,.002);
    for(let i=0;i<8;i++){
        const x=x0+.4+i*.775;b.box(x,.54,-.45,.7,.77,.053,P.hullLight,.024);
        b.box(x,.54,-.418,.56,.63,.03,P.hull,.027);
        b.box(x,.73,-.395,.27,.078,.023,P.black);
        b.box(x,.75,-.379,.24,.023,.02,P.steel);
        b.box(x+.2,.74,-.39,.048,.029,.02,i===2?P.lamp:P.teal);
        for(let k=-2;k<=2;k++)b.box(x,.33+k*.032,-.395,.39,.014,.02,P.black);
        b.box(x+.387,.54,-.432,.075,.82,.055,P.ebony,.014);b.box(x+.387,.9,-.4,.05,.05,.02,P.brass,.012);b.box(x+.387,.2,-.4,.05,.05,.02,P.brass,.012);
    }
    // Thick top with a rolled brass nosing and worn boards.
    b.box(mid,TOP-.045,-.7,len+.06,.09,.76,{...P.walnut,s:.74},.02);
    b.tube([[x1,TOP-.04,-.315],[x0+.16,TOP-.04,-.315],[x0+.02,TOP-.04,-.36],[x0-.05,TOP-.04,-.48],[x0-.05,TOP-.04,-.95],[x0,TOP-.04,-1.07]],.021,10,P.brass,undefined,1,6);
    b.box(x0+.02,.54,-.74,.05,.84,.5,P.walnut,.012);
    // Foot rail.
    b.tube([[x1,.2,-.2],[x0+.1,.2,-.2],[x0-.12,.2,-.32],[x0-.15,.2,-.8]],.022,10,P.brass,undefined,1,6);for(let x=x0+.35;x<x1;x+=.95){b.rod([x,.2,-.2],[x,.13,-.42],.012,P.brass,6);b.ball(x,.2,-.2,.032,.032,.032,P.brass,8);}
}
function backBar(b,g){
    const x0=-.35;
    b.box(1.85,.46,-3.0,4.5,.92,.55,P.ebony,.012);b.box(1.85,.94,-2.99,4.56,.05,.62,P.walnut,.014);
    for(let i=0;i<7;i++){const x=-.05+i*.62;b.box(x,.47,-2.72,.54,.72,.03,P.walnut,.012);b.box(x,.47,-2.705,.4,.56,.02,tint(P.walnut,.6),.012);b.ball(x+.2,.6,-2.69,.016,.016,.016,P.brass,8);}
    // Bottle cages bolt to a common header under the station duct.
    filterBank(b,1.89,3.21,-2.12,4.66,6,P.hullLight,P.ice);
    for(let k=0;k<3;k++){
        const x=x0+.74+k*1.42;
        b.sheet(8,30,(u,v)=>{const y=v*1.7,f=.10+.62*Math.exp(-(y%.4)*(y%.4)*22)*(y<1.25?1:.3)*(1-.5*abs(u-.5));return [x-.65+u*1.3,1.0+y,-3.25,paint(0xd8782c,K.glow,.6,max(.06,f))];},P.ebony);
        for(const y of [1.02,1.42,1.82])b.box(x,y+.33,-3.24,1.24,.02,.02,P.lampSoft,.002);
        const arch=[[-.62,2.1],[-.62,2.26],[-.47,2.39],[.47,2.39],[.62,2.26],[.62,2.1]];
        for(const y of [1.09,1.5,1.9])b.box(x,y,-2.9,1.31,.026,.031,P.steel);
        b.prism([[-.72,2.72],[-.72,2.1],...arch,[.72,2.1],[.72,2.72]].reverse(),.14,P.hullDark,x,0,-3.0);
        b.tube(arch.map(([u,v])=>[x+u,v,-2.92]),.014,7,P.brass);b.lathe(x,2.5,-2.925,[[0,-.01],[.05,-.01],[.05,.01],[0,.01]],10,P.brass);
        for(const y of [1.36,1.76,2.16]){b.box(x,y,-3.08,1.28,.022,.3,paint(0x8fb2b0,K.glass,.95,.3),.004);b.box(x,y-.008,-2.925,1.28,.014,.012,P.lamp,.002);}
        for(const [row,y] of [.965,1.373,1.773].entries())for(let i=0;i<11;i++)bottle(b,x-.56+i*.112+sin(i*9+row)*.012,y,-3.05+.05*sin(i*5+k*3+row),.24+.09*abs(sin(i*2.7+row*1.3+k)),i+row*3+k*4);
    }
    for(let k=0;k<4;k++){const x=x0+.03+k*1.42;b.at(x,0,-2.95,()=>{b.box(0,.99,0,.17,.1,.2,P.walnut,.02);b.lathe(0,1.04,0,[[.075,0],[.08,.03],[.05,.06],[.06,.12],[.052,.6],[.062,1.06],[.05,1.1],[.08,1.15],[.08,1.2]],14,P.walnut);b.lathe(0,1.1,0,[[.064,0],[.068,.01],[.064,.02]],14,P.brass);b.lathe(0,2.1,0,[[.064,0],[.068,.01],[.064,.02]],14,P.brass);});}
    // Fascia carrying the guild seals, with downlights in its underside.
    b.box(1.9,3.22,-2.55,4.75,.5,.8,P.hullDark,.03);b.at(0,-.25,0,()=>{
    b.box(1.9,2.98,-2.55,4.75,.56,.9,P.hull,.03);b.box(1.9,2.98,-2.085,4.6,.44,.03,P.ebony,.012);b.box(1.9,3.235,-2.07,4.75,.045,.07,P.brass,.012);b.box(1.9,2.725,-2.07,4.75,.045,.07,P.brass,.012);
    for(let i=0;i<8;i++)b.box(-.2+i*.6,2.69,-2.35,.34,.02,.07,P.lamp,.004);
    seal(b,.62,2.985,-2.04,.2,'trade');seal(b,1.18,2.985,-2.04,.2,'salvage');seal(b,1.72,2.985,-2.04,.165,'star',P.iron);seal(b,2.2,2.985,-2.04,.165,'peak',P.iron);
    longhorn(b,-.08,2.98,-2.02,.62);
    for(let i=0;i<5;i++)b.box(.35+i*.55,3.29,-2.0,.2,.02,.05,P.lamp,.004);});
}
function still(b){
    // The house still: a glass column of amber spirit inside a copper double helix.
    b.at(-.93,0,-2.86,()=>{
        b.lathe(0,0,0,[[0,0],[.33,0],[.33,.06],[.27,.1],[.27,.42],[.3,.46],[.3,.52],[.2,.62]],22,P.copper);b.lathe(0,.2,0,[[.275,0],[.285,.015],[.275,.03]],22,P.brass);
        b.lathe(0,.62,0,[[.135,0],[.135,1.62]],18,paint(0xd9791e,K.liquid,.95,1.5));
        for(const y of [.6,1.38,2.2])b.lathe(0,y,0,[[.13,0],[.18,.012],[.18,.05],[.13,.062]],20,P.brass);
        for(const o of [0,PI])b.tube(Array.from({length:71},(_,i)=>{const t=i/70,a=o+t*TAU*3.5;return [sin(a)*.215,.66+t*1.54,cos(a)*.215];}),.021,8,P.copper);
        for(let i=0;i<4;i++){const a=i*TAU/4+.5;b.rod([sin(a)*.2,.6,cos(a)*.2],[sin(a)*.2,2.24,cos(a)*.2],.008,P.brass,6);}
        b.lathe(0,2.25,0,[[.18,0],[.25,.05],[.26,.22],[.16,.38],[.07,.46],[.065,.9],[.065,1.1]],20,P.copper);b.lathe(0,2.42,0,[[.262,0],[.272,.012],[.262,.024]],20,P.brass);
        gauge(b,.02,.36,.29,.055);gauge(b,.17,.34,.23,.036,0x9fe8ff);b.rod([.24,.3,.1],[.42,.3,.1],.018,P.brass);b.at(.42,.3,.1,()=>{b.lathe(0,0,0,[[.03,-.01],[.055,0],[.03,.01]],10,P.ox);},0,0,PI/2);
        b.tube([[.0,2.75,.0],[.5,2.72,.02],[.66,2.5,.05],[.68,2.3,.1]],.022,8,P.copper,undefined,1,6);
    });
}
function jukebox(b){
    b.at(-4.5,0,-2.93,()=>{
        const top=[];for(let i=0;i<=14;i++){const a=-PI/2+PI*i/14;top.push([sin(a)*.4,1.06+cos(a)*.4]);}
        b.prism([[-.4,.04],...top,[.4,.04]].reverse(),.46,P.walnut);b.prism([[-.33,.12],...top.map(([x,y])=>[x*.82,1.06+(y-1.06)*.82]),[.33,.12]].reverse(),.03,P.black,0,0,.24);
        for(const [s,p] of [[1.0,paint(0xff8a2a,K.glow,.5,2.6,A.pulse)],[.9,paint(0x32d8c4,K.glow,.5,2.4,A.pulse)]])b.tube([[-.37*s,.1,.25],[-.37*s,.6,.25],...top.map(([x,y])=>[x*.93*s,1.06+(y-1.06)*.93*s,.25]),[.37*s,.6,.25],[.37*s,.1,.25]],.017,8,p);
        b.at(0,1.05,.26,()=>b.quad([-.25,-.13,0],[.25,-.13,0],[.25,.18,0],[-.25,.18,0],paint(0xffb04a,K.glow,.5,1.6,A.bars,1)));
        b.box(0,.82,.27,.5,.07,.05,P.brass,.012);for(let i=0;i<7;i++)b.box(-.2+i*.067,.835,.3,.042,.025,.02,i%3?P.steel:P.teal,.004);
        for(let i=0;i<8;i++)b.box(-.235+i*.067,.45,.262,.022,.56,.02,P.brass,.006);b.box(0,.06,0,.86,.12,.52,P.ebony,.02);
    },.42);
}
function booth(b){
    b.at(-2.5,0,-2.86,()=>{
        b.box(0,.12,.35,1.72,.24,1.5,P.hullDark,.02);b.box(0,.235,1.1,1.72,.03,.03,P.lampSoft,.004);
        for(let i=0;i<4;i++)b.box(-.57+i*.38,.98,-.3,.36,.95,.14,P.ox,.05);b.box(0,1.49,-.3,1.6,.06,.2,P.walnut,.02);b.box(0,.55,-.1,1.55,.16,.42,P.ox,.05);
        for(const k of [-1,1])b.box(k*.8,.86,.1,.09,1.25,.86,P.walnut,.03);
        b.at(0,.24,.55,()=>{b.lathe(0,0,0,[[.2,0],[.2,.02],[.04,.05],[.04,.68]],12,P.iron);b.lathe(0,.7,0,[[0,0],[.44,0],[.45,.018],[.44,.036],[0,.036]],24,P.walnut);b.tube(Array.from({length:25},(_,i)=>[sin(i*TAU/24)*.446,.718,cos(i*TAU/24)*.446]),.008,6,P.brass);});
        lantern(b,.25,.976,.55,.8);tumbler(b,-.2,.976,.68);
    });
}
function neon(b){
    // The route identifier is mounted in a steel sign box.
    b.at(-4.97,2.5,-.37,()=>{
        const w=span('HELIX',.4),x=-w/2;
        b.box(0,.19,-.085,w+.33,.72,.13,P.hull,.046);
        b.box(0,.19,-.014,w+.22,.6,.01,P.black);
        for(const y of [.47,-.22])b.rod([x-.12,y,-.06],[-x+.12,y,-.06],.013,P.iron,6);for(const k of [-1,1]){b.rod([k*(w/2+.1),-.22,-.06],[k*(w/2+.1),1.0,-.06],.012,P.iron,6);}
        lettering(b,'HELIX',x,0,0,.4,paint(0xff6a28,K.glow,.5,3.4,A.neon),.021,.3,.06);
        for(const [o,c] of [[0,0x1fd9c0],[PI,0xffa23c]])b.tube(Array.from({length:57},(_,i)=>{const t=i/56;return [x-.04+t*(w+.08),-.115+sin(t*TAU*2.5+o)*.062,cos(t*TAU*2.5+o)*.035];}),.0105,6,paint(c,K.glow,.5,2.8,A.neon));
    },1.03);
}
function clock(b){
    // Wall behind the booth: route map, station clock and a few curling notices.
    b.at(-2.72,2.32,BACK+.12,()=>{b.lathe(0,0,0,[[.2,-.03],[.23,-.01],[.235,.03],[.205,.05],[.195,.03]],26,P.brass);b.lathe(0,.012,0,[[.2,0],[0,.002]],26,paint(0xffdca0,K.glow,.3,.55));for(let i=0;i<12;i++){const a=i*TAU/12;b.box(sin(a)*.165,.022,cos(a)*.165,.012,.006,i%3?.02:.04,P.black,.001);}},0,PI/2);
    for(const [x,y,w,h,c,a] of [[-2.2,2.2,.26,.36,0xc9a873,.03],[-1.86,2.12,.22,.30,0xb99258,-.05],[-1.55,2.24,.24,.33,0xd2b684,.02]])b.at(x,y,BACK+.13,()=>{b.box(0,0,0,w,h,.008,paint(c,K.cloth,.06),.001);b.box(0,h*.36,.006,w*.78,h*.1,.004,paint(0x3a1d14,K.cloth,.05),0);b.box(0,h*.06,.006,w*.58,h*.36,.004,paint(0x5b3a26,K.cloth,.05),0);for(let i=0;i<3;i++)b.box(0,-h*(.22+i*.08),.006,w*(.7-i*.12),h*.03,.004,paint(0x3a2a20,K.cloth,.05),0);b.ball(0,h*.45,.012,.012,.012,.01,P.brass,6);},0,0,a);
}
function counterTop(b){
    // Comm set: a brass-cased tube with a handset, where calls wait for the pilot.
    b.at(.06,TOP+.004,-.62,()=>{
        b.box(0,.02,0,.34,.04,.26,P.ebony,.012);b.box(0,.17,-.02,.32,.26,.2,P.bronze,.03);b.box(0,.18,.082,.26,.19,.02,P.black,.02);
        b.at(-.0,.182,.095,()=>b.quad([-.112,-.078,0],[.112,-.078,0],[.112,.078,0],[-.112,.078,0],paint(0x4fe8ff,K.screen,.6,2.6,0,1)));
        for(let i=0;i<3;i++)b.lathe(-.1+i*.05,.052,.1,[[.014,0],[.014,.014],[0,.016]],8,P.brass);b.box(.1,.055,.105,.05,.014,.02,P.red,.003);
        b.tube([[-.2,.06,.04],[-.215,.1,.03],[-.215,.24,.01],[-.2,.28,0]],.018,8,P.black,[.03,.017,.017,.03],1,5);b.tube([[-.2,.05,.05],[-.25,.02,.1],[-.2,.012,.15],[-.1,.012,.13]],.006,5,P.black,undefined,1,5);
        b.rod([.13,.3,-.06],[.2,.58,-.08],.004,P.steel,5);b.ball(.2,.585,-.08,.011,.011,.011,P.red,6);
    },.42);
    // Beer engine with three pulls.
    b.at(1.72,TOP,-.62,()=>{b.lathe(-.2,0,0,[[.05,0],[.05,.02],[.024,.04],[.024,.3]],12,P.bronze);b.lathe(.2,0,0,[[.05,0],[.05,.02],[.024,.04],[.024,.3]],12,P.bronze);b.rod([-.27,.32,0],[.27,.32,0],.036,P.bronze,14);for(const k of [-.27,.27])b.ball(k,.32,0,.045,.045,.045,P.brass,10);for(let i=0;i<3;i++){const x=-.17+i*.17;b.tube([[x,.31,.03],[x,.31,.1],[x,.26,.115]],.013,7,P.brass);b.lathe(x,.36,0,[[.012,0],[.012,.05],[.024,.08],[.028,.18],[.016,.22],[0,.225]],10,[P.ox,P.ebony,P.oak][i]);}b.box(0,.012,.1,.5,.02,.16,P.iron,.005);});
    // A cactus from somewhere with weather.
    b.at(1.12,TOP,-.93,()=>{b.lathe(0,0,0,[[0,0],[.055,0],[.075,.09],[.082,.095],[.082,.115],[.066,.115],[0,.105]],14,paint(0x9a4a2a,K.rock,.15));const c=paint(0x3f7a4c,K.cloth,.2);b.tube([[0,.1,0],[0,.24,0],[0,.36,0]],.036,9,c,[.034,.04,.038,.022],1,4);b.tube([[.03,.2,0],[.085,.21,0],[.095,.28,0]],.022,8,c,[.018,.022,.021,.012],1,4);b.tube([[-.03,.25,0],[-.075,.262,.01],[-.083,.32,.01]],.018,8,c,[.015,.018,.017,.01],1,4);b.ball(0,.375,0,.018,.012,.018,paint(0xf0628a,K.cloth,.2,.5),8);});
    tumbler(b,.42,TOP+.004,-.5);tumbler(b,-1.18,TOP+.004,-.5);tumbler(b,2.05,TOP+.004,-.42);tumbler(b,1.36,TOP+.004,-.5,1,0);
    bottle(b,1.32,TOP+.004,-.86,.34,5);bottle(b,1.44,TOP+.004,-.94,.29,2);bottle(b,-1.36,TOP+.004,-.78,.31,8);
    lantern(b,-1.62,TOP+.004,-.66,1);
    for(let i=0;i<4;i++)b.lathe(.62+i*.012,TOP+.004+i*.0045,-.4+i*.006,[[0,0],[.015,0],[.015,.004],[0,.004]],10,P.brass);
    b.box(.92,TOP+.006,-.5,.32,.008,.2,paint(0x23262e,K.cloth,.1),.002);
}
// The till is bolted to the far end of the bar. These pieces are merged
// into the room, so the two keys don't cost two more draws every frame.
function endStool(b,path) {
    b.ghost(()=>b.at(2.62,TOP,-.75,()=>{
        b.box(.22,.038,0,.37,.076,.32,P.ebony,.01);
        b.box(.22,.11,.015,.32,.115,.235,P.bronze,.016);
        b.box(.22,.11,.137,.233,.056,.014,P.black,.003);
        for(let i=0;i<5;i++)b.box(.146+.037*i,.112,.146,.019,.023,.005,P.teal);
        if(path==='office'){
            // The timetable under the till, with the early service marked.
            b.box(-.11,.008,.01,.30,.012,.27,paint(0xdfcca3,K.cloth,.45));
            for(let i=0;i<5;i++)b.box(-.117,.015,i*.041-.068,.21,.002,.013,i===1?P.red:P.hullLight);
            return;
        }
        if(path==='crew'){
            b.box(-.096,.024,.016,.3,.047,.18,P.black,.006);
            for(let k=0;k<4;k++)b.rod([-.22,.06,-.05+k*.04],[.013,.06,-.05+k*.04],.012,P.steel,7);
            b.rod([-.4,.015,.116],[.25,.015,.116],.015,P.brass,8);
            for(const x of [-.365,.218])b.cyl(x,.019,.116,.032,.054,P.bronze,10);
            return;
        }
        b.box(.42,.158,.061,.16,.315,.035,P.walnut,.008);
        for(const x of [.385,.46]){
            b.rod([x,.255,.075],[x,.255,.117],.011,P.steel,8);
            b.tube(Array.from({length:11},(_,i)=>[x+.028*sin(i*TAU/10),.229+.028*cos(i*TAU/10),.105]),.007,6,P.brass);
            b.box(x,.169,.107,.013,.081,.013,P.brass);
            b.box(x-.011,.137,.106,.03,.021,.015,x<.4?P.lampSoft:P.teal);
        }
        // Open daybook and two differently coloured tabs.
        b.box(-.10,.012,-.091,.33,.023,.24,P.ox,.005);
        for(const x of [-.18,-.021])b.box(x,.032,-.091,.15,.02,.218,paint(0xf2daac,K.cloth,.3));
        b.box(-.188,.041,.016,.025,.005,.047,P.amberPaint);
        b.box(-.024,.041,.016,.025,.005,.047,P.teal);
    }));
}

function glassRack(b){
    for(const z of [-1.06,-.86]){b.rod([1.05,2.5,z],[4,2.5,z],.012,P.brass,8);for(const x of [1.08,2.4])b.rod([x,2.5,z],[x,CEIL,z],.008,P.iron,5);}
    b.ghost(()=>{for(let i=0;i<9;i++)b.lathe(1.16+i*.15,2.315,-.96,[[.034,0],[.038,.05],[.03,.085],[.006,.098],[.005,.16],[.032,.172]],9,paint(0x4a6070,K.glass,.95,.15));});
}
function outside(b,r){
    // Freeport spindle and the Shattered Crown, lit only by Helios.
    b.at(-46,3,-12,()=>{
        b.lathe(0,-26,0,[[1.2,0],[1.2,12],[3.4,14],[3.8,17],[3.8,21],[2.2,23],[2.0,34],[4.8,36],[5.2,38],[4.8,40],[1.4,43],[1,56],[.2,60]],18,cream);
        for(let k=0;k<5;k++)for(let i=0;i<18;i++){if(r()<.35)continue;const a=i*TAU/18,R=[3.85,3.85,2.05,5.1,5.1][k],y=-26+[15.5,18.5,28,36.8,38.8][k];b.at(sin(a)*R,y,cos(a)*R,()=>b.box(0,0,0,.5,.34,.1,r()<.25?P.ice:P.lamp,0),a);}
        for(const [y,l] of [[-6,15],[9.5,11]])for(let i=0;i<4;i++){const a=i*TAU/4+.5;b.rod([0,y,0],[sin(a)*l,y,cos(a)*l],.42,sage,6);b.at(sin(a)*l,y,cos(a)*l,()=>{b.box(0,0,0,3.2,1.8,2.2,cream,.2);b.box(0,-.62,1.05,3,.24,.14,P.amberPaint,0);b.box(0,.1,1.12,2.4,.3,.05,P.lamp,0);b.ball(0,1.3,0,.22,.22,.22,P.red,6);},a);}
    },0,0,.12);
    crown(b,...sighted([4.05,2.45,7.5],-51,-.2,220),17,.89);
}

export function buildBar(params){return finishBuild(buildBarSteps(params));}
export function* buildBarSteps({scene,camera,people,look,seats=barRoster('helix',people,0,2),life}){
    const path=life?.memory?.path;
    const b=new Build(21),glow=new Glows(),r=random(4);
    shell(b,glow);counter(b);
    yield;
    backBar(b);still(b);jukebox(b);booth(b);
    yield;
    neon(b);counterTop(b);glassRack(b);
    if(path)endStool(b,path);
    const lamps=[-1.15,-.15,.85,1.9,2.95];for(const x of lamps){pendant(b,x,2.12,-.62,CEIL);glow.add(x,2.14,-.62,.62,0xffa050,.42);glow.add(x,2.15,-.62,.17,0xffd9a0,.8);glow.add(x,1.72,-.62,.42,0xff9440,.085,0,1.5);}
    glow.add(CARDS[0],2.0,CARDS[1],.62,0xffa050,.42).add(CARDS[0],2.01,CARDS[1],.17,0xffd9a0,.8).add(CARDS[0],1.5,CARDS[1],.5,0xff9440,.09,0,1.4).add(1.62,.84,2.7,.42,0xff9538,.62,A.flame);
    clock(b);
    // The occupied stool sinks on its piston to meet the seated hips.
    const patronX=people.includes('lane-patron')?2.55:seats.counter?1.95:null;
    for(const [x,z] of [[-1.49,.18],[.62,.2],[1.95,.18],[1.25,.22],[2.55,.2]])stool(b,x,z,x===patronX?.64:.76);
    yield;
    // A card game under its own lamp, and a table somebody just left.
    roundTable(b,...CARDS,.74,.56);pendant(b,CARDS[0],1.98,CARDS[1],CEIL);
    b.at(CARDS[0],.742,CARDS[1],()=>{b.lathe(0,0,0,[[0,0],[.5,0],[.5,.004],[0,.004]],28,paint(0x1c4a3a,K.cloth,.06));
        if(!seats.dealer)return;
        for(let i=0;i<5;i++)b.at(-.16+i*.075,.006,.02+.01*sin(i*3),()=>playingCard(b,i),.09*sin(i*5),PI/2);
        for(const [u,v,n] of [[.12,-.16,5],[.17,-.13,3],[-.34,.005,4],[.26,.14,6],[.31,.12,2],[-.27,.12,5]])for(let i=0;i<n;i++)b.lathe(u,.005+i*.008,v,[[0,0],[.02,0],[.02,.007],[0,.007]],8,i%2?P.brass:paint(0x93301f,K.cloth,.3));
        tumbler(b,.38,.004,-.2);tumbler(b,-.36,.004,.24);bottle(b,-.107,.004,-.427,.3,1);});
    for(const s of SEATS)chair(b,...s);
    roundTable(b,1.55,2.75,.74,.46);lantern(b,1.62,.745,2.7,1);tumbler(b,1.34,.745,2.88);tumbler(b,1.42,.745,2.55,1,0);bottle(b,1.76,.745,2.92,.3,6);chair(b,.72,2.5,1.15);chair(b,1.95,3.6,-2.75);chair(b,2.35,2.15,-1.1);
    roundTable(b,-3.75,.52,1.04,.34);roundTable(b,-4.95,-1.72);lantern(b,-5.0,.745,-1.62,.8);tumbler(b,-4.92,.745,-1.86);roundTable(b,-4.9,1.7);stool(b,-4.35,-1.3,.5,P.tan);stool(b,-5.42,-2.05,.62,P.tan);stool(b,-4.35,1.3,.5,P.tan);
    b.at(-3.5,0,-2.95,()=>crate(b,.62,.5,.5,P.hullLight),.1);b.at(-3.45,.51,-2.98,()=>crate(b,.42,.34,.36,P.rust),-.2);
    // Mission board: a split-flap sheet hung from the beams.
    b.at(-4.66,2.5,BACK+.2,()=>{
        b.box(0,0,0,1.62,.84,.13,P.hullDark,.03);b.box(0,.4,.05,1.62,.07,.08,P.brass,.014);b.box(0,-.4,.05,1.62,.05,.08,P.brass,.014);for(const k of [-1,1]){b.box(k*.79,0,.05,.05,.84,.08,P.bronze,.014);b.box(k*.6,.45,0,.09,.06,.09,P.iron,.012);}
        b.at(0,0,.07,()=>b.quad([-.75,-.355,0],[.75,-.355,0],[.75,.355,0],[-.75,.355,0],paint(0xffa23c,K.flap,.4,3)));
        b.box(0,.452,.09,1.3,.02,.03,P.lamp,.004);
    });
    // Rear work lights and wear around the door side.
    for(const x of [-3.4,-5.0]){b.box(x,2.86,BACK+.12,.4,.05,.08,P.lamp,.01);glow.add(x,2.85,BACK+.25,.5,0xff9a4a,.3);}
    yield;
    b.ghost(()=>outside(b,r));
    yield;
    const set=b.mesh(look.surface,scene);set.name='architecture';set.frustumCulled=false;
    orbitSky(look,scene,'helix','bar',[[-240,0,0,900,PI/2],[0,0,-240,900,0]]);
    // Deck, inlaid with worn guide lines, polished enough to hold the lamps.
    const deck=new Build(3);deck.quad([-6.7,0,9],[6,0,9],[6,0,-3.4],[-6.7,0,-3.4],paint(0x2a303b,K.deck,.8,0,0,.4));
    const floor=deck.mesh(look.surface,scene),mirror=new Mirror(look,floor,{scale:look.lowPower?.34:.5,wet:1.02});
    const trim=new Build(8);trim.ghost(()=>{
        for(const [x,z,w,d,ry] of [[-1.2,.98,7.4,.06,0],[-1.2,1.12,7.4,.018,0],[-4.85,-.9,.06,3.7,0]])trim.at(x,.002,z,()=>trim.box(0,0,0,w,.004,d,tint(P.amberPaint,.8),.001),ry);
        for(let i=0;i<11;i++)trim.at(-3.9+i*.42,.002,2.0,()=>trim.box(0,0,0,.1,.004,.5,tint(P.amberPaint,.7),.001),.6);
        for(let i=0;i<30;i++)trim.box(-2.6+i*.075,.004,1.52,.03,.012,.36,P.black,.003);trim.box(-1.5,.003,1.33,2.3,.012,.025,P.brass,.004);trim.box(-1.5,.003,1.71,2.3,.012,.025,P.brass,.004);
    });trim.mesh(look.surface,scene);

    const lights=[
        ...lamps.map(x=>({p:[x,2.06,-.62],i:3.0,r:4.6,dir:[0,-1,0],inner:.8,outer:.3,spill:.12,soft:.28})),
        ...[.4,1.8,3.2].flatMap(x=>[{p:[x,1.55,-2.72],i:.85,r:3.6,soft:.4},{p:[x,2.36,-1.95],i:.8,r:3.4,soft:.35}]),
        {p:[-1.02,1.5,-2.5],i:.85,r:3.4,soft:.4},{p:[-1.62,1.3,-.62],i:.42,r:2.6},{p:[-2.41,1.42,-2.2],i:.7,r:2.6},{p:[-3.72,1.3,.2],i:.6,r:3},{p:[-5.0,1.0,-1.6],i:.45,r:2.6},
        {p:[-4.4,1.1,-2.4],i:.7,r:3},{p:[-4.2,2.6,-.8],i:.7,r:3,soft:.4},{p:[-4.6,2.85,-2.9],i:.5,r:2.4},{p:[-3.4,2.75,-2.9],i:.4,r:3},{p:[1.1,.9,-.25],i:.07,r:1.4},{p:[-.9,.9,-.25],i:.08,r:1.4},{p:[-3.4,2.95,.1],i:.6,r:2.6},
        {p:[2.4,2.9,1.9],i:.9,r:5.5,soft:.5},{p:[1.15,1.75,-.55],i:.4,r:2.2},{p:[CARDS[0],1.9,CARDS[1]],i:3.6,r:4.6,dir:[0,-1,0],inner:.8,outer:.25,spill:.1,soft:.28},{p:[1.62,1.02,2.7],i:.8,r:3.2},{p:[-1.6,3.0,1.5],i:1.3,r:4.5,soft:.4,dir:[0,-1,0],inner:.85,outer:.35,spill:.1},
        ...[-2.2,-.5,1.2,2.9].flatMap(z=>[{cool:1,p:[-6.35,1.35,z],i:2.3,r:9,soft:.7,dir:[.94,-.34,.1],inner:.6,outer:.05},{cool:1,p:[-6.3,2.5,z],i:2.6,r:9,soft:.7,dir:[.86,-.5,0],inner:.7,outer:.1}]),
        {cool:1,p:[-6.0,1.9,-3.0],i:.8,r:5,soft:.5},{cool:1,p:[.1,1.36,-.42],i:.12,r:1.6},{cool:1,p:[3.8,2.6,3],i:1.5,r:7,soft:.6},
    ];
    yield* look.lightSteps({min:[-6.75,0,-3.5],max:[4.6,3.5,7.4],cell:look.lowPower?.24:.2},b.finishRoom(),lights,{bounce:.34,ambient:[.008,.03]});
    look.accent(0,[-4.3,2.6,-.85],2.6,.8,.17,.05);look.accent(1,[-4.35,1.0,-2.45],2.0,.08,.55,.5);look.accent(2,[-1.02,1.74,-.56],1.7,.04,.36,.91);
    // Traffic crosses behind the long window beside the booths.
    look.opening={at:[LEFT,.75,2.2],n:[1,0],w:11.1,h:2.25,panes:[6,1],bar:.14};
    look.uniforms.uHaze.value=.0038;look.uniforms.uGain.value=.51;

    // Halos and air.
    glow.add(-4.33,2.68,-.92,1.5,0xff4a14,.5,A.neon,.5).add(-4.33,2.38,-.92,1.1,0x15a08c,.3,A.neon,.35).add(-.93,1.5,-2.6,.75,0xff8a2c,.22,0,2).add(-4.35,.95,-2.55,.9,0xff8030,.24,A.pulse,1.1).add(.09,1.27,-.5,.3,0x35c8ff,.28);
    for(const [x,y,z,s] of [[-1.62,1.18,-.66,.5],[-3.72,1.14,.12,.42],[-2.25,1.3,-2.31,.4],[-5.0,.83,-1.62,.4]])glow.add(x,y,z,s,0xff9538,.62,A.flame);
    for(let i=0;i<7;i++)glow.add(-.2+i*.6,2.42,-2.34,.32,0xffa858,.32);
    for(let i=0;i<5;i++)glow.add(.35+i*.55,3.04,-1.97,.24,0xffa858,.3);
    for(let i=0;i<70;i++)glow.drift(r(-5.5,3),r(.4,1.2),r(-2.4,2.2),r(.005,.011),i%3?0xffc890:0x9fc8ff,.55,r(.02,.06),r(1.2,2.2),.22);
    for(let i=0;i<7;i++)glow.drift(-1.02+r(-.05,.05),2.55,-2.75,r(.16,.26),0x6b5a50,.12,.1,.8,.08);
    glow.mesh(look,scene);

    // Moving parts.
    const fan=new Build(5);fan.ghost(()=>{fan.lathe(0,-.09,0,[[0,0],[.05,0],[.1,.03],[.1,.1],[.04,.13]],14,P.brass);fan.lathe(0,-.17,0,[[0,0],[.045,.02],[.055,.06],[.03,.08]],12,P.lamp);for(let i=0;i<5;i++)fan.at(0,-.02,0,()=>{fan.box(.17,0,0,.16,.012,.035,P.brass,.004);fan.box(.52,0,0,.6,.014,.14,P.walnut,.006);},i*TAU/5,0,0);});
    const mounts=[[-2.75,2.74,-1.15],[-4.19,2.74,1.10]];
    const fans=mounts.map(p=>{const m=fan.mesh(look.surface,scene);m.position.set(...p);return m;});
    const rods=new Build(6);for(const [x,y,z] of mounts)rods.rod([x,y,z],[x,CEIL,z],.016,P.brass,8);rods.mesh(look.surface,scene);
    const porter=servant(look,scene);scene.add(porter.root);

    const anchors={},cast=[],put=(id,x,z,yaw,options,y=0)=>{
        const f=barFigure(look,id,options);f.root.position.set(x,y,z);f.root.rotation.y=yaw;scene.add(f.root);cast.push(f);return f;
    };
    yield;
    const has=id=>people.includes(id);
    if(has('mara-vek')){
        let glass,towel;
        const f=put('mara-vek',.43,-1.36,.26,{
            spine:{slouch:.115,twist:-.12,tilt:.04},lean:[.025,-.03,.024],
            gaze:{meet:.09},hands:[.78,1.03],
            attention(g,t,p){
                // Pause mid-polish at the sound of the wager. Inspect the
                // rim against the lamp, then turn and answer a customer.
                const listen=(beat(t,3.54,4.03,5.6,6.12)+beat(t,14.4,15.2,17.4,18.1))*(1-g.look);
                const inspect=beat(t,6.7,7.43,8.8,9.43)*(1-g.look);
                g.pitch=.29-.29*listen-.22*inspect;
                g.yaw=g.yaw*.4-.15-.56*listen+.34*inspect;
                g.tilt+=.085*listen-.1*inspect;
                g.torso.rotation.y-=.17*listen;
                g.smile=.84*listen;g.brow+=.54*listen+.22*inspect;
                g.raise=inspect;
                g.rub=(1-listen)*(1-inspect)*(1-g.look)*smooth(-.8,.24,sin(p*.8)+.24*sin(p*1.57));
            },
            move(g,t,p,k){
                const s=p*4.4,rub=g.rub,a=sin(s)*rub,c=cos(s)*rub,u=g.raise;
                const y=1.225+sin(p*.8)*.006+k*.02+.272*u;
                glass.position.set(.045+.107*u,y,.30+.038*u);
                glass.rotation.set(-.35+sin(p*.5)*.11+.32*u,0,-.38+.58*u);
                g.left.reach(.105+.12*u,y-.03,.262+.055*u,[-.75,.35,.45],[-.55,-.1,.6]);
                const x=-.073+.024*a-.106*u,h=y+.084+c*.015-.381*u;
                g.right.reach(x,h,.257,[.7,.05-.46*u,.6],[.6,-.35,-.1]);
                towel.position.set(x+.08,h-.012*u,.294);
                towel.rotation.set(.14+c*.12,a*.22,-.36-.55*u);
            }
        });
        glass=f.hold(q=>{q.lathe(0,-.06,0,[[0,0],[.032,0],[.037,.012],[.043,.12],[.039,.12],[.034,.02]],14,paint(0xb9d2dc,K.glass,.98,.55));},look.surface);
        towel=f.hold(q=>{const c=paint(0x7794a1,K.cloth,.08);q.sheet(14,10,(u,v)=>[(u-.5)*.089+sin(v*9)*.004,.037-v*.136-.02*abs(u-.5),sin(u*11+v*3)*.009+.053*smooth(.11,.54,v)],c,true,1);},look.surface);
        anchors['mara-vek']=f.mark;
    }
    yield;
    if(path==='partners'||path==='crew'){
        // Lene checks the accounts, or measures the replacement brass rail.
        // Leave the taps, customer seats and the porter's route untouched.
        const partner=path==='partners';
        const f=put({id:'lene',rig:'crew',style:'bun',outfit:partner?'bomber':'rigging',
            coat:partner?0x296a6c:0x9c4920,skin:0xbd7f59,hair:0xb8a796,trim:partner?0xf5c777:0x65bcb9},
            2.53,-1.34,-.03,{
                spine:{slouch:.18,tilt:-.03,twist:.04},gaze:{meet:.07,pitch:.25},hands:[.62,.72],
                attention(g,t,p){
                    // The eyes go to Mara first, then the shoulders.
                    g.turn=beat(t,3.8,4.52,6.52,7.34)+beat(t,14,14.61,15.8,16.68);
                    g.yaw=-.73*g.turn+.075*sin(p*.8);
                    g.pitch=.50-.48*g.turn;g.smile=.82*g.turn;
                    g.torso.rotation.y-=.2*g.turn;
                },
                move(g,t,p){
                    const check=beat(t,.72,1.43,2.1,2.67)+beat(t,9.1,9.68,10.72,11.05);
                    const x=partner?-.12+.11*check:-.14+.145*check;
                    g.right.reach(x,1.184+.035*g.turn,.337+.04*check,[.35,-.65,.71],[.1,-.77,-.4]);
                    g.left.reach(.161+.078*check,1.209+.07*check,.328,[-.17,-.55,.59],[.04,-.78,-.44]);
                }});
        f.root.name='Lene';
        anchors.keepsake=f.mark;
        yield;
    }else if(path==='office'){
        const mark=new THREE.Object3D();
        mark.position.set(2.72,1.47,-.77);scene.add(mark);anchors.keepsake=mark;
    }
    if(has('rin-vek')){
        let cup;
        const rim=new THREE.Vector3(),wrist=new THREE.Vector3(),axis=new THREE.Vector3();
        const fingers=[],palm=[];
        const f=put('rin-vek',-.42,.06,.933,{
            legs:LEAN,lean:[-.091,-.08,-.077],spine:{slouch:.04,tilt:-.115,twist:.10},
            gaze:{meet:-.28},hands:[.98,.16],
            attention(g,t,p){
                // Follow the game, tip the cup and take a sip. Give the
                // gesture time to settle before looking across the room.
                const lift=beat(t,8.16,9.47,11.44,12.76)*(1-g.look);
                const watch=beat(t,1.08,1.84,4.28,5.28)*(1-g.look);
                g.sip=lift;g.tip=beat(t,9.47,10.43,10.94,11.45)*(1-g.look);
                g.torso.rotation.y-=.23*watch;
                g.yaw=g.yaw*(1-lift)-.39-.41*watch+.42*lift;
                g.pitch+=.14*lift-.205*g.tip+.13*watch;
                g.tilt+=.075-.08*lift-.1*watch;
                g.smile=(.26+.54*beat(t,3.25,4.04,5.83,6.5))*(1-lift);
                g.brow+=.12+.48*watch;
            },
            move:g=>{
                // Place the near rim on the moving lower lip. Both the grip and
                // glass are in chest space, so neither drifts through the face.
                const tilt=-.19*g.sip-.43*g.tip;
                cup.rotation.set(tilt,0,0);
                rim.set(0,-.067,.096).multiply(g.head.scale).add(g.head.position)
                    .applyQuaternion(g.neck.quaternion).add(g.neck.position);
                wrist.set(0,.051,-.041).applyQuaternion(cup.quaternion);
                rim.sub(wrist);
                cup.position.set(-.115,1.16,.258).lerp(rim,g.sip);
                cup.position.z+=.105*sin(PI*g.sip);
                wrist.set(-.099,-.051,-.017).applyQuaternion(cup.quaternion).add(cup.position);
                // As the wrist rises, guide the elbow out and forward on
                // the drinking side. Keep the glass on the same lip target.
                g.right.bend.set(-.32-.56*g.sip,-1,-.55+.73*g.sip);
                axis.set(.55,.34,.72).applyQuaternion(cup.quaternion).toArray(fingers);
                axis.set(.8,0,-.55).applyQuaternion(cup.quaternion).toArray(palm);
                g.right.reach(wrist.x,wrist.y,wrist.z,fingers,palm);
                g.restHand(g.left,.322,1.145,-.212,[.92,-.08,-.24],[0,-1,.1]);
            }
        });
        f.left.bend.set(.24,-.78,-1.1);
        cup=f.hold(q=>{tumbler(q,0,-.045,0,1.05);},look.surface);
        cup.name='rin-glass';
        anchors['rin-vek']=f.mark;
    }
    yield;
    if(has('crew')){
        let slate;
        const f=put('crew',-3.02,.42,.82,{
            spine:{slouch:.135,twist:-.12,tilt:.06},gaze:{yaw:-.05,pitch:.43,meet:.02},hands:[.38,.75],
            attention(g,t){
                // Watch the porter draw alongside. Tilt the screen away
                // from the moving tray before looking back down to sign.
                const check=beat(t,2.77,3.36,6.12,6.8);
                g.yaw-=.66*check;g.pitch-=.18*check;
                g.torso.rotation.y-=.23*check;
                g.turn=check;
            },
            move(g,t,p,k){
                const sign=beat(t,8.65,8.94,10.06,10.5);
                const tap=beat(t,.53,.73,.86,1.15)+beat(t,1.48,1.64,1.72,1.96)+sign;
                const y=1.15+g.turn*.055+.031*k;
                slate.position.set(.03,y,.33);
                slate.rotation.set(-.91+.24*g.turn,.12,.05);
                g.left.reach(.135,y-.05,.27,[-.45,.35,.75],[-.6,.55,.1]);
                g.right.reach(-.158+.06*tap+.066*sign,y+.101-.029*tap,.208+.017*tap,
                    [.63,-.27-.13*tap,.75],[.25,-1,.2]);
            }});
        slate=f.hold(q=>{
            q.box(0,0,0,.25,.18,.016,P.black,.008);
            q.box(0,0,.008,.27,.03,.012,P.bronze,.004);
            q.box(0,0,.011,.222,.156,.005,P.hullDark);
            for(let i=0;i<5;i++){
                q.box(-.023,.052-i*.026,.015,.136-i*.013,.008,.002,i===4?P.lamp:P.teal);
                q.box(.078,.052-i*.026,.015,.026,.008,.002,P.ice);
            }
        },look.surface);
        anchors.crew=f.mark;
    }
    yield;
    if(has('stock-traffic')){
        let mug;
        const f=put('stock-traffic',-1.49,.18,.95,{legs:PERCH,spine:{slouch:.20,tilt:.05,twist:-.08},gaze:{yaw:-.28,pitch:.115,meet:.02},lean:[.02,0,0],hands:[1.1,.6],move:(g,t,p,k)=>{
            const lift=Math.max(0,sin(p*.31+2))**8*(1-k),y=1.09+lift*.13;mug.position.set(.0,y,.33-lift*.05);mug.rotation.x=-lift*.5;
            g.right.reach(-.085,y-.01,.285-lift*.04,[.6,.05,.6],[.75,0,-.2]);g.left.reach(.17,1.0,.36,[-.35,-.25,.9],[-.2,-1,.2]);
        }},-.13);
        mug=f.hold(q=>{q.lathe(0,-.055,0,[[0,0],[.042,0],[.044,.01],[.044,.105],[.039,.105],[.038,.085],[0,.085,P.ebony]],14,P.steel);q.tube([[.042,.035,0],[.075,.03,0],[.075,-.025,0],[.042,-.03,0]],.006,6,P.steel,undefined,1,4);},look.surface);
        anchors['stock-traffic']=f.mark;
    }
    yield;
    // Swivel the end stool towards the card table. The near forearm
    // cradles a mug while the far hand braces against the brass rail.
    if(patronX!==null){
        const guest=has('lane-patron');
        let mug;
        const f=put(guest?'lane-patron':seats.counter,patronX,.2,-1.89,{
            legs:PERCH,spine:{slouch:.235,tilt:.095,twist:.14},lean:[.048,.09,-.03],
            gaze:{yaw:.41,pitch:.08,meet:1.2},hands:[.24,1.04],
            attention(g,t){
                const watch=beat(t,3.8,4.43,7.65,8.42);
                g.yaw+=.34*watch;
                g.pitch+=.19-.24*watch;g.tilt-=.13*watch;
                g.torso.rotation.y+=.09*watch;
            },
            move(g,t,p){
                const y=1.14+.012*sin(.7*p);
                mug.position.set(.142,y,.34);
                g.left.reach(.193,y-.034,.26,[-.34,.12,.87],[-1,0,-.19]);
                g.restHand(g.right,-.413,1.285,.44,[.13,-.09,.92],[0,-1,.1]);
            }
        },-.13);
        mug=f.hold(q=>tumbler(q,0,-.045,0,1.08,0xa54a26),look.surface);
        if(guest)anchors['lane-patron']=f.mark;
    }
    if(seats.dealer){
        // The dealer slides the stake forward. Let the bet stay there. One
        // opponent looks at the chips, the other watches him for a tell.
        const chips=new Build(213);
        for(let i=0;i<4;i++)chips.lathe(0,.009*i,0,
            [[0,0],[.022,0],[.022,.008],[0,.008]],10,i===2?P.bone:cardRed);
        const bet=chips.mesh(look.surface,scene);
        const seated=(id,i,o)=>{
            const [x,z,yaw]=SEATS[i];
            const player=put(id,x,z,yaw,{legs:SIT,...o},-.4);
            const cards=player.hold(q=>{
                for(let j=0;j<4;j++)q.at((j-1.5)*.021,.043,j*.0026,()=>playingCard(q,j),0,0,(1.5-j)*.24);
            },look.surface);
            const side=i===1?1:-1;
            const grip=side===1?player.left:player.right;
            const offset=fanOffset(side),axis=new THREE.Vector3(),turn=new THREE.Quaternion();
            const rotation=new THREE.Euler(0,0,0,'YXZ'),up=[],back=[];
            // Parent the fan to the wrist so even a reach limited by arm
            // length keeps both sides of the pinch in contact.
            grip.hand.add(cards);
            cards.name='held-cards';
            cards.position.copy(offset);
            cards.scale.setScalar(1/grip.hand.scale.x);
            return (x,y,z,angle)=>{
                turn.setFromEuler(rotation.set(angle,-side*.22,side*.12));
                axis.set(0,1,0).applyQuaternion(turn).toArray(up);
                axis.set(0,0,1).applyQuaternion(turn).toArray(back);
                axis.copy(offset).multiply(grip.hand.scale).applyQuaternion(turn);
                grip.reach(x-axis.x,y-axis.y,z-axis.z,up,back);
            };
        };
        yield;
        const hat=seated(seats.dealer,0,{
            phase:3,spine:{slouch:.25,twist:.11,tilt:.045},lean:[.05,0,0],hands:[cardGrip,.20],
            attention(g,t,p){
                const decide=beat(t,.55,1.08,1.84,2.44),challenge=beat(t,3.54,4.14,7.36,8.52);
                g.pitch+=.14+.15*decide-.17*challenge;
                g.yaw+=.34*decide-.33*challenge;
                g.smile=.82*challenge;g.brow+=decide*.54;
                g.torso.rotation.x+=.056*beat(t,2.2,2.92,3.53,4.32);
                g.check=decide+.44*smooth(.58,.93,sin(p*.69)*cos(p*.15));
            },
            move(g,t){
                const push=smooth(2.42,3.16,t),reach=push*(1-smooth(3.35,4.15,t));
                hat(-.094+.04*g.check,1.288+.086*g.check,.375,-.24-.24*g.check);
                g.restHand(g.left,.164-.088*reach,1.214+.010*reach,.445+.068*reach,[-.37,-.08,.91],[0,-1,.1]);
                bet.position.set(-1.796+.054*push,.746,2.876+.106*push);
            }
        });
        yield;
        const mechanic=seated(seats.opponent,1,{
            phase:7,spine:{slouch:.14,tilt:.08,twist:-.14},lean:[.025,0,-.018],hands:[.22,cardGrip],
            attention(g,t,p){
                const bet=beat(t,2.91,3.35,4.3,4.94);
                const read=beat(t,5.02,5.61,7.3,8.74)+.68*smooth(.67,.96,sin(p*.51)*sin(p*.16));
                g.check=min(1,read);
                g.yaw+=-.23+.45*g.check;
                g.pitch+=.056+.32*bet+.26*g.check;g.tilt-=.13*g.check;
                g.brow+=.83*bet;
            },
            move(g){
                mechanic(.144-.074*g.check,1.28+.095*g.check,.382,-.27-.18*g.check);
                g.restHand(g.right,-.17,1.211,.484,[.37,-.08,.91],[0,-1,.1]);
            }
        });
        yield;
        if(seats.third){
            const pilot=seated(seats.third,2,{
                phase:11,spine:{slouch:.30,tilt:-.05,twist:.08},lean:[.05,0,.02],hands:[cardGrip,.22],
                attention(g,t,p){
                    const watch=beat(t,1.68,2.21,4.54,5.08);
                    g.pitch+=.20-.16*watch;g.yaw+=.34*watch-.27*beat(t,5.24,5.81,8.9,9.43);
                    g.check=beat(t,7.5,8,9,10)+.32*smooth(.54,.91,sin(p*.57)*cos(p*.31));
                },
                move(g){
                    pilot(-.086,1.29+.047*g.check,.376,-.38-.12*g.check);
                    g.restHand(g.left,.16,1.211,.484,[-.37,-.08,.91],[0,-1,.1]);
                }
            });
            yield;
        }
    }
    const spots=cast.map(f=>{const q=f.root.position;return [q.x+sin(f.root.rotation.y)*.05,0,q.z+cos(f.root.rotation.y)*.05,.34,.34,.72];});
    for(const [x,z] of [[-1.49,.18],[.62,.2],[1.95,.18],[1.25,.22],[2.55,.2],[-4.35,-1.3],[-5.42,-2.05],[-4.35,1.3]])spots.push([x,0,z,.3,.3,.7]);
    for(const [x,z] of [CARDS,[1.55,2.75],[-3.75,.52],[-4.95,-1.72],[-4.9,1.7]])spots.push([x,0,z,.55,.55,.72]);for(const [x,z] of [[.72,2.5],[1.95,3.6],[2.35,2.15]])spots.push([x,0,z,.32,.32,.6]);
    spots.push([1.2,0,-.36,3.4,.22,.55]);
    // Anchor the bottle, glasses and chip stacks to the felt, in the
    // same instanced pass as the soft shadows on the deck.
    if(seats.dealer)for(const [x,z,r] of [[-.107,-.427,.105],[.38,-.2,.10],[-.36,.24,.1],[.14,-.145,.09],[-.34,.005,.066],[.28,.13,.083],[-.27,.12,.064]]){
        spots.push([CARDS[0]+x,.736,CARDS[1]+z,r,r,.62]);
    }
    if(has('rin-vek'))spots.push([-.36,TOP-.010,-.414,.122,.16,.51,-.87]);
    const robotIndex=spots.length;
    spots.push([0,0,0,.25,.25,.7]);
    const shadows=contacts(scene,spots);

    const mark=(id,x,y,z)=>{const o=new THREE.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('missions',-4.66,3.0,BACK+.3);mark('guilds',.9,2.99,-2.0);mark('message',.07,1.62,-.62);mark('bar',1.75,1.62,-.62);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new THREE.Vector3(4.05,2.45,7.5),aim=new THREE.Vector3(-1.4,1.06,-1.5);
    return {anchors,mirror,rin:cast.find(f=>f.id==='rin-vek'),
        resize(aspect){
            const wide=Math.max(aspect,.4),h=THREE.MathUtils.degToRad(57);
            camera.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(h/2)/wide)),28.5,56);camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            look.uniforms.uTime.value=t;
            const dx=sin(t*.11)*.045,dy=sin(t*.083+1)*.014;camera.position.set(eye.x+dx+pan*.3,eye.y+dy,eye.z);camera.up.set(0,1,0);camera.lookAt(aim.x,aim.y,aim.z);
            fans[0].rotation.y=t*1.9;fans[1].rotation.y=t*1.7+1;porter.update(t);
            shadows.at.setXYZ(robotIndex,porter.root.position.x,0,porter.root.position.z);
            shadows.at.needsUpdate=true;
            for(const f of cast)f.update(t,f.id===hovered);
        }};
}
// A squat house robot ferrying drinks across the deck.
function servant(look,scene){
    const root=new THREE.Group(),b=new Build(13);b.ghost(()=>{
        b.lathe(0,.07,0,[[0,0],[.17,0],[.19,.03],[.19,.12],[.15,.17],[.12,.2],[.115,.5],[.14,.54],[.14,.6],[0,.62]],20,P.bone);b.lathe(0,.16,0,[[.191,0],[.195,.01],[.191,.03]],20,P.amberPaint);
        for(let i=0;i<3;i++){const a=i*TAU/3;b.at(sin(a)*.14,.055,cos(a)*.14,()=>b.lathe(0,-.02,0,[[0,0],[.055,0],[.055,.04],[0,.04]],12,P.black),a,0,PI/2);}
        for(const k of [-1,1])b.rod([k*.125,.53,0],[k*.125,.79,0],.024,P.steel,7);
    });b.mesh(look.surface,root);
    const tray=new Build(15),post=new Build(16),slide=new Build(17);
    tray.lathe(0,0,0,[[0,0],[.23,0],[.245,.02],[.24,.03],[.22,.012],[0,.012]],24,P.brass);
    tumbler(tray,.08,.014,.06);tumbler(tray,-.07,.014,.09,1,0x2f8f7a);
    tumbler(tray,-.03,.014,-.08);bottle(tray,.12,.014,-.07,.26,4);
    for(const k of [-1,1]){
        post.rod([k*.125,0,0],[k*.125,1,0],.017,P.iron,6);
        slide.box(k*.125,0,.5,.035,.034,1,P.steel,.007);
    }
    const drinks=tray.mesh(look.surface,scene),jack=post.mesh(look.surface,root),fork=slide.mesh(look.surface,root);
    drinks.name='drinks-tray';
    jack.position.y=.755;
    const head=new Build(14);head.ghost(()=>{head.lathe(0,0,0,[[.09,0],[.115,.03],[.11,.09],[.07,.125],[0,.135]],18,P.bone);head.box(0,.055,.085,.15,.05,.07,P.black,.02);head.ball(0,.055,.118,.024,.02,.014,paint(0xffb347,K.glow,.5,5,A.pulse),8);});
    const h=head.mesh(look.surface,root);h.position.y=.68;h.scale.setScalar(.8);
    const pose={};
    return {root,update(t){
        samplePerson(porterTrip,t,pose);
        root.position.set(pose.x,0,pose.z);
        root.rotation.y=pose.yaw;
        // Lift the tray, slide it onto the standing table, then withdraw
        // the supports. Leave the drinks in room space after release.
        const lift=progress(t,6.6,1),reach=progress(t,7.65,1.35);
        const retract=progress(t,9.25,1.15),lower=progress(t,10.5,1.05);
        const height=.82+.244*lift-.244*lower;
        jack.scale.y=height-.772;
        fork.position.y=height-.017;
        fork.scale.z=.12+.79*(reach-retract);
        if(t<10.4){
            drinks.position.set(pose.x+.91*reach*sin(pose.yaw),.82+.244*lift-.039*retract,
                pose.z+.91*reach*cos(pose.yaw));
            drinks.rotation.y=pose.yaw;
        }else{
            drinks.position.set(-3.75,1.025,.52);
            drinks.rotation.y=-PI;
        }
        h.rotation.y=.5*progress(t,10.6,1.2)-.5*progress(t,13,1.2);
    }};
}
