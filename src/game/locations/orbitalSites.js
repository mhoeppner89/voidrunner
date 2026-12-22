import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { seededRandom } from '../random.js';

// All distances are local to the charted body. Flight, weapons and the host
// use the same positions, including when a mission reuses an orbital approach.
function globe(location) {
    const {id,radius,position:[x,y,z]}=location;
    return {id,x,y,z,radius,collisionRadius:radius,losRadius:radius,maxReach:radius,globe:true};
}

export function azureDawn(world) {
    // Look along the morning coast. The carrier has clear space to turn on
    // both sides and stays well above the landing corridor.
    const up=new Vector3(.41,-.49,1).normalize();
    const origin=new Vector3(...world.position).addScaledVector(up,world.radius+5500);
    const across=new Vector3().crossVectors(new Vector3(0,1,0),up).normalize().applyAxisAngle(up,.34);
    const sight=up.clone().multiplyScalar(-Math.cos(.71)).addScaledVector(across,Math.sin(.71));
    const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(),sight,up));
    return {origin,rotation,up,globe:globe(world),pilot:[0,0,0],aim:[0,0,-1],
        front:[[0,30,-1000],[-140,60,-1050],[140,-40,-1050]],flank:[[-950,140,-350],[950,-120,-300]]};
}

// Three irregular cross sections form a fractured prism. Each face belongs
// to the actual collision mesh. Use the same winding on the end caps.
function shard(random,position,size,rotation) {
    const verts=[],indices=[],n=7;
    for(let row=0;row<3;row++){
        const width=row===1?1:.48+random()*.42;
        for(let i=0;i<n;i++){
            const angle=2*Math.PI*i/n+.16*row, r=width*(.76+.24*random());
            verts.push(size[0]*.5*r*Math.cos(angle),size[1]*.5*r*Math.sin(angle),
                size[2]*.5*(row-1+.12*(1-row)+.1*(random()-.5)));
            const a=i+row*n,b=(i+1)%n+row*n;
            if(row<2)indices.push(a,b,a+n,b,b+n,a+n);
        }
    }
    for(let i=1;i<n-1;i++)indices.push(0,i+1,i,2*n,2*n+i,2*n+i+1);
    return {position,size,rotation,vertices:new Float32Array(verts),indices:new Uint16Array(indices)};
}

export function keytail(comet) {
    // Keep an open escort corridor beside the nucleus. The fan of ice marks
    // the downstream side of the comet, in the same frame as the dust tail.
    const random=seededRandom('keytail-spray'), boxes=[];
    for(let i=0;i<39;i++){
        const z=410-random()*2550, d=28+random()**3*137;
        boxes.push(shard(random,[300+random()*390,80+random()*570,z-1250],
            [d,d*.84,d*1.65],[random()*.5,random()*.6,random()*6]));
    }
    return {boxes,yaw:1.36,up:new Vector3(0,1,0),globe:globe(comet),pilot:[1190,240,1580],aim:[845,90,200],
        front:[[1050,50,490],[1180,-55,410],[1290,115,365],[935,105,360]],
        flank:[[1820,-160,1180],[1010,920,920],[740,-390,640]]};
}

export function cinderStrait() {
    // Two broken shoals frame a broad crossing for the two fleets. The
    // leading fragments lean across the plane in opposite directions.
    const boxes=[],random=seededRandom('cinder-strait');
    for(const side of [-1,1])for(let i=0;i<51;i++){
        const d=i<8?124+random()*64:28+random()**2*71;
        const z=i<8?1150-333*i:random()*2900-1450;
        const x=side*(495+random()*(i<8?138:710));
        boxes.push(shard(random,[x,(random()-.5)*250,z],[d,d*.85,d*1.95],
            [side*(.42+.71*random()),random()*.6-.3,random()*2]));
    }
    return {boxes,replacesField:true,yaw:1.32,pilot:[20,295,1100],aim:[-35,65,0],
        front:[[80,45,50],[-90,-65,-105],[125,75,-210],[-145,120,-80]],
        flank:[[-710,-470,430],[790,590,540],[80,-380,1440]]};
}

export function lockwheel() {
    // A cut prison centrifuge. The empty hub admits a capital ship while
    // the gap in the rim is a short way out for a pursued fighter.
    const boxes=[];
    for(let i=0;i<22;i++){
        if(i===2||i===3||i===4)continue;
        const a=i*Math.PI/11+.13;
        const at=(r,z)=>[r*Math.cos(a),r*Math.sin(a),z];
        boxes.push({position:at(506,0),size:[122,140,188],rotation:[0,0,a],kind:'cell'});
        if(i%3===0)boxes.push({position:at(678,-12),size:[222,48,76],rotation:[0,0,a],kind:'pylon'});
    }
    for(const side of [-1,1]) {
        boxes.push({position:[side*680,-265,350],size:[75,88,460],rotation:[0,0,-side*.39],kind:'rail'});
        boxes.push({position:[side*680,-265,-350],size:[75,88,460],rotation:[0,0,-side*.39],kind:'rail'});
    }
    return {boxes,replacesField:true,yaw:-.58,pilot:[-156,125,985],aim:[25,0,0],
        front:[[0,0,-150],[190,68,-210],[-115,-90,-110],[130,-170,-230]],
        flank:[[570,590,330],[-812,80,540],[-510,-590,530]]};
}
