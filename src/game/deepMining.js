import {LOCATIONS} from './data.js';
import {SHARDBELT_PASSAGES, shardbeltSolidDistance} from './asteroidFieldLayout.js';
import {randomBetween, randomInt, seededRandom} from './random.js';
import {CRUCIBLE} from './locations/crucibleLayout.js';

const ICE = 'keelworks:outer-ice-belt';
const KESTREL = 'kestrel-gap:kestrel-belt';
const noDeposits = Object.freeze([]);
const deposits = new WeakMap();

// The collision and render lists include the walls. Only the small outcrops
// are selectable, and the drone controller must see stable array identity.
export function miningNodes(session) {
    if (session.activeInstanceId === 'shardbelt') return session.asteroids ?? noDeposits;
    return deposits.get(session.regionalFields?.get(session.activeInstanceId)) ?? noDeposits;
}

const distanceSq = (a,b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
function segmentDistanceSq(p,a,b) {
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2];
    const t=Math.max(0, Math.min(1, ((p[0]-a[0])*x+(p[1]-a[1])*y+(p[2]-a[2])*z)/(x*x+y*y+z*z)));
    return (p[0]-a[0]-t*x)**2 + (p[1]-a[1]-t*y)**2 + (p[2]-a[2]-t*z)**2;
}

// The first claim sits near the rim, about a thousand kilometres along
// from the Vesper buoy. Select once at the board, before the field is active.
export function crownTrainingDeposit(nodes,entry) {
    const origin=LOCATIONS.shardbelt.position, rim=Math.sqrt(distanceSq(entry,origin));
    let best,score=Infinity;
    for(const node of nodes){
        if(node.moving || node.remaining<=0 || node.richGold || node.resource!=='ore')continue;
        const end=node.position,range=Math.sqrt(distanceSq(entry,end));
        const fit=Math.abs(range-1000)+.35*Math.abs(Math.sqrt(distanceSq(end,origin))-rim);
        if(fit>=score)continue;
        if(nodes.some(o=>o!==node && segmentDistanceSq(o.position,entry,end)<(o.radius*Math.max(...o.scale)+28)**2))continue;
        const steps=Math.ceil(range/24);
        let clear=true;
        for(let i=1;i<steps;i++){
            const t=i/steps;
            if(shardbeltSolidDistance(entry[0]+(end[0]-entry[0])*t-origin[0],
                entry[1]+(end[1]-entry[1])*t-origin[1],entry[2]+(end[2]-entry[2])*t-origin[2],38)<38){
                clear=false;break;
            }
        }
        if(clear){score=fit;best=node;}
    }
    return best;
}

// Prospect from the bores, looking out into the fractures. Test a straight
// run to the near face with room to brake, rather than rewarding a rock
// behind a wall. Never use remaining stock to choose a seam on reload.
const stations = SHARDBELT_PASSAGES.flatMap(p => p.points.filter(v => Math.hypot(...v)<950));
export function prospectCrown(nodes,seed) {
    const origin=LOCATIONS.shardbelt.position, rng=seededRandom(seed+':crown-veins');
    const selected=[];
    for (const n of nodes) {
        if (n.moving || n.radius < 12 || distanceSq(n.position,origin)>900**2 ||
            selected.some(other=>distanceSq(other.position,n.position)<380**2)) continue;
        const end=n.position.map((v,i)=>v-origin[i]);
        let start=stations[0];
        for (const p of stations) if (distanceSq(p,end)<distanceSq(start,end)) start=p;
        const length=Math.sqrt(distanceSq(start,end));
        if (length>400) continue;
        const steps=Math.ceil(length/24);
        let clear=true;
        for (let j=1;j<steps;j++) {
            const t=j/steps;
            if (shardbeltSolidDistance(start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t,
                start[2]+(end[2]-start[2])*t,38)<38) { clear=false; break; }
        }
        if (!clear) continue;
        const entry=start.map((v,i)=>v+origin[i]);
        if (nodes.some(o=>o!==n && segmentDistanceSq(o.position,entry,n.position)<(o.radius*Math.max(...o.scale)+28)**2)) continue;
        n.richGold=randomInt(rng,3,5);
        selected.push(n);
        if (selected.length===4) break;
    }
    return nodes;
}

// Centreline and radial exits are kept open even when the seed puts a
// scatter rock across a buoy. The two mine galleries have their own route.
export const REGIONAL_MINING_EXITS = Object.freeze({
    [CRUCIBLE]:[[0,0,3200],[300,180,-3130]],
    [ICE]:[[0,80,4400],[-2890,680,-2960]],
    [KESTREL]:[[0,0,4000],[2580,-540,-2760]],
});
export function buildMiningField(location, nodes, seed, world) {
    const {id,position:origin,radius}=location;
    if (!world || !Object.hasOwn(REGIONAL_MINING_EXITS,id)) return nodes;
    const rng=seededRandom(seed+':tailings:'+id);
    const [,hidden]=REGIONAL_MINING_EXITS[id], outer=hidden.map(v=>v*2);
    const inner=hidden.map(v=>v*.8);
    const localToWorld=p=>p.map((v,i)=>v+origin[i]);
    const mineable=[];
    const rock=(name,p,r,scale,rotation,landmark=true)=>{
        const node={id:id+'-'+name,fieldId:id,position:localToWorld(p),radius:r,scale,rotation,
            shape:randomInt(rng,0,3),velocity:[0,0,0],rotationSpeed:[0,0,0],moving:false,landmark};
        nodes.push(node);
        return node;
    };
    // These outcrops are independent of the number and order of wall rocks.
    // Avoid colons in their IDs: a drone cargo key ends with ":<deposit id>".
    const vein=(name,p,r,gold=0)=>{
        const key=location.id.split(':')[1]+'-vein-'+name, roll=seededRandom(seed+':'+key);
        const n=rock(name,p,r,[1,.92,1.08],[roll(),roll(),roll()]);
        const stock=randomInt(roll, gold ? 5 : 3, gold ? 8 : 6);
        Object.assign(n,{id:key,resource:'ore',scanned:world.scannedNodes?.includes(key) ?? false,
            remaining:Math.ceil(Math.max(0,world.depletedAsteroids?.[key] ?? stock))});
        if (gold) n.richGold=gold+randomInt(roll,0,1);
        mineable.push(n);
    };
    const scatterCount=nodes.length;
    if (id===CRUCIBLE) {
        // Spoil stacks descend like quarry benches on either side of the
        // working mine. Leave the insertion, vent and machinery untouched.
        for (const side of [-1,1]) for (let i=0;i<8;i++) {
            const z=3610-i*870, x=side*(1450+260*Math.cos(i*.83)), y=side*180-i*52;
            for (let step=0;step<3;step++)
                rock('bench-'+side+'-'+i+'-'+step,[x+side*step*355,y+step*315,z-step*90],
                    340,[1.36,.74,1.78],[.08*Math.sin(i),side*.17,.08*side]);
        }
        vein('tip',[570,-40,3000],50);
        vein('slag',[-625,125,-2300],48);
        // Small nodes tucked high against the outer wall of each gallery.
        vein('west',[-532,65,557],20,4);
        vein('east',[536,91,-500],18,5);
    } else if (id===ICE) {
        // Overlapping floes rise as the pilot follows the slot north.
        // Alternating gaps open into the upper and lower shelf.
        for (let i=0;i<11;i++) {
            const z=4950-i*990, y=380*Math.sin(i*.68);
            for (const side of [-1,1]) {
                const x=side*(1280+260*Math.sin(i*.88));
                for (const tier of [-1,1]) {
                    if ((i+(side+tier)*2)%5===0) continue;
                    rock('shelf-'+i+'-'+side+'-'+tier,[x,y+tier*770,z+side*125],
                        390,[2.05,.4,1.84],[.12*Math.sin(i),side*.24,.18*side*tier]);
                }
                if (i%2===(side>0?1:0))
                    rock('fin-'+i,[x*.75,y,z],380,[.48,2.13,.94],[.13,side*.26,side*.19]);
            }
        }
        vein('lip',[440,180,3600],60);
        vein('rift',[-470,180,1840],45,3);
        vein('underhang',[515,-375,115],56,4);
        vein('frost',[-465,250,-2080],50,3);
        vein('tail',[430,-80,-4270],55);
    } else {
        // Two broken, opposing arcs wind around the z axis. The low exit
        // slips between their ends. A pilot can cross the eye or climb
        // through a gap to change sides behind the next buttress.
        for (let i=0;i<31;i++) {
            const a=i*.34, z=4650-310*i;
            for (const side of [-1,1]) {
                if ((i+side*3)%10===0) continue;
                const d=side*(1220+210*Math.cos(i*.49));
                rock('arch-'+i+'-'+side,[d*Math.cos(a),d*Math.sin(a),z],375,
                    [.81,1.79,1.22],[.48*side,.08*Math.sin(i),a]);
            }
        }
        vein('perch',[425,260,3150],48);
        vein('split',[-450,-420,1770],52,3);
        vein('eye',[295,-540,-60],65,4);
        vein('talon',[430,320,-1640],50,4);
        vein('spur',[-480,100,-3420],54);
    }
    // Reserve a continuous fly-through and a sheltered work area at every
    // seam. Retain all the original scatter IDs on the outside shoulders.
    for (let i=0;i<scatterCount;i++) {
        const node=nodes[i], p=node.position.map((v,k)=>v-origin[k]);
        const reach=node.radius*Math.max(...node.scale)*1.05;
        if (Math.hypot(p[0],p[1])>reach+1050 && segmentDistanceSq(p,inner,outer)>(reach+300)**2 &&
            Math.hypot(...p)+reach<radius-100) continue;
        const side=p[0]<0?-1:1;
        node.position=localToWorld([side*randomBetween(rng,2600,radius*.68),
            randomBetween(rng,-1650,1650),randomBetween(rng,-1700,1700)]);
    }
    deposits.set(nodes,mineable);
    return nodes;
}
