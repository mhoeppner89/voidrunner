export const FIELD = 'wardline-minefield';
// Survey stations on the long sweep and on the climbing Picket Nine spur.
export const lanes=[
    [[0,0,1930],[0,0,1570],[0,0,1180],[0,0,790],[-52,8,470],[-126,16,150],
        [-104,12,-160],[-38,0,-475],[72,-22,-810],[124,-32,-1160],[105,-40,-1490]],
    [[-104,12,-160],[135,35,-170],[370,68,-272],[625,95,-400],[900,115,-460],[1220,140,-430]],
];

export const mines=[];
export const curtains=[];
function curtain(columns,step){
    const strings=[];
    for(const top of columns){
        const first=mines.length;
        for(let i=0;i<4;i++)mines.push(top.map((n,j)=>n+step[j]*i));
        strings.push({first,count:4});
    }
    curtains.push({strings,step});
}

// Six cross-field stations. Each bank carries five parallel, raked strings
// of four casings. The open centre follows the turn of the surveyed lane.
const stations=[
    [-1539,90,277],[-1000,90,106],[-410,-54,197],
    [163,-122,131],[805,0,226],[1510,0,176],
];
for(const [row,[z,laneX,roof]] of stations.entries()){
    for(const side of [-1,1]){
        const columns=[];
        for(let col=0;col<5;col++){
            const offset=side<0?4-col:col;
            const x=laneX+side*(196+offset*291+(row%2)*37);
            const y=roof-offset*13+(row===0&&side<0?52:0)+(side>0?36:0);
            columns.push([x,y,z+(col-2)*(row%2?-18:18)+36]);
        }
        // The climbing spur crosses the third starboard bank. Set the
        // outboard beam below it. A short surviving string guards its mouth.
        if(row===2&&side>0){
            curtain([[280,159,-396]],[24,-104,12]);
            curtain(columns.slice(1).map(([x,,z])=>[x,-36,z]),[24,-104,12]);
        }else{
            curtain(columns,[row%2?-27:27,-110,14]);
        }
    }
}
// The broken two-casing section still hangs across the lane elbow.
const first=mines.length;
mines.push([-154,99,277],[-76,129,324]);
curtains.push({strings:[{first,count:2}],step:[78,30,47]});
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
            box(bx,y-13,bz,14,39,14,0xb6a481);
            box(bx,y+9,bz,22,10,22,0x63d29d,true);
        }
    }
}
// Unlit war-warning crosses outside the sweep.
for (const [x,z] of [[200,1470],[-208,-1470],[960,194],[-960,-194]]) {
    box(x,0,z,6,37,6,0x99765c);
    box(x,13,z,30,7,5,0xd18e53);
}
