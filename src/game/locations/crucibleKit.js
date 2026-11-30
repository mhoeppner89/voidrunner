// Fixed mine fixtures are painted and batched at construction. Separate
// batches for a moving assembly let the simulation rotate the complete kit.
import * as T from 'three';
import {seededRandom} from '../random.js';

export const paint={iron:0x34424b,shadow:0x202c34,steel:0x70858a,edge:0xa3a99b,teal:0x477579,
    ochre:0xd08b41,rust:0x965139,slag:0x514139,red:0xa63529,white:0xd6e8df,ice:0xa8efff,amber:0xffa442};
const box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,12,1),ore=new T.IcosahedronGeometry(.5,0);
const up=new T.Vector3(0,1,0),point=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3();
const object=new T.Object3D(),tint=new T.Color(),end=new T.Vector3();

export function paintTexture(){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    const c=canvas.getContext('2d'),rng=seededRandom('coppercut:metal plates');
    c.fillStyle='#dfdfdf';c.fillRect(0,0,128,128);
    for(let i=0;i<800;i++){
        c.fillStyle=rng()>.5?'rgba(246,242,222,.25)':'rgba(36,25,17,.15)';
        c.fillRect(rng()*128,rng()*128,1+rng()*7,1);
    }
    c.fillStyle='#777b7a';c.fillRect(0,0,2,128);c.fillRect(0,0,128,2);
    c.fillStyle='#faf3e6';c.fillRect(2,2,1,125);c.fillRect(2,2,125,1);
    for(const x of [6,121])for(const y of [6,121]){
        c.fillStyle='#6b6d6a';c.fillRect(x,y,3,3);c.fillStyle='#f8eddc';c.fillRect(x,y,2,1);
    }
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}

export class MineKit {
    constructor(group,metal){
        this.group=group;this.metal=metal;
        this.parts=[this.batch(),this.batch()];
    }
    batch(){return {p:[],n:[],uv:[],c:[],idx:[]};}
    piece(shape,position,size,color,rotation,lit=false){
        object.position.fromArray(position);object.scale.fromArray(size);
        if(rotation?.isQuaternion)object.quaternion.copy(rotation);
        else object.rotation.set(...(rotation??[0,0,0]));
        object.updateMatrix();normalMatrix.getNormalMatrix(object.matrix);
        const b=this.parts[lit?1:0],base=b.p.length/3,attr=shape.attributes;
        tint.setHex(color);
        for(let i=0;i<attr.position.count;i++){
            point.fromBufferAttribute(attr.position,i).applyMatrix4(object.matrix);
            normal.fromBufferAttribute(attr.normal,i).applyMatrix3(normalMatrix).normalize();
            const light=lit?1.8:.48+.38*Math.max(0,normal.y)+.24*Math.max(0,-normal.x)+.16*Math.max(0,normal.z);
            b.p.push(point.x,point.y,point.z);b.n.push(normal.x,normal.y,normal.z);
            b.c.push(tint.r*light,tint.g*light,tint.b*light);
            b.uv.push(attr.uv?.getX(i)??0,attr.uv?.getY(i)??0);
        }
        if(shape.index)for(const idx of shape.index.array)b.idx.push(base+idx);
        else for(let i=0;i<attr.position.count;i++)b.idx.push(base+i);
    }
    box(p,s,c,r,lit){this.piece(box,p,s,c,r,lit);}
    cylinder(p,s,c,r){this.piece(cylinder,p,s,c,r);}
    ore(p,s,c,r){this.piece(ore,p,s,c,r);}
    bar(a,b,width,color,depth=width,lit=false){
        end.fromArray(b).sub(point.fromArray(a));const length=end.length();
        const q=new T.Quaternion().setFromUnitVectors(up,end.normalize());
        this.box([(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[width,length,depth],color,q,lit);
    }
    finish(){
        this.parts.forEach((b,i)=>{
            if(!b.idx.length)return;
            const g=new T.BufferGeometry();
            for(const [name,array,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3]])
                g.setAttribute(name,new T.Float32BufferAttribute(array,size));
            g.setIndex(b.idx);g.computeBoundingSphere();
            this.group.add(new T.Mesh(g,i?new T.MeshBasicMaterial({vertexColors:true,fog:false}):this.metal));
        });
    }
}
export function decal(group,p,w,h,draw,rotation=[0,0,0]){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=Math.round(768*h/w);
    draw(canvas.getContext('2d'),canvas.width,canvas.height);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}));
    mesh.position.fromArray(p);mesh.rotation.set(...rotation);group.add(mesh);return mesh;
}
