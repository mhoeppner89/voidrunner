// The eight outlying ports whose flight models have their own construction.
// Their interiors share the flight paths and room renderer with the Verge.
// Bearings describe a view from the deck towards the local planet.
import {LOCATIONS} from './data.js';
import {portWorld} from './portWorld.js';
import {hashString} from './random.js';
import {paint,K} from './opusHelixKit.js';
import {flyAlong} from './dockHulls.js';
import {buildSetSteps as station} from './stationRooms.js';
import {buildBerth} from './orbitalBerths.js';
import {buildLounge} from './orbitalLounges.js';
import {buildExchange} from './orbitalMarkets.js';

const designs={
    'gatehouse-twelve':{
        body:'meridian-prime',sky:[.027,.058,.14],cloud:[.18,.27,.11],haze:[.13,.53,.9],at:[[1,4],[12,3],[-18,4]],
        shell:0x273e51,trim:0xe9e5d4,edge:0xe9a332,light:0x86eeff,deck:0x344557,
        warm:[1,.66,.28],cool:[.24,.6,1],closed:true
    },
    blackglass:{
        body:'redwake:carmine',sky:[.35,.105,.054],cloud:[.12,.019,.018],haze:[.8,.18,.065],at:[[-13,-7],[19,-5],[-10,-4]],
        shell:0x452a29,trim:0xad4331,edge:0xc58552,light:0xff683c,deck:0x3e3136,
        warm:[1,.28,.09],cool:[.15,.42,.76],wet:.97
    },
    cinder:{
        body:'redwake:carmine',sky:[.37,.17,.1],cloud:[.088,.042,.03],haze:[.59,.23,.09],at:[[4,5],[-12,2],[8,5]],
        shell:0x533c33,trim:0xb04822,edge:0xddac68,light:0xffb345,deck:0x473b38,
        warm:[1,.4,.085],cool:[.31,.53,.7]
    },
    nacre:{
        body:'pale-ring:cantle',sky:[.34,.235,.141],cloud:[.127,.075,.069],haze:[.73,.65,.38],at:[[1,6],[-14,3],[11,4]],
        shell:0x539399,trim:0xe4e9e3,edge:0x167983,light:0x63ffe9,deck:0x627d8b,
        warm:[1,.78,.47],cool:[.23,.83,1],wet:.88
    },
    shepherd:{
        body:'pale-ring:cantle',sky:[.34,.19,.085],cloud:[.148,.088,.052],haze:[.75,.52,.33],at:[[13.7,10.8],[5,2],[-16,4]],
        shell:0x435662,trim:0xa2c2d0,edge:0xb9884e,light:0x8bcfff,deck:0x404c63,
        warm:[1,.57,.23],cool:[.21,.47,1]
    },
    'argent-argent':{
        body:'argent:brand',sky:[.32,.16,.098],cloud:[.092,.047,.049],haze:[.86,.34,.13],at:[[-6,-43],[-17,-44],[12,-42]],
        shell:0x1e3657,trim:0xd9dfe9,edge:0xeaaa38,light:0xffc64a,deck:0x374963,
        warm:[1,.65,.29],cool:[.31,.54,1],closed:true
    },
    'unmoored-assembly':{
        body:'unmoored:hearth',sky:[.17,.134,.123],cloud:[.31,.262,.245],haze:[.25,.25,.32],at:[[8,-28],[0,-30],[23,-29]],
        shell:0x535960,trim:0xaca38e,edge:0xb66843,light:0xffce88,deck:0x504b49,
        warm:[1,.58,.29],cool:[.25,.73,.77],closed:true
    },
    'hushstep-torchwell':{
        body:'hushstep:anchor',sky:[.095,.079,.095],cloud:[.042,.035,.057],haze:[.33,.285,.46],at:[[17,-26],[-16,-26],[0,-28]],
        shell:0x353639,trim:0x9d4432,edge:0xe6912a,light:0xff921b,deck:0x493531,
        warm:[1,.38,.07],cool:[.36,.42,.93]
    }
};

function profile(port,room){
    const d=designs[port],site=LOCATIONS[port],body=LOCATIONS[d.body];
    const distance=Math.hypot(...body.position.map((v,i)=>v-site.position[i]));
    const at=d.at[room==='concourse'?0:room==='bar'?1:2];
    const ring=d.body==='pale-ring:cantle';
    const metal=c=>paint(c,K.metal,.41,0,0,.72);
    return {
        seed:hashString(port),site,enclosed:!!d.closed,
        shell:metal(d.shell),trim:metal(d.trim),edge:metal(d.edge),
        lamp:paint(d.light,K.glow,.5,2),colour:d.light,
        wet:d.wet??.64,deck:paint(d.deck,K.deck,.69,0,0,.82),
        end:room==='concourse'?(d.closed?-26:-14):-11,
        sky:{
            clouds:[[at[0]-7,4,36,13,28,d.sky,.52],[at[0]+10,4,22,6,-34,d.haze,.24]],
            planet:{...portWorld(site,body,distance),at,lit:d.sky,land:d.cloud,haze:d.haze,
                light:port==='hushstep-torchwell'?[-.69,.55,-.81]:[.77,.41,.13],
                cloud:ring||d.body==='redwake:carmine'?.43:d.body==='meridian-prime'?.67:0}
        },
        light(u){
            u.uWarm.value.setRGB(...d.warm);u.uCool.value.setRGB(...d.cool);
            u.uFog.value.setRGB(...d.sky.map((v,i)=>v*.22+d.cool[i]*.05));
            u.uGain.value=room==='bar'?.67:.65;
            u.uOpen.value=room==='concourse'&&!d.closed&&port!=='nacre'?.94:.14;
        },
        furnish:room==='concourse'?buildBerth:room==='bar'?buildLounge:buildExchange
    };
}
export function* buildSetSteps(params){
    const interior=profile(params.port,params.room);
    // Keep passing craft behind the furthest inhabited structure and
    // completely beyond the pilot's arrival path. Display ships stay put.
    const dock=params.room==='concourse',market=params.room==='market';
    const z=dock?-102:-71,offset=interior.seed%32-16;
    // Even at maximum pan, the trailing wing must clear the widest lens
    // before wrapping to the other side of the window.
    const span=dock?464:324,reach=span/2;
    const traffic=(t,a,b)=>{
        flyAlong(a,((t*1.63+reach-24+offset)%span)-reach,dock?9:3.7,z,1,0,0,.33);
        if(!market)flyAlong(b,reach-((t*2.85+reach-11+offset)%span),dock?5.3:1.2,z-16,-1,0,0,-.55);
    };
    return yield* station({...params,interior,traffic});
}
