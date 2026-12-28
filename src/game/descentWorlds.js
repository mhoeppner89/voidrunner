// What each landable world looks like on the way down. Lengths are film units:
// one unit is about five metres beside the four-unit hull. The port stands at
// the origin of every landscape. Heights are fractions of the relief.
import {clamp,smooth} from './descentTerrain.js';

const {abs,hypot,max,min,sin,PI,floor}=Math;
const ring=(r,at,width)=>max(0,1-abs(r-at)/width);
// Seeded impacts across the repeating tile. Keep the port and its approach open.
function impacts(count,seed,small,large,clear){
    const list=[];let s=seed;
    const next=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    while(list.length<count){
        const x=(next()-.5)*1120,z=(next()-.5)*1120,r=small+(large-small)*next()**3;
        if(hypot(x,z)>clear+r*1.3)list.push([x,z,r]);
    }
    return list;
}
// Count, seed, smallest and largest radius, clear radius around the port.
const RIME=[46,911,7,60,170],MARE=[64,4177,5,72,120],RIM=[52,2287,6,54,190];
// Only the named worlds carry craters.
const landImpacts=name=>({'tideglass-cooperative':RIME,'siltbank-colony':MARE,'netloft-workshop':RIM,rock:MARE}[name]??[0]);
const scatterImpacts=spec=>impacts(...spec);

// Every recipe sees a position, broad and fine noise and the summed craters.
// It returns [height, mark]. The mark carries the second material: haul roads,
// shallow reefs, brine, fractures, frost or fresh ejecta.
const LAND={
    // Mesas over an iron desert. Two terraced pits open beside the domes.
    vesper(x,z,broad,fine,hit){
        const rough=fine,r=hypot(x,z);
        let h=.16+.95*smooth(.47,.66,broad)*(.72+.5*rough)+.13*rough;
        const step=floor(h*7)/7,edge=h*7%1;h=step+(smooth(.55,1,edge))/7;
        h=h*smooth(55,250,r)+.17*(1-smooth(55,250,r));
        let mark=0;
        for(const [cx,cz,pr] of [[88,-52,46],[-112,66,58],[190,140,38]]){
            const d=hypot(x-cx,z-cz)/pr+(rough-.5)*.12;
            if(d<1.12){const bench=floor((1-min(1,d))*6)/6;h=min(h,.18-.17*bench);mark=max(mark,.55*ring(d*6%1,.5,.5)*(d<1?1:0));}
        }
        const road=min(abs(x*.86+z*.5+18*sin(z*.021)),abs(z*.93-x*.36+24*sin(x*.017)));
        return [h,max(mark,(1-smooth(1.1,2.6,road))*(1-smooth(120,330,r)))];
    },
    // Reef lagoons and low farmed islands.
    azure(x,z,broad,fine,hit){
        const r=hypot(x,z);
        let h=.26+.84*smooth(.52,.74,broad)+.16*(fine-.5);
        h=max(h*smooth(24,120,r),.50*(1-smooth(20,46,r+9*(fine-.5))));
        return [h,smooth(.30,.39,h)*(1-smooth(.42,.47,h))];
    },
    // A coastal plain, a river mouth and hills behind the city.
    'meridian-prime'(x,z,broad,fine,hit){
        const shore=104*sin(2*PI*(x+2*z)/1280)+90*(broad-.5);
        const h=.36+.0011*min(shore,40)+.05*(fine-.5)+(.16+.55*broad)*(.6+.8*fine)*smooth(64,150,shore);
        return [h,smooth(.352,.37,h)*(1-smooth(.44,.56,h))];
    },
    // A salt eye inside a worn rim, with evaporation pans beside the clinics.
    'serein-colony'(x,z,broad,fine,hit){
        const r=hypot(x+70,z-40)*(1+.16*(broad-.5));
        const rim=smooth(225,330,r)*(1-.45*smooth(360,560,r));
        const h=.07+.018*fine+rim*(.35+.75*broad)*(.75+.5*fine);
        let mark=0;
        const px=x-52,pz=z+34,u=px*.97-pz*.24,v=px*.24+pz*.97;
        if(u>-40&&u<62&&v>-66&&v<28){
            const a=((u+200)%17)/17,b=((v+200)%11.5)/11.5;
            if(min(a,1-a)>.05&&min(b,1-b)>.07)mark=.32+.68*((floor((u+200)/17)*.37+floor((v+200)/11.5)*.61)%1);
        }
        return [h,mark];
    },
    // Broken island chains with white shelves under clear water.
    'crownlight-city'(x,z,broad,fine,hit){
        const r=hypot(x,z);
        const arc=1-smooth(0,150,abs(hypot(x+260,z-210)-330));
        let h=.20+.92*smooth(.49,.72,broad+.12*arc)+.18*(fine-.5);
        h=max(h*smooth(20,104,r),.47*(1-smooth(17,38,r+10*(fine-.5))));
        return [h,smooth(.27,.37,h)*(1-smooth(.39,.44,h))];
    },
    // Pressure ridges and forked fractures in old ice.
    'boreal-boreal'(x,z,broad,fine,hit){
        const r=hypot(x,z);
        const wander=(broad-.5)*170,fork=min(
            abs(x*.76-z*.46+wander-62),
            abs(x*.24+z*.97-wander*.8+74),
            abs(x*.93+z*.37+wander*.6-190),
            abs(x*.5-z*.87-wander*.7+240));
        const wound=(1-smooth(1.5,8.5,fork))*smooth(20,44,r);
        const lip=(1-smooth(8,24,fork))*.18*smooth(30,90,r);
        const h=.23+.34*smooth(.44,.72,broad)*smooth(40,190,r)+.13*abs(fine*2-1)+lip-.30*wound;
        return [h,wound];
    },
    // The polar basin: a dark, almost level floor under a wall of bright ice.
    'tideglass-cooperative'(x,z,broad,fine,hit){
        const r=hypot(x-30,z+26)*(1+.24*(broad-.5));
        const wall=smooth(150,218,r),shelf=.55*smooth(150,164,r)+.45*smooth(196,224,r);
        let h=.10+.022*fine+shelf*(.52+.5*broad)*(.82+.36*abs(fine*2-1));
        h+=hit*(.10+.30*wall);
        return [h,clamp(wall*1.1+.5*smooth(.60,.68,fine)*(1-wall))];
    },
    // Charcoal impact floor, stepped by fresh craters with pale rims.
    'siltbank-colony'(x,z,broad,fine,hit){
        const r=hypot(x,z);hit*=smooth(56,130,r);
        const wall=smooth(330,440,hypot(x+40,z+70)*(1+.2*(broad-.5)));
        const h=.19+.10*(broad-.5)+.035*(fine-.5)+hit*.36+wall*(.34+.5*broad);
        const track=min(abs(x+22*sin(z*.023)-6),abs(z-x*.28+26*sin(x*.015)+20));
        return [h,clamp(max(max(0,hit)*2.1+wall*.45,(1-smooth(.8,2.4,track))*.8*(1-smooth(130,300,r))))];
    },
    // The same world from a crater rim. Settled dust lies below the spans.
    'netloft-workshop'(x,z,broad,fine,hit){
        const r=hypot(x-128,z-34)*(1+.15*(broad-.5));
        const bowl=1-smooth(116,172,r),rim=ring(r,186,60);
        const h=.40+.13*(broad-.5)+.10*abs(fine*2-1)+.24*rim*(.7+.5*fine)-.42*bowl+hit*.24*(1-bowl);
        return [max(h,.055),bowl*(1-smooth(.06,.13,h))];
    },
    // Uncharted ground keeps the shape its class suggests.
    rock(x,z,broad,fine,hit){
        return [.24+.5*smooth(.46,.74,broad)+.16*(fine-.5)+hit*.30,smooth(.62,.72,fine)*.6];
    },
    coast(x,z,broad,fine,hit){
        const h=.24+.86*smooth(.5,.76,broad)+.15*(fine-.5);
        return [h,smooth(.30,.38,h)*(1-smooth(.42,.47,h))];
    },
};

// air: how the hull sheds speed. 'aero' brakes on a shock layer, 'thin' shares
// the work with the drive and 'vacuum' has only the drive.
// scatter: Rayleigh strength, dust strength, scale height.
// cloud: base height, half thickness, coverage, grain, stretch, how solid, and how many
// seconds the wind has already blown, which picks the gap over the port.
// sun: bearing of the light, in radians left of the nose, for [entry, exit].
const WORLD={
    vesper:{air:'aero',recipe:'vesper',relief:27,ground:[0x5b2f22,0xa2603a,0xd49a63],mark:0xc58a5b,scatter:[.30,.27,19],
        cloud:{at:52,half:4,cover:.565,grain:.0030,stretch:3.2,solid:.55},plasma:[0xffd2a0,0xff6a2c,0x9a5cff],lamp:0xffb868,sun:[.80,-1.30],base:.5,style:'domes'},
    azure:{air:'aero',recipe:'azure',relief:19,sea:.36,ground:[0xcdbd8a,0x4d7d4b,0x86936a],mark:0x3fb8ac,scatter:[.80,.12,23],
        cloud:{at:47,half:6.5,cover:.550,grain:.0036,stretch:1.25,solid:.9},plasma:[0xffe6c8,0xff7a4a,0xff5fb0],lamp:0xd8fff0,sun:[-1.55,-1.45],base:.8,style:'terraces',
        ring:{normal:[.52,.40,-.75],inner:1.34,outer:2.62,colour:0xd8e4da}},
    'meridian-prime':{air:'aero',recipe:'meridian-prime',relief:34,sea:.352,ground:[0x4f5a50,0x6d7a5c,0x9a9a86],mark:0x47505c,scatter:[.74,.18,22],
        cloud:{at:66,half:4.5,cover:.555,grain:.0030,stretch:2.1,solid:.8},plasma:[0xffe2c0,0xff7038,0xc060ff],lamp:0xffa24a,sun:[.62,-1.15],base:17,style:'towers',city:1,
        orb:{at:[.30,.115],size:.052,colour:0xc9b8a4,shade:0x6f6a72,kind:0}},
    'serein-colony':{air:'aero',recipe:'serein-colony',relief:30,ground:[0xead9c2,0xc99c74,0xa77854],mark:0x46b3ad,scatter:[.55,.18,20],
        cloud:{at:44,half:5,cover:.560,grain:.0032,stretch:2.4,solid:.7},plasma:[0xfff0d8,0xff8048,0xff70a8],lamp:0xffe6bc,sun:[-1.25,-1.75],glare:.85,base:.5,style:'shells',
        orb:{at:[.42,.13],size:.026,colour:0xdedcd2,shade:0x8c8a88,kind:0}},
    'crownlight-city':{air:'aero',recipe:'crownlight-city',relief:24,sea:.345,ground:[0xdac79a,0x6a7d4c,0xb8ab8c],mark:0x57c3c4,scatter:[.74,.16,22],
        cloud:{at:50,half:6.5,cover:.560,grain:.0041,stretch:1.5,solid:.9},plasma:[0xffe4c0,0xff7a48,0xe066d8],lamp:0xffd597,sun:[-1.95,-1.05],base:1.4,style:'limestone',
        orb:{at:[.34,.13],size:.060,colour:0xf0e4d2,shade:0x8d8790,kind:0}},
    'boreal-boreal':{air:'thin',recipe:'boreal-boreal',relief:21,ground:[0x86a4b8,0xc4d6df,0xeef5f6],mark:0x1f74a6,scatter:[.24,.14,11],
        cloud:{at:17,half:5,cover:.560,grain:.0027,stretch:1.75,solid:.30,drift:360},plasma:[0xe6d8ff,0x9a6cff,0x4f8cff],lamp:0xffb45a,sun:[.62,-1.40],glare:.60,base:.6,style:'rigs',halo:1,
        orb:{at:[.30,.16],size:.150,colour:0xa9ccd6,shade:0x5d88a0,kind:1}},
    'tideglass-cooperative':{air:'vacuum',recipe:'tideglass-cooperative',relief:46,ground:[0x22343f,0x6a9db2,0xbfe2ee],mark:0xbfe4ee,scatter:[0,.045,6],pall:0x5d8f9c,
        lamp:0x9feeff,sun:[-2.30,-1.85],glare:.72,base:.5,style:'mirrors',orb:{at:[.40,.10],size:.30,colour:0xe0a870,shade:0x8a4428,kind:1}},
    'siltbank-colony':{air:'vacuum',recipe:'siltbank-colony',relief:31,ground:[0x262325,0x4d4746,0x8a7d73],mark:0xb8a694,scatter:[0,.22,4.6],pall:0xd08a5c,
        lamp:0xffb068,sun:[.92,-1.95],base:.5,style:'frames',orb:{at:[.36,.14],size:.075,colour:0x9cc4d8,shade:0x47748e,kind:1}},
    'netloft-workshop':{air:'vacuum',recipe:'netloft-workshop',relief:36,ground:[0x3a3130,0x7d6a5c,0xb7a28c],mark:0xe0a878,scatter:[0,.20,4.2],pall:0xe8b080,
        lamp:0xffc27a,sun:[.80,-1.80],base:15,style:'spans',orb:{at:[.30,.15],size:.075,colour:0x9cc4d8,shade:0x47748e,kind:1}},
};
export const DESCENT_PORTS=Object.freeze(Object.keys(WORLD));

const hex=number=>typeof number==='string'?Number.parseInt(number.slice(1),16):number;
// Other charted bodies keep a sound fallback for tools and future landings.
export function descentWorld(id,host,palette){
    const known=WORLD[id];if(known)return {...known,id};
    const kind=host?.bodyKind??'',secondary=host?.secondary?hex(host.secondary):palette.land;
    if(['ocean','temperate'].includes(kind))return {...WORLD['crownlight-city'],id,recipe:'coast',orb:undefined,style:'terraces'};
    if(/giant/.test(kind))return {...WORLD.vesper,id,recipe:'coast',ground:[palette.land,palette.cloud,palette.haze],orb:undefined};
    return {...WORLD['siltbank-colony'],id,recipe:'rock',ground:[secondary,palette.land,palette.haze],pall:palette.haze,scatter:[0,.08,4.6],orb:undefined};
}
const GRAIN={vesper:[3,12],azure:[4,15],'meridian-prime':[3,14],'serein-colony':[3,16],'crownlight-city':[5,17],'netloft-workshop':[3,15],'siltbank-colony':[3,14],'tideglass-cooperative':[3,14],coast:[4,15]};
export const landOf=world=>({recipe:LAND[world.recipe],relief:world.relief,noise:GRAIN[world.recipe]??[3,13],impacts:scatterImpacts(landImpacts(world.recipe))});
