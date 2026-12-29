// Cinderfall Habitat ('cinderfall', Acheron):
//   Concourse — Open sunken foundry court with triple oxide-copper ore hoppers,
//               roaring blast-furnace mouths, overhead ore conveyor, stepped
//               workers' apartment blocks, radiation collar & edge-on Acheron.
//   Bar       — "Vespers" Boilermakers' Hearth & Smelter Overlook.
//   Market    — Live sloping ore conveyor & twin tippler bins, hydraulic
//               drop-forge press, district-heat mains & Speedster cradle.
import * as T from 'three';
import {flyAlong} from './dockHulls.js';
import {visit,onward} from './helixMotion.js';
import {Build,Glows,Mirror,K,A,paint,random,smooth,contacts} from './opusHelixKit.js';
import {
    P,crate,gauge,bottle,tumbler,lantern,stool,pipe,seal,
    filterBank
} from './opusHelixProps.js';
import {Figure,SIT,PERCH,LEAN} from './opusHelixPeople.js';
import {Crowd} from './dockCrowd.js';
import {
    TAU,crossing,acheronSign,screenPanel,flapBoard,acheronBanner,
    acheronSky,addAcheronHullLights,crownfallBelt,
    createAcheronBerth,buildDealerCradle,buildBarCast
} from './acheronPortKit.js';

const {PI,sin,cos,abs,min,max}=Math;

// Cinderfall Habitat bespoke palette (derived from cinderfall.glb & location data).
const F=Object.freeze({
    hull:paint(0x232a2f,K.metal,.38,0,0,.72),
    hullMid:paint(0x364047,K.metal,.42,0,0,.66),
    hullDark:paint(0x12161a,K.metal,.34,0,0,.58),
    armor:paint(0x8d7854,K.metal,.32,0,0,.74),
    armorLight:paint(0xb29e7c,K.metal,.30,0,0,.64),
    copper:paint(0x9c391a,K.brass,.56,0,0,.62),
    copperBright:paint(0xc8602c,K.brass,.64,0,0,.48),
    ochre:paint(0xd86e1c,K.metal,.40,0,0,.78),
    steel:paint(0x8a959e,K.brass,.54,0,0,.46),
    timber:paint(0x4c2c1a,K.wood,.38,0,0,.56),
    oreSlate:paint(0x353c46,K.rock,.12,0,0,.95),
    oreCopper:paint(0xc86e24,K.brass,.58,.18,0,.45),
    tarpOlive:paint(0x5d684a,K.cloth,.10,0,0,.52),
    tarpSand:paint(0xa6926e,K.cloth,.10,0,0,.48),
    bannerRust:paint(0x6e2616,K.cloth,.12,0,0,.44),
    furnace:paint(0xff6818,K.glow,.5,4.2,A.flame),
    ember:paint(0xffa444,K.glow,.5,2.4),
    warmSoft:paint(0xff9238,K.glow,.45,1.45),
    cool:paint(0x52d6de,K.glow,.5,2.4),
});

// Giant oxide-copper ore hopper on heavy steel trestle with roaring furnace hearth below
function oreHopperTrestle(b,x,z,seed=1){
    const r=random(seed*37+11);
    b.at(x,0,z,()=>{
        // Four corner steel trestle legs + cross-bracing
        for(const sx of [-1.8,1.8])for(const sz of [-1.8,1.8]){
            b.box(sx,2.84,sz,.28,5.68,.28,F.hullDark,.03);
        }
        b.rod([-1.8,.4,1.8],[1.8,3.6,1.8],.09,F.hullMid,5);
        b.rod([1.8,.4,1.8],[-1.8,3.6,1.8],.09,F.hullMid,5);
        // Roaring refractory blast-furnace mouth at base
        b.box(0,1.25,-.2,3.1,2.5,2.6,F.hull,.08);
        b.box(0,1.15,1.14,2.1,1.75,.14,F.furnace,.03);
        b.box(0,2.12,1.18,2.4,.22,.22,F.copperBright,.03);
        // Heaped glowing slag/ore spill at hearth apron
        b.ghost(()=>{
            for(let i=0;i<9;i++){
                const ox=r(-1.2,1.2),oz=1.35+r(0,.75),s=r(.16,.34);
                b.box(ox,s*.45,oz,s*1.3,s*.9,s*1.1,i%3===0?F.ember:F.oreSlate,s*.2);
            }
        });
        // Inverted pyramidal/conical oxide-copper hopper body (y = 3.8..7.6)
        b.box(0,6.65,0,4.2,1.8,4.2,F.copper,.08);
        b.box(0,5.75,0,4.4,.22,4.4,F.hullMid,.03);
        b.lathe(0,3.6,0,[[.95,0],[2.75,2.15]],4,F.copper,TAU,PI/4);
        // Heaped dark Crownfall mineral load crowning the hopper
        b.ghost(()=>{
            for(let i=0;i<11;i++){
                const a=i*TAU/11,rad=r(.2,1.45),s=r(.38,.72);
                b.ball(sin(a)*rad,7.55+s*r(.12,.49),cos(a)*rad,s,s*.72,s*.9,i%4===0?F.oreCopper:F.oreSlate,6);
            }
        });
    });
}

// Jacketed copper exhaust stack with staging collar & dust-return pipe (from cinderfall.glb!)
function cinderfallStack(b,x,y,z,h){
    b.at(x,y,z,()=>{
        b.lathe(0,0,0,[
            [2.2,0],[2.5,2.2],[2.5,5.2],[1.9,6.5],[1.65,h-2.2],[2.05,h-1.1],[2.05,h],[1.6,h]
        ],16,F.copper);
        for(const cy of [3.2,6.2,h-2.6]){
            b.cyl(0,cy,0,cy<6?2.62:1.82,.45,F.hullMid,16);
        }
        b.cyl(0,2.0,0,3.4,.35,F.armor,18);
        b.cyl(0,h-.05,0,1.55,.18,F.ember,14);
    });
}

// Stepped workers' terraced pressure apartment block (from station_refit_acheron.py!)
function workersApartmentBlock(b,x,y,z,w,h,d,stories=3){
    b.at(x,y,z,()=>{
        for(let j=0;j<stories;j++){
            const sy=j*(h/stories),sh=h/stories-.15,sw=w-j*.7,sd=d-j*.6;
            b.box(0,sy+sh/2,0,sw,sh,sd,j%2===0?F.copper:F.hull,.16);
            // Radiation overhang slab
            b.box(0,sy+sh+.08,0,sw+.65,.32,sd+.55,F.armorLight,.08);
            // Shaded apartment window gallery
            const cols=max(3,Math.round(sw/1.5));
            for(let c=0;c<cols;c++){
                const wx=(c/(cols-1)-.5)*(sw-1.4);
                b.box(wx,sy+sh*.58,sd/2+.04,.64,.36,.06,(c+j)%3===0?F.cool:F.warmSoft);
            }
        }
    });
}

// ============================================================================
// 1. CINDERFALL CONCOURSE — Open Furnace Court, Ore Hoppers & Apartments
// ============================================================================
const CINDER_PAD=[.5,.4],CINDER_PARK=-1.24;

function buildCinderfallCourt(b,glow,lights){
    const [px,pz]=CINDER_PAD;
    // Flush white & furnace-orange landing circle + foreground pedestrian crossing stripes (< 0.035m!)
    b.ghost(()=>{
        b.at(px,.008,pz,()=>{
            for(const [r0,r1,col] of [[6.4,6.64,F.armorLight],[5.2,5.34,F.ochre]]){
                b.lathe(0,0,0,[[r1,0],[r0,0]],48,col);
            }
            b.box(0,.004,0,12.6,.008,.14,F.armorLight,0);
            for(let i=0;i<16;i++)b.at(0,0,0,()=>{
                b.box(0,.008,6.52,.38,.016,.11,i%2?F.ember:F.cool,0);
            },TAU*i/16);
        });
        for(let i=-5;i<=5;i++){
            b.box(px+i*1.15,.009,9.4,.42,.01,1.35,i%2?F.armorLight:F.ochre,0);
        }
        for(const s of [-1,1])for(let i=0;i<11;i++){
            b.box(px+s*5.5,.01,-6.8-i*1.8,.16,.012,1.0,i%2?F.ochre:F.cool,0);
        }
    });

    // Left Foundry Rim (`market` side): Triple Oxide-Copper Ore Hoppers & Overhead Conveyor
    for(const [idx,hz] of [3.8,-1.8,-7.4].entries()){
        oreHopperTrestle(b,-14.8,hz,idx+1);
        lights.push({p:[-12.6,1.6,hz],i:18,r:9.5,soft:.9});
        glow.add(-13.3,1.2,hz+.9,2.4,0xff6418,.48,A.flame);
    }
    // Overhead Ore Conveyor Bridge feeding the three hoppers & sloping aft beyond z = -19
    b.at(-14.8,9.0,-2.0,()=>{
        b.box(0,0,0,1.6,.42,16.8,F.hullMid,.04);
        for(const sx of [-.75,.75])b.box(sx,.38,0,.14,.55,16.8,F.ochre);
        // Stand the track on the hopper rims, leaving the trough clear.
        for(const z of [-5.4,.2,5.8]){
            for(const x of [-1.72,1.72])b.box(x,-.89,z,.17,1.78,.24,F.hullMid);
            b.box(0,-.32,z,3.62,.24,.25,F.hullMid);
        }
    });
    // Diagonal high conveyor span crossing behind the departure portal (z = -21.5, y = 13.6m, clear of 12.4m portal!)
    b.ghost(()=>{
        b.rod([-14.8,9.4,-10.4],[-6.5,13.8,-21.5],.46,F.copper,8);
        b.box(0,13.8,-21.5,24,.85,1.4,F.copper,.06);
    });

    // Smelter Ore & Parts Exchange Entrance (`market`, x = -13.2, z = -11.4)
    b.at(-12.6,0,-11.2,()=>{
        b.box(0,2.5,-.6,5.2,5.0,1.1,F.hull,.08);
        b.box(0,2.0,.04,3.8,3.9,.22,F.hullDark);
        for(let j=0;j<5;j++)b.box(0,.45+j*.65,.18,3.5,.54,.1,j===3?F.copperBright:F.hullMid,.02);
        b.box(0,4.45,.32,4.8,.68,.4,F.hullDark,.04);
        acheronSign(b,'MARKET',0,4.25,.55,.36,F.ember);
    },.54);

    // Right Foundry Rim: Refractory Forge & Coolant Bay (`services`) + District-Heat Mains
    b.at(14.4,0,2.6,()=>{
        b.box(0,2.9,-.4,4.2,5.8,7.6,F.hull,.1);
        // Glowing furnace crucible inspection hearth behind safety bars
        b.box(-2.12,2.1,-.4,.12,2.1,3.8,F.furnace,.02);
        for(let i=-3;i<=3;i++)b.box(-2.22,1.6,-.4+i*.58,.08,1.2,.08,F.hullDark);
        // Three thick curved jacketed copper district-heat pipes arching up
        for(const pz of [-2.4,-.4,1.6]){
            pipe(b,[[-2.25,.4,pz],[-2.25,4.8,pz],[-.8,6.1,pz],[1.4,6.1,pz]],.34,F.copperBright,1.8);
        }
        // Heavy concrete/iron blast jersey barriers along base (at x ~ 11.5m, well outside 8.9m pad!)
        for(const bz of [-2.4,0,2.4]){
            b.box(-2.75,.42,bz,.55,.84,1.85,F.armor,.06);
            b.box(-3.04,.22,bz,.06,.24,1.65,F.ochre);
        }
        b.box(-2.05,5.35,-.4,.34,.64,4.8,F.hullDark,.04);
        b.at(-2.25,5.16,-.4,()=>acheronSign(b,'FORGE',0,0,0,.35,F.ember),-PI/2);
    });
    lights.push({p:[11.4,2.4,2.2],i:22,r:10,soft:1.0});
    glow.add(12.1,2.0,2.2,2.6,0xff6e20,.42,A.flame);

    // Mid-Right Workers' Habitat Footing & "VESPERS" Tavern (`bar`, x = 12.8, z = -9.6)
    b.at(12.4,0,-9.8,()=>{
        workersApartmentBlock(b,.8,4.6,-1.6,7.4,9.6,6.2,3);
        b.box(0,2.3,.8,5.4,4.6,1.8,F.hullMid,.08);
        for(const wx of [-1.3,0,1.3])b.box(wx,2.1,1.74,.95,1.85,.08,F.ember,.02);
        b.box(0,4.25,1.85,4.8,.66,.26,F.hullDark,.04);
        acheronSign(b,'VESPERS',0,4.06,2.02,.35,F.ember);
    },-.52);
    lights.push({p:[10.8,3.6,-8.2],i:16,r:9.5,soft:1.0});

    // Cinderfall's launch lane threads the heat exchangers beneath the
    // conveyor. The red pipes carry the vertical shield projectors.
    for(const side of [-1,1]){
        const x=px+side*10.86;
        b.cyl(x,.02,-17.8,1.66,1.2,F.hullDark,16);
        b.cyl(x,1.22,-17.8,1.14,13.66,F.copper,16);
        for(let i=0;i<5;i++){
            const h=1.33+i*3.19;
            b.cyl(x,h,-17.8,1.31,.42,F.armor,16);
            b.cyl(x,h+.5,-17.8,1.18,.08,F.hullDark,16);
        }
        b.box(x-side*1.25,6.42,-17.8,.47,12.84,.93,F.hullMid,.06);
        for(let j=0;j<12;j++)b.box(x-side*1.52,.62+j*1.012,-17.66,.14,.71,.25,j%3?F.ember:F.steel);
        glow.add(x-side*1.53,6.2,-17.36,1.46,0xff8a34,.42,0,3.2);
        b.rod([x,12.45,-17.8],[px+side*8.46,13.48,-21.5],.52,F.hullMid,7);
        // Tall, externally banded copper stacks match the port in flight.
        cinderfallStack(b,px+side*11.77,0,-28.4,side<0?18.7:23.6);
        for(let i=0;i<3;i++){
            const z=-25.2-i*.94;
            b.rod([x,3.4+i*1.46,-17.8],[x,3.4+i*1.46,z-1.6],.42,F.copperBright,8);
            b.cyl(x,2.1+i*1.5,z,.55,2.43,F.hullMid,8);
        }
    }
    for(let i=0;i<16;i++){
        const x=px+(i-7.5)*1.32;
        b.rod([x-.66,13.38,-20.71],[x+.66,12.16,-20.71],.1,F.armor,6);
        b.rod([x-.66,12.16,-20.71],[x+.66,13.38,-20.71],.1,F.copper,6);
    }
    b.box(px,12.08,-20.71,21.5,.27,.54,F.ochre);
    // Refractory inspection station above the launch tunnel.
    b.box(px+5.25,12.84,-18.48,5.4,2.34,2.39,F.hullMid,.09);
    for(let j=0;j<5;j++)b.box(px+3.26+j,12.91,-17.19,.84,.83,.26,j===1?F.cool:F.warmSoft);

    // ---- Ghosted Terraced Workers' Apartments, Staggered Stacks & Continuous Radiation Collar ----
    // Apartments flank the departure corridor toward the Shattered Crown.
    b.ghost(()=>{
        b.box(px,-2.2,-48,54,3.2,14,F.hull,.2);
        workersApartmentBlock(b,-19,0,-40,13,16,10,4);
        workersApartmentBlock(b,20,0,-42,13,13,10,3);
        cinderfallStack(b,-13.5,8,-46,21);
        cinderfallStack(b,14.5,7,-50,15);
        // Continuous curved upper radiation-shield collar seated on structural vertical towers
        const collarPts=[];
        const segs=18;
        for(let i=0;i<=segs;i++){
            const a=-1.18+i*2.36/segs;
            collarPts.push([px+sin(a)*52,22.5,-16-cos(a)*46]);
        }
        b.tube(collarPts,1.05,8,F.hullMid);
        b.tube(collarPts.map(([x,y,z])=>[x,y-.68,z+.4]),.24,6,F.copperBright);
        for(const idx of [2,6,12,16]){
            const [tx,ty,tz]=collarPts[idx];
            b.box(tx,ty*.5-1,tz,1.4,ty+4,1.4,F.hull,.08);
            b.box(tx,ty+3.2,tz,.95,5.6,.95,F.hullMid,.06);
            b.box(tx,ty+3.4,tz+.52,.16,4.2,.08,F.ember);
        }
    });
    // Shattered Crown mineral asteroids catching copper disk light beyond the collar
    crownfallBelt(b,[-.4,5.1,22.6],[
        [-21,14,4.4,'rock',.4,.2],[-5,11,3.4,'rock',-.3,.5],
        [24,11,4.0,'rock',.2,-.3],[6,14,2.8,'truss',.5,.2]
    ],{distance:168,dust:36,seed:911});
}

export function* concourse({scene,camera,ship=null,look}){
    const b=new Build(901,look.lowPower?.74:1),glow=new Glows(),r=random(909);
    const lights=[];

    // Razor-sharp edge-on Acheron black hole with symmetric upper & lower lensed arches
    acheronSky(look,scene,{
        hole:[1.49,2.64],radiusDeg:1.56,inclination:.09,rollDeg:-14,doppler:.95,
    });
    yield;

    buildCinderfallCourt(b,glow,lights);
    b.solid(CINDER_PAD[0],1.5,CINDER_PAD[1],2.4,.75,3.4);
    yield;

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(903);
    deck.quad([-30,0,22],[30,0,22],[30,0,-40],[-30,0,-40],paint(0x2d3136,K.deck,.64,0,0,.82));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.46,wet:.56});

    lights.push(
        {p:[.5,10.5,3.5],i:48,r:20,soft:2.8},
        {p:[.5,8.0,-11],i:64,r:22,soft:3.0,cool:1},
        {p:[-8.5,5.5,5],i:38,r:14,soft:1.6},
        {p:[9.0,5.5,5],i:32,r:14,soft:1.6}
    );
    yield* look.lightSteps({min:[-22,0,-22],max:[22,17,18],cell:look.lowPower?.95:.76},b.finishRoom(),lights,{bounce:.46,ambient:[.028,.052]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.56,.24);
    u.uCool.value.setRGB(.30,.64,.88);
    u.uFog.value.setRGB(.042,.034,.048);
    u.uOpen.value=1;
    u.uHaze.value=.0022;
    u.uFar.value=1.75;
    u.uGain.value=.72;

    // Rising furnace sparks & drifting smelter dust motes
    for(const hz of [3.8,-1.8,-7.4]){
        for(let i=0;i<8;i++){
            glow.drift(-13.2+r(-.6,.6),.8,hz+r(-.6,.6),r(.035,.07),0xff8828,.85,r(1.1,2.2),r(3.2,5.6),.45);
        }
    }
    for(let i=0;i<30;i++){
        glow.drift(r(-12,12),r(.5,4.5),r(-11,10),r(.018,.034),0xffb266,.34,r(.05,.14),r(2,4.5),.55);
    }
    glow.mesh(look,scene);

    // Animated overhead ore bucket trolley gliding along the left hopper conveyor
    const skipB=new Build(905);
    skipB.ghost(()=>{
        skipB.box(0,0,0,1.29,.75,1.85,F.copperBright,.06);
        for(const z of [-.61,.61])skipB.box(0,-.405,z,1.22,.09,.26,F.hullDark,.025);
        skipB.ball(0,.42,0,.55,.32,.68,F.oreCopper,6);
    });
    const oreSkip=skipB.mesh(look.surface,scene);
    yield;

    // Foundry shift workers & ore crews on clear perimeter lanes (all > 9.4m from pad & > 1.1m apart!)
    const crowd=new Crowd(look,scene,[
        visit(-9.6,11.4,-9.6,-6.2,1.08,-1.2,-2.5),
        visit(-11.0,-8.0,-11.0,9.5,1.14,4.2,.3),
        visit(9.6,11.2,9.6,-4.5,1.04,-2.0,1.7),
        onward(visit(-8.2,-13.6,-2.8,-13.6,1.02,1.5,PI),visit(-2.8,-13.6,-8.0,-13.6,.98,18.0,.2)),
        {x:-10.2,y:0,z:-9.4,yaw:.65},
        {x:10.4,y:0,z:-6.2,yaw:.95},
    ]);
    yield;

    const berthSys=createAcheronBerth(scene,look,ship,{
        pad:CINDER_PAD,parkYaw:CINDER_PARK,restY:.40,liftTo:4.35,travelZ:66,
        shield:{x:CINDER_PAD[0],z:-17.8,w:19.2,h:12.4,cut:1.4,sill:0},
    });
    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffb874,keyPower:3.55,keyPos:[-12,15,-10],
        fillColor:0x64b8d8,fillPower:2.35,fillPos:[12,10,10],
        warmHorizon:[196,90,36],
    });

    const cast=[];
    const put=(id,x,z,yaw,o={})=>{
        const f=new Figure(look,id,o);
        f.root.position.set(x,o.y??0,z);f.root.rotation.y=yaw;
        scene.add(f.root);cast.push(f);return f;
    };
    put('docker',-8.2,7.4,.92,{
        phase:2,dress:{coat:paint(0x463a34,K.cloth,.18),sleeve:0x3d322d,vest:paint(0xd66c1a,K.cloth,.2)},
        move(g,t){
            const s=.022*sin(t*.9);
            g.right.reach(-.18,1.02+s,.20,[.45,-.5,.5],[.7,-.2,-.4]);
            g.left.reach(.19,.96-s,.16,[-.3,-.75,.4],[-.85,0,.2]);
        },
    });
    put('drifter',-7.0,8.1,-2.08,{
        phase:6,dress:{coat:paint(0x7a4226,K.cloth,.18),sleeve:0x6c3a20},
        move(g,t){
            const s=.02*sin(t*.82+1);
            g.right.reach(-.19,.98+s,.18,[.4,-.6,.5],[.75,-.1,-.4]);
            g.left.reach(.19,.95-s,.15,[-.3,-.75,.4],[-.85,0,.2]);
        },
    });

    const shade=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.70]),
        [CINDER_PAD[0],0,CINDER_PAD[1],4.2,5.4,.70,CINDER_PARK],
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.43,.43,.74]),
    ]);
    const shipShadeIdx=crowd.shades.length;

    const anchors={};
    const mark=(id,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('ship',CINDER_PAD[0],.40+berthSys.tall+.75,CINDER_PAD[1]);
    mark('market',-11.8,4.65,-5.2);
    mark('bar',11.0,4.75,-7.2);
    mark('services',11.6,4.2,2.4);
    mark('den',-5.2,1.3,4.8);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new T.Vector3(-3.68,6.82,22.74),aim=new T.Vector3(-.24,3.94,-4.12);
    return {
        anchors,mirror,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.68/max(.4,aspect))*180/PI,30,60);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.68+.16*sin(t*.11),eye.y+.05*sin(t*.08+1),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            berthSys.idle(t);
            // A single delivery to the near hopper. Brake on the rail and
            // leave the loaded skip there for the rest of the visit.
            oreSkip.position.set(-14.8,9.66,-8.6+12.4*smooth(0,15,t));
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
            const a=crossing(t,1.3,-15,242);
            const e=crossing(t,2.4,-17,242);
            flyAlong(hauler,a,11.0,-104,1,0,0,.30);
            flyAlong(escort,-e,6.8,-86,-1,0,0,-.42);
        },
        dispose(){disposeLights();},
    };
}

// ============================================================================
// 2. CINDERFALL BAR — "Vespers" Boilermakers' Hearth & Smelter Overlook
// ============================================================================
export function* bar({scene,camera,people=[],seats={},look}){
    const b=new Build(921,look.lowPower?.75:1),glow=new Glows(),r=random(929);
    const TOP=1.06,CEIL=3.9;

    acheronSky(look,scene,{
        hole:[14.39,3.41],radiusDeg:1.54,inclination:.09,rollDeg:-12,doppler:.95,
    });
    yield;

    // Soot-iron foundry ceiling, girders & thick curved copper district-heat mains
    b.box(0,CEIL+.24,.4,13.0,.48,9.4,F.hullDark,.06);
    for(const z of [-3.3,-1.0,1.3,3.5]){
        b.box(0,CEIL-.08,z,12.4,.24,.28,F.hullMid,.03);
    }
    b.box(-6.1,CEIL/2,.4,.42,CEIL,9.2,F.hull,.04);
    b.box(6.1,CEIL/2,.4,.42,CEIL,9.2,F.hull,.04);
    pipe(b,[[-1.35,CEIL,-.95],[-1.35,2.55,-.95],[-1.85,2.25,-2.8],[-1.85,.2,-2.8]],.19,F.copperBright,1.2);
    pipe(b,[[-1.02,CEIL,-1.25],[-1.02,2.85,-1.25],[-1.55,2.55,-3.1]],.13,F.hullMid,1.1);

    // Wide Blast-Frame Smelter Window (z = -3.8, x = -1.2..+5.7)
    b.box(2.25,.48,-3.82,7.2,.96,.44,F.hull,.04);
    b.box(2.25,3.68,-3.82,7.2,.58,.48,F.hull,.04);
    b.box(2.25,.98,-3.58,7.0,.05,.08,F.ochre);
    for(const mx of [-1.2,2.25,5.7]){
        b.box(mx,CEIL/2,-3.80,.36,CEIL,.52,F.hullMid,.04);
        b.box(mx,2.1,-3.52,.08,.95,.06,F.cool);
    }

    // An angled bank of riveted armoured shutters and pressure dials.
    for(const x of [-1.22,2.25,5.71]){
        for(const y of [1.01,3.36])for(const side of [-1,1]){
            b.rod([x,y+(y>2?-.58:.58),-3.52],[x+side*.62,y,-3.52],.107,F.armor,6);
            b.box(x+side*.6,y,-3.5,.21,.17,.17,F.steel);
        }
    }
    b.box(2.28,.97,-3.46,7.24,.088,.36,F.copper);
    for(const x of [-.61,.14,.89]){
        b.box(x,.61,-3.51,.64,.59,.22,F.hullMid,.018);
        gauge(b,x,.61,-3.36,.157);
    }
    pipe(b,[[5.25,3.79,-3.23],[4.43,3.29,-3.23],[1.2,3.29,-3.23],[-.83,3.67,-3.23]],.077,F.copperBright,.85);

    // Left Boilermakers' Hearth, Fume Hood & Cast-Iron Counter (-5.5..-1.6, z = -1.45)
    b.box(-3.65,CEIL/2,-3.82,4.8,CEIL,.42,F.hull,.04);
    // Glowing refractory grill hearth recessed behind the cook
    b.box(-4.05,1.45,-3.35,2.8,1.35,.45,F.hullDark,.04);
    b.box(-4.05,1.42,-3.10,2.3,.88,.08,F.furnace,.02);
    for(let i=-2;i<=2;i++)b.box(-4.05+i*.48,1.12,-3.04,.32,.14,.14,F.oreSlate,.03);
    // Heavy overhanging sheet-iron fume hood with warm under-lamps & hanging copper skillets
    b.box(-3.55,2.58,-2.15,4.1,.56,1.85,F.hullMid,.05);
    b.box(-3.55,2.28,-1.26,3.9,.08,.12,F.ochre);
    for(const lx of [-4.6,-3.55,-2.5])b.box(lx,2.27,-1.75,.68,.04,.28,F.ember);
    for(let i=0;i<4;i++){
        const hx=-4.95+i*.34;
        b.rod([hx,2.28,-1.35],[hx,1.98,-1.35],.012,F.hullDark,4);
        b.cyl(hx,1.88,-1.35,.09,.04,F.copperBright,10);
    }
    // Foundry & Salvage Guild Seals on the fume-hood front (`guilds` anchor — fully in frame!)
    acheronSign(b,'VESPERS',-3.45,2.46,-1.20,.24,F.ember);
    seal(b,-2.15,2.58,-1.20,.20,'salvage',F.copperBright);
    seal(b,-1.68,2.58,-1.20,.20,'trade',P.brass);

    // Riveted iron counter & stools
    b.box(-3.55,.52,-1.32,4.1,1.0,.68,F.hull,.03);
    for(let i=0;i<5;i++)b.box(-5.1+i*.78,.52,-.96,.64,.76,.05,F.hullMid,.015);
    b.box(-3.55,TOP-.04,-1.28,4.25,.09,.84,F.steel,.025);
    b.rod([-5.5,.20,-.82],[-1.55,.20,-.82],.022,F.copperBright,8);

    // Cast-iron handset transceiver on counter (`message` anchor!)
    b.at(-2.05,TOP+.005,-1.08,()=>{
        b.box(0,.14,0,.34,.24,.22,F.hullDark,.03);
        screenPanel(b,0,.15,.10,.24,.14,0xffa648,F.hullDark);
        b.rod([.13,.26,-.05],[.17,.52,-.06],.005,F.steel,5);
        b.ball(.17,.53,-.06,.014,.014,.014,F.ember,6);
    },-.22);
    tumbler(b,-3.15,TOP+.005,-1.05);
    tumbler(b,-4.25,TOP+.005,-1.06,1,0xc65c18);
    bottle(b,-2.55,TOP+.005,-1.42,.32,1);

    // Stamped Smelter Shift & Ore Contracts Board on left wall (`missions` anchor!)
    b.at(-5.82,2.24,1.15,()=>flapBoard(b,0,0,0,1.58,.86,F.hullDark,F.copperBright),PI/2);

    const stoolXs=[-4.65,-3.65,-2.65];
    for(const sx of stoolXs)stool(b,sx,-.38,.72,F.copper);

    // Heavy bolted steel shift tables on the right overlooking the smelter & Acheron
    for(const [tx,tz] of [[2.35,-.55],[3.15,2.25],[-4.15,2.85]]){
        b.at(tx,0,tz,()=>{
            b.cyl(0,0,0,.26,.04,F.hullMid,14);
            b.cyl(0,.04,0,.055,.68,F.hullDark,10);
            b.box(0,.74,0,1.05,.06,.82,F.hullMid,.02);
            lantern(b,.20,.77,-.14,.84);
            tumbler(b,-.22,.77,.16);
        });
    }
    for(const [cx,cz] of [[1.55,-.55],[3.15,-.55],[2.35,2.25],[3.95,2.25]]){
        stool(b,cx,cz,.45,F.hull);
    }

    // Riveted access hatch in the starboard wall, with a foot rail and
    // individual welders' masks hanging beside the exit.
    b.at(5.82,0,-.8,()=>{
        b.box(0,1.4,0,2.38,2.8,.22,F.hullDark,.04);
        b.box(0,1.42,.12,1.89,2.53,.1,F.hullMid,.02);
        for(const x of [-.6,.6]){
            b.box(x,1.42,.21,.21,2.28,.08,F.copper);
            for(let i=0;i<6;i++)b.box(x,.46+i*.34,.28,.11,.08,.06,F.armorLight);
        }
        b.box(0,2.46,.21,1.23,.066,.074,F.warmSoft);
        b.box(0,1.1,.25,.99,.064,.082,F.ochre);
        for(let i=0;i<3;i++){
            const x=1.58+i*.46;
            b.box(x,1.6,.14,.36,.46,.25,F.hullDark,.052);
            b.box(x,1.64,.282,.28,.12,.048,i%2?F.copperBright:F.armor);
            b.box(x,1.65,.315,.21,.065,.037,F.hull);
            b.rod([x,1.81,.17],[x,2.04,.02],.041,F.armor,6);
        }
        b.rod([1.32,.22,.21],[2.91,.22,.21],.045,F.ochre,6);
    },-PI/2);
    // The circular rail carries foundry ladles past the blast windows.
    b.ghost(()=>{
        for(const y of [1,1.48]){
            const arc=[];
            for(let i=0;i<16;i++){
                const v=i*.155-1.15;
                arc.push([4+13*sin(v),y,-21+8.8*cos(v)]);
            }
            b.tube(arc,.097,6,F.ochre);
        }
        for(const x of [-3.1,-.28,3.4,5.61,8.48]){
            const z=-21+8.8*Math.sqrt(1-((x-4)/13)**2);
            b.cyl(x,.05,z,.12,1.56,F.armor,7);
            b.cyl(x,1.64,z,.17,.13,F.furnace,7);
        }
    });
    // The ladle sits under the tap on the far side of the window.
    b.ghost(()=>{
        // Left-outside: detailed blast-furnace cupola, ribbed slag chute, molten tap stream & ladle
        b.box(-.8,2.6,-18.5,4.2,10.5,4.2,F.hull,.14);
        for(let j=0;j<5;j++)b.box(-.8,.2+j*1.35,-16.35,3.8,.22,.22,F.copper);
        // Narrow pouring molten slag stream into a glowing refractory ladle pot
        b.box(-.6,1.6,-16.1,.42,3.4,.14,F.furnace);
        b.lathe(-.6,-.3,-15.8,[[.7,0],[1.05,.9],[.95,1.0],[0,1.0]],12,F.hullMid);
        b.cyl(-.6,.68,-15.8,.88,.08,F.furnace,12);
        b.rod([-3.8,6.2,-17.5],[1.6,1.1,-17.5],.28,F.copper,6);
        cinderfallStack(b,-2.4,6.5,-22,11);
        // Right-outside: low refinery apron leaving the upper-right sky clear for edge-on Acheron
        b.box(8.5,-1.8,-32,16,3.2,6,F.hullDark,.1);
        cinderfallStack(b,18.5,-.8,-38,9.5);
        for(let i=0;i<5;i++)b.box(3.8+i*1.9,-.5,-28.9,.55,.28,.06,i%2?F.ember:F.cool);
    });
    crownfallBelt(b,[.8,2.1,6.8],[[6,5.5,3.2,'rock',.3,.2],[21,6.5,3.8,'rock',-.4,.3]],{distance:135,dust:20,seed:933});
    yield;

    // Rising grill steam, furnace glow outside & table lantern flames
    glow.add(-4.05,1.45,-2.9,1.8,0xff6818,.52,A.flame);
    glow.add(-1.6,2.0,-15.5,3.6,0xff5e14,.55,A.flame);
    for(let i=0;i<10;i++){
        glow.drift(-3.9+r(-.6,.6),1.3,-2.6+r(-.2,.2),r(.22,.42),0xffcfa8,.14,r(.28,.52),1.2,.18);
    }
    for(let i=0;i<24;i++){
        glow.drift(r(-3.5,1.5),r(.5,4.5),r(-17,-13),r(.04,.08),0xff8424,.75,r(.8,1.8),r(2.5,4.5),.4);
    }

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(923);
    deck.quad([-6.4,0,8.2],[6.4,0,8.2],[6.4,0,-3.9],[-6.4,0,-3.9],paint(0x2b2e33,K.deck,.68,0,0,.58));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.34:.48,wet:.60});

    const lights=[
        {p:[-3.6,2.15,-1.6],i:4.8,r:5.6,soft:.48},
        {p:[-4.0,1.5,-2.7],i:3.6,r:4.5,soft:.45},
        {p:[2.35,2.2,-.55],i:2.8,r:4.8,soft:.55},
        {p:[3.15,2.2,2.25],i:2.6,r:4.8,soft:.55},
        {p:[-.6,2.4,-3.2],i:9.5,r:9.0,soft:1.0},
        {cool:1,p:[3.5,2.6,-3.1],i:9.0,r:10.0,soft:1.2},
    ];
    yield* look.lightSteps({min:[-6.2,0,-3.9],max:[6.2,4.0,7.0],cell:look.lowPower?.28:.22},b.finishRoom(),lights,{bounce:.44,ambient:[.024,.044]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.56,.24);
    u.uCool.value.setRGB(.30,.64,.88);
    u.uFog.value.setRGB(.042,.032,.044);
    u.uOpen.value=1;
    u.uHaze.value=.0022;
    u.uFar.value=1.8;
    u.uGain.value=.68;
    glow.mesh(look,scene);
    yield;

    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffb870,keyPower:3.45,keyPos:[-10,12,-12],
        fillColor:0x60b8d8,fillPower:2.25,fillPos:[10,8,8],
        warmHorizon:[196,90,36],
    });

    const anchors={};
    const cast=yield* buildBarCast({
        scene,look,people,seats,anchors,
        staff:{
            x:-3.65,y:.04,z:-2.18,yaw:.12,rig:'docker',
            dress:{coat:paint(0xb8a892,K.cloth,.16),sleeve:0xa89882,vest:paint(0x5c2e1c,K.leather,.32)},
        },
        contactSlots:{
            crew:{x:-1.75,z:.35,yaw:.58,pose:'pad',legs:LEAN,
                dress:{coat:paint(0x3b464e,K.cloth,.18),sleeve:0x333d44,vest:paint(0xd66c1a,K.cloth,.2)}},
            'stock-traffic':{x:-3.65,y:-.12,z:-.38,yaw:.42,legs:PERCH,
                dress:{coat:paint(0x784428,K.cloth,.18),sleeve:0x6a3c22}},
            'lane-patron':{x:.65,z:-2.75,yaw:.18,legs:LEAN,
                dress:{coat:paint(0x343c42,K.cloth,.18),sleeve:0x2c3338}},
            'rin-vek':{x:-.45,z:.62,yaw:-.35,legs:LEAN},
            'mara-vek':{x:-2.65,y:-.12,z:-.38,yaw:.25,legs:PERCH},
        },
        guestSlots:[
            {x:1.55,y:-.34,z:-.55,yaw:1.52,legs:SIT},
            {x:3.15,y:-.34,z:-.55,yaw:-1.52,legs:SIT},
            {x:2.35,y:-.34,z:2.25,yaw:1.48,legs:SIT},
            {x:-4.65,y:-.12,z:-.38,yaw:.55,legs:PERCH},
        ],
        extraSlots:[
            {x:-2.65,y:-.12,z:-.38,yaw:.35,legs:PERCH,rig:'drifter'},
            {x:3.95,y:-.34,z:2.25,yaw:-1.48,legs:SIT,rig:'docker'},
            {x:2.25,z:-2.72,yaw:-.25,legs:LEAN,rig:'crew'},
        ],
    });

    contacts(scene,[
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.36,.36,.70]),
        ...stoolXs.map(sx=>[sx,0,-.38,.26,.26,.64]),
        [2.35,0,-.55,.62,.54,.70],[3.15,0,2.25,.62,.54,.70],[-4.15,0,2.85,.60,.52,.66],
    ]);

    const mark=(id,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('missions',-5.65,2.68,1.15);
    mark('message',-2.05,1.52,-1.08);
    mark('guilds',-2.22,2.68,-1.15);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new T.Vector3(-1.51,2.18,7.4),aim=new T.Vector3(-.02,1.43,-1.42);
    return {
        anchors,mirror,rin:cast.find(f=>f.id==='rin-vek'),
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.56/max(.4,aspect))*180/PI,29,56);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+pan*.24+.035*sin(t*.11),eye.y+.012*sin(t*.08+1),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            for(const f of cast)f.update(t,!!hovered&&f.contact===hovered);
        },
        traffic(t,hauler,escort){
            const a=crossing(t,1.28,-6,122);
            const e=crossing(t,2.2,-10,122);
            flyAlong(hauler,8+a,4.4,-50,1,0,0,.28);
            flyAlong(escort,10-e,2.2,-30,-1,0,0,-.36);
        },
        dispose(){disposeLights();},
    };
}

// ============================================================================
// 3. CINDERFALL MARKET — Sloping Ore Conveyor, Tippler Bins & Drop-Forge Hall
// ============================================================================
export function* market({scene,camera,look}){
    const b=new Build(941,look.lowPower?.75:1),glow=new Glows(),r=random(949);

    // Edge-on Acheron centered through Cinderfall's high armored clerestory window
    acheronSky(look,scene,{
        hole:[-.91,6.3],radiusDeg:1.26,inclination:.085,rollDeg:-4,doppler:.95,
    });
    yield;

    // Foundry Receiving Hall shell: fiery open furnace arch on far-left, thick copper district-heat main on right
    b.box(13.2,5.2,-.8,1.6,10.4,22,F.hull,.1);
    pipe(b,[[12.1,6.4,8.5],[12.1,6.4,-9.8]],.52,F.copperBright,2.2);
    for(let i=-2;i<=2;i++){
        const z=i*3.8;
        b.box(12.2,5.2,z,.68,10.4,.64,F.hullMid,.06);
        b.box(-12.2,5.2,z,.68,10.4,.64,F.hullMid,.06);
    }
    // Far-left glowing smelter hall backdrop behind the ore conveyor
    b.box(-13.8,5.2,-2.2,1.4,10.4,19,F.hullDark,.08);
    b.box(-12.9,3.8,-3.5,.18,5.4,9.5,F.furnace,.04);
    cinderfallStack(b,-13.2,3.5,-6.5,7.0);

    // Roof trusses, hanging furnace pendants & diagonal smelter shift pennants
    for(const z of [-9.4,-4.0,1.4,6.4]){
        b.box(0,9.4,z,26.8,.52,.58,F.hullMid,.05);
        for(const lx of [-6,0,6])b.box(lx,9.08,z,2.4,.08,.22,lx<0?F.ember:F.cool);
    }
    acheronBanner(b,-3.6,6.4,-6.2,1.55,4.4,'cinderfall',F.bannerRust,F.ochre,F.ember);
    acheronBanner(b,4.2,6.9,-6.2,1.55,3.4,'cinderfall',F.bannerRust,F.ochre,F.ember);

    // Rear Chamfered Blast Door (y = 0..4.3, z = -10.5) & High Clerestory Window (y = 4.6..9.1)
    b.box(0,2.2,-10.5,24.8,4.4,.62,F.hull,.06);
    b.box(0,1.95,-10.12,4.8,3.6,.26,F.hullMid,.08);
    b.box(0,1.95,-9.96,.08,3.4,.06,F.hullDark);
    for(const s of [-1,1])b.box(s*2.25,1.95,-10.02,.18,2.8,.08,F.ochre);
    // Clerestory frame around open Acheron view (y = 4.5..9.1)
    b.box(0,4.55,-10.3,24.8,.44,.68,F.armor,.05);
    for(const x of [-3.88,-1.24,1.41,4.14]){
        b.box(x,2.4,-9.59,.48,4.8,.53,F.armor,.045);
        b.box(x,2.62,-9.28,.22,2.92,.17,F.ember);
    }
    for(const mx of [-9.2,-5.4,5.4,9.2])b.box(mx,6.9,-10.3,.46,4.6,.56,F.hullMid,.05);

    // ---- Left Zone (`commodities`): Sloping Ore Conveyor & Twin Angled Tippler Bins! ----
    b.at(-5.9,0,-1.85,()=>{
        // Massive diagonal steel conveyor ramp descending from left smelter (-5.2, y=5.4 -> +1.6, y=2.2)
        b.rod([-5.4,5.4,-1.2],[1.8,2.15,-1.2],.26,F.hullMid,8);
        b.at(-1.8,3.78,-1.2,()=>{
            b.box(0,0,0,8.2,.36,1.35,F.hull,.04);
            b.box(0,.24,.64,8.2,.24,.08,F.ochre);
            b.box(0,.24,-.64,8.2,.24,.08,F.ochre);
            for(let i=-5;i<=5;i++){
                b.ball(i*.68,.30,0,.32,.20,.36,i%2?F.oreCopper:F.oreSlate,6);
            }
        },0,0,-.42);
        // Twin open-front angled steel ore tippler hoppers on timber pallets
        for(const [bi,bx] of [-1.45,1.45].entries()){
            b.box(bx,.12,.2,2.5,.24,1.8,F.timber,.02);
            b.box(bx,.88,.15,2.4,1.32,1.65,F.hullMid,.05);
            b.box(bx,1.42,.98,2.44,.14,.14,F.ochre);
            // Heaped Crownfall iron-slate (left bin) & raw copper-pyrite ore (right bin)
            b.ghost(()=>{
                for(let k=0;k<12;k++){
                    const ox=bx+((k%4)-1.5)*.46,oz=.15+((k/4|0)-1)*.38;
                    b.ball(ox,1.54+(k%3)*.12,oz,.28,.20,.26,bi===0?F.oreSlate:F.oreCopper,6);
                }
            });
        }
        b.box(0,4.25,-.95,4.8,.70,.24,P.black,.03);
        acheronSign(b,'ORE AND SCRAP',0,4.07,-.79,.28,F.ember);
        screenPanel(b,2.75,1.35,.55,.72,.48,0xffa644,F.hullDark);
    },.28);

    // ---- Center Zone (`equipment`): Hydraulic Drop-Forge & Cutter Spares Anvil ----
    b.at(-.2,0,-4.9,()=>{
        b.box(0,.56,0,4.6,1.12,1.45,F.hull,.06);
        b.box(0,1.14,0,4.78,.12,1.58,F.steel,.03);
        for(const s of [-1,1]){
            b.box(s*1.95,2.05,-.85,.54,4.1,.58,F.copper,.06);
            b.box(s*1.95,2.2,-.54,.12,2.2,.06,F.ember);
            screenPanel(b,s*1.36,.58,.74,1.25,.46,0x54d8e2,F.hullDark);
        }
        b.box(0,3.92,-.85,4.5,.50,.62,P.black,.04);
        acheronSign(b,'FORGE',0,3.76,-.50,.31,F.ember);
        // The piston stays inside the guide sleeve through the full stroke.
        b.box(0,3.52,-.47,1.23,.32,1.27,F.hullMid,.04);
        b.cyl(0,3.00,-.15,.38,.42,F.copper,14);
        b.cyl(0,2.96,-.15,.41,.09,F.steel,14);
        // Anvil base & glowing white-orange forged structural billet
        b.box(0,1.35,-.15,1.35,.36,.95,F.hullDark,.04);
        b.box(0,1.60,-.15,.86,.18,.58,F.furnace,.03);
    });
    // Animated reciprocating hydraulic forge ram above the glowing billet
    const ramB=new Build(945);
    ramB.cyl(0,.29,0,.24,1.07,F.steel,14);
    ramB.box(0,.15,0,1.12,.34,.78,F.hullMid,.04);
    ramB.box(0,.02,.40,.92,.06,.04,F.ochre);
    const forgeRam=ramB.mesh(look.surface,scene);
    forgeRam.position.set(-.2,2.25,-5.05);

    // ---- Right Zone (`shipyard`): Foundry Speedster Cradle ----
    const display=buildDealerCradle(b,{
        x:8.02,z:-2.51,yaw:-2.26,dealer:'speedster',
        basePaint:F.hull,trimPaint:F.copperBright,glowPaint:F.ember,

    });
    b.at(4.15,0,2.48,()=>{
        b.box(0,.52,0,.72,1.04,.48,F.hull,.06);
        b.at(0,1.14,0,()=>screenPanel(b,0,0,0,.88,.48,0xffa84a,F.hullDark),0,-.78);
    },-.62);

    // The bay sits on a flatcar. The line continues to the loading door,
    // with stop blocks and separate raised service pipes against the wall.
    for(const x of [6.41,9.63]){
        b.box(x,.029,-2.62,.21,.06,14.4,F.steel);
        b.box(x,.29,3.27,.55,.57,.45,F.ochre,.05);
        for(let i=0;i<13;i++)b.box(x,.038,3.6-i*1.05,.72,.08,.19,F.hullMid);
        for(const z of [-4.6,-.54])b.box(x,.34,z,.91,.64,.77,F.hullDark,.095);
    }
    b.box(8.02,.29,-2.51,4.82,.33,5.42,F.hullMid,.095);
    b.box(8.02,.41,.26,4.78,.16,.12,F.copperBright);
    for(let i=0;i<9;i++)b.at(6.13+i*.47,.42,.33,()=>b.box(0,0,0,.25,.19,.04,F.ochre),0,0,.5);
    for(let i=0;i<4;i++){
        const x=5.45+i*1.83;
        b.box(x,2.23,-9.74,1.65,4.33,.44,F.hullDark,.04);
        for(let j=0;j<5;j++)b.box(x,1+j*.61,-9.48,1.45,.29,.12,F.copper);
        b.cyl(x+.77,.02,-9.23,.093,4.49,F.steel,8);
    }
    pipe(b,[[3.48,7.84,-9.21],[3.48,5.62,-9.21],[5.41,4.44,-9.21],[10.76,4.44,-9.21],[11.52,4.44,-7.4],[11.52,4.44,-1.0]],.315,F.copperBright,1.4);
    // Foreground pallets.
    b.at(-6.9,0,4.1,()=>{
        crate(b,1.4,.88,1.15,F.hullMid,F.ochre);
        b.at(0,.89,0,()=>crate(b,1.1,.56,.92,F.tarpOlive,F.armorLight),.12);
    },.30);
    b.at(7.1,0,4.0,()=>{
        crate(b,1.4,.88,1.15,F.copper,F.armorLight);
        b.at(0,.89,0,()=>crate(b,1.1,.56,.92,F.tarpSand,F.ochre),-.14);
    },-.32);
    b.ghost(()=>{
        for(const s of [-1,1])b.box(s*1.6,.009,1.2,.08,.012,13.5,F.ochre,0);
    });
    yield;

    const arch=b.mesh(look.surface,scene);
    arch.name='architecture';
    arch.frustumCulled=false;

    const deck=new Build(943);
    deck.quad([-18,0,16],[18,0,16],[18,0,-11],[-18,0,-11],paint(0x32353a,K.deck,.64,0,0,.72));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.48,wet:.56});

    const lights=[
        {p:[-10.5,4.2,-2.8],i:24,r:12,soft:1.2},
        {p:[-5.6,2.7,-.1],i:13,r:8.5,soft:.9},
        {p:[-.2,2.7,-3.3],i:13,r:8.5,soft:.9},
        {p:[0,5.6,2.5],i:22,r:12,soft:1.6},
        {p:[8.0,4.4,-1.85],i:18,r:9.5,soft:1.1},
        {p:[6.2,6.0,2.2],i:26,r:13,soft:1.6},
        {cool:1,p:[0,7.4,-9.2],i:42,r:17,soft:2.2},
    ];
    yield* look.lightSteps({min:[-14,0,-12],max:[14,11,10],cell:look.lowPower?.76:.58},b.finishRoom(),lights,{bounce:.46,ambient:[.032,.056]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.58,.26);
    u.uCool.value.setRGB(.30,.66,.90);
    u.uFog.value.setRGB(.044,.034,.046);
    u.uOpen.value=1;
    u.uHaze.value=.0021;
    u.uFar.value=1.85;
    u.uGain.value=.68;

    glow.add(-11.8,3.8,-3.2,4.2,0xff6216,.48,A.flame);
    glow.add(-.2,1.7,-4.9,2.2,0xff741c,.42,A.flame);
    glow.add(8.0,2.2,-1.85,3.8,0xff9438,.32,A.pulse,.46);
    for(let i=0;i<38;i++)glow.drift(r(-10,10),r(.5,4.2),r(-8,6),r(.016,.032),0xffb468,.38,r(.05,.12),r(2,4.2),.45);
    glow.mesh(look,scene);
    yield;

    const figures=[];
    const put=(id,x,z,yaw,dress)=>{
        const f=new Figure(look,id,{
            phase:1.4+figures.length*2.3,spine:{slouch:.14,twist:.06},dress,
            move(g,t){
                const d=.02*sin(t*.85+figures.length);
                g.right.reach(-.18,1.03+d,.21,[.45,-.45,.55],[.7,-.2,-.4]);
                g.left.reach(.19,.97-d,.17,[-.3,-.7,.45],[-.85,0,.2]);
            },
        });
        f.root.position.set(x,0,z);f.root.rotation.y=yaw;
        scene.add(f.root);figures.push(f);
    };
    put('docker',-2.61,-1.15,-1.25,{coat:paint(0x463a34,K.cloth,.18),sleeve:0x3d322c,vest:paint(0xd66c1a,K.cloth,.2)});
    yield;
    put('drifter',-4.56,.31,2.65,{coat:paint(0x7a4226,K.cloth,.18),sleeve:0x6b3920});
    yield;
    put('lane-patron',3.52,2.88,2.15,{coat:paint(0x384248,K.cloth,.18),sleeve:0x30393e});

    const crowd=new Crowd(look,scene,[
        onward(visit(-4.2,-8.6,3.4,-8.6,1.0,-1.0,PI),visit(3.4,-8.6,-1.8,-8.6,.96,18.0,.2)),
        onward(visit(4.5,-7.4,.2,-7.4,.94,3.5,PI),visit(.2,-7.4,4.4,-7.4,.98,24.0,-.3)),
        visit(-9.8,3.5,-9.8,.5,.98,1.5,-2.6),
        {x:-7.6,y:0,z:-8.5,yaw:3.0},
        {x:8.5,y:0,z:-8.4,yaw:-2.9},
        {x:2.6,y:0,z:-3.6,yaw:-1.4},
    ]);

    const shadows=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.70]),
        ...figures.map(f=>[f.root.position.x,0,f.root.position.z,.43,.43,.74]),
        [-5.9,0,-1.85,3.8,1.6,.86,.28],[-.2,0,-4.9,3.2,1.5,.86],[8.0,0,-1.85,5.2,4.9,.86],
    ]);

    const disposeLights=addAcheronHullLights(scene,look,{
        keyColor:0xffbe7a,keyPower:3.55,keyPos:[-14,20,8],
        fillColor:0x64bede,fillPower:2.35,fillPos:[12,10,-8],
        warmHorizon:[196,90,36],
    });

    const anchors={};
    for(const [id,x,y,z] of [
        ['commodities',-5.85,3.55,-1.85],
        ['equipment',-.2,4.25,-4.9],
        ['shipyard',6.55,5.45,-1.25],
        ['den',-10.1,3.3,-6.6],
    ]){
        const o=new T.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;
    }

    mirror.hidden=figures.flatMap(f=>f.trifles);
    const eye=new T.Vector3(-.74,3.06,14.71),aim=new T.Vector3(.76,2.66,-2.37);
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
            // Hydraulic drop-forge cycle: smooth press down, hold, lift back up
            const c=(t*.45)%1;
            const press=smooth(.05,.22,c)*(1-smooth(.36,.72,c));
            forgeRam.position.y=2.28-.57*press;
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
            flyAlong(hauler,-x,10.6,-70+x*.11,-1,0,.11,.30);
        },
        dispose(){disposeLights();},
    };
}
