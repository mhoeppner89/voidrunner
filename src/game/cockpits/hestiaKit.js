// Fabrication coordinates: X starboard, Y down, Z forward. The reference
// drawing projects at 900 units. Dimensions on nearer parts are physical.
import * as T from 'three';
export const at=(x,y,d)=>[(x-925.5)*d/900,(y-425)*d/900,d];
export const V=([x,y,z])=>new T.Vector3(x,-y,-z);
const palette=new Map();
const color=c=>{
    if(!palette.has(c))palette.set(c,new T.Color(c));
    return palette.get(c);
};
export const iron=0x253246, shadow=0x0b121e, alloy=0x576a7f, rim=0x9cadb5, ochre=0xc67c2b;
const normal=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
export class Parts {
    positions=[];colors=[];lights=[];uv=[];
    face(points,c,light=0,shade=1){
        const p=points[0],q=points[1],r=points[2];
        a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
        b.set(r[0]-p[0],r[1]-p[1],r[2]-p[2]);
        normal.crossVectors(a,b);
        const nx=Math.abs(normal.x),ny=Math.abs(normal.y),nz=Math.abs(normal.z);
        const col=color(c);
        for(let i=1;i<points.length-1;i++){
            for(const v of [p,points[i],points[i+1]]){
                this.positions.push(v[0],-v[1],-v[2]);
                this.colors.push(col.r*shade,col.g*shade,col.b*shade);
                this.lights.push(light);
                this.uv.push((nx>nz&&nx>ny?v[2]:v[0])/168,(ny>nx&&ny>nz?v[2]:v[1])/168);
            }
        }
    }
    join(front,back,c,shade=1,light=0){
        for(let i=0;i<front.length;i++){
            const j=(i+1)%front.length;
            this.face([front[i],front[j],back[j],back[i]],c,light,shade);
        }
    }
    // A clipped rectangle with a machined lip. The front rim is a real
    // chamfer, so highlights move across the corners with the pilot's eye.
    plate(x,y,w,h,d,c,corner=3,lip=2,depth=8,light=0){
        const ring=(inset,z)=>{
            const X=x+inset,Y=y+inset,R=x+w-inset,B=y+h-inset,k=Math.max(.00001,Math.min(corner-inset*.43,(R-X)*.47,(B-Y)*.47));
            return [[X+k,Y,z],[R-k,Y,z],[R,Y+k,z],[R,B-k,z],[R-k,B,z],[X+k,B,z],[X,B-k,z],[X,Y+k,z]];
        };
        const t=Math.min(lip,w*.22,h*.22);
        const front=ring(t,d);
        this.face(front,c,light);
        if(t>0)this.join(front,ring(0,d+t),c,1.52,light);
        if(depth>t)this.join(ring(0,d+t),ring(0,d+depth),c,.44);
    }
    panel(x,y,w,h,d,...args){
        const [X,Y]=at(x,y,d);
        this.plate(X,Y,w*d/900,h*d/900,d,...args);
    }
    tube(from,to,r1,c,r2=r1,sides=8,light=0){
        const start=V(from),axis=V(to).sub(start).normalize();
        const u=new T.Vector3(0,0,1);
        if(Math.abs(axis.z)>.94)u.set(0,1,0);
        u.cross(axis).normalize();
        const v=axis.clone().cross(u);
        const near=[],far=[];
        for(let i=0;i<sides;i++){
            const theta=i*2*Math.PI/sides;
            const r=u.clone().multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta));
            near.push([from[0]+r.x*r1,from[1]-r.y*r1,from[2]-r.z*r1]);
            far.push([to[0]+r.x*r2,to[1]-r.y*r2,to[2]-r.z*r2]);
        }
        this.join(near,far,c,1,light);
        this.face(near,c,light);this.face(far.reverse(),c,light);
    }
    // A ring loft for soft sleeves, the palm, fingertip pads and bellows.
    loft(rows,c,n=12){
        let prev;
        for(const [x,y,z,w,h,tilt=0] of rows){
            const row=[];
            for(let i=0;i<n;i++){
                const t=i*2*Math.PI/n,s=Math.sin(t),a=Math.cos(t);
                row.push([x+w*a,y+tilt*a,z+s*h]);
            }
            if(prev)this.join(prev,row,c);
            else this.face([...row].reverse(),c);
            prev=row;
        }
        this.face(prev,c);
    }
    mesh(name,material){
        const g=new T.BufferGeometry();
        for(const [attr,array,size] of [['position',this.positions,3],['color',this.colors,3],['uv',this.uv,2],['glow',this.lights,1]])
            g.setAttribute(attr,new T.Float32BufferAttribute(array,size));
        g.computeVertexNormals();
        const m=new T.Mesh(g,material);m.name=name;
        return m;
    }
}
// Fine blueing, machining streaks and chipped enamel live in a single tiny
// repeating texture. It samples in part coordinates so wear never swims.
export function enamel(){
    let seed=501;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const bytes=new Uint8Array(256*256);
    for(let i=0;i<bytes.length;i++)bytes[i]=142+random()*65;
    for(let i=0;i<425;i++){
        const start=Math.floor(random()*65536),len=random()**4*23+1;
        const tint=random()<.55?63:255;
        for(let j=0;j<len;j++)bytes[(start+j+256*Math.floor(j*.18))%65536]=tint;
    }
    const texture=new T.DataTexture(bytes,256,256,T.RedFormat);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.magFilter=T.NearestFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
    const m=new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:28,specular:0x424859});
    m.userData.patina=texture;
    m.onBeforeCompile=shader=>{
        shader.uniforms.patina={value:texture};
        shader.vertexShader='attribute float glow; varying float lit; varying vec2 metalUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lit=glow; metalUv=uv;');
        shader.fragmentShader='uniform sampler2D patina; varying float lit; varying vec2 metalUv;\n'+shader.fragmentShader
            .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb *= 1.42*texture2D(patina,metalUv).r;')
            // A matte rubber grip and burnished metal share the same draw.
            .replace('#include <specularmap_fragment>',`#include <specularmap_fragment>
                specularStrength*=mix(.12,1.,smoothstep(.025,.19,diffuseColor.g));`)
            .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=lit*diffuseColor.rgb;');
    };
    return m;
}
