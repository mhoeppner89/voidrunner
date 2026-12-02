import * as T from '../../../vendor/three.module.min.js';
import {rockDistance} from './crucibleLayout.js';

// Surface nets. A mixed cell contributes one vertex averaged over its edge
// crossings. Each sign-changing lattice edge joins the four adjacent cells.
let cache;
export function crucibleRock(){
    if(cache)return cache;
    const step=72,nx=31,ny=21,nz=45, row=nx,slab=nx*ny;
    const values=new Float32Array(nx*ny*nz), vertices=[],faces=[],tiles=new Map();
    const ids=new Int32Array(values.length).fill(-1);
    const local=(k,n)=>(k-(n-1)/2)*step;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)
        values[x+y*row+z*slab]=rockDistance(local(x,nx),local(y,ny),local(z,nz));
    const stride=[1,row,slab];
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
        const base=x+y*row+z*slab, p=[0,0,0];let cuts=0;
        for(let c=0;c<8;c++){
            const cx=c&1, cy=(c>>1)&1, cz=c>>2, corner=base+cx+cy*row+cz*slab;
            for(let axis=0;axis<3;axis++){
                if(c&(1<<axis))continue;
                const a=values[corner],b=values[corner+stride[axis]];
                if((a<0)===(b<0))continue;
                p[0]+=cx;p[1]+=cy;p[2]+=cz;p[axis]+=a/(a-b);cuts++;
            }
        }
        if(!cuts)continue;
        ids[base]=vertices.length/3;
        vertices.push(local(x,nx)+p[0]*step/cuts,local(y,ny)+p[1]*step/cuts,local(z,nz)+p[2]*step/cuts);
        for(let axis=0;axis<3;axis++){
            if((values[base]<0)===(values[base+stride[axis]]<0))continue;
            const u=stride[(axis+1)%3],v=stride[(axis+2)%3];
            const a=ids[base],b=ids[base-u],c=ids[base-u-v],d=ids[base-v];
            const indices=values[base]<0?[a,b,c,a,c,d]:[a,d,c,a,c,b];
            faces.push(...indices);
            const key=[x>>2,y>>2,z>>2].join(',');
            if(!tiles.has(key))tiles.set(key,[]);
            tiles.get(key).push(...indices);
        }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(faces);geometry.computeVertexNormals();
    const obstacles=[];
    for(const [key,indices] of tiles){
        const points=new Float32Array(indices.length*3);
        indices.forEach((v,i)=>{for(let k=0;k<3;k++)points[3*i+k]=vertices[3*v+k];});
        const bounds=new T.Box3().setFromArray(points),center=bounds.getCenter(new T.Vector3()),half=bounds.getSize(new T.Vector3()).multiplyScalar(.5);
        for(let i=0;i<points.length;i+=3){points[i]-=center.x;points[i+1]-=center.y;points[i+2]-=center.z;}
        const radius=half.length();
        obstacles.push({id:'crucible-rock-'+key,x:center.x,y:center.y,z:center.z,radius,maxReach:radius,losRadius:radius,collisionRadius:radius,
            shape:'wreck-mesh',mineSurface:true,surfaceOnly:true,minReach:0,meshVerts:points,meshIndices:Uint16Array.from(indices,(_,i)=>i),
            box:{hx:half.x,hy:half.y,hz:half.z,qx:0,qy:0,qz:0,qw:1}});
    }
    return cache={geometry,obstacles};
}
