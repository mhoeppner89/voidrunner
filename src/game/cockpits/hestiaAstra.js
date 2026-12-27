import { Group } from 'three';
import { Parts, at, enamel, iron, shadow, alloy, rim, ochre } from './hestiaKit.js';

// MPR-7 cutter. The windscreen has a centre-free arch and two small
// quarterlights. A removable instrument cassette sits across the longerons.
export function createShell(){
    const body=new Parts(),root=new Group(),panel=(...p)=>body.panel(...p);
    const gunmetal=0x374b60,coal=0x131e2c,ivory=0xd8d4b8;
    const poly=(ps,d,c,light=0)=>body.face(ps.map(([x,y])=>at(x,y,d)),c,light);
    const screw=(x,y,d,size=3)=>{
        const [u,v]=at(x,y,d);
        body.tube([u,v,d+1],[u,v,d-1],size*1.45,shadow,size,8);
        body.tube([u,v,d-1],[u,v,d-2],size*.86,rim,size*.68,6);
        body.plate(u-.42,v-size*.64,.84,size*1.28,d-2.2,iron,0,0,0);
    };
    // Deep-set gauges are readable in raking light. The short tick marks and
    // needles share the console geometry rather than updating an extra canvas.
    function dial(cx,cy,angle){
        for(const [z,r,c] of [[782,39,shadow],[777,35,alloy],[773,32,iron],[771,29,0x0b121a]]){
            const [x,y]=at(cx,cy,z);
            body.tube([x,y,z+6],[x,y,z],r+1,c,r,24);
        }
        const ray=(r,a,d=767)=>at(cx+r*Math.sin(a),cy-r*Math.cos(a),d);
        for(let i=0;i<23;i++){
            const t=(i-11)*.19;
            body.tube(ray(i%3?27:23,t),ray(30,t),i%3?.55:1.2,i>18?0xff844b:ivory,undefined,4,.34);
        }
        body.tube(ray(-6,angle,763),ray(24,angle,763),2,0xf6b754,.6,5,.65);
        body.tube(at(cx,cy,769),at(cx,cy,759),5,gunmetal,4,10);
        panel(cx-10,cy+13,20,5,762,0x86c5bd,1,.5,1,.6);
    }
    // Skinned beam with a stepped U section, inset seal, bright worn lip and
    // a recessed conduit. Both ends are specified on the layout drawing.
    function rail(x1,y1,d1,x2,y2,d2,w1,w2){
        const len=Math.hypot(x2-x1,y2-y1),nx=(y1-y2)/len,ny=(x2-x1)/len;
        const strip=(f,z,t)=>{
            const w=w1+(w2-w1)*t;
            return at(x1+(x2-x1)*t+nx*w*f,y1+(y2-y1)*t+ny*w*f,d1+(d2-d1)*t+z);
        };
        const steps=[[-.54,16,shadow],[-.44,12,alloy],[-.39,3,rim],[-.34,0,gunmetal],
            [.13,0,iron],[.19,7,shadow],[.29,7,alloy],[.34,0,gunmetal],[.44,1,iron],[.51,13,shadow],[.56,18,shadow]];
        for(let i=1;i<steps.length;i++){
            const [a,z,c]=steps[i-1],[b,q]=steps[i];
            body.face([strip(a,z,0),strip(a,z,1),strip(b,q,1),strip(b,q,0)],c);
        }
        for(const t of [.09,.29,.71,.91]){
            body.face([strip(-.39,-1,t),strip(.43,-1,t),strip(.43,-1,t+.006),strip(-.39,-1,t+.006)],shadow);
            const p=strip(-.1,-1,t+.019);
            body.tube(p,[p[0],p[1],p[2]-2],2.7,alloy,2,6);
        }
    }
    // Two-part crown, with the sunshade tucked into a ventilated header.
    for(const mirror of [0,1]){
        const x=u=>mirror?1851-u:u;
        rail(x(-95),206,630,x(384),67,1060,77,32);
        rail(x(376),68,1050,x(926),43,1180,34,32);
        rail(x(-25),531,705,x(389),64,1060,49,26);
        rail(x(-36),267,620,x(83),414,780,42,38);
        rail(x(-20),489,700,x(416),615,947,42,33);
        rail(x(223),561,820,x(360),668,878,31,43);
        const plate=(l,t,w,h,z,...params)=>panel(mirror?1851-l-w:l,t,w,h,z,...params);
        const panelSide=(pts,z,c)=>poly(pts.map(([u,v])=>[x(u),v]),z,c);
        panelSide([[-30,-20],[473,-20],[393,56],[-30,186]],1030,iron);
        panelSide([[-36,-10],[407,-10],[366,33],[-36,153]],992,gunmetal);
        for(let i=0;i<13;i++){
            const a=85+15*i;
            panelSide([[a,17],[a+8,17],[a-5,92-i*4.4],[a-13,92-i*4.4]],988,coal);
        }
        plate(343,43,80,40,991,shadow,11,3);
        plate(346,45,74,35,984,alloy,10,3);
        plate(353,48,60,28,976,iron,6,2);
        for(const u of [361,405])screw(x(u),62,972);
        plate(372,59,23,5,972,ochre,1,0,0,.4);
        plate(43,395,76,45,690,iron,13,5);
        plate(54,400,54,30,674,alloy,6,3);
        plate(66,405,30,18,668,shadow,3,1);
        plate(70,409,22,6,666,0xf6a039,1,1,1,.95);
        // Sun visor hinges, oxygen pipe and its saddle clamps.
        plate(225,-12,136,54,948,iron,9,3);
        plate(231,-12,121,45,923,shadow,5,2);
        for(let j=0;j<4;j++) {
            const u=240+j*27;
            plate(u,1,22,25,914,gunmetal,4,2);
            plate(u+5,4,12,16,910,j===2?ochre:alloy,2,1.2);
            plate(u+6,10,10,3,907,coal,0,0);
        }
        const pipe=[[x(-14),186,565],[x(156),131,738],[x(255),106,809],[x(295),84,866],[x(300),26,883]];
        for(let i=1;i<pipe.length;i++){
            const p=at(...pipe[i-1]),q=at(...pipe[i]);
            body.tube(p,q,4,mirror?0x664a35:alloy);
            body.tube(p,p.map((v,k)=>v+(q[k]-v)*.1),6,shadow);
        }
        for(const [u,v] of [[191,22],[216,22],[315,56],[81,125]])screw(x(u),v,910,4);
        for(let j=0;j<3;j++){
            const u=478+j*138;
            const y=68-(u-376)*.045;
            plate(u,y-15,16,30,960,iron,3,2);
            screw(x(u+8),y,953,3);
        }
        // Coaming, dark rubber gasket and a raised avionics shelf.
        panelSide([[-75,480],[213,539],[419,590],[520,796],[502,990],[-75,970]],980,shadow);
        panelSide([[-50,509],[236,564],[404,603],[482,917],[-80,915]],944,gunmetal);
        panelSide([[-31,520],[231,577],[399,619],[381,636],[-22,547]],926,alloy);
        panelSide([[25,538],[197,578],[199,583],[23,543]],913,ochre);
        for(let i=0;i<5;i++){
            const u=95+i*23;
            panelSide([[u,588],[u+12,591],[u+31,609],[u+18,607]],904,coal);
        }
        plate(44,635,320,261,860,shadow,27,6);
        plate(48,640,311,243,849,gunmetal,24,7);
        plate(59,653,292,200,833,iron,20,3);
        plate(79,627,250,59,815,coal,8,2);
        // Each side has its own switch guard and annunciator strip.
        for(let i=0;i<6;i++){
            const u=89+i*39;
            plate(u,638,32,25,800,alloy,4,2);
            plate(u+3,641,26,19,795,shadow,3,2);
            plate(u+6,644,20,11,792,i%3===0?0xffbe5e:i<3?0x5bcace:0x344351,2,1,2,i<4?.82:.05);
            plate(u+8,669,15,2,798,rim,0,0,0);
        }
        // Riveted access covers and recessed breakers visible behind gloves.
        for(const u of [74,337])for(const v of [685,820])screw(x(u),v,812,4);
        for(let j=0;j<3;j++)for(let i=0;i<6;i++){
            const u=101+i*41,v=712+j*41;
            const p=at(x(u),v,809);
            body.tube(p,at(x(u),v,798),13,shadow,12,12);
            body.tube(at(x(u),v,797),at(x(u),v,790),10,alloy,7,10);
            body.tube(at(x(u),v,789),at(x(u),v+(i%3===1?10:-10),774),3,rim,4,8);
            plate(u-10,v-18,19,2,812,i%3===2?ochre:rim,0,0,0);
        }
        // Different jobs on either side: line-pressure gauges to port,
        // mechanical cut-outs to starboard, under recessed amber lamps.
        if(!mirror){
            dial(97,730,-.83);
            dial(96,822,.43);
        }else{
            plate(42,695,85,146,790,shadow,12,3);
            plate(48,701,73,133,777,alloy,7,3);
            plate(53,705,63,125,772,iron,5,2);
            for(let i=0;i<4;i++){
                const v=713+i*29;
                plate(58,v,52,22,768,coal,4,1);
                plate(64,v+3,14,15,765,i<2?0xa64a2c:gunmetal,1,2);
                plate(84,v+5,17,3,763,ivory,0,0,0);
                plate(84,v+12,11,2,763,ivory,0,0,0);
                plate(105,v+7,3,8,763,i===3?0xffb64a:0x82e0d5,1,0,0,.8);
            }
        }
        // Angled defroster and bearing at the base of each windscreen.
        panelSide([[313,579],[450,532],[563,534],[631,595],[404,630]],969,coal);
        panelSide([[327,578],[452,537],[554,538],[605,573],[415,600]],963,alloy);
        panelSide([[348,577],[459,545],[544,545],[582,566],[411,590]],957,iron);
        for(let i=0;i<7;i++)plate(419+i*17,562-i*1.6,12,9,950,shadow,1,1);
        plate(354,566,55,35,882,iron,8,4);
        screw(x(370),582,878);screw(x(393),582,878);
        // An auxiliary pair of braided hose bundles disappears under the dash.
        for(let i=0;i<3;i++){
            const k=11*i;
            for(const [a,b] of [[[345-k,909],[351-k,824]],[[351-k,824],[370-k,776]],[[370-k,776],[366-k,742]]])
                body.tube(at(x(a[0]),a[1],756),at(x(b[0]),b[1],756),4,i===1?0x704126:coal);
        }
    }
    panel(399,581,1054,321,974,shadow,36,7);
    panel(555,552,733,78,963,iron,14,5);
    panel(696,540,470,55,959,coal,12,3);
    for(let i=0;i<18;i++)panel(707+i*25,547,20,7,950,shadow,1,0);
    panel(792,546,285,76,922,alloy,13,4);
    panel(798,550,274,56,912,shadow,10,2);
    for(const [x,y,w,h] of [[416,625,318,184],[800,627,270,182],[1135,625,304,184]]){
        panel(x-34,y-40,w+68,h+83,940,coal,25,4);
        panel(x-30,y-35,w+60,h+74,921,gunmetal,20,6);

        // Four separate tapered rails leave the glass recessed at the design plane.
        const edges=(pad,d)=>[[x-pad,y-pad],[x+w+pad,y-pad],[x+w+pad,y+h+pad],[x-pad,y+h+pad]].map(([u,v])=>at(u,v,d));
        body.join(edges(28,922),edges(28,890),coal);
        body.join(edges(28,890),edges(24,884),alloy);
        body.join(edges(24,884),edges(21,883),gunmetal);
        body.join(edges(21,883),edges(19,871),iron);
        body.join(edges(19,871),edges(13,862),rim);
        body.join(edges(13,862),edges(9,863),0x72685a);
        body.join(edges(9,863),edges(4,892),coal);
        body.join(edges(4,892),edges(0,899),shadow);
        panel(x,y,w,h,900,0x05101c,0,0,0);
        for(const a of [x-20,x+w+20])for(const b of [y-20,y+h+20])screw(a,b,855,3);
        for(const a of [x+31,x+w-65])panel(a,828,34,4,851,ochre,1,0);
        for(let i=0;i<4;i++)panel(x+w*.5-25+13*i,829,9,4,851,i===0?0x76ecb8:0x17222f,1,0,0,i===0?.85:0);
    }
    // The channel above the displays holds warning repeaters and two sunken vents.
    for(const x of [439,1220]){
        panel(x,587,197,20,865,shadow,4,2);
        for(let j=0;j<12;j++)panel(x+6+16*j,591,10,11,859,gunmetal,1,1);
        for(const j of [0,1,2])panel(x+150+13*j,592,9,7,852,j===1?0xf9b042:0x253246,1,1,2,.75);
    }
    // Forward crash bar over the overhead windscreen joint.
    panel(817,-20,217,84,1004,coal,16,4);
    panel(822,-23,207,80,991,gunmetal,12,4);
    panel(840,-15,171,58,979,shadow,9,2);
    panel(858,17,135,17,958,ochre,4,2);
    for(let i=0;i<6;i++) {
        const u=862+i*21;
        poly([[u,31],[u+8,31],[u+17,19],[u+9,19]],955,coal);
    }
    for(const u of [833,1017])screw(u,29,966,4);
    for(const u of [839,995])panel(u,5,17,33,949,alloy,3,3);
    root.add(body.mesh('Hestia • pressure frame and instruments',enamel()));
    return root;
}
