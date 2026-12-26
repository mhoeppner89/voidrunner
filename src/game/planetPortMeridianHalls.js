// Meridian Prime indoors: the pilots' lounge above the customs hall and the
// tiered exchange with its running price band.
import {Stage,still} from './planetPortStage.js';

import {P,stool,seal,bottle,tumbler,span} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,cloth,disc,rail,ring,box,sideTable,paint,donut,strut} from './planetPortKit.js';
import {C,cityscape,cityTraffic,banner} from './planetPortMeridian.js';

const {sin,cos,PI}=Math;
export function* bar(params){
    const s=new Stage(params,4301,{orb:[.30,.10,-.95],dusk:[-.12,-1]}),{b,t,deck,pane,glow,r}=s;
    const dark=M(0x1a263d,.5,.3),walnut={...P.walnut},velvet=paint(0x27466f,K.cloth,.14),coral=paint(0xa8553a,K.cloth,.14),BACK=-5.4;
    // A shallow bow of floor-to-ceiling glass, broken only by slim fins.
    b.box(0,-.33,0,15,.6,15,dark,.02);deck.quad([-7.4,0,8.4],[7.4,0,8.4],[7.4,0,BACK-.4],[-7.4,0,BACK-.4],paint(0x3c4c68,K.deck,.96,0,0,.55));
    const edge=x=>BACK-.55*cos(x*.21);
    for(let i=0;i<=8;i++){const x=-7.2+i*1.8;b.box(x,2.1,edge(x),.10,4.2,.30,C.stone,.02);b.box(x,.16,edge(x)+.12,.16,.32,.3,P.brass,.02);if(i<8){const u=x+1.8;pane.quad([x,.3,edge(x)-.05],[u,.3,edge(u)-.05],[u,4,edge(u)-.05],[x,4,edge(x)-.05],C.glass);strut(b,[x,.24,edge(x)],[u,.24,edge(u)],.2,dark,.16);strut(b,[x,3.42,edge(x)],[u,3.42,edge(u)],.05,C.steel,.05);}}
    for(const k of [-1,1])b.box(k*7.3,2,0,.3,4.4,14,dark,.02);
    // Stepped ceiling rings with the light tucked behind each step.
    b.box(0,4.5,1,15,.25,16,dark,.02);
    for(const [i,q] of [5.6,4.2,2.8].entries()){b.lathe(-.4,3.72+i*.2,.2,[[q,0],[q+.7,0],[q+.7,.26],[q,.26],[q,0]],40,i%2?C.navy:C.stone);b.lathe(-.4,3.92+i*.2,.2,[[q-.02,0],[q-.02,.05]],40,C.amber);glow.add(-.4,3.8+i*.2,.2,q*.7,0xff9a40,.05);}
    yield;
    // The counter follows the glass. Bottles stand low so the bay stays open.
    const cx=-1.15,cz=-2.9,W=5.8;
    b.at(cx,0,cz,()=>{
        b.box(0,.52,0,W,1.04,.62,C.navy,.05);b.box(0,1.09,.04,W+.3,.08,.86,walnut,.03);b.box(0,1.05,.47,W+.3,.05,.03,P.brass,.01);b.box(0,.10,.33,W,.2,.04,P.brass,0);b.box(0,.30,.33,W-.2,.05,.03,C.amber,0);
        for(let i=0;i<9;i++)b.box(-W/2+.4+i*(W-.8)/8,.62,.33,.07,.72,.05,i%2?C.blue:P.brass,.01);
        b.rod([-W/2,.22,.52],[W/2,.22,.52],.028,P.brass,8);for(let i=0;i<5;i++)b.rod([-W/2+.3+i*1.5,.22,.52],[-W/2+.3+i*1.5,.3,.32],.02,P.brass,5);
        // Back shelf, one tier.
        b.box(0,.45,-1.5,W-.4,.9,.42,C.navy,.04);b.box(0,.93,-1.5,W-.3,.06,.5,walnut,.02);b.box(0,.985,-1.6,W-.6,.02,.05,C.amber,0);
        b.ghost(()=>{for(let i=0;i<19;i++)bottle(b,-W/2+.45+i*.32,.96,-1.5,.28+.07*((i*5)%4),i,1.0);});
        for(const u of [-2.6,2.7])b.at(u,1.13,-.12,()=>{b.lathe(0,0,0,[[.12,0],[.10,.05],[.05,.1],[.05,.34]],12,P.brass);for(const k of [-1,0,1]){b.rod([k*.05,.32,0],[k*.14,.40,.10],.018,P.brass,6);b.rod([k*.14,.40,.10],[k*.14,.52,.10],.014,[C.navy,C.blue,coral][k+1],6);}});
        b.ghost(()=>{for(let i=0;i<4;i++)tumbler(b,-1.7+i*.09,1.13,-.2,.9,0);});
    });
    for(const u of [-2.4,-1.4,-.35,.75])stool(b,cx+u,cz+1.05,.76,velvet);
    for(const u of [-2.4,-1.2,0,1.2,2.4]){const x=cx+u;b.ghost(()=>{b.rod([x,2.45,cz],[x,4.2,cz],.012,P.black,5);b.lathe(x,2.18,cz,[[.12,0],[.13,.03],[.05,.3],[0,.32]],12,P.brass);b.lathe(x,2.17,cz,[[.11,0],[0,.02]],12,C.white);});glow.add(x,2.14,cz,.6,0xffb060,.42);s.lamp([x,2.0,cz+.05],1.0,3.2,.25);}
    yield;
    // Conversation pit on the right: a curved bench round a brass-topped table.
    const BX=3.15,BZ=-.35;
    disc(t,BX,.008,BZ,2.05,paint(0x24395c,K.cloth,.06),36);disc(t,BX,.011,BZ,1.9,paint(0xb0823e,K.cloth,.06),36,1.8);
    b.lathe(BX,0,BZ,[[1.35,.10],[1.35,.38],[1.42,.47],[1.88,.47],[1.93,.92],[2.12,.94],[2.14,.12],[1.35,.10]],36,velvet,PI*1.12,PI*.42);
    b.lathe(BX,.02,BZ,[[1.3,0],[2.16,0],[2.16,.09],[1.3,.09]],36,P.brass,PI*1.12,PI*.42);sideTable(b,BX,BZ,.62,.62,walnut,P.brass);b.lathe(BX,.625,BZ,[[.62,0],[.64,.012],[.6,.02]],26,P.brass);
    b.at(BX+.12,.63,BZ-.1,()=>{b.lathe(0,0,0,[[.09,0],[.1,.03],[.02,.05]],12,P.brass);b.lathe(0,.05,0,[[.055,0],[.075,.09],[.06,.17]],12,C.white);});glow.add(BX+.12,.78,BZ-.1,.55,0xffb060,.4);s.lamp([BX,1.0,BZ],1.5,3.4,.3);
    b.ghost(()=>{tumbler(b,BX-.3,.64,BZ+.2,1,0xc8701c);tumbler(b,BX+.3,.64,BZ+.28,1,0x4f8fb0);});
    // Arrivals wall to port: work board, message desk and the Concord star.
    const WX=-4.95;
    b.at(WX,0,-1.0,()=>{b.box(0,1.9,0,.25,3.6,3.1,C.navy,.04);b.box(.14,1.95,0,.05,1.62,2.5,P.black,.02);b.box(.175,1.95,0,.02,1.46,2.34,paint(0x9fdcff,K.flap,.5,1.4),0);b.box(.17,2.86,0,.06,.14,2.5,C.amber,0);b.box(.2,.95,0,.4,.07,2.6,walnut,.02);b.box(.17,.5,0,.05,.7,2.4,C.steel,.02);for(const k of [-1,1])b.box(.15,1.9,k*1.42,.12,3.5,.08,P.brass,.01);},-.72);
    b.at(2.55,0,-4.75,()=>{b.box(0,1.9,0,.24,3.7,1.15,C.stone,.04);b.at(.15,2.5,0,()=>seal(b,0,0,0,.46,'star'),PI/2);b.box(.13,1.55,0,.04,.35,.8,C.navy,.01);b.box(.16,1.55,0,.02,.05,.6,C.ice,0);},-PI/2);
    s.lamp([2.55,3.3,-3.9],1.5,3,.3);s.cool([-4,2,-.2],1.4,3,.3);s.lamp([-3.8,3.2,.2],1.6,3.4,.3);
    b.at(5.9,0,-4.1,()=>{b.lathe(0,0,0,[[.32,0],[.4,.5],[.36,.52]],16,C.stone);s.soft.at(5.9,.5,-4.1,()=>{for(let i=0;i<11;i++){const a=i*2.4,l=.7+.35*sin(i*5);s.soft.sheet(1,5,(u,v)=>[sin(a)*l*v*.75+(u-.5)*.10*sin(PI*v)*cos(a),l*(1.5*v-.9*v*v),cos(a)*l*v*.75-(u-.5)*.10*sin(PI*v)*sin(a),{...cloth(0x3c6a4e),a:Math.round(3*v)}],P.black,true);}});});
    yield* cityscape(s,{shift:-6,clear:[-13,13],near:true});cityTraffic(s,-6);yield;
    const table=1.13;
    const spots=[{x:cx-1.4,z:cz+1.08,yaw:PI-.42,stance:'perch',job:'sip',table,gaze:{yaw:-.35,meet:-1.9}},{x:BX-.84,z:BZ-1.17,yaw:.62,stance:'sit',job:'talk',table:.64},{x:cx+.75,z:cz+1.08,yaw:PI+.55,stance:'perch',job:'sip',table,gaze:{meet:1.8}},{x:BX+.34,z:BZ-1.40,yaw:-.24,stance:'sit',job:'mug',table:.64},
        {x:cx-.35,z:cz+1.08,yaw:PI-.3,stance:'perch',job:'mug',table},{x:-3.75,z:.25,yaw:-2.3,job:'read'},{x:.9,z:.95,yaw:-.5,stance:'plant',job:'sip'},{x:-2.4,z:.75,yaw:.75,stance:'plant',job:'listen'}];
    s.person('docker',cx+.25,cz-.74,.05,'pour',{stance:'plant',bench:1.136,phase:1,dress:{vest:0x24426e,coat:0xd8d2c2,sleeve:0xd2ccbc,roll:.55},gaze:{meet:.1}});yield;
    const rin=yield* s.company(spots,{'stock-traffic':'talk',crew:'mug'});
    for(const [x,z,q] of [[cx-1.5,cz+1.08,.3],[cx-.3,cz+1.08,.3],[cx+.9,cz+1.08,.3],[cx-2.7,cz+1.08,.3]])s.blob(x,0,z,q,q,.5);s.blob(cx,0,cz+.2,3.6,.7,.55);s.blob(BX,0,BZ,2.4,2.2,.4);
    s.cool([0,6,-12],70,24,4);s.cool([-3,4,-7],16,12,2);s.lamp([-.4,3.4,2.5],3.4,8,.8);
    s.lanes({from:[-263,24,-150],to:[263,34,-120],speed:7,start:215,bank:.14},{from:[167,5,-84],to:[-167,9,-84],speed:10,start:163,bank:-.2});
    s.mark('missions',[WX+.2,3.1,-.9]);s.mark('guilds',[2.55,3.2,-4.5]);s.mark('message',[cx-2.25,1.75,cz]);
    return yield* s.open({rin,eye:[.75,1.9,6.9],aim:[-.62,1.5,-2],fov:65,level:-190,wet:.95,volume:[[-7.4,0,-6.6],[7.4,4.6,8]],cell:.3,ambient:[.02,.10],bounce:.45,gain:1.2,haze:.0016,fogFar:4,
        city:{lit:.5,glow:1.0,up:[.20,.27,.52],edge:[1.0,.40,.24],from:[-.1,.08,-1],mix:.2},glass:[.05,.08,.16],dirt:.05,sunAt:[0,1,0],sunHalf:10,sunDepth:60});
}
export function* market(params){
    const s=new Stage(params,4401,{orb:[.24,.16,-.95],dusk:[-.05,-1]}),{b,t,deck,pane,glow,r}=s,dark=M(0x18233a,.5,.3);
    deck.quad([-13,0,10],[13,0,10],[13,0,-17.1],[-13,0,-17.1],paint(0x465670,K.deck,.96,0,0,.75));
    // Three gallery rings, open to the bay at the far side.
    const CX=0,CZ=-3.4,gap=.62;
    for(const [i,[q,y]] of [[9.6,3.75],[9.0,7.2],[8.4,10.6]].entries()){
        for(const a0 of [.98,PI+gap]){const arc=PI-gap-.98;
        b.lathe(CX,y,CZ,[[q,0],[q+3.4,0],[q+3.4,.34],[q,.34],[q,0]],48,C.stone,arc,a0);b.lathe(CX,y-.05,CZ,[[q+.25,0],[q+.55,0]],48,C.amber,arc,a0);b.lathe(CX,y+.05,CZ,[[q-.02,0],[q-.02,.22]],48,i===0?G(0xffa33c,2,4):C.ice,arc,a0);
        rail(b,ring(CX,CZ,q+.12,a0,a0+arc,s.lite?8:11,0).map(([x,_,z])=>[x,z,y+.34]),1,C.steel,P.brass,2.4);
        for(let k=0;k<4;k++){const a=a0+arc*(k+.5)/4,x=CX+sin(a)*(q+3.2),z=CZ+cos(a)*(q+3.2);if(z>7)continue;
            b.at(x,y+.34,z,()=>{b.box(0,1.5,0,3.9,3,.3,C.navy,.02);b.box(0,1.3,-.2,3.1,2.4,.1,(k+i)%3?C.window:paint(0x7fc4ec,K.glow,.4,.7),0);for(const w of [-1,0,1])b.box(w*1.05,1.3,-.27,.07,2.5,.08,dark,0);b.box(0,2.72,-.3,3.3,.34,.12,[C.blue,M(0xb8683a,.4),C.steel][(k+i)%3],.02);if((k+i)%2)b.box(.4,.7,-.32,1.6,1,.4,[C.pale,C.blue,P.brass][k%3],.05);},a);}
    }}
    for(let k=0;k<9;k++){const a=PI+gap+(TAU-2*gap)*k/8,x=CX+sin(a)*10.4,z=CZ+cos(a)*10.4;if(z>6.5)continue;b.lathe(x,0,z,[[.42,0],[.42,.3],[.26,.44],[.24,13.6]],12,C.stone);b.lathe(x,.3,z,[[.44,0],[.44,.1]],12,C.ice);}
    yield;
    // The Iris's swept wing reaches z=-15.84, beyond the original
    // gallery line. Recess the window and return it into both galleries.
    const bay=-16.6;
    for(let i=0;i<=6;i++){
        const x=-7.2+i*2.4;
        b.box(x,6.6,bay,.16,13.6,.5,C.stone,.03);
        if(i<6)pane.quad([x,.2,bay-.1],[x+2.4,.2,bay-.1],[x+2.4,13,bay-.1],[x,13,bay-.1],C.glass);
    }
    for(const k of [-1,1])b.box(k*7.2,6.6,bay+1.68,.22,13.6,3.36,C.navy,.025);
    for(const y of [.14,4.4,8.8])b.box(0,y,bay,14.6,.16,.4,y<1?dark:C.steel,.02);
    // Iris stands on a turntable of light. Its cradle is built to the keel.
    const DX=.6,DZ=-9.0,KEEL=.92;b.lathe(DX,0,DZ,[[5.1,0],[5.1,.2],[4.8,.3],[0,.3]],48,dark);b.lathe(DX,.2,DZ,[[5.12,0],[5.16,.05],[4.86,.12]],48,C.ice);b.lathe(DX,.305,DZ,[[4.2,0],[4.1,.01],[0,.012]],48,M(0x2c3d59,.8,.2));b.lathe(DX,.315,DZ,[[3.5,0],[3.38,.006]],48,C.blue);
    b.at(DX,0,DZ,()=>{b.box(0,.45,0,.9,.3,2.1,C.steel,.04);b.box(0,(KEEL+.55)/2,0,.62,KEEL-.58,1.5,P.black,.03);},.62);
    s.lamp([DX-2.4,1.2,DZ+4.4],7,7,.5);s.cool([DX,8,DZ+1],36,14,1.2);
    // Commodity desk to port: sample drawers and a curved counter.
    b.at(-6.6,0,-1.6,()=>{
        b.lathe(0,0,0,[[2.2,0],[2.2,.92],[2.35,.96],[2.35,1.06],[1.5,1.06],[1.5,.96],[1.65,.92],[1.65,0]],28,C.navy,PI*1.05,-PI*.36);b.lathe(0,1.06,0,[[1.48,0],[2.37,0],[2.37,.05],[1.48,.05]],28,P.walnut,PI*1.05,-PI*.36);b.lathe(0,.12,0,[[2.22,0],[2.24,.06]],28,C.amber,PI*1.05,-PI*.36);
        for(let i=0;i<7;i++){const a=-PI*.33+i*PI*.165;b.at(sin(a)*2.22,.55,cos(a)*2.22,()=>{b.box(0,0,0,.72,.62,.07,C.stone,.02);b.box(0,0,.05,.56,.44,.03,paint([0xd8a23c,0x5fa86a,0xb0492f,0x7ec6e8,0xe8dcc0,0x8a5fb0,0xc98a4a][i],K.leather,.4,.12),.02);},a);}
        for(const [x,z,n] of [[-2.6,-.6,3],[-2.7,1.2,2],[-1.7,-2.2,2]])for(let k=0;k<n;k++)box(b,x,k*.92,z,1.5,.9,1.2,[C.blue,C.pale,C.navy][(k+n)%3],{ry:PI/2+.1*k,stripe:M(0xe0a040,.3),light:C.ice});
        for(const [k,a] of [-.35,.25,.85].entries())b.at(sin(a)*1.9,1.11,cos(a)*1.9,()=>{b.lathe(0,0,0,[[0,0],[.17,0],[.24,.12],[.22,.12],[.15,.03]],12,P.brass);b.ball(0,.10,0,.2,.08,.2,paint([0xe5b84a,0xa03a2a,0x7fae5a][k],K.leather,.4),8);},a);
        b.ghost(()=>{for(const k of [-1,1])b.rod([k*1.4,1.1,.4],[k*1.4,3.1,.2],.035,P.brass,6);});b.box(0,3.05,.3,3.4,.72,.12,dark,.03);b.box(0,3.05,.37,3.2,.54,.03,paint(0xffb050,K.flap,.5,1.6),0);
    },.62);
    s.lamp([-5.4,2.7,.2],4,5,.4);yield;
    // Outfitter to starboard: an opened drive on a stand and a wall of parts.
    b.at(7.3,0,-1.9,()=>{
        b.box(0,1.7,-1.6,5,3.4,.3,C.navy,.03);for(let i=0;i<4;i++)for(let k=0;k<3;k++)b.at(-1.8+i*1.2,.75+k*.95,-1.35,()=>{b.box(0,0,0,1.05,.82,.24,C.steel,.03);b.box(0,0,.13,.88,.66,.03,dark,0);if((i+k)%3===0)donut(b,0,-.12,.24,.2,.07,P.copper,14,6);else if((i+k)%3===1)b.at(0,0,.25,()=>b.lathe(0,-.3,0,[[0,0],[.12,0],[.12,.4],[.06,.5],[.06,.62],[0,.62]],10,[P.steel,C.blue][k%2]),0,0,PI/2);else{b.box(0,0,.24,.5,.4,.2,[C.pale,M(0xb8683a,.4)][i%2],.03);b.box(.12,.08,.35,.1,.06,.02,C.ice,0);}});
        b.box(0,3.62,-1.4,5.2,.5,.5,dark,.04);b.at(-span('OUTFITTER',.34)/2,3.46,-1.1,()=>lettering(b,'OUTFITTER',0,0,0,.34,C.ice,.035,.3,.1));
        b.at(-1.1,0,1.0,()=>{for(const k of [-1,1])b.box(k*.5,.5,0,.16,1,.9,M(0xd99a30,.4,.8),.03);b.box(0,.08,0,1.6,.16,1.2,dark,.03);b.at(0,1.28,0,()=>{b.lathe(0,-1.0,0,[[0,0],[.3,.02],[.44,.2],[.46,.8],[.58,.95],[.58,1.25],[.42,1.4],[.5,1.85],[.4,1.9],[.32,1.5]],22,P.steel);b.lathe(0,-.2,0,[[.59,0],[.62,.06],[.59,.12]],22,P.copper);b.lathe(0,.62,0,[[.33,0],[0,.02]],20,G(0x6fd0ff,2));for(let i=0;i<8;i++){const a=i*TAU/8;b.rod([sin(a)*.46,-.7,cos(a)*.46],[sin(a)*.6,-.1,cos(a)*.6],.03,P.copper,5);}},0,PI/2);},-.5);
    },-.62);
    s.lamp([6,3.1,0],5,6,.5);s.look.accent(0,[5.9,1.3,.1],2.4,.10,.42,.6);glow.add(5.6,1.32,.2,1.2,0x5fc8ff,.24);
    // Price band and banners hang in the atrium.
    for(const [x,z,ry] of [[-5.6,-9.6,.5],[5.9,-9.8,-.5]])banner(s,x,10.2,z,1.5,4.2,ry);
    for(let i=0;i<16;i++)t.at(0,.006,CZ+4.6,()=>t.prism([[-.16,0],[.16,0],[0,i%2?1.0:2.0]],.004,i%2?M(0xe7e2d2,.4):C.blue,0,.6,0),0,PI/2,i*TAU/16);disc(t,0,.007,CZ+4.6,2.9,M(0xe7e2d2,.4),48,2.78);disc(t,0,.007,CZ+4.6,.5,M(0xe0a040,.4),24);
    b.at(-.1,0,1.2+.0,()=>0);
    yield* cityscape(s,{shift:-2,clear:[-12,16]});cityTraffic(s,-2);yield;
    for(let k=0;k<7;k++){const a=PI+gap+(TAU-2*gap)*(k+.5)/7,x=CX+sin(a)*9.8,z=CZ+cos(a)*9.8;if(z<5){s.lamp([x,3.2,z],4.6,6.4,.5);s.lamp([x,6.7,z],3.6,6,.5);}}
    s.cool([0,12,6],60,20,2);
    s.walk=[onward(visit(-1.6,6.2,-3.3,.9,1.0,-2,-1.3),visit(-3.3,.9,-2.6,-3.2,.95,16,2.6)),visit(2.0,-2.6,2.8,5.4,1.05,1,.6),onward(visit(-10.8,-3.6,-10.2,-6.0,.8,2,1.0,4.09),visit(-10.2,-6.0,-10.9,-4.4,.8,20,1.2,4.09)),visit(10.7,-6.2,10.9,-2.6,.9,5,-1.2,4.09),visit(3.8,-2.4,.9,-2.55,.8,7,2.7),
        ...still([[-9.8,-8.9-.7,.8,4.09],[9.1,-9.7,-.8,4.09],[8.6,-10.4,-1.4,4.09],[-1.7,-2.4,2.8],[9.9,-5.6,-1.4,7.54],[-9.9,-5.6,1.4,7.54]])];
    s.person('stock-traffic',-6.45,-1.3,.62,'offer',{tag:'commodities',stance:'plant',dress:{coat:0x24426e}});yield;
    s.person('drifter',-4.35,1.75,-2.5,'listen',{dress:{coat:0x7a4a34}});yield;
    s.person('docker',4.55,-.75,.62+.7,'wrench',{tag:'equipment',dress:{vest:0x2f6f9a}});yield;
    s.person('crew',4.4,-4.9,-.75,'read',{tag:'shipyard',dress:{coat:0x2b3a55}});
    s.lanes({from:[-263,20,-150],to:[263,34,-120],speed:9,start:182,bank:.1});
    s.mark('commodities',[-5.5,3.8,.1]);s.mark('equipment',[6.3,4.3,-1.6]);s.mark('shipyard',[DX,5.0,DZ]);
    s.blob(-6.0,0,-.7,2.8,2.6,.5);s.blob(6.2,0,-.6,1.3,1.1,.6);s.blob(DX,.33,DZ,3.4,4.2,.6,.62);
    const display=s.mark('dais',[DX,KEEL,DZ]);delete s.anchors.dais;display.rotation.y=PI+.62;
    return yield* s.open({display,eye:[0,3.35,11.6],aim:[0,3.35,-4],fov:74,level:-170,wet:1,volume:[[-13,0,-17.1],[13,14,9]],cell:.6,ambient:[.018,.10],bounce:.45,gain:.95,haze:.0012,fogFar:4,city:{lit:.5,glow:1,up:[.20,.27,.52],edge:[1.0,.40,.24],from:[-.1,.08,-1],mix:.2},glass:[.05,.08,.16],dirt:.04,sunAt:[0,3,-3],sunHalf:17,sunDepth:80});
}
