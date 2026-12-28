// Scalar separating-axis tests shared by the offline bake and runtime.
// Calls are synchronous. Reusing numeric object fields avoids boxing each
// intermediate projection into a module binding.
const face = {ax:0, ay:0, az:0, bx:0, by:0, bz:0, cx:0, cy:0, cz:0, hx:0, hy:0, hz:0};
const contact = {best:Infinity, nx:0, ny:0, nz:0};
function triangleAxis(x,y,z,length=Math.hypot(x,y,z)) {
    if(length<1e-12)return true;
    const a=face.ax*x+face.ay*y+face.az*z,b=face.bx*x+face.by*y+face.bz*z,c=face.cx*x+face.cy*y+face.cz*z;
    const lo=Math.min(a,b,c),hi=Math.max(a,b,c),r=face.hx*Math.abs(x)+face.hy*Math.abs(y)+face.hz*Math.abs(z);
    if(lo>r+1e-9||hi< -r-1e-9)return false;
    const positive=(hi+r)/length,negative=(r-lo)/length;
    const push=Math.min(positive,negative);
    if(push<contact.best){contact.best=push;const sign=positive<negative?1:-1;contact.nx=sign*x/length;contact.ny=sign*y/length;contact.nz=sign*z/length;}
    return true;
}
export function triangleBoxContact(a0,a1,a2,b0,b1,b2,c0,c1,c2,x,y,z,ex,ey,ez,out) {
    face.ax=a0-x; face.ay=a1-y; face.az=a2-z;
    face.bx=b0-x; face.by=b1-y; face.bz=b2-z;
    face.cx=c0-x; face.cy=c1-y; face.cz=c2-z;
    face.hx=ex;face.hy=ey;face.hz=ez;
    return intersectFace(out);
}
// Runtime triangles and solid cells already live in packed arrays. Carry the
// buffers through the call instead of boxing fifteen floating-point arguments.
export function triangleCellContact(v,b,j,out) {
    const x=(b[j]+b[j+3])/2,y=(b[j+1]+b[j+4])/2,z=(b[j+2]+b[j+5])/2;
    face.ax=v[0]-x; face.ay=v[1]-y; face.az=v[2]-z;
    face.bx=v[3]-x; face.by=v[4]-y; face.bz=v[5]-z;
    face.cx=v[6]-x; face.cy=v[7]-y; face.cz=v[8]-z;
    face.hx=(b[j+3]-b[j])/2; face.hy=(b[j+4]-b[j+1])/2; face.hz=(b[j+5]-b[j+2])/2;
    return intersectFace(out);
}
function intersectFace(out) {
    contact.best=Infinity;
    const ux=face.bx-face.ax,uy=face.by-face.ay,uz=face.bz-face.az,vx=face.cx-face.ax,vy=face.cy-face.ay,vz=face.cz-face.az;
    const tx=uy*vz-uz*vy,ty=uz*vx-ux*vz,tz=ux*vy-uy*vx;
    if(tx*tx+ty*ty+tz*tz<1e-22)return false;
    if(!triangleAxis(1,0,0,1)||!triangleAxis(0,1,0,1)||!triangleAxis(0,0,1,1)||!triangleAxis(tx,ty,tz))return false;
    if(!triangleAxis(0,-uz,uy)||!triangleAxis(uz,0,-ux)||!triangleAxis(-uy,ux,0)
       ||!triangleAxis(0,-vz,vy)||!triangleAxis(vz,0,-vx)||!triangleAxis(-vy,vx,0))return false;
    const wx=face.cx-face.bx,wy=face.cy-face.by,wz=face.cz-face.bz;
    if(!triangleAxis(0,-wz,wy)||!triangleAxis(wz,0,-wx)||!triangleAxis(-wy,wx,0))return false;
    if(out){out.x=contact.nx;out.y=contact.ny;out.z=contact.nz;out.push=Math.max(0,contact.best);}
    return true;
}
const boxes={x:0,y:0,z:0,ax:0,ay:0,az:0,bx:0,by:0,bz:0};
let r;
function boxAxis(x,y,z,length=Math.hypot(x,y,z)) {
    if(length<1e-10)return true;
    const a=boxes.ax*Math.abs(x)+boxes.ay*Math.abs(y)+boxes.az*Math.abs(z);
    const b=boxes.bx*Math.abs(x*r[0]+y*r[3]+z*r[6])+boxes.by*Math.abs(x*r[1]+y*r[4]+z*r[7])+boxes.bz*Math.abs(x*r[2]+y*r[5]+z*r[8]);
    const delta=boxes.x*x+boxes.y*y+boxes.z*z,overlap=(a+b-Math.abs(delta))/length;
    if(overlap< -1e-9)return false;
    if(overlap<contact.best){contact.best=overlap;const sign=delta>=0?-1:1;contact.nx=sign*x/length;contact.ny=sign*y/length;contact.nz=sign*z/length;}
    return true;
}
// B's rotation/centre are expressed in A's frame. Normal points from B to A.
export function boxBoxContact(x,y,z,a,b,m,out) {
    boxes.x=x;boxes.y=y;boxes.z=z;boxes.ax=a[0];boxes.ay=a[1];boxes.az=a[2];boxes.bx=b[0];boxes.by=b[1];boxes.bz=b[2];r=m;contact.best=Infinity;
    // The local box face normals are exactly unit length.
    if(!boxAxis(1,0,0,1)||!boxAxis(0,1,0,1)||!boxAxis(0,0,1,1))return false;
    for(let j=0;j<3;j++){
        const x=m[j],y=m[j+3],z=m[j+6];
        if(!boxAxis(x,y,z)||!boxAxis(0,-z,y)||!boxAxis(z,0,-x)||!boxAxis(-y,x,0))return false;
    }
    if(out){out.x=contact.nx;out.y=contact.ny;out.z=contact.nz;out.push=Math.max(0,contact.best);}
    return true;
}

// Conservative node test used after the A-frame AABB rejection. Check B's
// three face axes as well. Skipping cross axes may retain an empty node pair,
// but can never discard a real contact; exact leaf SAT still checks all 15.
export function boxBoxOverlap(x,y,z,a,b,m){
    for(let j=0;j<3;j++){
        const u=m[j],v=m[j+3],w=m[j+6];
        if(Math.abs(x*u+y*v+z*w)>a[0]*Math.abs(u)+a[1]*Math.abs(v)+a[2]*Math.abs(w)+b[j]+1e-8)return false;
    }
    return true;
}
