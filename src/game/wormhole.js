import * as THREE from 'three';
import {LOCATIONS,sunPositionForSystem} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {GATE_APERTURE} from './gateGeometry.js';
import {GATE_SWAP_SECONDS,GATE_TUNNEL_SECONDS,GATE_TRANSIT_SECONDS} from './jumpArrival.js';
import {skipHiddenWorldMatrices} from './renderWork.js';
import {systemStarProfile,companionSunPosition,applySpaceLighting} from './spaceLighting.js';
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
            viewToPath:{value:new THREE.Matrix3()},mouths:{value:new THREE.Vector2()},
            state:{value:new THREE.Vector4()},aperture:{value:gate?gate.radius*GATE_APERTURE:0},
        },
        transparent:true,depthWrite:false,depthTest:!tunnel,side:tunnel?THREE.FrontSide:THREE.BackSide,
        vertexShader:`
            uniform float aperture;
            varying vec3 ray, center;
            void main(){
                if(aperture>0.){
                    vec4 view=modelViewMatrix*vec4(position,1.);
                    // The lens is a view *through* the frame. Its near
                    // surface must never paint over the rim or an entering
                    // hull, even with the eye just inside the sphere.
                    center=modelViewMatrix[3].xyz/aperture;
                    view.xyz*=max(1.,(length(center)+2.5)*aperture/max(.001,length(view.xyz)));
                    ray=view.xyz;
                    gl_Position=projectionMatrix*view;
                }else{
                    ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
                    center=vec3(0.,0.,-1.);
                    gl_Position=vec4(position.xy,0.,1.);
                }
            }`,
        fragmentShader:`
            uniform samplerCube origin, destination;
            uniform mat3 nearFrame, farFrame, viewToPath;
            uniform vec2 mouths;
            uniform vec4 state;
            uniform float aperture;
            varying vec3 ray, center;
            ${FINITE_COLOUR_GLSL}
            vec3 skyRay(vec2 bearing,float angle){
                return vec3(bearing*sin(angle),-cos(angle));
            }
            void main(){
                vec3 dir=ray/max(length(ray),.0001);
                float time=state.x, charge=state.y, transit=state.z;
                float distance=length(center);
                vec3 axis=center/max(distance,.0001);
                bool tunnel=aperture==0.;
                if(tunnel)dir=viewToPath*dir;
                bool rear=tunnel && dir.z>0.;
                float inside=1.-smoothstep(.2,1.08,distance);
                vec3 aim=mix(axis,vec3(0.,0.,-1.),inside);
                float alpha=state.w;
                if(transit<0.){
                    // From inside the return sphere, only rays looking back
                    // through the plane see home. Never mask the exit sky.
                    aim=axis;
                    alpha*=smoothstep(0.,.16,dot(axis,dir));
                    if(alpha<=0.)discard;
                }
                aim/=max(length(aim),.0001);
                vec3 tangent=tunnel?vec3(dir.xy,0.):dir-aim*dot(dir,aim);
                float angle=length(tangent);
                vec2 bearing=tangent.xy/max(length(tangent.xy),.0001);
                float r=angle*max(distance,1.58);
                float boundary=.89;
                if(tunnel){
                    float opening=rear?mouths.y:mouths.x;
                    r=angle;boundary=opening;
                }
                float wobble=sin(dot(bearing,vec2(4.,-2.))+time)*.006
                            +sin(dot(bearing,vec2(3.,7.))-time*.74)*.003;
                float b=r/max(.0001,boundary*(1.+wobble));
                // Keep the outside sky bounded as the opening tends to a
                // point. Otherwise the first frames wrap thousands of times.
                if(tunnel && b>1.)b=1.+(b-1.)*boundary/(boundary+.29);
                float edge=b-1., width=abs(edge);
                float ring=1./(1.+640.*edge*edge);
                float focus=1./(1.+55.*edge*edge);
                float curve=1./(.15+width);
                float bend=b*(1.55+(.45+.22*charge)*curve);
                // Unwind onto the exit camera as the original sky retreats.
                float release=tunnel?smoothstep(.65,1.,transit):0.;
                vec3 color=vec3(0.);
                if(edge<.02){
                    float farAngle=bend;
                    if(release>0.)farAngle=mix(bend,atan(angle,max(.001,-dir.z)),release);
                    vec3 sampleRay=skyRay(bearing,farAngle);
                    color=rear?textureCube(origin,nearFrame*(sampleRay*vec3(1.,1.,-1.))).rgb
                        :textureCube(destination,farFrame*sampleRay).rgb;
                }
                if(edge>-.032){
                    float nearAngle=1.36-b*(.8+.65*curve)+.24*sin(time*.45);
                    vec3 nearLight=rear?textureCube(destination,farFrame*skyRay(bearing,nearAngle)).rgb
                        :textureCube(origin,nearFrame*skyRay(bearing,nearAngle)).rgb;
                    color=mix(color,nearLight,smoothstep(-.032,.02,edge));
                }
                float amplification=(.49+charge*.89)+focus*(2.+charge*3.)+ring*3.;
                color*=mix(amplification,1.,release);
                float highlight=.54+.46*sin(dot(bearing,vec2(-2.,3.))+time*.33);
                vec3 spectral=mix(vec3(.23,.095,.028),vec3(.07,.20,.32),smoothstep(-.016,.016,edge));
                color+=spectral*(ring+.09*focus)*(.4+charge)*(.48+highlight);
                gl_FragColor=vec4(finiteColour(color),alpha);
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

// Composite the *actual* two gate assemblies into the throat, with a
// perspective camera and light rig in each system. Nothing is baked into the
// sky cubes. The same buffers, spinner and beacons draw on both sides of the
// handoff, even if the two ends of the route use different models.
class Mouth {
    constructor() {
        this.scene=new THREE.Scene();
        this.camera=new THREE.PerspectiveCamera();
        this.frame=new THREE.Quaternion();
        this.direction=new THREE.Vector3();
        this.rig={hemi:new THREE.HemisphereLight(),fill:new THREE.AmbientLight(),
            key:new THREE.DirectionalLight(),rim:new THREE.DirectionalLight()};
        this.scene.add(...Object.values(this.rig));
    }
    bind(flight,gate,sign) {
        this.gate=gate;
        if(!flight.locationMeshes.has(gate.id)){
            flight.createGenericLocation(gate.id);
            const root=flight.locationMeshes.get(gate.id);
            root.updateMatrix();root.matrixAutoUpdate=false;skipHiddenWorldMatrices(root);
            root.visible=gate.systemId===flight.systemId;
        }
        this.visual=flight.jumpPointVisuals.find(v=>v.id===gate.id);
        this.direction.fromArray(gate.position).normalize().multiplyScalar(sign);
        this.frame.setFromUnitVectors(forward,this.direction);
        this.scene.environment=flight.scene.environment;
        applySpaceLighting(this.rig,gate.systemId);
    }
    place(eye,look,progress,rear,offset) {
        const {camera,gate}=this;
        // Interpolate apparent radius, not distance. The far end starts
        // below a pixel and the near end reaches the real aperture plane.
        // Spend more of the crossing sliding the armour past the glass,
        // where a small axial advance sweeps the most screen area.
        const fraction=progress*(1+.8*(1-progress)**2);
        const d=gate.radius*.95*(1-fraction)/Math.max(fraction,.0001);
        camera.position.fromArray(gate.position).addScaledVector(this.direction,rear?d:-d).add(offset);
        camera.quaternion.copy(this.frame).multiply(look);
        // A sphere around the ring can surround the eye even with all the
        // metal behind it. Bound the spine tips (1.168 R) and both faces
        // (.157 R), with room for the beacons, against the eye plane.
        const gaze=axis.copy(forward).applyQuaternion(camera.quaternion);
        const cosine=gaze.dot(this.direction);
        const depth=(rear?d:-d)*cosine+offset.dot(gaze);
        this.behind=depth>gate.radius*(.22+1.3*Math.sqrt(Math.max(0,1-cosine*cosine)));
        camera._reversedDepth=eye.reversedDepth;
        camera.projectionMatrix.copy(eye.projectionMatrix);
        camera.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
        camera.near=eye.near;camera.far=eye.far;
        const radius=gate.radius*GATE_APERTURE;
        return radius/Math.hypot(radius,d);
    }
    draw(renderer) {
        if(this.behind)return;
        const {scene,camera,visual}=this;
        // Borrow the branch only for submission. Its real transform and
        // parent are unchanged, including while its system is dormant.
        visual.landmark.updateWorldMatrix(true,false);
        scene.children.push(visual.frame);
        try { renderer.render(scene,camera); }
        finally { scene.children.pop(); }
    }
}

class Passage {
    front=new Mouth();
    rear=new Mouth();
    look=new THREE.Quaternion();
    entry=new THREE.Quaternion();
    offset=new THREE.Vector3();
    update(flight,jump,gate,t,u) {
        const exit=LOCATIONS[gate.destinationLocationId], eye=flight.camera;
        if(this.id!==gate.id||this.sign!==jump.entrySign||!this.front.visual.landmark.parent ||
            flight.locationMeshes.get(exit.id)!==this.front.visual.landmark.parent ||
            flight.locationMeshes.get(gate.id)!==this.rear.visual.landmark.parent){
            this.id=gate.id;this.sign=jump.entrySign;
            this.rear.bind(flight,gate,jump.entrySign??1);
            this.front.bind(flight,exit,-1);
            u.nearFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(this.rear.frame));
            u.farFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(this.front.frame));
        }
        // Centre an oblique entry gradually in passage coordinates. Extra
        // camera rotation (e.g. looking aft) is independent of that steering.
        const far=flight.systemId===exit.systemId, centre=THREE.MathUtils.smoothstep(t,0,.85);
        if(far)this.look.copy(this.front.frame).invert().multiply(eye.quaternion);
        else {
            if(jump.entryRotation)this.entry.fromArray(jump.entryRotation);
            else this.entry.copy(this.rear.frame);
            this.look.copy(this.rear.frame).invert().multiply(this.entry).slerp(identity,centre);
            this.look.multiply(this.entry.invert()).multiply(eye.quaternion);
        }
        u.viewToPath.value.setFromMatrix4(matrix.makeRotationFromQuaternion(this.look));
        const q=t/GATE_TUNNEL_SECONDS;
        this.offset.set(0,0,0);
        if(far)this.offset.copy(eye.position).sub(axis.fromArray(exit.position));
        const front=this.front.place(eye,this.look,q,false,this.offset);
        this.offset.set(0,0,0);
        if(!far)this.offset.copy(eye.position).sub(axis.fromArray(gate.position)).multiplyScalar(1-centre);
        const rear=this.rear.place(eye,this.look,1-q,true,this.offset);
        u.mouths.value.set(front,rear);
    }
}
const identity=new THREE.Quaternion();

export function drawGatePassage(flight) {
    const {renderer,camera,gateTunnel:tunnel,passage}=flight;
    // Submit the destination world beneath the opaque throat for at least
    // one catch-up frame before exposing it. Its frame is already provided
    // at the correct perspective by the front mouth, so never draw it twice.
    const far=flight.systemId===flight.gateJump.toSystemId;
    if(far || tunnel.material.uniforms.state.value.w<1){
        const frame=(far?passage.front:passage.rear).visual.frame;
        frame.visible=false;
        try {renderer.render(flight.scene,camera);}
        finally {frame.visible=true;}
    }else renderer.render(tunnel,camera);
    const clear=renderer.autoClear;
    try {
        renderer.autoClear=false;
        renderer.clearDepth();
        passage.front.draw(renderer);
        passage.rear.draw(renderer);
    } finally {renderer.autoClear=clear;}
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
        const gate=LOCATIONS[visual.id];
        visual.portal.visible=false;
        if(gate.systemId!==flight.systemId)continue;
        const distance=flight.camera.position.distanceToSquared(axis.fromArray(gate.position));
        if(distance>18000**2)continue;
        if(!active||distance<active.distance){
            visual.distance=distance;active=visual;
        }
    }
    const point=tunnel.visible?LOCATIONS[jump.fromLocationId]:active&&LOCATIONS[active.id];
    if(!point)return;
    if(!skies.current(point.systemId)||!skies.current(point.destinationSystemId)){
        if(tunnel.visible||point.id===flight.armedJumpPointId)skies.prepare(point);
        else skies.queue(point);
    }
    const local=skies.targets.get(point.systemId), remote=skies.targets.get(point.destinationSystemId);
    if(!local||!remote)return;
    if(tunnel.visible){
        const u=tunnel.material.uniforms;
        flight.passage??=new Passage();
        flight.passage.update(flight,jump,point,t,u);
        u.origin.value=local.texture;u.destination.value=remote.texture;
        const blend=THREE.MathUtils.smoothstep(t,0,.24)*(1-THREE.MathUtils.smoothstep(t,GATE_SWAP_SECONDS+.12,GATE_TUNNEL_SECONDS));
        u.state.value.set(clock+(moving?t*1.25:0),1,t/GATE_TUNNEL_SECONDS,blend);
        if(flight.systemId===point.systemId && blend===1)return;
    }
    if(!active)return;
    const mesh=active.portal,u=mesh.material.uniforms;
    const armed=active.id===flight.armedJumpPointId || (tunnel.visible && flight.systemId===point.systemId);
    const returning=active.id===arrivalGateId;
    mesh.visible=true;
    flight.insideWormhole=armed && active.distance < (LOCATIONS[active.id].radius*GATE_APERTURE*.99)**2;
    const swapped=flight.systemId!==point.systemId;
    u.origin.value=swapped?remote.texture:local.texture;
    u.destination.value=swapped?local.texture:remote.texture;
    u.state.value.set(clock,armed?1:.13,returning?-1:0,armed?1:.86);
}
