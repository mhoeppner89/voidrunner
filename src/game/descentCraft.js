// Working traffic for the landing films. Every craft is built around its own
// middle with its nose ahead, inside Port.moving, which turns it onto its way.
// Sizes match the four-unit hull the pilot flies.
const BLUE=0x8fc8ff,WARM=0xffd9a0,RED=0xff4a30,GREEN=0x58ff9a;
const engines=(b,a,list,size)=>{for(const [s,y] of list)b.lamp(a,s,y,BLUE,size,{power:1.7});};

// A container hauler: cab, spine, paired crates and two drive pods.
export function hauler(b,a,s,y,way,{hull=0xb8bcb8,crate=[0xb5653a,0x3f6f86,0xc9a24a],pairs=3}={}){
    b.moving(a,s,y,way,()=>{
        const half=pairs*.95;
        b.beam([-half-1.3,0,0],[half+1.3,0,0],.55,0x3b444d);
        b.box(half+1.9,0,1.7,2,1.35,hull,{base:-.62,glow:.9,taper:.78});
        b.box(half+1.5,0,1.1,1,.4,0x27303a,{base:.72});
        for(let i=0;i<pairs;i++)for(const side of [-1,1])b.box(-half+.95+i*1.9,side*.98,1.45,1.7,1.35,crate[(i+(side>0?1:0))%crate.length],{base:-.7});
        for(const side of [-1,1])b.box(-half-1.8,side*1.05,1.15,2,1.1,hull,{base:-.55,taper:.86});
        engines(b,-half-2.95,[[-1.05,0],[1.05,0]],.30);
        b.lamp(half+1.4,-1.0,.5,RED,.11);b.lamp(half+1.4,1.0,.5,GREEN,.11);
    });
}
// A small passenger or medical shuttle.
export function shuttle(b,a,s,y,way,{hull=0xe6e4da,trim=0x37688a}={}){
    b.moving(a,s,y,way,()=>{
        b.box(0,0,1.35,3.5,.95,hull,{base:-.45,taper:.74,glow:.55});
        b.box(1.95,0,.95,1.0,.6,0x26323e,{base:-.36,taper:.6});
        b.box(-.8,0,4.1,1.25,.16,trim,{base:-.16,taper:.9});
        for(const side of [-1,1]){b.box(-1.5,side*1.75,.18,.95,.95,trim,{base:-.1,taper:.6});b.box(-1.75,side*.62,.7,1.3,.7,0x3a434c,{base:-.38});}
        engines(b,-2.6,[[-.62,0],[.62,0]],.23);
        b.lamp(-.8,-2.1,0,RED,.10);b.lamp(-.8,2.1,0,GREEN,.10);
    });
}
// A crane tug with something heavy slung beneath it.
export function lifter(b,a,s,y,way,{hull=0xd58a35,load=0x8fa3ad}={}){
    b.moving(a,s,y,way,()=>{
        b.box(0,0,1.8,2.6,.95,hull,{base:-.3,taper:.8,glow:.8});
        for(const x of [-1.25,1.25])for(const side of [-1,1]){b.beam([x,0,.1],[x,side*2,.1],.28,0x4a545d);b.drum(x,side*2,.62,.5,0x343d46,{base:-.15,sides:8});b.lamp(x,side*2,-.25,BLUE,.20,{power:1.3});}
        for(const x of [-1,1])b.beam([x*.8,0,-.3],[x*1.1,0,-2.3],.10,0x22282e);
        b.box(0,0,1.9,3,1.5,load,{base:-3.8});b.lamp(1.4,0,.75,WARM,.16);
    });
}
// A straight string of ore or passenger cars, running on a line at height y.
export function train(b,a,s,y,speed,{cars=5,body=0x8a4a2c,load,glow=0,cab=0xc9b48c}={}){
    b.moving(a,s,y,[speed,0,0],()=>{
        for(let i=0;i<cars;i++){
            const x=-i*4.1;
            b.box(x,0,1.75,3.7,i?1.35:1.75,i?body:cab,{base:.12,glow:i?glow:1});
            if(i&&load)b.box(x,0,1.4,3.1,.45,load,{base:1.47,taper:.6});
            if(i)b.beam([x+1.8,0,.5],[x+2.3,0,.5],.3,0x2c3238);
        }
        b.lamp(2,-.5,.8,0xfff1cf,.19,{power:1.6});b.lamp(2,.5,.8,0xfff1cf,.19,{power:1.6});
    });
}
export function truck(b,a,s,y,way,{body=0xc28a3c,load=0x6d5a4b}={}){
    b.moving(a,s,y,way,()=>{
        b.box(-.4,0,1.7,2.7,.5,0x2b2f33,{base:.2});b.box(1.1,0,1.5,.95,1.25,body,{base:.35,glow:.9});b.box(-.7,0,1.6,2,.9,load,{base:.7,taper:.72});
        b.lamp(1.7,-.5,.6,0xfff1cf,.15,{power:1.5});b.lamp(1.7,.5,.6,0xfff1cf,.15,{power:1.5});b.lamp(-1.8,0,.7,RED,.11);
    });
}
// Lagoon and harbour hulls. y is the water.
export function barge(b,a,s,y,way,{hull=0x4c5a60,crate=[0x6fae86,0xd8cfa8]}={}){
    b.moving(a,s,y,way,()=>{
        b.box(0,0,2.8,8.2,.95,hull,{base:-.25,taper:1.06});b.box(4.6,0,1.9,1.3,.8,hull,{base:-.2,taper:.7});
        for(let i=0;i<3;i++)b.box(1.9-i*1.9,0,2.2,1.6,1,crate[i%crate.length],{base:.7});
        b.box(-3.1,0,1.8,1.4,2.1,0xe2e4da,{base:.7,glow:1});b.lamp(-3.1,0,3.1,WARM,.17);
    });
}
export function sailer(b,a,s,y,way,{sail=0xf1e8d4}={}){
    b.moving(a,s,y,way,()=>{
        b.box(0,0,1.25,4.6,.7,0x6e4b32,{base:-.15,taper:1.12});b.box(-1.2,0,.8,1.1,.5,0xe0d3b6,{base:.55});
        b.beam([.5,0,.5],[.5,0,6.2],.16,0x4d3524);
        b.box(-.75,.05,.12,2.3,4.6,sail,{base:1.2,taper:.30});b.box(1.5,-.05,.12,1.7,3.6,sail,{base:1.0,taper:.26});
        b.lamp(.5,0,6.35,WARM,.12);
    });
}
