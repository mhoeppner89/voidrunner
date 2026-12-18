import * as THREE from 'three';
import {LOCATIONS,sunPositionForSystem} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {GATE_APERTURE,gateTravelFrame,gateNormal} from './gateGeometry.js';
import {GATE_LENS_LEAD,GATE_SETTLE_SECONDS} from './jumpArrival.js';
import {systemStarProfile,companionSunPosition} from './spaceLighting.js';
import {createFlightEffectMaterial} from './flightDepth.js';
import {FINITE_COLOUR_GLSL} from './pixelResolve.js';

const axis=new THREE.Vector3(), relative=new THREE.Vector3();
const rotation=new THREE.Quaternion(), matrix=new THREE.Matrix4();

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

// A single depth-tested sphere stays behind the real frame and nearby ships.
// Its two sky frames use the same local -Z travel axis as transferGatePose.
export function createWormhole(gate) {
    const radius=gate.radius*GATE_APERTURE;
    const material=createFlightEffectMaterial({
        uniforms:{
            origin:{value:null},destination:{value:null},
            nearFrame:{value:new THREE.Matrix3()},farFrame:{value:new THREE.Matrix3()},
            viewToPath:{value:new THREE.Matrix3()},aperture:{value:radius},
            state:{value:new THREE.Vector4()},opening:{value:0},
        },
        transparent:true,depthWrite:false,side:THREE.BackSide,
        vertexShader:`
            uniform float aperture;
            uniform mat3 viewToPath;
            uniform vec4 state;
            varying vec3 ray;
            varying vec4 lensRay;
            void main(){
                vec4 view=modelViewMatrix*vec4(position,1.);
                vec3 center=viewToPath*modelViewMatrix[3].xyz/aperture;
                float distance=length(center);
                view.xyz*=max(1.,(distance+2.5)*aperture/max(.001,length(view.xyz)));
                ray=viewToPath*view.xyz;
                // Lock to the physical axis near the plane, including a
                // glancing pass where the centre moves across the canopy.
                vec3 axis=center/max(distance,.0001);
                float inside=max(state.z,1.-smoothstep(.2,1.08,distance));
                vec3 aim=mix(state.w>=0.?-axis:axis,vec3(0.,0.,-1.),inside);
                aim/=max(length(aim),.0001);
                // Rotate aim onto -Z. Projecting the tangent onto the gate's
                // XY plane would flatten the bearing on off-axis approaches.
                float along=dot(ray,aim);
                vec2 tangent=ray.xy+aim.xy*((ray.z-along)/max(1.-aim.z,.0001));
                lensRay=vec4(tangent,-along,max(distance,1.58));
                gl_Position=projectionMatrix*view;
            }`,
        fragmentShader:`
            uniform samplerCube origin, destination;
            uniform mat3 nearFrame, farFrame;
            uniform vec4 state;
            uniform float opening;
            varying vec3 ray;
            varying vec4 lensRay;
            ${FINITE_COLOUR_GLSL}
            vec3 skyRay(vec2 bearing,float angle){
                return vec3(bearing*sin(angle),-cos(angle));
            }
            void main(){
                vec3 dir=normalize(lensRay.xyz);
                float time=state.x, charge=state.y, pulse=state.z;
                bool returning=state.w>=0.;
                float release=max(0.,state.w);
                bool rear=dir.z>0.;
                // The projected radius flattens at a right angle. Fade both
                // caps into the same unbent sky before the outer curve stalls
                // (b < 1.44 at rest). Even at peak leave the equator clear.
                float lens=smoothstep(.60,.76,abs(dir.z)+.44*pulse);
                float alpha=returning?mix(1.,rear?.86*lens:0.,release):mix(.86,1.,charge);
                if(alpha<=0.)discard;
                vec3 flash=vec3(.075,.145,.225)*pulse*pulse*pulse;
                float gain=.49+charge*.89;
                vec3 sky=vec3(0.);
                if(lens<1.)sky=textureCube(origin,nearFrame*ray).rgb*gain;
                if(lens==0.){
                    gl_FragColor=vec4(finiteColour(sky+flash),alpha);
                    return;
                }
                float angle=length(dir.xy);
                vec2 bearing=dir.xy/max(angle,.0001);
                float wobble=sin(dot(bearing,vec2(4.,-2.))+time)*.006
                            +sin(dot(bearing,vec2(3.,7.))-time*.74)*.003;
                // Only the rear lens contracts. The forward curve continues
                // out past the canopy and never sweeps back into the view.
                float boundary=.89+.56*(rear?pulse:opening);
                float b=angle*lensRay.w/(boundary*(1.+wobble));
                float edge=b-1., width=abs(edge);
                float ring=1./(1.+640.*edge*edge);
                float focus=1./(1.+55.*edge*edge);
                float curve=1./(.15+width);
                float bend=b*(1.55+(.45+.22*charge)*curve);
                vec3 color=vec3(0.);
                if(edge<.02){
                    vec3 sampleRay=skyRay(bearing,bend);
                    color=rear?textureCube(origin,nearFrame*(sampleRay*vec3(1.,1.,-1.))).rgb
                        :textureCube(destination,farFrame*sampleRay).rgb;
                }
                if(edge>-.032){
                    float nearAngle=1.36-b*(.8+.65*curve)+.24*sin(time*.45);
                    vec3 nearLight=rear?textureCube(destination,farFrame*skyRay(bearing,nearAngle)).rgb
                        :textureCube(origin,nearFrame*skyRay(bearing,nearAngle)).rgb;
                    color=mix(color,nearLight,smoothstep(-.032,.02,edge));
                }
                color*=gain+focus*(2.+charge*3.)+ring*3.;
                float highlight=.54+.46*sin(dot(bearing,vec2(-2.,3.))+time*.33);
                vec3 spectral=mix(vec3(.23,.095,.028),vec3(.07,.20,.32),smoothstep(-.016,.016,edge));
                color+=spectral*(ring+.09*focus)*(.4+charge)*(.48+highlight);
                // Resolve forward rays to the true unbent sky while bringing
                // the live destination scene up through it. Keep home aft.
                if(returning && !rear && release>0.)
                    color=mix(color,textureCube(destination,farFrame*ray).rgb,smoothstep(0.,.55,release));
                gl_FragColor=vec4(finiteColour(mix(sky,color,lens)+flash),alpha);
            }`,
    });
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,56,36),material);
    mesh.name='jump-aperture';
    mesh.renderOrder=1;
    mesh.visible=false;
    mesh.raycast=()=>{};
    return mesh;
}

// All current gates share the same assembly. Turning the whole frame over
// preserves even the asymmetric hatches, offset lamps and spinner phase.
// The sector and pylon collision boxes are symmetric under this half turn.
const flip=new THREE.Quaternion(0,1,0,0);
export function alignGateFrames(visuals,jump) {
    const from=visuals.find(v=>v.id===jump.fromLocationId);
    const to=visuals.find(v=>v.id===jump.toLocationId);
    if(!to)return;
    to.entrySign=jump.entrySign;
    if(!from)return;
    to.frame.quaternion.copy(from.frame.quaternion);
    if(jump.entrySign>0)to.frame.quaternion.premultiply(flip);
    to.spinner.rotation.z=from.spinner.rotation.z;
    to.phase=from.phase;
}

// Light the metal itself for a few frames. It stays opaque and depth-tested
// throughout the change of paint and system lighting.
const glow=new THREE.Color(.32,.54,.73);
function illuminate(visual,pulse) {
    if(!pulse && !visual.lit)return;
    if(!visual.paint){
        const paint=visual.paint=new Map();
        visual.frame.traverse(({material:m})=>{
            if(!m || paint.has(m))return;
            const channel=m.emissive??m.color;
            paint.set(m,{channel,base:channel.clone()});
        });
    }
    for(const {channel,base} of visual.paint.values())channel.copy(base).lerp(glow,pulse);
    visual.lit=pulse>0;
}

export function updateWormholes(flight,jump,arrivalGateId) {
    const skies=flight.gateSkies;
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
    if(!active)return;
    const point=LOCATIONS[active.id], other=LOCATIONS[point.destinationLocationId];
    const armed=active.id===flight.armedJumpPointId, returning=active.id===arrivalGateId;
    if(!skies.current(point.systemId)||!skies.current(other.systemId)){
        if(armed || returning)skies.prepare(point);
        else skies.queue(point);
    }
    const local=skies.targets.get(point.systemId), remote=skies.targets.get(other.systemId);
    if(!local||!remote)return;
    const mesh=active.portal,u=mesh.material.uniforms;
    relative.copy(flight.camera.position).sub(axis.fromArray(point.position));
    const axial=relative.dot(gateNormal(point,axis));
    const sign=returning?(active.entrySign??1):axial>0?-1:1;
    if(active.sign!==sign || active.returning!==returning){
        active.sign=sign;active.returning=returning;
        const entry=gateTravelFrame(returning?other:point,sign);
        const exit=gateTravelFrame(returning?point:other);
        active.toPath=(returning?exit:entry).clone().invert();
        u.nearFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(entry));
        u.farFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(exit));
    }
    rotation.copy(active.toPath).multiply(flight.camera.quaternion);
    u.viewToPath.value.setFromMatrix4(matrix.makeRotationFromQuaternion(rotation));
    u.origin.value=returning?remote.texture:local.texture;
    u.destination.value=returning?local.texture:remote.texture;
    // Predict only the light, never the crossing. A pilot who stops or
    // turns away inside the sphere keeps control and the ordinary lens.
    const closing=armed && flight.gateVelocity?sign*relative.fromArray(flight.gateVelocity).dot(axis):0;
    const lead=closing>0 && active.distance<(point.radius*GATE_APERTURE)**2?Math.abs(axial)/closing:Infinity;
    const age=returning && jump?.entrySign?flight.hyperdriveFxProgress*GATE_SETTLE_SECONDS:Infinity;
    const release=returning?THREE.MathUtils.smoothstep(age,.085,GATE_SETTLE_SECONDS):-1;
    const pulse=returning?1-THREE.MathUtils.smoothstep(age,.035,.25):1-THREE.MathUtils.smoothstep(lead,0,GATE_LENS_LEAD);
    const reduced=flight.reducedHyperdriveMotion;
    const charge=armed?1:returning?1-.87*release:.13;
    u.opening.value=(reduced?.3:1)*(returning?1+release:pulse);
    u.state.value.set(reduced?0:flight.skyTime*.54,charge,reduced?pulse*.3:pulse,release);
    illuminate(active,(reduced?.25:1)*(1-THREE.MathUtils.smoothstep(Math.min(age,lead),.025,.115)));
    mesh.visible=true;
    flight.insideWormhole=(armed||release===0) && active.distance<(point.radius*GATE_APERTURE*.99)**2;
}
