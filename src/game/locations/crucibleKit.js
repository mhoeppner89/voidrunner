// Fixed mine fixtures are painted and batched at construction. Separate
// batches for a moving assembly let the simulation rotate the complete kit.
import * as T from 'three';
export {freightPaint as paintTexture} from './freightMetal.js';

export const paint={iron:0x354357,shadow:0x101725,steel:0x7d91a8,edge:0xd9d3bb,teal:0x387681,
    ochre:0xf69a31,rust:0xbb4924,slag:0x514139,red:0xa63529,white:0xd6e8df,ice:0x76eaff,amber:0xff9827};
const box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,12,1),ore=new T.IcosahedronGeometry(.5,0);
const up=new T.Vector3(0,1,0),point=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3();
const object=new T.Object3D(),tint=new T.Color(),end=new T.Vector3();

// The relief on the trailing face leaves a narrow, sloping cutting edge.
const tooth=box.clone();
const tip=tooth.attributes.position;
for(let i=0;i<tip.count;i++){
    if(tip.getZ(i)>0)tip.setXY(i,tip.getX(i)*.78,tip.getY(i)*.36+.24);
}
tooth.computeVertexNormals();
const roller=new T.CylinderGeometry(.5,.5,1,6,1,true);
const band=new T.CylinderGeometry(.5,.5,1,24,1,true);

export class MineKit {
    constructor(group,metal){
        this.group=group;this.metal=metal;
        this.parts=[this.batch(),this.batch()];
    }
    batch(){return {p:[],uv:[],c:[],idx:[]};}
    // Place a fixed subassembly directly into the shared mine batches.
    at(position,rotation=[0,0,0],scale=1){
        const kit=new MineKit(this.group,this.metal);
        kit.parts=this.parts;
        kit.frame=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation));
        kit.frame.scale(new T.Vector3(scale,scale,scale)).setPosition(...position);
        return kit;
    }
    piece(shape,position,size,color,rotation,lit=false,tile=0){
        object.position.fromArray(position);object.scale.fromArray(size);
        if(rotation?.isQuaternion)object.quaternion.copy(rotation);
        else object.rotation.set(...(rotation??[0,0,0]));
        object.updateMatrix();
        if(this.frame)object.matrix.premultiply(this.frame);
        normalMatrix.getNormalMatrix(object.matrix);
        const b=this.parts[lit?1:0],base=b.p.length/3,attr=shape.attributes;
        tint.setHex(color);
        for(let i=0;i<attr.position.count;i++){
            point.fromBufferAttribute(attr.position,i).applyMatrix4(object.matrix);
            normal.fromBufferAttribute(attr.normal,i).applyMatrix3(normalMatrix).normalize();
            const key=Math.max(0,.71*normal.y-.56*normal.x+.41*normal.z);
            const bounce=Math.max(0,-normal.y*.76+normal.x*.35);
            b.p.push(point.x,point.y,point.z);
            if(lit)b.c.push(3*tint.r,3*tint.g,3*tint.b);
            else{
                b.c.push(tint.r*(.28+key*1.03+bounce*.85),
                    tint.g*(.34+key*1.16+bounce*.30),tint.b*(.46+key*1.24+bounce*.09));
                const u=attr.uv.getX(i),v=attr.uv.getY(i);
                b.uv.push(((tile&1)*128+2+124*u)/256,((tile>>1)*128+2+124*v)/256);
            }
        }
        if(shape.index)for(const idx of shape.index.array)b.idx.push(base+idx);
        else for(let i=0;i<attr.position.count;i++)b.idx.push(base+i);
    }
    box(p,s,c,r,lit,tile){this.piece(box,p,s,c,r,lit,tile);}
    tooth(p,s,c,r){this.piece(tooth,p,s,c,r);}
    roller(p,s,c,r){this.piece(roller,p,s,c,r);}
    band(p,s,c,lit=false){this.piece(band,p,s,c,undefined,lit);}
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
            for(const [name,array,size] of [['position',b.p,3],['uv',b.uv,2],['color',b.c,3]])
                if(array.length)g.setAttribute(name,new T.Float32BufferAttribute(array,size));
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
