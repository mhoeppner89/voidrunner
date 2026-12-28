// Everything that clings to the hull on the way through the air: the shock
// layer and its wake, ablation flecks, condensation, lift jets, thrusters and
// the exhaust bell that opens as the pressure drops. All of it runs in shaders.
import * as THREE from 'three';

const additive={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false};
const NOISE='uniform sampler2D uNoise;float grain(vec2 p){return texture2D(uNoise,p).r;}';
const MAX_SHELLS=14,LAYERS=3;

export class DescentEffects{
    constructor(noise){
        const n=(value=0)=>({value}),v3=()=>({value:new THREE.Vector3()});
        this.u={uNoise:{value:noise},uFlow:v3(),uCentre:v3(),uLength:n(4),uGirth:n(1),uTime:n(),uHeat:n(),uVapour:n(),uCore:v3(),uSheet:v3(),uWake:v3(),uDamp:v3(),
            uTips:{value:[new THREE.Vector3(),new THREE.Vector3()]},uPower:{value:new THREE.Vector4()},uThin:n(),uPlume:v3(),uGrit:v3(),uFoot:v3(),uBlast:{value:new THREE.Vector4()}};
        this.group=new THREE.Group();this.group.name='Descent effects';
        this.shells=new THREE.Group();this.shells.matrixAutoUpdate=false;
        // Reuse the hull's own triangles. Each layer slides further down the
        // stream, so the glow wraps wings and engines instead of a sphere.
        this.shell=new THREE.ShaderMaterial({...additive,uniforms:this.u,vertexShader:`
            uniform vec3 uFlow,uCentre;uniform float uLength,uTime,uHeat,uVapour;
            varying float vFace,vAft,vLayer,vRim;varying vec2 vStream;
            void main(){
                float layer=float(gl_InstanceID);
                vec3 p=(modelMatrix*vec4(position,1.)).xyz,n=normalize(mat3(modelMatrix)*normal),r=p-uCentre;
                float s=dot(r,uFlow)/uLength,face=-dot(n,uFlow),aft=smoothstep(-.46,.46,s);
                vec3 side=r-uFlow*dot(r,uFlow);
                float hot=max(uHeat,.35*uVapour);
                // Swell from the axis, not along the facets, or hard edges tear.
                p+=normalize(side+uFlow*.001)*uLength*(.004+.020*layer)*hot-uFlow*uLength*.026*(layer+.3)*smoothstep(.05,-.5,s)*hot;
                float flutter=sin(uTime*(37.+layer*11.)+dot(side,vec3(5.1,3.7,4.9)))*.5+.5;
                p+=uFlow*uLength*layer*aft*aft*(.34+.17*flutter)*hot-side*.14*layer*aft;
                vFace=face;vAft=aft;vLayer=layer;vStream=vec2(atan(side.y+.001,side.x)*.7,s);
                vec3 eye=normalize(cameraPosition-p);vRim=1.-abs(dot(n,eye));
                gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            }`,fragmentShader:`
            ${NOISE}uniform vec3 uCore,uSheet,uWake,uDamp;uniform float uHeat,uVapour,uTime;
            varying float vFace,vAft,vLayer,vRim;varying vec2 vStream;
            void main(){
                float lick=grain(vec2(vStream.x*1.6+vLayer*.31,vStream.y*.42-uTime*1.7))*.62+grain(vec2(vStream.x*4.7,vStream.y*1.1-uTime*3.1))*.38;
                float tongue=smoothstep(.34,.70,lick),wind=smoothstep(-.10,.85,vFace);
                vec3 glow;
                if(vLayer<.5){
                    // Skin: white hot into the stream, dull red where it turns away.
                    float hot=wind*wind*(.72+.42*lick)+.10*smoothstep(-.5,.1,vFace)*tongue;
                    glow=mix(uSheet*.72,uCore*1.35,smoothstep(.38,.95,wind))*hot*(1.-.25*vRim)*uHeat*uHeat*1.35;
                }else{
                    float fall=(1.-vAft)*(1.-vAft*.4),veil=mix(.35,1.,vRim)*tongue;
                    glow=(mix(uWake,uSheet,fall)*.34+uCore*.22*fall*wind)*veil*(.24+fall)*uHeat/(.6+vLayer*.65);
                }
                // Hauling out of the dive wrings water from the air over the wings.
                float cone=smoothstep(.05,.55,-vFace)*smoothstep(.12,.55,vAft)*(1.-smoothstep(.80,1.,vAft))*step(.5,vLayer);
                glow+=uDamp*uVapour*cone*(.25+tongue)*.30;
                gl_FragColor=vec4(glow,1.);
            }`});
        this.group.add(this.shells);
        // One long blade of light from the shock front down the wake.
        const blade=new THREE.PlaneGeometry(2,1,1,28);blade.translate(0,.5,0);
        this.wake=new THREE.Mesh(blade,new THREE.ShaderMaterial({...additive,side:THREE.DoubleSide,uniforms:this.u,vertexShader:`
            uniform vec3 uFlow,uCentre;uniform float uLength,uGirth,uHeat;varying vec2 vLane;
            void main(){
                float s=position.y,along=mix(-.30,11.,s*s)*uLength;
                vec3 at=uCentre+uFlow*along,side=normalize(cross(uFlow,cameraPosition-at));
                float q=along/uLength,width=uGirth*(mix(1.15,.60,smoothstep(-.2,1.5,q))+.10*max(0.,q-1.5));
                vLane=vec2(position.x,q);
                gl_Position=projectionMatrix*viewMatrix*vec4(at+side*position.x*width,1.);
            }`,fragmentShader:`
            ${NOISE}uniform vec3 uCore,uSheet,uWake;uniform float uHeat,uTime;varying vec2 vLane;
            void main(){
                float x=abs(vLane.x),q=vLane.y;
                float streak=grain(vec2(vLane.x*.33+.2,q*.035-uTime*.62))*.6+grain(vec2(vLane.x*1.1,q*.09-uTime*1.35))*.4;
                float body=pow(max(0.,1.-x*x),1.6),thread=smoothstep(.40,.66,streak);
                float head=1.-smoothstep(-.2,1.0,q),fade=smoothstep(11.,1.0,q)*smoothstep(-.30,.45,q);
                vec3 glow=uSheet*head*body*.34+uCore*head*pow(body,4.)*.26;
                glow+=mix(uSheet,uWake,smoothstep(.4,4.5,q))*body*(.10+.62*thread)*fade*.62;
                gl_FragColor=vec4(glow*fade*uHeat,1.);
            }`}));
        this.wake.name='Shock wake';this.wake.frustumCulled=false;this.wake.renderOrder=8;
        // Flecks torn off the leading edges, thrown down the stream.
        const fleck=new THREE.InstancedBufferGeometry(),COUNT=44,seed=new Float32Array(COUNT*4);let s=771;
        for(let i=0;i<seed.length;i++){s=Math.imul(s,1664525)+1013904223>>>0;seed[i]=s/4294967296;}
        fleck.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));fleck.setIndex([0,1,2,0,2,3]);
        fleck.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,4));fleck.instanceCount=COUNT;
        this.flecks=new THREE.Mesh(fleck,new THREE.ShaderMaterial({...additive,side:THREE.DoubleSide,uniforms:this.u,vertexShader:`
            attribute vec4 seed;uniform vec3 uFlow,uCentre;uniform float uLength,uGirth,uTime,uHeat;varying float vGlow;
            void main(){
                float life=fract(seed.x+uTime*(1.1+seed.y*1.5)),far=life*life*(5.+7.*seed.z)-.25;
                vec3 a=normalize(cross(uFlow,vec3(.13,1.,.07))),b=cross(uFlow,a);float turn=seed.w*6.2832;
                vec3 at=uCentre+uFlow*far*uLength+(a*cos(turn)+b*sin(turn))*uGirth*(.25+.55*seed.z+life*.55);
                vec3 side=normalize(cross(uFlow,cameraPosition-at));
                at+=side*position.x*.010*(1.+seed.z)+uFlow*position.y*(.16+1.5*life);
                vGlow=(1.-life)*(1.-life)*smoothstep(0.,.08,life)*step(seed.y,.35+uHeat);
                gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
            }`,fragmentShader:`uniform vec3 uCore,uSheet;uniform float uHeat;varying float vGlow;void main(){gl_FragColor=vec4(mix(uSheet,uCore,vGlow)*vGlow*2.4*uHeat,1.);}`}));
        this.flecks.name='Ablation flecks';this.flecks.frustumCulled=false;this.flecks.renderOrder=9;
        // Condensed threads from both wingtips.
        const thread=new THREE.InstancedBufferGeometry().copy(blade);thread.instanceCount=2;
        this.threads=new THREE.Mesh(thread,new THREE.ShaderMaterial({...additive,blending:THREE.NormalBlending,side:THREE.DoubleSide,uniforms:this.u,vertexShader:`
            uniform vec3 uFlow,uTips[2];uniform float uLength;varying vec2 vLane;
            void main(){
                float along=position.y*position.y*uLength*4.6;vec3 at=(gl_InstanceID==0?uTips[0]:uTips[1])+uFlow*along;
                at+=vec3(0.,sin(along*.9+float(gl_InstanceID)*2.)*.012*along,0.);
                vec3 side=normalize(cross(uFlow,cameraPosition-at));vLane=vec2(position.x,position.y);
                gl_Position=projectionMatrix*viewMatrix*vec4(at+side*position.x*(.020+.020*along),1.);
            }`,fragmentShader:`
            ${NOISE}uniform vec3 uDamp;uniform float uVapour,uTime;varying vec2 vLane;
            void main(){
                float a=pow(max(0.,1.-vLane.x*vLane.x),1.5)*smoothstep(0.,.03,vLane.y)*(1.-vLane.y);
                a*=.45+.9*smoothstep(.36,.62,grain(vec2(vLane.x*.2,vLane.y*.8-uTime*.9)));
                gl_FragColor=vec4(uDamp,min(.62,a*uVapour*.72));
            }`}));
        this.threads.name='Wingtip vapour';this.threads.frustumCulled=false;this.threads.renderOrder=10;
        this.group.add(this.wake,this.flecks,this.threads);
        // Jets in hull space. kind 0 lifts, 1 starts a rotation, 2 stops it,
        // 3 is the open exhaust bell behind the engines.
        const jet=new THREE.InstancedBufferGeometry();
        jet.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));jet.setIndex([0,1,2,1,3,2]);
        this.jetOrigin=new THREE.InstancedBufferAttribute(new Float32Array(36),3);this.jetWay=new THREE.InstancedBufferAttribute(new Float32Array(36),3);this.jetShape=new THREE.InstancedBufferAttribute(new Float32Array(36),3);
        jet.setAttribute('origin',this.jetOrigin);jet.setAttribute('way',this.jetWay);jet.setAttribute('shape',this.jetShape);jet.instanceCount=9;
        this.jets=new THREE.Mesh(jet,new THREE.ShaderMaterial({...additive,side:THREE.DoubleSide,uniforms:this.u,vertexShader:`
            attribute vec3 origin,way,shape;uniform vec4 uPower;uniform float uThin,uTime;varying vec2 vLane;varying float vPower,vKind;
            void main(){
                vKind=shape.z;vPower=vKind<.5?uPower.x:vKind<1.5?uPower.y:vKind<2.5?uPower.z:uPower.w;
                vec3 at=(modelMatrix*vec4(origin,1.)).xyz,go=normalize(mat3(modelMatrix)*way);
                vec3 side=normalize(cross(go,cameraPosition-at));
                float open=vKind>2.5?1.:.30+.70*position.y,reach=shape.x*(.55+.45*vPower)*(1.+.05*sin(uTime*71.+origin.x*9.));
                // Dense air squeezes the exhaust. In thin air it opens into a bell.
                if(vKind>2.5)open=mix(.62,mix(.34,2.1,sqrt(position.y)),uThin);
                vLane=vec2(position.x,position.y);
                at+=go*position.y*reach+side*position.x*shape.y*open*(vKind<.5?1.+.8*uThin:1.);
                gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
            }`,fragmentShader:`
            ${NOISE}uniform float uThin,uTime;uniform vec3 uPlume;varying vec2 vLane;varying float vPower,vKind;
            void main(){
                float x=vLane.x*vLane.x,fall=1.-vLane.y,soft=max(0.,1.-x);
                float churn=.72+.5*grain(vec2(vLane.x*.16+.3,vLane.y*.32-uTime*2.4));
                vec3 glow;
                if(vKind<.5)glow=(vec3(.07,.46,1.55)*pow(soft,2.)+vec3(.55,1.1,1.5)*pow(soft,9.)*fall)*fall*fall*churn;
                else if(vKind<2.5)glow=uPlume*pow(soft,1.7)*fall*fall*churn*.95;
                else{
                    float shell=smoothstep(.1,.8,x)*soft*soft*2.4+pow(soft,4.)*.45,core=pow(soft,3.)*(.75+.35*sin(vLane.y*38.-uTime*9.)*(1.-vLane.y));
                    glow=mix(vec3(.20,.52,1.35)*core*fall*.9+vec3(.9,1.1,1.2)*pow(soft,12.)*fall*fall,vec3(.07,.27,.80)*shell*fall*fall*(.45+.8*grain(vec2(vLane.x*.5,vLane.y*.12-uTime*1.9))),uThin)*fall*churn;
                }
                gl_FragColor=vec4(glow*vPower,1.);
            }`}));
        this.jets.name='Lift and control jets';this.jets.frustumCulled=false;this.jets.renderOrder=11;this.jets.matrixAutoUpdate=false;
        this.group.add(this.jets);
        // Gas and dust driven outward along the pad. Air curls it over at the
        // edge. Without air every grain keeps its low, straight path.
        const skirt=new THREE.PlaneGeometry(1,1,48,9);skirt.translate(.5,.5,0);
        this.skirt=new THREE.Mesh(skirt,new THREE.ShaderMaterial({...additive,blending:THREE.NormalBlending,side:THREE.DoubleSide,uniforms:this.u,vertexShader:`
            uniform vec3 uFoot;uniform vec4 uBlast;uniform float uTime;varying vec2 vLane;varying float vHigh;${NOISE}
            void main(){
                float turn=position.x*6.2831853,far=position.y,reach=mix(3.2,uBlast.y,far);
                float lump=texture2D(uNoise,vec2(position.x*2.,far*.35-uTime*.35)).r;
                float high=uBlast.z*(pow(far,1.7)*(.45+1.5*lump)+.03)+.10;
                reach*=.82+.36*texture2D(uNoise,vec2(position.x,.61)).r;
                vec3 p=uFoot+vec3(cos(turn)*reach,high,sin(turn)*reach);vLane=vec2(position.x,far);vHigh=high;
                gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            }`,fragmentShader:`
            ${NOISE}uniform vec3 uDamp,uGrit;uniform vec4 uBlast;uniform float uTime;varying vec2 vLane;varying float vHigh;
            void main(){
                float n=grain(vec2(vLane.x*4.,vLane.y*.7-uTime*.95))*.55+grain(vec2(vLane.x*11.,vLane.y*1.9-uTime*1.7))*.45;
                float a=smoothstep(.44,.72,n+.10*(1.-vLane.y))*smoothstep(0.,.10,vLane.y)*(1.-smoothstep(.55,1.,vLane.y));
                // Two painted tones, like every other cloud here.
                vec3 tone=mix(uGrit*.62,uGrit,smoothstep(.50,.56,n));
                gl_FragColor=vec4(tone,floor(a*6.+.5)/6.*uBlast.x);
            }`}));
        this.skirt.name='Blast skirt';this.skirt.frustumCulled=false;this.skirt.renderOrder=6;this.group.add(this.skirt);
        this.identity=new THREE.Matrix4();this.box=new THREE.Box3();this.size=new THREE.Vector3(4,1,4);this.centre=new THREE.Vector3(0,.5,0);
        this.place=new THREE.Vector3();
    }
    // Wrap the borrowed hull. Its geometry stays with its owner.
    attach(pivot){
        this.detach();pivot.updateMatrixWorld(true);
        const inverse=pivot.matrixWorld.clone().invert(),found=[];
        pivot.traverse(o=>{
            if(!o.isMesh||o.isInstancedMesh||!o.visible||!o.geometry?.attributes.position||!o.geometry.attributes.normal)return;
            const material=Array.isArray(o.material)?o.material[0]:o.material;
            if(material?.transparent||material?.blending===THREE.AdditiveBlending)return;
            o.geometry.boundingBox??(o.geometry.computeBoundingBox());
            const matrix=inverse.clone().multiply(o.matrixWorld),box=o.geometry.boundingBox.clone().applyMatrix4(matrix);
            found.push({geometry:o.geometry,matrix,box,weight:box.getSize(new THREE.Vector3()).length()});
        });
        this.box.makeEmpty();for(const part of found)this.box.union(part.box);
        if(this.box.isEmpty())this.box.set(new THREE.Vector3(-1.5,0,-2),new THREE.Vector3(1.5,1,2));
        this.box.getSize(this.size);this.box.getCenter(this.centre);
        found.sort((a,b)=>b.weight-a.weight);
        for(const part of found.slice(0,MAX_SHELLS)){
            const mesh=new THREE.InstancedMesh(part.geometry,this.shell,LAYERS);
            for(let i=0;i<LAYERS;i++)mesh.setMatrixAt(i,this.identity);
            mesh.matrixAutoUpdate=false;mesh.matrix.copy(part.matrix);mesh.frustumCulled=false;mesh.renderOrder=7;this.shells.add(mesh);
        }
        const {x:w,y:h,z:l}=this.size,c=this.centre,b=this.box,set=(i,origin,way,shape)=>{this.jetOrigin.setXYZ(i,...origin);this.jetWay.setXYZ(i,...way);this.jetShape.setXYZ(i,...shape);};
        const low=b.min.y+h*.18,jet=Math.max(.42,h*.62);
        [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([x,z],i)=>set(i,[c.x+x*w*.17,low,c.z+z*l*.20],[x*.10,-1,z*.06],[jet*1.5,jet*.20,0]));
        // A pitch down starts with nose jets firing up and tail jets firing down.
        set(4,[c.x,b.max.y-h*.25,b.min.z+l*.16],[0,1,-.1],[l*.34,l*.085,1]);set(5,[c.x,low,b.max.z-l*.12],[0,-1,.1],[l*.34,l*.085,1]);
        set(6,[c.x,low+h*.1,b.min.z+l*.16],[0,-1,-.1],[l*.30,l*.075,2]);set(7,[c.x,b.max.y-h*.25,b.max.z-l*.12],[0,1,.1],[l*.30,l*.075,2]);
        set(8,[c.x,c.y,b.max.z-l*.06],[0,0,1],[l*2.1,Math.max(w*.42,l*.30),3]);
        for(const a of [this.jetOrigin,this.jetWay,this.jetShape])a.needsUpdate=true;
        this.u.uLength.value=Math.max(w,h,l);this.u.uGirth.value=Math.max(.45,Math.min(w,l)*.42);
    }
    detach(){for(const mesh of [...this.shells.children]){this.shells.remove(mesh);mesh.dispose();}}
    configure(world,scenery){
        const u=this.u,set=(v,hex,k)=>{const c=new THREE.Color(hex);v.value.set(c.r*k,c.g*k,c.b*k);},plasma=world.plasma??[0xffffff,0xffffff,0xffffff];
        set(u.uCore,plasma[0],2.3);set(u.uSheet,plasma[1],2.0);set(u.uWake,plasma[2],1.25);
        // Vapour and thruster gas take the light of the place.
        u.uDamp.value.copy(scenery.uniforms.uGroundSun.value).multiplyScalar(.42).addScaledVector(scenery.uniforms.uGroundSky.value,.9);
        u.uPlume.value.set(.55,.72,.95);
        this.vacuum=world.air==='vacuum';
        // Loose ground where the pad stands low. Clean vapour above a city or a reef.
        const grit=scenery.uniforms.uMid.value,clean=world.sea||world.base>3;
        u.uGrit.value.copy(u.uDamp.value);if(!clean)u.uGrit.value.multiply(grit.clone().addScalar(.22)).multiplyScalar(1.15);
        // A raised deck ends the sheet at its rim.
        u.uBlast.value.set(0,world.base>3?5.6:this.vacuum?17:9.5,this.vacuum?.35:1.5,0);
    }
    update(flight,quaternion,position,seconds,flow){
        const u=this.u;u.uTime.value=seconds;u.uFlow.value.copy(flow);
        this.place.copy(this.centre).applyQuaternion(quaternion).add(position);u.uCentre.value.copy(this.place);
        // Density flickers across the shock front. Keep it well short of strobing.
        u.uHeat.value=flight.heat*(.94+.06*Math.sin(seconds*23)*Math.sin(seconds*9.1));u.uVapour.value=flight.vapour;
        this.shells.matrix.compose(position,quaternion,this.place.set(1,1,1));this.shells.matrixWorldNeedsUpdate=true;
        this.jets.matrix.copy(this.shells.matrix);this.jets.matrixWorldNeedsUpdate=true;
        const {x:w,z:l}=this.size,c=this.centre;
        u.uTips.value.forEach((tip,i)=>tip.set(c.x+(i?1:-1)*w*.49,c.y,c.z+l*.40).applyQuaternion(quaternion).add(position));
        const early=flight.t<.6,high=Math.min(1,Math.max(0,(flight.height-24)/150));
        u.uThin.value=this.vacuum?1:high;
        u.uPower.value.set(flight.lift*(.55+.45*flight.wash),this.vacuum?(early?flight.jets:0):0,this.vacuum?(early?0:flight.jets):0,Math.max(0,flight.thrust-.35)*1.15);
        this.shells.visible=flight.heat>.004||flight.vapour>.02;this.wake.visible=this.flecks.visible=flight.heat>.004;this.threads.visible=flight.vapour>.01;
        // The wash dies down with height and never hides the hull itself.
        u.uBlast.value.x=flight.wash*flight.wash*(this.vacuum?.24:.62);u.uFoot.value.set(position.x+flight.padX,position.y-flight.gap+.25,position.z+flight.padZ);this.skirt.visible=u.uBlast.value.x>.01;
        const p=u.uPower.value;this.jets.visible=Math.max(p.x,p.y,p.z,p.w)>.01;
    }
    // Link every program before the first frame, not at the first spark.
    reveal(){for(const o of [this.shells,this.wake,this.flecks,this.threads,this.jets,this.skirt])o.visible=true;}
    dispose(){this.detach();this.shell.dispose();for(const mesh of [this.wake,this.flecks,this.threads,this.jets,this.skirt]){mesh.geometry.dispose();mesh.material.dispose();}}
}
