import {MathUtils,Vector3} from 'three';
import {hangarApertures} from './stationTraffic.js';
import {segmentMeshHit} from './meshQueries.js';
import {segmentShipColliderHit} from './shipCollision.js';
import {SENSOR_TRACK_THRESHOLD} from './sensors.js';

const {smoothstep,clamp}=MathUtils;
const reach=1800;
let fieldId=0;
const feelers=[[0,-1,-.38],[1,0,-.35],[-1,0,-.35],[0,1,-.38],[0,-.46,-1],[0,0,-1],
    [.76,-.8,-.4],[-.76,-.8,-.4],[.76,.8,-.4],[-.76,.8,-.4]].map(a=>new Vector3(...a).normalize());

// One narrow list for the pilot and close ships. The broad phase covers
// the whole sample neighbourhood, including tiles off the camera frustum.
export class LocalFlight {
    id=++fieldId;
    wakePoint=new Vector3();
    wakeNormal=new Vector3();
    casters=[];
    carriers=[];
    surfaces=[];
    end=new Vector3();
    origin=new Vector3();
    lastEye=new Vector3();
    lift=new Vector3();
    drift=new Vector3();
    sunlight=1;
    target=1;
    clock=0;
    clearance=Infinity;
    dust=0;
    cooldown=0;
    near=false;
    apertures=new Map();
    dockDelta=new Vector3();
    shieldWash(eye,bounce){
        for(const site of this.field.ports){
            const q=site.position;
            if((eye.x-q[0])**2+(eye.y-q[1])**2+(eye.z-q[2])**2>(site.radius*1.35+100)**2)continue;
            if(!this.apertures.has(site))this.apertures.set(site,hangarApertures(site.id));
            for(const {center,axis,span} of this.apertures.get(site)){
                const d=this.dockDelta.subVectors(eye,center),depth=d.dot(axis);
                const along=clamp(depth/Math.min(58,span*1.6),-1,1);
                const amount=(1-smoothstep(Math.abs(along),.08,1))*(1-smoothstep(d.lengthSq()-depth*depth,.49*span*span,span*span));
                if(amount<.01)continue;
                bounce.level=Math.max(bounce.level,Math.round(amount*12));
                bounce.x=0;bounce.y=Math.round(-along*7);
                bounce.color='#4cdfff';
                return;
            }
        }
    }
    constructor(field,scale){
        this.field=field;
        this.scale=scale;
    }
    collect(session,eye){
        const {casters,carriers,surfaces}=this,s=this.field.sun;
        // The same hundreds of nearby rocks tend to be visible for many
        // samples. Refill in place and drop only the stale tail.
        let casterCount=0, surfaceCount=0, carrierCount=0;
        const list=session.gridObstacleList;
        if(list)for(let i=0;i<list.length;i++){
            const o=list[i];
            if(!o.meshVerts || !(o.terrain||o.shape==='asteroid'||o.shape==='wreck-mesh'||o.shape==='wreck-node-mesh'))continue;
            const x=o.x-eye.x,y=o.y-eye.y,z=o.z-eye.z,r=o.losRadius??o.radius;
            const d=x*x+y*y+z*z;
            if(d>(reach+640+r)**2)continue;
            if(d<(r+100)**2)surfaces[surfaceCount++]=o;
            const t=clamp(x*s.x+y*s.y+z*s.z,0,reach);
            if((x-s.x*t)**2+(y-s.y*t)**2+(z-s.z*t)**2<(640+r)**2)casters[casterCount++]=o;
        }
        casters.length=casterCount;
        surfaces.length=surfaceCount;
        let closest=260**2,flyby;
        for(const mesh of session.renderer.shipMeshes.values()){
            const ship=mesh.presentationActor;
            if(!ship?.hull || !mesh.visible || ship.dark || ship.derelict || ship.poweredDown ||
                !(ship.playerSensorAwareness>=SENSOR_TRACK_THRESHOLD))continue;
            const distance=mesh.position.distanceToSquared(eye);
            if(ship.capitalClass){
                if(distance<2700**2)carriers[carrierCount++]=mesh;
            }else if(distance<closest && ship.velocity && this.casters.length &&
                ship.velocity[0]**2+ship.velocity[1]**2+ship.velocity[2]**2>65**2){
                closest=distance;flyby=mesh;
            }
        }
        carriers.length=carrierCount;
        // One tracked flyby per sample. A silent contact leaves no trail.
        this.wake=false;
        if(flyby){
            const p=flyby.position;
            let best=46**2;
            for(const rock of casters){
                if(rock.shape!=='asteroid')continue;
                const d=(p.x-rock.x)**2+(p.y-rock.y)**2+(p.z-rock.z)**2;
                if(d>(rock.losRadius+46)**2)continue;
                const end=this.end.set(rock.x,rock.y,rock.z);
                const t=segmentMeshHit(p,end,rock);
                if(t===undefined || d*t*t>=best)continue;
                best=d*t*t;
                this.wakePoint.lerpVectors(p,end,t);
                this.wakeNormal.subVectors(p,this.wakePoint).normalize();
                this.wake=true;
            }
        }
    }
    sample(p,self){
        if(!this.field.starlit)return 1;
        const end=this.end.copy(p).addScaledVector(this.field.sun,reach);
        for(let i=0;i<this.casters.length;i++){
            if(segmentMeshHit(p,end,this.casters[i],true)!==undefined)return .13;
        }
        for(const mesh of this.carriers){
            const ship=mesh.presentationActor;
            if(mesh===self||!ship?.hull)continue;
            const variant=ship.collisionVariant??mesh.userData.variant;
            if(variant && segmentShipColliderHit(p,end,ship.position,ship.rotation,variant,this.scale(mesh.userData.variant))!==undefined)return .17;
        }
        return 1;
    }
    atHull(mesh,dt){
        if(!this.active)return 1;
        const d=mesh.userData,sq=mesh.position.distanceToSquared(this.eye);
        if(sq>=600**2 || (!this.casters.length&&!this.carriers.length))d.lightGoal=1;
        else if(!(d.lightWait>0) || d.lightField!==this.id){
            d.lightField=this.id;
            d.lightGoal=this.sample(mesh.position,mesh);
            d.lightWait=.13+.04*(mesh.id%7)/7;
        }
        d.lightWait=(d.lightWait||0)-dt;
        d.localSun=MathUtils.lerp(d.localSun??d.lightGoal,d.lightGoal,1-Math.exp(-dt*8));
        return MathUtils.lerp(d.localSun,1,smoothstep(sq,400**2,600**2));
    }
    skim(camera,speed){
        this.clearance=Infinity;
        if(speed<48 || !this.surfaces.length)return;
        for(const dir of feelers){
            const end=this.end.copy(dir).applyQuaternion(camera.quaternion).multiplyScalar(90).add(camera.position);
            for(const o of this.surfaces){
                const t=segmentMeshHit(camera.position,end,o);
                if(t===undefined || t*90>=this.clearance)continue;
                this.clearance=t*90;
                this.rock=o.shape==='asteroid'||o.terrain;
                this.origin.lerpVectors(camera.position,end,t);
                this.lift.subVectors(camera.position,this.origin).normalize();
            }
        }
    }
    update(session,dt,speed,drive){
        const view=session.renderer,camera=view.camera;
        this.eye=camera.position;
        this.active=drive==='none' && !session.galaxyJump && !session.save.player.dockedAt;
        if(!this.active){
            this.sunlight=this.target=1;
            this.clock=this.dust=this.wash=0;
            this.near=false;
            this.carriers.length=this.casters.length=this.surfaces.length=0;
            this.list=undefined;
            return;
        }
        this.clock-=dt;
        this.cooldown-=dt;
        if(this.clock<=0 || this.list!==session.gridObstacleList || this.lastEye.distanceToSquared(this.eye)>160**2){
            this.lastEye.copy(this.eye);
            this.list=session.gridObstacleList;
            this.collect(session,this.eye);
            this.target=this.sample(this.eye);
            this.skim(camera,speed);
            this.clock=this.surfaces.length?.07:.125;
        }
        this.sunlight=MathUtils.lerp(this.sunlight,this.target,1-Math.exp(-dt*9));
        this.wash=smoothstep(speed,48,170)*(1-smoothstep(this.clearance,15,84));
        if(this.clearance>56)this.near=false;
        if(this.clearance<27 && speed>95 && !this.near && dt>0){
            this.near=true;
            if(this.cooldown<=0){
                this.cooldown=2.8;
                if(!view.reducedHyperdriveMotion)session.kickCamera(.09*this.wash);
                session.audio?.play('slipstream',.16+.2*this.wash);
            }
        }
    }
    emit(fx){
        if(!this.active)return;
        if(this.wake){
            this.spray(fx,this.wakePoint,this.wakeNormal,fx.phone?2:4);
            this.wake=false;
        }
        if(!this.wash || !this.rock)return;
        this.dust+=fx.dt*this.wash*(fx.phone?24:46);
        const count=Math.min(5,Math.floor(this.dust));
        this.dust%=1;
        this.spray(fx,this.origin,this.lift,count);
    }
    spray(fx,origin,lift,count){
        for(let i=0;i<count;i++){
            const v=this.drift.set(fx.random()-.5,fx.random()-.5,fx.random()-.5).multiplyScalar(14).addScaledVector(lift,5);
            this.end.copy(origin).addScaledVector(v,.39).addScaledVector(lift,1.3);
            fx.emitDust(this.end,v,0,.4+fx.random()*.85,this.sunlight);
        }
    }
}
