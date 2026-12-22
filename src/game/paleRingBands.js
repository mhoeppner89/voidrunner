// Face-on optical depth, in Cantle's orbital coordinates. The fine structure
// rides on the same broad A/B bands that place the flyable arc's solid ice.
export function paleRingDepth(u) {
    if (u <= 0 || u >= 1) return 0;
    const window = (x, width) => Math.min(1, Math.max(0, x / width));
    const belt = (start, end, soft) => window(u-start,soft)*window(end-u,soft);
    const strands = .68 + .18*Math.cos(172*u) + .09*Math.cos(617*u) + .05*Math.sin(1381*u);
    const dense = .28*belt(.012,.28,.05) + 1.65*belt(.283,.613,.015)
        + 1.03*belt(.654,.963,.017) + .26*belt(.97,.997,.008);
    return dense*strands*(1-.98*belt(.752,.78,.004))*(1-.94*belt(.896,.91,.003));
}
export const paleRingInnerRadius = host => host.radius * 1.24;

export function paleIceBergs(location, host, rng) {
    const inner = paleRingInnerRadius(host), width = location.ringOuterRadius-inner;
    const rocks = [];
    function berg(radialOffset, along, height, radius, landmark, shape = rocks.length % 4) {
        const orbit = location.orbitRadius+radialOffset;
        const x = Math.sqrt(orbit*orbit-along*along);
        rocks.push({
            id: 'pale-rings-asteroid-'+rocks.length, fieldId:location.id,
            position:[host.position[0]+x,location.position[1]+height,host.position[2]+along],
            radius, scale:[1.05+rng()*.52,.45+rng()*.52,.82+rng()*.52],
            rotation:[(rng()-.5)*.8,rng()*Math.PI,(rng()-.5)*.8],
            shape,landmark,moving:false,velocity:[0,0,0],rotationSpeed:[0,0,0],
        });
    }
    // A fractured outer ridge flanks the level-eight climb, with an open
    // slot between the near pair and a taller shoulder beyond the first turn.
    for(const [x,z,y,r,shape] of [[1690,-640,55,94,4],[1820,-790,-18,53,1],[2540,-970,44,124,5],
        [2660,-1190,-54,63,0],[960,340,65,112,6],[870,475,-36,58,2],[-1530,-830,28,138,5]]) berg(x,z,y,r,true,shape);
    while(rocks.length<103) {
        const radial=(rng()-.5)*location.radius*1.8, along=(rng()-.5)*location.radius*1.95;
        const u=(location.orbitRadius+radial-inner)/width;
        // Reserve the central 240 units of the outer division as a reliable
        // crossing. Its shoulders can still carry smaller ice and frost.
        if(Math.hypot(radial,along)>location.radius*.96 || rng()*1.35>paleRingDepth(u))continue;
        const shoulder=Math.abs(u-.766)<.014 ? radial+Math.sign(u-.766)*.02*width : radial;
        const radius=18+43*rng()**2;
        const height=(rng()-rng())*190;
        berg(shoulder,along,height,radius,false);
    }
    // Four outer fragments drift along the belt. Keep their upload separate
    // from the fixed ridge and let the field grid refresh only these entries.
    for(const rock of rocks.slice(-4)) {
        rock.moving=true;
        rock.shape=1;
        rock.driftOrigin=rock.position[2];
        rock.driftPhase=0;
        rock.rotationSpeed[1]=.004;
    }
    return rocks;
}

// Distances run from the inner edge to the original charted outer radius.
// Leave room for Lock and Cinderice beyond the last strands.
export const orbitalBands = {
    'pale-rings': {depth:paleRingDepth, shade:[.35,.61,.77], light:[.83,.94,1], mist:[.19,.34,.45]},
    'breakwater:palisade-rings': {
        shade:[.39,.27,.18], light:[1,.87,.61], mist:[.38,.29,.19],
        depth:u=>ringlets(u,1.3)*(.36*belt(u,.04,.32,.045)+.98*belt(u,.34,.55,.013)
            +1.75*belt(u,.61,.82,.012)+.67*belt(u,.834,.965,.018))*(1-.94*belt(u,.708,.723,.003)),
    },
    'braidwater:the-braids': {
        shade:[.14,.36,.63], light:[.63,.93,1], mist:[.12,.31,.47], tilt:.007,
        depth:u=>ringlets(u,.76)*(.26*belt(u,.08,.19,.04)+1.55*belt(u,.26,.42,.025)
            +1.36*belt(u,.675,.837,.025)+.45*belt(u,.85,.904,.014)),
    },
    'ringflame:crucible-rings': {
        shade:[.36,.08,.046], light:[1,.48,.21], mist:[.41,.138,.05],
        depth:u=>ringlets(u,1)*(.78*belt(u,.026,.29,.07)+1.26*belt(u,.305,.71,.04)
            +1.12*belt(u,.77,.953,.017))*(1-.85*belt(u,.49,.508,.003)),
    },
};
function belt(u,start,end,width){
    return Math.max(0,Math.min(1,(u-start)/width,(end-u)/width));
}
function ringlets(u,frequency){
    const t=u*frequency;
    return .69+.16*Math.cos(154*t)+.1*Math.cos(527*t)+.05*Math.sin(1319*t);
}
