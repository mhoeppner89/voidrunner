// Staff desks and public rooms have bespoke layouts. The anchor for each
// conversation stays on the actual head as the customer turns or breathes.
import {K,A,paint} from './opusHelixKit.js';
import {P,pipe,bottle,tumbler,stool,gauge,pendant,lantern,filterBank} from './opusHelixProps.js';
import {anchor,board,rail,dial,truss} from './stationRooms.js';
import {portPerson} from './portPeople.js';
import {plants} from './stockArchitecture.js';
import {barKeepsake} from './barKeepsakes.js';
import {plaque,cable,cliff,galleries,vessel,pod,antenna,torus,bridgeCrane} from './orbitalLandmarks.js';

const {PI,sin,cos}=Math,tau=PI*2,both=[-1,1];
export function* buildLounge(set){
    const rooms={'gatehouse-twelve':archive,blackglass:hideout,cinder:still,nacre:winterGarden,
        shepherd:observatory,'argent-argent':mess,'unmoored-assembly':galley,'hushstep-torchwell':lowLight};
    const places=yield* rooms[set.port](set);
    const {people,seats={},lights}=set;
    for(const name of ['missions','guilds']){
        const {x,z}=set.anchors[name].position;
        lights.push({p:[x,2.77,z+.82],i:4.7,r:5,soft:.98,cool:name==='missions'?1:0});
    }
    lights.push({p:[-.5,3.44,2.9],i:6.11,r:6.96,soft:1.24},
        {p:[2.81,3.28,.47],i:4.38,r:5.76,soft:1.11,cool:1});
    for(let i=0;i<people.length+Object.keys(seats).length;i++){
        const id=people[i],guest=seats['lounge'+i];
        const [x,z,yaw,job,stance,table]=places[i]??[-4.53,1.34,.62,'talk'];
        portPerson(set,guest??id,x,z,yaw,job,{contact:id??guest.id,stance,table});
        yield;
    }
    barKeepsake(set.port,set.life?.memory,{...set,shadow:(x,z,w,d,k)=>set.shadows.push([x,0,z,w,d,k])});
}

const blue=paint(0x67d3ff,K.glow,.44,1.56),amber=paint(0xffaf42,K.glow,.54,1.51);
const ruby=paint(0xfa3a22,K.glow,.4,2.1,A.neon),scan=paint(0x3e92a1,K.screen,.38,.76);

// Chamfered window reveals, with a bright pressure seal and the outside
// plating visible in the thickness of the wall.
function viewport(b,d,x,z,w,h,top=4.82){
    const sill=.67,mid=sill+.5*h;
    b.at(x,0,z,()=>{
        b.box(0,sill*.5,0,w,sill,.84,d.shell);
        b.box(0,sill+h+(top-h-sill)*.5,0,w,top-h-sill,.86,d.shell);
        b.box(0,sill,.36,w,.13,.61,d.trim);
        for(const k of both){
            b.box(k*w*.5,mid,0,.32,h+.39,.77,d.trim,.049);
            b.box(k*w*.5,mid,.39,.18,h+.3,.09,P.iron);
            b.box(k*(w*.5-.17),mid,.38,.036,h,.036,d.lamp);
            for(const q of both){
                const u=k*w*.5,y=mid+q*h*.5;
                b.rod([u-k*.62,y,.07],[u,y-q*.65,.07],.168,d.trim,6);
                b.rod([u-k*.62,y,.28],[u,y-q*.65,.28],.036,d.edge,5);
                b.box(0,y,-.29,w,.18,.13,P.iron);
            }
        }
        b.box(0,sill+h,.39,w,.087,.19,d.edge);
    });
}
function anchors(set,missions,guilds,message=[0,2.51,-1.92]){
    anchor(set,'missions',...missions);
    anchor(set,'guilds',...guilds);
    anchor(set,'message',...message);
}
function wallDrinks(b,d,x,y,z,w,rows=3){
    b.at(x,y,z,()=>{
        b.box(0,.23*rows,-.18,w+.32,.47*rows+.29,.37,P.black,.06);
        for(const k of both)b.box(k*w*.51,.21*rows,.07,.092,.48*rows+.18,.42,d.edge);
        for(let i=0;i<rows;i++){
            const h=i*.46;
            b.box(0,h,.14,w,.067,.4,P.iron);
            b.box(0,h+.048,.04,w,.044,.061,i===1?d.lamp:P.lampSoft);
            const n=Math.floor(w/.218);
            for(let j=0;j<n;j++){
                if((j+2*i)%8===0)continue;
                bottle(b,(j+.51)*w/n-w*.5,h+.046,.19,b.rand(.24,.38),j+i*3,1.59);
            }
            b.box(0,h+.167,.35,w,.028,.031,P.brass);
        }
    });
}
function countertop(b,d,x,z,w,p,ry=0){
    b.at(x,0,z,()=>{
        const n=Math.ceil(w/1.03);
        b.box(0,.56,0,w,1.03,.86,d.shell,.061);
        b.box(0,1.062,0,w+.18,.14,1.18,p,.044);
        b.box(0,.981,.48,w-.09,.038,.071,d.lamp);
        for(let i=0;i<n;i++){
            const u=w*((i+.5)/n-.5);
            b.box(u,.53,.44,w/n-.083,.78,.093,i%2?P.iron:d.shell,.025);
            b.box(u,.83,.492,w/n-.17,.057,.032,d.edge);
            for(let j=0;j<3;j++)b.box(u,.34+j*.079,.49,w/n*.58,.039,.024,P.black);
            b.rod([u,.22,.46],[u,.22,.71],.029,P.steel,6);
        }
        b.rod([-w*.49,.22,.71],[w*.49,.22,.71],.029,d.edge,8);
        for(const k of both)tumbler(b,k*w*.31,1.14,.32,1.25);
        b.at(.15,1.32,-.11,()=>board(b,0,0,0,.49,.28,P.teal,4),.25,-.36);
    },ry);
}
function notice(b,d,x,y,z,w,h){
    b.box(x,y,z,w,h,.32,d.shell,.055);
    board(b,x,y,z+.17,w*.85,h*.76,d.lamp,7);
    b.box(x,y+h*.47,z+.14,w-.12,.071,.21,d.edge);
    for(const k of both)b.box(x+k*w*.38,y-.57*h,z,.092,.21,.23,d.trim);
}
function onDuty(set,x,z,yaw,task='pour'){
    portPerson(set,'docker',x,z,yaw,task);
}

// Gatehouse keeps stamped cargo tags, dispatch slots and travel papers.
// The pass-through shutter looks into the customs tunnel.
function* archive(set){
    const {b,interior:d,lights,shadows}=set;
    set.eye=[-1.6,2.17,7.77];set.target=[.08,1.58,-.92];
    b.box(0,4.35,0,18,.61,14,d.shell);
    b.box(-4.3,2.23,-4.41,9.82,4.55,.56,d.shell);
    b.box(7.21,2.18,0,.64,4.4,11,d.shell);
    viewport(b,d,3.54,-4.32,6.53,2.61);
    for(let i=0;i<5;i++){
        b.box(0,3.96,-3.69+i*1.41,16,.22,.18,d.trim);
        b.box(-1.28,3.81,-3.69+i*1.41,6.52,.077,.066,P.ice);
        b.box(4.4+i*.44,2,-9.6-i*5.47,.72,12,1,d.shell);
        b.box(4+i*.44,2,-9.6-i*5.47,.12,10,.23,d.lamp);
    }
    b.box(1.7,-.49,-19,18,.73,23,d.deck);
    for(let i=0;i<4;i++)b.box(3.21,.06,-6.45-i*2.7,.11,.08,1.83,d.edge);
    yield;
    for(let i=0;i<10;i++){
        const u=-6.93+i*.65;
        for(let j=0;j<6;j++){
            const y=.32+j*.52;
            b.box(u,y,-3.81,.61,.48,.73,j%3?P.hullLight:d.trim,.044);
            b.box(u,y+.13,-3.436,.47,.057,.071,P.iron);
            b.box(u-.12,y-.053,-3.427,.18,.13,.012,(j+i)%7===0?d.edge:P.bone);
            b.box(u+.21,y-.08,-3.422,.062,.047,.03,(i+j)%4?P.black:P.teal);
        }
    }
    plaque(b,'RECORDS',-3.78,3.51,-3.83,5.97,.91,d.lamp,d.trim);
    for(const x of [-5.47,-2.61,.24]){
        b.box(x,1.85,-1.73,.19,3.77,.84,d.trim,.037);
        b.box(x,2.19,-1.25,.071,1.73,.14,d.edge);
        b.box(x,1.7,-1.25,.063,.17,.15,P.teal);
    }
    b.box(-2.61,3.41,-1.82,6.23,.56,1.13,d.shell);
    for(let i=0;i<2;i++){
        const x=-4.06+i*2.88;
        b.box(x,.65,-1.61,2.72,1.3,1.01,d.shell,.08);
        b.box(x,1.19,-1.44,2.79,.084,1.58,d.trim);
        b.box(x,.92,-1.08,2.61,.13,.13,d.edge);
        for(let j=0;j<6;j++)b.box(x-.57+j*.028,1.243+j*.026,-1.28,.53,.022,.39,j%3?P.bone:P.iron);
        board(b,x+.73,1.56,-1.58,.72,.48,d.lamp,5);
        board(b,x,2.84,-1.46,2.21,.39,P.lamp,3);
    }
    onDuty(set,-1.18,-2.73,.16,'read');
    yield;
    notice(b,d,3.47,1.34,-1.56,2.78,1.41);
    b.box(3.47,.36,-1.63,2.58,.73,.77,d.shell);
    b.box(3.47,.91,-1.31,2.91,.083,1.21,d.trim);
    for(const k of both)b.cyl(1.01,0,-.8+k*.89,.066,.98,P.steel,9);
    b.box(1.01,.92,-.81,.036,.16,1.79,d.edge);
    for(let j=0;j<6;j++)b.box(-4.35+j*.85,.012,.29,.69,.012,.11,d.edge,0);
    for(const [x,w] of [[-2.61,3.52],[3.47,1.83]])shadows.push([x,0,-1.53,w,1.11,.63]);
    lights.push({p:[-3.36,3.29,-2.7],i:8.03,r:7,soft:1.55,cool:1});
    anchors(set,[3.4,2.96,-1.62],[-3.4,3.16,-1.51]);
    return [[-.32,.71,.72,'talk'],[2.08,-.13,.91,'read'],[-3.76,-.2,2.73,'listen'],[3.51,.91,-1.12,'watch']];
}

// Blackglass. A narrow breach in the basalt overlooks three more tiers of
// the settlement. The card table sits in a pool of light below the breach.
function* hideout(set){
    const {b,interior:d,glow,lights,shadows}=set;
    set.eye=[.53,1.66,7.01];set.target=[.08,1.62,-.91];
    cliff(b,4.52,-2,-4.26,9.28,10,3.8);
    cliff(b,-8.67,-1,-3.84,5.63,9.1);
    b.box(0,4.67,0,20,.78,15,d.shell);
    b.box(-3.17,.44,-3.75,6.37,.89,.73,P.iron);
    b.box(-3.17,.9,-3.75,6.61,.12,.87,d.edge);
    for(const k of both){
        b.at(-3.18+k*2.85,2.44,-3.79,()=>b.box(0,0,0,.4,4.14,.86,P.iron),0,0,k*.36);
        b.rod([-3.18+k*3.21,.82,-3.29],[-3.18+k*2.11,4.24,-3.29],.057,ruby,7);
    }
    for(let i=0;i<3;i++){
        galleries(b,d,-16-i,3.83*i-3.85,-19-i,4);
        cliff(b,-22,-9,-24-i*2.2,12,23);
    }
    cable(b,[-6.3,4.32,-3.15],[1.2,4.12,-2.61],1.53,.031);
    for(let i=0;i<12;i++){
        const t=(i+.41)/12;
        b.ball(-6.3+7.5*t,4.21-.2*t-6.12*t*(1-t),-3.15+.54*t,.072,.097,.072,i%4?P.lampSoft:ruby,7);
    }
    yield;
    // Carved red talon, cabinet lining and a neon sign on its own standoffs.
    wallDrinks(b,d,2.93,1.02,-3.02,4.44);
    countertop(b,d,2.95,-.98,4.82,P.oak);
    plaque(b,'THE CUT',3.01,2.91,-2.51,4.52,.9,ruby,d.edge);
    for(let j=0;j<3;j++){
        const u=.13+j*.16;
        b.prism([[u,1.79],[u+.062,2.73],[u+.27,2.95],[u+.096,2.62]],.06,ruby,0,0,-2.94);
    }
    for(const x of [1.01,2.74,4.72])pendant(b,x,2.46,-.87,4.32,.19);
    for(const x of [1.83,3.88])stool(b,x,.02,.72);
    bottle(b,2.36,1.134,-.82,.35,3);
    onDuty(set,3.51,-2.06,-.21);
    yield;
    const tx=-3.14,tz=-.46;
    b.cyl(tx,0,tz,.48,.12,P.iron,8);
    b.cyl(tx,.11,tz,.18,.72,P.brass,8);
    b.cyl(tx,.83,tz,1.16,.16,P.walnut,8);
    b.cyl(tx,.99,tz,1.095,.015,d.edge,8);
    b.cyl(tx,1.005,tz,1.02,.024,paint(0x11504c,K.cloth),8);
    for(let i=0;i<12;i++){
        const a=i/12*tau;
        b.at(tx+.56*sin(a),1.04,tz+.56*cos(a),()=>{
            b.box(0,0,0,.13,.01,.198,P.bone,0);
            b.box(0,.01,0,.092,.01,.152,i%3?P.rust:P.hullDark,0);
        },a);
        for(let j=0;j<=i%3;j++)b.cyl(tx+.29*cos(a),1.03+.032*j,tz+.28*sin(a),.053,.03,j%2?P.ice:P.copper,9);
    }
    lantern(b,tx,1.03,tz,1.19);stool(b,-4.21,.32,.61);
    tumbler(b,tx-.64,1.04,tz+.36,1.34);bottle(b,tx-.84,1.04,tz+.22,.31,5);
    notice(b,d,-5.22,1.86,-2.06,1.31,1.91);
    glow.add(2.94,2.89,-2.22,3.68,0xff3019,.35,0,.41);
    glow.add(tx,1.22,tz,.96,0xff8a30,.43,A.flame);
    shadows.push([tx,0,tz,1.49,1.03,.82],[2.99,0,-.96,2.88,1.13,.77]);
    lights.push({p:[tx,1.46,tz],i:1.75,r:3.34,soft:.43},{p:[3.02,2.3,-1.89],i:4.81,r:5.7,soft:1.11},
        {p:[-3.61,3.66,-3.29],i:6.42,r:7,soft:1.26,cool:1});
    anchors(set,[-3.41,2.78,-1.73],[3.14,3.43,-2.04]);
    return [[-1.62,-.51,-1.28,'talk','perch',1.03],[1.11,.65,1.01,'sip','lean'],[3.19,.67,-1.22,'listen'],[-3.27,1.09,2.62,'mug','perch',1.03]];
}

// Distilling columns and a polished bottling manifold share the warm wall
// at Cinder. Across the corridor, the glowing works are three storeys down.
function* still(set){
    const {b,interior:d,lights,glow,shadows}=set;
    set.eye=[-2.49,2.08,7.13];set.target=[-.23,1.57,-1.12];
    b.box(0,4.29,0,20,.55,13,d.shell);
    b.box(-3.85,2.12,-4.37,8.84,4.43,.68,P.hullDark);
    viewport(b,d,4.46,-4.16,7.93,3.14);
    for(const [x,z,r,h] of [[8.9,-16,3.57,18],[21.4,-23,4.44,20],[3.42,-27,4.68,31]]){
        vessel(b,d,x,-h*.54,z,r,h);
        glow.add(x,.085*h,z+r*1.1,r*2.8,0xff5519,.54);
    }
    truss(b,9,3.9,-9,21,.74,P.iron);
    for(let i=0;i<4;i++)pipe(b,[[-7.4,3.84,.77-i*.28],[-1.42,3.84,.77-i*.28],[.49,3.61,-2.2],[.49,.15,-3]],.084,i%2?P.copper:d.trim);
    yield;
    for(let j=0;j<3;j++){
        const x=-5.26+j*1.4;
        b.lathe(x,0,-3.09,[[.46,0],[.64,.42],[.64,1.93],[.57,2.18],[.24,2.47],[.16,3.24]],18,P.copper);
        for(const y of [.5,1.52,2.1])b.cyl(x,y,-3.09,.66,.093,P.brass,18);
        for(const k of both){
            b.rod([x+k*.36,.83,-2.53],[x+k*.36,1.95,-2.53],.046,P.steel,7);
            b.rod([x+k*.36,1.31,-2.49],[x+k*.36,1.83,-2.49],.027,amber,7);
        }
        gauge(b,x,1.8,-2.41,.2);
        b.rod([x,3.17,-3.09],[x,4.22,-3.09],.23,P.brass);
    }
    countertop(b,d,-3.34,-1.08,5.41,P.copper);
    for(let i=0;i<6;i++)bottle(b,-5.04+i*.28,1.14,-1.11,.36+i*.011,i);
    b.rod([-5.21,2.62,-1.67],[-1.61,2.62,-1.67],.051,P.steel);
    for(const x of [-4.94,-3.23,-1.88])pendant(b,x,2.49,-1.17,4.11,.22,P.iron);
    onDuty(set,-1.58,-2.15,.44);
    yield;
    plaque(b,'MELT',-2.16,3.14,-2.08,3.62,.82,P.lamp);
    b.at(3.21,0,-1.14,()=>{
        b.box(0,.55,0,2.62,1.1,1.05,P.hullDark);
        b.box(0,1.17,0,2.84,.16,1.24,d.trim);
        b.at(0,1.65,0,()=>board(b,0,0,0,2.51,.91,P.ice,7),0,-.32);
        for(const k of both)b.box(k*1.31,1.51,-.08,.137,1.12,.47,P.iron);
    },-.36);
    // Offcuts for tables, each with a heat-coloured edge.
    for(const [x,z] of [[1.94,2.33],[-4.67,1.1]]){
        b.cyl(x,0,z,.21,.76,P.iron,10);
        b.cyl(x,.75,z,.64,.097,d.trim,10);
        b.cyl(x,.841,z,.58,.02,P.brass,10);
        tumbler(b,x-.3,.868,z,1.18);bottle(b,x+.06,.87,z-.23,.36,4);
        stool(b,x+.71,z+.36,.56,P.hullDark);
        shadows.push([x,0,z,.89,.76,.68]);
    }
    for(let i=0;i<3;i++)glow.drift(-4.82+.13*i,2.57,-2.73,.63,0xffbb78,.12,.39+.1*i,1.32,.17);
    lights.push({p:[-4.1,2.52,-2.19],i:6.3,r:6,soft:.99},{p:[3.28,3.19,-3.36],i:6.49,r:7,soft:1.39});
    shadows.push([-3.4,0,-1.12,3,1,.76],[3.21,0,-1.14,1.85,1.14,.79]);
    anchors(set,[3.42,3.06,-1.96],[-3.31,3.27,-1.8]);
    return [[-.83,.07,-1.15,'talk'],[1.16,1.71,.86,'sip','sit',.86],[-2.62,.12,1.19,'listen','perch'],[2.82,-.06,-.27,'read']];
}

// The viewing lounge is a raised ring between Nacre's wet labs. A pair
// of light wells support a branching deep-sea specimen under observation.
function* winterGarden(set){
    const {b,interior:d,lights,shadows,glow}=set;
    set.eye=[.88,1.96,7.55];set.target=[0,1.61,-1.03];
    for(let i=-3;i<=3;i++)b.at(0,0,1.21,()=>{
        b.box(0,.37,-5.43,3.54,.74,.57,d.trim,.071);
        b.box(0,4.34,-5.43,3.53,1.24,.57,d.trim,.076);
        b.box(1.64,2.18,-5.4,.22,4.5,.57,d.edge,.043);
        b.box(1.64,2.27,-5.1,.063,2.99,.049,d.lamp);
        b.box(0,3.59,-5.39,3.52,.27,.87,d.trim,.068);
    },i*.608);
    b.cyl(0,4.22,1.21,7,.54,d.trim,32);
    b.lathe(0,3.94,1.21,[[3.54,.34],[3.57,.14],[3.73,0],[4.03,.02],[4.36,.27]],36,d.shell);
    b.lathe(0,3.94,1.21,[[3.73,.02],[3.81,-.01],[3.91,.013]],36,d.lamp);
    pod(b,d,11.38,.21,-21,5.15,true);
    pod(b,d,-16.3,-1.5,-19,5.25);
    yield;
    const marine=paint(0x16978f,K.cloth,.28,.18),tip=paint(0xff7954,K.glow,.32,1.79,A.pulse);
    b.cyl(0,0,-2.36,.98,.89,d.trim,22);
    b.cyl(0,.18,-2.36,1.02,.16,d.edge,22);
    for(const y of [.86,3.68]){
        b.cyl(0,y,-2.36,1.07,.19,d.trim,22);
        b.cyl(0,y+.04,-2.36,1.09,.064,d.lamp,22);
    }
    for(const k of both)b.cyl(k*.95,1,-2.36,.049,2.84,P.steel,9);
    for(let j=0;j<21;j++){
        const a=j*2.39,h=b.rand(.56,2.21),r=b.rand(.46,.79),x=r*sin(a),z=r*cos(a);
        b.tube([[.12*x,.85,-2.36],[x*.69,1+h*.24,-2.36+z*.55],[x,1+h*.67,-2.36+z],[x*.81,1+h,-2.36+.7*z]],.062,6,marine,[.082,.071,.036,.014],1,3);
        b.ball(x*.81,1+h,-2.36+.7*z,.053,.138,.059,tip,8);
        for(let i=0;i<3;i++)b.at(x*.89,1+h*(.37+.15*i),-2.36+.79*z,()=>b.ball(.1,0,0,.19,.048,.077,i%2?d.edge:marine,7),a+i*PI,0,.62);
    }
    for(let i=0;i<5;i++)glow.drift(-.55+i*.26,1.1,-2.25,.25,0x88ffec,.29,.45+.042*i,2.1,.19);
    glow.add(0,1.14,-2.29,1.94,d.colour,.37,0,.42);
    yield;
    for(const k of both){
        const x=3.47*k;
        b.at(x,0,-1.6,()=>{
            b.lathe(0,0,0,[[1.27,0],[1.29,.19],[.94,.27],[.98,.93],[1.49,1.04],[1.51,1.15],[0,1.15]],22,d.trim);
            b.cyl(0,.87,0,1.06,.07,d.edge,22);
            b.cyl(0,1.03,0,1.52,.051,d.lamp,22);
            if(k>0)for(let j=-1;j<=1;j++)b.at(0,1.45,0,()=>board(b,0,0,.2,.77,.45,d.lamp,6),-.13+j*.68,-.31);
            else for(let j=0;j<4;j++){
                const u=-.57+.36*j;
                b.cyl(u,1.16,-.51,.123,.36,P.iron,8);
                b.cyl(u,1.52,-.51,.122,.31,j%2?P.teal:tip,8);
                b.cyl(u,1.81,-.51,.15,.11,d.trim,8);
                tumbler(b,u,1.17,.23,1.39,0x3fc7c9);
            }
        });
        b.at(k*5.31,0,-.17,()=>plants(b,0,.73,0,3.7,{hull:d.trim,lamp:d.lamp,variant:5}),k*1.39);
        shadows.push([x,0,-1.6,1.68,1.52,.66]);
    }
    onDuty(set,-2.08,-2.91,.19,'read');
    lights.push({p:[0,2.66,-2.4],i:5.63,r:6,soft:.97,cool:1},{p:[-3.57,3.1,-1.46],i:5.08,r:5,soft:.96,cool:1});
    anchors(set,[3.39,2.99,-1.92],[-3.29,3.04,-1.26],[0,2.6,-2.08]);
    return [[-1.49,-.56,-1.29,'talk','lean'],[1.31,-.4,.74,'read'],[-3.13,.28,1.07,'sip','perch'],[3.36,.99,-1.44,'listen']];
}

// Shepherd's public space is a navigation watch. Padded rails and an
// inclined bank of plotters follow the splay of the observation glass.
function* observatory(set){
    const {b,interior:d,lights,shadows,glow}=set;
    set.eye=[.28,1.82,7.86];set.target=[.1,1.62,-1.91];
    b.box(0,4.86,0,20,.62,14,d.shell);
    b.box(0,.37,-4.64,18,.75,1.04,d.shell);
    b.box(0,.77,-4.13,18,.13,.43,d.trim);
    for(let i=-3;i<=3;i++){
        const x=i*3.1;
        b.rod([x,.72,-4.66],[x*1.14,4.59,-5.54],.15,d.shell,6);
        b.rod([x,.72,-4.48],[x*1.14,4.59,-5.36],.038,d.trim,6);
        b.rod([x*1.14,4.53,-5.54],[x,4.51,3.29],.164,d.trim,6);
    }
    antenna(b,d,-12.1,2.95,-18.54,5.21,1.06,-.33);
    b.rod([-14,-5,-19],[-14,3,-19],.41,P.iron);
    b.rod([-14,1.4,-19],[-12.1,2.91,-18.51],.28,d.trim);
    yield;
    for(const k of both)b.at(k*3.84,0,-1.79,()=>{
        const x=0;
        b.box(x,.57,0,3.54,1.11,1.19,d.shell,.08);
        b.box(x,1.14,0,3.68,.17,1.22,d.trim,.032);
        b.box(x,1,.62,3.42,.054,.084,d.lamp);
        for(let j=-1;j<2;j++){
            const u=j*1.14;
            b.at(u,1.49,0,()=>{
                b.box(0,0,0,1.09,.77,.13,P.iron,.046);
                b.box(0,0,.077,.98,.67,.042,scan);
                if(j)board(b,0,0,.09,.83,.44,j>0?P.lamp:d.lamp,6);
                else for(const r of [.11,.24,.31])dial(b,0,0,.147,r,blue);
                for(let n=0;n<6;n++)b.box(n*.157-.39,-.44,.16,.111,.063,.133,n%4?P.black:amber);
            },0,-.53);
            b.box(u,.56,.63,.94,.71,.12,P.iron);
            for(let n=0;n<7;n++)b.box(u,.34+n*.073,.695,.76,.038,.045,P.black,0);
        }
        rail(b,0,.03,-.76,3.36,d.edge);
    },-k*.43);
    yield;
    // Brass orbits on the chart stand follow the inclination of Cantle's rings.
    b.cyl(0,0,-2.64,.77,.17,P.iron);
    b.cyl(0,.16,-2.64,.53,.74,d.shell,12,.31);
    b.cyl(0,.89,-2.64,.34,.16,d.edge,14,.91);
    b.cyl(0,1.05,-2.64,.93,.068,d.lamp,24);
    b.cyl(0,1.12,-2.64,.93,.051,P.iron,24);
    b.cyl(0,1.17,-2.64,.057,.79,P.brass);
    b.ball(0,1.93,-2.64,.29,.28,.29,d.edge,15);
    b.at(0,1.94,-2.64,()=>{
        for(let i=0;i<5;i++){
            const r=.43+i*.15;
            b.lathe(0,0,0,[[r,.019],[r-.029,.022],[r-.04,.012],[r,-.017]],42,i===1||i===2?amber:blue);
            b.ball(sin(i*1.97)*r,0,cos(i*1.97)*r,.047,.047,.047,i%2?P.ice:P.bone,8);
        }
    },0,.35,-.36);
    glow.add(0,1.9,-2.45,1.67,0x4ab7ff,.27);
    shadows.push([0,0,-2.64,1,.83,.82],[-3.84,0,-1.79,2.36,1.47,.74],[3.84,0,-1.79,2.36,1.47,.74]);
    lights.push({p:[0,2.45,-2.14],i:3.71,r:4.7,soft:.74,cool:1});
    anchors(set,[-3.64,2.99,-1.71],[3.59,2.92,-1.7],[.02,2.83,-2.21]);
    return [[-1.43,-.69,.99,'point'],[.82,.38,-1.46,'listen'],[-3.84,-.59,2.75,'read','perch'],[3.42,.84,-1.02,'watch']];
}

// Hull fitters eat along the outside edge of the torus. The bay behind
// their flight board is open to a view of the opposite construction slips.
function* mess(set){
    const {b,interior:d,lights,glow,shadows}=set;
    set.eye=[2.19,1.98,7.89];set.target=[.04,1.57,-1.13];
    b.box(0,4.33,0,20,.62,14,d.shell);
    b.box(4.44,2,-4.41,7.55,4.37,.64,d.shell);
    viewport(b,d,-3.66,-4.41,8.82,3.16);
    torus(b,d,-13,-1.68,-17,27,-.11);
    for(const x of [-29,-15,-1]){
        for(const k of both)b.box(x+k*5,4.6,-40,.76,9,.79,d.edge);
        bridgeCrane(b,d,x,9.3,-40,12.41);
    }
    for(let i=0;i<4;i++){
        const z=1.48-i*1.72;
        b.box(0,3.93,z,18,.29,.26,d.trim);
        b.box(0,3.74,z,8.23,.069,.11,P.ice);
    }
    yield;
    b.box(3.64,1.96,-3.64,5.66,3.96,.79,d.trim,.056);
    filterBank(b,3.73,3.47,-3.18,5,7,d.shell,d.lamp);
    wallDrinks(b,d,3.73,.91,-3.18,4.18,2);
    b.box(3.64,2.52,-3.04,4.27,1.19,.15,P.hullDark);
    // Painted blueprint of a rib cage with numbered stations replaced
    // by tick marks. Thin blue construction lines show a cross section.
    for(let i=-6;i<=6;i++){
        const u=3.64+i*.274,h=.16+.18*cos(.26*i);
        b.box(u,2.54,-2.945,.013,.98,.014,d.shell);
        for(const k of both){
            b.box(u,2.54+k*h,-2.91,.121,.023,.013,blue);
            b.rod([u,2.54+k*h,-2.904],[u+.18,2.54+k*(h-.09),-2.904],.009,blue,5);
        }
        b.box(u,2.54,-2.899,.014,h*1.98,.02,i%3===0?amber:blue);
    }
    countertop(b,d,3.72,-1.31,4.69,d.trim);
    onDuty(set,3.3,-2.31,-.34,'offer');
    yield;
    // A compact cutaway of a ship's drive, suspended from an inspection
    // hoist above a rack of flight plans.
    b.box(-3.64,3.33,-1.48,4.56,.23,.68,d.edge);
    for(const k of both){
        b.rod([-3.64+1.98*k,3.42,-1.49],[-3.64+1.98*k,4.23,-1.49],.093,P.iron);
        b.rod([-3.64+.81*k,3.29,-1.49],[-3.64+.81*k,2.29,-1.49],.021,P.steel);
    }
    b.at(-3.64,1.96,-1.51,()=>{
        b.cyl(0,-1.43,0,.37,2.67,d.shell,12);
        b.cyl(0,-1.71,0,.64,.59,P.iron,14,.32);
        for(let i=0;i<9;i++)b.cyl(0,-1.07+i*.264,0,.43,.127,i%3===1?d.lamp:d.trim,12);
        for(let i=0;i<6;i++)b.at(0,0,0,()=>b.box(0,.12,.43,.13,2.71,.12,d.shell),i*tau/6);
        b.cyl(0,1.23,0,.54,.23,d.edge,14,.37);
        b.cyl(0,1.47,0,.32,.06,blue,14);
    },-.4,0,PI/2);
    b.box(-3.56,.51,-1.42,3.66,1.02,.92,d.shell);
    b.box(-3.56,1.06,-1.42,3.89,.13,1.01,d.edge);
    for(let i=0;i<4;i++)board(b,-4.91+i*.91,.55,-.92,.74,.58,P.ice,5);
    b.box(0,.46,1.53,.61,.92,.72,d.shell);
    b.box(0,.94,1.53,1.59,.099,.89,d.trim,.038);
    for(const k of both){
        b.box(.42*k,1.02,1.57,.48,.045,.36,P.iron);
        tumbler(b,.37*k,1.05,1.62,1.35);
    }
    shadows.push([-3.56,0,-1.42,2.21,.93,.7],[3.72,0,-1.31,2.85,1.3,.73],[0,0,1.53,1,.76,.75]);
    lights.push({p:[-3.54,2.93,-1.01],i:4.71,r:4.46,soft:.87,cool:1},{p:[3.72,2.51,-2.1],i:3.71,r:4.69,soft:.82});
    glow.add(-3.61,2.03,-1.41,1.63,d.colour,.25,0,.31);
    anchors(set,[-3.68,3.25,-1.48],[3.3,3.36,-1.97]);
    return [[-1.19,1.41,1.43,'mug','perch',.99],[1.43,1.41,-1.25,'talk','perch',.99],[-2.86,.13,-1.93,'watch'],[3.24,.32,-1.08,'sip']];
}

// The Assembly kept the carrier galley's pass and long trestles. Hot
// dishes, herbs and small personal mementos now cover the flight deck metal.
function* galley(set){
    const {b,interior:d,lights,glow,shadows}=set;
    set.eye=[-.84,2.18,7.48];set.target=[.02,1.41,-1.51];
    b.box(0,4.21,0,21,.55,14,d.shell);
    b.box(0,2.18,-4.69,19,4.36,.74,d.shell);
    for(let i=0;i<5;i++){
        const z=-3.68+1.64*i;
        b.box(0,3.76,z,18,.29,.27,d.trim);
        b.box(0,3.62,z,5.86,.071,.11,P.lampSoft);
    }
    for(let i=0;i<3;i++){
        const u=-4.14+3.68*i;
        plants(b,u,2.97,-3.98,3.58,{hull:d.trim,lamp:d.lamp,variant:1+i});
        b.box(u,3.79,-4.01,3.51,.091,.66,P.teal);
    }
    yield;
    // Thin wire frames holding old crew portraits and coloured patches.
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        const x=1.01+i*.61,y=1.34+.57*j;
        b.at(x,y,-4.26,()=>{
            b.box(0,0,0,.54,.51,.11,P.brass);
            b.box(0,0,.062,.46,.41,.035,[P.hullLight,d.edge,P.ox,P.hullDark][(i+j)%4]);
            b.ball(0,.03,.096,.073,.088,.028,P.bone,7);
            b.ball(0,-.116,.098,.155,.069,.03,i%2?P.iron:P.copper,7);
        },0,0,b.rand(-.06,.06));
    }
    notice(b,d,4.12,1.97,-3.22,2.59,1.72);
    b.box(4.12,.8,-3.19,2.53,1.64,.69,P.iron);
    b.box(4.12,1.02,-2.89,2.81,.12,1.12,d.trim);
    wallDrinks(b,d,-3.32,1.01,-4.32,3.74,2);
    filterBank(b,-3,2.51,-4.01,4.66,6,P.iron,P.lamp);
    countertop(b,d,-3.44,-1.81,5.93,d.trim);
    for(let i=0;i<3;i++){
        const u=-4.64+i*1.19;
        b.cyl(u,1.15,-1.73,.39,.39,i===1?P.copper:P.steel,14);
        b.cyl(u,1.54,-1.73,.41,.14,P.iron,14,.16);
        b.cyl(u,1.68,-1.73,.081,.064,P.brass,8);
        for(const k of both)b.box(u+k*.42,1.46,-1.73,.21,.068,.14,P.black);
        glow.drift(u+.14,1.6,-1.69,.36,0xffd5a1,.17,.36+.11*i,1.04,.19);
    }
    onDuty(set,-2.61,-2.96,.26,'read');
    yield;
    for(const x of [-3.44,0,3.64])pendant(b,x,2.84,-1.02,3.86,.28,d.edge);
    b.at(.24,0,.21,()=>{
        b.box(0,.873,0,1.51,.16,4.38,P.oak,.03);
        for(const k of both){
            b.box(0,.4,k*1.49,1.14,.81,.19,P.iron);
            b.box(k*.74,.93,0,.074,.09,4.39,P.brass);
            for(let i=0;i<4;i++){
                const z=-1.52+i*.98;
                b.cyl(k*.4,.959,z,.224,.057,d.trim,14);
                b.cyl(k*.4,1.017,z,.19,.021,i%2?P.rust:P.tan,14);
                tumbler(b,k*.29,.97,z+.35,1.29);
                b.box(k*.52,.969,z+.31,.186,.014,.026,P.steel);
            }
        }
        lantern(b,.04,.96,.11,1.29);
        bottle(b,0,.96,-.66,.35,1);bottle(b,.09,.96,.87,.36,2);
    },.22);
    b.at(-4.89,0,1.12,()=>plants(b,0,.69,0,4.56,{hull:d.trim,lamp:d.lamp,variant:3}),1.42);
    shadows.push([.33,0,.26,1.2,2.43,.75],[-3.44,0,-1.81,3.89,1.36,.84]);
    lights.push({p:[.26,1.61,.39],i:2.09,r:3.22,soft:.56},{p:[-3.01,2.59,-2.72],i:4.53,r:4.71,soft:.83},
        {p:[1.14,3.57,-3.62],i:7.25,r:6.62,soft:1.04,cool:1});
    anchors(set,[3.79,3.04,-2.45],[-3.36,3.06,-2.51]);
    return [[1.46,-.56,-1.31,'mug','perch',.96],[-1.19,-.08,1.44,'talk','perch',.96],[-3.33,.81,1.24,'carry'],[3.44,-.94,-.42,'read']];
}

// An old pipeline flange became the window above Torchwell's round
// drinks rail. The pressure needles on the other wall are still live.
function* lowLight(set){
    const {b,interior:d,lights,glow,shadows}=set;
    set.eye=[1.43,1.66,7.53];set.target=[.1,1.62,-1.23];
    const x=-2.61,z=-4.05,y=2.14;
    set.look.opening={at:[x,y-1.94,z],w:3.88,h:3.88,round:true};
    b.box(0,4.76,0,20,.62,14,d.shell);
    b.box(4.29,2.24,z,9.34,4.73,.79,d.shell);
    b.box(-7.12,2.36,z,4.51,4.81,.83,d.shell);
    b.at(x,y,z,()=>{
        b.lathe(0,0,0,[[1.98,-.19],[1.94,.21],[2.13,.53],[2.21,.57],[2.41,.4],[3.6,.37]],40,P.iron);
        b.lathe(0,0,0,[[2.22,.55],[2.34,.57],[2.41,.54]],40,d.trim);
        b.lathe(0,0,0,[[1.94,.2],[1.98,.32],[2,.31]],40,amber);
        for(let i=0;i<24;i++)b.at(0,0,0,()=>{
            b.cyl(0,.52,2.32,.071,.11,P.steel,6);
            if(i%3===0)b.box(0,.46,2.59,.23,.39,.61,d.edge,.041);
        },i*tau/24);
    },0,PI/2);
    vessel(b,d,-16,-7,-24,3.54,16,true);
    b.box(-13,-1.4,-12,12,.57,1.63,d.trim);
    for(let i=0;i<4;i++)pipe(b,[[-7.76,4.08,1.1-i*.52],[5.33,4.08,1.1-i*.52],[6.26,3.24,1.1-i*.52],[6.26,0,1.1-i*.52]],.15,i%2?P.iron:d.trim,1.41);
    yield;
    for(let i=0;i<4;i++){
        const u=.49+i*1.41;
        b.box(u,2.09,-3.56,1.27,3.97,.45,P.hullDark,.095);
        gauge(b,u,2.98,-3.24,.39);
        b.cyl(u+.42,.1,-3.21,.086,3.92,d.trim);
        b.cyl(u+.42,1.89,-3.21,.093,.43,amber);
        glow.add(u,2.96,-3.11,.96,d.colour,.25);
    }
    wallDrinks(b,d,3.27,1.06,-3.24,4.31);
    countertop(b,d,3.54,-1.07,5.08,P.iron,-.11);
    for(const k of both)pendant(b,3.31+k*1.42,2.66,-1.29,4.54,.22,P.copper);
    onDuty(set,3.22,-2.23,-.27);
    plaque(b,'LOW LIGHT',3.24,3.66,-2.38,4.67,.67,d.lamp);
    yield;
    b.lathe(x,0,-1.92,[[.83,0],[.83,.18],[.59,.21],[.59,.87],[1.38,.93],[1.38,1.08],[0,1.08]],32,d.trim);
    b.cyl(x,.92,-1.92,1.39,.077,P.lampSoft,32);
    b.cyl(x,1.08,-1.92,1.31,.048,P.iron,32);
    for(const k of both){
        bottle(b,x+.91*k,1.13,-1.89,.33,k+3);
        tumbler(b,x+k*.69,1.13,-1.54,1.34);stool(b,x+k*.91,-.36,.71);
    }
    lantern(b,x,1.13,-1.49,1.48);
    b.at(-4.83,1.72,-2.34,()=>notice(b,d,0,0,0,1.46,1.34),.49);
    shadows.push([x,0,-1.92,1.76,1.41,.81],[3.54,0,-1.07,3.26,1.19,.76]);
    lights.push({p:[x,1.55,-1.48],i:1.75,r:3.71,soft:.49},{p:[x,2.13,-3.67],i:6.62,r:6.6,soft:1.71,cool:1},
        {p:[3.35,2.56,-2.44],i:4.71,r:4.67,soft:.97});
    anchors(set,[-3.74,2.94,-2.1],[3.5,3.32,-1.73]);
    return [[-.73,-1.55,-1.22,'talk','perch',1.13],[1.56,1.34,.71,'sip'],[-2.64,.44,1.78,'listen'],[3.16,.24,-1.16,'mug','perch']];
}
