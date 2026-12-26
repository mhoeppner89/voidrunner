// Only load a destination's environment when the pilot visits it.
const orbit=()=>import('./orbitalPortRooms.js');
const ports={
    'meridian-prime':()=>import('./planetPortMeridian.js'),
    'tideglass-cooperative':()=>import('./planetPortTideglass.js'),
    'siltbank-colony':()=>import('./planetPortSiltbank.js'),
    'netloft-workshop':()=>import('./planetPortNetloft.js'),
    'serein-colony':()=>import('./planetPortSerein.js'),
    'crownlight-city':()=>import('./planetPortCrownlight.js'),
    'boreal-boreal':()=>import('./planetPortBoreal.js'),
    haven:()=>import('./acheronPortHaven.js'),
    'league-yard':()=>import('./acheronPortUnity.js'),
    cinderfall:()=>import('./acheronPortCinderfall.js'),
    'gatehouse-twelve':orbit,blackglass:orbit,cinder:orbit,nacre:orbit,shepherd:orbit,
    'argent-argent':orbit,'unmoored-assembly':orbit,'hushstep-torchwell':orbit,
    azure:()=>import('./azureRooms.js'),
    vesper:()=>import('./vesperRooms.js'),
    rook:()=>import('./stationRooms.js'),
    cairn:()=>import('./stationRooms.js')
};

// Shared layouts supply one dispatcher. Individual ports export their
// three generators by room name, and load only their own scenery.
export async function loadPortBuilder(port){
    const kit=await (ports[port]?.()??import('./stockRooms.js'));
    return kit.buildSetSteps??(params=>kit[params.room](params));
}
