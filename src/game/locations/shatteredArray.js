import * as THREE from '../../../vendor/three.module.min.js';

// The Shattered Array: a solar collector in Cowl orbit, wrecked by a freighter
// that flew through one of its petals. It hangs above the Dead Transit debris
// river, so the career's own rocks form the floor of the fight.
//
// shatteredArray() is the single source of geometry. Every box is a collider
// and createShatteredArray() draws each one inside its own bounds. Torn edges
// reach out by less than 15 units, hinge arms bridge gaps too narrow to fly,
// and the loose chips are too small to matter to a hull.
//
// Coordinates are flight units relative to farwatch:dead-transit. A panel box
// has its reflecting face on local +Z. Girders run along local X.

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const RAD = Math.PI/180;

// The dish leans from the pilot's approach toward the sun. From the start the
// upper left mirrors stand within a few degrees of a direct reflection.
const CENTER = V(0,1090,-40);
const AXIS = V(-.28,.4,.87).normalize();
const RIGHT = V(0,1,0).cross(AXIS).normalize();
const UP = AXIS.clone().cross(RIGHT);
// Direction of the freighter's last flight. It came in over the pilot's right
// shoulder and tore out the upper right of the dish.
const WOUND = 43*RAD;
const COURSE = V(-.12,-.3,-.95).normalize();
const HOOP = 400, PANEL_DEPTH = 14;

const inPlane = (angle,radius,lift=0,center=CENTER,right=RIGHT,up=UP,axis=AXIS) => center.clone()
    .addScaledVector(right,Math.cos(angle)*radius).addScaledVector(up,Math.sin(angle)*radius).addScaledVector(axis,lift);
const wound = inPlane(WOUND,600);

function basis(x,y,z) {
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}

export function shatteredArray() {
    const boxes = [];
    const add = (center,size,q,style) => {
        const e = new THREE.Euler().setFromQuaternion(q,'XYZ');
        boxes.push({position:center.toArray(),size,rotation:[e.x,e.y,e.z],...style});
    };
    // A panel is a sheet of square tiles. Rows of `plan` run from its free edge
    // back to the hinge; '.' marks a lost tile. The remaining tiles join into
    // as few boxes as possible, so holes and torn corners are open space.
    const panel = (center,q,width,height,skin,plan=['#'],wear=0,arms=0) => {
        const rows = plan.length, cols = plan[0].length, used = plan.map(row=>[...row].map(c=>c!=='#'));
        const lost = (c,r) => r>=0 && c>=0 && r<rows && c<cols && plan[r][c]!=='#';
        const seed = boxes.length*.618%1;
        for (let r=0;r<rows;r++) for (let c=0;c<cols;c++) {
            if (used[r][c]) continue;
            let w = 1, h = 1;
            while (c+w<cols && !used[r][c+w]) w++;
            while (r+h<rows && used[r+h].slice(c,c+w).every(taken=>!taken)) h++;
            for (let j=r;j<r+h;j++) used[j].fill(true,c,c+w);
            const span = (n,test) => Array.from({length:n},(_,i)=>test(i)).some(Boolean);
            const x = ((c+w/2)/cols-.5)*width, y = (.5-(r+h/2)/rows)*height;
            add(V(x,y,0).applyQuaternion(q).add(center),[width*w/cols,height*h/rows,PANEL_DEPTH],q,{
                kind:'panel',skin,wear,seed,sheet:[x,y,width,height],arms:r+h===rows?arms:0,
                torn:[span(h,i=>lost(c-1,r+i)),span(h,i=>lost(c+w,r+i)),span(w,i=>lost(c+i,r+h)),span(w,i=>lost(c+i,r-1))],
            });
        }
    };
    const girder = (from,to,height,depth,outward,style={}) => {
        const x = to.clone().sub(from), length = x.length();
        x.normalize();
        const z = outward.clone().addScaledVector(x,-outward.dot(x)).normalize(), y = z.clone().cross(x);
        add(from.clone().lerp(to,.5),[length,height,depth],basis(x,y,z),{kind:'girder',...style});
    };

    // Inner hoop: ten girders, two of them gone where the freighter went through.
    const node = i => inPlane((i*36-29)*RAD,HOOP);
    for (let i=0;i<10;i++) {
        if (i===1 || i===2) continue;
        const from = node(i), to = node(i+1), gap = to.clone().sub(from).setLength(7);
        from.add(gap); to.sub(gap);
        // The two ends beside the wound were dragged along with the ship.
        if (i===0) to.addScaledVector(COURSE,62);
        if (i===3) from.addScaledVector(COURSE,88);
        girder(from,to,38,46,AXIS,{tornEnds:[i===3,i===0],lamp:i%2===1});
    }

    // Hub, receiver mast and the three spokes that still hold it.
    const flat = basis(RIGHT,UP,AXIS);
    add(CENTER,[104,104,128],flat,{kind:'hub'});
    for (const angle of [115,205,295]) girder(inPlane(angle*RAD,60),inPlane(angle*RAD,374),26,32,AXIS,{lamp:true});
    girder(inPlane(25*RAD,60),inPlane(25*RAD,196).addScaledVector(COURSE,26),26,32,AXIS,{tornEnds:[false,true]});
    girder(inPlane(0,0,70),inPlane(0,0,300),30,30,UP,{});
    add(inPlane(0,0,338),[92,92,70],flat,{kind:'receiver'});

    // Eight petals with an inner and an outer tier. The outer tier leans in
    // further, which gives every petal its own moment in the sun.
    const petal = (degrees,tier,skin,plan,wear,droop=0) => {
        const a = degrees*RAD, out = inPlane(a,1).sub(CENTER);
        const lean = angle => out.clone().multiplyScalar(Math.cos(angle)).addScaledVector(AXIS,Math.sin(angle));
        const inner = lean(10*RAD), along = tier ? lean((26+droop)*RAD) : lean((10+droop)*RAD);
        const length = tier ? 206 : 184, root = inPlane(a,432,4).addScaledVector(inner,tier?196:0);
        const normal = AXIS.clone().multiplyScalar(along.dot(out)).addScaledVector(out,-along.dot(AXIS)).normalize();
        panel(root.addScaledVector(along,length/2),basis(along.clone().cross(normal),along,normal),tier?318:286,length,skin,plan,wear,tier?17:52);
    };
    petal(-2,0,'cells',['##.','###'],.42);
    petal(88,0,'cells',['.##','.##'],.5,-7);
    petal(133,0,'cells',['#'],.1);
    petal(178,0,'cells',['#'],.06);
    petal(223,0,'silver',['#'],.12);
    petal(268,0,'cells',['#'],.14);
    petal(313,0,'cells',['###','##.'],.3);
    petal(88,1,'gold',['..#','.##'],.55,-10);
    petal(133,1,'gold',['#'],.12);
    petal(178,1,'gold',['#'],.05);
    petal(223,1,'gold',['#.','##'],.24,9);
    petal(313,1,'silver',['#'],.2,-4);

    // The rear collector hoop broke free and hangs half a dish further on.
    const rearAxis = V(-.42,.12,.9).normalize(), rearRight = V(0,1,0).cross(rearAxis).normalize();
    const rearUp = rearAxis.clone().cross(rearRight), rear = V(-330,1060,-760);
    const arc = (degrees,radius=540,lift=0) => inPlane(degrees*RAD,radius,lift,rear,rearRight,rearUp,rearAxis);
    for (let i=0;i<5;i++) {
        const from = arc(83+i*27), to = arc(110+i*27), gap = to.clone().sub(from).setLength(6);
        girder(from.add(gap),to.sub(gap),38,46,rearAxis,{tornEnds:[i===0,i===4],lamp:i%2===0});
    }
    for (const [degrees,skin,plan,wear] of [[123,'gold',['#'],.2],[177,'silver',['##','#.'],.35]]) {
        const y = arc(degrees,1).sub(rear).multiplyScalar(Math.cos(.35)).addScaledVector(rearAxis,Math.sin(.35)).normalize();
        const x = y.clone().cross(rearAxis).normalize();
        panel(arc(degrees,572).addScaledVector(y,110),basis(x,y,x.clone().cross(y)),300,220,skin,plan,wear);
    }

    // Petals torn off by the freighter tumble along its course.
    const loose = (position,rotation,width,height,skin,plan,wear) =>
        panel(V(...position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),width,height,skin,plan,wear);
    loose([720,1310,-330],[-.5,.12,.62],300,200,'gold',['##.','###'],.42);
    loose([610,1020,-690],[.62,-.72,-.3],286,184,'cells',['#'],.5);
    loose([300,1450,-820],[-.1,-.5,1.05],310,200,'gold',['##','.#'],.38);
    loose([930,1130,120],[.2,-.95,.25],190,180,'silver',['#'],.45);
    loose([215,930,-1180],[.35,.5,-.7],286,190,'cells',['##.','.##'],.6);

    // What is left of the freighter: the bow jammed in the hoop's broken end,
    // the drive section drifting on beyond the array.
    const tilt = new THREE.Quaternion().setFromUnitVectors(V(0,0,-1),COURSE);
    const roll = angle => tilt.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.1,-.24,angle)));
    add(inPlane(9*RAD,452).addScaledVector(COURSE,70),[82,64,210],roll(.35),{kind:'hull',part:'bow'});
    add(V(480,1200,-1130),[96,76,170],roll(-1.1),{kind:'hull',part:'drive'});
    add(V(845,1005,-470),[58,58,130],roll(.9),{kind:'hull',part:'pod'});

    return {
        boxes, wound, course:COURSE,
        pilot:[430,1255,1080], aim:[0,1090,-40],
        // Openers sit in the gaps the pilot can see through: two hoop bays, the
        // wound and the outer rim. Reinforcements come around the structure.
        front:[[200,870,0],[-100,1310,0],[300,1200,-100],[-400,980,0]],
        flank:[[1000,1090,0],[-690,1330,60],[470,1640,-60],[-330,690,210]],
    };
}
