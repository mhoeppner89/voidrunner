// Flight gloves for the Hestia, sculpted from bones instead of stored as a
// model. Each hand is a distance field: tapered bones that melt into one
// another across the palm, but keep a crease between neighbouring fingers.
// One extraction pass turns the field into a mesh and measures how deep every
// vertex sits in a fold, so the creases stay readable at cockpit resolution.
// The worker needs geometry and maths only. Import the same core used by
// the page, without loading the WebGL renderer into the worker as well.
import * as T from '../../../vendor/three.core.min.js';

const {smoothstep}=T.MathUtils;
const mix=(a,b,t)=>a+(b-a)*t;
const melt=(a,b,k)=>{const h=k-Math.abs(a-b);return h>0?Math.min(a,b)-h*h/(4*k):Math.min(a,b);};

// ---------------------------------------------------------------- distance field
// Bones are stored flat: start xyz, axis xyz, 1/length², radius, taper,
// softness and anatomical group.
const STRIDE=11,PALM=0,KNUCKLE=1,TIP=2,THUMB=3;
const CELL=3.5,BLOCK=11,BOX=[[-52,-46,-122],[92,62,54]];
const BLOCKS=BOX[1].map((v,i)=>Math.ceil((v-BOX[0][i])/BLOCK));
class Field {
    bones=[];patches=[];folds=[];creases=[];edge=0;along=0;
    bone(group,a,b,r1,r2=r1,k=4){
        const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
        this.bones.push(a[0],a[1],a[2],x,y,z,1/Math.max(1e-6,x*x+y*y+z*z),r1,r2-r1,k,group);
        return this;
    }
    // Leather panel. A chain of points and a half width, raised above the cloth.
    patch(points,width,{lift=1.5,band,wrap=false,girth=0}={}){
        const legs=points.slice(1).map((b,i)=>{
            const a=points[i],v=b.map((x,c)=>x-a[c]),l2=v[0]**2+v[1]**2+v[2]**2;
            return [...a,...v,1/l2,Math.sqrt(l2),i*30];
        });
        const p={legs,width,lift,band,wrap,girth};
        if(band){
            // Angle around the strap, so the stitching runs evenly.
            const n=new T.Vector3(...band.slice(3)),s=new T.Vector3(1,.3,0).cross(n).normalize();
            p.frame=[...s,...n.cross(s)];
        }
        this.patches.push(p);
        return this;
    }
    // Keep only offsets into the shared bones. Copying every nearby bone
    // into each of the 2,240 cells made the worker collect thousands of arrays.
    prepare(){
        const cells=BLOCKS[0]*BLOCKS[1]*BLOCKS[2];
        this.bones=Float64Array.from(this.bones);
        this.width=this.bones.length/STRIDE;
        this.distances=new Float64Array(this.width);
        this.offsets=new Uint16Array(cells*this.width);
        this.ends=new Uint32Array(cells);
        this.creaseMasks=new Uint32Array(cells);
    }
    nearby(slot,i,j,k){
        const x=BOX[0][0]+(i+.5)*BLOCK,y=BOX[0][1]+(j+.5)*BLOCK,z=BOX[0][2]+(k+.5)*BLOCK;
        const d=this.bones,far=this.distances;
        let near=1e9;
        for(let n=0,o=0;n<this.width;n++,o+=STRIDE){
            const v=distance(d,o,x,y,z);
            far[n]=v;near=Math.min(near,v);
        }
        let end=slot*this.width;
        for(let n=0,o=0;n<this.width;n++,o+=STRIDE){
            if(far[n]<near+1.74*BLOCK+d[o+9]+(d[o+10]===TIP?3:9))this.offsets[end++]=o;
        }
        // A joint crease ends at sqrt(340) mm. Include every block that
        // could touch it, retaining the original order of overlapping folds.
        const reach=Math.sqrt(340)+Math.sqrt(3)*BLOCK/2;
        let mask=0;
        for(let n=0;n<this.creases.length;n++){
            const {at}=this.creases[n],dx=x-at[0],dy=y-at[1],dz=z-at[2];
            if(dx*dx+dy*dy+dz*dz<=reach*reach)mask|=1<<n;
        }
        this.creaseMasks[slot]=mask;
        return end;
    }
    // Distance to the bare hand, with separate softness per anatomical group.
    skin(x,y,z){
        const i=block(x,0),j=block(y,1),k=block(z,2),slot=i+BLOCKS[0]*(j+BLOCKS[1]*k);
        const start=slot*this.width,d=this.bones;
        const end=this.ends[slot]|| (this.ends[slot]=this.nearby(slot,i,j,k));
        this.slot=slot;
        let palm=1e3,knuckle=1e3,tip=1e3,thumb=1e3;
        for(let p=start;p<end;p++){
            const o=this.offsets[p];
            const v=distance(d,o,x,y,z),soft=d[o+9],group=d[o+10];
            if(group===PALM)palm=melt(palm,v,soft);
            else if(group===KNUCKLE)knuckle=melt(knuckle,v,soft);
            else if(group===TIP)tip=melt(tip,v,soft);
            else thumb=melt(thumb,v,soft);
        }
        return melt(melt(melt(palm,knuckle,9),tip,2.4),thumb,3.2);
    }
    // Signed distance to the nearest leather edge, plus the position along it.
    // Returns how far the leather stands above the cloth here.
    leather(x,y,z,trim=false){
        let best=99,along=0,lift=0;
        for(const p of this.patches){
            let near=1e9,at=0;
            // A plain wrist strap uses only its plane, never the seam path.
            if(!p.band||p.wrap)for(const l of p.legs){
                const px=x-l[0],py=y-l[1],pz=z-l[2];
                let h=(px*l[3]+py*l[4]+pz*l[5])*l[6];
                h=h<0?0:h>1?1:h;
                const qx=px-l[3]*h,qy=py-l[4]*h,qz=pz-l[5]*h,d=qx*qx+qy*qy+qz*qz;
                if(d<near){near=d;at=l[8]+h*l[7];}
            }
            near=Math.sqrt(near)-p.width;
            if(p.band){
                const b=p.band,f=p.frame,X=x-b[0],Y=y-b[1],Z=z-b[2],s=X*b[3]+Y*b[4]+Z*b[5];
                // A strap covers both sides of its plane, a wrap everything beyond it.
                near=p.wrap?Math.max(-s,near):Math.abs(s)-p.width;
                if(trim&&near<best)at=p.girth*Math.atan2(X*f[0]+Y*f[1]+Z*f[2],X*f[3]+Y*f[4]+Z*f[5]);
            }
            if(near<best){best=near;along=at;lift=p.lift;}
        }
        this.edge=best;this.along=along;
        return best>=.5?0:lift*(1-smoothstep(best,-1.7,.5));
    }
    at(x,y,z){
        let d=this.skin(x,y,z);
        if(Math.abs(z)<21&&Math.abs(y)<21&&Math.abs(x)<60){
            // Flatten the glove pads around the handle. The stick has an oval
            // section, turned a tenth of a radian relative to the hand. The
            // throttle is a round bar with a wider collar at its inboard end.
            const u=.995*y-.1*z,v=.995*z+.1*y;
            d=Math.max(d,this.gripping?Math.min(45-Math.abs(x),16.7-Math.sqrt(u*u+.8*v*v))
                :Math.min(57.5-Math.abs(x),(x>45?18.6:15.6)-Math.hypot(y,z)));
        }
        if(d>6||d<-6)return d;
        for(const f of this.folds)d+=f(x,y,z);
        for(let mask=this.creaseMasks[this.slot];mask;mask&=mask-1){
            const {at,axis,width,depth}=this.creases[31-Math.clz32(mask&-mask)];
            const a=x-at[0],u=y-at[1],v=z-at[2],far=a*a+u*u+v*v;
            if(far>340)continue;
            const s=a*axis[0]+u*axis[1]+v*axis[2];
            if(s*s>20)continue;
            const r=Math.sqrt(Math.max(0,far-s*s));
            if(r<=18)d+=depth*(1-smoothstep(Math.abs(s-1.5*Math.sin(s)),0,width))*(1-smoothstep(r,13,18));
        }
        return d-this.leather(x,y,z);
    }
}
function distance(d,o,x,y,z){
    const px=x-d[o],py=y-d[o+1],pz=z-d[o+2],ax=d[o+3],ay=d[o+4],az=d[o+5];
    let h=(px*ax+py*ay+pz*az)*d[o+6];
    h=h<0?0:h>1?1:h;
    const qx=px-ax*h,qy=py-ay*h,qz=pz-az*h;
    return Math.sqrt(qx*qx+qy*qy+qz*qz)-d[o+7]-d[o+8]*h;
}
const block=(v,axis)=>Math.max(0,Math.min(BLOCKS[axis]-1,Math.floor((v-BOX[0][axis])/BLOCK)));

// Naive surface nets. Rows skip ahead by the distance already known, so only
// a thin shell around the hand is evaluated. The seat is fixed: surfaces that
// face away from the eye through the whole travel of the control are left out.
function extract(field,solid,eye){
    field.prepare();
    const cell=CELL,lo=BOX[0],[nx,ny,nz]=BOX[1].map((v,i)=>Math.ceil((v-lo[i])/cell)+1);
    const row=nx,layer=nx*ny,grid=new Float32Array(layer*nz);
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;){
        const d=field.at(lo[0]+i*cell,lo[1]+j*cell,lo[2]+k*cell);
        let skip=Math.max(1,Math.floor((Math.abs(d)-3)/cell*.9));
        while(skip-->0&&i<nx)grid[i+++row*j+layer*k]=d;
    }
    const slot=new Int32Array(grid.length).fill(-1),points=[],normals=[],shade=[],trim=[],hidden=[],index=[],e=.9;
    const corner=[0,1,row,row+1,layer,layer+1,layer+row,layer+row+1];
    for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
        const o=i+row*j+layer*k;
        let mask=0,n=0,sx=0,sy=0,sz=0;
        for(let c=0;c<8;c++)if(grid[o+corner[c]]<0)mask|=1<<c;
        if(!mask||mask===255)continue;
        for(let c=0;c<8;c++)for(let bit=1;bit<8;bit*=2){
            if(c&bit||!((mask>>c^mask>>(c|bit))&1))continue;
            const a=grid[o+corner[c]],t=a/(a-grid[o+corner[c|bit]]);
            sx+=(c&1)+(bit===1?t:0);sy+=(c>>1&1)+(bit===2?t:0);sz+=(c>>2)+(bit===4?t:0);n++;
        }
        // Settle on the field, then read the normal and the depth of the fold.
        let x=lo[0]+(i+sx/n)*cell,y=lo[1]+(j+sy/n)*cell,z=lo[2]+(k+sz/n)*cell,nX=0,nY=0,nZ=0,away=false;
        for(let pass=0;pass<2&&!away;pass++){
            const a=field.at(x+e,y-e,z-e),b=field.at(x-e,y-e,z+e),c=field.at(x-e,y+e,z-e),d=field.at(x+e,y+e,z+e);
            nX=a-b-c+d;nY=-a-b+c+d;nZ=-a+b-c+d;
            const l=Math.sqrt(nX*nX+nY*nY+nZ*nZ)||1;nX/=l;nY/=l;nZ/=l;
            if(pass)break;
            const step=Math.max(-cell,Math.min(cell,(a+b+c+d)/4));
            x-=nX*step;y-=nY*step;z-=nZ*step;
            const X=eye.x-x,Y=eye.y-y,Z=eye.z-z;
            away=X*nX+Y*nY+Z*nZ<-.52*Math.sqrt(X*X+Y*Y+Z*Z);
        }
        slot[o]=points.length/3;
        points.push(x,y,z);normals.push(nX,nY,nZ);hidden.push(away);
        let open=1;
        if(!away)for(let s=0;s<3;s++){
            const t=REACH[s],X=x+nX*t,Y=y+nY*t,Z=z+nZ*t;
            open-=WEIGHT[s]*Math.min(1.25,Math.max(0,1-Math.min(field.skin(X,Y,Z)-.6,solid(X,Y,Z))/t));
        }
        field.leather(x,y,z,true);
        shade.push(Math.max(0,open));trim.push(field.edge,field.along);
    }
    const quad=(a,b,c,d,flip)=>{
        if(a<0||b<0||c<0||d<0||(hidden[a]&&hidden[b]&&hidden[c]&&hidden[d]))return;
        if(flip)index.push(a,c,b,a,d,c);else index.push(a,b,c,a,c,d);
    };
    for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
        const o=i+row*j+layer*k,v=grid[o]<0;
        if(v!==grid[o+1]<0)quad(slot[o],slot[o-row],slot[o-row-layer],slot[o-layer],!v);
        if(v!==grid[o+row]<0)quad(slot[o],slot[o-layer],slot[o-1-layer],slot[o-1],!v);
        if(v!==grid[o+layer]<0)quad(slot[o],slot[o-1],slot[o-1-row],slot[o-row],!v);
    }
    // Drop the vertices nothing refers to any more.
    const kept=new Int32Array(shade.length).fill(-1),out={points:[],normals:[],shade:[],trim:[],index};
    for(let i=0;i<index.length;i++){
        const v=index[i];
        if(kept[v]<0){
            kept[v]=out.shade.length;
            for(let c=0;c<3;c++){out.points.push(points[v*3+c]);out.normals.push(normals[v*3+c]);}
            out.shade.push(shade[v]);out.trim.push(trim[v*2],trim[v*2+1]);
        }
        index[i]=kept[v];
    }
    return out;
}
const REACH=[2.6,6,13],WEIGHT=[.44,.32,.26];

// ---------------------------------------------------------------- anatomy
// Hands are posed in the frame of the handle: [along the grip towards the
// index finger, out through the back of the hand, forward past the knuckles].
// Joints run knuckle, middle joint, last joint, tip, in millimetres.
const CURL=[
    {j:[[32,32,1],[35,6,29],[34,-17,20],[31,-25,0]],r:[10.4,9.9,9.2,8.3]},
    {j:[[10.5,34,4],[11,3,31],[10.5,-19,18],[9,-25,-5]],r:[10.7,10.1,9.4,8.4]},
    {j:[[-11,32,1],[-11,4,30],[-12,-18,19],[-11,-25,-3]],r:[10.4,9.7,9,8.1]},
    {j:[[-30,29,-5],[-32,8,25],[-32,-13,21],[-30,-24,4]],r:[9.6,8.9,8.2,7.5]},
];
function hand({thumb,fingers=CURL,wrist=[-3,29,-74],reach=[-1,2,-38],slant=0}){
    const f=new Field();
    const back=wrist[1];
    const carpal=[[15,back,-58],[6,back+2,-60],[-5,back+1,-59],[-15,back-2,-56]].map(([a,u,v])=>[a+slant,u,v]);
    fingers.forEach(({j,r},i)=>{
        const [m,p,d,t]=j;
        f.bone(PALM,carpal[i],m,13.5,r[0]+1.6,9);
        f.bone(KNUCKLE,m,p,r[0]+.4,r[1],2.2);
        f.bone(TIP,p,d,r[1],r[2],2.4);
        f.bone(TIP,d,t,r[2],r[3],2);
    });
    // Heel of the hand and the pads that press against the handle.
    f.bone(PALM,[17,24,-42],[20,25,-4],13,11,10);
    f.bone(PALM,[-18,19,-50],[-24,20,-10],14.5,11,10);
    // Base of the thumb and the web up to the index knuckle.
    const [c,m,ip,tip]=thumb.j,R=thumb.r;
    f.bone(PALM,c,m,R[0],R[1],12);
    f.bone(PALM,[mix(c[0],m[0],.75),mix(c[1],m[1],.75),mix(c[2],m[2],.75)],[29,29,-8],10,9.5,13);
    f.bone(PALM,[mix(c[0],m[0],.3),mix(c[1],m[1],.3),mix(c[2],m[2],.3)],[24,30,-22],11,11,12);
    f.bone(THUMB,m,ip,R[1],R[2],4);
    f.bone(THUMB,ip,tip,R[2]+.3,R[3],2.4);
    // Wrist. Two bones keep it oval, as wide as the hand and half as deep.
    const w=wrist,e=wrist.map((v,i)=>v+reach[i]);
    for(const s of [-11,11])f.bone(PALM,[w[0]+s,w[1]-1,w[2]+18],[e[0]+s*.9,e[1],e[2]],18.5,17.5,10);
    // Knuckle guard, wrist strap and thumb wrap.
    const over=([a,u,v],lift,back)=>[a,u+lift,v+back];
    f.patch(fingers.map(({j},i)=>over(j[0],11,[-3,-1,-2,-3][i])),14.5,{lift:1.9});
    const l=Math.hypot(...reach),n=reach.map(v=>v/l);
    f.patch([[w[0]+20,w[1]+18,w[2]+4],[w[0]-20,w[1]+18,w[2]+4]],7.5,{band:[w[0]+n[0]*2,w[1]+n[1]*2,w[2]+n[2]*2,...n],girth:26,lift:1.7});
    if(thumb===LEFT_THUMB){
        // Reinforcement follows the inside edge. Cloth across the back
        // keeps the knuckle and the bend of the thumb visible.
        f.patch([m,ip,tip].map(([a,u,v])=>[a-5,u-7,v+5]),10.8,{lift:.85});
        // The pad below the thumb blends into the heel of the palm.
        f.bone(PALM,[2,14,-53],[31,6,-36],16,16,12);
        f.bone(PALM,[35,13,-44],[34,23,-15],12,9,10);
        f.gripping=true;
    }else{
        const tl=Math.hypot(...ip.map((v,i)=>v-m[i]));
        f.patch([m,ip,tip],22,{wrap:true,girth:13,lift:1.1,band:[...m.map((v,i)=>mix(v,ip[i],.62)),...ip.map((v,i)=>(v-m[i])/tl)]});
    }
    // Cloth gathers between the strap and the knuckles when the wrist cocks.
    f.folds.push((a,u,v)=>{
        if(u<16)return 0;
        const s=v+a*a*.009+a*.21+1.6*Math.sin(a*.17);
        if(s<-68||s>-20)return 0;
        return (.9-2.4*(.5+.5*Math.sin((s+46)*.42))**3)*-.9*smoothstep(s,-68,-58)*(1-smoothstep(s,-34,-20))*smoothstep(u,16,34);
    });
    // Tendons fan out under the cloth from the wrist to the knuckles.
    f.folds.push((a,u,v)=>{
        if(v<-52||v>0||u<18)return 0;
        const spread=mix(.62,1,smoothstep(v,-60,-6));
        let d=0;
        for(const row of [20.5,0,-20]){const x=(a-row*spread)/3.4;if(x*x<6)d+=Math.exp(-x*x);}
        return 1.25*d*smoothstep(v,-50,-26)*(1-smoothstep(v,-9,-2));
    });
    // Creases where the thumb folds, and slack over each middle finger joint.
    const crease=(at,axis,width,depth)=>f.creases.push({at,axis,width,depth});
    const unit=(a,b)=>{const v=b.map((x,i)=>x-a[i]),l=Math.hypot(...v);return v.map(x=>x/l);};
    crease(ip,unit(m,tip),3.2,thumb===LEFT_THUMB?1:1.5);
    crease(m.map((v,i)=>mix(v,ip[i],.12)),unit(m,ip),3,1.1);
    fingers.forEach(({j})=>{
        crease(j[1].map((v,i)=>mix(v,j[0][i],.2)),unit(j[0],j[1]),2.8,.9);
        crease(j[2],unit(j[1],j[3]),2.6,1);
    });
    return f;
}

// Both thumbs follow photographs of gloved and bare hands on cyclics and
// throttles. The metacarpal leaves the wrist beside the index finger and the
// two phalanges (30–32 and 20–21 mm to the centre of the pad) arch onto the control.
const LEFT_THUMB={j:[[-2,18,-62],[36.6,15.7,-51.6],[62.4,1.6,-45.9],[69.6,-11.5,-32.6]],r:[16,14,11.6,10]};
const STICK_GRIP=[
    {j:[[31,33,3],[34,1,30],[34,-25,13],[32,-23.5,-11]],r:[10.4,9.9,9.2,8.3]},
    {j:[[10.5,35,5],[11,0,30],[10,-25,11],[9,-22.5,-14.5]],r:[10.7,10.1,9.4,8.4]},
    {j:[[-10,34,4],[-10,0,30],[-11,-25,11],[-10,-22.5,-14]],r:[10.4,9.7,9,8.1]},
    {j:[[-29,30,-1],[-30,3,28],[-31,-23,12],[-29,-23,-10]],r:[9.6,8.9,8.2,7.5]},
];
const RIGHT_THUMB={j:[[8,15,-70],[35,6.8,-38.4],[59.8,-.9,-21.8],[66.5,-3,-1]],r:[16,13.6,11.4,9.8]};
// Keep the sleeve joint on the same centre line as the sculpted wrist.
const STICK_CUFF=[-12,24,-74],STICK_REACH=[-11,4,-36];
export const STICK_WRIST=STICK_CUFF.map((v,i)=>v+STICK_REACH[i]*.45);
export const WRIST=[-3.5,30,-91];

const tones=(g,count,paint)=>{
    const color=new Uint8Array(count*3),c=new T.Color();
    for(let i=0;i<count;i++){
        c.set(paint(i));
        color[i*3]=c.r*255;
        color[i*3+1]=c.g*255;
        color[i*3+2]=c.b*255;
    }
    g.setAttribute('color',new T.BufferAttribute(color,3,true));
};

function mesh(field,scale,solid,eye){
    const raw=extract(field,solid,eye);
    const g=new T.BufferGeometry();
    for(let i=0;i<raw.points.length;i++)raw.points[i]*=scale;
    g.setAttribute('position',new T.Float32BufferAttribute(raw.points,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(raw.normals,3));
    g.setAttribute('open',new T.Float32BufferAttribute(raw.shade,1));
    g.setAttribute('trim',new T.Float32BufferAttribute(raw.trim,2));
    tones(g,raw.shade.length,()=>CLOTH);
    g.setIndex(raw.index);
    return g;
}
const rod=(r,lo,hi)=>(a,u,v)=>Math.max(Math.hypot(u,v)-r,a-hi,lo-a);
const CLOTH=0x7f858e;
// The eye is given in the frame of the hand, in millimetres.
export const leftGlove=(scale,eye)=>mesh(hand({thumb:LEFT_THUMB,fingers:STICK_GRIP,wrist:STICK_CUFF,reach:STICK_REACH,slant:-7}),scale,rod(20,-70,60),eye);
export const rightGlove=(scale,eye)=>mesh(hand({thumb:RIGHT_THUMB}),scale,rod(17,-60,52),eye);

// Flight suit sleeve. X runs across the wrist towards the thumb, Z towards the
// elbow, and side is the sign of Y at the back of the hand. It turns on the wrist, so the opening stays loose
// enough to cover the glove when the stick is hard over.
export function sleeve(scale,side,seam,length=250){
    const around=36,rows=[];
    const suit=0x3a475c,deep=0x141b2a,band=0xc67c2b;
    // [distance, half width, half depth, tone, openness]
    rows.push([26,20,15,deep,0],[2,25,20,deep,.15],[-6,30,24.5,deep,.5],[-7.5,32,26.5,suit,1],[-5,33.5,28,suit,1],[5,33.5,28,suit,1],[7,32.4,27,suit,.45],
        [9,33,27.5,band,1],[14.5,33.4,28,band,1],[15,33.4,28,suit,.6]);
    for(let z=19;z<=length;z+=z<75?2.8:z<110?4.2:12){
        const t=z/length;
        rows.push([z,mix(33.5,54,t**.8),mix(28.5,50,t**.8),suit,1]);
    }
    const fold=(z,q)=>{
        const loose=smoothstep(z,15,30);
        // Cloth twists off the elbow, tight on the outside of the arm.
        const a=.5+.5*Math.sin(z*.17+2.3*Math.sin(q+.5)),b=.5+.5*Math.sin(z*.108-2.1*Math.cos(q-.7)+1.9);
        // Short diagonal pleats bunch against the stiff cuff, falling
        // away before the long folds on the forearm.
        const gather=.5+.5*Math.cos(z*.32+3.1*Math.sin(q*2+.45)+q);
        return loose*(4.4-7*a**4-5*b**3+(1-smoothstep(z,34,82))*(1.8-5.8*gather**3));
    };
    const points=[],open=[],trim=[],index=[],paint=[];
    const at=([z,w,h],q)=>{
        const r=fold(z,q);
        return new T.Vector3((w+r)*Math.cos(q),side*((h+r)*Math.sin(q)-.0009*z*z),z);
    };
    const normals=[],p=new T.Vector3(),n=new T.Vector3();
    const rings=new Float32Array(rows.length*2);
    rows.forEach((row,i)=>{
        const before=rows[Math.max(0,i-1)],after=rows[Math.min(rows.length-1,i+1)];
        let radiusSquared=0;
        for(let k=0;k<=around;k++){
            const q=k/around*Math.PI*2;
            p.copy(at(row,q));
            radiusSquared=Math.max(radiusSquared,p.x*p.x+p.y*p.y);
            n.crossVectors(at(row,q+.06).sub(at(row,q-.06)),at(after,q).sub(at(before,q))).multiplyScalar(side).normalize();
            points.push(p.x*scale,p.y*scale,p.z*scale);normals.push(n.x,n.y,n.z);
            // A sewn seam runs down the visible side of the arm.
            open.push((k===seam&&row[0]>15?.5:1)*row[4]*(.86+.14*Math.max(-4,Math.min(1,fold(row[0],q)/1.6))));
            trim.push(9,0);
            paint.push(row[3]);
            if(i&&k){
                const o=points.length/3-1,u=o-around-1;
                if(side>0)index.push(u-1,u,o,u-1,o,o-1);else index.push(u-1,o,u,u-1,o-1,o);
            }
        }
        rings[i*2]=row[0]*scale;
        rings[i*2+1]=Math.sqrt(radiusSquared)*scale;
    });
    const g=new T.BufferGeometry();
    for(const [name,data,size] of [['position',points,3],['normal',normals,3],['open',open,1],['trim',trim,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    tones(g,paint.length,i=>paint[i]);
    g.setIndex(index);
    g.userData.sleeveBounds={rings,indicesPerBand:around*6};
    return g;
}

// Only the first part of the forearm normally reaches the windscreen. The
// parent frame is uniformly scaled about the eye, so the lower frustum
// plane can be tested directly in the wrist basis. Keep the entire band
// crossing the edge, including its out-of-view ring and original normals.
export function fitSleeve(geometry,position,basis){
    const {rings,indicesPerBand}=geometry.userData.sleeveBounds;
    const slope=425/900, e=basis.elements;
    const start=position.y-slope*position.z;
    const radial=Math.hypot(e[1]-slope*e[2],e[5]-slope*e[6]);
    const along=e[9]-slope*e[10];
    let last=rings.length-2;
    while(last>=0 && start+along*rings[last]+radial*rings[last+1]<-1)last-=2;
    geometry.setDrawRange(0,Math.min(geometry.index.count,(last/2+1)*indicesPerBand));
}

// Two finishes in one draw: matt woven cloth and polished leather, both with a
// blocky grain at the pixel scale of the painted panels. Surfaces turning away
// from the pilot darken to an inked contour, which keeps the fingers apart.
export function gloveMaterial({leather=0x26344c,worn=0x6b7c95,stitch=0xd2d4cb}={}){
    const m=new T.MeshPhongMaterial({color:0xffffff,vertexColors:true,shininess:20,specular:0x66768c});
    m.onBeforeCompile=s=>{
        Object.assign(s.uniforms,{hide:{value:new T.Color(leather)},worn:{value:new T.Color(worn)},stitch:{value:new T.Color(stitch)}});
        s.vertexShader='attribute float open;attribute vec2 trim;varying float vOpen;varying vec2 vTrim;varying vec3 vGrain;\n'+s.vertexShader
            .replace('#include <begin_vertex>','#include <begin_vertex>\nvOpen=open;vTrim=trim;vGrain=position;');
        s.fragmentShader=`uniform vec3 hide,worn,stitch;varying float vOpen;varying vec2 vTrim;varying vec3 vGrain;
            float speck(vec3 p){p=fract(floor(p)*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
            `+s.fragmentShader
            .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
                bool panel=vTrim.x<0.;
                float fleck=speck(vGrain*.55),depth=smoothstep(.16,.86,vOpen);
                if(panel)diffuseColor.rgb=mix(hide,worn,(.12+.26*step(.76,fleck)+.17*smoothstep(-6.,-1.,vTrim.x))*depth);
                else diffuseColor.rgb*=.90+.2*fleck;
                if(vTrim.x>-3.5&&vTrim.x<-2.2&&fract(vTrim.y/6.5)<.56)diffuseColor.rgb=stitch;
                // Cloth turns under at the edge of the leather.
                diffuseColor.rgb*=1.-.45*(1.-smoothstep(.3,1.9,abs(vTrim.x-.6)));
                float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
                diffuseColor.rgb*=mix(vec3(.10,.13,.22),vec3(1.),depth)*mix(.36,1.,smoothstep(.04,.46,facing));`)
            .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\nspecularStrength=(vTrim.x<0.?.95:.10)*smoothstep(.2,.9,vOpen);');
    };
    return m;
}
