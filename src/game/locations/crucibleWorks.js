import * as T from 'three';
import {MineKit,paint as P,decal} from './crucibleKit.js';
import {main,west,east,oreHulks,landingFrame,piratePad} from './crucibleLayout.js';
import {seededRandom} from '../random.js';

function talons(c,w,h){
    c.fillStyle='#be3d26';
    for(let i=0;i<3;i++){
        c.beginPath();c.moveTo(w*(.08+i*.19),h*.80);c.lineTo(w*(.20+i*.19),h*.31);
        c.lineTo(w*(.46+i*.19),h*.08);c.lineTo(w*(.28+i*.19),h*.48);c.closePath();c.fill();
    }
    const rng=seededRandom('red talon overspray');
    for(let i=0;i<1100;i++)c.clearRect(rng()*w,rng()*h,1+rng()*6,rng()*3);
}
function sign(c,w,h){
    c.fillStyle='#101b28';c.fillRect(0,0,w,h);
    c.fillStyle='#b98139';c.fillRect(0,0,w,5);c.fillRect(0,h-5,w,5);
    // Stencilled into the plate so the shaft sign also works offline.
    const glyphs={
        T:[31,4,4,4,4,4,4],H:[17,17,17,31,17,17,17],E:[31,16,16,30,16,16,31],
        C:[15,16,16,16,16,16,15],R:[30,17,17,30,20,18,17],U:[17,17,17,17,17,17,14],
        I:[31,4,4,4,4,4,31],B:[30,17,17,30,17,17,30],L:[16,16,16,16,16,16,31],
        0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14]
    };
    for(const [i,ch] of [...'THE CRUCIBLE 01'].entries()){
        if(ch===' ')continue;
        c.fillStyle=i<13?'#fff1c8':'#ff9220';
        glyphs[ch].forEach((row,y)=>{
            for(let x=0;x<5;x++)if(row&(16>>x))c.fillRect(28+i*48+x*8,19+y*10,8,10);
        });
    }
}

function hulk(kit,{p,yaw,scale}){
    const k=kit.at(p,[0,yaw,0],scale);
    k.box([0,0,0],[22,14,100],P.iron);k.box([0,4,36],[32,20,27],P.teal);
    k.box([0,13,35],[26,5,21],P.edge);k.box([0,7,50],[23,4,2],P.shadow);
    for(let i=-2;i<=2;i++)k.box([4*i,7,51.2],[3,2,1],i%3?P.ice:P.shadow,undefined,i%3!==0);
    for(const x of [-14,14])for(let i=0;i<3;i++){
        const z=8-i*21;k.box([x,1,z],[13,19,18],i===1?P.ochre:P.steel);
        for(const y of [-7,6])k.box([x,y,z],[14,2,19],P.shadow);
        k.box([x,12,z],[10,2,14],P.rust);
    }
    for(const x of [-10,10]){k.cylinder([x,-1,-50],[12,14,12],P.iron,[Math.PI/2,0,0]);
        k.cylinder([x,-1,-57],[9,2,9],P.shadow,[Math.PI/2,0,0]);}
    k.bar([-14,12,16],[-26,28,-10],2,P.edge);k.bar([-26,28,-10],[-26,17,-20],1,P.ochre);
}
function driftPlume(group,p,direction,length,width,color){
    const axis=new T.Vector3(...direction).normalize(),g=new T.ConeGeometry(1,1,18,1,true);
    g.translate(0,-.5,0);
    const material=new T.MeshBasicMaterial({color,transparent:true,opacity:.055,depthWrite:false,side:T.DoubleSide,
        blending:T.AdditiveBlending,fog:false});
    material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vShaftUV;')
            .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n diffuseColor.a*=pow(vShaftUV.y,1.3)*pow(sin(3.14159*vShaftUV.y),.65)*(.5+.5*pow(abs(cos(6.28318*vShaftUV.x*7.)),2.));');
        shader.vertexShader='varying vec2 vShaftUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vShaftUV=uv;');
    };
    const m=new T.Mesh(g,material);m.position.fromArray(p);m.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),axis);
    m.scale.set(width,length,width);group.add(m);return m;
}
function galleryFrames(kit,lamps,chain,sample,spacing,phone,primary=false){
    const prev=new Map();let station=0;
    for(let i=1;i<chain.length;i++){
        const a=new T.Vector3(...chain[i-1]),b=new T.Vector3(...chain[i]),dir=b.clone().sub(a).normalize();
        const side=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0)).normalize();
        const count=Math.max(1,Math.round(a.distanceTo(b)/spacing));
        for(let j=0;j<count;j++,station++){
            const mid=a.clone().lerp(b,j/count),pts=[];
            for(const angle of [-130,-87,-44,0,44,87,130]){
                const rad=angle*Math.PI/180,ray=side.clone().multiplyScalar(Math.sin(rad));ray.y=Math.cos(rad);
                const hit=sample.hit(mid.toArray(),ray.toArray(),290);
                if(!hit){prev.delete(pts.length);pts.push(null);continue;}
                const wall=new T.Vector3(...hit).addScaledVector(ray,-3).toArray();pts.push(wall);
                const k=pts.length-1;
                if((k===1||k===4) && prev.get(k)){
                    const last=prev.get(k), sag=last.map((n,k)=>(n+wall[k])/2-(k===1?7:0));
                    kit.bar(last,sag,1.3,P.shadow);kit.bar(sag,wall,1.3,P.shadow);
                }
                prev.set(k,wall);
                if(k===1||k===5){
                    const lamp=wall.map((n,i)=>n-6*ray.getComponent(i));
                    kit.box(lamp,[10,26,14],P.iron);
                    kit.box([lamp[0]-5*ray.x,lamp[1],lamp[2]],[7,15,12],
                        primary?P.amber:P.ice,undefined,true);
                    lamps.push({p:lamp,reach:primary?137:124,intensity:primary?1.55:1,warm:primary});
                }
            }
            for(let k=1;k<pts.length;k++)if(pts[k-1]&&pts[k]){
                const a=pts[k-1],b=pts[k];
                if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>spacing*1.45)continue;
                kit.bar(a,b,7,P.iron,8);
                // Face the approaching pilot on both sides of the arch.
                const point=(t,off)=>a.map((n,i)=>n+(b[i]-n)*t+dir.getComponent(i)*off);
                if(!phone||station%2===0)kit.bar(point(.03,-4),point(.97,-4),3,P.steel,3);
                if(k===2||k===5){
                    kit.bar(point(.29,0),point(.71,0),9,primary?P.ochre:P.teal,10);
                    kit.bar(point(.42,0),point(.58,0),10,primary?P.amber:P.ice,11,true);
                }
            }
        }
    }
}
export function buildMineWorks(group,metal,sampler,phone){
    const kit=new MineKit(group,metal),lamps=[],rng=seededRandom('crucible:mineworks');
    for(let i=1;i<landingFrame.length;i++){
        const [ax,ay]=landingFrame[i-1],[x,y]=landingFrame[i];
        kit.bar([ax,ay,1436],[x,y,1436],11,P.iron,16);kit.bar([ax,ay,1416],[x,y,1416],7,P.iron);
        for(let k=0;k<6;k++){
            const t=k/6,u=(k+1)/6;
            kit.bar([ax+(x-ax)*t,ay+(y-ay)*t,1416],[ax+(x-ax)*u,ay+(y-ay)*u,1436],3,P.steel);
            const along=(f,z)=>[ax+(x-ax)*f,ay+(y-ay)*f,z];
            kit.bar(along(t+.01,1437),along(u-.01,1437),13,k%3?P.ochre:P.steel,17);
            kit.bar(along(t+.04,1446),along(u-.04,1446),4,P.amber,3,true);
        }
    }
    kit.box([0,185,1437],[218,36,17],P.iron);decal(group,[0,185,1447],211,30,sign);
    // Broad buttresses follow the lip of the bore. Anchor them in the
    // asteroid, leaving the full width of the existing approach clear.
    for(const side of [-1,1]){
        for(let i=0;i<5;i++){
            const x=side*244,y=-110+i*51;
            kit.box([x,y,1422],[68,47,45],i%2?P.iron:P.steel,undefined,false,1);
            kit.box([x,y,1445],[49,29,6],P.shadow);
            for(const dy of [-7,7])kit.box([x,y+dy,1449],[35,4,3],P.amber,undefined,true);
            const hit=sampler.hit([x,y,1440],[0,0,-1],700);
            if(hit)kit.bar([x,y,1411],hit,33,P.iron);
        }
        kit.bar([side*245,94,1426],[side*140,216,1426],35,P.rust,39);
        kit.bar([side*238,104,1447],[side*149,204,1447],6,P.ice,5,true);
        kit.box([side*165,185,1418],[62,52,48],P.steel,undefined,false,1);
        lamps.push({p:[side*225,0,1380],reach:216,intensity:2.5,warm:true});
    }
    kit.box([0,211,1425],[270,18,40],P.ochre,undefined,false,2);
    for(const x of [-206,206]){
        kit.bar([x,-126,1436],[x*1.35,-172,1220],10,P.iron);
        for(let k=0;k<5;k++)kit.box([x,38-k*20,1446],[10,8,2],k%2?P.shadow:P.ochre);
        for(let i=0;i<13;i++)kit.ore([x*(1.12+rng()*.56),-155-rng()*46,1310+rng()*100],[14+rng()*19,7+rng()*14,12+rng()*24],rng()<.35?P.rust:P.slag,[rng(),rng()*4,0]);
    }
    for(const item of oreHulks)hulk(kit,item);
    galleryFrames(kit,lamps,[[0,0,1370],[0,0,1040],[0,0,740],[0,8,390]],sampler,135,phone,true);
    galleryFrames(kit,lamps,west,sampler,148,phone);
    galleryFrames(kit,lamps,east,sampler,148,phone);
    galleryFrames(kit,lamps,main.slice(5),sampler,151,phone,true);
    // Lamp masts bracket the working floor. Their pools are baked on the rock.
    for(const [x,z] of [[-255,176],[260,174],[-220,-215],[245,-208]]){
        const floor=sampler.hit([x,0,z],[0,-1,0],350);if(!floor)continue;
        const y=floor[1],dx=x>0?-1:1;
        kit.box([x,y+3,z],[17,8,17],P.iron);kit.box([x,y+33,z],[4,62,4],P.steel);
        kit.bar([x,y+52,z],[x+dx*17,y+65,z],3,P.ochre);
        kit.box([x+dx*15,y+64,z],[17,6,10],P.iron);kit.box([x+dx*15,y+61,z],[16,2,9],P.ice,undefined,true);
        lamps.push({p:[x+dx*14,y+51,z],reach:204,intensity:1.55});
    }
    const [px,py,pz]=piratePad.p;
    kit.box(piratePad.p,piratePad.size,P.iron);
    kit.box([px,py+3,pz],[91,.42,64],P.shadow);
    for(const side of [-1,1]){
        for(let i=-3;i<=3;i++)kit.box([px+side*54,py+2.7,pz+i*11],[4,2,8],i%2?P.amber:P.rust,undefined,i%2!==0);
        kit.box([px,py+3,pz+side*37],[90,1,6],P.ochre,undefined,false,2);
    }
    lamps.push({p:[px,py+4,pz],reach:124,intensity:1.26,warm:true});
    for(const side of [-1,1]){
        kit.box([px+side*51,py+4,pz],[2,1.2,75],P.ochre);
        for(const z of [-32,32])kit.box([px+side*48,py+5,pz+z],[5,2,5],P.amber,undefined,true);
        for(const z of [-26,26]){
            const corner=[px+side*46,py,pz+z];
            const foot=sampler.hit(corner,[0,-1,0],160);
            if(foot){
                kit.bar(corner,foot,6,P.steel);
                kit.box(foot,[14,10,14],P.iron);
            }
        }
    }
    decal(group,[px,py+3.3,pz],82,58,talons,[-Math.PI/2,0,0]);
    kit.box([px-48,py+19,pz-25],[6,33,6],P.rust);
    kit.bar([px-48,py+34,pz-24],[px-20,py+18,pz-34],1.3,P.shadow);
    for(let i=0;i<5;i++)kit.box([px-45+i*5,py+32-i*2.7,pz-25-i*1.9],[2,3,2],i%2?P.amber:P.ice,undefined,true);
    for(let i=0;i<5;i++)kit.box([px-24+i*9,py+7,pz-31],[8,6,8],i%2?P.teal:P.rust);
    const signWall=sampler.hit([-280,42,128],[-1,0,0],300);
    if(signWall)decal(group,[signWall[0]+3,signWall[1],signWall[2]],65,42,talons,[0,Math.PI/2,0]);
    driftPlume(group,[22,87,1310],[-.04,-.16,-1],660,95,0xbfe6f3);
    driftPlume(group,[126,42,-1260],[-.05,-.10,1],380,44,0xa3c9df);
    const gas=driftPlume(group,[142,2,-1402],[.05,.14,-1],345,79,0xc0c7bb);
    return {lamps,gas,kit};
}
