// Port construction details shared by the public gallery, dock and trading
// floor. All geometry is baked into the existing room mesh.
import {K,paint} from './opusHelixKit.js';
import {P} from './opusHelixProps.js';
import {bank,rail,engine,dial} from './stationRooms.js';

const {sin,cos,PI}=Math,both=[-1,1];
const leaf=[0x23584c,0x569136,0xadc347,0x437e52].map(c=>paint(c,K.cloth,.1));
const hot=paint(0xff5216,K.glow,.5,3.8);
const enamel=paint(0xd0dedc,K.metal,.37);
const navy=paint(0x142444,K.cloth,.13);

// Width and height are measured on the inside of the opening. The same
// construction profile carries through to the smaller observation windows.
export function portal(b,s,x,z,w,h,depth){
    const {family,trim,lamp,hull,plate,rib,variant}=s;
    b.at(x,0,z,()=>{
        function path(points,r,p,offset=0){
            b.tube(points.map(([u,v])=>[u*w,v*h,offset*depth]),r*depth,7,p);
        }
        const arch=(spring,rise)=>Array.from({length:25},(_,i)=>[-cos(i*PI/24),spring+rise*sin(i*PI/24)]);
        const hoop=(spring,rise,size,metal)=>{
            const curve=[[-1,0],...arch(spring,rise),[1,0]];
            path(curve,size,metal);
            path(curve,size*.19,lamp,size);
        };
        switch(family){
        case 'biosphere':
            for(let j=0;j<3;j++)b.at(0,0,-1.47*j*depth,()=>{
                hoop(.42,.55,.24,enamel);
                for(const k of both)path([[k,.24],[k*.98,.48],[k*.87,.68],[k*.48,.897]],.094,trim,.23);
            });
            break;
        case 'resort':
            // Curved fascia with recessed gold and opal strips.
            for(let i=0;i<3;i++)b.at(0,0,-i*.63*depth,()=>hoop(.53+i*.06,.38,.32,i===1?P.brass:trim));
            break;
        case 'observatory':
            for(let j=0;j<2;j++)b.at(0,0,-1.8*depth*j,()=>{
                hoop(.29,.69,.32,rib);
                for(let i=0;i<=24;i++){
                    const a=PI*i/24;
                    path([[cos(a),.29+.69*sin(a)],[1.07*cos(a),.29+.74*sin(a)]],i%4?.031:.076,i%4?trim:lamp,.36);
                }
            });
            break;
        case 'fortress':
        case 'quarantine':
        case 'garrison': {
            const clean=family==='quarantine',military=family==='fortress';
            const p=clean?enamel:military?hull:trim;
            for(let j=0;j<(clean?3:2);j++)b.at(0,0,-j*1.52*depth,()=>{
                const edge=clean?.68:military?.49:.84;
                const shape=[[-1,0],[-1,.68],[-edge,.934],[edge,.934],[1,.68],[1,0]];
                path(shape,.52,p);
                path(shape,.163,clean?lamp:rib,.48);
                for(const k of both){
                    path([[k,.68],[k*edge,.934]],.078,lamp,.635);
                    path([[k,.04],[k,.57]],.091,clean?P.ice:trim,.628);
                }
            });
            break;
        }
        case 'shipyard':
            for(let j=0;j<3;j++)b.at(0,0,-j*2.9*depth,()=>{
                const shape=[[-1,0],[-1,.81],[-.68,.97],[.68,.97],[1,.81],[1,0]];
                path(shape,.29,P.amberPaint);
                path(shape,.097,rib,.29);
                for(const k of both)for(let i=1;i<5;i++)
                    path([[k,.154*i],[k,.154*i+.076]],.087,lamp,.365);
            });
            break;
        case 'stockade':
            for(const k of both)for(let i=0;i<3;i++)path([[k,0],[k,.96],[0,.96]],.151,i===1?lamp:rib,-i*.33);
            for(let j=-9;j<=9;j++)path([[j*.11,.96],[j*.11,.84]],.078,plate);
            path([[-1,.84],[1,.84]],.19,rib);
            break;
        case 'data-relay':
            for(const k of both)for(let j=0;j<5;j++){
                const v=.76+j*.052;
                path([[k,0],[k,v-.19],[k*.78,v],[k*(.35+.12*(j%3)),v]],.087,j%2?P.copper:lamp,j*.145);
            }
            break;
        case 'gasworks':
        case 'refinery':
            for(const k of both)for(let j=0;j<3;j++){
                const outline=[[k,0],[k,.58+j*.09],[k*.8,.79+j*.09],[0,.79+j*.09]];
                path(outline,.29,j===1?P.copper:hull,-j*.67);
                path(outline,.054,family==='refinery'?hot:lamp,.3-j*.67);
            }
            break;
        default:
            path([[-1,0],[-1,.93],[1,.93],[1,0]],.38,trim);
            for(let i=-6;i<=6;i++)path([[i*.145,.905],[i*.145+.047,.967]],.133,(i+variant)%2?rib:lamp,.36);
        }
    });
}

// One hydroponic gutter, including the underside of the grow light.
export function plants(b,x,y,z,width,s){
    b.box(x,y,z,width,.29,.86,s.hull,.04);
    b.box(x,y-.15,z+.39,width,.05,.04,s.lamp);
    for(let i=0;i<width*4;i++){
        const a=i*2.4+s.variant;
        const u=x-width*.5+.15+i*.244;
        // A folded blade with a ridge down the middle catches the grow light.
        // Build both faces explicitly so the backs stay visible on the curve.
        for(const k of both)b.at(u,y+.11,z+.18*k,()=>{
            const p=leaf[(i+(k>0?1:0))%4],h=.63+.19*cos(i*4);
            for(const side of both)for(const face of both){
                const v=(x,y,z)=>b.v(x,y,z,side*.44*face,.12,.89*face,x,y,p);
                b.face(v(0,0,0),v(.156*side,h*.52,-.088),v(0,h,-.086),v(0,h*.53,.012));
            }
        },a,.54*k);
        if(i%3===0){
            const len=.38+.21*sin(a);
            b.rod([u,y+.18,z+.46],[u+.11,y-len,z+.51],.022,leaf[1],4);
            for(let j=0;j<4;j++)b.at(u+.04*j,y-len*j/3,z+.52,()=>b.box(0,0,0,.14,.19,.058,leaf[(i+j)%4]),a*.3,0,j%2?.61:-.61);
        }
    }
}

function cargo(b,s,row){
    // The local freight mix determines which handling rack is installed.
    for(let i=0;i<3;i++){
        const x=(i-1)*1.59,c=[s.trim,s.hull,P.rust,P.hullLight,P.amberPaint][(i+row+s.seed)%5];
        if(s.cargo==='water'||s.cargo==='medicine'||s.cargo==='food'){
            b.box(x,.65,0,1.51,1.26,1.47,enamel,.09);
            b.box(x,.63,.77,1.32,.94,.13,s.hull);
            if(s.cargo==='medicine'){
                for(const w of [.17,.69])b.box(x,.63,.862,w,.86-w,.04,P.teal);
            }else{
                for(let j=0;j<4;j++)b.box(x,.37+j*.17,.86,.92,.07,.07,j?P.steel:P.ice);
            }
            continue;
        }
        if(s.cargo==='ore'||s.cargo==='scrap'){
            b.box(x,.42,0,1.52,.83,1.51,c,.08);
            for(let j=0;j<7;j++)b.at(x+.42*sin(j*2.4),.84,.45*cos(j*2.4),()=>{
                b.box(0,0,0,.54,.42,.49,j%3?P.iron:P.copper,.06);
            },j,.42,j*.37);
            for(const k of both)b.box(x+k*.61,.42,.78,.093,.82,.055,P.amberPaint);
            continue;
        }
        b.box(x,.65,0,1.51,1.26,1.74,c,.05);
        for(let j=-3;j<=3;j++)b.box(x+j*.18,.65,.878,.068,1.11,.042,c);
        for(const k of both)b.box(x+k*.52,.65,.923,.052,1.19,.047,P.steel);
        b.box(x+.26,.91,.952,.29,.15,.035,P.bone);
        b.box(x-.28,.24,.944,.35,.068,.025,s.lamp);
    }
    b.box(0,-.08,0,5,.16,2.1,s.rib);
}

function banner(b,s,x,y,z,w,h){
    b.box(x,y,z,w,h,.14,navy);
    for(const k of both){
        b.box(x+k*w*.44,y,z+.08,w*.048,h,.03,s.trim);
        for(let i=0;i<3;i++)b.at(x+k*w*(.105+i*.104),y+.08*h+.08*i*w,z+.1,()=>{
            b.box(0,0,0,w*.081,w*(.69-i*.14),.052,i===0?s.lamp:s.trim);
        },0,0,-k*.32);
        for(let j=0;j<2;j++)b.at(x+k*w*.16,y-h*.28+j*w*.16,z+.109,()=>b.box(0,0,0,w*.392,w*.07,.04,s.trim),0,0,k*.58);
    }
    b.box(x,y+h/2,z,w+.22,.15,.39,P.steel);
}

function vessel(b,s,x,y,z,r){
    b.ball(x,y,z,r,r,r,s.plate,14);
    for(const dy of [-.56,0,.56]){
        const v=Math.sqrt(1-dy*dy)*r;
        b.cyl(x,y+r*dy-.071,z,v+.043,.142,dy?s.rib:s.lamp,22);
    }
    for(const k of both)b.rod([x+k*r*.72,0,z],[x+k*r*.62,y-.63*r,z],.137,s.rib,7);
    b.cyl(x,y+r-.06,z,r*.26,.37,s.trim,12);
}

// Five-metre-wide work bays sit outside the pedestrian routes. The open
// sides of a market look into the same plant as the arrivals gallery.
export function workBay(b,s,high){
    const {family,rib,hull,trim,plate,lamp,variant}=s;
    const h=high?10:6.7;
    switch(family){
    case 'trade-port':
        for(let i=0;i<(high?6:4);i++)b.at(0,.27+1.53*i,0,()=>cargo(b,s,i));
        for(const k of both)b.box(k*2.54,h*.5,0,.16,h,2.42,trim);
        break;
    case 'gasworks':
        vessel(b,s,0,2.54,0,2.24);
        if(high)vessel(b,s,0,7.56,0,2.24);
        for(const k of both){
            b.cyl(k*2.18,0,.93,.24,h,P.copper);
            for(let j=1;j<h;j+=1.3)b.cyl(k*2.18,j,.93,.29,.11,rib);
        }
        break;
    case 'refinery':
        // Shielded smelting column with refractory ribs, hot seams and flue.
        b.lathe(0,0,0,[[2,0],[2,.75],[1.35,1.14],[1.93,2.09],[1.93,h*.67],[1.14,h*.78],[1.14,h]],16,rib);
        for(let j=0;j<6;j++)b.cyl(0,2.14+j*(h*.62-2)/6,0,1.951,.21,j%2?hot:P.flame,16);
        for(let i=0;i<12;i++)b.at(0,0,0,()=>b.box(0,h*.4,1.93,.44,h*.51,.32,plate),i*PI/6);
        for(const y of [1.01,h*.66]){
            b.cyl(0,y,0,2.24,.27,P.copper,18);
            b.cyl(0,y+.28,0,2.06,.092,hot,18);
        }
        for(const k of both)b.rod([k*2.13,h,0],[k*1.39,h*.68,0],.34,hull,10);
        break;
    case 'biosphere':
        for(let i=0;i<(high?7:5);i++)plants(b,0,.41+i*1.33,.68,4.55,s);
        for(const k of both)b.box(k*2.36,h*.5,.41,.19,h,.71,enamel);
        break;
    case 'resort':
        for(let i=0;i<(high?3:2);i++){
            const y=2.61+i*3.13;
            b.cyl(0,y,0,2.34,.34,trim,24);
            b.cyl(0,y-.06,0,2.25,.072,lamp,24);
            for(let j=-6;j<=6;j++){
                const a=j*.224;
                b.box(2.22*sin(a),y+.84,2.22*cos(a),.054,1.01,.058,P.brass);
            }
            b.cyl(0,y+1.32,0,2.24,.068,P.brass,24);
        }
        b.cyl(0,0,0,.92,h,hull,18);
        for(let i=0;i<10;i++)b.at(0,0,0,()=>b.box(0,h/2,.921,.079,h,.072,lamp),i*PI/5);
        break;
    case 'data-relay':
        for(let j=-2;j<=2;j++){
            const x=j*1.01,y=h-(2-Math.abs(j))*.76;
            b.box(x,y/2,0,.91,y,1.67,rib,.086);
            for(let i=0;i<y-.74;i++){
                b.box(x,.52+i,.86,.81,.84,.14,P.black);
                for(let m=0;m<4;m++)b.box(x,.27+i+m*.16,.94,.61,.043,.06,(i+j+m)%3?trim:lamp);
            }
            b.tube([[x,y-.1,0],[x,y+.37,0],[x*.45,h+.37,0],[0,h+1,-2]],.087,6,j%2?lamp:P.copper);
        }
        break;
    case 'observatory':
        for(const k of both)b.rod([k*1.9,0,0],[k*1.11,3.6,0],.36,plate,8);
        b.at(0,3.62,0,()=>{
            b.cyl(0,-3,0,1.31,5.18,plate,20);
            for(const y of [-2.84,-1,.87,2.18])b.cyl(0,y,0,1.43,.2,trim,20);
            b.cyl(0,2.39,0,1.31,.1,P.black,24);
            b.cyl(0,2.5,0,.98,.08,lamp,24);
            for(let i=0;i<8;i++)b.at(0,0,0,()=>b.box(0,0,1.35,.1,5.37,.11,rib),i*PI/4);
        },-.34-.13*variant,.84);
        break;
    case 'shipyard':
        for(const k of both)b.box(k*2.21,h/2,0,.44,h,1.19,P.amberPaint);
        for(let j=0;j<(high?3:2);j++){
            const y=.32+3.16*j;
            b.box(0,y,0,4.42,.26,3.06,plate);
            // The engine is horizontal, supported beneath each collar.
            for(const z of [-1.12,1.08])b.box(0,y+.34,z,1.73,.46,.39,rib,.08);
            engine(b,0,y+1.52,0,1.21,.17);
            b.box(0,y-.133,1.42,4.07,.08,.08,lamp);
        }
        break;
    case 'quarantine':
        for(const k of both){
            b.box(k*1.16,h*.5,0,2.21,h,2.28,enamel,.27);
            for(let i=0;i<(high?3:2);i++){
                const y=1.55+i*3.09;
                b.box(k*1.16,y,1.08,1.74,2.74,.35,hull,.16);
                b.box(k*1.16,y,1.26,1.53,2.53,.1,trim,.05);
                b.box(k*1.16,y+.14,1.32,1.32,1.29,.075,P.black);
                for(const w of [.21,.92])b.box(k*1.16,y+.14,1.38,w,1.13-w,.047,lamp);
                b.box(k*1.16,y-.87,1.32,1.44,.083,.05,lamp);
            }
        }
        break;
    case 'fortress':
        for(let i=0;i<4;i++){
            const y=1.12+i*2.52;
            b.box(0,y,0,4.8,2.52,2,hull,.15);
            bank(b,0,y,1,4.38,9,lamp);
        }
        banner(b,s,0,h*.56,1.4,2.58,h*.8);
        break;
    case 'garrison':
        for(let j=0;j<3;j++){
            const y=1.62+3.25*j;
            b.box(0,y,0,5,3.25,2,hull);
            for(let i=-2;i<=2;i++){
                b.box(i*.94,y,1,.83,2.78,.41,plate,.09);
                b.box(i*.94,y+.42,1.21,.71,1.62,.08,rib);
                b.ball(i*.94,y+.71,1.31,.31,.36,.33,trim,8);
                b.box(i*.94,y+.72,1.59,.48,.18,.12,P.black,.043);
                b.box(i*.94,y-.52,1.29,.67,.062,.1,lamp);
            }
        }
        break;
    case 'stockade':
        for(let i=0;i<(high?3:2);i++){
            const y=i*3.21;
            b.box(0,y+1.6,-.87,5,3.22,.42,rib);
            for(let j=-8;j<=8;j++)b.box(.29*j,y+1.54,.66,.077,3.1,.12,P.steel);
            b.box(0,y+.16,0,5,.32,2.3,hull);
            b.box(0,y+2.9,.86,4.92,.1,.07,lamp);
            rail(b,0,y+.3,1.09,4.88,trim);
        }
        break;
    }
}

// Human-scale fittings beside a staffed desk. Keep the centre clear for
// the station name, the clerk and the flight board next to the window.
export function alcove(b,s,k){
    const {family,trim,lamp,rib,plate,hull}=s;
    switch(family){
    case 'resort':
        b.cyl(0,0,0,.24,4.23,P.brass,16);
        for(let j=0;j<10;j++)b.at(0,0,0,()=>b.box(.245,2,0,.048,4,.038,lamp),PI*j/5);
        for(let j=0;j<4;j++)b.cyl(0,2.25+j*.21,0,.36+j*.09,.11,trim,18);
        break;
    case 'biosphere':
        for(const k of both)b.box(k*.53,1.43,0,.1,2.88,.41,rib);
        for(let j=0;j<4;j++)plants(b,0,.41+j*.76,0,1.14,s);
        break;
    case 'garrison':
    case 'fortress':
        for(const a of both)b.rod([a*.53,3.32,.15],[a*.53,4.43,.15],.027,P.steel,5);
        banner(b,s,0,1.83,.15,1.02,2.95);
        break;
    case 'shipyard':
    case 'refinery':
    case 'gasworks':
        for(let j=0;j<3;j++){
            const x=(j-1)*.34;
            b.cyl(x,0,0,.136,4.14,j===1?P.copper:plate);
            for(const y of [.4,2.93,3.54])b.cyl(x,y,0,.165,.11,rib);
        }
        for(let j=0;j<2;j++){
            const y=1.15+j*.91;
            b.at(0,y,0,()=>{
                b.cyl(0,0,0,.427,.25,rib,16);
                b.cyl(0,.25,0,.369,.052,P.black,16);
                b.cyl(0,.303,0,.065,.09,P.brass,12);
            },0,PI/2);
            dial(b,0,y,.31,.327,lamp,4.3,-2.15);
            b.at(0,y,.367,()=>b.box(0,.127,0,.04,.32,.053,trim),0,0,k*(.36+j));
        }
        break;
    case 'observatory':
        b.box(0,1.75,0,1.11,3.5,.16,navy);
        for(let j=0;j<3;j++)b.at(0,.73+j*.96,.17,()=>{
            dial(b,0,0,0,.458,trim);
            dial(b,0,0,.05,.334,lamp,4.25);
            b.ball(.26,.18,.1,.07,.07,.07,lamp,6);
        },0,0,j*2.7);
        break;
    case 'stockade':
        for(let j=-2;j<=2;j++)b.box(.22*j,2,0,.065,4,.12,P.steel);
        for(let j=0;j<3;j++)b.box(0,1.54*j+.36,0,1.14,.11,.14,hull);
        break;
    default:{
        const medical=family==='quarantine',signal=family==='data-relay';
        b.box(0,1.7,-.26,1.15,3.4,.74,medical?enamel:rib,.077);
        const n=signal?14:5;
        for(let j=0;j<n;j++){
            const y=(j+.5)*3.11/n+.13;
            b.box(0,y,.15,.98,2.91/n,.14,medical?trim:signal?P.black:plate);
            b.box(-.11,y,.23,.55,.045,.02,j%4?lamp:trim);
            b.box(.332,y,.23,.074,.075,.02,j%3?P.lamp:lamp);
        }
        if(medical){
            b.box(0,2.31,.27,1,1,.12,hull);
            for(const a of [.18,.73])b.box(0,2.31,.35,a,.91-a,.074,lamp);
        }
    }}
}
