// Haven Freeport (Acheron):
//   Concourse — Open circular civic courtyard with pleated ochre arcades,
//               glazed curved skybridge, ceramic-ivory torus collar & Acheron.
//   Bar       — "The Lantern" ochre-and-teak boardwalk pub & orbital veranda.
//   Market    — Bonded provisioners' arcade, avionics rig & Speedster cradle.
import * as T from 'three';
import {plants} from './stockArchitecture.js';
import {flyAlong} from './dockHulls.js';
import {visit,onward} from './helixMotion.js';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {
    P,crate,gauge,bottle,tumbler,lantern,stool,pipe,pendant,seal,
    filterBank
} from './opusHelixProps.js';
import {Figure,PLANT,SIT,PERCH,LEAN} from './opusHelixPeople.js';
import {Crowd,unload} from './dockCrowd.js';
import {
    TAU,crossing,acheronSign,screenPanel,flapBoard,acheronBanner,
    acheronSky,addAcheronHullLights,createAcheronBerth,buildDealerCradle,buildBarCast
} from './acheronPortKit.js';

const {PI,sin,cos,abs,min,max}=Math;

// Haven Freeport bespoke palette (derived from haven.glb & location data).
const H=Object.freeze({
    hull:paint(0x132a40,K.metal,.38,0,0,.62),
    hullMid:paint(0x274968,K.metal,.42,0,0,.58),
    hullDark:paint(0x0c1926,K.metal,.34,0,0,.5),
    armor:paint(0xb7ae8e,K.metal,.32,0,0,.68),
    armorLight:paint(0xd4ccb0,K.metal,.30,0,0,.56),
    ochre:paint(0xc98224,K.metal,.38,0,0,.76),
    ochreSoft:paint(0xd8a650,K.metal,.36,0,0,.68),
    copper:paint(0x944e28,K.brass,.64,0,0,.52),
    brass:paint(0xbe9246,K.brass,.70,0,0,.44),
    steel:paint(0x8e9da8,K.brass,.56,0,0,.42),
    teak:paint(0x5f3820,K.wood,.44,0,0,.52),
    teakDark:paint(0x382013,K.wood,.40,0,0,.48),
    sail:paint(0xd89638,K.cloth,.09,0,0,.48),
    sailCream:paint(0xdcd2b6,K.cloth,.08,0,0,.42),
    bannerBlue:paint(0x1a4268,K.cloth,.12,0,0,.36),
    bannerCream:paint(0xe2d8bc,K.cloth,.10,0,0,.32),
    medWhite:paint(0xd5dee0,K.metal,.36,0,0,.35),
    leaf:paint(0x3b7848,K.cloth,.12,0,0,.3),
    leafBright:paint(0x69a248,K.cloth,.14,0,0,.28),
    warm:paint(0xffb85c,K.glow,.5,2.4),
    warmSoft:paint(0xff9a42,K.glow,.45,1.45),
    cyan:paint(0x5ee0e8,K.glow,.5,2.6),
    glass:paint(0x28566e,K.glass,.90,.32),
});

function pleatedAwning(b,w,depth,drop,stripeA=H.sail,stripeB=H.sailCream,ribs=7){
    b.sheet(ribs*2,3,(u,v)=>{
        const pleat=.045*cos(u*ribs*TAU)*(1-v*.25);
        const sag=.07*sin(v*PI);
        const stripe=Math.floor(u*ribs)%2===0?stripeA:stripeB;
        return [(u-.5)*w,-drop*v-sag+pleat,v*depth,tint(stripe,.92+.14*pleat*10)];
    },stripeA,true,2);
    b.box(0,-drop-.03,depth,.06,.07,.06,H.copper);
    b.rod([-w/2,-drop,depth],[w/2,-drop,depth],.028,H.copper,6);
    for(const sx of [-1,1]){
        b.rod([sx*w*.46,-drop,depth],[sx*w*.46,-drop-.75,0],.022,H.hullMid,5);
    }
}

function planterBox(b,x,y,z,w,d,seed=1){
    const r=random(seed*29+7);
    b.at(x,y,z,()=>{
        b.box(0,.22,0,w,.44,d,H.teakDark,.03);
        b.box(0,.42,0,w+.06,.06,d+.06,H.copper,.015);
        b.ghost(()=>{
            const n=max(4,Math.round(w*5));
            for(let i=0;i<n;i++){
                const ux=(i/(n-1)-.5)*(w-.22)+r(-.05,.05),uz=r(-.3,.3)*d;
                const h=r(.28,.56);
                b.ball(ux,.48+h*.35,uz,.16,.12+h*.4,.15,i%2?H.leaf:H.leafBright,7);
                if(i%3===0)b.ball(ux+.04,.58+h*.5,uz+.03,.05,.05,.05,H.ochreSoft,5);
            }
        });
    });
}

function freeportRail(b,pts,h=1.0){
    b.ghost(()=>{
        for(let i=1;i<pts.length;i++){
            const [x0,z0]=pts[i-1],[x1,z1]=pts[i];
            const len=Math.hypot(x1-x0,z1-z0),n=max(1,Math.round(len/1.55));
            b.rod([x0,h,z0],[x1,h,z1],.034,H.brass,6);
            b.rod([x0,h*.52,z0],[x1,h*.52,z1],.022,H.steel,5);
            for(let k=0;k<=n;k++){
                const t=k/n,px=x0+(x1-x0)*t,pz=z0+(z1-z0)*t;
                b.box(px,h*.5,pz,.065,h,.065,H.hullMid,.01);
            }
        }
    });
}

// ============================================================================
// 1. HAVEN CONCOURSE — Circular Civic Courtyard & Skybridge Oculus
// ============================================================================
const HAVEN_PAD=[.6,.2],HAVEN_PARK=1.86;

function buildCourtyardApron(b){
    const [px,pz]=HAVEN_PAD;
    // Flush landing compass and taxi lines.
    b.ghost(()=>{
        b.at(px,.008,pz,()=>{
            for(const [r0,r1,col] of [[6.45,6.68,H.ochreSoft],[5.2,5.32,H.armorLight],[3.1,3.22,H.ochre]]){
                b.lathe(0,0,0,[[r1,0],[r0,0]],48,col);
            }
            for(let i=0;i<16;i++)b.at(0,0,0,()=>{
                b.box(0,.008,6.56,.38,.016,.11,i%2?H.cyan:H.warm,0);
                if(i%4===0)b.box(0,.004,4.25,.16,.008,1.35,H.ochreSoft,0);
            },TAU*i/16);
        });
        // Departure throat guide strips & foreground hazard chevrons
        for(const s of [-1,1]){
            for(let i=0;i<11;i++){
                const z=-6.8-i*1.85;
                b.box(px+s*5.4,.01,z,.16,.012,1.05,i%2?H.ochreSoft:H.cyan,0);
            }
        }
        for(let i=-5;i<=5;i++){
            b.at(px+i*1.05,.009,9.35,()=>b.box(0,0,0,.46,.01,.95,H.ochre,0),.52);
        }
    });
}

// Two covered entrances within the outer arcade. Balcony rail and visitors
// share the doorway transform, so the visitors stand on the actual ledge.
const arcades=[[-13.8,-9.2,.68],[13.4,-9.6,-.64]];
function balconyVisitor([x,z,a]){
    const u=-Math.sign(a)*1.44,v=1.22;
    return {x:x+u*cos(a)+v*sin(a),y:5.52,z:z+v*cos(a)-u*sin(a),yaw:a};
}

function buildHavenArcadesAndRing(b,glow,lights){
    const cx=.6,cz=-3.0,R=21.2;
    // Left curved amphitheatre wall & 4 radial covered merchant arcades curving forward around the court
    for(let i=0;i<4;i++){
        const a=-.56-i*.28;
        const wx=cx+sin(a)*R,wz=cz-cos(a)*R;
        b.at(wx,0,wz,()=>{
            // Stepped boardwalk plinth (radius >= 18.8m, well outside 8.9m pad!)
            b.box(0,.16,1.15,5.8,.32,2.4,H.armor,.04);
            b.box(0,6.2,-.95,6.1,12.4,2.1,H.hull,.12);
            for(const s of [-1,1]){
                b.box(s*2.82,6.2,.18,.54,12.4,.72,H.armor,.06);
                b.box(s*2.82,3.1,.58,.12,4.4,.08,H.hullMid);
            }
            // Ground shopfront counter, warm interior & pleated ochre-cream awning
            b.box(0,1.85,.12,4.8,3.1,.18,H.hullDark);
            b.box(0,2.05,.22,4.2,1.7,.06,i%2?H.warm:H.warmSoft,.02);
            for(const m of [-1.4,0,1.4])b.box(m,2.05,.27,.11,1.76,.06,H.ochre);
            b.box(0,.68,.55,4.9,.96,.72,H.copper,.04);
            b.box(0,1.18,.58,5.05,.09,.82,H.teak,.02);
            b.at(0,3.55,.22,()=>pleatedAwning(b,5.35,2.35,.68,i%2?H.sail:H.sailCream,i%2?H.sailCream:H.sail,7));
            // Upper inhabited court gallery (y = 5.5m & y = 9.4m)
            b.box(0,5.35,.62,5.9,.34,1.55,H.armor,.04);
            b.at(0,5.51,0,()=>freeportRail(b,[[-2.7,1.3],[2.7,1.3]],.95));
            b.box(0,8.35,.2,5.82,.18,.55,H.ochre);
            if(i%2===0)plants(b,0,5.65,1.39,4.6,{hull:H.hull,lamp:H.warmSoft,variant:i});
            for(const a of [-1,1]){
                b.box(a*2.7,8.68,.44,.28,6.32,.48,H.hullMid,.04);
                b.rod([a*2.7,5.32,1.35],[a*2.7,4.37,.32],.12,H.copper,5);
            }
            for(let w=-2;w<=2;w++){
                b.box(w*1.02,6.85,.16,.78,1.25,.08,(w+i)%3===0?H.cyan:H.warmSoft,.02);
                b.box(w*1.02,10.2,.16,.78,1.1,.08,H.warm,.02);
            }
            b.box(0,8.9,.35,5.9,.32,.9,H.armorLight,.04);
        },-a);
        const lx=cx+sin(a)*(R-2.4),lz=cz-cos(a)*(R-2.4);
        lights.push({p:[lx,3.1,lz],i:11,r:8.5,soft:.85});
        glow.add(lx,2.95,lz,2.1,0xffa84c,.26);
    }

    for(const [x,z,a] of arcades)b.at(x,0,z,()=>{
        b.box(0,5.48,-1.25,6.35,10.96,3.54,H.hull,.14);
        for(const s of [-1,1]){
            b.box(s*2.88,5.48,.78,.62,10.96,.79,H.armor,.05);
            b.box(s*2.88,2.4,1.19,.13,3.3,.06,H.warm);
            b.box(s*1.03,1.91,.56,2,3.82,.16,H.hullMid,.06);
            b.box(s*1.03,2.25,.65,1.63,.8,.04,H.teakDark);
            b.box(s*1.03,2.25,.68,1.46,.65,.035,H.warmSoft);
            b.rod([s*2.24,5.28,1.85],[s*2.24,3.25,.62],.08,H.copper,6);
        }
        b.box(0,4.52,.90,5.36,.9,.72,H.hullDark,.04);
        b.box(0,5.36,1.21,6.24,.32,1.97,H.armor,.04);
        b.at(0,5.52,0,()=>freeportRail(b,[[-3,.6],[-3,2.1],[3,2.1],[3,.6]],1));
        for(let i=-1;i<=1;i++)b.box(i*1.6,6.86,.55,1.35,1.48,.1,H.warm,.025);
        b.box(0,10.91,.78,6.32,.22,1.18,H.armor,.04);
    },a);
    // Market portal header & Haven ringed-orb banner on the left wing
    b.at(-13.8,0,-9.2,()=>{
        b.box(0,4.55,1.2,4.6,.72,.22,P.black,.04);
        acheronSign(b,'MARKET',0,4.34,1.34,.38,H.cyan);
        acheronBanner(b,2.6,8.2,1.15,1.85,5.2,'haven',H.bannerBlue,H.ochreSoft,H.warm);
    },.68);
    b.at(-13.6,0,5.4,()=>{
        crate(b,1.45,.95,1.15,H.medWhite,H.cyan);
        b.at(.15,.96,0,()=>crate(b,.95,.66,.88,H.ochre,H.armorLight),.2);
    },.36);
    planterBox(b,-13.2,0,2.2,1.7,.85,3);

    // Right curved amphitheatre wall: "THE LANTERN" bar terrace & commuter galleries
    for(let i=0;i<3;i++){
        const a=.58+i*.29;
        const wx=cx+sin(a)*R,wz=cz-cos(a)*R;
        b.at(wx,0,wz,()=>{
            b.box(0,.16,1.1,5.9,.32,2.3,H.armor,.04);
            b.box(0,6.2,-.95,6.1,12.4,2.1,H.hull,.12);
            for(const s of [-1,1])b.box(s*2.82,6.2,.18,.54,12.4,.72,H.armor,.06);
            b.box(0,2.0,.16,4.6,2.6,.12,H.teakDark,.03);
            for(let w=-1;w<=1;w++){
                b.box(w*1.42,2.05,.24,1.12,1.95,.06,H.warm,.02);
            }
            b.at(0,3.62,.2,()=>pleatedAwning(b,5.2,2.1,.58,H.sail,H.sailCream,6));
            b.box(0,5.35,.65,5.9,.34,1.6,H.armor,.04);
            b.at(0,5.51,0,()=>freeportRail(b,[[-2.7,1.3],[2.7,1.3]],.95));
            b.box(0,8.35,.2,5.82,.18,.55,H.ochre);
            if(i%2===0)plants(b,0,5.65,1.39,4.6,{hull:H.hull,lamp:H.warmSoft,variant:i});
            for(const a of [-1,1]){
                b.box(a*2.7,8.68,.44,.28,6.32,.48,H.hullMid,.04);
                b.rod([a*2.7,5.32,1.35],[a*2.7,4.37,.32],.12,H.copper,5);
            }
            for(let w=-2;w<=2;w++){
                b.box(w*1.02,6.85,.16,.78,1.25,.08,(w+i)%2?H.warm:H.cyan,.02);
                b.box(w*1.02,10.2,.16,.78,1.1,.08,H.warmSoft,.02);
            }
        },-a);
        const lx=cx+sin(a)*(R-2.4),lz=cz-cos(a)*(R-2.4);
        lights.push({p:[lx,3.2,lz],i:11,r:8.5,soft:.85});
        glow.add(lx,3.0,lz,2.1,0xffad52,.28);
    }
    b.at(13.4,0,-9.6,()=>{
        b.box(0,4.72,1.3,5.2,.74,.22,P.black,.04);
        acheronSign(b,'LANTERN',0,4.51,1.44,.38,H.warm);
        acheronBanner(b,-2.5,8.3,1.15,1.85,5.2,'haven',H.bannerBlue,H.ochreSoft,H.warm);
    },-.64);
    planterBox(b,13.4,0,-1.8,1.7,.85,9);

    // A supported runway over the receiving shelf. Keep the two columns
    // outside the hoist's full travel, including the loaded spreader.
    for(const x of [10.26,14.74]){
        b.box(x,3.99,-2.4,.31,7.98,.49,H.armor,.04);
        b.box(x,.42,-2.4,.58,.84,.68,H.hullMid,.05);
        b.box(x,6.97,-2.12,.13,1.14,.08,H.warm);
    }
    b.box(12.5,8.04,-2.4,4.98,.38,.72,H.hullMid,.04);
    b.box(12.5,7.96,-2.02,4.96,.085,.12,H.copper);

    // Right-foreground Freeport Refit & Cargo Hoist Arch (`services` zone, x = 15.0, z = 3.8)
    b.at(15.0,0,3.8,()=>{
        b.box(0,3.2,-1.8,6.4,6.4,.48,H.hull,.08);
        for(const s of [-1,1]){
            b.box(s*2.95,3.2,-.3,0.52,6.4,3.2,H.armor,.06);
            b.box(s*2.95,3.0,1.32,.14,3.8,.08,H.cyan);
        }
        b.box(0,6.25,-.2,6.8,.56,3.5,H.armorLight,.08);
        b.box(0,5.88,1.56,5.6,.58,.18,H.hullDark,.04);
        acheronSign(b,'REFIT',0,5.69,1.68,.35,H.ochreSoft);
        filterBank(b,0,5.15,-1.52,5.1,5,H.armor,H.cyan);
        // Twin coolant & fuel manifold skids (for the Haven-Cinderfall coolant shuttle!)
        for(const s of [-1,1]){
            b.cyl(s*1.45,.22,-.65,.46,1.85,H.medWhite,14);
            b.cyl(s*1.45,1.55,-.65,.48,.14,H.cyan,14);
            gauge(b,s*1.45,1.15,-.17,.13);
        }
        screenPanel(b,0,1.45,-.85,1.15,.68,0x58e4ea);
    },-.68);
    lights.push({p:[12.2,4.6,2.8],i:16,r:9.5,soft:1.1,cool:1});

    // ---- Departure Portal Towers & Curved Glazed Civic Skybridge (z = -18.2) ----
    // Portal clear opening: x in [-9.2, +10.4] (19.6m wide!), y in [0, 12.6m].
    for(const s of [-1,1]){
        const px=cx+s*10.55;
        b.box(px,8.6,-18.2,1.9,17.2,2.8,H.armor,.14);
        b.box(px-s*.86,6.3,-18.2,.24,12.2,.62,H.ochre,.04);
        b.box(px-s*.99,6.3,-17.85,.10,11.4,.14,H.cyan);
        glow.add(px-s*1.02,6.2,-17.7,1.5,0x5ce0ea,.42,0,3.2);
    }
    // The soffit of the elevated walk curves down onto both lift towers.
    for(const side of [-1,1]){
        const curve=[];
        for(let i=0;i<=10;i++){
            const a=i*PI/20;
            curve.push([cx+side*(4.4+5.23*sin(a)),7.35+5.1*cos(a),-16.76]);
        }
        b.tube(curve,.54,9,H.hull);
        b.tube(curve.map(([x,y,z])=>[x,y-.22,z+.45]),.085,6,H.ochreSoft);
        for(let i=1;i<10;i+=2){
            const [x,y,z]=curve[i];
            b.rod([x,y,z],[x,13.2,z],.085,H.brass,5);
            b.ball(x,y-.48,z+.3,.15,.13,.16,H.warm,6);
        }
        for(const y of [1.32,4.41,8.6,12.9,16.9]){
            b.box(cx+side*10.55,y,-18.2,2.1,.38,3,H.hullMid,.1);
            b.box(cx+side*10.55,y+.01,-16.64,1.2,.09,.16,H.warmSoft);
        }
    }
    // Portal upper lintel beam at y = 13.05 (bottom at 12.6m)
    b.box(cx,13.05,-18.2,22.8,.9,2.4,H.hull,.08);
    b.box(cx,12.62,-17.02,19.6,.12,.14,H.ochreSoft);

    // High Curved Inhabited Civic Skybridge arcing across at y = 13.6..16.7m
    const bridgeSegs=14;
    for(let i=0;i<bridgeSegs;i++){
        const u0=i/bridgeSegs-.5,u1=(i+1)/bridgeSegs-.5,um=(u0+u1)*.5;
        const bx=cx+um*28.5,bz=-18.4-cos(um*PI)*2.8,ry=-sin(um*PI)*.28;
        b.at(bx,15.05,bz,()=>{
            b.box(0,-1.1,0,2.25,.42,2.7,H.armor,.04);
            b.box(0,1.28,0,2.25,.38,2.8,H.armorLight,.04);
            b.box(0,.1,0,2.15,2.05,2.2,H.hullDark);
            b.box(0,.14,1.14,1.72,1.28,.08,i%3===1?H.cyan:H.warm,.02);
            b.box(0,.14,1.2,1.78,.08,.08,H.ochre);
            // Silhouetted skybridge pedestrian in every third bay
            if(i%3===0)b.box(.2,-.22,1.06,.28,.82,.12,H.hull,.04);
        },ry);
    }
    // Haven nameplate centered on the skybridge fascia
    b.box(cx,16.45,-20.9,7.4,1.12,.36,H.hull,.06);
    acheronSign(b,'HAVEN',cx,16.12,-20.68,.64,H.warm);

    // ---- Ghosted Outer Habitat Torus Collar & Stepped Lantern Towers --------
    // Continuous curved white ceramic outer ring collar + grounded outer hull terrace below flight corridor
    b.ghost(()=>{
        for(const s of [-1,1]){
            const pts=[];
            for(let j=0;j<=10;j++){
                const a=.18+j*.135;
                pts.push([cx+s*(15.5+sin(a)*26),3+j*4.2,-42-cos(a)*10]);
            }
            b.tube(pts,2.35,8,H.armorLight);
            b.tube(pts.map(([x,y,z])=>[x-s*1.6,y,z+.6]),.65,6,H.hullMid);
            for(let j=1;j<9;j+=2){
                const [rx,ry,rz]=pts[j];
                b.box(rx-s*2.2,ry,rz+.8,.18,2.2,1.1,j%4===1?H.warm:H.cyan);
            }
        }
        // Continuous lower outer docking hull rim at y = -1.6 (well below y=4.4 departure lane!)
        b.box(cx,-2.2,-68,54,3.4,12,H.hull,.24);
        b.box(cx,-.35,-62.2,52,.42,1.2,H.armor,.08);
        // Flanking stepped lantern crown towers seated firmly on the outer rim (keeping centre flight lane wide open!)
        for(const [tx,ty,tz,tw,th] of [[-16.5,5.2,-66,8.2,11.5],[17.5,4.8,-68,7.8,10.8]]){
            b.box(tx,ty,tz,tw,th,tw*.85,H.hull,.2);
            b.box(tx,ty+th*.5+.5,tz,tw*.84,1.0,tw*.74,H.ochre,.1);
            b.box(tx,ty+th*.5+1.35,tz,tw*.60,1.0,tw*.52,H.warm,.06);
            for(let r=0;r<3;r++){
                b.box(tx,ty-1.8+r*2.2,tz+tw*.43,tw*.74,.40,.08,r%2?H.cyan:H.warmSoft);
            }
            b.rod([tx,ty+th*.5+1.8,tz],[tx,ty+th*.5+5.0,tz],.12,H.steel,6);
            b.ball(tx,ty+th*.5+5.1,tz,.2,.2,.2,P.red,6);
        }
    });
}

export function* concourse({scene,camera,ship=null,look}){
    const b=new Build(701,look.lowPower?.74:1),glow=new Glows(),r=random(709);
    const lights=[];

    // Acheron black hole & full golden lensed disk framed cleanly above the skybridge
    acheronSky(look,scene,{
        hole:[6.5,6.12],radiusDeg:1.73,inclination:.25,rollDeg:-17,doppler:1,
    });
    yield;

    buildCourtyardApron(b);
    buildHavenArcadesAndRing(b,glow,lights);
    // Ship solid bounce proxy
    b.solid(HAVEN_PAD[0],1.5,HAVEN_PAD[1],2.4,.75,3.4);
    yield;

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(703);
    deck.quad([-30,0,22],[30,0,22],[30,0,-38],[-30,0,-38],paint(0x46515e,K.deck,.68,0,0,.74));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.46,wet:.62});

    lights.push(
        {p:[.6,10.5,3.5],i:62,r:20,soft:2.8},
        {p:[.6,8.5,-11],i:78,r:22,soft:3.0,cool:1},
        {p:[-8.5,6.5,6],i:34,r:14,soft:1.8},
        {p:[9.5,6.0,6.5],i:30,r:14,soft:1.8,cool:1},
        {cool:1,p:[4,18,-8],i:95,r:34,soft:3.5}
    );
    yield* look.lightSteps({min:[-22,0,-22],max:[22,17,18],cell:look.lowPower?.95:.76},b.finishRoom(),lights,{bounce:.46,ambient:[.032,.072]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.68,.36);
    u.uCool.value.setRGB(.30,.72,.92);
    u.uFog.value.setRGB(.035,.068,.12);
    u.uOpen.value=1;
    u.uHaze.value=.0019;
    u.uFar.value=1.65;
    u.uGain.value=.74;

    // Atmospheric dust motes & beacon halos
    for(let i=0;i<36;i++){
        glow.drift(r(-13,13),r(.5,4.6),r(-11,11),r(.016,.032),i%3?0xffd699:0x7ee8f2,.36,r(.04,.11),r(2.0,4.2),.5);
    }
    glow.mesh(look,scene);

    // Animated overhead bonded-cargo hoist on the right refit arch (x = 11.4..13.6, clear of pad!)
    const trolleyB=new Build(705);
    trolleyB.box(0,-.077,0,1.9,.646,1.2,H.ochre,.06);
    const boxB=new Build(706);
    crate(boxB,1.55,1.02,1.15,H.bannerBlue,H.ochreSoft);
    const stepHoist=unload(scene,look,trolleyB.mesh(look.surface,scene),boxB,{
        from:13.4,to:11.6,y:7.6,z:-2.4,drop:1.35,height:3.2,width:1.55,depth:1.15,boxHeight:1.02,duration:6.2,
    });
    yield;

    // Pedestrian crowd on clear perimeter boardwalk lanes (all > 9.4m from pad center & clear of refit arch!)
    const crowd=new Crowd(look,scene,[
        visit(-9.8,11.5,-9.8,1.5,1.06,-1.5,-2.6),
        visit(-11.0,-.5,-11.0,10.5,1.14,4.0,.4),
        visit(9.6,11.2,9.6,2.2,1.04,-2.2,1.6),
        visit(10.6,5.2,10.6,11.4,1.10,4.5,-.5),
        onward(visit(-8.5,-13.8,-3.2,-13.8,1.02,1.0,PI),visit(-3.2,-13.8,-8.4,-13.8,.98,17.0,.2)),
        {x:-10.6,y:0,z:-4.2,yaw:.95},
        {x:10.4,y:0,z:-4.6,yaw:-1.15},
        ...arcades.map(balconyVisitor),
    ]);
    yield;

    // Foreground articulated cast: Freeport factor, Verdant trader, and pad marshal
    const cast=[];
    const put=(id,x,z,yaw,o={})=>{
        const f=new Figure(look,id,o);
        f.root.position.set(x,o.y??0,z);
        f.root.rotation.y=yaw;
        scene.add(f.root);
        cast.push(f);
        return f;
    };
    const berthSys=createAcheronBerth(scene,look,ship,{
        pad:HAVEN_PAD,parkYaw:HAVEN_PARK,restY:.40,liftTo:4.35,travelZ:66,
        shield:{x:HAVEN_PAD[0],z:-18.2,w:19.6,h:12.6,cut:1.3,sill:0},
    });
    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffd49c,keyPower:3.6,keyPos:[8,18,-16],
        fillColor:0x66d2e8,fillPower:2.4,fillPos:[-12,9,10],
    });

    let slate;
    const factor=put('crew',-8.2,7.2,.96,{
        phase:2,spine:{slouch:.08,twist:.06},hands:[.4,.82],
        dress:{coat:paint(0x21486b,K.cloth,.18),sleeve:0x1e4160,vest:paint(0xc9882c,K.cloth,.2)},
        attention(g,t){const rd=smooth(-.2,.6,sin(t*.64));g.rd=rd;g.pitch+=.08+.28*rd;},
        move(g){
            const y=1.14+.04*g.rd;
            slate.position.set(.015,y,.34);slate.rotation.set(-1.05,.04,.04);
            g.left.reach(.14,y-.05,.29,[-.46,.28,.82],[-.58,.6,.1]);
            g.right.reach(-.16,1.16,.24,[.58,-.36,.74],[.28,-.96,.16]);
        },
    });
    slate=factor.hold(q=>{
        q.box(0,0,0,.24,.17,.016,H.hullDark,.006);
        for(let i=0;i<4;i++)q.box(-.015,.04-i*.026,.012,.14-i*.012,.008,.002,i===0?H.warm:H.cyan);
    },look.surface);

    put('stock-traffic',-7.0,7.9,-2.05,{
        phase:6,spine:{slouch:.12,twist:-.1},hands:[.52,.6],
        dress:{coat:paint(0x885c34,K.cloth,.18),sleeve:0x7b522e},
        move(g,t){
            const b2=.02*sin(t*.9);
            g.right.reach(-.19,.98+b2,.18,[.4,-.6,.5],[.75,-.1,-.4]);
            g.left.reach(.19,.96-b2,.16,[-.3,-.75,.4],[-.85,0,.2]);
        },
    });

    let wands;
    const marshal=put('docker',8.1,7.8,-2.35,{
        legs:PLANT,hands:[1.2,1.2],
        dress:{coat:paint(0x2c4b63,K.cloth,.16),vest:paint(0xd68c28,K.cloth,.2)},
        attention(g){g.pitch-=.12+.26*berthSys.aloft;},
        move(g,t){
            const e=smooth(.01,.22,berthSys.aloft),w=e*(.5+.5*sin(t*3.2));
            for(let i=0;i<2;i++){
                const k=i?1:-1,y=.88+.52*e+.15*w,x=.28+.11*e,z=.12+.14*e;
                (i?g.left:g.right).reach(k*x,y,z,[k*.2,-.8+1.5*e,.55],[-k,.12,.1]);
                wands[i].position.set(k*x,y+.02,z+.06);
                wands[i].rotation.set(2.3-2.1*e,0,-k*(.2+.32*w));
            }
        },
    });
    wands=[0,1].map(()=>marshal.hold(q=>{
        q.cyl(0,-.09,0,.016,.15,H.hullDark,8);
        q.cyl(0,.06,0,.02,.32,H.cyan,8);
    },look.surface));


    const shade=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.68]),
        [HAVEN_PAD[0],0,HAVEN_PAD[1],4.2,5.4,.68,HAVEN_PARK],
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.43,.43,.72]),
        [-13.6,0,5.4,1.3,1.0,.66,.36],
    ]);
    const shipShadeIdx=crowd.shades.length;

    const anchors={};
    const mark=(id,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('ship',HAVEN_PAD[0],.40+berthSys.tall+.75,HAVEN_PAD[1]);
    mark('market',-11.9,4.55,-3.6);
    mark('bar',11.4,4.75,-6.4);
    mark('services',11.9,4.2,2.8);
    mark('den',-5.2,1.3,4.8);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new T.Vector3(-6.04,3.54,23.36),aim=new T.Vector3(.38,4.14,-6.61);
    return {
        anchors,mirror,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.68/max(.4,aspect))*180/PI,30,60);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.68+.17*sin(t*.12),eye.y+.05*sin(t*.09+1),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            berthSys.idle(t);
            stepHoist(t);
            crowd.update(t);
            for(const f of cast)f.update(t,f.id===hovered);
            for(let i=0;i<crowd.shades.length;i++){
                const q=crowd.shades[i];
                shade.at.setXYZ(i,q.x,q.y,q.z);
            }
            shade.at.needsUpdate=true;
        },
        flight(f,landing){
            berthSys.flight(f,landing);
            shade.size.setZ(shipShadeIdx,.68*(1-smooth(0,.46,f)));
            shade.size.needsUpdate=true;
        },
        traffic(t,hauler,escort){
            const a=crossing(t,1.32,-20,242);
            const e=crossing(t,2.45,-20,242);
            flyAlong(hauler,a,11.5,-104,1,0,0,.32);
            flyAlong(escort,-e,7.2,-86,-1,0,0,-.44);
        },
        dispose(){disposeLights();},
    };
}

// ============================================================================
// 2. HAVEN BAR — "The Lantern" Ochre-and-Teak Freeport Veranda
// ============================================================================
export function* bar({scene,camera,people=[],seats={},look}){
    const b=new Build(721,look.lowPower?.75:1),glow=new Glows(),r=random(729);
    const TOP=1.06,CEIL=3.75;

    acheronSky(look,scene,{
        hole:[6.7,3.8],radiusDeg:1.64,inclination:.24,rollDeg:-15,doppler:1,
    });
    yield;

    // Left bulkhead & overhead structural ribs (opening cleanly onto orbital promenade on right/rear!)
    b.box(-5.95,CEIL/2,.2,.38,CEIL,9.6,H.hull,.04);
    b.box(-3.1,CEIL/2,-3.65,6.1,CEIL,.34,H.hull,.04);
    b.box(-.2,CEIL+.24,.2,12.2,.48,9.6,H.hullDark,.06);
    for(let z=-3.2;z<=3.6;z+=1.7){
        b.box(-5.72,CEIL/2,z,.24,CEIL,.24,H.armor,.03);
        b.box(-.2,CEIL-.08,z,11.8,.22,.22,H.hullMid,.02);
    }
    pipe(b,[[-5.7,3.35,-3.3],[-5.7,3.35,3.8]],.11,H.copper,1.5);

    // Subtle high acoustic canvas sail overhead (kept high so the entire starry Acheron vista stays open!)
    b.ghost(()=>{
        b.sheet(12,5,(u,v)=>{
            const sag=.16*sin(u*PI)*sin(v*PI);
            return [-.6+u*5.4,3.66-sag,-1.8+v*4.2,v>.82?H.sail:tint(H.sailCream,.78)];
        },H.sailCream,true,2);
    });

    // Freeport Ringed-Orb banners flanking the open orbital portal
    acheronBanner(b,-.25,2.45,-3.42,.92,2.15,'haven',H.bannerCream,H.bannerBlue,H.cyan);
    acheronBanner(b,5.45,2.45,-1.6,.92,2.15,'haven',H.bannerCream,H.bannerBlue,H.cyan);
    b.box(5.75,CEIL/2,-1.6,.42,CEIL,.52,H.armor,.05);

    // Weathered yellow-ochre & teak Freeport Counter along left-rear (-4.5..-0.9, z = -1.15)
    b.box(-2.7,.52,-1.22,3.95,1.0,.68,H.ochre,.03);
    for(let i=0;i<5;i++){
        const x=-4.22+i*.76;
        b.box(x,.52,-.86,.64,.74,.05,H.ochreSoft,.015);
        b.box(x+.38,.52,-.85,.07,.88,.07,H.hullMid,.01);
    }
    b.box(-2.7,TOP-.04,-1.18,4.15,.09,.84,H.teak,.025);
    b.rod([-4.68,.20,-.72],[-.72,.20,-.72],.022,H.brass,8);

    // Back-bar apothecary/infusion shelves & potted Verdant ferns
    b.box(-2.7,.48,-3.18,4.1,.96,.52,H.hullMid,.03);
    b.box(-2.7,.98,-3.16,4.2,.06,.58,H.teak,.015);
    for(let k=0;k<2;k++){
        const sx=-3.55+k*1.72;
        b.box(sx,1.82,-3.34,1.52,1.56,.26,H.teakDark,.03);
        b.box(sx,1.82,-3.44,1.38,1.42,.04,paint(0xd88834,K.glow,.5,.55));
        for(const [ri,ry] of [1.04,1.48,1.92].entries()){
            b.box(sx,ry,-3.26,1.42,.03,.26,H.teak);
            for(let j=0;j<7;j++)bottle(b,sx-.52+j*.17,ry+.02,-3.26,.25+.05*((j+ri)%3),j+ri*3+k,1.3);
        }
    }
    // Freeport Guild Seals & "LANTERN" header above back bar (`guilds` anchor)
    b.box(-2.7,2.92,-3.24,4.2,.52,.28,H.hullDark,.04);
    acheronSign(b,'LANTERN',-3.15,2.76,-3.08,.26,H.warm);
    seal(b,-1.35,2.92,-3.08,.21,'trade',H.brass);
    seal(b,-.88,2.92,-3.08,.21,'star',H.copper);
    filterBank(b,-2.7,3.44,-3.28,4.1,5,H.armor,H.cyan);

    // Split-flap Commuter & Freight Contracts Board on left wall (`missions` anchor)
    b.at(-5.68,2.22,-1.15,()=>flapBoard(b,0,0,0,1.65,.88,H.hullDark,H.brass),PI/2);

    // Haven Scrip Validator & Brass Comm Transceiver on counter (`message` anchor)
    b.at(-3.85,TOP+.005,-.98,()=>{
        b.box(0,.14,0,.34,.24,.22,H.copper,.03);
        screenPanel(b,0,.15,.10,.24,.15,0x5ce6ee,H.hullDark);
        b.rod([.13,.26,-.05],[.18,.52,-.07],.005,H.steel,5);
        b.ball(.18,.53,-.07,.014,.014,.014,H.cyan,6);
    },.28);
    tumbler(b,-2.65,TOP+.005,-.94);
    tumbler(b,-1.45,TOP+.005,-.96,1,0xc67420);
    bottle(b,-2.95,TOP+.005,-1.32,.32,2);
    lantern(b,-4.35,TOP+.005,-1.02,.95);
    planterBox(b,-.35,0,-3.15,.95,.68,14);

    // Stools along counter & two warm timber bistro tables overlooking the promenade
    const stoolXs=[-3.45,-2.35,-1.25];
    for(const sx of stoolXs)stool(b,sx,-.28,.72,H.teakDark);

    for(const [tx,tz] of [[1.45,-.85],[2.65,2.05],[-3.85,2.45]]){
        b.at(tx,0,tz,()=>{
            b.cyl(0,0,0,.25,.04,H.hullMid,14);
            b.cyl(0,.04,0,.05,.68,H.brass,10);
            b.box(0,.74,0,.92,.06,.78,H.teak,.02);
            lantern(b,.16,.77,-.12,.82);
            tumbler(b,-.20,.77,.14);
        });
    }
    for(const [cx,cz,cyaw] of [[.75,-.85,1.45],[2.15,-.85,-1.45],[1.92,2.05,1.4],[3.38,2.05,-1.4]]){
        stool(b,cx,cz,.45,H.ochre);
        void cyaw;
    }

    // Open Orbital Promenade Rail (z = -3.65, x = -0.1..+5.5) & Lower Dock Vista beneath Acheron
    freeportRail(b,[[-.05,-3.55],[5.5,-3.55]],1.02);
    b.box(2.72,.12,-3.62,5.6,.24,.22,H.armor,.03);
    b.ghost(()=>{
        // Haven's lower passenger quay & stepped lantern terminal set low so Acheron shines above it
        b.box(3.2,-2.2,-22,26,.9,10,H.hull,.12);
        b.box(.6,-.65,-21.5,4.2,2.3,3.6,H.hullMid,.12);
        b.box(.6,.75,-21.5,3.1,.65,2.8,H.ochre,.08);
        for(let i=-2;i<=2;i++)b.box(.6+i*.68,-.25,-19.66,.40,.28,.06,i%2?H.warm:H.cyan);
        b.rod([-.2,1.1,-21.5],[-.2,3.4,-21.5],.07,H.steel,6);
        b.ball(-.2,3.5,-21.5,.11,.11,.11,P.red,6);
        // Outer white ceramic torus collar curving up on far right
        const pts=[];
        for(let j=0;j<=6;j++)pts.push([13.5+j*1.6,-2+j*2.4,-36]);
        b.tube(pts,1.25,7,H.armorLight);
    });
    yield;

    // Herbs grown along the veranda. Leave the diners' eye line clear.
    plants(b,3.98,.66,-3.38,2.91,{hull:H.teak,lamp:H.warmSoft,variant:7});
    for(const x of [-4.6,-3.5,-2.4,-1.3]){
        b.box(x,2.02,-3.15,1.06,.075,.29,H.copper);
        for(let i=0;i<4;i++){
            const xx=x-.38+i*.22;
            b.cyl(xx,2.06,-3.1,.073,.22+.02*i,i%2?H.glass:H.brass,8);
            b.cyl(xx,2.25+.02*i,-3.1,.036,.105,H.ochre,8);
        }
    }
    // Hanging marine cage pendants
    for(const [lx,lz] of [[-3.6,-.95],[-2.0,-.95],[1.45,-.85],[2.65,2.05]]){
        pendant(b,lx,2.52,lz,CEIL,.18,H.copper);
        glow.add(lx,2.48,lz,.65,0xffa84a,.38);
    }
    glow.add(1.61,.88,-.97,.42,0xffa444,.52,A.flame);
    glow.add(2.81,.88,1.93,.42,0xffa444,.52,A.flame);
    for(let i=0;i<36;i++)glow.drift(r(-4.8,4.6),r(.4,2.4),r(-2.8,3.2),r(.008,.015),0xffd8a0,.36,r(.02,.06),r(1.2,2.2),.25);

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(723);
    deck.quad([-6.2,0,7.8],[6.8,0,7.8],[6.8,0,-3.8],[-6.2,0,-3.8],paint(0x4a525c,K.deck,.66,0,0,.52));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.34:.48,wet:.58});

    const lights=[
        {p:[-3.5,2.4,-.95],i:3.4,r:4.8,soft:.42},
        {p:[-1.9,2.4,-.95],i:3.4,r:4.8,soft:.42},
        {p:[-2.7,1.7,-2.8],i:2.2,r:4.0,soft:.5},
        {p:[1.45,2.35,-.85],i:3.2,r:5.2,soft:.55},
        {p:[2.65,2.35,2.05],i:3.0,r:5.0,soft:.55},
        {cool:1,p:[3.4,2.6,-2.8],i:12,r:11,soft:1.2},
        {p:[4.2,2.8,-2.6],i:8.5,r:9.5,soft:1.1},
    ];
    yield* look.lightSteps({min:[-6.1,0,-3.8],max:[6.4,3.8,6.8],cell:look.lowPower?.28:.22},b.finishRoom(),lights,{bounce:.45,ambient:[.028,.055]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.66,.35);
    u.uCool.value.setRGB(.34,.70,.92);
    u.uFog.value.setRGB(.035,.065,.115);
    u.uOpen.value=1;
    u.uHaze.value=.0022;
    u.uFar.value=1.8;
    u.uGain.value=.68;
    glow.mesh(look,scene);
    yield;

    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffd29a,keyPower:3.4,keyPos:[10,14,-12],
        fillColor:0x66c8e8,fillPower:2.2,fillPos:[-8,6,8],
    });

    const anchors={};
    const cast=yield* buildBarCast({
        scene,look,people,seats,anchors,
        staff:{
            x:-2.65,y:.05,z:-2.02,yaw:.18,rig:'crew',
            dress:{coat:paint(0x284e6e,K.cloth,.18),sleeve:0x234460,vest:paint(0xc9862a,K.cloth,.2)},
        },
        contactSlots:{
            crew:{x:-3.35,z:.68,yaw:.76,pose:'pad',legs:LEAN,
                dress:{coat:paint(0x25496a,K.cloth,.18),sleeve:0x20405e}},
            'stock-traffic':{x:-2.35,y:-.12,z:-.28,yaw:.55,legs:PERCH,
                dress:{coat:paint(0x8c5a32,K.cloth,.18),sleeve:0x7c502c}},
            'lane-patron':{x:1.05,z:-2.55,yaw:-.35,legs:LEAN,
                dress:{coat:paint(0x425b66,K.cloth,.18),sleeve:0x39505a}},
            'rin-vek':{x:-.35,z:.38,yaw:-.42,legs:LEAN},
            'mara-vek':{x:-1.25,y:-.12,z:-.28,yaw:.28,legs:PERCH},
        },
        guestSlots:[
            {x:.75,y:-.34,z:-.85,yaw:1.45,legs:SIT},
            {x:2.15,y:-.34,z:-.85,yaw:-1.45,legs:SIT},
            {x:1.92,y:-.34,z:2.05,yaw:1.40,legs:SIT},
            {x:-1.25,y:-.12,z:-.28,yaw:.42,legs:PERCH},
        ],
        extraSlots:[
            {x:-3.45,y:-.12,z:-.28,yaw:.68,legs:PERCH,rig:'drifter'},
            {x:3.38,y:-.34,z:2.05,yaw:-1.40,legs:SIT,rig:'docker'},
            {x:2.65,z:-2.45,yaw:-.65,legs:LEAN,rig:'crew'},
        ],
    });

    const spotList=[
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.36,.36,.68]),
        ...stoolXs.map(sx=>[sx,0,-.28,.26,.26,.62]),
        [1.45,0,-.85,.58,.52,.7],[2.65,0,2.05,.58,.52,.7],[-3.85,0,2.45,.56,.50,.66],
    ];
    contacts(scene,spotList);

    const mark=(id,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('missions',-5.52,2.68,-1.15);
    mark('message',-3.85,1.52,-.98);
    mark('guilds',-1.12,2.95,-3.02);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new T.Vector3(2.08,1.81,7.19),aim=new T.Vector3(-.45,1.46,-2.25);
    return {
        anchors,mirror,rin:cast.find(f=>f.id==='rin-vek'),
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.55/max(.4,aspect))*180/PI,29,56);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.24+.035*sin(t*.12),eye.y+.012*sin(t*.09+1),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            for(const f of cast)f.update(t,!!hovered&&f.contact===hovered);
        },
        traffic(t,hauler,escort){
            const a=crossing(t,1.25,-6,122);
            const e=crossing(t,2.15,-10,122);
            flyAlong(hauler,6+a,4.2,-44,1,0,0,.28);
            flyAlong(escort,8-e,2.0,-27,-1,0,0,-.34);
        },
        dispose(){disposeLights();},
    };
}

// ============================================================================
// 3. HAVEN MARKET — Bonded Provisioners' Arcade & Sky-Court Speedster Cradle
// ============================================================================
export function* market({scene,camera,look}){
    const b=new Build(741,look.lowPower?.75:1),glow=new Glows(),r=random(749);

    acheronSky(look,scene,{
        hole:[-4.86,5.44],radiusDeg:1.26,inclination:.25,rollDeg:-16,doppler:1,
    });
    yield;

    // Wide-span Freeport Exchange Hall opening at z = -10.4 onto the outer quay & Acheron
    b.box(-12.6,5.2,-.8,1.8,10.4,21.5,H.hull,.1);
    for(let i=-2;i<=2;i++){
        const z=i*3.8;
        b.box(-11.5,5.2,z,.65,10.4,.62,H.armor,.06);
        b.box(-11.5,7.4,z+1.9,.22,1.6,2.8,H.warmSoft,.03);
    }
    // Soaring arched roof trusses & wide portal lintel at z = -10.2 (framing open sky below y = 8.4)
    for(const z of [-9.8,-4.6,.6,5.8]){
        b.box(0,9.4,z,27.2,.58,.62,H.armor,.06);
        b.box(0,8.95,z,25.6,.18,.28,H.hullMid);
        for(const s of [-1,1]){
            b.rod([s*11.6,5.6,z],[s*8.8,9.1,z],.22,H.ochre,6);
            b.box(s*12.4,4.8,z,.75,9.6,.72,H.armor,.06);
        }
        for(const lx of [-6.5,0,6.5])b.box(lx,8.82,z,2.8,.08,.24,H.cyan);
    }
    // Rear observation rail & Haven banners flanking the open portal
    freeportRail(b,[[-11.2,-10.1],[11.6,-10.1]],1.02);
    b.box(0,.22,-10.25,24.4,.44,.46,H.armor,.04);
    acheronBanner(b,-9.6,5.8,-9.6,1.65,4.6,'haven',H.bannerBlue,H.ochreSoft,H.warm);
    acheronBanner(b,10.8,5.8,-9.6,1.65,4.6,'haven',H.bannerBlue,H.ochreSoft,H.warm);

    // Left Zone (`commodities`): Pleated-Awning Provisioners & Medical Arcade
    b.at(-5.85,0,-1.75,()=>{
        b.box(0,.52,0,5.4,1.04,1.22,H.copper,.05);
        b.box(0,1.06,0,5.6,.1,1.36,H.teak,.03);
        b.box(0,2.2,-1.55,5.6,4.4,.36,H.hull,.05);
        b.at(0,3.55,-1.35,()=>pleatedAwning(b,5.7,2.75,.68,H.sail,H.sailCream,8));
        b.box(0,4.28,-1.32,4.6,.68,.22,P.black,.03);
        acheronSign(b,'PROVISIONS',0,4.10,-1.18,.31,H.warm);
        screenPanel(b,-1.3,2.25,-1.34,1.75,.86,0x58e2ec,H.hullDark);
        screenPanel(b,1.3,2.25,-1.34,1.75,.86,0xffb454,H.hullDark);
        // Verdant fruit crates, Vireo sterile medical chests & luxury canisters on display
        b.at(-1.65,1.12,.05,()=>crate(b,.95,.48,.74,H.medWhite,H.cyan),.08);
        b.at(-.35,1.12,.08,()=>{
            b.box(0,.16,0,.88,.32,.66,H.teakDark,.02);
            for(let i=0;i<6;i++)b.ball(-.24+(i%3)*.24,.36,((i/3|0)-.5)*.24,.09,.08,.09,paint(0xea8824,K.leather,.4),7);
        },-.06);
        b.at(1.35,1.12,.04,()=>crate(b,.92,.46,.72,H.ochre,H.armorLight),.12);
    },.40);

    // The two stalls face each other across the ship auction rotunda.
    b.at(7.5,0,-1.6,()=>{
        b.box(0,.54,0,4.5,1.08,1.38,H.hull,.06);
        b.box(0,1.10,0,4.68,.1,1.52,H.armor,.03);
        for(const s of [-1,1]){
            b.box(s*1.95,1.95,-.95,.44,3.9,.48,H.armor,.05);
            b.box(s*1.95,2.2,-.69,.12,2.1,.06,H.cyan);
            screenPanel(b,s*1.32,.56,.72,1.25,.46,0x54e4dc,H.hullDark);
        }
        b.box(0,4.31,-.95,4.35,.72,.52,H.hull,.04);
        acheronSign(b,'OUTFITTING',0,4.2,-.66,.26,H.cyan);
        b.cyl(0,1.15,-.05,.52,.22,H.hullDark,20);
        b.cyl(0,1.37,-.05,.17,.22,H.brass,14);
        b.at(0,3.98,-1.31,()=>pleatedAwning(b,4.81,2.83,.56,H.bannerBlue,H.hullMid,8));
    },-.58);
    // Animated rotating sensor/thruster gimbal core above equipment bench
    const gimbalB=new Build(745);
    gimbalB.box(0,-.55,0,.52,.23,.34,H.hullMid,.04);
    gimbalB.at(0,0,0,()=>{
        gimbalB.lathe(0,-.36,0,[[.24,0],[.46,.14],[.48,.56],[.32,.74],[0,.74]],18,H.steel);
        gimbalB.lathe(0,.08,0,[[.50,0],[.50,.08]],18,H.copper);
        gimbalB.lathe(0,-.52,0,[[.68,0],[.68,.05],[.64,.05],[.64,0]],28,H.cyan);
        for(let i=0;i<4;i++)gimbalB.at(0,0,0,()=>{
            gimbalB.rod([.65,-.49,0],[.37,-.21,0],.035,H.copper,6);
        },i*PI/2);
    },0,PI/2);
    const gimbal=gimbalB.mesh(look.surface,scene);
    gimbal.position.set(7.53,2.12,-1.64);

    const display=buildDealerCradle(b,{
        x:.72,z:-5.75,yaw:1.04,dealer:'speedster',
        basePaint:H.hull,trimPaint:H.ochre,glowPaint:H.cyan,
    });
    // The auction ring is visible between the two sales counters.
    for(const y of [.04,6.56]){
        b.lathe(.72,y,-5.75,[[4.75,0],[4.75,.14],[4.35,.14],[4.35,0],[4.75,0]],48,H.brass);
        b.lathe(.72,y+.025,-5.75,[[4.79,0],[4.79,.070]],48,H.warm);
    }
    for(let i=0;i<12;i++){
        const a=i*TAU/12,x=.72+4.57*cos(a),z=-5.75+4.57*sin(a);
        b.rod([x,6.63,z],[x,9.42,z],.035,H.steel,5);
        b.cyl(x,6.31,z,.17,.27,H.hullMid,8);
        b.cyl(x,6.25,z,.13,.06,H.warm,8);
    }
    b.box(-6.84,.32,-.38,1.77,.64,.78,H.teakDark,.04);
    b.box(8.05,.26,.25,2.1,.52,.78,H.teakDark,.04);
    plants(b,-6.84,.75,-.38,1.83,{hull:H.teak,lamp:H.warm,variant:2});
    plants(b,8.05,.65,.25,2.16,{hull:H.teak,lamp:H.warm,variant:4});
    b.at(2.92,0,.72,()=>{
        b.box(0,.52,0,.70,1.04,.48,H.hull,.06);
        b.at(0,1.14,0,()=>screenPanel(b,0,0,0,.88,.48,0x5ce2f0,H.hullDark),0,-.78);
    },-.1);

    // Ghosted distant Haven stepped terrace skyline beyond the open portal
    b.ghost(()=>{
        b.box(-14,-1.4,-44,26,5.2,14,H.armor,.2);
        b.box(-15,3.2,-45,14,4.2,9,H.hull,.16);
        b.box(-15,5.6,-45,11,.8,7.5,H.ochre,.08);
        for(let i=-3;i<=3;i++)b.box(-15+i*1.8,3.4,-40.4,.85,.52,.08,i%2?H.warm:H.cyan);
        b.rod([-15,6.0,-45],[-15,10.5,-45],.14,H.steel,6);
        b.ball(-15,10.6,-45,.2,.2,.2,P.red,6);
        // Floor aisle lines (< 0.035m high)
        for(const s of [-1,1])b.box(s*1.55,.01,1.0,.08,.012,14,H.ochreSoft,0);
    });
    // Foreground cargo pallets on far-left & far-right edges (outside walker lanes!)
    b.at(-6.8,0,4.2,()=>crate(b,1.35,.88,1.1,H.medWhite,H.cyan),.32);
    b.at(7.1,0,4.0,()=>crate(b,1.35,.88,1.1,H.ochre,H.hull),-.34);
    yield;

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(743);
    deck.quad([-18,0,16],[18,0,16],[18,0,-11],[-18,0,-11],paint(0x46515d,K.deck,.64,0,0,.64));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.48,wet:.56});

    const lights=[
        {p:[-5.5,2.8,-.2],i:12,r:8.5,soft:.9},
        {p:[-4.5,5.0,2.4],i:13,r:11,soft:1.4},
        {cool:1,p:[-.25,2.8,-3.2],i:10,r:8.5,soft:.95},
        {p:[0,5.5,2.5],i:24,r:12,soft:1.6},
        {cool:1,p:[8.0,4.2,-1.85],i:14,r:9.0,soft:1.1},
        {p:[6.2,6.0,2.2],i:18,r:13,soft:1.6},
        {cool:1,p:[0,7.5,-9.0],i:52,r:18,soft:2.4},
    ];
    yield* look.lightSteps({min:[-14,0,-12],max:[14,11,10],cell:look.lowPower?.76:.58},b.finishRoom(),lights,{bounce:.46,ambient:[.042,.075]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.68,.38);
    u.uCool.value.setRGB(.34,.72,.94);
    u.uFog.value.setRGB(.038,.072,.128);
    u.uOpen.value=1;
    u.uHaze.value=.0019;
    u.uFar.value=1.9;
    u.uGain.value=.68;

    glow.add(-5.85,3.1,-1.6,3.0,0xffa648,.32,0,.38);
    glow.add(-.25,2.15,-4.6,2.4,0x4ce4ea,.28);
    glow.add(8.0,2.2,-1.85,3.8,0x4cc8f6,.34,A.pulse,.46);
    for(let i=0;i<36;i++)glow.drift(r(-10,10),r(.5,4.2),r(-8,6),r(.015,.028),0xffd8a2,.36,r(.04,.1),r(2,4),.4);
    glow.mesh(look,scene);
    yield;

    // Staff & customers
    const figures=[];
    const put=(id,x,z,yaw,dress)=>{
        const f=new Figure(look,id,{
            phase:1+figures.length*2.3,spine:{slouch:.14,twist:.06},dress,
            move(g,t){
                const d=.02*sin(t*.85+figures.length);
                g.right.reach(-.18,1.04+d,.22,[.45,-.45,.55],[.7,-.2,-.4]);
                g.left.reach(.19,.98-d,.18,[-.3,-.7,.45],[-.85,0,.2]);
            },
        });
        f.root.position.set(x,0,z);f.root.rotation.y=yaw;
        scene.add(f.root);figures.push(f);
    };
    put('crew',-6.23,-2.71,.42,{coat:paint(0x21486b,K.cloth,.18),sleeve:0x1d3f5e});
    yield;
    put('stock-traffic',-4.92,-.26,-2.35,{coat:paint(0x8e5c34,K.cloth,.18),sleeve:0x7e522e});
    yield;
    put('lane-patron',2.61,1.26,2.59,{coat:paint(0x3a5866,K.cloth,.18),sleeve:0x324c58});

    const crowd=new Crowd(look,scene,[
        onward(visit(-1.51,6.2,-1.51,1.05,.98,1.5,PI),visit(-1.51,1.05,-1.51,8,.95,21,0)),
        visit(5.58,6,5.58,-.34,1,2,-2.9),
        visit(-9.8,-.4,-9.8,3.4,.98,1.5,1.4),
        {x:-7.8,y:0,z:-8.7,yaw:3.0},
        {x:8.6,y:0,z:-8.6,yaw:-2.9},
        {x:8.39,y:0,z:-2.96,yaw:-.58},
    ]);

    const shadows=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.66]),
        ...figures.map(f=>[f.root.position.x,0,f.root.position.z,.43,.43,.72]),
        [-5.85,0,-1.75,3.7,1.4,.82,.40],[7.5,0,-1.6,3.2,1.5,.84,-.58],[.72,0,-5.75,5.2,4.9,.84],
    ]);

    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffd49e,keyPower:3.6,keyPos:[14,22,10],
        fillColor:0x66d0ea,fillPower:2.3,fillPos:[-12,10,-8],
    });

    const anchors={};
    for(const [id,x,y,z] of [
        ['commodities',-5.8,3.55,-1.75],
        ['equipment',7.4,3.65,-1.52],
        ['shipyard',.72,4.54,-5.75],
        ['den',-10.1,3.3,-6.6],
    ]){
        const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;
    }

    mirror.hidden=figures.flatMap(f=>f.trifles);
    const eye=new T.Vector3(-.84,3.18,13.43),aim=new T.Vector3(.68,2.87,-2.14);
    return {
        anchors,mirror,display,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.73/max(.4,aspect))*180/PI,30,62);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hover,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.48+.10*sin(t*.16),eye.y+.03*sin(t*.11),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            gimbal.rotation.y=t*.45;
            crowd.update(t);
            for(let i=0;i<crowd.shades.length;i++){
                const p=crowd.shades[i];
                shadows.at.setXYZ(i,p.x,p.y,p.z);
            }
            shadows.at.needsUpdate=true;
            figures.forEach((f,i)=>f.update(t,hover===(i===2?'shipyard':'commodities')));
        },
        traffic(t,hauler){
            const x=crossing(t,1.7,0,178);
            flyAlong(hauler,-x,14.4,-70+x*.12,-1,0,.12,.32);
        },
        dispose(){disposeLights();},
    };
}
