// The survey coordinates are projected, not normalised to a common bow.
// A station is [layout x, layout y, distance from the eye]. Port runs from
// the sill up over the canopy to the centre line. The opposite half mirrors it.
import {
    WIDTH,HEIGHT,CX,CY,FOCAL,at,V,box,cut,lift,dim,rng,STEEL,STEEL_DARK,BLACK,
    PAINT_DARK,PAINT_DEEP,AMBER,indicator,
} from './flightDeckKit.js';

export const mirror=(x,side)=>side<0?x:WIDTH-x;
export const point=([x,y,d],side)=>at(mirror(x,side),y,d);
export const place=(k,p,build)=>k.move(p.x,p.y,p.z,build);
export const station=(k,a,b,t,build,z=0)=>k.within(k.axis(a,b),()=>k.move(a.distanceTo(b)*t,0,z,build));

// Determine which pane the impact hit in eye space. Front lights fan from
// the sill. Outside a post use the returning side light, above the brow the
// roof. The panes meet on the very members that cast the occlusion mask.
function glazing({profile,jamb}) {
    const front=[CX,540,1060];
    const faces=profile.map((p,i)=>{
        if(!i)return;
        const [x,y]=profile[i-1],dx=p[0]-x,dy=p[1]-y,len=dx*dx+dy*dy;
        const sign=Math.sign(dx*(front[1]-y)-dy*(front[0]-x));
        const returnPane=Math.abs(dy)>Math.abs(dx)*.45 ? [Math.min(x,p[0])-380,y,Math.max(485,profile[i-1][2]-275)]
            : [x,Math.min(y,p[1])-250,Math.max(470,profile[i-1][2]-195)];
        return {x,y,dx,dy,len,sign,outer:returnPane,a:profile[i-1],b:p};
    }).slice(1);
    return (x,y,w,h)=>{
        const px=x*WIDTH/w,py=y*HEIGHT/h,side=px<CX?-1:1,u=mirror(px,side);
        let nearest,dist=Infinity,inside;
        for(const f of faces){
            const dx=u-f.x,dy=py-f.y,t=Math.max(0,Math.min(1,(dx*f.dx+dy*f.dy)/f.len));
            const delta=(dx-f.dx*t)**2+(dy-f.dy*t)**2;
            if(delta>=dist)continue;
            nearest=f;dist=delta;
            inside=f.sign*(f.dx*dy-f.dy*dx)>=0;
        }
        let {a,b}=nearest,third=inside?front:nearest.outer;
        // Argo and Atlas have a broad centre window and two separately
        // raked side panes. Split them on the actual inner jamb, including
        // the wider splay at its lower end, not the nearest roof member.
        if(jamb&&inside){
            const {post,sill}=jamb,head=profile[post];
            const t=(py-head[1])/(sill[1]-head[1]);
            if(u>=head[0]+t*(sill[0]-head[0])){
                a=head;b=[WIDTH-head[0],head[1],head[2]];third=sill;
            }else{
                a=profile[post-1];b=head;third=sill;
            }
        }
        const origin=point(a,side),axis=point(b,side).sub(origin).normalize();
        const c=point(third,side);
        const normal=axis.clone().cross(c.sub(origin)).normalize();
        const ray=at(px,py,FOCAL),depth=normal.dot(origin)/normal.dot(ray);
        if(!Number.isFinite(depth)||depth<.3||depth>1.8)return;
        const centre=ray.multiplyScalar(depth);
        const across=normal.clone().cross(axis).multiplyScalar(4.5);
        axis.multiplyScalar(4.5);
        return (dx,dy,out)=>{
            const k=-FOCAL/(centre.z+dx*axis.z+dy*across.z);
            out[0]=(CX+k*(centre.x+dx*axis.x+dy*across.x))*w/WIDTH;
            out[1]=(CY-k*(centre.y+dx*axis.y+dy*across.y))*h/HEIGHT;
            return out;
        };
    };
}

// A dull laminated edge following each real panel, with short sun-dependent
// scratches along the gasket. The additive film doesn't block a HUD hit.
function glazingEdge(k,a,b,width,side,random) {
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    const nx=-dy/length,ny=dx/length;
    const pixel=(t,r)=>point([a[0]+dx*t+nx*r,a[1]+dy*t+ny*r,470],side).toArray();
    const offset=width*FOCAL/(a[2]+b[2]);
    const strip=(p,q,u,v,c,end=[0,0,0,0])=>{
        const pts=[pixel(p,u),pixel(p,v),pixel(q,v),pixel(q,u)];
        if(side>0)pts.reverse();
        k.facet('veil',pts,[c,end,end,c]);
    };
    strip(.01,.99,offset,offset+29,[.001,.0035,.006,.064]);
    strip(.02,.98,offset+1,offset+2.6,[.003,.009,.013,.028]);
    const start=k.parts.veil.color.length;
    for(let i=0;i<length/37;i++){
        const t=.08+.72*random(),gap=offset+3+random()*38,c=.003+random()*.016;
        strip(t,t+.018+random()*.062,gap,gap+.8,[c,c*.87,c*.64,0]);
    }
    k.glints.push({start,sign:side,colors:k.parts.veil.color.slice(start),gain:0});
}

// A rebated aluminium cover on the service run. The same transform is
// used for its torn skin, exposed wires, smoke source and electrical arc.
function access(k,a,b,t,width,color){
    const mount=fn=>station(k,a,b,t,fn,4);
    station(k,a,b,t,()=>{
        const h=Math.min(14,width*.48);
        k.plate(cut(-50,-h,50,h,[6,3,5,4]),5,{z:-1,kind:'metal',color,bevel:1.75,shadow:0});
        for(const s of [-1,1]){
            for(const q of [-1,1])k.rivet(s*43,q*(h-5),4,2.1,STEEL);
            k.cap('metal',lift(cut(s*30-1.5,-h+3,s*30+1.5,h-3,.6),4.3),dim(STEEL_DARK,.46));
        }
    });
    return mount;
}

export function paintBand(k,a,b,t,span,w,color){
    station(k,a,b,t,()=>{
        k.plate(box(span,w,Math.min(2,w/4)),2.2,{kind:'metal',color,shadow:0,bevel:1,line:.55});
    });
}

export function handle(k,a,b,t,length,color,wide=false){
    station(k,a,b,t,()=>{
        const v=length*.5;
        for(const s of [-1,1]){
            k.move(s*v,0,0,()=>{
                k.plate(box(18,20,4),5,{kind:'metal',color:STEEL_DARK,bevel:1.8,shadow:2});
                for(const j of [-1,1])k.bolt(0,j*6,5,2.2);
            });
        }
        k.tube([V(-v,0,3),V(6-v,0,17),V(14-v,0,22),V(0,0,22),V(v-14,0,22),V(v-6,0,17),V(v,0,3)],wide?6:4.3,color,{sides:7,steps:18,bands:wide?4:0});
    });
}

export function loom(k,a,b,t0,t1,width,color,double=false){
    const length=a.distanceTo(b);
    k.within(k.axis(a,b),()=>{
        for(const sign of double?[-1,1]:[0]){
            const cord=Array.from({length:6},(_,i)=>V(length*(t0+(t1-t0)*i/5),sign*4+(i%2?.6:-.6),3.6));
            k.tube(cord,3.3,sign===1?0x4b616b:color,{steps:10,sides:6});
        }
        for(const t of [t0,(t0+t1)/2,t1]){
            k.move(t*length,0,0,()=>{
                k.plate(box(11,width-3,3),9,{kind:'metal',color:STEEL_DARK,shadow:2,bevel:1.8});
                k.bolt(0,width*.5-6,9,2.3);
            });
        }
    });
}

export function hub(k,p,r,color,light=false){
    place(k,p,()=>{
        k.cylinder(r,r*.85,-16,3,8,STEEL_DARK,{top:BLACK,turn:Math.PI/8});
        k.cylinder(r*.75,r*.62,3,7,8,color,{turn:Math.PI/8});
        if(light)indicator(k,'caution',0,0,r*.79,6,AMBER,7);
        else k.bolt(0,0,7,r*.3);
        for(let i=0;i<4;i++){
            const angle=i*Math.PI/2+Math.PI/4;
            k.rivet(r*.69*Math.cos(angle),r*.69*Math.sin(angle),4,2);
        }
    });
}

// A member carries local accessories while its ends remain exactly on the
// structural nodes. Depth changes along the post give real foreshortening.
// Every fleet canopy ends its header build here. Let the picker paint
// between the header, each structural rail and its individual fittings.
export function* rails(k,style,detail) {
    const {profile,width,cap}=style;
    const random=rng(508+profile[0][0]),mounts={};
    for(const side of [-1,1]){
        yield;
        const stations=profile.map(p=>point(p,side));
        const [i,t]=side<0?style.port:style.starboard;
        for(let n=0;n<stations.length-1;n++){
            const a=stations[n],b=stations[n+1],w=width[n]??width.at(-1);
            // Join castings without any bright sliver of sky at the mitre.
            const v=b.clone().sub(a).normalize().multiplyScalar(1.7);
            k.beam(a.clone().sub(v),b.clone().add(v),w,Math.min(38,w*.86),{bevel:style.bevel??.28,low:PAINT_DARK});
            glazingEdge(k,profile[n],profile[n+1],w,side,random);
            const l=a.distanceTo(b);
            if(l>160){
                for(const tau of [.055,.945]){
                    const e=9/l;
                    k.sleeve(a,b,tau-e,tau+e,w+3,{bolts:1,height:5});
                }
            }
            if(i===n){
                const m=access(k,a,b,t,w,cap);
                mounts[side<0?'port':'starboard']=m;
            }
        }
        yield;
        detail(side,stations);
    }
    return {mounts,project:glazing(style)};
}

export function returnRib(k,a,b,width,color) {
    (k.ribs??=[]).push([a.clone(),b.clone()]);
    k.beam(a,b,width,width*.8,{color:PAINT_DARK,low:PAINT_DEEP});
    if(a.distanceTo(b)>120){
        k.sleeve(a,b,.24,.31,width+3,{kind:'metal',bolts:1,height:5,color});
        k.sleeve(a,b,.65,.69,width+1,{bolts:1,height:3});
    }
}
