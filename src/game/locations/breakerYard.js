import { Euler, Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { seededRandom } from '../random.js';

// A ship caught halfway through being cut up. The two halves of its keel
// come apart at the shear. The last three frames still carry their plating.
export function breakerYard() {
    const boxes=[];
    function section(at,angles) {
        const q=new Quaternion().setFromEuler(new Euler(...angles));
        return (kind,position,size,roll=0,paint=0)=>{
            const center=new Vector3(...position).applyQuaternion(q).add(new Vector3(...at));
            const facing=new Euler().setFromQuaternion(q.clone().multiply(
                new Quaternion().setFromAxisAngle(new Vector3(0,0,1),roll)));
            boxes.push({kind,position:center.toArray(),size,rotation:[facing.x,facing.y,facing.z],paint});
        };
    }
    const stern=section([8,2,238],[.035,.055,-.17]);
    const bow=section([-65,55,-455],[.18,.34,.51]);
    for(const [half,n] of [[stern,4],[bow,3]]){
        const aft=half===stern, length=160*n;
        half('keel',[0,-225,0],[106,47,length-100],0,1);
        for(let i=0;i<n;i++){
            const z=160*(i-(n-1)/2);
            half('rib',[0,-194,z],[268,20,36],0,i%3);
            for(const side of [-1,1]){
                const broken = (side===1 && aft && i===2) || (side===-1 && !aft && i===n-1);
                half('rib',[side*180,-139,z],[160,27,42],side*.785,(i+1)%3);
                if (broken) continue;
                half('rib',[side*237,6,z],[26,189,42],0,i%3);
                if ((i===0 && aft) || (!aft && side===1) || (i===3 && side===-1))
                    half('rib',[side*189,145,z],[145,23,42],-side*.78,2);
                if(!aft || (side===-1 && i<2))
                    half('plate',[side*257,0,z],[14,188,153],0,(i+2)%3);
            }
        }
        // Three parallel tubes below the flight deck. A stalled orange
        // salvage rail on the port side is the longer, sheltered return.
        half('rail',[-255,-80,0],[34,41,length-100],0,2);
        half('rail',[245,-74,-33],[33,35,length-194],0,1);
    }
    const shear=section([410,45,-67],[.1,.42,-.57]);
    shear('plate',[0,0,0],[28,286,369],0,1);
    shear('rail',[-20,-72,0],[38,39,415],0,2);
    shear('rail',[-20,84,0],[38,39,415]);
    const cap=section([-452,95,100],[.25,.84,-.38]);
    cap('keel',[0,0,0],[199,112,212],0,2);
    for(const y of [-82,82])cap('plate',[6,y,0],[210,54,258],0,0);
    // Fanned-out plates and I-beams. The reverse side of the launch lane
    // stays clear for the full fly-in, including a pair of wingmen.
    const rng=seededRandom('keelward-cutting-floor');
    for(let i=0;i<60;i++){
        const side=i%2?1:-1, x=side*(555+rng()*1100), y=rng()*970-520, z=rng()*2230-1460;
        const span=32+100*rng();
        section([x,y,z],[rng()*3,rng()*3,rng()*3])(i%3?'scrap':'rail',[0,0,0],
            i%3?[span*.14,span*.68,span]:[13,14,span*1.35],0,i%3);
    }
    return {boxes, yaw:.48, replacesField:true,
        pilot:[-42,97,826],aim:[32,-18,42],
        front:[[42,17,-148],[-66,40,-184],[53,60,-315],[-13,120,-458]],
        flank:[[-528,333,95],[562,295,242],[-299,512,406],[-162,127,-748]]};
}
