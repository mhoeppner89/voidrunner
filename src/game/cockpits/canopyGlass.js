// Reflections on the panes of the 3D canopy. One small mesh fills the openings
// of the measured frame and draws after it, so struts, consoles and gloves
// cover it by depth. Each pane carries its real slope. The sky captured for
// jump ripples, the sun and the nearby lamps sweep across it as the ship
// turns. The middle of the gunsight stays clear and the film writes no alpha,
// so neither the HUD mask nor the obstruction test can see it.
import * as THREE from 'three';
import {CX,WIDTH,HEIGHT,FOCAL,at} from './flightDeckKit.js';
import {heatNoise} from '../localOptics.js';

const LAMPS=3;
// Behind every frame member, in front of the modelled bow.
const SEAT=1240;
const SHOE=[407,587,895];
const mirrored=([x,y,d,clear])=>[WIDTH-x,y,d,clear];

// List the panes of one hull as loops of [layout x, layout y, depth, clear].
// `clear` is 0 on a gasket and 1 in the open middle of a pane. The profile
// runs from the port sill over the roof. The frame builder adds the foot of
// its lowest strut and the ribs that sweep back beside the seat.
export function canopyPanes({profile,jamb,shoe,ribs=[]}){
    const panes=[],edge=p=>[p[0],p[1],p[2],0];
    const foot=profile[0],roof=profile.at(-1),base=shoe??SHOE;
    const lines=ribs.map(rib=>rib.map(layoutPoint));
    if(jamb){
        const {post,sill}=jamb,arch=[[sill[0],640,sill[2]],sill,...profile.slice(post)].map(edge);
        panes.push({loop:[...arch,...arch.slice(0,-1).reverse().map(mirrored)],curved:true,
            centre:[CX,(roof[1]+sill[1])/2,(roof[2]+sill[2])/2,1]});
        both(panes,[...profile.slice(0,post+1),sill,[sill[0],640,sill[2]],base].map(edge),.62);
    }else{
        const half=[base,...profile].map(edge);
        panes.push({loop:[...half,...half.slice(0,-1).reverse().map(mirrored)],centre:[CX,470,1040,1],curved:true});
    }
    // Every joint has one line outwards, along its rib where it has one, so
    // neighbouring side and roof lights share an edge and leave no gap.
    const outer=profile.map((p,i)=>{
        const rib=lines.find(([a,b])=>Math.hypot(a[0]-p[0],a[1]-p[1],a[2]-p[2])<12&&(b[0]<0||b[1]<0));
        if(rib){
            const [,b]=rib,x=b[0]-p[0],y=b[1]-p[1],far=Math.max(1,760/Math.hypot(x,y));
            return [p[0]+x*far,p[1]+y*far,Math.max(430,b[2]-120),.75];
        }
        if(!i)return [p[0]-680,p[1]-20,Math.max(430,p[2]-430),.75];
        let x=0,y=0;
        for(const [a,b] of [[profile[i-1],p],[p,profile[i+1]??[p[0]+1,p[1]]]]){
            const dx=b[0]-a[0],dy=b[1]-a[1],size=Math.hypot(dx,dy)||1;
            x+=dy/size;y-=dx/size;
        }
        const size=Math.hypot(x,y)||1;
        if(i===profile.length-1){x=0;y=-size;}
        return [p[0]+x/size*560,p[1]+y/size*560,Math.max(430,p[2]-300),.75];
    });
    // Lines of a tight corner can meet overhead. Join them there.
    for(let i=1;i<outer.length;i++){
        const a=profile[i-1],b=profile[i],p=outer[i-1],q=outer[i];
        if((q[0]-p[0])*(b[0]-a[0])+(q[1]-p[1])*(b[1]-a[1])<0)
            for(let k=0;k<3;k++)p[k]=q[k]=(p[k]+q[k])/2;
    }
    for(let i=1;i<profile.length;i++)both(panes,[edge(profile[i-1]),edge(profile[i]),outer[i],outer[i-1]],.6);
    // Below the first rib the glass runs down behind the side console.
    both(panes,[edge(foot),outer[0],[Math.min(-600,foot[0]-500),780,Math.max(430,foot[2]-430),.75],[base[0],780,base[2],.4],edge(base)],.55);
    return panes;
}
function both(panes,loop,clear){
    const centre=[0,1,2].map(k=>loop.reduce((sum,p)=>sum+p[k],0)/loop.length);
    centre.push(clear);
    panes.push({loop,centre},{loop:loop.map(mirrored),centre:mirrored(centre)});
}

// The frame builder works in eye space. Return a point to the layout.
const layoutPoint=({x,y,z})=>[CX-x/z*FOCAL,HEIGHT/2+y/z*FOCAL,-z];

export function glassGeometry(style){
    const position=[],normal=[],pane=[];
    const a=new THREE.Vector3(),b=new THREE.Vector3(),n=new THREE.Vector3();
    let bank=0;
    for(const {loop,centre,curved} of canopyPanes(style)){
        const hub=at(centre[0],centre[1],centre[2]),rim=loop.map(p=>at(p[0],p[1],p[2]));
        const faces=rim.map((p,i)=>{
            a.subVectors(p,hub);b.subVectors(rim[(i+1)%rim.length],hub);
            n.crossVectors(a,b);
            const size=n.length();
            // Turn every face to the seat, whichever way its loop runs.
            if(n.dot(hub)>0)n.negate();
            return {n:n.clone().divideScalar(size||1),size};
        });
        const mean=faces.reduce((sum,f)=>sum.addScaledVector(f.n,f.size),new THREE.Vector3()).normalize();
        const put=(p,clear,direction)=>{
            // Slide the vertex along its own eye ray. The outline is fixed.
            const q=at(p[0],p[1],SEAT);
            position.push(q.x,q.y,q.z);
            normal.push(direction.x,direction.y,direction.z);
            pane.push(clear,bank);
        };
        const seam=i=>{
            const f=faces[(i+faces.length-1)%faces.length],g=faces[i%faces.length];
            // Blown front glass bends between its posts. Side lights are flat
            // sheets with just enough bow to move a highlight along them.
            return a.copy(f.n).multiplyScalar(f.size).addScaledVector(g.n,g.size).normalize().lerp(mean,curved?.25:.8).normalize();
        };
        for(let i=0;i<loop.length;i++){
            const j=(i+1)%loop.length;
            put(centre,centre[3],mean);
            put(loop[i],loop[i][3],seam(i));
            put(loop[j],loop[j][3],seam(j));
        }
        bank=(bank+.37)%1;
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    geometry.setAttribute('pane',new THREE.Float32BufferAttribute(pane,2));
    return geometry;
}

const vertexShader=/* glsl */`
attribute vec2 pane;
varying vec3 ray,face;
varying vec2 seat,print;
void main(){
    ray=position;face=normal;seat=pane;
    print=vec2(position.x,position.y)*${(900/SEAT).toFixed(6)};
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=/* glsl */`
uniform samplerCube sky;
uniform sampler2D smear;
uniform mat3 heading;
uniform vec3 sun,sunTint,cabinTint;
uniform vec2 power; // sunlight, sky reflection
uniform vec4 lampAt[${LAMPS}];
uniform vec3 lampTint[${LAMPS}];
varying vec3 ray,face;
varying vec2 seat,print;
float bayer(vec2 p){
    p=mod(floor(p),4.);
    vec2 a=mod(p,2.),b=floor(p*.5);
    float low=mod(a.x*2.+a.y*3.,4.),high=mod(b.x*2.+b.y*3.,4.);
    return (low*4.+high+.5)/16.;
}
void main(){
    vec3 v=normalize(ray),n=normalize(face);
    float facing=clamp(-dot(v,n),0.,1.),graze=1.-facing;
    float fresnel=.05+.95*graze*graze*graze*graze*graze;
    float clear=clamp(seat.x,0.,1.),gasket=1.-clear;
    vec3 mirror=reflect(v,n);
    // Wiped arcs, dust and a faint oil film share the haze noise.
    vec4 film=texture2D(smear,print*vec2(.00093,.0021)+seat.y);
    float grit=texture2D(smear,print*vec2(.041,.047)+seat.yx*.21).g;
    float dust=.72+.4*film.r+.6*smoothstep(.74,.9,grit);
    float body=mix(1.,.13,smoothstep(0.,.92,clear));
    vec3 image=textureCube(sky,heading*mirror).rgb;
    image/=1.+.55*dot(image,vec3(.3,.5,.2));
    vec3 light=image*power.y*(fresnel*1.5+.025)*body*(.72+.5*film.g);
    // Sunlight. A tight image in the pane, a bloom of dust around the
    // disc itself and short scratches that follow circles about it.
    float direct=max(dot(v,sun),0.),bounce=max(dot(mirror,sun),0.);
    if(power.x>.003){
        vec3 day=vec3(pow(bounce,190.)*1.7+pow(bounce,22.)*.15)*(.3+.7*body)*(.55+.75*film.r);
        if(direct>.5){
            float around=direct*direct;around*=around;around*=around;
            vec3 across=cross(v,sun);
            float ring=sqrt(max(0.,2.-2.*direct)),angle=atan(across.y,across.x);
            // Whole turns of the noise, so the circles close behind the disc.
            float hair=texture2D(smear,vec2(angle*.477465,ring*31.)).b;
            float cut=smoothstep(.73,.86,hair)*around*sqrt(around)*smoothstep(.03,.12,ring);
            day+=dust*(pow(direct,70.)*.12+around*.032*(.35+.65*gasket))+cut*.082*(.45+.55*body);
        }
        light+=sunTint*power.x*day;
    }
    // Passing drives and explosions. The laminated edge pipes their light.
    for(int i=0;i<${LAMPS};i++){
        if(lampAt[i].w<=0.)continue;
        vec3 to=lampAt[i].xyz;
        float seen=max(dot(v,to),0.),back=max(dot(mirror,to),0.);
        float streak=pow(back,90.)*.8+pow(back,12.)*.10;
        float rim=pow(gasket,11.)*(.03+.11*seen);
        light+=lampTint[i]*lampAt[i].w*(streak*(.35+.65*body)+rim+dust*pow(seen,40.)*.03);
    }
    // The three displays hang in the lower windscreen once the cabin is
    // brighter than the view. Offset for the double image of laminated glass.
    float x=abs(print.x),y=print.y;
    if(y<-72.&&y>-172.&&x<560.){
        float left=smoothstep(196.,203.,x)*(1.-smoothstep(500.,512.,x)),middle=1.-smoothstep(130.,138.,x);
        float row=smoothstep(-172.,-150.,y)*(1.-smoothstep(-112.,-74.,y));
        float raster=.62+.38*step(1.5,mod(gl_FragCoord.y,3.));
        light+=cabinTint*(left+middle)*row*raster*(.55+.6*film.g);
    }
    // A flat side light can mirror a lamp across half its width. Hold it
    // below the view behind it, however close the lamp is.
    light/=1.+2.8*max(light.r,max(light.g,light.b));
    light+=(bayer(gl_FragCoord.xy)-.5)/255.;
    gl_FragColor=vec4(max(light,0.),0.);
}`;

const direction=new THREE.Vector3();

export class CanopyGlass{
    constructor(){
        this.lamps=Array.from({length:LAMPS},()=>({level:0}));
        this.map=heatNoise();
        this.material=new THREE.ShaderMaterial({
            vertexShader,fragmentShader,
            uniforms:{
                sky:{value:null},smear:{value:this.map},heading:{value:new THREE.Matrix3()},
                sun:{value:new THREE.Vector3(0,0,1)},sunTint:{value:new THREE.Color()},cabinTint:{value:new THREE.Color()},
                power:{value:new THREE.Vector2()},
                lampAt:{value:this.lamps.map(()=>new THREE.Vector4())},
                lampTint:{value:this.lamps.map(()=>new THREE.Color())},
            },
            transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
            blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
        });
        this.material.name='canopy-glass';
        this.mesh=new THREE.Mesh(new THREE.BufferGeometry(),this.material);
        this.mesh.name='canopy-glass';
        this.mesh.frustumCulled=false;
        this.mesh.matrixAutoUpdate=false;
        this.mesh.visible=false;
        this.cabin=new THREE.Color();
    }
    fit(style){
        this.mesh.geometry.dispose();
        this.mesh.visible=!!style;
        if(!style)return;
        this.mesh.geometry=glassGeometry(style);
        this.cabin.setHex(style.lamp??0x6fd8f0);
    }
    // Directions arrive in the flight camera's frame. The seat has its own
    // focal length, so match the place on screen instead of the raw angle.
    seat(x,y,z,view,eye){
        const P=view.camera.projectionMatrix.elements,E=eye.projectionMatrix.elements;
        return direction.set(x*P[0]/E[0],y*P[5]/E[5],z).normalize();
    }
    update(view,eye,day,dt){
        if(!this.mesh.visible)return;
        const u=this.material.uniforms,field=view.flightLighting,blend=1-Math.exp(-dt*9);
        u.sky.value=view.gateSkies?.targets.get(view.systemId)?.texture??null;
        u.heading.value.setFromMatrix4(view.camera.matrixWorld);
        const sun=direction.copy(field?.sun??view.sunDirection).transformDirection(view.camera.matrixWorldInverse);
        u.sun.value.copy(this.seat(sun.x,sun.y,sun.z,view,eye));
        const lit=field?.starlit===false?0:day;
        this.day=this.day===undefined?lit:this.day+(lit-this.day)*blend;
        u.power.value.set(this.day,1.1);
        if(view.sunLight)u.sunTint.value.copy(view.sunLight.color);
        u.cabinTint.value.copy(this.cabin).multiplyScalar(.030-.018*this.day);
        // The optics list is ordered by apparent engine size, blasts last.
        const glows=view.reducedHyperdriveMotion?[]:view.localOptics?.glows??[];
        for(let i=0;i<LAMPS;i++){
            // The latest two entries include any explosion.
            const source=glows[i===0?0:glows.length-i],state=this.lamps[i];
            const used=source&&(i===0||glows.length-i>0);
            let level=0;
            if(used){
                const p=source.position,range=Math.hypot(p.x,p.y,p.z)||1;
                level=(1-THREE.MathUtils.smoothstep(range,.35*p.w,3.1*p.w))*Math.min(1,range/6);
                u.lampAt.value[i].copy(this.seat(p.x,p.y,p.z,view,eye));
                u.lampTint.value[i].copy(source.light);
            }
            // Attack at once, so the glass and the flash share a frame.
            state.level=level>state.level?level:state.level+(level-state.level)*(1-Math.exp(-dt*12));
            u.lampAt.value[i].w=state.level<.01?0:Math.min(1,state.level);
        }
    }
    dispose(){
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
        this.map.dispose();
    }
}
