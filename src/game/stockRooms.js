// The interchangeable orbital bases use the same hull, bay and finish
// identifiers as the flight renderer. All fittings are built once on arrival.
import {LOCATIONS} from './data.js';
import {STATION_TEMPLATES} from './stationTemplates.js';
import {stationFinish,stationFinishIndex} from './stationDressing.js';
import {systemStarProfile} from './spaceLighting.js';
import {portWorld} from './portWorld.js';
import {hashString} from './random.js';
import {K,paint,tint,Build} from './opusHelixKit.js';
import {P,span,crate,pipe,gauge,filterBank,pendant} from './opusHelixProps.js';
import {portal,plants,workBay,alcove} from './stockArchitecture.js';
import {flyAlong} from './dockHulls.js';
import {localExchange,buildLocalExchange,shipSales} from './stockMarkets.js';
import {berthPlan} from './stockBerths.js';
import {commonPlan} from './stockCommons.js';
import {buildSetSteps as station,sign,bank,board,rail,dial,truss,engine,entrance,anchor,person,bench,rack} from './stationRooms.js';

// Camera height, lateral offset and architectural light for each work floor.
const galleryView={
    'trade-port':[4.9,4.2,0xffbb60],resort:[3.8,-3.1,0xffb891],
    'data-relay':[6.3,4.2,0x24ecd6],fortress:[3.1,-3.5,0x6593ff],
    garrison:[6.7,2.4,0x8bc4ff],refinery:[3.8,4,0xff440c],
    shipyard:[7.6,-2.5,0xffa636],quarantine:[4.1,.2,0x91fbed],
    biosphere:[4.1,3.8,0x94ed64],observatory:[3.4,-3.3,0xa18cff],
    gasworks:[6.8,4,0x59d5ff],stockade:[5.6,-2.7,0xff391e]
};
// Polished guest floors, medical enamel and worn grating take different
// amounts of the existing floor reflection. No separate material pass.
const decks={
    'trade-port':[0x504b43,.59],resort:[0x372d38,.96],
    'data-relay':[0x21393d,.62],fortress:[0x293853,.69],
    garrison:[0x3c4656,.57],refinery:[0x4d352b,.43],shipyard:[0x504536,.54],
    quarantine:[0x657675,.84],biosphere:[0x44503c,.76],observatory:[0x322d44,.78],
    gasworks:[0x334247,.59],stockade:[0x352a2d,.49]
};
const {PI,cos,sin}=Math,tau=PI*2,both=[-1,1];
const metal=hex=>paint(hex,K.metal,.44,0,0,.72);
const hex=s=>parseInt(s.slice(1),16);
const rgb=(n,s=1)=>[n>>16,(n>>8)&255,n&255].map(v=>v*s/255);
const black=paint(0x101725,K.cloth,.02);
const amber=paint(0xff9140,K.glow,.5,2.4),frost=paint(0x84ebff,K.glow,.6,1.9);
const families={
    'trade-port':['FREIGHT',0xffbf55],
    resort:['PROMENADE',0xff9a73],
    'data-relay':['SIGNALS',0x69f7ec],
    fortress:['COMMAND',0x97afff],
    garrison:['PATROL',0x9bd5ff],
    refinery:['SMELTER',0xff7843],
    shipyard:['DRYDOCK',0xffb33e],
    quarantine:['MEDICAL',0x64ffe1],
    biosphere:['GROWERS',0xb7ec71],
    observatory:['SURVEY',0xb996ff],
    gasworks:['FUEL',0x76daff],
    stockade:['CONTROL',0xff4930]
};

function windowView(location,room,seed,enclosed){
    const star=systemStarProfile(location.systemId);
    const right=room==='bar'?(enclosed?-25:19):room==='market'?0:7;
    const clouds=[[right-6,5,21,9,(seed%88)-44,rgb(star.key[0],.21),.84],
        [right+9,8,13,6,-21,rgb(star.fill[0],.29),.72]];
    const sky={clouds};
    // Face the orbital host where there is one. Belt and transfer hubs
    // instead frame the largest body in their local sky.
    const host=LOCATIONS[location.placement?.anchorId];
    let radius=0;
    for(const p of Object.values(LOCATIONS)){
        if(p.systemId!==location.systemId||p.kind!=='planet')continue;
        if(host?.kind==='planet'&&p!==host)continue;
        const distance=Math.hypot(...p.position.map((x,i)=>x-location.position[i]));
        const world=portWorld(location,p,distance),size=world.size;
        if(size<=radius)continue;
        radius=size;
        const colour=hex(p.accent||'#7398c1');
        sky.planet={...world,at:[right+(seed%13)-6,3+seed%6-size*(world.bands?.25:.41)],
            lit:rgb(hex(p.secondary||p.accent),.13),land:rgb(colour,.35),haze:rgb(colour,.56),
            light:[seed&4?-.83:.83,.34,-.26],cloud:['ocean','temperate'].includes(p.bodyKind)?.85:
                p.bodyKind?.endsWith('giant')?.48:0};
    }
    return sky;
}

export function stockProfile(location,room,worldSeed){
    const {stationLayout:layout,stationTemplate:template,systemId,id}=location;
    const family=template.slice(8),[label,colour]=families[family];
    const variant=layout.endsWith('-alt')?1:layout.endsWith('-gamma')?2:0;
    const view=galleryView[family],[deckColour,wet]=decks[family];
    const seed=hashString(id),bays=STATION_TEMPLATES[layout].bays;
    const finish=stationFinish(location.faction,stationFinishIndex(id,worldSeed),layout);
    const dealer=!!location.services.shipyard;
    const cargo=Object.entries(location.economy).sort((a,b)=>a[1]-b[1])[0]?.[0];
    const belt=['asteroid','asteroid-group','debris-arc'].includes(LOCATIONS[location.placement?.anchorId]?.bodyKind);
    const enclosed=room==='market'?dealer:room==='bar'?!!(seed&1):
        ['garrison','fortress','quarantine','stockade','data-relay'].includes(family);
    const plate=tint(metal(finish.plate),finish.value),rib=metal(finish.rib??finish.belt);
    const trim=metal(hex(location.accent)),hull=metal(hex(location.secondary));
    const lamp=paint(colour,K.glow,.45,2.2);
    return {location,seed,name:location.shortName,family,label,colour,variant,bays,cargo,belt,
        plate,trim,hull,lamp,rib,black,view,dealer,enclosed,sky:windowView(location,room,seed,enclosed),
        deck:paint(deckColour,K.deck,.69,0,0,.8),wet,
        shell:hull,edge:plate,roundPad:['resort','biosphere','observatory'].includes(family),
        berthPlan:berthPlan(family,variant),hangar,market,outlook,table,ceiling,dispatchWall,common:commonPlan(family,variant),
        light(u){
            const star=systemStarProfile(systemId);
            u.uCool.value.setRGB(...rgb(star.fill[0]).map((v,i)=>.54*v+.46*rgb(colour)[i]));
            const wash=rgb(view[2]),industrial=family==='refinery'||family==='stockade';
            u.uFog.value.setRGB(...wash.map(v=>.014+v*.083));
            u.uWarm.value.setRGB(...rgb(star.key[0]).map((v,i)=>.39*v+.61*wash[i]));
            u.uGain.value=family==='quarantine'?.78:industrial?.51:.63;
        }};
}
export function* buildSetSteps(params){
    const stock=stockProfile(LOCATIONS[params.port],params.room,params.worldSeed);
    return yield* station({...params,stock});
}

function nameplate(b,s,x,y,z,width,height){
    const h=Math.min(height*.57,width*.86/span(s.name,1));
    b.box(x,y,z,width,height,.27,s.rib,.055);
    b.box(x,y,z+.14,width-.15,height-.14,.063,black);
    sign(b,s.name,x,y-h/2,z+.19,h,s.lamp);
    for(const k of both)b.box(x+k*(width*.5-.19),y,z+.19,.072,height*.66,.04,s.trim);
}

// Work-floor stock, about two metres wide before fitting it to a stand.
function moduleAt(b,s,x,y,z,scale,yaw=0){
    const {family,plate,rib,hull,lamp,trim,variant}=s;
    b.at(x,y,z,()=>{
        b.cyl(0,0,0,.85,.08,P.iron,16);
        b.cyl(0,.08,0,.78,.045,lamp,16);
        switch(family){
        case 'trade-port':
            for(let i=0;i<3;i++)for(const k of both){
                b.at(k*.435,.13+i*.43,0,()=>crate(b,.85,.41,1.02,[hull,trim,rib][(i+(k>0?1:0)+variant)%3],P.steel));
                b.box(k*.78,.87,.59,.075,1.53,.1,plate);
            }
            truss(b,0,1.76,0,2,.22,trim);
            break;
        case 'biosphere':
            for(let i=0;i<3;i++){
                const y=.18+.49*i;
                b.cyl(0,y,0,.74,.1,plate,20);
                b.cyl(0,y-.04,0,.68,.04,lamp,20);
                for(let j=0;j<13;j++){
                    const a=j*2.4,r=.28+.035*(j%10);
                    b.at(sin(a)*r,y+.12,cos(a)*r,()=>b.ball(0,0,0,.096,.24,.065,metal([0x61a366,0xacc949,0x286d56][j%3]),7),a,.67);
                }
            }
            for(const k of both)b.rod([k*.71,.11,0],[k*.71,1.74,0],.046,P.steel,7);
            b.cyl(0,1.72,0,.77,.081,hull,20);b.cyl(0,1.69,0,.69,.03,lamp,20);
            break;
        case 'gasworks':
        case 'quarantine': {
            const clinic=family==='quarantine';
            for(const k of clinic?[0]:[-1,0,1]){
                const x=k*.6,r=clinic?.52:.26;
                b.lathe(x,.13,0,[[0,0],[r,.12],[r,1.38],[r*.67,1.53],[.08,1.56],[0,1.56]],20,clinic?P.bone:k?trim:hull);
                for(const y of [.35,1.34])b.cyl(x,y,0,r+.04,.09,rib,18);
                b.box(x,.875,r,r*.75,.81,.053,P.black,.02);
                b.box(x,.875,r+.03,r*.44,.65,.02,lamp);
                if(!clinic)pipe(b,[[x,1.69,0],[x,1.82,0],[x,1.82,-.36],[x,.12,-.36]],.052,P.copper);
            }
            if(clinic){
                for(const k of both)b.box(k*.64,.91,0,.12,1.68,.64,plate);
                b.box(0,1.93,0,1.38,.54,.24,hull);
                for(const w of [.105,.39])b.box(0,1.93,.14,w,.495-w,.04,lamp);
            }
            break;
        }
        case 'observatory':
        case 'data-relay': {
            const telescope=family==='observatory';
            for(const k of both)b.rod([k*.65,.12,0],[k*.33,1.07,0],.083,trim,8);
            b.at(0,1.12,0,()=>{
                if(telescope){
                    b.lathe(0,-.78,0,[[0,0],[.35,0],[.42,.3],[.42,1.51],[.38,1.53],[.36,1.39],[0,1.39]],24,plate);
                    for(const y of [-.47,.34,.69])b.cyl(0,y,0,.443,.07,rib,24);
                    b.cyl(0,.622,0,.34,.017,lamp,22);
                    b.rod([0,-.4,.51],[0,.51,.51],.09,trim,8);
                }else{
                    b.lathe(0,0,0,[[0,0],[.48,.08],[.91,.37],[.91,.42],[.46,.14],[0,.07]],32,plate);
                    b.cyl(0,.08,0,.046,.64,rib);b.cyl(0,.69,0,.08,.13,lamp);
                    for(let i=0;i<4;i++)b.at(0,0,0,()=>b.rod([.9,.4,0],[0,.73,0],.015,P.iron,5),i*PI/2);
                }
            },.49,1.05);break;
        }
        case 'resort':
            b.cyl(0,.12,0,.13,.86,P.brass);
            for(let i=0;i<4;i++){
                b.at(0,.96,0,()=>dial(b,0,0,0,.83-i*.12,i%2?P.brass:lamp),i*.54,.15*i);
            }
            b.ball(0,.96,0,.26,.26,.26,lamp,14);
            break;
        case 'refinery':
            b.lathe(0,.12,0,[[0,0],[.41,.03],[.72,.44],[.72,1.19],[.48,1.57],[0,1.57]],16,hull);
            for(const y of [.58,.89,1.21])b.cyl(0,y,0,.734,.083,amber,16);
            for(let i=0;i<8;i++)b.at(0,0,0,()=>b.box(.75,.92,0,.13,1.17,.23,rib),i*PI/4);
            b.cyl(0,1.68,0,.34,.33,P.iron);break;
        case 'shipyard':
            engine(b,0,1.02,0,.67,.23);
            for(const k of both)b.box(k*.58,.56,0,.18,1.07,1.17,trim);
            break;
        case 'garrison':
        case 'fortress': {
            const heavy=family==='fortress';
            b.cyl(0,.14,0,.64,.41,rib,14,.52);
            b.box(0,.84,0,1.3,.77,.9,plate,.12);
            for(const k of both){
                const x=k*.39;
                b.box(x,1.16,0,.49,.5,1.03,hull,.08);
                if(heavy){
                    b.rod([x,1.21,.38],[x,1.56,1.13],.116,P.iron,10);
                    b.rod([x,1.54,1.08],[x,1.6,1.21],.13,trim,10);
                }else for(let i=-1;i<=1;i++)b.box(x,1.16+i*.106,.53,.355,.043,.05,lamp);
            }
            b.box(0,1.47,-.15,.42,.18,.46,trim);
            b.box(0,1.48,.093,.34,.073,.026,lamp);
            break;
        }
        case 'stockade':
            b.cyl(0,.2,0,.58,1.42,hull,10);
            for(let i=0;i<12;i++)b.at(0,0,0,()=>b.box(.68,.92,0,.08,1.61,.08,P.steel),i*tau/12);
            for(const y of [.21,.48,1.45,1.7])b.cyl(0,y,0,.74,.08,y===1.45?lamp:rib,12);
            board(b,0,.93,.72,.44,.41,amber,3);
        }
    },yaw,0,0,scale);
}

// Continue the outer bay's portal and return gantries inside the pressure line.
// Port-side returns are clear of the launch path. Different structures
// carry the load above the double doors in each kind of installation.
function gallery(b,s,top){
    const {family,trim,rib,plate,hull,lamp}=s;
    if(family==='biosphere'){
        for(const k of both)b.box(-9.12+k*4.99,top-1.79,-3.75,.17,2.16,.41,plate);
        for(let i=0;i<2;i++)plants(b,-9.12,top-1.42-i*1.19,-3.48,10.33,s);
        for(let j=0;j<3;j++){
            const z=-3.3+j*1.65;
            const hoop=Array.from({length:21},(_,i)=>[-9.26+6.46*cos(PI*i/20),top-1.08+3.46*sin(PI*i/20),z]);
            b.tube(hoop,.18,7,trim);
            b.tube(hoop.map(([x,y,z])=>[x,y-.16,z]),.048,5,lamp);
        }
    }else if(family==='resort'){
        // A stepped promenade wraps around the arrival lifts.
        for(let j=0;j<3;j++){
            const y=top-1.32-j*.57;
            b.at(-9.45,y-.27,-4.62,()=>{
                b.cyl(0,0,0,5.67,.43,j===1?P.brass:trim,32);
                b.cyl(0,-.074,0,5.59,.08,lamp,32);
            },0,0,0,[1,1,.59-.07*j]);
        }
        for(const k of both)for(let j=0;j<3;j++)b.cyl(-9.45+k*(4.88+.34*j),0,-3.68,.17,12,j===1?lamp:P.brass);
    }else if(family==='quarantine'){
        b.box(-9.2,5.48,-4.28,11,1.44,2,P.bone,.14);
        for(const k of both){
            b.box(-9.2+k*3.1,5.48,-3.25,4,.176,.16,lamp);
            b.box(-9.2,5.48,-3.19,k===1?.37:1.17,k===1?1.17:.37,.21,lamp);
        }
    }else if(family==='trade-port'){
        // A travelling freight bridge runs above customs.
        for(const k of both)b.box(-9.2+k*5.1,6.26,-3.34,.23,2.75,1.36,plate);
        truss(b,-9.2,5.98,-2.77,11.86,1.41,trim);
        for(let i=0;i<4;i++){
            const x=-13.21+2.68*i;
            b.at(x,4.59,-3.94,()=>crate(b,2.48,1.71,1.68,[hull,trim,P.rust,plate][(i+s.variant)%4],rib));
            b.box(x,4.5,-3.49,2.66,.16,2,lamp);
        }
    }else if(family==='data-relay'){
        for(let j=0;j<29;j++){
            const x=-14.3+j*.36,h=.41+1.53*(.5+.5*sin(j*.92+s.variant)*cos(j*.39));
            b.box(x,5.62,-3.74,.31,2.2,.53,rib);
            b.box(x,4.59+h*.5,-3.44,.14,h,.1,j%5?lamp:P.ice);
        }
    }else if(family==='observatory'){
        for(let j=-1;j<=1;j++){
            const x=-9.2+j*3.49;
            b.at(x,5.74,-3.72,()=>{
                b.cyl(0,0,0,1.28,.19,rib,24);
                b.cyl(0,.19,0,1.12,.09,P.black,24);
                b.cyl(0,.29,0,.76,.045,plate,24);
            },0,PI/2);
            dial(b,x,5.74,-3.37,1.05,lamp);
            dial(b,x,5.74,-3.36,.63,trim);
        }
    }else if(['garrison','fortress','stockade'].includes(family)){
        for(const x of [-14.14,-3.99]){
            b.box(x,5.4,-3.14,1.54,10.8,1.35,rib,.18);
            for(let j=0;j<6;j++){
                b.box(x,1.01+1.79*j,-2.39,1.38,1.66,.35,plate,.09);
                b.box(x,1.08+1.79*j,-2.19,.52,.91,.086,hull);
                b.box(x,1.32+1.79*j,-2.14,.42,.12,.05,lamp);
            }
        }
    }else if(['gasworks','refinery','shipyard'].includes(family)){
        for(let i=0;i<4;i++){
            const x=-15.24+i*.79;
            pipe(b,[[x,0,-2.34],[x,top+1.82-i*.58,-2.34],[-12.6,top+1.82-i*.58,-2.34],
                [-11,top+2.49,-2.34],[-11,14,-2.34]],.29,i%2?P.copper:plate);
            for(const y of [2,3,4.7,6])b.cyl(x,y,-2.34,.37,.18,rib);
        }
        b.box(-7.47,5.67,-5.04,6.48,.5,.5,rib);
        for(let i=0;i<3;i++)filterBank(b,-9.6+i*2.13,5.67,-4.73,2,4,trim,lamp);
    }else{
        // Stacked operations booths, with sloping blast glass and sun shades.
        for(let i=0;i<3;i++){
            const x=-12.55+i*3.35;
            b.at(x,5.71,-4.28,()=>{
                b.box(0,0,0,3.27,1.46,1.88,rib,.071);
                bank(b,0,.09,.96,2.97,4,i===1?lamp:P.ice);
                b.box(0,.86,.54,3.31,.2,1.87,trim);
            },0,-.17);
        }
    }
}

function hangar(set){
    const {b,stock:s,glow,lights,rook}=set;
    const {variant,rib,hull,plate,lamp,trim,bays}=s;
    const x=rook?4:3.72,z=rook?-7.9:-16,w=rook?6.38:8,h=rook?22:12;
    const depth=Math.min(8,Math.max(3,Math.round(bays[0].depth/4)));
    const [rise,offset]=s.view;
    set.eye=[offset+(variant-1)*1.24,rise,23.2];
    set.target=[.18-offset*.12,4.48,-5.4];
    // Service gallery and access vestibules on the port side.
    b.box(-10.7,6,-6.77,14.4,12,1.52,hull,.14);
    for(let i=0;i<5;i++){
        const sx=-16+i*2.7;
        b.box(sx,5.86,-5.84,.39,11.72,.47,rib);
        b.box(sx,8.64,-5.56,.082,4.35,.055,lamp);
    }
    entrance(b,-10.65,-2.62,.49,hull,plate,lamp);
    entrance(b,-5.56,-4.55,.14,rib,trim,lamp);
    if(['garrison','fortress','stockade','refinery','shipyard','gasworks'].includes(s.family)){
        b.box(-9.6,5.42+variant*.57,-5.71,11.31,2.39+variant*1.14,.63,rib);
        for(let i=0;i<2+variant;i++)bank(b,-9.6,5.38+i*1.14,-5.35,11.1,14,i?P.lampSoft:lamp);
    }
    const top=7.91+variant*.59;
    b.box(-9.24,top-1.11,-4.99,10.96,.28,2.38,plate);
    rail(b,-9.24,top-.97,-3.86,10.92,trim);
    // Fit the lettering between the armoured jambs or beside the risers.
    if(s.family==='resort')nameplate(b,s,-9.41,top,-3.71,8.52,1.99);
    else if(['garrison','fortress','stockade'].includes(s.family))nameplate(b,s,-9,top,-3.71,7.88,1.99);
    else if(['gasworks','refinery','shipyard'].includes(s.family))nameplate(b,s,-7.94,top,-3.71,8.36,1.99);
    else nameplate(b,s,-9.22,top,-3.71,10.91,1.99);
    gallery(b,s,top);
    truss(b,-9.14,top+1.68,-4.05,11.5,.9,rib);
    for(let i=0;i<3;i++)pipe(b,[[-4.34,0,-6.1-i*.46],[-4.34,top+1.76,-6.1-i*.46],[-14.56,top+1.76,-6.1-i*.46]],.125,i===1?trim:P.copper);
    lights.push({p:[-9.15,5.5,-1.47],i:26,r:10,soft:1.55},{p:[-4.9,8.2,0],i:27,r:11,cool:1,soft:2.4});
    for(const k of both){
        const edge=x+k*w;
        b.box(edge+k*1.45,h/2,z-.65,2.9,h,2.1,hull,.1);
        for(let i=0;i<h/3;i++){
            const y=i*3+1.5;
            b.box(edge+k*1.58,y,z+.47,1.92,2.87,.56,plate,.09);
            b.box(edge+k*1.61,y,z+.77,1.43,2.36,.1,rib,.034);
            for(let j=0;j<4;j++)b.box(edge+k*1.61,y-.68+.36*j,z+.838,1.03,.12,.08,j===variant?lamp:P.black);
            b.box(edge+k*.26,y,z+.65,.12,2.59,.18,lamp);
            glow.add(edge+k*.22,y,z+.8,.78,s.colour,.37,0,2.19);
        }
        b.box(edge+k*.47,h/2,z+.43,.23,h,.58,trim);
        for(let i=1;i<=depth;i++){
            const dz=z-i*2.65;
            const dx=edge+k*(variant===1?.4+i*.49:1.1);
            b.box(dx,1.01,dz,.61,2.12,2.47,i%2?plate:rib);
            b.box(dx,2.09,dz,.45,.08,1.42,lamp);
            if(variant!==2){
                b.box(dx,h/2,dz,.49,h,.46,rib);
                b.box(dx,h*.42,dz+.24,.12,3,.035,trim);
            }
        }
        b.box(k*16.31,7,0,1.34,14,34,hull);
        for(let i=0;i<6;i++)b.box(k*15.42,7,5-i*3.1,.95,14,.62,plate);

    }
    b.box(x,h+.62,z,2*w+6,1.25,3,rib);
    for(let i=0;i<3;i++){
        const dz=3-i*5.7;
        truss(b,0,12.42,dz,32,1.48,plate);
        for(const u of [-10,-3,4,11])b.box(u,11.58,dz,4.28,.135,.63,lamp);
    }
    if(variant!==2)b.box(0,13.8,-1,35,1.16,28,P.hullDark);
    // Each bay variant has a different roof span over the approach.
    if(variant===0){
        for(let i=0;i<3;i++)b.at(-8.88,10.43,-2+i*2.7,()=>{
            truss(b,0,0,0,13.2,1.06,trim);
            b.box(0,-.52,0,10.31,.08,.23,lamp);
        });
    }
    else if(variant===1){
        for(const y of [6.9,9.5])truss(b,13.62,y,-7.47,6,1.13,trim);
    }else{
        for(const k of both)b.at(x+k*(w+1.7),10.85,z,()=>b.box(0,0,0,1,7.63,1.6,trim),0,0,k*.73);
        for(let i=0;i<4;i++){
            const dz=3-i*4;
            b.tube([[-15.71,6.3,dz],[-12.7,10.86,dz],[12.7,10.86,dz],[15.71,6.3,dz]],.24,6,trim);
        }
    }
    portal(b,s,x,z+1,w+(rook?.58:0),11.64,rook?.82:1);
    // Keep service gear on the far side of the rail and staging apron.
    // On open decks the telescope and tanks project well past the
    // gallery face. Set the bay behind the wing sweep during the turn.
    const serviceZ=rook?-5.11:-8.24;
    b.at(13.45,0,serviceZ,()=>workBay(b,s,true),-.58);
    lights.push({p:[11.72,5.12,serviceZ+4.21],i:17,r:10,soft:1.5,cool:1});
    glow.add(12.54,4.77,serviceZ+2.01,4,s.view[2],.23,0,3.81);
    anchor(set,'bar',-10.64,4.7,-2.5);
    anchor(set,'market',-5.73,4.52,-4.11);
    anchor(set,'services',12.46,4.53,serviceZ+2.1);
}

function dispatchWall(b,s){
    for(const k of both){
        b.box(k*1.09,1.94,-1.29,2.08,1.71,.32,s.hull);
        board(b,k*1.09,1.97,-1.11,1.78,.91,s.lamp);
        for(let i=0;i<5;i++){
            const x=k*(.36+i*.365);
            b.box(x,1.24,-1.14,.29,.47,.29,s.plate);
            b.box(x,1.31,-.986,.19,.04,.031,i===s.variant?s.lamp:P.black);
        }
        b.at(k*1.38,1.21,.06,()=>board(b,0,0,0,.48,.23,s.lamp,3),-k*.36,-.4);
    }
}

function ceiling({b,stock:s,glow},bar,desk){
    portal(b,s,desk,-3.29,1.95,3.33,.24);
    for(const k of both)b.box(bar+1.96*k,3.79,-2.24,.11,1.02,.16,s.rib);
    for(const k of both){
        b.box(desk+k*1.77,2.01,-3.44,.18,4,.63,s.trim);
        b.box(desk+k*1.77,2.5,-3.09,.046,1.57,.087,s.lamp);
        board(b,desk+k*1.42,2.42,-3.05,.51,1.3,s.lamp,8);
        b.at(bar+k*2.93,0,-2.19,()=>alcove(b,s,k),-k*.24);
    }
    b.box(desk,3.47,-2.93,3.55,.53,.22,black);
    // The projected mission label occupies the centre of this lintel.
    for(const k of both)for(let i=0;i<3;i++)
        b.box(desk+k*(1.22+i*.187),3.47,-2.797,.084,.23,.05,i===s.variant?s.lamp:s.trim);
    if(s.variant===1){
        for(let i=0;i<4;i++)b.at(desk,4.04,-1.65+i*.65,()=>b.box(0,0,0,3.42,.09,.13,s.lamp),0,0,.11);
    }else{
        for(const k of both)pendant(b,desk+k*1.43,2.93,-1.59,4.31,.12,s.rib);
    }
    if(s.family==='biosphere')plants(b,bar,3.49,-1.56,4.59,s);
    if(s.family==='resort'){
        for(let i=0;i<3;i++)b.at(bar,3.38+i*.23,-1.2,()=>{
            b.lathe(0,0,0,[[1.81,0],[1.87,.07],[1.87,.17],[1.81,.17]],32,i===1?s.lamp:P.brass);
        },0,0,0,[1,1,.45]);
    }
    glow.add(desk,3.55,-3,2.13,s.colour,.35,0,.44);
}

function table(set,x,z=-.8){
    const {stock:s,b,lights}=set;
    // A navigation instrument at the desk or an actual drive on sale.
    if(set.room==='bar'){
        const model=new Build(s.seed,.86);
        const scale=s.variant===2?.76:.64;
        if(['biosphere','resort','shipyard','data-relay'].includes(s.family))moduleAt(model,s,0,0,0,scale);
        else if(s.family==='quarantine'){
            // Sample sequence suspended above the test bench.
            for(let i=0;i<16;i++){
                const y=.09+i*.084,a=i*.41;
                const end=[.38*cos(a),y,.38*sin(a)];
                model.rod(end,[-end[0],y,-end[2]],.013,P.steel,5);
                for(const k of both)model.ball(end[0]*k,y,end[2]*k,.055,.055,.055,k===1?s.lamp:frost,6);
            }
        }else if(['garrison','fortress','stockade'].includes(s.family)){
            // The local defence plot, showing two patrol flights in formation.
            model.ball(0,.62,0,.33,.33,.33,s.hull,16);
            for(const k of both){
                model.at(0,.62,0,()=>{
                    dial(model,0,0,0,.83,s.lamp);
                    for(let i=0;i<3;i++){
                        const a=k*(.63+i*.23);
                        model.at(.83*cos(a),.83*sin(a),0,()=>{
                            model.prism([[-.068,-.063],[0,.111],[.068,-.063]],.048,k===1?amber:frost);
                        },0,0,a);
                    }
                },.34*k,1.08,k*.4);
            }
        }
        else if(['refinery','gasworks','trade-port'].includes(s.family)){
            // Dispatch board and route arcs between the local waypoints.
            for(let i=0;i<5;i++){
                const a=i*2.4,r=.31+i*.107;
                const end=[sin(a)*r,.47+sin(a*2)*.24,cos(a)*r];
                model.ball(...end,.064,.064,.064,i%2?s.lamp:frost,8);
                model.tube([[0,.35,0],[end[0]*.44,.81,end[2]*.44],end],.009,5,s.lamp,undefined,1,5);
            }
            model.ball(0,.35,0,.18,.18,.18,amber,16);
        }else{
            for(let j=0;j<4;j++)model.at(0,.65,0,()=>dial(model,0,0,0,scale*(1-.07*j),j%2?s.lamp:P.brass),j*.62,j*.49,.3);
            model.ball(0,.65,0,.24,.24,.24,s.lamp,16);
        }
        const exhibit=model.mesh(set.look.surface,set.scene);
        // Solid exhibits sit on the plotting table. The other displays
        // are projections emitted by the rings beneath them.
        exhibit.position.set(x,1.10,z);
        set.updates.push(t=>exhibit.rotation.y=.118*t);
        return;
    }
    const demo=new Build(s.seed,.84);
    moduleAt(demo,s,0,0,0,.8);
    const mesh=demo.mesh(set.look.surface,set.scene);
    // Mount the rotating sample above the row of keys on the bench.
    mesh.position.set(x,1.22,z);
    set.updates.push(t=>mesh.rotation.y=.18*t+.57*s.variant);
    lights.push({p:[x,2.63,z+1.06],i:1.64,r:2.72,soft:.71,cool:1});
    b.cyl(x,1.104,z,.27,.078,P.steel,16);
    b.cyl(x,1.18,z,.7,.04,P.iron,32);
}

function* market(set){
    if(set.stock.dealer)return yield* shipSales(set);
    const plan=localExchange(set.stock);
    if(plan)return yield* buildLocalExchange(set,moduleAt,plan);
    const {b,stock:s,lights,shadows,glow}=set;
    const k=(s.seed&2)?-1:1;
    const goods=k*4.86,gear=-k*4.82,z=-1.98;
    set.eye=[s.view[1]*.73,1.24+s.view[0]*.45+.23*s.variant,15.92];
    set.target=[-s.view[1]*.11,2.43,-2.31];
    b.box(0,8.72,-1,32,1.3,25,P.hullDark);
    for(const sign of both){
        const x=sign*11.74;
        b.box(x,4.25,0,.97,9,24,s.hull);
        for(let i=0;i<6;i++){
            b.box(x-sign*.63,4.25,4-i*2.45,.62,8.5,.56,s.plate);
            b.box(x-sign*.98,3.8,4-i*2.45,.124,4,.17,s.lamp);
        }
        for(const y of [2.78,4.26,5.74])bank(b,x*.76,y,-9.65,5.3,10,s.lamp);
        b.at(sign*9.96,0,-4.18,()=>workBay(b,s,false),-sign*.49,0,0,.91);
        for(let i=0;i<2;i++)b.at(sign*(8.1+i*.82),0,3-i*.6,()=>crate(b,1.13,1+i*.2,1.28,i%2?s.rib:s.hull,s.trim),sign*.43);
        for(let i=0;i<11;i++)b.box(sign*1.63,.012,i*.85-5,.106,.02,.57,i%3?s.trim:s.lamp,0);
        b.box(sign*2.13,3.87,-7.68,.74,7.78,1.13,s.rib);
        b.box(sign*2.13,3.82,-7.07,.103,6.49,.12,s.lamp);
    }
    // Sealed glass overlooks traffic between the two counters.
    for(const y of [.53,6.9])b.box(0,y,-7.7,4.3,1.18,.54,s.plate);
    for(let i=0;i<4;i++)b.box(-1.5+i,3.44,-7.71,.064,5.85,.074,P.steel);
    rail(b,0,0,-7.27,7.3,s.trim);
    portal(b,s,0,-6.81,2.08,6.53,.39);
    for(const depth of [-6,-1,4]){
        truss(b,0,7.48,depth,23,.91,s.rib);
        for(const u of [-7,0,7])b.box(u,6.98,depth,3.84,.073,.27,s.lamp);
    }
    rack(b,goods,z-2.27,!!s.variant);
    bench(b,goods,z,!!s.variant);
    nameplate(b,s,goods,4.72,z-1.62,6.43,1.06);
    for(const side of both)b.box(goods+side*3.2,2.4,z-1.75,.22,4.82,.33,s.plate);
    anchor(set,'commodities',goods,2.76,z);
    shadows.push([goods,0,z,3.32,1.24,.89]);
    person(set,'crew',goods+.23,z-1.15,.1,'brief');
    yield;
    person(set,'stock-traffic',goods-.64,z+1.23,2.63,'read');
    yield;
    b.box(gear,3.32,-7.3,7.21,6.62,.75,s.hull);
    b.box(gear,5.04,-6.9,6.3,1.1,.18,black);
    filterBank(b,gear,5.89,-6.88,6.6,7,s.plate,s.lamp);
    sign(b,s.label,gear,4.88,-6.78,.51,s.lamp);
    if(s.variant===2){
        for(const side of both)for(let j=0;j<3;j++)
            b.at(gear+side*(2.94-j*.19),5.91,-4.48+j*.87,()=>b.box(0,0,0,.22,4.17,.23,s.trim),0,0,side*.5);
    }
    if(['resort','biosphere','data-relay','observatory'].includes(s.family)){
        for(let i=0;i<3;i++){
            const r=2.16-i*.25,z=-5.51-i*.33;
            dial(b,gear,2.26,z,r,i===1?s.lamp:s.rib);
            for(const a of both)b.rod([gear+a*r,2.26,z],[gear+a*r,2.26,-7],.07,s.plate,7);
        }
    }else{
        for(let i=0;i<3;i++)pipe(b,[[gear-1.34+i*.52,.24,-5.65],[gear-1.34+i*.52,3.65,-5.65],
            [gear+1.53,3.65+i*.23,-5.65],[gear+1.53,6.85,-5.65]],.154,i===1?s.trim:P.iron);
    }
    for(const side of both){
        const x=gear+side*2.63;
        board(b,x,2.69,-6.87,1.64,2.73,s.lamp,12);
        pipe(b,[[x,0,-6],[x,4,-6],[x,4.55,-4.1],[x,4.55,-2.43],[x,4.07,-1.96]],.11,s.trim);
        b.box(x,2,z,.36,4,.38,s.rib);
        b.box(x,2,z+.23,.07,2.86,.13,s.lamp);
        gauge(b,x,1.17,z+.37,.143);
    }
    truss(b,gear,4.08,z,5.82,.49,s.plate);
    moduleAt(b,s,gear,0,z,1.87,k*.32);
    rail(b,gear,0,.62,4.64,s.trim);
    shadows.push([gear,0,z,3,2.78,.87]);
    anchor(set,'equipment',gear,3.44,z);
    anchor(set,'den',-.24,1.21,2.21);
    person(set,'docker',-k*1.54,.18,-k*1.09,'read');
    for(const x of [goods,gear]){
        lights.push({p:[x,4.98,1.75],i:24,r:9,soft:1.65,cool:x===gear?1:0},
            {p:[x,3.32,z+.67],i:11,r:5,soft:1.12});
        glow.add(x,4.13,z,2.85,s.colour,.32,0,.38);
    }
    lights.push({p:[0,5.76,3.8],i:32,r:11,soft:2.63},{p:[0,4,-6],i:29,r:11,cool:1,soft:1.68});
    set.traffic=(t,a)=>flyAlong(a,((t*1.8+117)%234)-117,4.12,-49,1,0,0,.28);
}

// Outside the shield, distant modules sit behind both traffic lanes. Their
// supports and beacons are part of the one static architecture draw.
function outlook({b,stock:s,room,rook}){
    const concourse=room==='concourse',bar=room==='bar';
    const x=bar?(rook?-53:37):concourse?5:-5,z=concourse?-129:-87;
    const side=s.variant===1?-1:1;
    const count=Math.min(s.bays.length,4);
    b.ghost(()=>{
        if(s.belt){
            // Keeping the field beyond the local traffic avoids crossing the
            // launch path. The large fragments sit on a sloping seam.
            const stone=metal(0x5c514b),ore=metal(0x977257);
            for(let i=0;i<63;i++){
                const u=b.rand(-83,83),v=b.rand(-8,8)+u*.21+9;
                const r=i%8?.22+b.rand(0,1.08):b.rand(2,5);
                b.at(x+u,v,z-b.rand(21,46),()=>{
                    b.prism([[-.82,-.42],[-.38,-.72],[.34,-.6],[.98,-.12],[.47,.65],[-.38,.83],[-.98,.16]],.86,stone,0,0,0,ore);
                },b.rand(-1,1),b.rand(-1,1),i,r);
            }
        }
        truss(b,x+side*29,-3,z,70,3.8,s.rib);
        for(let i=0;i<count;i++){
            const cx=x+side*(i*16+10);
            const height=6+(i+s.variant)%3*4;
            b.box(cx,-.82,z,14.6,2.1,11.3,s.hull);
            // Look across the open spine to the far side of the complex.
            if(['data-relay','observatory'].includes(s.family)){
                b.box(cx,3,z,1.15,7,1.15,s.rib);
                b.at(cx,7,z,()=>{
                    b.lathe(0,0,0,[[0,0],[3,.4],[5,1.7],[5,1.94],[3,.63],[0,.3]],24,s.plate);
                    b.cyl(0,.12,0,.22,4,s.rib);
                },-.62,.87);
            }else if(s.family==='biosphere'){
                b.ball(cx,0,z,6.12,6.1,5.81,s.trim,12);
                for(let j=1;j<5;j++)b.cyl(cx,j, z,Math.sqrt(38-j*j),.18,s.lamp,18);
                b.at(cx,1,z,()=>b.box(0,0,0,14,.32,13,s.plate),.2,.09);
            }else if(s.family==='shipyard'){
                for(const k of both){
                    b.box(cx+k*5,6,z,.91,12,1.24,s.trim);
                    b.rod([cx+k*5,9,z],[cx+k*2,12,z],.41,s.plate);
                }
                b.box(cx,12,z,14,.77,2,s.hull);
                b.rod([cx,12,z],[cx,6,z],.13,P.steel);
                b.box(cx,6,z,3,.83,2,s.lamp);
            }else if(['fortress','garrison','stockade'].includes(s.family)){
                b.box(cx,height*.36,z,7,height*.71,6,s.rib);
                b.box(cx,height*.71,z,11,3.77,8,s.hull,.82);
                bank(b,cx,height*.71,z+4.04,9,13,s.lamp);
                for(const k of both)b.box(cx+k*3,height*.71+3,z,.29,5,.31,s.trim);
            }else if(['trade-port','resort'].includes(s.family)){
                b.box(cx,height/2,z,7,height,7,s.hull);
                for(let j=0;j<height/3;j++)bank(b,cx,j*2.61+1.6,z+3.54,6.82,10,s.lamp);
                b.box(cx,height+.4,z,8.2,.81,8.2,s.plate);
            }else{
                for(const k of both){
                    b.cyl(cx+k*3,0,z,2.26,height,s.rib,12);
                    b.cyl(cx+k*3,height*.82,z,2.32,.37,s.lamp,12);
                    b.cyl(cx+k*3,height,z,2.26,1.29,s.plate,12,1.08);
                }
            }
            bank(b,cx,-.59,z+5.73,13,16,s.lamp);
            b.rod([cx-6,0,z],[cx-6,10+i*1.68,z],.18,P.steel,5);
            b.box(cx-6,10+i*1.68,z,.58,.67,.58,amber);
        }
    });
}
