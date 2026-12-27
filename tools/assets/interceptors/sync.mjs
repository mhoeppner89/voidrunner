// Run after baking the final collision meshes. Keep the fixture in unscaled
// GLB coordinates. Flight hardpoints use +Y up, with the nose towards -Z.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import * as T from '../../../vendor/three.module.min.js';
import {buildGlbScene} from '../../../src/game/glbLoader.js';
import {FLEET_EQUIPMENT} from '../../../src/game/fleetEquipmentData.js';
import {FLEET_TURRET_CLEARANCE} from '../../../src/game/fleetTurretClearance.js';
import {SHIP_MOUNT_ANCHORS} from '../../../src/game/shipMounts.js';
import {HULL_HARDPOINTS} from '../../../src/game/outfitting.js';

const sha = data => createHash('sha256').update(data).digest('hex');
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const save = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2)+'\n');
const fleetPath = 'assets/models/fleet-manifest.json';
const equipmentPath = 'src/game/fleetEquipmentData.js';
const manifest = json(fleetPath);
const collisions = json('docs/ship-collision/bake.json');
let equipment = read(equipmentPath);
globalThis.createImageBitmap ??= async () => ({width:1,height:1,close(){}});

const epsilon = 1e-6;
const first = (model, point, direction, distance) =>
    new T.Raycaster(point, direction, epsilon, distance).intersectObject(model, true)[0];

// Use the design stations only to find each nozzle. Fit the centre and
// aperture to the actual lip vertices after export and ray-test the recess.
function measurePorts(model, entry, scale, ports, name) {
    const loki=entry.id==='speedster';
    const yaw=FLEET_EQUIPMENT[entry.id].config.yaw;
    const local=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(0,1,0),-yaw);
    const points=[], outward=local(0,0,1).toArray().map(Math.round),
          axisU=local(-1,0,0).toArray().map(Math.round), axisV=[0,-1,0];
    const axis=new T.Vector3(...outward);
    model.traverse(o=>{
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for(let i=0;i<pos.count;i++) points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
    });

    const apertures = [[0,0]];
    for (const r of [.35,.65]) for(let i=0;i<8;i++) apertures.push([r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4)]);
    const mouths = ports.map(([x,y,z,r],i)=>{
        const expected = local(x,y,z).divideScalar(scale);
        const ring = points.filter(p=>Math.abs(p.dot(axis)-expected.dot(axis))<epsilon &&
            p.distanceTo(expected)<r/scale);
        const mid = new T.Box3().setFromPoints(ring).getCenter(new T.Vector3());
        assert.ok(mid.distanceTo(expected)<epsilon,name+' engine axis '+i);
        const radius = Math.min(...ring.map(p=>p.distanceTo(mid)));
        const angles = new Set(ring.filter(p=>p.distanceTo(mid)<radius+epsilon).map(p=>p.toArray().join(',')));
        assert.equal(angles.size,14);
        const samples = apertures.map(([u,v])=>{
            const point = mid.clone().addScaledVector(new T.Vector3(...axisU), u*radius)
                                     .addScaledVector(new T.Vector3(...axisV), v*radius);
            const hit = first(model,point,axis.clone().negate(),.15);
            assert.ok(hit && hit.distance>epsilon,'Missing nozzle floor');
            assert.ok(!first(model,point,axis,10),`${name} nozzle ${i+1}: blocked exhaust at ${u}, ${v}`);
            return {apertureFraction:[u,v],pointGLB:point.toArray(),outwardClear:true,outwardFirstHit:null,
                    visibleRecessDepth:hit.distance,inwardHitMaterial:hit.object.material.name,recessed:true};
        });
        const depths = samples.map(s=>s.visibleRecessDepth);
        return {name:loki?`Loki ${x>0?'starboard':'port'} ${y>0?'upper':'lower'}`:name+' '+(i+1),center:mid.toArray(),
            outward,axisU,axisV,radiusU:radius,radiusV:radius,minDepth:Math.min(...depths),maxDepth:Math.max(...depths),
            blindFloorDepth:depths[0],apertureSides:angles.size,samplingBasis:{outward,axisU,axisV},
            samples,outwardClear:true,recessVisible:true};
    });
    save('tests/fixtures/current-fleet/engine-openings/'+entry.id+'.json',{
        id:entry.id,glbPath:entry.path,glbSha256:entry.sha256,
        descriptorSha256:sha(read(new URL(name+'.py',import.meta.url))+read(new URL('parts.py',import.meta.url))),
        coordinateFrame:'Unscaled GLB space',epsilon,
        method:'Rays through the aft lip at the centre and eight angles on 35% and 65% of its measured inner radius.',
        mouths,allOutwardClear:true,allRecessesVisible:true
    });
    return mouths.map(({center})=>center.map((v,i)=>v+.012*outward[i]));
}

// Fleet seats are exported at their outer faces. The weapon pivot is
// .59 scaled units above the foot. A drone bay has one common attachment
// for every role, facing down the ship's local Y axis.
function fitEquipment(spec, stations) {
    const seats = [...stations.bases];
    for(const t of spec.turrets){
        const [p,normal]=seats.shift();
        assert.ok(t.normal.every((v,i)=>Math.abs(v-normal[i])<epsilon));t.normal=normal;
        const scale=t.scale*(t.size==='M'?1.3:1);
        t.position=p.map((v,i)=>v+normal[i]*.59*scale);
    }
    assert.equal(seats.length,spec.docks.pdc?.length??0);
    // Both drone types share a flight origin. The longest feet touch the
    // recessed plate and the short ones land on the cradle's outer shoes.
    const height=Math.max(...Object.values(spec.docks).flat().map(d=>d.footOffset));
    for(const [role,docks] of Object.entries(spec.docks)){
        spec.docks[role]=seats.map(([point,normal],index)=>{
            const d=docks.find(d=>d.bay===index+1);
            assert.deepEqual(normal,[0,-1,0]);
            const position=point.map((v,i)=>v+normal[i]*height);
            return {...d,normal,point,position,rotation:[0,0,1,0],bottomDirection:[0,1,0]};
        });
    }
}

// Five-degree grid consumed by clearTurretArc, in the same frame and
// elevation/azimuth order as the other fleet turrets.
function clearanceGrid(model,spec) {
    return spec.turrets.map(t=>{
        const ray=new T.Raycaster(new T.Vector3(...t.position)),grid=[];
        for(let el=-90;el<=90;el+=5)for(let az=-180;az<=180;az+=5){
            const a=az*Math.PI/180,e=el*Math.PI/180;
            ray.ray.direction.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
            const hit=ray.intersectObject(model,true)[0];
            grid.push(hit?Number((hit.distance/spec.extents[2]).toFixed(6)):9999);
        }
        return grid;
    });
}

const fleet=process.argv.includes('--fleet');
const mountPath='src/game/shipMounts.js', clearancePath='src/game/fleetTurretClearance.js';
let mounts=read(mountPath), clearance=read(clearancePath);
const names=fleet?{blade:'victoria',torsas:'freya',astra:'odin',andromeda:'thor',legionary:'tyr',lancer:'artemis'}:
    {scrapper:'balor',speedster:'loki'};
const selected=process.argv.slice(2).filter(s=>!s.startsWith('--'));
for(const id of selected)assert.ok(Object.hasOwn(names,id),'Unknown hull '+id);
for(const [id,name] of Object.entries(names)){
    if(selected.length&&!selected.includes(id))continue;
    const entry = manifest.models.find(m=>m.id===id);
    const bytes = readFileSync(entry.path);
    entry.sha256 = sha(bytes);
    const bake = collisions.find(m=>m.variant===id);
    assert.equal(bake.sha256,entry.sha256,'Stale collision bake for '+id);
    const model = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    model.traverse(o=>{if(o.isMesh)o.material.side=T.DoubleSide;});
    model.updateMatrixWorld(true);
    const old = FLEET_EQUIPMENT[id];
    const next = structuredClone(old);
    next.extents = bake.extent;
    const {config} = next;
    const scale=config.scale*(config.baseScale??1);
    const anchors=structuredClone(SHIP_MOUNT_ANCHORS[id]);
    if(fleet){
        const stations=json('output/five-hulls/'+id+'-stations.json');
        fitEquipment(next,stations);
        const {gun,launcher}=HULL_HARDPOINTS[id].slotCounts;
        assert.equal(stations.guns.length,gun,id+' physical cannon count');
        assert.equal(stations.launchers.length,launcher,id+' physical launcher count');
        const bores=[...stations.guns,...stations.launchers].map(([x,y])=>x+','+y);
        assert.equal(new Set(bores).size,gun+launcher,id+' overlapping bores');
        anchors.guns=stations.guns;
        // Keep the paired launcher slots before Thor's centre tube.
        anchors.launchers=stations.launchers.sort((a,b)=>Math.abs(b[0])-Math.abs(a[0])||a[0]-b[0]);
        anchors.drive=stations.ports.map(([x,y,z])=>[x,y,z]);
        config.enginePorts=measurePorts(model,entry,scale,stations.ports,name);
    }else if(id==='speedster'){
        config.enginePorts=measurePorts(model,entry,config.scale,anchors.drive.map(p=>[...p,.449]),name);
    }
    model.rotation.y = config.yaw;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    if(fleet && next.turrets.length){
        const grids=clearanceGrid(model,next);
        const prior=JSON.stringify(FLEET_TURRET_CLEARANCE[id]);
        assert.ok(clearance.includes(prior));
        clearance=clearance.replace(prior,JSON.stringify(grids));
    }
    for(const kind of ['guns','launchers','drive']){
        const sign=kind==='drive'?1:-1;
        for(const pos of anchors[kind]){
            const p = new T.Vector3(...pos);
            const axis = new T.Vector3(0,0,sign);
            assert.ok(!first(model,p,axis,15),id+' blocked '+kind+' '+pos);
            assert.ok(first(model,p,axis.negate(),kind==='drive'?.5:.15),id+' detached '+kind+' '+pos);
        }
    }
    const oldMounts=JSON.stringify(SHIP_MOUNT_ANCHORS[id]);
    assert.ok(mounts.includes(oldMounts));
    mounts=mounts.replace(oldMounts,JSON.stringify(anchors));
    const before = JSON.stringify(old);
    assert.ok(equipment.includes(before));
    equipment = equipment.replace(before,JSON.stringify(next));
    console.log(id,bake.triangles,'triangles, guns and drives clear');
}
writeFileSync(equipmentPath,equipment);
save(fleetPath,manifest);
if(fleet){
    writeFileSync(mountPath,mounts);
    writeFileSync(clearancePath,clearance);
}
