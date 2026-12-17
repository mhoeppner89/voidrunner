import * as THREE from 'three';
import {LOCATIONS,sunPositionForSystem} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {GATE_APERTURE} from './gateGeometry.js';
import {GATE_SWAP_SECONDS,GATE_TUNNEL_SECONDS,GATE_TRANSIT_SECONDS} from './jumpArrival.js';
import {systemStarProfile,companionSunPosition} from './spaceLighting.js';
import {createFlightEffectMaterial} from './flightDepth.js';
import {FINITE_COLOUR_GLSL} from './pixelResolve.js';

const forward=new THREE.Vector3(0,0,-1);
const axis=new THREE.Vector3(), rotation=new THREE.Quaternion(), matrix=new THREE.Matrix4();

function skyFrame(gate, sign) {
    axis.fromArray(gate.position).normalize().multiplyScalar(sign);
    rotation.setFromUnitVectors(forward,axis);
    return new THREE.Matrix3().setFromMatrix4(matrix.makeRotationFromQuaternion(rotation));
}

// Borrow the flight sky's geometry and artwork. Tint private material copies
// with the same profiles as setSystem, without touching live lights or bodies.
function skyLayers(flight,id,style) {
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(style.clear);
    function copy(source){
        const layer=source.clone(false);
        layer.material=source.material.clone();
        scene.add(layer);
        return layer;
    }
    for(const child of flight.skyRoot.children){
        const material=child.material;
        if(material===flight.galacticBandMaterial){
            const band=copy(child).material;
            band.color.setHex(style.band);band.opacity=style.bandOpacity;
        }else if(child.isPoints){
            const stars=copy(child).material;
            stars.color.setHex(style.stars);stars.opacity=material.userData.baseOpacity*.74;
        }else if(flight.nebulaMaterials.includes(material)){
            const nebula=copy(child).material;
            nebula.color.setHex(style.nebula);nebula.opacity=material.userData.baseOpacity*style.nebulaOpacity;
        }
    }
    if(id==='sidereal'){
        flight.updateSiderealNebula(true);
        const source=flight.siderealNebula,paint=source.material.uniforms.paint.value;
        if(paint.image){
            const nebula=copy(source);
            nebula.material.uniforms.paint.value=paint;
            nebula.visible=true;
        }
    }
    const landmark=SYSTEMS[id].background?.[0];
    if(landmark){
        const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
            blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,
        }));
        flight.configureDistantLandmark(sprite,landmark);
        scene.add(sprite);
    }
    const topology=SYSTEMS[id].stellar?.topology;
    if(id!=='acheron'&&topology!=='starless')for(let i=0;i<3;i++){
        const pos=i?companionSunPosition(id,i):sunPositionForSystem(id);
        if(!pos)continue;
        const profile=systemStarProfile(id,i),disc=copy(flight.starBody);
        const scale=!i?1:i===2?.25:topology==='wide'?.35:.9;
        disc.position.fromArray(pos);disc.visible=true;
        disc.scale.setScalar(profile.radius*scale);disc.material.color.setHex(profile.core);
        for(let j=0;j<(i?1:profile.corona.length);j++){
            const [inner,outer,size,opacity]=profile.corona[j],halo=copy(flight.starCoronas[j]);
            halo.position.copy(disc.position);halo.visible=true;
            halo.material.map=flight.starTexture(inner,outer);halo.material.opacity=opacity;
            halo.scale.setScalar(size*scale);
        }
    }
    return scene;
}

// At most the two mouths are resident. The band finishes decoding after
// startup on some devices. A context restore or a new band invalidates both.
export class GateSkies {
    constructor(flight,styles) {
        this.flight=flight;this.styles=styles;this.targets=new Map();
    }
    current(id) {
        const f=this.flight, target=this.targets.get(id);
        return target && this.generation===f.contextGeneration && this.version===f.galacticBandMaterial.map.version &&
            (id!=='sidereal'||target.paintVersion===f.siderealNebula.material.uniforms.paint.value.version);
    }
    capture(id) {
        const f=this.flight;
        if(f.contextLost||f.disposed||!this.styles[id])return;
        const version=f.galacticBandMaterial.map.version;
        if(this.generation!==f.contextGeneration||this.version!==version){
            this.dispose();this.generation=f.contextGeneration;this.version=version;
        }
        let target=this.targets.get(id);
        if(!this.current(id)){
            if(!target && this.targets.size===2){
                const oldest=this.targets.keys().next().value;
                target=this.targets.get(oldest);
                this.targets.delete(oldest);
            }else target??=new THREE.WebGLCubeRenderTarget(f.touchDevice?256:384,{depthBuffer:false,type:THREE.HalfFloatType});
            const scene=skyLayers(f,id,this.styles[id]);
            if(id==='sidereal')target.paintVersion=f.siderealNebula.material.uniforms.paint.value.version;
            const camera=new THREE.CubeCamera(1,1500000,target);
            const renderer=f.renderer, previous=renderer.getRenderTarget();
            const shadows=renderer.shadowMap;
            const update=shadows.needsUpdate;
            try {
                shadows.needsUpdate=false;
                camera.update(renderer,scene);
            } finally {
                renderer.setRenderTarget(previous);
                shadows.needsUpdate=update;
                for(const layer of scene.children)layer.material.dispose();
            }
        }
        this.targets.delete(id);this.targets.set(id,target);
        return target.texture;
    }
    queue(point) {
        if(this.queued===point || point?.discoveryRouteId)return;
        this.queued=point;
        const idle=globalThis.requestIdleCallback??(job=>setTimeout(job,0));
        idle(()=>{
            if(this.queued!==point)return;
            this.queued=undefined;
            if(this.flight.disposed||point.systemId!==this.flight.systemId)return;
            this.prepare(point);
        },{timeout:800});
    }
    prepare(point) {
        if(!point || point.discoveryRouteId || !point.destinationSystemId)return;
        this.queued=undefined;
        this.capture(point.systemId);
        this.capture(point.destinationSystemId);
    }
    dispose(){
        for(const target of this.targets.values())target.dispose();
        this.targets.clear();
    }
}

// Rays grazing the throat turn furthest. The two sides of the critical
// curve show different skies, including an inverted image of the near sky.
// The same ray map opens across the canopy on crossing.
export function createWormhole(gate) {
    const tunnel=!gate;
    const material=createFlightEffectMaterial({
        uniforms:{
            origin:{value:null},destination:{value:null},
            nearFrame:{value:gate?skyFrame(gate,1):new THREE.Matrix3()},
            farFrame:{value:gate?skyFrame(LOCATIONS[gate.destinationLocationId],-1):new THREE.Matrix3()},
            state:{value:new THREE.Vector4()},aperture:{value:gate?gate.radius*GATE_APERTURE:0},
        },
        transparent:true,depthWrite:false,depthTest:!tunnel,side:tunnel?THREE.FrontSide:THREE.BackSide,
        vertexShader:`
            uniform float aperture;
            varying vec3 ray, center;
            void main(){
                if(aperture>0.){
                    vec4 view=modelViewMatrix*vec4(position,1.);
                    ray=view.xyz;
                    center=modelViewMatrix[3].xyz/aperture;
                    gl_Position=projectionMatrix*view;
                }else{
                    ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
                    center=vec3(0.,0.,-1.);
                    gl_Position=vec4(position.xy,0.,1.);
                }
            }`,
        fragmentShader:`
            uniform samplerCube origin, destination;
            uniform mat3 nearFrame, farFrame;
            uniform vec4 state;
            uniform float aperture;
            varying vec3 ray, center;
            ${FINITE_COLOUR_GLSL}
            vec3 skyRay(vec2 bearing,float angle){
                return vec3(bearing*sin(angle),-cos(angle));
            }
            void main(){
                vec3 dir=ray/max(length(ray),.0001);
                float distance=length(center);
                vec3 axis=center/max(distance,.0001);
                // At the centre use the nose. A zero-length camera-to-gate
                // vector must never reach normalize or a cube sampler.
                float inside=1.-smoothstep(.2,1.08,distance);
                vec3 aim=mix(axis,vec3(0.,0.,-1.),inside);
                aim/=max(length(aim),.0001);
                vec3 tangent=dir-aim*dot(dir,aim);
                float angle=length(tangent);
                vec2 bearing=tangent.xy/max(length(tangent.xy),.0001);
                float time=state.x, charge=state.y, transit=state.z;
                float r=angle*max(distance,1.58);
                float swell=smoothstep(.04,1.,transit);
                float boundary=mix(.89,1.96,swell*swell*swell);
                float wobble=sin(dot(bearing,vec2(4.,-2.))+time)*.006
                            +sin(dot(bearing,vec2(3.,7.))-time*.74)*.003;
                float b=r/max(.1,boundary+wobble);
                float edge=b-1., width=abs(edge);
                float ring=1./(1.+640.*edge*edge);
                float focus=1./(1.+55.*edge*edge);
                float curve=1./(.15+width);
                float bend=b*(1.55+(.45+.22*charge)*curve);
                // Unwind onto the exit camera as the original sky retreats.
                float release=smoothstep(.65,1.,transit);
                vec3 color=vec3(0.);
                if(edge<.02){
                    float farAngle=bend;
                    if(release>0.)farAngle=mix(bend,atan(angle,max(.001,-dir.z)),release);
                    color=textureCube(destination,farFrame*skyRay(bearing,farAngle)).rgb;
                }
                if(edge>-.032){
                    float nearAngle=1.36-b*(.8+.65*curve)+.24*sin(time*.45);
                    vec3 nearLight=textureCube(origin,nearFrame*skyRay(bearing,nearAngle)).rgb;
                    color=mix(color,nearLight,smoothstep(-.032,.02,edge));
                }
                float amplification=(.49+charge*.89)+focus*(2.+charge*3.)+ring*3.;
                color*=mix(amplification,1.,release);
                float highlight=.54+.46*sin(dot(bearing,vec2(-2.,3.))+time*.33);
                vec3 spectral=mix(vec3(.23,.095,.028),vec3(.07,.20,.32),smoothstep(-.016,.016,edge));
                color+=spectral*(ring+.09*focus)*(.4+charge)*(.48+highlight);
                gl_FragColor=vec4(finiteColour(color),state.w);
            }`,
    });
    const mesh=new THREE.Mesh(tunnel?new THREE.PlaneGeometry(2,2):
        new THREE.SphereGeometry(gate.radius*GATE_APERTURE,56,36),material);
    mesh.name=tunnel?'wormhole-transit':'jump-aperture';
    mesh.renderOrder=tunnel?990:1;
    mesh.frustumCulled=!tunnel;
    mesh.visible=false;
    mesh.raycast=()=>{};
    return mesh;
}

export function updateWormholes(flight,jump,arrivalGateId) {
    const skies=flight.gateSkies, tunnel=flight.gateTunnel;
    const t=jump?.swapAt?flight.hyperdriveFxProgress*GATE_TRANSIT_SECONDS:-1;
    const moving=!flight.reducedHyperdriveMotion;
    const clock=moving?flight.skyTime*.54:0;
    tunnel.visible=t>=0&&t<GATE_TUNNEL_SECONDS;
    flight.insideWormhole=false;
    let active;
    for(const visual of flight.jumpPointVisuals){
        const gate=LOCATIONS[visual.id], mesh=visual.portal;
        mesh.visible=false;
        if(gate.systemId!==flight.systemId)continue;
        const distance=flight.camera.position.distanceToSquared(axis.fromArray(gate.position));
        if(distance>18000**2)continue;
        if(!active||distance<active.distance){
            visual.distance=distance;active=visual;
        }
    }
    const point=tunnel.visible?LOCATIONS[jump.fromLocationId]:active&&LOCATIONS[active.id];
    if(!point)return;
    const entry=active?.id===point.id?active:undefined;
    // Warm on destination selection or arming. Manual approaches with no
    // selected gate, and direct restores inside the zone, can arrive first.
    if(!skies.current(point.systemId)||!skies.current(point.destinationSystemId)){
        if(tunnel.visible||point.id===flight.armedJumpPointId)skies.prepare(point);
        else skies.queue(point);
    }
    const local=skies.targets.get(point.systemId), remote=skies.targets.get(point.destinationSystemId);
    if(!local||!remote)return;
    if(tunnel.visible){
        const u=tunnel.material.uniforms;
        if(tunnel.userData.entry!==point.id){
            u.nearFrame.value.copy(entry?.portal.material.uniforms.nearFrame.value??skyFrame(point,1));
            u.farFrame.value.copy(entry?.portal.material.uniforms.farFrame.value??skyFrame(LOCATIONS[point.destinationLocationId],-1));
            tunnel.userData.entry=point.id;
        }
        u.origin.value=local.texture;u.destination.value=remote.texture;
        // Hold cover for at least one full six-step catch-up frame.
        const blend=THREE.MathUtils.smoothstep(t,0,.18)*(1-THREE.MathUtils.smoothstep(t,GATE_SWAP_SECONDS+.12,GATE_TUNNEL_SECONDS));
        u.state.value.set(clock+(moving?t*1.25:0),1,THREE.MathUtils.smoothstep(t,moving?0:.45,moving?2.36:1.9),blend);
    }
    if(!entry||point.systemId!==flight.systemId||t>.18)return;
    const mesh=entry.portal,u=mesh.material.uniforms;
    const armed=point.id===flight.armedJumpPointId||t>=0;
    // The pilot exits the back of this mouth. Only the rearward half of
    // the sky should contain the return view while leaving its influence.
    if(point.id===arrivalGateId){
        if(t>=0)return;
        flight.camera.getWorldDirection(axis);
        if(axis.dot(entry.landmark.getWorldPosition(flight.tmpPosition).sub(flight.camera.position))<=0)return;
    }
    mesh.visible=true;
    flight.insideWormhole=armed && entry.distance < (point.radius*GATE_APERTURE*.99)**2;
    u.origin.value=local.texture;u.destination.value=remote.texture;
    u.state.value.set(clock,armed?1:.13,0,armed?1:.86);
}
