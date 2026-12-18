// node --import ./tests/helpers/offline-imports.mjs tools/assets/fit-transfer-mounts.mjs
// Measure the shipping GLBs offline. The timetable needs these sockets before
// any station, paint or collision data has been streamed into the renderer.
import {writeFile} from 'node:fs/promises';
import {Box3, Line3, Matrix4, Triangle, Vector3} from 'three';
import {stationModel,modelGeometry} from '../../tests/helpers/station-model.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {stationBerth,stationDockRoute,stationPlayerBerths,stationTrafficBerthCount,
    stationModelOffsetZ,stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';
import {stationRotatePoint} from '../../src/game/stationOrientation.js';
import {addStationDressing} from '../../src/game/stationDressing.js';
import {buildStationCollider,segmentStationHit} from '../../src/game/stationCollision.js';
import {loadStationAssemblyShip} from '../../src/game/render.js';

const v = a => new Vector3(...a);
const up = v([0,1,0]);
const round = a => a.map(n=>+n.toFixed(5));

// Prefer the centre of each plate (the long diagonal of a pair of triangles).
// Keep triangle centres as alternatives when emblems or vents occupy the middle.
function hullFaces(model) {
    const faces=[];
    model.updateMatrixWorld(true);
    model.traverse(o=>{
        if(!o.isMesh || !/armor|hull|frame|gunmetal|metal$|basalt|porcelain|rock|steel|titanium|linen|mechanics|girder/.test(o.material.name))return;
        const {index,attributes:{position}}=o.geometry;
        const point=i=>new Vector3().fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld);
        for(let i=0;i<(index?.count??position.count);i+=3){
            const tri=new Triangle(point(i),point(i+1),point(i+2));
            const area=tri.getArea();
            if(area<45)continue;
            const normal=tri.getNormal(new Vector3());
            const {a,b,c}=tri;
            const edge=[new Line3(a,b),new Line3(a,c),new Line3(b,c)].sort((a,b)=>b.distanceSq()-a.distanceSq())[0];
            const width=area*2/edge.distance();
            if(width<4)continue;
            faces.push({point:edge.getCenter(new Vector3()),normal,width,centered:true},
                {point:tri.getMidpoint(new Vector3()),normal,width,centered:false});
        }
    });
    return faces;
}

// The entire collar must seat flush. Cast at the centre, each edge and each
// corner. A panel must also have room for a service spreader behind the plate.
function solidFoot({point,x,y,normal},hull,radius,checkDepth) {
    for(const i of [0,-radius,radius])for(const j of [0,-radius,radius]){
        const end=point.clone().addScaledVector(x,i).addScaledVector(y,j);
        const start=end.clone().addScaledVector(normal,15);
        const hit=segmentStationHit(start,end.addScaledVector(normal,-1),hull);
        if(!(Math.abs(hit*16-15)<.12))return false;
        // Reject thin sheets and the backs of decorative panels.
        if(checkDepth && segmentStationHit(end,end.clone().addScaledVector(normal,-5),hull,true)!==undefined)return false;
    }
    return true;
}

// Test a continuous swept box against station triangles in the socket frame.
// A centre ray alone misses almost the whole ship on a broadside approach.
function blocked(socket,hull,width,height,from,to){
    const {x,y,normal,point}=socket;
    const frame=new Matrix4().makeBasis(x,y,normal).setPosition(point);
    const box=new Box3(v([-width,-height,from]),v([width,height,to]));
    const world=box.clone().applyMatrix4(frame),inverse=frame.invert();
    const {order,nodes,vertices}=hull,triangle=new Triangle(),bounds=new Box3();
    function visit(node){
        bounds.min.fromArray(node.min);bounds.max.fromArray(node.max);
        if(!bounds.intersectsBox(world))return false;
        if(node.left>=0)return visit(nodes[node.left])||visit(nodes[node.right]);
        for(let i=node.first;i<node.last;i++){
            const start=9*order[i];
            triangle.a.fromArray(vertices,start).applyMatrix4(inverse);
            triangle.b.fromArray(vertices,start+3).applyMatrix4(inverse);
            triangle.c.fromArray(vertices,start+6).applyMatrix4(inverse);
            if(box.intersectsTriangle(triangle))return true;
        }
        return false;
    }
    return visit(nodes[0]);
}

function candidates(port,faces) {
    const {id,position,placement}=port;
    const local=a=>v(stationRotatePoint(id,a.map((n,i)=>n-position[i]),[0,0,0],true));
    const lanes=[];
    const routes=stationPlayerBerths(id,5);
    for(let i=0;i<stationTrafficBerthCount(id);i++)routes.push(stationBerth(id,i,5));
    for(const berth of routes){
        const points=stationDockRoute(berth).map(local);
        for(let i=1;i<points.length;i++){
            const line=new Line3(points[i-1],points[i]);
            for(let d=0;d<line.distance();d+=12)lanes.push(line.at(d/line.distance(),new Vector3()));
            lanes.push(line.end);
        }
    }
    const bodies=Object.values(LOCATIONS).filter(p=>p.systemId===port.systemId && p.kind==='planet' && !p.surfaceHostId)
        .map(p=>({center:local(p.position),radius:p.radius}));
    const rock=placement?.kind==='asteroid-attached' && local(LOCATIONS[placement.anchorId].position).normalize();
    if(id==='blackglass')bodies.push({center:new Vector3(),radius:port.radius*.82});
    const scale=stationVisualSurfaceRadius(id);
    const available=[];
    for(const face of faces){
        const {point,normal,width,centered}=face;
        const radial=point.clone();radial.z-=stationModelOffsetZ(id);
        const reach=radial.length()/scale,alignment=radial.normalize().dot(normal);
        if(alignment<.05 || (rock && normal.dot(rock)>-.08))continue;
        const x=(Math.abs(normal.y)>.999?v([0,0,1]):up.clone()).cross(normal).normalize();
        const y=normal.clone().cross(x);
        const path=new Line3(point,point.clone().addScaledVector(normal,2800));
        const distance=p=>path.closestPointToPoint(p,true,new Vector3()).distanceTo(p);
        if(bodies.some(b=>distance(b.center)<b.radius+135))continue;
        const free=Math.min(...lanes.map(distance));
        if(free<76)continue;
        const score=reach*5+alignment*2+Math.min(width/60,1)-Math.abs(normal.y)*.65+
            Math.min(free/300,1)*.5+(centered ? .45 : 0);
        available.push({...face,x,y,free,score});
    }
    return available;
}

// Half-width of the largest lateral hold or passenger overhang in each lane.
const sweep={cargo:113,passenger:112,tanker:96,capital:80,utility:61};
const output=[];
for(const port of Object.values(LOCATIONS)){
    if(port.kind!=='station'||!port.berthClasses?.some(b=>b!=='pad'))continue;
    const {id}=port;
    const model=stationModel(id,{authored:true});
    const faces=hullFaces(model);
    if(port.stationTemplate)addStationDressing(model,port.faction,0,0,port.stationTemplate,port.systemId);
    if(port.assemblyHull)await loadStationAssemblyShip(model,port,modelGeometry);
    const hull=buildStationCollider(model,[0,0,0]);
    const options=candidates(port,faces),taken=[];
    const types=port.berthClasses.filter(b=>b!=='pad').sort((a,b)=>sweep[b]-sweep[a]);
    const rows=[];
    for(const type of types){
        for(const candidate of options){
            const {point,normal}=candidate;
            candidate.rank=candidate.score;
            for(const other of taken){
                const separation=point.distanceTo(other.point)/stationVisualSurfaceRadius(id);
                const delta=point.clone().sub(other.point);
                if(delta.dot(normal)<-1 || delta.dot(other.normal)>1 || delta.length()<sweep[type]+other.width+12){
                    candidate.rank=-Infinity;break;
                }
                candidate.rank+=Math.min(1.3,separation)*.78-.3*normal.dot(other.normal);
            }
        }
        options.sort((a,b)=>b.rank-a.rank);
        let chosen;
        // Layered armour at a yard or greenhouse can have a second face
        // just inside the first. Keep the same clearance and footprint.
        for(const depth of [true,false]){
            chosen=options.find(o=>Number.isFinite(o.rank)&&o.free>=sweep[type]+25
                && solidFoot(o,hull,port.radius<250?5:7,depth)&&!blocked(o,hull,9,9,1,28)
                && !blocked(o,hull,50,35,17,93)&&!blocked(o,hull,sweep[type],52,34,2700));
            if(chosen)break;
        }
        if(!chosen){
            console.error('No mount',id,type,faces.length,options.length);process.exitCode=1;continue;
        }
        const {point,normal}=chosen;
        taken.push({point,normal,width:sweep[type]});
        const xyz=point.clone();xyz.z-=stationModelOffsetZ(id);
        const socket=round([...xyz.multiplyScalar(100/stationVisualSurfaceRadius(id)).toArray(),...normal.toArray()]);
        rows.push('        '+type+':['+socket.join(', ')+'],');
    }
    console.log(id,rows.join(' ').trim());
    output.push("    '"+id+"': {\n"+rows.join('\n')+'\n    },');
}
if(!process.exitCode)await writeFile('src/game/transferMounts.js',
    '// Generated by tools/assets/fit-transfer-mounts.mjs. Hull contact (normalized station GLB) and outward normal.\n'+
    'export const TRANSFER_MOUNTS = {\n'+output.join('\n')+'\n};\n');
