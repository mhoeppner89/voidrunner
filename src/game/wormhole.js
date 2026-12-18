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

// In aperture units the two caps intersect at r=1, z=0. Their centres
// are +/-2.4 and their radii 2.6, leaving 0.2 of rise on each face.
const rise=.2, offset=(1-rise*rise)/(2*rise);

// One depth-tested draw behind the real frame and nearby ships. The mesh
// bounds the rays to trace. Both skies use transferGatePose's -Z travel axis.
export function createWormhole(gate, membrane=false) {
    const radius=gate.radius*GATE_APERTURE;
    const material=createFlightEffectMaterial({
        defines:{GATE_MEMBRANE:Number(membrane)},
        uniforms:{
            origin:{value:null},destination:{value:null},
            nearFrame:{value:new THREE.Matrix3()},farFrame:{value:new THREE.Matrix3()},
            viewToPath:{value:new THREE.Matrix3()},aperture:{value:radius},
            state:{value:new THREE.Vector4()},opening:{value:0},
            eye:{value:new THREE.Vector3(0,0,2)},accent:{value:new THREE.Color(gate.accent)},
            membrane:{value:Number(membrane)},swell:{value:0},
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
            #if GATE_MEMBRANE
            uniform vec3 eye, accent;
            uniform float membrane, swell;
            // Intersect the two ray intervals, including at a grazing angle
            // where the ray can hit either cap without crossing the plane.
            vec4 horizon(){
                vec3 d=normalize(ray);
                const vec2 centers=vec2(${offset},-${offset});
                vec2 b=dot(eye,d)+centers*d.z;
                vec2 det=b*b+1.-dot(eye,eye)-2.*centers*eye.z;
                vec2 span=sqrt(max(det,vec2(0.)));
                vec2 enter=-b-span, leave=-b+span;
                float t=max(enter.x,enter.y);
                if(min(det.x,det.y)<0. || min(leave.x,leave.y)<max(t,0.))return vec4(0.);
                vec3 hit=eye+t*d;
                vec3 normal=normalize(hit+vec3(0.,0.,enter.x>enter.y?centers.x:centers.y));
                float r=length(hit.xy);
                float rim=smoothstep(.76,.975,r);
                float grazing=1.-smoothstep(.16,.43,eye.z/length(eye));
                float fresnel=1.-clamp(-dot(d,normal),0.,1.);
                // The centre looks down the pilot's actual sight line. Only
                // the last fifth of the aperture gathers a wider arc of sky.
                float time=state.x;
                vec2 wave=sin(vec2(dot(hit.xy,vec2(4.3,2.1))+time,
                                   dot(hit.xy,vec2(-2.6,5.7))-time*.81));
                vec3 through=d*(1.-.72*rim);
                through.xy+=hit.xy*(.12+.94*rim)+wave*(.009+.028*swell)*(1.-rim);
                vec3 color=textureCube(destination,farFrame*through).rgb;
                float reflection=max(grazing,rim*fresnel*fresnel);
                if(reflection>0.)
                    color=mix(color,textureCube(origin,nearFrame*reflect(d,normal)).rgb,reflection);
                // A dark photon band separates the compressed sky from
                // the charge rail. All of its light stays on the caps.
                float seam=smoothstep(.968,1.,r);
                float band=smoothstep(.923,.959,r);
                color*=mix(1.55+rim*2.7,.065,band);
                color+=accent*seam*(2.85+1.5*fresnel*fresnel);
                return vec4(color,1.);
            }
            #endif
            vec4 transit(){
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
                    return vec4(sky+flash,alpha);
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
                return vec4(mix(sky,color,lens)+flash,alpha);
            }
            void main(){
                #if GATE_MEMBRANE
                vec4 result=horizon();
                if(membrane<1.){
                    vec4 crossing=transit();
                    // The live local sky remains visible on rays that
                    // miss the membrane until the crossing covers them.
                    if(result.a==0.)result=vec4(crossing.rgb,1.-membrane);
                    else result=mix(crossing,result,membrane);
                }
                if(result.a==0.)discard;
                #else
                vec4 result=transit();
                #endif
                gl_FragColor=vec4(finiteColour(result.rgb),result.a);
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
    const radius=point.radius*GATE_APERTURE;
    const eye=u.eye.value.copy(relative).applyQuaternion(active.toPath).multiplyScalar(1/radius);
    // Predict only the light, never the crossing. A pilot who stops or
    // turns away inside the sphere keeps control and the ordinary lens.
    const closing=armed && flight.gateVelocity?sign*relative.fromArray(flight.gateVelocity).dot(axis):0;
    const lead=closing>0 && active.distance<radius**2?Math.abs(axial)/closing:Infinity;
    const age=returning && jump?.entrySign?flight.hyperdriveFxProgress*GATE_SETTLE_SECONDS:Infinity;
    const release=returning?THREE.MathUtils.smoothstep(age,.085,GATE_SETTLE_SECONDS):-1;
    const pulse=returning?1-THREE.MathUtils.smoothstep(age,.035,.25):1-THREE.MathUtils.smoothstep(lead,0,GATE_LENS_LEAD);
    const reduced=flight.reducedHyperdriveMotion;
    const charge=armed?1:returning?1-.87*release:.13;
    // Start the handoff at sphere entry. Dividing by axial distance
    // shortens it on glancing passes, before the eye reaches either cap.
    const depth=(1-eye.lengthSq())/Math.max(.00001,eye.z);
    u.membrane.value=armed?1-Math.max(pulse,THREE.MathUtils.smoothstep(depth,0,.9)):0;
    // Both variants are warm. Drop the cap intersection entirely once the
    // crossing fills the view, especially on software WebGL.
    const membrane=Number(u.membrane.value>0);
    if(mesh.material.defines.GATE_MEMBRANE!==membrane){
        mesh.material.defines.GATE_MEMBRANE=membrane;
        mesh.material.needsUpdate=true;
    }
    const sinceEntry=flight.skyTime-(flight.gateEnteredAt??-Infinity);
    u.swell.value=armed&&!reduced?THREE.MathUtils.smoothstep(sinceEntry,0,.12)*
        (1-THREE.MathUtils.smoothstep(sinceEntry,.12,.68)):0;
    // Tighten the proxy outside. The slight overscan covers the chords
    // between mesh vertices. The exact ray intersection clips the edge.
    if(armed && active.distance>=radius**2)mesh.scale.set(1.005,1.005,rise+.005);
    else mesh.scale.setScalar(1);
    u.opening.value=(reduced?.3:1)*(returning?1+release:pulse);
    u.state.value.set(reduced?0:flight.skyTime*.54,charge,reduced?pulse*.3:pulse,release);
    illuminate(active,(reduced?.25:1)*(1-THREE.MathUtils.smoothstep(Math.min(age,lead),.025,.115)));
    mesh.visible=true;
    flight.insideWormhole=(armed||release===0) && !u.membrane.value && active.distance<(radius*.99)**2;
}
