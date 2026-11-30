import * as T from 'three';
import {seededRandom} from '../random.js';
import {crucibleRock} from './crucibleRock.js';

function stonePaint(){
    const rng=seededRandom('coppercut:basalt and sulphides');
    const size=256,noise=Float32Array.from({length:64*64},()=>rng());
    function grain(x,y,scale){
        const u=x*scale/size,v=y*scale/size,a=Math.floor(u),b=Math.floor(v);
        const f=u-a,g=v-b,at=(i,j)=>noise[((i%scale+scale)%scale)+64*((j%scale+scale)%scale)];
        return (at(a,b)*(1-f)+at(a+1,b)*f)*(1-g)+(at(a,b+1)*(1-f)+at(a+1,b+1)*f)*g;
    }
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const c=canvas.getContext('2d'),img=c.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const coarse=grain(x,y,4),seam=grain(x,y,16),chip=grain(x,y,64);
        const bed=Math.sin((y+.22*x+18*coarse+9*seam)*.17);
        const crevice=Math.max(0,1-Math.abs(bed+.35)*8);
        const l=100+76*coarse+37*seam+30*chip+13*bed-39*crevice+17*(rng()-.5);
        const i=(y*size+x)*4;
        img.data[i]=l+7*coarse;img.data[i+1]=l;img.data[i+2]=l+6-13*seam;img.data[i+3]=255;
    }
    c.putImageData(img,0,0);
    for(let i=0;i<1050;i++){
        const x=rng()*size,y=rng()*size,length=1+rng()**4*19;
        c.strokeStyle=rng()>.55?'rgba(246,227,201,.33)':'rgba(31,35,39,.33)';
        c.beginPath();c.moveTo(x,y);c.lineTo(x+length,y-1.6);c.stroke();
    }
    const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

// One rock draw. Bake the light pools in the mine's own coordinates, so the
// red system sun never lights the back of a cavern. Close-up detail is tiled.
export function mineStone(group,lamps){
    const geometry=crucibleRock().geometry.toNonIndexed(),p=geometry.attributes.position;
    geometry.computeVertexNormals();
    const normal=geometry.attributes.normal,colors=[],uv=[],light=new T.Color(),direction=new T.Vector3(-.6,.65,.46).normalize();
    const pos=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3(),base=new T.Color();
    for(let i=0;i<p.count;i++){
        pos.fromBufferAttribute(p,i);n.fromBufferAttribute(normal,i);
        const {x,y,z}=pos;
        const skin=Math.hypot(x/910,y/590,z/1430);
        const outer=Math.max(0,Math.min(1,(skin-.76)*4.5));
        const sun=Math.max(0,n.dot(direction));
        const bands=.5+.5*Math.sin(y*.018+.2*Math.sin(x*.038)+z*.005);
        base.setRGB(.051+.025*bands,.068+.02*bands,.082+.021*bands);
        light.setRGB(.12+sun*.26,.135+sun*.23,.151+sun*.20);
        base.lerp(light,outer);
        for(const lamp of lamps){
            const reach=lamp.reach,dist=v.set(lamp.p[0]-x,lamp.p[1]-y,lamp.p[2]-z).length();
            if(dist>=reach)continue;
            const face=Math.max(.15,n.dot(v.multiplyScalar(1/Math.max(1,dist))));
            const pool=(1-dist/reach)**2*face*lamp.intensity;
            base.r+=pool*.71;base.g+=pool*.99;base.b+=pool*1.22;
        }
        colors.push(base.r,base.g,base.b);
        const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
        const u=ax>az?z:x,w=ay>Math.max(ax,az)?z:y;
        uv.push(u/116,w/116);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const mat=new T.MeshBasicMaterial({map:stonePaint(),vertexColors:true,fog:false});
    mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 vMineStone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMineStone=position;');
        shader.fragmentShader='varying vec3 vMineStone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec3 p=vMineStone;
            float skin=length(p/vec3(910.,590.,1430.));
            float relief=texture2D(map,vMapUv*0.27).r;
            float beds=p.y+.17*p.z+.05*p.x+12.*sin(.017*p.x+.006*p.z)+24.*relief;
            float seam=abs(fract(beds/95.)-.5)*95.;
            float pocket=smoothstep(.15,.83,sin(p.x*.008+p.z*.013)+.45*sin(p.z*.035-p.y*.011));
            float copper=(1.-smoothstep(.2,2.4,seam))*pocket*(1.-smoothstep(.83,1.,skin));
            diffuseColor.rgb+=vec3(.67,.17,.029)*copper;
            diffuseColor.rgb*=.85+.22*relief;
        `);
    };
    const mesh=new T.Mesh(geometry,mat);mesh.name='Basalt, copper seams and baked work lights';group.add(mesh);
}

export function mineSurfaceSampler(){
    const rock=new T.Mesh(crucibleRock().geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
    const ray=new T.Raycaster(),dir=new T.Vector3(),origin=new T.Vector3();
    return {
        hit(from,direction,max=2200){
            ray.set(origin.fromArray(from),dir.fromArray(direction).normalize());ray.far=max;
            return ray.intersectObject(rock,false)[0]?.point?.toArray();
        },
        dispose(){rock.material.dispose();}
    };
}
