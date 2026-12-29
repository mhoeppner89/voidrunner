// 1851 x 850 seat projections of the front pane stations measured in
// tools/playtest/cockpit-layout/hulls. The third coordinate is the interior
// depth. It is authored in seat space because the GLBs have no interiors.
// Port / starboard select the two accessible cable chases on each frame.
import {CX,enamel} from './flightDeckKit.js';
import {createShellSteps as assemble} from './hestiaOpus.js';
import {finishStartupWork} from '../startupWork.js';
import {frameHull} from './fleetCanopies.js';
import {dressStation, cabinetCorners, displayPlane, housing, linkCases, controlWing, endPanel, splitBank} from './fleetInstruments.js';

const alloy=[0x9ca6ad,0xe2e7ec,0x596573],pearl=[0xe9dfc3,0xfffaeb,0x8e8674];
const bronze=[0xc49b70,0xffe6af,0x755037],gunmetal=[0x65727c,0xafbdc4,0x374150];
const brass=[0xd4ad5f,0xfde5aa,0x856339],titanium=[0x8499b4,0xc0d5de,0x394a62];
const used={chips:50,scratches:60},newer={chips:12,scratches:22};

const decks={
    scrapper:{
        profile:[[141,565,1008],[444,49,781],[470,20,777],[CX,20,777]],
        width:[32,35,29],port:[0,.67],starboard:[0,.33],
        paint:[81,74,72],accent:0xb5412c,cap:0x817575,bezel:gunmetal,wear:used,
        lamp:0xff9f40,case:'salvage',plate:'BALOR',
    },
    speedster:{
        profile:[[16,539,1026],[480,131,735],[CX,131,735]],
        width:[19,16],port:[0,.7],starboard:[0,.32],
        paint:[132,139,145],accent:0xe8a633,cap:0xd9d3c7,bezel:alloy,wear:newer,
        lamp:0x70edff,case:'needle',plate:'LOKI',
    },
    talon:{
        profile:[[174,431,981],[231,281,885],[394,154,792],[638,70,753],[CX,40,744]],
        width:[19,19,18,18],port:[2,.52],starboard:[1,.51],
        paint:[103,131,137],accent:0x47bfb6,cap:0xaccabd,bezel:pearl,wear:newer,
        lamp:0x52eee3,case:'capsule',plate:'TX-4',
    },
    // Unlike the painted TX-4 fallback, the scout has its own pressure
    // ring. See the forward octagon at native -Z = 2 in build-iris.py.
    iris:{
        profile:[[191,489,984],[191,253,828],[470,73,735],[CX,73,735]],
        width:[23,19,20],port:[1,.51],starboard:[0,.5],
        paint:[73,91,124],accent:0xd95c41,cap:0xb9c0c6,bezel:pearl,wear:newer,
        lamp:0x9ceeff,case:'scout',plate:'TX-4S',
    },
    demon:{
        profile:[[140,401,1008],[386,117,775],[449,101,761],[CX,101,761]],
        width:[33,35,24],port:[0,.7],starboard:[0,.3],
        paint:[72,71,81],accent:0xce3928,cap:0x776667,bezel:gunmetal,wear:used,
        lamp:0xffb03d,case:'twin',plate:'MORRIGAN',
    },
    mule:{
        profile:[[113,340,795],[113,-152,695],[546,145,920],[575,153,931],[CX,158,951]],
        jamb:{post:2,sill:[398,548,1022]},
        width:[32,31,34,32],port:[1,.7],starboard:[0,.32],
        paint:[124,141,152],accent:0x51b8d5,cap:0x526576,bezel:alloy,
        lamp:0x5ce8ff,case:'freight',plate:'ARGO',
    },
    prospector:{
        profile:[[-86,652,1085],[639,8,728],[CX,8,728]],
        width:[39,33],port:[0,.68],starboard:[0,.43],
        paint:[103,118,132],accent:0xe9a530,cap:0xad8454,bezel:brass,wear:used,
        lamp:0xffbc47,case:'rig',plate:'BP-2',
    },
    legionary:{
        profile:[[214,443,1003],[649,101,759],[CX,101,759]],
        width:[27,26],port:[0,.61],starboard:[0,.36],
        paint:[95,103,96],accent:0xdfa233,cap:0x7d867b,bezel:gunmetal,
        lamp:0x9eda70,case:'line',plate:'TYR',
    },
    andromeda:{
        profile:[[406,480,1084],[106,100,692],[CX,100,692]],
        width:[35,29],port:[0,.65],starboard:[0,.34],
        paint:[107,115,128],accent:0xec9e2f,cap:0x8394a6,bezel:alloy,
        lamp:0xf9bc57,case:'strike',plate:'THOR',
    },
    torsas:{
        profile:[[384,463,1088],[238,49,724],[CX,49,724]],
        width:[46,28],port:[0,.65],starboard:[0,.34],
        paint:[108,102,90],accent:0xd19751,cap:0x7b7264,bezel:bronze,wear:used,
        lamp:0xa5dfac,case:'tug',plate:'FREYA',
    },
    vanguard:{
        profile:[[563,545,1146],[213,132,697],[CX,132,697]],
        width:[42,34],port:[0,.67],starboard:[0,.36],
        paint:[63,84,108],accent:0xe28b42,cap:0x8496ac,bezel:titanium,
        lamp:0xffb341,case:'armour',plate:'VX-22',
    },
    lancer:{
        profile:[[268,407,996],[539,92,740],[CX,92,740]],
        width:[17,15],port:[0,.67],starboard:[0,.3],
        paint:[70,91,114],accent:0xdac483,cap:0xbac7cd,bezel:pearl,wear:newer,
        lamp:0x5be7ff,case:'pods',plate:'LN-9',
    },
    atlas:{
        profile:[[353,418,1005],[89,90,715],[727,132,817],[CX,132,817]],
        jamb:{post:2,sill:[527,541,1091]},
        width:[36,35,33],port:[1,.38],starboard:[0,.4],
        paint:[109,123,126],accent:0xcb842c,cap:0x828e8a,bezel:bronze,wear:used,
        lamp:0xe5b971,case:'bridge',plate:'AT-5',
    },
    blade:{
        profile:[[219,426,1028],[514,87,733],[CX,87,733]],
        width:[30,22],port:[0,.64],starboard:[0,.29],
        paint:[52,73,124],accent:0xbec6d5,cap:0x6379a0,bezel:titanium,wear:newer,
        lamp:0x62e8fd,case:'keel',plate:'BL-3',
    },
    astra:{
        profile:[[-171,476,1040],[-171,372,958],[-96,272,861],[48,182,780],[252,108,730],[502,56,704],[781,29,690],[CX,29,690]],
        width:[25],port:[4,.52],starboard:[3,.48],
        paint:[121,130,140],accent:0xe1a451,cap:0xb0b7bc,bezel:alloy,
        lamp:0x80e0e0,case:'pressure',plate:'ODIN',
    },
};

export function createShell(id) {
    return finishStartupWork(createShellSteps(id));
}

export function createShellSteps(id) {
    if(!Object.hasOwn(decks,id))throw Error('Missing flight deck for '+id);
    const style={id,...decks[id]};
    style.cap=enamel(style.cap,'cover');
    style.accent=enamel(style.accent,'accent');
    style.corners=m=>cabinetCorners(style,m);
    style.screen=m=>displayPlane(style,m);
    style.build=k=>frameHull(k,style);
    style.dress=k=>dressStation(k,style);
    style.housing=(k,m,rect,seat)=>housing(k,style,m,rect,seat);
    style.link=k=>linkCases(k,style);
    style.wing=(k,side,P,place)=>controlWing(k,style,side,P,place);
    style.endPanel=(k,side,place)=>endPanel(k,style,side,place);
    style.split=splitBank(style);
    return assemble(style);
}
