// Local flight coordinates. The chart fix lies above the north limb of Bellows.
// Each cloud has a permeable ellipsoid around a much smaller collision core.
export const DECK = 'thunderhead-deck';
export const clouds = [
    [-520,35,530,360,360,470], [535,-20,280,365,300,475],
    [-400,35,-360,320,430,440], [660,110,-700,410,510,490],
    [-900,0,-1180,550,450,470], [160,10,-1570,460,380,430],
    [1280,-70,780,490,300,590], [-1320,-45,730,455,350,525],
];
export const strikes = [[-235,65,315],[248,40,120],[-155,95,-540],[337,130,-810]];
export const strikeRadius = 185;
export const lifts = [[-160,0,150,115],[320,0,-580,145]];
export const entry = [0,90,970];
export const contacts = [[-45,85,-110],[160,95,-210],[-145,150,-790]];
export function coreNodes(location) {
    return clouds.map(([x,y,z,rx,ry,rz],i)=>({
        id:DECK+'-core-'+i, fieldId:DECK, position:[location.position[0]+x,location.position[1]+y-40,location.position[2]+z],
        radius:100,scale:[rx*.0036,ry*.005,rz*.0034],rotation:[0,0,0],shape:i%2,
        landmark:true,moving:false,velocity:[0,0,0],rotationSpeed:[0,0,0],
    }));
}
export function densityAt(origin,p) {
    if(!p)return 0;
    const x=(p.x??p[0])-origin[0], y=(p.y??p[1])-origin[1], z=(p.z??p[2])-origin[2];
    let density=0;
    for(const c of clouds){
        const dx=(x-c[0])/c[3],dy=(y-c[1])/c[4],dz=(z-c[2])/c[5];
        density=Math.max(density,1-dx*dx-dy*dy-dz*dz);
    }
    return density;
}
