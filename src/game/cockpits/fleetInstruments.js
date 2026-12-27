// The glass and bearing positions are interchangeable equipment. Build the
// hull around those datums, including the fastening points behind the hands.
import {Matrix4} from 'three';
import {
    CX,CY,FOCAL,at,box,cut,lift,ccw,PAINT,PAINT_DARK,PAINT_DEEP,BLACK,AMBER,indicator,
} from './flightDeckKit.js';
import {point,place,station,handle,hub} from './flightGlazing.js';

// Inboard cant of the port and starboard displays, in degrees. The
// flat workbench and fixed forward radar stay square to the ship. On the
// asymmetric BL-3 the tactical display turns further towards the pilot.
const cant={
    scrapper:[7,4],speedster:[14,14],talon:[11,11],iris:[9,13],demon:[14,14],
    prospector:[4,4],legionary:[12,12],andromeda:[9,9],vanguard:[5,5],
    lancer:[16,16],blade:[6,16],astra:[11,11],
};
export function displayPlane(s,m){
    const pair=cant[s.id];
    if(!pair||m.id==='radar')return;
    const [left,top,right,bottom]=m.glass,x=(left+right)*.5,y=(top+bottom)*.5;
    const sign=m.id==='own'?1:-1;
    const turn=(sign>0?pair[0]:-pair[1])*Math.PI/180;
    // The outboard gasket stays on its original seat. The inboard edge
    // recedes into the case. Each layer of the recess uses this plane.
    const u=(x-CX)/FOCAL,v=(y-CY)/FOCAL;
    const scale=1/(Math.cos(turn)+(Math.abs(x-CX)+(right-left)*.5+21)*Math.abs(Math.sin(turn))/FOCAL);
    const a=scale*Math.cos(turn),b=scale*Math.sin(turn);
    const matrix=new Matrix4().set(
        a,0,(a-1)*u,0,
        0,1,0,0,
        -b,0,1-b*u,0,
        0,0,0,1
    );
    return {
        matrix,
        // A CSS pixel at the centre of the live readout is the same
        // physical point as its WebGL counterpart. The fourth row supplies
        // the eye-space divide, including at unusual phone aspect ratios.
        transform:(sx,sy)=>'matrix3d('+[
            a-u*b,-v*b*sy/sx,0,b/(FOCAL*sx),
            0,1,0,0, 0,0,1,0, 0,0,0,1,
        ].join(',')+')',
    };
}

export function cabinetCorners(s,m){
    const c=s.case;
    if(c==='pressure')return m.id==='radar'?[33,33,32,32]:[29,29,25,25];
    if(c==='pods'||c==='capsule')return [22,22,22,22];
    if(c==='armour'||c==='bridge'||c==='freight')return [6,6,6,6];
    if(c==='keel')return m.id==='target'?[6,33,20,6]:[28,5,6,12];
    if(c==='twin'||c==='line')return m.id==='radar'?[22,22,6,6]:[15,15,12,12];
    return m.corner;
}

const pods=new Set(['needle','pods','pressure','capsule']);
const cast=new Set(['tug','bridge','freight','armour','rig']);
export function splitBank(s){return pods.has(s.case);}

// Outer instrument cases are separate from the recessed, live glass.
// Each sill has a real front bevel and occludes wiring behind it.
export function housing(k,s,m,rect,seat){
    const c=s.corners(m);
    const free=splitBank(s);
    const wide=cast.has(s.case);
    const radar=m.id==='radar';
    const grow=free?-3:0;
    const x0=m.x0-grow,x1=m.x1+grow;
    // The sill is behind the annunciators. Only the outboard cheek of
    // Victoria rises higher, leaving the full LOCK lens and its foot clear.
    const top=radar?584:wide?581:585;
    const rim=(inset,d)=>rect(x0+inset,top+inset,x1-inset,free&&radar?839-inset:859-inset,c.map(v=>Math.max(1,v-inset*.53)),d);
    k.loft('paint',rim(0,1010),rim(0,893),PAINT_DEEP,PAINT_DARK);
    k.loft('edge',rim(0,893),rim(6,877),PAINT);
    k.loft('paint',rim(6,877),seat,PAINT,PAINT_DARK);
    const glass=m.glass;
    if(wide&&!radar){
        const x=(x0+x1)/2;
        place(k,at(x,top+12,868),()=>{
            const w=x1-x0-32;
            k.plate(box(w,13,3),4,{z:-3,bevel:1.75,shadow:1});
            for(const sign of [-1,1]){
                k.bolt(sign*(w/2-9),0,1,3);
                k.cap('metal',lift(boxAt(sign*(w/2-29),0,17,4),1.2),s.accent);
            }
        });
    }else if(free){
        // Shock isolation behind the floating cassettes.
        const x=(glass[0]+glass[2])/2;
        for(const sign of [-1,1]){
            const a=at(x+sign*44,835,936),b=at(x+sign*96,901,894);
            k.beam(a,b,24,17,{seal:false});
        }
    }
}

function boxAt(x,y,w,h){return cut(x-w*.5,y-h*.5,x+w*.5,y+h*.5,1);}

export function linkCases(k,s){
    if(splitBank(s)){
        for(const x of [768,1102]){
            k.beam(at(x,599,953),at(x,866,953),10,20,{color:PAINT_DEEP,seal:false});
            for(const y of [639,775]){
                place(k,at(x,y,873),()=>{
                    k.plate(box(28,16,5),6,{z:-4,bevel:2,shadow:0});
                    k.bolt(-8,0,2,2.4);k.bolt(8,0,2,2.4);
                });
            }
        }
        return;
    }
    const w=cast.has(s.case)?21:16;
    for(const x of [768,1102]){
        const a=at(x,611,868),b=at(x,852,868);
        k.beam(a,b,w,18,{seal:false,bevel:.22});
        if(s.case==='rig'||s.case==='salvage'||s.case==='twin'){
            k.tube([at(x,619,867),at(x+2,685,864),at(x-2,775,863),at(x,841,868)],4.7,s.accent,{steps:10,sides:7,bands:5});
        }else{
            station(k,a,b,.5,()=>{
                k.plate(box(164,w-5,3),3.5,{kind:'metal',color:s.cap,bevel:1,shadow:1});
                for(let i=0;i<9;i++){
                    k.cap('metal',lift(boxAt(i*17-68,0,8,w-10),4),i===0?s.accent:BLACK);
                }
            });
        }
        for(const f of [.05,.91])k.sleeve(a,b,f-.032,f+.032,w+6,{bolts:1});
    }
}

// Shallow and deep returns use a real folded sheet so there is no
// unlit gap between the cassettes, instrument sill and side bulkhead.
function sheet(k,side,coords,d,color=PAINT_DARK,height=15){
    const poly=coords.map(([x,y])=>{const p=point([x,y,d],side);return [p.x,p.y];});
    k.plate(ccw(poly),height,{z:-d-height,color,bevel:4,shadow:0});
}

function servicePlate(k,p,s,kind,side=1,angle=0){
    k.move(p.x,p.y,p.z,()=>{
        const w=kind==='vents'?131:115;
        k.plate(box(w,49,7),11,{z:-10,bevel:3,shadow:0});
        for(const sign of [-1,1])k.bolt(sign*(w/2-6),0,1,3.2);
        if(kind==='vents'){
            k.vent([[-51,-16],[51,-16],[51,16],[-51,16]],1,5);
            return;
        }
        k.tray(box(92,39,4),4,{z:1,floor:0x151b26,kind:'metal'});
        if(kind==='pair'){
            for(const q of [-1,1])k.gauge(q*22,0,1.8,16,q<0?'pressure':'volts',q<0?.48:.73);
        }else if(kind==='rack'){
            for(const [i,x] of [-32,-11,11,32].entries()){
                k.toggle(x,4,2,i!==2,.92);
                indicator(k,'firing',x,-10,8,2.8,s.lamp,2);
            }
        }else if(kind==='bus'){
            for(const [i,x] of [-32,-11,11,32].entries()){
                k.breaker(x,6,2,i===1,1.2);
                k.breaker(x,-9,2,false,1);
            }
        }else if(kind==='safe'){
            for(const x of [-30,-10,10])k.guard(x,0,2,.86);
            indicator(k,'armed',32,0,10,19,AMBER,2);
        }else{
            k.print(k.sheet.label(s.plate,0xf5ebd2,0x1e252e),side*8,6,2.3,1.65);
            k.knob(-side*33,0,2,6.6);
            for(const sign of [-1,1])k.lamp(side*9+sign*13,-9,2,14,3,sign<0?s.lamp:AMBER);
        }
    },angle);
}

// Distinct structural returns around the four standard controls. The outer
// skin and shelves rise behind the moving grips, never over the live glass.
function workbench(k,s,side){
    const heavy=s.case==='armour',bridge=s.case==='bridge';
    const y=bridge?530:heavy?510:s.case==='freight'?556:566;
    const x=heavy?170:bridge?24:121;
    const slope=bridge?0:heavy?50:34;
    sheet(k,side,[[-82,y+slope],[x,y],[346,y],[469,590],[486,783],[-82,826]],958,PAINT_DARK,36);
    const a=point([-69,y+slope,933],side),b=point([x,y,933],side),c=point([405,y,933],side);
    k.beam(a,b,23,32,{seal:false});k.beam(b,c,23,32,{seal:false});
    for(const t of [.18,.76])k.sleeve(b,c,t-.045,t+.045,23,{bolts:1});
    // Top return to the window base and a removable, recessed service bay.
    const z=point([507,555,1025],side);
    k.beam(c,z,22,20,{seal:false});
    hub(k,c.clone().multiplyScalar(.983),15,s.cap);
    sheet(k,side,[[61,y+16],[353,y+16],[387,y+49],[387,704],[52,776]],927,PAINT,13);
    const cover=point([115,y+61,914],side);
    if(!(heavy||bridge)){
        place(k,cover,()=>{
            k.plate(box(151,65,10),8,{z:-5,bevel:4,shadow:1});
            k.vent([[-62,-23],[62,-23],[62,21],[-62,21]],3,7);
            for(const q of [-1,1])k.bolt(q*69,-11,3,3);
        });
    }
    const left=side<0;
    const kind=bridge?(left?'bus':'pair'):heavy?(left?'safe':'rack'):s.case==='rig'?'pair':left?'vents':'plate';
    servicePlate(k,point([299,y+55,915],side),s,kind,side);
    if(bridge||heavy){
        servicePlate(k,point([127,y+55,910],side),s,left?'plate':'vents',side);
        servicePlate(k,point([303,y+119,899],side),s,left?'vents':'safe',side);
    }
    if(bridge){
        // Raised end service towers of the AT-5, flanking its three panes.
        sheet(k,side,[[-57,430],[94,430],[138,466],[138,531],[-57,568]],890);
        servicePlate(k,point([56,478,878],side),s,left?'pair':'bus',side);
    }else if(s.case==='rig'){
        handle(k,b,c,.47,125,s.accent,true);
    }else if(heavy){
        const strut=point([430,531,914],side);
        k.beam(strut,point([321,607,905],side),26,23,{seal:false});
        hub(k,strut,21,s.cap);
    }
    for(const x of [101,214,357])place(k,point([x,682,920],side),()=>k.bolt(0,0,0,4));
}

function saddle(k,s,side){
    const high=s.case==='keel'&&side>0;
    const y=high?493:s.case==='twin'?557:s.case==='salvage'?574:598;
    const start=s.case==='twin'?215:high?157:86;
    sheet(k,side,[[start-88,716],[start,y+63],[303,y],[404,y],[435,685],[330,760],[start-89,779]],923);
    const a=point([start,y+62,913],side),b=point([306,y,912],side),c=point([399,y,906],side);
    k.beam(a,b,24,24,{seal:false});
    k.beam(b,c,23,25,{seal:false});
    const stripe=(u,v)=>station(k,u,v,.5,()=>{
        k.cap('metal',lift(box(u.distanceTo(v)-4,8,1),1.5),s.accent);
    });
    stripe(a,b);stripe(b,c);
    hub(k,b.clone().multiplyScalar(.985),16,s.cap);
    const end=point([498,545,1036],side);
    k.beam(c,end,19,17,{seal:false});
    hub(k,c.clone().multiplyScalar(.989),14,s.cap);
    // A tapering return under the painted lip seals the gap to the sill.
    sheet(k,side,[[313,y+10],[397,y],[502,546],[528,588],[389,653],[319,667]],981);
    if(!high){
        const f=point([start-9,y+74,895],side);
        hub(k,f,16,s.cap);
        k.beam(f,a,15,12,{seal:false});
    }
    const kind=side<0?'rack':s.case==='line'||high?'safe':'plate';
    servicePlate(k,point([318,y+44,906],side),s,kind,side,side*.1);
    if(high){
        servicePlate(k,point([287,603,903],side),s,'vents',side,.11);
        k.sleeve(c,end,.37,.61,24);
    }
    if(s.case==='salvage')loomPlate(k,side,s);
    if(s.case==='strike'||s.case==='line'||s.case==='scout'){
        const reach=point([-97,690,822],side);
        k.beam(a,reach,15,15,{seal:false});
        k.sleeve(a,reach,.18,.33,19,{bolts:1});
    }
}

function loomPlate(k,side,s){
    const p0=point([97,622,915],side),p1=point([354,592,906],side);
    k.tube([p0,point([122,661,882],side),point([218,661,889],side),p1],7,s.accent,{sides:7,steps:16,bands:5});
    for(const p of [p0,p1])hub(k,p,16,s.cap);
}

function outrigger(k,s,side){
    const p=point([379,626,916],side),end=point([47,752,876],side);
    if(s.case==='pressure'||s.case==='capsule'){
        const arc=[point([-83,667,806],side),point([105,621,858],side),point([261,593,898],side),p];
        k.tube(arc,16,s.cap,{sides:10,steps:24,bands:4});
        sheet(k,side,[[-75,685],[105,626],[255,599],[409,634],[409,775],[-75,806]],943);
        servicePlate(k,point([305,639,926],side),s,side<0?'pair':'plate',side,side*-.14);
        hub(k,point([236,596,885],side),24,s.accent);
    }else{
        k.beam(p,end,14,13,{seal:false});
        const corner=point([-69,728,802],side);
        k.beam(corner,end,17,14,{seal:false});
        hub(k,end.clone().multiplyScalar(.984),15,s.cap);
        k.beam(point([312,650,883],side),point([351,749,881],side),17,20,{seal:false});
        for(const t of [.12,.66])k.sleeve(p,end,t-.035,t+.035,16,{bolts:1});
        hub(k,p.clone().multiplyScalar(.986),17,s.cap);
    }
}

export function dressStation(k,s){
    // Close the pressure shell behind the separate instruments. In
    // particular, sky must never be visible through the footwell.
    const floor=at(925.5,796,1190);
    place(k,floor,()=>k.plate(box(2700,197,7),8,{color:PAINT_DEEP,shadow:0}));
    for(const side of [-1,1]){
        sheet(k,side,[[270,730],[378,617],[496,598],[947,603],[947,890],[208,882]],1170,PAINT_DEEP);
        if(cast.has(s.case))workbench(k,s,side);
        else if(splitBank(s))outrigger(k,s,side);
        else saddle(k,s,side);
        // The cabin sill just behind the annunciators. Bare tubular
        // tie on the pursuit ships, deep extrusion on a freight bridge.
        const thin=splitBank(s),wide=cast.has(s.case);
        const start=point([thin?564:492,wide?555:545,1058],side);
        const end=at(925.5,541,1058);
        k.beam(start,end,thin?11:wide?27:18,19,{bevel:.3});
        for(const [x,y] of [[thin?561:496,wide?555:545],[759,543]]){
            const a=point([x,y,1048],side),b=point([x-55,586,899],side);
            k.beam(a,b,16,14,{seal:false});
            const base=point([x-55,589,869],side);
            place(k,base,()=>{
                k.plate(box(39,13,3),5,{bevel:2,shadow:0});
                for(const q of [-1,1])k.bolt(q*12,0,5,2.7);
            });
        }
        for(const t of [.23,.7])k.sleeve(start,end,t-.022,t+.022,thin?14:22,{bolts:1});
        if(s.case==='pressure'){
            const q=[point([402,623,928],side),point([455,581,948],side),
                point([563,574,971],side),point([684,582,974],side),point([765,609,941],side)];
            k.tube(q,15,s.cap,{sides:10,steps:24,bands:3});
        }
        // Contrasting protective runners on the outer edges of the bank.
        const x=side<0?385:1470;
        const a=at(x,638,867),b=at(x,789,867);
        k.beam(a,b,11,9,{seal:false});
        station(k,a,b,.5,()=>k.cap('metal',lift(box(119,6,1),1.1),s.accent));
        for(const f of [.08,.92])k.sleeve(a,b,f-.05,f+.05,15,{bolts:1});
    }
    if(s.case==='pressure'){
        // Rounded pressure collar of the orbital radar binnacle.
        const loop=[];
        for(let i=0;i<=32;i++){
            const t=i*Math.PI/16;
            loop.push(at(935+162*Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**.45,
                716+132*Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**.45,859));
        }
        k.tube(loop,7.5,s.cap,{steps:60,sides:8,bands:8});
    }
}

// Use the same control plane for every socket, even on a minimal
// outrigger. The moving controls always pivot about the actual bearings.
export function controlWing(k,s,side,P,place){
    const slim=s.case==='pods'||s.case==='needle';
    if(slim){
        k.plate(P([[365,658],[308,866],[123,885],[109,773],[203,702]]),18,{z:-18,bevel:7,shadow:0});
        k.plate(P([[339,738],[304,855],[152,868],[122,787]]),7,{bevel:5});
        k.plate(P([[359,671],[342,729],[189,752],[196,708]]),9,{bevel:4});
        for(const [x,y] of [[329,750],[306,838],[204,746]])place(x,y,()=>k.bolt(0,0,0,4),7);
        return;
    }
    const lift=s.case==='pressure'?26:cast.has(s.case)?11:0;
    k.plate(P([[372,654],[316,895],[-68,898],[-68,737-lift]]),21,{z:-21,bevel:6,shadow:0});
    k.plate(P([[361,671],[345,727],[120,773],[-60,806],[-60,750-lift]]),9,{bevel:4});
    k.plate(P([[338,742],[309,850],[309,880],[120,880],[104,790]]),5,{bevel:3.5});
    k.plate(P([[92,794],[106,880],[-60,880],[-60,824]]),5,{bevel:3.5,color:PAINT_DARK});
    for(const [x,y] of [[329,750],[306,838],[116,800],[80,804],[6,818]])place(x,y,()=>k.bolt(0,0,0,4),5);
    for(const [x,y] of [[350,682],[336,720],[204,746],[196,708]])place(x,y,()=>k.bolt(0,0,0,3.8),9);
}

export function endPanel(k,s,side,place){
    if(s.case==='needle'||s.case==='pods')return;
    if(side<0){
        place(89,750,()=>{
            k.tray(box(132,42,6),4,{floor:0x151925,kind:'metal'});
            for(let i=0;i<4;i++)k.breaker(-42+i*19,3,1,i===1,1.3);
            k.lamp(39,1,1,13,19,s.lamp);
        },9);
    }else if(cast.has(s.case)){
        place(116,748,()=>k.gauge(0,0,0,22,'pressure',.46),9);
        place(62,760,()=>k.gauge(0,0,0,22,'volts',.68),9);
    }else{
        place(90,751,()=>{
            k.vent([[-59,-16],[59,-16],[59,16],[-59,16]],0,5);
        },9);
    }
    place(36,837,()=>{
        k.plate(box(93,39,5),3,{kind:'metal',color:s.cap,bevel:1.5});
        for(const sign of [-1,1])k.bolt(sign*38,0,3,3);
        k.print(k.sheet.label(s.plate),0,1,3.6,1.64);
    },5);
}
