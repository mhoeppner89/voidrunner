// Unity Shipworks ('league-yard', Acheron):
//   Concourse — Covered naval factory hall opening directly into Unity's
//               longitudinal capital drydock, portal cranes & Acheron.
//   Bar       — Shipwrights' Wardroom overlooking a moored Capital Cruiser
//               under refit in the drydock cradle beneath Acheron.
//   Market    — Symmetrical Shipworks Supply Vault, twin-lance test rig &
//               elevated Astra frontline fighter cradle.
import * as T from 'three';
import {bridgeCrane} from './orbitalLandmarks.js';
import {flyAlong} from './dockHulls.js';
import {visit,onward} from './helixMotion.js';
import {Build,Glows,Mirror,K,A,paint,random,smooth,contacts} from './opusHelixKit.js';
import {
    P,crate,tumbler,seal,
    guardRail,filterBank,weldStand
} from './opusHelixProps.js';
import {Figure,SIT,LEAN} from './opusHelixPeople.js';
import {Crowd} from './dockCrowd.js';
import {
    TAU,crossing,acheronSign,screenPanel,flapBoard,acheronBanner,
    acheronSky,addAcheronHullLights,crownfallBelt,
    createAcheronBerth,buildDealerCradle,buildBarCast
} from './acheronPortKit.js';

const {PI,sin,cos,abs,max,sqrt}=Math;

// Unity Shipworks bespoke palette (derived from league-yard.glb & location data).
const U=Object.freeze({
    hull:paint(0x172738,K.metal,.42,0,0,.58),
    hullMid:paint(0x283e54,K.metal,.44,0,0,.54),
    hullDark:paint(0x0c1520,K.metal,.36,0,0,.48),
    armor:paint(0x6e8084,K.metal,.40,0,0,.62),
    armorLight:paint(0x9fb0b4,K.metal,.38,0,0,.52),
    gold:paint(0xdfbd63,K.brass,.62,0,0,.42),
    ochre:paint(0xde8718,K.metal,.42,0,0,.74),
    copper:paint(0x94502a,K.brass,.62,0,0,.52),
    steel:paint(0x9aa8b4,K.brass,.60,0,0,.38),
    bannerNavy:paint(0x102242,K.cloth,.12,0,0,.34),
    cyan:paint(0x5ad8f8,K.glow,.5,2.7),
    warm:paint(0xffc268,K.glow,.5,2.3),
    warmSoft:paint(0xffa044,K.glow,.45,1.45),
    arcFlash:paint(0x9be8ff,K.glow,.6,4.2,A.neon),
});

function navalRail(b,x0,z0,x1,z1,y=0,h=1.0){
    const len=Math.hypot(x1-x0,z1-z0),n=max(1,Math.round(len/1.5));
    b.ghost(()=>{
        b.rod([x0,y+h,z0],[x1,y+h,z1],.034,U.ochre,6);
        b.rod([x0,y+h*.52,z0],[x1,y+h*.52,z1],.022,U.armorLight,5);
        for(let i=0;i<=n;i++){
            const t=i/n;
            b.box(x0+(x1-x0)*t,y+h*.5,z0+(z1-z0)*t,.065,h,.065,U.hullMid,.01);
        }
    });
}

function latticeGirder(b,x0,x1,y,z,h,col=U.ochre){
    const w=x1-x0,mx=(x0+x1)*.5,n=max(4,Math.round(w/2.6));
    b.box(mx,y+h,z,w,.26,.46,col,.03);
    b.box(mx,y,z,w,.26,.46,col,.03);
    b.ghost(()=>{
        for(let i=0;i<n;i++){
            const a=x0+i*w/n,c=x0+(i+1)*w/n;
            b.rod([a,i%2?y+h:y,z],[c,i%2?y:y+h,z],.09,U.armor,5);
        }
    });
}

// Sub-assembly fighter/corvette hull frame sitting on drydock scaffolding (outboard of flight lane).
function drydockSubAssembly(b,x,y,z,yaw,scale=1){
    b.at(x,y,z,()=>{
        // Yellow scaffolding cradle tower
        for(const sx of [-1.2,1.2])for(const sz of [-1.8,1.8]){
            b.box(sx,1.6,sz,.22,3.2,.22,U.ochre,.02);
        }
        for(const h of [1.1,2.4,3.1]){
            b.box(0,h,0,2.7,.14,4.0,U.hullMid,.02);
        }
        // Angular Alliance hull airframe in primer alloy & gold trim
        b.at(0,3.85,0,()=>{
            b.prism([[-1.25,-.32],[0,.58],[1.25,-.32],[.72,-.54],[-.72,-.54]],4.8,U.armorLight);
            b.box(0,.34,-.4,1.1,.46,2.6,U.hull,.08);
            b.box(0,.38,.95,.76,.32,.95,U.cyan,.03);
            for(const s of [-1,1]){
                b.box(s*1.55,-.12,.4,1.4,.18,2.4,U.armor,.04);
                b.box(s*1.55,-.02,.4,1.2,.05,1.8,U.ochre);
                b.at(s*.72,-.12,2.45,()=>b.lathe(0,0,0,[[.32,0],[.42,.45],[.36,.52],[0,.52]],12,U.hullDark),0,PI/2);
            }
        },0,-.12);
    },yaw,0,0,scale);
}

// ============================================================================
// 1. UNITY CONCOURSE — Factory Landing Hall & Open Capital Drydock Spine
// ============================================================================
const UNITY_PAD=[.2,.8],UNITY_PARK=-2.09;
const UNITY_WELD=[10.64,1.62,4.8];

function buildUnityHallAndDrydock(b,glow,lights){
    const [px,pz]=UNITY_PAD;
    // Flush naval deck markings: gold taxi chevrons & berth frame (max.y < 0.035!)
    b.ghost(()=>{
        b.at(px,.008,pz,()=>{
            for(const [r0,r1,col] of [[6.5,6.72,U.gold],[5.35,5.46,U.armorLight]]){
                b.lathe(0,0,0,[[r1,0],[r0,0]],48,col);
            }
            for(let i=0;i<16;i++)b.at(0,0,0,()=>{
                b.box(0,.008,6.61,.42,.016,.11,i%2?U.cyan:U.warm,0);
            },TAU*i/16);
        });
        // Bold longitudinal centerline & approach arrows
        b.box(px,.007,-22,.22,.01,34,U.ochre,0);
        for(const z of [7.8,4.6,-8.5,-13.5]){
            for(const s of [-1,1]){
                b.at(px+s*.62,.009,z,()=>b.box(0,0,0,.28,.01,1.45,U.ochre,0),s*.58);
            }
        }
        for(const s of [-1,1])for(let i=0;i<14;i++){
            b.box(px+s*6.2,.01,8-i*2.4,.16,.014,1.25,i%2?U.gold:U.cyan,0);
        }
    });

    // Factory Hall Roof (stops at z = -5.5 so the upper sky above the -15.5 drydock portal frames Acheron!)
    b.box(0,16.8,8.5,35.6,.9,28.0,U.hullDark,.08);
    for(const z of [10,3,-4]){
        latticeGirder(b,-16.4,16.4,15.1,z,1.25,U.armor);
        for(const lx of [-9,-3,3,9])b.box(lx,14.95,z,3.4,.09,.28,U.cyan);
    }

    // Left Factory Bulkhead (`market` side): monumental Unity Compass-Star Banners & Supply Portal
    b.box(-16.6,8.2,-1.5,1.6,16.4,33,U.hull,.1);
    for(let i=0;i<5;i++){
        const z=10.5-i*6.2;
        b.box(-15.3,8.2,z,1.2,16.4,1.1,U.armorLight,.08);
        b.box(-14.65,5.6,z,.14,7.4,.18,U.warm);
    }
    acheronBanner(b,-14.9,10.2,4.4,2.5,6.8,'unity',U.bannerNavy,U.gold,U.warm);
    acheronBanner(b,-14.9,10.2,-7.6,2.5,6.8,'unity',U.bannerNavy,U.gold,U.warm);

    // Pressurized Shipworks Supply & Market Entrance (-14.2, z = -3.8)
    b.at(-14.1,0,-3.8,()=>{
        b.box(0,2.6,-.6,5.8,5.2,1.1,U.hullMid,.08);
        b.box(0,2.1,.05,4.2,4.2,.24,U.hullDark);
        for(let j=0;j<6;j++)b.box(0,.42+j*.62,.2,3.9,.52,.12,j===4?U.ochre:U.armor,.03);
        b.box(0,4.65,.35,5.2,.72,.45,U.hullDark,.05);
        acheronSign(b,'SUPPLY',0,4.44,.60,.38,U.cyan);
        screenPanel(b,2.1,1.6,.32,.78,1.05,0x58dcf8,U.hullDark);
    },PI/2-.18);
    // Propellant & avionics pallets along left wall (x <= -12.4, clear of walkers & pad!)
    b.at(-13.4,0,6.8,()=>{
        crate(b,1.6,1.05,1.3,U.hullMid,U.ochre);
        b.at(.1,1.06,0,()=>crate(b,1.1,.72,.95,U.armor,U.gold),.16);
    },.22);

    // Right Factory Bulkhead: Cantilevered Wardroom Mezzanine (`bar`) & Calibration Bay (`services`)
    b.box(16.6,8.2,-1.5,1.6,16.4,33,U.hull,.1);
    for(let i=0;i<5;i++){
        const z=10.5-i*6.2;
        b.box(15.3,8.2,z,1.2,16.4,1.1,U.armorLight,.08);
        b.box(14.65,5.6,z,.14,7.4,.18,U.cyan);
    }
    acheronBanner(b,14.9,10.2,-7.6,2.4,6.6,'unity',U.bannerNavy,U.gold,U.warm);

    // Cantilevered Operations & Wardroom Gallery at y = 5.6m (x = 13.6, z = -5.5)
    b.at(13.8,5.6,-5.2,()=>{
        b.box(0,-.22,0,3.8,.44,11.4,U.armor,.05);
        navalRail(b,-1.78,-5.5,-1.78,5.5,0,1.02);
        b.box(.45,1.85,0,2.8,3.3,9.6,U.hullMid,.08);
        for(let w=-2;w<=2;w++){
            b.box(-.98,1.95,w*1.75,.1,1.35,1.38,w%2?U.warm:U.cyan,.02);
        }
        b.box(-.95,3.25,0,.32,.66,6.4,U.hullDark,.04);
        b.at(-1.14,3.06,0,()=>acheronSign(b,'WARDROOM',0,0,0,.34,U.gold),-PI/2);
    });

    // Deck-level Ordnance & Calibration Bay (`services`, x = 13.6, z = 3.2)
    b.at(13.8,0,3.2,()=>{
        b.box(0,2.5,.2,2.8,5.0,6.8,U.hullMid,.08);
        b.at(-1.44,4.2,.2,()=>filterBank(b,0,0,0,5.6,6,U.armor,U.cyan),-PI/2);
        // Racked torpedo / propellant cylinders in yellow safety cradles
        for(let r=0;r<2;r++)for(let c=-1;c<=1;c++){
            b.at(-.85,.65+r*1.05,.2+c*1.85,()=>{
                b.lathe(0,-.75,0,[[.28,0],[.32,.15],[.32,1.35],[.22,1.5],[0,1.5]],12,U.armorLight);
                b.lathe(0,.25,0,[[.33,0],[.33,.16]],12,U.ochre);
            },0,0,PI/2);
        }
        b.box(-1.42,4.72,.2,.26,.58,4.6,U.hullDark,.04);
        b.at(-1.58,4.54,.2,()=>acheronSign(b,'BAY',0,0,0,.34,U.cyan),-PI/2);
    });
    weldStand(b,UNITY_WELD,U.ochre);
    lights.push({p:[-12.2,5.5,-3.2],i:22,r:11,soft:1.4},{p:[12.2,6.4,-4.8],i:24,r:11,soft:1.4,cool:1});

    // ---- Monumental Chamfered Drydock Throat Portal (z = -15.5) -------------
    // Clear opening: x in [-10.0, +10.4] (20.4m wide!), y in [0, 13.8m].
    for(const s of [-1,1]){
        const jx=px+s*11.4;
        b.box(jx,7.8,-15.5,2.4,15.6,2.6,U.armorLight,.14);
        b.box(jx-s*1.05,7.2,-15.5,.36,14.0,.72,U.gold,.04);
        b.box(jx-s*1.24,7.0,-15.1,.11,13.0,.16,U.cyan);
        glow.add(jx-s*1.26,7.0,-14.9,1.7,0x5ad8ff,.46,0,3.6);
    }
    b.box(px,14.55,-15.5,25.2,1.5,2.6,U.hull,.1);
    b.box(px,13.82,-14.22,20.4,.12,.16,U.gold);
    acheronSign(b,'UNITY',px,14.18,-14.16,.72,U.armorLight);

    // The drydock's travelling gantry runs inside the shield on paired
    // tracks. Retract the hook above the clearance of the tallest ship.
    bridgeCrane(b,{shell:U.hull,edge:U.ochre,lamp:U.cyan},px,12.84,-11.78,26.8);
    for(const s of [-1,1]){
        const x=px+s*13.32;
        b.box(x,11.98,-3.22,.72,.84,20.72,U.hullDark,.06);
        b.box(x,12.42,-3.22,.73,.11,20.72,U.ochre);
        for(let i=0;i<4;i++){
            const z=-12.3+i*5.82;
            b.rod([x,11.69,z],[x+s*1.72,7.33,z],.41,U.ochre,6);
            b.rod([x,11.69,z],[x+s*.91,10.26,z],.18,U.armor,6);
            b.box(x,11.44,z+1,.34,.12,1.25,U.warm);
        }
        // Striped buffers and door actuators bracket the alignment beacons.
        b.box(px+s*11.54,5.8,-14.08,1.6,11.57,.48,U.hullMid,.06);
        for(let i=0;i<7;i++){
            b.box(px+s*11.55,3.02+i*1.22,-13.75,1.57,.37,.22,U.armorLight);
            b.box(px+s*11.85,3.02+i*1.22,-13.62,.53,.13,.06,i%3?U.gold:U.cyan);
        }
        for(let i=0;i<6;i++)b.at(px+s*10.99,1.64,-13.64+i*.01,()=>{
            b.box(0,i*.4-1.11,0,1.1,.2,.16,U.ochre);
        },0,0,s*.42);
        for(let i=0;i<10;i++){
            const z=-14.01-i*4.77;
            b.box(px+s*7.66,.04,z,.2,.09,3.54,U.steel);
            b.box(px+s*8.01,.07,z,.22,.11,.44,U.cyan);
        }
    }

    // Open keelworks and drydock spine beyond the pressure curtain.
    b.ghost(()=>{
        for(const s of [-1,1]){
            const sx=px+s*17.5;
            b.box(sx,3.2,-48,4.6,6.8,62,U.armor,.2);
            b.box(sx-s*2.32,4.8,-48,.18,.48,60,U.gold);
            for(let i=0;i<5;i++){
                const gz=-24-i*12;
                b.box(sx,10.5,gz,2.4,15,2.6,U.hullMid,.1);
                b.box(sx-s*1.24,9.5,gz,.14,11,.22,i%2?U.warm:U.cyan);
            }
        }
        // Two colossal yellow travelling portal cranes spanning at y = 20.5m (z = -34 & z = -58)
        for(const cz of [-34,-58]){
            for(const s of [-1,1]){
                b.box(px+s*16.2,12.5,cz,1.8,17.5,2.2,U.ochre,.1);
                b.rod([px+s*15.8,17.5,cz],[px+s*11.6,20.5,cz],.38,U.ochre,6);
            }
            latticeGirder(b,px-16.5,px+16.5,20.5,cz,2.1,U.ochre);
        }
        // Assembled fighter/corvette hulls in drydock cradles outboard of the launch corridor
        drydockSubAssembly(b,px-11.8,0,-29,.24,.95);
        drydockSubAssembly(b,px+11.8,0,-32,-.26,.95);
        drydockSubAssembly(b,px-12.2,0,-47,.18,.92);
        // Distant orbital tow station & Shattered Crown salvage blocks in upper-right sky
        b.at(38,24,-138,()=>{
            b.box(0,0,0,18,2.2,2.4,U.armor,.1);
            b.box(0,0,0,3.2,14,3.2,U.hullMid,.1);
            b.box(0,2.4,1.65,2.2,.6,.1,U.warm);
        },-.32,.12);
    });
    crownfallBelt(b,[-.5,5.4,22.8],[[22,15,4.2,'rock',.3,.2],[29,12,3.4,'truss',-.4,.15]],{distance:160,dust:26,seed:811});
}

// Articulated yellow welding manipulator arm on right deck (folds clear on launch).
function unityWelder(look){
    const root=new T.Group(),base=[11.76,0,4.8];
    const b0=new Build(807);
    b0.ghost(()=>{
        b0.box(0,.24,0,.94,.48,.96,U.hullDark,.05);
        b0.cyl(0,.48,0,.38,.44,U.ochre,14);
    });
    b0.mesh(look.surface,root).position.set(...base);
    const seg=(l,w)=>{
        const sb=new Build(808);
        sb.ghost(()=>{
            sb.box(0,l/2,0,w,l,w*.82,U.ochre,.05);
            sb.box(0,l*.5,w*.43,w*.3,l*.6,.04,U.hullDark);
            sb.rod([0,l,-w*.49],[0,l,w*.49],w*.51,U.armor,10);
        });
        return sb.mesh(look.surface,root);
    };
    const upper=1.56,lower=1.24;
    const a=seg(upper,.34),c=seg(lower,.25);
    const torch=new Build(810);
    torch.cyl(0,-.22,0,.074,.21,U.hullDark,8);
    torch.cyl(0,-.274,0,.022,.09,U.copper,8,.054);
    const W=torch.mesh(look.surface,root).position;
    const S=new T.Vector3(base[0],.92,base[2]),E=new T.Vector3(),d=new T.Vector3(),up=new T.Vector3(0,1,0);
    root.name='yard-welder';
    return {
        root,tip:W,
        update(t,aloft){
            const fold=smooth(0,.32,aloft);
            W.set(UNITY_WELD[0]+sin(t*.9)*.16*(1-fold)+.16*fold,UNITY_WELD[1]+.28+.62*fold,UNITY_WELD[2]);
            // Two fixed-length links in the X/Y plane. The elbow offset
            // must be perpendicular to the shoulder-to-wrist vector.
            d.subVectors(W,S);
            const l=d.length(),k=(l*l+upper*upper-lower*lower)/(2*l);
            d.normalize();E.copy(S).addScaledVector(d,k);
            const h=sqrt(max(0,upper*upper-k*k));
            E.x+=h*d.y;E.y-=h*d.x;
            a.position.copy(S);a.quaternion.setFromUnitVectors(up,d.subVectors(E,S).normalize());
            c.position.copy(E);c.quaternion.setFromUnitVectors(up,d.subVectors(W,E).normalize());
        },
    };
}

export function* concourse({scene,camera,ship=null,look}){
    const b=new Build(801,look.lowPower?.74:1),glow=new Glows(),r=random(809);
    const lights=[];

    // Inclined Acheron black hole blazing above the open drydock throat
    acheronSky(look,scene,{
        hole:[-8.58,2.85],radiusDeg:1.29,inclination:.34,rollDeg:18,doppler:1.15,
    });
    yield;

    buildUnityHallAndDrydock(b,glow,lights);
    b.solid(UNITY_PAD[0],1.5,UNITY_PAD[1],2.4,.75,3.4);
    yield;

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(803);
    deck.quad([-32,0,22],[32,0,22],[32,0,-44],[-32,0,-44],paint(0x2a3646,K.deck,.76,0,0,.72));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.46,wet:.72});

    lights.push(
        {p:[.2,11.5,3],i:66,r:20,soft:2.8,cool:1},
        {p:[.2,9.5,-10],i:86,r:22,soft:3.0,cool:1},
        {p:[-9.5,6.5,5.5],i:34,r:14,soft:1.7},
        {p:[9.5,6.5,5.5],i:32,r:14,soft:1.7,cool:1}
    );
    yield* look.lightSteps({min:[-22,0,-20],max:[22,17,18],cell:look.lowPower?.95:.76},b.finishRoom(),lights,{bounce:.42,ambient:[.030,.074]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.72,.38);
    u.uCool.value.setRGB(.28,.68,1.0);
    u.uFog.value.setRGB(.026,.056,.115);
    u.uOpen.value=1;
    u.uHaze.value=.0019;
    u.uFar.value=1.55;
    u.uGain.value=.75;

    for(let i=0;i<32;i++)glow.drift(r(-13,13),r(.6,5),r(-12,10),r(.015,.028),0x88dcff,.34,r(.04,.1),r(2,4),.4);
    glow.mesh(look,scene);

    // Animated travelling crane trolley across the front drydock portal bridge (z = -34, y = 20.2)
    const winchB=new Build(805);
    winchB.ghost(()=>{
        winchB.box(0,0,0,3.2,1.2,2.4,U.ochre,.08);
        winchB.box(0,-1.1,1.1,1.8,1.4,1.2,U.hull,.06);
        winchB.box(0,-1.1,1.74,1.4,.7,.06,U.cyan);
        for(const sx of [-1,1])winchB.rod([sx*1.1,-.6,0],[sx*.9,-4.4,0],.05,U.steel,5);
        winchB.box(0,-4.6,0,3.6,.45,2.2,U.armorLight,.06);
    });
    const winch=winchB.mesh(look.surface,scene);

    const welder=unityWelder(look);
    scene.add(welder.root);
    const sparkG=new Glows();
    sparkG.add(...UNITY_WELD,.65,0x9be8ff,1.25,A.neon);
    const weldFlash=sparkG.mesh(look,scene);
    welder.root.add(weldFlash);
    yield;

    // Disciplined yard crew & engineers on clear perimeter walkways (|x| >= 9.6m!)
    const crowd=new Crowd(look,scene,[
        visit(-10.4,11.5,-10.4,-.8,1.10,-1.0,-2.4),
        visit(-11.8,-1.5,-11.8,10.2,1.16,4.5,.3),
        visit(9.5,11.6,9.5,6.8,1.04,-2.0,1.7),
        visit(-10.2,-12.5,-4.2,-12.5,1.04,2.0,PI),
        {x:-11.4,y:0,z:-6.8,yaw:.88},
        {x:12.38,y:5.62,z:-3.2,yaw:-1.55},
        {x:12.38,y:5.62,z:-6.8,yaw:-1.65},
    ]);
    yield;

    const berthSys=createAcheronBerth(scene,look,ship,{
        pad:UNITY_PAD,parkYaw:UNITY_PARK,restY:.40,liftTo:4.4,travelZ:68,
        shield:{x:UNITY_PAD[0],z:-15.5,w:20.4,h:13.8,cut:1.8,sill:0},
    });
    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffd8a6,keyPower:3.65,keyPos:[-10,18,-14],
        fillColor:0x62c4ff,fillPower:2.55,fillPos:[12,10,8],
    });

    const cast=[];
    const put=(id,x,z,yaw,o={})=>{
        const f=new Figure(look,id,o);
        f.root.position.set(x,o.y??0,z);f.root.rotation.y=yaw;
        scene.add(f.root);cast.push(f);return f;
    };
    let slate;
    const chief=put('crew',-8.4,7.4,.88,{
        phase:1,hands:[.4,.8],
        dress:{coat:paint(0x182e4a,K.cloth,.18),sleeve:0x152840,vest:paint(0xdfbd63,K.cloth,.22)},
        move(g,t){
            const y=1.14+.02*sin(t*.8);
            slate.position.set(.02,y,.33);slate.rotation.set(-1.02,.04,.04);
            g.left.reach(.14,y-.05,.28,[-.45,.3,.8],[-.6,.58,.1]);
            g.right.reach(-.15,1.16,.23,[.6,-.35,.74],[.26,-.96,.18]);
        },
    });
    slate=chief.hold(q=>{
        q.box(0,0,0,.25,.17,.016,U.hullDark,.006);
        for(let i=0;i<4;i++)q.box(-.016,.04-i*.026,.012,.14-i*.012,.008,.002,i===0?U.gold:U.cyan);
    },look.surface);

    put('docker',-7.2,8.1,-2.1,{
        phase:5,dress:{coat:paint(0x2a4054,K.cloth,.18),sleeve:0x24384a,vest:paint(0xde8718,K.cloth,.2)},
        move(g,t){
            const s=.02*sin(t*.95);
            g.right.reach(-.19,.97+s,.17,[.4,-.6,.5],[.75,-.1,-.4]);
            g.left.reach(.20,.95-s,.15,[-.3,-.75,.4],[-.85,0,.2]);
        },
    });


    const shade=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.68]),
        [UNITY_PAD[0],0,UNITY_PAD[1],4.3,5.5,.70,UNITY_PARK],
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.43,.43,.72]),
        [-13.4,0,6.8,1.3,1.1,.68,.22],[11.7,0,4.8,1.1,1.1,.64],
    ]);
    const shipShadeIdx=crowd.shades.length;

    const anchors={};
    const mark=(id,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('ship',UNITY_PAD[0],.40+berthSys.tall+.75,UNITY_PAD[1]);
    mark('market',-12.3,4.6,-3.8);
    mark('bar',12.2,6.2,-5.0);
    mark('services',12.0,4.1,2.8);
    mark('den',-5.4,1.3,5.0);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new T.Vector3(6.17,6.44,24.38),aim=new T.Vector3(-.6,4.24,-3.14);
    return {
        anchors,mirror,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.68/max(.4,aspect))*180/PI,30,60);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.68+.16*sin(t*.12),eye.y+.05*sin(t*.09+1),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            berthSys.idle(t);
            winch.position.set(8.5+4.2*sin(t*.14),19.79,-34);
            welder.update(t,berthSys.aloft);
            weldFlash.position.x=welder.tip.x-UNITY_WELD[0];
            weldFlash.visible=!berthSys.aloft&&sin(t*.8)>-.25&&sin(t*29)>-.4;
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
            shade.size.setZ(shipShadeIdx,.70*(1-smooth(0,.46,f)));
            shade.size.needsUpdate=true;
        },
        traffic(t,hauler,escort){
            const a=crossing(t,1.45,-14,242);
            const e=crossing(t,2.65,-16,242);
            flyAlong(hauler,a,12.5,-106,1,0,0,.34);
            flyAlong(escort,-e,8.2,-88,-1,0,0,-.48);
        },
        dispose(){disposeLights();},
    };
}

// ============================================================================
// 2. UNITY BAR — Shipwrights' Wardroom & Capital Cruiser Drydock Overlook
// ============================================================================
export function* bar({scene,camera,people=[],seats={},look}){
    const b=new Build(821,look.lowPower?.75:1),glow=new Glows();
    const TOP=1.06,CEIL=3.95;

    acheronSky(look,scene,{
        hole:[8.63,1.22],radiusDeg:1.26,inclination:.33,rollDeg:16,doppler:1.15,
    });
    yield;

    // Wardroom structural shell: left galley wall, right crew-locker wall, ceiling beams
    b.box(0,CEIL+.24,.4,13.0,.48,9.4,U.hullDark,.06);
    for(const z of [-3.4,-1.2,1.0,3.2]){
        b.box(0,CEIL-.08,z,12.4,.22,.26,U.hullMid,.03);
        for(const lx of [-3.2,.6,4.0])b.box(lx,CEIL-.21,z,1.5,.05,.14,U.cyan);
    }
    b.box(-6.1,CEIL/2,.4,.42,CEIL,9.2,U.hull,.04);
    b.box(6.1,CEIL/2,.4,.42,CEIL,9.2,U.hull,.04);

    // Panoramic Chamfered Drydock Observation Window Frame (z = -3.75, x = -2.2..+5.8)
    b.box(1.8,.48,-3.78,8.4,.96,.42,U.hull,.04);
    b.box(1.8,3.72,-3.78,8.4,.56,.46,U.hull,.04);
    b.box(1.8,.98,-3.56,8.2,.06,.08,U.ochre);
    for(const mx of [-2.2,-.2,1.8,3.8,5.8]){
        b.box(mx,CEIL/2,-3.76,.22,CEIL,.44,U.armor,.03);
    }
    // Left solid bulkhead behind galley (-6.1..-2.2, z = -3.75) with Unity Star Banner
    b.box(-4.15,CEIL/2,-3.78,3.9,CEIL,.42,U.hull,.04);
    acheronBanner(b,-4.15,2.55,-3.48,1.25,2.4,'unity',U.bannerNavy,U.gold,U.warm);

    // Right wall Shipwright Crew Lockers & Yellow Hard-Hats (x = 5.65, z = -1.2..+3.2)
    for(let i=0;i<5;i++){
        const lz=-1.0+i*.92;
        b.box(5.68,1.15,lz,.46,2.2,.86,U.hullMid,.03);
        b.box(5.43,1.25,lz,.04,1.85,.72,U.hull,.01);
        b.ball(5.66,2.38,lz,.14,.11,.16,U.ochre,8);
    }

    // Left Stainless-Alloy & Gold Naval Galley Serving Counter (-5.3..-2.4, z = -1.8..+1.5)
    b.at(-3.95,0,-.45,()=>{
        b.box(0,.52,0,1.1,1.0,3.8,U.hullMid,.04);
        b.box(.54,.52,0,.06,.78,3.5,U.armor,.02);
        b.box(.56,.92,0,.04,.05,3.6,U.gold);
        b.box(0,TOP-.04,0,1.24,.09,3.95,U.steel,.025);
        // Serving hatch canopy & sneeze-guard frame
        b.box(0,2.32,0,1.22,.38,3.95,U.hull,.04);
        b.box(.58,2.14,0,.06,.05,3.6,U.warm);
        for(const sz of [-1.82,1.82])b.box(.48,1.68,sz,.12,1.28,.12,U.armor,.02);
        // Chrome ration steam urns & tray rail
        b.rod([.72,.84,-1.85],[.72,.84,1.85],.024,U.steel,6);
        for(const uz of [-1.1,-.4]){
            b.cyl(-.12,TOP,uz,.18,.44,U.steel,14);
            b.cyl(-.12,TOP+.44,uz,.14,.06,U.gold,14);
        }
        // Encrypted Fleet Transceiver at front end of counter (`message` anchor!)
        b.at(.18,TOP+.005,1.42,()=>{
            b.box(0,.14,0,.32,.24,.24,U.hullDark,.03);
            screenPanel(b,.10,.15,0,.20,.14,0x5ad8ff,U.hullDark);
            b.rod([-.08,.26,-.06],[-.08,.54,-.06],.005,U.steel,5);
            b.ball(-.08,.55,-.06,.014,.014,.014,U.cyan,6);
        },PI/2-.25);
        tumbler(b,.24,TOP+.005,.35);
        tumbler(b,.22,TOP+.005,.82,1,0x3582a8);
    });

    // Split-Flap Yard Shift & Patrol Contracts Board on left forward bulkhead (`missions`)
    b.at(-5.82,2.28,1.65,()=>flapBoard(b,0,0,0,1.55,.86,U.hullDark,U.gold),PI/2);
    // Shipwright & Defense Guild Crests above galley fascia (`guilds`)
    seal(b,-3.55,2.85,-2.35,.22,'star',U.gold);
    seal(b,-3.55,2.85,-1.82,.22,'trade',U.steel);

    // Shift orders and the current build under the wardroom pennant.
    b.at(-2.87,2.44,-3.49,()=>{
        b.box(0,0,0,1.6,1.7,.12,U.hullDark,.05);
        screenPanel(b,0,.4,.109,1.46,.65,0x55caff,U.hullMid);
        for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
            b.box(i*.42,-.19-.32*j,.088,.36,.25,.04,U.armorLight);
            b.box(i*.42,-.14-.32*j,.12,.27,.034,.022,i===-1?U.ochre:U.hullMid);
        }
    });
    // Numbered flight crew lockers below the windows.
    for(let i=0;i<6;i++){
        const x=-1.42+i*1.1;
        b.box(x,.46,-3.49,1.02,.76,.32,U.hullDark,.05);
        b.box(x,.46,-3.29,.94,.68,.095,U.hullMid,.02);
        for(let j=0;j<3;j++)b.box(x-.14,.51+j*.072,-3.23,.42,.032,.02,U.hullDark);
        b.box(x+.26,.57,-3.21,.17,.12,.05,i%2?U.ochre:U.armorLight);
    }
    // Alloy mess tables with paired benches.
    for(const [tx,tz] of [[-1.15,1.85],[2.85,1.55],[2.55,-1.35]]){
        b.at(tx,0,tz,()=>{
            for(const sz of [-.42,.42])b.box(0,.37,sz,.12,.74,.12,U.hullMid,.02);
            b.box(0,.75,0,1.22,.06,.96,U.armorLight,.02);
            b.box(0,.73,0,1.24,.025,.98,U.hullDark);
            for(const sx of [-.86,.86]){
                b.box(sx,.415,0,.36,.065,.88,U.hullMid,.015);
                b.box(sx,.20,0,.08,.4,.68,U.hullDark);
            }
            // Stainless thermos flask & ration mugs
            b.cyl(.22,.78,-.18,.055,.22,U.steel,10);
            tumbler(b,-.22,.78,.14);
        });
    }

    // ---- JAW-DROPPING DRYDOCK VISTA: Moored Capital Cruiser Bow & Portal Cranes! ----
    b.ghost(()=>{
        // Massive Capital Cruiser Hull in Drydock Cradle right outside the left-center window
        const shipSteel=paint(0x889ba6,K.metal,.32,0,0,1);
        const shipDark=paint(0x3b4d5e,K.metal,.28,0,0,1);
        b.at(-3.8,1.5,-19.5,()=>{
            b.prism([
                [-9.5,-2.1],[2.8,-2.1],[7.2,-.3],[5.8,2.0],[-9.5,2.3]
            ],5.4,shipSteel);
            b.prism([
                [-8.5,2.3],[2.2,2.0],[1.0,4.0],[-8.5,4.2]
            ],4.0,shipDark);
            // Vertical armor ribs, gold Alliance pennant stripe & lit cruiser bridge viewports
            for(let r=-3;r<=2;r++)b.box(r*1.8,0,2.74,.24,4.1,.14,shipDark);
            b.box(-1.4,.45,2.76,11.2,.42,.10,U.gold);
            b.box(3.4,-.6,2.76,2.2,.16,.10,U.cyan);
            for(let i=-3;i<=2;i++)b.box(i*1.35,3.05,2.04,.64,.28,.06,i%2?U.cyan:U.warm);
            // Yellow scaffolding inspection tower & rigger platform beside cruiser bow
            b.box(4.2,-2.1,3.7,2.2,5.4,1.7,U.ochre,.06);
            b.box(4.2,.65,3.7,2.7,.18,2.1,U.hullMid);
            b.box(3.9,1.2,3.8,.25,.82,.18,U.hullDark);
            b.box(4.6,1.2,3.8,.25,.82,.18,U.hullDark);
        },.26);

        // Distant drydock portal cranes on the right framing Acheron
        for(const [cx,cz,sc] of [[15.5,-48,.92],[24,-68,.78]]){
            b.box(cx-4.5,3.5*sc,cz,.85,15*sc,1.0,U.ochre);
            b.box(cx+4.5,3.5*sc,cz,.85,15*sc,1.0,U.ochre);
            b.box(cx,11*sc,cz,10.5,1.0*sc,1.1,U.ochre);
            b.box(cx+1.2,9.9*sc,cz,.75,.65*sc,.75,U.warm);
        }
    });
    yield;

    // Intermittent blue-white arc-welder glow on the cruiser hull outside + ceiling glows
    glow.add(.8,2.6,-15.2,1.6,0x8ce8ff,.55,A.neon);
    for(const [lx,lz] of [[-3.2,-.8],[.6,-1.2],[3.2,1.4]]){
        glow.add(lx,3.65,lz,.8,0x7cd8ff,.32);
    }

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(823);
    deck.quad([-6.4,0,8.2],[6.4,0,8.2],[6.4,0,-3.9],[-6.4,0,-3.9],paint(0x283546,K.deck,.74,0,0,.48));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.34:.48,wet:.66});

    const lights=[
        {p:[-3.4,2.3,-.4],i:4.2,r:5.2,soft:.5},
        {cool:1,p:[-1.2,3.5,1.2],i:5.5,r:6.5,soft:.8},
        {cool:1,p:[2.6,3.5,1.2],i:5.5,r:6.5,soft:.8},
        {cool:1,p:[2.2,2.8,-3.1],i:14,r:11,soft:1.2},
        {p:[.8,2.4,-2.9],i:6.5,r:7.5,soft:.9},
    ];
    yield* look.lightSteps({min:[-6.2,0,-3.9],max:[6.2,4.0,7.0],cell:look.lowPower?.28:.22},b.finishRoom(),lights,{bounce:.42,ambient:[.030,.068]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.72,.40);
    u.uCool.value.setRGB(.32,.70,1.0);
    u.uFog.value.setRGB(.026,.054,.11);
    u.uOpen.value=1;
    u.uHaze.value=.0020;
    u.uFar.value=1.7;
    u.uGain.value=.70;
    glow.mesh(look,scene);
    yield;

    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffd6a2,keyPower:3.5,keyPos:[12,15,-12],
        fillColor:0x60c6ff,fillPower:2.4,fillPos:[-8,8,8],
    });

    const anchors={};
    const cast=yield* buildBarCast({
        scene,look,people,seats,anchors,
        staff:{
            x:-4.98,y:.04,z:-.44,yaw:1.48,rig:'crew',
            dress:{coat:paint(0xd8dde2,K.cloth,.16),sleeve:0xcfd5dc,vest:paint(0x1b3556,K.cloth,.2)},
        },
        contactSlots:{
            crew:{x:-2.75,z:-.55,yaw:-1.25,pose:'pad',legs:LEAN,
                dress:{coat:paint(0x182e4a,K.cloth,.18),sleeve:0x152740,vest:paint(0xdfbd63,K.cloth,.2)}},
            'stock-traffic':{x:-1.98,y:-.34,z:1.85,yaw:1.52,legs:SIT,
                dress:{coat:paint(0x2d4862,K.cloth,.18),sleeve:0x263e54}},
            'lane-patron':{x:1.35,z:-2.75,yaw:.25,legs:LEAN,
                dress:{coat:paint(0x364656,K.cloth,.18),sleeve:0x2e3c4a}},
            'rin-vek':{x:.35,z:-.85,yaw:-.35,legs:LEAN},
            'mara-vek':{x:-.32,y:-.34,z:1.85,yaw:-1.52,legs:SIT},
        },
        guestSlots:[
            {x:2.02,y:-.34,z:1.55,yaw:1.55,legs:SIT},
            {x:3.68,y:-.34,z:1.55,yaw:-1.55,legs:SIT},
            {x:1.72,y:-.34,z:-1.35,yaw:1.55,legs:SIT},
            {x:3.38,y:-.34,z:-1.35,yaw:-1.55,legs:SIT},
        ],
        extraSlots:[
            {x:-.32,y:-.34,z:1.85,yaw:-1.52,legs:SIT,rig:'docker'},
            {x:3.45,z:-2.72,yaw:-.35,legs:LEAN,rig:'drifter'},
            {x:-2.75,z:1.05,yaw:.85,legs:LEAN,rig:'crew'},
        ],
    });

    contacts(scene,[
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.36,.36,.68]),
        [-1.15,0,1.85,1.1,.65,.68],[2.85,0,1.55,1.1,.65,.68],[2.55,0,-1.35,1.1,.65,.68],
    ]);

    const mark=(id,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('missions',-5.65,2.72,1.65);
    mark('message',-3.77,1.52,.97);
    mark('guilds',-3.48,2.92,-2.08);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new T.Vector3(-.43,2.53,7.02),aim=new T.Vector3(-.29,1.47,-2.37);
    return {
        anchors,mirror,rin:cast.find(f=>f.id==='rin-vek'),
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.56/max(.4,aspect))*180/PI,29,56);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.24+.035*sin(t*.12),eye.y+.012*sin(t*.09+1),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            for(const f of cast)f.update(t,!!hovered&&f.contact===hovered);
        },
        traffic(t,hauler,escort){
            const a=crossing(t,1.35,-6,122);
            const e=crossing(t,2.3,-10,122);
            flyAlong(hauler,10+a,4.8,-44,1,0,0,.30);
            flyAlong(escort,12-e,2.6,-32,-1,0,0,-.38);
        },
        dispose(){disposeLights();},
    };
}

// ============================================================================
// 3. UNITY MARKET — Shipworks Supply Vault, Lance Stand & Astra Fighter Cradle
// ============================================================================
export function* market({scene,camera,look}){
    const b=new Build(841,look.lowPower?.75:1),glow=new Glows(),r=random(849);

    // Centered dramatic Acheron view through Unity's high clerestory drydock window
    acheronSky(look,scene,{
        hole:[.8,10.8],radiusDeg:1.30,inclination:.31,rollDeg:8,doppler:1.1,
    });
    yield;

    // Symmetrical Naval Supply Vault with raised rear inspection gallery & high clerestory window
    for(const s of [-1,1]){
        b.box(s*13.2,5.4,-.8,1.6,10.8,22,U.hull,.1);
        for(let i=-2;i<=2;i++){
            const z=i*3.8;
            b.box(s*12.1,5.4,z,.75,10.8,.68,U.armorLight,.06);
            b.box(s*11.65,4.8,z,.12,5.8,.16,U.cyan);
        }
        acheronBanner(b,s*11.2,6.5,-7.8,1.85,5.0,'unity',U.bannerNavy,U.gold,U.warm);
    }
    for(const z of [-9.4,-4.0,1.4,6.4]){
        latticeGirder(b,-12.4,12.4,9.4,z,.95,U.armor);
        for(const lx of [-6.5,0,6.5])b.box(lx,9.22,z,3.0,.08,.24,U.cyan);
    }
    // Lower rear transfer bulkhead (y = 0..4.2, z = -10.4) + raised catwalk + high clerestory window (y = 4.4..9.4)
    b.box(0,2.1,-10.5,24.8,4.2,.6,U.hull,.06);
    b.box(0,1.9,-10.15,5.4,3.6,.24,U.hullDark);
    for(let j=0;j<6;j++)b.box(0,.36+j*.56,-10.02,5.0,.46,.1,j===4?U.gold:U.armor,.02);
    b.box(0,4.28,-9.6,24.8,.32,2.0,U.armor,.04);
    navalRail(b,-11.4,-8.68,11.4,-8.68,4.44,.95);
    for(const mx of [-8.8,-4.4,4.4,8.8])b.box(mx,7.0,-10.4,.34,5.2,.44,U.armorLight,.04);
    crownfallBelt(b,[0,4.8,14.4],[[-14,13,3.2,'rock',.2,.3],[16,12,3.0,'truss',-.3,.2]],{distance:145,dust:18,seed:855});

    // Left Zone (`commodities`): Heavy Turbine Drums, Keelward Structural Plate & Avionics Desk
    b.at(-5.9,0,-1.8,()=>{
        // Multi-tier industrial parts rack behind counter
        for(let tier=0;tier<3;tier++){
            const y=.28+tier*1.18;
            b.box(0,y,-2.11,5.8,.14,1.25,U.hullMid,.02);
            b.box(0,y,-1.48,5.8,.06,.06,U.ochre);
            if(tier<2)for(let j=-2;j<=2;j++){
                b.at(j*1.08,y+.42,-2.08,()=>{
                    b.lathe(0,-.38,0,[[.30,0],[.34,.1],[.34,.66],[.30,.76]],12,U.armorLight);
                    b.lathe(0,-.08,0,[[.35,0],[.35,.16]],12,U.ochre);
                },0,0,PI/2);
            }
        }
        for(const sx of [-2.8,0,2.8])b.box(sx,1.65,-2.11,.16,3.3,1.25,U.armor,.02);
        b.box(0,3.85,-2.08,5.6,.74,.26,P.black,.03);
        acheronSign(b,'LOGISTICS',0,3.66,-1.91,.33,U.gold);
        // Quartermaster counter
        b.box(0,.52,.15,5.1,1.04,1.18,U.hull,.05);
        b.box(0,1.06,.15,5.3,.1,1.27,U.armorLight,.03);
        screenPanel(b,-1.35,.56,.76,1.35,.48,0x58dcf8,U.hullDark);
        screenPanel(b,1.35,.56,.76,1.35,.48,0xffbe5c,U.hullDark);
        b.at(0,1.28,.22,()=>screenPanel(b,0,0,0,.64,.36,0x5ce2ff,U.hullDark),0,-.52);
    },.34);

    // Center Zone (`equipment`): Naval Twin-Lance & Torpedo Calibration Stand
    b.at(-.15,0,-4.85,()=>{
        b.box(0,.54,0,4.6,1.08,1.42,U.hull,.06);
        b.box(0,1.10,0,4.78,.1,1.56,U.armorLight,.03);
        for(const s of [-1,1]){
            b.box(s*2.0,1.95,-.95,.46,3.9,.5,U.armor,.05);
            b.box(s*2.0,2.2,-.68,.12,2.2,.06,U.gold);
            screenPanel(b,s*1.36,.56,.73,1.28,.46,0x56dcff,U.hullDark);
        }
        b.box(0,3.84,-.95,4.45,.48,.52,P.black,.03);
        acheronSign(b,'ORDNANCE',0,3.69,-.66,.28,U.cyan);
        b.cyl(0,1.15,0,.52,.36,U.armor,20);
    });
    const gunsB=new Build(845);
    gunsB.cyl(0,-.37,0,.62,.11,U.ochre,16);
    for(const s of [-1,1]){
        gunsB.box(s*.42,0,-.15,.58,.68,2.05,U.hull,.08);
        gunsB.box(s*.42,.30,-.15,.42,.16,1.45,U.armorLight);
        gunsB.rod([s*.42,-.04,-.5],[s*.42,-.04,1.95],.11,U.steel,10);
        gunsB.rod([s*.42,-.04,1.45],[s*.42,-.04,1.62],.145,U.gold,10);
        gunsB.box(s*.42,0,.92,.32,.14,.08,U.cyan);
    }
    const guns=gunsB.mesh(look.surface,scene);
    guns.position.set(-.15,1.88,-4.85);

    // Model the yellow rail and the recessed ribbing of the assembly hall.
    for(let i=0;i<4;i++){
        const x=-10.64+i*3.76;
        b.box(x,2.58,-9.85,.7,5.16,.65,U.hullMid,.075);
        b.box(x,2.54,-9.43,.23,4.72,.23,U.ochre);
        b.rod([x,4.91,-8.98],[x,7.55,-6.67],.27,U.gold,6);
        for(let j=0;j<4;j++)b.box(x+.98,1.2+j*.81,-9.8,1.07,.19,.47,U.hullMid);
    }
    latticeGirder(b,-11.5,3.7,5.56,-8.7,1.09);
    // Elevated drydock jig for the Astra.
    const display=buildDealerCradle(b,{
        x:6.49,z:-1.43,yaw:2.82,dealer:'astra',
        basePaint:U.hull,trimPaint:U.gold,glowPaint:U.cyan,
        railZ:1.98,guardRailFn:guardRail,
    });
    b.at(4.12,0,2.48,()=>{
        b.box(0,.52,0,.72,1.04,.48,U.hull,.06);
        b.at(0,1.14,0,()=>screenPanel(b,0,0,0,.88,.48,0x58dcff,U.hullDark),0,-.78);
    },-.62);

    // Flush floor aisle stripes (< 0.035m) & edge cargo cases
    b.ghost(()=>{
        b.lathe(0,.008,2.2,[[2.4,0],[2.28,0]],40,U.ochre);
        b.box(0,.008,2.2,.14,.01,13.5,U.ochre,0);
    });
    b.at(-7.0,0,4.2,()=>crate(b,1.4,.9,1.15,U.hullMid,U.ochre),.28);
    b.at(7.1,0,4.0,()=>crate(b,1.4,.9,1.15,U.armor,U.gold),-.32);
    yield;

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(843);
    deck.quad([-18,0,16],[18,0,16],[18,0,-11],[-18,0,-11],paint(0x2c3848,K.deck,.70,0,0,.62));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.48,wet:.64});

    const lights=[
        {p:[-5.6,2.8,-.2],i:12,r:8.5,soft:.95},
        {cool:1,p:[-4.5,5.4,2.4],i:20,r:11,soft:1.4},
        {cool:1,p:[-.15,2.8,-3.2],i:11,r:8.5,soft:.95},
        {p:[0,5.6,2.5],i:24,r:12,soft:1.6},
        {cool:1,p:[8.0,4.4,-1.85],i:16,r:9.5,soft:1.1},
        {p:[6.2,6.0,2.2],i:30,r:13,soft:1.6},
        {cool:1,p:[0,7.5,-9.2],i:48,r:17,soft:2.2},
    ];
    yield* look.lightSteps({min:[-14,0,-12],max:[14,11,10],cell:look.lowPower?.76:.58},b.finishRoom(),lights,{bounce:.44,ambient:[.038,.078]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.72,.40);
    u.uCool.value.setRGB(.30,.70,1.0);
    u.uFog.value.setRGB(.028,.058,.118);
    u.uOpen.value=1;
    u.uHaze.value=.0018;
    u.uFar.value=1.8;
    u.uGain.value=.70;

    glow.add(-5.9,3.4,-1.5,2.8,0xffbe5c,.30,0,.38);
    glow.add(-.15,2.1,-4.5,2.4,0x52d8ff,.30);
    glow.add(8.0,2.2,-1.85,3.8,0x4cb8ff,.36,A.pulse,.46);
    for(let i=0;i<30;i++)glow.drift(r(-10,10),r(.6,4.4),r(-8,6),r(.014,.026),0x90dcff,.34,r(.04,.09),r(2,4),.35);
    glow.mesh(look,scene);
    yield;

    const figures=[];
    const put=(id,x,z,yaw,dress)=>{
        const f=new Figure(look,id,{
            phase:1.2+figures.length*2.4,spine:{slouch:.11,twist:.05},dress,
            move(g,t){
                const d=.018*sin(t*.85+figures.length);
                g.right.reach(-.18,1.04+d,.22,[.45,-.45,.55],[.7,-.2,-.4]);
                g.left.reach(.19,.98-d,.18,[-.3,-.7,.45],[-.85,0,.2]);
            },
        });
        f.root.position.set(x,0,z);f.root.rotation.y=yaw;
        scene.add(f.root);figures.push(f);
    };
    put('crew',-6.22,-2.70,.36,{coat:paint(0x182e4a,K.cloth,.18),sleeve:0x152740,vest:paint(0xdfbd63,K.cloth,.2)});
    yield;
    put('docker',-4.76,-.28,-2.42,{coat:paint(0x2d4459,K.cloth,.18),sleeve:0x263a4c});
    yield;
    put('lane-patron',3.52,2.90,2.14,{coat:paint(0x263b52,K.cloth,.18),sleeve:0x203246});

    const crowd=new Crowd(look,scene,[
        onward(visit(-4.4,-8.41,3.4,-8.41,1.02,-1.0,PI),visit(3.4,-8.41,-2.0,-8.41,.98,18.0,.2)),
        onward(visit(4.5,-7.4,.1,-7.4,.96,3.5,PI),visit(.1,-7.4,4.4,-7.4,1.0,24.0,-.3)),
        visit(-9.8,-.2,-9.8,3.6,1.0,1.5,1.4),
        {x:-7.8,y:0,z:-8.5,yaw:3.0},
        {x:8.5,y:0,z:-8.4,yaw:-2.9},
        {x:-2.5,y:0,z:-3.2,yaw:1.25},
    ]);

    const shadows=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.68]),
        ...figures.map(f=>[f.root.position.x,0,f.root.position.z,.43,.43,.72]),
        [-5.9,0,-1.8,3.6,1.5,.84,.34],[-.15,0,-4.85,3.2,1.5,.84],[6.49,0,-1.43,5.2,4.9,.86],
    ]);

    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffd8a6,keyPower:3.65,keyPos:[14,22,10],
        fillColor:0x60c6ff,fillPower:2.45,fillPos:[-12,10,-8],
    });

    const anchors={};
    for(const [id,x,y,z] of [
        ['commodities',-5.85,3.55,-1.8],
        ['equipment',-.15,4.25,-4.85],
        ['shipyard',6.55,5.45,-1.25],
        ['den',-10.2,3.3,-6.6],
    ]){
        const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;
    }

    mirror.hidden=figures.flatMap(f=>f.trifles);
    const eye=new T.Vector3(2.72,4.96,15.38),aim=new T.Vector3(1.16,2.67,-4.83);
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
            guns.rotation.y=-.72+.30*sin(t*.38);
            crowd.update(t);
            for(let i=0;i<crowd.shades.length;i++){
                const p=crowd.shades[i];
                shadows.at.setXYZ(i,p.x,p.y,p.z);
            }
            shadows.at.needsUpdate=true;
            figures.forEach((f,i)=>f.update(t,hover===(i===2?'shipyard':'commodities')));
        },
        traffic(t,hauler){
            const x=crossing(t,1.75,0,178);
            flyAlong(hauler,-x,10.5,-68+x*.10,-1,0,.10,.32);
        },
        dispose(){disposeLights();},
    };
}
