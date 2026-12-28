import { LOCATIONS } from './data.js';

// A rejoining pilot can be thousands of steps behind. Keep the host’s
// exact additions and wrap step, but load and store each rock only once.
export function advanceAsteroids(nodes, dt, steps=1) {
    const {position:center,radius}=LOCATIONS.shardbelt;
    const cx=center[0],cy=center[1],cz=center[2],limit=(radius+55)**2;
    for (const {position:p,rotation:q,velocity:v,rotationSpeed:w} of nodes) {
        const vx=v[0]*dt,vy=v[1]*dt,vz=v[2]*dt,wx=w[0]*dt,wy=w[1]*dt,wz=w[2]*dt;
        let x=p[0],y=p[1],z=p[2],a=q[0],b=q[1],c=q[2];
        for(let i=0;i<steps;i++){
            x+=vx;y+=vy;z+=vz;a+=wx;b+=wy;c+=wz;
            const dx=x-cx,dy=y-cy,dz=z-cz;
            if(dx*dx+dy*dy+dz*dz>limit){
                x=cx-dx*.82;y=cy-dy*.82;z=cz-dz*.82;
            }
        }
        p[0]=x;p[1]=y;p[2]=z;q[0]=a;q[1]=b;q[2]=c;
    }
}

export function advancePaleRocks(rocks, dt) {
    for(const rock of rocks) {
        rock.driftPhase+=dt*.004;
        rock.position[2]=rock.driftOrigin+120*Math.sin(rock.driftPhase);
        rock.rotation[1]+=rock.rotationSpeed[1]*dt;
    }
}

export function advanceDebris(pieces, dt) {
    for (const piece of pieces) {
        piece.position[0] += piece.drift[0] * dt;
        piece.position[1] += piece.drift[1] * dt;
        piece.position[2] += piece.drift[2] * dt;
        piece.rotation[0] += piece.spin[0] * dt;
        piece.rotation[1] += piece.spin[1] * dt;
        piece.rotation[2] += piece.spin[2] * dt;
    }
}
