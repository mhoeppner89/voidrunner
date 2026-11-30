// Run with node --import ./tests/helpers/offline-imports.mjs. Sample identical
// four-unit grids at the centre plane of all fourteen middle-gallery bays.
import {Vector3} from '../../../vendor/three.module.min.js';
import {fieldWorld} from '../../../tests/helpers/field-world.mjs';
import {LOCATIONS} from '../../../src/game/data.js';
import {DRYDOCK,platedBay} from '../../../src/game/locations/drydockLayout.js';

const session=fieldWorld();
session.stageArenaSite('twinlift-drydock');
const [x0,y0,z0]=LOCATIONS[DRYDOCK].position;
const start=new Vector3(),end=new Vector3();
for(const [yaw,pitch] of [[0,0],[25,10],[-35,-15]]){
    const results={plated:{hits:0,shots:0},open:{hits:0,shots:0}};
    const zStep=60*Math.tan(yaw*Math.PI/180),yStep=60*Math.tan(pitch*Math.PI/180);
    for(const side of [-1,1])for(let bay=0;bay<7;bay++){
        const count=results[platedBay(side,bay)?'plated':'open'];
        for(let dz=2;dz<220;dz+=4)for(let dy=2;dy<197;dy+=4){
            const x=x0+315*side,y=y0-12+dy,z=z0-770+bay*220+dz;
            start.set(x+side*60,y+yStep,z+zStep);
            end.set(x-side*60,y-yStep,z-zStep);
            count.shots++;
            if(session.firstObstacleHitInfo(start,end))count.hits++;
        }
    }
    console.log(JSON.stringify({yaw,pitch,...results}));
}
