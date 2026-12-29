import {flyAlong} from './dockHulls.js';
import {visit,onward} from './helixMotion.js';
// Vesper Colony Marketplace ("VESPER EXCHANGE"): inside a soaring ribbed
// geodesic pressure dome cantilevered directly over Vesper's terraced open-pit
// mine, with terracotta ore stalls, deep-core rig workshop, and ship turntable.
import * as T from 'three';
import {Build,Glows,Mirror,K,A,paint,tint,random,contacts,smooth} from './opusHelixKit.js';
import {P,lettering,span,pipe,crate,guardRail,serviceBridge} from './opusHelixProps.js';
import {Figure} from './opusHelixPeople.js';
import {Crowd,unload} from './dockCrowd.js';
import {
    V,addVesperSky,addVesperHullLights,shadeAwning,pressureDome,
    oreCrate,cageLantern,addDesertHorizon
} from './vesperRooms.js';

const {sin,cos,PI,abs,min,max}=Math,TAU=PI*2;

function panel(b,x,y,z,w,h,colour=0x4edcff){
    b.box(x,y,z,w+.14,h+.14,.12,V.ironDark,.04);
    b.at(x,y,z+.065,()=>b.quad([-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],paint(colour,K.screen,.42,2.4)));
}

function rail(b,x,y,z,length){
    b.ghost(()=>{
        for(const h of [.46,.98])b.rod([x,y+h,z],[x+length,y+h,z],.034,h>.5?V.hazard:V.steel,6);
        const n=Math.ceil(length/1.4);
        for(let i=0;i<=n;i++)b.box(x+i*length/n,y+.5,z,.06,1,.07,V.ironLight,.01);
    });
}

// The Great Curved Pressure Dome arching over the Exchange and framing the
// colossal open-pit mine & distant pressure-dome spires (matching market-vesper-hd-v1.png!).
function pressureDomeHall(b){
    // Sweeping parabolic steel dome ribs curving from the left gallery over to the right deck!
    const ribCount=7;
    for(let i=0;i<ribCount;i++){
        const z=-10.8+i*3.45;
        const pts=[];
        for(let j=0;j<=18;j++){
            const u=j/18,a=-PI*.44+u*PI*.94;
            const rx=sin(a)*14.8,ry=cos(a)*11.6+.45;
            pts.push([rx,ry,z]);
        }
        // Main heavy I-beam arch rib + inner pressure gasket strip
        b.tube(pts,.24,8,V.iron);
        b.tube(pts.map(([x,y,q])=>[x*.975,y-.22,q]),.075,6,V.ironLight);
        // Overhead skylight luminaire mounted high on the rib
        if(i>=1&&i<=5){
            b.box(-1.6,11.4,z,3.4,.12,.34,V.beaconCyan,.01);
            b.box(3.8,10.8,z,2.4,.12,.3,V.lampWarm,.01);
        }
    }
    // Sweeping curved back-wall geodesic window ribs bowing outward over the pit!
    const backRibXs=[-11.5,-7.2,-3.0,1.2,5.4,9.6,13.6];
    for(const rx of backRibXs){
        const pts=[];
        for(let j=0;j<=12;j++){
            const v=j/12;
            const y=v*11.2,bow=-10.8-sin(v*PI*.82)*2.6;
            pts.push([rx*(1-v*.08),y,bow]);
        }
        b.tube(pts,.22,7,V.ironDark);
        b.tube(pts.map(([x,y,z])=>[x,y,z+.18]),.065,5,V.steel);
    }
    // Horizontal pressure-dome purlins tying the back glass ribs together
    for(const [y,z] of [[.55,-10.8],[3.6,-12.6],[7.0,-13.3],[10.0,-12.1]]){
        b.rod([-13.8,y,z],[14.2,y,z],.11,V.iron,8);
        if(y>.6&&y<8)b.rod([-13.8,y-.16,z+.08],[14.2,y-.16,z+.08],.035,V.steel,6);
    }
    // Low panoramic safety curb & observation railing along the pit overlook (z = -10.4)
    b.box(0,.32,-10.45,28,.64,.72,V.iron,.06);
    b.box(0,.66,-10.12,28,.08,.12,V.hazard,0);
    rail(b,-13.4,.64,-10.15,26.8);
    // Seal the corner between the observation deck and the side glazing.
    b.box(14.32,.42,-.45,.65,.84,20.72,V.ironDark,.06);
    b.box(14.32,.86,-.45,.69,.08,20.72,V.hazard);
    b.at(14.17,.9,9.82,()=>rail(b,0,0,0,20.22),PI/2);
    b.box(13.91,.37,-10.45,1.08,.74,.72,V.iron);

    // Left industrial bulkhead & riveted gallery wall anchoring the bazaar awnings!
    b.at(-12.6,0,-1.2,()=>{
        b.box(0,4.8,-1.2,2.2,9.6,18.5,V.ironDark,.1);
        for(let i=-2;i<=2;i++){
            const z=i*3.4;
            b.box(1.15,4.8,z,.52,9.6,.56,V.ironLight,.05);
            b.box(1.22,2.4,z+1.7,.18,2.6,2.8,V.iron,.04);
            b.box(1.32,2.8,z+1.7,.08,.9,1.8,i%2?V.winWarm:V.winCool,.02);
            b.box(1.22,5.8,z+1.7,.22,2.2,2.6,V.creamDark,.05);
            b.box(1.36,5.8,z+1.7,.06,.75,1.6,V.winWarm,.02);
        }
        // Overhead copper & iron service pipes running along the left wall
        for(let i=0;i<3;i++)pipe(b,[[1.48,4.1+i*.26,-9.5],[1.48,4.1+i*.26,8.5]],.11,i===0?V.copper:V.ironLight,2.2);
        // "VESPER" illuminated header board cleanly visible on the left industrial gallery wall
        b.box(1.5,5.9,-4.5,.38,1.25,6.4,V.ironDark,.08);
        b.at(1.72,5.9,-4.5,()=>{
            const wv=span('VESPER',.58,.30);
            lettering(b,'VESPER',-wv/2,-.28,.04,.58,V.lampWarm,.038,.30);
        },PI/2);
    });

    // Overhead travelling gantry beam running across the dome for ore buckets
    for(const y of [8.25,9.05]){
        b.box(-1.5,y,-8.6,19.5,.22,.72,V.hazard,.04);
        b.box(-1.5,y-.11,-8.2,19.5,.09,.12,V.ironDark);
    }
    for(let i=0;i<18;i++)b.rod([-10.5+i,i%2?9.05:8.25,-8.45],[-9.5+i,i%2?8.25:9.05,-8.45],.07,V.bronze,5);
}

// Overhead ore-bucket hoist gliding across the dome truss (reusing unload!).
function oreHoist(scene,look){
    const trolley=new Build(511);
    trolley.box(0,0,0,2.1,.76,1.65,V.hazard,.09);
    for(const x of [-.8,.8]){
        trolley.box(x,.1,.88,.24,1.2,.22,V.ironDark,.03);
        trolley.box(x,-.42,.92,.14,.11,.24,V.beaconRed);
    }
    const bucket=new Build(512);
    oreCrate(bucket,2.15,1.18,1.32,'copper',14);
    return unload(scene,look,trolley.mesh(look.surface,scene),bucket,
        {from:3.8,to:-6.4,y:8.65,z:-8.6,drop:1.6,height:3.6,width:2.15,depth:1.32,boxHeight:1.18,duration:6.5});
}

// Left Zone (commodities): Sunlit terracotta-canopy ore bazaar brimming with
// faceted blue cobalt, copper & gold mineral crates + digital assay board.
function oreBazaar(b){
    b.at(-5.8,0,-1.65,()=>{
        // Heavy riveted iron & timber bazaar counter
        b.box(0,.52,0,5.5,1.04,1.22,V.iron,.1);
        b.box(0,1.04,0,5.7,.12,1.38,V.timber,.03);
        for(let i=-2;i<=2;i++){
            b.box(i*1.05,.52,.61,.92,.76,.1,i%2?V.ironDark:V.rustPlate,.04);
            b.box(i*1.05,.91,.66,.68,.045,.03,V.lampWarm);
        }
        // Back-stall assay shelf, sample jars & glowing commodities board!
        for(const x of [-2.55,2.55])b.box(x,1.65,-1.65,.18,3.3,.22,V.ironLight,.03);
        b.box(0,3.22,-1.65,5.5,.3,.48,V.iron,.04);
        b.box(0,3.04,-1.50,4.6,.05,.22,V.lampWarm);
        // Assay status display
        b.at(-.95,2.35,-1.56,()=>panel(b,0,0,0,1.85,.92,0x46dcff));
        b.at(1.15,2.35,-1.56,()=>panel(b,0,0,0,1.65,.92,0xffa842));
        // "ORE" header plaque with dark iron backing clearly contrasting against the sunlit awning
        b.box(0,3.46,-1.18,2.4,.52,.14,V.ironDark,.04);
        const wo=span('ORE',.30,.28);
        lettering(b,'ORE',-wo/2,3.30,-1.08,.30,V.lampWarm,.024,.28);

        // Counter-top mineral samples, digital ore scale & glowing slate
        b.at(-1.55,1.12,.05,()=>oreCrate(b,.82,.42,.68,'copper',21),.08);
        b.at(-.45,1.12,.08,()=>oreCrate(b,.78,.40,.66,'gold',22),-.12);
        b.at(1.55,1.12,.02,()=>oreCrate(b,.84,.44,.68,'blue',23),.14);
        b.at(.58,1.28,.26,()=>panel(b,0,0,0,.52,.30,0x48e0ff),0,-.54);

        // Warm hanging brass cage lanterns under the sweeping terracotta canvas awning!
        for(const x of [-2.0,-.65,.65,2.0])cageLantern(b,x,2.68,.48,3.16,1.1);
        shadeAwning(b,[-3.0,3.45,-1.6],[3.0,3.45,-1.6],[3.3,2.78,1.45],[-3.3,2.82,1.5],.44,V.sail,true,0);
    },.44);
}

// Center Zone (equipment): Deep-Core Outfitting & Rotary Mining Drill Test Rig!
function drillWorkshop(b){
    b.at(0,0,-5.0,()=>{
        b.box(0,.56,0,4.7,1.12,1.46,V.ironDark,.09);
        b.box(0,1.12,0,4.88,.12,1.64,V.ironLight,.04);
        for(const d of [-1,1]){
            b.box(d*1.92,1.76,-1.06,.48,3.52,.52,V.hazard,.075);
            b.box(d*1.92,2.28,-.78,.16,1.72,.06,V.beaconCyan);
            b.rod([d*1.92,3.28,-1.06],[d*1.25,3.88,-1.06],.23,V.hazard,8);
            b.box(d*1.36,.59,.74,1.68,.76,.1,V.iron,.04);
            panel(b,d*1.36,.61,.82,1.32,.48,0x3de6c4);
            // Pressure-suit / drill-cell canisters lined up on the bench
            for(let i=0;i<3;i++){
                const x=d*(1.14+i*.30);
                b.cyl(x,1.18,.22,.12,.38,V.iron);
                b.cyl(x,1.52,.22,.105,.08,V.copper);
                b.cyl(x,1.60,.22,.075,.14,V.steel);
            }
        }
        b.box(0,3.84,-1.06,2.8,.40,.54,V.ironLight,.06);
        b.box(0,3.60,-.96,2.1,.09,.32,V.lampWarm);
        // "RIGS" fascia lettering
        const wr=span('RIGS',.28,.24);
        lettering(b,'RIGS',-wr/2,3.70,-.76,.28,V.beaconCyan,.02,.24);

        // Stationary planetary core-drill housing & copper stator coils
        b.box(0,1.30,0,1.56,.26,.76,V.iron,.04);
        b.at(0,2.28,-.26,()=>{
            b.lathe(0,0,0,[[.58,0],[.94,0],[1.0,.18],[1.0,.62],[.90,.74],[.72,.74],[.64,.56],[.58,0]],28,V.iron);
            for(const [rad,y,p] of [[.97,.48,V.copper],[.80,.74,V.beaconCyan],[.70,.70,V.brass]]){
                b.lathe(0,y,0,[[rad,0],[rad+.055,0],[rad+.055,.034],[rad,.034],[rad,0]],28,p);
            }
            for(let i=0;i<12;i++)b.at(0,0,0,()=>b.box(.94,.48,0,.2,.55,.22,i%3?V.ironLight:V.hazard,.04),TAU*i/12);
        },0,PI/2);
    });
}

// Spinning rotary mining core-drill head inside the equipment rig!
function coreDrillRotor(scene,look){
    const b=new Build(522);
    // Three toothed roller cones break the core as the head turns.
    for(let i=0;i<3;i++)b.at(0,0,0,()=>{
        b.box(.36,0,0,.47,.29,.26,V.iron,.045);
        b.at(.34,0,.27,()=>{
            b.lathe(0,0,0,[[.23,-.17],[.24,0],[.09,.34],[0,.36]],10,V.copper);
            for(let j=0;j<3;j++)for(let n=0;n<8;n++)b.at(0,0,0,()=>{
                b.box(.23-j*.05,.01+.11*j,0,.14,.069,.085,V.steel);
            },n*TAU/8+.2*j);
        },-.47,PI/2);
    },0,0,i*TAU/3);
    b.at(0,0,0,()=>{
        b.lathe(0,-.12,0,[[0,0],[.25,0],[.18,.24],[.084,.43],[0,.46]],14,V.copper);
        b.lathe(0,.19,0,[[.204,0],[.19,.04]],14,V.ironLight);
    },0,PI/2);
    const rotor=b.mesh(look.surface,scene);
    rotor.scale.set(.946,.946,1);
    rotor.position.set(0,2.28,.16-5.0);
    return rotor;
}

// A short-stroke hydraulic lift keeps the Balor above the inspection deck.
const liftHeight=.78;
function shipFoundryShowroom(b){
    b.at(8.03,0,-1.93,()=>{
        b.lathe(0,0,0,[[0,0],[2.48,0],[2.48,.18],[2.25,.36],[2.20,.56],[1.96,.60],[1.72,.70],[0,.70]],32,V.iron);
        b.lathe(0,.44,0,[[2.26,0],[2.26,.08]],32,V.lampWarm);
        for(let i=0;i<16;i++)b.at(0,0,0,()=>{
            b.box(0,.30,2.34,.34,.34,.32,V.ironLight,.04);
            b.box(0,.47,2.37,.19,.04,.16,V.hazard);
            b.box(0,.71,1.54,.12,.02,.42,V.beaconCyan);
        },TAU*i/16);
        b.cyl(0,.71,0,.70,.18,V.ironDark,24);
        b.cyl(0,.895,0,.66,.04,V.beaconCyan,24);
        for(const k of [-1,1]){
            b.cyl(k*1.1,.68,0,.56,.87,V.rustTrim,12);
            b.cyl(k*1.1,1.55,0,.41,.62,V.steel,12);
            b.box(k*1.1,2.24,0,.93,.28,4.1,V.iron,.08);
            for(const j of [-1,1])b.box(k*1.1,2.25,j*2.08,.79,.095,.07,V.lampWarm);
        }
        b.box(0,2.42,0,4.44,.15,1.66,V.ironLight);
        for(const k of [-1,1]){
            b.cyl(0,2.48,k*.72,.46,.54,V.iron,12);
            // Set the rams independently to follow the sloping keel.
            const top=k<0?3.773:3.701;
            b.cyl(0,3.02,k*.72,.34,top-3.18,V.steel,12);
            b.box(0,top-.085,k*.72,1.29,.17,.81,V.ironDark,.03);
            b.box(0,top-.11,k*1.14,1.03,.06,.04,V.hazard);
        }
        for(let i=0;i<24;i++)b.at(0,0,0,()=>b.box(0,.018,3.14,.41,.02,.12,V.hazard),TAU*i/24);
    },2.15-PI,0,0,[1,liftHeight,1]);
    guardRail(b,7.65,1.86,5.43,V.hazard);
    serviceBridge(b,7.59,-.35,8.24,6.52,V.rustTrim,V.lampWarm);
    // Spec terminal kiosk beside the turntable
    b.at(4.12,0,2.52,()=>{
        b.box(0,.52,0,.72,1.04,.50,V.iron,.08);
        b.box(0,.52,.26,.34,.82,.04,V.rustTrim);
        b.at(0,1.14,0,()=>panel(b,0,0,0,.90,.50,0x48e0ff),0,-.8);
    },-.64);
}

function marketCrowdList(){
    return [
        // Miners & brokers walking along the panoramic pit overlook rail
        onward(visit(-4.2,-9.24,3.6,-9.24,1.02,-1.0,PI),visit(3.6,-9.24,-1.8,-9.24,.95,18.0,.3)),
        onward(visit(4.82,-8.29,.4,-8.29,.92,3.5,PI),visit(.4,-8.29,4.7,-8.29,.98,26.0,-.4)),
        visit(-8.6,-4.2,-4.4,-6.8,.96,1.2,2.2),
        // Static lookouts gazing into the open-pit mine & chatting near stalls
        {x:-7.8,y:0,z:-8.9,yaw:3.05},{x:-6.8,y:0,z:-8.9,yaw:2.85},
        {x:8.4,y:0,z:-8.8,yaw:-2.9},{x:2.8,y:0,z:-4.4,yaw:-1.8},
        {x:-2.9,y:0,z:-4.6,yaw:1.4},{x:10.4,y:0,z:-5.5,yaw:-2.4},
    ];
}

function* marketFigures(scene,look){
    const figures=[];
    function place(id,x,z,yaw,phase,spine,dress,role){
        const f=new Figure(look,id,{
            phase,spine,dress,gaze:{meet:role==='buyer'?-.24:.26},
            hands:role==='assayer'?[.32,.18]:role==='buyer'?[.20,.46]:[.20,.20],
            attention(g,t){
                const read=smooth(-.34,.46,sin(t*.60+(role==='buyer'?-.6:.3)));
                g.read=read;
                const compare=smooth(2.4,3.25,t)-smooth(7.2,8.0,t);
                g.compare=compare;
                g.pitch+=role==='assayer'?.10+.36*read:role==='buyer'?.06+.30*read:.46-.54*compare;
                if(role==='pilot'){
                    g.yaw-=.28*compare;g.torso.rotation.x-=.10*compare;g.torso.rotation.y-=.14*compare;
                }else{
                    g.yaw+=role==='assayer'?.22-.28*read:-.16-.16*read;
                }
                g.brow+=.5*(1-read);g.smile=.66*(1-read);
            },
            move(g,t){
                if(role==='assayer'){
                    const ck=g.read*(1-g.look);
                    g.restHand(g.left,.22,1.15,.39,[-.32,-.05,.94],[0,-1,0]);
                    g.restHand(g.right,-.15+.075*ck,1.20+.03*(1-ck),.34+.04*ck,[.52,-.1,.84],[.16,-1,0]);
                }else if(role==='buyer'){
                    const press=smooth(1.7,2.1,t)-smooth(2.35,2.75,t);
                    g.restHand(g.right,-.22,1.29+.04*(1-press),.48-.06*(1-press),[-.14,-.27,.95],[-.31,-.85,.04]);
                    g.left.reach(.21,.87,.06,[-.08,-1,.21],[-1,-.1,.12]);
                }else{
                    const tap=smooth(.68,1.13,t)-smooth(1.43,1.92,t),a=g.compare;
                    g.restHand(g.right,-.168-.047*a,1.235+.055*(1-tap)-.34*a,.49-.075*(1-tap)-.30*a,
                        [.18,-.21-.68*a,.92-.58*a],[.21+.52*a,-.88+.76*a,.27]);
                    g.restHand(g.left,.218,1.174,.294+.012*a,[-.15,-.09,.94],[.21,-.91,.15]);
                }
            }
        });
        f.root.position.set(x,0,z);f.root.rotation.y=yaw;
        scene.add(f.root);figures.push(f);
    }
    // Weathered Vesper ore assayer behind the commodities counter
    place('drifter',-6.28,-2.52,.48,1,{slouch:.17,twist:-.08,tilt:-.04},undefined,'assayer');
    yield;
    // Buyer inspecting the glowing cobalt & copper ore samples
    place('crew',-4.88,-.86,-2.36,2,{slouch:.14,tilt:-.06,twist:.08},
        {coat:paint(0x885836,K.cloth,.18),sleeve:0x7a4e30},'buyer');
    yield;
    // Prospective pilot checking specs & admiring the Balor at the Shipyard!
    place('lane-patron',3.54,2.92,2.16,4,{slouch:.22,twist:.06},undefined,'pilot');
    return figures;
}

export function* buildVesperMarketSteps({scene,camera,look}){
    const b=new Build(501,look.lowPower?.75:1),glow=new Glows(),r=random(509);

    addVesperSky(scene,look,{sunDir:[.48,.40,.32],horizonLift:-.04,hazeStrength:1.05});
    yield;

    pressureDomeHall(b);
    yield;

    // Colossal terraced open-pit strip mine & three glowing Vesper pressure-dome spires beyond the dome!
    b.ghost(()=>{
        addDesertHorizon(b,{centerZ:-100,openPit:true,seed:93});
        // Iconic pressure-dome refinery spires standing on the red desert plain beyond the pit!
        pressureDome(b,-34,2.8,-132,11.5,18,{seed:41});
        pressureDome(b,6,4.2,-154,14.5,28,{seed:42});
        pressureDome(b,46,3.2,-138,12.5,23,{seed:43});
        pressureDome(b,86,2.4,-156,10.5,15,{seed:44});
    });
    yield;

    oreBazaar(b);
    drillWorkshop(b);
    shipFoundryShowroom(b);
    yield;

    // Foreground overflowing mineral ore crates (cobalt blue, burnt copper, gold pyrite!)
    // framing the bottom left & right just like market-vesper-hd-v1.png!
    b.at(-6.8,0,3.4,()=>oreCrate(b,1.45,.92,1.2,'copper',31),.38);
    b.at(-5.0,0,4.2,()=>oreCrate(b,1.55,.96,1.25,'blue',32),.22);
    b.at(-3.3,0,4.8,()=>crate(b,1.05,.76,.92,V.timberDark,V.ironLight),-.15);
    b.at(6.91,0,3.8,()=>oreCrate(b,1.45,.92,1.2,'copper',33),-.34);
    b.at(3.9,0,4.5,()=>oreCrate(b,1.25,.82,1.05,'gold',34),-.18);
    b.at(5.24,0,4.66,()=>oreCrate(b,1.35,.88,1.1,'cobalt',35),-.42);
    // Mid-back cargo crates along the observation promenade
    for(let i=0;i<3;i++)b.at(-9.2+i*2.1,0,-7.8,()=>oreCrate(b,1.25,.84,1.05,i%2?'blue':'copper',40+i),.08);
    for(let i=0;i<2;i++)b.at(6.2+i*2.1,0,-7.6,()=>crate(b,1.35,.9,1.15,V.creamDark,V.hazard),-.1);

    // Painted floor aisle markings & safety LED strips
    b.ghost(()=>{
        for(const d of [-1,1]){
            for(const k of [1.35,1.50])b.box(k*d,.009,.6,.06,.012,12.5,V.hazard,0);
            for(let i=0;i<9;i++)b.at(d*1.82,.012,i*1.1-4.0,()=>b.box(0,0,0,.34,.01,.16,V.padLine,0),d*.6);
            for(let i=0;i<4;i++){
                b.box(d*(2.8+i*1.45),.02,2.25,.60,.03,.18,V.iron);
                b.box(d*(2.8+i*1.45),.04,2.25,.38,.018,.07,V.lampWarm);
            }
        }
    });
    yield;

    const set=b.mesh(look.surface,scene);
    set.name='architecture';
    set.frustumCulled=false;

    // Sunlit dusty terracotta-steel dome floor with subtle warm reflection.
    const deck=new Build(503);
    deck.quad([-18,0,16],[18,0,16],[18,0,-11],[-18,0,-11],paint(0x473a32,K.deck,.62,0,0,.68));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.32:.48,wet:.54});

    // Baked sunlit dome light volume: bright desert sun pouring through the curved glass + warm market lanterns + cyan rig glow!
    const lights=[
        // Sun pouring in from upper right through the geodesic dome
        {p:[9.5,10.5,-5.5],i:160,r:28,soft:2.4,dir:[-.58,-.68,.44],inner:.65,outer:.05,spill:.15},
        {p:[2.5,10.8,-3.0],i:125,r:26,soft:2.4,dir:[-.35,-.82,.44],inner:.6,outer:.05,spill:.15},
        // Cool sky dome fill streaming through the panoramic pit window
        {cool:1,p:[0,8.5,-9.5],i:120,r:26,soft:2.8,dir:[0,-.38,.92],inner:.65,outer:.0},
        {cool:1,p:[8,7.5,-7.5],i:78,r:22,soft:2.2},
        {cool:1,p:[0,7.5,5.5],i:38,r:16,soft:2.0},
        // Warm bazaar awning lanterns & foreground stall light
        {p:[-5.8,2.65,-1.8],i:9.5,r:7.5,soft:.75},
        {p:[-4.8,3.6,1.2],i:14,r:9.5,soft:1.2},
        // Core-drill workshop teal/cyan accent + overhead light
        {cool:1,p:[0,3.0,-4.2],i:8.5,r:7.5,soft:.85},
        {p:[0,4.2,.2],i:13,r:8.5,soft:1.4},
        // Shipyard showroom turntable light
        {cool:1,p:[8.03,3.7,-1.93],i:9.0,r:7.5,soft:1.0},
        {p:[6.4,5.8,2.2],i:30,r:12,soft:1.5},
    ];
    yield* look.lightSteps({min:[-14,0,-12],max:[14,12,10],cell:look.lowPower?.78:.60},b.finishRoom(),lights,{bounce:.48,ambient:[.055,.085]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.70,.42);
    u.uCool.value.setRGB(.42,.60,.82);
    u.uFog.value.setRGB(.56,.37,.23);
    u.uOpen.value=1;
    u.uHaze.value=.0018;
    u.uFar.value=2.7;
    u.uGain.value=.60;
    look.accent(0,[0,2.28,-4.5],3.4,.06,.72,.64);
    look.accent(1,[8.03,2.48,-1.93],4.2,.10,.46,.98);
    look.accent(2,[-5.7,2.4,-1.4],4.5,.88,.48,.14);

    // Glows: distant pressure-dome spires, stall lanterns, turntable pulse, sunlit dust motes!
    glow.add(4,44,-154,6.5,0x4cd4ff,.72).add(46,35,-138,5.2,0x4cd4ff,.62).add(-34,28,-132,4.6,0x4cd4ff,.55);
    glow.add(-5.8,2.6,-1.6,3.2,0xff9e3c,.34,0,.36);
    glow.add(0,2.28,-4.4,2.6,0x2eead4,.28);
    glow.add(8.03,2.48,-1.93,4.0,0x4694ff,.36,A.pulse,.46);
    for(let i=0;i<50;i++)glow.drift(r(-10,10),r(.5,4.2),r(-8,6),r(.016,.032),i%3?0xffd69e:0xa8dcff,.42,r(.04,.11),r(2.0,4.5),.45);
    // Warm sunlit mineral dust rising lazily from the terraced open-pit mine.
    for(let i=0;i<14;i++)glow.drift(r(-26,30),r(-6.5,2.5),r(-78,-40),r(3.4,6.4),0xd9945e,.095,r(.20,.45),5.5,2.8);
    glow.mesh(look,scene);

    // Animated machinery: overhead ore hoist + spinning core-drill head!
    const crane=oreHoist(scene,look);
    const rotor=coreDrillRotor(scene,look);
    yield;

    // Lively foreground staff/customers + observation-deck crowd!
    const figures=yield* marketFigures(scene,look);
    mirror.hidden=figures.flatMap(f=>f.trifles);
    yield;

    const crowd=new Crowd(look,scene,marketCrowdList());
    const shadows=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.38,.38,.66]),
        ...figures.map(f=>[f.root.position.x,0,f.root.position.z,.44,.44,.74]),
        [-5.8,0,-1.65,3.8,1.5,.84,.44],[0,0,-5.0,3.4,1.7,.88],[8.03,0,-1.93,5.2,5.1,.82],
        [-5.0,0,4.2,1.6,1.3,.78,.22],[-6.8,0,3.4,1.5,1.2,.75,.38],
        [6.91,0,3.8,1.5,1.25,.78,-.34],[3.9,0,4.5,1.3,1.1,.72,-.18],
    ]);

    // Real Three.js desert sunlight & env map for the display ship + background hauler!
    const disposeLights=addVesperHullLights(scene,{sunPos:[16,24,10],sunPower:3.6,fillPower:1.7});
    const display=new T.Object3D();

    // Required market anchors: commodities, equipment, shipyard (+ optional den cleanly spaced on far left).
    const anchors={};
    for(const [id,x,y,z] of [
        ['commodities',-5.75,3.55,-1.65],
        ['equipment',0,4.35,-5.0],
        ['shipyard',6.47,5.81,-1.15],
        ['den',-10.2,3.4,-6.8],
    ]){
        const marker=new T.Object3D();
        marker.position.set(x,y,z);scene.add(marker);anchors[id]=marker;
    }

    const eye=new T.Vector3(.1,4.96,14.4),aim=new T.Vector3(1.47,2.67,-4.8);
    return {
        anchors,mirror,display,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(.74/max(.4,aspect))),30,62);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hover,pan=0){
            u.uTime.value=t;
            // Stay safely inside prepareRoomViews market travel budget (0.69).
            camera.position.set(eye.x+.48*pan+.10*sin(t*.17),eye.y+.03*sin(t*.12),eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            crane(t);
            rotor.rotation.z=-t*.92;
            display.position.set(8.03,2.62*liftHeight,-1.93);
            display.rotation.y=2.15;
            crowd.update(t);
            for(let i=0;i<crowd.shades.length;i++){
                const p=crowd.shades[i];
                shadows.at.setXYZ(i,p.x,p.y,p.z);
            }
            shadows.at.needsUpdate=true;
            figures.forEach((f,i)=>f.update(t,hover===(i===2?'shipyard':'commodities')));
        },
        traffic(t,hauler){
            const x=(t*1.75+136)%288-144;
            flyAlong(hauler,-x,12,-72,-1,0,0,.36);
        },
        dispose(){disposeLights();}
    };
}
