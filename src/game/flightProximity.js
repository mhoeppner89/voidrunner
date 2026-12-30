import * as THREE from 'three';
import {LOCATIONS} from './data.js';
import {createFlightEffectMaterial} from './flightDepth.js';
import {tracked} from './flightLighting.js';
import {seededRandom} from './random.js';
import {stationSurfaceDistance} from './stationTraffic.js';

const {smoothstep,clamp}=THREE.MathUtils;

// Measure the change in the *world* bearing to the interpolated hull. Turning
// the pilot's head, following a wingmate or closing head-on produces no sweep.
export function closePass(mesh,ship,eye,dt,enabled){
    const data=mesh.userData,p=mesh.position;
    const d2=enabled && tracked(ship)?p.distanceToSquared(eye):Infinity;
    const radius=clamp(data.lightRadius??8,6,120),outer=radius*2+125;
    if(d2>=outer*outer || d2<1){
        data.closeWash=data.passLight=0;
        data.bearingX=undefined;
        return;
    }
    const distance=Math.sqrt(d2),nx=(p.x-eye.x)/distance,ny=(p.y-eye.y)/distance,nz=(p.z-eye.z)/distance;
    const near=1-smoothstep(distance,radius+20,outer);
    if(dt>0 && dt<=.2 && data.bearingX!==undefined){
        const rateSq=((nx-data.bearingX)**2+(ny-data.bearingY)**2+(nz-data.bearingZ)**2)/(dt*dt);
        data.passLight=near*smoothstep(rateSq,.45**2,2.4**2);
    }else if(dt!==0 || data.bearingX===undefined)data.passLight=0;
    data.bearingX=nx;data.bearingY=ny;data.bearingZ=nz;
    data.closeWash=(.38*near+.62*data.passLight)*smoothstep(data.enginePower,0,.5);
}

// A small repeating world volume, faded to zero before any point wraps.
// Reduce the eye modulo the cell in double precision for distant systems.
// Only translation leaves short pixel marks. Rotation just changes the view.
// Three different periods share a 1,440-unit boundary so a straight run
// along an axis doesn't replay the entire cloud every second.
const period=1440;
const debrisFields=new Set(['shardbelt','foundry-lanes','redwake-belt','coppercut:crucible']);
const debrisKinds=new Set(['debris-arc','debris-disk','orbital-debris','asteroid-belt','asteroid-group']);
const vertexShader=/* glsl */`
uniform vec3 eyeCell, velocity, tint, lampColour;
uniform vec4 lamp;
uniform float gain;
attribute float grain;
varying vec3 light;
varying vec2 axis;
varying float span;
void main(){
    float cell=grain<.33?144.:(grain<.67?160.:180.);
    vec3 rel=mod(position*cell-eyeCell+.5*cell,cell)-.5*cell;
    vec3 p=mat3(viewMatrix)*rel;
    float d=length(rel);
    float fade=smoothstep(4.,12.,d)*(1.-smoothstep(36.,71.,d));
    gl_Position=projectionMatrix*vec4(p,1.);
    vec3 v=mat3(viewMatrix)*velocity;
    vec2 motion=(v.xy+p.xy*v.z/max(1.,-p.z))*vec2(1.,-1.);
    float speed=length(motion);
    axis=speed>.001?motion/speed:vec2(1.,0.);
    // Odd widths leave a one-pixel core even on horizontal passes.
    span=1.+2.*floor(min(2.,.38*speed/max(d,10.)));
    gl_PointSize=span;
    float pool=1.-smoothstep(.0,max(1.,lamp.w),distance(p,lamp.xyz));
    light=(tint+lampColour*pool*pool)*gain*fade*(.22+.78*grain*grain);
}`;
const fragmentShader=/* glsl */`
varying vec3 light;
varying vec2 axis;
varying float span;
void main(){
    vec2 delta=(gl_PointCoord-.5)*span;
    float across=abs(dot(delta,vec2(-axis.y,axis.x)));
    if(across>.6)discard;
    float tail=dot(delta,axis)/span+.5;
    gl_FragColor=vec4(light*(1.-tail*.62),1.);
    #include <colorspace_fragment>
}`;

export class FlightMotes extends THREE.Points {
    constructor(phone=false){
        const count=phone?720:1152,rng=seededRandom('close flight dust');
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.BufferAttribute(Float32Array.from({length:3*count},rng),3));
        geometry.setAttribute('grain',new THREE.BufferAttribute(Float32Array.from({length:count},rng),1));
        super(geometry,createFlightEffectMaterial({vertexShader,fragmentShader,
            uniforms:{eyeCell:{value:new THREE.Vector3()},velocity:{value:new THREE.Vector3()},
                tint:{value:new THREE.Color()},gain:{value:0},lamp:{value:new THREE.Vector4()},
                lampColour:{value:new THREE.Color()}},
            transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
        this.name='Local flight dust';
        this.frustumCulled=this.matrixAutoUpdate=this.visible=false;
    }
    raycast(){}
    update(view,session){
        this.visible=false;
        const site=LOCATIONS[view.activeInstanceId],player=session?.save?.player;
        if(!site || player?.dockedAt || session?.galaxyJump || view.pilotLoss?.outside ||
            view.reducedHyperdriveMotion || (view.hyperdriveFxState??'none')!=='none' || view.raceSpeedIntensity>.03)return;
        const station=site.kind==='station';
        // Rings, cloud decks, minefields and the construction berth each have
        // their own local effects. Single quarry rocks have authored lamp dust.
        if(!station && site.kind!=='graveyard' && !debrisFields.has(site.id) && !debrisKinds.has(site.bodyKind))return;
        const eye=view.camera.position,q=site.position,u=this.material.uniforms;
        const gap=station?stationSurfaceDistance(site.id,eye):
            Math.sqrt((eye.x-q[0])**2+(eye.y-q[1])**2+(eye.z-q[2])**2)-site.radius;
        const amount=station?1-smoothstep(gap,35,330):1-smoothstep(gap,-site.radius*.24,120);
        if(amount<=0)return;
        this.visible=true;
        u.eyeCell.value.set(eye.x%period,eye.y%period,eye.z%period);
        if(player?.velocity)u.velocity.value.fromArray(player.velocity);
        else u.velocity.value.set(0,0,0);
        // The port's work lights and the nearest engine or blast still
        // illuminate dust in eclipse. Never add a scene light for the grains.
        u.gain.value=amount;
        if(!station)u.tint.value.setRGB(.52,.73,.92).multiplyScalar(.14+.34*(view.flightLighting?.daylight??1));
        else if(this.lastSite!==site)u.tint.value.set(site.accent).multiplyScalar(.4).addScalar(.2);
        this.lastSite=site;
        const glows=view.localOptics?.glows;
        let best=Infinity;
        u.lampColour.value.setRGB(0,0,0);
        for(let i=0;i<(glows?.length??0);i++){
            const {position:p,light}=glows[i],d=p.x*p.x+p.y*p.y+p.z*p.z;
            if(d>=best || d>(p.w+72)**2)continue;
            best=d;
            u.lamp.value.copy(p);
            u.lampColour.value.copy(light).multiplyScalar(1.3);
        }
    }
}
