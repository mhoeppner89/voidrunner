import * as THREE from 'three';
import { addStationRadar } from './stationRadar.js';
import { STATION_TEMPLATES } from './stationTemplates.js';
import { STATION_OCCUPANTS } from './stationOccupants.js';
import { addStationWorksites } from './stationWorksites.js';

// Dock lanes use the same author coordinates and export radius as station builders.
import { STATION_DOCKS as DOCKS } from './stationDocks.js';

export function addStationActivity(station, id) {
    const root = new THREE.Group();
    root.name = 'station-activity';
    const spec = DOCKS[id];
    const lanes = [];
    const lifts = [];
    const welds = [];
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const phase = [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) * .17;
    const bays = STATION_TEMPLATES[id]?.bays;
    const count = bays ? bays.length-1 : spec?.lanes.length;
    if (count) {
        // Guide lamps and the low inspection carriages share a single draw.
        // Legacy decks use Blender Z-up. Template bay zero belongs to the pilot.
        const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(),
            new THREE.MeshBasicMaterial(), count * 2 * (6 + 4));
        lights.name = 'Sequential docking lane lights';
        const scale = 100 / (spec?.radius ?? 100);
        let index = 0;
        for (let i=0; i<count; i++) {
            const bay = bays?.[i+1];
            const [x,y,z,w,d] = spec?.lanes[i] ?? [];
            const width = bay ? bay.width*.8 : w*scale;
            const length = bay ? bay.depth*.86 : d*scale;
            const frame = new THREE.Matrix4();
            if (bay) {
                frame.makeRotationY(Math.atan2(bay.outward[0],bay.outward[2]));
                frame.setPosition(bay.position[0]-bay.outward[0]*length*.54, bay.position[1],
                    bay.position[2]-bay.outward[2]*length*.54);
            } else frame.makeTranslation(x*scale,z*scale,-y*scale);
            const start = index;
            for (let step=0; step<6; step++) for (const side of [-1,1]) {
                matrix.makeScale(length*.032,length*.012,length*.113);
                matrix.setPosition(side*width*.5,length*.004,length*(.42-step/6)).premultiply(frame);
                lights.setMatrixAt(index++,matrix);
            }
            // Keep the scanner below the 1.75 m clearance even at large ports.
            const height = Math.min(length*.065,1/station.scale.x);
            const cars = [];
            for (const side of [-1,1]) {
                const rail = side*width*.42;
                for (const [tint,offset,w,h,d] of [
                    [0x273342,0,.063,.24,1],[0xad6d22,0,.08,.70,.19],
                    [0x485768,0,.05,.92,.11],[0xffcc66,.012,.034,1,.047],
                ]) {
                    matrix.makeScale(length*w,height*h,length*d);
                    matrix.setPosition(rail,height*h*.5,offset*length).premultiply(frame);
                    lights.setMatrixAt(index,matrix);
                    lights.setColorAt(index,color.setHex(tint));
                    if (d<1) cars.push({index,base:matrix.clone()});
                    index++;
                }
            }
            lanes.push({start,cars,travel:new THREE.Vector3(0,0,length*.75).applyMatrix3(
                new THREE.Matrix3().setFromMatrix4(frame)),position:0});
        }
        root.add(lights);
        root.userData.laneLights = lights;
    }
    // Repair fixtures share each occupant's author frame, so no world-space drift.
    const dock = station.getObjectByName('station-docked-ships');
    if (dock) {
        const steel = new THREE.MeshStandardMaterial({color:0x3b4a52,roughness:.65,metalness:.5});
        const yellow = new THREE.MeshStandardMaterial({color:0xc39132,roughness:.6});
        const fixture = (parent, name, position, size, material) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
            mesh.name = name; mesh.position.set(...position); parent.add(mesh); return mesh;
        };
        dock.updateMatrixWorld(true);
        for (const ship of [...dock.children].filter(n => n.userData.stationOccupant)) {
            // Moored visiting capitals have pressure connections rather than
            // drydock floors, repair lifts or welding activity.
            if(ship.userData.stationBerth?.moored)continue;
            // Bounds and ray tests stay in the dock's local coordinate system.
            ship.updateMatrix();
            const bounds = new THREE.Box3();
            ship.traverse(n => {if(n.isMesh){n.geometry.computeBoundingBox();
                const m = new THREE.Matrix4().copy(dock.matrixWorld).invert().multiply(n.matrixWorld);
                bounds.union(n.geometry.boundingBox.clone().applyMatrix4(m));}});
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            const capital = ship.name.includes('concord-');
            for (const side of capital ? [-1,1] : [1]) {
                // Find an actual hull surface for the welding point, not just a bounding box.
                const ray = new THREE.Raycaster();
                const origin = new THREE.Vector3(center.x + side*(size.x+2),center.y,center.z);
                const direction = new THREE.Vector3(-side,0,0).transformDirection(dock.matrixWorld);
                ray.set(origin.clone().applyMatrix4(dock.matrixWorld),direction);
                const hit = ray.intersectObject(ship,true)[0];
                if (!hit) continue;
                const point = dock.worldToLocal(hit.point.clone());
                const sparks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({color:0xa8eaff,size:capital?.32:.15,sizeAttenuation:true,depthWrite:false,transparent:true,opacity:.85}));
                sparks.name = 'Intermittent repair sparks';
                const positions = new Float32Array(24*3);
                sparks.geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
                sparks.position.copy(point);dock.add(sparks);
                welds.push({sparks,positions,side,phase:phase+welds.length*3.7});
                if (!capital) continue;
                const x = center.x + side*(size.x/2+2.3);
                const berth = STATION_OCCUPANTS[id]?.ships.find(item => ship.name === `berthed-${item.hull}`);
                // A lift starts on the dock floor, not beside the elevated keel.
                const bottom = (berth?.deck ?? bounds.min.y-1) + .3;
                const railZ = center.z + side * size.z * .27;
                const top = center.y+size.y*.2;
                fixture(dock,'Service lift guide',[x,(bottom+top)/2,railZ],[.28,top-bottom+2,.28],steel);
                fixture(dock,'Service lift foot',[x,bottom,railZ],[2,.6,2],steel);
                const lift = new THREE.Group();lift.name='Travelling maintenance lift';lift.position.set(x,bottom,railZ);dock.add(lift);
                fixture(lift,'Lift platform',[0,0,0],[2.4,.25,3],steel);
                fixture(lift,'Lift outer guard',[side, .75,0],[.12,.12,3],yellow);
                for(const end of [-1,1])fixture(lift,'Lift guard post',[side,.4,end*1.3],[.12,.8,.12],yellow);
                fixture(lift,'Lift control cabinet',[-side*.7,.5,.9],[.45,.85,.45],yellow);
                lifts.push({lift,bottom,travel:top-bottom,phase:phase+lifts.length*2.2});
            }
        }
    }
    station.add(root);
    const activity = {root,lanes,lifts,welds,phase,color,matrix,radar:addStationRadar(root,id),
        works:addStationWorksites(station,id,phase)};
    station.userData.stationActivity = activity;
    updateStationActivity(activity, 0);
    return activity;
}

export function updateStationActivity(activity, time, ships, portId) {
    const {root,lanes,lifts,welds,phase,color} = activity;
    const lights = root.userData.laneLights;
    // The batches evaluate their poses only when one of them is drawn.
    if (activity.works) activity.works.time = time;
    if (activity.radar) {
        const {rotor,speed} = activity.radar;
        rotor.rotation.y = phase + time*speed;
        rotor.updateMatrix();
    }
    if (lights) {
        const step = Math.floor(time*2+phase)%6;
        for (const lane of lanes) lane.dock = undefined;
        if (ships) for (const mesh of ships.values()) {
            const dock = mesh.presentationActor?.stationDock;
            if (dock?.id === portId && lanes[dock.lane]) lanes[dock.lane].dock = dock.phase;
        }
        const dt = Math.min(.1,Math.max(0,time-(activity.time??time)));
        activity.time = time;
        let repaint = false, moved = false;
        for (const lane of lanes) {
            const docked = lane.dock === 'docked';
            const outbound = lane.dock === 'launch' || lane.dock === 'outbound' || lane.dock === 'turnout' || lane.dock === 'clearing';
            const state = docked ? 3 : outbound ? 2 : lane.dock ? 1 : 0;
            if (lane.state !== state || (!docked && step !== activity.laneStep)) {
                lane.state = state;
                repaint = true;
                for (let i=0; i<6; i++) {
                    if (docked) color.setRGB(.16,.68,.34);
                    else if (i !== (outbound ? 5-step : step)) color.setRGB(.025,.12,.15);
                    else if (outbound) color.setRGB(3.2,1.05,.11);
                    else color.setRGB(.3,.9,1).multiplyScalar(state ? 3 : 1);
                    lights.setColorAt(lane.start+2*i,color);
                    lights.setColorAt(lane.start+2*i+1,color);
                }
            }
            // A single sweep after touchdown, then withdraw when released.
            const next = THREE.MathUtils.clamp(lane.position+(docked ? dt : -dt)/5,0,1);
            if (next === lane.position && activity.laneStep !== undefined) continue;
            lane.position = next;
            moved = true;
            const along = THREE.MathUtils.smoothstep(next,0,1)-.5;
            for (const car of lane.cars) {
                activity.matrix.copy(car.base);
                activity.matrix.elements[12] += along*lane.travel.x;
                activity.matrix.elements[14] += along*lane.travel.z;
                lights.setMatrixAt(car.index,activity.matrix);
            }
        }
        if (repaint) lights.instanceColor.needsUpdate = true;
        if (moved) lights.instanceMatrix.needsUpdate = true;
        activity.laneStep = step;
    }
    for(const entry of lifts){
        // Slow smooth trips with a short dwell at each end.
        const f=Math.max(0,Math.min(1,(Math.sin(time*.17+entry.phase)+.75)/1.5));
        entry.lift.position.y=entry.bottom+f*entry.travel;
    }
    for(const entry of welds){
        const cycle=(time+entry.phase)%11;
        entry.sparks.visible=cycle<1.25 && Math.sin(time*31+entry.phase)>.05;
        if(!entry.sparks.visible)continue;
        for(let i=0;i<24;i++){
            const age=(time*2+i*.137)%1;
            entry.positions[i*3]=entry.side*(.06+age*(.3+(i%5)*.08));
            entry.positions[i*3+1]=Math.sin(i*2.4)*age*.55-age*age*.65;
            entry.positions[i*3+2]=Math.cos(i*1.7)*age*.55;
        }
        entry.sparks.geometry.attributes.position.needsUpdate=true;
        // Fixed conservative bounds avoid per-frame geometry scans.
        entry.sparks.frustumCulled=false;
    }
}
