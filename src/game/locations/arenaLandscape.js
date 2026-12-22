import { Euler,Quaternion,Vector3 } from '../../../vendor/three.module.min.js';
import { LOCATIONS,sunPositionForSystem } from '../data.js';
import { azureDawn, keytail, cinderStrait, lockwheel } from './orbitalSites.js';
import { ternBasin } from './ternBasin.js';
import { breakerYard } from './breakerYard.js';
import { shatteredArray } from './shatteredArray.js';

// Layouts use flight units local to the field, including the moon's tilted
// tangent plane. The renderer and the LAN host use the same poses.
export function landscapePoint(layout, point) {
    return new Vector3(...point).applyQuaternion(layout.rotation).add(layout.origin);
}

function solid(layout,box,index) {
    const {x,y,z}=landscapePoint(layout,box.position);
    const q=new Quaternion().setFromEuler(new Euler(...box.rotation)).premultiply(layout.rotation);
    const [hx,hy,hz]=box.size.map(v=>v/2),radius=Math.hypot(hx,hy,hz);
    const obstacle={id:layout.id+'-frame-'+index,x,y,z,radius,collisionRadius:radius,losRadius:radius,maxReach:radius,shape:'box',
        box:{hx,hy,hz,qx:q.x,qy:q.y,qz:q.z,qw:q.w}};
    if(box.vertices)Object.assign(obstacle,{shape:'wreck-mesh',surfaceOnly:true,minReach:0,meshVerts:box.vertices,meshIndices:box.indices});
    return obstacle;
}

export function arenaLandscape(site) {
    const location=LOCATIONS[site.instanceId];
    let layout;
    switch(site.stage) {
    case 'open':
        // Far traffic is attached to Vesper. Keep open space free of solids
        // and let the normal ahead/flank planner set the encounter distances.
        layout={anchorId:'vesper',origin:new Vector3(...LOCATIONS.vesper.position).add(new Vector3(16000,10800,15200)),
            pilot:[0,0,0],aim:[0,0,-1],front:[],flank:[]};
        break;
    case 'lane':
        layout={boxes:[]};
        for(const z of [35,-490,-1070,-1720,-2450])for(const side of [-1,1])
            layout.boxes.push({position:[side*310,-16,z],rotation:[0,0,-side*.12],size:[29,196,34],side});
        break;
    case 'shell':
        layout={boxes:[
            {position:[2230,87,312],rotation:[0,-.3,-.25],size:[56,186,48]},
            {position:[1825,-87,-492],rotation:[0,.4,.32],size:[68,228,58]},
        ]};
        break;
    case 'dawn': layout=azureDawn(location); break;
    case 'comet': layout=keytail(location); break;
    case 'strait': layout=cinderStrait(); break;
    case 'wheel': layout=lockwheel(); break;
    case 'array':
        layout=shatteredArray();
        break;
    case 'basin':
        layout=ternBasin(location,LOCATIONS[location.parentId],sunPositionForSystem(site.systemId));
        break;
    case 'yard':
        layout=breakerYard();
        break;
    case 'fork':
        layout={pilot:[-378,110,881],aim:[-83,70,133],
            front:[[60,104,144],[72,19,91],[281,87,-344],[328,3,-425]],
            flank:[[15,-640,290],[-707,690,508],[-1010,-505,340]]};
        break;
    case 'kiln':
        // Bring the opening flight up under the breach, clear of the hot rim.
        layout={pilot:[243,358,899],aim:[-125,124,-60],
            front:[[-45,-126,-221],[-146,178,-128],[81,191,-152],[-46,44,-192]],
            flank:[[836,454,65],[-847,488,97],[209,-292,34]]};
        break;
    default: return;
    }
    layout.id=site.instanceId;
    layout.stage=site.stage;
    layout.rotation ??= new Quaternion().setFromEuler(new Euler(0,layout.yaw??0,0));
    layout.origin ??= new Vector3(...location.position);
    layout.obstacles=layout.boxes?.map((box,i)=>solid(layout,box,i))??[];
    if(layout.globe)layout.obstacles.push(...(layout.tiles??[]),layout.globe);
    return layout;
}
