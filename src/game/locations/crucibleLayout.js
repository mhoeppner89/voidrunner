// Local flight coordinates. The two outer galleries peel away from the shaft
// before it opens into the crusher hall, giving each entrance a second route.
export const CRUCIBLE = 'coppercut:crucible';
export const main = [[0,0,1740],[0,0,975],[0,0,460],[0,45,230],[0,65,-240],[65,0,-580],[100,0,-960],[145,0,-1580]];
export const west = [[0,0,1080],[-260,5,850],[-480,30,605],[-465,40,340],[-320,40,125]];
export const east = [[95,0,-980],[330,25,-790],[490,55,-550],[475,60,-315],[325,45,-145]];
// The lower service crossing joins the galleries beneath the cutting faces
// and above the discharge conveyor through its full rotation.
export const galleryBypass=[...west.slice(0,4),[-215,-104,265],[110,-104,40],[310,-104,-160],[410,-56,-235],...east.slice(0,4).reverse()];
export const heads = [[-365,12,95],[365,12,-95]];
export const DRILL={period:12,warning:2,sweep:4,halfHeight:74,halfWidth:7,reach:620};
export const machinery = [
    {name:'Crusher barrel',position:[0,-90,0],size:[158,130,158],rate:.18,drum:true},
    {name:'Feed conveyor',position:[0,125,75],size:[800,14,26],rate:.045},
    {name:'Discharge conveyor',position:[0,-145,-95],size:[720,18,30],rate:-.035},
    ...heads.map((position,i)=>({name:'Drill '+(i+1),position,size:[30,DRILL.halfHeight*2,35]})),
];
const clamp = (n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function bore(x,y,z,chain,radius){
    let best=Infinity;
    for(let i=1;i<chain.length;i++){
        const a=chain[i-1],b=chain[i],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const t=clamp(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz),0,1);
        best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy,z-a[2]-t*dz));
    }
    return best-radius;
}
// Impact bowls are cuts in the outer skin; the flight surface and the
// visible rim share these centres. Keep them away from either bore mouth.
const bowls=[
    [.55,.42,.76,270],[-.60,.12,.80,208],[.62,-.48,.61,138],[-.35,.76,.55,145],
    [.76,.54,.31,182],[.97,-.12,.1,236],[-.82,.54,-.22,218],[-.65,-.67,.31,158],
    [.32,.83,-.44,260],[-.58,.22,-.78,230],[.66,.35,-.65,165],[.38,-.88,-.25,190],
].map(([x,y,z,r])=>{
    const d=Math.hypot(x,y,z),k=1.02/d;
    return [910*x*k,590*y*k,1430*z*k,r];
});
export function rockDistance(x,y,z){
    const skin=(Math.hypot(x/910,y/590,z/1430)-1)*780
        +24*Math.sin(z*.009+x*.004)*Math.cos(y*.011)+19*Math.cos(x*.015+y*.007);
    let crater=230-Math.hypot(x+430,y-350,z-840);
    if(skin>-190)for(const [cx,cy,cz,r] of bowls){
        if(Math.abs(x-cx)<r && Math.abs(y-cy)<r && Math.abs(z-cz)<r)
            crater=Math.max(crater,r-Math.hypot(x-cx,y-cy,z-cz));
    }
    const chamber=(Math.hypot(x/525,y/249,z/475)-1)*300;
    const shaft=bore(x,y,z,main,105+90*clamp((z+400)/900,0,1));
    return Math.max(skin,crater,-Math.min(chamber,shaft,bore(x,y,z,west,110),bore(x,y,z,east,103)));
}
export function beamPhase(time,index){return (time+index*DRILL.period/2)%DRILL.period;}
// Both cutters sweep toward the opposite shaft. Their tips follow an ellipse
// inside the hall, keeping the side passages beyond the cutting face.
export function drillPose(time,index,out){
    const phase=beamPhase(time,index),side=index?-1:1,head=heads[index];
    const angle=side*(.84-1.68*clamp((phase-DRILL.warning)/DRILL.sweep,0,1));
    const dx=side*Math.cos(angle),dz=Math.sin(angle);
    const rx=480,rz=432;
    const a=(dx/rx)**2+(dz/rz)**2,b=head[0]*dx/rx**2+head[2]*dz/rz**2;
    const c=(head[0]/rx)**2+(head[2]/rz)**2-1;
    out.phase=phase;out.dx=dx;out.dz=dz;out.length=Math.min(DRILL.reach,(Math.sqrt(b*b-a*c)-b)/a);
    return out;
}

// Outside the 1,200-unit insertion corridor. Both the scenery and collision
// grid use these positions; the tug hulks are moored, never live traffic.
export const oreHulks=[
    {p:[-578,142,1270],yaw:.46,scale:1.35},
    {p:[493,-88,1320],yaw:-.56,scale:.98},
    {p:[-740,195,1035],yaw:.82,scale:.78},
];
export const piratePad={p:[-234,-171,148],size:[112,6,82]};
export const landingFrame=[[-204,-115],[-204,90],[-128,180],[128,180],[204,90],[204,-115]];
