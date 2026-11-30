// Local flight coordinates. The chart fix lies above the north limb of Bellows.
// Each cloud has a permeable ellipsoid around a much smaller collision core.
export const DECK = 'thunderhead-deck';
export const clouds = [
    // Windward ridge: three shoulders divide two ascending cuts. The middle
    // tower connects the two walls above the low western throat.
    [-745,45,300,490,410,315], [-140,135,280,280,420,275],
    [445,60,180,360,350,380], [850,95,-265,420,460,410],
    [-560,110,-270,365,360,340], [-70,280,-90,390,155,360],
    // The lee spur and the low banks put cover along the battery approach.
    [160,35,-605,290,300,350], [-820,-125,830,400,165,395],
    [75,-115,745,380,195,340], [-245,-95,-830,380,200,320],
    [980,-135,645,330,185,385], [-1040,85,-960,420,430,330],
    [-290,-30,705,260,230,245], [505,10,-820,325,255,255],
];
export const lifts = [[-400,0,320,118],[185,0,95,118]];
export const entry = [0,90,960];
export const contacts = [[190,140,-330],[245,70,275],[-370,10,295]];
export const canyonRoutes = [
    [entry,[-400,60,320],[-290,10,-70],[-220,10,-280],contacts[0]],
    [entry,[235,20,410],[185,30,95],[95,65,-80],contacts[0]],
];
export const reinforcements = [[-580,40,-680],[620,70,-680],[-615,60,55]];
// Base centre, ellipse radii, drift amplitudes and phase. The cells move
// independently of the solid ridge and of the positions their bolts mark.
export const cells = [
    [-290,405,555,510,285,225,.1],[285,-105,560,570,230,285,2.4],
    [-200,-655,540,505,360,190,4.2],
];
export const strikeRadius=75;
export function cellPosition(cell,time,out){
    out[0]=cell[0]+cell[4]*Math.sin(time*.039+cell[6]);
    out[1]=100;
    out[2]=cell[1]+cell[5]*Math.cos(time*.049+cell[6]);
    return out;
}
// Wind spreads and shears the rain curtain under each charged cell.
export function setCurtain(cell,time,out){
    cellPosition(cell,time,out);
    const shear=Math.sin(.24*time+cell[6])*.09;
    out[3]=cell[2]*(.49+shear);out[4]=215;out[5]=cell[3]*(.49-shear);
    return out;
}
export function coreNodes(location) {
    return clouds.map(([x,y,z,rx,ry,rz],i)=>({
        id:DECK+'-core-'+i, fieldId:DECK, position:[location.position[0]+x,location.position[1]+y-40,location.position[2]+z],
        radius:100,scale:[rx*.0036,ry*.005,rz*.0034],rotation:[0,0,0],shape:i%2,
        landmark:true,moving:false,velocity:[0,0,0],rotationSpeed:[0,0,0],
    }));
}
export function densityAt(origin,p,banks=clouds) {
    if(!p)return 0;
    const x=(p.x??p[0])-origin[0], y=(p.y??p[1])-origin[1], z=(p.z??p[2])-origin[2];
    let density=0;
    for(const c of banks){
        const dx=(x-c[0])/c[3],dy=(y-c[1])/c[4],dz=(z-c[2])/c[5];
        density=Math.max(density,1-dx*dx-dy*dy-dz*dz);
    }
    return density;
}

// An unobstructed view survives at visual gun range. Beyond it, a deep
// endpoint or a long chord through the densest part of a bank hides the ship.
export function cloudHides(origin,a,b,banks=clouds){
    const x=(a.x??a[0])-origin[0],y=(a.y??a[1])-origin[1],z=(a.z??a[2])-origin[2];
    const dx=(b.x??b[0])-origin[0]-x,dy=(b.y??b[1])-origin[1]-y,dz=(b.z??b[2])-origin[2]-z;
    const lengthSq=dx*dx+dy*dy+dz*dz;
    if(lengthSq<=300**2)return false;
    for(const c of banks){
        const ax=(x-c[0])/c[3],ay=(y-c[1])/c[4],az=(z-c[2])/c[5];
        const vx=dx/c[3],vy=dy/c[4],vz=dz/c[5];
        const start=ax*ax+ay*ay+az*az-.65,end=(ax+vx)**2+(ay+vy)**2+(az+vz)**2-.65;
        if(start<=0||end<=0)return true;
        const dot=ax*vx+ay*vy+az*vz,speed=vx*vx+vy*vy+vz*vz;
        if(dot>=0||-dot>=speed)continue;
        const disc=dot*dot-speed*start;
        if(disc>0&&4*disc*lengthSq>150**2*speed*speed)return true;
    }
    return false;
}
