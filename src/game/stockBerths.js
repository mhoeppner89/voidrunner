// The same hull can have an enclosed pier or a landing deck in the open
// span between modules. Preserve a clear swept volume all the way to -64 m.
import {K,paint} from './opusHelixKit.js';
import {P,pipe,crate,gauge} from './opusHelixProps.js';
import {anchor,bank,berth,board,dial,entrance,rail,truss} from './stationRooms.js';
import {workBay,plants,portal} from './stockArchitecture.js';
import {plaque,cable,antenna,bridgeCrane,vessel,derrick} from './orbitalLandmarks.js';
import {apron,chasing} from './portApron.js';
import {flyAlong} from './dockHulls.js';
import {visit} from './helixMotion.js';
import {berthCrew} from './dockCrowd.js';

const both=[-1,1],{PI}=Math;
const cool=paint(0x648cb4,K.glass,.18,.33);
const porcelain=paint(0xd0d5c8,K.metal,.37);
const red=paint(0xee3913,K.glow,.39,2.52);
const hot=paint(0xff991d,K.glow,.3,2.4);
const bronze=paint(0x915631,K.brass,.54);

// Keep one version of each class in the original enclosed berth with
// paired doors. The other versions have two-sided or offset work decks.
const paired={
    'trade-port':1,resort:2,biosphere:1,quarantine:2,'data-relay':0,observatory:0,
    garrison:0,fortress:2,stockade:0,gasworks:0,refinery:2,shipyard:0
};
export function berthPlan(family,variant){
    return variant===paired[family]?null:build;
}

function terminal(set,key,x,z,yaw,cap){
    const {b,stock:s,lights}=set;
    entrance(b,x,z,yaw,s.hull,s.plate,s.lamp);
    b.at(x,0,z,()=>{
        if(cap){
            plaque(b,cap,0,4,.9,4.76,.99,s.lamp,s.rib);
            for(const a of both)b.box(a*2.15,3.54,.66,.23,.96,.29,s.trim);
        }
        for(const a of both)b.box(a*1.72,.013,2.04,.21,.019,.78,s.trim);
        for(let i=0;i<6;i++)b.box(i*.52-1.3,.018,2.44,.37,.017,.19,i%2?s.lamp:s.plate);
    },yaw);
    lights.push({p:[x,3.61,z+2.35],i:23,r:8.36,soft:1.41,cool:key==='market'?1:0});
    anchor(set,key,x,cap?4.8:4.29,z+.73);
}

function kiosk(set,key,x,z,yaw,label){
    const {b,stock:s}=set;
    b.at(x,0,z,()=>{
        b.box(0,1.77,-.81,4.84,3.6,.33,s.hull,.14);
        for(const k of both){
            b.box(k*2.28,1.88,.18,.23,3.78,1.89,s.plate);
            b.box(k*2.28,2.44,1.15,.095,1.83,.07,s.lamp);
            b.box(k*1.11,1.92,-.61,2.11,1.4,.15,P.hullDark);
            board(b,k*1.11,1.95,-.47,1.92,1.02,s.lamp);
        }
        b.box(0,3.65,.18,4.92,.36,2.8,s.trim,.08);
        b.box(0,.52,.79,4.44,1.04,1.01,s.rib,.08);
        b.box(0,1.06,.78,4.53,.1,1.28,P.bone);
        for(let i=0;i<3;i++)b.at(-1.51+i*.72,1.4,.77,()=>board(b,0,0,0,.54,.41,s.lamp,4),.15,-.3);
        b.at(1.11,1.12,.68,()=>crate(b,1.02,.68,.75,s.trim,s.rib));
        plaque(b,label,0,3.46,1.57,4.84,.93,s.lamp,s.plate);
    },yaw);
    anchor(set,key,x,4.36,z+1.53);
    set.lights.push({p:[x,3.06,z+1.88],i:21,r:7.54,soft:1.56});
}

// The rail follows the pad. Each passenger heads for a desk, an exit,
// or a sightline across that rail. Leave the space between lanes walkable.
function occupants(set,x){
    const {b,stock:s}=set;
    const k=x>0?-1:1;
    const paths=[];
    for(const side of both){
        // The Blade's low aft corner sweeps the old rail at shallow
        // parking angles. Keep the inner queue clear of the rail.
        const edge=x+side*8.56;
        b.at(edge,.01,1.17,()=>rail(b,0,0,0,7.36,s.trim),PI/2);
        for(const z of [-2.5,1.17,4.85]){
            b.box(edge,1.11,z,.13,.16,.13,s.lamp);
            set.glow.add(edge,1.15,z,.86,s.colour,.25);
        }
        const u=edge+side*.62,v=x+side*10.67;
        paths.push(visit(u,side===k?11:15,u,.95,1.28,side===k?-4:3,-side*1.53));
        paths.push(visit(v,-.96,v,19,1.08+side*.12,side===k?-1:5,.22));
    }
    const a=x+k*11.87;
    paths.push({x:a,z:.57,yaw:k*1.11},{x:a+.83*k,z:.88,yaw:-k*1.98});
    berthCrew(set,paths);
}

function* build(set){
    const {stock:s,b,lights}=set;
    const {family,variant}=s;
    const plan={
        resort:terraces,biosphere:terraces,quarantine:infirmary,
        'data-relay':array,observatory:array,fortress:citadel,garrison:citadel,stockade:citadel,
        'trade-port':loading,shipyard:loading,refinery:process,gasworks:process
    }[family];
    const {x,eye,aim,heading,w,h,z}=plan(set);
    set.eye=eye;
    set.target=aim;
    yield;
    // A pressure curtain stays up even while the ship crosses. The first
    // pair of approach lights is built into the bases of its projectors.
    for(const a of both){
        const u=x+a*(w+.29);
        if(plan!==citadel){
            // Carry the pressure boundary from the jambs to the side
            // galleries. A sill, mullions and tie rods frame the glazing.
            const width=22-a*u;
            const y=s.enclosed?11.2:8.73;
            b.box(u+a*width*.5,.83,z,width,1.65,.84,s.hull);
            b.box(u+a*width*.5,1.65,z,width,.22,1.06,s.plate);
            b.box(u+a*width*.5,y,z,width,.52,.79,s.rib);
            for(let j=0;j<=4;j++){
                const v=u+a*width*.25*j;
                b.box(v,y*.51,z,.25,y,.47,s.plate);
                b.box(v,3.28,z+.26,.12,2.1,.09,s.lamp);
                if(j%2===0)b.rod([v,1.64,z],[v+a*width*.25,y,z],.086,s.rib,5);
            }
            b.box(21.33*a,y*.5,z*.5,.63,y,-z,s.hull);
            b.box(21.33*a,y,z*.5,1.44,.55,-z,s.trim);
            b.at(20.96*a,0,z*.5,()=>{
                for(let j=0;j<4;j++){
                    const u=z*(.375-j*.25);
                    b.box(u,y*.5,.04,.32,y,.43,s.plate);
                    b.box(u,y*.56,.31,.095,y*.48,.18,s.lamp);
                    b.rod([u,.73,.11],[u,.73+y*.25,.74],.17,s.trim,6);
                }
                for(const v of [.66,2.56,y-.73])b.box(0,v,.19,-z,.21,.32,s.rib);
            },-a*PI/2);
            if(s.enclosed){
                b.box(u+a*width*.5,13.07,z,width,4.21,.96,s.hull);
                b.box(20.71*a,12.42,z*.5,1.42,5.94,-z,s.rib);
            }
        }
        b.box(u,1.92,z,.62,3.87,.91,s.rib,.09);
        b.box(u,2.72,z+.46,.21,1.89,.063,s.lamp);
        set.glow.add(u,3.34,z+.49,1.61,s.colour,.35);
        for(let j=0;j<6;j++){
            const dz=z-1.75-j*2.37,edge=u+a*(.23+.36*j);
            b.box(edge,.37,dz,.67,.73,1.88,s.plate);
            b.box(edge,.76,dz,.43,.09,1.24,j%2?s.lamp:chasing);
        }
    }
    lights.push({p:[x,9,3],i:62,r:17,soft:2.86,cool:s.enclosed?1:0},
        {p:[x,5.67,z+2.3],i:85,r:18,soft:2.71,cool:1},
        {p:[-7,5.16,4.14],i:31,r:12,soft:1.73},{p:[9,5.06,5.66],i:28,r:14,soft:1.94,cool:1});
    occupants(set,x);
    yield;
    const arch={biosphere:[.42,.55],resort:[.53,.38],observatory:[.29,.69]}[family];
    berth(set,{x,heading,aperture:{z,w:w*2,h,arch},apron});
    set.traffic=(t,a,e)=>{
        flyAlong(a,((t*2.22+164+s.seed%47)%400)-200,6.23+variant*3,-101,1,0,0,.26);
        flyAlong(e,174-((t*1.43+156+s.seed%36)%348),6.74,-83,-1,0,0,-.39);
    };
}


// Civilian promenades curl toward the pad. Hotel windows and hydroponic
// troughs follow the same load-bearing rings as the exterior modules.
function terraces(set){
    const {b,stock:s,lights}=set;
    const farm=s.family==='biosphere',k=s.variant===0?1:-1;
    const x=0,z=farm?-13.9:-17.73,w=farm?9.8:11.42,h=farm?13.7:14.42;
    const rim=farm?s.plate:P.brass;
    portal(b,s,x,z,w,h,1.22);
    for(const a of both){
        const u=a*13.78,v=a===k?-8.1:-7.68;
        b.cyl(u,0,v,4.71,13.21,s.hull,32);
        for(let i=0;i<3;i++){
            const y=4.68+i*3.46;
            b.cyl(u,y,v,5.32,.41,rim,32);
            b.cyl(u,y+.39,v,5.31,.119,s.lamp,32);
            for(let j=-4;j<=4;j++)b.at(u,y,v,()=>{
                b.box(0,1.82,4.69,1.29,1.78,.24,farm?P.hullDark:(j+i)%7===0?cool:s.rib);
                if(farm&&i<2){
                    plants(b,0,1.22,5.07,1.29,s);
                    b.box(0,2.77,5.04,1.31,.08,.56,s.lamp);
                }else{
                    for(let r=0;r<3;r++)b.box(r*.357-.38,1.76,4.84,.29,.86,.036,(j+2*r+i)%4?i===1?P.lamp:s.lamp:P.black);
                    b.box(0,1.07,4.93,1.28,.074,.53,rim);
                }
                b.box(.65,1.84,4.9,.065,2.85,.25,rim);
            },j*.279-a*.26);
        }
        const u0=11.34*a;
        terminal(set,a===k?'market':'bar',u0,-3.91,-a*.5,a===k?(farm?'PRODUCE':'ARCADE'):(farm?'MESS':'LOUNGE'));
        if(farm){
            for(let j=0;j<3;j++){
                const v=-10.64-j*5.45;
                b.cyl(a*17.64,0,v,3,7,s.trim,12);
                b.ball(a*17.64,7.26,v,3.52,4.11,3.49,cool,12);
                b.cyl(a*17.64,7.62,v,3.54,.18,s.lamp,18);
            }
        }
        lights.push({p:[a*11.83,6.53,-1.51],i:47,r:11,soft:2.1,cool:farm?1:0});
    }
    // Suspended name fascia beneath the viewing bridge.
    const top=farm?10.39:11.07;
    b.box(0,top,-6.8,20.36,1.83,2.91,s.rib);
    bank(b,0,top+.16,-5.27,19.18,26,s.lamp);
    b.box(0,top+1.23,-6.3,21,.36,3.54,rim);
    plaque(b,s.name,0,top-.24,-5.1,10.22,1.75,s.lamp,rim);
    for(const a of both)b.rod([a*8.81,top,-6.19],[a*11.77,6,-6.2],.32,rim);
    // A compact docking console beside the walkway.
    const u=-k*7.58;
    b.at(u,0,4.93,()=>{
        b.cyl(0,0,0,.68,.33,s.rib);
        b.cyl(0,.29,0,.26,1.05,rim);
        b.at(0,1.43,0,()=>board(b,0,0,0,1.22,.84,s.lamp,5),0,-.55);
    },.35*k);
    anchor(set,'services',u,2.22,4.96);
    return {x,z,w,h,heading:k*(farm?2.45:1.9),eye:[(farm?5.15:-5.84)*k,farm?5.16:3.26,22.64],aim:[0,4.38,-4.29]};
}

// A recessed sterile link between the two wings. Closed pod berths and
// filter stacks sit beyond the striped decontamination boundary.
function infirmary(set){
    const {b,stock:s,lights}=set;
    const k=s.variant?-1:1,x=2.82*k,z=-12.13,w=8.67,h=12.83;
    portal(b,s,x,z,w,h,1.36);
    for(let i=0;i<4;i++){
        const v=1.2-4.9*i;
        b.tube([[-16.1,0,v],[-16.1,7.31,v],[-10.5,12.76,v],[10.5,12.76,v],[16.1,7.31,v],[16.1,0,v]],.47,8,porcelain);
        b.box(0,12.11,v,20.21,.2,.67,s.lamp);
    }
    for(const a of both){
        const u=x+a*(w+.7);
        b.box(u,5.51,z,.89,11.02,1.28,s.rib);
        for(let j=0;j<7;j++){
            b.box(u,1.35+j*1.41,z+.61,.79,1.19,.25,porcelain,.1);
            b.box(u,1.35+j*1.41,z+.76,.41,.13,.06,s.lamp);
        }
        for(let j=0;j<11;j++)b.box(x+a*6.92,.025,4.1-j*.86,.31,.015,.48,j%2?s.lamp:porcelain);
    }
    const u=-9.76*k;
    b.box(u,5.11,-7.72,10.89,10.22,4.61,s.rib,.42);
    for(let j=0;j<4;j++)b.at(u+(j-1.5)*2.46,6.16,-5.24,()=>{
        b.box(0,.21,0,2.31,4.22,1.48,porcelain,.32);
        b.box(0,.27,.68,1.84,3.42,.16,s.hull,.21);
        b.box(0,.53,.78,1.65,1.93,.14,cool,.19);
        for(let i=0;i<4;i++)b.box(0,-.65-i*.165,.87,1.37,.074,.13,i===0?s.lamp:P.black);
    });
    for(const a of both)b.box(u+a*4.64,9.33,-5.24,.34,1.26,.64,s.plate);
    plaque(b,s.name,u,9.33,-4.83,10.69,1.46,s.lamp,porcelain);
    terminal(set,'bar',-12.14*k,-3.44,k*.31,'WARD');
    kiosk(set,'market',-6.64*k,-4.31,k*.03,'SUPPLY');
    const r=13.45*k;
    b.at(r,0,-6.76,()=>workBay(b,s,true),-.49*k);
    b.box(r,8.35,-3.75,2.91,.73,.11,s.lamp);
    b.box(r,8.35,-3.78,.76,2.95,.11,s.lamp);
    lights.push({p:[u,6.11,-1.78],i:47,r:10,soft:2.45,cool:1},{p:[r,4.41,-1.56],i:28,r:11,soft:2,cool:1});
    anchor(set,'services',r,4.13,-3.24);
    return {x,z,w,h,heading:2.46*k,eye:[k*4.29,s.variant?3.15:5.76,22.24],aim:[-.52*k,4.42,-3.32]};
}

// The receiving face projects beyond the hangar wall. The other end of
// the dish or telescope is on a pair of focus bearings, clear of the pad.
function array(set){
    const {b,stock:s,lights}=set;
    const scope=s.family==='observatory',k=s.variant===1?-1:1;
    const x=(scope?2.54:-3.86)*k,side=Math.sign(x),z=scope?-18.55:-14.8,w=9.37,h=14.32;
    const u=-side*11.38;
    b.cyl(u,0,-12.24,5.83,5.42,s.hull,24);
    for(const y of [.5,3.8,5.14])b.cyl(u,y,-12.24,6.03,.22,s.plate,24);
    for(let i=-5;i<=5;i++)b.at(u,2.4,-12.24,()=>{
        b.box(0,0,5.81,1.34,1.63,.24,s.plate);
        b.box(0,.29,5.94,1.19,.47,.12,i%3?s.lamp:cool);
        b.box(0,-.31,5.92,1.24,.09,.16,s.rib);
    },i*PI/12);
    for(const a of both){
        b.box(u+a*2.52,6.95,-12.34,.66,4.27,2.26,s.trim,.16);
        b.rod([u+a*4.86,5.46,-12.41],[u+a*2.64,8.52,-12.41],.36,s.rib);
    }
    b.rod([u-3.13,8.57,-12.23],[u+3.13,8.57,-12.23],.84,s.rib);
    if(scope){
        b.at(u,8.57,-12.21,()=>{
            b.cyl(0,-4.76,0,2.09,9.33,s.plate,24,1.88);
            for(const y of [-4.38,-3.86,-1.34,1.91,3.16,4.53])b.cyl(0,y,0,2.16,.33,y===3.16?s.lamp:s.rib,24);
            for(let j=0;j<12;j++)b.at(0,0,0,()=>b.box(0,1.38,1.97,.145,5.92,.17,s.trim),j*PI/6);
            b.cyl(0,4.68,0,1.82,.16,P.black,24);
            b.cyl(0,4.8,0,1.49,.12,cool,24);
            b.cyl(0,4.93,0,1.28,.055,s.lamp,24);
            for(const a of both)b.cyl(a*1.93,.56,.67,.36,3.48,s.trim,12);
        },side*.68,1.27);
    }else{
        antenna(b,s,u,8.58,-10.07,5.31,side*.77,-.32);
        for(let i=0;i<3;i++)cable(b,[u+(i-1)*1.48,7.88,-10.46],[u+side*2.52,4.89,-6.11-i*.28],1.62,.079,i?P.black:P.copper);
    }
    terminal(set,'bar',-12.31*side,-3.86,.52*side,scope?'DOME':'LINK');
    kiosk(set,'market',-6.64*side,-4.58,.12*side,'PARTS');
    const v=side*14.12;
    b.at(v,0,-8.12,()=>workBay(b,s,true),-.33*side);
    plaque(b,s.name,v,8.34,-6.02,7.92,1.42,s.lamp,s.rib);
    for(const a of both)b.box(v+a*3.48,4.21,-6.21,.24,8.4,.28,s.trim);
    portal(b,s,x,z,w,h,.94);
    // The outer pylons sit beyond the deck edge on a common outrigger.
    b.rod([side*17.01,-.44,-22],[side*35.2,-.44,-43.2],.81,s.plate,7);
    for(let j=0;j<3;j++){
        const a=side*(20.44+j*6.86);
        antenna(b,s,a,6.51+j*1.45,-26-j*8,3.36,.63*side,-.41);
        b.cyl(a,0,-26-j*8,.61,6.51+j*1.45,s.rib);
    }
    lights.push({p:[u,8.27,-3.94],i:57,r:16,soft:3.64,cool:1},{p:[v,4.12,-4.01],i:23,r:8,soft:1.75});
    anchor(set,'services',v,4.13,-4.96);
    return {x,z,w,h,heading:side*(scope?2.16:1.9),eye:[side*(scope?4.08:-5.23),scope?3.2:5.7,22.94],
        aim:[-side*.37,4.38,-3.52]};
}

// Interleaved armour slabs, shielded observation galleries and a narrow
// throat give the military ports their tall profile at pad level.
function citadel(set){
    const {b,stock:s,lights}=set;
    const brig=s.family==='stockade',fort=s.family==='fortress',k=s.variant===1?-1:1;
    const x=brig?k*2.35:0,z=brig?-10.4:fort?-12.51:-18,w=brig?7.46:fort?8.23:9.11,h=brig?13.64:16.5;
    const armour=brig?s.rib:fort?s.plate:s.hull;
    for(const a of both){
        const edge=x+a*w;
        for(let i=0;i<(fort?5:3);i++){
            const dz=z-3.84*i;
            b.box(edge+a*4.92,7.42,dz,9.78,15.1,3.75,armour,.28);
            b.box(edge+a*.36,6.1,dz,.53,12.12,3.16,s.trim,.1);
            for(let j=0;j<5;j++)b.box(edge-a*.023,1.12+j*2.53,dz,.13,1.78,.52,j%2?s.lamp:porcelain);
            b.rod([edge,10.06,dz],[x+4.82*a,h-.69,dz],.35,s.plate,6);
        }
        const u=x+a*(w+4.79);
        b.box(u,6.7,z+1.4,8.14,10.65,3.11,s.rib,.29);
        for(const y of [5.29,7.72,10.15]){
            bank(b,u,y,z+3.06,7.46,12,brig?red:y===5.29?P.lampSoft:s.lamp);
            b.box(u,y+.86,z+3.21,8.61,.62,1.31,armour,.11);
            for(const r of both)b.box(u+r*3.71,y+.74,z+3.76,.39,1.65,.24,s.trim);
        }
        if(brig){
            for(let i=0;i<14;i++)b.box(u+(i-6.5)*.49,7.67,z+3.98,.11,8.44,.15,P.steel);
        }else if(fort){
            for(let i=0;i<4;i++)b.at(u+a*2.66,9.32-i*.86,z+4,()=>{
                for(const r of both)b.rod([r*1.39,.51,0],[0,-.12,0],.17,i===0?s.lamp:s.trim,6);
            });
        }
        b.box(a*17.15,6,0,1,16,27,s.hull);
        if(!brig)b.at(a*15.34,0,-5.98,()=>workBay(b,s,true),-a*.48);
    }
    b.box(x,12.85,z+.55,w*2+3,4.93,3.17,s.rib,.16);
    const plateZ=brig?z+2.35:z+3.83;
    b.box(x,11.24,plateZ-.62,12.53,1.96,1.14,s.hull);
    plaque(b,s.name,x,11.19,plateZ,12.36,1.67,s.lamp,s.plate);
    b.box(0,15.93,-3,38,1.45,39,armour);
    if(!brig)portal(b,s,x,z+2.55,w-.13,12.63,1.37);
    if(brig){
        for(let j=0;j<9;j++)b.box(x,10.44-j*.11,z+1.45-j*.27,w*2,.18,.18,j===8?red:armour);
    }
    terminal(set,'bar',-k*10.48,-4.85,.33*k,brig?'VISITS':'MESS');
    kiosk(set,'market',k*(brig?12.42:11.07),brig?-6.34:-5.74,-.36*k,brig?'STORES':'ARMORY');
    const u=x+7.61*k;
    b.at(u,0,4.83,()=>{
        b.box(0,.68,0,1.14,1.37,.85,s.hull,.14);
        b.at(0,1.56,0,()=>board(b,0,0,0,1.02,.66,s.lamp,4),0,-.45);
    },-.4*k);
    anchor(set,'services',u,2.32,4.78);
    // The unmarked door is across from the terminal. The market side
    // needs its low screen space for the service kiosk on narrow phones.
    anchor(set,'den',-k*9.5,1.53,-3.02);
    lights.push({p:[x,9.11,z+4],i:69,r:14,soft:2.73,cool:1});
    return {x,z,w,h:10.34,heading:k*(fort?2.09:brig?2.47:1.89),eye:[k*(fort?3.33:brig?-2.25:-4.21),brig?6.73:fort?2.67:5.41,23.54],aim:[0,4.41,-5.13]};
}

// The cargo and repair tracks lie parallel to the marked departure lane.
// A drydock can move an engine cradle between two gantries. Freight piers
// instead stack sealed pods around the loading end of the crane.
function loading(set){
    const {b,stock:s,lights}=set;
    const yard=s.family==='shipyard',k=s.variant===2?1:-1;
    const x=(yard?3.43:3.64)*k,z=yard?-15.4:-19.21,w=yard?9.12:10.47,h=13.46;
    const crane=yard?P.amberPaint:s.plate;
    for(const a of both){
        const edge=x+a*(w+.55);
        for(let i=0;i<4;i++){
            const dz=z-5.67*i;
            b.box(edge,6.12,dz,.85,12.21,1.14,s.hull);
            b.box(edge,6.42,dz+.64,.39,11.06,.22,crane);
            for(let j=0;j<4;j++)b.box(edge,j*2.52+1.52,dz+.74,.27,.54,.11,s.lamp);
            b.rod([edge,10.43,dz],[x+a*5.2,13.07,dz],.35,s.plate,6);
        }
        b.box(edge,1.4,z-9,1.13,.46,25,crane);
        b.box(edge,11.56,z-9,1.03,.67,25,s.rib);
        const u=16.33*a;
        for(const v of [-10.54,1.57]){
            b.box(u,6.22,v,.81,12.44,1.39,s.rib);
            b.box(u,7.58,v+.78,.71,8.29,.34,crane);
        }
        b.box(u,11.96,-4.71,.96,1.13,18.42,crane);
    }
    portal(b,s,x,z,w,h,1.16);
    const u=-10.89*k;
    b.box(u,3.54,-8.69,11.34,7.06,5.93,s.hull,.14);
    bank(b,u,5.32,-5.62,10.77,14,s.lamp);
    b.box(u,4.59,-5.07,11.57,.35,1.66,crane);
    rail(b,u,4.8,-4.24,11.36,s.trim);
    for(const a of both)b.box(u+a*4.83,6.99,-5.68,.37,1.56,1.1,crane);
    plaque(b,s.name,u,7.53,-5.18,10.89,1.67,s.lamp,s.rib);
    if(yard){
        bridgeCrane(b,s,0,13.33,-5.61,33.39);
        for(let j=0;j<2;j++)derrick(b,s,-17.84*k,0,-13.7-12*j,1.49,k<0?PI:0);
        for(let i=0;i<3;i++)pipe(b,[[u+3.68-i*.47,7.07,-8.21],[u+3.68-i*.47,10.46,-8.21],
            [u-3.52,10.46,-8.21-i*.52],[u-3.52,7.07,-8.21-i*.52]],.184,i?P.copper:s.plate,2);
    }else{
        for(let j=0;j<2;j++){
            const v=-8.26-j*3.47;
            for(let i=0;i<3;i++)b.at(u+(i-1)*3.37,7.13,v,()=>crate(b,3.25,1.77,3.25,[s.plate,s.trim,s.rib][(i+j)%3],P.iron));
        }
        truss(b,0,12.36,-6.27,33.71,1.71,crane);
        for(const a of both)b.box(5.96*a,11.32,-6.27,5.51,.22,.71,s.lamp);
    }
    for(let i=0;i<(yard?1:3);i++)b.at(14.03*k,0,-7.42-i*4,()=>workBay(b,s,true),-.49*k);
    terminal(set,'bar',-12.31*k,-3.69,k*.32,yard?'CREW':'OFFICE');
    kiosk(set,'market',-6.49*k,-4.38,.13*k,yard?'PARTS':'DEPOT');
    anchor(set,'services',13.49*k,4.43,-4.28);
    lights.push({p:[u,8.21,-1.37],i:56,r:14,soft:2.86},{p:[13.3*k,5.65,-3.69],i:41,r:11,soft:2,cool:1});
    return {x,z,w,h,heading:k*(yard?2.37:1.85),eye:[(yard?5.86:-3.67)*k,yard?6.85:3.58,22.94],aim:[-.2*k,4.37,-4.47]};
}

// A tank farm or furnace column fills one side of the frame. The pipeway
// stays above the tall hangar exit. Ground valves live on the gallery side.
function process(set){
    const {b,stock:s,lights,glow}=set;
    const gas=s.family==='gasworks',k=s.variant===1?-1:1;
    const x=k*3.58,z=gas?-12.72:-17.51,w=gas?8.21:9.94,h=13.15;
    const u=-10.39*k,r=13.86*k;
    for(let i=0;i<3;i++){
        const dx=u+(i-1)*4.41,top=gas?8.03+3.67*(i%2):13.21-i*1.35;
        vessel(b,s,dx,0,-10.51,2.13,top,gas);
        pipe(b,[[dx,top,-10.51],[dx,top+.95,-10.51],[dx,top+1.41,-11.08],[dx,top+1.41,-20.4]],.36,s.rib,1.93);
        for(let a=0;a<2;a++)b.box(dx+(a-.5)*1.21,6.03,-8.4,.22,4.76,.18,a?s.plate:s.trim);
    }
    b.box(u,4.1,-6.82,13.31,8.2,2.06,s.rib);
    for(const a of both)b.box(u+a*5.05,7.24,-5.69,.32,1.62,.52,s.plate);
    plaque(b,s.name,u,7.24,-5.37,11.16,1.84,s.lamp,s.trim);
    b.box(u,4.84,-5.02,13.32,.42,1.84,s.plate);
    rail(b,u,5.06,-4.19,13.03,bronze);
    terminal(set,'bar',-12.45*k,-3.72,k*.41,'SHIFT');
    kiosk(set,'market',-6.69*k,-4.26,.08*k,gas?'FUEL':'ORE');
    b.at(r,0,-7.63,()=>workBay(b,s,true),-.29*k);
    for(let i=0;i<3;i++){
        const dz=-9.2-i*.78,top=11.74+i*.74;
        pipe(b,[[r+k*1.44,.35,dz],[r+k*1.44,top-2.42,dz],[r-k*.83,top,dz],
            [u+1.43*k,top,dz],[u,top-.86,dz],[u,5.22,dz]],.285,i===1?s.trim:P.copper,2.3);
    }
    portal(b,s,x,z,w,h,1.23);
    b.at(r,0,-3.41,()=>{
        b.box(0,.99,0,3.79,1.99,1.11,s.rib,.11);
        for(let j=-1;j<=1;j++){
            gauge(b,j*1.06,1.37,.57,.41);
            b.box(j*1.06,.56,.58,.64,.19,.09,gas?s.lamp:hot);
            dial(b,j*1.06,.49,.79,.33,bronze);
        }
    },-.53*k);
    anchor(set,'services',r,3.45,-2.36);
    glow.add(r,5.1,-4.92,5.8,s.colour,gas?.29:.67,0,2.41);
    lights.push({p:[u,7.41,-1.62],i:57,r:12,soft:2.15},{p:[r,4.87,-4.03],i:gas?33:61,r:11,soft:1.75,cool:gas?1:0});
    return {x,z,w,h,heading:k*(gas?1.98:2.31),eye:[(gas?-5.31:4.7)*k,gas?5.77:3.02,22.65],aim:[-.38*k,4.38,-4.89]};
}
