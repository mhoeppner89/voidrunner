// The radar decoy and the proximity charges in flight. One pooled mesh per
// device, one lamp program for every light, ring and motor flare.
import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {CHARGE_FUSE_SECONDS,CHARGE_LIMIT} from './tacticalDevices.js';

const AMBER=0xffb13d, RED=0xff3b2a, CYAN=0x86ecff, MOTOR=0xffc98a;
const HOT=new THREE.Color(0xfff0d8);

// Merge simple solids into one flat-shaded, vertex-coloured mesh.
function assemble(parts) {
    const positions=[],normals=[],colors=[],color=new THREE.Color();
    for(const [solid,paint,x=0,y=0,z=0,turn] of parts){
        if(turn)solid.rotateZ(turn);
        solid.translate(x,y,z);
        const flat=solid.index?solid.toNonIndexed():solid;
        flat.computeVertexNormals();
        color.setHex(paint);
        positions.push(...flat.attributes.position.array);normals.push(...flat.attributes.normal.array);
        for(let i=0;i<flat.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
        flat.dispose();solid.dispose();
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeBoundingSphere();
    return geometry;
}
const barrel=(top,bottom,length,sides=8)=>new THREE.CylinderGeometry(top,bottom,length,sides).rotateX(Math.PI/2);
function chargeGeometry() {
    const steel=0x59636f,dark=0x252c35,band=0xd9962e;
    const parts=[[barrel(.95,.95,1.5),steel],[barrel(1.06,1.06,.34),band],[barrel(.6,.95,.45),dark,0,0,-.97],[barrel(.95,.6,.45),dark,0,0,.97]];
    // Three sprung feelers make the live charge read differently from a round.
    for(let i=0;i<3;i++){
        const turn=i*Math.PI*2/3,arm=new THREE.BoxGeometry(.18,1.5,.24).translate(0,1.55,0),tip=new THREE.BoxGeometry(.42,.24,.5).translate(0,2.35,0);
        parts.push([arm,dark,0,0,0,turn],[tip,band,0,0,0,turn]);
    }
    return assemble(parts);
}
function decoyGeometry() {
    const foil=0xc9d6df,dark=0x39434e;
    const parts=[[barrel(.42,.55,2.6),dark],[barrel(.1,.42,.6),foil,0,0,-1.6]];
    // A corner reflector: crossed plates return the pulse in every direction.
    for(let i=0;i<4;i++)parts.push([new THREE.BoxGeometry(.08,1.9,1.5).translate(0,1.35,-.2),foil,0,0,0,i*Math.PI/2+Math.PI/4]);
    parts.push([new THREE.BoxGeometry(3.1,3.1,.08),foil,0,0,.35,Math.PI/4]);
    return assemble(parts);
}

const vertexShader=`
uniform float size,leastAngle,largestAngle; varying vec2 coord;
void main(){
    vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
    float depth=max(.01,-eye.z);
    eye.xy+=position.xy*2.*clamp(size,depth*leastAngle,depth*largestAngle);
    gl_Position=projectionMatrix*eye; coord=uv*2.-1.;
}`;
const fragmentShader=`
uniform vec3 color; uniform float strength,ring; varying vec2 coord;
void main(){
    float r=length(coord); if(r>=1.)discard;
    float glow=exp(-r*r*7.)+.9*(1.-smoothstep(.1,.24,r));
    // Break the sweep at the axes. Keep the centre clear when looking
    // through a nearby activation radius at a ship on the far side.
    float width=clamp(fwidth(r)*1.3,.018,.095);
    float stroke=1.-smoothstep(.0,width,abs(r-.94));
    float edge=stroke*smoothstep(.045,.065,min(abs(coord.x),abs(coord.y)))+.025*r*r;
    vec3 tone=mix(mix(color,vec3(1.),1.-smoothstep(.04,.2,r)),color,ring);
    gl_FragColor=vec4(tone*mix(glow,edge,ring)*strength,1.);
}`;

export class TacticalDeviceFx {
    constructor() {
        this.root=new THREE.Group();
        this.root.name='Tactical devices';
        this.quad=new THREE.PlaneGeometry(1,1);
        this.hull=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.48,flatShading:true});
        const charge=this.chargeGeometry=chargeGeometry();
        this.charges=Array.from({length:CHARGE_LIMIT},()=>({
            ...this.body(charge),lamp:this.lamp(RED,.9,.0045,.03),zone:this.lamp(RED,1,0,1.2,1),
        }));
        this.decoyGeometry=decoyGeometry();
        this.decoy={...this.body(this.decoyGeometry),lamp:this.lamp(CYAN,1.6,.004,.035),motor:this.lamp(MOTOR,2.2,.003,.04),zone:this.lamp(CYAN,1,0,.3,1)};
        this.offset=new THREE.Vector3();
        for(const view of [...this.charges,this.decoy])
            this.root.add(view.mesh,view.lamp,view.zone,...view.motor?[view.motor]:[]);
    }
    body(geometry) {
        const mesh=new THREE.Mesh(geometry,this.hull);
        mesh.raycast=()=>{};
        return {mesh,serial:0};
    }
    lamp(color,size,leastAngle,largestAngle,ring=0) {
        const material=createFlightEffectMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
            blending:THREE.AdditiveBlending,uniforms:{color:{value:new THREE.Color(color)},size:{value:size},strength:{value:1},
                ring:{value:ring},leastAngle:{value:leastAngle},largestAngle:{value:largestAngle}}});
        const mesh=new THREE.Mesh(this.quad,material);
        mesh.frustumCulled=false;mesh.renderOrder=4;mesh.raycast=()=>{};
        return mesh;
    }
    show(view,live) {
        view.mesh.visible=view.lamp.visible=live;
        if(!live){view.zone.visible=false;if(view.motor)view.motor.visible=false;}
    }
    place(view,device,alpha) {
        view.mesh.position.lerpVectors(device.previous,device.point,alpha);
        view.lamp.position.copy(view.mesh.position);
        view.zone.position.copy(view.mesh.position);
    }
    // Everything animates from the device's own fixed-step age, so the lamps
    // hold still while the flight is paused.
    sync(state,alpha) {
        for(let i=0;i<this.charges.length;i++){
            const c=state.charges[i],view=this.charges[i];
            this.show(view,c.live);
            if(!c.live)continue;
            this.place(view,c,alpha);
            view.mesh.rotation.set(c.serial*1.7+c.age*.35,c.serial*2.3,c.age*.6);
            const lamp=view.lamp.material.uniforms,zone=view.zone.material.uniforms;
            if(c.fuse>=0){
                const flash=c.fuse*16%1<.55;
                if(flash)lamp.color.value.copy(HOT);else lamp.color.value.setHex(RED);
                lamp.size.value=flash?3.4:1.6;lamp.strength.value=flash?2.2:1;
                const grow=Math.min(1,c.fuse/(CHARGE_FUSE_SECONDS*.6));
                view.zone.visible=true;zone.size.value=c.trigger*grow;zone.strength.value=1.5*(1-.6*grow);
            }else if(!c.armed){
                const blink=c.age*5%1<.45;
                lamp.color.value.setHex(AMBER);lamp.size.value=.9;lamp.strength.value=blink?1.2:.12;
                view.zone.visible=false;
            }else{
                // One sweep on arming marks the ground the charge now holds.
                const sweep=c.armedAge/.7,beat=c.age*1.25%1;
                lamp.color.value.setHex(RED);lamp.size.value=1.05;lamp.strength.value=beat<.2?1.5:.55;
                view.zone.visible=sweep<1;zone.size.value=c.trigger*Math.sqrt(Math.min(1,sweep));zone.strength.value=.9*Math.max(0,1-sweep);
            }
        }
        const d=state.decoy,view=this.decoy;
        this.show(view,d.live);
        if(d.live){
            this.place(view,d,alpha);
            const heading=this.offset.copy(d.motion).normalize();
            view.mesh.quaternion.setFromUnitVectors(FORWARD,heading);
            view.mesh.rotateZ(d.age*2.4);
            // The plates spring open once clear of the ship.
            view.mesh.scale.setScalar(.45+.55*Math.min(1,d.age/.35));
            const last=d.life-d.age<1.2,beat=d.age*(last?6:2)%1,lamp=view.lamp.material.uniforms,zone=view.zone.material.uniforms;
            lamp.strength.value=beat<.25?1.8:.5;
            const ring=d.age*.9%1;
            view.zone.visible=true;zone.size.value=4+26*ring;zone.strength.value=.7*(1-ring);
            view.motor.visible=true;
            view.motor.position.copy(view.mesh.position).addScaledVector(heading,-1.9);
            view.motor.material.uniforms.strength.value=.9+.25*Math.sin(d.age*61);
        }
    }
    dispose() {
        this.root.removeFromParent();
        this.quad.dispose();this.chargeGeometry.dispose();this.decoyGeometry.dispose();this.hull.dispose();
        for(const view of [...this.charges,this.decoy])for(const part of [view.lamp,view.zone,view.motor])part?.material.dispose();
    }
}
const FORWARD=new THREE.Vector3(0,0,-1);
