import { CIVILIAN_FLIGHT_MODELS } from './civilianFlightModels.js';
import { FLEET_EQUIPMENT } from './fleetEquipmentData.js';

// GLB hulls (assets/models/ships/, converted from glb_models/ by
// .workbench/convert-glb.mjs). One config per voxel variant: the file to
// load, the yaw that points the model's nose at -Z (the game's forward), the
// scale that matches the voxel ship's length, engine ports in model-local
// units (the models are ~±1 per axis). Yaw/port values are tuned against
// the reference renders.
// Exported so the shipyard's buy-ship preview (shipPreview.js) loads the same
// hulls with the same orientation and world scale.
export const GLB_SHIP_CONFIG = {
    ...Object.fromEntries(Object.entries(CIVILIAN_FLIGHT_MODELS).map(([id, hull]) => [id, {
        file: id + '.glb', scale: 1, baseScale: 1, yaw: 0, enginePorts: hull.enginePorts,
        preload: false, preserveColor: true, authoredPaint: true, flightScale: 1,
        placeholderVariant: 'atlas-freighter', placeholderScale: hull.length / 28,
        flareSize: Math.min(3, hull.length * .024),
    }])),
    lighter: {
        file:'lighter.glb', scale:1, baseScale:1, yaw:0, flightScale:1,
        enginePorts:[[-4.11,0,9],[4.11,0,9]], flareSize:.65, preload:false,
        preserveColor:true, authoredPaint:true, placeholderVariant:'mule', placeholderScale:.83,
    },
    blade: {file:'blade.glb',preload:false,yaw:Math.PI,scale:7,preserveColor:true,enginePorts:[[.4,.014,-.853],[-.4,.014,-.853],[.615,-.096,-.828],[-.615,-.096,-.828]]},
    speedster: {"file":"speedster.glb","preload":false,"yaw":-1.5707963267948966,"scale":5.5,"preserveColor":true,"enginePorts":[[1.0001183,0.03203719975870786,-0.2366122063879456],[1.0001183,-0.1416319903051757,-0.2366122063879456],[1.0001183,0.03203719975870786,0.2366060063879455],[1.0001183,-0.1416319903051757,0.2366060063879455]],"baseScale":1},
    legionary: {"file":"legionary.glb","preload":false,"yaw":3.141592653589793,"scale":6.2,"preserveColor":true,"enginePorts":[[-0.22998502814076316,0.09499940654455041,-0.9942740614435436],[0.23022086814076315,0.09499940654455041,-0.9942740614435436]],"baseScale":1},
    andromeda: {"file":"andromeda.glb","preload":false,"yaw":3.141592653589793,"scale":7.8,"preserveColor":true,"enginePorts":[[-0.737764712970642,0.17231140209561419,-1.0000058],[-0.39315525525100903,0.1924181090281994,-1.0000058],[0.3945235052510089,0.1924181090281994,-1.0000058],[0.7391329629706419,0.17231140209561419,-1.0000058]],"baseScale":1.02},
    torsas: {"file":"torsas.glb","largeAtlas":true,"preload":false,"yaw":3.141592653589793,"scale":8,"preserveColor":true,"enginePorts":[[-0.15821532570958222,0.15638847918536986,-0.5108093776],[-0.26014211857273023,0.0025420379585170405,-0.9997417],[0.15755787570958213,0.15638847918536986,-0.5108093776],[0.2594846685727301,0.0025420379585170405,-0.9997417]],"baseScale":1},
    astra: {"file":"astra.glb","preload":false,"yaw":3.141592653589793,"scale":6.4,"preserveColor":true,"enginePorts":[[-0.1989281777886161,0.33521115527140183,-0.9999958],[0.2011804477886162,0.33521115527140183,-0.9999958],[-0.569028656447556,-0.04264054431568204,-0.9999958],[0.571280926447556,-0.04264054431568204,-0.9999958],[-0.569028656447556,-0.29794574673938723,-0.9999958],[0.571280926447556,-0.29794574673938723,-0.9999958],[-0.18892546214918532,-0.3183701629332837,-0.9999958],[0.19117773214918532,-0.3183701629332837,-0.9999958]],"baseScale":1},
    kestrel: {"file":"wayfarer.glb","yaw":1.5707963267948966,"scale":6.1,"enginePorts":[[-1.001,0.133,0.085],[-1.001,0.133,-0.085],[-1.001,-0.224,0.085],[-1.001,-0.224,-0.085]],"preserveColor":true,"baseScale":1},
    warden: {"file":"vanguard.glb","yaw":1.5707963267948966,"scale":5.9,"enginePorts":[[-0.995,-0.285,0.34],[-0.995,0.105,0.34],[-0.995,-0.285,-0.34],[-0.995,0.105,-0.34]],"preserveColor":true,"baseScale":1,"engineColor":16747300,"turretPaintVariant":"concord-frigate"},
    demon: {file:'demon.glb',preload:false,yaw:Math.PI,scale:5.5,preserveColor:true,baseScale:1,enginePorts:[[-0.29970022419864606, -0.042723221321174176, -1.0006376673489266], [0.29970022419864606, -0.042723221321174176, -1.0006376673489266]],flareSize:1.2},
    mule: {file:'mule.glb',preload:false,yaw:Math.PI,scale:10.4,preserveColor:true,baseScale:1,enginePorts:[[-0.25681445152655075, -0.040394084538264555, -1.0009852216810482], [0, 0.06403941365283917, -1.0009852216810482], [0.25681445152655075, -0.040394084538264555, -1.0009852216810482]],flareSize:2.6},
    scrapper: {file:'scrapper.glb',yaw:Math.PI,scale:6.5,preserveColor:true,enginePorts:[[-.181,-.016,-.813],[.181,-.016,-.813]]},
    iris: FLEET_EQUIPMENT.iris.config,
    talon: {"file":"talon.glb","yaw":1.5707963267948966,"scale":5.65,"enginePorts":[[-0.917,-0.148,0.221],[-0.919,-0.026,0.183],[-0.917,-0.148,-0.221],[-0.919,-0.026,-0.183]],"preserveColor":true,"baseScale":1},
    prospector: {"file":"prospector.glb","yaw":1.5707963267948966,"scale":6.7,"enginePorts":[[-0.9579181385095029,-0.27000001072883606,0.27900001406669617],[-0.9579181385095029,-0.27000001072883606,0],[-0.9579181385095029,-0.27000001072883606,-0.27900001406669617],[-0.9579181385095029,0.09399999678134918,0.27900001406669617],[-0.9579181385095029,0.09399999678134918,0],[-0.9579181385095029,0.09399999678134918,-0.27900001406669617]],"preserveColor":true,"baseScale":1.04},
    lancer: {"file":"lancer.glb","largeAtlas":true,"yaw":1.5707963267948966,"scale":6.65,"enginePorts":[[-0.967,0.016,0.235],[-0.537,-0.075,0.444],[-0.967,0.016,-0.235],[-0.537,-0.075,-0.444]],"preserveColor":true,"baseScale":1.02},
    'atlas-freighter': {"file":"atlas.glb","yaw":1.5707963267948966,"scale":13.4,"enginePorts":[[-0.962998153751814,-0.1940000057220459,0.20100000500679016],[-0.962998153751814,-0.1940000057220459,-0.20100000500679016],[-0.962998153751814,-0.014000000432133675,0.20100000500679016],[-0.962998153751814,-0.014000000432133675,-0.20100000500679016],[-0.962998153751814,0.16599999368190765,0.20100000500679016],[-0.962998153751814,0.16599999368190765,-0.20100000500679016]],"preserveColor":true,"baseScale":0.92},
    // Capital hulls preserve their authored Concord paint and load only when
    // one actually enters the scene. Carrier and cruiser were normalized to a
    // two-unit longitudinal axis during export; their scales are measured from
    // the shipped battleship bounds for exact 0.8x and 0.5x visible lengths.
    ...Object.fromEntries(['caravan','rookery','skidbladnir'].map(variant => [variant, {
        path: 'assets/models/capital/'+variant+'.glb', yaw: -Math.PI / 2, scale: 26, baseScale: 1,
        enginePorts: [], preload: false, preserveColor: true, authoredPaint: true,
        collisionSource: 'authoring/models/'+variant+'/support/collision.json',
        broadsidePath: variant==='rookery' ? 'assets/models/turrets/ironjaw-broadside.glb' : undefined,
        placeholderVariant: 'atlas-freighter', placeholderScale: 3,
    }])),
    drover: {
        path: 'assets/models/capital/drover.glb', yaw: -Math.PI / 2, scale: 14, baseScale: 1,
        enginePorts: [], preload: false, preserveColor: true, authoredPaint: true,
        collisionSource: 'authoring/models/drover/support/collision.json',
        placeholderVariant: 'atlas-freighter', placeholderScale: 2,
    },
    ironjaw: {
        path: 'assets/models/capital/ironjaw.glb', broadsidePath:'assets/models/turrets/ironjaw-broadside.glb', yaw: -Math.PI / 2, scale: 14, baseScale: 1,
        enginePorts: [], preload: false, preserveColor: true, authoredPaint: true,
        collisionSource: 'authoring/models/ironjaw/support/collision.json',
        placeholderVariant: 'atlas-freighter', placeholderScale: 2,
    },
    ...Object.fromEntries(['siege','picket'].map(variant => [variant, {
        path: 'assets/models/capital/'+variant+'.glb', yaw: -Math.PI/2, scale: variant==='siege'?16:12, baseScale: 1,
        enginePorts: [], preload: false, preserveColor: true, authoredPaint: true,
        collisionSource: 'authoring/models/'+variant+'/support/collision.json',
        placeholderVariant:'atlas-freighter', placeholderScale:2,
    }])),
    barge: {
        path: 'assets/models/capital/barge.glb', yaw: -Math.PI / 2, scale: 14, baseScale: 1,
        enginePorts: [], preload: false, preserveColor: true, authoredPaint: true,
        collisionSource: 'authoring/models/barge/support/collision.json',
        placeholderVariant: 'atlas-freighter', placeholderScale: 2,
    },
    'concord-frigate': {
        path: 'assets/models/capital/concord-frigate.glb', yaw: -Math.PI / 2, scale: 56.5,
        enginePorts: [[0.9975, -0.164375, -0.216875], [0.9975, -0.089375, 0], [0.9975, -0.164375, 0.216875]],
        preload: false, preserveColor: true, placeholderVariant: 'warden', placeholderScale: 10,
        flareSize: 3.4, flareOpacity: 0.2,
    },
    'concord-battleship': {"path":"assets/models/capital/concord-battleship.glb","armamentPaintPath":"assets/models/capital/concord-battleship-armament.glb","yaw":-1.5707963267948966,"scale":565,"enginePorts":[[0.9186068738625113,-0.05027645453810692,0.14330829679965973],[0.9186068738625113,-0.2333288937807083,0.14330829679965973],[0.9186068738625113,-0.05027645453810692,-0.14330829679965973],[0.9186068738625113,-0.2333288937807083,-0.14330829679965973]],"preload":false,"preserveColor":true,"placeholderVariant":"warden","placeholderScale":100,"flareSize":76.76229269594602,"flareOpacity":0.18,"baseScale":1},
    'concord-carrier': {"path":"assets/models/capital/concord-carrier.glb","yaw":-1.5707963267948966,"scale":451.2754,"enginePorts":[[0.926,-0.089,0.171],[0.926,-0.089,-0.171],[0.926,-0.182,0]],"preload":false,"preserveColor":true,"placeholderVariant":"warden","placeholderScale":80,"baseScale":1},
    'concord-cruiser': {
        path: 'assets/models/capital/concord-cruiser.glb', yaw: -Math.PI / 2, scale: 282.0471,
        enginePorts: [[.994,-.173,.176],[.994,.173,.176],[.994,-.173,-.176],[.994,.173,-.176]],
        preload: false, preserveColor: true, placeholderVariant: 'warden', placeholderScale: 50,
        flareSize: 8, flareOpacity: 0.19,
    },
    jackal: {file:'jackal.glb', yaw:Math.PI, scale:1, baseScale:1, flightScale:1.6, preload:false, preserveColor:true, enginePorts:[[-1.647699,0.1378167,-5.4094543],[1.647699,0.1378167,-5.4094543]]},
    maul: {file:'maul.glb', yaw:Math.PI, scale:1, baseScale:1, flightScale:1.6, preload:false, preserveColor:true, enginePorts:[[-1.6487666,-0.7908718,-5.9699755],[-1.6487666,0.5763981,-6.1040215],[1.6487666,-0.7908718,-5.9699755],[1.6487666,0.5763981,-6.1040215]]},
    reaver: {file:'reaver.glb', dorsal:'reaver-dorsal', yaw:Math.PI, scale:1, baseScale:1, flightScale:1.6, preload:false, preserveColor:true, enginePorts:[[-2.0182359,-0.6541868,-6.4372983],[-2.0182359,0.5706736,-6.7156754],[2.0182359,-0.6541868,-6.4372983],[2.0182359,0.5706736,-6.7156754]]},
    longshot: {file:'longshot.glb', offsetCanopy:true, yaw:Math.PI, scale:1, baseScale:1, flightScale:1.6, preload:false, preserveColor:true, authoredPaint:true, enginePorts:[[0.7992415,0,-8.5518818],[-0.1737482,-0.6949926,-7.5788927],[-0.1737482,0.6949926,-7.5788927]]},
};
for(const [id,hull] of Object.entries(FLEET_EQUIPMENT)) {
 const key=hull.variant;const config=GLB_SHIP_CONFIG[key];
 if(config)Object.assign(config,{enginePorts:hull.config.enginePorts,baseScale:hull.config.baseScale??1});
}
