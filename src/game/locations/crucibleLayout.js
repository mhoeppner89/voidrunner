// Local flight coordinates. The two outer galleries peel away from the shaft
// before it opens into the crusher hall, giving each entrance a second route.
export const CRUCIBLE = 'coppercut:crucible';
export const main = [[0,0,1740],[0,0,975],[0,0,460],[0,45,230],[0,65,-240],[65,0,-580],[100,0,-960],[145,0,-1580]];
export const west = [[0,0,1080],[-260,5,850],[-480,30,605],[-465,40,340],[-320,40,125]];
export const east = [[95,0,-980],[330,25,-790],[490,55,-550],[475,60,-315],[325,45,-145]];
export const heads = [[-385,24,90],[385,-38,-120]];
export const machinery = [
    {name:'Crusher barrel',position:[0,-90,0],size:[158,130,158],rate:.18,drum:true},
    {name:'Feed conveyor',position:[0,125,75],size:[800,14,26],rate:.045},
    {name:'Discharge conveyor',position:[0,-145,-95],size:[720,18,30],rate:-.035},
    ...heads.map((position,i)=>({name:'Drill '+(i+1),position,size:[40,30,40]})),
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
export function rockDistance(x,y,z){
    const skin=(Math.hypot(x/910,y/590,z/1430)-1)*780
        +24*Math.sin(z*.009+x*.004)*Math.cos(y*.011)+19*Math.cos(x*.015+y*.007);
    const crater=230-Math.hypot(x+430,y-350,z-840);
    const chamber=(Math.hypot(x/525,y/249,z/475)-1)*300;
    const shaft=bore(x,y,z,main,105+90*clamp((z+400)/900,0,1));
    return Math.max(skin,crater,-Math.min(chamber,shaft,bore(x,y,z,west,110),bore(x,y,z,east,103)));
}
export function beamPhase(time,index){return (time+index*6)%14;}
export function beamAngle(phase){return -.39+.78*clamp((phase-2)/3,0,1);}
