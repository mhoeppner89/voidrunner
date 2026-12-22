import * as THREE from 'three';
import {seededRandom} from './random.js';

// Local charts use surface normals as coordinates. Project the four polar
// regions onto XZ, and Crownlight's equatorial archipelago onto ZY.
export const colonies={
    'crownlight:crownlight':{center:[.219,-.175],span:.66,colour:[1,.57,.24],paint:ports},
    'siltbank:siltbank':{center:[.1,.18],span:1.24,colour:[1,.39,.09],paint:foundries},
    'serein:serein':{center:[.19,.055],span:.94,colour:[.51,.91,1],paint:labs},
    'boreal:boreal':{center:[0,0],span:1.24,colour:[.42,.74,1],paint:iceMines},
    'thalassa:rimewall':{center:[.23,.06],span:.86,colour:[1,.58,.21],paint:villages},
};

// Paint once, in one channel. Only the patterns inside global population
// masks repeat. Local charts have an unlit border and no wraparound.
export function lampMap(id,surface){
    const region=colonies[id],size=region?(region.span>1?1024:768):512,mask=size-1;
    const pixels=new Uint8Array(size*size),random=seededRandom(id+'-night-shift');
    function lamp(x,y,energy){
        const ix=Math.round(x),iy=Math.round(y);
        if(region&&(ix<3||iy<3||ix>=size-3||iy>=size-3))return;
        for(let v=iy-1;v<=iy+1;v++)for(let u=ix-1;u<=ix+1;u++){
            const i=region?u+v*size:(u&mask)+(v&mask)*size;
            const falloff=Math.max(0,1-((x-u)**2+(y-v)**2)*.49);
            pixels[i]=Math.max(pixels[i],energy*falloff*falloff);
        }
    }
    function road([x,y],[u,v],spacing=2,power=175,bend=0){
        const dx=u-x,dy=v-y,n=Math.ceil(Math.hypot(dx,dy)/spacing);
        for(let i=0;i<n;i++){
            const t=i/n,b=bend*Math.sin(t*Math.PI);
            lamp(x+t*dx-b*dy,y+t*dy+b*dx,power*(.54+.46*random()));
        }
    }
    // A group of buildings with a floodlit yard. Smaller, dimmer lights
    // scatter around the grid and the brightest lights mark its entrance.
    function block([x,y],a,cols,rows,scatter=0){
        const c=Math.cos(a),s=Math.sin(a);
        for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
            if(random()<.18)continue;
            lamp(x+2.25*i*c-3*j*s,y+2.25*i*s+3*j*c,100+155*random());
        }
        for(let i=0;i<scatter;i++)lamp(x+(random()-random())*20,y+(random()-random())*18,60+130*random());
        lamp(x,y,255);lamp(x+c,y+s,255);
    }
    const point=(x,y)=>[(.5+(x-region.center[0])/region.span)*size,(.5+(y-region.center[1])/region.span)*size];
    const paint=region?.paint??(id==='vesper'?mines:id==='azure'?farmland:metro);
    paint({random,size,lamp,road,block,point,surface});
    const map=new THREE.DataTexture(pixels,size,size,THREE.RedFormat);
    if(!region)map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.magFilter=THREE.LinearFilter;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
    return map;
}

function mines({random,size,lamp}){
    for(let i=0;i<285;i++){
        const x=random()*size,y=random()*size, angle=random()*Math.PI*2;
        const dx=Math.cos(angle),dy=Math.sin(angle);
        const light=(a,b,power)=>lamp(x+a*dx-b*dy,y+a*dy+b*dx,power);
        const length=11+random()*30,bend=random()*12-6;
        // A lit access road with short rows of work lights on either side.
        for(let a=0;a<length;a+=1.55){
            const b=bend*Math.sin(Math.PI*a/length);
            light(a,b,85+random()*130);
            if(random()<.18){
                const side=random()<.5?-1:1, span=3+random()*11;
                for(let j=2;j<span;j+=2.2)if(random()<.82)light(a,b+side*j,80+random()*175);
            }
        }
        if(i%11===0){
            // Partial rings around extraction pits, with the floor left dark.
            const r=4+random()*8;
            for(let t=0;t<5.7;t+=1.7/r)light(r*(Math.cos(t)-1),r*Math.sin(t),135+random()*120);
        }else{
            const rows=2+Math.floor(random()*4),cols=3+Math.floor(random()*6);
            const spacing=2.3+random();
            for(let row=0;row<rows;row++)for(let col=0;col<cols;col++)
                if(random()<.68)light(-col*2.25,(row-rows*.5)*spacing,95+random()*160);
            // Scattered outbuildings and a brighter floodlit loading apron.
            for(let j=0;j<20;j++)light((random()-random())*20,(random()-random())*21,60+random()*120);
            if(i%3===0)for(let j=0;j<4;j++)light(j%2,(j>>1),255);
        }
    }
}

function metro({random,size,road,block,lamp}){
    for(let i=0;i<68;i++){
        const x=random()*size,y=random()*size,angle=random()*Math.PI;
        const c=Math.cos(angle),s=Math.sin(angle);
        const at=(a,b)=>[x+a*c-b*s,y+a*s+b*c];
        for(let j=-2;j<=2;j++){
            road(at(-36,j*10),at(36,j*10),1.6,j===0?255:125);
            road(at(j*13,-27),at(j*13,27),1.7,160);
            for(let k=-2;k<2;k++)if(random()<.65)block(at(k*13+2,j*10+2),angle,4,2,4);
        }
        for(let j=0;j<52+i%4*15;j++){
            const a=j*Math.PI/55;
            lamp(...at((32+i%9)*Math.cos(a),(23+i%8)*Math.sin(a)),125+random()*110);
        }
        road(at(0,0),at(124,0),1.45,250,.13);
        block(at(-4,-5),angle,5,5,54);
        block(at(40,8),angle,4,3,44);
    }
}

function farmland({random,size,road,block}){
    for(let i=0;i<210;i++){
        const p=[random()*size,random()*size],a=random()*Math.PI*2;
        const c=Math.cos(a),s=Math.sin(a);
        const at=(x,y)=>[p[0]+x*c-y*s,p[1]+x*s+y*c];
        block(p,a,5,3,23);
        road(p,at(45,0),2.7,170,.07);
        for(let j=1;j<=3;j++){
            const end=at(10*j,j%2?13:-9);
            road(at(10*j,2),end,3.2,130);
            block(end,a,2,2);
        }
    }
}

// Follow the actual shore on the baked chart. Tangents line the quays,
// transverse streets lead inland, and the water mask clips their ends.
function ports({surface,size,point,random,block,road}){
    const {width,height,data}=surface.image;
    const land=i=>data[4*i+1]>data[4*i+2];
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
        const i=y*width+x;
        if(!land(i))continue;
        const dx=Number(land(i+1))-Number(land(i-1)),dy=Number(land(i+width))-Number(land(i-width));
        if(!dx&&!dy)continue;
        const lon=x*2*Math.PI/width,lat=y*Math.PI/(height-1);
        if(Math.cos(lon)>0)continue;
        const [u,v]=point(Math.sin(lon)*Math.sin(lat),Math.cos(lat));
        if(u<0||u>size||v<0||v>size||random()<.855)continue;
        const a=Math.atan2(-dy,-dx)+.45*(random()-.5),c=Math.cos(a),s=Math.sin(a);
        const quay=[u+5*c,v+5*s];
        road([quay[0]-s*9,quay[1]+c*9],[quay[0]+s*9,quay[1]-c*9],1.45,240);
        block(quay,a,3+Math.floor(random()*6),3,20);
        if(random()<.24){
            const town=[u+30*c,v+30*s];
            road(quay,town);block(town,a,7,5,47);
        }
    }
}

function foundries({point,road,block,random}){
    // Double freight lines across the Black Mare between the two ports.
    const route=[[.613,.368],[.56,.116],[.41,-.09],[.27,-.157],[.075,-.18],[-.22,-.134],[-.43,.344]].map(([x,z])=>point(x,z));
    for(let i=1;i<route.length;i++){
        const [x,y]=route[i-1],[u,v]=route[i],a=Math.atan2(v-y,u-x);
        road([x,y],[u,v],1.6,230);
        road([x+3,y-3],[u+3,v-3],2.7,145);
        for(let j=0;j<7;j++){
            const t=random(),d=(random()<.5?-1:1)*(9+random()*40);
            const p=[x+(u-x)*t,y+(v-y)*t],q=[p[0]-Math.sin(a)*d,p[1]+Math.cos(a)*d];
            road(p,q,2.4);block(q,a,5+Math.floor(random()*6),3,26);
        }
        block([u,v],a,12,8,90);
    }
}

function labs({point,lamp,road,block,random}){
    for(const a of [.4,1.52,1.91,2.14,2.38,2.88,3.7,5.2]){
        const [x,y]=point(.19+.35*Math.cos(a),.055+.35*Math.sin(a));
        const hub=a===2.38,r=hub?13:5+random()*4;
        // Interrupted perimeter lights, outlying instruments and service tracks.
        for(let t=0;t<5.6;t+=2.6/r)if(random()<.8)lamp(x+r*Math.cos(t+a),y+r*Math.sin(t+a),135+95*random());
        block([x,y],a,4,3,12);
        for(let j=0;j<(hub?6:2);j++){
            const b=a+random()*Math.PI*2,d=r+random()*30;
            const lab=[x+Math.cos(b)*d,y+Math.sin(b)*d];
            road([x,y],lab,3.7,150);
            block(lab,b,3+j%3,2+j%2,7);
        }
    }
}

function iceMines({point,road,block,random,surface}){
    // Refine each point on the two main faults against the actual ice
    // relief. Its alpha channel preserves height even on the night side.
    const {data,width,height}=surface.image;
    function valley(x,z){
        let best=Infinity,low=z;
        for(let i=-6;i<=6;i++){
            const offset=i*.01;
            const u=Math.round(Math.atan2(z+offset,-x)*width/(2*Math.PI));
            const v=Math.round(Math.asin(Math.hypot(x,z+offset))*(height-1)/Math.PI);
            const score=data[4*(v*width+(u+width)%width)+3]+Math.abs(i)*10;
            if(score<best){best=score;low=z+offset;}
        }
        return low;
    }
    for(const fault of [x=>.31*x+.30*Math.sin(6*x),x=>-.42*x-.20*Math.sin(8*x)]){
        let last;
        for(let j=0;j<=60;j++){
            const x=j*.02-.60,z=fault(x);
            const p=point(x,(valley(x-.01,fault(x-.01))+2*valley(x,z)+valley(x+.01,fault(x+.01)))/4);
            if(last)road(last,p,2.8,150);
            last=p;
            if(random()<.73)continue;
            const a=Math.atan2(fault(x+.01)-z,.01);
            for(const side of [-1,1]){
                const d=side*(8+20*random());
                const q=[p[0]-d*Math.sin(a),p[1]+d*Math.cos(a)];
                road(p,q,1.7,245);block(q,a,6,3,22);
            }
        }
    }
}

function villages({point,road,block,random}){
    let last;
    for(let i=0;i<48;i++){
        const a=i*Math.PI/24,r=.27+.026*random();
        const p=point(.23+r*Math.cos(a),.06+r*Math.sin(a));
        if(last&&random()<.62)road(last,p,3,135,.06);
        last=p;
        if(random()<.37)continue;
        block(p,a,4,3,42);
        for(let j=0;j<3;j++){
            const q=[p[0]+random()*42-21,p[1]+random()*42-21];
            road(p,q,2.3);block(q,a,3,2,9);
        }
    }
}
