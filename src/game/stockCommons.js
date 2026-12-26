// Public rooms follow the station's job. A pilot can meet the same contact
// in a freight hall, a garden, an operations pit or a maintenance gallery.
import {K,paint} from './opusHelixKit.js';
import {P,pipe,crate,bottle,tumbler,pendant,gauge,seal} from './opusHelixProps.js';
import {anchor,board,dial,rail,truss} from './stationRooms.js';
import {plants,alcove} from './stockArchitecture.js';
import {cable,plaque,bridgeCrane} from './orbitalLandmarks.js';
import {flyAlong} from './dockHulls.js';
import {portPerson} from './portPeople.js';

const {PI,sin,cos}=Math,both=[-1,1];
const porcelain=paint(0xddedf2,K.metal,.37);
const cabinets=paint(0x263244,K.metal,.33),paper=paint(0xfde5b5,K.cloth,.14);
const families={
    'trade-port':manifest,quarantine:manifest,
    resort:terrace,biosphere:terrace,observatory:terrace,
    'data-relay':control,fortress:control,garrison:control,stockade:control,
    refinery:maintenance,gasworks:maintenance,shipyard:maintenance
};

// Keep the original mezzanine counter as one of the station plans.
export function commonPlan(family,variant){
    if(family==='trade-port'&&variant===0||family==='data-relay'&&variant===0||
        family==='garrison'&&variant===1||family==='shipyard'&&variant===2||
        family==='quarantine'&&variant===1||family==='gasworks'&&variant===0||
        family==='resort'&&variant===2||family==='observatory'&&variant===0)return null;
    return commonRoom;
}

function* commonRoom(set){
    const {stock:s,b,lights,seats,people}=set;
    const {eye,target,places,staff,boardAt,guildAt,phoneAt}=families[s.family](set);
    set.eye=eye;
    set.target=target;
    // The operator's radio and the live task board are separate places.
    anchor(set,'missions',...boardAt);
    anchor(set,'guilds',...guildAt);
    anchor(set,'message',...phoneAt);
    const [x,y,z]=phoneAt;
    b.at(x,y-.43,z,()=>{
        b.box(0,0,0,.42,.31,.16,s.rib,.025);
        board(b,0,0,.085,.29,.16,s.lamp,3);
        b.rod([.13,.14,0],[.13,.41,0],.011,P.steel,5);
    },-.1,-.38);
    for(const [a,dy,c] of [boardAt,guildAt]){
        lights.push({p:[a,dy-.22,c+1],i:4.7,r:4.8,soft:1.04,cool:a===boardAt[0]?1:0});
    }
    lights.push({p:[0,3.55,2],i:7.7,r:7.6,soft:1.19},{p:[.5,2.4,-3.6],i:8.4,r:8.9,soft:1.02,cool:1});
    set.traffic=(t,a,e)=>{
        flyAlong(a,((t*1.16+93+s.seed%37)%220)-110,3.3,-39,1,0,0,.25);
        flyAlong(e,82-((t*1.81+70+s.seed%23)%164),1.53,-26,-1,0,0,-.24);
    };
    yield;
    const [who,u,v,face,task,coat]=staff;
    // The rim stands 1.07 m high. Leave finger clearance as the clerk
    // leans over it, and room for the pouring hand behind the rim.
    portPerson(set,who,u,v,face,task,{dress:{coat,vest:coat},stance:'plant',bench:1.16});
    yield;
    for(let i=0;i<people.length+Object.keys(seats).length;i++){
        const guest=seats['lounge'+i],id=people[i]??guest.id;
        const [px,pz,yaw,job,stance,table]=places[i];
        // Never ask a pilot in a sealed mask to take a sip.
        const action=guest?.masked&&job==='mug'?'listen':job;
        portPerson(set,guest??id,px,pz,yaw,action,{contact:id,stance,table});
        yield;
    }
}

function counter(b,s,x,z,w,p=s.rib,yaw=0){
    b.at(x,0,z,()=>{
        b.box(0,.52,0,w,1.04,.92,s.hull,.064);
        b.box(0,1.015,0,w+.14,.105,1.05,p,.036);
        b.box(0,.899,.47,w-.14,.036,.047,s.lamp);
        for(let i=0;i<4;i++){
            const cx=(i-1.5)*w/4;
            b.box(cx,.47,.46,w*.238,.73,.079,s.plate,.023);
            b.box(cx,.71,.509,w*.163,.071,.02,s.rib);
            b.box(cx,.71,.524,w*.12,.028,.019,p);
        }
        b.rod([-w*.47,.21,.65],[w*.47,.21,.65],.034,p,7);
        for(const k of both)b.rod([k*w*.46,.21,.42],[k*w*.46,.21,.65],.034,p,7);
    },yaw);
}

function coffeeTable(set,x,z,r=.68,material=P.oak){
    const {b,stock:s,shadows}=set;
    // The short axis lies between the facing stools. Keep the table
    // edge outside the guests' resting hands and their data slates.
    b.cyl(x,.011,z,.33,.06,s.rib,13);
    b.cyl(x,.03,z,.062,.64,P.steel,8);
    b.at(x,0,z,()=>{
        b.cyl(0,.636,0,r,.092,material,22);
        b.cyl(0,.73,0,r*.96,.016,s.plate,22);
    },0,0,0,[.58,1,1]);
    b.cyl(x,.75,z,.132,.041,s.rib,8);
    tumbler(b,x+.04,.792,z,1.1);
    shadows.push([x,0,z,r*.58+.23,r+.23,.68]);
}

// The pilasters sit outside the window so a low sight line across the
// room still shows the traffic below the sill.
function windowWall(b,s,x,z,w,h,bays){
    b.box(x,.33,z,w,.66,.76,s.hull);
    b.box(x,.695,z+.13,w,.09,.69,s.trim);
    b.box(x,h,z,w+.36,.43,.65,s.rib);
    for(let j=0;j<=bays;j++){
        const u=x+w*(j/bays-.5);
        b.box(u,h*.5,z,.115,h,.4,s.plate);
        if(j===0||j===bays){
            b.box(u,h*.5,z,.41,h,.67,s.rib,.043);
            b.box(u,h*.52,z+.36,.035,h*.56,.04,s.lamp);
        }
    }
}

function shell(b,s,h){
    b.box(0,h+.25,0,16,.47,14,s.hull);
    for(const k of both){
        b.box(7.21*k,h/2,.27,.54,h,12,s.rib);
        for(const z of [-3.6,-.7,2.2]){
            b.box(6.88*k,h/2,z,.36,h,.41,s.plate);
            b.box(6.67*k,h/2,z,.076,h*.61,.22,s.lamp);
        }
    }
}

// Freight halls have a wall of bonded lockers. At a clinic the freight
// hatch becomes a pass-through steriliser with a clean examination bay.
function manifest(set){
    const {b,stock:s,lights}=set;
    const clinic=s.family==='quarantine',k=s.variant===2?-1:1;
    const x=-k*3.59;
    shell(b,s,4.36);
    b.box(x,2.19,-4.41,7.23,4.5,.51,clinic?porcelain:s.hull);
    windowWall(b,s,3.45*k,-4.5,6.99,4.24,clinic?2:4);
    for(let j=0;j<4;j++){
        b.box(0,4.18,-3+j*1.91,14,.32,.41,s.rib);
        b.box(x,4,-3+j*1.91,4.34,.04,.16,s.lamp);
    }
    for(let i=0;i<6;i++)for(let j=0;j<4;j++){
        const u=x+(i-2.5)*.95,y=.46+.742*j;
        b.box(u,y,-3.94,.907,.687,.46,clinic?porcelain:i%3===0?s.trim:s.rib,.032);
        b.box(u+.21,y+.11,-3.69,.27,.21,.05,P.black);
        b.box(u+.21,y+.11,-3.65,.18,.045,.04,(i+j+s.variant)%4?s.lamp:P.black);
        b.box(u-.28,y-.17,-3.69,.17,.051,.05,clinic?s.trim:P.steel);
    }
    plaque(b,s.name,x,3.45,-3.54,5.91,.73,s.lamp,s.plate);
    counter(b,s,x,-1.69,5.45,clinic?porcelain:P.brass);
    b.at(x+k*1.66,1.23,-1.71,()=>board(b,0,0,0,.69,.36,s.lamp,5),-.28,-.4);
    if(clinic){
        // Two halves of a pressure seal, with the oxygen circulation
        // pipes coming down from the service void above.
        for(const side of both){
            b.box(k*3.61+side*2.15,2,-3.37,.54,4,.79,porcelain,.1);
            pipe(b,[[k*3.61+side*2.47,4.22,-3.57],[k*3.61+side*1.82,3.74,-3.57],[k*3.61+side*1.79,1.3,-3.56]],.074,s.trim);
        }
        b.box(k*3.61,3.59,-3.38,4.15,.82,.59,porcelain,.084);
        for(const [w,h] of [[.72,.23],[.23,.72]])b.box(k*3.61,3.6,-3.04,w,h,.064,s.lamp);
        for(let j=0;j<3;j++){
            b.cyl(x-k*(1.08+j*.38),1.079,-1.71,.136,.37,P.steel,12);
            b.cyl(x-k*(1.08+j*.38),1.25,-1.71,.15,.11,s.lamp,12);
        }
    }else{
        // The clerk can see the outside weighbridge directly.
        for(const a of [-1,1])b.rod([a*6,4.41,-3.83],[a*5.06,2.87,-3.83],.089,s.trim,6);
        for(let i=0;i<3;i++)b.at(x-k*(.97+i*.53),1.07,-1.58,()=>crate(b,.49,.45,.58,s.plate,s.trim),i*.11);
        cable(b,[k*.36,4,-3.12],[k*6.86,3.84,-3.12],.65,.038);
        rail(b,k*3.54,0,-3.51,6.14,P.brass);
    }
    const tx=k*3.06;
    b.box(tx,1.87,-2.62,3.17,.54,.35,s.hull);
    b.box(tx,1.02,-2.62,.31,2.02,.37,s.rib);
    board(b,tx,1.99,-2.33,2.82,1.32,s.lamp,9);
    b.box(0,.71,-1.41,.63,1.39,.45,s.rib,.04);
    lights.push({p:[x,2.96,-1.95],i:4.33,r:5,soft:.8,cool:clinic?1:0});
    return {eye:[k*(clinic?-.94:2.52),clinic?1.64:2.33,7.75],target:[0,1.66,-.83],
        boardAt:[tx,2.93,-2.14],guildAt:[x,2.73,-1.43],phoneAt:[0,1.91,-1.4],
        staff:['crew',x,-2.54,.12,'work',clinic?0x9fc6d7:0x69402c],
        places:[[x+.23,-.52,PI-.39,'read'],[k*2.02,-1.18,2.25*k,'watch'],[x+1.48*k,.46,-2*k,'talk'],[k*4.28,-1.29,-k*2.18,'read']]};
}

// Inhabited stations reserve the longest view for visitors. The garden
// walks under irrigation troughs, the observatory opens onto its telescope,
// and a resort's illuminated tiers are visible through the bay window.
function terrace(set){
    const {b,stock:s,glow,lights}=set;
    const garden=s.family==='biosphere',survey=s.family==='observatory';
    const k=s.variant===1?1:-1,x=k*3.86,d=-k*3.18;
    shell(b,s,4.76);
    windowWall(b,s,0,-4.64,14.4,4.56,6);
    for(let i=0;i<4;i++){
        const z=2.1-1.94*i;
        const arc=[];
        for(let j=0;j<=16;j++){
            const t=PI*j/16;
            arc.push([7.24*cos(t),1.65+2.86*sin(t),z]);
        }
        b.tube(arc,.163,7,s.trim);
        if(i%2===0)b.tube(arc.map(([u,v,z])=>[u,v-.127,z+.079]),.025,5,s.lamp);
    }
    const hosted=s.location.services.bar;
    counter(b,s,x,-1.92,4.28,survey?cabinets:P.oak);
    if(hosted)for(let i=0;i<5;i++)bottle(b,x+(1.45-.224*i)*k,1.08,-1.98,.24+.06*(i%3),i+2);
    else board(b,x+k*1.12,1.32,-1.86,.75,.39,s.lamp,4);
    b.box(x,2.77,-3.04,4.18,.87,.27,s.rib);
    for(const a of both){
        b.rod([x+1.81*a,2.7,-3.04],[x+1.81*a,4.77,-3.04],.025,P.steel,5);
        seal(b,x+1.69*a,2.75,-2.86,.224,survey?'star':'trade',P.brass);
    }
    plaque(b,s.name,x,2.74,-2.88,2.57,.73,s.lamp);
    for(const a of both){
        b.box(d+a*1.16,1.33,-2.6,.059,2.67,.074,s.rib);
        b.box(d+a*1.16,1.33,-2.55,.022,2.38,.026,s.lamp);
    }
    board(b,d,1.94,-2.57,2.35,1.07,s.lamp,7);
    b.box(.02,.73,-3.27,.56,1.46,.51,s.rib,.03);
    const tx=-k*2.52;
    coffeeTable(set,tx,.64,.71,survey?cabinets:P.brass);
    if(garden){
        for(let j=0;j<3;j++){
            plants(b,-k*5.26,.36+.98*j,-1.36,2.61,s);
            b.box(-k*5.26,1.02+j*.98,-1.37,2.41,.054,.21,s.lamp);
        }
        for(const u of [-1,1])b.box(-k*5.26+u*1.26,1.78,-1.32,.08,3.54,.12,s.plate);
        plants(b,x,3.33,-2.46,4.84,s);
        plants(b,.15,.86,-4.01,2.18,s);
        for(let j=0;j<4;j++)b.cyl(x-1.8+.43*j,1.08,-1.89,.13,.23,P.copper,9);
        lights.push({p:[-k*5,2.81,.05],i:4.9,r:4.22,soft:.88});
    }else if(survey){
        // A jointed optical tube and its counterweight rotate as one
        // assembly above the visitor deck, set against the planet.
        b.ghost(()=>b.at(-1.26*k,-.9,-12.4,()=>{
            b.cyl(0,0,0,.91,.9,s.rib,12);
            for(const a of both)b.box(a*.72,1.36,0,.27,2.51,.48,s.plate,.048);
            b.at(0,2.32,0,()=>{
                b.cyl(0,-2.21,0,.61,4.55,s.plate,14);
                for(const v of [-2.27,-1.94,-.36,1.75,2.26])b.cyl(0,v,0,.68,.14,s.rib,14);
                b.cyl(0,2.4,0,.62,.034,s.lamp,14);
                b.rod([0,-1.08,0],[0,-1.08,1.6],.103,P.steel,6);
                b.box(0,-1.08,1.64,.52,.57,.53,s.hull,.04);
            },.8,.46,-.98*k);
        },.31));
        for(const r of [.54,.89,1.24]){
            b.at(.04,3.47,0,()=>dial(b,0,0,0,r,r===.89?s.lamp:P.brass),r*.24,.81,r);
        }
    }else{
        // A brazed, suspended canopy over the two café tables.
        for(let i=0;i<3;i++){
            const r=1.42-.27*i;
            b.lathe(tx,3.44-i*.19,.67,[[r,0],[r,.111],[r-.071,.111],[r-.071,0]],28,i===1?s.lamp:P.brass);
        }
        for(const a of both){
            b.rod([tx+a*1.38,4.81,.67],[tx+a*1.38,3.46,.67],.023,P.brass,5);
            b.rod([tx+a*1.38,3.46,.67],[tx+a*.84,3.1,.67],.023,P.brass,5);
        }
        for(let i=0;i<3;i++)pendant(b,x-1.09+1.11*i,2.25,-1.43,4.81,.137,P.brass);
        plants(b,x+k*.85,.35,-.73,2.58,s);
        b.box(x+k*.85,.14,-.73,2.7,.28,1,s.plate,.031);
        glow.add(tx,3.19,.67,1.61,s.colour,.37,0,.48);
    }
    return {eye:[k*(garden?1.67:survey?-1.92:2.34),garden?1.69:survey?1.86:2.15,7.88],target:[0,1.73,-.84],
        boardAt:[d,2.83,-2.52],guildAt:[x,3.32,-2.74],phoneAt:[0,1.92,-3.26],
        staff:['docker',x,-2.92,-k*.18,hosted?'pour':'offer',garden?0x395e44:survey?0x333756:0x9b593d],
        places:[[tx-k*.98,.64,k*1.54,'talk','sit',.75],[tx+k*.98,.64,-k*1.54,hosted?'mug':'listen','sit',.75],
            [k*2.54,-.74,k*2.65,'read'],[k*.75,-2.14,-2.12*k,'watch']]};
}

// The observation slit sits above the board. The duty officer works
// behind a secure desk, while pilots can walk around the plotting table.
function control(set){
    const {b,stock:s,lights}=set;
    const cells=s.family==='stockade',comms=s.family==='data-relay',bunker=s.family==='fortress';
    const k=s.variant===2?-1:1,desk=k*4.02,tx=-k*1.28;
    shell(b,s,4.28);
    windowWall(b,s,0,-4.65,14.46,3.86,8);
    b.box(0,.82,-4.46,15,1.67,.44,s.hull);
    b.box(0,3.83,-4.32,15,.81,.62,cabinets);
    for(let i=-5;i<=5;i++){
        const x=i*1.23;
        b.at(x,1.21,-3.89,()=>board(b,0,0,0,1.07,.58,s.lamp,5),0,-.35);
        b.box(x,1.62,-4.05,1.19,.073,.06,s.lamp);
        if(i%2)b.box(x,3.63,-3.98,.68,.06,.26,P.ice);
    }
    for(const a of both){
        b.at(a*5.88,0,-2.89,()=>alcove(b,s,a),-a*.56);
        b.rod([a*6.86,1.28,.21],[a*4.53,4.04,.21],.226,s.plate,6);
        b.rod([a*6.61,1.23,.21],[a*4.29,3.94,.21],.052,s.lamp,6);
    }
    counter(b,s,desk,-.71,3.68);
    if(!cells){
        plaque(b,s.name,desk,2.83,-2.65,3.65,.71,s.lamp,s.rib);
        for(const a of both)b.rod([desk+a*1.68,3.11,-2.65],[desk+a*1.68,4.26,-2.65],.037,P.steel,5);
    }
    b.at(desk-.94*k,1.335,-.71,()=>board(b,0,0,0,.66,.36,s.lamp,5),.3*k,-.27);
    b.cyl(tx,0,.072,1.43,.16,s.rib,12);
    b.cyl(tx,.16,.072,.77,.71,s.hull,12,.51);
    b.cyl(tx,.73,.072,1.21,.31,s.plate,12,1.41);
    b.cyl(tx,1.04,.072,1.36,.06,P.black,12);
    b.lathe(tx,1.104,.072,[[1.27,0],[1.22,0]],24,s.lamp);
    for(let j=0;j<12;j++)b.at(tx,1.09,.072,()=>b.box(0,0,1.17,.23,.036,.091,j%3?s.plate:s.lamp),j*PI/6);
    s.table(set,tx,.072);
    if(cells){
        // Intercom grille and document drawer separate the two sides.
        plaque(b,s.name,desk,3.44,-.69,3.61,.71,s.lamp,s.rib);
        for(let i=0;i<=12;i++)b.box(desk-1.71+i*.285,2.72,-.83,.061,3.26,.106,s.plate);
        for(const y of [1.71,2.7,3.85])b.box(desk,y,-.87,3.51,.097,.113,s.rib);
        b.box(desk+.64*k,1.19,-.27,1.03,.22,.33,s.rib,.02);
        for(let j=0;j<5;j++)b.box(-k*4.33,.81+j*.65,-2.17,2.26,.57,.56,s.rib,.067);
        for(let i=0;i<4;i++)b.box(-k*4.37-.84+i*.54,2.16,-1.88,.094,4.29,.17,s.trim);
    }else if(comms){
        for(let j=0;j<3;j++){
            const x=-k*(4.22+j*.77);
            b.box(x,1.95,-2.33,.76,3.9,.61,s.rib);
            for(let i=0;i<12;i++){
                b.box(x,.46+i*.256,-2.02,.66,.208,.056,P.black);
                b.box(x+.15,.46+i*.256,-1.96,.29,.052,.045,(i+j)%3?s.lamp:P.red);
            }
            cable(b,[x,3.74,-2.11],[x+1.94*k,4.26,.8],.67,.073,s.trim);
        }
    }else{
        for(let j=0;j<(bunker?5:3);j++){
            const z=-3.27+j*1.37;
            truss(b,0,3.91,z,14,.62,s.rib);
            if(bunker)for(const a of both)b.box(a*3.16,3.43,z,2.42,.09,.16,s.lamp);
        }
        if(!bunker)for(let i=0;i<4;i++){
            const x=-k*(4.01+i*.69);
            b.box(x,1.29,-2.69,.67,2.58,.54,s.plate,.05);
            b.box(x,1.29,-2.4,.56,2.33,.09,s.rib);
            for(let j=0;j<4;j++)b.box(x,2.08-j*.071,-2.34,.33,.041,.039,s.plate);
            b.ball(x,2.76,-2.58,.22,.215,.23,i%2?s.trim:P.bone,10);
        }
    }
    lights.push({p:[tx,2.09,.21],i:3.34,r:5.7,soft:.66,cool:1});
    set.shadows.push([tx,0,.071,1.47,1.49,.72],[desk,0,-.71,2.36,.93,.71]);
    return {eye:[-k*(comms?2.54:bunker?.32:1.75),comms?2.32:cells?1.57:bunker?2.76:2.1,7.93],
        target:[.02,1.56,-.88],boardAt:[tx,2.61,.072],guildAt:[desk,3.16,-1.8],phoneAt:[desk-k*1.51,1.71,-.68],
        staff:['crew',desk,-1.67,-.1*k,'work',cells?0x443630:0x2a466e],
        places:[[-k*3.14,.42,1.57*k,'point'],[k*.74,.28,-1.54*k,'read'],[k*3.52,.62,2.94*k,'talk'],[-k*.35,-1.87,-2.45*k,'watch']]};
}

// In these rooms the crew can see the plant from the service window.
// A rail separates the meal tables from the machinery.
function maintenance(set){
    const {b,stock:s,glow,lights}=set;
    const gas=s.family==='gasworks',yard=s.family==='shipyard';
    const k=s.variant===0||gas&&s.variant===2?-1:1,bar=-3.56*k;
    const work=3.38*k;
    shell(b,s,4.92);
    b.box(bar,2.38,-4.21,7.13,4.98,.54,s.rib);
    windowWall(b,s,work,-4.3,7.06,4.65,3);
    b.box(bar,2.16,-3.93,4.9,3.8,.4,s.hull);
    b.box(bar,1.81,-3.66,4.65,2.46,.21,P.black);
    for(const a of both){
        b.box(bar+a*2.39,1.73,-3.38,.26,3.44,.63,s.trim,.048);
        b.box(bar+a*2.39,1.85,-3.05,.07,1.59,.05,s.lamp);
        for(let i=0;i<5;i++){
            const u=bar+a*(.23+.43*i);
            b.box(u,2.29,-3.54,.41,1.26,.24,s.plate);
            b.box(u,2.29,-3.39,.27,.87,.088,i===1?s.lamp:s.rib);
        }
        board(b,bar+a,1.29,-3.51,1.57,.77,s.lamp,5);
    }
    plaque(b,s.name,bar,3.18,-3.14,5.25,.78,s.lamp);
    counter(b,s,bar,-1.47,5.23,yard?P.steel:P.copper);
    b.box(bar,2.55,-1.61,5.37,.29,1.37,s.plate,.041);
    for(const dx of [-2.4,2.4]){
        b.box(bar+dx,1.79,-1.63,.081,1.64,.081,s.rib);
        b.rod([bar+dx,2.77,-1.21],[bar+dx,4.94,-1.21],.036,s.trim,6);
    }
    for(let i=-1;i<=1;i++)b.box(bar+i*1.52,2.38,-1.1,1.36,.066,.089,s.lamp);
    if(s.location.services.bar){
        for(let i=0;i<5;i++)bottle(b,bar-k*(1+i*.24),1.078,-1.61,.3+(i%3)*.035,i);
    }else{
        b.at(bar-k*1.31,1.08,-1.44,()=>crate(b,.83,.47,.69,s.plate,s.trim),-.16);
        b.at(bar-k*1.98,1.08,-1.44,()=>crate(b,.44,.28,.56,s.rib,s.trim),.08);
    }
    b.box(-k*.37,.74,-2.14,.59,1.51,.92,s.plate);
    rail(b,work,.01,-3.52,6.54,s.trim);
    for(let i=0;i<3;i++){
        const z=2.41-i*2.45;
        truss(b,0,4.41,z,14,.6,s.plate);
        if(!i)for(let j=0;j<3;j++)
            pipe(b,[[-6.66,1.9,-2.78+j*.4],[-6.66,3.82,-2.78+j*.4],[6.68,3.82,-2.78+j*.4],[6.68,.7,-2.78+j*.4]],.101,s.trim);
    }
    // Printed work orders and a stack of tagged sample trays.
    board(b,work,2.15,-3.22,2.29,1.01,s.lamp,8);
    for(const side of both)b.box(work+.79*side,1.04,-3.26,.091,2.08,.14,s.rib);
    for(let i=0;i<3;i++)b.box(work+.69,1.44+i*.045,-3.01,.36,.038,.44,i%2?s.trim:paper);
    coffeeTable(set,work,.12,.74,P.steel);
    if(yard){
        bridgeCrane(b,{shell:s.hull,edge:P.amberPaint,lamp:s.lamp},work,5.31,-8.04,11.38);
        for(const a of both){
            b.box(work+5.43*a,2.61,-8.04,.42,5.22,.58,s.plate);
            b.rod([work+4*a,.45,-8.71],[work+4.1*a,3.62,-8.76],.24,s.rib,7);
        }
        b.box(work,.22,-8.04,11.7,.34,4,s.plate);
        for(let i=0;i<7;i++)b.box(work-4+i,1.12,-7.42,.51,1.68,1.55,i%2?s.rib:s.hull,.096);
    }else{
        for(let j=0;j<3;j++){
            const x=work-1.6+j*3.08,z=-10-(j%2)*2.1,h=gas?4.22:7.8;
            b.cyl(x,.01,z,1.18,h,s.rib,12);
            if(gas)b.ball(x,h,z,1.19,.67,1.19,s.plate,14);
            for(let i=0;i<4;i++)b.cyl(x,.45+i*.96,z,1.25,gas?.116:.57,gas?s.trim:s.lamp,12);
            if(!gas)for(let i=-2;i<=2;i++)b.box(x+.54*i,2.14,z+1.22,.24,4.7,.14,s.hull);
        }
        for(const j of [0,1])pipe(b,[[.27*k,.32,-3.66-j*.29],[.27*k,3.3,-3.66-j*.29],[.95*k,3.57,-3.66-j*.29],[5.98*k,3.57,-3.66-j*.29]],.142,gas?P.steel:P.copper);
        for(let i=0;i<2;i++)gauge(b,.27*k,1.46+i*.41,-3.49,.157);
        glow.add(work+1.2,2.23,-4.32,2.21,s.colour,.31);
    }
    lights.push({p:[bar,2.09,-1.14],i:3.18,r:4.7,soft:.65},{p:[work,2.04,-3.42],i:3.8,r:4.72,soft:.68,cool:gas?1:0});
    return {eye:[k*(gas?1.27:yard?-2.41:.31),gas?2.16:yard?1.92:2.55,7.83],target:[0,1.56,-.63],
        boardAt:[work,2.96,-3.06],guildAt:[bar,3.06,-1.52],phoneAt:[-k*.37,1.98,-2.14],
        staff:['docker',bar,-2.48,.04,s.location.services.bar?'pour':'offer',gas?0x286975:0x9c5035],
        places:[[bar+k*1.21,-.37,-2.2*k,'talk'],[work-k*1.01,.12,k*1.51,'read','sit',.75],
            [work+k*1.01,.12,-1.51*k,'mug','sit',.75],[bar-.55*k,-.22,2.43*k,'watch']]};
}
