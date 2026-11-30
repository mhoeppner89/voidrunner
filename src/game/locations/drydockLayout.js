export const DRYDOCK = 'keelworks:battleship-berth';
export const staging = {
    pilot:[760,300,1340], aim:[0,20,60],
    stern:[[-40,65,880],[80,40,965],[150,70,830]],
    overhead:[[205,650,530],[95,730,660],[-105,570,580]],
};

export function dockPortals(origin){
    const chains=[];
    for(const x of [-223,223,0]){
        const chain=[];
        for(let z=x===0?-90:-900;z<=950;z+=110)chain.push([x,25,z]);
        chains.push(chain);
    }
    for(const z of [-92,140,372,604])chains.push([[-430,31,z],[-220,31,z],[0,31,z],[220,31,z],[430,31,z]]);
    return chains.map(chain=>chain.map(p=>p.map((v,i)=>v+origin[i])));
}
