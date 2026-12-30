// How each port is flown and filmed. Every plan starts from the shared flight
// for its air and replaces only the tracks that give the arrival its own shot.
// side: 1 passes the port on the pilot's left, -1 mirrors flight, camera and
// settlement together, so a mirrored port keeps the same safe lanes.
export const APPROACH={
    // Low along the ore line, with the headframes standing over the hull.
    vesper:{side:1,entry:{
        height:[[0,292],[.16,248],[.32,186],[.46,118],[.58,58],[.68,28],[.78,16.5],[.90,10.4],[1,7.5]],
        rise:[[0,2.7],[.28,1.7],[.52,2.0],[.70,1.5],[.86,1.5],[1,2.5]],
        back:[[0,-6.8],[.20,-4.2],[.38,.6],[.56,4.6],[.78,8.0],[1,9.6]],
        aimRise:[[0,-.45],[.3,-.5],[.52,-.3],[.72,.55],[.88,.35],[1,.05]]}},
    // A wide bank round the lagoon, seen from above the reef.
    azure:{side:-1,entry:{
        turn:[[0,.66],[.26,.80],[.52,.58],[.76,.10],[.88,0],[1,0]],
        rise:[[0,2.7],[.28,1.9],[.52,4.2],[.70,4.5],[.86,2.9],[1,2.5]],
        side:[[0,5.4],[.30,8.2],[.52,7.6],[.74,5.6],[1,4.6]],
        aimRise:[[0,-.45],[.3,-.5],[.52,-.2],[.74,-.1],[1,.05]]}},
    // Under the skybridge, down the open avenue.
    'meridian-prime':{side:1,entry:{
        rise:[[0,2.7],[.28,1.7],[.52,2.6],[.72,2.2],[.86,1.5],[1,2.6]],
        back:[[0,-6.8],[.20,-4.2],[.38,.6],[.56,5.4],[.74,9.2],[1,9.8]],
        side:[[0,5.4],[.30,8.2],[.52,7.4],[.74,4.4],[1,4.2]],
        aimRise:[[0,-.45],[.3,-.5],[.52,-.35],[.74,.35],[.88,.3],[1,-.1]]}},
    // Abeam the hull for most of the final, so the cooling shells slide past.
    'serein-colony':{side:1,entry:{
        side:[[0,5.4],[.30,8.2],[.52,9.6],[.76,9.4],[.90,7.0],[1,5.0]],
        back:[[0,-6.8],[.20,-4.6],[.38,-1.2],[.60,1.2],[.78,3.6],[.90,7.0],[1,9.2]],
        rise:[[0,2.7],[.28,1.7],[.52,1.8],[.76,1.4],[1,2.5]],
        aimRise:[[0,-.45],[.3,-.5],[.52,-.2],[.76,.5],[1,.05]],
        aimBack:[[0,1.1],[.35,.9],[.6,-.4],[.8,-1.2],[1,-1.8]]}},
    // Between the two gate towers, over the viaduct and the harbour.
    'crownlight-city':{side:-1,entry:{
        height:[[0,292],[.16,248],[.32,186],[.46,122],[.58,68],[.68,38],[.78,22.5],[.90,11.8],[1,7.5]],
        back:[[0,-6.8],[.20,-4.2],[.38,.6],[.56,5.6],[.78,10.2],[1,9.6]],
        side:[[0,5.4],[.30,8.2],[.52,7.6],[.74,4.2],[.88,4.0],[1,4.8]],
        rise:[[0,2.7],[.26,4.6],[.50,4.4],[.76,2.6],[1,2.5]],
        aimRise:[[0,-.45],[.3,-.5],[.52,-.35],[.78,.3],[1,0]]}},
    // Out of the ground blizzard with the flare stacks already burning.
    'boreal-boreal':{side:-1,entry:{
        height:[[0,276],[.18,226],[.36,150],[.52,82],[.66,37],[.78,19],[.90,11],[1,7.5]],
        rise:[[0,2.4],[.30,.7],[.55,1.5],[.78,1.3],[1,2.4]],
        aimRise:[[0,-.45],[.3,-.5],[.55,0],[.78,.6],[1,.1]]}},
    // High over the mirror field, then down to the dark basin floor.
    'tideglass-cooperative':{side:1,entry:{
        rise:[[0,3.3],[.30,3.0],[.58,4.6],[.76,3.9],[1,2.5]],
        side:[[0,6.4],[.26,8.2],[.55,8.4],[.78,6.4],[1,4.9]],
        aimRise:[[0,-.55],[.5,-.35],[.8,.1],[1,.1]]}},
    // Along the container yard, abeam the travelling crane.
    'siltbank-colony':{side:-1,entry:{
        height:[[0,268],[.18,214],[.36,142],[.52,78],[.66,36],[.78,18.5],[.90,10.8],[1,7.5]],
        side:[[0,6.4],[.26,8.2],[.55,9.0],[.78,8.2],[1,5.0]],
        back:[[0,-5.6],[.22,-2.6],[.44,.8],[.64,3.4],[.82,6.2],[1,9.4]],
        rise:[[0,3.3],[.26,5.0],[.50,3.8],[.64,2.2],[.80,1.6],[1,2.5]],
        aimRise:[[0,-.55],[.5,-.35],[.8,.45],[1,.1]]}},
    // Beneath the hanging nets, between the two masts that carry them.
    'netloft-workshop':{side:1,entry:{
        side:[[0,6.4],[.26,8.2],[.55,7.4],[.76,4.8],[1,4.6]],
        back:[[0,-5.6],[.22,-2.6],[.44,2.4],[.64,6.8],[.82,9.6],[1,9.8]],
        rise:[[0,3.3],[.30,2.8],[.60,2.6],[.80,1.7],[1,2.4]],
        aimRise:[[0,-.55],[.5,-.35],[.8,.45],[1,.1]]}},
};
const STANDARD={side:1};
export const approachOf=id=>APPROACH[id]??STANDARD;
