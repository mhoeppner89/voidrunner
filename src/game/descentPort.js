// The settlement below, built from plain solids in one draw, and every lamp on
// it in a second. Positions run along the arrival course and to its right, so
// the approach stays clear however the landscape is turned.
import * as THREE from 'three';
import {AIR_GLSL,CLOUD_GLSL,NOISE_GLSL,CURVE} from './descentScenery.js';

import {buildLandmarks} from './descentLandmarks.js';
import {DescentPlumes} from './descentPlumes.js';
import {bakePortShadow,PORT_SHADOW,PORT_FINISH} from './descentMaterials.js';

const TAU=Math.PI*2;
// Surface coordinates travel with the building, including tapered and curved
// panels. The last component selects bare metal, a wall, a vault or a pad.
const BARE=0,WALL=1,VAULT=2,PAD=3,MIRROR=4;
class Solids{
    // A mirrored settlement winds its faces the other way round.
    constructor(mirrored){this.mirrored=mirrored;this.motion=[];this.way=[0,0,0,0];this.position=[];this.normal=[];this.paint=[];this.surface=[];this.index=[];this.boxes=[];}
    vertex(p,n,c,glow,u=0,v=0,kind=BARE){this.surface.push(u,v,kind);this.position.push(...p);this.normal.push(...n);this.paint.push(c.r,c.g,c.b,glow);this.motion.push(...this.way);return this.position.length/3-1;}
    quad(a,b,c,d,colour,glow=0,kind=BARE){
        const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
        let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const l=(Math.hypot(...n)||1)*(this.mirrored?-1:1);n=n.map(k=>k/l);
        const i=this.vertex(a,n,colour,glow,0,0,kind);
        this.vertex(b,n,colour,glow,1,0,kind);this.vertex(c,n,colour,glow,1,1,kind);this.vertex(d,n,colour,glow,0,1,kind);
        this.tri(i,i+1,i+2);this.tri(i,i+2,i+3);
    }
    tri(a,b,c){if(this.mirrored)this.index.push(a,c,b);else this.index.push(a,b,c);}
}
// Builder in course space: a runs ahead of the pad, s to the right, y up from
// the ground beneath each part.
class Port{
    // hand: -1 lays the port out to the left of the course instead.
    constructor(course,height,hand=1){
        this.fx=-Math.sin(course);this.fz=-Math.cos(course);this.rx=hand*Math.cos(course);this.rz=-hand*Math.sin(course);
        this.height=height;this.solids=new Solids(hand<0);this.frame=null;this.plumes=[];this.lamps=[];this.parts=[];let s=5381;
        this.random=(a=0,b=1)=>{s=Math.imul(s,1664525)+1013904223>>>0;return a+(b-a)*s/4294967296;};
    }
    // Inside a frame, parts are placed around a craft's own middle and turn
    // with its heading. Outside one, a and s are course coordinates.
    at(a,s,y){
        const f=this.frame;
        if(f){const u=a*f.c-s*f.n;s=f.s+a*f.n+s*f.c;a=f.a+u;y+=f.y;}
        return this.point(a,s,y);
    }
    // Everything built inside moves in a straight line. way: [ahead, right, up]
    // in units a second. The nose always follows it.
    moving(a,s,y,way,build){
        const flat=Math.hypot(way[0],way[1])||1,o=this.solids;
        this.frame={a,s,y,c:way[0]/flat,n:way[1]/flat};
        const v=this.fly=[this.fx*way[0]+this.rx*way[1],way[2]??0,this.fz*way[0]+this.rz*way[1]];
        o.way=[...v,0];build(this);o.way=[0,0,0,0];this.frame=this.fly=null;
    }
    // Everything built inside turns about a level axle that points along the
    // course, through the given hub. rate: radians a second.
    turning(a,s,y,rate,build){
        const o=this.solids;o.way=[...this.point(a,s,y),rate];build(this);o.way=[0,0,0,0];
    }
    // rise, wind and size are in units, rate in puffs a second for one slot.
    plume(a,s,y,options){this.plumes.push({at:this.at(a,s,y),...options});}
    point(a,s,y){return [this.fx*a+this.rx*s,y,this.fz*a+this.rz*s];}
    ground(a,s){return this.height(this.fx*a+this.rx*s,this.fz*a+this.rz*s);}
    note(a,s,r,top){this.parts.push({a,s,r,top});}
    box(a,s,w,d,h,hex,{base,glow=0,turn=0,sink=2,taper=1}={}){
        const y0=base??this.ground(a,s),c=new THREE.Color(hex),low=[],high=[],co=Math.cos(turn),si=Math.sin(turn);
        for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
            const p=x*w/2,q=z*d/2,m=p*co-q*si,n=p*si+q*co;
            low.push(this.at(a+n,s+m,y0-(base===undefined?sink:0)));high.push(this.at(a+n*taper,s+m*taper,y0+h));
        }
        const o=this.solids;for(let i=0;i<4;i++){const j=(i+1)%4;o.quad(low[i],low[j],high[j],high[i],c,glow,WALL);}
        o.quad(high[0],high[1],high[2],high[3],c,0);if(base!==undefined)o.quad(low[0],low[3],low[2],low[1],c,0);
        this.note(a,s,Math.hypot(w,d)/2,y0+h);return y0+h;
    }
    // Straight or tapered round body. sides 6 to 14 keep the pixel silhouette.
    drum(a,s,r,h,hex,{base,glow=0,top=1,sides=10,sink=2,pad=false}={}){
        const y0=base??this.ground(a,s),c=new THREE.Color(hex),o=this.solids,b=y0-(base===undefined?sink:0);
        const ring=(k,y)=>Array.from({length:sides},(_,i)=>this.at(a+Math.sin(i/sides*TAU)*r*k,s+Math.cos(i/sides*TAU)*r*k,y));
        const low=ring(1,b),high=ring(top,y0+h),mid=this.at(a,s,y0+h);
        const cap=pad?PAD:BARE,up=[0,1,0],center=o.vertex(mid,up,c,0,0,0,cap);
        for(let i=0;i<sides;i++){
            const angle=i/sides*TAU;
            o.vertex(high[i],up,c,0,r*top*Math.cos(angle),r*top*Math.sin(angle),cap);
        }
        for(let i=0;i<sides;i++){
            const j=(i+1)%sides;
            o.quad(low[i],low[j],high[j],high[i],c,glow,WALL);
            o.tri(center+i+1,center+j+1,center);
        }
        this.note(a,s,r,y0+h);return y0+h;
    }
    dome(a,s,r,hex,{base,squash=.62,glow=0,sides=14,rings=4}={}){
        const y0=(base??this.ground(a,s))-.2,c=new THREE.Color(hex),o=this.solids,rows=[];
        for(let k=0;k<=rings;k++){const e=k/rings*Math.PI/2;rows.push(Array.from({length:sides+1},(_,i)=>{
            const w=i/sides*TAU,flat=Math.cos(e),n=[Math.sin(w)*flat,Math.sin(e),Math.cos(w)*flat],p=this.at(a+n[0]*r,s+n[2]*r,y0+n[1]*r*squash),q=this.at(n[0],n[2],n[1]/squash),l=Math.hypot(...q);
            return o.vertex(p,q.map(v=>v/l),c,glow,i,k,VAULT);}));}
        for(let k=0;k<rings;k++)for(let i=0;i<sides;i++){const j=i+1;o.tri(rows[k][i],rows[k][j],rows[k+1][j]);o.tri(rows[k][i],rows[k+1][j],rows[k+1][i]);}
        this.note(a,s,r,y0+r*squash);return y0+r*squash;
    }
    // A square strut between two points given as [ahead, side, height].
    beam(p,q,t,hex,glow=0){
        const a=new THREE.Vector3(...this.at(...p)),b=new THREE.Vector3(...this.at(...q)),way=b.clone().sub(a).normalize();
        const side=new THREE.Vector3().crossVectors(way,Math.abs(way.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize().multiplyScalar(t/2),up=new THREE.Vector3().crossVectors(side,way).normalize().multiplyScalar(t/2),c=new THREE.Color(hex);
        const ring=o=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([x,y])=>o.clone().addScaledVector(side,x).addScaledVector(up,y).toArray()),m=ring(a),n=ring(b);
        for(let i=0;i<4;i++){const j=(i+1)%4;this.solids.quad(m[j],m[i],n[i],n[j],c,glow,glow?WALL:BARE);}
        this.solids.quad(m[0],m[1],m[2],m[3],c);
        this.solids.quad(n[3],n[2],n[1],n[0],c);
    }
    // A silvered panel with a dark back. facing is its outward normal in course
    // coordinates. The corners may run either way round.
    mirror(p,q,r,s,hex,back,facing){
        const n=new THREE.Vector3(...this.at(...facing)),[e,f,g,h]=[p,q,r,s].map(v=>this.at(...v));
        const across=new THREE.Vector3(f[0]-e[0],f[1]-e[1],f[2]-e[2]),up=new THREE.Vector3(h[0]-e[0],h[1]-e[1],h[2]-e[2]);
        const flip=(across.cross(up).dot(n)<0)!==this.solids.mirrored,front=new THREE.Color(hex),dark=new THREE.Color(back),o=this.solids;
        if(flip){o.quad(f,e,h,g,front,0,MIRROR);o.quad(e,f,g,h,dark);}else{o.quad(e,f,g,h,front,0,MIRROR);o.quad(f,e,h,g,dark);}
    }
    // blink: 0 steady, 1 slow beacon, 2 running approach strobe with a phase.
    lamp(a,s,y,hex,size=.16,{blink=0,phase=0,velocity=[0,0,0],power=1}={}){
        const c=new THREE.Color(hex),p=this.at(a,s,y),v=this.fly??[this.fx*velocity[0]+this.rx*velocity[1],velocity[2],this.fz*velocity[0]+this.rz*velocity[1]];
        this.lamps.push({p,c:[c.r*power,c.g*power,c.b*power],size,blink,phase,v});
    }
}

function causeway(b,[a0,s0],[a1,s1],count,width,stone,lamp){
    // Follow the shore, with real piers beneath the spans. A beam at the
    // higher bank's elevation used to hang free above much of the lagoon.
    let prev=null;
    for(let i=0;i<=count;i++){
        const a=a0+(a1-a0)*i/count,s=s0+(s1-s0)*i/count;
        const y=b.box(a,s,width*1.25,width*1.25,1.48,0x47535a,{sink:3,taper:.72});
        b.box(a,s,width*1.32,width*1.32,.26,stone,{base:y});
        if(prev)b.beam(prev,[a,s,y],width,stone);
        b.lamp(a,s,y+width*.5+.15,lamp,.14);
        prev=[a,s,y];
    }
}
const STYLES={
    // Pressure domes joined by haul galleries. The conveyors terminate at
    // bunkers beside the working faces rather than ending above bare rock.
    domes(b,r){
        for(const [a,s,k,c] of [[14,-17,6.2,0xb5774c],[25,-8,4.2,0xc79566],[27,-26,8.2,0xa9683f],
            [44,-15,5.4,0xb98357],[9,-32,4.6,0x9c6442],[40,13,4.4,0xb07a50]]){
            const base=b.drum(a,s,k*1.05,1.10,0x553832,{glow:1.04,sides:14});
            b.drum(a,s,k*1.08,.24,0xbe8159,{base,sides:14});
            const cap=b.dome(a,s,k,c,{glow:.55,base:base+.05});
            b.drum(a,s,k*.23,.32,0x624438,{base:cap-.14,sides:8});
            b.lamp(a,s,cap+.32,0xff4a30,.19,{blink:1,phase:r()});
        }
        for(const [a,s,to,side] of [[3,-3,14,-17],[9,-32,14,-17],[14,-17,25,-8],[27,-26,14,-17],
            [27,-26,44,-15],[27,-26,9,-32],[25,-8,44,-15],[25,-8,40,13]]){
            b.beam([a,s,a===3?b.deck-.74:b.ground(a,s)+.72],[to,side,b.ground(to,side)+.72],1.28,0x806058,.7);
        }
        for(const [a,s] of [[56,-34],[62,-6],[19,-46]]){
            const y=b.ground(a,s),foot=b.ground(a-13,s+9);
            for(const sign of [-1,1]){
                const p=(u,t)=>[a+sign*(1.55-t),s+u*(1.55-t),y+t*11];
                for(const u of [-1,1])b.beam(p(u,-.10),p(u,1),.37,0x8e6651);
                for(let i=0;i<4;i++){
                    b.beam(p(i%2?-1:1,i*.25),p(i%2?1:-1,(i+1)*.25),.18,0xb18866);
                    b.beam(p(1,i*.25),p(-1,i*.25),.14,0x493a33);
                }
            }
            b.box(a,s,4.8,4.3,1.54,0x60443c,{glow:.82});
            b.box(a,s,3.8,3.2,1.4,0x684433,{base:y+10.6,glow:1.35});
            b.box(a,s,4,3.4,.21,0xc28753,{base:y+12});
            b.lamp(a,s,y+12.48,0xff4a30,.24,{blink:1,phase:r()});
            b.beam([a,s,y+10.9],[a-13,s+9,foot+1.85],.86,0x795742);
            b.box(a-13,s+9,4.6,4.2,2.1,0x5d463e,{glow:.6,taper:.82});
        }
    },
    // Terraced farm rafts and glasshouses, with moles running into the lagoon.
    terraces(b,r){
        for(const [a,s,k] of [[17,-19,8.5],[33,-12,6.6],[30,-33,9.5],[52,-22,7.5]]){
            // A sea wall, planted setbacks and a glazed growing dome. Count
            // each tier only once so the top storey doesn't swallow the roof.
            let y=b.drum(a,s,k,.66,0x405e60,{sides:12,sink:4});
            for(let i=0;i<3;i++){
                const w=k*(.98-i*.20);
                y=b.drum(a,s,w,.76,0xd7e3d6,{glow:.55,sides:12,base:y});
                y=b.drum(a,s,w*1.012,.17,0x345258,{sides:12,base:y});
                y=b.drum(a,s,w*.96,.17,0x65944c,{sides:12,base:y});
            }
            const dome=b.dome(a,s,k*.44,0x62bdb7,{base:y,glow:.9});
            b.lamp(a,s,dome+.24,0xff5a40,.18,{blink:1,phase:r()});
        }
        for(let i=0;i<8;i++){
            const a=12+i*6.2,s=8.4+(i%2)*4.6;
            const y=b.box(a,s,3.8,4.8,.7,0x34575c,{sink:3});
            b.box(a,s,3.6,4.6,1.35,i%3?0xcfe4dc:0x6fae86,{base:y,glow:.85,taper:.88});
            b.box(a,s,2.4,3.3,.24,0x42828a,{base:y+1.35});
        }
        // The two causeways connect greenhouses and processing plants.
        for(const s of [-46,-3]){
            causeway(b,[14,s],[67,s-6],8,1.1,0x709a9c,0xd8fff0);
            for(const [a,side] of [[14,s],[67,s-6]]){
                const y=b.box(a,side,4.8,4.8,2.5,0xe3e6d9,{sink:3,glow:.97});
                b.box(a,side,5.1,5.1,.29,0x39626a,{base:y});
                b.dome(a,side,1.68,0x88cbc6,{base:y+.3});
            }
        }
        b.beam([4.1,-1.2,b.deck-.76],[14,-3,b.ground(14,-3)+1.4],1.12,0x52777b,.65);
        for(const [a,s,x,z] of [[17,-19,14,-3],[17,-19,30,-33],[33,-12,52,-22],[33,-12,30,-33],[30,-33,14,-46]]){
            b.beam([a,s,b.ground(a,s)+.98],[x,z,b.ground(x,z)+.98],1.37,0x517478,.75);
        }
    },
    // Forty floors up: the stage stands among the coastal towers.
    towers(b,r){
        const tone=[0x495d78,0x607a93,0x334659,0x84939a,0x405063];
        // The tall buildings and the low blocks occupy the same plots as
        // the street lights below. The centre lane stays open for traffic.
        for(let i=-1;i<=13;i++)for(let j=-8;j<7;j++){
            if(j===0||j===-1)continue;
            const a=i*10,s=j*10+5,range=Math.hypot(a-26,s);
            const hub=i===0&&j===-2;
            if(!hub&&(range>123||r()<.21))continue;
            const style=Math.floor(r(0,5)),colour=tone[style];
            const w=r(5,8.5),d=r(4.5,8),density=Math.max(0,1-range/118);
            const departure=s<0&&s>-45&&a<=10;
            const planned=hub?b.deck-b.ground(a,s)+1.2:r(1.6,4.7)+(r()<.60?0:(.25+density)*r(5,30));
            const storeys=departure&&!hub?Math.min(planned,13):planned;
            const base=b.box(a,s,w,d,Math.min(storeys,3.8),colour,{glow:.68,sink:5,taper:.93});
            if(storeys<=3.8)continue;
            const h=storeys-3.8;
            let y=base;
            if(style===1||style===3){
                y=b.drum(a,s,Math.min(w,d)*.465,h*.85,colour,{base:y,glow:1.04,sides:8,top:.84});
                y=b.drum(a,s,Math.min(w,d)*.414,.32,0xc5c5b7,{base:y,sides:8});
                y=b.drum(a,s,Math.min(w,d)*.34,h*.15,0x2d3f54,{base:y,glow:.65,sides:8});
            }else{
                y=b.box(a,s,w*.88,d*.89,h*.77,colour,{base:y,glow:1.1,taper:style===0?.81:1});
                y=b.box(a,s,w*.88,d*.92,.28,0x95afb8,{base:y});
                y=b.box(a,s,w*.62,d*.73,h*.23,tone[(style+2)%5],{base:y,glow:1.25});
                if(h>8)b.box(a,s+w*.41,.59,d*.26,h*.91,0x26374b,{base,taper:.86});
            }
            if(storeys>15&&!departure){
                y=b.box(a,s,1.4,1.9,1.1,0x253649,{base:y,glow:1.08});
                y=b.box(a,s,.21,.21,style===0?4.8:1.5,0xc9d2d7,{base:y});
                b.lamp(a,s,y+.12,0xff4630,.26,{blink:1,phase:r()});
            }
        }
        // The dock connects to the arrivals tower behind its upper collar.
        b.box(0,-9,10,1.9,.88,0x495d78,{base:b.deck-1.42,glow:1.35});
        b.box(0,-9,10,2.1,.16,0xadbac1,{base:b.deck-.54});
        for(let i=0;i<30;i++)b.lamp(-10+i*6,-10-(i%2)*.38,b.ground(-10+i*6,-10)+.27,0xffa24a,.12);
    },
    // Thin white clinic vaults and evaporation works on the salt.
    shells(b,r){
        for(const [a,s,k,turn] of [[16,-15,6.4,0],[24,-27,8.4,.3],[39,-16,5.8,-.2],[36,-36,6.6,.2],[54,-27,7.2,0],[33,12,4.6,0]]){
            b.dome(a,s,k,0xf3eee2,{squash:.52,glow:.45});b.dome(a+k*.55,s+k*.28,k*.62,0xe7ddcd,{squash:.60,glow:.5});b.drum(a,s,k*1.12,.42,0xcf8a7c,{glow:.7});b.lamp(a,s,b.ground(a,s)+k*.52+.5,0xff6a58,.18,{blink:1,phase:r()+turn});
        }
        for(let i=0;i<9;i++){
            const a=14+i*7,s=-48-(i%2)*3;
            const y=b.drum(a,s,1.7,4.4,0xdcd6c8,{glow:.3,sides:9});
            b.drum(a,s,1.74,.22,0x267983,{base:y,sides:9});
            b.lamp(a,s,y+.36,0xffe6bc,.12);
        }
        for(const [a,s,x,z] of [[3,-3,16,-15],[16,-15,24,-27],[24,-27,36,-36],[36,-36,54,-27],[54,-27,39,-16],[39,-16,33,12]]){
            b.beam([a,s,a===3?b.deck-.74:b.ground(a,s)+.63],[x,z,b.ground(x,z)+.63],1.22,0x958779,.66);
        }
        for(let i=0;i<8;i++)b.box(12+r(0,44),-42+r(0,30),r(1.4,3),r(1.4,3),r(.9,1.8),0xe9e2d4,{glow:.9});
    },
    // Limestone halls with blue roofs along a marble mole.
    limestone(b,r){
        // Three staggered quays with narrow canals. Buildings stand on the
        // quays, not on the seabed at the old scattered house positions.
        const sea=Math.min(b.ground(30,-46),b.ground(62,-30),b.ground(30,-20))+.86;
        for(const [a,s,d] of [[37,-13,60],[31,-28,53],[42,-43,54]]){
            b.box(a,s,12,d,3.54,0x776b5a,{base:sea-3.68});
            b.box(a,s,12.4,d+.34,.23,0xbfb59b,{base:sea-.23});
            for(const sign of [-1,1]){
                b.box(a,s+5.9*sign,.44,d,.28,0xe9dfc6,{base:sea});
                for(let t=-d/2+3;t<d/2;t+=6.2)b.lamp(a+t,s+5.9*sign,sea+.38,0xffcb76,.14);
            }
            for(let i=0;i<Math.floor(d/6.4);i++){
                const x=a-d/2+3.4+i*6.4,z=s+(i%2?-1.7:1.55),w=r(4,6.6),depth=r(3.2,5.3);
                const spire=(i===2&&s===-13)||(i===5&&s===-28);
                const y=b.box(x,z,w,depth,r(2.4,6.4),i%3?0xe2d6ba:0xcdbb95,{base:sea,glow:1.0});
                b.box(x,z,w*1.04,depth*1.04,.18,0xe9ddc9,{base:y});
                if(spire){
                    const top=b.drum(x,z,1.8,9.3,0xefe7d2,{base:y+.18,glow:.9,sides:8,top:.8});
                    b.drum(x,z,1.86,.42,0x35587b,{base:top});
                    const cap=b.dome(x,z,1.9,0xd6a84f,{base:top+.42,squash:1.1});
                    b.lamp(x,z,cap+.24,0xffd597,.24);
                }else if(i%3===0)b.dome(x,z,Math.min(w,depth)*.48,0x3f6b8e,{base:y+.18,squash:.95});
                else b.box(x,z,w*1.08,depth*1.08,.90,0x3f6b8e,{base:y+.18,taper:.35});
            }
        }
        for(const a of [23,45])for(const s of [-20.5,-35.5])b.box(a,s,4.6,1.75,.45,0xd4c4a4,{base:sea-.3});
        b.beam([2,-3,b.deck-1.0],[10,-9,sea+.25],1.68,0xb7aa8c);
        causeway(b,[10,9],[74,17],9,1.5,0xd9d2c2,0xffd597);
        for(const [a,s] of [[10,9],[74,17]]){
            const y=b.box(a,s,4.5,4.5,3.1,0xcdbb95,{glow:.62,sink:3});
            b.dome(a,s,2.1,0x3f6b8e,{base:y});
        }
    },
    // Bore rigs and cabins on legs, lit against the snow.
    rigs(b,r){
        for(const [a,s,h] of [[20,-17,13],[38,-28,16],[52,-14,12],[31,14,11]]){
            const y=b.ground(a,s);
            for(const sign of [-1,1]){
                const foot=(side,t)=>[a+sign*2*(1-t*.78),s+side*2*(1-t*.78),y+t*h];
                for(const side of [-1,1])b.beam([a+2*sign,s+2*side,b.ground(a+2*sign,s+2*side)-1],foot(side,1),.34,0xc8702f);
                for(let k=0;k<4;k++){
                    b.beam(foot(-1,k/4),foot(1,k/4),.24,0x8a4a2c);
                    b.beam(foot(k%2?-1:1,k/4),foot(k%2?1:-1,(k+1)/4),.16,0xab6536);
                }
            }
            b.box(a,s,5.4,4.6,1.9,0x48525a,{base:y+1.1,glow:1.3});
            b.box(a,s,5.9,5.1,.26,0xc3d6e0,{base:y+3});
            b.box(a,s,1.8,2,.75,0x6a4836,{base:y+h-.42});
            b.lamp(a,s,y+h+.5,0xff4a30,.26,{blink:1,phase:r()});
            b.lamp(a+1.8,s+2.4,y+3.3,0xffb45a,.30);
        }
        for(let i=0;i<15;i++){const a=10+r(0,46),s=-46+r(0,36),y=b.ground(a,s);b.box(a,s,r(2,4.4),r(1.8,2.8),r(1.2,2),i%3?0x5b6872:0x8a4a2c,{base:y+.8,glow:1.35,turn:r(-.3,.3)});b.beam([a,s,y-1],[a,s,y+1],1.2,0x2c353b);}
        for(let i=0;i<4;i++){
            const a=15+i*5.6,y=b.drum(a,-33,2.1,4.6,0x889da7,{sides:10});
            b.drum(a,-33,2.22,.42,0xba592e,{base:y,sides:10});
            b.dome(a,-33,2.08,0xb9cdd8,{base:y+.42,squash:.38});
        }
        b.beam([3,-3,b.deck-.81],[20,-17,b.ground(20,-17)+1.62],1.28,0x6c7881,.68);
    },
    // Cold stores cut into the floor under heliostats that catch the only sun.
    mirrors(b,r){
        for(const [a,s,w,d,h] of [[17,-17,12,6,2.6],[31,-15,8,7,3.4],[30,-32,15,8,3],[48,-22,10,7,2.4],[27,13,6,5,2]]){b.box(a,s,w,d,h,0x5a6f78,{glow:1.0,taper:.86});b.box(a,s,w*.7,.7,.5,0xdbece9,{base:b.ground(a,s)+h,glow:0});}
        for(let i=0;i<11;i++){
            const a=12+(i%6)*10+r(-1,1),s=-47-Math.floor(i/6)*11+r(-1,1),y=b.ground(a,s);
            b.drum(a,s,1.14,1.4,0x42545b,{sides:8,top:.67});
            b.beam([a,s,y],[a,s,y+8.45],.36,0x8aa0a8);
            b.box(a,s,1.06,1.1,.94,0x596573,{base:y+7.82});
            // The pivot is behind the silvered face, along its normal.
            const plane=(x,v)=>[a-.64+.60*x+.48*v,s+.48+.80*x-.36*v,y+8.89+.8*v];
            b.beam([a,s,y+8.29],plane(0,0),.38,0x596573);
            const corner=(x,v)=>b.at(...plane(x,v)),silver=new THREE.Color(0x9fe0f4);
            for(const sign of [-1,1]){
                b.beam(plane(sign*3,-1.7),plane(sign*3,1.7),.16,0x647381);
                b.beam(plane(-3,sign*1.7),plane(3,sign*1.7),.16,0x647381);
            }
            b.solids.quad(corner(-3,-1.7),corner(3,-1.7),corner(3,1.7),corner(-3,1.7),silver,0,MIRROR);
            b.solids.quad(corner(-3,1.7),corner(3,1.7),corner(3,-1.7),corner(-3,-1.7),new THREE.Color(0x263346));
            b.lamp(...plane(2.84,1.7),0xb2efff,.16);
        }
        for(let i=0;i<9;i++){
            const a=10+i*5,s=-8.5-(i%2)*1.2;
            const y=b.drum(a,s,.87,1.9,0x566874,{sides:8});
            b.drum(a,s,.95,.25,0xa9cfd6,{base:y,sides:8});
            b.lamp(a,s,y+.31,0x9feeff,.14);
        }
    },
    // Raised white factory frames over charcoal, and the brick-red dome.
    frames(b,r){
        const y0=b.ground(24,-22);b.dome(24,-22,10.5,0xa65749,{squash:.58,glow:.5,sides:18,rings:5});b.drum(24,-22,11,1.1,0x6a332c,{glow:1.1,sides:18});b.lamp(24,-22,y0+6.8,0xff4a30,.30,{blink:1});
        for(const [a,s,w] of [[46,-12,16],[52,-33,20],[14,-44,15]]){const y=b.ground(a,s);for(let i=0;i<=4;i++){const p=a-w/2+w*i/4;b.beam([p,s-3.4,b.ground(p,s-3.4)-1],[p,s-3.4,y+7],.5,0xe8e0d2);b.beam([p,s+3.4,b.ground(p,s+3.4)-1],[p,s+3.4,y+7],.5,0xe8e0d2);b.beam([p,s-3.4,y+7],[p,s+3.4,y+7],.5,0xe8e0d2);}for(const q of [-3.4,3.4])b.beam([a-w/2,s+q,y+7],[a+w/2,s+q,y+7],.55,0xe8e0d2);b.box(a,s,5.2,w*.82,3.4,0x6d6b69,{glow:1.2});b.lamp(a,s,y+7.8,0xffb068,.26);}
        for(let i=0;i<15;i++)b.box(8+r(0,54),-56+r(0,44),r(1.2,3),r(1.2,3),r(.8,1.8),i%2?0x8d8378:0xa65749,{glow:1.1,turn:r(0,1)});
        b.dome(34,13,4.2,0xa65749,{glow:.7});
        for(const [a,s] of [[3,-3],[46,-12],[14,-44],[52,-33],[34,13]])
            b.beam([a,s,a===3?b.deck-.78:b.ground(a,s)+.68],[24,-22,y0+.68],1.3,0x865c4e,.58);
    },
    // A town strung along one long truss across a crater full of dust.
    spans(b,r){
        const deck=b.deck-1.1;
        // A triangular truss in each valley, with homes slung from the
        // bottom rails. Use the same centre line for the cables and piers.
        for(const line of [0,1]){
            const y=deck-(line?3:0);
            const axis=a=>(line?-34:-13)-(a+34)*10/184;
            const node=(a,side=0)=>[a,axis(a)+side*3.6,y+(side?-2.2:2.6)];
            for(const side of [-1,0,1])b.beam(node(-34,side),node(150,side),.57,0xe6d8bc);
            for(let i=0;i<24;i++){
                const a=-34+i*8,s=axis(a);
                b.beam(node(a,-1),node(a,1),.31,0xb9ab90);
                for(const sign of [-1,1]){
                    b.beam(node(a),node(a,sign),.28,0xc4703a);
                    if(i<23)b.beam(node(a,sign),node(a+8),.19,0xa05e34);
                }
                if(i%2&&i<23){
                    const w=r(3.6,5.7),d=r(3.5,5.8),h=r(2.4,4.4);
                    b.box(a,s,w,d,h,[0xc4703a,0x3f8d8c,0xe6d8bc,0x8d4f30][(i+line)%4],{base:y-2.32-h,glow:1.35});
                    for(const sign of [-1,1])b.beam(node(a,sign),[a,s+w*.43*sign,y-3.6],.26,0x76472b);
                }
                if(i%3===0)b.lamp(a,s,y+3,0xffc27a,.20);
                if(i%6===0||i===23){
                    const floor=b.ground(a,s);
                    b.beam([a,s,floor-3],[a,s,y-2.1],2.20,0x8b8880);
                    b.box(a,s,8,2.8,.89,0x845d41,{base:y-3.1});
                }
            }
        }
        for(const a of [-6,12]){
            const s=-13-(a+34)*10/184;
            b.beam([a,s,deck-.46],[Math.sign(a)*2,-3,deck],1.4,0x5e5a55,.4);
            b.box(a,s,3.8,5.2,2.8,0x6e6355,{base:deck-2.2,glow:1});
        }
    },
};
function stage(b,world,course){
    // The pad itself, its rim lights and a running string of approach strobes.
    const top=b.deck,tall=top-b.ground(0,0);
    if(tall>3){
        b.drum(0,0,1.9,tall-1.6,0x4a5563,{glow:1.1,sides:8});
        b.drum(0,0,2.1,1.12,0x384353,{base:top-1.6,top:2.55,sides:12});
    }else b.drum(0,0,5.6,tall-.48,0x39434f,{glow:.4,sides:12});
    b.drum(0,0,5.62,.24,0x252f39,{base:top-.48,sides:12});
    b.drum(0,0,5.62,.24,0x596777,{base:top-.24,top:.97,sides:12});
    b.drum(0,0,4.62,.07,0x596675,{base:top,sides:12,pad:true});
    for(let i=0;i<12;i++){
        const turn=i/12*TAU,a=Math.sin(turn),s=Math.cos(turn);
        b.box(5.1*a,5.1*s,.57,.72,.13,0x18202d,{base:top,turn,taper:.76});
        b.lamp(5.1*a,5.1*s,top+.18,world.lamp,.14,{power:1.5});
        // Group the recesses and painted safety stripes between the lamps.
        const between=turn+Math.PI/12;
        for(let j=0;j<3;j++){
            const angle=between+(j-1)*.085;
            b.box(4.81*Math.sin(angle),4.81*Math.cos(angle),.42,.27,.025,
                i%3===0?0xf9ae36:0x252f39,{base:top,turn:between+.13});
        }
    }
    for(let i=0;i<12;i++){const a=-8.5-i*4.4,y=Math.max(b.ground(a,-1.5),b.ground(a,1.5))+(tall>3?0:.45);for(const s of [-1.5,1.5])b.lamp(a,s,y+.1,0xf4fbff,.17,{blink:2,phase:i/12,power:1.6});if(i%4===3)b.lamp(a,0,y+.1,0xff5a40,.15);}
    // Two distant hulls working their own lanes, well clear of this one.
    b.lamp(-60,-58,top+17,0xffe0b0,.24,{velocity:[17,2.5,.6],power:1.6});b.lamp(118,-46,top+30,0xbfe0ff,.22,{velocity:[-9,-5,3.4],power:1.4});
}

// Only what stands still belongs in the baked shadow.
const still=({index,motion})=>index.filter((_,i)=>{const v=index[i-i%3]*4;return !(motion[v]||motion[v+1]||motion[v+2]||motion[v+3]);});
const MESH_VERTEX=`
attribute vec4 paint,motion;attribute vec3 surface;varying vec3 vSurface;uniform vec3 uShip,uAxle;uniform float uTime;varying vec3 vNormal,vAt;varying vec4 vPaint;varying vec3 vPlace;
void main(){
    vSurface=surface;vPaint=paint;vNormal=normal;vPlace=position;
    // The same rule as movedPoint: travel in a line, or turn about a hub.
    if(motion.w!=0.){
        float turn=motion.w*uTime,c=cos(turn),s=sin(turn);vec3 r=position-motion.xyz;
        vPlace=motion.xyz+r*c+cross(uAxle,r)*s+uAxle*dot(uAxle,r)*(1.-c);
        vNormal=normal*c+cross(uAxle,normal)*s+uAxle*dot(uAxle,normal)*(1.-c);
    }else vPlace+=motion.xyz*uTime;
    vec3 p=vPlace-uShip,q=p-cameraPosition;p.y-=.5*${CURVE.toFixed(8)}*dot(q.xz,q.xz);vAt=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
// Where a vertex stands after some seconds. Tools and tests share it.
export function movedPoint(position,motion,axle,i,seconds,out){
    out.fromBufferAttribute(position,i);
    const x=motion.getX(i),y=motion.getY(i),z=motion.getZ(i),w=motion.getW(i);
    if(!w)return out.set(out.x+x*seconds,out.y+y*seconds,out.z+z*seconds);
    out.x-=x;out.y-=y;out.z-=z;out.applyAxisAngle(axle,w*seconds);
    out.x+=x;out.y+=y;out.z+=z;return out;
}
export class DescentPort{
    constructor(scenery){
        this.scenery=scenery;const s=scenery.uniforms;
        const shared={uPortShadow:s.uPortShadow,uPortLight:s.uPortLight,uSun:s.uSun,uSunColour:s.uSunColour,uRayleigh:s.uRayleigh,uDust:s.uDust,uAir:s.uAir,uShip:s.uShip,uGroundSun:s.uGroundSun,uGroundSky:s.uGroundSky,uLampColour:s.uLampColour,uWash:s.uWash,uNoise:s.uNoise,uDeck:s.uDeck,uGrain:s.uGrain,uCloud:s.uCloud,uShade:s.uShade,uClock:s.uClock,uPixel:s.uPixel,uInk:s.uInk,uTime:{value:0},uAxle:{value:new THREE.Vector3()}};this.shared=shared;
        this.material=new THREE.ShaderMaterial({uniforms:shared,defines:{AIR_STEPS:3,DECK_STEPS:5},toneMapped:false,fog:false,vertexShader:MESH_VERTEX,fragmentShader:`
            precision highp float;uniform float uInk;varying vec3 vSurface,vNormal,vAt,vPlace;varying vec4 vPaint;uniform vec3 uShip,uGroundSun,uGroundSky,uLampColour;uniform mat4 projectionMatrix;uniform vec4 uWash;${NOISE_GLSL}${AIR_GLSL}${CLOUD_GLSL}${PORT_SHADOW}
            float hash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
            ${PORT_FINISH}
            void main(){
                vec3 n=normalize(vNormal),v=vAt-cameraPosition;float t=length(v);
                float face=max(0.,dot(n,uSun)),lit=face*1.35/(face+.35);
                // Four painted steps of light, like the hulls that dock here.
                lit=floor(lit*5.+.5)/5.;
                vec3 colour=cladding(n,v/t,lit,t*uPixel);
                if(uWash.z>0.&&n.y>.5){
                    // Exhaust spreads over the deck under a hull that is close.
                    vec2 q=vPlace.xz-uShip.xz;float r=length(q),turn=atan(q.y,q.x)/6.2832;
                    float fan=grain(vec2(turn*3.,r*.06-uClock*.9),0.)*.6+grain(vec2(turn*7.,r*.11-uClock*1.5),0.)*.4;
                    colour+=(vec3(.10,.34,.95)*exp(-r*r*.16)*.9+vec3(.30,.42,.62)*smoothstep(.46,.72,fan)*exp(-r*.30))*uWash.w*2.;
                }
                vec3 through,light=airlight(uShip.y+cameraPosition.y,v/t,0.,t,.5,through);
                colour=colour*through+light;
                // Weather between the camera and the port covers it. Its outline
                // goes with it, or the resolve would ink a building in fog.
                float reach=1./gl_FragCoord.w;
                vec3 ro=vec3(uShip.x,uShip.y,uShip.z)+cameraPosition,d=v/t;
                float over=uDeck.x+uDeck.y,under=uDeck.x-uDeck.y,at=vPlace.y;
                if(uDeck.w>0.&&max(ro.y,at)>under&&min(ro.y,at)<over){
                    float rise=(at-ro.y)/t,a=0.,b=t;
                    if(abs(rise)>.001){float k=(over-ro.y)/rise,l=(under-ro.y)/rise;a=max(0.,min(k,l));b=min(t,max(k,l));}
                    float middle;vec4 cloud=deck(ro,d,a,b,.5,middle);colour=colour*(1.-cloud.a)+cloud.rgb;reach=mix(reach,max(reach,uInk),smoothstep(.78,.95,cloud.a));
                }
                gl_FragColor=vec4(colour,1.);
                gl_FragDepth=.5*(projectionMatrix[3][2]/filmDepth(reach)-projectionMatrix[2][2])+.5;
            }`});
        this.lampMaterial=new THREE.ShaderMaterial({uniforms:{...shared,uDark:{value:1}},defines:{AIR_STEPS:2},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false,vertexShader:`
            attribute vec3 at,way;attribute vec4 tone;attribute vec3 beat;uniform vec3 uShip;uniform float uTime;varying vec2 vLane;varying vec3 vTone;varying float vCore;
            uniform vec3 uRayleigh,uDust,uAir;${NOISE_GLSL}${CLOUD_GLSL.slice(0,CLOUD_GLSL.indexOf('vec4 deck('))}float filmDepth(float z){return z<60.?z:60.*(1.+.13*log(z/60.));}
            void main(){
                vec3 p=at+way*uTime-uShip,q=p-cameraPosition;p.y-=.5*${CURVE.toFixed(8)}*dot(q.xz,q.xz);
                float t=length(q),on=1.;
                if(beat.x>1.5)on=smoothstep(.16,.0,fract(beat.y+uTime*1.15))*1.5+.12;else if(beat.x>.5)on=.18+1.2*smoothstep(.55,.95,sin((uTime*.62+beat.y)*6.2832));
                // Lamps never shrink below a pixel. They dim instead of flickering.
                if(uDeck.w>0.&&uShip.y+cameraPosition.y>uDeck.x){float k=(uDeck.x-(at.y+way.y*uTime))/max(.1,uShip.y+cameraPosition.y-at.y-way.y*uTime);if(k>0.)on*=1.-.96*deckAt(mix(at.xz+way.xz*uTime,uShip.xz+cameraPosition.xz,k),uDeck.x,0.);}
                float real=tone.w,seen=max(real,t*uPixel*.95);vTone=tone.rgb*on*mix(1.,min(1.,real/seen*2.6),.55);
                float thick=exp(-max(0.,uShip.y+cameraPosition.y+q.y*.5)/uAir.x)*mix(.22,1.,smoothstep(15.,260.,t));vTone*=exp(-(uRayleigh+uDust*.55)*t*thick*.75);
                vLane=position.xy;vCore=real/seen;
                vec4 view=viewMatrix*vec4(p,1.);view.xy+=position.xy*seen*3.2;gl_Position=projectionMatrix*view;
                float z=filmDepth(max(.2,-view.z-.4-seen));gl_Position.z=(projectionMatrix[3][2]/z-projectionMatrix[2][2])*gl_Position.w;
            }`,fragmentShader:`uniform float uDark;varying vec2 vLane;varying vec3 vTone;varying float vCore;
            void main(){float r=length(vLane);if(r>1.)discard;float core=1.-smoothstep(.22,.36,r),bloom=(1.-r)*(1.-r);gl_FragColor=vec4(vTone*(core*2.6+bloom*.55*uDark),1.);}`});
        this.group=new THREE.Group();this.group.name='Descent port';this.plumes=new DescentPlumes(shared);
    }
    configure(world,course,hand=1){
        if(this.key===world.id)return;this.key=world.id;this.course=course;this.clear();
        const scenery=this.scenery,ground=scenery.height(0,0),port=new Port(course,(x,z)=>scenery.height(x,z),hand);
        port.deck=this.deck=ground+world.base+.35;
        scenery.uniforms.uPortAxis.value.set(port.fx,port.fz);
        STYLES[world.style]?.(port,port.random);stage(port,world,course);this.parts=port.parts;
        this.shared.uAxle.value.set(port.fx,0,port.fz);
        buildLandmarks(port,world);
        const o=port.solids,g=new THREE.BufferGeometry();
        bakePortShadow({position:o.position,index:still(o)},scenery.uniforms.uSun.value,ground,scenery.uniforms);
        g.setAttribute('surface',new THREE.Float32BufferAttribute(o.surface,3));
        g.setAttribute('position',new THREE.Float32BufferAttribute(o.position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.normal,3));g.setAttribute('motion',new THREE.Float32BufferAttribute(o.motion,4));g.setAttribute('paint',new THREE.Float32BufferAttribute(o.paint,4));g.setIndex(o.index);
        this.mesh=new THREE.Mesh(g,this.material);this.mesh.name='Descent port buildings';
        const l=new THREE.InstancedBufferGeometry(),n=port.lamps.length,at=new Float32Array(n*3),way=new Float32Array(n*3),tone=new Float32Array(n*4),beat=new Float32Array(n*3);
        port.lamps.forEach((lamp,i)=>{at.set(lamp.p,i*3);way.set(lamp.v,i*3);tone.set([...lamp.c,lamp.size],i*4);beat.set([lamp.blink,lamp.phase,0],i*3);});
        l.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));l.setIndex([0,1,2,0,2,3]);
        for(const [name,data,size] of [['at',at,3],['way',way,3],['tone',tone,4],['beat',beat,3]])l.setAttribute(name,new THREE.InstancedBufferAttribute(data,size));
        l.instanceCount=n;this.lamps=new THREE.Mesh(l,this.lampMaterial);this.lamps.name='Descent port lamps';this.lamps.renderOrder=2;
        this.mesh.renderOrder=1;this.mesh.frustumCulled=this.lamps.frustumCulled=false;this.group.add(this.mesh,this.lamps);
        const plumes=this.plumes.configure(port.plumes);if(plumes)this.group.add(plumes);
    }
    update(seconds){this.shared.uTime.value=seconds;}
    clear(){const map=this.scenery.uniforms.uPortShadow;map.value?.dispose();map.value=null;for(const mesh of [this.mesh,this.lamps])if(mesh){mesh.removeFromParent();mesh.geometry.dispose();}this.mesh=this.lamps=undefined;this.plumes.clear();}
    dispose(){this.clear();this.key=undefined;this.material.dispose();this.lampMaterial.dispose();this.plumes.dispose();}
}
