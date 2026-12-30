// The one thing a pilot remembers about each landing: the industry that stands
// along its final approach, and the craft that serve it. Positions are course
// coordinates: a runs ahead of the pad and s to the right. The camera looks
// ahead and to the left, so landmarks stand on negative s.
//
// Lanes to keep: the hull comes in along s=0 from a=-130 and stops at -13. The
// launch leaves over the pad on its own bearing. The clearance test in
// tests/performance/planet-arrivals.test.mjs flies both past every solid here,
// moving or not.
import * as THREE from 'three';
import {hauler,shuttle,lifter,train,truck,barge,sailer} from './descentCraft.js';

const RED=0xff4a30,TAU=Math.PI*2;
// A braced four-legged tower. waist: how much of the foot is left at the top.
function lattice(b,a,s,foot,height,hex,{bays=4,waist=.35,thick=.42,brace=hex}={}){
    const y=b.ground(a,s),at=(u,v,t)=>{const k=foot*(1-(1-waist)*t);return [a+u*k,s+v*k,y+height*t];};
    const legs=[[-1,-1],[-1,1],[1,1],[1,-1]];
    for(const [u,v] of legs)b.beam(at(u,v,-1.5/height),at(u,v,1),thick,hex);
    for(let i=0;i<bays;i++)for(let k=0;k<4;k++){
        const m=legs[k],n=legs[(k+1)%4],flip=(i+k)%2;
        b.beam(at(...(flip?m:n),i/bays),at(...(flip?n:m),(i+1)/bays),thick*.5,brace);
        b.beam(at(...m,(i+1)/bays),at(...n,(i+1)/bays),thick*.55,brace);
    }
    return y+height;
}
// A wheel or rotor face-on to the approach, turning about its own hub.
function rotor(b,a,s,y,reach,rate,hex,{blades=3,chord=.8,rim=false}={}){
    b.turning(a,s,y,rate,()=>{
        for(let i=0;i<blades;i++){
            const w=i/blades*TAU,tip=[a,s+Math.sin(w)*reach,y+Math.cos(w)*reach];
            if(rim){
                const v=(i+1)/blades*TAU;b.beam([a,s,y],tip,chord*.6,hex);
                b.beam(tip,[a,s+Math.sin(v)*reach,y+Math.cos(v)*reach],chord,hex);
            }else{
                const mid=[a,s+Math.sin(w)*reach*.42,y+Math.cos(w)*reach*.42];
                b.beam([a,s,y],mid,chord,hex);b.beam(mid,tip,chord*.55,hex);
            }
        }
    });
}
// Piers under a level deck along the course.
function trestle(b,s,a0,a1,y,step,width,deck,pier){
    b.box((a0+a1)/2,s,width,a1-a0,.55,deck,{base:y-.55});
    for(const side of [-1,1])b.box((a0+a1)/2,s+side*width*.46,.16,a1-a0,.42,pier,{base:y});
    for(let a=a0+step/2;a<a1;a+=step){
        for(const side of [-1,1])b.beam([a,s+side*width*.95,b.ground(a,s+side*width*.95)-1],[a,s+side*width*.36,y-.5],.42,pier);
        b.beam([a,s-width*.6,y-2],[a,s+width*.6,y-2],.26,pier);
    }
}
const level=(b,s,a0,a1)=>{let y=-Infinity;for(let a=a0;a<=a1;a+=4)y=Math.max(y,b.ground(a,s));return y;};
// Sagging cable between two points, with an optional string of lamps.
function cable(b,p,q,sag,thick,hex,{lamp,steps=8}={}){
    let last=p;
    for(let i=1;i<=steps;i++){
        const t=i/steps,at=[0,1,2].map(k=>p[k]+(q[k]-p[k])*t-(k===2?sag*4*t*(1-t):0));
        b.beam(last,at,thick,hex);if(lamp&&i<steps)b.lamp(at[0],at[1],at[2]-.35,lamp,.15);last=at;
    }
}

const LANDMARKS={
    // The ironworks. Winding towers along the ore line, then the smelter.
    vesper(b){
        for(const [a,s,h] of [[-66,-34,27],[-34,-25,24]]){
            const top=lattice(b,a,s,5.2,h,0x7d5440,{brace:0xa87350,thick:.62});
            b.box(a,s,6.4,6.4,.7,0x4b3831,{base:top});b.box(a,s,4.4,5.4,2.6,0x8c5a3f,{base:top+.7,glow:1.2});
            for(const side of [-1,1])rotor(b,a-4.2,s+side*2.1,top+2.4,2.3,side*1.9,0xd09a62,{blades:8,chord:.3,rim:true});
            b.beam([a-3.2,s,top+2],[a-4.6,s,top+2.4],.4,0x4b3831);
            b.box(a,s,9,8,3.6,0x5d463e,{glow:1.1,taper:.9});
            b.beam([a+3,s-1,top-3],[a+21,s-14,b.ground(a+21,s-14)+3.6],1.15,0x795742);
            b.box(a+21,s-14,6.2,6,4.4,0x6a4a3c,{glow:.8,taper:.8});
            b.lamp(a,s,top+3.8,RED,.30,{blink:1,phase:a*.13});
        }
        const y=level(b,-13.5,-134,-6)+4.6;trestle(b,-13.5,-134,-6,y,8.5,2.3,0x6a5247,0x8e6651);
        train(b,-88,-13.5,y,10.5,{cars:7,body:0x8a4a2c,load:0x4a2c22,cab:0xd6a357});
        for(const [a,s,h,r] of [[4,-62,31,2.7],[14,-69,36,3],[25,-64,28,2.5]]){
            const base=b.box(a,s,8.4,8.4,5.2,0x533a34,{glow:1.3,taper:.92}),top=b.drum(a,s,r,h,0x7b5347,{base,top:.62,sides:12});
            for(const k of [.42,.74])b.drum(a,s,r*(1-.38*k)+.22,.55,0xcf9a5f,{base:base+h*k,sides:12});
            b.lamp(a,s,top+.5,RED,.28,{blink:1,phase:a*.1});
            b.plume(a,s,top+.4,{rise:25,drift:[13,-9],rate:.105,size:[1.7,8.5],colour:0xb78e7c});
        }
        // Slag being poured beside the furnaces.
        b.box(-6,-55,11,7,6,0x5d463e,{glow:1.5,taper:.94});b.beam([-6,-49.5,b.ground(-6,-49.5)+5],[-10,-44,b.ground(-10,-44)+.6],.75,0xffa040,3.2);
        for(let i=0;i<5;i++)b.lamp(-6-i,-49.5+i*1.35,b.ground(-6,-49)+5-i*1.05,0xff8a30,.42,{power:1.5});
        hauler(b,58,-74,b.deck+33,[-11,-1.5,-1.2],{hull:0xb98d64});
        hauler(b,-96,-58,b.deck+30,[9,-2,2.2],{hull:0x9d7a62,crate:[0x5c3428,0x8a4a2c]});
        lifter(b,-18,-39,b.deck+16,[5,-2.2,.3],{load:0x6b4537});
        truck(b,-50,-18.4,level(b,-18.4,-52,-4)+.1,[5.2,0,0]);
    },
    // Wind and tide. Tall rotors stand along the reef above the farm rafts.
    azure(b){
        for(const [a,s,h,r,w] of [[-70,-40,17,7.6,1.25],[-40,-54,19,8.4,-1.05],[-6,-66,18,8.2,1.15],[30,-74,18,8.2,-1],[70,-64,17,7.6,1.2]]){
            const g=b.drum(a,s,3.4,1.6,0x46666a,{sides:10,sink:6}),top=b.drum(a,s,1.15,h,0xe9efe6,{base:g,top:.52,sides:10});
            b.box(a,s,1.7,4.2,1.7,0xd7e3d6,{base:top-.3,taper:.88});b.lamp(a+1.4,s,top+1.8,RED,.26,{blink:1,phase:h*.17});
            rotor(b,a-2.7,s,top+.6,r,w,0xf4f4ea,{chord:.95});b.drum(a,s,1.35,.6,0x3fa79c,{base:g+h*.33,sides:10});
        }
        // Growing lines between moored buoys, laid out in rows.
        for(let i=0;i<5;i++){
            const s=-17-i*4.3,y=Math.max(b.ground(-60,s),b.ground(-26,s))+.3;
            b.beam([-68+i*3,s,y],[-24+i*2,s,y],.34,i%2?0x3f7f5c:0x6aa06a);
            for(let k=0;k<8;k++)b.drum(-68+i*3+k*6.1,s,.55,.7,k%3?0xf0c060:0xe9efe6,{base:y,sides:7});
        }
        const w=b.ground(-50,-34);
        barge(b,-44,-45.5,w,[3.4,0,0]);barge(b,8,-36.8,w,[-3.2,0,0],{hull:0x3d6f74});
        sailer(b,-32,-41.1,w,[3.1,0,0]);
        shuttle(b,-58,-27,b.deck+14,[12,-2.6,1.1],{trim:0x2f9a92});shuttle(b,74,-46,b.deck+24,[-13,-1,-.8],{trim:0xe08a50});
        hauler(b,30,-92,b.deck+38,[-8,3,-.6],{hull:0xdfe8df,crate:[0x6fae86,0xd8cfa8,0x3f8f96]});
    },
    // Two towers joined high above the avenue. Traffic keeps to its lanes.
    'meridian-prime'(b){
        const high=b.deck+35;
        for(const side of [-1,1]){
            const a=-38,s=side*20.5,g=b.ground(a,s),base=b.box(a,s,11.5,12.5,high-g-7,side<0?0x3c5470:0x536d86,{glow:1.2,taper:.9,sink:5});
            b.box(a,s,11.4,12.2,.6,0xb9c4c8,{base});b.box(a,s,8.8,9.6,19,side<0?0x4a6684:0x45596e,{base:base+.6,glow:1.35,taper:.82});
            for(const k of [-1,1])b.box(a+k*6.15,s,1.1,.9,high-g+2,0xb9c4c8,{taper:.9,sink:5});
            b.box(a,s,3.2,3.2,3,0x2b3a4c,{base:base+19.6,glow:1});b.box(a,s,.3,.3,8,0xc9d2d7,{base:base+22.6});
            b.lamp(a,s,base+30.8,RED,.34,{blink:1,phase:side*.25});
            for(let i=0;i<5;i++)b.lamp(a-6.6,s-side*4.7,g+12+i*7,0xffa24a,.17);
        }
        // Glazed bridge on a pair of trusses.
        b.box(-38,0,31,5,3.1,0x5b748c,{base:high-1.5,glow:1.7});b.box(-38,0,31,5.6,.5,0xc5c9c4,{base:high+1.6});b.box(-38,0,31,5.6,.6,0x2f3f52,{base:high-2.1});
        for(let i=0;i<6;i++)for(const k of [-1,1])b.beam([-38+k*2.7,-15+i*5,high+(i%2?1.8:-1.8)],[-38+k*2.7,-10+i*5,high+(i%2?-1.8:1.8)],.4,0xc5c9c4);
        for(let i=0;i<7;i++)b.lamp(-41,-12+i*4,high-2.4,0xffd9a0,.17,{power:1.3});
        // One stream inbound, one outbound, stacked over the next avenue.
        const lane=[0xd8a03c,0xb9c4c8,0x8f3f38,0x4f7f9a];
        for(let i=0;i<6;i++)shuttle(b,-96+i*17,-41+(i%2)*1.1,b.deck+15+(i%3)*.8,[13+i*.07,0,0],{hull:0xcfd3cf,trim:lane[i%4]});
        for(let i=0;i<5;i++)shuttle(b,8+i*19,-50-(i%2)*1.2,b.deck+22+(i%2),[-14-i*.07,0,0],{hull:0x98a7b2,trim:lane[(i+2)%4]});
        hauler(b,64,-78,b.deck+44,[-9,1.5,-.4],{hull:0xaab6bd});
    },
    // The brine works: three cooling shells breathing steam over the pans.
    'serein-colony'(b){
        for(const [a,s,r,h] of [[-70,-40,7.6,19],[-44,-50,9,24],[0,-60,8.2,21]]){
            // Waisted, like any natural-draught tower.
            let y=b.drum(a,s,r*1.04,1.3,0xb9ab97,{sides:16}),k=1;
            for(const [n,part] of [[.80,.34],[.68,.30],[.70,.20],[.76,.16]]){y=b.drum(a,s,r*k,h*part,0xf0e9dc,{base:y,top:n/k,sides:16});k=n;}
            b.drum(a,s,r*.79,.6,0xcf8a7c,{base:y,sides:16});b.drum(a,s,r*.66,.1,0x6f6a62,{base:y+.6,sides:16});
            for(let i=0;i<4;i++)b.lamp(a+Math.sin(i*TAU/4)*r*.78,s+Math.cos(i*TAU/4)*r*.78,y+.9,0xff6a58,.2,{blink:1,phase:i*.25});
            b.plume(a,s,y+.5,{rise:19,drift:[8,6],rate:.085,size:[r*.62,r*1.45],colour:0xffffff});
        }
        const y=level(b,-14.5,-120,-8)+2.4;
        b.beam([-120,-14.5,y],[-8,-14.5,y],1.05,0xe7ddcd);b.beam([-120,-16.2,y],[-8,-16.2,y],.75,0x46a39e);
        for(let a=-117;a<-8;a+=9){b.box(a,-15.3,3.6,.6,y-b.ground(a,-15.3)-.4,0x9a8c80,{sink:2});b.lamp(a,-13.6,y+.4,0xffe6bc,.13);}
        // Raked salt, piled where the trucks load.
        for(const [a,s,r] of [[-58,-24,4.2],[-47,-28,3.4],[-30,-26,4.6],[-22,-34,3.6]])b.drum(a,s,r,r*.72,0xfbf6ea,{top:.08,sides:11});
        truck(b,-50,-19.8,level(b,-19.8,-52,-8)+.1,[4.6,0,0],{body:0xd98a76,load:0xfbf6ea});truck(b,-78,-20,level(b,-20,-80,-36)+.1,[4.6,0,0],{body:0x46a39e,load:0xfbf6ea});
        shuttle(b,-80,-27,b.deck+16,[13,-1.6,.9],{trim:0xcf6f62});shuttle(b,68,-40,b.deck+27,[-12,-1.5,-1],{trim:0x46a39e});
        lifter(b,-4,-34,b.deck+17,[4,-3,.4],{hull:0xe7ddcd,load:0xcf8a7c});
    },
    // The sea gate: two bell towers, the viaduct between them and the basilica.
    'crownlight-city'(b){
        const stone=0xe0d3b5,roof=0x3f6b8e,gold=0xe0b04c,y=b.deck+4.6;
        for(const side of [-1,1]){
            const a=-38,s=side*17;
            const foot=b.box(a,s,8.6,8.6,y-b.ground(a,s)+1,0xcdbb95,{sink:5,taper:.94}),mid=b.box(a,s,6.6,6.6,19,stone,{base:foot,glow:.75,taper:.93});
            b.box(a,s,7.4,7.4,.7,0xf0e6cf,{base:mid});
            // An open belfry under the dome.
            for(const u of [-1,1])for(const v of [-1,1])b.box(a+u*2.3,s+v*2.3,1.1,1.1,5,stone,{base:mid+.7});
            b.lamp(a,s,mid+2.8,0xffd597,.75,{power:1.5});b.box(a,s,6.6,6.6,.7,0xf0e6cf,{base:mid+5.7});
            const cap=b.dome(a,s,3.05,side<0?gold:roof,{base:mid+6.4,squash:1.15,sides:12});b.box(a,s,.28,.28,2.8,gold,{base:cap-.2});b.lamp(a,s,cap+2.8,0xffd597,.26,{blink:1,phase:side*.2});
        }
        // Round arches carry the water road from the hills to the harbour.
        for(let i=0;i<12;i++){
            const s=-22-i*9.2,h=s-4.6,g=Math.min(b.ground(-38,s),b.ground(-38,h));
            if(g>y-2.5)break;
            b.box(-38,s-4.6,9.2,3.4,1.2,stone,{base:y-1.2});b.box(-38,s-9.2,2.3,3.2,y-1.2-b.ground(-38,s-9.2),0xcdbb95,{sink:4});
            for(let k=0;k<5;k++){const t=(k+.5)/5*2-1,rise=3.2*Math.sqrt(1-t*t);if(3.2-rise>.12)b.box(-38,s-4.6+t*3.5,1.45,3,3.2-rise,stone,{base:y-4.4+rise});}
            if(i%2)b.lamp(-39.9,s-4.6,y+.35,0xffd597,.16);
        }
        b.box(-38,0,26,3.4,1.2,stone,{base:y-1.2});for(let i=0;i<5;i++)b.lamp(-39.9,-10+i*5,y+.3,0xffcb76,.15);
        // The basilica stands across the harbour from the pad.
        const g=Math.max(b.ground(12,-66),b.ground(12,-54))+.4;b.box(12,-62,25,21,3.2,0xcdbb95,{base:g-3});
        const body=b.box(12,-62,18,15,8,stone,{base:g+.2,glow:.8}),ring=b.drum(12,-62,7.6,3.4,0xefe7d2,{base:body,glow:1.1,sides:16}),cap=b.dome(12,-62,7.8,gold,{base:ring+.2,squash:.92,sides:18,rings:5});
        b.drum(12,-62,1.4,2.2,stone,{base:cap-.3,sides:8});b.dome(12,-62,1.4,gold,{base:cap+1.9,squash:1.3});
        for(const u of [-1,1])for(const v of [-1,1]){const m=b.drum(12+u*10,-62+v*11.4,1.45,20,0xefe7d2,{base:g,top:.72,sides:9,glow:.6}),c=b.dome(12+u*10,-62+v*11.4,1.35,roof,{base:m,squash:1.5});b.lamp(12+u*10,-62+v*11.4,c+.2,0xffd597,.2);}
        const sea=b.ground(-20,-30);
        for(const [a,s,v,w] of [[-26,-25,3,-.2],[-12,-33,-2.1,.1],[-60,-28,1.9,.2],[-20,-41,2.2,-.2],[-66,-37,2.2,.2]])if(b.ground(a,s)<sea+.6)sailer(b,a,s,sea,[v,w,0]);
        shuttle(b,-92,-34,b.deck+24,[12,-1,.6],{trim:0x3f6b8e});shuttle(b,64,-36,b.deck+25,[-12,-1.8,-.5],{trim:0xe0b04c});hauler(b,40,-96,b.deck+36,[-8,2,-.5],{hull:0xe6dcc6,crate:[0x3f6b8e,0xb5653a]});
    },
    // Gas and deep ice. Flare stacks burn over the drill line all winter.
    'boreal-boreal'(b){
        for(const [a,s,h] of [[-62,-30,24],[-30,-27,28],[10,-57,19]]){
            const top=lattice(b,a,s,3.1,h,0xc8702f,{waist:.24,thick:.44,brace:0x8a4a2c,bays:5});
            b.drum(a,s,.62,h+3.4,0x59646c,{sides:8});b.drum(a,s,1.0,1,0x2c353b,{base:top+2.8,sides:8,top:1.25});
            b.plume(a,s,top+4,{rise:7.5,drift:[4.5,-2],rate:.62,size:[.75,2.1],colour:0xff6a1e,fire:true});
            b.lamp(a,s,top+5,0xff8a3c,.62,{power:1.4});
            b.plume(a,s,top+10,{rise:15,drift:[14,-6],rate:.12,size:[1.2,5],colour:0x9aa3ab});
            b.box(a,s,8,6,2.7,0x48525a,{glow:1.5,taper:.92});b.box(a,s,8.3,6.3,.4,0xdfeaf0,{base:b.ground(a,s)+2.7});
        }
        // The great rig on three legs, its bore still turning.
        const a=-16,s=-46,g=b.ground(a,s),deck=g+13;
        for(let i=0;i<3;i++){const w=i/3*TAU+.4,u=Math.sin(w),v=Math.cos(w);b.beam([a+u*11,s+v*11,b.ground(a+u*11,s+v*11)-1.5],[a+u*5,s+v*5,deck],1.35,0xc8702f);b.box(a+u*11,s+v*11,4,4,1.2,0x3a444c);}
        b.drum(a,s,8.2,2.1,0x48525a,{base:deck,glow:1.6,sides:12});b.drum(a,s,8.5,.4,0xdfeaf0,{base:deck+2.1,sides:12});b.box(a+3,s+3.6,4.6,4.6,3.2,0x8a4a2c,{base:deck+2.5,glow:1.7});b.drum(a,s,1.0,deck-g,0x8f9da6,{base:g,sides:8});
        for(const k of [-1,1])b.beam([a+k*2.6,s,deck+2],[a,s,deck+13],.6,0xc8702f);b.beam([a,s-2.6,deck+2],[a,s,deck+13],.6,0xc8702f);b.lamp(a,s,deck+13.5,RED,.32,{blink:1});
        for(let i=0;i<8;i++)b.lamp(a+Math.sin(i*TAU/8)*8.6,s+Math.cos(i*TAU/8)*8.6,deck+1,0xffb45a,.26);
        // Heated line on stilts, always steaming at its joints.
        const y=level(b,-13.5,-120,-8)+2;b.beam([-120,-13.5,y],[-8,-13.5,y],1.25,0xa9b6bd);
        for(let x=-116;x<-8;x+=8){b.beam([x,-14.6,b.ground(x,-14.6)-1],[x,-13.5,y],.36,0x8a4a2c);b.beam([x,-12.4,b.ground(x,-12.4)-1],[x,-13.5,y],.36,0x8a4a2c);b.box(x,-13.5,1.6,.7,1.6,0xc8702f,{base:y-.8});}
        for(const x of [-84,-52,-28])b.plume(x,-13.5,y+.7,{rise:5,drift:[7,-3],rate:.2,size:[.4,2.6],colour:0xf4fbff});
        truck(b,-60,-19.5,level(b,-19.5,-62,-28)+.1,[4.2,0,0],{body:0xc8702f,load:0xdff0f8});truck(b,-72,-19.5,level(b,-19.5,-74,-40)+.1,[4.2,0,0],{body:0xc8702f,load:0xdff0f8});
        lifter(b,-84,-42,b.deck+22,[9,-1.5,.5],{hull:0xc8702f,load:0xcfe8f2});hauler(b,66,-76,b.deck+31,[-10,1,-1.1],{hull:0x8b979f,crate:[0xcfe8f2,0x8a4a2c]});
    },
    // The sun tower. Every mirror on the floor feeds the receiver at its head.
    'tideglass-cooperative'(b){
        const a=3,s=-41,g=b.ground(a,s),head=g+21;
        b.drum(a,s,4.6,2.2,0x4d6069,{sides:12,glow:1.2});b.drum(a,s,2.1,19,0x8fa1a8,{top:.62,sides:10});
        for(const k of [.3,.55,.8])b.drum(a,s,2.0-.8*k+.35,.5,0x3c4e57,{base:g+19*k,sides:10});
        b.drum(a,s,2.7,.7,0x33434c,{base:head-2.2,sides:12});b.drum(a,s,2.2,4.4,0xfff2cf,{base:head-1.5,sides:12,glow:5.5});b.drum(a,s,2.8,.8,0x33434c,{base:head+2.9,sides:12});
        b.lamp(a,s,head+.7,0xffe2a4,2.4,{power:1.1});b.lamp(a,s,head+5,RED,.28,{blink:1});b.beam([a,s,head+3.5],[a,s,head+4.8],.2,0x8fa1a8);
        // Heliostats in arcs, each one tipped at the receiver.
        const silver=0x9fe0f4;
        for(const [r,n] of [[15,9],[23,13],[31,16]])for(let i=0;i<n;i++){
            const w=.35+i/(n-1)*3.9,x=a+Math.cos(w)*r,z=s-Math.sin(w)*r*.92;
            if(z>-15||x>8)continue;
            const y=b.ground(x,z),to=new THREE.Vector3(a-x,s-z,head-y-3).normalize().add(new THREE.Vector3(-.62,.40,.45)).normalize();
            const u=new THREE.Vector3(-to.y,to.x,0).normalize(),v=new THREE.Vector3().crossVectors(to,u);if(v.z<0)v.negate();
            const m=[x,z,y+3],p=(j,k,back=0)=>[m[0]+u.x*j+v.x*k-to.x*back,m[1]+u.y*j+v.y*k-to.y*back,m[2]+v.z*k-to.z*back];
            b.beam([x,z,y-1],p(0,0,.2),.3,0x647381);b.mirror(p(-1.9,-1.3),p(1.9,-1.3),p(1.9,1.3),p(-1.9,1.3),silver,0x263346,[to.x,to.y,to.z]);
        }
        // Ice sawn from the wall comes down to the cold stores by rail.
        const y=level(b,-13,-92,-8)+1.6;trestle(b,-13,-92,-8,y,9,2.2,0x54666f,0x76878f);train(b,-58,-13,y,5.4,{cars:5,body:0x5f737d,load:0xd3f1fa,cab:0xc9d8dc});
        for(let i=0;i<9;i++)b.box(-58+(i%3)*3.6,-23-Math.floor(i/3)*3.4,2.8,2.8,2.4,i%2?0xc4e8f3:0xa9d6e6);
        lifter(b,-62,-30,b.deck+15,[6,-1.2,.3],{hull:0x7d929b,load:0xd3f1fa});shuttle(b,58,-22,b.deck+24,[-10,-1.2,-1],{trim:0x4aa3b8});hauler(b,-70,-70,b.deck+34,[8,2,.8],{hull:0x93a4aa,crate:[0xc4e8f3,0x5a6f78]});
    },
    // The container yard. A travelling crane works over stacks of ore boxes.
    'siltbank-colony'(b){
        const white=0xe8e0d2,g=level(b,-30,-62,-10),top=g+19;
        // Rails, then the portal that moves along them.
        for(const s of [-20.5,-50.5]){b.box(-40,s,1.1,76,.8,0x5a5552,{base:g-.3});for(let i=0;i<9;i++)b.box(-76+i*9,s,1.7,1.7,g-b.ground(-76+i*9,s)+.2,0x4a4542,{sink:2});}
        b.moving(-34,-35.5,g+.5,[2.1,0,0],()=>{
            const h=top-g;
            for(const s of [-15,15]){for(const x of [-4.2,4.2]){b.beam([x,s,0],[x*.42,s,h],.85,white);b.box(x,s,1.6,2.6,1.2,0xa65749,{base:0});}b.beam([-3.1,s,h*.34],[3.1,s,h*.34],.5,white);b.beam([-3.1,s,h*.34],[1.8,s,h],.36,white);}
            for(const x of [-1.8,1.8]){b.beam([x,-19,h],[x,19,h],.75,white);b.beam([x*.6,-19,h+2.6],[x*.6,19,h+2.6],.4,white);for(let i=0;i<9;i++)b.beam([x*.8,-18+i*4,h+(i%2?2.6:0)],[x*.8,-14+i*4,h+(i%2?0:2.6)],.28,white);}
            b.box(0,4,4.4,4.6,1.5,0xa65749,{base:h-1.6,glow:1.3});for(const x of [-1,1])b.beam([x,4,h-1.6],[x,4,h-8],.12,0x25282b);b.box(0,4,3.2,4.4,2.1,0xc77f45,{base:h-10});
            for(const s of [-19,19])b.lamp(0,s,h+3,RED,.28,{blink:1,phase:s*.02});for(let i=0;i<5;i++)b.lamp(-2.4,-14+i*7,h-.7,0xffd9a0,.24,{power:1.4});
        });
        const paint=[0xa65749,0xc77f45,0x6d6b69,0x4f7486,0xd8cbb4];
        for(let i=0;i<9;i++)for(let j=0;j<5;j++){
            const x=-74+i*7.4,s=-26-j*4.3,n=1+Math.floor(b.random()*3.2);
            for(let k=0;k<Math.min(n,3);k++)b.box(x,s,2.7,6.2,2.1,paint[Math.floor(b.random()*5)],{base:g+k*2.15});
            b.box(x,s,2.4,5.6,g-b.ground(x,s)+.1,0x4a4542,{sink:1.5});
        }
        // The mass driver throws finished boxes over the crater wall.
        const from=[-8,-60,b.ground(-8,-60)+3],to=[92,-86,b.ground(-8,-60)+31],at=t=>from.map((v,k)=>v+(to[k]-v)*t);
        for(const side of [-1,1])b.beam([from[0],from[1]+side*1.7,from[2]],[to[0],to[1]+side*1.7,to[2]],.6,white);
        for(let i=0;i<=11;i++){const p=at(i/11);b.box(p[0],p[1],5.6,1.2,3.4,i%2?0xa65749:0x6d6b69,{base:p[2]-1.8,glow:1});if(i%2===0)b.beam([p[0],p[1],b.ground(p[0],p[1])-2],[p[0],p[1],p[2]-1.6],.95,white);b.lamp(p[0],p[1],p[2]+2.2,0xffb068,.24,{blink:2,phase:i/11,power:1.5});}
        truck(b,-58,-15.5,level(b,-15.5,-60,-24)+.1,[4.4,0,0],{body:0xa65749});truck(b,-10,-54.5,level(b,-54.5,-46,-8)+.1,[-4,0,0],{body:0xe8e0d2});
        hauler(b,-78,-52,b.deck+27,[9,-1.8,1],{hull:0xd8cbb4,crate:[0xa65749,0xc77f45,0x4f7486]});lifter(b,48,-46,b.deck+20,[-6,-1,.2],{hull:0xa65749,load:0xc77f45});
    },
    // The nets. Two masts hold a web of catch lines over the approach.
    'netloft-workshop'(b){
        const a=-29,rust=0xc4703a,sand=0xe6d8bc,high=b.deck+41;
        for(const side of [-1,1]){
            const s=side*22,g=b.ground(a,s);
            for(const x of [-1,1]){b.beam([a+x*7,s+side*2,b.ground(a+x*7,s+side*2)-2],[a,s,high],1.35,sand);}
            for(const t of [.3,.55,.78]){const w=7*(1-t),y=g+(high-g)*t;b.beam([a-w,s+side*2*(1-t),y],[a+w,s+side*2*(1-t),y],.6,rust);}
            b.box(a,s,3,3,2.4,0x3f8d8c,{base:high-1,glow:1.6});b.lamp(a,s,high+2.2,RED,.34,{blink:1,phase:side*.2});
            // Back stays to the crater floor.
            cable(b,[a,s,high],[a+4,s+side*46,b.ground(a+4,s+side*46)],3,.24,0xb9ab90);
        }
        // Lines fan out from the masts to the town and to anchors behind.
        for(let i=0;i<5;i++){const sag=3.4+Math.abs(i-2)*1.2;cable(b,[a-6+i*3,-22,high-1.2],[a-6+i*3,22,high-1.2],sag,.22,i%2?rust:sand,{lamp:i===0||i===4?0xffc27a:undefined,steps:10});}
        for(let k=1;k<10;k++){const t=k/10,s=-22+44*t,drop=4*t*(1-t);let last;for(let i=0;i<5;i++){const p=[a-6+i*3,s,high-1.2-(3.4+Math.abs(i-2)*1.2)*drop];if(last)b.beam(last,p,.14,0xd9b98a);last=p;}}
        cable(b,[a,-22,high],[24,-64,b.deck+12],6,.26,sand,{lamp:0xffc27a,steps:12});b.beam([24,-64,b.ground(24,-64)-2],[24,-64,b.deck+12.5],.9,sand);b.box(24,-64,2.2,2.2,1.4,0x3f8d8c,{base:b.deck+12.2,glow:1.5});b.lamp(24,-64,b.deck+14.1,RED,.26,{blink:1,phase:.6});
        // Hung nets drying on the far lines, with the menders' cradles below.
        for(let n=0;n<3;n++){
            const s=-45-n*11,y0=b.deck+15-n*.8,x0=-14+n*13,x1=x0+42;
            for(const x of [x0,x1])b.beam([x,s,b.ground(x,s)-2],[x,s,y0+1],.8,sand);
            const top=t=>y0-3.4*4*t*(1-t);let last;
            for(let i=0;i<=12;i++){const t=i/12,p=[x0+42*t,s,top(t)];if(last)b.beam(last,p,.26,sand);last=p;if(i&&i<12)b.beam(p,[p[0],s,p[2]-7],.17,n%2?0x3f8d8c:rust);}
            for(let j=1;j<4;j++){last=null;for(let i=1;i<12;i++){const t=i/12,p=[x0+42*t,s,top(t)-j*2.2];if(last)b.beam(last,p,.16,n%2?0x3f8d8c:rust);last=p;}}
            b.box(x0+21,s+1.6,2,4,1.7,0x8d4f30,{base:y0-12.4,glow:1.6});for(const k of [-1.5,1.5])b.beam([x0+21+k,s+1.6,y0-10.7],[x0+21+k,s,y0-3.6],.12,sand);b.lamp(x0+21,s+3,y0-10.2,0xffc27a,.2);
        }
        shuttle(b,-60,-31,b.deck+12,[9,-.4,.2],{hull:sand,trim:rust});lifter(b,28,-50,b.deck+21,[-6,-.8,-.2],{hull:0x3f8d8c,load:0xc4703a});hauler(b,-64,-84,b.deck+33,[8,2.4,.6],{hull:0xb7a28c,crate:[rust,0x3f8d8c,sand]});
    },
};
export const LANDMARK_PORTS=Object.freeze(Object.keys(LANDMARKS));
export function buildLandmarks(port,world){LANDMARKS[world.id]?.(port);}
