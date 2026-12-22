import { Euler, Matrix4, Quaternion, Triangle, Vector3 } from '../../../vendor/three.module.min.js';

// The patch is tangent to Tern. X crosses the basin, +Y points away from
// the moon, and -Z runs through the two breaches in the crater wall.
const STEP = 44, CELLS = 60, TILE = 6;
export const TERN = 'crosswind:tern';
const HALF = STEP * CELLS / 2;
const bell = d => Math.exp(-d*d);
const unit = v => Math.max(0, Math.min(1, v));
const v3 = p => new Vector3().fromArray(p);

// A long slump at the near lip, a second breach left of the far crest and
// an off-centre rebound peak leave a through route and two sheltered bowls.
function relief(x,z) {
    const a = Math.atan2(z,x);
    const r = Math.hypot(x*1.03,z);
    const edge = unit((HALF - Math.max(Math.abs(x),Math.abs(z))) / 225);
    if (!edge) return 0;
    const fracture = 19*Math.sin(8*a) + 32*Math.cos(5*a) + 15*Math.cos(17*a);
    const rough = Math.sin(.042*x+.019*z)*Math.cos(.036*z-.009*x) + .55*Math.sin(.133*z+.074*x);
    const lip = r - 730 - fracture;
    const rim = (221 + 41*Math.cos(a*7) + 42*rough) * bell(lip/(lip<0?129:204));
    const gap = Math.max(bell((a-1.57)/.37),bell((a+1.93)/.29), .86*bell(a/.23));
    const peak = (278+24*rough)*bell((x-222+.22*z)/143)*bell((z+112)/224);
    const spur = (140+15*rough)*bell((x+353+.32*z)/118)*bell((z-153)/179);
    const terrace = (36+9*rough)*bell((lip+173)/70);
    const floor = 9+3.5*rough + (43+13*rough)*unit((r-630)/202);
    return edge * (floor+(1-gap*.94)*(rim+terrace)+peak+spur);
}

// Select an actual sunlit point on the globe. Bale hangs just above the
// horizon and raking light runs across the crater, independent of world axes.
function basinFrame(moon, parent, star) {
    const toward = v3(parent.position).sub(v3(moon.position)).normalize();
    const sun = v3(star).normalize();
    const side = sun.clone().cross(toward).normalize();
    const light = toward.clone().cross(side);
    const up = toward.clone().multiplyScalar(.31).addScaledVector(light,.55)
        .addScaledVector(side,Math.sqrt(1-.31**2-.55**2));
    const back = up.clone().multiplyScalar(.31).sub(toward).normalize().applyAxisAngle(up,.42);
    const right = up.clone().cross(back);
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right,up,back));
    return {rotation,up,sun:sun.applyQuaternion(rotation.clone().invert())};
}

function crestTile(basin,x,z) {
    const stride = TILE+1;
    const points = new Float32Array(stride*stride*3), indices = new Uint16Array(TILE*TILE*6);
    let lo = Infinity, hi = -Infinity, index = 0;
    for (let j=0;j<=TILE;j++) for (let i=0;i<=TILE;i++) {
        const k = j*stride+i, h = basin.heights[(j+z)*(CELLS+1)+x+i];
        points[3*k] = (i-TILE/2)*STEP;
        points[3*k+1] = h;
        points[3*k+2] = (j-TILE/2)*STEP;
        lo=Math.min(lo,h); hi=Math.max(hi,h);
        if (i===TILE || j===TILE) continue;
        indices[index++]=k;indices[index++]=k+stride;indices[index++]=k+1;
        indices[index++]=k+1;indices[index++]=k+stride;indices[index++]=k+stride+1;
    }
    const mid=(lo+hi)/2, h=TILE*STEP/2;
    for(let i=1;i<points.length;i+=3)points[i]-=mid;
    const center = new Vector3((x+TILE/2)*STEP-HALF,mid,(z+TILE/2)*STEP-HALF)
        .applyQuaternion(basin.rotation).add(basin.origin);
    const q = basin.rotation, radius = Math.hypot(h,h,(hi-lo)/2);
    return {id:'tern-crust-'+x+'-'+z,x:center.x,y:center.y,z:center.z,
        radius,losRadius:radius,collisionRadius:radius,maxReach:radius,minReach:0,
        shape:'wreck-mesh',surfaceOnly:true,crust:true,meshVerts:points,meshIndices:indices,
        box:{hx:h,hy:(hi-lo)/2,hz:h,qx:q.x,qy:q.y,qz:q.z,qw:q.w}};
}

// The receiver looks across the basin. One open, dished surface serves
// the renderer and the beam/hull tests, so its empty corners stay flyable.
function telescope(mast) {
    const [x,y,z]=mast.position, base=y+mast.size[1]/2+5;
    const tilt=[.86,.52,0], q=new Quaternion().setFromEuler(new Euler(...tilt));
    const center=new Vector3(0,12,0).applyQuaternion(q).add(new Vector3(x,base,z));
    const segments=32,rings=4,points=[],indices=[];
    for(let i=0;i<segments;i++){
        const a=i/segments*2*Math.PI;
        for(let j=0;j<=rings;j++){
            const r=j/rings;
            points.push(67*r*Math.cos(a),r*r*22-11,67*r*Math.sin(a));
            if(j===rings)continue;
            const k=i*(rings+1)+j,next=((i+1)%segments)*(rings+1)+j;
            if(j)indices.push(k,next,k+1);
            indices.push(k+1,next,next+1);
        }
    }
    const boxes=[{kind:'dish',position:center.toArray(),size:[134,22,134],rotation:tilt,segments,rings,
        vertices:new Float32Array(points),indices:new Uint16Array(indices)}];
    function fitting(at,size,color,roll=0,lit=false) {
        const rotation=new Euler().setFromQuaternion(q.clone().multiply(
            new Quaternion().setFromAxisAngle(new Vector3(0,0,1),roll)));
        boxes.push({kind:'fitting',position:v3(at).applyQuaternion(q).add(center).toArray(),
            size,color,lit,rotation:[rotation.x,rotation.y,rotation.z]});
    }
    fitting([0,-14,0],[17,14,17],0x384556);
    fitting([0,5,0],[2.5,31,2.5],0x394857);
    fitting([0,23,0],[6,5,6],0x7affff,0,true);
    for(const side of [-1,1])fitting([side*25,12.2,0],[54,1.3,1.3],0x3c4656,-side*.37);
    return boxes;
}

// Reuse the same triangle diagonal for spawn clearance, visible ground and
// hull collision. The analytical sphere covers the entire far side as well.
export function basinHeight(basin,x,z) {
    const u=(x+HALF)/STEP, v=(z+HALF)/STEP;
    if (u<0 || v<0 || u>=CELLS || v>=CELLS) return -Infinity;
    const i=Math.floor(u), j=Math.floor(v), fx=u-i, fz=v-j;
    const a=j*(CELLS+1)+i, c=a+CELLS+1, h=basin.heights;
    return fx+fz<=1 ? h[a]+(h[a+1]-h[a])*fx+(h[c]-h[a])*fz
        : h[c+1]+(h[c]-h[c+1])*(1-fx)+(h[a+1]-h[c+1])*(1-fz);
}

// A tile's box contains empty air above the slope. Check only the cells
// reached by the clearance sphere, including across tile edges and diagonals.
const face = new Triangle(), nearest = new Vector3();
export function basinClear(basin, p, clearance) {
    if (p.y > basin.highest + clearance) return true;
    if (p.y < basinHeight(basin,p.x,p.z) + clearance) return false;
    const minX=Math.max(0,Math.floor((p.x+HALF-clearance)/STEP));
    const maxX=Math.min(CELLS-1,Math.floor((p.x+HALF+clearance)/STEP));
    const minZ=Math.max(0,Math.floor((p.z+HALF-clearance)/STEP));
    const maxZ=Math.min(CELLS-1,Math.floor((p.z+HALF+clearance)/STEP));
    const h=basin.heights, limit=clearance*clearance;
    for (let j=minZ;j<=maxZ;j++) for (let i=minX;i<=maxX;i++) {
        const a=j*(CELLS+1)+i, c=a+CELLS+1;
        if (p.y-clearance >= Math.max(h[a],h[a+1],h[c],h[c+1])) continue;
        const x=i*STEP-HALF, z=j*STEP-HALF;
        face.a.set(x,h[a],z);
        face.b.set(x,h[c],z+STEP);
        face.c.set(x+STEP,h[a+1],z);
        if (face.closestPointToPoint(p,nearest).distanceToSquared(p)<limit) return false;
        face.a.set(x+STEP,h[c+1],z+STEP);
        if (face.closestPointToPoint(p,nearest).distanceToSquared(p)<limit) return false;
    }
    return true;
}

export function ternBasin(moon,parent,star) {
    const {rotation,up,sun}=basinFrame(moon,parent,star);
    const radius=moon.radius, origin=v3(moon.position).addScaledVector(up,radius);
    const heights=new Float32Array((CELLS+1)**2);
    for(let j=0;j<=CELLS;j++)for(let i=0;i<=CELLS;i++){
        const x=i*STEP-HALF,z=j*STEP-HALF;
        heights[j*(CELLS+1)+i]=Math.sqrt(radius*radius-x*x-z*z)-radius + relief(x,z);
    }
    const basin={radius,origin,rotation,inverse:rotation.clone().invert(),sun,up,heights,highest:Math.max(...heights),
        cells:CELLS,step:STEP,half:HALF,tiles:[],boxes:[],
        pilot:[-50,214,812],aim:[-39,72,-55],
        front:[[-80,128,-423],[43,203,-465],[-276,168,-546],[-55,282,-620]],
        flank:[[525,285,399],[-840,230,401],[59,322,-745]]};
    for(let z=0;z<CELLS;z+=TILE)for(let x=0;x<CELLS;x+=TILE)basin.tiles.push(crestTile(basin,x,z));
    const [x,y,z]=moon.position;
    basin.globe={id:moon.id,x,y,z,radius,collisionRadius:radius,losRadius:radius,maxReach:radius,globe:true};
    // A small radio telescope on the western shelf and a pair of alignment
    // masts on the eastern summit provide scale and identify the two exits.
    for(const [x,z,height,span] of [[-378,68,124,32],[215,-108,82,16],[294,-132,50,12]]){
        const y=basinHeight(basin,x,z);
        basin.boxes.push({position:[x,y+height/2-9,z],size:[span,height+18,span],rotation:[0,0,0]});
    }
    basin.boxes.push(...telescope(basin.boxes[0]));
    return basin;
}
