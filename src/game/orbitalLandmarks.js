// Port landmarks are modelled once into the static surface. Several rooms
// look onto the same installation, at different elevations and distances.
import {K,A,paint,tint} from './opusHelixKit.js';
import {P,span} from './opusHelixProps.js';
import {sign,bank,rail,truss} from './stationRooms.js';

const {PI,cos,sin}=Math,tau=PI*2,both=[-1,1];
const matte=paint(0x0b121a,K.metal,.018);
const charcoal=paint(0x27202a,K.rock,.09,0,0,.96);
const basalt=paint(0x483a42,K.rock,.12,0,0,.9);
const hot=paint(0xff5118,K.glow,.5,3.8,A.flame);
const white=paint(0xffedd2,K.glow,.5,1.8);
export function plaque(b,text,x,y,z,w,h,p,edge=P.iron){
    const height=Math.min(h*.6,w*.84/span(text,1));
    b.box(x,y,z,w,h,.28,edge,.06);
    b.box(x,y,z+.145,w-.16,h-.14,.045,matte,0);
    sign(b,text,x,y-height/2,z+.19,height,p);
    if(w>3)for(const k of both)for(const a of both)b.box(x+k*(w/2-.16),y+a*h*.27,z+.19,.064,.057,.04,p);
}
export function cable(b,from,to,sag,r=.052,p=P.black){
    b.tube(Array.from({length:13},(_,i)=>{
        const t=i/12;
        return from.map((v,k)=>v+(to[k]-v)*t-(k===1?sag*4*t*(1-t):0));
    }),r,5,p);
}

// Columnar black basalt, blunt on the fracture plane with an overhanging
// upper seam. No translucent or layered depth surfaces for the cliff.
export function cliff(b,x,y,z,w,h,depth=3){
    b.ghost(()=>b.at(x,y,z,()=>{
        const n=Math.max(4,Math.round(w/2.5));
        for(let i=0;i<n;i++){
            const cx=w*((i+.5)/n-.5),r=w/n*.69;
            const tx=b.rand(-r*.8,r*.8),f=b.rand(.76,1.18),face=b.rand(.28,1)*depth;
            const pts=[[cx-r*1.05,0],[cx-r,.26*h],[cx-r*.48+tx,.69*h],
                [cx+tx-r*.45,h*f],[cx+tx+r*.38,h*f*.94],[cx+r,.64*h],[cx+r*1.12,.12*h],[cx+r,0]];
            b.prism(pts,face,i%3===0?basalt:charcoal,0,0,-face*.29,P.black);
            b.prism([[cx-r,.19*h],[cx-r*.5+tx,.68*h],[cx+tx,.83*h],[cx+r*.43,.5*h],[cx,.33*h]],
                face*.18,tint(basalt,b.rand(.49,1.09)),0,0,face*.23,charcoal);
            for(let j=0;j<4;j++){
                const v=b.rand(.18,.8),z=face*.326;
                b.rod([cx-.45*r,v*h,z],[cx+.42*r,(v+.036)*h,z],.05,j?P.hullDark:P.bronze,4);
            }
        }
    }));
}

// Exposed galleries on Blackglass. Interrupted walkways hang on two
// suspension rails above a pressure-sealed storefront.
export function galleries(b,d,x,y,z,n,w=4.4){
    b.at(x,y,z,()=>{
        b.box(0,0,0,n*w+.45,.46,3.9,P.iron,.08);
        for(let i=0;i<n;i++){
            const x=(i-(n-1)/2)*w;
            b.box(x,1.7,-.41,w-.13,3.2,2.52,i%2?d.trim:d.shell,.09);
            bank(b,x,1.45,.89,w-.48,6,i%4===0?P.teal:i%3===1?P.lamp:d.lamp);
            b.box(x,2.6,.95,w-.33,.64,.19,P.black);
            for(let j=0;j<3;j++)b.box(x-.93+j*.98,2.62,1.06,.68,.12,.1,j===1?P.iron:d.lamp);
            b.at(x,3.11,1.19,()=>b.box(0,0,0,w,.2,2,i%2?d.edge:P.rust),0,.38);
            b.rod([x-w*.44,-1.47,-1.34],[x-w*.44,-.15,1.52],.13,P.iron,5);
            b.box(x,.02,1.97,w*.76,.062,.1,i%3?P.lampSoft:d.lamp,0);
        }
        rail(b,0,.26,1.77,n*w,P.brass);
    });
}

// Flanged pressure shells of Cinder or red-and-cream storage at Torchwell.
export function vessel(b,d,x,y,z,r,h,storage=false){
    b.at(x,y,z,()=>{
        const hat=storage?P.bone:P.iron;
        b.lathe(0,0,0,[[.83*r,0],[r,h*.055],[r,h-.79*r],[.89*r,h-.42*r,hat],[.55*r,h-.14*r,hat],[0,h,hat]],18,d.trim);
        for(let i=0;i<5;i++){
            const yy=(.09+i*.195)*h;
            b.cyl(0,yy,0,r*1.035,.13*r,i===3?hat:P.iron,18);
            b.cyl(0,yy+.118*r,0,r*1.04,.031*r,i%2?P.bone:d.edge,18);
        }
        for(const a of [-1.12,-.93,.79]){
            const u=r*sin(a),v=r*cos(a);
            b.rod([u,0,v],[u,h-r*.5,v],.064*r,P.iron,6);
        }
        if(storage)b.cyl(0,h*.66,0,r*1.01,h*.105,P.bone,18);
        else for(let j=-3;j<=3;j++)b.at(0,h*.61,0,()=>{
            b.box(0,0,r, r*.275,h*.134,r*.12,P.iron,.036);
            b.box(0,0,1.062*r,r*.18,h*.113,.08,j%3?hot:P.flame,0);
        },j*.34);
        b.cyl(0,h-.06,0,r*.3,.16*r,P.iron,12);
        b.ball(0,h+.16*r,0,.07*r,.07*r,.07*r,P.red,7);
    });
}

export function derrick(b,d,x,y,z,s,angle=0){
    b.at(x,y,z,()=>{
        b.cyl(0,0,0,1.42,.54,P.iron,12);
        b.cyl(0,.54,0,1.1,.83,d.edge,12,.82);
        const points=[[0,1.38,0],[-1.86,5.86,0],[2.12,8.35,0],[5.16,7.42,0]];
        for(let i=0;i<4;i++){
            const [x,y,z]=points[i],r=.83-i*.127;
            b.rod([x,y,-r],[x,y,r],r,P.iron,12);
            b.rod([x,y,r],[x,y,r+.08],r*.72,d.edge,12);
            b.rod([x,y,r+.08],[x,y,r+.15],r*.28,P.black,12);
            if(i===3)continue;
            const [u,v]=points[i+1];
            for(const k of both){
                b.rod([x,y,k*r*.57],[u,v,k*r*.57],r*.57,d.edge,6);
                b.rod([x,y+.46,k*r*.65],[u,v+.49,k*r*.65],r*.15,P.steel,6);
            }
            cable(b,[x,y-.16,-.25],[u,v-.16,-.25],i===1?1.86:.79,.14);
        }
        b.box(5.15,6.91,0,.46,.91,.58,P.iron);
        b.cyl(5.16,6.04,0,.24,.68,P.copper,9);
        b.cyl(5.16,6.19,0,.28,.13,d.lamp,9);
    },angle,0,0,s);
}

// Nacre's drum laboratories and their blue-green circumferential galleries.
export function pod(b,d,x,y,z,r,scope=false){
    b.at(x,y,z,()=>{
        const profile=[[0,-1.21],[.48,-1.15],[.77,-.9],[.95,-.56],[1,-.28],[1,.22],[.88,.51],[.56,.86],[.36,1.01],[0,1.01]];
        b.lathe(0,0,0,profile,24,d.trim);
        for(const v of [-.35,.17]){
            b.cyl(0,v,0,1.009,.076,d.edge,24);
            for(let i=-6;i<7;i++)b.at(0,v,0,()=>{
                b.box(0,.044,1,.195,.031,.023,i%3?d.lamp:P.black,0);
            },tau*i/24);
        }
        for(let i=-3;i<=3;i++)b.at(0,0,0,()=>b.box(0,-.047,.997,.022,.34,.03,P.bone,0),i*.45);
        if(scope){
            b.cyl(0,.96,0,.37,.31,P.iron,14);
            b.at(0,1.18,0,()=>{
                b.cyl(0,-.39,0,.37,1.32,P.hullDark,12);
                for(const v of [0,.67,.91])b.cyl(0,v,0,.405,.08,d.edge,12);
                b.cyl(0,.98,0,.31,.035,P.black,12);
                b.cyl(0,1.02,0,.21,.014,P.teal,12);
            },.42,.89,-.58);
        }
    },0,0,0,r);
}

export function antenna(b,d,x,y,z,r,yaw=-.48,pitch=-.36){
    b.at(x,y,z,()=>{
        b.at(0,0,0,()=>{
            b.lathe(0,0,0,[[0,0],[.39,.035],[.71,.13],[1,.28],[1,.33],[.72,.19],[.38,.093],[0,.06]],30,P.bone);
            for(let i=0;i<16;i++)b.at(0,0,0,()=>{
                b.rod([0,.045,0],[0,.3,1],.012,P.hullLight,4);
                if(i%4===0)b.rod([0,.8,0],[0,.31,.81],.014,P.brass,5);
            },i*tau/16);
            b.lathe(0,0,0,[[1,.273],[1.023,.28],[1.023,.35],[.989,.35]],30,d.shell);
            b.cyl(0,.73,0,.078,.22,d.edge,8,.112);
            b.cyl(0,.91,0,.112,.03,d.lamp,8);
            b.cyl(0,-.38,0,.25,.42,d.shell,12);
        },0,PI/2);
    },yaw,pitch,0,r);
}

// The drydock curves back around the viewer. Each radial dock has its own
// plate, inspection light, glazed office and exposed lower truss.
export function torus(b,d,x,y,z,r,tilt){
    b.ghost(()=>b.at(x,y,z,()=>{
        for(let i=-9;i<=9;i++)b.at(0,0,0,()=>{
            b.box(0,0,-r,.181*r,.154*r,.184*r,d.shell,.034*r);
            b.box(0,.093*r,-r,.18*r,.056*r,.199*r,d.trim,.015*r);
            for(const v of [-.067,.057])b.box(0,v*r,-r*.903,.185*r,.011*r,.014*r,d.edge);
            b.box(0,0,-r*.906,.152*r,.049*r,.014*r,P.black);
            for(let j=-2;j<=2;j++)b.box(j*.028*r,.007*r,-r*.898,.019*r,.018*r,.006*r,(i+j)%3?P.ice:P.lamp,0);
            if(i%3===0){
                b.box(0,-.094*r,-r,.09*r,.07*r,.136*r,P.iron);
                b.rod([0,-.118*r,-r],[0,-.32*r,-r*.74],.01*r,P.iron,6);
            }
        },i*tau/32);
    },0,0,tilt));
}

export function bridgeCrane(b,d,x,y,z,width){
    truss(b,x,y,z,width,1.3,d.edge);
    b.box(x,y-.88,z,width,.33,.79,d.edge,.055);
    const hook=x+width*.108;
    b.box(hook,y-.81,z,3.3,1.19,1.41,d.shell,.08);
    for(const k of both){
        b.box(hook+k*1.26,y-.9,z,.54,1.3,1.65,d.edge);
        b.rod([hook+k*1.07,y-.93,z],[hook+k*.61,y-3.5,z],.048,P.black,5);
    }
    b.box(hook,y-3.45,z,1.61,.3,.44,d.edge);
    b.box(hook,y-3.62,z,1,.11,.44,d.lamp);
}
