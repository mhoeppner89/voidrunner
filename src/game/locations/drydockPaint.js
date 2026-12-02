import * as T from '../../../vendor/three.module.min.js';

import {loadLocationPaint} from './locationPaint.js';

// Paint the existing faces in dock coordinates. The two moving cranes each
// retain one parent so the render pose follows the original collision sweep.
export function paintedDock(parts, parents, cube) {
    const material=new T.MeshBasicMaterial({vertexColors:true,fog:false});
    if(typeof document!=='undefined'){
        const primer=document.createElement('canvas');
        primer.width=1;primer.height=16;
        const brush=primer.getContext('2d');
        for(const [y,height,colour] of [[0,8,'#354a5b'],[8,3,'#63757a'],[11,3,'#ca9042'],[14,2,'#ffdfa9']]){
            brush.fillStyle=colour;brush.fillRect(0,y,1,height);
        }
        parents[0].userData.paintReady=loadLocationPaint(material,
            new URL('../../../assets/textures/locations/twinlift-steel.webp',import.meta.url),primer,map=>{material.map=map;});
    }
    const position=new T.Vector3(),normal=new T.Vector3(),pivot=new T.Vector3();
    const scale=new T.Vector3(),light=new T.Vector3(-.44,.78,.42).normalize();
    const triangle=new T.Triangle(),corners=[triangle.a,triangle.b,triangle.c];
    for(let crane=-1;crane<2;crane++){
        const xyz=[],rgb=[],uv=[];
        for(const part of parts.filter(p=>p.crane===crane)){
            const {vertices,indices,size,p,q}=part;
            pivot.fromArray(p);scale.fromArray(size);
            const plated=vertices || size[1]===152 || (Math.abs(p[0])<170 && p[1]>80);
            const fixture=part.color===0xffe6bc;
            const striped=crane>=0 && part.color===0xc49655;
            const [top,bottom]=fixture?[896,1024]:striped?[704,896]:plated?[0,512]:[512,704];
            const index=indices??cube.index.array;
            for(let k=0;k<index.length;k+=3){
                for(let j=0;j<3;j++){
                    const n=index[k+j];
                    if(vertices)corners[j].fromArray(vertices,n*3);
                    else corners[j].fromBufferAttribute(cube.attributes.position,n).multiply(scale);
                }
                triangle.getNormal(normal);
                // Map the longer face dimension along the rivet line.
                const axes=['x','y','z'].sort((a,b)=>Math.abs(normal[a])-Math.abs(normal[b]));
                let [u,v]=axes;
                const span={x:size[0],y:size[1],z:size[2]};
                if(span[v]>span[u])[u,v]=[v,u];
                if(plated && u==='y')[u,v]=[v,u];
                normal.applyQuaternion(q);
                let shade=.48+.50*Math.max(0,normal.dot(light));
                if(!plated && !striped && !fixture)shade*=part.color===0x455660 ? .63 : .9;
                if((part.bulkhead && normal.z>.99) || (Math.abs(p[0])<170 && p[1]<83 && p[2]>=-175))
                    shade*=.28;
                if(vertices && normal.y<-.3)shade*=.45;
                if(fixture)shade=1.5;
                for(const corner of corners){
                    position.copy(corner).applyQuaternion(q).add(pivot);
                    xyz.push(position.x,position.y,position.z);
                    rgb.push(shade,shade,shade);
                    const s=corner[u]/span[u]+.5,t=corner[v]/span[v]+.5;
                    uv.push((2+s*1020)/1024,1-(bottom-2-t*(bottom-top-4))/1024);
                }
            }
        }
        const mesh=new T.BufferGeometry();
        mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        parents[crane+1].add(new T.Mesh(mesh,material));
    }
}
