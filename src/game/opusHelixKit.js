// Building blocks for the two walkable-looking Helix rooms: a merged geometry
// builder, a baked light volume, one painterly surface shader, a floor mirror
// and instanced glow cards. Metres, Y up, +Z toward the viewer.
import * as THREE from 'three';
import {CRAFT_UNIFORMS,GUIDE_GLSL,CRAFT_GLSL,CRAFT_SURFACE,CRAFT_WASH,CRAFT_AIR,CRAFT_SLOTS,openingMask} from './roomCraftLight.js';

const TAU=Math.PI*2, {sin,cos,min,max,abs,hypot,floor,sqrt}=Math;
export const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export function rng(seed){
    let s=seed>>>0||1;
    return ()=>((s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^=s>>>14)>>>0)/4294967296));
}
export function random(seed){
    let a=seed>>>0;
    return (lo=0,hi=1)=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return lo+(hi-lo)*(((t^t>>>14)>>>0)/4294967296);};
}

// Surface kinds understood by the shader.
export const K=Object.freeze({metal:0,wood:1,brass:2,cloth:3,leather:4,skin:5,hair:6,glass:7,glow:8,screen:9,deck:10,liquid:11,rock:12,sky:13,flap:15,field:16});
// Animation channels for anything that emits light.
export const A=Object.freeze({still:0,flame:1,neon:2,beacon:3,chase:4,bars:5,pulse:6,blink:7});
export const paint=(hex,kind=0,gloss=.3,emit=0,anim=0,wear=.4)=>({r:hex>>16&255,g:hex>>8&255,b:hex&255,k:kind,s:gloss,e:emit,a:anim,w:wear});
export const tint=(p,f)=>({...p,r:min(255,p.r*f),g:min(255,p.g*f),b:min(255,p.b*f)});

const v0=new THREE.Vector3(),v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),e0=new THREE.Euler(),q0=new THREE.Quaternion(),s0=new THREE.Vector3(),m0=new THREE.Matrix4();

// Grow scenery in fixed blocks. A large room has over 100,000 vertices.
// Keep full precision for winding and for fitting clothes to a moving body.
// UVs, colours and finishes can go straight into their final formats.
const pageSize=512, indexPageSize=6*pageSize;
function vertexPage(){
    const buffer=new ArrayBuffer(pageSize*68);
    return {
        pos:new Float64Array(buffer,0,pageSize*3),
        nor:new Float64Array(buffer,pageSize*24,pageSize*3),
        uv:new Float32Array(buffer,pageSize*48,pageSize*3),
        col:new Uint8Array(buffer,pageSize*60,pageSize*4),
        mat:new Uint8Array(buffer,pageSize*64,pageSize*4)
    };
}
export class Build {
    constructor(seed=7,detail=1){
        this.detail=detail;
        this.pages=[];this.count=0;this.indexPages=[];this.indexCount=0;this.lightLift=0;
        this.solids=[];this.occlude=true;this.m=new THREE.Matrix4();this.nm=new THREE.Matrix3();
        this.rand=random(seed);this.seed=0;
    }
    // Run fn with a nested transform.
    at(x,y,z,fn,ry=0,rx=0,rz=0,s=1){
        const old=this.m.clone(),on=this.nm.clone();
        m0.compose(v0.set(x,y,z),q0.setFromEuler(e0.set(rx,ry,rz,'YXZ')),typeof s==='number'?s0.set(s,s,s):s0.set(...s));
        this.m.multiply(m0);this.nm.getNormalMatrix(this.m);
        fn(this);
        this.m.copy(old);this.nm.copy(on);return this;
    }
    ghost(fn){const o=this.occlude;this.occlude=false;fn(this);this.occlude=o;return this;}
    v(x,y,z,nx,ny,nz,u,w,p){
        v0.set(x,y,z).applyMatrix4(this.m);v1.set(nx,ny,nz).applyMatrix3(this.nm).normalize();
        const index=this.count++,slot=index%pageSize,i=slot*3,j=slot*4;
        if(!slot)this.pages.push(this.page=vertexPage());
        const {pos,nor,uv,col,mat}=this.page;
        pos[i]=v0.x;pos[i+1]=v0.y;pos[i+2]=v0.z;
        nor[i]=v1.x*127;nor[i+1]=v1.y*127;nor[i+2]=v1.z*127;
        uv[i]=u;uv[i+1]=w;uv[i+2]=this.seed;
        col[j]=p.r;col[j+1]=p.g;col[j+2]=p.b;col[j+3]=p.s*255;
        mat[j]=p.k;mat[j+1]=p.a;mat[j+2]=min(255,p.e*20+(p.k===K.glow?0:this.lightLift));mat[j+3]=p.w*255;
        return index;
    }
    tri(a,b,c){
        const A=this.pages[floor(a/pageSize)],B=this.pages[floor(b/pageSize)],C=this.pages[floor(c/pageSize)];
        const i=(a%pageSize)*3,j=(b%pageSize)*3,k=(c%pageSize)*3;
        const ax=A.pos[i],ay=A.pos[i+1],az=A.pos[i+2],bx=B.pos[j]-ax,by=B.pos[j+1]-ay,bz=B.pos[j+2]-az,cx=C.pos[k]-ax,cy=C.pos[k+1]-ay,cz=C.pos[k+2]-az;
        const d=(by*cz-bz*cy)*(A.nor[i]+B.nor[j]+C.nor[k])+(bz*cx-bx*cz)*(A.nor[i+1]+B.nor[j+1]+C.nor[k+1])+(bx*cy-by*cx)*(A.nor[i+2]+B.nor[j+2]+C.nor[k+2]);
        if(d>=0)this.addFace(a,b,c);else this.addFace(a,c,b);
    }
    addFace(a,b,c){
        const i=this.indexCount%indexPageSize;
        if(!i)this.indexPages.push(this.indices=new Uint32Array(indexPageSize));
        this.indices[i]=a;this.indices[i+1]=b;this.indices[i+2]=c;
        this.indexCount+=3;
    }
    face(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d);}
    next(){this.seed=this.rand();}
    solid(x,y,z,hx,hy,hz,round=false,pane=false){
        if(this.occlude)this.solids.push({m:this.m.clone(),x,y,z,hx,hy,hz,round,pane});
    }
    // A box whose bevels borrow the face normals, so edges read as rounded and
    // catch a highlight for 24 vertices.
    box(x,y,z,w,h,d,p,bev=.012){
        this.next();
        const H=[w/2,h/2,d/2],C=[x,y,z],e=min(bev,.42*min(w,h,d)),id=[];
        for(let a=0;a<3;a++){
            let b=(a+1)%3,c=(a+2)%3;if(H[b]<H[c])[b,c]=[c,b];
            id[a]=[];
            for(const s of [0,1]){
                const corners=id[a][s]=[];
                for(const sb of [0,1])for(const sc of [0,1]){
                    const P=[0,0,0],N=[0,0,0];
                    P[a]=(s?1:-1)*H[a];P[b]=(sb?1:-1)*(H[b]-e);P[c]=(sc?1:-1)*(H[c]-e);N[a]=s?1:-1;
                    const key=(s<<a)|(sb<<b)|(sc<<c);
                    corners[key]=this.v(P[0]+C[0],P[1]+C[1],P[2]+C[2],N[0],N[1],N[2],P[b]+a*.37,P[c]+a*.19,p);
                }
                const k=(sb,sc)=>corners[(s<<a)|(sb<<b)|(sc<<c)];
                this.face(k(0,0),k(1,0),k(1,1),k(0,1));
            }
        }
        if(e>.0015){
            for(let c=0;c<3;c++){
                const a=(c+1)%3,b=(c+2)%3;
                for(const sa of [0,1])for(const sb of [0,1]){
                    const lo=(sa<<a)|(sb<<b),hi=lo|(1<<c);
                    this.face(id[a][sa][lo],id[a][sa][hi],id[b][sb][hi],id[b][sb][lo]);
                }
            }
            for(const sx of [0,1])for(const sy of [0,1])for(const sz of [0,1]){
                const q=sx|(sy<<1)|(sz<<2);this.tri(id[0][sx][q],id[1][sy][q],id[2][sz][q]);
            }
        }
        const dims=[w,h,d].sort((a,b)=>b-a);
        if(dims[1]>.11)this.solid(x,y,z,...H,false,p.k===K.glass);
        return this;
    }
    quad(a,b,c,d,p,flip=false,us=1,vs=1){
        this.next();
        v1.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);v2.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);
        const U=v1.length()*us,W=v2.length()*vs;v3.crossVectors(v1,v2).normalize();if(flip)v3.negate();
        const n=[v3.x,v3.y,v3.z];
        const i=this.v(...a,...n,-U/2,-W/2,p),j=this.v(...b,...n,U/2,-W/2,p),k=this.v(...c,...n,U/2,W/2,p),l=this.v(...d,...n,-U/2,W/2,p);
        this.face(i,j,k,l);return this;
    }
    // Revolved profile [[radius,height,paint?],...]. Sharp corners split.
    lathe(x,y,z,profile,seg,p,arc=TAU,start=0){
        if(this.detail<1&&seg>8)seg=max(8,Math.round(seg*this.detail));
        this.next();
        const n=profile.length,seams=[];
        for(let i=0;i<n-1;i++){
            const dr=profile[i+1][0]-profile[i][0],dy=profile[i+1][1]-profile[i][1],l=hypot(dr,dy)||1;
            seams.push([dy/l,-dr/l,l]);
        }
        let run=0;
        for(let i=0;i<n-1;i++){
            const s=seams[i],q=profile[i+1][2]??profile[i][2]??p,rows=[];
            for(const e of [0,1]){
                const o=seams[i+(e?1:-1)],[r,h]=profile[i+e];
                let nr=s[0],ny=s[1];
                if(o&&s[0]*o[0]+s[1]*o[1]>.62){nr+=o[0];ny+=o[1];const l=hypot(nr,ny);nr/=l;ny/=l;}
                const row=[];
                for(let j=0;j<=seg;j++){
                    const a=start+arc*j/seg,ca=cos(a),sa=sin(a);
                    row.push(this.v(x+sa*r,y+h,z+ca*r,sa*nr,ny,ca*nr,a*max(.04,r),run+(e?s[2]:0),q));
                }
                rows.push(row);
            }
            for(let j=0;j<seg;j++){
                if(profile[i][0]>1e-4)this.tri(rows[0][j],rows[0][j+1],rows[1][j+1]);
                if(profile[i+1][0]>1e-4)this.tri(rows[0][j],rows[1][j+1],rows[1][j]);
            }
            run+=s[2];
        }
        let R=0,lo=1e9,hi=-1e9;for(const [r,h] of profile){R=max(R,r);lo=min(lo,h);hi=max(hi,h);}
        if(R>.09&&hi-lo>.02&&arc>6)this.solid(x,y+(lo+hi)/2,z,R,(hi-lo)/2,R,true);
        return this;
    }
    cyl(x,y,z,r,h,p,seg=12,top=r){return this.lathe(x,y,z,[[0,0],[r,0],[top,h],[0,h]],seg,p);}
    ball(x,y,z,rx,ry,rz,p,seg=10){
        return this.ghost(()=>this.at(x,y,z,()=>{const k=[];for(let i=0;i<=6;i++){const a=-Math.PI/2+Math.PI*i/6;k.push([max(0,cos(a)),sin(a)]);}this.lathe(0,0,0,k,seg,p);},0,0,0,[rx,ry,rz]));
    }
    // Cylinder between two points.
    rod(a,b,r,p,seg=8,r2=r){
        return this.tube([a,b],r,seg,p,[r,r2]);
    }
    tube(points,r,seg,p,radii,flat=1,round=0){
        if(this.detail<1){seg=max(4,Math.round(seg*this.detail));if(round>2)round=max(2,Math.round(round*this.detail));}
        this.next();
        const pts=round?curve(points,round):points,n=pts.length,T=new THREE.Vector3(),N=new THREE.Vector3(),B=new THREE.Vector3(),rows=[];
        let run=0;
        for(let i=0;i<n;i++){
            const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)];
            T.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
            if(!i){N.set(abs(T.y)>.9?1:0,abs(T.y)>.9?0:1,0);}
            N.addScaledVector(T,-N.dot(T)).normalize();B.crossVectors(T,N);
            if(i)run+=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);
            let R=r;
            if(radii){const t=i/(n-1)*(radii.length-1),k=min(radii.length-2,floor(t));R=radii[k]+(radii[k+1]-radii[k])*(t-k);}
            const row=[],[x,y,z]=pts[i];
            for(let j=0;j<=seg;j++){
                const w=TAU*j/seg,c=cos(w),s=sin(w)*flat,cn=c*flat,sn=sin(w);
                row.push(this.v(x+(N.x*c+B.x*s)*R,y+(N.y*c+B.y*s)*R,z+(N.z*c+B.z*s)*R,N.x*cn+B.x*sn,N.y*cn+B.y*sn,N.z*cn+B.z*sn,run,w*R,p));
            }
            if(i)for(let j=0;j<seg;j++)this.face(rows[i-1][j],rows[i-1][j+1],row[j+1],row[j]);
            else if(R>.002){const c=this.v(x,y,z,-T.x,-T.y,-T.z,0,0,p),k=row.map((q,j)=>{const w=TAU*j/seg;return this.v(x+(N.x*cos(w)+B.x*sin(w)*flat)*R,y+(N.y*cos(w)+B.y*sin(w)*flat)*R,z+(N.z*cos(w)+B.z*sin(w)*flat)*R,-T.x,-T.y,-T.z,0,0,p);});for(let j=0;j<seg;j++)this.tri(c,k[j],k[j+1]);}
            if(i===n-1&&R>.002){const c=this.v(x,y,z,T.x,T.y,T.z,0,0,p),k=row.map((q,j)=>{const w=TAU*j/seg;return this.v(x+(N.x*cos(w)+B.x*sin(w)*flat)*R,y+(N.y*cos(w)+B.y*sin(w)*flat)*R,z+(N.z*cos(w)+B.z*sin(w)*flat)*R,T.x,T.y,T.z,0,0,p);});for(let j=0;j<seg;j++)this.tri(c,k[j],k[j+1]);}
            rows.push(row);
        }
        return this;
    }
    // Extruded outline in XY, thickness along Z.
    prism(outline,depth,p,x=0,y=0,z=0,side=p){
        this.next();
        const shape=outline.map(([a,b])=>new THREE.Vector2(a,b)),n=shape.length,tris=THREE.ShapeUtils.triangulateShape(shape,[]);
        for(const s of [1,-1]){
            const k=shape.map(q=>this.v(x+q.x,y+q.y,z+s*depth/2,0,0,s,q.x,q.y,p));
            for(const [a,b,c] of tris)this.tri(k[a],k[b],k[c]);
        }
        const ccw=THREE.ShapeUtils.area(shape)>0?1:-1;
        for(let i=0;i<n;i++){
            const a=shape[i],b=shape[(i+1)%n],l=a.distanceTo(b)||1,nx=(b.y-a.y)/l*ccw,ny=(a.x-b.x)/l*ccw;
            this.face(this.v(x+a.x,y+a.y,z-depth/2,nx,ny,0,0,0,side),this.v(x+b.x,y+b.y,z-depth/2,nx,ny,0,l,0,side),this.v(x+b.x,y+b.y,z+depth/2,nx,ny,0,l,depth,side),this.v(x+a.x,y+a.y,z+depth/2,nx,ny,0,0,depth,side));
        }
        return this;
    }
    // Free-form sheet: fn(i/nu,j/nv) -> [x,y,z,paint?]. Normals are smooth.
    sheet(nu,nv,fn,p,double=false,uvs=1){
        if(this.detail<1){nu=max(6,Math.round(nu*this.detail));nv=max(2,Math.round(nv*this.detail));}
        this.next();
        const P=[];
        for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(fn(i/nu,j/nv));
        const g=(i,j)=>P[min(nv,max(0,j))*(nu+1)+min(nu,max(0,i))];
        for(const side of double?[1,-1]:[1]){
            const base=[];
            for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
                const a=g(i+1,j),b=g(i-1,j),c=g(i,j+1),d=g(i,j-1),q=g(i,j);
                v1.set(a[0]-b[0],a[1]-b[1],a[2]-b[2]);v2.set(c[0]-d[0],c[1]-d[1],c[2]-d[2]);
                v3.crossVectors(v1,v2);if(v3.lengthSq()<1e-16)v3.set(0,1,0);v3.normalize().multiplyScalar(side);
                base.push(this.v(q[0],q[1],q[2],v3.x,v3.y,v3.z,i/nu*uvs,j/nv*uvs,q[3]??p));
            }
            for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;this.face(base[a],base[a+1],base[a+nu+2],base[a+nu+1]);}
        }
        return this;
    }
    get triangles(){return this.indexCount/3;}
    // Called after the last mesh. Animated rooms can retain their builder
    // through closures. The meshes own the finished attributes and only
    // the lighting bake still needs the solids.
    finishRoom(){
        const solids=this.solids;
        this.solids=[];
        this.page=this.indices=undefined;
        this.pages.length=this.indexPages.length=0;
        this.count=this.indexCount=0;
        return solids;
    }
    positionsFrom(start){
        const data=new Float32Array(this.count*3-start);
        for(let i=0;i<data.length;i++){
            const offset=start+i;
            data[i]=this.pages[floor(offset/(pageSize*3))].pos[offset%(pageSize*3)];
        }
        return data;
    }
    geometry(){
        const g=new THREE.BufferGeometry(),n=this.count;
        const pos=new Float32Array(n*3),nor=new Int8Array(n*4),uv=new Float32Array(n*3);
        const col=new Uint8Array(n*4),mat=new Uint8Array(n*4);
        for(let base=0;base<n;base+=pageSize){
            const page=this.pages[base/pageSize],used=min(pageSize,n-base);
            pos.set(page.pos.subarray(0,used*3),base*3);
            uv.set(page.uv.subarray(0,used*3),base*3);
            col.set(page.col.subarray(0,used*4),base*4);
            mat.set(page.mat.subarray(0,used*4),base*4);
            for(let i=0,j=base*4;i<used*3;i+=3,j+=4){
                nor[j]=page.nor[i];nor[j+1]=page.nor[i+1];nor[j+2]=page.nor[i+2];
            }
        }
        g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        g.setAttribute('normal',new THREE.BufferAttribute(nor,4,true));
        g.setAttribute('aUv',new THREE.BufferAttribute(uv,3));
        g.setAttribute('aC',new THREE.BufferAttribute(col,4,true));
        g.setAttribute('aM',new THREE.BufferAttribute(mat,4));
        const indices=n>65535?new Uint32Array(this.indexCount):new Uint16Array(this.indexCount);
        for(let i=0;i<indices.length;i+=indexPageSize){
            indices.set(this.indexPages[i/indexPageSize].subarray(0,indices.length-i),i);
        }
        g.setIndex(new THREE.BufferAttribute(indices,1));
        return g;
    }
    mesh(material,parent){
        const mesh=new THREE.Mesh(this.geometry(),material);
        mesh.matrixAutoUpdate=true;parent?.add(mesh);return mesh;
    }
}
export function curve(points,sub=6){
    const c=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');
    return c.getPoints((points.length-1)*sub).map(p=>[p.x,p.y,p.z]);
}

// ---- Baked light -----------------------------------------------------------
// Solid geometry is splatted into a coarse density grid. Each lamp is then
// traced to every open cell once, which gives soft occluded light and light
// shafts for two lookups per pixel, whatever the number of lamps. The two
// volumes hold tungsten and starlight: xyz is the light vector, w the fill.
// Keep the inner loops out of the generator. Each batch visits adjacent
// layers in the same order as the synchronous bake, including edge cells.
function roomDensity({nx,ny,nz,lo,cell},solids){
    const n=nx*ny*nz;
    const den=new Float32Array(n),p=new THREE.Vector3(),scale=new THREE.Vector3();
    for(const s of solids){
        scale.setFromMatrixScale(s.m);
        const c=[0,0,0],h=[s.hx,s.hy,s.hz],k=[scale.x,scale.y,scale.z];
        for(let a=0;a<3;a++)c[a]=max(1,Math.ceil(2*h[a]*k[a]/(cell*.5)));
        let vol=1;for(let a=0;a<3;a++)vol*=max(2*h[a]*k[a],cell*.55)/cell;
        const w=vol/(c[0]*c[1]*c[2]);
        for(let i=0;i<c[0];i++)for(let j=0;j<c[1];j++)for(let l=0;l<c[2];l++){
            const u=(i+.5)/c[0]*2-1,v=(j+.5)/c[1]*2-1,q=(l+.5)/c[2]*2-1;
            if(s.round&&u*u+q*q>1.02)continue;
            p.set(s.x+u*h[0],s.y+v*h[1],s.z+q*h[2]).applyMatrix4(s.m);
            const x=floor((p.x-lo[0])/cell),y=floor((p.y-lo[1])/cell),z=floor((p.z-lo[2])/cell);
            if(x>=0&&y>=0&&z>=0&&x<nx&&y<ny&&z<nz)den[x+nx*(y+ny*z)]+=w;
        }
    }
    for(let i=0;i<n;i++)den[i]=min(1,den[i]);
    return den;
}

function illuminate({nx,ny,nz,lo,cell,den},lamp,out,x0,x1,y0,y1,z0,z1){
    const [lx,ly,lz]=lamp.p,R=lamp.r,limit=R*R,falloff=R*R*R*R;
    const step=cell*.95,soft=(lamp.soft??.25)**2,clear=cell*(lamp.clear??.9),spill=lamp.spill??.06;
    for(let z=z0;z<z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const i=x+nx*(y+ny*z);if(den[i]>.96)continue;
        const cx=lo[0]+(x+.5)*cell,cy=lo[1]+(y+.5)*cell,cz=lo[2]+(z+.5)*cell;
        let dx=lx-cx,dy=ly-cy,dz=lz-cz;const d2=dx*dx+dy*dy+dz*dz;if(d2>limit)continue;
        const d=sqrt(d2)||.001;dx/=d;dy/=d;dz/=d;
        let e=lamp.i/(d2+soft);const f=1-d2*d2/falloff;e*=f*f;
        if(lamp.dir){
            const c=-(dx*lamp.dir[0]+dy*lamp.dir[1]+dz*lamp.dir[2]);
            e*=spill+(1-spill)*smooth(lamp.outer,lamp.inner,c);
        }
        if(e<.0015)continue;
        let T=1;
        for(let t=step*.9;t<d-clear;t+=step){
            const a=floor((cx+dx*t-lo[0])/cell),b=floor((cy+dy*t-lo[1])/cell),c=floor((cz+dz*t-lo[2])/cell);
            if(a<0||b<0||c<0||a>=nx||b>=ny||c>=nz)break;
            T*=1-den[a+nx*(b+ny*c)];if(T<.03){T=0;break;}
        }
        if(!T)continue;
        e*=T;const o=i*4;out[o]+=dx*e;out[o+1]+=dy*e;out[o+2]+=dz*e;out[o+3]+=e;
    }
}

function spreadLight({nx,ny,nz,line},src,r){
    for(const [len,stride,a,sa,b,sb] of [[nx,1,ny,nx,nz,nx*ny],[ny,nx,nx,1,nz,nx*ny],[nz,nx*ny,nx,1,ny,nx]])
        for(let i=0;i<a;i++)for(let j=0;j<b;j++){
            const o=i*sa+j*sb;let sum=0;
            for(let k=-r;k<=r;k++)sum+=src[o+min(len-1,max(0,k))*stride];
            for(let k=0;k<len;k++){line[k]=sum/(2*r+1);sum+=src[o+min(len-1,k+r+1)*stride]-src[o+max(0,k-r)*stride];}
            for(let k=0;k<len;k++)src[o+k*stride]=line[k];
        }
    return src;
}

// Let light cells bleed into walls so filtering never darkens a face.
// Accumulate the six neighbours in place, without allocating per voxel.
function bleedLight({nx,ny,nz,den},vol,threshold){
    const plane=nx*ny;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=x+nx*y+plane*z;if(den[i]<threshold)continue;
        let w=0,a=0,b=0,c=0,d=0;
        for(let face=0;face<6;face++){
            let j;
            switch(face){
                case 0: if(x+1===nx)continue; j=i+1;break;
                case 1: if(!x)continue; j=i-1;break;
                case 2: if(y+1===ny)continue; j=i+nx;break;
                case 3: if(!y)continue; j=i-nx;break;
                case 4: if(z+1===nz)continue; j=i+plane;break;
                case 5: if(!z)continue; j=i-plane;break;
            }
            const k=1.02-den[j],o=j*4;
            a+=vol[o]*k;b+=vol[o+1]*k;c+=vol[o+2]*k;d+=vol[o+3]*k;w+=k;
        }
        if(w>.05){vol[i*4]=a/w;vol[i*4+1]=b/w;vol[i*4+2]=c/w;vol[i*4+3]=d/w;}
    }
}

function bounceLight(vol,soft,near,wide,bounce,ambient){
    for(let i=0;i<soft.length;i++){
        const open=(1-near[i]*.75)*(1-min(.8,wide[i]*1.1));
        vol[i*4+3]=vol[i*4+3]*.22+(soft[i]*bounce+ambient)*open;
    }
}

function* bakeLightSteps({min:lo,max:hi,cell},solids,lights,{bounce=.5,ambient=[.02,.05]}={}){
    const nx=Math.ceil((hi[0]-lo[0])/cell),ny=Math.ceil((hi[1]-lo[1])/cell),nz=Math.ceil((hi[2]-lo[2])/cell),n=nx*ny*nz;
    const grid={nx,ny,nz,lo,cell,line:new Float32Array(max(nx,ny,nz))};
    const den=grid.den=roomDensity(grid,solids);
    const warm=new Float32Array(n*4),cool=new Float32Array(n*4);
    for(const lamp of lights){
        const [lx,ly,lz]=lamp.p,R=lamp.r;
        const x0=max(0,floor((lx-R-lo[0])/cell)),x1=min(nx-1,floor((lx+R-lo[0])/cell));
        const y0=max(0,floor((ly-R-lo[1])/cell)),y1=min(ny-1,floor((ly+R-lo[1])/cell));
        const z0=max(0,floor((lz-R-lo[2])/cell)),z1=min(nz-1,floor((lz+R-lo[2])/cell));
        if(x0>x1||y0>y1)continue;
        const layers=max(1,floor(4096/((x1-x0+1)*(y1-y0+1))));
        for(let z=z0;z<=z1;z+=layers){
            yield;
            illuminate(grid,lamp,lamp.cool?cool:warm,x0,x1,y0,y1,z,min(z+layers,z1+1));
        }
    }
    yield;
    const near=spreadLight(grid,den.slice(),1);
    yield;
    const wide=spreadLight(grid,den.slice(),3),soft=new Float32Array(n);
    for(const [channel,vol] of [warm,cool].entries()){
        yield;
        for(let i=0;i<n;i++)soft[i]=vol[i*4+3];
        spreadLight(grid,soft,2);
        yield;
        spreadLight(grid,soft,3);
        bounceLight(vol,soft,near,wide,bounce,ambient[channel]);
        yield;
        bleedLight(grid,vol,.6);
        bleedLight(grid,vol,.97);
    }
    yield;
    const texture=data=>{
        const half=new Uint16Array(data.length);for(let i=0;i<half.length;i++)half[i]=THREE.DataUtils.toHalfFloat(data[i]);
        const t=new THREE.Data3DTexture(half,nx,ny,nz);t.format=THREE.RGBAFormat;t.type=THREE.HalfFloatType;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t;
    };
    const warmTexture=texture(warm);
    yield;
    return {warm:warmTexture,cool:texture(cool),min:new THREE.Vector3(...lo),size:new THREE.Vector3(nx,ny,nz).multiplyScalar(cell),cell};
}

// Tiling wear map. R broad mottling, G directional scratches, B grain, A soft blotches.
function gritTexture(){
    const N=128,r=random(91),data=new Uint8Array(N*N*4);
    const layer=(fx,fy)=>{const g=Array.from({length:fx*fy},()=>r());return (x,y)=>{const u=x/N*fx,v=y/N*fy,i=floor(u),j=floor(v),a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b),q=(p,o)=>g[(p%fx)+(o%fy)*fx];return (q(i,j)*(1-s)+q(i+1,j)*s)*(1-t)+(q(i,j+1)*(1-s)+q(i+1,j+1)*s)*t;};};
    const a=[layer(4,4),layer(8,8),layer(16,16),layer(32,32)],s=[layer(6,64),layer(12,128),layer(3,32)],b=[layer(3,3),layer(6,6)];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const o=(x+y*N)*4;
        data[o]=255*(a[0](x,y)*.4+a[1](x,y)*.3+a[2](x,y)*.2+a[3](x,y)*.1);
        data[o+1]=255*(s[0](x,y)*.4+s[1](x,y)*.35+s[2](x,y)*.25);
        data[o+2]=255*r();data[o+3]=255*(b[0](x,y)*.62+b[1](x,y)*.38);
    }
    const t=new THREE.DataTexture(data,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

// Material IDs stay constant across a triangle. Avoid a flat varying here:
// older iPhones otherwise allocate large temporary index buffers in these
// rooms. Light intensity can blend across the vertices of a lamp.
const VERT=`
attribute vec3 aUv; attribute vec4 aC; attribute vec4 aM;
varying vec3 vP,vN,vU; varying vec4 vC,vM;
#ifdef CROWD
attribute vec4 iPose, iLook, iLeft, iRight; attribute vec3 iTint; attribute vec2 iStance;
#endif
void main(){
    vec3 p=position,n=normal; vU=aUv; vC=aC; vM=aM;
    #ifdef CROWD
    // Left and right feet take turns supporting the body. Blend along
    // the two leg segments and leave the sole flat during its stance.
    float limb=aM.y, sway=iLook.x, bob=iLook.y;
    if(limb==1.||limb==2.){
        vec4 leg=limb==1.?iLeft:iRight;
        vec2 shift=mix(leg.xy,leg.zw,clamp((p.y-.12)/.39,0.,1.));
        p.zy+=mix(shift,vec2(0.,bob),clamp((p.y-.51)/.42,0.,1.));
        // A shorter step at rest, one boot forward. Keep both soles fixed
        // when the shoulders shift towards the supporting leg.
        float side=limb==1.?1.:-1.;
        p.z+=side*iStance.x*.092*(1.-smoothstep(.12,.93,p.y));
        p.x+=side*abs(iStance.x)*.028*(1.-smoothstep(.2,.8,p.y));
    }else{
        if(limb>=3.){
            // Relax the elbow on the forward swing.
            float side=limb==3.?1.:-1.;
            float swing=side*sway;
            float bend=-max(0.,side*iStance.x)*.63*(1.-smoothstep(1.04,1.17,p.y));
            mat2 elbow=mat2(cos(bend),sin(bend),-sin(bend),cos(bend));
            p.yz=elbow*(p.yz-vec2(1.102,-.049))+vec2(1.102,-.049);
            n.yz=elbow*n.yz;
            float a=swing*.34+max(0.,-swing)*.11*smoothstep(-1.1,-.83,-p.y);
            mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
            p.yz=rot*(p.yz-vec2(1.36,0.))+vec2(1.36,0.);
            n.yz=rot*n.yz;
        }
        // Let the coat skirt follow the knee, without dragging the hem
        // through a swinging boot.
        if(limb==0.&&p.y<.94){
            float side=smoothstep(-.075,.075,p.x);
            p.z+=mix(iRight.z,iLeft.z,side)*clamp((.93-p.y)/.42,0.,1.);
        }
        // Counter-rotate shoulders and let the head look independently.
        float a=(.105*sway+.14*iStance.x)*smoothstep(.88,1.4,p.y)+iLook.w*smoothstep(1.46,1.57,p.y);
        mat2 yaw=mat2(cos(a),-sin(a),sin(a),cos(a));
        p.xz=yaw*p.xz;n.xz=yaw*n.xz;
        p.y+=bob;
    }
    // Weight over the support leg, with a small forward lean.
    p.x+=(.16*(iRight.y-iLeft.y)+iStance.y)*smoothstep(.13,.96,p.y);
    p.x-=iStance.y*.68*smoothstep(.96,1.57,p.y);
    p.z+=max(0.,p.y-.89)*(.064-.049*abs(iStance.x));
    p*=iLook.z;
    if(aM.w>250.){
        float shade=.20*smoothstep(.10,.19,abs(p.x))*(1.-smoothstep(.18,.24,abs(p.x)));
        vC.rgb=iTint*(1.-shade-.17*smoothstep(1.38,1.52,p.y));
    }
    float cy=cos(iPose.w),sy=sin(iPose.w);
    p=vec3(p.x*cy+p.z*sy,p.y,p.z*cy-p.x*sy)+iPose.xyz;n=vec3(n.x*cy+n.z*sy,n.y,n.z*cy-n.x*sy);
    vM.y=0.;
    #endif
    vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n;
    gl_Position=projectionMatrix*viewMatrix*w;
}`;

const FRAG=`
uniform sampler3D tWarm,tCool; uniform sampler2D tGrit;
uniform vec3 uLo,uInv,uWarm,uCool,uFog; uniform float uCell,uTime,uLite,uHaze,uGain,uOpen,uFar; uniform vec2 uRes;
uniform vec4 uAccP[4]; uniform vec3 uAccC[4]; uniform vec3 uSun;
varying vec3 vP,vN,vU; varying vec4 vC,vM;
${CRAFT_UNIFORMS}
${GUIDE_GLSL}
#ifdef MIRROR
uniform sampler2D tMirror; uniform float uWet;
#endif
vec3 lin(vec3 c){return c*(c*(c*.305306+.682171)+.012523);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
${CRAFT_GLSL}
float lamp(float a,float seed){
    if(a<.5)return padLamp(vP);
    if(a<1.5)return .86+.09*sin(uTime*9.+seed*40.)+.07*sin(uTime*23.7+seed*90.);
    if(a<2.5){float t=floor(uTime*14.);return hash(vec2(t,floor(seed*9.)))>.988?.35:.94+.06*sin(uTime*47.);}
    if(a<3.5)return .12+.88*smoothstep(.75,.95,sin(uTime*2.1+seed*6.28));
    if(a<4.5)return guideLamp(vP);
    if(a<5.5)return 1.;
    if(a<6.5)return .7+.3*sin(uTime*1.6+seed*6.28);
    return step(.5,fract(uTime*.8+seed));
}
vec3 stars(vec3 d){
    vec3 a=abs(d);vec2 q=a.z>a.x&&a.z>a.y?d.xy/a.z:a.x>a.y?d.zy/a.x+7.3:d.xz/a.y+3.1;
    vec3 c=mix(vec3(.001,.003,.016),vec3(.002,.012,.051),smoothstep(-.35,.5,d.y+d.x*.3));
    float neb=texture(tGrit,q*.11+.2).a*texture(tGrit,q*.27).r;
    float band=exp(-pow(d.y*2.2-d.x*.55-.12,2.)*3.);c+=(smoothstep(.10,.42,neb)*vec3(.015,.083,.22)+smoothstep(.20,.46,neb)*vec3(.082,.036,.014))*(.15+band*.56);
    for(int i=0;i<2;i++){
        float s=i==0?88.:178.;vec2 g=q*s,f=floor(g);float h=hash(f+float(i)*17.);
        if(h>.86){vec2 o=vec2(hash(f+3.1),hash(f+7.7))*.6+.2;float r=length(fract(g)-o);float b=pow(hash(f+11.),5.);
            c+=smoothstep(.16+.1*b,.0,r)*(b*4.+.12)*mix(vec3(.55,.75,1.),vec3(1.,.75,.5),hash(f+5.));}
    }
    float s=max(0.,dot(d,uSun));
    c+=vec3(1.,.72,.42)*(pow(s,9000.)*30.+pow(s,1800.)*.83+pow(s,180.)*.05+pow(s,20.)*.003);
    return c;
}
void main(){
    int k=int(vM.x+.5); vec3 V=cameraPosition-vP; float D=length(V); V/=D;
    vec3 N=normalize(vN); float gloss=vC.a,emit=vM.z/20.,seed=vU.z,wear=vM.w/255.;
    vec3 base=lin(vC.rgb),c;
    if(k==13){c=stars(-V);}
    else if(k==8){
        float f=lamp(vM.y,seed);
        if(vM.y>4.5&&vM.y<5.5){float n=floor((vU.x+.5)*wear*40.);float h=.25+.7*abs(sin(uTime*(2.+hash(vec2(n,2.))*4.)+n*1.7))*(.6+.4*sin(uTime*1.3+n));f=step(vU.y,h)*(.45+.55*step(.25,fract(vU.y*9.)));}
        float ndv=max(0.,dot(N,V));
        c=base*emit*f*(.7+.4*ndv);
        c+=(vM.y>1.5&&vM.y<2.5?.05:.012)*emit*f*ndv*ndv*ndv;
    }
    else if(k==16){
        // Containment field: a thin blue sheet, brightest where it meets the frame.
        vec2 e=abs(vU.xy);float w=texture(tGrit,vU.xy*.05+vec2(uTime*.01,uTime*.017)).r;
        c=stars(-V)+base*(.05+.16*smoothstep(.45,.7,w));
    }
    else{
        vec4 g=texture(tGrit,vU.xy*1.7+seed*7.),g2=texture(tGrit,vU.xy*.42+seed*3.);
        float wrap=0.,metal=0.,ao=1.;
        if(k==0){
            base*=.72+.5*g2.r+.12*(g.g-.5);
            base=mix(base,base*.35,smoothstep(.56,.75,g2.a)*wear*.8);
            float chip=smoothstep(.62,.72,g.r*g2.g*2.)*wear;base=mix(base,vec3(.18,.17,.17),chip*.35);metal=.3;
        }else if(k==1){
            float ring=texture(tGrit,vec2(vU.x*.16+seed,vU.y*1.35+seed*5.)).g,fine=texture(tGrit,vec2(vU.x*.7,vU.y*5.)).g;
            base*=.42+.85*ring+.28*fine;base=mix(base,base*vec3(1.25,.95,.7),g2.r*.5);gloss*=.65+.6*ring;
        }else if(k==2){
            base*=.72+.45*g2.r;base=mix(base,base*vec3(.38,.42,.42),smoothstep(.5,.72,g2.a+g.r*.18)*wear);metal=1.;gloss*=.75+.4*g.g;
        }else if(k==3){
            float w=g.b*.3+.85;base*=w*(.78+.4*g2.r);wrap=.3;
            #ifndef PERSON
            vec2 q=vU.xy*vec2(.9,.55)+seed;float f0=texture(tGrit,q).a,fx=texture(tGrit,q+vec2(.012,0.)).a,fy=texture(tGrit,q+vec2(0.,.012)).a;
            vec3 T=normalize(cross(vec3(0.,1.,.01),N)),B=cross(N,T);N=normalize(N-(T*(fx-f0)+B*(fy-f0))*4.5);
            #endif
        }else if(k==4){
            base*=.62+.75*g2.r;base=mix(base,base*1.9,smoothstep(.55,.8,g.r)*wear);wrap=.12;
        }else if(k==5){wrap=.38;}
        else if(k==6){base*=.7+.7*g.g;wrap=.2;}
        else if(k==10){
            vec2 q=vP.xz;vec2 plate=vec2(wear*4.,wear*2.);q.x+=plate.x*.5*mod(floor(q.y/plate.y),2.);
            vec2 id=floor(q/plate),e=abs(fract(q/plate)-.5)*plate;float seam=min(plate.x*.5-e.x,plate.y*.5-e.y);
            float w=max(fwidth(seam),.002);float h=hash(id+3.);
            vec4 f=texture(tGrit,vP.xz*.31),f2=texture(tGrit,vP.xz*.083);
            base*=.62+.32*h+.45*(f.r-.5)+.35*(f2.a-.5);
            gloss*=.55+.6*f2.r+.35*(f.g-.5)+.2*h;
            base*=1.-.72*smoothstep(.011+w,.006,seam);gloss*=1.-.8*smoothstep(.014+w,.008,seam);
            vec2 bolt=vec2(plate.x*.5-e.x,plate.y*.5-e.y)-.065;float bd=length(bolt);base*=1.-.45*smoothstep(.016+w*.5,.008,bd);
        }else if(k==12){
            // The rock belt catches a thin rim of sunlight above the apron.
            base*=.26+2.55*g2.r*g.r;
            N=normalize(N+(g.rgb-.5)*.44);
        }
        vec3 q=(vP+N*uCell*.8-uLo)*uInv;
        vec4 W=texture(tWarm,q),C=texture(tCool,q);
        // Beyond the hull there is only the sun.
        vec3 sl=normalize(uSun+vec3(.9,1.25,.4));vec3 od=max(max(uLo-vP,vP-uLo-1./uInv),0.);if(od.x+od.y+od.z>.9){if(uOpen>.5||wear>.99){W=vec4(sl*2.6,.02);C=vec4(0.,0.,0.,.09);}else{W=vec4(0.,.08,.1,.10);C=vec4(-.05,.34,.36,.24);}}
        float wl=length(W.xyz)+1e-4,cl=length(C.xyz)+1e-4;
        vec3 wd=W.xyz/wl,cd=C.xyz/cl;
        float nw=dot(N,wd),nc=dot(N,cd);
        float dw=wl*max(0.,(nw+wrap)/(1.+wrap)),dc=cl*max(0.,(nc+wrap)/(1.+wrap));
        float up=.62+.38*N.y;
        vec3 diff=uWarm*(dw+W.a*.62*(1.25-.25*N.y))+uCool*(dc+C.a*.72*up);
        vec3 R=reflect(-V,N);float fr=pow(1.-max(0.,dot(N,V)),4.);
        float sharp=mix(5.,110.,gloss*gloss);
        vec3 hw=normalize(V+wd),hc=normalize(V+cd);
        vec3 spec=uWarm*wl*pow(max(0.,dot(N,hw)),sharp)+uCool*cl*pow(max(0.,dot(N,hc)),sharp);
        spec*=gloss*(.25+2.2*gloss);
        // A small invented surround: lit strips overhead, a cool horizon.
        float band=texture(tGrit,vec2(R.x*.35+R.z*.21,R.y*.42)+seed*.2).a;
        float strip=smoothstep(.5,.72,band)*smoothstep(-.25,.35,R.y);
        vec3 env=uWarm*W.a*(.09+3.4*strip+1.6*smoothstep(0.,1.,dot(R,wd)))+uCool*C.a*(.5+2.4*smoothstep(.1,.9,dot(R,cd))+.8*strip);
        for(int i=0;i<4;i++){
            vec3 l=uAccP[i].xyz-vP;float d=length(l),r=uAccP[i].w;if(d>r||r<=0.)continue;
            float f=1.-d/r;f*=f;l/=d;diff+=uAccC[i]*f*max(0.,(dot(N,l)+.25)/1.25);spec+=uAccC[i]*f*pow(max(0.,dot(N,normalize(l+V))),sharp)*gloss*2.;
            env+=uAccC[i]*f*1.4*smoothstep(.1,.95,dot(R,l));
        }${CRAFT_SURFACE}
        vec3 tintSpec=mix(vec3(1.),base*2.6,metal>.9?1.:.0);
        if(k==7||k==11){
            // Bottles and lenses: bright core from the light behind, dark walls, crisp glints.
            float ndv=max(0.,dot(N,V));
            c=base*(diff*.35+env*.5)+base*emit*(.25+1.*pow(ndv,1.5));
            if(k==11){vec2 b=vec2(vU.x*26.,vU.y*26.-uTime*(1.6+seed));vec2 id=floor(b);b=fract(b)-.5;float h=hash(id);float bub=smoothstep(.34,.24,length(b-vec2(sin(uTime*3.+h*30.)*.12,0.)))*step(.72,h);c+=bub*base*emit*1.8;c*=.85+.25*sin(vU.y*7.-uTime*.7);}
            c+=spec*1.6+env*(.05+.8*fr)+vec3(1.,.8,.55)*pow(max(0.,dot(N,hw)),220.)*wl*3.;
        }
        else if(k==9||k==15){
            vec2 s=vU.xy;
            if(k==15){
                // Split-flap rows. A few letters turn at a time.
                vec2 cell=vec2(.052,.092),id=floor(s/cell),f=fract(s/cell);float row=id.y;
                float t=uTime*.35+hash(vec2(row,4.))*6.;float roll=floor(t),ph=fract(t);
                float turning=step(ph,.12+.1*hash(vec2(id.x,row)));float glyph=turning>.5?floor(uTime*16.)+id.x:roll*.2+id.x;
                float on=step(.27,hash(vec2(floor(id.x*.55)+row*3.,floor(roll*.2)+2.)));
                vec2 u=(f-.5)*vec2(1.35,1.2)+.5;vec2 px=floor(u*vec2(4.,6.));float ink=step(.42,hash(px+vec2(floor(glyph)*7.,row*13.)))*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.)*on;
                float gap=step(.06,f.x)*step(f.x,.94)*step(.05,f.y)*step(f.y,.95);
                vec3 lc=mod(row,4.)<.5?vec3(.35,.9,.85):vec3(1.,.62,.2);
                c=vec3(.012,.013,.017)*(diff*2.+.3)*(.4+.6*gap)+lc*ink*gap*emit*.55;c*=1.-.45*smoothstep(.05,.0,abs(f.y-.5));
            }else{
                float ln=floor(s.y*34.),h=hash(vec2(ln,floor(seed*50.)));float len=(.25+.7*h);
                float bar=step(fract(s.x*2.3+h*.2),len)*step(.32,fract(s.y*34.))*step(.35,hash(vec2(ln+floor(uTime*.4*h),3.)));
                float graph=smoothstep(.03,.0,abs(s.y-.05*sin(s.x*22.+uTime*1.4)*sin(s.x*7.+uTime*.6)));
                c=base*emit*(.16+.5*bar*(1.-step(.5,wear))+step(.5,wear)*(graph*.9+.12*step(.9,fract(s.x*12.))));
                c*=.86+.14*sin(vP.y*900.);
            }
            c+=env*.03+spec*.2;
        }
        else{
            c=base*diff*(1.-.55*metal);
            if(k==3||k==4||k==5||k==6){spec*=.22;env*=.45;}
            c+=(spec+env*(metal>.9?.85:gloss*(.08+.75*fr)+metal*gloss*.18))*tintSpec*(metal>.9?base*3.2+.06:vec3(1.));
            if(k==5){
                // The very broad light volume can fill both sides of a nose
                // equally. Shape its warm overhead key into two soft bands,
                // retaining the window fill and the moving specular glint.
                float key=dot(N,normalize(vec3(.60,.71,.37)+.11*V+.55*wd));
                float plane=.55*smoothstep(-.42,.22,key)+.45*smoothstep(.2,.82,key);
                vec3 light=mix(vec3(.32,.33,.48),vec3(1.52,1.42,1.37),plane);
                light+=vec3(.11,.018,-.015)*(1.-abs(2.*plane-1.));
                c=base*light*(.38+.45*min(diff,vec3(1.58)))+spec*.16;
            }
            if(k==3||k==4||k==5||k==6){
                float rim=pow(1.-max(0.,dot(N,V)),2.6);
                c+=rim*(uCool*(cl*max(0.,nc+.45)+C.a*.35)+uWarm*(wl*max(0.,nw+.35)+W.a*.25))*(k==5?.10:k==6?.16:.3)*(.35+base*2.);
            }
            #ifdef PERSON
            // On a figure the broad fill washes over both sides of a
            // sleeve. Keep the key on the shoulders, a cooler edge from
            // the hangar, and a little reflected light from the deck.
            if(k==3||k==4||k==6||k==0){
                float key=dot(N,normalize(vec3(.62,.85,.39)+.52*wd));
                float plane=.54*smoothstep(-.28,.13,key)+.46*smoothstep(.34,.79,key);
                vec3 light=mix(vec3(.21,.26,.44),vec3(1.86,1.58,1.36),plane);
                light+=max(0.,-N.y)*vec3(.22,.15,.13);
                float edge=pow(1.-clamp(dot(N,V),0.,1.),2.3);
                vec3 bounce=vec3(.095,.22,.48)*smoothstep(-.18,.77,-N.x*.76-N.z*.54+.22);
                vec3 satin=(spec+env*gloss*(.075+.6*fr))*(k==6?.86:k==3?.26:.48);
                c=base*light*(.27+.66*min(diff,vec3(1.5)))+satin;
                c+=edge*bounce*(.22+base*2.)*(.46+min(1.45,cl+C.a*2.));
            }
            #endif${CRAFT_WASH}
            if(emit>0.)c+=base*emit;
        }
        #ifdef MIRROR
        if(k==10&&uLite<.5){
            vec2 s=gl_FragCoord.xy/uRes;s.x=1.-s.x;float n=ign(gl_FragCoord.xy)-.5;
            vec2 rough=(texture(tGrit,vP.xz*.5).rg-.5)*vec2(.02,.03);vec3 m=vec3(0.);
            for(int i=0;i<5;i++){float o=(float(i)-2.+n)*.0125;vec3 t=texture(tMirror,s+rough*.5+vec2(n*.003,o)).rgb;m+=t*t*4.;}
            c+=m*.2*(.1+.8*pow(1.-max(0.,V.y),3.))*gloss*uWet;
        }
        #endif
    }
    // Blackened steel and dark fabric absorb most of the soft room fill.
    // Keep direct lights and emissive markings bright against that shadow.
    if(k!=8&&k!=13&&k!=16){
        float key=max(c.r,max(c.g,c.b));
        if(k==5)c*=1.02;
        #ifdef PERSON
        if(k==5)c*=1.10;
        else if(k==2)c*=.65;
        else if(k==3||k==4||k==6||k==0)c*=mix(.58,1.18,smoothstep(.01,.22,key));
        #endif
        else c*=mix(.26,1.35,smoothstep(.018,.36,key));
    }
    if(uLite>.5){gl_FragColor=vec4(sqrt(min(c,vec3(4.))*.25),1.);return;}
    // Light hanging in the air. The march stays inside the baked room.
    vec3 rd=-V,t2=max((uLo-cameraPosition)/rd,(uLo+1./uInv-cameraPosition)/rd);
    float L=min(D,min(t2.x,min(t2.y,t2.z))),j=ign(gl_FragCoord.xy+floor(mod(uTime*18.,8.))*0.);
    vec2 h=vec2(0.);
    for(int i=0;i<STEPS;i++){vec3 q=(cameraPosition+rd*L*(float(i)+j)/float(STEPS)-uLo)*uInv;h+=vec2(texture(tWarm,q).a,texture(tCool,q).a);}
    h*=L/float(STEPS)*uHaze*(k==13?.045:.28);
    c=c*exp(-L*uHaze*.55)+uWarm*h.x+uCool*h.y+uFog*(1.-exp(-D*uHaze*uFar*.24))*(k==13||k==16||k==12||wear>.99&&k!=8?0.:1.);
${CRAFT_AIR}
    vec2 s=gl_FragCoord.xy/uRes-.5;c*=uGain*(1.-dot(s,s)*.95);
    // Linear radiance. Flight's shared resolve handles exposure, ink and sRGB.
    gl_FragColor=vec4(max(c*1.42,vec3(0.)),1.);
}`;

// An early click finishes the same work that was started between frames.
export function finishBuild(steps){
    let result;
    do {result=steps.next();} while(!result.done);
    return result.value;
}

const slots=()=>Array.from({length:CRAFT_SLOTS},()=>new THREE.Vector4());
export function disposeVolume(volume){
    volume?.warm.dispose();volume?.cool.dispose();volume?.opening?.texture?.dispose();
}
export class Look {
    constructor({lowPower=false,roomLights,roomTextures,lightKey}={}){
        this.roomLights=roomLights;
        this.lightKey=lightKey;
        this.roomTextures=roomTextures??new Map();
        this.ownTextures=!roomTextures;
        this.lowPower=lowPower;this.grit=this.texture('grit',gritTexture);this.materials=[];
        const blank=new THREE.Data3DTexture(new Uint16Array(4),1,1,1);blank.type=THREE.HalfFloatType;blank.format=THREE.RGBAFormat;blank.needsUpdate=true;this.blank=blank;
        this.uniforms={
            tWarm:{value:blank},tCool:{value:blank},tGrit:{value:this.grit},uLo:{value:new THREE.Vector3()},uInv:{value:new THREE.Vector3(1,1,1)},uCell:{value:.2},
            uWarm:{value:new THREE.Color().setRGB(1,.56,.25)},uCool:{value:new THREE.Color().setRGB(.24,.5,1)},uFog:{value:new THREE.Color().setRGB(.004,.01,.022)},
            uTime:{value:0},uLite:{value:0},uHaze:{value:.035},uGain:{value:1},uOpen:{value:1},uFar:{value:.4},uRes:{value:new THREE.Vector2(1280,720)},
            uAccP:{value:[0,1,2,3].map(()=>new THREE.Vector4())},uAccC:{value:[0,1,2,3].map(()=>new THREE.Color(0))},uSun:{value:new THREE.Vector3(0,0,1)},
            // Ships at the berth and outside. The room's craft light owns these.
            uCraftN:{value:0},uCraftP:{value:slots()},uCraftD:{value:slots()},uCraftC:{value:Array.from({length:CRAFT_SLOTS},()=>new THREE.Color(0))},
            tGate:{value:this.grit},uGate:{value:new THREE.Vector4()},uGateN:{value:new THREE.Vector3(0,1,-1e5)},
            uGuide:{value:new THREE.Vector4(0,1,0,0)},uPad:{value:new THREE.Vector3()},
        };
        this.surface=this.material();
    }
    // Room geometry can be replaced while the player is still docked.
    // Keep immutable surfaces with the visit, including partial warmups.
    texture(key,create){
        if(!this.roomTextures.has(key))this.roomTextures.set(key,create());
        return this.roomTextures.get(key);
    }
    material(defines={},extra={}){
        const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,defines:{STEPS:this.lowPower?4:7,...(this.lowPower?{}:{CRAFT_AIR:1}),...defines},uniforms:{...this.uniforms,...extra}});
        this.materials.push(m);return m;
    }
    light(...args){finishBuild(this.lightSteps(...args));}
    *lightSteps(bounds,solids,lamps,options){
        let volume=this.roomLights?.get(this.lightKey);
        if(!volume){
            volume=yield* bakeLightSteps(bounds,solids,lamps,options);
            volume.opening=openingMask(solids,bounds.min,bounds.max);
            this.roomLights?.set(this.lightKey,volume);
        }
        const u=this.uniforms;this.volume=volume;u.tWarm.value=volume.warm;u.tCool.value=volume.cool;u.uLo.value.copy(volume.min);
        u.uInv.value.set(1/volume.size.x,1/volume.size.y,1/volume.size.z);u.uCell.value=volume.cell;
    }
    accent(i,p,range,r,g,b){this.uniforms.uAccP.value[i].set(...p,range);this.uniforms.uAccC.value[i].setRGB(r,g,b);}
    dispose(){
        if(this.ownTextures){
            for(const texture of this.roomTextures.values())texture.dispose();
            this.roomTextures.clear();
        }
        this.blank.dispose();
        if(!this.roomLights)disposeVolume(this.volume);
        for(const m of this.materials)m.dispose();
    }
}

// The polished deck samples only the rows below its far edge. Keep the
// original projection and texel grid so ripples don't shift with the camera.
const mirrorBox=new THREE.Box3();
function reflectedRows(deck,camera,height){
    const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
    if(!camera.isPerspectiveCamera||m[5]<=0||p[0]<=0||p[5]<=0)return height;
    if(!deck.geometry.boundingBox)deck.geometry.computeBoundingBox();
    mirrorBox.copy(deck.geometry.boundingBox).applyMatrix4(deck.matrixWorld);
    const top=mirrorBox.max.y-m[13];
    if(top>=0)return height;
    const depth=-mirrorBox.applyMatrix4(camera.matrixWorldInverse).min.z;
    if(depth<=0)return height;
    // At depth d the world Y offset of a projected point is
    // d * (right.y * viewX + up.y * viewY - back.y). Bound the entire
    // visible width, including camera roll and off-centre projections.
    const tilt=(1+abs(p[8]))*abs(m[1]/p[0]);
    const ndc=p[5]*(top/depth+m[9]+tilt)/m[5]-p[9];
    // MIRROR taps extend by .03125 UV plus .0075 of surface distortion.
    // Include a texel for linear filtering and another for raster rounding.
    return min(height,max(1,Math.ceil(((ndc+1)*.5+.039)*height)+2));
}

// The polished deck draws the room again from below at reduced size.
export class Mirror {
    constructor(look,mesh,{scale=.5,wet=1}={}){
        this.target=new THREE.WebGLRenderTarget(64,64,{depthBuffer:true,stencilBuffer:false});
        this.target.texture.generateMipmaps=false;this.camera=new THREE.PerspectiveCamera();this.camera.matrixAutoUpdate=false;this.camera.matrixWorldAutoUpdate=false;
        this.size=new THREE.Vector2();this.hidden=[];const u=look.uniforms;
        mesh.material=look.material({MIRROR:1},{tMirror:{value:this.target.texture},uWet:{value:wet}});
        const x=new THREE.Vector3(),y=new THREE.Vector3(),z=new THREE.Vector3(),o=new THREE.Vector3(),plane=new THREE.Plane(),clip=new THREE.Vector4(),q=new THREE.Vector4();
        let busy=false;
        // Finish the reflection before submitting the first opaque draw.
        // Switching targets mid-pass forces mobile GPUs to spill the HDR
        // colour and depth tiles, then reload them to draw the floor.
        mesh.parent.onBeforeRender=(renderer,scene,camera)=>{
            if(busy)return;
            this.sourceCamera=camera;
            const active=renderer.getRenderTarget();
            if(active)this.size.set(active.width,active.height);else renderer.getDrawingBufferSize(this.size);
            u.uRes.value.copy(this.size);
            busy=true;
            const w=max(32,Math.round(this.size.x*scale)),h=max(32,Math.round(this.size.y*scale));
            if(this.target.width!==w||this.target.height!==h)this.target.setSize(w,h);
            const rows=reflectedRows(mesh,camera,h);
            this.target.scissor.set(0,0,w,rows);
            this.target.scissorTest=rows<h;
            const c=this.camera;camera.matrixWorld.extractBasis(x,y,z);o.setFromMatrixPosition(camera.matrixWorld);
            // Mirror in y=0, then flip x so the triangle winding stays intact.
            x.set(-x.x,x.y,-x.z);y.y*=-1;z.y*=-1;o.y*=-1;
            c.matrixWorld.makeBasis(x,y,z).setPosition(o);c.matrixWorldInverse.copy(c.matrixWorld).invert();c.projectionMatrix.copy(camera.projectionMatrix);
            plane.normal.set(0,1,0);plane.constant=-.004;plane.applyMatrix4(c.matrixWorldInverse);clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
            const e=c.projectionMatrix.elements;q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
            clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
            c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
            const shown=this.shown??=[];
            for(const m of this.hidden)if(m.visible){shown.push(m);m.visible=false;}
            mesh.visible=false;
            const auto=renderer.shadowMap.autoUpdate,clear=renderer.autoClear;renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;u.uLite.value=1;
            const matrices=scene.matrixWorldAutoUpdate;
            scene.matrixWorldAutoUpdate=false;
            try{
                renderer.setRenderTarget(this.target);
                renderer.render(scene,c);
            }finally{
                renderer.setRenderTarget(active);
                scene.matrixWorldAutoUpdate=matrices;
                u.uLite.value=0;renderer.autoClear=clear;renderer.shadowMap.autoUpdate=auto;
                mesh.visible=true;for(const m of shown)m.visible=true;
                shown.length=0;
                busy=false;
            }
        };
    }
    dispose(){this.target.dispose();}
}

// Camera-facing light cards: lamp halos, dust and steam, all in one draw.
export class Glows {
    constructor(){this.items=[];}
    add(x,y,z,size,hex,power=.5,anim=0,stretch=1){this.items.push([x,y,z,size,hex,power,anim,stretch,0,0]);return this;}
    // Drifting specks. rise is metres a second over a column of the given height.
    drift(x,y,z,size,hex,power,rise,column,sway=.1){this.items.push([x,y,z,size,hex,power,rise,column,1,sway]);return this;}
    mesh(look,parent){
        const n=this.items.length,g=new THREE.InstancedBufferGeometry(),a=new Float32Array(n*4),b=new Float32Array(n*4),c=new Float32Array(n*4),col=new THREE.Color(),r=random(5);
        g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
        this.items.forEach((i,k)=>{a.set(i.slice(0,4),k*4);col.setHex(i[4],THREE.LinearSRGBColorSpace);b.set([col.r,col.g,col.b,i[5]],k*4);c.set([i[6],i[7],i[8]?1+r():0,i[8]?i[9]:r()],k*4);});
        g.setAttribute('iA',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(b,4));g.setAttribute('iC',new THREE.InstancedBufferAttribute(c,4));g.instanceCount=n;
        const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:look.uniforms,
            vertexShader:`attribute vec4 iA,iB,iC;uniform float uTime;${GUIDE_GLSL}varying vec2 vQ;varying vec4 vB;varying float vS;
            void main(){vQ=position.xy;vec3 p=iA.xyz;float f=1.,s=iA.w;vec2 k=vec2(1.);vS=0.;
            if(iC.z>.5){float seed=iC.z-1.;float t=fract(uTime*iC.x/iC.y+seed);p.y+=t*iC.y;p.x+=sin(uTime*.35+seed*40.)*iC.w+sin(uTime*.9+seed*70.)*iC.w*.3;p.z+=cos(uTime*.3+seed*50.)*iC.w;f=smoothstep(0.,.15,t)*smoothstep(1.,.55,t);if(s>.08){s*=.5+t;vS=1.;}else f*=.55+.45*sin(uTime*1.7+seed*90.);}
            else{k.y=iC.y;float a=iC.x,seed=iC.w;if(a>.5&&a<1.5)f=.86+.1*sin(uTime*9.+seed*40.)+.06*sin(uTime*23.7+seed*90.);else if(a>1.5&&a<2.5)f=.95+.05*sin(uTime*47.);else if(a>2.5&&a<3.5)f=.06+.94*smoothstep(.75,.95,sin(uTime*2.1+seed*6.28));else if(a>3.5&&a<4.5)f=guideLamp(p);else if(a>5.5&&a<6.5)f=.75+.25*sin(uTime*1.6+seed*6.28);if(a<.5)f=padLamp(p);}
            vB=vec4(iB.rgb,iB.a*f);vec4 v=viewMatrix*vec4(p,1.);v.z+=min(.25,-v.z*.05)*step(iC.z,.5);v.xy+=position.xy*s*k;gl_Position=projectionMatrix*v;}`,
            fragmentShader:`uniform float uLite;varying vec2 vQ;varying vec4 vB;varying float vS;void main(){float r=length(vQ);if(r>1.)discard;float e=1.-r;float a=mix(e*e*e*.8+pow(e,9.)*1.2,e*e*.7,vS);vec3 c=vB.rgb*a*vB.a;if(uLite>.5)gl_FragColor=vec4(c*.5,1.);else{gl_FragColor=vec4(pow(c,vec3(2.2)),1.);\n#include <colorspace_fragment>\n}}`});
        look.materials.push(m);const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=20;parent.add(mesh);return mesh;
    }
}

// Soft ground shadows under feet, furniture and hulls: [x,y,z,rx,rz,strength,yaw].
export function contacts(scene,list){
    const quad=new THREE.PlaneGeometry(2,2),g=new THREE.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);
    const at=new THREE.InstancedBufferAttribute(new Float32Array(list.length*4),4),size=new THREE.InstancedBufferAttribute(new Float32Array(list.length*3),3);
    list.forEach(([x,y,z,rx,rz=rx,a=.6,yaw=0],i)=>{at.setXYZW(i,x,y,z,yaw);size.setXYZ(i,rx,rz,a);});g.setAttribute('iAt',at);g.setAttribute('iSize',size);g.instanceCount=list.length;
    const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
        vertexShader:'attribute vec4 iAt;attribute vec3 iSize;varying vec3 vQ;void main(){vQ=vec3(position.xy,iSize.z);vec2 p=position.xy*iSize.xy;float c=cos(iAt.w),s=sin(iAt.w);gl_Position=projectionMatrix*viewMatrix*vec4(iAt.x+p.x*c+p.y*s,iAt.y+.012,iAt.z-p.x*s+p.y*c,1.);}',
        fragmentShader:'varying vec3 vQ;void main(){float r=dot(vQ.xy,vQ.xy),a=max(0.,1.-r);gl_FragColor=vec4(.004,.006,.012,a*a*vQ.z);}'}));
    mesh.material.side=THREE.DoubleSide;mesh.frustumCulled=false;mesh.renderOrder=1;scene.add(mesh);quad.dispose();return {mesh,at,size};
}
