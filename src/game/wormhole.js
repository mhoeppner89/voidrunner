import * as THREE from 'three';
import {LOCATIONS,sunPositionForSystem} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {GATE_APERTURE,gateTravelFrame,gateNormal} from './gateGeometry.js';
import {GATE_SETTLE_SECONDS} from './jumpArrival.js';
import {systemStarProfile,companionSunPosition} from './spaceLighting.js';
import {companionGlint,dressSkyLayer,starGlint} from './systemSky.js';
import {createFlightEffectMaterial} from './flightDepth.js';
import {FINITE_COLOUR_GLSL} from './pixelResolve.js';

const axis=new THREE.Vector3(), relative=new THREE.Vector3();
const rotation=new THREE.Quaternion(), matrix=new THREE.Matrix4();

// Borrow the flight sky's artwork. Dress private copies of its layers exactly as
// setSystem would for this system, without touching live lights or bodies.
function skyLayers(flight,id,style) {
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(style.clear);
    function copy(source){
        const layer=source.clone(false);
        layer.material=source.material.clone();
        scene.add(layer);
        return layer;
    }
    for(const child of flight.skyLayers)dressSkyLayer(copy(child),id,flight.skyGeometries,true);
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
        const glint=i?[companionGlint(profile)]:starGlint(profile);
        for(let j=0;j<glint.length;j++){
            const {inner,outer,size,opacity,limb,fall}=glint[j],halo=copy(flight.starCoronas[j]);
            halo.position.copy(disc.position);halo.visible=true;
            halo.material.map=flight.starTexture(inner,outer,limb,fall);halo.material.opacity=opacity;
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
            let captured=false;
            try {
                shadows.needsUpdate=false;
                camera.update(renderer,scene);
                captured=true;
            } finally {
                renderer.setRenderTarget(previous);
                shadows.needsUpdate=update;
                // Disposing the last owner releases the sky-only programs.
                // Hold the cloned paints with their two cubes, so the next
                // capture can reuse them without linking in visible flight.
                for(const paint of target.skyPaints??[])paint.dispose();
                if(captured)target.skyPaints=scene.children.map(layer=>layer.material);
                else{
                    this.targets.delete(id);
                    for(const layer of scene.children)layer.material.dispose();
                    target.dispose();
                }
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
        for(const target of this.targets.values()){
            for(const paint of target.skyPaints??[])paint.dispose();
            target.dispose();
        }
        this.targets.clear();
    }
}

// In aperture units the two caps intersect at r=1, z=0. Their centres
// are +/-2.4 and their radii 2.6, leaving 0.2 of rise on each face.
const rise=.2, offset=(1-rise*rise)/(2*rise);

// The back of a closed, slightly oversized proxy supplies rays even when
// the eye or its near plane is between the caps. Move vertices only along
// those rays so the near clip cannot cut a hole in the projected aperture.
// Keep the draw behind the real, depth-tested ring and passing traffic.
export function createWormhole(gate) {
    const radius=gate.radius*GATE_APERTURE;
    const material=createFlightEffectMaterial({
        uniforms:{
            localSky:{value:null},remoteSky:{value:null},
            localFrame:{value:new THREE.Matrix3()},remoteFrame:{value:new THREE.Matrix3()},
            viewToPath:{value:new THREE.Matrix3()},aperture:{value:radius},
            eye:{value:new THREE.Vector3(0,0,2)},accent:{value:new THREE.Color(gate.accent)},
            face:{value:0},skin:{value:0},time:{value:0},swell:{value:0},wave:{value:new THREE.Vector4()},
        },
        transparent:true,depthWrite:false,side:THREE.BackSide,
        vertexShader:`
            uniform mat3 viewToPath;
            uniform float aperture;
            varying vec3 ray;
            void main(){
                vec4 view=modelViewMatrix*vec4(position,1.);
                view.xyz*=max(1.,(length(modelViewMatrix[3].xyz)+2.5*aperture)/max(.001,length(view.xyz)));
                ray=viewToPath*view.xyz;
                gl_Position=projectionMatrix*view;
            }`,
        fragmentShader:`
            uniform samplerCube localSky, remoteSky;
            uniform mat3 localFrame, remoteFrame;
            uniform vec3 eye, accent;
            uniform float face, skin, time, swell;
            uniform vec4 wave;
            varying vec3 ray;
            ${FINITE_COLOUR_GLSL}
            // The dormant gate retains its dim, two-colour halo. Measure
            // the ring on the glass so it also fits an edge-on aperture.
            vec3 idle(vec2 p){
                float r=length(p);
                vec2 bearing=p/max(.0001,r);
                float wobble=sin(dot(bearing,vec2(4.,-2.))+time)*.006
                            +sin(dot(bearing,vec2(3.,7.))-time*.74)*.003;
                float b=r/(.89*(1.+wobble));
                float edge=b-1., width=abs(edge);
                float ring=1./(1.+640.*edge*edge);
                float focus=1./(1.+55.*edge*edge);
                float curve=1./(.15+width);
                float bend=b*(1.55+.4786*curve);
                vec3 color=textureCube(remoteSky,remoteFrame*vec3(bearing*sin(bend),-cos(bend))).rgb;
                if(edge>-.032){
                    float angle=1.36-b*(.8+.65*curve)+.24*sin(time*.45);
                    vec3 local=textureCube(localSky,localFrame*vec3(bearing*sin(angle),-cos(angle))).rgb;
                    color=mix(color,local,smoothstep(-.032,.02,edge));
                }
                float highlight=.54+.46*sin(dot(bearing,vec2(-2.,3.))+time*.33);
                vec3 light=mix(vec3(.23,.095,.028),vec3(.07,.20,.32),smoothstep(-.016,.016,edge));
                return color*(.606+2.65*focus+3.*ring)+light*(ring+.09*focus)*.53*(.48+highlight);
            }
            void main(){
                vec3 d=normalize(ray);
                const vec2 centers=vec2(${offset},-${offset});
                vec2 b=dot(eye,d)+centers*d.z;
                vec2 det=b*b+1.-dot(eye,eye)-2.*centers*eye.z;
                vec2 span=sqrt(max(det,vec2(0.)));
                vec2 enter=-b-span, leave=-b+span;
                float first=max(enter.x,enter.y), last=min(leave.x,leave.y);
                if(min(det.x,det.y)<0. || last<max(first,0.))discard;
                vec3 hit=eye+max(first,0.)*d;
                if(face==0.){
                    gl_FragColor=vec4(finiteColour(idle(first<0.?eye.xy+last*d.xy:hit.xy)),.8782);
                    return;
                }
                // Outside, shade the visible cap. Inside, the side the ray
                // leaves on tells us whether it crossed the open disk. The
                // two weights exchange roles at the swap, even for rays
                // almost parallel to the plane. Leave the local scene live.
                float exitZ=eye.z+last*d.z;
                float through=smoothstep(-.018,.018,-face*exitZ);
                float surface=smoothstep(0.,.28,first);
                float alpha=mix(through,1.,max(surface,skin));
                if(alpha<=0.)discard;
                vec3 color;
                if(surface>0.){
                    vec3 normal=normalize(hit+vec3(0.,0.,enter.x>enter.y?centers.x:centers.y));
                    float r=length(hit.xy);
                    float rim=smoothstep(.76,.975,r);
                    float grazing=1.-smoothstep(.16,.43,abs(eye.z)/length(eye));
                    float fresnel=1.-clamp(-dot(d,normal),0.,1.);
                    vec2 shimmer=sin(vec2(dot(hit.xy,vec2(4.3,2.1))+time,
                                          dot(hit.xy,vec2(-2.6,5.7))-time*.81));
                    vec3 bent=d*(1.-.72*rim);
                    bent.xy+=hit.xy*(.12+.94*rim)+shimmer*(.009+.028*swell)*(1.-rim);
                    color=textureCube(remoteSky,remoteFrame*mix(d,bent,surface)).rgb;
                    float reflection=max(grazing,rim*fresnel*fresnel)*surface;
                    if(reflection>0.)
                        color=mix(color,textureCube(localSky,localFrame*reflect(d,normal)).rgb,reflection);
                    float seam=smoothstep(.968,1.,r);
                    float band=smoothstep(.923,.959,r);
                    color*=mix(1.,mix(1.55+rim*2.7,.065,band),surface);
                    color+=accent*seam*(2.85+1.5*fresnel*fresnel)*surface;
                }else{
                    // At the join, match each live sky to its own cube on
                    // its side of the glass. This keeps individual stars and
                    // distant bodies from popping when the worlds exchange.
                    if(through<=0.)color=textureCube(localSky,localFrame*d).rgb;
                    else{
                        color=textureCube(remoteSky,remoteFrame*d).rgb;
                        if(skin>0. && through<1.)
                            color=mix(textureCube(localSky,localFrame*d).rgb,color,through/alpha);
                    }
                }
                // The crest starts at the swept intersection, in aperture
                // coordinates. It remains on the glass after control returns.
                if(wave.w>0. && through>0.){
                    float t=clamp(-eye.z/(abs(d.z)<.00001?.00001:d.z),0.,last);
                    float radial=length(eye.xy+t*d.xy-wave.xy);
                    float radius=wave.z*(.24+.19*wave.z);
                    float edge=(radial-radius)/clamp(.09*radius,.001,.012);
                    float crest=1./(1.+edge*edge);
                    float fringe=1./(1.+.13*edge*edge);
                    color+=accent*(.085*crest+.015*fringe)*wave.w*through;
                }
                gl_FragColor=vec4(finiteColour(color),alpha);
            }`,
    });
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,56,36),material);
    mesh.scale.set(1.005,1.005,rise+.005);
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
    flight.gateCoversSky=false;
    let active;
    for(const visual of flight.jumpPointVisuals){
        const gate=LOCATIONS[visual.id];
        visual.portal.visible=false;
        if(gate.systemId!==flight.systemId)continue;
        const distance=flight.camera.position.distanceToSquared(axis.fromArray(gate.position));
        // Keep the detailed ring throughout lensing. Outside it, switch
        // only at a small apparent size, with a two-pixel dead band.
        if(visual.distant) {
            const pixels=visual.distant.visible?14:12;
            const limit=gate.radius*flight.viewportHeight*flight.camera.projectionMatrix.elements[5]/pixels;
            const far=distance>18000**2 && distance>limit*limit;
            if(far!==visual.distant.visible){
                visual.distant.visible=far;
                visual.frame.visible=!far;
            }
        }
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
        const here=gateTravelFrame(point,returning?-1:sign);
        const there=gateTravelFrame(other,returning?sign:-1);
        active.toPath=here.clone().invert();
        u.localFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(here));
        u.remoteFrame.value.setFromMatrix4(matrix.makeRotationFromQuaternion(there));
    }
    rotation.copy(active.toPath).multiply(flight.camera.quaternion);
    u.viewToPath.value.setFromMatrix4(matrix.makeRotationFromQuaternion(rotation));
    u.localSky.value=local.texture;
    u.remoteSky.value=remote.texture;
    const radius=point.radius*GATE_APERTURE;
    const eye=u.eye.value.copy(relative).applyQuaternion(active.toPath).multiplyScalar(1/radius);
    // A pilot can reverse inside the protected sphere after the coast.
    // The local side changes then, even though no jump was triggered.
    u.face.value=returning?(jump?.entrySign || axial<=0?-1:1):armed?1:0;
    const reduced=flight.reducedHyperdriveMotion;
    u.time.value=reduced?0:flight.skyTime*.54;
    const sinceEntry=flight.skyTime-(flight.gateEnteredAt??-Infinity);
    u.swell.value=armed&&!reduced?THREE.MathUtils.smoothstep(sinceEntry,0,.12)*
        (1-THREE.MathUtils.smoothstep(sinceEntry,.12,.68)):0;
    if(returning && jump?.entrySign){
        active.crossedAt=flight.skyTime-flight.hyperdriveFxProgress*GATE_SETTLE_SECONDS;
        active.contact=jump.contact;
    }
    const age=flight.skyTime-(active.crossedAt??-Infinity);
    // Restrict the join to the glass, including near its tapered rim.
    const thickness=Math.min(.085,Math.max(0,1-eye.x*eye.x-eye.y*eye.y)*rise);
    const skin=thickness>0?1-THREE.MathUtils.smoothstep(Math.abs(eye.z),.1*thickness,thickness):0;
    u.skin.value=returning?skin*(1-THREE.MathUtils.smoothstep(age,.025,GATE_SETTLE_SECONDS)):armed?skin:0;
    flight.gateCoversSky=u.skin.value===1;
    const strength=reduced?.25:1;
    if((armed || returning) && age>=0 && age<2.8){
        // Re-arming from the system side turns the travel frame over.
        const x=(active.contact?.[0]??0)*(!returning && sign>0?-1:1);
        u.wave.value.set(x,active.contact?.[1]??0,age,strength*
            THREE.MathUtils.smoothstep(age,0,.09)*(1-THREE.MathUtils.smoothstep(age,1.6,2.8)));
    }else u.wave.value.set(0,0,0,0);
    illuminate(active,strength*u.skin.value);
    mesh.visible=true;
}
