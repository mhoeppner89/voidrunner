// ROOT=<checkout> node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/gate-traffic.mjs
// Measure NPC centres inside the authored pressure ring, independently of collision data.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {Vector3,Quaternion} from 'three';
const root = pathToFileURL(resolve(process.env.ROOT ?? '.')).href;
const {career} = await import(root+'/tests/helpers/crew.mjs');
const {LOCATIONS} = await import(root+'/src/game/data.js');
const {stageMarchTraffic} = await import(root+'/src/game/marchTraffic.js');
const {seededRandom} = await import(root+'/src/game/random.js');

for (const id of ['meridian-verge-point','crosswind--helios-verge-point']) {
    Math.random = seededRandom(42);
    const s = career(), gate = LOCATIONS[id], center = new Vector3(...gate.position);
    const axis = center.clone().normalize(), side = new Vector3().crossVectors(axis,new Vector3(0,1,0)).normalize();
    const point = (r,z) => center.clone().addScaledVector(side,r*gate.radius).addScaledVector(axis,z).toArray();
    Object.assign(s.save.player,{dockedAt:undefined,systemId:gate.systemId,position:point(1.7,-700),navTargetId:id,throttle:0});
    s.updateActiveInstance(true);
    // Keep scheduled flights. Add patrol crossing legs through the armour on
    // alternating sides so the run also exercises off-axis traffic.
    s.updateDynamicEncounters = () => stageMarchTraffic(s);
    s.updateDistress = () => {};
    const delta = new Vector3(), seen = new Set(), inside = new Set();
    let frames=0, intrusions=0, patrolFrames=0, patrolIntrusions=0;
    for (let i=0;i<180*60;i++) {
        if (i%1800===0) {
            const r = i%3600 ? -.66 : .66;
            const patrol = s.spawnShip('patrol',point(r,-450),undefined,undefined,{tier:'veteran'},{placed:true,hostile:false});
            new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),axis).toArray(patrol.rotation);
            patrol.velocity.fill(0);
            patrol.screenUntil = patrol.breakOffAt = s.save.world.time+30;
            patrol.screenPoint = point(r,450);
        }
        s.updateSimulation(1/60,{throttleSet:0});
        for (const ship of s.ships) {
            if (ship.hull<=0) continue;
            const patrol=!!ship.screenPoint;
            seen.add(ship.id); frames++; if (patrol) patrolFrames++;
            delta.fromArray(ship.position).sub(center);
            const z=delta.dot(axis);
            if (Math.abs(z)>.0725*gate.radius) continue;
            const r=delta.addScaledVector(axis,-z).length()/gate.radius;
            if (r<.557 || r>.755) continue;
            inside.add(ship.id); intrusions++; if (patrol) patrolIntrusions++;
        }
    }
    console.log(JSON.stringify({id,ships:seen.size,frames,inside:inside.size,intrusions,patrolFrames,patrolIntrusions}));
}
