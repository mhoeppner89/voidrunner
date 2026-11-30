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
    c.fillStyle='#203036';c.fillRect(0,0,w,h);c.fillStyle='#a1b6ac';c.fillRect(0,0,w,5);
    c.fillStyle='#bb743b';c.fillRect(0,h-8,w,5);c.fillStyle='#e3ba73';
    c.beginPath();c.moveTo(18,h*.74);c.lineTo(54,h*.18);c.lineTo(91,h*.74);c.closePath();c.fill();
    c.fillStyle='#28363c';c.fillRect(43,h*.57,23,h*.22);
    c.fillStyle='#edf0df';c.font='bold 61px Arial';c.fillText('THE CRUCIBLE',106,h*.66);
    c.font='bold 19px monospace';c.fillStyle='#9dc4c4';c.fillText('COPPERCUT CONSORTIUM   /   SHAFT 01',110,h*.88);
    c.fillStyle='#e0a047';for(let j=0;j<4;j++)c.fillRect(w-64+j*12,18,6,24);
}

function hulk(group,metal,{p,yaw,scale}){
    const mount=new T.Group();mount.position.fromArray(p);mount.rotation.y=yaw;mount.scale.setScalar(scale);group.add(mount);
    const k=new MineKit(mount,metal);
    k.box([0,0,0],[22,14,100],P.iron);k.box([0,4,36],[32,20,27],P.teal);
    k.box([0,13,35],[26,5,21],P.edge);k.box([0,7,50],[23,4,2],0x526d71);
    for(const x of [-14,14])for(let i=0;i<3;i++){
        const z=8-i*21;k.box([x,1,z],[13,19,18],i===1?P.ochre:P.steel);
        for(const y of [-7,6])k.box([x,y,z],[14,2,19],P.shadow);
        k.box([x,12,z],[10,2,14],P.rust);
    }
    for(const x of [-10,10]){k.cylinder([x,-1,-50],[12,14,12],P.iron,[Math.PI/2,0,0]);
        k.cylinder([x,-1,-57],[9,2,9],P.shadow,[Math.PI/2,0,0]);}
    k.bar([-14,12,16],[-26,28,-10],2,P.edge);k.bar([-26,28,-10],[-26,17,-20],1,P.ochre);
    k.finish();
}
function driftPlume(group,p,direction,length,width,color){
    const axis=new T.Vector3(...direction).normalize(),g=new T.ConeGeometry(1,1,18,1,true);
    g.translate(0,-.5,0);
    const material=new T.MeshBasicMaterial({color,transparent:true,opacity:.055,depthWrite:false,side:T.DoubleSide,
        blending:T.AdditiveBlending,fog:false});
    material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vShaftUV;')
            .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n diffuseColor.a*=pow(vShaftUV.y,1.3)*pow(sin(3.14159*vShaftUV.y),.65)*(.5+.5*pow(cos(6.28318*vShaftUV.x*7.),2.));');
        shader.vertexShader='varying vec2 vShaftUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vShaftUV=uv;');
    };
    const m=new T.Mesh(g,material);m.position.fromArray(p);m.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),axis);
    m.scale.set(width,length,width);group.add(m);return m;
}
function galleryFrames(kit,lamps,chain,sample,spacing,phone){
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
                if(!hit){pts.push(null);continue;}
                const wall=new T.Vector3(...hit).addScaledVector(ray,-3).toArray();pts.push(wall);
                const k=pts.length-1;
                if((k===1||k===4) && prev.get(k)){
                    const last=prev.get(k), sag=last.map((n,k)=>(n+wall[k])/2-(k===1?7:0));
                    kit.bar(last,sag,1.3,P.shadow);kit.bar(sag,wall,1.3,P.shadow);
                }
                prev.set(k,wall);
                if((k===1||k===5) && (station+k)%3===0){
                    const lamp=wall.map((n,i)=>n-4*ray.getComponent(i));
                    kit.box(lamp,[7,4,12],P.shadow);kit.box([lamp[0],lamp[1]+1,lamp[2]+1],[8,2,9],P.ice,undefined,true);
                    lamps.push({p:lamp,reach:145,intensity:1.45});
                }
            }
            for(let k=1;k<pts.length;k++)if(pts[k-1]&&pts[k]){
                kit.bar(pts[k-1],pts[k],4.7,P.steel,5);
                if(!phone){
                    const from=pts[k-1].map((n,k)=>n+dir.getComponent(k)*7);
                    const to=pts[k].map((n,k)=>n+dir.getComponent(k)*7);
                    kit.bar(from,to,2.4,P.iron);kit.bar(pts[k-1],to,1.6,P.ochre);
                }
            }
        }
    }
}
export function buildMineWorks(group,metal,sampler,phone){
    const kit=new MineKit(group,metal),lamps=[],rng=seededRandom('crucible:mineworks');
    for(let i=1;i<landingFrame.length;i++){
        const [ax,ay]=landingFrame[i-1],[x,y]=landingFrame[i];
        kit.bar([ax,ay,1436],[x,y,1436],11,P.teal,16);kit.bar([ax,ay,1416],[x,y,1416],7,P.iron);
        for(let k=0;k<6;k++){
            const t=k/6,u=(k+1)/6;
            kit.bar([ax+(x-ax)*t,ay+(y-ay)*t,1416],[ax+(x-ax)*u,ay+(y-ay)*u,1436],3,P.steel);
            if(k%2===0)kit.box([ax+(x-ax)*t,ay+(y-ay)*t,1446],[4,4,3],P.amber,undefined,true);
        }
    }
    kit.box([0,185,1436],[210,31,9],P.iron);decal(group,[0,185,1441],204,29,sign);
    for(const x of [-206,206]){
        kit.bar([x,-126,1436],[x*1.35,-172,1220],10,P.iron);
        for(let k=0;k<5;k++)kit.box([x,38-k*20,1446],[10,8,2],k%2?P.shadow:P.ochre);
        for(let i=0;i<13;i++)kit.ore([x*(1.12+rng()*.56),-155-rng()*46,1310+rng()*100],[14+rng()*19,7+rng()*14,12+rng()*24],rng()<.35?P.rust:P.slag,[rng(),rng()*4,0]);
    }
    for(const item of oreHulks)hulk(group,metal,item);
    galleryFrames(kit,lamps,[[0,0,1370],[0,0,1040],[0,0,740],[0,8,390]],sampler,135,phone);
    galleryFrames(kit,lamps,west,sampler,148,phone);
    galleryFrames(kit,lamps,east,sampler,148,phone);
    galleryFrames(kit,lamps,main.slice(5),sampler,151,phone);
    // Lamp masts bracket the working floor. Their pools are baked on the rock.
    for(const [x,z] of [[-255,176],[260,174],[-220,-215],[245,-208]]){
        const floor=sampler.hit([x,0,z],[0,-1,0],350);if(!floor)continue;
        const y=floor[1],dx=x>0?-1:1;
        kit.box([x,y+3,z],[17,8,17],P.iron);kit.box([x,y+33,z],[4,62,4],P.steel);
        kit.bar([x,y+52,z],[x+dx*17,y+65,z],3,P.ochre);
        kit.box([x+dx*15,y+64,z],[17,6,10],P.iron);kit.box([x+dx*15,y+61,z],[16,2,9],P.ice,undefined,true);
        lamps.push({p:[x+dx*14,y+51,z],reach:216,intensity:2.6});
    }
    const [px,py,pz]=piratePad.p;
    kit.box(piratePad.p,piratePad.size,P.iron);
    for(const side of [-1,1]){
        kit.box([px+side*51,py+4,pz],[2,1.2,75],P.ochre);
        for(const z of [-32,32])kit.box([px+side*48,py+5,pz+z],[5,2,5],P.amber,undefined,true);
        kit.box([px+side*46,py-11,pz],[6,22,6],P.shadow);
    }
    decal(group,[px,py+3.3,pz],82,58,talons,[-Math.PI/2,0,0]);
    kit.box([px-48,py+19,pz-25],[6,33,6],P.rust);
    kit.bar([px-48,py+34,pz-24],[px-20,py+18,pz-34],1.3,P.shadow);
    for(let i=0;i<5;i++)kit.box([px-45+i*5,py+32-i*2.7,pz-25-i*1.9],[2,3,2],i%2?P.amber:P.ice,undefined,true);
    for(let i=0;i<5;i++)kit.box([px-24+i*9,py+7,pz-31],[8,6,8],i%2?P.teal:P.rust);
    const signWall=sampler.hit([-280,42,128],[-1,0,0],300);
    if(signWall)decal(group,[signWall[0]+3,signWall[1],signWall[2]],65,42,talons,[0,Math.PI/2,0]);
    kit.finish();
    driftPlume(group,[22,87,1310],[-.04,-.16,-1],660,95,0xbfe6f3);
    driftPlume(group,[126,42,-1260],[-.05,-.10,1],380,44,0xa3c9df);
    const gas=driftPlume(group,[142,2,-1402],[.05,.14,-1],345,79,0xc0c7bb);
    return {lamps,gas};
}
