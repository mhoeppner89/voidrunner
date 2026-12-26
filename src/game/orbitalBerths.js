// The last 64 m of approach are part of the room. Keep every gantry,
// first-floor gallery and hose outside the swept envelope of the ship.
import {K,A,paint} from './opusHelixKit.js';
import {P,pipe,crate,filterBank} from './opusHelixProps.js';
import {anchor,berth,board,bank,rail,engine,entrance,truss} from './stationRooms.js';
import {plants} from './stockArchitecture.js';
import {berthCrew} from './dockCrowd.js';
import {visit} from './helixMotion.js';
import {plaque,cable,cliff,galleries,vessel,derrick,pod,antenna,torus,bridgeCrane} from './orbitalLandmarks.js';

import {apron,chasing} from './portApron.js';
const {PI}=Math,both=[-1,1];
const glass=paint(0x235882,K.glass,.52,.62);
const yellow=paint(0xffcb50,K.glow,.4,1.56);
// x, park heading, eye and aim are in deck coordinates. The two sides of
// each flight strip remain accessible during a ship change.
const docks={
    'gatehouse-twelve':[3.98,2.14,[-4.8,4.35,22],[0,4.2,-4],customs],
    blackglass:[-3.83,-2.14,[4.7,3.8,22],[0,4.46,-2],cut],
    cinder:[4.13,-.78,[4.6,6.32,22.4],[.18,4.62,-4.7],foundry],
    nacre:[-3.49,2.53,[-4.7,5.51,22.4],[-.18,4.15,-3.5],campus],
    shepherd:[3.27,2.07,[-4.8,3.26,23.3],[.08,4.4,-5.7],relay],
    'argent-argent':[-4.04,2.23,[4.7,5.22,22.4],[.1,4.26,-5.4],shipyard],
    'unmoored-assembly':[3.62,2.12,[1.5,3.79,22.4],[0,4.08,-5.3],carrier],
    'hushstep-torchwell':[-3.6,-2.32,[-3.83,6.27,22.2],[0,4.34,-3.6],fuel]
};

// Each gateway aligns with a walkable path beside the ship. On the high
// side of the berth the consoles are staffed from the recessed walkway.
function access(set,id,x,z,yaw,label){
    const {b,interior:d}=set;
    entrance(b,x,z,yaw,d.shell,d.trim,d.lamp);
    b.at(x,0,z,()=>{
        plaque(b,label,0,3.82,.94,4.37,.86,d.lamp,d.edge);
        b.box(0,.014,2.1,3.58,.018,.11,d.edge,0);
        for(let i=0;i<8;i++)b.box(i*.46-1.6,.017,2.49,.21,.012,.37,d.trim,0);
    },yaw);
    anchor(set,id,x,4.52,z+.44);
    set.glow.add(x,3.33,z+.97,2.53,d.colour,.25,0,.41);
    set.lights.push({p:[x,4.3,z+1.67],i:26,r:9,soft:1.75,cool:id==='bar'?0:1});
}

function service(set,x,z,kind){
    const {b,interior:d,shadows}=set;
    const k=Math.sign(x);
    b.at(x,0,z,()=>{
        b.box(0,.3,0,4.1,.6,3.08,d.shell,.08);
        for(const dx of both){
            b.box(dx*1.9,1.78,-.31,.27,2.58,2.44,P.iron);
            b.box(dx*1.9,1.58,.97,.15,1.75,.15,d.edge);
        }
        if(kind==='pump')filterBank(b,0,1.63,-.44,3.4,3,d.trim,d.lamp);
        else if(kind==='cargo'){
            b.at(0,.6,-.13,()=>crate(b,3.3,1.8,1.73,d.trim,d.edge));
            b.at(-.35,2.42,-.19,()=>crate(b,1.97,.78,1.38,d.shell,d.edge));
        }else engine(b,.05,1.61,-.04,.94,k*.25);
        b.box(0,3.05,-.32,4.09,.29,2.57,d.trim);
        b.box(0,2.89,.94,2.91,.068,.13,d.lamp);
        board(b,k*1.26,1.19,1.43,.97,1.68,d.lamp);
        for(const dx of both)b.box(dx*1.65,.3,1.59,.43,.13,.12,d.lamp);
    },-k*.43);
    shadows.push([x,0,z,2.9,2.1,.77]);
    set.lights.push({p:[x,3.7,z+1.66],i:22,r:9,soft:1.2,cool:1});
    anchor(set,'services',x,3.55,z+.64);
}

// Gatehouse's ochre lintel and two matching gantries form an inspection
// tunnel. The gate number is a painted stencil, legible from the apron.
function gateCode(b,x,y,z,s,p){
    b.at(x,y,z,()=>{
        for(const [u,v,w,h] of [[-.67,0,.22,1.4],[-.8,.56,.45,.22],[.36,.61,.94,.22],[.72,.29,.22,.52],[.36,0,.95,.21],[0,-.3,.22,.54],[.39,-.61,1.04,.22]])
            b.box(u,v,0,w,h,.066,p,0);
    },0,0,0,s);
}
function* customs(set,x){
    const {b,glow,interior:d}=set;
    b.box(0,14,2,40,1.77,42,d.shell);
    for(const k of both){
        b.box(k*17,6.6,-2,2,13.2,38,d.shell);
        b.box(x+k*11.94,6.4,-14,8.52,13,3.4,d.shell,.15);
        for(let j=0;j<4;j++){
            const z=-9.2+j*5.1;
            b.box(k*15.8,6.6,z,.74,12,1,d.trim);
            b.box(k*10.4,12.96,z,12,.37,.45,d.edge);
            b.box(k*11.2,12.72,z,5.5,.1,.15,P.ice);
        }
        for(const z of [-25.4,-18,-11]){
            const u=x+k*7.31;
            b.box(u,5.6,z,1.29,11.3,1.87,d.trim,.11);
            b.box(u,5.21,z+1,.87,10.36,.31,d.shell);
            for(let j=0;j<5;j++)b.box(u,1.17+j*1.85,z+1.18,.245,1.34,.09,j===4?yellow:chasing);
            b.box(u,1,z+.61,1.72,2,1.39,d.edge,.095);
            b.box(u,.95,z+1.34,.77,.24,.1,P.black);
            if(k===1){
                b.box(x,11.4,z,15.92,1.8,1.8,d.trim,.13);
                b.box(x,10.45,z,12.2,.09,.63,P.ice);
            }
            glow.add(u,5.72,z+1.42,4,0x6ab5ff,.27,0,2.2);
        }
    }
    b.box(x,11.65,-9.6,16.9,2.99,1.82,d.edge,.16);
    plaque(b,'GATEHOUSE',x-.76,11.51,-8.64,11.45,2.12,P.bone,d.shell);
    gateCode(b,x+6.15,11.56,-8.49,1.17,P.black);
    yield;
    for(let i=0;i<2;i++){
        const c=-12.31+6.09*i;
        b.box(c,4.28,-7,6.4,8.56,3.23,d.shell,.11);
        bank(b,c,5.97,-5.35,5.79,8,glass);
        rail(b,c,4.62,-4.25,5.89,d.edge);
        b.box(c,4.54,-4.88,6.05,.26,1.59,d.trim);
        b.box(c,7.02,-5.28,5.9,.27,.39,d.edge);
        b.box(c,7.86,-5.28,5.9,.64,.41,P.iron);
        for(let u=-2;u<=2;u++)b.box(c+u*1.05,7.82,-5.05,.77,.16,.11,u%2?P.iron:d.lamp);
    }
    access(set,'bar',-11.54,-3.5,.22,'RECORDS');
    kiosk(set,'market',-5.98,-4.58,0,'CUSTOMS','scanner');
    service(set,12.94,-4.47,'cargo');
    board(b,-11.91,2.11,-1.47,1.32,2.11,P.ice);
    gateCode(b,-10.3,7.63,-4.89,.84,d.edge);
    set.lights.push({p:[x,9.21,-8.42],i:109,r:17,soft:3,cool:1});
}
function* cut(set,x){
    const {b,glow,interior:d}=set;
    cliff(b,18,-6,-12.1,27,34,8);
    cliff(b,-28,-5,-19.5,28,30,7);
    cliff(b,-19,-8,-39,12,26);
    for(let i=0;i<3;i++){
        galleries(b,d,13.7+.66*i,4.51+i*4.62,-7.77-i,5);
        galleries(b,d,-22,4.51+i*4.82,-13.7-i*1.05,4);
        yield;
    }
    for(const [u,v,z] of [[4,15,-9.2],[9,17,-6],[13,13.8,-7.11]]){
        cable(b,[u,v,z],[-14,v-3,-13.7],1.7,.071);
        for(let i=0;i<8;i++){
            const t=(i+.28)/8,y=v-3*t-6.8*t*(1-t);
            b.box(u+(-14-u)*t,y-.17,z+(-13.7-z)*t,.15,.29,.15,i%3?P.lamp:d.lamp);
        }
    }
    for(const u of [3.71,13.6,20.55]){
        b.box(u,8.5,-5.4,.36,17,.4,P.iron);
        b.box(u,6.13,-5.13,.14,2.93,.16,d.lamp);
    }
    cable(b,[3.64,10.92,-5.09],[14.5,8.75,-1.64],1.86,.093);
    b.box(9.26,1.94,-6.8,13.3,4,2.6,d.shell);
    hatch(set,'bar',10.91,-3.36,-.47,'THE CUT');
    kiosk(set,'market',-14.17,-6.27,.44,'FENCE','stall');
    service(set,5.92,-5.26);
    for(let j=0;j<5;j++)glow.drift(3.83+j*.17,4.63,-5.11,1.52,0xff7844,.215,.73+j*.04,3.15,.42);
    glow.add(9.18,5.3,-4.3,5.4,0xf5421a,.44,0,.36);
    set.lights.push({p:[8.17,8,-3.73],i:66,r:15,soft:2.6},{p:[-12,7,-4.6],i:32,r:13,soft:2.5});
}
function* foundry(set,x){
    const {b,glow,interior:d}=set;
    for(const [u,v,z,r,h] of [[-18,-7,-31,5.73,34],[-9,-5,-18,4.31,23],[16,-6,-21,5.21,26],[28,-11,-32,6,42],[-24,-8,-19,6,30]]){
        vessel(b,d,u,v,z,r,h);
        glow.add(u,v+h*.61,z+r*1.13,r*2.7,d.colour,.53,0,1.2);
    }
    yield;
    b.box(-12.2,4.5,-9.52,16,9,7,d.shell,.22);
    for(let j=0;j<8;j++){
        const u=-16.83+j*1.7;
        b.box(u,6.48,-5.93,1.58,3.81,.69,P.iron);
        for(const k of both)b.box(u+.3*k,6.58,-5.52,.38,2.57,.14,j%4?d.lamp:P.flame);
        b.box(u,8.25,-5.56,1.43,.17,.48,d.trim);
    }
    for(let i=0;i<3;i++){
        const x=-14+i*1.18;
        pipe(b,[[x,0,-4.4],[x,9+i*1.29,-4.4],[x+.75,9.67+i*1.29,-5.52],[x+.75,9.67+i*1.29,-19]],.39,i===0?P.copper:d.trim,2.6);
        pipe(b,[[14+i,0,-3.9],[14+i,9+i,-3.9],[14+i,10+i,-5.2],[14+i,10+i,-21]],.37,i===0?P.steel:d.trim,2.4);
    }
    truss(b,2,14.4,-20,31,2.36,P.iron);
    access(set,'bar',-6.67,-4.88,.07,'MELT');
    kiosk(set,'market',-11.41,-3.57,.33,'SMELTER','pump');
    service(set,12.18,-3.87,'pump');
    for(let j=0;j<6;j++)glow.drift(-3.76+j*.21,4.5,-4.23,1.79,0xffb169,.22,1+j*.13,5.88,.71);
    glow.add(-9,6.76,-4.46,7,0xff491b,.66,0,.36);
    set.lights.push({p:[-8,6,-3.65],i:79,r:15,soft:2},{p:[13,7.9,-4.4],i:43,r:14,soft:2});
}
function* campus(set,x){
    const {b,interior:d,glow}=set;
    for(const [u,y,z,r,scope] of [[23,5.61,-40,9.43,true],[-24,4.83,-39,8.89,true],[42,5,-55,13],[10.61,4.23,-58,7.34],[-42,2,-55,15]]){
        pod(b,d,u,y,z,r,scope);
        b.cyl(u,y-r*2,z,r*.37,r*1.21,d.shell,12);
        glow.add(u,y+.19*r,z+r,1.9,d.colour,.38);
        yield;
    }
    b.rod([11,3.51,-10],[23,5.56,-41],1.6,d.trim,12);
    b.rod([-14,1.86,-11],[-24,4.18,-39],1.31,d.trim,12);
    b.cyl(10,0,-10,7.15,6.62,d.trim,28);
    for(const y of [2.4,4.27,5.82,6.6])b.cyl(10,y,-10,7.22,.16,d.edge,28);
    for(let j=-6;j<=6;j++)b.at(10,5.21,-10,()=>{
        b.box(0,0,7.16,1.38,.75,.17,d.edge);
        b.box(0,0,7.28,1.19,.53,.12,j%4?d.lamp:glass);
    },.207*j);
    b.ball(10,6.59,-10,6.95,2.16,6.95,d.trim,22);
    hatch(set,'bar',6.44,-3.22,-.49,'LOUNGE');
    hatch(set,'market',11.61,-2.69,.2,'LABS');
    service(set,-12.59,-3.84,'cargo');
    for(const [x,z,r] of [[10,-9,7.29]])b.at(x,6.58,z,()=>{
        b.lathe(0,0,0,[[r-.36,0],[r,.17],[r,.27],[r-.44,.23]],28,d.shell);
        b.lathe(0,0,0,[[r-.03,.01],[r,.07]],28,d.lamp);
    });
    set.lights.push({p:[9,7.04,-.77],i:37,r:15,soft:2.8,cool:1});
}

function* relay(set){
    const {b,glow,interior:d}=set;
    // The beacon, not the office, is the largest part of this tiny station.
    b.lathe(-11,-5,-16,[[4,0],[4.3,1],[3.1,14],[2.5,17],[2.51,20],[1.29,22],[1.17,25],[2.2,26],[2.2,27],[0,28]],28,d.shell);
    for(const [y,r] of [[.5,4],[8.65,3.37],[13.2,2.77],[14.4,2.74],[15.2,2.71],[18.07,1.51],[20.7,2.21]])
        b.cyl(-11,y,-16,r,.36,d.trim,24);
    b.cyl(-11,21.21,-16,1.8,1.27,P.ice,12);
    b.rod([-9,7,-16],[-9.04,10.64,-14],.55,d.shell);
    antenna(b,d,-8.26,10.11,-14,5.21,.64,-.19);
    glow.add(-11,21.81,-16,7.39,0x8fcaff,.83);
    glow.add(-5.07,10.94,-10.1,2.21,d.colour,.51);
    yield;
    // The forecast clerks work in a long prefab below the main mast.
    b.box(-9.86,2.2,-6.47,13.43,4.4,5.41,d.shell,.2);
    b.box(-9.86,4.33,-6.47,13.77,.6,5.71,d.trim,.11);
    bank(b,-9.6,2.48,-3.7,11.23,12,glass);
    b.box(-10,1.16,-3.32,11,.2,.77,P.iron);
    b.box(-9.8,3.4,-3.71,11.61,.14,.29,d.edge);
    for(const x of [-15,-13.6,-4.23]){
        b.cyl(x,.02,-3.1,.15,6.51,d.edge,9);
        b.cyl(x,6.54,-3.1,.074,2.12,P.iron,8);
        b.cyl(x,8.69,-3.1,.121,.129,P.red,7);
    }
    hatch(set,'bar',-11.52,-2.16,.22,'FORECAST');
    b.at(-6.15,0,-2.14,()=>{
        b.box(0,.66,0,3.9,1.29,2.17,d.trim,.11);
        board(b,0,1.71,0,3.03,1.61,d.lamp);
        b.box(0,.96,1.1,3.78,.11,.08,d.lamp);
        plaque(b,'RELAY',0,.52,1.12,2.21,.68,P.bone);
    },.15);
    anchor(set,'market',-6.11,2.98,-.85);
    service(set,12.76,-4.56,'cargo');
    b.rod([14.54,0,-9],[14.54,5.81,-9],.37,d.trim);
    antenna(b,d,14.54,5.44,-9,2.48,-.88,-.43);
    set.lights.push({p:[-5,4.62,-.13],i:47,r:9,soft:2.1,cool:1});
}

function* shipyard(set){
    const {b,glow,interior:d}=set;
    torus(b,d,-13,-.98,-40,46,-.13);
    yield;
    // Across the ring, banks of low docks and the tall service cranes
    // are seen in silhouette against the day side of Brand.
    for(let i=0;i<5;i++){
        const u=(i-2)*18-13,y=7.6-i*1.52,z=-80+4*(i-2)**2;
        for(const k of both)b.box(u+k*6.9,y+3.46,z,1.13,8.8,.93,d.edge);
        bridgeCrane(b,d,u,y+8.41,z,16.75);
    }
    for(const k of both){
        const edge=k*(k===1?16.8:15);
        b.box(edge,7.5,-1,2.1,15,37,d.shell);
        for(let i=0;i<5;i++){
            const z=5.1-5.66*i;
            b.box(edge-k*1.3,7,z,1.52,14,1.28,d.trim,.1);
            b.box(edge-k*2.08,7,z,.14,10,.41,d.edge);
            b.box(edge-k*2.31,7,z,.17,4,.09,d.lamp);
        }
        b.box(k*14,10.71,-4,1.24,.63,29,d.edge);
    }
    b.box(0,14.21,-1,33,1.02,36,d.shell);
    for(let i=0;i<4;i++){
        b.box(0,13.56,6-4.3*i,29,.28,1.67,P.iron);
        b.box(-3,13.31,6-4.3*i,17,.14,.38,P.ice);
    }
    bridgeCrane(b,d,0,12.86,-12.1,28.91);
    yield;
    b.box(9.81,4.53,-8.7,11.82,9.21,6.71,d.shell,.15);
    bank(b,9.81,6.2,-5.27,10.36,12,P.ice);
    b.box(9.81,7.28,-5.21,11.98,.49,.59,d.trim);
    b.box(9.81,5.23,-4.71,11.91,.37,1.92,d.trim);
    rail(b,9.81,5.41,-3.82,11.9,d.edge);
    plaque(b,'ARGENT',9.18,8.34,-5.21,8.66,1.51,d.lamp);
    access(set,'bar',11.52,-3.21,-.37,'MESS');
    kiosk(set,'market',-13.03,-5.24,.34,'FITTING');
    service(set,7.41,-3.88);
    glow.add(9.18,8.34,-4.81,4.27,d.colour,.33,0,.4);
    set.lights.push({p:[-9,9.8,-7.3],i:59,r:17,soft:2,cool:1});
}
function* carrier(set){
    const {b,glow,interior:d}=set;
    // Pressure cabins are bolted to the old double-height launch deck.
    // Narrow, planted landings and service lifts take the place of bays.
    for(const k of both){
        const u=k*16.8;
        b.box(u,8.5,-1.2,1.93,17,36,d.shell);
        b.box(k*12.98,7,-16.3,5.86,14,5.71,d.shell);
        b.box(k*10.67,6.1,-13.33,.63,12.7,.45,d.edge);
        for(let i=0;i<3;i++){
            const y=4.78+i*3.67;
            b.at(u-k*1.31,y,-5.1,()=>galleries(b,d,0,0,0,6,4.08),-k*PI/2);
        }
        yield;
    }
    b.box(0,15.92,0,34,1,37,d.shell);
    for(let i=0;i<5;i++)truss(b,0,14.45,7-i*5.2,32,1.6,P.iron);
    for(const [x,n] of [[-9.17,3],[13.2,1]])for(let i=0;i<3;i++){
        const y=4.45+i*3.79;
        galleries(b,d,x,y,-6.82,n,4.37);
        plants(b,x-.63,y+.52,-4.92,2.32,{hull:d.shell,lamp:P.teal,variant:i});
        if(n===3)plants(b,x+4.89,y+.44,-4.87,2.11,{hull:P.iron,lamp:d.lamp,variant:4+i});
        yield;
    }
    // A fitted drying rail and a patchwork of painted sunshades.
    for(let i=0;i<2;i++){
        cable(b,[-14,7.62+i*3.73,-3.9],[-3.21,7.62+i*3.73,-3.9],.58,.024);
        for(let j=0;j<8;j++){
            const t=(j+.45)/8;
            b.at(-14+t*10.79,7.14+i*3.73-2.32*t*(1-t),-3.9,()=>{
                b.box(0,0,0,.77,.94,.045,[P.copper,P.bone,P.hullLight,d.trim][j%4]);
                b.box(0,-.34,.026,.78,.063,.029,i?d.edge:P.hullDark);
            },.18,.06,j*.071-.31);
        }
    }
    b.box(-8.99,2.1,-7.07,13.11,4.2,3,d.shell);
    access(set,'bar',-5.79,-4.52,.07,'GALLEY');
    kiosk(set,'market',-11.23,-3.82,.33,'STORES','stall');
    service(set,12.3,-3.96,'cargo');
    glow.add(-8.5,5.82,-4.77,6.27,0xff994a,.31,0,.46);
    set.lights.push({p:[-7,7,-1.61],i:76,r:13,soft:2.43},{p:[11,6,-3.18],i:28,r:9,soft:1.9});
}

function* fuel(set){
    const {b,interior:d,glow}=set;
    for(const [x,z,r,h] of [[15,-26,5.59,26],[24,-35,5.74,30],[-21,-27,6.11,21],[32,-19,4.42,25]]){
        vessel(b,d,x,-6,z,r,h,true);
        glow.add(x,h-5.67,z,3.98,0xff4631,.48,A.beacon);
    }
    yield;
    b.box(10.47,3.66,-10,14.4,7.36,8.5,d.shell,.08);
    for(let i=0;i<5;i++){
        const x=4.34+i*2.83;
        b.box(x,5.59,-5.64,2.77,2.33,.68,d.trim,.12);
        bank(b,x,5.7,-5.24,2.62,3,d.lamp);
        b.box(x,7.3,-5.37,2.83,.24,.68,P.bone);
    }
    derrick(b,d,14.41,7.41,-9.6,.97,PI);
    derrick(b,d,-15.88,0,-8.82,1.14);
    for(let i=0;i<3;i++){
        const x=4.43+i*.82;
        pipe(b,[[x,0,-5.5],[x,7.49,-5.5],[x,8.03,-6.41],[x,8.03,-17],[13.2,8.03,-24]],.31,i%2?P.iron:d.edge,2.4);
    }
    hatch(set,'bar',6.32,-3.69,-.21,'LOW LIGHT');
    kiosk(set,'market',12.03,-4.06,-.31,'FUEL','pump');
    service(set,-12.63,-3.63,'pump');
    glow.add(9.54,5.79,-4.32,6.38,0xff8a30,.39,0,.37);
    set.lights.push({p:[9.5,6.1,-3.48],i:67,r:14,soft:2.1},{p:[-12,7,-4.9],i:35,r:11,soft:2});
}

function staff(set,x){
    const {interior:d,b}=set;
    const k=Math.sign(x),edge=x-7.34*k;
    b.at(edge,0,1.66,()=>rail(b,0,0,0,7.74,d.edge),PI/2);
    for(const z of [-2.15,1.6,5.52])set.glow.add(edge,1,z,1.03,d.colour,.31);
    // Outer wall, pedestrian path, visitors, pad rail. Leave a gap
    // between people finishing their walks and the pair in conversation.
    berthCrew(set,[
        visit(edge-1.11*k,11,edge-1.11*k,.28,1.14,-3,k*1.52),
        visit(-8.04*k,-.73,-8.04*k,19,1.23,-1,0),
        visit(-6.48*k,17,-6.48*k,2.25,1.17,4,-k*1.23),
        {x:-9.13*k,z:1.04,yaw:-k*1.01},{x:-10*k,z:1.32,yaw:k*2.1},
        {x:11.52*k,z:-.46,yaw:k*2.26}
    ]);
}
export function* buildBerth(set){
    const [x,heading,eye,aim,build]=docks[set.port];
    set.eye=eye;set.target=aim;
    const {b,interior:d}=set,k=Math.sign(x),z=d.end+.36;
    yield* build(set,x);
    yield;
    // On the exposed platforms the pressure field covers the entire
    // platform edge. A pair of pedestal emitters project it above the pad.
    const [w,h]=({
        'gatehouse-twelve':[13.22,10.36],blackglass:[15.1,18.3],cinder:[14.43,13.43],
        nacre:[18.1,18],shepherd:[24.6,22],'argent-argent':[23.1,13.6],
        'unmoored-assembly':[15.66,14.17],'hushstep-torchwell':[17.56,20]
    })[set.port];
    for(const side of both){
        const edge=x+side*(w*.5+.28);
        if(!d.enclosed){
            const r=set.port==='nacre'?1.2:.69;
            b.cyl(edge,0,z,r,1.47,d.trim,10,r*.57);
            b.cyl(edge,1.48,z,.32,1.86,d.shell,9);
            b.cyl(edge,2.91,z,.38,.48,d.lamp,9);
            b.cyl(edge,3.38,z,.39,.15,d.edge,9);
            set.glow.add(edge,3.22,z+.45,2.82,d.colour,.43);
            continue;
        }
        b.box(edge,h*.5,z,.55,h,.64,d.shell,.06);
        b.box(edge,h*.5,z+.33,.094,h-.32,.021,d.lamp,0);
        for(let j=0;j<4;j++)b.box(edge,j*2.41+.97,z+.36,.49,.33,.13,d.edge);
    }
    if(d.enclosed)b.box(x,h+.35,z,w+1,.73,.77,d.shell,.057);
    if(d.enclosed)b.box(x,h+.15,z+.41,w,.082,.08,d.lamp);
    for(let i=0;i<7;i++){
        const u=(i-3)*3.11;
        b.box(u,.012,8.44,2.96,.018,.12,d.trim,0);
    }
    const cargo=-k*12.69;
    b.at(cargo,0,5.1,()=>{
        crate(b,2.43,1.35,1.62,d.shell,d.edge);
        b.at(.21,1.37,.13,()=>crate(b,1.51,.91,1.21,d.trim,d.edge),.13);
    },.29*k);
    set.shadows.push([cargo,0,5.1,1.83,1.23,.73]);
    b.at(k*12.91,0,5.67,()=>crate(b,2.77,1.17,1.83,d.shell,d.trim),-.45*k);
    set.shadows.push([k*12.91,0,5.67,1.91,1.49,.78]);
    set.lights.push({p:[x,9,3],i:61,r:16,soft:3,cool:d.enclosed?1:0},
        {p:[x,6,-10],i:73,r:18,soft:3,cool:1},
        {p:[-6*k,6,6],i:37,r:12,soft:1.75},{p:[9*k,5,6],i:29,r:13,soft:2,cool:1});
    yield;
    staff(set,x);
    yield;
    berth(set,{x,heading,aperture:{z,w,h,open:!d.enclosed},apron});
}

// The customs booth, market stall and pump cage are open to walk-up
// customers. Each has a different roofline and its own cargo.
function kiosk(set,id,x,z,yaw,label,kind){
    const {b,interior:d,glow,lights}=set;
    const awning=kind==='stall',pump=kind==='pump',inspection=kind==='scanner';
    b.at(x,0,z,()=>{
        b.box(0,1.76,-.77,4.92,3.54,.48,d.shell,.08);
        for(const k of both){
            b.box(k*2.35,1.72,.23,.26,3.38,1.68,d.trim,.044);
            b.box(k*2.34,1.84,1.08,.063,2.1,.059,d.lamp);
        }
        if(inspection){
            for(let i=0;i<5;i++){
                b.box(0,1.92+i*.31,-.42,4.56,.27,.11,P.hullDark);
                for(const k of both)b.box(k*2.04,1.92+i*.31,-.31,.2,.08,.14,P.lamp);
            }
            board(b,1.12,2.6,-.19,1.63,.93,P.ice,5);
            b.at(-.54,.68,.45,()=>crate(b,1.94,1.06,1.48,P.hullLight,d.edge));
            b.box(0,.35,.12,4.41,.7,1.92,P.iron);
            for(let j=0;j<13;j++)b.rod([j*.34-2.04,.71,.24],[j*.34-2.04,.71,2.32],.13,P.steel,8);
            for(const k of both)b.box(k*2.17,.54,1.52,.17,.41,1.85,d.edge);
        }else if(pump){
            for(let i=0;i<4;i++){
                const u=-1.52+i;
                b.cyl(u,.32,.28,.39,1.94,i%2?d.edge:d.trim,12);
                b.cyl(u,2.26,.28,.38,.31,P.steel,12,.14);
                b.cyl(u,2.55,.28,.136,.17,d.lamp);
                b.cyl(u,1.43,.28,.398,.31,P.bone);
            }
            b.box(0,.21,.32,4.36,.41,1.41,d.shell);
            for(let j=0;j<3;j++)b.box(0,.8+j*.66,.92,4.39,.079,.13,P.iron);
        }else{
            for(let i=0;i<5;i++)b.at(-1.68+i*.82,1.33,.25,()=>crate(b,.71,1.18,.92,i%2?d.trim:P.iron,d.edge));
            b.box(0,.56,.67,4.32,1.13,1.66,d.shell,.08);
            b.box(0,1.19,.67,4.41,.15,1.83,d.edge,.02);
            for(const k of both)board(b,k*1.23,.56,1.54,1.71,.71,d.lamp,5);
        }
        if(awning){
            for(let j=0;j<8;j++){
                const u=-2.24+j*.64,p=j%2?d.trim:d.edge;
                b.at(u,3.44,.68,()=>b.box(0,0,0,.65,.13,2.94,p),0,.23);
                b.box(u,2.94,2.09,.65,.29,.12,p);
            }
            b.box(0,2.78,1.97,4.88,.047,.079,d.lamp);
        }else b.box(0,3.41,.21,5.24,.32,2.52,d.trim,.05);
        plaque(b,label,0,3.62,awning?1.87:1.43,4.11,.84,d.lamp);
    },yaw);
    glow.add(x,2.78,z+1.6,2.47,d.colour,.31,0,.38);
    lights.push({p:[x,3.1,z+2.42],i:17,r:8,soft:1.35,cool:inspection?1:0});
    anchor(set,id,x,4.34,z+1.46);
}

// A pressure hatch has a recessed double door and a thick flanged
// collar. The flat sill is flush with the pedestrian lane.
function hatch(set,id,x,z,yaw,label){
    const {b,interior:d}=set;
    b.at(x,0,z,()=>{
        b.at(0,1.82,0,()=>{
            b.lathe(0,0,0,[[2.29,-1.23],[2.43,-.32],[2.38,.14],[2.15,.42],[1.94,.39],[1.85,0],[0,0]],24,d.trim);
            b.lathe(0,0,0,[[2.31,.19],[2.31,.31],[2.25,.36],[2.21,.34]],24,d.lamp);
        },0,PI/2);
        for(const k of both){
            b.box(k*.81,1.66,.08,1.59,2.38,.13,d.shell,.08);
            b.box(k*.56,1.93,.16,.72,.44,.03,glass);
            b.box(k*.12,1.55,.17,.09,2.14,.11,d.edge);
            b.box(k*1.86,.33,.32,.81,.65,1.51,d.edge,.035);
        }
        b.box(0,.046,.74,3.26,.095,1.71,P.iron,.03);
        plaque(b,label,0,3.69,.55,3.33,.8,d.lamp,d.shell);
    },yaw);
    set.glow.add(x,3.65,z+.78,2.31,d.colour,.13,0,.41);
    set.lights.push({p:[x,3.67,z+2.1],i:9,r:8,soft:1.7,cool:1});
    anchor(set,id,x,4.35,z+.61);
}
