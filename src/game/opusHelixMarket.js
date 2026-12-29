// The exchange occupies the freight side of Dock 8. The window, crane and
// bonded stores are behind the counters, leaving the public aisle clear.
import * as T from 'three';
import {Build,Glows,Mirror,finishBuild,K,A,paint,contacts,smooth} from './opusHelixKit.js';
import {P,lettering,span,pipe,crate,guardRail,serviceBridge} from './opusHelixProps.js';
import {Figure} from './opusHelixPeople.js';
import {marketPeople} from './helixMotion.js';
import {Crowd,unload} from './dockCrowd.js';
import {orbitSky,crown,sighted} from './stationOrbit.js';

const {sin,cos,PI}=Math,TAU=2*PI;
const orange=paint(0xbd4a21,K.metal,.3,0,0,.8),blue=paint(0x235478,K.metal,.4);
const warm=paint(0xffad59,K.glow,.5,1.35),frost=paint(0x73bcff,K.glow,.5,1.4);
const stripes=paint(0xf7b443,K.metal,.2,0,0,.9);

function panel(b,x,y,z,w,h,colour=0x5acfff){
    b.box(x,y,z,w+.14,h+.14,.12,P.black,.04);
    b.at(x,y,z+.065,()=>b.quad([-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],paint(colour,K.screen,.42,2.4)));
}
function rail(b,x,y,z,length){
    b.ghost(()=>{
        for(const h of [.46,.96])b.rod([x,y+h,z],[x+length,y+h,z],.034,h>.5?P.amberPaint:P.steel);
        const n=Math.ceil(length/1.35);
        for(let i=0;i<=n;i++)b.box(x+i*length/n,y+.49,z,.055,1,.066,P.hullLight,0);
    });
}
function* hall(b){
    // Docking seal and the travelling bridge.
    b.box(-9,12.9,-16,20,3.8,1,P.hullDark,.1);
    for(const x of [-16,-1.7]){
        b.box(x,5.4,-15.8,1.16,11,1.2,P.hull,.14);
        b.box(x,5.4,-15.13,.4,10.8,.28,P.black,.04);
        for(let j=0;j<5;j++){
            b.box(x,1.1+j*2,-14.96,.14,1.36,.1,P.ice);
            b.box(x,2+j*2,-15,1.3,.24,.35,P.hullLight,.03);
        }
        const d=x<-5?1:-1;
        b.rod([x,8,-15.8],[x+3*d,11,-15.8],.45,P.iron);
        b.rod([x,8,-15.35],[x+3*d,11,-15.35],.07,P.ice);
    }
    b.box(-9,.32,-15.7,15,.64,.85,P.hull,.06);
    rail(b,-16,.6,-15.3,14);
    for(const y of [8.55,9.5]){
        b.box(-9,y,-11.12,18,.24,.85,P.amberPaint,.04);
        b.box(-9,y-.12,-10.65,18,.1,.14,P.black);
    }
    for(let i=0;i<17;i++)b.rod([-17+i,i%2?9.5:8.55,-10.92],[-16+i,i%2?8.55:9.5,-10.92],.08,P.bronze,6);
    for(const z of [-12,-6,0]){
        b.box(0,10.5,z,34,.68,1,P.hullDark,.08);
        for(let x=-13;x<15;x+=4)b.box(x,10.08,z,2.1,.16,.4,P.lamp);
    }
    b.box(0,11.44,-4,36,1.2,25,P.hull);
    // The customs gallery wraps around the showroom. Recessed windows,
    // clamps and shared service trunks carry the eye around the corner.
    const wall=()=>{
        b.box(0,5.5,-1,18,12,1.6,P.hullDark,.1);
        for(let i=0;i<5;i++){
            const x=-7.2+i*3.6;
            for(const y of [0,4.35,8.7]){
                b.box(x,y+2,0,3.48,3.85,.44,P.hull,.09);
                b.box(x,y+2.35,.24,3.08,1.63,.18,P.black,.08);
                for(let j=-1;j<=1;j++){
                    b.box(x+j*.96,y+2.35,.35,.88,1.35,.04,(i+j+y)%3<1?frost:warm,0);
                    b.box(x+j*.96,y+2.7,.39,.91,.065,.09,P.iron,0);
                }
                for(let k=0;k<4;k++)b.box(x,y+.66+k*.16,.3,2.3,.08,.2,P.iron,0);
                b.box(x-1.72,y+2,.45,.32,4,.63,P.hullLight,.05);
                b.box(x-1.72,y+2.1,.78,.08,1.15,.04,P.lamp);
            }
            b.rod([x-1.72,2.7,.5],[x-1.72,4,2.4],.17,P.hullLight,6);
            b.box(x,3.73,2,1.4,.15,.4,P.lamp);
        }
        for(const y of [4,8.34]){
            b.box(0,y,1.4,18,.52,3.1,P.hull,.06);
            b.box(0,y,2.98,18,.2,.08,P.iron);
            rail(b,-9,y+.26,2.87,18);
        }
        for(let i=0;i<3;i++)pipe(b,[[-9,7.61+i*.25,1.3],[8.6,7.61+i*.25,1.3]],.105,i?P.iron:P.copper,2);
    };
    yield;
    b.at(7.7,0,-13,wall);
    yield;
    b.at(14.86,0,-1.4,wall,-PI/2);
    yield;
    b.at(-13,0,-.8,wall,PI/2);
    yield;
    // A pressure riser separates the observation glass from the shops.
    for(const x of [-.85,9.1]){
        b.cyl(x,0,-10.54,.72,10,P.hullLight,16);
        for(const y of [.5,3.6,4.4,7.75,8.5])b.cyl(x,y,-10.54,.85,.25,P.iron,16);
        for(const d of [-1,1])pipe(b,[[x+d*.5,0,-9.9],[x+d*.5,6.6,-9.9],[x+d*.5,7.2,-10.6],[x+d*.5,10,-10.6]],.12,P.copper);
    }
    // Heavy door tracks and light boxes under the gallery.
    for(const x of [1.35,5,8.5]){
        b.box(x,1.52,-12.1,3.37,3.04,.45,P.hullDark,.04);
        for(let i=0;i<9;i++)b.box(x,.18+i*.31,-11.82,3.19,.25,.14,i%3?P.hullLight:P.iron,.026);
        b.box(x,2.52,-11.73,3.2,.25,.05,x===5?orange:P.amberPaint);
        for(const d of [-1,1]){
            b.box(x+1.53*d,1.59,-11.55,.18,3.16,.22,P.hull,.03);
            b.box(x+1.53*d,2.5,-11.43,.07,.63,.03,P.lamp);
        }
    }
    for(const d of [-1,1])b.at(d>0?11.82:-9.93,0,-1.3,()=>{
        for(const z of [-4.6,.7,5.9]){
            b.box(0,4.92,z,.54,9.84,.49,P.hullDark,.06);
            for(const h of [1,3.62,4.35,7.89,8.75])b.box(0,h,z,.69,.34,.64,P.hullLight,.03);
            b.box(0,2.22,z+.28,.08,1.8,.05,P.ice);
            b.rod([0,5.1,z],[1.68,7.96,z],.17,P.hullLight,6);
        }
        for(const y of [3.45,7.81])for(let i=0;i<3;i++)pipe(b,[[.39,y-i*.16,-8],[.39,y-i*.16,7]],.069,i===2?P.copper:P.iron,1.3);
        for(const z of [-6.6,-2.16,2.65])b.box(.05,3.79,z,.29,.12,1.8,P.lamp);
    },d<0?PI:0);
    b.at(4,6.3,-9.9,()=>{
        b.box(0,0,0,7.7,1.54,.33,P.hullDark,.14);
        b.box(0,0,.18,7.35,1.25,.04,P.black);
        lettering(b,'HELIX',-span('HELIX',.87)/2,-.43,.27,.87,P.ice,.042);
        for(const d of [-1,1])for(let i=-1;i<=1;i++)b.box(2.94*d,i*.18,.24,.76,.068,.07,i?frost:P.ice);
    });
}
function hoist(scene,look){
    const b=new Build(181);
    b.box(0,0,0,2.3,.82,1.8,P.amberPaint,.1);
    for(const x of [-.88,.88]){
        b.box(x,.12,.95,.25,1.3,.24,P.hullDark,.03);
        b.box(x,-.45,.99,.14,.12,.25,P.red);
    }
    const box=new Build(182);
    crate(box,2.35,1.26,1.38,orange,stripes);
    for(let i=-3;i<=3;i++)box.box(.29*i,.65,.72,.07,1.2,.09,P.rust);
    return unload(scene,look,b.mesh(look.surface,scene),box,
        {from:-5.2,to:-11.1,y:9,z:-11.1,drop:1.85,height:3.82,width:2.35,depth:1.38,boxHeight:1.26,duration:6});
}

// At flight resolution, silhouettes and bars stay legible on a board
// only a few dozen pixels wide. Leave prices to the actual trading menu.
function dispatch(b){
    b.box(0,0,0,2.24,1.08,.14,paint(0x0b121d,K.metal,.018),.035);
    b.ghost(()=>{
        for(let i=0;i<5;i++){
            const y=.36-.18*i,w=b.rand(.32,1.1),colour=i%2?frost:warm;
            b.box(-.96,y,.082,.086,.084,.026,colour,0);
            b.box(-.83+w/2,y,.082,w,.053,.025,colour,0);
            b.box(.49,y,.082,.2,.043,.025,P.steel,0);
            for(let j=0;j<3;j++)b.box(.72+j*.137,y,.082,.081,.079,.025,j<i%3?P.iron:colour,0);
        }
    });
}
function freight(b){
    b.at(-5.95,0,-1.6,()=>{
        b.box(0,.52,0,5.35,1.04,1.13,P.hull,.11);
        b.box(0,1.03,0,5.55,.14,1.31,P.steel,.036);
        for(let i=-2;i<=2;i++){
            b.box(i,.51,.56,.94,.76,.12,i%2?P.iron:orange,.06);
            for(let j=0;j<4;j++)b.box(i,.35+j*.107,.625,.68,.054,.03,P.hullDark,0);
            b.box(i,.906,.62,.68,.045,.035,P.lamp);
        }
        for(const x of [-2.4,2.4]){
            b.box(x,1.52,-1.8,.17,3.04,.21,P.hullLight);
            b.box(x,1.72,-1.68,.084,1.18,.05,P.lamp);
        }
        b.box(0,3,-1.8,5.2,.32,.5,P.iron,.05);
        b.box(0,2.83,-1.62,4.45,.047,.24,P.lamp);
        for(const d of [-1,1])b.at(d*1.14,2.22,-1.72,()=>dispatch(b));
        b.at(.035,1.113,-.46,()=>{
            b.box(0,0,0,.33,.023,.255,P.iron,.007);
            b.box(0,.013,0,.296,.006,.22,P.black);
            for(let i=0;i<5;i++){
                b.box(-.028,.018,.072-i*.036,.18-i%2*.05,.004,.012,P.ice);
                b.box(.109,.018,.072-i*.036,.03,.004,.012,i===1?P.amberPaint:P.teal);
            }
        },-.12);
        b.at(.72,1.28,.29,()=>panel(b,0,0,0,.54,.32),0,-.56);
        for(const x of [-2.04,-1.21,1.9])b.at(x,1.12,-.05,()=>crate(b,.71,.47,.71,x<0?P.hullLight:P.rust,P.bone));
    },.46);
}
function workshop(b){
    b.at(0,0,-5,()=>{
        b.box(0,.56,0,4.6,1.12,1.42,P.hullDark,.09);
        b.box(0,1.1,0,4.75,.12,1.6,P.iron,.04);
        for(const d of [-1,1]){
            b.box(d*1.88,1.71,-1.04,.48,3.42,.51,orange,.075);
            b.box(d*1.88,2.25,-.76,.17,1.76,.06,P.teal);
            b.rod([d*1.88,3.23,-1.04],[d*1.24,3.83,-1.04],.235,orange,8);
            b.box(d*1.34,.59,.72,1.68,.77,.1,P.hull,.04);
            panel(b,d*1.34,.61,.8,1.32,.48,0x36e9bb);
            for(let i=0;i<3;i++){
                const x=d*(1.16+i*.3);
                b.cyl(x,1.16,.22,.123,.36,P.iron);
                b.cyl(x,1.48,.22,.106,.08,P.amberPaint);
                b.cyl(x,1.56,.22,.077,.14,P.steel);
            }
        }
        b.box(0,3.79,-1.04,2.7,.39,.53,P.hullLight,.06);
        b.box(0,3.55,-.94,2.1,.095,.34,P.ice);
        b.box(0,1.28,0,1.52,.24,.72,P.hull,.04);
        // Sectioned drive bell. The impeller turns independently in its housing.
        b.at(0,2.23,-.27,()=>{
            b.lathe(0,0,0,[[.6,0],[.96,0],[1,.18],[1,.62],[.91,.73],[.73,.73],[.65,.57],[.6,0]],32,P.iron);
            for(const [r,y,p] of [[.98,.49,P.copper],[.81,.735,P.teal],[.71,.7,P.steel]]){
                b.lathe(0,y,0,[[r,0],[r+.055,0],[r+.055,.032],[r,.032],[r,0]],32,p);
            }
            for(let i=0;i<12;i++)b.at(0,0,0,()=>b.box(.95,.48,0,.2,.55,.23,i%3?P.hullLight:P.amberPaint,.04),TAU*i/12);
        },0,PI/2);
    });
}
function impeller(scene,look){
    const b=new Build(72);
    for(let i=0;i<16;i++)b.at(0,0,0,()=>b.at(.435,0,0,()=>b.box(0,0,0,.49,.18,.063,P.steel,.012),0,.65,.25),0,0,i*TAU/16);
    b.at(0,0,0,()=>b.lathe(0,-.1,0,[[0,0],[.31,0],[.27,.25],[.13,.35],[0,.35]],16,P.copper),0,PI/2);
    const rotor=b.mesh(look.surface,scene);
    rotor.scale.set(.87,.87,1);
    rotor.position.set(0,2.23,.16-5);
    return rotor;
}
const liftHeight=.86;
function showroom(b){
    b.at(6.34,0,-2.36,()=>{
        b.lathe(0,0,0,[[0,0],[2.43,0],[2.43,.16],[2.21,.34],[2.17,.54],[1.94,.57],[1.69,.67],[0,.67]],32,P.hull);
        b.lathe(0,.43,0,[[2.21,0],[2.21,.07]],32,P.ice);
        for(let i=0;i<16;i++)b.at(0,0,0,()=>{
            b.box(0,.29,2.29,.34,.33,.32,P.hullLight,.04);
            b.box(0,.45,2.32,.19,.04,.16,P.lamp);
            b.box(0,.68,1.52,.12,.02,.4,P.ice);
        },TAU*i/16);
        b.cyl(0,.68,0,.68,.18,P.black,24);
        // Telescoping pads support the belly above the sales terminal.
        b.cyl(0,.865,0,.64,.04,frost,24);
        for(const k of [-1,1]){
            b.cyl(0,.67,k*1.05,.44,.78,P.iron,12);
            b.cyl(0,1.34,k*1.05,.34,.57,P.steel,12);
            b.box(0,1.96,k*1.05,2.38,.22,.71,P.hullDark,.06);
            for(const side of [-1,1])b.box(side*1.09,1.99,k*1.05,.09,.13,.75,frost);
        }
        b.box(0,2.09,0,1.5,.18,4.8,P.hull,.04);
        for(const [z,h] of [[-1,2.571],[1,2.617]]){
            b.cyl(0,2.18,z,.28,h-2.26,P.steel,12);
            b.box(0,h-.055,z,.93,.11,.5,P.black,.025);
        }
    },-.93,0,0,[1,liftHeight,1]);
    b.at(6.34,0,-2.36,()=>{
        for(const k of [-1,1])for(let i=-3;i<=3;i++)
            b.box(k*2.7,.014,i*1.08,.12,.02,.66,P.amberPaint,0);
    },-.93);
    b.at(2.29,0,3.55,()=>{
        b.box(0,.52,0,.71,1.04,.49,P.hull,.08);
        b.box(0,.52,.25,.32,.82,.04,blue);
        b.at(0,1.12,0,()=>panel(b,0,0,0,.88,.49),0,-.8);
    },-.65);
}
function cargo(b,x,z,yaw,kind){
    b.at(x,0,z,()=>{
        b.box(0,.17,0,2.22,.25,1.46,P.hullDark,.05);
        for(const d of [-1,1]){
            b.box(.88*d,.1,0,.32,.2,1.29,P.iron);
            b.box(.88*d,.23,.74,.24,.057,.024,P.lamp);
        }
        if(kind===0){
            for(const i of [-1,1])for(const j of [-1,1])b.at(.51*i,.31,.34*j,()=>crate(b,.96,.78,.62,i<0?blue:P.bone,i===j?orange:stripes));
            b.at(-.51,1.13,-.3,()=>crate(b,.96,.66,.61,P.rust,P.bone));
            return;
        }
        for(let i=0;i<4;i++)for(let j=0;j<2;j++){
            const u=-.73+i*.49,v=-.32+j*.64;
            b.lathe(u,.3,v,[[0,0],[.21,0],[.215,.8],[.16,.92],[.095,.94],[.095,1.04],[0,1.04]],10,i%2?P.iron:P.hullLight);
            b.cyl(u,1.02,v,.221,.1,orange,10);
            b.cyl(u,1.34,v,.058,.068,P.steel,8);
        }
        for(const k of [-1,1]){
            b.box(k*1.04,.63,0,.08,.91,1.34,P.amberPaint);
            b.box(0,.79,k*.628,2.12,.1,.06,P.iron);
        }
    },yaw);
}
function* staff(scene,look){
    const workers=[];
    function place(id,x,z,yaw,phase,spine){
        const clerk=id==='docker',customer=id==='crew';
        const f=new Figure(look,id,{phase,spine,gaze:{meet:customer?-.26:.28},
            hands:clerk?[.31,.17]:customer?[.19,.46]:[.18,.19],
            attention(g,t){
                // One person reads out an item, the other checks the order.
                const read=smooth(-.36,.48,sin(t*.58+(customer?-.65:.35)));
                g.read=read;
                const compare=smooth(2.5,3.35,t)-smooth(7.25,8.05,t);
                g.compare=compare;
                g.pitch+=clerk?.09+.39*read:customer?.05+.31*read:.49-.56*compare;
                if(!clerk&&!customer){
                    g.yaw-=.30*compare;
                    g.torso.rotation.x-=.11*compare;
                    g.torso.rotation.y-=.14*compare;
                }
                g.yaw+=clerk?.24-.31*read:customer?-.15-.17*read:-.06;
                g.tilt+=clerk?.09*read:-.06*read;
                g.brow+=.55*(1-read);g.smile=.68*(1-read);
            },
            move(g,t,p){
                if(clerk){
                    // Brace one hand on the counter and run the other over
                    // the rows of the manifest.
                    const check=g.read*(1-g.look);
                    g.restHand(g.left,.221,1.155,.398,[-.32,-.05,.94],[0,-1,0]);
                    g.restHand(g.right,-.15+.077*check,1.201+.032*(1-check),.345+.044*check,
                        [.52,-.1,.84],[.16,-1,0]);
                }else if(customer){
                    // Confirm one line, then turn back to the clerk.
                    const press=smooth(1.7,2.1,t)-smooth(2.32,2.7,t);
                    g.restHand(g.right,-.231,1.301+.041*(1-press),.490-.065*(1-press),
                        [-.14,-.27,.95],[-.31,-.85,.04]);
                    g.left.reach(.21,.869,.058,[-.08,-1,.21],[-1,-.1,.12]);
                }else{
                    // Select a hull, then lean back to study the actual
                    // ship. The left hand stays braced on the lower bezel.
                    const tap=smooth(.68,1.13,t)-smooth(1.43,1.92,t),a=g.compare;
                    g.restHand(g.right,-.168-.047*a,1.201+.057*(1-tap)-.35*a,.536-.075*(1-tap)-.26*a,
                        [.18,-.21-.69*a,.92-.58*a],[.21+.53*a,-.88+.77*a,.27]);
                    g.restHand(g.left,.218,1.128,.364+.024*a,[-.15,-.09,.94],[.21,-.91,.15]);
                }
            }});
        f.root.position.set(x,0,z);
        f.root.rotation.y=yaw;
        scene.add(f.root);
        workers.push(f);
    }
    place('docker',-6.42,-2.46,.51,1,{slouch:.19,twist:-.08,tilt:-.05});
    yield;
    place('crew',-4.994,-.868,-2.35,2,{slouch:.14,tilt:-.065,twist:.08});
    yield;
    place('lane-patron',1.69,3.97,2.18,4,{slouch:.22,twist:.06});
    return workers;
}
export function buildMarket(params){return finishBuild(buildMarketSteps(params));}
export function* buildMarketSteps({scene,camera,look}){
    const b=new Build(170,look.lowPower ? .78 : 1);
    yield* hall(b);
    yield;
    crown(b,...sighted([0,3.84,12],-11.5,.3,250),20,.2);
    yield;
    freight(b);
    yield;
    workshop(b);
    yield;
    showroom(b);
    yield;
    serviceBridge(b,7.37,-2.16,7.24,6.12,P.amberPaint,P.ice);
    guardRail(b,5.55,1.64,4.87);
    cargo(b,-4.9,3.8,.46,1);
    cargo(b,8.6,4.7,-.4,0);
    cargo(b,-7.2,2.68,.46,0);
    yield;
    for(let i=0;i<4;i++)cargo(b,-11+i*2.35,-8,.05,i%2);
    for(let i=0;i<3;i++)cargo(b,4+i*2.24,-7,-.08,i%2);
    b.ghost(()=>{
        for(const d of [-1,1]){
            for(const k of [1.32,1.46])b.box(k*d,.009,1,.06,.012,13,P.amberPaint,0);
            for(let i=0;i<10;i++)b.at(d*1.79,.012,i*1.1-4.2,()=>b.box(0,0,0,.35,.01,.17,stripes,0),d*.6);
            b.box(d*5.7,.01,2.33,6,.01,.09,P.bone,0);
            for(let i=0;i<5;i++){
                b.box(d*(2.65+i*1.37),.02,2.34,.63,.03,.19,P.iron);
                b.box(d*(2.65+i*1.37),.042,2.34,.41,.018,.075,P.lamp);
            }
        }
        for(let i=0;i<3;i++)for(const d of [-1,1])b.at(d*.28,.016,2+i*.55,()=>b.box(0,0,0,.66,.01,.12,P.bone,0),-d*.56);
    });
    yield;
    b.mesh(look.surface,scene).name='architecture';
    yield;
    orbitSky(look,scene,'helix','market');
    const deck=new Build(13);
    deck.quad([-20,0,18],[20,0,18],[20,0,-16],[-20,0,-16],paint(0x303c4d,K.deck,.81,0,0,.72));
    const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower ? .32 : .48,wet:.81});
    const lights=[
        {p:[-7,6,-13],i:95,r:21,cool:1,soft:3},
        {p:[-5.8,2.48,-2.2],i:5,r:6,soft:.72},
        {p:[-5,4,1],i:13,r:8,soft:1.3},
        {p:[0,3,-4.1],i:6,r:6,soft:.82,cool:1},
        {p:[0,4,.2],i:12,r:8,soft:1.6},
        {p:[6.34,2.24,-2.36],i:7,r:7,soft:1,cool:1},
        {p:[6.5,6,-1.4],i:34,r:12,soft:1.5},
        {p:[0,7,5],i:21,r:12,soft:1.5,cool:1},
        ...[1,5,8].flatMap(x=>[2.95,6.2].map(y=>({p:[x,y,-10.9],i:6,r:8,soft:.8}))),
        ...[-6,0,4].map(z=>({p:[9.6,3.35,z],i:6,r:8,soft:.9}))
    ];
    yield* look.lightSteps({min:[-15,0,-17],max:[15,12,10],cell:look.lowPower ? .76 : .59},b.finishRoom(),lights,{bounce:.42,ambient:[.014,.042]});
    yield;
    const u=look.uniforms;
    u.uOpen.value=0;u.uHaze.value=.003;u.uFar.value=3.2;
    u.uFog.value.setRGB(.028,.066,.135);u.uGain.value=.68;
    look.accent(0,[0,2.23,-4.5],3,.02,.7,.54);
    look.accent(1,[6.34,2.11,-2.36],4,.08,.38,1);
    look.accent(2,[4,6.4,-9.6],5,.1,.35,.76);
    const glow=new Glows();
    glow.add(4,6.4,-9.55,5,0x296ad4,.36,0,.38).add(-6,2.76,-2.77,3,0xff9632,.33,0,.3);
    glow.add(0,2.23,-4.38,2.56,0x28ebd0,.27).add(6.34,2.11,-2.36,4,0x3f83ff,.37,A.pulse,.47);
    for(const x of [1.3,4.9,8.5])glow.add(x,3.49,-10.5,2,0xffa744,.36);
    glow.mesh(look,scene);
    const crane=hoist(scene,look),rotor=impeller(scene,look);
    yield;
    const figures=yield* staff(scene,look);
    mirror.hidden=figures.flatMap(f=>f.trifles);
    yield;
    const crowd=new Crowd(look,scene,marketPeople());
    const shadows=contacts(scene,[
        ...crowd.shades.map(()=>[0,0,0,.37,.37,.68]),
        ...figures.map(f=>[f.root.position.x,0,f.root.position.z,.44,.44,.78]),
        [-6.07,1.09,-2.14,.115,.14,.58,.46],[-6.19,1.09,-2.03,.235,.18,.64,.34],
        [-5.95,0,-1.6,3.8,1.45,.88,.46],[0,0,-5,3.4,1.72,.92],[6.34,0,-2.36,2.64,5.6,.89,-.93],
        [-4.9,0,3.8,1.8,1.4,.85,.46],[8.6,0,4.7,1.8,1.4,.85,-.4]
    ]);
    const key=new T.DirectionalLight(0xffdfb3,3.25),rim=new T.DirectionalLight(0x76adff,3);
    key.position.set(-5,9,7);rim.position.set(3,5,-8);
    scene.add(key,rim,new T.HemisphereLight(0xa6caff,0x483925,1.5));
    const display=new T.Object3D();
    const anchors={};
    for(const [id,x,y,z] of [['commodities',-5.93,3.54,-1.9],['equipment',0,4.49,-5],['shipyard',5.65,4.56,-1.47],['den',6.9,5.17,-10.65]]){
        const marker=new T.Object3D();
        marker.position.set(x,y,z);scene.add(marker);anchors[id]=marker;
    }
    return {anchors,mirror,display,
        resize(aspect){
            camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(.73/aspect)),30,62);
            camera.aspect=aspect;camera.updateProjectionMatrix();
        },
        update(t,hover,pan=0){
            u.uTime.value=t;
            camera.position.set(.56*pan+.11*sin(t*.17),3.84,12);
            camera.lookAt(0,2.43,-4);
            crane(t);
            rotor.rotation.z=-t*.73;
            display.position.set(6.34,2.36*liftHeight,-2.36);
            display.rotation.y=PI-.93;
            crowd.update(t);
            for(let i=0;i<crowd.shades.length;i++){
                const p=crowd.shades[i];
                shadows.at.setXYZ(i,p.x,p.y,p.z);
            }
            shadows.at.needsUpdate=true;
            figures.forEach((f,i)=>f.update(t,hover===(i===2?'shipyard':'commodities')));
        }
    };
}
