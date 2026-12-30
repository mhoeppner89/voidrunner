import {propPose} from './portPropPose.js';
// Vesper Colony Bar ("THE PIT"): a shaded copper-and-iron refinery veranda
// saloon bolted beneath towering cream-and-rust silos, opening straight onto
// the sunlit desert landing apron, terracotta shade sails, and red mesas.
import {flyAlong} from './dockHulls.js';
import * as THREE from 'three';
import {progress} from './helixMotion.js';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,lettering,span,bottle,tumbler,lantern,stool,pipe,gauge,crate,filterBank} from './opusHelixProps.js';
import {barFigure} from './barCustomers.js';
import {SIT,PERCH,LEAN} from './opusHelixPeople.js';
import {
    V,addVesperSky,addVesperHullLights,shadeAwning,refineryTower,pressureDome,
    desertMesa,oreCrate,cageLantern,miningRover,addDesertHorizon
} from './vesperRooms.js';

const {sin,cos,PI,abs,min,max}=Math,TAU=PI*2;
const TOP=1.08,MEZZ=3.28,BACK=-3.25;

function beat(t,a,b,c,d){return smooth(a,b,t)*(1-smooth(c,d,t));}

// Bespoke Vesper Mining Guild brass seal (crossed pickaxes over a faceted crystal).
function miningSeal(b,x,y,z,r){
    b.at(x,y,z,()=>{
        const hex=q=>Array.from({length:6},(_,i)=>[sin(i*TAU/6)*q,cos(i*TAU/6)*q]);
        b.prism(hex(r),.05,V.ironDark);
        b.prism(hex(r*.91),.03,V.bronze,0,0,.024);
        b.prism(hex(r*.77),.012,V.timberDark,0,0,.038);
        const h=.052;
        // Crossed mining picks
        for(const s of [-1,1]){
            b.rod([-s*r*.46,-r*.44,h],[s*r*.44,r*.44,h],r*.052,V.brass,6);
            b.tube([[s*r*.16,r*.54,h],[s*r*.46,r*.44,h],[s*r*.56,r*.14,h]],r*.045,6,V.steel,[r*.012,r*.055,r*.012],1,3);
        }
        // Central faceted ore crystal
        b.prism([[0,r*.30],[r*.18,0],[0,-r*.28],[-r*.18,0]],.026,V.beaconCyan,0,0,h+.01);
        for(let i=0;i<6;i++){const a=i*TAU/6;b.ball(sin(a)*r*.84,cos(a)*r*.84,.044,.011,.011,.008,V.brass,6);}
    });
}

// Heavy industrial refinery lower shell + upper steel mezzanine balcony on the left.
function refineryShell(b){
    // Rear riveted refinery wall & heavy cylindrical tank columns behind the bar (ending cleanly at pillar x = 1.48).
    b.box(-2.35,MEZZ/2,BACK-.18,7.6,MEZZ,.28,V.ironDark,.04);
    for(let x=-5.8;x<=.4;x+=1.15){
        b.box(x+.57,.52,BACK+.02,1.08,.96,.08,V.iron,.02);
        b.box(x+.57,1.82,BACK+.01,1.08,1.5,.06,V.ironLight,.02);
        b.box(x,MEZZ/2,BACK+.08,.16,MEZZ,.18,V.ironLight,.03);
        b.ball(x+.18,.98,BACK+.07,.015,.015,.012,V.steel,6);
    }
    // Left bulkhead enclosing the shaded saloon corner.
    b.box(-6.2,MEZZ/2,1.4,.32,MEZZ,9.4,V.ironDark,.04);
    for(let z=-2.8;z<=5.2;z+=1.6){
        b.box(-6.02,MEZZ/2,z,.24,MEZZ,.22,V.ironLight,.03);
        b.box(-5.92,2.15,z+.8,.08,.95,.9,V.iron,.02);
    }
    // Heavy overhead riveted refinery beam & giant horizontal copper-iron pressure main
    // ending cleanly at x = +1.35 so the entire right veranda opens to the desert sky!
    b.box(-2.5,MEZZ+.24,.35,7.9,.52,7.6,V.ironDark,.06);
    b.box(-2.5,MEZZ-.04,1.5,7.9,.18,.38,V.ironLight,.03);
    // Iconic horizontal ribbed pressure pipe sweeping along the mezzanine edge
    pipe(b,[[-6.2,MEZZ+.02,1.88],[1.25,MEZZ+.02,1.88],[1.55,MEZZ+.02,1.4],[1.55,MEZZ+.02,-3.2]],.24,V.copper,1.35);
    pipe(b,[[-6.2,MEZZ-.28,1.58],[1.15,MEZZ-.28,1.58]],.10,V.ironLight,1.4);

    // Upper steel mezzanine catwalk (y = MEZZ + 0.48) with guardrails, pillars & giant refinery drums rising above!
    const my=MEZZ+.48;
    b.box(-2.5,my,1.35,7.8,.16,2.7,V.iron,.03);
    b.ghost(()=>{
        // Upper balcony railing
        b.rod([-6.0,my+1.04,2.45],[1.35,my+1.04,2.45],.036,V.brass,6);
        b.rod([-6.0,my+.54,2.45],[1.35,my+.54,2.45],.022,V.ironLight,5);
        b.rod([1.35,my+1.04,2.45],[1.35,my+1.04,-3.0],.036,V.brass,6);
        for(let x=-5.8;x<=1.35;x+=1.15)b.box(x,my+.52,2.45,.06,1.04,.06,V.iron,.01);
        // Silhouetted refinery workers on the upper mezzanine watching the landing apron!
        for(const [mx,mz,myaw] of [[-3.8,2.05,.25],[-2.1,2.0,-.12],[.25,2.08,.38]]){
            b.at(mx,my+.08,mz,()=>{
                b.lathe(0,0,0,[[.11,0],[.15,.65],[.17,1.28],[.08,1.42],[.10,1.58],[0,1.64]],8,V.ironDark);
                b.box(0,1.12,.04,.38,.36,.18,V.iron,.05);
            },myaw);
        }
    });
    // Massive vertical cream-and-rust silo drums rising above the mezzanine ceiling.
    b.lathe(-4.4,my,-1.2,[[1.55,0],[1.55,4.2]],18,V.creamDark);
    b.lathe(-1.1,my,-1.4,[[1.45,0],[1.45,4.5]],18,V.cream);
    b.lathe(-1.1,my+1.2,-1.4,[[1.48,0],[1.48,.48]],18,V.rustPlate);
    // Steel support columns kept well back on the veranda edge (leaving the right panorama wide open!)
    for(const [cx,cz] of [[1.48,-2.85],[-5.85,1.85]]){
        b.box(cx,MEZZ/2,cz,.34,MEZZ,.34,V.iron,.04);
        b.box(cx,.28,cz,.52,.56,.52,V.ironDark,.05);
        b.box(cx,MEZZ-.22,cz,.48,.28,.48,V.ironLight,.03);
    }
    // Overhead iron ceiling girders inside the veranda roof.
    for(let x=-5.2;x<=1.1;x+=1.4){
        b.box(x,MEZZ-.06,-.6,.15,.22,5.6,V.iron,.02);
    }
}

// Sweeping curved timber-and-riveted-copper bar counter & backlit arched bottle display.
function curvedBar(b){
    // Main straight bar run + curved return around the right end!
    const x0=-4.1,x1=.75,len=x1-x0,mid=(x0+x1)/2;
    b.box(mid,.54,-.82,len,1.0,.62,V.timberDark,.02);
    b.box(mid,.08,-.50,len,.16,.07,V.iron,.01);
    b.box(mid,.96,-.49,len,.05,.06,V.brass,.012);
    b.box(mid,.99,-.455,len,.015,.02,V.lampWarm,.002);
    for(let i=0;i<6;i++){
        const x=x0+.42+i*.8;
        b.box(x,.54,-.51,.68,.72,.04,V.timber,.014);
        b.box(x,.54,-.488,.5,.54,.03,V.rustPlate,.02);
        b.box(x+.4,.54,-.495,.075,.84,.06,V.ironDark,.012);
        b.ball(x+.4,.88,-.46,.024,.024,.014,V.brass,6);
        b.ball(x+.4,.20,-.46,.024,.024,.014,V.brass,6);
    }
    // Curved right return of the bar counter (radius 0.85 centered at x=0.75, z=-1.35)
    b.at(.75,0,-1.35,()=>{
        b.lathe(0,0,0,[[.84,0],[.84,1.02],[.90,1.02],[.90,TOP],[.48,TOP],[.48,1.0]],18,V.timber,PI*.82,-PI*.12);
        b.lathe(0,.02,0,[[.85,0],[.85,.14]],18,V.iron,PI*.82,-PI*.12);
        b.lathe(0,.95,0,[[.87,0],[.87,.05]],18,V.brass,PI*.82,-PI*.12);
    });
    // Wide worn copper-trimmed timber bar top
    b.box(mid,TOP-.045,-.78,len+.08,.09,.78,{...V.timber,s:.68},.02);
    b.tube([[x0-.02,TOP-.04,-.38],[x1,TOP-.04,-.38],[1.22,TOP-.04,-.56],[1.56,TOP-.04,-.98],[1.62,TOP-.04,-1.55]],.024,10,V.brass,undefined,1,6);
    // Brass footrail following the curve
    b.tube([[x0-.02,.20,-.24],[x1,.20,-.24],[1.32,.20,-.44],[1.72,.20,-.95],[1.78,.20,-1.55]],.022,10,V.brass,undefined,1,6);
    for(let x=x0+.35;x<=x1;x+=.9){b.rod([x,.20,-.24],[x,.14,-.48],.012,V.brass,5);b.ball(x,.20,-.24,.03,.03,.03,V.brass,6);}

    // The end modules are sealed drink dispensers. Only the centre
    // case holds loose glassware in this dusty open-air canteen.
    filterBank(b,-1.52,2.9,.78,4.98,5,V.ironLight,V.lampWarm);
    for(const k of [-1,1])b.box(-1.52+k*2.16,3.19,.78,.13,.37,.21,V.iron);
    b.box(-1.6,.46,-2.92,4.8,.92,.54,V.ironDark,.02);
    b.box(-1.6,.94,-2.90,4.86,.05,.62,V.timber,.014);
    for(let k=0;k<3;k++){
        const x=-3.12+k*1.52;
        if(k!==1){
            b.box(x,1.69,-2.99,1.42,1.46,.34,V.ironDark,.04);
            b.box(x,2.25,-2.8,1.34,.22,.11,V.rustTrim);
            for(let j=-1;j<=1;j++){
                const u=x+j*.43;
                b.box(u,1.79,-2.8,.374,.67,.12,V.ironLight,.025);
                b.box(u,1.94,-2.732,.27,.21,.03,P.black);
                b.box(u,1.94,-2.71,.19,.097,.022,[V.lampWarm,V.beaconCyan,P.teal][j+1]);
                b.cyl(u,1.34,-2.66,.044,.19,V.steel,8);
                b.box(u,1.52,-2.67,.17,.1,.18,V.copper);
                b.box(u,1.68,-2.69,.06,.025,.024,V.lampWarm);
            }
            b.box(x,1.02,-2.71,1.35,.09,.31,V.steel);
            b.box(x,1.07,-2.7,1.24,.025,.22,P.black);
            b.box(x,1.27,-2.805,1.24,.032,.04,V.lampWarm);
            continue;
        }
        b.sheet(8,20,(u,v)=>{
            const y=v*1.55,f=.14+.62*Math.exp(-(y%.38)*(y%.38)*20)*(y<1.2?1:.35)*(1-.45*abs(u-.5));
            return [x-.66+u*1.32,1.02+y,-3.16,paint(0xe07c28,K.glow,.6,max(.08,f))];
        },V.timberDark);
        const arch=[];
        for(let i=0;i<=14;i++){const a=-PI/2+PI*i/14;arch.push([sin(a)*.64,2.08+cos(a)*.42]);}
        b.prism([[-.74,2.68],[-.74,2.06],...arch,[.74,2.06],[.74,2.68]].reverse(),.14,V.ironDark,x,0,-2.92);
        b.tube(arch.map(([u,v])=>[x+u,v,-2.84]),.016,6,V.copper);
        for(const y of [1.34,1.72,2.10]){
            b.box(x,y,-3.0,1.3,.022,.28,paint(0x88aaab,K.glass,.95,.28),.004);
            b.box(x,y-.008,-2.85,1.3,.014,.012,V.lampWarm,.002);
        }
        for(const [row,y] of [.97,1.355,1.735].entries()){
            for(let i=0;i<9;i++)bottle(b,x-.54+i*.13+sin(i*7+row)*.01,y,-2.98+.04*sin(i*4+k+row),.24+.08*abs(sin(i*2.3+row+k)),i+row*2+k*3,1.2);
        }
    }
    // Upper back-bar steel fascia holding the Mining Guild crest & "THE PIT" bronze sign (100% clear of the copper pipe!).
    b.box(-1.6,2.66,-2.65,5.0,.48,.64,V.iron,.03);
    b.box(-1.6,2.66,-2.31,4.85,.38,.04,V.ironDark,.01);
    b.box(-1.6,2.88,-2.29,5.0,.04,.07,V.brass,.01);
    b.box(-1.6,2.44,-2.29,5.0,.04,.07,V.brass,.01);
    miningSeal(b,-.85,2.66,-2.25,.20);
    const wt=span('THE PIT',.24,.22);
    lettering(b,'THE PIT',-2.85-wt/2,2.54,-2.24,.24,V.lampWarm,.016,.22);

    // Copper water-reclaimer & spirit condenser still at the left end of the back bar!
    b.at(-4.52,0,-2.72,()=>{
        b.lathe(0,0,0,[[0,0],[.34,0],[.34,.08],[.28,.12],[.28,.56],[.31,.62],[.21,.72]],20,V.copper);
        b.lathe(0,.72,0,[[.14,0],[.14,1.35]],16,paint(0xdf8222,K.liquid,.95,1.5));
        for(const y of [.70,1.40,2.08])b.lathe(0,y,0,[[.14,0],[.19,.014],[.19,.05],[.14,.06]],18,V.brass);
        b.lathe(0,2.10,0,[[.18,0],[.26,.08],[.25,.28],[.15,.42],[.07,.54],[.065,1.1]],18,V.copper);
        gauge(b,0,.42,.30,.055);
        pipe(b,[[.07,2.62,0],[.46,2.62,.04],[.62,2.38,.08]],.025,V.copper,.8);
    });

    // Bar-top details: brass comm transceiver (message anchor cleanly spaced on the left bar top!), beer pulls, lanterns, tumblers.
    b.at(-3.35,TOP+.004,-.64,()=>{
        b.box(0,.02,0,.35,.04,.26,V.ironDark,.012);
        b.box(0,.17,-.02,.32,.26,.20,V.bronze,.03);
        b.box(0,.18,.082,.26,.19,.02,V.ironDark,.02);
        b.at(0,.182,.095,()=>b.quad([-.112,-.078,0],[.112,-.078,0],[.112,.078,0],[-.112,.078,0],paint(0x4ee8ff,K.screen,.6,2.6,0,1)));
        b.tube([[-.2,.06,.04],[-.215,.12,.03],[-.215,.24,.01],[-.2,.28,0]],.018,7,V.ironDark,[.028,.017,.017,.028],1,4);
        b.rod([.13,.3,-.06],[.2,.58,-.08],.004,V.steel,5);
        b.ball(.2,.585,-.08,.012,.012,.012,V.beaconRed,6);
    },.32);
    // Copper draft taps
    b.at(-2.35,TOP,-.74,()=>{
        for(const k of [-.18,.18])b.lathe(k,0,0,[[.05,0],[.05,.02],[.025,.05],[.025,.31]],12,V.copper);
        b.rod([-.25,.33,0],[.25,.33,0],.036,V.copper,12);
        for(let i=0;i<3;i++){
            const x=-.16+i*.16;
            b.tube([[x,.32,.03],[x,.32,.10],[x,.27,.115]],.013,6,V.brass);
            b.lathe(x,.37,0,[[.012,0],[.012,.05],[.026,.12],[.018,.22],[0,.23]],9,[V.rustPlate,V.ironDark,V.brass][i]);
        }
        b.box(0,.012,.1,.48,.02,.15,V.iron,.005);
    });
    tumbler(b,-1.05,TOP+.004,-.56);tumbler(b,-1.72,TOP+.004,-.54);tumbler(b,.28,TOP+.004,-.58);
    tumbler(b,1.28,TOP+.004,-.96,1,0xc66a1a);
    bottle(b,-1.95,TOP+.004,-.92,.33,3);bottle(b,-2.08,TOP+.004,-.98,.29,6);
    lantern(b,-3.68,TOP+.004,-.68,1);

    // Split-flap Mission & Mining Claims Board on the left bulkhead wall (missions anchor!).
    b.at(-5.88,2.24,-1.25,()=>{
        b.box(0,0,0,1.62,.86,.13,V.ironDark,.03);
        b.box(0,.41,.05,1.62,.07,.08,V.brass,.014);
        b.box(0,-.41,.05,1.62,.05,.08,V.brass,.014);
        for(const k of [-1,1])b.box(k*.79,0,.05,.05,.86,.08,V.copper,.014);
        b.at(0,0,.07,()=>b.quad([-.75,-.36,0],[.75,-.36,0],[.75,.36,0],[-.75,.36,0],paint(0xffaa3e,K.flap,.4,3.1)));
        b.box(0,.46,.09,1.3,.02,.03,V.lampWarm,.004);
    },PI/2);
}

// Open sunlit desert veranda, terracotta shade sails, stacked foreground crates,
// refinery silos across the apron, and sandstone mesas beyond!
function verandaAndVista(b,wagers){
    // High billowing terracotta desert shade sails strung further out across the sunlit apron (framing the refinery & mesas cleanly!).
    shadeAwning(b,[1.55,4.15,-3.6],[6.4,4.5,-8.8],[10.4,3.8,-9.2],[5.8,3.8,-4.2],.42,V.sail,true,0);
    shadeAwning(b,[8.2,4.0,-11.5],[12.8,4.3,-16.2],[16.6,3.6,-16.8],[12.0,3.6,-11.8],.40,V.sailSun,true,0);

    // Foreground right mining crates with bottles & tumblers (framing the lower-right edge like bar-vesper-hd-v1.png!)
    b.at(4.4,0,3.25,()=>{
        crate(b,1.25,.88,1.15,V.ironLight,V.hazard);
        b.at(.05,.88,.1,()=>crate(b,.82,.56,.82,V.iron,V.brass),.18);
        bottle(b,-.25,.89,.35,.32,2);bottle(b,-.36,.89,.24,.27,5);tumbler(b,-.14,.89,.42);
    },-.32);
    b.at(3.2,0,4.35,()=>oreCrate(b,1.1,.74,.95,'copper',7),.15);
    // Foreground left mining crate framing the bottom-left edge!
    b.at(-4.9,0,2.85,()=>crate(b,1.18,.84,1.05,V.ironLight,V.rustTrim),.22);

    // Mid-ground sunlit veranda table (two miners playing cards/wagers in a pool of sun)
    b.at(-1.1,0,2.55,()=>{
        b.lathe(0,0,0,[[0,0],[.28,0],[.28,.03],[.09,.07],[.05,.16],[.045,.68],[.15,.72]],16,V.iron);
        b.lathe(0,.72,0,[[0,0],[.54,0],[.55,.02],[.54,.045],[0,.045]],24,V.timber);
        b.tube(Array.from({length:25},(_,i)=>[sin(i*TAU/24)*.545,.74,cos(i*TAU/24)*.545]),.01,6,V.brass);
        // Ore wager nuggets, chips, tumblers & lantern on the table
        lantern(b,.24,.768,-.22,.85);
        if(!wagers)return;
        tumbler(b,-.28,.768,.18);tumbler(b,.32,.768,.24);
        bottle(b,-.10,.768,-.34,.3,1);
        for(let i=0;i<5;i++)b.box(-.16+i*.07,.77,.02+.02*sin(i*3),.055,.006,.082,paint(0xe4cfa4,K.cloth,.1),0);
        for(let i=0;i<4;i++)b.lathe(.04,.77+i*.012,.16,[[0,0],[.024,0],[.024,.01],[0,.01]],8,i%2?V.brass:V.rustTrim);
        // Chunk of raw cobalt ore being staked!
        b.box(-.06,.81,-.12,.09,.07,.08,V.oreBlue,.015);
    });
    // Industrial chairs at the veranda table
    for(const [cx,cz,cyaw] of [[-1.98,2.42,1.22],[-.28,2.15,-1.18]]){
        b.at(cx,0,cz,()=>{
            b.lathe(0,.41,0,[[0,0],[.19,0],[.2,.02],[.19,.045],[0,.05]],14,V.timber);
            for(const [u,v] of [[-.15,.14],[.15,.14],[-.14,-.15],[.14,-.15]])b.rod([u*1.16,0,v*1.16],[u,.41,v],.017,V.iron,6);
            const rim=Array.from({length:11},(_,i)=>{const a=-1.4+2.8*i/10;return [sin(a)*.2,.83-.04*abs(a)**2,-cos(a)*.19-.03];});
            b.tube(rim,.02,6,V.iron);
            for(let i=1;i<10;i+=2)b.rod([rim[i][0]*.86,.44,rim[i][2]*.86+.01],rim[i],.009,V.brass,5);
        },cyaw);
    }

    // A waist-high safety rail separates the service rover from the loading apron.
    for(let i=0;i<5;i++){
        const x=1.52+1.48*i;
        b.box(x,.57,-3.3,.085,1.14,.10,V.iron,.012);
        b.box(x,.12,-3.3,.16,.24,.18,V.ironLight);
        b.box(x,.95,-3.3,.093,.12,.12,V.hazard);
    }
    for(const y of [.36,.71,1.12])b.rod([1.52,y,-3.3],[7.44,y,-3.3],y>1?.047:.021,y>1?V.copper:V.steel,8);
    b.box(4.48,.085,-3.31,5.92,.17,.13,V.iron);
    // Transfer pipes run beneath the distant silos, above the loading lane.
    b.ghost(()=>{
        // Sunlit loading apron ending cleanly at the red desert hardpan beyond.
        b.quad([1.6,-.04,10],[56,-.04,10],[56,-.04,-26],[-16,-.04,-26],paint(0x7c5f4c,K.metal,.16,0,0,.78),false,8,6);
        b.quad([-24,-.08,-25.5],[74,-.08,-25.5],[74,-.08,-110],[-24,-.08,-110],V.sand,false,10,8);
        // Scattered cargo pallets & distant refinery silos right across the sunlit apron
        b.at(6.0,0,-14.5,()=>crate(b,1.6,1.15,1.4,V.creamDark,V.hazard),.25);
        b.at(8.2,0,-15.2,()=>oreCrate(b,1.4,.95,1.2,'blue',4),-.2);
        for(let i=0;i<3;i++){
            const y=1.6+i*.39;
            b.rod([-4,y,-22],[15,y,-22],.16,i===1?V.copper:V.ironLight,8);
        }
        for(const x of [-2,1.8,5.6,9.4]){
            b.box(x,1.23,-21.76,.18,2.6,.28,V.iron);
            b.box(x,2.60,-22,.2,.11,.84,V.hazard);
        }
        b.at(3.12,0,-10.25,()=>crate(b,1.52,1.19,1.22,V.rustTrim,V.creamDark),-.14);
        b.at(1.7,0,-10,()=>oreCrate(b,1.2,.83,1.08,'copper',6),.2);
        // Low sandstone outcrops breaking up the transition into Vesper's canyon floor.
        desertMesa(b,9.6,-.5,-31,3.2,1.8,2.6,17,false);
        desertMesa(b,1.2,-.5,-33,2.8,1.5,2.2,18,false);
        pressureDome(b,-3.3,-1.2,-43,5.7,5.6,{seed:12});
        refineryTower(b,5.05,0,-34.0,.60,{beacon:true});
        refineryTower(b,16.5,0,-50.0,1.02,{tower:true});
        pressureDome(b,28.0,-1.2,-70.0,8.5,11.5,{seed:21});
        // Iconic desert horizon & sunlit flat-topped red sandstone mesas framed cleanly under Vesper's dusty sky!
        addDesertHorizon(b,{centerZ:-130,openPit:false,seed:88});
        desertMesa(b,12,-1.8,-116,15,20,12,30,false);
        desertMesa(b,22,-1.8,-148,14,19,12,31,false);
        desertMesa(b,52,-1.8,-168,18,24,14,32,false);
    });
}

// Tailor distinct Vesper workwear palettes for any dynamic/unknown bar contact IDs.
const EXTRA_SLOTS=[
    {x:-.72,z:.22,yaw:.48,legs:PERCH,y:-.13,rig:'docker',coat:0x927c5e,pant:0x47413c,bare:true},
    {x:-2.35,z:.24,yaw:.72,legs:PERCH,y:-.13,rig:'drifter',coat:0x7d4c2c,pant:0x3f434f},
    {x:1.78,z:1.25,yaw:-.95,legs:LEAN,y:0,rig:'crew',coat:0x4b5c64,pant:0x4d4338},
    {x:-3.55,z:1.35,yaw:.92,legs:LEAN,y:0,rig:'stock-traffic',coat:0x8c5634,pant:0x4a4a3a},
    {x:.52,z:1.68,yaw:-.45,legs:LEAN,y:0,rig:'lane-patron',coat:0x6a5c46,pant:0x43413e},
    {x:-2.95,z:2.15,yaw:.52,legs:LEAN,y:0,rig:'drifter',coat:0x5e4a3d,pant:0x3b4455},
];

export function* buildVesperBarSteps({scene,camera,people=[],look,seats}){
    const b=new Build(401,look.lowPower?.75:1),glow=new Glows(),r=random(409);

    addVesperSky(scene,look,{sunDir:[.54,.36,.26],horizonLift:-.03,hazeStrength:1.0});
    yield;

    refineryShell(b);
    curvedBar(b);
    yield;

    verandaAndVista(b,seats.bettor);
    yield;

    // Bar stools along the curved counter (sunk slightly where someone is perched).
    const stoolCoords=[[-3.15,.22],[-2.35,.24],[-1.55,.22],[-.78,.22],[1.15,-.48],[1.78,-1.18]];
    const occupiedXs=new Set();
    if(people.includes('stock-traffic'))occupiedXs.add(-1.55);
    if(seats.counter||people.includes('lane-patron'))occupiedXs.add(1.15);
    // Count extra dynamic IDs that may use the first two extra stool slots
    const knownSet=new Set(['rin-vek','crew','stock-traffic','lane-patron']);
    const extras=people.filter(id=>!knownSet.has(id));
    if(extras.length>=1)occupiedXs.add(-.78);
    if(extras.length>=2)occupiedXs.add(-2.35);
    for(const [sx,sz] of stoolCoords){
        stool(b,sx,sz,occupiedXs.has(sx)?.64:.76,V.leather);
    }

    // Warm hanging cage lanterns over the bar counter & mezzanine veranda.
    const barLamps=[-3.35,-2.25,-1.15,-.05,1.05];
    for(const lx of barLamps){
        cageLantern(b,lx,2.14,-.66,MEZZ,1.1);
        glow.add(lx,2.20,-.66,.68,0xffa244,.44).add(lx,2.21,-.66,.19,0xffdfaa,.78);
    }
    glow.add(-1.1,1.75,2.55,.55,0xffa042,.26).add(-.86,.86,2.33,.42,0xff9838,.58,A.flame);
    glow.add(-3.68,1.22,-.68,.48,0xff9838,.58,A.flame).add(-3.35,1.32,-.54,.34,0x42d6ff,.34);
    glow.add(22.0,29,-46,1.8,0xff4822,.55,A.beacon).add(34,24,-64,3.0,0x4cc8ff,.5);
    // Sunlit desert dust motes & warm windborne dust drifting beyond the veranda!
    for(let i=0;i<60;i++){
        glow.drift(r(-4.8,4.6),r(.35,1.4),r(-2.2,3.4),r(.007,.014),i%3?0xffd296:0xaad6ff,.45,r(.025,.065),r(1.2,2.4),.28);
    }
    for(let i=0;i<8;i++){
        glow.drift(r(2.5,16),r(.8,3.6),r(-26,-11),r(1.6,2.8),0xd99660,.085,r(.14,.3),2.4,1.6);
    }
    yield;

    const set=b.mesh(look.surface,scene);
    set.name='architecture';
    set.frustumCulled=false;

    // Sun-warmed, oily steel veranda floor plates with realistic sheen.
    const deck=new Build(403);
    deck.quad([-6.4,0,8.8],[8.4,0,8.8],[8.4,0,-3.4],[-6.4,0,-3.4],paint(0x463d38,K.deck,.66,0,0,.44));
    const floor=deck.mesh(look.surface,scene);
    const mirror=new Mirror(look,floor,{scale:look.lowPower?.34:.48,wet:.57});

    // Baked light volume: warm intimate saloon lamps on the left + blazing desert sun & cobalt sky pouring in from the right!
    const lights=[
        // Bar pendant lanterns
        ...barLamps.map(x=>({p:[x,2.08,-.66],i:3.4,r:4.8,dir:[0,-1,0],inner:.78,outer:.25,spill:.14,soft:.32})),
        // Back-bar bottle glow
        ...[-3.1,-1.6,-.1].map(x=>({p:[x,1.55,-2.65],i:1.1,r:3.8,soft:.42})),
        {p:[-4.5,1.5,-2.4],i:.95,r:3.4,soft:.4},
        {p:[-5.4,2.24,-1.25],i:.9,r:3.2,soft:.4},
        // Diagonal golden desert afternoon sun pouring onto the veranda floor & bar edge!
        {p:[6.8,3.6,2.8],i:38,r:16,dir:[-.82,-.46,-.34],inner:.68,outer:.1,spill:.1,soft:.9},
        {p:[6.4,3.4,-1.2],i:32,r:15,dir:[-.88,-.42,-.2],inner:.68,outer:.1,spill:.1,soft:.9},
        {p:[3.6,3.1,4.6],i:24,r:13,dir:[-.68,-.56,-.48],inner:.65,outer:.1,spill:.1,soft:.85},
        // Cool cerulean desert sky fill entering the open right side!
        {cool:1,p:[5.6,2.5,2.2],i:18,r:14,soft:1.2,dir:[-.9,-.32,-.2],inner:.6,outer:.0},
        {cool:1,p:[5.6,2.5,-1.6],i:18,r:14,soft:1.2,dir:[-.94,-.3,.08],inner:.6,outer:.0},
        {cool:1,p:[1.8,2.8,5.4],i:9,r:10,soft:1.0},
        // Veranda table lantern
        {p:[-.9,1.15,2.4],i:1.4,r:3.8,soft:.35},
    ];
    yield* look.lightSteps({min:[-6.3,0,-3.4],max:[7.2,3.6,7.4],cell:look.lowPower?.28:.22},b.finishRoom(),lights,{bounce:.44,ambient:[.028,.045]});
    const u=look.uniforms;
    u.uWarm.value.setRGB(1.0,.64,.34);
    u.uCool.value.setRGB(.42,.59,.82);
    u.uFog.value.setRGB(.54,.36,.22);
    u.uOpen.value=1;
    u.uHaze.value=.0019;
    u.uFar.value=2.4;
    u.uGain.value=.58;
    look.accent(0,[-3.35,1.35,-.52],1.8,.08,.48,.92);
    look.accent(1,[-3.6,1.3,-.65],2.4,.85,.42,.12);
    look.accent(2,[2.2,1.6,1.2],4.5,.88,.52,.22);
    glow.mesh(look,scene);
    yield;

    // Bar-service desert rover gliding along the sunlit apron carrying chilled drinks.
    const droid=miningRover(look,scene);
    const trayB=new Build(415);
    trayB.ghost(()=>{
        trayB.lathe(0,.84,.08,[[0,0],[.24,0],[.25,.02],[.24,.032],[0,.016]],18,V.brass);
        tumbler(trayB,.08,.86,.14);tumbler(trayB,-.08,.86,.16,1,0x2f8f7a);bottle(trayB,.02,.86,.0,.26,4);
    });
    trayB.mesh(look.surface,droid);

    // Real Three.js lights for passing aircraft beyond the veranda.
    const disposeLights=addVesperHullLights(scene,{sunPos:[20,24,-10],sunPower:3.5,fillPower:1.7});

    // ---- Cast: always-present house bartender + card miners + dynamic `people` ----
    const anchors={},cast=[];
    const put=(id,x,z,yaw,options,y=0)=>{
        const f=barFigure(look,id,options);
        f.root.position.set(x,y,z);f.root.rotation.y=yaw;
        scene.add(f.root);cast.push(f);return f;
    };

    // Always-present Vesper bartender behind the curved bar (positioned clearly between patrons!).
    {
        let glass,towel;
        const barkeep=put('docker',-2.08,-1.44,.28,{
            spine:{slouch:.08,twist:-.08,tilt:.03},lean:[.02,-.02,.015],hands:[.78,1.02],
            dress:{bare:true,roll:.58,glove:undefined,coat:paint(0x9b876a,K.cloth,.16),sleeve:0x8a775d,vest:paint(0x6e3b22,K.leather,.34),pant:paint(0x3a3736,K.cloth,.16)},
            attention(g,t,p){
                const lookOut=beat(t,3.4,4.1,6.2,6.9);
                const inspect=beat(t,8.2,8.9,10.3,11.0);
                g.pitch=.24-.22*lookOut-.18*inspect;
                g.yaw=g.yaw*.4-.12+.52*lookOut-.28*inspect;
                g.smile=.75*lookOut;g.brow+=.4*lookOut;
                g.raise=inspect;
                g.rub=(1-lookOut)*(1-inspect)*smooth(-.7,.25,sin(p*.85)+.22*sin(p*1.6));
            },
            move(g,t,p){
                const s=p*4.2,rub=g.rub,a=sin(s)*rub,c=cos(s)*rub,u=g.raise;
                const y=1.22+sin(p*.8)*.006+.24*u;
                glass.position.set(.05+.09*u,y,.30+.04*u);
                glass.rotation.set(-.32+sin(p*.5)*.1+.28*u,0,-.34+.5*u);
                g.left.reach(.11+.1*u,y-.03,.26+.05*u,[-.75,.35,.45],[-.55,-.1,.6]);
                const x=-.07+.024*a-.09*u,h=y+.08+c*.014-.34*u;
                g.right.reach(x,h,.26,[.7,.05-.42*u,.6],[.6,-.35,-.1]);
                towel.position.set(x+.08,h-.01*u,.294);
                towel.rotation.set(.14+c*.1,a*.2,-.34-.5*u);
            }
        });
        glass=barkeep.hold(q=>{q.lathe(0,-.06,0,[[0,0],[.032,0],[.037,.012],[.043,.12],[.039,.12],[.034,.02]],14,paint(0xb9d2dc,K.glass,.98,.55));},look.surface);
        towel=barkeep.hold(q=>{q.sheet(12,8,(u,v)=>[(u-.5)*.085,.035-v*.13,sin(u*10+v*3)*.008+.05*smooth(.1,.5,v)],V.canvas,true,1);},look.surface);
        barkeep.root.position.y=.08;
    }
    yield;

    // Two off-duty Vesper miners seated at the sunlit veranda table wagering raw ore.
    if(seats.bettor){
        put(seats.bettor,-1.98,2.42,1.22,{
            legs:SIT,phase:3,spine:{slouch:.22,twist:.10,tilt:.04},lean:[.04,0,0],hands:[.45,.28],
            attention(g,t){
                const wager=beat(t,2.0,2.7,4.5,5.3);
                g.pitch+=.16-.18*wager;g.yaw+=.26*wager;g.smile=.75*wager;
            },
            move(g,t){
                const push=beat(t,2.2,2.9,4.2,4.9);
                g.restHand(g.right,-.14+.05*push,1.21+.03*push,.42+.05*push,[.4,-.1,.88],[0,-1,.1]);
                g.restHand(g.left,.18,1.21,.44,[-.34,-.08,.92],[0,-1,.1]);
            }
        },-.4);
        put(seats.opponent,-.28,2.15,-1.18,{
            legs:SIT,phase:8,spine:{slouch:.16,tilt:.06,twist:-.10},lean:[.03,0,-.015],hands:[.32,.48],
            attention(g,t){
                const react=beat(t,3.1,3.7,5.8,6.5);
                g.yaw-=.24*react;g.pitch+=.12-.14*react;g.brow+=.65*react;
            },
            move(g,t,p){
                const s=sin(p*.8)*.02;
                g.restHand(g.left,.16,1.22+s,.44,[-.35,-.08,.92],[0,-1,.1]);
                g.restHand(g.right,-.17,1.21,.45,[.35,-.08,.92],[0,-1,.1]);
            }
        },-.4);
    }
    yield;

    // ---- Dynamic contacts from `people` (EVERY ID gets an expressive figure & anchor!) ----
    const has=id=>people.includes(id);
    if(has('rin-vek')){
        let cup;
        const rim=new THREE.Vector3(),wrist=new THREE.Vector3(),axis=new THREE.Vector3(),fingers=[],palm=[];
        const f=put('rin-vek',.28,.34,-.42,{
            legs:LEAN,lean:[-.06,-.06,-.05],spine:{slouch:.05,tilt:-.09,twist:.09},
            gaze:{meet:.22},hands:[.98,.18],
            attention(g,t){
                const lift=beat(t,7.6,8.8,10.8,12.0)*(1-g.look);
                const watch=beat(t,1.2,2.0,4.5,5.4)*(1-g.look);
                g.sip=lift;g.tip=beat(t,8.8,9.8,10.3,10.8)*(1-g.look);
                g.yaw=g.yaw*(1-lift)+.18+.38*watch-.32*lift;
                g.pitch+=.12*lift-.18*g.tip+.1*watch;
                g.smile=(.24+.52*beat(t,3.1,3.9,5.6,6.3))*(1-lift);
                g.brow+=.14+.42*watch;
            },
            move:g=>{
                const tilt=-.18*g.sip-.40*g.tip;
                cup.rotation.set(tilt,0,0);
                rim.set(0,-.067,.096).multiply(g.head.scale).add(g.head.position).applyQuaternion(g.neck.quaternion).add(g.neck.position);
                wrist.set(0,.051,-.041).applyQuaternion(cup.quaternion);rim.sub(wrist);
                cup.position.set(-.115,1.16,.258).lerp(rim,g.sip);
                cup.position.z+=.095*sin(PI*g.sip);
                wrist.set(-.099,-.051,-.017).applyQuaternion(cup.quaternion).add(cup.position);
                g.right.bend.set(-.32-.54*g.sip,-1,-.55+.70*g.sip);
                axis.set(.55,.34,.72).applyQuaternion(cup.quaternion).toArray(fingers);
                axis.set(.8,0,-.55).applyQuaternion(cup.quaternion).toArray(palm);
                g.right.reach(wrist.x,wrist.y,wrist.z,fingers,palm);
                g.restHand(g.left,.28,1.14,-.18,[.88,-.1,-.26],[0,-1,.1]);
            },
            ...propPose(look,'sip')
        });
        f.left.bend.set(.24,-.78,-1.05);
        cup=f.hold(q=>{tumbler(q,0,-.045,0,1.05);},look.surface);
        anchors['rin-vek']=f.mark;
    }
    if(has('crew')){
        let slate;
        const f=put('crew',-3.15,.65,.88,{
            spine:{slouch:.12,twist:-.10,tilt:.05},gaze:{yaw:-.04,pitch:.38,meet:.06},hands:[.38,.76],
            attention(g,t){const ck=beat(t,2.8,3.4,6.2,6.9);g.yaw-=.55*ck;g.pitch-=.16*ck;g.turn=ck;},
            move(g,t,p,k){
                const tap=beat(t,.6,.8,.95,1.25)+beat(t,4.8,5.0,5.2,5.5);
                const y=1.15+g.turn*.05+.03*k;
                slate.position.set(.03,y,.33);slate.rotation.set(-.90+.22*g.turn,.12,.05);
                g.left.reach(.135,y-.05,.27,[-.45,.35,.75],[-.6,.55,.1]);
                g.right.reach(-.155+.06*tap,y+.10-.028*tap,.21+.016*tap,[.62,-.28-.12*tap,.75],[.25,-1,.2]);
            },
            ...propPose(look,'read')
        });
        slate=f.hold(q=>{
            q.box(0,0,0,.25,.18,.016,V.ironDark,.008);q.box(0,0,.01,.22,.15,.004,P.hullDark);
            for(let i=0;i<4;i++)q.box(-.02,.042-i*.028,.015,.14-i*.014,.008,.002,i===3?V.lampWarm:V.beaconCyan);
        },look.surface);
        anchors.crew=f.mark;
    }
    if(has('stock-traffic')){
        let mug;
        const f=put('stock-traffic',-1.55,.22,.82,{
            legs:PERCH,spine:{slouch:.19,tilt:.05,twist:-.08},gaze:{yaw:-.22,pitch:.10,meet:.06},lean:[.02,0,0],hands:[1.08,.56],
            move:(g,t,p,k)=>{
                const lift=max(0,sin(p*.32+1.8))**8*(1-k),y=1.09+lift*.13;
                mug.position.set(0,y,.33-lift*.05);mug.rotation.x=-lift*.48;
                g.right.reach(-.085,y-.01,.285-lift*.04,[.6,.05,.6],[.75,0,-.2]);
                g.left.reach(.17,1.0,.36,[-.35,-.25,.9],[-.2,-1,.2]);
            },
            ...propPose(look,'mug')
        },-.13);
        mug=f.hold(q=>{q.lathe(0,-.055,0,[[0,0],[.042,0],[.044,.01],[.044,.105],[.039,.105],[.038,.085],[0,.085,V.timberDark]],14,V.steel);},look.surface);
        anchors['stock-traffic']=f.mark;
    }
    if(has('lane-patron')||seats.counter){
        let mug;
        const f=put(seats.counter??'lane-patron',1.15,-.48,-1.68,{
            legs:PERCH,spine:{slouch:.22,tilt:.08,twist:.12},lean:[.04,.08,-.02],gaze:{yaw:.36,pitch:.08,meet:1.1},hands:[.26,1.02],
            attention(g,t){const w=beat(t,3.8,4.5,7.6,8.4);g.yaw+=.32*w;g.pitch+=.16-.22*w;},
            move(g,t,p){
                const y=1.14+.012*sin(.7*p);
                mug.position.set(.14,y,.34);
                g.left.reach(.192,y-.034,.26,[-.34,.12,.87],[-1,0,-.19]);
                g.restHand(g.right,-.38,1.26,.42,[.13,-.09,.92],[0,-1,.1]);
            }
        },-.13);
        mug=f.hold(q=>tumbler(q,0,-.045,0,1.08,0xa54a26),look.surface);
        if(has('lane-patron'))anchors['lane-patron']=f.mark;
    }
    // Gracefully place & anchor ANY other dynamic ID passed in `people`!
    extras.forEach((id,idx)=>{
        const slot=EXTRA_SLOTS[idx%EXTRA_SLOTS.length];
        const rig=id==='mara-vek'?'mara-vek':slot.rig;
        const f=put(rig,slot.x,slot.z,slot.yaw,{
            contact:id,legs:slot.legs,phase:2+idx*2.3,spine:{slouch:.14,twist:.06},gaze:{yaw:.12,pitch:.06,meet:0},
            hands:[.6,.5],
            dress:rig==='mara-vek'?undefined:{
                bare:slot.bare,coat:paint(slot.coat,K.cloth,.18),sleeve:slot.coat,
                pant:paint(slot.pant,K.cloth,.16),vest:slot.bare?paint(0x6b4528,K.cloth,.18):undefined,
            },
            move(g,t,p){
                const d=sin(p*.85+idx)*.015;
                g.right.reach(-.19,1.02+d,.19,[.55,-.55,.4],[.65,-.2,-.5]);
                g.left.reach(.21,.96-d,.14,[-.2,-.85,.35],[-.9,0,.15]);
            }
        },slot.y);
        anchors[id]=f.mark;
    });
    yield;

    // Contact shadows for cast, stools, table, crates & rolling bar droid.
    const spots=cast.map(f=>[f.root.position.x,0,f.root.position.z,.35,.35,.68]);
    for(const [sx,sz] of stoolCoords)spots.push([sx,0,sz,.28,.28,.66]);
    spots.push([-1.1,0,2.55,.58,.58,.7],[-1.98,0,2.42,.34,.34,.62],[-.28,0,2.15,.34,.34,.62]);
    spots.push([4.4,0,3.25,1.2,1.1,.68,-.32],[3.2,0,4.35,.95,.85,.65,.15],[-4.9,0,2.85,1.0,.9,.65,.22]);
    const droidShadowIdx=spots.length;
    spots.push([2.6,0,1.4,.42,.52,.65]);
    const shadows=contacts(scene,spots);

    // Required bar anchors: missions, guilds, message (+ every ID in people above!).
    const mark=(id,x,y,z)=>{const o=new THREE.Object3D();o.position.set(x,y,z);scene.add(o);anchors[id]=o;};
    mark('missions',-5.75,2.72,-1.25);
    mark('guilds',-.85,2.68,-2.22);
    mark('message',-3.35,1.56,-.64);

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new THREE.Vector3(3.15,2.28,6.75),aim=new THREE.Vector3(-.55,1.34,-1.85);
    return {
        anchors,mirror,rin:cast.find(f=>f.id==='rin-vek'),
        resize(aspect){
            const wide=max(aspect,.4),h=THREE.MathUtils.degToRad(58);
            camera.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(h/2)/wide)),29,56);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hovered,pan=0){
            u.uTime.value=t;
            // Stay strictly inside prepareRoomViews bar travel budget (0.37).
            const dx=sin(t*.11)*.036+pan*.24,dy=sin(t*.082+1)*.012;
            camera.position.set(eye.x+dx,eye.y+dy,eye.z);
            camera.up.set(0,1,0);camera.lookAt(aim);
            // Pause for service at each end and turn on the spot.
            const phase=t%24,uLeg=smooth(0,6,phase)-smooth(12,18,phase);
            const rx=2.2+uLeg*1.85,rz=-1.6+uLeg*3.4;
            droid.position.set(rx,0,rz);
            droid.rotation.y=.50+PI*(smooth(9,11,phase)+smooth(21,23,phase));
            shadows.at.setXYZ(droidShadowIdx,rx,0,rz);shadows.at.needsUpdate=true;
            for(const f of cast)f.update(t,f.id===hovered);
        },
        // Background desert aircraft sweeping past the refinery spire & sandstone mesas.
        traffic(t,hauler,escort){
            const a=(t*1.45+44)%260,b=(t*2.4+101)%174;
            flyAlong(hauler,48-a,9.6,-61,-1,0,0,.36);
            flyAlong(escort,b-122,5.8,-25,1,0,0,-.46);
        },
        dispose(){disposeLights();}
    };
}
