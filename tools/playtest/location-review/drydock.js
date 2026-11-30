import {makeSiteCamera} from './site-camera.js';

export const views={
    approach:[[1150,660,1340],[0,20,25]], exterior:[[725,405,850],[0,0,-45]],
    gallery:[[590,95,665],[308,55,216]], galleryEnd:[[420,60,35],[300,45,-325]],
    ribs:[[12,27,742],[-23,13,-115]], ribsEnd:[[-16,22,-65],[-78,3,-250]],
    keel:[[50,-137,820],[0,-95,50]], keelEnd:[[-20,-143,-350],[65,-76,-550]],
    crane:[[223,228,655],[80,210,232]], craneEnd:[[201,208,-195],[-85,233,-465]],
    plated:[[477,104,356],[315,78,220]], open:[[482,87,126],[315,57,0]],
    sodium:[[266,225,467],[188,213,325]], shadow:[[28,-146,459],[6,-92,95]],
    ribMaze:[[-88,13,456],[22,27,115]], bridge:[[176,291,525],[82,260,375]],
    bow:[[219,103,-575],[38,76,-367]], engines:[[-325,-82,468],[-245,-108,381]],
    port:[[-725,420,290],[900,-4,-260]],
};
export const paths={'Approach':['approach','exterior'],'Middle galleries and armour plates':['gallery','galleryEnd'],
    'Through the rib section':['ribs','ribsEnd'],'Under the keel':['keel','keelEnd'],'Floodlit crane lane':['crane','craneEnd'],
    'Armour to open lattice':['plated','open'],'Pressure bulkhead and bridge':['bow','bow'],
    'Twinlift port across the yard':['port','port'],'Engine delivery':['engines','engines']};

// Complete both the approach and its decaying drop pulse using ordinary
// simulation ticks, before freezing the camera for an art photograph.
export function settleArrival(s){
    for(let i=0;i<600 && (s.deploymentActive() || s.hyperdriveFxState().fx!=='none');i++)s.updateSimulation(1/60,{});
    s.snapshotInterpolationState();s.syncRender(0,performance.now());
    if(s.deploymentActive()||s.hyperdriveFxState().fx!=='none'||s.renderer.hyperdriveFxRoot.visible)
        throw Error('Construction berth capture is still in the arrival effect');
}
export const makeCamera=session=>makeSiteCamera(session,'keelworks:battleship-berth',views);
