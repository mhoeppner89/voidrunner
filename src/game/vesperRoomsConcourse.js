// Vesper Colony Concourse: an open-air octagonal desert landing pad framed
// by cream-and-rust refinery silos, billowing terracotta shade awnings, a
// colonist cantina terrace, and sunlit sandstone mesas stretching to the horizon.
import {setDockPower,fitDockHull,flyAlong} from './dockHulls.js';
import * as THREE from 'three';
import {progress,visit} from './helixMotion.js';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,lettering,span,pipe,crate,gauge,weldStand,filterBank} from './opusHelixProps.js';
import {Figure,PLANT} from './opusHelixPeople.js';
import {Crowd} from './dockCrowd.js';
import {
    V,addVesperSky,addVesperHullLights,shadeAwning,refineryTower,pressureDome,
    desertMesa,oreCrate,cageLantern,miningRover,addDesertHorizon
} from './vesperRooms.js';

const {sin,cos,PI,abs,min,max,sqrt}=Math,TAU=PI*2;
const WELD_SEAM=[5.6,1.68,4.85];
const PAD=[.5,-1.6],PARK=2.48;
// Set back the entire terrace, including patrons, lights and the bar marker.
const TERRACE_SHIFT=1.65;

function rail(b,pts,h=1.02){
    for(let i=1;i<pts.length;i++){
        const [x0,z0]=pts[i-1],[x1,z1]=pts[i],l=Math.hypot(x1-x0,z1-z0),n=max(1,Math.round(l/1.4));
        b.ghost(()=>{
            b.rod([x0,h,z0],[x1,h,z1],.034,V.hazard,6);
            b.rod([x0,h*.54,z0],[x1,h*.54,z1],.02,V.ironLight,5);
            for(let k=0;k<=n;k++){
                const t=k/n;
                b.box(x0+(x1-x0)*t,h/2,z0+(z1-z0)*t,.065,h,.065,V.iron,.01);
            }
        });
    }
}

// Octagonal desert spaceport landing pad with beveled curb, beacon bollards,
// painted safety lines, magnetic lifters, and red-earth perimeter apron.
function landingPad(b,marks){
    const [x,z]=PAD;
    const oct=r=>Array.from({length:8},(_,i)=>[sin((i+.5)*TAU/8)*r,cos((i+.5)*TAU/8)*r]);
    // Painted rings & directional arrows flush with the reflective steel deck.
    marks.at(x,.008,z,()=>{
        const ring=(r0,r1,p,a0=0,a1=TAU,n=48)=>marks.sheet(n,1,(u,v)=>{
            const a=a0+(a1-a0)*u,r=r0+(r1-r0)*v;return [sin(a)*r,0,cos(a)*r];
        },p,true);
        ring(3.2,3.38,V.padWhite);
        ring(5.2,5.48,V.padLine);
        for(let i=0;i<16;i++)ring(4.2,4.6,V.padWhite,i*TAU/16,i*TAU/16+.14,5);
        for(let i=0;i<4;i++){
            const a=i*TAU/4+PI/4;
            marks.at(sin(a)*6.45,0,cos(a)*6.45,()=>marks.box(0,0,0,.18,.006,1.6,V.padWhite,0),a);
        }
        const o=oct(8.1);
        for(let i=0;i<8;i++){
            const p=o[i],q=o[(i+1)%8],l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=Math.atan2(q[0]-p[0],q[1]-p[1]);
            marks.at((p[0]+q[0])/2,0,(p[1]+q[1])/2,()=>{
                marks.box(0,0,0,.26,.008,l,V.hazard,0);
                marks.box(.48,0,0,.08,.008,l,V.padWhite,0);
            },a);
        }
    });

    // Heavy octagonal perimeter curb, fuel manifold pipes, bollards & cradles.
    b.at(x,0,z,()=>{
        const o=oct(8.85);
        for(let i=0;i<8;i++){
            const p=o[i],q=o[(i+1)%8],l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=Math.atan2(q[0]-p[0],q[1]-p[1]);
            // Leave front-left & front-right service crossings low.
            if(i!==3&&i!==4){
                b.at((p[0]+q[0])/2,.16,(p[1]+q[1])/2,()=>{
                    b.box(0,0,0,.62,.32,l*.92,V.iron,.06);
                    b.box(0,.16,0,.38,.08,l*.88,V.ironLight,.02);
                    b.rod([.38,.08,-l*.42],[.38,.08,l*.42],.07,V.copper,7);
                },a);
            }
            for(const f of [0,.33,.67]){
                const u=p[0]+(q[0]-p[0])*f,v=p[1]+(q[1]-p[1])*f;
                b.lathe(u,0,v,[[.22,0],[.22,.12],[.15,.16],[.15,.38],[.18,.40],[.18,.48],[0,.50]],10,V.iron);
                b.lathe(u,.20,v,[[.156,0],[.156,.14]],10,V.lampWarm);
            }
        }
        // Magnetic ship cradles.
        for(const [u,v] of [[-1.6,-2.0],[1.6,-2.0],[-1.6,2.0],[1.6,2.0]]){
            b.box(u,.09,v,1.1,.18,1.3,V.ironDark,.04);
            b.box(u,.24,v,.6,.16,.76,V.hazard,.04);
            b.box(u,.34,v,.42,.05,.52,V.beaconCyan,.01);
        }
    });

    // Red-desert hardpan verges, sandstone boulders & arid agave scrub around pad edges.
    const r=random(204);
    b.ghost(()=>{
        // Raised desert earth skirts outside the octagonal pad tarmac
        b.quad([-36,.03,24],[-11.5,.03,24],[-11.5,.03,-30],[-36,.03,-30],V.sand,false,6,8);
        b.quad([11.8,.03,24],[36,.03,24],[36,.03,-30],[11.8,.03,-30],V.sand,false,6,8);
        b.quad([-22,.03,14.5],[24,.03,14.5],[24,.03,28],[-22,.03,28],V.sand,false,8,3);
        b.quad([-28,.03,-12.5],[28,.03,-12.5],[28,.03,-46],[-28,.03,-46],V.sand,false,10,6);
        // Scattered red rocks & desert scrub in the foreground edges
        for(let i=0;i<26;i++){
            const side=i%2?-1:1;
            const rx=side*(9.8+r(0,11))+r(-1.2,1.2),rz=r(-10,16.5);
            if(abs(rx)<10.6&&rz<13.8&&rz>-11)continue;
            const s=r(.32,1.05);
            b.at(rx,.06,rz,()=>b.lathe(0,-.1,0,[[0,0],[.65,.12],[.9,.38],[.7,.68],[.25,.88],[0,.92]],7,r()<.5?V.mesa:V.sandDark),r(0,6),0,0,[s*r(.8,1.5),s*.65,s*r(.8,1.4)]);
            if(r()<.35){
                // Spiky desert agave rosette
                b.at(rx+r(-.7,.7),.06,rz+r(-.7,.7),()=>{
                    for(let k=0;k<7;k++){
                        const a=k*TAU/7+r(-.2,.2);
                        b.tube([[0,.04,0],[sin(a)*.24,.24,cos(a)*.24],[sin(a)*.52,.36,cos(a)*.52]],.045,4,V.scrub,[.055,.04,.008]);
                    }
                });
            }
        }
    });
}

// Left-hand Vesper Refinery, Operations Control Tower & Shaded Market Arcade.
function refineryAndMarket(b,lamps){
    // Iconic cream-and-rust vertical refinery silos & air-traffic control tower.
    refineryTower(b,-15.8,0,-7.8,1.12,{beacon:true});
    refineryTower(b,-11.4,0,-12.2,.86,{tower:true});
    refineryTower(b,-20.2,0,-2.6,.78,{beacon:false});
    pressureDome(b,-16.8,0,-17.8,4.6,5.2,{seed:3});
    pressureDome(b,-23.5,0,-11.2,3.4,0,{seed:4});

    // Overhead copper & iron pipe bridges connecting silos to the arcade.
    pipe(b,[[-15.2,9.2,-7.8],[-12.4,9.2,-10.2],[-11.4,9.2,-12.2]],.24,V.copper,2.2);
    pipe(b,[[-15.6,6.4,-6.2],[-12.8,6.4,-5.4],[-10.6,5.8,-4.2]],.18,V.ironLight,2.0);

    // Angled Market Arcade & Colony Exchange Frontage (market anchor zone).
    b.at(-13.8,0,-2.4,()=>{
        // Heavy riveted structural platform & upper mezzanine gallery
        b.box(0,4.8,-2.8,11.2,9.6,3.6,V.ironDark,.12);
        b.box(0,3.8,-.2,11.6,.48,3.6,V.iron,.08);
        b.box(0,3.82,1.62,11.6,.18,.12,V.hazard,.02);
        b.at(0,4.06,0,()=>rail(b,[[-5.5,1.52],[5.5,1.52]],.98));

        // Upper deck cream pressure cabins & glowing blue-amber windows
        for(let i=-2;i<=2;i++){
            const x=i*2.1;
            b.box(x,5.75,-1.1,1.88,2.9,1.9,i%2?V.cream:V.creamDark,.08);
            b.box(x,6.05,-.08,1.35,.92,.1,i===0?V.winCool:V.winWarm,.03);
            b.box(x,6.05,0,1.38,.08,.08,V.ironDark);
            b.box(x,4.78,-.06,1.6,.14,.14,V.rustTrim,.02);
        }
        // Main "VESPER" illuminated signage fascia on the upper gallery.
        b.box(0,8.1,.42,8.4,1.35,.48,V.ironDark,.1);
        b.box(0,8.1,.68,7.9,1.06,.06,V.iron,.03);
        const wv=span('VESPER',.68,.36);
        lettering(b,'VESPER',-wv/2,7.76,.76,.68,V.lampWarm,.046,.36);

        // Ground-floor Exchange stalls, glowing ore assay board & shuttered doors.
        for(let i=-2;i<=2;i++){
            const x=i*2.15;
            b.box(x,1.9,-1.2,2.02,3.4,1.2,V.iron,.05);
            b.box(x,.54,.42,1.95,1.04,.82,V.timberDark,.05);
            b.box(x,1.08,.44,2.04,.1,.92,V.creamDark,.03);
            if(i===0){
                // Glowing cyan-amber market manifest screen
                b.box(0,2.28,-.54,1.72,1.12,.12,V.ironDark,.03);
                b.at(0,2.28,-.46,()=>b.quad([-.76,-.44,0],[.76,-.44,0],[.76,.44,0],[-.76,.44,0],paint(0x46dcff,K.screen,.4,2.2)));
            }else{
                b.box(x,2.25,-.54,1.42,1.18,.08,i%2?V.winWarm:V.winDim,.02);
            }
            cageLantern(b,x,3.18,1.12,3.62,1.15);
            lamps.push([x,3.1,1.15]);
        }
        // "MARKET" sign mounted cleanly in front of the mezzanine rail fascia
        b.box(0,4.35,1.82,4.8,.54,.14,V.ironDark,.04);
        const we=span('MARKET',.34,.28);
        lettering(b,'MARKET',-we/2,4.17,1.93,.34,V.beaconCyan,.024,.28);

        // Heaped mineral ore crates right along the front apron of the arcade!
        b.at(-3.4,0,2.15,()=>oreCrate(b,1.25,.85,1.0,'blue',1),.15);
        b.at(-1.8,0,2.35,()=>oreCrate(b,1.15,.78,.95,'copper',2),-.2);
        b.at(2.9,0,2.1,()=>oreCrate(b,1.2,.82,1.0,'gold',3),.28);
        b.at(4.3,0,2.25,()=>crate(b,1.15,.9,1.1,V.rustPlate,V.hazard),-.15);

        // Sweeping sun-faded terracotta shade awnings sheltering the stalls!
        shadeAwning(b,[-5.6,3.7,1.4],[.2,3.7,1.4],[.4,2.95,4.1],[-5.8,3.05,4.2],.44,V.sail,true,0);
        shadeAwning(b,[.3,3.7,1.4],[5.6,3.7,1.4],[5.8,2.95,4.0],[.5,2.95,4.1],.40,V.sailSun,true,0);
    },.54);

    // Extra left-foreground crates & spare ore crusher turbine (matching vesper.png!)
    b.at(-12.4,0,6.6,()=>{
        b.at(0,.88,0,()=>{
            b.lathe(0,-.9,0,[[.42,0],[.92,0],[.98,.2],[.98,1.45],[.82,1.75],[.45,1.75]],18,V.iron);
            b.lathe(0,.85,0,[[.84,0],[.84,.08]],18,V.copper);
            for(let i=0;i<10;i++)b.at(0,0,0,()=>b.box(.64,.72,0,.44,.14,.08,V.steel,.01),TAU*i/10);
        },0,PI/2);
        b.at(1.9,0,-.4,()=>crate(b,1.45,1.05,1.2,V.creamDark,V.rustTrim),.25);
        b.at(1.85,1.06,-.45,()=>oreCrate(b,.95,.62,.85,'copper',8),-.3);
    },.38);
}

// Right-hand Cantina Veranda ("THE PIT" Bar) & Terraced Colony Outbuildings.
function cantinaAndSettlement(b,lamps){
    b.at(13.2+TERRACE_SHIFT,0,-5.4,()=>{
        // Stepped sandstone & riveted steel terrace
        b.box(0,.28,.4,10.4,.56,4.8,V.iron,.06);
        b.box(0,2.5,-2.6,10.6,5.0,3.2,V.ironDark,.1);
        b.box(0,4.95,-.6,10.8,.44,4.2,V.iron,.08);
        b.at(0,5.2,0,()=>rail(b,[[-5.2,1.4],[5.2,1.4]],.96));

        // Roof-mounted heat exchangers over the canteen. The tilted
        // banks share a return pipe to the refinery on the hill.
        for(const x of [-2.4,2.5]){
            const h=x<0?7.7:7.3;
            for(const k of [-1,1])b.box(x+k*1.51,h+.36,-1.34,.16,.76,.17,V.iron);
            b.at(x,h+.78,-1.34,()=>{
                b.box(0,0,0,4,.21,2.4,V.ironDark);
                for(let j=0;j<12;j++){
                    const u=-1.79+.324*j;
                    b.box(u,.145,0,.27,.11,2.29,paint(0x243b59,K.metal,.12));
                    b.box(u,.206,0,.039,.023,2.22,V.steel);
                }
                for(const k of [-1,1])b.box(0,.12,k*1.16,4.14,.2,.11,V.copper);
            },0,.56);
        }
        pipe(b,[[-2.4,8,-1.2],[-2.4,7.93,-3.3],[2.5,7.52,-3.3],[2.5,7.52,-1.2]],.087,V.copper,1.3);
        // Upper terraced habitats & solar/pressure domes
        b.box(-2.4,6.4,-1.4,4.2,2.6,2.2,V.creamDark,.08);
        b.box(2.5,6.2,-1.5,4.0,2.2,2.0,V.rustPlate,.08);
        for(const x of [-3.4,-1.4,1.6,3.4])b.box(x,6.5,-.28,1.1,.85,.08,x<0?V.winWarm:V.winCool,.02);

        // Warm arched cantina bays along the ground veranda
        for(let i=-2;i<=2;i++){
            const x=i*1.95;
            b.box(x,2.35,-1.0,1.72,3.1,.3,V.timberDark,.04);
            b.box(x,2.25,-.84,1.35,2.2,.08,V.winWarm,.02);
            // Dark timber pillar + brass band
            b.box(x-.96,2.4,-.5,.26,3.9,.52,V.ironLight,.03);
            b.box(x-.96,1.1,-.22,.28,.12,.06,V.brass);
            cageLantern(b,x,3.7,1.05,4.72,1.15);
            lamps.push([x,3.5,1.1]);
        }
        // "THE PIT" bar fascia sign clearly raised above the awning line
        b.box(0,5.22,1.52,5.4,.64,.18,V.ironDark,.05);
        const wp=span('THE PIT',.40,.3);
        lettering(b,'THE PIT',-wp/2,5.00,1.64,.40,V.lampWarm,.028,.3);

        // Cascading desert shade sails strung from the cantina out to timber poles!
        shadeAwning(b,[-5.2,4.8,1.4],[.1,4.8,1.4],[.3,3.3,3.65],[-4.96,3.4,2.77],.52,V.sail,true,.56);
        shadeAwning(b,[.2,4.8,1.4],[5.2,4.8,1.4],[5.4,3.3,4.6],[.4,3.3,3.65],.46,V.sailSun,true,.56);
        shadeAwning(b,[-4.6,7.4,.2],[4.6,7.4,.2],[4.9,6.5,2.6],[-4.8,6.5,2.6],.38,V.canvas,true,5.18);

        // Foreground porch crates & glowing barrels
        b.at(-3.8,.56,2.1,()=>crate(b,1.1,.78,1.0,V.timber,V.brass),.2);
        b.at(3.5,.56,1.9,()=>oreCrate(b,1.05,.72,.92,'blue',5),-.32);
    },-.52);

    // The dust separator drains into two sealed bins on the lee side.
    b.at(8.95,0,-15.08,()=>{
        for(const x of [-1,1]){
            b.lathe(x,0,0,[[.86,0],[.86,1.8],[.31,2.1],[.31,2.4],[.88,4.4],[.88,6.12],[.73,6.4],[0,6.4]],14,V.cream);
            for(const h of [.3,1.56,4.5,5.93])b.cyl(x,h,0,.91,.16,V.rustTrim,14);
            pipe(b,[[x,6.28,0],[x,7.35,0],[x,7.65,-1.2],[x,7.65,-4.4],[x,2.7,-5.5],[x,0,-5.5]],.21,V.iron,1.6);
            for(const k of [-1,1])b.rod([x+k*.86,0,.28],[x+k*.86,4.6,.28],.067,V.iron,6);
        }
    },-.36);
    // Distant mid-right settlement domes & communication masts
    pressureDome(b,18.5,0,-16.8,4.2,4.8,{seed:9});
    refineryTower(b,21.5,0,-9.5,.72,{beacon:true});
}

// Right-foreground Services & Maintenance Bay: hydraulic workshop, fuel bowser,
// spare thruster pod, and tool rack (services anchor).
function servicesBay(b){
    b.at(10.8,0,4.0,()=>{
        // Open-sided steel service shelter with corrugated canopy
        b.box(0,2.2,-2.2,6.2,4.4,.35,V.ironDark,.06);
        for(const k of [-1,1])b.box(k*2.95,2.2,-.8,.32,4.4,3.0,V.iron,.05);
        b.box(0,4.45,-.7,6.6,.42,3.4,V.ironLight,.06);
        b.box(0,4.46,1.02,6.4,.24,.12,V.hazard,.02);
        filterBank(b,0,4.86,-.45,5.96,6,V.ironLight,V.lampWarm);
        // Illuminated wrench emblem + work strip under the eaves
        b.box(0,4.08,.4,4.8,.08,.24,V.lampWarm);
        for(const k of [-1,1]){
            b.at(0,4.46,1.12,()=>{
                b.rod([0,-.28,0],[0,.16,0],.045,V.lampWarm,6);
                for(const j of [-1,1])b.rod([0,.13,0],[j*.1,.26,0],.035,V.lampWarm,5);
            },0,0,k*.78);
        }
        // Workbench, tool wall & glowing diagnostic monitor
        b.box(-1.1,.52,-1.6,2.9,1.04,.82,V.rustPlate,.04);
        b.box(-1.1,1.08,-1.6,3.05,.08,.92,V.steel,.02);
        b.box(-1.1,2.2,-1.96,3.4,1.6,.06,V.ironLight,.02);
        const r=random(19);
        for(let i=0;i<16;i++)b.box(-2.4+(i%8)*.38,1.7+Math.floor(i/8)*.62,-1.9,r(.06,.2),r(.18,.44),.06,i%3?V.steel:V.hazard,.015);
        b.at(1.4,1.35,-1.55,()=>{
            b.box(0,0,0,.95,.62,.14,V.ironDark,.04);
            b.at(0,0,.08,()=>b.quad([-.4,-.24,0],[.4,-.24,0],[.4,.24,0],[-.4,.24,0],paint(0x4ee6d4,K.screen,.4,2.1)));
        },-.25);
        // Heavy spare drive turbine sitting on chocks
        b.at(1.5,.62,.15,()=>{
            b.lathe(0,-.7,0,[[0,0],[.52,0],[.66,.2],[.68,.95],[.46,1.35],[.38,1.55],[0,1.55]],16,V.iron);
            b.lathe(0,.85,0,[[.38,0],[.34,.08],[0,-.1]],16,V.beaconCyan);
        },0,PI/2);
        // Heavy fuel bowser parked beside the shelter
        b.at(-2.8,0,1.7,()=>{
            b.box(0,.38,0,1.35,.24,2.8,V.iron,.05);
            for(const sx of [-.64,.64])for(const sz of [-.95,.95])b.at(sx,.28,sz,()=>b.lathe(0,-.11,0,[[0,0],[.28,0],[.28,.22],[0,.22]],12,V.ironDark),0,0,PI/2);
            b.at(0,1.02,-.25,()=>{
                b.lathe(0,-1.0,0,[[0,0],[.42,.04],[.54,.18],[.54,1.85],[.42,2.0],[0,2.04]],16,V.hazard);
                for(const y of [-.65,0,.65])b.lathe(0,y,0,[[.54,0],[.57,.02],[.57,.09],[.54,.11]],16,V.iron);
            },0,PI/2);
            b.box(0,.86,1.12,1.1,.72,.44,V.creamDark,.04);
            gauge(b,-.22,1.02,1.36,.12);gauge(b,.2,1.02,1.36,.1,0x7ce8ff);
            b.ball(.38,1.34,1.12,.06,.08,.06,V.beaconRed,8);
            b.tube([[-.42,.72,1.15],[-1.1,.28,1.4],[-1.8,.06,.5],[-2.4,.06,-1.1]],.06,7,V.ironDark,undefined,1,5);
        },.42);
    },-.72);
}

// Articulated desert hydraulic service arm / welder on the octagonal pad rim.
function padCrane(look){
    const root=new THREE.Group(),b=new Build(240),base=[6.9,0,2.2];
    b.ghost(()=>{
        b.box(0,.22,0,1.5,.44,1.5,V.ironDark,.06);
        for(let i=0;i<4;i++)b.box(-.52+i*.34,.22,.76,.16,.32,.02,i%2?V.ironDark:V.hazard,0);
        b.lathe(0,.44,0,[[.48,0],[.48,.34],[.34,.48],[.34,.68]],14,V.hazard);
    });
    b.mesh(look.surface,root).position.set(...base);
    const seg=(l,w)=>{
        const s=new Build(241);
        s.ghost(()=>{
            s.box(0,l/2,0,w,l,w*.8,V.hazard,.06);
            s.at(0,0,0,()=>s.lathe(0,-w*.62,0,[[0,0],[w*.58,0],[w*.58,w*1.24],[0,w*1.24]],12,V.iron),0,0,PI/2);
            s.box(0,l*.55,w*.44,w*.28,l*.58,.05,V.ironDark,.02);
        });
        return s.mesh(look.surface,root);
    };
    const a=seg(2.2,.42),c=seg(1.95,.30),tool=new Build(242);
    tool.ghost(()=>{
        tool.ball(0,0,0,.17,.17,.17,V.iron,10);
        tool.rod([0,0,0],[-.32,-.24,-.12],.055,V.steel,8,.02);
    });
    const tip=WELD_SEAM,tMesh=tool.mesh(look.surface,root);
    const S=new THREE.Vector3(base[0],1.06,base[2]),E=new THREE.Vector3(),W=new THREE.Vector3(),d=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    return {root,tip,update(time,flight){
        // Fold clear of turning wingtips as the pilot lifts off.
        const u=Math.min(1,flight/.12),fold=u*u*(3-2*u);

        W.set(tip[0]+.28+sin(time*.85)*.06+2.18*fold,tip[1]+.24+cos(time*.6)*.04-.62*fold,tip[2]+.1-.66*fold);
        d.subVectors(W,S);
        const l=min(d.length(),4.05),k=(l*l+2.2*2.2-1.95*1.95)/(2*l);
        d.normalize();E.copy(S).addScaledVector(d,k);
        const h=sqrt(max(0,2.2*2.2-k*k));
        const bx=-d.x*d.y,by=1-d.y*d.y,bz=-d.z*d.y,n=Math.hypot(bx,by,bz)||1;
        E.x+=bx/n*h;E.y+=by/n*h;E.z+=bz/n*h;
        a.position.copy(S);a.quaternion.setFromUnitVectors(up,d.subVectors(E,S).normalize());
        c.position.copy(E);c.quaternion.setFromUnitVectors(up,d.subVectors(W,E).normalize());
        tMesh.position.copy(W);
    }};
}

function concourseCrowdList(){
    return [
        // Workers & traders moving along the market arcade & refinery promenade
        visit(-9.24,8.9,-9.41,2.1,1.08,-1.2,-2.8),
        visit(-5.4,8.6,-8,8.6,1.04,8,2.1),
        visit(9.98,9.3,9.77,3.2,1.04,-.8,1.42),
        visit(11.9,8.4,7.56,8.4,1.12,6.5,-1.56),
        // The shifts use separate lanes behind the landing apron.
        visit(-8.2,-11.4,8.5,-11.5,1.16,1.5,1.5),
        visit(9.2,-12.6,-8.3,-12.55,1.06,12,-1.5),
        // Follow the angle of the gallery between the windows and the rail.
        visit(-16.65,0,-12.28,-2.63,.78,3.2,.54,4.06),
        {x:-10.98,y:4.06,z:-3.41,yaw:.55},
        {x:12.46+TERRACE_SHIFT,y:5.2,z:-5.45,yaw:-1.1},
        {x:13.59+TERRACE_SHIFT,y:5.2,z:-4.80,yaw:-.8},
        {x:-12.64,y:0,z:.12,yaw:1.4},{x:-11.61,y:0,z:.3,yaw:-1.7},
        {x:11.6+TERRACE_SHIFT,y:.56,z:-3.6,yaw:-2.1},{x:12.2+TERRACE_SHIFT,y:.56,z:-2.8,yaw:.85},
    ];
}

export function* buildVesperConcourseSteps({scene,camera,people=[],ship=null,look}){
    const b=new Build(301,look.lowPower?.74:1),marks=new Build(302),glow=new Glows(),r=random(311);
    const lamps=[];

    // Desert sky dome & front-quarter afternoon sunlight illuminating mesas & domes cleanly!
    addVesperSky(scene,look,{sunDir:[.52,.38,.28],horizonLift:-.02,hazeStrength:1.05});
    yield;

    landingPad(b,marks);
    weldStand(b,WELD_SEAM,V.hazard);
    yield;

    refineryAndMarket(b,lamps);
    yield;

    cantinaAndSettlement(b,lamps);
    servicesBay(b);
    yield;

    // Distant sandstone mesas, canyon ridges, berm & outlying pressure-dome settlements!
    b.ghost(()=>{
        addDesertHorizon(b,{centerZ:-110,openPit:false,seed:77});
        // Grounded perimeter canyon berm, storage tanks, boulders & floodlight masts behind the pad!
        for(let i=-5;i<=5;i++){
            const bx=i*3.4,bz=-13.8-abs(i)*.25;
            b.box(bx,.55,bz,3.1,1.1,.85,V.iron,.08);
            b.box(bx,1.16,bz,.34,.26,.34,i%2?V.lampWarm:V.hazard,.02);
        }
        // Horizontal desert fuel storage drums & rock outcrops breaking up the canyon mid-ground
        for(const [tx,tz] of [[-4.8,-17.5],[5.4,-18.2]]){
            b.at(tx,1.3,tz,()=>b.lathe(0,-2.6,0,[[0,0],[1.05,.1],[1.15,.4],[1.15,4.8],[1.05,5.1],[0,5.2]],14,V.creamDark),0,0,PI/2);
            b.box(tx,.55,tz,4.2,1.1,1.2,V.ironDark,.05);
        }
        for(const [rx,rz,sx,sy] of [[-7.2,-24,3.4,2.0],[.8,-28,4.6,2.2],[8.4,-25,3.8,2.1],[-2.5,-38,5.8,3.2],[6.5,-42,5.2,2.8]]){
            desertMesa(b,rx,-.4,rz,sx,sy,sx*.8,Math.abs(rx*10)|0,false);
        }
        // Mid-distant pressure domes & mining beacons across the desert basin
        pressureDome(b,-22,-1.6,-76,8.0,10.5,{seed:11});
        pressureDome(b,32,-1.6,-88,9.8,13.0,{seed:12});
        pressureDome(b,-4,-1.6,-116,6.8,8.5,{seed:13});
        // Flanking mid-ground red-rock canyon walls framing wide aspects
        desertMesa(b,-44,-1.5,-54,18,16,14,14,false);
        desertMesa(b,46,-1.5,-58,20,17,15,15,false);
    });
    // Reserve ship occlusion block for baked sunlight bounce
    b.solid(PAD[0],1.6,PAD[1],2.6,.8,3.6);
    yield;

    const set=b.mesh(look.surface,scene);
    set.name='architecture';
    set.frustumCulled=false;
    marks.mesh(look.surface,scene).frustumCulled=false;

    // Sun-baked dusty terracotta-weathered steel deck floor.
    const deck=new Build(303);
    deck.quad([-14,0,16],[14,0,16],[14,0,-14],[-14,0,-14],paint(0x5c4c42,K.deck,.52,0,0,.78));
    const floor=deck.mesh(look.surface,scene);
    floor.frustumCulled=false;
    const mirror=new Mirror(look,floor,{scale:look.lowPower?.32:.46,wet:.44});

    // Baked sunlit light volume: crisp golden afternoon sun + deep desert blue sky fill + warm awning lanterns.
    const lights=[
        // Strong angled afternoon desert sunlight sweeping across the pad and buildings
        {p:[20,17,16],i:240,r:48,soft:2.5,dir:[-.56,-.64,-.52],inner:.65,outer:.1,spill:.15},
        {p:[12,18,-2],i:185,r:44,soft:2.5,dir:[-.48,-.78,-.39],inner:.6,outer:.05,spill:.15},
        {p:[-12,16,8],i:130,r:38,soft:2.2,dir:[.35,-.85,-.38],inner:.55,outer:.05,spill:.15},
        // Cool sky dome zenith & canyon fill
        {cool:1,p:[0,18,2],i:140,r:46,soft:3.2},
        {cool:1,p:[-14,14,-10],i:80,r:34,soft:2.5},
        {cool:1,p:[14,14,-10],i:80,r:34,soft:2.5},
        {cool:1,p:[PAD[0],1.1,PAD[1]],i:3.2,r:6.5,soft:.8},
        // Warm local glow pools under the market & cantina shade awnings
        {p:[-12.2,3.1,-1.8],i:14,r:10,soft:.9},
        {p:[-13.8,3.1,-4.4],i:12,r:10,soft:.9},
        {p:[11.6+TERRACE_SHIFT,3.4,-4.4],i:16,r:11,soft:.9},
        {p:[13.2+TERRACE_SHIFT,3.4,-6.8],i:14,r:10,soft:.9},
        {p:[11.6,3.6,4.8],i:14,r:10,soft:.9},
        // Pad perimeter bollards
        ...Array.from({length:8},(_,i)=>({p:[PAD[0]+sin(i*TAU/8)*8.6,.55,PAD[1]+cos(i*TAU/8)*8.6],i:1.1,r:4.5,soft:.45})),
    ];
    yield* look.lightSteps({min:[-24,0,-22],max:[24,18,18],cell:look.lowPower?.98:.82},b.finishRoom(),lights,{bounce:.52,ambient:[.075,.095]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.72,.44);
    u.uCool.value.setRGB(.44,.60,.82);
    u.uFog.value.setRGB(.58,.39,.24);
    u.uOpen.value=1;
    u.uHaze.value=.0017;
    u.uFar.value=2.8;
    u.uGain.value=.68;
    look.accent(0,[-10.6,3.4,-2.0],6,.45,.26,.08);
    look.accent(1,[12.0+TERRACE_SHIFT,3.6,-4.6],6,.52,.28,.08);
    look.accent(2,[PAD[0],.6,PAD[1]],5.5,.06,.24,.44);

    // Glows: pad bollards, distant pressure-dome spires, lantern halos, sunlit desert dust & refinery steam.
    for(let i=0;i<24;i++){
        const k=Math.floor(i/3),f=[0,.33,.67][i%3],a=(k+.5)*TAU/8,c=(k+1.5)*TAU/8;
        glow.add(PAD[0]+(sin(a)+(sin(c)-sin(a))*f)*8.85,.32,PAD[1]+(cos(a)+(cos(c)-cos(a))*f)*8.85,.65,0xff9c3e,.46);
    }
    glow.add(PAD[0],.65,PAD[1],3.4,0x3ca4f2,.2,A.still,.48);
    glow.add(-11.4,20.8,-12.2,1.4,0xff4422,.6,A.beacon);
    glow.add(-15.8,20.1,-7.8,1.2,0xff4422,.5,A.beacon);
    glow.add(-22,19,-68,2.8,0x4ec8ff,.55);
    glow.add(32,24,-84,3.4,0x4ec8ff,.6);
    glow.add(-4,15,-106,2.2,0x4ec8ff,.45);
    glow.add(-10.4,3.1,-1.8,2.6,0xffa042,.28).add(11.6+TERRACE_SHIFT,3.5,-4.4,2.8,0xffa042,.3);
    // Sunlit drifting desert dust motes, canyon dust veils & warm refinery steam vents
    for(let i=0;i<55;i++)glow.drift(r(-15,15),r(.4,4.5),r(-14,12),r(.022,.042),i%3?0xffd7a4:0xe8a868,.38,r(.06,.16),r(2.2,5.0),.75);
    for(let i=0;i<10;i++)glow.drift(r(-22,26),r(1.2,5.2),r(-52,-22),r(2.4,4.4),0xd89660,.085,r(.18,.38),3.2,2.4);
    for(const [x,y,z] of [[-14.2,12.5,-7.6],[-18.8,8.5,-3.2],[19.5,9.5,-9.5]]){
        for(let i=0;i<6;i++)glow.drift(x+r(-.25,.25),y,z+r(-.25,.25),r(.75,1.25),0xd9c2a8,.16,r(.6,.95),4.5,.45);
    }
    glow.mesh(look,scene);
    yield;

    // Animated colony machinery: hydraulic pad welder, mining rover, survey drones.
    const arm=padCrane(look);scene.add(arm.root);
    const spark=new Glows();
    for(let i=0;i<12;i++)spark.drift(0,0,0,r(.03,.055),0xffd078,1,-r(1.5,2.5),r(.8,1.4),.26);
    spark.add(0,0,0,.55,0xbde6ff,1.2);
    const weld=spark.mesh(look,scene);
    spark.items.forEach((_,i)=>weld.geometry.attributes.iA.setXYZ(i,arm.tip[0],arm.tip[1],arm.tip[2]));

    const rover=miningRover(look,scene);rover.name='vesper-rover';
    const droneB=new Build(248);
    droneB.ghost(()=>{
        droneB.lathe(0,-.16,0,[[0,0],[.2,.05],[.28,.18],[.2,.32],[0,.36]],10,V.cream);
        droneB.box(0,0,.22,.16,.08,.08,V.beaconCyan,.02);
        for(const k of [-1,1]){
            droneB.box(k*.4,.02,0,.28,.05,.12,V.iron,.02);
            droneB.lathe(k*.56,-.04,0,[[.15,0],[.19,.05],[.15,.1]],10,V.hazard);
        }
        droneB.ball(0,.24,0,.045,.045,.045,V.beaconRed,6);
    });
    const drones=[[-6.2,7.8,-4.2,-2.2,-10.2,1.5,8],[4.5,9.4,-3.8,9.8,-7.2,8,9]].map(
        ([x,y,z,endX,endZ,start,duration])=>({mesh:droneB.mesh(look.surface,scene),x,y,z,endX,endZ,start,duration}));

    // Live colony crowd & foreground hero figures!
    const pedestrians=concourseCrowdList();
    const crowd=new Crowd(look,scene,pedestrians);
    yield;

    const cast=[],put=(id,x,z,yaw,o={})=>{
        const f=new Figure(look,id,o);
        f.root.position.set(x,o.y??0,z);f.root.rotation.y=yaw;
        scene.add(f.root);cast.push(f);return f;
    };
    let aloft=0,inbound=false,wands;
    // Pad ground marshal (guides the ship only while aloft > 0.01).
    const marshal=put('docker',-5.2,6.4,2.38,{
        legs:PLANT,spine:{slouch:-.05,twist:.12,tilt:.03},hands:[1.24,1.24],
        dress:{coat:paint(0x6b5642,K.cloth,.16),vest:paint(0xdc761c,K.cloth,.2),pant:paint(0x4a433d,K.cloth,.16)},
        attention(g){g.yaw-=.22;g.pitch-=.14+.28*aloft;},
        move(g,t){
            const guide=smooth(.01,.24,aloft),wave=guide*(.5+.5*sin(t*3.3));
            const y=.89+.46*guide+.16*wave,x=.28+.095*guide,z=.115+.16*guide;
            for(let i=0;i<2;i++){
                const k=i===0?-1:1,w=wands[i];
                w.rotation.set(2.28-2.06*guide,0,-k*(.24+.32*wave));
                w.position.set(k*(x-.033),y+.016,z+.069);
                (i?g.left:g.right).reach(k*x,y,z,[-k*.25,-.35+guide*.61,1],[-k,.15,.1]);
            }
        }
    });
    wands=[0,1].map(()=>marshal.hold(q=>{
        q.cyl(0,-.1,0,.017,.16,V.ironDark,8);
        q.lathe(0,.06,0,[[.02,0],[.024,.02],[.022,.34],[0,.36]],8,paint(0xff7a2a,K.glow,.5,4));
    },look.surface));
    yield;

    // Ore broker & freighter pilot comparing a manifest outside the Market Arcade.
    let slate;
    const broker=put('crew',-8.2,3.4,1.08,{
        phase:3,spine:{tilt:-.06,twist:.07,slouch:.08},hands:[.38,.84],
        dress:{coat:paint(0x8c5938,K.cloth,.18),sleeve:0x7e4f32,pant:paint(0x43464f,K.cloth,.16)},
        attention(g,t){const pt=smooth(.12,.82,sin(t*.62+.4));g.point=pt;g.yaw-=.16+.1*pt;g.pitch+=.04+.3*pt;},
        move(g){
            const a=g.point,y=1.145+.052*a;
            slate.position.set(.008,y,.362);slate.rotation.set(-1.24+.25*a,.02,.05);
            g.left.reach(.15,y-.066,.32,[-.48,.13,.83],[-.55,.91,.07]);
            g.right.reach(-.24+.09*a,1.035+.23*a,.188+.1*a,[.44,-.68*a,.78],[.52,.82-1.58*a,-.14]);
        }
    });
    slate=broker.hold(q=>{
        q.box(0,0,0,.25,.175,.017,V.ironDark,.008);q.box(0,0,.01,.222,.145,.004,P.hullDark);
        for(let i=0;i<4;i++)q.box(-.017,i*.027-.042,.014,.134-i*.014,.008,.003,i===3?V.lampWarm:V.beaconCyan);
    },look.surface);
    put('stock-traffic',-7.35,4.15,-1.85,{
        phase:8,spine:{slouch:.15,twist:-.16,tilt:-.08},lean:[.03,-.07,.015],hands:[.54,.62],
        attention(g,t){
            const read=smooth(-.3,.56,sin(t*.62));
            g.yaw-=.32+.08*read;g.pitch+=.03+.34*read;g.brow+=.72*read;g.smile=.66*(1-read);
        },
        move(g){
            g.right.reach(-.215,.872,.08,[.19,-1,.12],[1,.12,.1]);
            g.left.reach(.132,1.04,.172,[-.86,-.38,.21],[-.1,.16,-1]);
        }
    });
    // Yard mechanic checking the services bowser.
    put('docker',8.8,6.0,-2.05,{
        phase:5,spine:{slouch:.11,twist:.08,tilt:-.04},hands:[.42,.48],
        dress:{bare:true,roll:.58,glove:undefined,coat:paint(0x9a886b,K.cloth,.16),sleeve:0x8c7b60,vest:paint(0x6e4a2e,K.cloth,.18),pant:paint(0x4a433d,K.cloth,.16)},
        attention(g,t){g.yaw+=.22*sin(t*.48);g.pitch+=.12;},
        move(g,t){
            const s=sin(t*1.1)*.03;
            g.right.reach(-.20,.96+s,.18,[.4,-.6,.5],[.7,-.2,-.4]);
            g.left.reach(.21,.92-s,.14,[-.3,-.8,.4],[-.8,0,.2]);
        }
    });
    yield;

    // Ground contact shadows for crowd, rover, ship pad, crates & foreground people.
    const shadeList=[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.66]),
        [0,0,0,.85,1.05,.7],
        [PAD[0],0,PAD[1],3.6,5.2,.58,PARK],
        [6.9,0,2.2,1.2,1.2,.62],
        ...cast.map(f=>[f.root.position.x,0,f.root.position.z,.44,.44,.72]),
        [-12.4,0,6.6,2.1,1.6,.58,.38],
        [10.2,0,6.2,1.6,2.4,.62,-.3],
    ];
    const shade=contacts(scene,shadeList);
    const roverShadowIdx=crowd.shades.length;
    const shipShadowIdx=roverShadowIdx+1;

    // Player ship berth & real Three.js desert sunlight for PBR hulls (player ship + traffic).
    const berth=new THREE.Group();berth.position.set(PAD[0],0,PAD[1]);scene.add(berth);
    let rest=.48,tall=3.0,long=9.0;
    const tail=new THREE.Vector3(),flare=new Glows();
    for(let i=0;i<2;i++)flare.add(0,0,0,1.6,0x64beff,1.2,A.flame);
    const burn=flare.mesh(look,scene);burn.visible=false;

    const disposeLights=addVesperHullLights(scene,{sunPos:[26,32,-12],sunPower:3.7,fillPower:1.75,target:berth});
    if(ship){
        const fit=fitDockHull(ship);
        berth.add(fit.mount);tall=fit.tall;long=fit.long;
        berth.rotation.y=PARK;
    }

    // Required concourse anchors: ship, bar, market, services (all cleanly inside [0.12..0.88] at 1280x540 & ultrawide!).
    const anchors={};
    const mark=(id,p)=>{const o=new THREE.Object3D();o.position.set(...p);scene.add(o);anchors[id]=o;return o;};
    mark('ship',[PAD[0],rest+tall+.75,PAD[1]]);
    mark('market',[-12.4,4.5,-2.6]);
    mark('bar',[11.0+TERRACE_SHIFT,4.5,-5.0]);
    mark('services',[9.6,3.5,3.4]);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new THREE.Vector3(-.6,5.15,22.8),aim=new THREE.Vector3(.2,3.55,-6.2);
    return {
        anchors,mirror,
        resize(aspect){
            const h=THREE.MathUtils.degToRad(62);
            camera.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(h/2)/max(.4,aspect))),30,56);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            // Stay safely inside prepareRoomViews concourse travel radius (1.06).
            camera.position.set(eye.x+sin(t*.1)*.18+pan*.68,eye.y+sin(t*.075+1)*.06,eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            if(!aloft){
                berth.position.set(PAD[0],rest+sin(t*.8)*.03,PAD[1]);
                berth.rotation.set(0,PARK,sin(t*.55)*.0035);
            }
            crowd.update(t);
            for(const f of cast)f.update(t,f.id===hovered);
            arm.update(t,aloft);
            // Mining rover drives smoothly along the foreground service track.
            const rx=((t*1.9+12)%38)-19;
            rover.position.set(rx,.02,11.2);rover.rotation.y=PI/2;
            for(const {mesh,x,y,z,endX,endZ,start,duration} of drones){
                const travel=progress(t,start,duration),inspect=progress(t,start+duration,2.6);
                mesh.position.set(x+(endX-x)*travel,y+.08*sin(t*1.4+x),z+(endZ-z)*travel);
                mesh.rotation.set(.18*inspect,Math.atan2(endX-x,endZ-z)+.4*inspect,0,'YXZ');
            }
            weld.visible=!aloft&&sin(t*.65)>-.3&&sin(t*31)+sin(t*47)>-1.05;
            for(let i=0;i<crowd.shades.length;i++){
                const q=crowd.shades[i];
                shade.at.setXYZ(i,q.x,q.y,q.z);
            }
            shade.at.setXYZ(roverShadowIdx,rover.position.x,0,rover.position.z);
            shade.at.needsUpdate=true;
        },
        // Open-air planetary VTOL takeoff/landing over the desert canyon mesas!
        flight(f,landing){
            if(landing!==undefined)inbound=landing;else if(f>=.999)inbound=true;else if(f<=0)inbound=false;
            aloft=f;
            shade.size.setZ(shipShadowIdx,.58*max(0,1-f*2.8));shade.size.needsUpdate=true;
            setDockPower(burn,1.2*progress(f,.04,.12));
            if(!f)return;
            const s=(a,b)=>{const k=max(0,min(1,(f-a)/(b-a)));return k*k*(3-2*k);};
            // Clear the folded welder and service canopy before banking.
            const lift=s(0,.255),turn=s(.13,.41),climb=max(0,(f-.41)/.59)**2.0;
            berth.position.set(
                PAD[0]+climb*22,
                rest+lift*5.2+climb*24,
                PAD[1]-climb*76
            );
            const heading=Math.atan2(-22,76)+(inbound?PI:0);
            const pitch=Math.atan2(24,Math.hypot(22,76))*(inbound?-1:1);
            berth.rotation.set(pitch*turn,PARK+turn*(heading-PARK),(inbound?-.22:.22)*sin(PI*turn),'YXZ');
            if(burn.visible){
                berth.updateMatrixWorld();
                const e=burn.geometry.attributes.iA;
                for(const [i,h] of [.68,.26].entries()){
                    tail.set(0,tall*h,long*.5+.3).applyMatrix4(berth.matrixWorld);
                    e.setXYZ(i,tail.x,tail.y,tail.z);
                }
                e.needsUpdate=true;
            }
        },
        // Real background traffic cruising across the sunlit desert mesa sky.
        traffic(t,hauler,escort){
            const a=(t*1.6+173)%370-185,b=(t*2.8+138)%312-156;
            flyAlong(hauler,-a,17.2,-128,-1,0,0,.32);
            flyAlong(escort,b,11.2,-103,1,0,0,-.44);
        },
        dispose(){disposeLights();}
    };
}
