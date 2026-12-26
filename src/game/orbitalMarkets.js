// Trading areas use the same hull scale and display transforms as the
// arrival deck. The pad is an actual jack beneath the model's keel.
import * as T from 'three';
import {P,pipe,crate,gauge,pendant} from './opusHelixProps.js';
import {K,A,paint} from './opusHelixKit.js';
import {anchor,bank,board,rail,dial,engine,truss,bench} from './stationRooms.js';
import {portPerson as person} from './portPeople.js';
import {plants} from './stockArchitecture.js';
import {plaque,cable,cliff,galleries,vessel,derrick,pod,antenna,torus,bridgeCrane} from './orbitalLandmarks.js';

const both=[-1,1],{PI}=Math,tau=PI*2;
export function* buildExchange(set){
    const shops={'gatehouse-twelve':inspection,blackglass:salvage,cinder:casting,nacre:lab,
        shepherd:beacons,'argent-argent':assembly,'unmoored-assembly':stores,'hushstep-torchwell':pumps};
    yield* shops[set.port](set);
    yield;
    const {lights,interior:d,anchors}=set;
    for(const id of ['commodities','equipment']){
        const {x,z}=anchors[id].position;
        lights.push({p:[x,4.24,z+1.53],i:18.8,r:8,soft:1.55,cool:id==='equipment'?1:0});
    }
    lights.push({p:[-3,5.23,4.78],i:19,r:12,soft:1.94,cool:d.enclosed?1:0},
        {p:[3.54,3.54,3.78],i:13.6,r:9.73,soft:1.68,cool:d.enclosed?0:1});
}

// Lowest keel point within the full radius of the jack, after fitDockHull.
const keelRise={prospector:0,atlas:.1905,vanguard:.2439,mule:0};
function cradle(set,x,z,heading,lift,style){
    const {b,scene,interior:d,shadows,lights}=set;
    const top=lift+keelRise[d.site.shipsForSale.at(-1)]-.0002;
    b.at(x,0,z,()=>{
        if(style==='round'){
            b.cyl(0,0,0,4.52,.23,d.shell,32);
            b.cyl(0,.23,0,4.42,.09,d.lamp,32);
            b.cyl(0,.32,0,4.36,.16,d.trim,32);
            for(let i=0;i<32;i++)b.at(0,.49,0,()=>b.box(0,0,3.98,.31,.023,.47,i%4?d.edge:P.ice,0),i*tau/32);
        }else{
            for(const k of both){
                b.box(1.48*k,.2,0,.76,.41,9.81,P.iron,.083);
                b.box(1.48*k,.44,0,.44,.13,9.81,d.trim);
                for(let j=0;j<9;j++){
                    b.box(1.48*k,.516,j*1.14-4.56,.64,.046,.33,j%2?P.iron:d.lamp);
                    b.box(2.84*k,.012,j*1.39-5.62,.21,.019,.92,d.edge,0);
                }
                b.box(0,.44,k*2.59,3.78,.53,.74,d.edge,.095);
            }
            if(style==='forge'){
                b.box(0,.14,0,4.3,.28,9.63,d.shell);
                for(const k of both)b.box(k*2.19,.17,0,.11,.29,9.11,d.lamp);
            }
        }
        b.box(0,.52,0,4.32,.46,1.52,d.shell,.079);
        b.cyl(0,.73,0,.97,.16,d.edge,12);
        b.cyl(0,.89,0,.62,top-1.04,P.steel,16);
        b.cyl(0,top-.17,0,.68,.17,P.black,16);
        for(const k of both){
            b.rod([k*1.71,.76,0],[k*.45,top-.25,0],.133,P.iron);
            b.rod([k*1.71,.76,0],[k*1.08,(top+.5)*.49,0],.17,d.trim);
        }
    },heading);
    set.display=new T.Object3D();
    set.display.position.set(x,lift,z);set.display.rotation.y=heading;scene.add(set.display);
    anchor(set,'shipyard',x-.61,4.93,z);
    shadows.push([x,0,z,5.48,4.18,.88]);
    lights.push({p:[x,5.11,z+4.62],i:47,r:13,soft:2.16,cool:1});
}

function shelf(b,d,x,z,w,type,rows=3){
    b.at(x,0,z,()=>{
        b.box(0,rows*.52,-.65,w,1.13*rows,.36,d.shell);
        for(let i=0;i<rows;i++){
            const y=.18+i*1.02;
            b.box(0,y,-.04,w,.14,1.13,P.iron);
            b.box(0,y+.021,.53,w,.062,.047,d.edge);
            const n=Math.floor(w/1.26),width=w/n;
            for(let j=0;j<n;j++){
                const u=-w*.5+(j+.5)*width;
                if(type==='med' ||(type==='tools'&&(j+i)%3===0)){
                    for(let q=0;q<3;q++){
                        const p=u+(q-1)*width*.26;
                        b.cyl(p,y+.08,-.06,.139,.56,type==='med'?d.trim:P.iron,8);
                        b.cyl(p,y+.59,-.06,.139,.12,(q+i)%3?d.lamp:P.lamp,8,.079);
                        b.cyl(p,y+.7,-.06,.08,.096,d.edge,8);
                    }
                }else if(type==='tools'&&(j+i)%3===1)engine(b,u,y+.59,-.11,.38,-.47);
                else b.at(u,y+.08,-.04,()=>crate(b,width-.16,.73,.85,(j+i)%3?d.trim:P.iron,d.edge));
            }
        }
        b.box(0,.18+rows*1.02,-.04,w,.14,1.17,d.trim);
        b.box(0,.086+rows*1.02,-.04,w-.24,.058,.084,d.lamp);
        for(const k of both)b.box(k*(w*.5-.02),.52*rows+.1,.44,.139,1.09*rows+.31,.19,P.iron);
    });
}
function workstation(set,id,x,z,yaw=0){
    const {b,interior:d}=set;
    b.at(x,0,z,()=>{
        bench(b,0,0,d.enclosed);
        b.box(0,.84,.69,4.18,.086,.084,d.edge);
        b.box(0,1.14,-.69,4.49,.18,.099,d.shell);
        b.box(0,.994,.68,4.04,.042,.053,d.lamp);
    },yaw);
    anchor(set,id,x,2.77,z);
    set.shadows.push([x,0,z,2.86,1.12,.84]);
}
function stripe(b,d,x,z,w,n){
    b.ghost(()=>{
        for(let i=0;i<n;i++)b.at(x+w*((i+.5)/n-.5),.014,z,()=>b.box(0,0,0,w/n*.52,.016,.45,i%4?d.edge:d.trim,0),-.4);
        for(const k of both)b.box(x,.014,z+.34*k,w,.023,.052,d.trim,0);
    });
}

// One inspection line. Sealed containers enter on steel rollers, clear
// the scanner, then wait next to the scales behind the customs counter.
function* inspection(set){
    const {b,interior:d,glow,lights,shadows}=set;
    set.eye=[-3.52,3.32,14.7];set.target=[.08,2.24,-2.14];
    b.box(0,7.89,0,36,.99,32,d.shell);
    b.box(0,3.82,-8.63,36,8.42,.77,d.shell);
    for(let i=0;i<6;i++){
        const x=-12.11+i*5.39;
        b.box(x,3.67,-7.87,.52,7.89,1.13,d.trim);
        b.box(x,7.24,0,.53,.47,17,d.trim);
        b.box(x,6.91,-2.12,.169,.15,9.54,d.lamp);
        bank(b,x+2.7,5.61,-8.07,4.81,7,P.ice);
    }
    for(const k of both){
        b.box(k*2.25,2.56,-4,.64,5.11,5.71,d.trim,.12);
        b.box(k*2.22,2.56,-1.06,.45,4.41,.18,d.edge);
        b.box(k*1.89,2.37,-2.36,.16,3.23,.31,d.lamp);
        b.box(k*1.72,.71,-1.79,.31,.63,9.71,d.shell);
    }
    b.box(0,4.89,-4,5.37,1.11,5.88,d.trim,.19);
    plaque(b,'CUSTOMS',0,4.93,-1.01,4.61,.91,d.lamp,d.shell);
    for(let i=0;i<26;i++){
        const z=2.91-i*.37;
        b.rod([-1.61,.91,z],[1.61,.91,z],.163,P.steel,8);
    }
    for(let i=0;i<2;i++)b.at(0,1.08,1.58-i*5.98,()=>crate(b,2.47,1.62,2.05,i?d.trim:d.shell,d.edge));
    glow.add(0,3.72,-2.4,4.14,d.colour,.37,0,.47);
    yield;
    shelf(b,d,-6.84,-5.58,6.82,'cargo');
    shelf(b,d,6.81,-5.91,6.24,'tools',4);
    workstation(set,'commodities',-5.91,-1.79,.33);
    workstation(set,'equipment',5.93,-1.18,-.34);
    stripe(b,d,0,4.05,12.4,24);
    for(const k of both)rail(b,k*4.74,0,3.14,4.8,d.edge);
    person(set,'crew',-6.12,-3.18,.49,'read');
    yield;
    person(set,'stock-traffic',-3.69,.13,-2.18,'talk');
    yield;
    person(set,'docker',5.19,-2.98,.17,'talk');
    yield;
    person(set,'drifter',7.16,.85,-2.31,'read');
    lights.push({p:[.18,4.41,-2],i:31.3,r:11,soft:1.88,cool:1});
    shadows.push([0,0,-1.91,2.17,5.11,.77]);
}

// Blackglass. The licensed chandlery occupies a vault blasted through the
// rock. Behind its welded screen sit guns, drives and dismantled hulls.
function* salvage(set){
    const {b,interior:d,lights,shadows,glow}=set;
    set.eye=[-2.77,3.54,14.73];set.target=[.75,2.24,-1.66];
    cliff(b,-7,-4,-7.41,18,19,4.38);
    cliff(b,21,-4,-13.1,14,24,5.78);
    b.box(-6.9,8.22,-.63,18.43,.88,13.4,d.shell);
    for(const x of [-10.8,1.53]){
        b.box(x,3.74,-4.88,.5,7.56,.86,P.iron);
        b.rod([x,4.52,-4.69],[x+(x<0?2.16:-2.16),7.15,-4.69],.31,d.trim,6);
    }
    truss(b,-4.66,7.2,-4.77,13.18,1.11,d.trim);
    for(let i=0;i<3;i++)galleries(b,d,12.41+i*.92,-2+i*4.2,-23-i*1.14,5);
    cable(b,[-9.87,7.22,-4.01],[1.18,6.43,-3.91],2.08,.054);
    cable(b,[1.34,7.24,-4.28],[21.5,10.31,-8],1.22,.056);
    for(let j=0;j<12;j++){
        const t=(j+.33)/12;
        b.ball(-9.87+t*11.05,7.07-.79*t-8.32*t*(1-t),-4.01+.1*t,.083,.162,.083,j%3?P.lamp:d.lamp,7);
    }
    yield;
    shelf(b,d,-6.61,-4.93,6.14,'cargo');
    plaque(b,'FENCE',-6.64,4.11,-4.65,5.04,1.12,d.lamp,d.trim);
    // Customers inspect the salvage still in lifting collars.
    for(let j=0;j<3;j++){
        const x=-2.21+j*1.47;
        engine(b,x,2.81,-4.59,.66,.23*(j-1));
        b.rod([x,3.42,-4.61],[x,6.8,-4.61],.052,P.iron,5);
        b.box(x,3.66,-4.61,.14,.51,.21,d.edge);
    }
    for(let i=0;i<11;i++)b.box(-3.06+i*.43,2.26,-3.29,.032,4.36,.039,P.steel);
    for(let i=0;i<4;i++)b.box(-.92,1.09+i*.89,-3.26,4.52,.038,.053,P.iron);
    b.box(-.93,.61,-3.14,4.61,1.18,.71,d.trim);
    board(b,-.81,1.48,-2.77,2.13,.91,P.teal);
    anchor(set,'equipment',-.68,3.07,-2.8);
    workstation(set,'commodities',-6.06,-1.21,.38);
    yield;
    cradle(set,8.23,-3.42,1.77,1.49,'rails');
    person(set,'drifter',-5.62,-2.73,.46,'offer');
    yield;
    person(set,'docker',-1.11,-1.52,1.84,'read');
    yield;
    person(set,'stock-traffic',-3.19,.79,-1.95,'talk');
    stripe(b,d,6.4,2.86,7.36,20);
    for(const [x,z,r] of [[-8.57,.82,.22],[-7.46,2.25,-.16],[-6.58,2.23,-.33]]){
        b.at(x,0,z,()=>crate(b,1.23,.86,1.02,d.shell,d.edge),r);
        shadows.push([x,0,z,1.21,1,.69]);
    }
    glow.add(-6.61,4.08,-4.16,4.74,0xff4020,.21,0,.37);
    lights.push({p:[-5.94,4.14,-3.01],i:23,r:8,soft:1.55});
}

// Cinder's scales flank a roller line carrying ingots out of the furnace.
function* casting(set){
    const {b,interior:d,glow,lights,shadows}=set;
    set.eye=[.73,4.63,15.48];set.target=[.43,2.42,-2.31];
    for(const [x,z,r,h] of [[-16,-14,5.3,19],[-6.21,-17,4.61,21],[14,-22,5.68,27],[21.3,-17,3.25,17]]){
        vessel(b,d,x,-7,z,r,h);glow.add(x,h*.61-7,z+r,8.81,0xff5516,.41);
    }
    b.box(-6,3.54,-8.88,16,7.14,2.3,d.shell);
    for(let i=0;i<5;i++){
        const x=-10.64+i*2.48;
        b.box(x,2.01,-7.64,2.36,3.81,.49,P.iron);
        b.box(x,3.96,-7.09,2.44,.38,1.62,d.trim);
        for(let j=0;j<3;j++)b.box(x-.61+.61*j,2.47,-7.21,.36,2.19,.29,j?d.lamp:P.flame);
        b.box(x,1.23,-6.93,2.34,.62,.27,P.black);
    }
    for(let i=0;i<3;i++){
        const y=4.77+i*.66;
        pipe(b,[[-12.7,y,-6.98],[-2.81,y,-6.98],[.01,y,-7.67],[.06,y,-16]],.219,i?P.copper:d.trim,2.4);
    }
    yield;
    b.at(-6.47,0,-1.67,()=>{
        b.box(0,.37,0,2.34,.74,12,d.shell);
        for(const k of both)b.box(k*1.14,.86,0,.21,.53,12,d.edge);
        for(let i=0;i<24;i++)b.rod([-1,.85,5.81-i*.49],[1,.85,5.81-i*.49],.183,P.iron,8);
        for(let i=0;i<6;i++)for(const k of both){
            b.at(k*.44,1.056,4.94-i*1.81,()=>{
                b.box(0,.11,0,.73,.22,1.46,i<2?P.steel:P.copper,.06);
                b.box(0,.29,0,.64,.19,1.32,i<2?P.bronze:i<4?d.trim:P.flame,.05);
                b.box(0,.39,0,.33,.03,.44,i<2?P.brass:d.lamp);
            });
        }
    },.15);
    b.box(-3.1,.55,-2.04,2.31,1.12,2.11,d.shell);
    b.box(-3.1,1.17,-2.04,2.54,.15,2.29,P.iron);
    board(b,-3,1.67,-2.1,1.57,.86,d.lamp);
    gauge(b,-3.05,.56,-.92,.34);
    anchor(set,'commodities',-6.18,3.08,-2.05);
    b.box(.44,1.34,-5.24,2.89,2.68,2.44,P.iron);
    engine(b,.59,3.65,-5.19,.92,-.34);
    for(const k of both)b.box(.49+k*1.16,3.24,-5.17,.23,1.86,1.38,d.trim);
    board(b,.44,1.4,-3.99,2.11,1.56,P.teal);
    anchor(set,'equipment',.36,3.28,-2.82);
    shadows.push([-6.52,0,-1.58,2.04,7,.8],[-3.1,0,-2.04,1.64,1.34,.86]);
    yield;
    cradle(set,8.07,-4.43,2.02,1.34,'forge');
    person(set,'docker',-4.26,.51,-1.03,'read');
    yield;
    person(set,'stock-traffic',-.12,-2.38,.54,'talk');
    yield;
    person(set,'crew',1.25,-1.83,-1.53,'listen');
    for(let i=0;i<5;i++)glow.drift(-6.82+i*.29,1.45,-4.81,1.27,0xff7822,.27,.87+i*.09,3.28,.27);
    lights.push({p:[-6.44,2.64,-5.61],i:36.4,r:9,soft:1.8},{p:[.29,5.63,-3.1],i:18.3,r:7,soft:1.48,cool:1});
}

// Sterile receiving and a circular patient-transfer stand at Nacre. The
// non-contact scanner sits inside the observation ring of the medical lab.
function* lab(set){
    const {b,interior:d,shadows,glow,lights}=set;
    set.eye=[-.76,3.98,15.17];set.target=[.77,2.52,-2.61];
    pod(b,d,19,3.74,-32,7.23,true);
    pod(b,d,-16,2.73,-21,6.52);
    pod(b,d,2.95,1.3,-28,3.72,true);
    b.box(0,.68,-10.51,42,1.36,.74,d.trim);
    b.box(0,1.36,-10.24,42,.083,.15,d.lamp);
    for(let i=0;i<8;i++){
        const u=(i-3.5)*5.27;
        b.rod([u,.73,-10.52],[u*1.14,10,-10.72],.21,d.trim,6);
        b.rod([u,.73,-10.27],[u*1.14,10,-10.47],.057,d.edge,5);
    }
    b.box(0,10.47,1,41,1.02,25,d.shell);
    b.at(-5.41,6.58,-3.19,()=>{
        b.lathe(0,0,0,[[4.67,1],[4.72,.24],[5.06,0],[5.57,.14],[5.74,.44],[5.74,1.05]],42,d.trim);
        b.lathe(0,0,0,[[4.79,.15],[5.08,-.02],[5.41,.03]],42,d.lamp);
        for(let i=0;i<6;i++)b.at(0,0,0,()=>b.cyl(0,.46,5.14,.11,3.31,d.trim,10),i*tau/6);
    });
    yield;
    b.cyl(-5.53,0,-5.24,3.59,.48,d.trim,32);
    shelf(b,d,-6.34,-5.16,6.34,'med',4);
    plaque(b,'NACRE',-6.44,5.06,-5.14,6.35,1.24,d.lamp,d.trim);
    for(const [x,z,id] of [[-5.64,-.97,'commodities'],[.01,-2.33,'equipment']]){
        b.lathe(x,0,z,[[1.54,0],[1.68,.22],[1.34,.4],[1.34,.93],[1.94,1.04],[1.94,1.2],[0,1.2]],26,d.trim);
        b.cyl(x,.56,z,1.35,.17,d.edge,28);
        b.cyl(x,1.02,z,1.96,.053,d.lamp,28);
        b.at(x+.42,1.57,z+.42,()=>board(b,0,0,0,1.11,.47,P.teal,5),-.083,-.39);
        anchor(set,id,x,2.91,z);
        shadows.push([x,0,z,2.07,2.01,.71]);
    }
    for(let j=0;j<4;j++)b.at(-6.48+j*.39,1.2,-.92,()=>{
        b.cyl(0,0,0,.142,.34,j%2?P.iron:d.shell,10);
        b.cyl(0,.25,0,.144,.49,j%2?d.lamp:P.lamp,10);
        b.cyl(0,.73,0,.145,.12,d.trim,10);
    });
    for(const k of both){
        b.at(.01,2.54,-2.94,()=>dial(b,0,0,0,1.16+k*.048,k===1?d.lamp:d.edge),-.36);
        b.rod([.52*k,1.18,-2.94],[.52*k,1.63,-2.91],.082,d.shell);
    }
    b.box(.02,1.87,-2.91,1.87,.21,.76,P.iron);
    b.at(-8.41,0,1.26,()=>plants(b,0,.97,0,4.87,{hull:d.trim,lamp:d.lamp,variant:3}),1.16);
    yield;
    cradle(set,9.03,-4.41,2.41,1.31,'round');
    person(set,'stock-traffic',-3.12,-2.24,.18,'carry');
    yield;
    person(set,'crew',-1.67,-.39,.69,'read');
    yield;
    person(set,'drifter',-6.72,1.34,2.72,'talk');
    glow.add(.18,2.37,-2.78,1.57,d.colour,.31);
    lights.push({p:[-5.14,5.7,-3.19],i:23,r:8,soft:2.73,cool:1});
}

function* assembly(set){
    const {b,interior:d,lights,shadows,glow}=set;
    set.eye=[-3.66,4.13,15.39];set.target=[.79,2.64,-1.47];
    torus(b,d,16,.21,-19,34,.082);
    b.box(-6.21,4.13,-9.41,18,8.44,1.35,d.shell);
    b.box(0,10.96,-1,37,1.21,27,d.shell);
    b.box(9.61,.62,-10.24,18.41,1.24,1.54,P.iron);
    rail(b,9.61,1.27,-9.79,18.4,d.edge);
    for(let i=0;i<5;i++){
        const z=4.31-i*3.4;
        b.box(0,10.09,z,34,.71,.67,d.trim);
        b.box(0,9.61,z,25,.15,.28,P.ice);
    }
    for(const x of [-10.91,1.33,16.29]){
        b.box(x,5.12,-6.73,.92,10.24,1.35,d.trim,.12);
        b.box(x,5.04,-6.02,.37,9.27,.14,d.shell);
        b.box(x,5.16,-5.9,.13,7.66,.08,d.lamp);
    }
    bridgeCrane(b,d,2.69,8.63,-6.72,28.6);
    yield;
    plaque(b,'FRAME SHOP',-5.32,6.2,-6.16,9.48,1.37,d.lamp,d.trim);
    shelf(b,d,-7.41,-5.43,5.44,'cargo',4);
    for(let i=0;i<2;i++){
        b.box(-1.7,1.22+i*2.35,-5.06,4.77,2.31,1.43,d.shell);
        b.box(-1.7,1.27+i*2.35,-4.34,4.09,2.11,.28,P.black);
        for(let j=0;j<2;j++){
            const x=-2.7+j*2.03,y=1.19+i*2.35;
            engine(b,x,y,-4.17,.77,.44);
            b.box(x,y-.8,-3.74,1.84,.17,1.68,d.trim);
            b.box(x,y-.77,-2.89,1.42,.079,.053,d.lamp);
        }
    }
    b.box(-.31,.51,-1,3.13,.97,1.83,d.trim,.078);
    b.box(-.31,1.04,-1,3.31,.14,1.98,d.shell);
    b.at(-.31,1.29,-1.02,()=>{
        for(let i=0;i<5;i++){
            b.cyl(0,-1.21+i*.49,0,.19,.3,i%2?P.steel:d.edge,8);
            b.cyl(0,-.96+i*.49,0,.28,.09,P.iron,8);
        }
    },0,0,PI/2);
    b.at(-3.59,0,-1.84,()=>derrick(b,d,0,0,0,.55),-.29);
    anchor(set,'equipment',-.51,2.64,-.87);
    workstation(set,'commodities',-6.67,-1.17,.46);
    yield;
    cradle(set,8.63,-3.87,2.05,1.96,'rails');
    person(set,'docker',-1.64,.52,-2.78,'read');
    yield;
    person(set,'crew',-6.48,-2.81,.19,'offer');
    yield;
    person(set,'stock-traffic',-4.87,1.19,-1.59,'talk');
    stripe(b,d,6.56,2.69,8.68,22);
    glow.add(-.66,2.26,-1.08,1.48,0x39aaff,.38,A.flame);
    shadows.push([-.31,0,-1,2.23,1.38,.79]);
    lights.push({p:[-1.9,3.16,-2.16],i:14,r:6,soft:1.04,cool:1});
}

// Shepherd fits and calibrates the beacons marking the shipping channel.
function* beacons(set){
    const {b,interior:d,lights,shadows,glow}=set;
    set.eye=[2.19,2.38,14.18];set.target=[.01,2.42,-2.61];
    b.box(0,7.53,0,29,.61,21,d.shell);
    b.box(0,.41,-9.17,29,.86,1.05,d.shell);
    for(let i=0;i<7;i++){
        const x=(i-3)*4.14;
        b.rod([x,.69,-9.17],[x*1.17,7.51,-10.51],.17,d.trim,6);
        b.rod([x*1.17,7.51,-10.51],[x,7.05,4.59],.22,d.shell,6);
        b.box(x,6.81,-2.41,.084,.091,6.6,d.lamp);
    }
    b.rod([9.84,-7,-24],[9.84,8,-24],.76,d.shell);
    antenna(b,d,8.48,4.72,-22,5.6,-.99,-.48);
    b.box(-7.31,2.16,-5.27,6.56,4.37,2.4,d.shell,.13);
    shelf(b,d,-7.41,-3.85,6.5,'cargo');
    plaque(b,'FREIGHT',-7.31,3.98,-3.86,5.37,1.04,d.lamp,d.trim);
    workstation(set,'commodities',-6.21,-.31,.43);
    yield;
    // A bronze parabolic reflector on an alignment fixture. Concentric
    // traces show how its focus lines up with the receiver.
    b.cyl(.16,0,-3.62,1.83,.38,P.iron,16);
    b.cyl(.16,.38,-3.62,1.69,.13,d.edge,16);
    b.cyl(.16,.51,-3.62,.49,2.54,d.shell,9);
    antenna(b,d,.11,3.06,-3.39,2.29,-.46,-.26);
    for(let i=0;i<3;i++)b.lathe(.16,.025,-3.62,[[2.07+i*.47,0],[2.12+i*.47,0]],42,i===1?d.lamp:d.trim);
    for(let i=0;i<4;i++){
        const x=3.63+i*1.53;
        b.cyl(x,.08,-3.34,.55,.41,d.shell,8);
        b.cyl(x,.47,-3.34,.32,1.48,d.trim,8);
        b.cyl(x,1.61,-3.34,.38,.42,d.edge,8);
        b.cyl(x,2.02,-3.34,.31,1.16,P.iron,8,.53);
        b.cyl(x,3.19,-3.34,.52,.52,i%2?P.lamp:d.lamp,8);
        b.cyl(x,3.72,-3.34,.54,.24,d.shell,8,.17);
        b.cyl(x,3.94,-3.34,.047,.76,P.steel,7);
        glow.add(x,3.44,-2.96,1.51,i%2?0xffba57:d.colour,.31,A.beacon);
    }
    b.at(5.41,0,-.84,()=>{
        b.box(0,.57,0,3.81,1.15,1.31,d.shell);
        b.box(0,1.16,0,4,.13,1.46,d.trim);
        board(b,0,1.59,0,2.38,.79,P.teal);
        for(const k of both)gauge(b,k*1.09,.65,.71,.31);
    },-.36);
    anchor(set,'equipment',5.49,2.77,-.49);
    shadows.push([.16,0,-3.62,2.41,1.99,.74],[5.41,0,-.84,2.41,1.28,.7]);
    lights.push({p:[.06,5.53,-1.59],i:23.56,r:9,soft:2.24,cool:1});
    person(set,'stock-traffic',-6.14,-1.69,.32,'read');
    yield;
    person(set,'drifter',-2.57,-1,1.03,'point');
    yield;
    person(set,'docker',3.24,.56,2.33,'read');
}

// In the Assembly surplus food and repaired systems are exchanged on
// opposite sides of the former carrier's yellow aircraft tow line.
function* stores(set){
    const {b,interior:d,glow,lights,shadows}=set;
    set.eye=[-1.12,3.16,13.23];set.target=[.22,2.29,-2.51];
    b.box(0,8.23,-.52,31,.81,26,d.shell);
    for(let j=0;j<4;j++)truss(b,0,7.06,4.17-j*4.34,26,1.18,d.trim);
    for(const k of both)b.at(k*10.99,0,-1.23,()=>{
        galleries(b,d,0,3.53,0,4);
        for(let i=0;i<3;i++)plants(b,-5.37+i*4.36,3.93,2.07,2.51,{hull:d.trim,lamp:d.lamp,variant:4+i});
    },-k*PI/2);
    b.box(0,.73,-10.14,25,1.46,.86,d.trim);
    for(let i=0;i<6;i++)b.box(-11.31+i*4.52,3.94,-10.21,.31,7.87,.71,d.shell);
    b.box(0,.013,-1.16,.19,.016,24,d.edge,0);
    for(const k of both)b.box(k*.26,.012,-1.16,.052,.016,24,P.bone,0);
    yield;
    // Zip-up awnings on A-frames, with an old pressure lamp over the scale.
    for(const k of both){
        const x=k*5.61;
        for(const q of both)b.cyl(x+q*2.83,0,-1.52,.083,3.63,P.iron,8);
        for(let i=0;i<10;i++){
            const u=x-2.79+i*.62,p=i%2?d.trim:k>0?P.hullLight:d.edge;
            b.at(u,3.97,-3.18,()=>b.box(0,0,0,.62,.11,4.11,p),0,.28);
            b.box(u,3.17,-1.21,.62,.49,.09,p);
            b.box(u,2.96,-1.16,.61,.038,.03,d.edge);
        }
        b.box(x,3.27,-1.44,5.81,.093,.26,P.lampSoft);
        b.box(x,.46,-1.39,5.49,.92,1.43,d.shell,.073);
        b.box(x,.96,-1.39,5.64,.13,1.52,d.trim);
        b.box(x,.82,-.63,5.37,.063,.078,d.lamp);
        board(b,x,.45,-.59,1.78,.57,k>0?P.teal:P.lamp,5);
        shadows.push([x,0,-1.44,3.17,1.57,.82]);
    }
    for(let i=0;i<4;i++){
        const x=-7.55+i*1.29;
        b.box(x,1.14,-1.36,1.23,.27,1.12,P.oak);
        for(let j=0;j<20;j++){
            const colour=[0xd84827,0xd19332,0x68a032,0x853331][i];
            b.ball(x-.43+(j%5)*.216+b.rand(-.023,.024),1.31+b.rand(0,.082),-1.74+Math.floor(j/5)*.25,.134,.125,.139,paint(colour,K.skin,.35),7);
        }
    }
    plants(b,-5.7,1.69,-4.43,5.21,{hull:d.trim,lamp:P.teal,variant:13});
    plants(b,-5.7,2.83,-4.54,5.21,{hull:d.trim,lamp:P.teal,variant:6});
    b.box(-5.7,1.71,-5.04,5.82,3.51,.49,d.shell);
    shelf(b,d,5.61,-4.17,5.84,'tools');
    engine(b,4.23,1.49,-1.38,.47,-.61);
    for(let j=0;j<3;j++)b.at(5.91+j*.74,1.03,-1.37,()=>crate(b,.63,.54,.84,j%2?P.iron:d.edge));
    anchor(set,'commodities',-5.61,2.72,-1.01);
    anchor(set,'equipment',5.61,2.72,-1.01);
    yield;
    for(let i=0;i<6;i++)pendant(b,.09,4.78,-8+i*2.14,7.37,.32,d.trim);
    glow.add(0,4.76,-1.54,1.81,d.colour,.25);
    for(const [type,x,z,yaw,task] of [['drifter',-5.83,-2.72,.17,'offer'],['docker',4.72,-2.71,-.26,'talk'],
        ['crew',-3.98,.43,-2.62,'read'],['stock-traffic',1.31,-1.47,.69,'carry']]){
        person(set,type,x,z,yaw,task);yield;
    }
    lights.push({p:[-5.71,3.18,-2.46],i:17,r:8,soft:1.88},{p:[4.91,2.79,-2.77],i:17,r:8,soft:1.64,cool:1});
}

// Torchwell is a filling station. A stripped pump and a live pressure line
// occupy the centre of a low-lit shop full of spooled hoses.
function* pumps(set){
    const {b,interior:d,lights,glow,shadows}=set;
    set.eye=[-3.23,3.54,14.18];set.target=[.24,2.39,-1.74];
    for(const [x,z,r,h] of [[-13,-15,4.23,14],[19,-22,5.86,21],[29,-28,6.52,25]])vessel(b,d,x,-6,z,r,h,true);
    rail(b,0,0,-10.51,31,d.edge);
    b.box(-6.43,2.56,-6.76,9.82,5.22,2.97,d.shell,.13);
    b.box(8.81,2.63,-6.81,9.67,5.31,2.77,d.shell,.16);
    for(const k of both)for(let i=0;i<3;i++){
        const x=k*(3.92+i*1.41)+1.08;
        pipe(b,[[x,0,-4.72],[x,5.91,-4.72],[x,6.88,-5.51],[x,6.88,-15]],.37,i%2?d.trim:P.iron,1.58);
        gauge(b,x,3.17,-4.29,.37);
        b.cyl(x,.16,-4.72,.47,.12,d.lamp,9);
    }
    derrick(b,d,1.82,0,-6.13,.96,PI);
    yield;
    for(let i=0;i<5;i++){
        const x=-8.51+1.23*i;
        b.cyl(x,.03,-2.61,.43,2.18,d.trim,10);
        b.cyl(x,1.36,-2.61,.44,.49,d.trim,10);
        b.cyl(x,1.46,-2.61,.45,.32,P.bone,10);
        b.cyl(x,2.19,-2.61,.43,.32,P.steel,10,.21);
        b.cyl(x,2.51,-2.61,.143,.18,d.edge,9);
        b.cyl(x,2.68,-2.61,.21,.091,i%2?P.lamp:d.lamp,9);
    }
    for(const y of [.51,1.92])b.box(-6.07,y,-2.09,6.37,.11,.13,P.iron);
    b.box(-6.05,.48,-.64,4.63,.93,.91,d.shell);
    b.box(-6.05,1.02,-.64,4.71,.19,1.13,d.edge);
    board(b,-5.94,1.59,-.76,2.11,1.02,P.teal);
    for(const k of both)gauge(b,-6.07+k*1.48,.57,-.16,.22);
    anchor(set,'commodities',-6.02,3.34,-1.07);
    for(const x of [3.38,6.17,8.94])b.at(x,1.32,-2.64,()=>{
        b.box(0,-1.18,0,2.34,.27,2.31,P.iron);
        b.rod([0,0,-.96],[0,0,.98],.62,d.shell,14);
        for(let i=0;i<8;i++){
            const z=-.82+i*.224;
            b.at(0,0,z,()=>{
                b.lathe(0,0,0,[[.68,0],[.91,0],[.97,.087],[.91,.163],[.69,.176]],18,i%2?P.black:P.hullDark);
            },0,PI/2);
        }
        for(const k of both)b.rod([0,0,.89*k],[0,0,.99*k],1.13,d.edge,14);
        b.rod([0,0,1.01],[0,0,1.13],.34,P.iron,10);
        for(let j=0;j<6;j++)b.at(0,0,1.04,()=>b.box(.68,0,0,.66,.13,.09,P.iron),0,0,j*tau/6);
    },-.84);
    workstation(set,'equipment',5.14,.12,-.36);
    yield;
    b.at(-.34,0,-.33,()=>{
        b.box(0,.27,0,2,.52,1.84,d.trim,.12);
        b.box(0,.6,0,2.18,.21,1.97,P.iron);
        b.cyl(0,.71,0,.66,.29,d.edge,10);
        b.cyl(0,1,0,.46,.74,d.shell,10);
        b.cyl(0,1.68,0,.58,.21,P.steel,10);
        b.cyl(0,1.91,0,.42,.3,d.trim,10);
        b.rod([-.86,1.36,0],[.86,1.36,0],.28,d.trim,10);
        gauge(b,0,1.38,.49,.33);
    },.29);
    for(let i=0;i<4;i++)glow.drift(-.38+i*.089,2.12,-.31,.84,0xffcb89,.13,.57+.12*i,1.84,.22);
    shadows.push([-.34,0,-.33,1.46,1.41,.84],[-6.08,0,-.94,3.3,1.81,.78]);
    for(const [type,x,z,yaw,task] of [['drifter',-3.35,.49,-1.97,'read'],['docker',-1.87,-.22,.91,'talk'],['stock-traffic',2.24,.59,1.19,'talk']]){
        person(set,type,x,z,yaw,task);yield;
    }
    lights.push({p:[.45,3.76,-.28],i:23.1,r:8,soft:1.75},{p:[.42,6.1,-4.91],i:25,r:13,soft:2.41,cool:1});
}
