// Flight units relative to the charted sweep intersection. Keep both axes
// open, including the long, northbound deployment run through the main lane.
export const FIELD = 'wardline-minefield';
export const mines = [];
for (const x of [-1090,-665,-292,292,665,1090]) {
    for (let row = -5; row <= 5; row++) {
        if (!row) continue;
        const z = row * 340, lift = 46*Math.sin(x+row);
        for (const [dx,dy,dz] of [[-60,-18,-29],[12,31,-44],[62,-8,26],[-23,13,48]]) {
            mines.push([x+dx,lift+dy,z+dz]);
        }
    }
}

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
for (const direction of [0,1]) for (const side of [-1,1]) {
    for(let n=-5;n<=5;n++) {
        if(!n || direction && Math.abs(n)>3)continue;
        const x=direction?n*340:side*113,z=direction?side*113:n*340;
        box(x,-7,z,6,21,6,0xb6a481);
        box(x,5,z,12,5,12,0x63d29d,true);
    }
}
// Unlit war-warning crosses outside the sweep.
for (const [x,z] of [[200,1470],[-208,-1470],[960,194],[-960,-194]]) {
    box(x,0,z,6,37,6,0x99765c);
    box(x,13,z,30,7,5,0xd18e53);
}
