// Azure Reach. White steps come down from the orchards to a tidal quay, and
// everything the planet sells leaves over the landing stage at their foot.
import {setDockPower,fitDockHull,flyAlong} from './dockHulls.js';
import * as T from 'three';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,pipe,gauge} from './opusHelixProps.js';
import {Figure,PLANT,SIT} from './opusHelixPeople.js';
import {Crowd} from './dockCrowd.js';
import {visit,onward} from './helixMotion.js';
import {Day} from './azureRoomsDay.js';
import {buildCanteenSteps} from './azureRoomsBar.js';
import {buildExchangeSteps} from './azureRoomsMarket.js';
import {C,TAU,mix,disc,azureSign,azureSpan,rail,arcPoints,dome,pylons,bush,palm,vine,planter,petalHouse,turbine,rotor,awning,harbourLamp,tray,basket,jar,skiff,flock} from './azureRoomsKit.js';

const {sin,cos,PI,abs,min,max}=Math;
const MILLS=[[9,-112,21],[47,-200,42],[93,-170,31]];
const PAD=[7.4,-3.6],R=9.4,PARK=2.42,SEA=-6.4,HILL=[-25.5,-19],HALL=[-4.6,-31],BAY=[20.6,-12.2,-.72];

export function* buildSetSteps(params){
    // Baked lamp volumes may be shared between ports by the caller.
    params.look.lightKey='azure:'+params.room+':'+params.look.lowPower;
    if(params.room==='bar')return yield* buildCanteenSteps(params);
    if(params.room==='market')return yield* buildExchangeSteps(params);
    return yield* landingSteps(params);
}

function terraces(b,g,r){
    const [x,z]=HILL;
    b.at(x,0,z,()=>{
        const tiers=[[17.5,0,3.5],[14,3.5,3.2],[10.6,6.7,3.1],[7.2,9.8,3]];
        for(const [k,[q,y,h]] of tiers.entries()){
            b.lathe(0,y,0,[[q,0],[q,h-.32],[q+.22,h-.26],[q+.22,h],[q-.12,h+.04],[q-.12,h+.5],[q-.42,h+.5],[q-.42,h],[0,h]],52,C.lime);
            // Arched cellars and shopfronts under every terrace.
            const n=Math.round(q*1.05);
            for(let i=0;i<n;i++){
                const a=-.7+i*3.0/n;if(abs(a-.98)<.17+1.2/q)continue;
                b.at(sin(a)*q,y,cos(a)*q,()=>{
                    const lit=(i*7+k*3)%5,arch=w=>[[-w,.12],[-w,1.25],...Array.from({length:7},(_,j)=>[-cos(PI*j/6)*w,1.35+sin(PI*j/6)*w*.8]),[w,1.25],[w,.12]];
                    b.prism(arch(.62).reverse(),.16,C.chalk,0,.1,.02);b.prism(arch(.48).reverse(),.06,lit<2?C.hearth:lit<4?C.deep:C.teal,0,.14,.11);
                    b.box(0,.86,.17,.05,1.5,.04,C.teak,.008);b.box(0,1.36,.17,.92,.05,.04,C.teak,.008);
                    if(lit===1&&k<3)awning(b,0,2.35,.08,1.6,.75,.34,{n:4,poles:false,a:[C.aqua,C.brick,C.aqua][k]});
                    if(lit===3){b.box(0,.32,.3,1.05,.26,.32,C.teak,.02);g.at(sin(a)*q+x,y+.4,cos(a)*q+z,()=>bush(g,0,0,.32,.45,r,[C.leaf,C.lime2],5,k%2?paint(0xe85a72,K.cloth,.2):paint(0xf2c14a,K.cloth,.2)),a);}
                },a);
            }
            for(let i=0;i<Math.round(q*2.6);i++){const a=-.75+i*3.1/(q*2.6);if(abs(a-.98)<1.5/q)continue;bush(g,x+sin(a)*(q-1),y+h,z+cos(a)*(q-1),r(.55,1),r,[[C.leaf,C.lime2],[C.lime2,C.corn],[C.olive,C.leaf],[C.pine,C.leaf]][k],6,i%5===2?paint([0xe85a72,0xf2c14a,0xe98032,0xf4e8d8][k],K.cloth,.2):undefined);}
        }
        // The great stair and the water channel that shares its slope.
        b.at(0,0,0,()=>{for(let k=0;k<4;k++){const [q,y,h]=tiers[k],n=12;
            for(let i=0;i<n;i++){const rise=h*(i+1)/n;b.box(0,y+rise/2,q+2.5-(i+.5)*.215,1.9,rise,.23,i%2?C.lime:C.chalk,.02);}
            for(const e of [-1,1]){b.prism([[0,0],[2.75,0],[.1,h+.42],[-.25,h+.42]],.24,C.lime,0,y,0);b.at(e*1.05,y,q-.05,()=>b.prism([[0,0],[2.8,.0],[.1,h+.5],[-.3,h+.5]],.26,C.lime),-PI/2);}
            b.at(1.9,y,q+.12,()=>{b.box(0,.12,.75,1.5,.24,1.7,C.chalk,.04);b.box(0,.22,.75,1.2,.06,1.4,paint(0x1d8a92,K.glass,.98,.5),0);
                b.sheet(4,8,(u,v)=>[(u-.5)*1.0,h+.18-(h-.05)*v*v,.05+.62*Math.sqrt(v),paint(0xa8e6e2,K.liquid,.95,1.0)],C.pane,true);b.box(0,h+.1,-1.1,1.1,.1,2.4,paint(0x2aa0a4,K.glass,.98,.4),0);});
        }},.98);
        dome(b,0,12.8,0,4.6,{ribs:12});b.lathe(4.6,9.9,5.6,[[1.7,0],[1.7,2.2],[1.85,2.3]],18,C.lime);dome(b,4.6,12.2,5.6,1.75,{ribs:8,skin:C.teal});
        b.lathe(-2.5,12.8,-3.5,[[1.5,0],[1.3,6.6],[1.8,7],[1.8,7.4]],16,C.lime);for(let i=0;i<9;i++)b.at(-2.5+sin(i*TAU/9)*1.36,17.4,-3.5+cos(i*TAU/9)*1.36,()=>b.box(0,0,0,.4,1.1,.12,C.hearth,.02),i*TAU/9);dome(b,-2.5,20.2,-3.5,1.7,{ribs:8});
        for(const [a,q,y,s] of [[.35,12.2,6.7,1.9],[1.62,12.3,6.7,1.7],[.1,15.8,3.5,1.7]]){b.lathe(sin(a)*q,y,cos(a)*q,[[s,0],[s,1.7],[s*1.08,1.8]],18,C.lime);for(let i=-1;i<2;i++)b.at(sin(a)*q+sin(a+i*.8)*s,y+.95,cos(a)*q+cos(a+i*.8)*s,()=>b.box(0,0,0,.5,.8,.1,i?C.deep:C.hearth,.03),a+i*.8);dome(b,sin(a)*q,y+1.8,cos(a)*q,s,{ribs:8,skin:a>1?C.glass:C.teal});}
    });
    for(const [a,q,y,h] of [[.62,15.2,3.5,5],[1.4,15.6,3.5,4.2],[.0,12.4,6.7,4.6],[1.25,11.8,6.7,4],[.6,8.6,9.8,4.4]])palm(b,g,x+sin(a)*q,y,z+cos(a)*q,h,r);
}
// The Lantern House: a round canteen with its shutters thrown open.
function canteen(b,g,r){
    b.at(-13.6,0,-.4,()=>{
        b.lathe(0,0,0,[[4.7,0],[4.7,.18],[4.5,.22],[0,.22]],40,C.chalk);b.lathe(0,.2,0,[[3.9,0],[3.9,.85],[4.0,.92],[4.0,1.0],[3.82,1.02]],36,C.lime);
        b.lathe(0,3.05,0,[[3.95,0],[4.15,.08],[4.15,.5],[3.9,.62],[3.5,.66],[0,.66]],36,C.lime);b.lathe(0,3.2,0,[[4.17,0],[4.2,.05],[4.17,.10]],36,P.brass);
        b.lathe(0,1.1,0,[[3.2,0],[3.2,2]],30,paint(0x7d4319,K.glow,.4,.55));
        for(let i=0;i<14;i++){const a=i*TAU/14+.1;b.at(sin(a)*3.9,0,cos(a)*3.9,()=>{b.box(0,2.05,0,.24,2.1,.24,C.lime,.03);if(i%2)b.at(.42,2.9,.06,()=>b.at(0,-.36,.0,()=>{b.box(0,0,0,.72,.72,.05,C.teal,.01);for(let j=0;j<5;j++)b.box(0,-.26+j*.13,.035,.6,.06,.02,tint(C.teal,1.3),0);}),0,-1.0);},a);}
        for(let i=0;i<9;i++){const a=-1+i*.32;b.at(sin(a)*3.25,1.2,cos(a)*3.25,()=>{jar(b,-.2,0,0,.42,[0xe08a2a,0x58b86a,0xc8453a][i%3],1.6);b.box(.3,.62,0,.4,.42,.05,i%2?C.hearth:C.teak,.01);},a);}
        dome(b,0,3.75,0,3.45,{rise:.6,ribs:14,skin:C.teal,crown:false});
        // The lantern itself, visible to boats coming in after dark.
        b.lathe(0,5.75,0,[[.95,0],[1.0,.15],[.82,.2]],16,C.lime);b.lathe(0,5.95,0,[[.66,0],[.72,.5],[.66,1.0]],14,paint(0xffc672,K.glow,.5,1.9));b.ghost(()=>{for(let i=0;i<7;i++){const a=i*TAU/7;b.rod([sin(a)*.76,5.9,cos(a)*.76],[sin(a)*.76,7,cos(a)*.76],.035,P.brass,5);}});b.lathe(0,6.95,0,[[.95,0],[.9,.1],[.25,.55],[.1,.8],[0,1.2]],16,C.teal);
        // Doorway and sign face the landing stage.
        b.at(0,0,0,()=>{b.box(0,1.62,3.72,2.0,3.0,.7,C.lime,.08);b.box(0,1.45,4.05,1.3,2.35,.1,C.hearth,.02);b.box(0,1.45,4.12,.06,2.35,.05,C.teak,.01);for(const k of [-1,1]){b.box(k*.76,1.45,4.12,.14,2.5,.12,C.teak,.02);b.at(k*1.05,1.38,4.3,()=>{b.box(k*.32,0,0,.66,2.2,.07,C.teal,.02);b.box(k*.32,.3,.045,.4,.9,.02,C.pane,.01);},-k*.9);}
            awning(b,0,3.32,3.95,4.3,1.75,.72,{n:9,a:C.brick});
            b.box(0,4.02,4.1,3.7,.95,.16,C.deep,.05);b.ghost(()=>{azureSign(b,-azureSpan(.62)/2,3.72,4.24,.62,paint(0xffc25e,K.glow,.5,2.5),.048,.08);b.box(0,4.53,4.12,3.8,.07,.22,P.brass,.02);b.box(0,3.52,4.12,3.8,.05,.22,P.brass,.02);});
        },.72);
        for(const a of [-.1,1.42,1.95])b.at(sin(a)*4.15,.2,cos(a)*4.15,()=>basket(b,0,0,0,.3,floorKind(a),r));
    });
    for(let i=0;i<16;i++){const a=-.6+i*.2;if(abs(a-.72)>.45)vine(g,-13.6+sin(a)*4.18,3.15,-.4+cos(a)*4.18,r(.5,1.5),r,i%2?paint(0xe85a72,K.cloth,.2):undefined);}
}
const floorKind=a=>Math.floor(abs(a)*3)%6;
// Barrel-vaulted produce exchange at the end of the causeway.
function hall(b,g,r){
    const [x,z]=HALL,q=6.6;
    b.at(x,0,z,()=>{
        const arc=(k,e)=>Array.from({length:19},(_,i)=>{const a=-PI/2+PI*i/18;return [sin(a)*k,2.3+cos(a)*k*.98,e];});
        for(const [i,e] of [8.2,4.6,1,-2.6,-6.2].entries()){b.tube(arc(q,e),i?.16:.34,7,C.lime);b.tube(arc(q-.42,e),.05,5,P.brass);for(const k of [-1,1])b.box(k*q,1.15,e,.62,2.3,.62,C.lime,.06);}
        b.ghost(()=>{for(let i=1;i<18;i+=2)b.rod(arc(q,8.2)[i],arc(q,-6.2)[i],.045,C.lime,5);
            b.sheet(16,4,(u,v)=>{const a=-PI/2+PI*u;return [sin(a)*(q-.08),2.3+cos(a)*(q-.08)*.98,8-14*v];},C.glass,true);
            b.tube(arc(q*.62,8.2).filter((_,i)=>i>3&&i<15).map(([u,y,e])=>[u,y,e]),.07,6,C.lime);for(let i=4;i<15;i+=2){const p=arc(q,8.2)[i],w=arc(q*.62,8.2)[i];b.rod(p,w,.06,C.lime,5);}
            for(let i=0;i<5;i++)b.at(-4+i*2,6.2+.8*sin(i*1.6),3.4,()=>{b.rod([0,0,0],[0,2.6,0],.015,P.black,4);b.lathe(0,-.5,0,[[0,0],[.36,.12],[.42,.36],[.18,.62]],10,C.hearth);});});
        b.box(0,3.95,8.25,q*1.86,.5,.5,C.lime,.06);b.box(0,3.95,8.52,q*1.7,.09,.05,C.hearth,0);
        b.box(0,2.2,-7,q*2,4.4,.3,C.chalk,.02);b.box(0,2.6,-6.7,q*1.7,2.2,.1,C.hearth,0);
        for(let i=0;i<5;i++){const u=-4.6+i*2.3;awning(b,u,3.1,4.6,2.0,1.6,.5,{n:6,a:[C.aqua,C.brick,C.aqua,paint(0xc98a2b,K.cloth,.1),C.aqua][i]});b.box(u,.45,5.5,1.8,.9,.7,C.teak,.03);tray(b,u-.42,.92,5.55,.8,.6,i,r,{rx:.25});tray(b,u+.42,.92,5.55,.8,.6,i+2,r,{rx:.25});}
        for(const k of [-1,1])planter(b,g,k*(q+1.5),0,7.4,1.7,1.1,r,{bloom:paint(0xf2c14a,K.cloth,.2),size:.7});
    });
}
function boathouse(b,g,r){
    b.at(BAY[0],0,BAY[1],()=>{
        const w=5.6,arc=(k,e)=>Array.from({length:15},(_,i)=>{const a=-PI/2+PI*i/14;return [sin(a)*k,3.1+cos(a)*k*.62,e];});
        b.sheet(20,3,(u,v)=>{const a=-PI/2+PI*u;return [sin(a)*(w+.1),3.1+cos(a)*(w+.1)*.62,1.8-7.4*v];},C.lime,true);
        for(const e of [1.9,-1.2,-4.4]){b.tube(arc(w+.16,e),e>1?.32:.14,8,e>1?C.lime:C.teal);}b.tube(arc(w-.22,2.14),.055,6,C.hearth);b.tube(arc(w+.2,2.16),.05,5,P.brass);
        for(const k of [-1,1]){b.box(k*w,1.55,-1.8,.5,3.1,7.4,C.lime,.06);b.box(k*(w-.02),1.6,2.0,.7,3.3,.6,C.lime,.08);b.box(k*(w-.02),1.6,2.33,.26,2.2,.05,C.lagoon,.01);for(let i=0;i<4;i++)b.box(k*w,.5+i*.0,2.33,.5-i*.12,.5-i*.12,.03+i*.01,i%2?C.corn:P.black,0);}
        b.box(0,2.6,-5.3,w*2,5.2,.3,C.deep,.03);b.box(0,3.6,-5.05,5.4,.10,.1,C.hearth,0);for(const u of [-3.4,3.4]){b.box(u,4.7,-5.1,2.5,1.3,.16,C.lime,.04);for(let i=-1;i<2;i++)b.box(u+i*.75,4.7,-5.0,.64,1.05,.08,C.lagoon,.02);}b.at(3.4,1.5,-4.6,()=>{b.lathe(0,-.1,0,[[0,0],[.24,0],[.2,.4],[0,.5]],12,P.brass);for(let i=0;i<4;i++)b.at(0,0,0,()=>b.at(.62,.1,0,()=>b.box(0,0,0,.95,.06,.42,P.copper,.03),0,.5),i*TAU/4);},0,PI/2);
        for(let i=0;i<22;i++)b.box(-4.2+(i%11)*.82,1.7+Math.floor(i/11)*.85,-5.08,r(.1,.3),r(.25,.6),.08,[P.steel,C.coral,C.corn,P.iron][i%4],.02);
        b.box(-3.2,.55,-4.4,3.4,1.1,.9,C.teal,.05);b.box(-3.2,1.13,-4.4,3.6,.09,1,C.teak,.02);
        // Chain hoist on a rail, with a skiff up for a new keel plate.
        b.box(0,5.6,-1.4,.3,.34,6.4,C.corn,.03);for(const e of [.6,-3])b.ghost(()=>{b.rod([0,5.5,e],[0,3.35,e],.03,P.steel,5);b.rod([0,3.35,e],[.8,2.6,e],.022,P.steel,5);b.rod([0,3.35,e],[-.8,2.6,e],.022,P.steel,5);});
        b.at(0,1.62,-1.2,()=>skiff(b,5.4,C.coral,0,r));for(const e of [.5,-2.9]){b.box(0,.65,e,1.5,.18,.3,C.teak,.02);for(const k of [-1,1])b.rod([k*.9,0,e],[k*.5,1.5,e],.07,C.teak,6);}
        // Wrench sign over the arch.
        b.at(0,7.0,2.0,()=>{b.lathe(0,0,0,[[1.25,-.1],[1.25,.12],[1.1,.13]],24,C.corn);b.lathe(0,0,0,[[1.1,.11],[0,.115]],24,C.navy);},0,PI/2);b.ghost(()=>b.at(0,7,2.24,()=>{const m=paint(0xffd48a,K.glow,.5,1.7);b.rod([0,-.78,0],[0,.28,0],.13,m,6);for(const k of [-1,1])b.tube([[0,.2,0],[k*.33,.42,0],[k*.27,.78,0]],.11,6,m);},0,0,-.7));
        for(const k of [-1,1])b.ghost(()=>pipe(b,[[k*(w+.5),0,1],[k*(w+.5),2.6,1],[k*(w+.5),3.2,.2],[k*(w+.5),3.2,-5]],.13,P.copper,1.4));
        b.at(-4.4,0,3.2,()=>{b.lathe(0,0,0,[[0,0],[.62,0],[.66,.1],[.66,1.5],[.5,1.72],[0,1.8]],16,C.corn);gauge(b,0,1.1,.67,.14);b.tube([[.5,.5,.3],[1.2,.08,.9],[2.4,.06,.7],[3.6,.06,2.4]],.06,7,P.black,undefined,1,6);});
    },BAY[2]);
}
function stage(b,t,g,r){
    const [x,z]=PAD;
    // Skirt, tide fenders and the legs below the deck.
    b.lathe(x,-1.1,z,[[R-1.6,0],[R-.1,.35],[R+.12,.75],[R+.12,1.06],[R-.05,1.08]],56,C.lime);b.ghost(()=>{b.lathe(x,-.42,z,[[R+.13,0],[R+.2,.07],[R+.13,.14]],56,C.teal);for(let i=0;i<26;i++){const a=-.4+i*.125;b.at(x+sin(a)*(R+.22),-1.2,z+cos(a)*(R+.22),()=>{b.lathe(0,-.7,0,[[0,0],[.24,.04],[.24,1.1],[0,1.14]],8,i%3?P.black:C.coral);},a);}});
    pylons(b,x,z,R*.74,9,-.9,SEA-2,.52);b.lathe(BAY[0]-1.5,-1.2,BAY[1]+.4,[[6.6,0],[8.1,.45],[8.3,.9],[8.2,1.18]],44,C.lime);pylons(b,BAY[0]-1.5,BAY[1]+.4,6,7,-1,SEA-2,.5);
    b.box(-17.55,-.65,4,33,1.2,.5,C.chalk,.04);b.box(-1.25,-.6,16,.6,1.15,20,C.lime,.05);b.box(-1.02,-.35,16,.12,.16,20,C.teal,.03);for(const v of [8,13,18,23])b.lathe(-1.5,SEA-2,v,[[.6,0],[.6,7.4]],10,C.chalk);
    // A pressure line follows the floating pad rim. Flexible joints
    // bridge the tide fenders, and each tie-down has a recessed socket.
    b.ghost(()=>{
        for(let i=0;i<18;i++)b.at(x,0,z,()=>{
            b.box(0,-.55,R+.12,2.98,.46,.12,C.deep);
            b.box(0,-.48,R+.21,2.54,.085,.11,C.coral);
            b.box(0,-.51,R+.26,.25,.38,.16,P.steel);
            for(const k of [-1,1])b.box(k*.72,-.61,R+.2,.53,.079,.055,C.lagoon);
            b.box(0,.021,7.44,.37,.036,.6,P.iron);
            b.box(0,.041,7.44,.17,.014,.43,P.black);
        },TAU*i/18);
    });
    // Markings are laid just above the reflecting deck.
    t.ghost(()=>{
        const line=paint(0xf1ead6,K.metal,.3,0,0,.5),sea=paint(0x2c9390,K.metal,.4,0,0,.5);
        disc(t,x,.007,z,3.62,line,48,3.42);disc(t,x,.007,z,6.9,sea,64,6.45);disc(t,x,.008,z,6.38,line,64,6.28);
        // A compass of wave crests: the port's own seal.
        for(let i=0;i<16;i++)t.at(x,.008,z,()=>t.prism([[-.18,0],[.18,0],[0,i%2?.9:1.7]],.004,i%2?line:C.coral,0,4.2,0),0,PI/2,i*TAU/16);
        for(let i=0;i<9;i++)t.box(-3.1,.007,21-i*3.1,.13,.006,1.7,C.corn,0);t.box(-2.05,.007,9,.09,.006,30,line,0);
        for(let i=0;i<12;i++)t.at(-4.2-i*.72,.007,9.6,()=>t.box(0,0,0,.2,.006,1.2,line,0),.4);
    });
    b.ghost(()=>{for(let i=0;i<30;i++){const a=i*TAU/30;if(sin(a)*R+x<-1.2)continue;b.lathe(x+sin(a)*(R-.35),0,z+cos(a)*(R-.35),[[.17,0],[.17,.07],[.12,.1],[.1,.16],[0,.18]],8,i%2?C.lagoon:C.hearth);}});
    for(const [u,v] of [[-1.5,-1.9],[1.5,-1.9],[-1.5,1.9],[1.5,1.9]]){b.box(x+u,.08,z+v,1,.16,1.2,C.deep,.04);b.box(x+u,.24,z+v,.55,.18,.7,C.corn,.04);}
    rail(b,arcPoints(x,z,R-.05,.2,1.35,9),1);rail(b,arcPoints(x,z,R-.05,2.75,4.1,9),1);rail(b,[[-1.25,24],[-1.25,7.6]],1);b.box(-1.4,.24,5.6,.5,.48,.62,C.teak,.05);
    for(const [u,v] of [[-1.75,.9],[-10.4,-8.6],[.7,-14.6],[-9.9,-24]])harbourLamp(b,u,0,v,3.5);
    for(const [u,v] of [[-1.55,3.4],[-1.55,9.8]]){b.lathe(u,0,v,[[.26,0],[.26,.08],[.16,.16],[.15,.42],[.27,.5],[.27,.6],[0,.64]],12,P.black);}
    void g;void r;
}
function causeway(b,t,g,r){
    b.box(-4.6,-.6,-19,10.6,1.15,17,C.chalk,.05);b.lathe(HALL[0],-1.2,HALL[1],[[8.6,0],[10,.5],[10,1.16],[0,1.16]],44,C.lime);pylons(b,HALL[0],HALL[1],8,8,-1,SEA-2,.6);pylons(b,-4,-17,4,4,-1,SEA-2,.5);
    rail(b,[[.6,-13],[.6,-23]],1);rail(b,[[-9.8,-13.5],[-9.8,-23]],1);
    for(let i=0;i<3;i++)for(const u of [-.2,-9])planter(b,g,u,0,-14.8-i*3.6,.8,2.2,r,{bloom:paint([0xe85a72,0xf2c14a,0xf4e8d8][i],K.cloth,.2)});
    for(const v of [-13.2,-17,-20.8])b.ghost(()=>{b.tube([[-9.8,3.6,v],[-4.6,2.95,v],[.6,3.6,v]],.012,4,P.black,undefined,1,6);for(let i=1;i<10;i++){const u=i/10,y=3.6-.65*4*u*(1-u);b.lathe(-9.8+10.4*u,y-.2,v,[[0,0],[.06,.03],[.06,.13],[0,.18]],6,i%3?C.hearth:C.lagoon);}for(const u of [-9.8,.6])b.rod([u,0,v],[u,3.7,v],.045,C.teak,6);});
    void t;
}
// Farms, windmills and the outer islands.
function offing(b,g,r){
    petalHouse(b,g,25,-2.2,-66,9.5,r,{sea:SEA-1,crop:0,open:.35});petalHouse(b,g,3.5,-2.8,-98,11,r,{sea:SEA-1,crop:1,open:.55});petalHouse(b,g,56,-2.6,-112,14,r,{sea:SEA-1,crop:2,open:.3});
    for(const [x,z,h] of MILLS){turbine(b,x,SEA,z,h);}
    for(const [x,z,s] of [[-40,-135,1.5],[92,-150,1.9]]){pylons(b,x,z,9*s,7,-1,SEA-1,1);b.lathe(x,-1.4,z,[[10*s,0],[11*s,1],[11*s,2.2],[8*s,2.4],[8*s,5],[8.3*s,5.2],[5*s,5.4],[5*s,9],[5.3*s,9.2]],28,C.lime);for(let i=0;i<20;i++){const a=i*TAU/20;b.at(x+sin(a)*8.02*s,1.6+.6,z+cos(a)*8.02*s,()=>b.box(0,0,0,1.1,1.5,.2,i%3?C.deep:C.hearth,0),a);}dome(b,x,7.8,z,5*s,{ribs:10});dome(b,x+7*s,2.5,z+4*s,3*s,{ribs:8,skin:C.teal});}
    // Terraced headlands: coastal sand rims rising into farmed island ridges.
    for(const [x,z,q,h] of [[-190,-520,150,74],[-60,-700,120,46],[22,-470,74,23],[330,-640,190,92]]){const k=[];for(let i=0;i<=16;i++){const v=i/16,w=q*(1-v)**1.5+q*.07;k.push([w,h*v],[w*.985,h*(v+.045)]);}b.lathe(x,SEA,z,k.map(([a,y],i)=>[a,y,i<2?tint(C.sail,.92):tint([C.leaf,C.olive,C.lime2,C.pine][(i>>1)%4],.84)]),32,C.leaf);}
}
function* landingSteps({scene,camera,people,ship,look}){
    const r=random(83),b=new Build(83,look.lowPower?.72:1),g=new Build(84,look.lowPower?.75:1),marks=new Build(85),glow=new Glows();
    const day=new Day(look,{sun:[.70,.50,-.12],power:1.42,sky:.36,ring:[-.36,.76,.56]}),u=look.uniforms;
    g.occlude=false;terraces(b,g,r);yield;
    canteen(b,g,r);yield;
    hall(b,g,r);boathouse(b,g,r);yield;
    stage(b,marks,g,r);causeway(b,marks,g,r);yield;
    b.ghost(()=>offing(b,g,r));yield;
    // Weather radar and marine radio above the maintenance roof.
    b.at(BAY[0],0,BAY[1],()=>{
        b.cyl(-1.3,7,-1.7,.126,5.6,P.iron,9);
        for(const k of [-1,1]){
            b.rod([-1.3,10,-1.7],[-1.3+k*1.72,7.16,-1.7],.07,C.teal,6);
            b.rod([-1.3,11.44,-1.7],[-1.3+k*1.8,11.44,-1.7],.095,C.lime,6);
            b.box(-1.3+k*1.78,11.44,-1.7,.18,.21,.23,C.coral);
        }
        b.ball(-1.3,12.64,-1.7,.12,.12,.12,P.red,7);
        b.box(-1.3,9.52,-1.7,.67,.95,.67,C.lime);
        b.box(-1.3,9.52,-1.32,.45,.61,.09,C.teal);
    },BAY[2]);
    // The morning's picking waits on the quay for its turn at the pad.
    b.at(-7.0,0,1.9,()=>{b.box(0,.42,0,3.4,.1,1.7,C.teak,.02);for(const k of [-1.3,1.3])for(const e of [-.7,.7])b.at(k,.26,e,()=>b.lathe(0,-.07,0,[[0,0],[.26,0],[.26,.14],[0,.14]],14,C.coral),0,0,PI/2);
        for(let i=0;i<4;i++)for(let j=0;j<2;j++)tray(b,-1.22+i*.81,.47,-.4+j*.8,.76,.74,i+j*2,r);for(let i=0;i<2;i++)tray(b,-.8+i*.81,.75,-.4,.76,.74,i+3,r);
        b.ghost(()=>{for(const k of [-1.62,1.62])for(const e of [-.8,.8])b.rod([k,.4,e],[k,2.5,e],.035,C.teak,6);});awning(b,0,2.62,-.95,3.6,1.9,.3,{n:9,poles:false,a:C.aqua,sag:.06});for(let i=0;i<5;i++)basket(b,-1.3+i*.66,1.75,.72,.13,i,r);
    },.32);
    for(const [x,z,k] of [[-8.7,4.0,1],[-8.1,4.7,3],[-4.75,2.1,4]])basket(b,x,0,z,.34,k,r);
    for(const [x,z,ry,n] of [[-3.99,-9.15,.2,3],[-4.18,-10.45,-.1,4],[-15.2,9.4,.1,2]])for(let i=0;i<n;i++)tray(b,x+.05*sin(i*4),i*.27,z,1.15,.8,i+n,r,{ry:ry+.06*sin(i*7)});
    for(const [x,z,h] of [[-19,9.6,5.4],[-20.6,16,6]])palm(b,g,x,0,z,h,r);planter(b,g,-18.4,0,9.2,3.4,1.5,r,{size:.8,bloom:paint(0xe85a72,K.cloth,.2)});planter(b,g,-9.3,0,3.9,1.5,.9,r,{ry:.7,size:.62,bloom:paint(0xf2c14a,K.cloth,.2)});
    b.solid(PAD[0],1.5,PAD[1],2.3,.7,3.4);
    yield;
    const set=b.mesh(look.surface,scene);set.name='architecture';set.frustumCulled=false;
    const green=g.mesh(day.leaves,scene);green.name='planting';green.frustumCulled=false;
    marks.mesh(look.surface,scene).frustumCulled=false;
    const deck=new Build(3),slab=paint(0x86877c,K.deck,.72,0,0,.62);
    deck.quad([-34,0,24],[-1.1,0,24],[-1.1,0,-13],[-34,0,-13],slab);disc(deck,PAD[0],0,PAD[1],R,slab,64);disc(deck,BAY[0]-1.5,0,BAY[1]+.4,8.2,slab,48);deck.quad([-9.9,0,-13],[.7,0,-13],[.7,0,-27],[-9.9,0,-27],slab);
    const floor=deck.mesh(look.surface,scene);floor.frustumCulled=false;const mirror=new Mirror(look,floor,{scale:look.lowPower?.3:.45,wet:.96});
    day.horizon(scene,{level:SEA,lagoon:[6,-10,105],farms:[[36,-34,11,15,.32],[-1,-60,10,12,-.1],[72,-66,17,20,.2]],
        foam:[[PAD[0],PAD[1],7.2],[HALL[0],HALL[1],8.4],[25,-66,7],[3.5,-98,8],[56,-112,10],[5.2,-24,2.2]]});
    yield;
    const face=(a,q,y)=>[-13.6+sin(a)*q,y,-.4+cos(a)*q],bay=(x,y,z)=>[BAY[0]+x*cos(BAY[2])+z*sin(BAY[2]),y,BAY[1]-x*sin(BAY[2])+z*cos(BAY[2])];
    const lamps=[{p:face(.72,5.2,2.4),i:7,r:8,soft:.6},...[-.2,1.7].map(a=>({p:face(a,4.6,2.2),i:4,r:6,soft:.6})),...[-2.6,2.6].map(x=>({p:bay(x,4.2,-1.5),i:7,r:12,soft:.8})),
        ...[-4,0,4].map(x=>({p:[HALL[0]+x,3,HALL[1]+6],i:9,r:9,soft:.8})),{p:[-7,1.9,2.2],i:1.2,r:3},
        {cool:1,p:[-20,60,50],i:1100,r:260,soft:9},{cool:1,p:[30,50,20],i:800,r:260,soft:9}];
    yield* look.lightSteps({min:[-34,0,-34],max:[26,15,24.5],cell:look.lowPower?1.1:.9},b.finishRoom(),lamps,{bounce:.4,ambient:[.01,.34]});
    u.uWarm.value.setRGB(1,.60,.29);u.uCool.value.setRGB(.42,.66,.92);u.uFog.value.setRGB(.44,.71,.79);
    u.uHaze.value=.0009;u.uFar.value=8.5;u.uGain.value=.64;
    glow.add(-13.6,6.4,-.4,2.6,0xffa050,.34,A.flame).add(...face(.72,4.6,4.05),2.4,0xff9a3a,.2,0,.4);for(const [x,z] of [[-1.75,.9],[-10.4,-8.6],[.7,-14.6],[-9.9,-24]])glow.add(x,3.38,z,.6,0xffb060,.5,A.flame);
    for(let k=0;k<4;k++){const q=[17.5,14,10.6,7.2][k]+.8;for(let i=0;i<7;i++)glow.drift(HILL[0]+sin(.98)*q+1.9*cos(.98)+r(-.5,.5),[0,3.5,6.7,9.8][k]+.2,HILL[1]+cos(.98)*q-1.9*sin(.98)+r(-.5,.5),r(.35,.7),0x9fd0d4,.16,r(.3,.6),1.6,.3);}
    for(let i=0;i<34;i++)glow.drift(r(-14,12),r(.4,3),r(-10,14),r(.014,.026),0xffe9b8,.4,r(.04,.1),r(2,4),.7);
    glow.mesh(look,scene);

    // Harbour traffic: a loaded skiff runs the lagoon, a combine works the rows.
    const boatShape=new Build(41);skiff(boatShape,7.4,C.lime,1,r);const moor=boatShape.mesh(look.surface,scene);
    const runner=new Build(42);skiff(runner,8.5,C.teal,2,r);const launch=runner.mesh(look.surface,scene);
    const h=new Build(43);h.ghost(()=>{for(const k of [-1,1])h.box(k*3.4,.5,0,1.5,1.2,12,C.lime,.3);h.box(0,1.7,0,8.6,.5,8,C.teal,.12);h.box(0,3.3,-1.8,4.2,2.8,3.4,C.lime,.25);h.box(0,3.7,-.05,3.7,1,.12,C.pane,.03);h.box(0,4.9,-1.8,5,.2,4.2,C.teal,.05);h.at(0,1.5,5.4,()=>h.lathe(0,-3.6,0,[[.9,0],[.9,7.2]],12,C.corn),0,0,PI/2);for(let i=0;i<5;i++)h.box(-2.6+i*1.3,2.5,2,1.1,1.1,1.6,i%2?C.olive:C.lime2,.1);h.rod([1.7,4.9,-3],[1.7,8,-3],.06,P.steel,5);h.ball(1.7,8.1,-3,.18,.18,.18,P.red,6);});const combine=h.mesh(look.surface,scene);
    const mills=MILLS.map(([x,z,q],i)=>{const m=new Build(44);rotor(m,q);const o=m.mesh(look.surface,scene);o.position.set(x,SEA+q*.9,z+q*.2);o.userData.rate=.42+.07*i;return o;});
    // A cargo hoist lowers fruit from the first terrace to the quay.
    const lift=new Build(45);lift.ghost(()=>{lift.box(0,0,0,1.5,.1,1.1,C.teak,.02);tray(lift,-.35,.05,0,.7,.9,0,r);tray(lift,.38,.05,0,.7,.9,2,r);for(const k of [-1,1])lift.rod([k*.7,0,0],[0,1.6,0],.02,P.steel,5);});const lifted=lift.mesh(look.surface,scene);
    const rope=new Build(46);
    rope.rod([0,0,0],[0,1,0],.018,P.steel,5);
    const cable=rope.mesh(look.surface,scene);
    lifted.name='harvest-pallet';cable.name='harvest-cable';
    launch.name='harbour-skiff';combine.name='harvester';
    const arm=new Build(46);arm.ghost(()=>{arm.rod([0,0,0],[0,3.4,0],.14,C.teak,8,.1);arm.rod([0,3.1,0],[3.2,3.5,0],.10,C.teak,8,.07);arm.rod([0,1.4,0],[1.8,3.3,0],.06,C.teak,6);arm.lathe(3.1,3.35,0,[[0,0],[.18,0],[.18,.12],[0,.12]],10,P.brass);});const jib=arm.mesh(look.surface,scene);const bearing=.86;
    jib.position.set(HILL[0]+sin(bearing)*16.55,3.5,HILL[1]+cos(bearing)*16.55);
    jib.rotation.y=bearing-PI/2;
    const pulley=new T.Vector3(3.1,3.41,0).applyQuaternion(jib.quaternion).add(jib.position);
    // The porter's cart shuttles between the exchange and the ship.
    const cart=new Build(47);cart.ghost(()=>{cart.box(0,.5,0,1.35,.2,2.6,C.teal,.05);cart.box(0,.98,1.05,1.2,.85,.45,C.lime,.1);cart.box(0,1.05,1.3,.9,.3,.05,P.black,.02);for(const k of [-.4,.4])cart.box(k,.72,1.31,.2,.13,.04,C.hearth,.01);for(const k of [-.62,.62])for(const z of [-.85,.85])cart.at(k,.26,z,()=>cart.lathe(0,-.08,0,[[0,0],[.26,0],[.26,.16],[0,.16]],12,P.black),0,0,PI/2);for(let i=0;i<2;i++)for(let j=0;j<2;j++)tray(cart,0,.6+j*.27,-.8+i*.85,1.15,.78,i+j*2,r);cart.ball(0,1.5,1.05,.06,.08,.06,P.red,6);});const mule=cart.mesh(look.surface,scene);mule.name='produce-cart';
    const birds=flock(look,scene,look.lowPower?4:7,[21,13.4,-29],r);
    for(const m of [moor,launch,combine])m.frustumCulled=true;
    yield;

    // Keep the cart lane through the arch and the ship's pad clear. Each
    // worker has a destination and stays there when the job is done.
    const walkers=[
        visit(-3.64,20,-3.84,.84,1.15,-3,-1.48),
        visit(-4.65,-6.8,-4.76,-.55,1.0,12,-1.83),
        onward(visit(-6.19,-23.1,-6.12,-12,1.2,-4,-1.4),visit(-6.12,-12,-6.25,-5.7,1.0,23,-2.36)),
        visit(-4.65,-22.6,-4.68,-13.6,1.05,3,-.17),
        visit(15.15,-7.3,12.76,-8.6,1.1,7,-1.6),
        visit(-10.2,8.2,-5.09,8.6,1.0,-2,-2.8),
        ...[[-7.45,-23.7,2.9],[-3.9,-23.8,3.4],[-1.42,-23.6,2.8],[-7.43,-15.0,1.2],[-7.40,-14.16,-2.9],[17.9,-8.4,-2.5],[-15.4,5.9,.8]].map(([x,z,yaw])=>({x,z,yaw}))];
    const up=[[16.1,1.26,3.5],[16.1,.55,3.5],[12.7,.65,6.7],[12.7,1.65,6.7]].map(([q,a,y])=>({x:HILL[0]+sin(a)*q,z:HILL[1]+cos(a)*q,y,yaw:a}));
    const crowd=new Crowd(look,scene,[...walkers,...up]);
    yield;
    const anchors={},cast=[],put=(id,x,z,yaw,o={})=>{const f=new Figure(look,id,o);f.root.position.set(x,o.y??0,z);f.root.rotation.y=yaw;scene.add(f.root);cast.push(f);return f;};
    let aloft=0,inbound=false,fruit,rod,slate;
    // A grower offers the first of the crop; the buyer weighs it in one hand.
    const grower=put('drifter',-6.5,4.35,1.05,{phase:2,legs:PLANT,spine:{slouch:.10,twist:.1},hands:[.62,.7],dress:{coat:paint(0xd9c9a0,K.cloth,.1),sleeve:0xcdbd94,pant:paint(0x54684f,K.cloth,.12)},
        attention(q,t){const offer=smooth(-.2,.6,sin(t*.62));q.offer=offer;q.pitch+=.16-.2*offer;q.smile=.8*offer;q.brow+=.4*offer;},
        move(q,t){const e=q.offer;q.right.reach(-.12,1.02+.10*e,.30+.12*e,[.1,.1,1],[0,1,0]);q.left.reach(.2,.98,.26,[-.5,.1,.85],[0,1,.1]);fruit.position.set(-.10,1.075+.10*e,.40+.13*e);}});
    fruit=grower.hold(q=>{for(let i=0;i<3;i++)q.ball(.05*sin(i*2.1),.03*(i%2),.05*cos(i*2.1),.046,.044,.046,paint(0xe8861c,K.leather,.5,0,0,.1),8);},look.surface);
    yield;
    put('stock-traffic',-5.2,5.0,-2.0,{phase:6,spine:{slouch:.12,twist:-.12},hands:[.5,.6],dress:{coat:paint(0x2a6c74,K.leather,.3,0,0,.5),sleeve:0x2a6670},
        attention(q,t){const think=smooth(-.1,.6,sin(t*.62-1.5));q.think=think;q.pitch+=.24-.2*think;q.tilt+=.12*think;q.smile=.5*think;},
        move(q){q.right.reach(-.10,1.0+.33*q.think,.27-.05*q.think,[.2,.7,.4],[.4,.1,-1]);q.left.reach(.12,1.02,.2,[-.9,.1,.2],[-.1,-.2,-1]);}});
    yield;
    // The angler has the best seat on the coast.
    const angler=put('lane-patron',-1.4,5.6,PI/2-.35,{y:-.42,phase:4,legs:SIT,spine:{slouch:.24},gaze:{pitch:.22,meet:-1.1},hands:[.95,.9],dress:{coat:paint(0xb5653a,K.cloth,.12),sleeve:0xa85c36},
        move(q,t){const lift=smooth(.82,.99,sin(t*.37))*.3;rod.position.set(-.02,1.08,.30);rod.rotation.x=.62-lift+.012*sin(t*1.7);q.right.reach(-.06,1.06,.26,[.5,.2,.8],[.6,-.3,-.2]);q.left.reach(.05,1.15,.39,[-.5,.2,.8],[-.6,-.3,-.2]);}});
    rod=angler.hold(q=>{q.rod([0,-.10,0],[0,2.5,0],.02,C.teak,6,.007);q.lathe(.03,.18,0,[[0,0],[.045,0],[.045,.04],[0,.04]],9,P.brass);},look.surface);
    yield;
    // Pad crew: a tally clerk, and a marshal who works only while a hull moves.
    const clerk=put('crew',3.2,1.6,1.0,{phase:3,spine:{tilt:-.05,slouch:.08},hands:[.4,.8],
        attention(q,t){const read=smooth(-.3,.5,sin(t*.7));q.read=read;q.pitch+=.06+.32*read-.2*aloft;q.yaw+=.22*(1-read);},
        move(q,t){slate.position.set(.02,1.13,.34);slate.rotation.set(-1.0,.05,.05);q.left.reach(.14,1.08,.29,[-.45,.3,.8],[-.6,.5,.1]);q.right.reach(-.15+.05*sin(t*3.1)*q.read,1.20,.24,[.6,-.4,.7],[.25,-1,.2]);}});
    slate=clerk.hold(q=>{q.box(0,0,0,.24,.17,.016,C.teak,.006);q.box(0,0,.01,.21,.14,.003,C.lime);for(let i=0;i<5;i++)q.box(-.02,.05-i*.024,.013,.14-i*.012,.007,.002,i%2?C.teal:P.black);},look.surface);
    yield;
    let flags;const marshal=put('docker',-.55,1.2,2.2,{phase:1,legs:PLANT,hands:[1.2,1.2],dress:{vest:paint(0x1f8f88,K.cloth,.2)},attention(q){q.pitch-=.1+.24*aloft;},
        move(q,t){const e=smooth(.01,.2,aloft),w=e*(.5+.5*sin(t*3));for(let i=0;i<2;i++){const k=i?1:-1,y=.86+.56*e+.16*w,x=.29+.14*e,z=.12+.12*e;(i?q.left:q.right).reach(k*x,y,z,[k*.2,-1+1.7*e,.5],[-k,.1,.1]);flags[i].position.set(k*x,y+.02,z+.05);flags[i].rotation.set(2.7-2.5*e,0,-k*(.12+.4*w));}}});
    flags=[0,1].map(()=>marshal.hold(q=>{q.rod([0,-.08,0],[0,.62,0],.010,C.teak,6);q.sheet(4,4,(a,c)=>[.02+a*.30,.60-c*.28,.02*sin(a*5+c*2),a+c>1?C.coral:C.corn],C.coral,true);},look.surface));
    for(const id of people){if(cast.some(f=>f.id===id))continue;try{anchors[id]=put(id,-6.6+anchorsCount(anchors)*1.1,5.2,.4).mark;}catch{/* Contacts without a dockside figure stay in the canteen. */}}

    const berth=new T.Group();berth.position.set(PAD[0],0,PAD[1]);scene.add(berth);
    const flare=new Glows();for(let i=0;i<2;i++)flare.add(0,0,0,1.5,0x6fd8ff,1.1,A.flame);const burn=flare.mesh(look,scene);burn.visible=false;
    const spray=new Glows();for(let i=0;i<26;i++){const a=i*TAU/26;spray.drift(PAD[0]+sin(a)*r(3,7),.1,PAD[1]+cos(a)*r(3,7),r(.6,1.2),0xb8dde0,.24,r(1.2,2.2),2.6,.9);}const mist=spray.mesh(look,scene);mist.visible=false;
    let tall=3,long=9;const rest=.42,tail=new T.Vector3();
    berth.rotation.y=PARK;day.lampShips(scene);if(ship){const fit=fitDockHull(ship);berth.add(fit.mount);tall=fit.tall;long=fit.long;day.castHull(ship,floor,...PAD);}
    for(const m of [set,green])day.cast(m);for(const m of [jib,moor])day.cast(m);
    day.cover(scene,[-3,2,-5],31,130);
    const n=crowd.shades.length,shade=contacts(scene,[...crowd.shades.map(()=>[0,0,0,.36,.36,.6]),[0,0,0,1.0,1.6,.6],[PAD[0],0,PAD[1],3.2,5,.5,PARK],...cast.map(f=>[f.root.position.x,0,f.root.position.z,.42,.42,.66]),...cast.map(f=>[f.root.position.x-.62,0,f.root.position.z+.10,.75,.2,.42]),[-7,0,1.9,2.2,1.2,.6,.32]]);
    const mark=(id,p)=>{const o=new T.Object3D();o.position.set(...p);scene.add(o);anchors[id]=o;};
    mark('ship',[PAD[0],rest+tall+.7,PAD[1]]);mark('bar',face(.72,4.3,5.1));mark('market',[HALL[0],7.0,HALL[1]+8]);mark('services',bay(0,7.2,2));
    mirror.hidden=cast.flatMap(f=>f.trifles).concat(mills);
    const route=[[-2.3,-21.6],[-2.13,-11.1],[-1.85,-7.4],[.88,-5.5],[2.6,-4.4]],cartPath=new T.CatmullRomCurve3(route.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal'),at=new T.Vector3(),to=new T.Vector3();
    const eye=new T.Vector3(-3.0,5.3,22.6),aim=new T.Vector3(.7,4.1,-6);
    return {anchors,mirror,
        resize(aspect){const q=T.MathUtils.degToRad(66);camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(Math.tan(q/2)/max(.4,aspect))),30.5,58);camera.aspect=aspect;camera.updateProjectionMatrix();},
        update(t,hovered,pan=0){
            u.uTime.value=t;camera.position.set(eye.x+sin(t*.1)*.2+pan*.75,eye.y+sin(t*.077+1)*.06,eye.z);camera.up.set(0,1,0);camera.lookAt(aim);
            if(!aloft){berth.position.set(PAD[0],rest+sin(t*.8)*.02,PAD[1]);berth.rotation.set(0,PARK,sin(t*.55)*.003);}
            crowd.update(t);for(const f of cast)f.update(t,f.id===hovered);birds(t);
            moor.position.set(5.2,SEA-.12+sin(t*.9)*.09,-24);moor.rotation.set(sin(t*.7)*.02,.35+sin(t*.23)*.03,sin(t*.83)*.045,'YXZ');
            const s=(t*.012)%1,a=s*TAU;launch.position.set(18+sin(a)*8,SEA-.1+sin(t*1.3)*.08,-39+cos(a)*10);launch.rotation.set(-.05,Math.atan2(8*cos(a),-10*sin(a)),.07,'YXZ');
            // Finish each row before turning around, outside the skiff channel.
            const w=t*.021%2,leg=w%1,k=smooth(0,.87,leg);
            combine.position.set(mix(35,51,w<1?k:1-k),SEA,-39);
            combine.rotation.y=PI*(.5+Math.floor(w)+smooth(.87,1,leg));
            for(const m of mills)m.rotation.z=-t*m.userData.rate;
            const drop=.5-.5*cos(t*.33),low=smooth(.08,.92,drop);lifted.position.set(pulley.x,mix(4.4,.15,low),pulley.z);lifted.rotation.y=.2*sin(t*.5);
            cable.position.copy(lifted.position);cable.position.y+=1.6;
            cable.scale.y=pulley.y-cable.position.y;
            const c=(t%46)/46,go=c<.36?smooth(0,.36,c):c<.5?1:c<.86?1-smooth(.5,.86,c):0;cartPath.getPointAt(go,at);cartPath.getTangentAt(go,to);mule.position.copy(at);mule.rotation.y=Math.atan2(to.x,to.z);
            for(const [i,q] of crowd.shades.entries())shade.at.setXYZ(i,q.x,q.y,q.z);shade.at.setXYZW(n,at.x,0,at.z,mule.rotation.y);shade.at.needsUpdate=true;
        },
        // The stage sends ships out low over the lagoon before they climb.
        flight(f,landing){
            if(landing!==undefined)inbound=landing;else if(f>=.999)inbound=true;else if(f<=0)inbound=false;
            if(day.hull&&f!==aloft&&(f<.76||aloft<.76))day.hull.dirty=true;aloft=f;
            setDockPower(burn,1.1*smooth(.06,.18,f));
            setDockPower(mist,.24*smooth(.01,.12,f)*(1-smooth(.3,.55,f)));
            shade.size.setZ(n+1,.5*max(0,1-f*3));shade.size.needsUpdate=true;if(!f)return;
            const s=(a,c)=>smooth(a,c,f),up=s(0,.36),turn=s(.06,.34),go=max(0,(f-.34)/.66)**2.1,head=Math.atan2(-13,68)+(inbound?PI:0);
            berth.position.set(PAD[0]+go*13,rest+up*(4.4-tall*.3)+go*13,PAD[1]-go*68);
            berth.rotation.set((inbound?-1:1)*turn*Math.atan2(13,Math.hypot(13,68)),PARK+turn*(head-PARK),(inbound?-.16:.20)*sin(PI*turn),'YXZ');
            if(burn.visible){berth.updateMatrixWorld();const e=burn.geometry.attributes.iA;for(const [i,q] of [.70,.28].entries()){tail.set(0,tall*q,long*.5+.25).applyMatrix4(berth.matrixWorld);e.setXYZ(i,tail.x,tail.y,tail.z);}e.needsUpdate=true;}
        },
        traffic(t,hauler,escort){
            const a=(t*1.5+195)%426-213,c=(t*3.1+110)%352-176;
            flyAlong(hauler,a,19,-130,1,0,0,.16);
            flyAlong(escort,-c,13.4+2*sin(c*.02),-81,-1,.04*cos(c*.02),0,-.30);
        },
        dispose(){day.dispose();}};
}
const anchorsCount=q=>Object.keys(q).length;
