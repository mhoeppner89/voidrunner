import {propPose} from './portPropPose.js';
// The Bastion's enclosed patrol dock and the open salvage deck at Cairn.
// Metres, facing down the departure lane (-Z). Build static fittings into
// one surface per room and animate only machinery with a job to do.
import {dockShield} from './dockShield.js';
import {setDockPower,fitDockHull,flyAlong} from './dockHulls.js';
import * as T from 'three';
import {Build,Glows,Mirror,K,A,paint,smooth,contacts} from './opusHelixKit.js';
import {P,lettering,span,crate,gauge,bottle,tumbler,stool,pipe,pendant,seal,lantern,guardRail,serviceBridge,filterBank} from './opusHelixProps.js';
import {barFigure} from './barCustomers.js';
import {PLANT} from './opusHelixPeople.js';
import {berthCrew} from './dockCrowd.js';
import {visit} from './helixMotion.js';
import {orbitSky,mourningLine,armour} from './stationOrbit.js';

const {PI,sin,cos}=Math,turn=PI*2;
const navy=paint(0x182d4d,K.metal,.43),ivory=paint(0xc4d1de,K.metal,.36),gold=paint(0xd8ad56,K.brass,.54);
const jade=paint(0x5b7788,K.metal,.4,0,0,.94),sand=paint(0xc9b587,K.metal,.33,0,0,.88),oxide=paint(0xaf4422,K.metal,.5,0,0,.9);
const cherry=paint(0xff3524,K.glow,.5,2.4),line=paint(0x66ceff,K.glow,.4,1.35),windowBlue=paint(0x427bb5,K.glow,.2,.77);
const both=[-1,1];
// Shared tools for the other orbital interiors.
export {sign,board,bank,rail,dial,truss,engine,entrance,anchor,person,bench,rack};
function sign(b,text,x,y,z,h,p){
    const left=x-span(text,h)/2;
    lettering(b,text,left,y,z,h,p,h*.048);
}
function dial(b,x,y,z,r,p,arc=turn,start=0){
    b.at(x,y,z,()=>b.lathe(0,0,0,[[r,0],[r,.04],[r*.94,.04],[r*.94,0]],42,p,arc,start),0,PI/2);
}
function board(b,x,y,z,w,h,p,rows=7){
    b.box(x,y,z,w+.14,h+.14,.12,P.iron,.035);
    b.box(x,y,z+.064,w,h,.032,P.black);
    b.ghost(()=>{
        for(let i=0;i<rows;i++){
            const t=y+h*(.5-(i+.55)/rows);
            for(const [a,d] of [[-.405,.09],[-.21,.18], [.105,b.rand(.12,.31)],[.39,.10]])
                b.box(x+a*w,t,z+.085,d*w,h*.34/rows,.01,i%4===0?P.lamp:p,0);
        }
    });
}
function rail(b,x,y,z,w,p){
    for(let i=0;i<=Math.ceil(w/1.45);i++)b.box(x-w/2+w*i/Math.ceil(w/1.45),y+.51,z,.065,1.02,.08,P.iron);
    for(const dy of [.42,1])b.box(x,y+dy,z,w+.08,.06,.085,dy===1?p:P.hullLight);
}
// Concord insignia inlaid on shields and painted on the landing deck.
function crest(b,x,y,z,s,p){
    b.at(x,y,z,()=>{
        for(const k of both)for(let j=0;j<3;j++){
            const a=.1+j*.29;
            b.prism([[k*a,.93],[k*(a+.19),1],[k*(a+.19),.04+j*.18],[k*a,-.14+j*.18]],.022,p);
        }
        b.prism([[-.12,.58],[0,.74],[.12,.58],[0,-.52]],.046,p);
    },0,0,0,s);
}
function checkers(b,x,y,z,size,count){
    for(let i=0;i<count;i++)for(let j=0;j<2;j++)
        b.box(x+size*(i-.5*(count-1)),y+(j-.5)*size,z,size,size,.019,(i+j)%2?sand:P.black,0);
}
function bank(b,x,y,z,w,n,p){
    b.box(x,y,z,w,.73,.11,P.black);
    for(let i=0;i<n;i++){
        const a=x+w*((i+.5)/n-.5);
        b.box(a,y,z+.065,w/n*.82,.51,.034,i%5===3?P.hullLight:p,0);
        b.box(a,y+.08,z+.091,w/n*.85,.044,.035,P.hull,0);
    }
    b.box(x,y-.45,z+.16,w+.25,.13,.42,P.iron);
}
function entrance(b,x,z,ry,colour,panel,lamp){
    b.at(x,0,z,()=>{
        b.box(0,2,-.63,5.75,4.2,1.25,colour,.1);
        b.box(0,1.73,.02,3.54,3.51,.3,P.black,.06);
        for(const k of both){
            b.box(k*.74,1.55,.17,1.44,3.1,.12,P.hullLight,.03);
            b.box(k*.72,1.82,.245,1.16,.83,.08,P.black);
            b.box(k*.72,1.82,.29,1.07,.62,.03,windowBlue);
            for(let j=0;j<3;j++)b.box(k*.75,.34+j*.12,.25,1.2,.045,.02,P.hullDark);
            b.box(k*1.72,1.75,.28,.35,3.5,.57,panel,.06);
            b.box(k*1.72,2.24,.57,.09,1.7,.015,lamp);
        }
        b.box(0,3.63,.37,4.58,.48,1.31,panel,.08);
        b.box(0,3.38,.88,3.15,.048,.12,lamp);
        board(b,2.32,1.64,.15,.66,.97,lamp);
        b.box(0,.044,.74,4.1,.09,1.58,P.iron,.03);
        b.box(0,.086,1.49,4.05,.02,.08,panel);
    },ry);
}
function truss(b,x,y,z,w,h,p){
    const n=Math.ceil(w/(h*1.4));
    for(const k of both)b.box(x,y+k*h*.52,z,w,.14,.36,p,.026);
    for(let i=0;i<n;i++){
        const a=x-w/2+i*w/n,dy=(i%2?1:-1)*h/2;
        b.rod([a,y-dy,z],[a+w/n,y+dy,z],.085,p,5);
        b.box(a,y-dy,z+.15,.23,.21,.08,P.iron);
    }
}
function engine(b,x,y,z,s,ry){
    b.at(x,y,z,()=>{
        b.lathe(0,0,0,[[0,-1.7],[.71,-1.7],[.91,-1.35],[.91,-.17],[.8,0],[.64,.22],[.9,1.14],[.87,1.22],[.73,1.22],[.42,.23],[0,.23]],24,P.iron);
        for(const [r,h,p] of [[.98,-1.36,jade],[.93,-.9,P.copper],[.98,-.25,oxide],[.69,.2,P.brass],[.91,1.09,sand]])
            b.lathe(0,h,0,[[r-.06,-.06],[r,0],[r,.09],[r-.06,.13]],24,p);
        for(let i=0;i<18;i++)b.at(0,0,0,()=>{
            b.box(0,-.77,.91,.095,1.03,.095,P.steel);
            b.rod([0,.31,.681],[0,1.1,.89],.04,P.copper,5);
        },turn*i/18);
        b.cyl(0,.24,0,.38,.07,P.black);
        b.cyl(0,.32,0,.19,.035,P.lampSoft);
    },ry,PI/2,0,s);
}
// [part, right, up, size, turn, roll] in degrees and radians from each eye.
const FIELD={
    concourse:[['flagship',15.5,6.6,13,.36,-.16],['drives',27,3.6,5.6,-.5,.21],['ribs',4.2,4.8,3.7,.3,.34],['ribs',31,10.4,4,-.4,-.5],['shard',8.6,9.8,1.7,.6,.8],['shard',21.6,1.5,1.9,-.3,-.4]],
    bar:[['flagship',21,4.3,12,.36,-.16],['drives',7.2,3.1,4.2,-.5,.21],['ribs',31,1.9,4,.3,.34],['shard',13,.6,1.6,.6,.8]],
    market:[['flagship',-7.4,8.6,9,.36,-.16],['drives',-21.5,7.4,4.8,-.5,.21],['ribs',3.4,9.3,3.4,.3,.34],['shard',-3.6,6.4,1.6,.6,.8]]
};
function anchor(set,id,x,y,z){
    const mark=new T.Object3D();
    mark.position.set(x,y,z);
    set.scene.add(mark);
    set.anchors[id]=mark;
}
function apron({b,rook,shadows,stock},x){
    b.ghost(()=>b.at(x,.008,0,()=>{
        for(let i=0;i<16;i++)b.at(0,0,0,()=>{
            for(const [r,w,p] of [[6.2,.18,rook?ivory:sand],[6.58,.052,P.bone],[5.3,.07,rook?gold:oxide]]){
                b.lathe(0,0,0,[[r,.002],[r-w,.002]],6,p,turn/16-.013);
            }
            b.box(0,.02,6.42,.46,.046,.09,i%2?P.iron:rook?line:P.lamp);
            if(i%4===0)for(let j=0;j<4;j++)b.box(j*.31-.45,.005,5.78,.13,.01,.46,rook?gold:sand,0);
        },i*turn/16);
        for(const k of both)for(let i=0;i<12;i++){
            b.box(k*4.85,.004,-7-i*1.3,.13,.009,.87,i%2?P.bone:rook?line:P.lamp,0);
        }
        if(stock)return;
        if(rook)b.at(0,.012,4.1,()=>crest(b,0,0,0,1.06,gold),0,-PI/2);
        else b.at(0,.008,4.45,()=>checkers(b,0,0,0,.32,12),0,-PI/2);
    }));
    shadows.push([x,0,0,5.65,4.4,.74]);
}
function bastion(set){
    const {b,glow,lights}=set;
    // The two wings part at a tall launch slot that climbs out of sight.
    b.box(0,16.9,5.5,52,1,29,navy);
    for(const k of both){
        const x=4+k*16;
        b.box(x,13.5,-14,15,27,6,navy,.4);
        for(let i=0;i<4;i++){
            const y=2.2+i*3.76;
            bank(b,x,y,-10.97,13,16,i%2?P.lampSoft:windowBlue);
            b.box(x,y+1.23,-10.86,14,1.31,.53,i===1?ivory:navy,.12);
            for(const j of both)b.box(x+j*5.7,y+1.22,-10.54,1,.22,.11,gold);
        }
        b.box(x,7.88,-9.6,15,.46,3.8,navy,.08);
        rail(b,x,8.1,-7.83,14.8,gold);
        b.box(x,7.89,-7.67,14,.075,.05,line);
        for(const y of [2,6,10,14])b.box(x+k*7,y,-1,1,3.96,34,navy);
        for(const z of [-8,2,12]){
            b.at(4,0,z,()=>{
                const post=17;
                const slot=z< -7;
                b.box(k*post,slot?13:5.7,0,1.4,slot?26:11.4,1.72,ivory,.13);
                b.box(k*post,6.1,.89,.86,9.3,.14,navy,.045);
                for(const y of [1,2.4,6.7,9.8])b.box(k*post,y,1,.48,.15,.1,gold);
                b.box(k*(post-.72),slot?12:5.5,.55,.09,slot?22:9,.21,line);
                if(slot)return;
                b.at(k*(post-2),13.1,0,()=>{
                    b.box(0,0,0,1.44,6.4,1.72,ivory,.12);
                    b.box(-k*.75,0,.61,.09,5.8,.11,line);
                    b.box(0,0,.92,.6,5.9,.13,navy);
                },0,0,k*PI/4);
                b.box(k*(post-4)/2,15.1,0,post-3,1.42,1.72,ivory,.07);
                b.box(k*(post-4)/2,14.37,.57,post-4,.08,.19,P.ice);
            });
        }
        for(const z of [-18,-13,-8])glow.add(4+k*6.33,7,z,1.6,0x68bbff,.36,0,3.6);
        for(const z of [-10,-6,0,5]){
            b.box(4+k*14,15.5,z,1,.3,4,P.ice);
            pipe(b,[[4+k*10,15,z],[4+k*10,16,z],[4+k*5,16,z]],.15,gold);
        }
    }
    b.box(-9.68,9.74,-7.9,7.1,2.3,.5,navy,.1);
    for(const k of both)b.box(-9.68,9.74+k*1.1,-7.6,6.8,.09,.09,k<0?line:gold);
    sign(b,'ROOK',-8.86,9.22,-7.6,1,line);
    crest(b,-11.55,9.6,-7.6,.59,gold);
    for(const k of both)lights.push({p:[4+4*k,12.2,-6.8],i:23,r:8,soft:1.55,cool:1});
    entrance(b,-11,-3.3,.42,navy,ivory,P.lamp);
    entrance(b,-7.24,-5.64,.15,navy,ivory,P.teal);
    // The armourers' lift and its safety shutters.
    b.at(15.15,0,-4.5,()=>{
        b.box(0,3,-.56,6.7,6,1.12,navy,.13);
        b.box(0,2.4,.15,5.47,4.8,.36,P.black);
        for(let i=0;i<14;i++){
            b.box(0,.15+i*.298,.31,5.28,.27,.15,i===10?gold:P.hullLight,.03);
            for(const k of both)b.box(k*2.39,.15+i*.298,.4,.19,.15,.06,P.iron);
        }
        for(const k of both){
            b.box(k*2.93,2.8,.16,.63,5.6,.79,ivory,.07);
            b.box(k*2.93,2.4,.57,.17,3.8,.09,line);
            b.box(k*.56,2.02,.416,.45,1.16,.06,navy);
        }
        b.box(0,5,.25,6.77,1.07,1.3,navy,.12);
        b.box(0,4.55,.93,5.21,.055,.075,P.ice);
        sign(b,'BAY',0,4.86,.94,.52,ivory);
        board(b,-1.92,1.3,1,.95,1.41,P.teal);
        b.box(-1.92,.76,.87,1,1.52,.25,P.iron);
    },-.51);
    for(const [x,y,z] of [[-11,6,-1],[-6,5,-4],[14,6,-1]]){
        lights.push({p:[x,y,z],i:22,r:11,soft:1.55,cool:x>0?1:0});
        glow.add(x,y*.64,z-1.6,2.9,x>0?0x50acff:0xffae58,.28,0,.5);
    }
    anchor(set,'bar',-10.74,4.69,-2.5);
    anchor(set,'market',-7.08,4.46,-4.74);
    anchor(set,'services',14.52,6.24,-3.7);
    set.eye=[1.36,7.44,22.4];
    set.target=[.72,4.0,-6.8];
    bastionLane(b,glow,lights);
}

// The same open canyon as the approach model. The gold outer jamb is
// visible through the galleries. Nothing spans the vertical launch slot.
function bastionLane(b,glow,lights){
    const deckEdge=paint(0x7794b7,K.metal,.43,0,0,.74);
    const warm=paint(0xffdb9e,K.glow,.5,2.1);
    const cold=paint(0x88eaff,K.glow,.6,3.8);
    for(const k of both){
        const x=d=>4+k*d;
        b.box(x(10.47),12,-28.4,1.3,25,38.8,navy);
        // Lit load-bearing piers and cantilevered observation decks.
        for(let i=0;i<7;i++){
            const z=-10.3-i*5.7;
            b.box(x(9.3),10,z,1.07,20,1.09,ivory,.08);
            b.box(x(8.7),2.28,z,.18,2.98,.47,warm);
            b.box(x(9.05),2.28,z+.57,.43,2.98,.08,warm);
            b.box(x(9.26),.64,z,1.34,1.28,1.45,P.hullDark,.04);
            glow.add(x(8.49),2.28,z+.48,1.28,0xffad54,.54,A.still,2.22);
            for(const h of [4.78,8.35,11.92,15.49]){
                b.rod([x(9.18),h-1.6,z],[x(6.82),h-.23,z],.13,deckEdge,5);
                b.box(x(8.7),h+1.79,z,.17,2.35,.17,P.ice);
            }
        }
        for(const y of [4.78,8.35,11.92,15.49]){
            b.box(x(8.24),y,-27.5,3.34,.34,37,deckEdge);
            b.box(x(6.57),y,-27.5,.11,.21,37,ivory);
            b.at(x(6.7),y+.17,-27.5,()=>rail(b,0,0,0,36.8,ivory),PI/2);
            for(let i=0;i<7;i++)b.box(x(6.48),y,-10.3-i*5.7,.065,.09,1.26,cold);
        }
        b.box(x(8.1),12,-47,3.56,25,1.6,navy);
        b.box(x(6.72),12,-46.1,.68,25,.35,gold);
        b.box(x(6.36),12,-45.99,.09,25,.18,cold);
        for(const y of [3.1,9.3,15.5])armour(b,x(8.58),y,-46,2.65,5.75,{dark:navy});
        b.box(x(9.67),.25,-28,.17,.27,37,gold);
        lights.push({p:[x(7.81),2.25,-11],i:11,r:6,soft:.8});
    }
    // Paired approach lights run between the circular pads. Keep the
    // arrows and the illuminated centreline visible in the floor reflection.
    b.ghost(()=>{
        for(const k of both){
            b.box(4+k*1.16,.038,-26,.088,.022,40,gold);
            for(let i=0;i<16;i++){
                const z=-7-i*2.48;
                b.box(4+k*1.16,.062,z,.48,.06,.94,P.black);
                b.box(4+k*1.16,.099,z,.24,.02,.66,cold);
                glow.add(4+k*1.16,.14,z,1.36,0x55dfff,.7);
            }
        }
        for(const z of [-14,-27,-40]){
            for(const k of both){
                b.at(4+k*6,.024,z,()=>{
                    b.lathe(0,0,0,[[4.05,0],[3.86,0]],28,gold);
                    for(let i=0;i<6;i++)b.at(0,0,0,()=>b.box(0,.01,3.95,.27,.025,.59,cold),i*turn/6);
                    for(const j of both)b.box(j*1.12,.01,0,.11,.015,2.46,gold);
                });
                b.at(4+k*.36,.027,z,()=>b.box(0,0,0,.18,.018,1.14,ivory),k*.8);
            }
        }
    });
}
function yard(set){
    const {b,scene,look,lights,glow,updates}=set;
    b.box(-12,5.5,-10,17,11,5,jade,.24);
    for(let i=0;i<8;i++){
        b.box(-20+i*2.15,5,-7.4,.36,10.4,.48,P.iron);
        for(let j=0;j<4;j++)b.box(-19+i*2.15,1.45+j*2.65,-7.45,1.69,2.45,.21,i%2?jade:P.hull,.04);
    }
    for(const y of [5.21,9.9]){
        b.box(-12,y,-6.47,17.4,.33,2.84,sand,.06);
        bank(b,-12,y+1.17,-7.12,16,19,P.lampSoft);
        rail(b,-12,y+.17,-5.14,17,oxide);
    }
    for(const x of [-13,-12.56,-4.4])pipe(b,[[x,0,-4.65],[x,10.4,-4.65],[x,12,-5.2],[x,12,-10]],.17,P.copper);
    b.box(-9.13,8,-5.3,7.15,3.24,4.6,sand,.18);
    bank(b,-9.13,8.58,-2.93,6.86,9,windowBlue);
    b.box(-9.13,7.28,-2.94,6.8,1.54,.21,paint(0x0c1118,K.cloth,.04));
    sign(b,'CAIRN',-9.13,6.85,-2.78,1,paint(0xffdb87,K.glow,.5,4.5));
    b.box(-9.13,10,-4.9,7.62,.39,5.5,P.iron);
    for(const x of [-11.9,-7.4,-6.4]){
        b.cyl(x,10.1,-4,.068,-x*.45,P.iron);
        b.ball(x,10.1-x*.45,-4,.115,.115,.115,P.red);
    }
    b.at(-11,0,-1.7,()=>{
        b.box(0,2,-.54,5.55,4,1,jade,.09);
        b.box(0,1.85,.08,4.28,3.68,.22,P.black);
        for(let i=0;i<5;i++)b.box(0,3.56-i*.22,.26,4.13,.207,.19,i===4?oxide:P.hullLight,.03);
        for(const k of both){
            b.box(2.2*k,2,.29,.38,4,.86,oxide,.06);
            pipe(b,[[k*1.93,.11,.73],[k*1.93,3.61,.73],[k*1.5,3.98,.73]],.055,P.copper);
        }
        board(b,-.78,1.72,.24,1.86,1.36,P.teal);
        b.box(0,.51,.51,3.81,1,.8,oxide,.07);
        b.box(0,1.04,.54,4.39,.12,1.12,P.iron);
        for(let i=0;i<3;i++)gauge(b,.51+i*.43,1.94,.39,.166);
        sign(b,'APEX',0,2.78,.41,.58,cherry);
        b.box(0,3.77,.67,5.1,.19,1.5,P.iron);
    },.48);
    checkers(b,-10.75,4.1,-.38,.22,18);
    entrance(b,-6.5,-5.7,.17,jade,sand,P.teal);
    for(const k of both){
        const x=2+k*14;
        b.box(x,6.6,-11.5,1.04,13.5,1.58,P.amberPaint,.1);
        b.box(x,6.6,-10.69,.55,13.5,.1,P.black);
        for(let i=0;i<9;i++)b.at(x,i*1.48+.65,-10.59,()=>b.box(0,0,0,.86,.27,.11,P.amberPaint),0,0,.54);
        b.rod([x,11,-11.4],[x-3*k,13,-11.4],.37,P.amberPaint,6);
        b.rod([x,6,-11.5],[x,0,-7],.42,P.iron,6);
    }
    truss(b,2,12.64,-11.36,29,1.6,P.amberPaint);
    b.box(2,11.6,-11.34,29,.26,.88,P.iron);
    // The salvage crane stays inside the atmospheric shield.
    for(const k of both){
        const edge=3.72+8.45*k;
        b.box(edge,6,-16.3,.96,12,.94,jade);
        b.box(edge,6,-15.8,.24,11.9,.13,P.amberPaint);
        for(let i=0;i<5;i++)b.box(edge,1+i*2.35,-15.7,.34,.69,.14,P.lamp);
        for(let i=0;i<3;i++){
            const x=edge+k*(2.27+i*3.54);
            b.box(x,6,-16.74,3.54,12,.56,P.hullDark);
            for(let j=0;j<4;j++)b.box(x,1.5+j*3,-16.39,3.32,2.72,.23,j%2?P.iron:jade,.09);
        }
    }
    b.box(3.72,12.39,-16.3,18,.85,.86,P.iron);
    const crane=new Build(4);
    crane.box(0,11.45,0,4,.86,2,oxide,.11);
    for(const x of [-1.32,1.32]){
        crane.box(x,11.72,0,.61,1.32,2.32,P.amberPaint,.06);
        crane.box(x,11.1,.8,.38,.04,.48,P.lamp);
        for(const z of [-.65,.65])crane.rod([x,11,z],[.68*x,7.95,z],.033,P.iron);
        crane.box(x*.68,7.3,0,.13,1.62,1.92,P.amberPaint);
    }
    crane.box(0,6.51,0,2.44,.15,2.1,P.iron);
    engine(crane,0,7.35,0,.85,.58);
    const hoist=crane.mesh(look.surface,scene);
    // The hanging engine must stay outboard of the full 11.9 m flight lane.
    updates.push(t=>hoist.position.set(11.62+1.79*smooth(1,15,t),0,-11.34));
    for(let i=0;i<3;i++){
        const x=12.4+i*2.7;
        b.box(x,.25,-4,2.6,.5,4.5,jade);
        engine(b,x,1.58,-4,1.28,-.38);
        b.box(x,3.37,-4,2.52,.15,1.45,P.iron);
        for(const k of both)b.box(x+1.23*k,1.81,-4,.14,3.5,.4,oxide);
        b.box(x,3.28,-3.3,1.8,.08,.1,P.teal);
    }
    board(b,12.6,1.2,-1.4,1.1,1.74,P.teal);
    anchor(set,'bar',-10.64,4.98,-.3);
    anchor(set,'market',-6.1,4.33,-5);
    anchor(set,'services',12.46,4.24,-3.01);
    lights.push({p:[-9,5.4,.1],i:28,r:11,soft:1.4},{p:[13,4,-1],i:26,r:10,cool:1,soft:1.2},
        {p:[12,10.4,-7],i:27,r:11,soft:1.5},{p:[-15,8.4,-1.6],i:19,r:10,cool:1,soft:1.5});
    glow.add(-9,7.35,-2.7,4,0xff6826,.18,0,.44);
}
export function berth(set,options={}){
    const {ship,scene,look,rook,shadows,updates}=set;
    const dock=new T.Group();
    scene.add(dock);
    const x=options.x??(rook?4:3.72),heading=options.heading??2.23;
    (options.apron??apron)(set,x);
    const shield=dockShield(scene,options.aperture?{x,...options.aperture}:
        rook?{x,z:-7.9,w:12.76,h:22}:{x,z:-16,w:16,h:12});
    const {mount,long,tall}=fitDockHull(ship);
    dock.add(mount);
    set.anchors.ship=dock;
    const burn=new Glows();
    burn.add(0,0,long*.5,2.6,0x499eff,1.6,A.flame);
    const jet=burn.mesh(look,scene),tail=new T.Vector3();
    const shadow=contacts(scene,shadows);
    let incoming=false,clock=0;
    updates.push(t=>{clock=t;});
    set.flight=(f,landing)=>{
        if(f===0)incoming=false;
        if(f>=.999)incoming=true;
        if(landing!==undefined)incoming=landing;
        // Gain clearance above the service equipment before swinging the wings.
        const up=smooth(0,.29,f),yaw=smooth(.115,.385,f),go=smooth(.385,1,f);
        dock.position.set(x,.35+.032*sin(clock)+up*(4-mount.position.y*.5),-go*64);
        shield(dock.position,tall,long,incoming);
        dock.rotation.set(0,heading+(incoming?(heading<0?-PI:PI)-heading:-heading)*yaw,.082*sin(PI*yaw)+.006*sin(clock*.56),'YXZ');
        setDockPower(jet,1.6*smooth(.06,.18,f));
        if(jet.visible){
            dock.updateMatrix();
            tail.set(0,mount.position.y,long*.5).applyMatrix4(dock.matrix);
            const pos=jet.geometry.attributes.iA;
            pos.setXYZ(0,tail.x,tail.y,tail.z);pos.needsUpdate=true;
        }
        shadow.size.setZ(shadows.length-1,.78*(1-smooth(0,.48,f)));shadow.size.needsUpdate=true;
    };
    set.flight(0);
}
function concourse(set){
    const {b,rook,lights,glow}=set;
    if(set.stock)set.stock.hangar(set);
    else if(rook)bastion(set);else yard(set);
    dockTools(set);
    const x=rook?4:3.72;
    lights.push({p:[x,9,3],i:56,r:16,soft:3,cool:rook?1:0},{p:[x,6,-11],i:88,r:18,soft:3,cool:1},
        {p:[-5,6,6],i:38,r:12,soft:1.55},{p:[10,5,7],i:25,r:14,soft:2,cool:1});
    for(const k of both){
        for(let i=0;i<6;i++)b.box(k*13.8,.01,i*1.35+1,.18,.01,.9,rook?ivory:sand);
        b.at(k*12.3,0,6.6,()=>{
            crate(b,2,1.3,2,rook?navy:jade);
            b.at(.2,1.32,0,()=>crate(b,1.34,.9,1,rook?ivory:oxide),.15);
        },-k*.36);
        for(let i=0;i<8;i++){
            const x1=k*10+i*1.25-4;
            b.box(x1,.013,8.7,1.17,.03,.45,P.hullDark);
            b.box(x1,.03,8.7,.73,.01,.054,rook?line:P.lamp);
        }
    }
    const edge=x-7.24;
    b.at(edge,0,0,()=>rail(b,0,0,0,8,rook?gold:P.amberPaint),PI/2);
    for(const z of [-4,0,4])glow.add(edge,1,z,1.1,0xff9632,.31);
    // Keep the walk from the arrivals vestibule clear of the pad.
    berthCrew(set,[
        visit(edge-1.51,12,edge-1.51,set.stock?-1.38:-3.23,1.04,-3,-2.61),
        visit(-8.36,-.6,-8.36,19,1.29,-1,0),
        visit(edge-2.44,17,edge-2.44,2.1,1.18,3,1.37),
        {x:edge-.63,z:1.2,yaw:1.55},{x:-10,z:1.33,yaw:.91},
        {x:-9.24,z:1.64,yaw:-2},{x:10.11,z:-2.3,yaw:1.91}
    ]);
    berth(set);
    set.traffic=(t,a,e)=>{
        // Both routes pass beyond the entire 64 m departure and its bow.
        flyAlong(a,((t*1.19+181)%390)-195,8,-103,1,0,0,.38);
        flyAlong(e,158-((t*2.7+145)%316),5,-82,-1,0,0,-.52);
    };
}
export function* buildSetSteps(params){
    const {scene,room,camera,look,port}=params;
    const {stock,interior}=params,profile=interior??stock;
    const rook=profile?profile.enclosed:port==='rook',portView=room==='concourse',bar=room==='bar';
    const b=new Build(profile?.seed??(rook?24:12)),deck=new Build(),glow=new Glows();
    const set={...params,rook,b,glow,anchors:{},lights:[],figures:[],shadows:[],updates:[]};
    const scale=portView?1:bar?.32:.57;
    orbitSky(look,scene,port,room,undefined,profile?.sky);
    yield;
    if(interior)yield* interior.furnish(set);
    else if(portView&&stock?.berthPlan)yield* stock.berthPlan(set);
    else if(portView)concourse(set);
    else if(bar)yield* (stock?.common??lounge)(set);
    else if(stock)yield* stock.market(set);
    else yield* exchange(set);
    yield;
    if(stock)stock.outlook(set);
    else if(!interior&&!rook)mourningLine(b,set.eye??[3.1,5.25,22],FIELD[room]);
    b.mesh(look.surface,scene).name='architecture';
    const end=interior?.end??(rook&&portView?-48:-36);
    deck.quad([-32,0,20],[32,0,20],[32,0,end],[-32,0,end],profile?.deck??paint(rook?0x354763:0x484542,K.deck,rook?.82:.61,0,0,.8));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.31:.46,wet:profile?.wet??(rook&&portView?.7:rook?.84:.68)});
    const dim=portView?20:bar?7:12;
    yield* look.lightSteps({min:[-dim,0,-dim],max:[dim,dim*.83,dim*.78],cell:dim*(look.lowPower?.051:.038)},b.finishRoom(),set.lights,{bounce:.39,ambient:[.026,.061]});
    const u=look.uniforms;
    // Both docks open away from Helios, which lights what lies ahead.
    u.uSun.value.set(rook?-.724:.35,.162,rook?.67:.923);u.uOpen.value=rook?0:1;
    u.uGain.value=rook?.76:.74;u.uHaze.value=.0024/scale;u.uFar.value=1.48;
    u.uWarm.value.setRGB(1,rook?.67:.47,rook?.34:.19);
    u.uCool.value.setRGB(.22,rook?.51:.76,1);
    u.uFog.value.setRGB(.029,.063,.133);
    if(profile)profile.light(u);
    glow.mesh(look,scene);
    if(!portView){
        contacts(scene,set.shadows);
        mirror.hidden=set.figures.flatMap(f=>f.trifles);
    }
    if(set.traffic){
        const key=new T.DirectionalLight(rook?0xffe6c6:0xffc089,3.54);
        key.position.set(-4,7,3);
        const fill=new T.DirectionalLight(0x75bfff,2.87);
        fill.position.set(4,4,-7);
        scene.add(key,fill,new T.HemisphereLight(0xbcd9ff,0x584535,1.51));
    }
    const eye=set.eye??[rook?-2:3.1,5.25,22],target=set.target??[0,4.52,-5.7];
    const aim=new T.Vector3(...target);
    return {anchors:set.anchors,mirror,display:set.display,flight:set.flight,traffic:set.traffic,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(2*Math.atan(.672/aspect)*180/PI,29.3,64);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hover,pan=0){
            u.uTime.value=t;
            camera.position.set(eye[0]+scale*(pan*.71+.19*sin(.155*t)),eye[1]+scale*.055*sin(.14*t),eye[2]);
            camera.lookAt(aim);
            for(const step of set.updates)step(t);
            for(const f of set.figures)f.update(t,!!hover&&(f.contact===hover||f.tag===hover));
        }};
}

// Hands and any held prop share the same breathing torso transform.
function person(set,id,x,z,yaw,task,contact){
    const {look,scene,rook,shadows,figures}=set;
    let pad;
    const colour=rook?0x233d68:id==='docker'?0x82421f:0x326064;
    const f=barFigure(look,id,{
        contact,legs:PLANT,phase:1.72+figures.length*3.13,
        dress:{coat:paint(colour,K.cloth),sleeve:colour,vest:paint(rook?0x98a0a9:0xbe6423,K.cloth)},
        gaze:{meet:-yaw*.72,yaw:-yaw*.29,pitch:task==='read'?.33:.035},
        attention(g,t,p){
            g.pitch+=.084*sin(p*.73);
            if(task==='read')g.pitch-=.31*smooth(.7,1,sin(.68*p));
            if(task==='brief'||task==='counter')g.yaw+=.27*sin(p*.74);
        },
        move(g,t,p){
            const beat=.5+.5*sin(p*1.35);
            if(pad){
                const y=1.09+.065*beat;
                pad.position.set(.01,y,.32);
                pad.rotation.set(-1.12,0,.03);
                g.left.reach(.15,y-.032,.29,[-.65,.29,.88],[-.65,.75,.1]);
                g.right.reach(-.144,y+.04+.034*beat,.27,[.61,-.3,.81],[.23,-.88,0]);
            }else if(task==='counter'){
                // Lift the wrist over the worktop before reaching out.
                const gesture=smooth(.25,.96,sin(p*.84));
                g.right.reach(-.21-.05*gesture,1.245+.07*gesture,.14+.14*gesture,[.13,gesture-1,.38],[.9,.55*gesture,-.28]);
                g.left.reach(.17+.014*beat,1.16+.018*beat,.20,[-.83,-.44,.05],[-.2,0,-1]);
            }else{
                const gesture=task==='brief'?smooth(.25,.96,sin(p*.84)):0;
                g.right.reach(-.22-.08*gesture,.9+.31*gesture,.105+.22*gesture,[.13,gesture-1,.38],[.9,.55*gesture,-.28]);
                g.left.reach(.19+.014*beat,1.016+.018*beat,.205,[-.83,-.44,.05],[-.2,0,-1]);
            }
        },
        ...propPose(look,task==='read'?'read':null)
    });
    if(task==='read')pad=f.hold(q=>{
        q.box(0,0,0,.29,.184,.023,P.iron);
        q.box(0,0,.013,.254,.155,.01,P.black);
        for(let i=0;i<5;i++)q.box(-.02,i*.026-.055,.02,.17-i*.019,.01,.004,i===0?P.lamp:line,0);
    },look.surface);
    if(pad&&f.fittedCast)pad.scale.set(.25/.29,.18/.184,.014/.023);
    f.root.position.set(x,0,z);f.root.rotation.y=yaw;
    scene.add(f.root);figures.push(f);shadows.push([x,0,z,.47,.42,.71]);
    if(contact){set.anchors[contact]=f.mark;f.contact=contact;}
}
function barBack(set,x,z){
    const {b,rook,lights,glow,shadows,stock}=set,w=4.38,p=stock?.rib??(rook?navy:jade);
    const dry=stock?!stock.location.services.bar:rook;
    b.at(x,0,z,()=>{
        b.box(0,2,-1.62,w+.52,4.24,.32,p,.055);
        if(stock&&dry)stock.dispatchWall(b,stock);
        else if(dry)messCabinet(b);
        else for(let j=0;j<3;j++){
            const y=1.05+j*.46;
            b.box(0,y,-1.28,w,.08,.51,P.iron);
            b.box(0,y+.031,-1.36,w-.14,.052,.09,rook?line:P.lamp);
            for(let i=-9;i<=9;i++){
                if((j+2*i)%7===0)continue;
                bottle(b,i*.21,y+.045,-1.22,b.rand(.24,.38),i+14+j,1.86);
            }
        }
        for(const k of both){
            b.box(k*2.15,1.35,-1.19,.12,2.7,.45,P.brass);
            for(let j=0;j<6;j++)b.box(k*2.15,.42+j*.38,-.948,.19,.05,.11,P.steel);
        }
        b.box(0,.52,0,w,.99,.7,p,.044);
        for(let j=-4;j<=4;j++){
            b.box(j*.46,.5,.36,.41,.81,.07,rook?navy:P.hullLight,.018);
            for(let i=-1;i<=1;i++)b.box(j*.46,.46+i*.069,.398,.3,.03,.025,P.black);
            b.box(j*.46,.8,.406,.18,.052,.04,P.steel);
            b.box(j*.46+.136,.8,.41,.035,.035,.028,j%3?P.teal:P.lamp);
        }
        b.box(0,1.012,0,w+.18,.135,.94,rook?P.iron:P.oak,.044);
        b.box(0,.965,.45,w+.11,.026,.057,rook?line:P.lamp);
        b.rod([-2.14,.2,.55],[2.14,.2,.55],.024,P.brass);
        for(const i of [-1.8,-.52,.88,1.74]){
            b.rod([i,.2,.55],[i,.2,.33],.023,P.brass);
            if(!stock||!dry)tumbler(b,i,1.08,.27);
        }
        for(const k of both){
            if(!stock||!dry)bottle(b,k*1.41,1.08,.04,.32,k+3);
            stool(b,k*1.26,.94,.73,rook?navy:P.ox);
        }
        if(stock){
            b.box(0,2.81,-.97,w,.69,.24,stock.black);
            sign(b,stock.name,0,2.61,-.83,Math.min(.42,3.8/span(stock.name,1)),stock.lamp);
        }else if(!rook){
            b.box(0,2.75,-1.36,w,.8,.25,P.black);
            sign(b,'APEX',0,2.52,-1.19,.44,cherry);
        }
        if(!stock&&!rook)for(const k of both)checkers(b,k*1.48,2.74,-1.21,.115,7);
    });
    for(const k of [-1.67,0,1.67]){
        if(!rook)pendant(b,x+k,2.3,z+.16,4.4,.18,P.copper);
        lights.push({p:[x+k,2.17,z+.18],i:1.96,r:3.55,soft:.43});
        glow.add(x+k,2.27,z+.14,.7,0xff9637,.33);
    }
    shadows.push([x,0,z,3.2,.93,.87]);
    person(set,rook?'docker':'drifter',x+(rook?.75:-.42),z-(stock&&dry?.71:.78),rook?-.61:.28,'counter');
}
function loungeWindow(set,x){
    const {b,rook}=set;
    b.box(x,.45,-3.92,8,.9,.51,P.hullDark);
    b.box(x,3.92,-3.92,8,1.28,.6,rook?navy:jade);
    for(let i=-2;i<=2;i++){
        b.box(x+i*1.75,2,-3.92,.124,4,.48,P.iron);
        b.at(x+i*1.75+.27,3.01,-3.89,()=>b.box(0,0,0,.17,.89,.49,P.hullLight),0,0,.81);
    }
    for(const y of [.94,3.23])b.box(x,y,-3.9,7.45,.12,.64,P.hullLight);
    b.box(x,.84,-3.55,7.4,.034,.054,rook?line:P.lamp);
    if(set.stock)return;
    if(rook){
        // The opposite launch wing: pale armour, gold jamb and a lit slot edge.
        b.box(-14.4,2,-21.8,11.4,17,1,navy);
        for(let i=0;i<4;i++)for(let j=0;j<4;j++)
            armour(b,-10.15-i*2.66,j*3.5-3.5,-21.1,2.5,2.62,{gold:i%2?gold:undefined,dark:navy,port:(i+j)%3>0});
        for(let j=0;j<4;j++)bank(b,-14.4,j*3.5-1.75,-21.24,10.4,16,j%2?windowBlue:P.lampSoft);
        b.box(-8.74,2,-21.1,.3,17,.5,gold,.04);b.box(-8.52,2,-21,.1,17,.3,line,.02);
    }else{
        truss(b,10,3.68,-17,20,1.42,P.amberPaint);
        for(let i=0;i<4;i++){
            dial(b,7+2.25*i,1.24,-20-5*i,1.63,i%2?cherry:P.lamp);
        }
    }
}
// Use the close table, where a pilot can make out the physical evidence
// under the work light. Everything here shares the room's surface batch.
function flightDesk(set,x,path){
    const {b,rook}=set;
    const paper=paint(0xdac6a0,K.cloth,.29),ink=paint(0x342d2a,K.cloth,.14);
    b.ghost(()=>b.at(x,.823,2.7,()=>{
        if(rook) {
            b.box(0,.05,0,.68,.10,.41,navy,.022);
            b.box(0,.109,0,.64,.018,.38,P.steel,.007);
            b.box(0,.124,0,.61,.018,.34,P.hullDark,.005);
            for(const k of [-1,1]){
                b.box(k*.246,.146,.015,.029,.03,.256,P.iron);
                b.box(k*.246,.161,.014,.013,.004,.191,P.amberPaint);
            }
            // Paired throttle gates and an ivory-tipped manual override.
            b.box(-.085,.14,.044,.127,.022,.18,P.black,.004);
            b.rod([-.086,.15,.046],[-.086,.278,-.02],.021,P.brass,8);
            b.rod([-.166,.278,-.02],[-.006,.278,-.02],.037,P.red,9);
            b.box(.106,.146,0,.15,.024,.245,navy,.007);
            for(let i=0;i<3;i++)b.box(.105,.165,.06-i*.068,.10,.015,.028,i===0?P.lamp:P.ice,.004);
            if(path==='call'){
                b.box(.145,.258,-.107,.249,.255,.016,paper);
                for(let i=0;i<4;i++)b.box(.143,.335-i*.039,-.096,.18-.008*i,.012,.006,i===0?P.red:ink);
            }else if(path==='guide'){
                for(const k of [-1,1]){
                    const u=k*.413;
                    b.tube(Array.from({length:13},(_,i)=>[u,.09+.114*Math.sin(i*Math.PI/12),-.117*Math.cos(i*Math.PI/12)]),.014,7,P.black);
                    for(const z of [-.095,.095])b.ball(u,.071,z,.052,.061,.042,k<0?P.iron:P.brass,8);
                }
            }else{
                for(const k of [-1,1])b.box(k*.125,.215,-.112,.028,.153,.028,P.teal);
                b.box(0,.167,-.11,.132,.058,.068,P.hullLight,.013);
                b.box(.034,.201,-.11,.048,.026,.058,P.lamp);
            }
        }else{
            // A dog-eared auction book with a pinned job notice or receipts.
            b.box(0,.031,0,.56,.062,.36,P.ox,.012);
            for(const k of [-1,1]) {
                b.box(k*.13,.081,0,.243,.047,.33,paper,.006);
                for(let i=0;i<6;i++)b.box(k*.13,.106,.125-.042*i,.163-.012*(i%3),.002,.01,ink);
            }
            b.box(-.064,.108,.107,.024,.005,.186,P.red);
            const receipts=path==='ashes'?5:1;
            for(let i=0;i<receipts;i++)b.at(.099-i*.047,.10+i*.007,-.048+i*.028,()=>{
                b.box(0,.106,0,.19,.246,.01,i%2?paper:ivory);
                for(let j=0;j<4;j++)b.box(0,.165-j*.031,.008,.148-j*.011,.009,.005,j===0?P.rust:ink);
                b.ball(0,.204,.014,.014,.014,.008,P.amberPaint,7);
                if(path==='union')for(let j=0;j<2;j++)b.box(0,.128-j*.03,.011,.158,.007,.004,P.red);
            },.24-i*.11,-.36);
            if(path==='bidder')b.box(-.145,.116,.017,.106,.015,.132,P.amberPaint);
        }
    },rook?.34:-.28));
    anchor(set,'keepsake',x,1.41,2.7);
}

function* lounge(set){
    const {b,rook,lights,glow,people,shadows}=set;
    const k=rook?1:-1;
    set.eye=rook?[-2.63,2.04,7.33]:[-.48,1.73,7.39];set.target=[rook?-.27:0,1.55,-.92];
    b.box(0,4.56,0,22,.58,14,P.hull);
    for(let i=0;i<6;i++){
        b.box(0,4.13,-3.57+1.18*i,22,.26,.23,P.iron);
        if(i<3)pipe(b,[[-9,3.78+i*.093,-3+i*.2],[9,3.78+i*.093,-3+i*.2]],.071,i%2?P.copper:P.hullLight);
    }
    loungeWindow(set,-k*3.6);
    b.box(k*4.65,2.1,-3.93,9.42,4.45,.55,rook?navy:jade);
    for(const s of both){
        b.box(s*6.6,2.1,0,.52,4.4,9,P.hullDark);
        for(const z of [-3.1,-.8,1.5]){
            b.box(s*6.1,2.1,z,.7,4.25,.42,rook?ivory:sand);
            b.box(s*6.1,2.1,z+.24,.32,4,.12,rook?navy:jade);
        }
    }
    // A ship's mess has a deep observation rail and a plotting table.
    // The racers' counter faces the gates and an engine-mounted timing board.
    const desk=-k*3.47,bar=k*2.68;
    barBack(set,bar,-1.32);
    // Air return above the galley. Retainers keep the bottles on their shelves.
    filterBank(b,bar,3.49,-2.14,4.35,5,rook?ivory:jade,rook?line:P.lamp);
    if(!rook)for(let i=0;i<3;i++)b.box(bar,1.21+i*.46,-2.33,4.26,.035,.038,P.steel);
    if(set.stock)set.stock.ceiling(set,bar,desk);
    else if(rook){
        wardroom(set);
        // Plotting table repeaters hung from the overhead, clear of the globe.
        for(const x of [-4.78,-2.94]){
            b.box(x,3.66,-1.82,.16,1.22,.18,navy);
            b.at(x,2.93,-1.82,()=>{board(b,0,0,0,1.76,.69,line,5);},.19,-.25);
        }
    }else pitGear(set);
    yield;
    b.at(desk,0,-.8,()=>{
        b.cyl(0,0,0,.73,.11,P.iron,16);
        b.cyl(0,.1,0,.44,.74,rook?navy:oxide,12,.31);
        b.cyl(0,.78,0,.64,.18,P.iron,16,1.16);
        b.cyl(0,.96,0,1.16,.045,rook?line:cherry,24);
        b.cyl(0,1.01,0,1.19,.086,P.black,24);
        for(let j=0;j<3;j++)b.lathe(0,1.1,0,[[.27+j*.31,0],[.263+j*.31,0]],42,rook?line:P.lamp);
        for(let i=0;i<12;i++){
            b.at(0,0,0,()=>b.box(0,1.106,.99,.071,.013,.078,i%3?P.iron:P.lamp),i*turn/12);
        }
    });
    shadows.push([desk,0,-.8,1.4,1.18,.74]);
    if(set.stock)set.stock.table(set,desk);
    else if(rook){
        const orb=new Build();
        for(let i=0;i<6;i++)orb.at(0,0,0,()=>dial(orb,0,0,0,.53,line),i*PI/6);
        for(let i=-2;i<=2;i++)orb.lathe(0,i*.167,0,[[Math.sqrt(.28-(i*.167)**2),0],[Math.sqrt(.28-(i*.167)**2)-.015,0]],36,line);
        orb.at(0,0,0,()=>dial(orb,0,0,0,.83,P.lamp),.25,-1.15,.36);
        const mesh=orb.mesh(set.look.surface,set.scene);
        mesh.position.set(desk,1.79,-.8);
        set.updates.push(t=>mesh.rotation.y=t*.21);
        glow.add(desk,1.67,-.64,1.38,0x33b5ff,.46,A.pulse);
        for(let i=0;i<2;i++)board(b,desk+.98+i*.95,1.92,-3.26,.79,1.45,line);
        crest(b,.04,2.84,-3.47,.72,gold);
    }else{
        board(b,desk,2.28,-3.25,3,1.88,P.teal,11);
        checkers(b,desk,3.31,-3.14,.143,22);
        for(let i=-1;i<=1;i++){
            const h=i?.22:.41,x=desk+i*.49;
            b.cyl(x,1.1,-.8,.166,.061,P.iron);
            b.lathe(x,1.16,-.8,[[.122,0],[.046,.06],[.031,h],[.144,h+.08],[.16,h+.24],[.14,h+.24],[0,h+.1]],18,i?P.steel:gold);
            for(const s of both)dial(b,x+s*.156,1.29+h,-.8,.078,gold);
        }
        engine(b,-.12,3.02,-2.62,.65,-.84);
    }
    if(!set.stock)for(const s of both)seal(b,bar+s*1.58,2.74,-2.37,.31,rook?s<0?'trade':'star':'salvage',gold);
    anchor(set,'missions',desk,3.14,-1.41);
    anchor(set,'guilds',bar,3.36,-1.89);
    anchor(set,'message',.08,2.63,-1.76);
    board(b,.01,1.55,-2.3,.84,.83,P.lamp);
    b.box(0,.67,-2.45,.68,1.34,.4,P.iron);
    const seats=[[k*.91,.42,-k*.48],[-k*1.94,-.4,-k*.73],[k*3.52,.48,-k*1.14],[rook?-.61:.16,1.36,-.4]];
    const count=people.length+Object.keys(set.seats).length;
    for(let i=0;i<count;i++){
        const id=people[i],type=['crew','stock-traffic','lane-patron'].includes(id)?id:['stock-traffic','drifter','docker','crew'][i%4];
        const [x,z,yaw]=seats[i]??[-k*4.52,1.25,k*.52];
        const guest=set.seats['lounge'+i];
        person(set,guest??type,x,z,yaw,i===1||i===3?'read':'brief',id??guest.id);
        yield;
    }
    // Foreground table and a half-finished drink frame the view.
    const memory=!set.stock && set.life?.memory;
    const tx=memory?(rook?-3.02:1.75):(rook?-3.96:2.14);
    b.cyl(tx,0,2.67,.24,.055,P.iron);
    b.cyl(tx,0,2.67,.065,.75,P.brass);
    b.cyl(tx,.74,2.67,.72,.07,rook?navy:P.oak,26);
    b.cyl(tx,.81,2.67,.69,.012,rook?P.iron:P.walnut,26);
    if(memory) flightDesk(set,tx,memory.path);
    else if(rook){
        b.at(tx,1.094,2.61,()=>board(b,0,0,0,.85,.39,line,6),.48,-.4);
        b.box(tx,.89,2.61,.3,.14,.2,P.iron);
    }else lantern(b,tx-.25,.823,2.74);
    if(!memory)tumbler(b,tx+.24,.823,2.54,1.22);
    if(!memory && (!set.stock||set.stock.location.services.bar))bottle(b,tx+.35,.823,2.85,.34,4);
    stool(b,tx+.72,3.12,.52);stool(b,tx-.86,2.54,.52);
    glow.add(tx-.25,.94,2.74,.61,0xffaf53,.4);
    lights.push({p:[tx,1.24,2.64],i:1.08,r:2.1,soft:.42},{p:[desk,1.92,-.82],i:3.58,r:4.7,soft:.68,cool:rook?1:0},
        {p:[-k*2.7,3.6,-2.7],i:7.7,r:7,cool:1,soft:1.1},{p:[0,3.7,2],i:6,r:6,soft:1.05},
        {p:[bar,2.1,-2.15],i:3.2,r:3.4,soft:.69,cool:1},{p:[bar,2.82,1.7],i:4,r:4.7,soft:1.1});
    set.traffic=(t,a,e)=>{
        flyAlong(a,((.88*t+113-k*25)%226)-113,3.1,-51,1,0,0,.35);
        flyAlong(e,98-((1.71*t+98+k*10)%196),1.5,-42,-1,0,0,-.33);
    };
}

// A parts cage is open for inspection at Cairn. Rook's armoury keeps
// everything behind a glazed issue counter, even the decommissioned guns.
function rack(b,x,z,rook){
    b.at(x,0,z,()=>{
        for(let i=0;i<5;i++){
            const y=.32+i*.94;
            b.box(0,y,-.4,6.34,.14,1.3,P.iron);
            b.box(0,y,.27,6.4,.07,.07,rook?ivory:P.amberPaint);
            if(i===4)break;
            for(let j=0;j<5;j++){
                const x=-2.4+j*1.2;
                if((j+2*i)%4===0){
                    for(let n=0;n<3;n++){
                        const u=x-.32+n*.32;
                        b.cyl(u,y+.08,-.24,.146,.56,rook?navy:oxide,9);
                        b.cyl(u,y+.64,-.24,.144,.09,P.steel,9,.07);
                        b.cyl(u,y+.73,-.24,.055,.05,P.lamp,7);
                    }
                }else if(!rook&&j===2)engine(b,x,y+.46,-.45,.37,-.29);
                else b.at(x,y+.08,-.31,()=>crate(b,1.01,.71,.9,rook?navy:i%2?P.iron:jade,rook?ivory:P.amberPaint));
            }
        }
        for(const x of [-3.15,-.65,3.15])b.box(x,2,.22,.11,4.2,.19,P.iron);
    });
}
function bench(b,x,z,rook){
    b.at(x,0,z,()=>{
        b.box(0,.52,0,4.35,1.02,1.21,rook?navy:jade,.05);
        b.box(0,1.055,0,4.6,.1,1.39,rook?ivory:P.iron,.03);
        b.box(0,.976,.63,4.32,.047,.05,rook?line:P.lamp);
        for(const k of both){
            b.box(k*1.54,.48,.64,1.07,.83,.14,rook?ivory:oxide,.04);
            for(let i=0;i<4;i++)b.box(k*1.54,.24+i*.16,.73,.85,.063,.08,P.black);
            b.at(k*1.36,1.4,.04,()=>board(b,0,0,0,.81,.45,rook?line:P.teal,5),-k*.36,-.14);
            b.cyl(k*1.36,1.11,0,.07,.26,P.iron);
        }
        board(b,0,.52,.62,1.43,.57,P.teal,4);
        for(let i=0;i<4;i++)b.box(-.75+i*.38,1.139,.44,.28,.05,.22,i%2?P.black:P.bone);
    });
}
// A sales ship sits on the same hydraulic jack as at the naval yard.
// Turn the supporting beam and the hull by the same angle.
export function dealerLift(set,x,z,angle){
    const {b,stock}=set,liftHeight=.77;
    const dark=stock?.hull??navy,pale=stock?.plate??ivory;
    const lamp=stock?.lamp??line,trim=stock?.trim??gold;
    // Keel clearance at the centreline of each sales hull. Its lowest
    // point may be an outboard engine, well away from this hydraulic pad.
    const dealer=stock?.location.shipsForSale.at(-1);
    const stroke=({mule:0,atlas:.137,lancer:1})[dealer]??0;
    b.at(x,0,z,()=>{
        for(let i=0;i<3;i++)b.cyl(0,i*.16,0,2.70-.22*i,.16,i===1?lamp:dark,36);
        for(let i=0;i<16;i++)b.at(0,.49,0,()=>b.box(0,0,1.97,.47,.02,.14,i%3?P.steel:P.lamp),i*turn/16);
        for(const k of both){
            b.box(k*1.13,1.09,0,.84,1.42,2.7,pale,.13);
            b.box(k*1.13,1.13,1.35,.61,1.14,.12,dark);
            for(const j of [-1,0,1])b.box(k*1.13,1.1+j*.21,1.43,.47,.068,.04,j?trim:lamp);
            b.box(k*1.13,1.97,0,.64,.45,2.44,P.steel);
            b.box(k*1.13,2.21,0,1.12,.22,4.84,dark);
            b.box(k*1.13,2.21,2.43,.96,.08,.04,lamp);
        }
        b.box(0,2.34,0,5.1,.24,1.21,pale);
        b.box(0,2.7,0,1.24,.5,1.12,P.steel,.06);
        if(stroke)b.cyl(0,2.95,0,.42,stroke/liftHeight,P.iron,16);
        b.box(0,3.02+stroke/liftHeight,0,1.42,.20,1.31,dark,.04);
        // The Atlas has a recessed belly between the two low runners.
        if(dealer==='atlas')b.box(0,3.12+(stroke+.055)/liftHeight,0,.62,.112/liftHeight,1.18,P.iron,.02);
    },angle,0,0,[1,liftHeight,1]);
    set.display=new T.Object3D();
    set.display.position.set(x,(dealer?3.121:2.593)*liftHeight,z);
    set.display.rotation.y=PI+angle;
    set.shadows.push([x,0,z,5.6,4.8,.94]);
}

function* exchange(set){
    const {b,scene,look,rook,glow,lights,shadows,updates}=set;
    const a=rook?-5.86:4.62,z=rook?-1.35:-2;
    floorStock(set);
    set.eye=rook?[-.48,4.62,15.2]:[2.62,2.7,13.65];set.target=rook?[1.12,2.5,-2.36]:[0,2.06,-2.36];
    b.box(0,9,0,36,.72,30,P.hullDark);
    for(const k of both){
        const wall=rook&&k>0?15.6:12*k;
        b.box(wall,4,0,.62,12,22,rook?navy:jade);
        for(let j=0;j<5;j++){
            b.box(wall-k*.48,4.6,2-j*2.7,1.2,9.2,.56,rook?ivory:P.iron,.08);
            b.box(wall-k*1.14,3.1,2-j*2.7,.12,3,.18,rook?line:P.lamp);
        }
        for(let j=0;j<3;j++)pipe(b,[[wall-k,.12,-9+j*.42],[wall-k,7.36,-9+j*.42],[9*k,8.35,-9+j*.42],[0,8.35,-9+j*.42]],.117,P.copper);
    }
    for(const z of [-8,-3,2]){
        truss(b,rook?1.8:0,7.7,z,rook?26.6:23,1,rook?P.iron:P.amberPaint);
        for(const x of [-7,0,7])b.box(x,7.05,z,3.64,.073,.27,rook?P.ice:P.lamp);
    }
    if(!rook){
        // The breaker has two gantry-fed motor cradles and a roller
        // conveyor feeding the salvage bench through a pressure shutter.
        b.box(-.16,3.4,-9.6,6.6,6.8,.46,jade);
        b.box(-.16,2.55,-9.34,5.75,5.1,.19,P.black);
        for(let j=0;j<12;j++)b.box(-.16,4.98-j*.4,-9.18,5.42,.37,.14,j===8?oxide:P.hullLight);
        for(const k of both){
            b.box(-.16+k*2.88,2.56,-9.02,.16,5.12,.32,P.amberPaint);
            b.box(-.16+k*2.88,3.25,-8.84,.086,1.7,.06,P.lamp);
        }
        filterBank(b,-.16,5.54,-9.17,5.94,6,oxide,P.teal);
        b.at(-.34,0,-2.21,()=>{
            for(const k of both)b.box(k*1.12,.14,0,.13,.28,2.32,P.amberPaint);
            for(let i=0;i<8;i++)b.rod([-1.07,.15,i*.28-1],[1.07,.15,i*.28-1],.11,P.steel,8);
        });
    }
    rack(b,a,z-2.27,rook);bench(b,a,z,rook);
    b.box(a,2.9,z-3.61,7.25,6.9,.54,rook?navy:P.iron);
    b.box(a,4.71,z-2.3,6.9,1.15,1.44,P.black,.05);
    sign(b,rook?'SUPPLY':'SALVAGE',a,4.46,z-1.54,.54,rook?line:P.lamp);
    for(const k of both)b.box(a+3.26*k,2.14,z-1.77,.27,4.22,.47,rook?ivory:sand);
    anchor(set,'commodities',a,2.76,z);
    shadows.push([a,0,z,3.5,1.2,.9]);
    person(set,rook?'crew':'drifter',a+.36,z-1.18,.03,'brief');
    yield;
    person(set,'stock-traffic',a-.64,z+1.23,2.63,'read');
    yield;
    if(rook){
        // A naval servicing rack with clearance for the Mercury's full wingspan.
        const x=7.95,z=-1.15;
        dealerLift(set,x,z,-.98);
        serviceBridge(b,8.85,-1.54,8.22,6.47,ivory,line);
        guardRail(b,7.55,2.86,5.4,gold);
        set.traffic=(t,a)=>flyAlong(a,((1.8*t+108)%244)-122,6.25,-58,1,0,0,.27);
        anchor(set,'shipyard',6.63,5.24,z);
        for(const x of [-3.45,3.45]){
            b.box(x,3.6,-7.3,1.8,7.2,1.7,ivory,.13);
            b.box(x,3.4,-6.38,1.17,6.8,.22,navy);
            crest(b,x,4.7,-6.22,.5,gold);
        }
        b.box(0,6.05,-6.78,8.5,1.36,1.7,navy);
        const name='ROOK';
        sign(b,name,0,5.72,-5.88,Math.min(.75,6/span(name,1)),P.lamp);
        b.box(9,3,-10.65,9.3,6.15,.84,P.hullDark);
        for(let j=0;j<3;j++)bank(b,9,3.02+j*1.21,-10.13,9,11,windowBlue);
        rail(b,0,.03,-9,6.8,ivory);
        bench(b,0,-3.81,true);
        {
            const arms=new Build();
            for(const k of both){
                arms.box(.39*k,0,0,.62,.75,2.31,navy,.093);
                arms.box(.39*k,.34,0,.45,.18,1.56,ivory);
                for(const i of both){
                    arms.rod([.39*k+i*.135,-.06,-.6],[.39*k+i*.135,-.06,2.09],.107,P.iron,10);
                    for(const z of [1.32,1.76,1.98])arms.rod([.39*k+i*.135,-.06,z],[.39*k+i*.135,-.06,z+.084],.145,gold,10);
                }
                arms.box(.39*k,0,1.19,.33,.15,.1,line);
            }
            const guns=arms.mesh(look.surface,scene);
            guns.position.set(0,2.14,-3.86);
            updates.push(t=>guns.rotation.y=-.83+.34*sin(t*.4));
            b.cyl(0,1.11,-3.86,.48,.68,P.iron);
        }
        anchor(set,'equipment',0,3.39,-3.86);
        person(set,'docker',2.08,-1.66,-1.43,'read');
    }else{
        // Reclamation floor. A split turbine in a floor stand with the fan exposed.
        const x=-4.53;
        engine(b,x,2.07,-3.04,1.68,.22);
        const blades=new Build();
        for(let i=0;i<18;i++)blades.at(0,0,0,()=>blades.at(0,.74,0,()=>blades.box(0,0,0,.17,.89,.075,P.steel),.45,0,-.17),0,0,i*turn/18);
        dial(blades,0,0,0,1.26,P.teal);
        blades.at(0,0,0,()=>blades.cyl(0,0,0,.38,.35,P.copper,18,.24),0,PI/2);
        const rotor=blades.mesh(look.surface,scene);
        rotor.scale.set(.88,.88,1);
        rotor.position.set(x+.47,2.07,-.97);
        updates.push(t=>rotor.rotation.set(0,.22,2.58*(1-Math.exp(-.32*t)),'YXZ'));
        for(const k of both){
            b.box(x+k*1.31,.81,-2.81,.49,1.6,2.88,oxide,.07);
            b.box(x+k*1.31,.98,-1.34,.35,.72,.08,P.black);
            gauge(b,x+k*1.31,1.05,-1.28,.13);
        }
        for(let j=0;j<3;j++)pipe(b,[[x+1.22,1,-1.4-j*.26],[x+2.2,.25,-1.4-j*.26],[x+2.6,.16,-2-j*.26],[x+2.8+j*.21,.16,-6],[x+2.8+j*.21,6,-6]],.064+.026*j,j?P.copper:P.black);
        truss(b,x,4.73,-3,7,.63,P.amberPaint);
        for(const k of both){
            b.box(x+k*3.35,2.41,-3,.41,4.83,.47,jade);
            b.rod([x+k*.65,4.4,-3],[x+k*.64,3.48,-3],.043,P.iron);
        }
        anchor(set,'equipment',x,3.99,-1.33);
        shadows.push([x,0,-2.6,3.4,3.2,.94]);
        rail(b,0,0,-9,19,oxide);
        for(let i=0;i<5;i++)b.at(-8+i*2.43,0,-7.6,()=>crate(b,2,1.3,1.62,i%2?jade:P.rust),.17*i);
        person(set,'docker',-1.57,.14,-1.21,'brief');
    }
    anchor(set,'den',-.3,1.04,2.3);
    for(const k of both){
        for(let i=0;i<9;i++)b.box(k*1.3,.014,i*.73,.07,.02,.55,rook?ivory:P.amberPaint);
        if(rook&&k>0)continue; // keep the lift clear
        for(let i=0;i<3;i++)b.at(k*(6.55+i*.82),0,3.7-i*.59,()=>crate(b,1.06,1+i*.25,1.28,i%2?P.iron:rook?navy:jade),k*.49);
    }
    lights.push({p:[a,3.21,z+.28],i:14,r:6,soft:.98},{p:[a,3,z-1.7],i:6,r:5,cool:1,soft:.74},
        {p:[0,5,2],i:23,r:10,soft:1.75},{p:[-5,6,2],i:29,r:11,cool:1,soft:1.5},
        {p:[5.6,4,.65],i:21,r:9,cool:1,soft:1.37},{p:[0,5.2,-7],i:42,r:11,cool:1,soft:1.48});
    glow.add(a,4.64,z-1.47,3,rook?0x60baff:0xff8126,.41,0,.42);
    glow.add(rook?6.38:-4.13,rook?2.54:2,rook?4.26:-.89,2.43,0x33b8ff,.28,A.pulse,.6);
}

// Repeat the flight model's ivory bezels and deep, gold-edged threshold.
function portal({b,glow}){
    for(const k of both){
        const x=4+k*8.15;
        b.box(x,11,-8.32,3.48,22,2.28,navy,.16);
        b.box(x-1.43*k,11,-7.03,.53,22,.45,gold,.045);
        b.box(x-1.78*k,11,-6.97,.16,22,.27,ivory);
        for(const y of [2.8,8.38,13.96,19.54]){
            armour(b,x+.34*k,y,-7.05,2.76,4.85,{dark:navy});
            b.box(x-1.82*k,y,-6.72,.094,3.58,.11,line);
            glow.add(x-1.83*k,y,-6.58,.83,0x6ccaff,.54,0,3.2);
        }
        b.at(x-1.46*k,.66,-7.5,()=>b.box(0,0,0,.61,2.08,1.24,ivory,.04),0,0,-k*.68);
    }
    for(const k of both)for(const y of [5.82,10.36]){
        const x=4+15*k;
        b.box(x,y,-9.6,12.41,.4,2.4,navy,.055);
        b.box(x,y,-8.33,12.41,.19,.18,gold);
        for(let i=-3;i<=3;i++){
            b.box(x+1.75*i,y-.23,-8.63,.93,.12,.17,i%3?P.ice:P.hullDark);
            b.box(x+1.75*i,y+.18,-9,.14,1.61,.3,P.hullLight);
        }
    }
}
function dockTools(set){
    const {b,rook,glow,lights,shadows}=set;
    if(rook&&!set.stock)portal(set);
    const x=12.34;
    // Refuelling skid and the twin filtered lines to the pad.
    b.at(x,0,3.85,()=>{
        b.box(0,.2,0,2.34,.4,1.51,P.hullDark,.074);
        for(const k of both){
            for(const z of [-.61,.61])b.at(.76*k,.23,z,()=>b.cyl(0,-.16,0,.25,.32,P.black,12),0,PI/2);
            b.cyl(.68*k,.34,0,.35,1.23,P.iron,14);
            b.cyl(.68*k,1.56,0,.35,.19,rook?ivory:oxide,14,.2);
            b.cyl(.68*k,1.75,0,.118,.24,P.steel,10);
            for(const y of [.51,1.27])b.cyl(.68*k,y,0,.367,.12,rook?gold:P.amberPaint);
        }
        b.box(0,.85,.58,1.23,1.05,.41,rook?navy:jade,.06);
        for(const k of both)gauge(b,k*.29,1.09,.81,.171);
        for(let i=0;i<9;i++)b.box((i-4)*.1,.62,.795,.041,.19,.03,i<3?P.teal:P.black,0);
        pipe(b,[[-1,.61,.29],[-1.45,.64,.4],[-1.78,.11,.44],[-1.9,.064,1.11],[-1.51,.06,1.94],[-.32,.06,2.04],[.87,.06,1.5],[1.78,.06,1.64],[3.58,.08,1.59]],.059,P.black);
    },-.36);
    shadows.push([x,0,3.85,1.7,1.39,.93]);
    lights.push({p:[x,3,5.3],i:7,r:6,soft:.8});
    const edge=rook?-3.24:-3.52;
    for(const z of [4,1,-2]){
        b.box(edge,.66,z,.22,1.32,.24,P.iron);
        b.cyl(edge,1.31,z,.122,.18,rook?line:P.lamp,8);
        b.box(edge,.08,z,.54,.16,.49,P.black);
    }

    for(const [x,z] of [[-5.8,6.87],[11,8.24]]){
        b.box(x,.02,z,2.84,.03,1.16,P.hullDark);
        for(let i=0;i<19;i++)b.box(x-1.28+.142*i,.043,z,.07,.03,1.12,P.iron,0);
    }
    for(const k of both)for(let i=0;i<5;i++){
        b.at(3+k*(6.83+i*.5),.01,6.34,()=>b.box(0,0,0,.26,.02,.94,rook?ivory:P.amberPaint,0),k*.49);
    }
    // Spare suits, battery packs and small running lamps around the gallery.
    for(const [x,z] of [[-11.8,3.46],[-11.46,4.76],[12.52,.59]]){
        b.at(x,0,z,()=>{
            crate(b,1.17,.71,.99,rook?navy:oxide,rook?ivory:sand);
            if(z>1)for(const k of both)crateAt(b,k*.29,.73,0,.52);
        },x*.37);
    }
    if(!rook&&!set.stock){
        for(const y of [5,10.1])for(let i=0;i<5;i++){
            const x=-16.7+i*2.85;
            // Ochre light boxes along the canopy, as seen on approach.
            b.box(x,y,-4.99,1.62,.62,.6,P.amberPaint,.07);
            b.box(x,y,-4.68,1.32,.38,.05,P.lampSoft,.03);
            for(const k of both)b.box(x+k*.22,y,-4.64,.05,.4,.04,P.iron,0);
            glow.add(x,y,-4.65,1.7,0xff9632,.33);
        }
        for(const k of both)for(let j=0;j<4;j++){
            const x=2+k*(7.3+j*2.1);
            b.box(x,.32,-9,.34,.64,.44,oxide);
            b.box(x,.71,-9,.25,.14,.25,P.teal);
        }
    }
}
function crateAt(b,x,y,z,s){
    b.at(x,y,z,()=>crate(b,s,.71*s,.89*s,P.iron,P.bone));
}
function floorStock({b,rook,shadows,glow}){
    for(const k of both){
        const x=k*(rook&&k>0?10.94:4.86);
        b.at(x,0,4.21,()=>{
            b.box(0,.086,0,1.58,.17,1.14,P.hullDark);
            for(let i=-1;i<=1;i++)for(const j of both){
                const x=.45*i,z=.22*j;
                b.cyl(x,.17,z,.192,.87,P.iron,11);
                b.cyl(x,1.04,z,.192,.18,rook?navy:oxide,11,.079);
                b.cyl(x,1.21,z,.062,.06,P.brass);
                b.cyl(x,.91,z,.195,.09,i?P.amberPaint:ivory);
            }
            for(const s of both){
                b.box(0,.81,s*.46,1.56,.092,.063,rook?P.steel:oxide);
                b.box(s*.74,.61,0,.064,1.13,1.04,rook?navy:jade);
            }
        },-k*.36);
        shadows.push([x,0,4.21,1.33,.85,.83]);
        for(let j=0;j<6;j++){
            const x=k*(2.14+j*1.34);
            b.box(x,.027,2.52,1.28,.054,.33,P.iron);
            b.box(x,.063,2.52,.65,.025,.048,rook?line:P.lamp);
        }
        for(const z of [-1,1,3,5,7]){
            b.at(k*1.68,.016,z,()=>b.box(0,0,0,.63,.013,.21,rook?P.bone:P.amberPaint),k*.66);
        }
    }
    if(rook){
        b.at(3.52,0,2.1,()=>{
            b.box(0,.54,0,.73,1.08,.51,navy);
            b.at(0,1.11,0,()=>board(b,0,0,0,1.26,.62,line,6),0,-.44);
            b.box(0,.16,0,.96,.32,.82,P.iron);
        },-.71);
        glow.add(3.52,1.23,2.16,1.21,0x449aff,.41,A.pulse);
    }else{
        // Auction salvage waits on a low trolley between the two counters.
        b.at(-.34,0,-4.64,()=>{
            b.box(0,.27,0,2.5,.28,2.42,P.iron);
            for(const k of both){
                b.box(0,.29,k*1.19,2.45,.083,.086,P.amberPaint);
                for(const j of both)b.at(k,.19,j,()=>b.cyl(0,-.15,0,.194,.3,P.black),0,PI/2);
            }
            for(let i=0;i<4;i++)engine(b,(i%2-.5)*1.1,.9+Math.floor(i/2)*.88,0,.48,.12);
        },.16);
    }
}

// The watch mess serves from a row of flush brass taps. The service crest
// sits on a sunburst of enamel plates cut to the same shape as the portal.
function messCabinet(b){
    b.box(0,2.1,-1.23,4.52,2.35,.24,navy);
    for(const k of both){
        for(let i=0;i<5;i++){
            const x=k*(.71+i*.31);
            b.box(x,1.94,-1.07,.27,1.9,.13,P.hullDark);
            b.box(x,2.26,-.99,.23,1.02,.08,i%2?P.iron:navy);
            b.box(x,1.89,-.934,.15,.044,.038,i%2?P.lamp:line);
            b.at(x,1.69,-.946,()=>{
                b.cyl(0,0,0,.066,.23,gold,10);
                b.at(0,.24,.14,()=>b.cyl(0,0,0,.026,.29,P.brass),0,1.58);
                b.ball(0,.24,.43,.048,.048,.048,k>0?P.ox:ivory);
            },0,PI/2);
            b.box(x,2.94,-1,.21,.057,.12,gold);
        }
        b.box(k*1.41,1.14,-1.03,1.6,.11,.44,ivory);
        b.box(k*1.41,1.24,-1.17,1.64,.04,.06,P.lamp);
        b.box(k*.54,2.14,-1,.044,1.98,.17,gold);
    }
    crest(b,0,2.2,-1,.53,gold);
    sign(b,'WATCH',0,1.56,-.96,.21,line);
    for(let i=0;i<4;i++)b.box(0,1.2+i*.064,-.98,.84,.025,.04,P.iron);
    b.box(0,3.21,-.94,4.9,.23,.65,ivory,.04);
    b.box(0,3.09,-.75,4.4,.046,.15,P.ice);
}
function wardroom(set){
    const {b,glow}=set;
    for(const x of [-5.66,-.83,5.17]){
        b.at(x,0,-2.61,()=>{
            b.box(0,2,0,.42,4,.72,ivory,.045);
            b.box(0,2,.38,.28,4,.078,navy);
            b.box(0,1.96,.425,.046,3.44,.021,gold);
            for(const k of both){
                b.at(k*.46,3.59,0,()=>{
                    b.box(0,0,0,.36,1.52,.68,ivory,.039);
                    b.box(0,0,.35,.2,1.42,.09,navy);
                },0,0,-k*.84);
            }
            b.box(0,.4,0,.64,.8,.82,navy,.06);
        });
    }
    for(const s of both){
        b.at(s*5.42,0,-2.08,()=>{
            b.box(0,2.52,0,.69,3.31,.1,navy);
            crest(b,0,2.62,.06,.36,gold);
            for(const k of both)b.box(.31*k,2.52,.069,.021,3.3,.011,gold);
            for(let j=0;j<3;j++)b.box(0,1+j*.072,.07,.63,.03,.02,gold);
        },-s*.62);
    }
    b.box(-3.25,3.44,-.16,4.23,.16,.38,navy,.04);
    b.box(-3.25,3.38,.04,3.87,.04,.044,line);
    for(const x of [-5,-1.5])b.rod([x,3.5,-.17],[x,4.44,-.17],.047,P.iron);
    for(let i=0;i<7;i++){
        b.box(-5.3+i*.72,.012,.82,.59,.017,.041,gold,0);
        b.box(-5.3+i*.72,.012,1.06,.59,.017,.055,ivory,0);
    }
    glow.add(-3.44,3.36,.1,3.42,0x68ceff,.34,0,.11);
}
function pitGear({b,glow}){
    for(let i=0;i<4;i++){
        const d=i*.087;
        pipe(b,[[-6,3.65-d,-1.05],[.21,3.65-d,-1.05],[.71+d,3.66-d,-1.05],[.75+d,2.56-d,-1.05],[.75+d,.23,-1.05]],.041,i%2?P.copper:P.iron);
    }
    truss(b,-1,3.76,-.77,11,.45,P.amberPaint);
    for(const x of [-4.6,-2.33,-.28]){
        b.rod([x,3.37,-.43],[x,4.25,-.43],.056,P.iron);
        b.box(x,3.33,-.43,1.37,.14,.26,P.iron);
        b.box(x,3.28,-.29,1.22,.05,.031,P.lamp);
        glow.add(x,3.26,-.21,1.13,0xff8424,.46,0,.25);
    }
    // A champion's retired drive is hung from a pair of solid ceiling straps.
    for(const k of both)b.rod([k*.46-.12,3.31,-2.62],[k*.46-.12,4.52,-2.62],.071,P.iron);
    for(let j=0;j<4;j++){
        const x=2.35+j*.73;
        b.rod([x,2.88,-3.3],[x,4.5,-3.3],.04,P.iron);
        b.box(x,.65,-3.35,.23,1.3,.24,P.iron);
        b.box(x,3.12,-3.13,.53,.064,.05,j<2?cherry:P.teal);
    }
    // Running stripe with a chequered timing line in the floor.
    b.at(1.64,.02,1.59,()=>{
        for(const s of both)b.box(0,.005,s*.26,5,.014,.046,oxide,0);
        b.at(0,0,0,()=>checkers(b,0,0,0,.18,27),0,-PI/2);
    },-.36);
    for(const x of [-4.87,-.47]){
        b.box(x,1.95,-1.34,.2,3.3,.23,oxide);
        for(let j=0;j<14;j++)b.box(x,1.3+j*.139,-1.21,.17,.052,.045,j%2?P.steel:P.black);
    }
}
