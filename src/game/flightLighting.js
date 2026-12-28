import {MathUtils,Vector3} from 'three';
import {LOCATIONS,sunPositionForSystem} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {systemStarProfile} from './spaceLighting.js';
import {SENSOR_TRACK_THRESHOLD} from './sensors.js';

const {smoothstep,clamp}=MathUtils;
const spot=()=>({level:0,x:0,y:0,color:''});

// Flight's sky is centred on the camera. The star therefore subtends the
// same angle everywhere, even at opposite ends of a 500,000 km route.
export class FlightLighting {
    bodies=[];
    ports=[];
    bounce=spot();
    traffic=spot();
    blast=spot();
    daylight=1;
    constructor(system){
        this.sun=new Vector3(...sunPositionForSystem(system));
        const radius=systemStarProfile(system).radius;
        this.slope=radius/Math.sqrt(Math.max(1,this.sun.lengthSq()-radius*radius));
        this.sun.normalize();
        this.starlit=system!=='acheron' && SYSTEMS[system]?.stellar?.topology!=='starless';
        for(const id of SYSTEMS[system]?.locations??[]){
            const site=LOCATIONS[id];
            if(site.kind==='station')this.ports.push(site);
            else if(site.kind==='planet' && !site.surfaceHostId)this.bodies.push(site);
            // Blackglass is listed as a port but has a solid moon beneath it.
            if(id==='blackglass' && site.radius>2500)this.bodies.push({...site,radius:site.radius*.82});
        }
    }
    // Project the star's disk to the plane through the occluder. Smooth the
    // partial overlap and retain an annulus for a small, distant moon. Use
    // the darkest overlap, so a moon in a planet's shadow can't dim it twice.
    lightAt(p){
        if(!this.starlit)return 1;
        const s=this.sun;
        let light=1;
        for(let i=0;i<this.bodies.length;i++){
            const body=this.bodies[i],q=body.position,r=body.radius;
            const x=q[0]-p.x,y=q[1]-p.y,z=q[2]-p.z;
            const along=x*s.x+y*s.y+z*s.z;
            if(along<=0)continue;
            const disk=along*this.slope;
            const offsetSq=x*x+y*y+z*z-along*along;
            if(offsetSq>=(r+disk)**2)continue;
            if(disk<=r && offsetSq<=(r-disk)**2)return 0;
            const covered=Math.min(1,r*r/(disk*disk));
            const edge=smoothstep(Math.sqrt(Math.max(0,offsetSq)),Math.abs(r-disk),r+disk);
            light=Math.min(light,1-covered*(1-edge));
        }
        return light;
    }
    // Only the primary's scattered glare changes. Never tint the sky, the
    // bright side of the planet, or its secondary star with the pilot's shade.
    updateView(view){
        this.daylight=this.lightAt(view.camera.position)*(this.local?.sunlight??1);
        for(const halo of view.starCoronas)
            halo.material.opacity=halo.userData.clearOpacity*(.04+.96*this.daylight);
    }
    sampleCockpit(view){
        const {bounce,traffic,blast,sun}=this,eye=view.camera.position,m=view.camera.matrixWorldInverse.elements;
        bounce.level=traffic.level=blast.level=0;
        for(let i=0;i<this.ports.length+this.bodies.length;i++){
            const port=i<this.ports.length,site=port?this.ports[i]:this.bodies[i-this.ports.length];
            const q=site.position,dx=q[0]-eye.x,dy=q[1]-eye.y,dz=q[2]-eye.z;
            const sq=dx*dx+dy*dy+dz*dz,r=site.radius;
            if(sq>r*r*(port?12:19))continue;
            const d=Math.sqrt(sq)||1;
            const phase=port?1:this.starlit?.06+.94*smoothstep(-(dx*sun.x+dy*sun.y+dz*sun.z)/d,-.67,.88):.09;
            const strength=(1-smoothstep(d/r,port?.6:1,port?3.4:4.3))*phase;
            reflect(bounce,m,dx/d,dy/d,dz/d,strength,site.accent);
        }
        this.local?.shieldWash(eye,bounce);
        for(const mesh of view.shipMeshes.values()){
            const ship=mesh.presentationActor;
            if(!ship || !mesh.visible || (!ship.capitalClass && ship.role!=='trader' && ship.variant!=='atlas-freighter') ||
                !tracked(ship) || !ship.hull)continue;
            const radius=clamp(mesh.userData.lightRadius??18,12,95);
            const dx=mesh.position.x-eye.x,dy=mesh.position.y-eye.y,dz=mesh.position.z-eye.z;
            const sq=dx*dx+dy*dy+dz*dz;
            if(sq>radius*radius*49)continue;
            const d=Math.sqrt(sq)||1;
            const strength=(1-smoothstep(d/radius,1.3,7))*(mesh.userData.cloudCoverage??1)*(mesh.userData.entryCoverage??1);
            reflect(traffic,m,dx/d,dy/d,dz/d,strength,'#84dafa');
        }
        // Keep a low amber reflection under the brief initial impact flash.
        for(const v of view.hullFlashes.uniform.value){
            if(!v.w)continue;
            const range=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z)||1;
            const level=Math.round(12*v.w*(1-smoothstep(range,28,220)));
            if(level<=blast.level)continue;
            blast.level=level;blast.x=Math.round(v.x/range*8);blast.y=Math.round(v.y/range*8);
            blast.color=view.hullFlashes.sources?.[view.hullFlashes.uniform.value.indexOf(v)]?.variant==='breach'?'#86cbff':'#ff9c40';
        }
        return this;
    }
}

// Quantise in flight pixels before testing whether the cached mask needs
// another paint. An object passing the pilot's shoulder fades behind them.
function reflect(spot,m,x,y,z,strength,color){
    const facing=-(m[2]*x+m[6]*y+m[10]*z);
    const level=Math.round(12*strength*smoothstep(facing,-.78,.26));
    if(level<=spot.level)return;
    spot.level=level;
    spot.x=Math.round((m[0]*x+m[4]*y+m[8]*z)*8);
    spot.y=Math.round((m[1]*x+m[5]*y+m[9]*z)*8);
    spot.color=color??'#b4d6e8';
}

export const tracked=ship=>!ship.dark && !ship.poweredDown && !ship.derelict && ship.playerSensorAwareness>=SENSOR_TRACK_THRESHOLD;

// Compute a brief solar reflection as a banking wing sweeps across the
// halfway vector. A level ship does not pulse. Very distant and untracked
// contacts keep their existing paint, with no hint through intervening gas.
export function fighterLight(mesh,ship,eye,field,dt,allowGlint){
    const data=mesh.userData,p=mesh.position;
    const dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z;
    const distance=Math.sqrt(dx*dx+dy*dy+dz*dz);
    const weight=tracked(ship)?smoothstep(distance,58,200)*(1-smoothstep(distance,520,850))*(data.cloudCoverage??1):0;
    data.readability=weight;
    data.glint=0;
    if(!weight || !field?.starlit || !allowGlint){
        data.specularFacing=undefined;
        data.glintClock=0;
        return;
    }
    const q=mesh.quaternion,s=field.sun;
    const hx=s.x+dx/distance,hy=s.y+dy/distance,hz=s.z+dz/distance;
    const halfLength=Math.sqrt(hx*hx+hy*hy+hz*hz);
    const dot=2*(q.x*q.y-q.w*q.z)*hx+(1-2*(q.x*q.x+q.z*q.z))*hy+2*(q.y*q.z+q.w*q.x)*hz;
    const facing=Math.abs(dot)/Math.max(.15,halfLength);
    const previous=data.specularFacing;
    data.specularFacing=facing;
    let clock=Math.max(0,(data.glintClock??0)-dt);
    if(!clock && previous<.955 && facing>=.955 && facing-previous>.015*dt && dt>0)clock=1.6;
    data.glintClock=clock;
    const age=1.6-clock;
    if(age<.43)data.glint=weight*smoothstep(age,0,.09)*(1-smoothstep(age,.09,.43))*smoothstep(facing,.75,.955);
}
