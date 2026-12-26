// The same machinery that identifies a base on approach is installed on
// its trading floor. All of these pieces join the static architecture batch.
import {K,paint} from './opusHelixKit.js';
import {P,pipe,crate,gauge,filterBank,seal,guardRail,serviceBridge} from './opusHelixProps.js';
import {anchor,bank,board,rail,dial,truss,bench,engine,dealerLift} from './stationRooms.js';
import {plants,portal,workBay} from './stockArchitecture.js';
import {bridgeCrane,plaque,cable,antenna} from './orbitalLandmarks.js';
import {flyAlong} from './dockHulls.js';
import {portPerson} from './portPeople.js';

const {PI,sin,cos}=Math,both=[-1,1];
const fruit=[0xe9a32d,0xc8482a,0x829e39].map(p=>paint(p,K.cloth,.28));
const rock=[0x56352c,0x685044,0x514f52].map(p=>paint(p,K.rock,.09));
const casing=paint(0xcecfba,K.metal,.37,0,0,.4);
const plans={
    resort:arcade,biosphere:arcade,quarantine:arcade,
    fortress:armory,stockade:armory,garrison:armory,
    'data-relay':instrumentLab,observatory:instrumentLab,
    'trade-port':freight,gasworks:freight,refinery:freight
};

// Some piers were built around the original paired trade counters.
// Keep that compact arrangement on one variant of each hull.
export function localExchange(s){
    const paired={'trade-port':1,gasworks:0,biosphere:1,observatory:0,refinery:2,
        garrison:0,fortress:2,'data-relay':2,stockade:0,quarantine:2,resort:2};
    return s.variant!==paired[s.family]&&plans[s.family];
}

function stall(b,s,x,z,w,elevated){
    const {rib,plate,trim,lamp}=s;
    b.box(x,.49,z,w,.98,1.18,rib,.047);
    b.box(x,1.026,z,w+.14,.105,1.27,plate,.03);
    for(const k of both){
        b.box(x+k*w*.415,.47,z+.62,w*.13,.68,.14,trim,.04);
        for(let i=0;i<4;i++)b.box(x+k*w*.415,.29+.103*i,z+.697,w*.088,.035,.02,P.black);
    }
    board(b,x,.51,z+.625,w*.53,.49,lamp,4);
    b.at(x+.85,1.38,z,()=>board(b,0,0,0,.67,.4,lamp,4),-.34,-.21);
    b.cyl(x+.85,1.05,z,.076,.31,P.steel,7);
    if(elevated){
        for(const k of both)b.box(x+k*w*.46,1.97,z-.32,.125,3.98,.16,trim);
        plaque(b,s.name,x,3.85,z-.32,w+.17,.86,lamp,plate);
    }
}

function roof(b,s){
    b.box(0,8.52,-2.61,30,.63,27,s.hull);
    for(const k of both){
        b.box(k*12.67,4.2,-1,.71,8.45,25,s.rib);
        for(let i=0;i<5;i++){
            const z=4-i*3.48;
            b.box(k*12.15,4.12,z,.48,8.3,.51,s.plate);
            b.rod([k*11.85,4.55,z],[k*8.83,8.1,z],.21,s.trim,6);
        }
    }
}

export function* buildLocalExchange(set,moduleAt,plan){
    const {stock:s,b,lights,shadows}=set;
    const k=(s.seed&2)?-1:1;
    const {trade,gear,eye,aim,clerk=0x5a5965,visitor}=plan(set,k);
    set.eye=eye;
    set.target=aim;
    const [x,z,height]=trade,[u,v,scale]=gear;
    anchor(set,'commodities',x,height,z);
    shadows.push([x,0,z,2.95,1.36,.84]);
    // The operator stays close enough to hand the cargo docket across.
    portPerson(set,'crew',x-.28,z-.98,.07,'offer',{tag:'commodities',dress:{coat:clerk}});
    yield;
    portPerson(set,'stock-traffic',x+.27,z+1.23,2.82,'read');
    yield;
    moduleAt(b,s,u,0,v,scale,k*(s.variant===0?-.47:.32));
    shadows.push([u,0,v,scale*1.14,scale*1.12,.91]);
    anchor(set,'equipment',u,scale*1.86+.68,v);
    anchor(set,'den',.15,1.12,2.21);
    const [xx,zz,yaw]=visitor;
    portPerson(set,'docker',xx,zz,yaw,s.family==='resort'?'watch':'read',{tag:'equipment'});
    lights.push({p:[x,3.54,z+1.27],i:15,r:7.78,soft:1.04},{p:[u,3.86,v+2.42],i:24,r:9.66,soft:1.62,cool:1},
        {p:[-.5,5.92,2.8],i:28,r:11,soft:2.08},{p:[1.82,5.06,-6.11],i:27,r:11.2,soft:2.54,cool:1});
    set.traffic=(t,a)=>flyAlong(a,((t*2.85+33+s.seed%106)%256)-128,7.62,-46,1,0,0,-.24);
}

// A container scale, a slag run or a high-pressure header fills the middle
// of the room. Keep both sales positions out of the loading lane.
function freight(set,k){
    const {b,stock:s,glow,lights}=set;
    const {plate,hull,trim,rib,lamp}=s;
    const ore=s.family==='refinery',gas=s.family==='gasworks';
    const x=k*(gas?6.48:5.86),z=ore?-1.35:gas?-.13:.42;
    const d={shell:hull,edge:ore?P.rust:P.amberPaint,lamp};
    roof(b,s);
    for(const side of both){
        const u=side*7.9;
        b.box(u,4.2,-11.6,9.12,8.44,.52,hull);
        for(let i=0;i<4;i++)bank(b,u,1.41+i*1.36,-11.31,7.72,10,i%3?s.lamp:P.hullLight);
        b.at(side*9.31,0,-6.7,()=>workBay(b,s,false),-side*.63);
    }
    portal(b,s,0,-10.65,3.32,7.21,.55);
    if(gas){
        // A capped distribution manifold with twin insulated pipes.
        for(const side of both){
            b.rod([side*1.54,1.31,-.42],[side*1.54,1.31,-11.78],.81,s.plate,14);
            b.cyl(side*1.54,0,-5.85,1.07,5.03,hull,16);
            b.ball(side*1.54,5.04,-5.85,1.07,.62,1.07,plate,14);
            for(let j=0;j<5;j++)b.cyl(side*1.54,1.21+j*.91,-5.85,1.115,.13,j%2?lamp:trim,14);
            b.at(side*1.54,1.31,-.39,()=>{
                b.lathe(0,-.24,0,[[.68,0],[.96,0],[.96,.28],[.62,.28],[.58,.22],[0,.22]],16,rib);
                for(let i=0;i<10;i++)b.cyl(.81*sin(i*PI*.2),.04,.81*cos(i*PI*.2),.056,.08,plate,6);
            },0,PI/2);
            gauge(b,side*1.54,1.35,-.35,.35);
            pipe(b,[[side*1.54,5.35,-5.85],[side*1.54,6.65,-5.85],[side*5,6.65,-5.85],[side*10,6.65,-5.85]],.256,trim,1.1);
        }
    }else{
        const deck=ore?.77:1.08;
        for(const a of both){
            b.box(a*1.62,deck*.5,-4.41,.23,deck,13.37,hull);
            b.box(a*1.62,deck+.11,-4.41,.26,.25,13.37,trim);
            for(let i=0;i<16;i++)b.box(a*1.62,deck+.243,1.67-i*.82,.17,.036,.36,i%2?lamp:P.black);
        }
        for(let i=0;i<26;i++)b.rod([-1.54,deck,2.1-.52*i],[1.54,deck,2.1-.52*i],.216,P.steel,8);
        if(ore){
            for(let j=0;j<6;j++){
                b.box(0,1.22,1.43-j*1.94,2.89,.44,1.81,P.rust,.064);
                for(let h=0;h<9;h++)b.at((h%3-1)*.84,1.54+b.rand(0,.15),1.43-j*1.94+(Math.floor(h/3)-1)*.47,()=>{
                    b.prism([[-.44,-.15],[-.18,.19],[.24,.25],[.43,.04],[.34,-.22]],.51,rock[(h+j)%3]);
                },b.rand(-.36,.36),0,b.rand(-.28,.28));
            }
            b.box(0,3.56,-8.32,6.76,6.87,1.71,rib);
            b.box(0,3.01,-7.41,4.56,4.2,.23,P.black);
            for(let j=-5;j<=5;j++)b.box(j*.371,3.02,-7.24,.23,3.57,.14,j%2?P.flame:lamp);
            for(const a of both)pipe(b,[[a*2.72,.1,-6.76],[a*2.72,4.71,-6.76],[a*4.68,6.65,-6.76],[a*4.68,8.51,-6.76]],.39,P.copper,1.62);
            glow.add(0,3.36,-6.94,4.88,0xff5818,.74);
            lights.push({p:[0,3.29,-6.84],i:32,r:9.71,soft:1.6});
        }else{
            for(let j=0;j<3;j++)b.at(0,1.31,.61-j*4.27,()=>crate(b,2.62,1.62,2.41,[plate,hull,trim][j],rib));
            bridgeCrane(b,d,0,6.89,-4.86,23.53);
            for(const a of both)b.box(a*11.79,6.36,-1.62,.85,.85,19,trim);
        }
    }
    stall(b,s,x,z,4.75,true);
    for(let i=0;i<3;i++)b.at(x+(i-1)*1.32,0,z-2.95,()=>{
        for(let j=0;j<2+i%2;j++)b.at(0,j*1.09,0,()=>crate(b,1.31,1.08,1.2,i%2?rib:plate,trim));
    });
    rail(b,-5.52*k,.03,.77,4.45,trim);
    plaque(b,s.label,-5.63*k,4.56,-5.72,4.54,.9,lamp,s.plate);
    for(const a of both)b.box(-5.63*k+a*2.09,2.16,-5.8,.23,4.55,.29,s.rib);
    return {trade:[x,z,2.61],gear:[-5.51*k,-2.32,1.92],eye:[(ore?-2.38:gas?3.43:-3.24)*k,ore?3.85:gas?2.54:4.71,15.91],
        aim:[0,2.48,-3.49],visitor:[-3.82*k,1.43,-2.61*k],clerk:0x735138};
}

// Clerestory arcades host gardens, clean rooms and resort shops.
function arcade(set,k){
    const {b,stock:s,lights}=set;
    const clinic=s.family==='quarantine',grow=s.family==='biosphere';
    const x=5.07*k,z=grow?-.9:-1.84;
    const edge=clinic?casing:grow?s.plate:P.brass;
    for(let i=0;i<5;i++){
        const depth=4.2-i*3.08;
        const arc=[];
        for(let j=0;j<=16;j++){
            const t=PI*j/16;
            arc.push([11.94*cos(t),1.53+6.32*sin(t),depth]);
        }
        b.tube(arc,.42,8,edge);
        b.tube(arc.map(([x,y,z])=>[x,y-.35,z+.11]),.081,6,s.lamp);
        for(const a of both)b.box(11.94*a,.87,depth,.77,1.71,.66,s.rib);
    }
    for(const a of both){
        b.box(a*11.88,1.14,-3,.86,2.38,22,s.hull);
        b.box(a*6.82,1.14,-9.6,9.44,2.38,.67,s.rib);
        rail(b,a*6.82,2.36,-9.31,9.32,edge);
        for(let i=0;i<4;i++){
            const u=a*(3.25+2.25*i);
            b.box(u,2.98,-9.6,.096,6.17,.16,edge);
        }
    }
    stall(b,s,x,z,4.52,false);
    if(clinic){
        for(const a of both){
            b.box(a*1.49,3.54,-4.41,.63,7.14,1.38,casing,.08);
            b.box(a*1.23,2.56,-3.69,.13,4.33,.16,s.lamp);
        }
        b.box(0,5.51,-4.42,3.41,1.65,1.34,casing,.11);
        for(const [w,h] of [[.28,1.27],[1.27,.28]])b.box(0,5.5,-3.73,w,h,.14,s.lamp);
        for(let j=0;j<3;j++){
            const zz=-5.15-j*1.54;
            for(const a of both)b.box(a*1.37,2.24,zz,.12,4.57,.14,s.trim);
            b.box(0,4.57,zz,2.86,.14,.12,s.lamp);
            b.box(0,.026,zz,2.86,.044,.18,s.lamp);
        }
        for(let i=-2;i<=2;i++)for(let j=0;j<4;j++){
            b.box(x+.943*i,.48+j*.96,z-2.37,.91,.94,.71,casing,.04);
            b.box(x+.943*i,.57+j*.96,z-1.97,.59,.19,.093,s.rib);
            b.box(x+.943*i,.57+j*.96,z-1.92,.41,.068,.046,s.lamp);
        }
        for(let j=0;j<4;j++)b.cyl(x-1.66+j*.34,1.09,z,.14,.34,s.trim,12);
    }else if(grow){
        // Rack crops climb the walls. The two tables display graded fruit.
        for(const a of both){
            b.at(9.2*a,0,-3.13,()=>{
                for(let j=0;j<4;j++)plants(b,0,.54+j*1.12,0,4.43,s);
                for(const dx of [-2.27,2.27])b.box(dx,2.22,0,.17,4.46,.86,s.plate);
            },-a*.86);
            for(const side of both)b.box(3.65*a+side*2.51,1.85,-7.42,.14,3.74,.47,s.plate);
            for(let j=0;j<3;j++)plants(b,3.65*a,.72+j*1.43,-7.42,5.16,s);
        }
        for(let i=-1;i<=1;i++){
            b.box(x+1.23*i,1.16,z+.13,1.09,.18,.81,P.oak,.025);
            for(let j=0;j<12;j++)b.ball(x+1.23*i+((j%4)-1.5)*.24,1.29+.036*(j%3),z-.13+Math.floor(j/4)*.24,.125,.11,.13,fruit[i+1],6);
        }
        for(let j=0;j<3;j++)plants(b,0,1.2+1.51*j,-6.76,1.89,s);
        b.box(0,2.71,-7.14,1.12,5.43,.41,s.plate);
        lights.push({p:[0,3,-4.35],i:11,r:5.97,soft:.79});
    }else{
        // A suspension crown over the inlaid floor of the rotunda.
        for(const r of [2.4,2.98,3.6]){
            b.lathe(0,r+2.65,-4.57,[[r,0],[r,.16],[r-.16,.16],[r-.16,.1],[r,0]],42,P.brass);
            b.lathe(0,r+2.63,-4.57,[[r,.04],[r-.1,.04],[r-.1,0],[r,0]],42,s.lamp);
            b.lathe(0,.01,-4.57,[[r,0],[r-.095,0]],42,edge);
        }
        for(let j=0;j<8;j++){
            const a=j*PI*.25;
            b.rod([cos(a)*2.34,5.01,-4.57+sin(a)*2.34],[cos(a)*3.79,7.53,-4.57+sin(a)*3.79],.036,edge,5);
        }
        for(const a of both)plants(b,a*6.21,.56,-6.52,6.75,s);
        for(let i=-1;i<=1;i++){
            const cx=x+i*1.28;
            b.cyl(cx,.02,z-2.56,.52,1.41,s.rib,13);
            b.cyl(cx,1.43,z-2.56,.57,.07,s.lamp,13);
            b.at(cx,1.97,z-2.56,()=>seal(b,0,0,0,.48,i?'star':'trade',P.brass),i*.36);
        }
    }
    plaque(b,s.name,x,4.26,z-2.12,5.11,.88,s.lamp,edge);
    for(const a of both)b.box(x+2.39*a,2.06,z-2.25,.126,4.12,.14,edge);
    const gear=-5.04*k;
    for(const radius of [1.95,2.27])b.lathe(gear,.011,-1.53,[[radius,0],[radius-.082,0]],26,s.trim);
    return {trade:[x,z,2.58],gear:[gear,-1.53,1.93],
        eye:[k*(clinic?-.57:grow?3.42:-2.76),clinic?2.36:grow?3.57:2.68,15.59],aim:[0,2.64,-2.61],
        clerk:clinic?0xcbd1d9:grow?0x4a6950:0x865241,visitor:[-2.51*k,-.05,-1.8*k]};
}

function instrumentLab(set,k){
    const {b,stock:s}=set;
    const relay=s.family==='data-relay',x=5.83*k,z=relay?.08:-.91;
    roof(b,s);
    // Bay is deliberately open to the starfield, with the calibration
    // target beyond the plane of the glass.
    for(const a of both){
        b.box(8.13*a,3.85,-8.56,7.21,7.74,.65,s.hull);
        for(let j=0;j<4;j++){
            const u=a*(5.2+j*1.45);
            b.box(u,3.58,-8.02,1.33,7.08,.41,s.rib);
            for(let i=0;i<12;i++){
                b.box(u,.65+i*.527,-7.77,1.12,.36,.15,P.black);
                b.box(u+.22,.64+i*.527,-7.68,.56,.11,.081,i%4?s.lamp:P.hullLight);
            }
        }
        cable(b,[a*4.68,6.94,-7.82],[a*8.46,7.96,1.5],1.61,.12,s.trim);
    }
    b.box(0,.41,-8.57,9.68,.82,.71,s.rib);
    portal(b,s,0,-8.23,4.33,7.93,.74);
    if(relay){
        antenna(b,{shell:s.rib,edge:s.trim,lamp:s.lamp},1.42,4.11,-19,4.53,-.76,-.31);
        b.box(1.48,1.74,-20,1.31,4.3,1.98,s.plate,.12);
        for(const a of both)b.box(x+2.18*a,1.66,-4.31,.17,3.37,.35,s.plate);
        for(let j=-1;j<2;j++)board(b,x+j*1.58,2.12,-4.11,1.43,2.93,s.lamp,12);
    }else{
        for(let j=0;j<4;j++){
            const r=3.41-j*.52;
            b.at(0,3.79,-7.64,()=>dial(b,0,0,0,r,j%2?s.lamp:s.plate,5.1,j*1.81),j*.39,.3,j*.27);
        }
        b.at(0,2.58,-6.66,()=>{
            for(let i=-3;i<=3;i++)b.box(i*.52,.24+cos(1.2*i)*.21,0,.42,.087,.17,s.lamp);
            b.box(0,-.17,0,4.66,.25,.71,s.rib);
            for(const a of both)b.box(a*2.18,-1.41,0,.16,2.39,.18,s.plate);
        });
    }
    stall(b,s,x,z,4.4,true);
    for(let i=0;i<4;i++)b.at(x+(i-1.5)*1.21,.02,z-2.84,()=>crate(b,1.21,1.18,1.16,i%2?s.rib:s.plate,s.trim));
    b.box(0,.12,-4.63,2.83,.24,7.36,s.rib);
    for(const a of both)rail(b,a*1.45,.17,-4.65,.33,s.lamp);
    return {trade:[x,z,2.51],gear:[-5.01*k,-1.49,2.31],eye:[(relay?1.32:-3.67)*k,relay?2.83:3.88,15.03],
        aim:[0,2.55,-4.43],visitor:[-2.41*k,-.09,-1.94*k],clerk:0x3c4871};
}

function armory(set,k){
    const {b,stock:s}=set;
    const prison=s.family==='stockade',fort=s.family==='fortress';
    const x=k*5.61,z=fort?-2.93:-1.44;
    roof(b,s);
    for(let i=0;i<4;i++){
        const depth=3.62-i*3.81;
        for(const a of both){
            b.box(a*10.64,3.31,depth,1.04,6.84,1.17,s.plate,.072);
            b.rod([10.65*a,5.85,depth],[7.54*a,7.72,depth],.52,s.trim,6);
        }
        truss(b,0,7.62,depth,21.81,1,s.rib);
        for(let j=-1;j<=1;j++)b.box(j*6.71,7.07,depth,4.55,.09,.43,s.lamp);
    }
    b.box(0,4.27,-10.71,24.83,8.56,.78,s.rib);
    b.box(0,3.18,-10.29,6.66,6.24,.41,P.black);
    for(let i=0;i<14;i++){
        if(prison)b.box((i-6.5)*.434,3.12,-9.95,.147,6.18,.22,s.plate);
        else b.box(0,6.03-i*.431,-9.95,6.11,.396,.27,i===8?s.trim:s.hull);
    }
    for(const a of both){
        b.box(a*3.32,3.16,-9.95,.26,6.38,.53,s.trim);
        b.box(a*3.32,3.16,-9.67,.074,5.71,.09,s.lamp);
        b.at(a*8.46,0,-6.77,()=>workBay(b,s,false),-a*.62);
    }
    filterBank(b,0,6.64,-10.08,6.5,8,s.plate,s.lamp);
    for(let i=0;i<6;i++)b.at((i%2?.84:-.84),0,-5.27+Math.floor(i/2)*1.37,()=>{
        crate(b,1.44,1.12,1.28,i%2?s.plate:s.hull,s.trim);
        if(fort)crateStack(b,s);
    });
    stall(b,s,x,z,4.62,true);
    for(let i=0;i<12;i++){
        const u=(i-5.5)*.363;
        b.box(x+u,2.13,z-.34,.038,2.12,.075,s.plate);
        if(i%3===0)b.box(x+u,.52,z+.65,.066,.61,.087,s.trim);
    }
    rail(b,-5.55*k,.02,1.06,5.14,s.plate);
    return {trade:[x,z,2.51],gear:[-5.55*k,-1.62,fort?2.28:1.84],eye:[k*(prison?-.16:fort?3.25:-2.98),fort?4.7:prison?2.43:3.3,16],
        aim:[0,2.61,-2.84],visitor:[-2.39*k,.2,-1.93*k],clerk:0x35485d};
}
function crateStack(b,s){
    b.at(0,1.13,0,()=>crate(b,1.31,.71,1.19,s.rib,s.plate));
}

// The six yards use three kinds of service floor. Each is built around
// the actual keel and wingspan of the last ship in that yard's catalogue.
const yards={
    'anvil-anvil-assembly-yard':{x:0,z:-2.11,angle:-1.19,eye:[-2.37,4.76,16.91],rig:'forge',warm:0xff7526,cool:0x6daeff},
    'sawline-depot':{x:7.54,z:-1.42,angle:-.83,eye:[-1.42,3.55,16.23],rig:'frames',warm:0xffbe6e,cool:0x74abae},
    'keelworks-keelworks-yard':{x:7.42,z:-1.56,angle:-1.21,eye:[2.68,5.51,16.48],rig:'spine',warm:0xffb94d,cool:0x648cff},
    'injector-bank':{x:7.56,z:-1.58,angle:-1.06,eye:[-1.32,4.54,16.52],rig:'drives',warm:0xff8254,cool:0x42caff},
    'keelworks-twinlift-drydock':{x:-7.38,z:-1.55,angle:1.04,eye:[1.21,3.31,16.74],rig:'double',warm:0xc0e2f9,cool:0x7895f0},
    'rivet-yard':{x:-7.62,z:-1.78,angle:1.17,eye:[-3.68,5.56,16.27],rig:'rivets',warm:0xff9f37,cool:0xcd7553}
};

function machinery(set,plan){
    const {b,stock:s}=set;
    const {x,rig}=plan;
    const k=x<0?-1:1;
    b.box(0,10.92,-1,36,1.39,32,s.hull);
    for(const a of both){
        b.box(a*16.84,5.18,0,1.73,10.78,27,s.rib);
        for(let i=0;i<6;i++)b.box(a*15.54,5.03,5.5-i*3.64,.94,10.52,.68,s.plate);
        for(const y of [5.26,6.18,7.1])bank(b,a*9.38,y,-14,12.38,16,y===6.18?s.lamp:P.ice);
        b.box(a*9.38,3.72,-14.62,13,7.78,1.11,s.hull);
    }
    for(let i=0;i<4;i++){
        const z=4.31-i*5.18;
        truss(b,0,9.12,z,32.39,1.85,s.plate);
        for(const a of both)b.box(7.84*a,8.05,z,7.69,.13,.28,s.lamp);
    }
    if(rig==='forge'){
        for(let i=0;i<3;i++){
            const dz=-9.74-i*2.18;
            b.at(0,1.47,dz,()=>{
                b.lathe(0,0,0,[[6.68,-.46],[7.81,-.44],[7.8,.34],[6.68,.36],[6.68,-.46]],44,i===1?s.rib:s.plate);
                b.lathe(0,.37,0,[[6.84,0],[7.01,0]],44,s.lamp);
            },0,PI/2);
            for(const a of both)b.box(a*7.42,1.46,dz,1.37,2.9,1.57,s.trim);
        }
        for(const a of both)b.at(a*11.91,0,-6.86,()=>workBay(b,s,true),-.42*a);
        for(const a of both)b.rod([a*3.48,7.64,-8.87],[a*3.48,10.39,-8.87],.105,s.trim);
        plaque(b,s.name,0,7.27,-8.71,7.91,1.82,s.lamp,s.rib);
        set.glow.add(0,6.59,-8.66,6.58,s.colour,.37,0,.4);
    }else if(rig==='double'||rig==='frames'){
        for(let i=0;i<(rig==='double'?2:1);i++){
            const z=-8.94-i*2.74;
            serviceBridge(b,x,z,12.92,7.38,i?s.plate:P.amberPaint,s.lamp);
            for(const a of both)cable(b,[x+a*6,7.31,z],[x+a*1.14,7.31,z],.39,.06,P.black);
        }
        if(rig==='double'){
            // The Mule sits diagonally on the pad. Both hoist columns
            // retract behind its stern, with only the upper arms over it.
            for(const a of both)b.at(x+a*4.85,0,-7.51,()=>{
                b.box(0,5.51,0,1.14,6.21,1.18,s.rib);
                b.box(0,9.32,0,.84,2.06,1.04,s.plate);
                b.box(0,5.89,.69,.47,4.36,.28,P.amberPaint);
                for(let j=0;j<7;j++)b.at(0,4.11+j*.56,.86,()=>b.box(0,0,0,.49,.21,.08,P.black),0,0,-.36*a);
                b.box(0,6.96,3.8,.86,1.43,7.83,s.trim);
                for(const bight of both)b.rod([bight*.27,6.24,7.36],[bight*.27,5.67,7.36],.071,P.steel);
                b.box(0,5.69,7.36,1.16,.22,.52,s.lamp);
            });
        }
        if(rig==='frames'){
            for(let i=0;i<4;i++)b.at(-8.57,2.21,-7.76-i*1.45,()=>{
                b.tube([[-4.12,-2.23,0],[-4.12,3,0],[-2.81,5.21,0],[2.78,5.21,0],[4.12,3,0],[4.12,-2.23,0]],.28,7,i%2?s.rib:s.trim);
            });
        }
        plaque(b,s.name,-k*4.38,5.57,-6.31,10.3,1.84,s.lamp,s.plate);
        for(const a of both)b.box(-k*4.38+a*4.97,2.78,-6.58,.33,5.56,.36,s.trim);
    }else{
        // Engines under test, exposed ribbed members, or a full-height
        // assembly jig. All heavy equipment stands behind the ship.
        if(rig==='drives'){
            // The Lancer's aft wing sweeps back to -7.57 m. Recess
            // the entire test stand, including the nozzle extensions.
            b.box(0,3.26,-11.01,26,6.53,1.21,s.rib);
            for(let j=-3;j<=3;j++){
                const dx=j*3.7;
                engine(b,dx,3.95,-9.96,1.47,-.065*j);
                for(const a of both)pipe(b,[[dx+a*1.2,0,-9.36],[dx+a*1.2,2.21,-9.36],[dx,3.74,-9.84]],.16,P.copper);
            }
        }else if(rig==='spine'){
            b.box(1.34,4.83,-9.04,28,.74,2.34,s.rib);
            rail(b,1.34,5.21,-7.96,27.42,s.trim);
            for(let i=0;i<8;i++){
                const dx=-13.41+i*3.73;
                b.box(dx,4.26,-9.41,.63,8.63,.69,s.plate);
                b.rod([dx,.38,-9.49],[dx+3.46,4.71,-9.49],.24,s.trim,6);
                b.box(dx,4.82,-7.834,2.53,.1,.09,s.lamp);
            }
        }else{
            for(let i=0;i<3;i++)b.at(x,2.45,-8.93-i*1.69,()=>{
                for(let j=-7;j<=7;j++)b.at(0,0,0,()=>{
                    b.box(0,5.61,0,1.37,.52,1.49,i===1?s.trim:s.plate);
                    b.box(0,5.34,.01,.98,.14,.4,j%3?P.black:s.lamp);
                    b.cyl(0,5.18,0,.21,.23,P.steel);
                },0,0,j*.252);
            });
            for(const a of both)b.box(x+5.42*a,.77,-10.67,1.4,1.54,5.39,s.rib);
        }
        plaque(b,s.name,-k*4.25,6.42,-6.63,10.01,1.73,s.lamp,s.plate);
        for(const a of both)b.box(-k*4.25+a*3.89,8.48,-6.8,.24,3.78,.35,s.trim);
    }
}

export function* shipSales(set){
    const {b,lights,shadows,stock:s}=set;
    const plan=yards[set.port]??yards['anvil-anvil-assembly-yard'];
    const {x,z,angle,eye,rig}=plan,k=Math.sign(x);
    const baseLight=s.light;
    s.light=u=>{
        baseLight(u);
        u.uWarm.value.setHex(plan.warm);
        u.uCool.value.setHex(plan.cool);
    };
    set.eye=eye;
    set.target=[k*.94,2.84,-2.38];
    machinery(set,plan);
    yield;
    dealerLift(set,x,z,angle);
    guardRail(b,x,3.67,6.43,s.trim);
    anchor(set,'shipyard',x-k*.89,5.61,z);
    for(const a of both){
        for(let i=0;i<10;i++)b.at(x+a*3.5,.018,2.76-i*.74,()=>b.box(0,0,0,.47,.02,.22,i%3?s.trim:s.lamp),-.62*a);
        b.box(x+a*2.86,.015,z,.09,.015,8.24,P.bone);
    }
    const tx=k?-k*6.79:-8.48,tz=k?-.64:-.78;
    stall(b,s,tx,tz,4.32,false);
    shadows.push([tx,0,tz,2.65,1.47,.85]);
    if(rig==='rivets'||rig==='drives'){
        // Tank outlets join a common header, then drop below the deck.
        pipe(b,[[tx-1.6,0,tz-6.94],[tx-1.6,4.16,tz-6.94],[tx+1.6,4.16,tz-6.94],[tx+1.6,0,tz-6.94]],.13,s.rib);
        for(let i=-1;i<=1;i++)b.at(tx+i*1.59,0,tz-3.48,()=>{
            b.cyl(0,0,0,.71,2.77,s.plate,14);
            b.cyl(0,2.76,0,.71,.43,P.steel,14,.32);
            b.cyl(0,3.16,0,.32,.25,s.hull,14);
            for(const y of [.35,1.31,2.45])b.cyl(0,y,0,.73,.11,y===2.45?s.lamp:s.rib,14);
            pipe(b,[[0,3.39,0],[0,4.16,0],[0,4.16,-3.46]],.073,P.copper);
        });
    }else if(rig==='double'||rig==='spine'){
        b.box(tx,2.23,tz-3.87,5.54,4.47,.56,s.rib);
        for(let i=0;i<3;i++){
            const y=.86+i*1.29;
            for(let j=0;j<5;j++)b.at(tx+(j-2)*1.02,y-.45,tz-3.24,()=>crate(b,.97,.95,.73,(i+j)%3?s.plate:s.trim,s.hull));
            b.box(tx,y-.51,tz-3.24,5.41,.11,1.14,s.hull);
            b.box(tx,y-.5,tz-2.65,5.02,.067,.12,i===1?s.lamp:P.steel);
        }
    }else for(let i=0;i<3;i++)b.at(tx+(i-1)*1.45,0,tz-3.17,()=>{
        for(let j=0;j<2+(i+s.variant)%2;j++)b.at(0,j*1.09,0,()=>crate(b,1.38,1.08,1.56,i%2?s.plate:s.hull,s.rib));
    });
    anchor(set,'commodities',tx,2.42,tz);
    portPerson(set,'crew',tx-.28,tz-1.03,.22,'offer',{tag:'commodities'});
    yield;
    portPerson(set,'stock-traffic',tx+.65,tz+1.46,2.82,'read');
    yield;
    const ux=k?-k*.47:8.66,uz=k?-2.28:-.3;
    bench(b,ux,uz,true);
    s.table(set,ux,uz);
    shadows.push([ux,0,uz,2.46,1.31,.86]);
    anchor(set,'equipment',ux,3.18,uz);
    portPerson(set,'docker',ux-1.38*(k||1),uz+1.36,2.5*(k||1),'watch',{tag:'equipment'});
    anchor(set,'den',-.13,1.07,3.03);
    lights.push({p:[x,7.18,z+2.86],i:57,r:12,soft:2.41,cool:1},{p:[x,6.31,-7.62],i:46,r:13,soft:2.1},
        {p:[tx,4.53,tz+1.45],i:31,r:9.11,soft:1.25},{p:[ux,5.14,uz+2.38],i:32,r:9,soft:1.82,cool:1},
        {p:[0,6.1,-3.39],i:38,r:12,soft:2.63});
    set.traffic=(t,a)=>flyAlong(a,((t*2.45+112+s.seed%23)%256)-128,5.41,-52,1,0,0,.29);
}
