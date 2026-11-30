export const blastRadius=120;
export const FIELD = 'wardline-minefield';
// Survey stations on the long sweep and on the climbing Picket Nine spur.
export const lanes=[
    [[0,0,1930],[0,0,1570],[0,0,1180],[0,0,790],[-52,8,470],[-126,16,150],
        [-104,12,-160],[-38,0,-475],[72,-22,-810],[124,-32,-1160],[105,-40,-1490]],
    [[-104,12,-160],[135,35,-170],[370,68,-272],[625,95,-400],[900,115,-460],[1220,140,-430]],
];

export const mines=[];
export const anchors=[];
const knots=[[-60,-18,-29],[12,31,-44],[62,-8,26],[-23,13,48]];
function cluster(x,y,z,count,angle=0){
    anchors.push({first:mines.length,count,position:[x,y-63,z+6]});
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<count;i++){
        const [dx,dy,dz]=knots[i];
        mines.push([x+dx*c-dz*s,y+dy,z+dx*s+dz*c]);
    }
}
// The outer belts thin toward the pickets. Empty stretches are swept pockets
// or missing anchors. Each tuple is a cluster centre and number of live lines.
const belts=[
    [[-1210,295,-1510,4],[-1390,-185,-850,2],[-1070,140,-315,3],[-1260,-305,245,2],[-980,80,675,3],[-1070,315,1440,2]],
    [[-810,-155,-1510,3],[-945,75,-1115,2],[-778,282,-690,3],[-855,-240,-240,4],[-720,90,120,2],[-865,260,480,3],[-630,-220,1010,2],[-749,55,1370,4],[-583,200,1705,3]],
    [[-520,212,-1660,4],[-645,-110,-1390,4],[-455,318,-1040,3],[-560,25,-735,4],[-403,-280,-456,4],[-470,85,-138,3],[-345,-175,120,4],[-444,185,418,4],[-329,-55,666,4],[-408,-270,920,4],[-250,235,1140,4],[-301,-95,1475,3],[-215,215,1790,4]],
    [[215,-245,-1640,3],[345,82,-1380,4],[214,285,-1040,4],[310,-85,-760,3],[292,46*Math.sin(292-1),-340,4],[245,-244,-85,4],[208,235,195,3],[268,-95,479,4],[327,170,737,3],[195,-220,982,4],[310,85,1300,3],[236,310,1610,4]],
    [[690,185,-1680,3],[525,-145,-1230,4],[683,240,-845,2],[590,-225,-550,3],[675,280,-170,3],[551,24,125,4],[783,-208,525,3],[595,310,930,3],[768,-45,1510,3]],
    [[1120,-315,-1560,3],[944,250,-1130,2],[1255,-175,-720,3],[1030,-210,-210,3],[1190,155,255,2],[1000,-140,825,3],[1240,245,1370,2]],
];
// Turn each surviving tether group around its anchor.
for(const [belt,rows] of belts.entries())for(const [row,[x,y,z,n]] of rows.entries()){
    cluster(x,y,z,n,x===292?0:(belt*.73+row*1.17));
}
// Torn-away portions of the inner belt hanging above and below the survey line.
for(const [x,y,z,n] of [[-60,348,-655,3],[42,-342,-325,4],[70,290,380,3],[-90,-331,704,3],
    [968,65,544,3],[-975,-175,1725,3],[-1088,33,421,3],[869,-340,1007,4],
    [-1100,346,-615,4],[822,350,-1158,4],[-720,-328,718,4],[1150,40,-1120,4],[-165,160,-1240,3],[680,-280,1350,4],[-460,315,1590,4],[1140,-295,1180,3],[390,225,-1550,4]])cluster(x,y,z,n,z*.007);

// A broken line reaches into the elbow. The lower anchor is still outside
// the lamps, but its two remaining casings lie at different heights.
anchors.push({first:mines.length,count:2,position:[-141,49,302]});
mines.push([-154,99,277],[-76,129,324]);
// Loose individual casings sweep laterally across the surveyed route.
export const driftStart=mines.length;
export const drifters=[
    [-45,61,420,82,8,.35],[-97,-34,-76,94,5,2],[38,72,-614,89,6,1.3],
    [345,47,-267,9,83,2.4],[840,138,-433,10,78,4],[-217,-65,313,72,17,3.8],
];
for(const [x,y,z] of drifters)mines.push([x,y,z]);

export const fixtures = [];
function box(x,y,z,w,h,d,color,lit=false) {
    fixtures.push({local:[x,y,z],size:[w,h,d],color,lit});
}
// Pickets with broken backs: the gap between each bow and its drive is flyable.
for (const [x,y,z,side] of [[455,56,-545,1],[-440,-35,860,-1],[-850,105,-1190,1]]) {
    box(x,y,z,49,32,175,0x687881);
    box(x,y+21,z-12,31,16,68,0xb6ab90);
    box(x,y+34,z-28,14,16,26,0x9ca5a3);
    box(x+side*35,y-3,z+46,27,17,68,0x955b41);
    box(x-side*30,y,z-52,16,14,43,0x62626a);
    box(x,y-7,z+151,56,41,58,0x474954);
    for(const dx of [-17,17])box(x+dx,y-8,z+186,13,19,17,0x8c6655);
}
// The survey lamps follow the last sweep rather than the present tethers.
for (const lane of lanes) {
    for(let i=0;i<lane.length;i++){
        const [x,y,z]=lane[i], next=lane[i+1]??lane[i-1];
        const dx=next[0]-x,dz=next[2]-z,length=Math.hypot(dx,dz);
        for(const side of [-1,1]){
            const bx=x+side*dz/length*75,bz=z-side*dx/length*75;
            box(bx,y-7,bz,6,21,6,0xb6a481);
            box(bx,y+5,bz,12,5,12,0x63d29d,true);
        }
    }
}
// Unlit war-warning crosses outside the sweep.
for (const [x,z] of [[200,1470],[-208,-1470],[960,194],[-960,-194]]) {
    box(x,0,z,6,37,6,0x99765c);
    box(x,13,z,30,7,5,0xd18e53);
}
