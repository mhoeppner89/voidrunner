import {stationModelId} from './stationTemplates.js';

// Camera offsets as fractions of tracking distance. All motion is relative to
// the actual gate → berth tangent, including the yards facing away from +Z.
// Opening shoulder, height, side at the sill, final shoulder and height,
// launch reveal, and distance at which the whole terminal comes into view.
const paths={
    helix:        [-.86,.24, .12, .78,.20, -.67,5.6],
    rook:         [ .58,.06,-.13,-.45,.14,  .42,4.0],
    haven:        [-.91,.54,-.42,-.75,.28,  .69,4.8],
    'league-yard':[ .76,.38, .20, .84,.32, -.80,4.6],
    cinderfall:   [-.74,.06, .16, .64,.13, -.48,4.4],
    cairn:        [ 1.1,.29, .41, .83,.17, -.88,4.1],
    'gatehouse-twelve':[.31,.63,-.21,-.57,.23,.46,5.7],
    blackglass:   [-.55,.14, .18, .62,.23, -.45,7.6],
    cinder:       [ .95,.45, .29, .90,.29, -.74,4.0],
    nacre:        [-.68,.24,-.26,-.77,.16,  .85,4.2],
    shepherd:     [ .65,.09,-.18,-.56,.18,  .54,5.2],
    argent:       [ .74,.50, .26, .42,.21, -.57,5.6],
    torchwell:    [-.71,.43, .14, .65,.19, -.46,4.6],
    'trade-port': [-.78,.34, .18, .56,.21, -.65,5.1],
    'data-relay': [ .61,.52,-.13,-.46,.31,  .44,6.1],
    refinery:     [-.82,.11, .13, .52,.14, -.84,4.8],
    fortress:     [ .72,.10, .09, .40,.18, -.56,5.2],
    garrison:     [-.43,.57,-.23,-.47,.28,  .55,5.1],
    resort:       [-.94,.39, .31, .76,.20, -.82,4.9],
    shipyard:     [ .63,.36, .12, .38,.26, -.49,5.6],
    biosphere:    [ .66,.57,-.14,-.62,.26,  .61,5.2],
    observatory:  [-.61,.12,-.23,-.50,.17,  .61,6.2],
    gasworks:     [-.51,.56, .12, .62,.27, -.72,5.6],
    quarantine:   [ .82,.13, .23, .62,.27, -.46,5.3],
    stockade:     [-.60,.04,-.10, .49,.15,  .57,5.6],
    'unmoored-concord-carrier':[.44,.36,-.10,-.43,.15,.65,6.4],
};
const mix=(a,b,t)=>a+(b-a)*t;
function smooth(start,end,t){
    const u=Math.min(1,Math.max(0,(t-start)/(end-start)));
    return u*u*(3-2*u);
}
export function approachShot(location){
    const id=stationModelId(location);
    return paths[id]??paths[location.stationTemplate?.slice(8)]??paths['trade-port'];
}

export function frameApproach(shot,t,travel){
    const {angle:p,shipLength:length,point,camera,look,out,right}=shot;
    const near=Math.max(.94,length*1.72);
    let distance,side,lift;
    look.copy(point);
    look.y+=shot.shipHeight*.5;
    if(shot.direction==='entry'){
        // Coast alongside, let the ship run ahead, then catch it under
        // braking. Finish the wide sweep outside the mouth of the hangar.
        const align=smooth(.03,.46,t),settle=smooth(.42,.91,t);
        const wide=Math.max(p[6],length*4.25);
        distance=mix(mix(near*1.67,wide,smooth(0,.35,t)),near,smooth(.33,.79,t));
        side=mix(mix(p[0]*.72,p[2],align),p[3],settle);
        lift=mix(mix(p[1]*.75,shot.cameraElevation,align),p[4],settle);
        if(shot.cliffPort)look.y+=distance*.19*(1-settle);
        else look.y+=distance*.026*(1-settle);
    }else{
        // Launch is filmed from ahead, pulling wide as the ship clears
        // the structure. Keep the entire turn outside the dock throat.
        const reveal=smooth(.54,.97,t);
        distance=near*(1+.58*travel)+travel*1.62;
        side=mix(mix(p[3]*.85,p[2],smooth(.03,.56,t)),p[5],reveal);
        lift=mix(mix(p[4],shot.cameraElevation,travel),p[1]*.83,reveal);
    }
    camera.position.copy(look).addScaledVector(out,distance).addScaledVector(right,distance*side);
    camera.position.y+=distance*lift+(shot.cameraLayout?.lift??.16);
    camera.lookAt(look);
    camera.updateMatrixWorld();
}
