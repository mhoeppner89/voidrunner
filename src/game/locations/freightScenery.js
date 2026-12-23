import {metalwork} from './freightMetal.js';

const iron=0x303e51, shadow=0x101b2c, alloy=0x8c9dad, shell=0xd9d3ba;
const rust=0xcd5423, brass=0xe6a24b, amber=0xff952d, cyan=0x40dbfe;
const half=Math.PI/2;

// The two approaches use different lens colours. The ribs stand proud of
// the glass, so even a sunward pass reads as a caged lantern.
function lantern(base,port) {
    const light=port?amber:cyan;
    const body=base.child(0,0,0,-half);
    body.turn(8,[
        [-44,5,iron],[-39,8,brass],[-36,8,0xff3911,-2],[-29,11,iron],
        [-23,11,rust],[-17,14,alloy],[8,14,port?brass:shell,1],
        [13,17,iron],[16,17,brass],[20,12,shadow],[34,12,light,-3],
        [36,18,iron],[40,18,shell],[44,10,iron],
    ]);
    for(let i=0;i<4;i++){
        const rib=body.child(0,0,0,0,0,i*half);
        rib.box(14,0,26,3,3,20,alloy);
        rib.box(14,0,-11,4,5,38,iron);
        rib.child(16.1,0,0,0,half).panel(0,0,0,13,3,light,-1.7);
    }
    body.box(0,0,49,2,2,11,alloy);
    body.box(0,0,55,3,3,3,light,-3);
}

function exchange(wheel) {
    // Radial cross-sections rotate in the wheel plane. Thin continuous
    // tracks join the individual pressure housings across the expansion gaps.
    for(let i=0;i<24;i++){
        const arm=wheel.child(0,0,0,0,0,i*Math.PI/12);
        arm.box(740,0,0,104,199,119,iron,1);
        arm.box(745,0,0,139,177,154,i%4===0?rust:i%3===0?alloy:shell,0,22);
        for(const s of [-1,1]){
            const deck=arm.child(0,0,s*77,0,s>0?0:Math.PI);
            deck.box(s*744,0,2,82,163,9,shadow);
            for(let j=-2;j<=2;j++){
                deck.panel(s*745,j*28,7,10,22,i%4===0?amber:cyan,-2);
                if((i+j)%3)deck.panel(s*726,j*28,7,5,14,0xffd69a,-1.6);
            }
            deck.box(s*770,0,6,13,150,8,alloy);
        }
        if(i%4!==0)continue;
        // The six trusses flare out where they meet the habitation ring.
        for(const s of [-1,1]){
            arm.child(418,s*49,0,0,0,s*.081).box(0,0,0,575,17,36,alloy);
            arm.box(837,s*58,0,42,19,250,rust);
            arm.box(842,s*58,128,26,12,9,amber,-2.1);
        }
        for(let j=0;j<4;j++)arm.child(239+128*j,0,0,0,0,(j%2?1:-1)*(.46+.074*j))
            .box(0,0,0,167,10,16,brass);
        arm.box(627,0,0,103,170,75,iron,1,16);
        arm.box(829,0,0,122,142,252,iron,1,23);
        arm.box(832,0,4,131,105,159,shell,0,16);
        arm.box(836,0,127,82,82,9,shadow,0,16);
        arm.panel(836,0,132,52,10,cyan,-2);
    }

    // Long axial dock. The inner return of the last flange is a dark
    // hangar with a lit threshold, rather than a luminous solid end cap.
    const barrel=[[-679,84,shadow],[-665,145,alloy],[-620,145,rust],[-599,98,iron],
        [-562,98,cyan,-1.6],[-540,153,alloy],[-360,153,iron,1],[-330,116,brass],
        [-185,116,alloy],[-124,201,rust],[126,201,iron,1],[144,189,brass]];
    for(let i=0;i<3;i++){
        const z=152+145*i;
        barrel.push([z,136,iron],[z+27,136,amber,-1.55],[z+44,165,iron],
            [z+117,165,i===1?rust:shell],[z+136,134,alloy]);
    }
    barrel.push([594,116,iron],[714,116,alloy,1],[742,153,brass],[786,153,iron],
        [801,139,shell],[801,105,alloy],[779,98,cyan,-2],[650,98,shadow]);
    wheel.turn(12,barrel);
    for(let i=0;i<8;i++){
        const side=wheel.child(0,0,0,0,0,i*Math.PI/4);
        side.box(166,0,369,24,28,472,iron);
        side.box(181,0,368,8,16,417,brass);
        side.box(126,0,791,23,55,31,rust);
        side.panel(126,0,807,12,38,amber,-2);
        side.box(202,0,0,28,102,192,alloy,1,9);
        const bridge=side.child(217,0,0,0,half);
        bridge.panel(0,0,0,153,52,shadow);
        for(let j=-3;j<=3;j++)bridge.panel(20*j,0,1,12,13,j%3?0xffbe66:cyan,-2);
    }
    // Offset photovoltaic wings clear of the docking line.
    for(const s of [-1,1]){
        const mast=wheel.child(0,0,-462,0,0,s*half);
        mast.box(564,0,0,882,31,37,alloy);
        for(let i=0;i<4;i++){
            const x=342+i*176;
            mast.box(x,0,0,163,393,19,brass);
            mast.box(x,0,0,152,377,23,0x405c9d,3);
            mast.box(x,0,0,166,19,28,iron);
        }
        mast.box(1016,0,0,32,63,59,rust);
        mast.box(1035,0,0,9,26,29,cyan,-2);
    }
}

export function vergeTraffic(group) {
    const kit=metalwork(group);
    exchange(kit.child(3210,491,-6670,.1,-1.23,.32));
    for(const side of [-1,1])for(let i=0;i<8;i++){
        const t=i/8,x=side*1520*(1-t)+t*3020;
        lantern(kit.child(x,-335+680*t,-2320-4320*t,0,0,.24),side<0);
    }
    kit.finish();
}

// Face both directions of travel. The illuminated arrows always point
// inboard and the scanner heads stay within the host's 29 x 196 x 34 box.
function guide(post,side) {
    post.box(0,0,0,22,116,24,iron,1,4);
    for(const sign of [-1,1]){
        const end=post.child(0,0,0,-sign*half);
        end.turn(8,[[49,12,shadow],[56,15,alloy],[62,15,iron],[68,12,shadow],
            [73,15,brass],[83,15,rust],[85,14,iron],[90,14,amber,-2.5],
            [92,15,iron],[96,13,shell],[98,8,iron]]);
        for(const x of [-1,1]){
            post.box(x*12,sign*27,0,4,50,12,alloy);
            post.box(x*12,sign*63,0,4,20,7,brass);
        }
        const face=post.child(0,0,0,0,sign===1?0:Math.PI);
        face.box(0,0,12,18,91,3,shadow,0,3);
        for(let i=-1;i<=1;i++)for(const t of [-1,1]){
            const a=face.child(0,i*26+t*4,14,0,0,sign*side*t*.59);
            a.panel(0,0,0,14,3.8,amber,-2.5);
        }
        post.child(-side*14.25,sign*26,0,0,-side*half).panel(0,0,0,7,33,cyan,-2.6);
        for(const x of [-1,1])face.box(x*10,0,12,2,117,3,brass);
    }
}

function winch(rig,[w,h,d]) {
    const shaft=rig.child(0,0,0,-half);
    const drum=[[-.48*h,8,shadow],[-.43*h,d*.43,iron],[-.35*h,d*.46,rust],[-.32*h,d*.28,alloy]];
    for(let i=0;i<8;i++){
        const z=h*(i*.07-.31);
        drum.push([z,d*.36,iron],[z+.032*h,d*.43,brass],[z+.064*h,d*.36,0x71442d]);
    }
    drum.push([.28*h,d*.39,iron],[.32*h,d*.49,rust],[.43*h,d*.49,alloy,1],[.47*h,d*.37,iron]);
    shaft.turn(12,drum);
    for(const s of [-1,1]){
        rig.box(0,s*h*.34,0,w,h*.088,d-1.6,rust,0,5);
        rig.box(0,s*h*.39,0,w*.97,h*.023,d*.96,brass,2);
        rig.box(0,s*h*.465,0,w*.38,h*.043,d*.43,iron);
        rig.box(0,s*h*.49,0,10,h*.02,10,amber,-3);
        for(const z of [-1,1]){
            const face=rig.child(0,s*h*.34,z*(d*.5-.8),0,z>0?0:Math.PI);
            face.panel(0,0,.25,w*.73,9,shadow);
            for(let i=-2;i<=2;i++)face.panel(w*.13*i,0,.7,w*.08,4,amber,-2.3);
        }
        for(const k of [-1,1]){
            rig.box(s*w*.43,0,k*d*.39,w*.12,h*.7,d*.16,iron);
            rig.box(s*w*.43,0,k*d*.47,3,h*.61,1,brass);
            for(let i=-2;i<=2;i++)rig.box(s*w*.43,h*.105*i,k*d*.48,2,h*.046,1,amber,-2);
            for(let i=-1;i<=1;i++){
                rig.child(s*w*.428,h*.17*i,0,s*k*.77).box(0,0,0,3,4,d,alloy);
            }
        }
    }
}

function cell(rig,index) {
    const paint=index%4?shell:rust;
    rig.box(0,0,0,108,140,159,iron,1,11);
    for(const s of [-1,1]){
        const end=rig.child(0,0,0,0,s>0?0:Math.PI);
        end.box(0,0,81,118,133,16,paint,0,15);
        end.box(0,1,89,82,108,5,shadow,0,8);
        for(let j=0;j<6;j++){
            const light=(index+j)%5?amber:cyan;
            for(const x of [-1,1])end.panel(x*17,16*j-39,92,28,5,light,-2);
        }
        for(const x of [-1,1]){
            end.box(x*46,0,89,6,111,8,iron);
            end.panel(x*46,0,93.5,4,48,brass,2);
            end.box(x*23,59,90,35,5,6,alloy);
        }
        const flank=rig.child(s*54,0,0,0,s*half);
        flank.box(0,0,2,146,69,7,alloy,1,9);
        flank.box(0,0,5,121,18,3,shadow);
        for(let i=-2;i<=2;i++)flank.panel(i*22,0,6.8,18,4,0xff3113,-2);
        for(const z of [-1,1])flank.box(0,z*48,1,159,13,10,rust);
    }
}

function confinementArm(rig,[w,h,d],rail) {
    rig.box(0,0,0,w*.92,h*.88,d*.96,iron,1,8);
    for(const s of [-1,1]){
        for(const t of [-1,1])rig.box(s*w*.444,t*h*.42,0,w*.11,h*.16,d*.97,alloy);
        const edge=rig.child(s*w*.465,0,0,0,s*half);
        edge.box(0,0,0,d*.9,h*.44,w*.052,shadow);
        for(let j=-2;j<=2;j++)edge.panel(d*.16*j,0,w*.029,d*.135,h*.12,0xff3d16,-2.7);
        const end=rig.child(0,0,s*(d*.455-.5),0,s>0?0:Math.PI);
        end.box(0,0,0,w,h,d*.09,rust,0,7);
        end.panel(0,0,d*.045+.45,w*.75,h*.37,brass,2);
    }
    for(const t of [-1,1])rig.box(0,t*h*.45,0,w*.93,h*.09,d*.64,rail?rust:brass);
}

export function freightWorks(group,layout) {
    const kit=metalwork(group);
    for(const [index,box] of layout.boxes.entries()){
        const rig=kit.child(...box.position,...box.rotation);
        if(layout.stage==='lane')guide(rig,box.side);
        else if(layout.stage==='shell')winch(rig,box.size);
        else if(box.kind==='cell')cell(rig,index);
        else confinementArm(rig,box.size,box.kind==='rail');
    }
    kit.finish();
}
