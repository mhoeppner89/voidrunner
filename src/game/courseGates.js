import {paintBands} from './flightArt.js';
import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';

// A hollow projection. Radius 1 is the scoring line. The two short skirts
// carry light along the flight axis so the line is visible even edge-on.
// Pack all three strips into one draw. Distant previews only need the face.
function projection(preview){
    const positions=[],uv=[],indices=[];
    const segments=preview?48:128;
    function strip(inner,outer,z){
        for(let i=0;i<=segments;i++){
            const t=i/segments, x=Math.cos(t*Math.PI*2), y=Math.sin(t*Math.PI*2);
            const k=positions.length/3;
            positions.push(x*inner,y*inner,0,x*outer,y*outer,z);
            uv.push(t,z?1:0,t,z?2:0);
            if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
        }
    }
    strip(.77,1.34,0);
    if(!preview){
        strip(1,1.065,.24);
        strip(1,1.065,-.24);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.userData.shared=true;
    return geometry;
}

const vertex=/* glsl */`
    varying vec3 gate;
    void main(){
        gate=vec3(uv,length(position.xy));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
`;
const field=/* glsl */`
    ${paintBands}
    uniform vec3 tint,fromTint;
    uniform float power,fromPower,clock,changedAt,finish;
    varying vec3 gate;

    float stroke(float distanceToLine,float width,float aa){
        return 1.-smoothstep(width*.5,width+aa*.65,abs(distanceToLine));
    }
    void main(){
        float turn=gate.x, r=gate.z;
        float phase=fract(turn*4.-clock*.55);
        float sweep=phase*phase*phase*phase;
        float fade=smoothstep(0.,.32,clock-changedAt);
        vec3 light=mix(fromTint*fromPower,tint*power,fade);
        float level=mix(fromPower,power,fade);
        float aa=clamp(fwidth(r),.001,.075);
        float angular=fwidth(turn);
        if(gate.y>.5){
            // Short, tapering streaks of light on either side of the plane.
            float z=gate.y-1.;
            float line=abs(fract(turn*96.+z*.32)-.5);
            float streak=stroke(line,.105,.04)*(1.-smoothstep(.001,.006,angular));
            float falloff=(1.-z)*(1.-z);
            gl_FragColor=vec4(light*(.16+streak*.68)*falloff*(.6+sweep*2.),1.);
            return;
        }

        float d=abs(r-1.);
        float core=stroke(d,.015,aa);
        float glow=max(0.,1.-d*5.);
        float sector=abs(fract(turn*8.+.5)-.5);
        // Keep the aiming marks fixed as light travels around the outer arcs.
        float arrow=stroke(r-.867-sector*.53,.018,aa)*(1.-smoothstep(.13,.16,sector));
        float arc=stroke(r-1.106,.013,aa)*smoothstep(.10,.14,sector);
        float tip=stroke(sector-.14,.023,angular*8.)*stroke(r-1.106,.032,aa);
        float tick=stroke(fract(turn*64.+.5)-.5,.075,angular*64.)*stroke(r-1.17,.022,aa);
        tick*=1.-smoothstep(.003,.009,angular);
        float trail=stroke(r-1.19,.01,aa)*sweep;
        float beam=core*(1.55+sweep)+glow*glow*.52+arrow*1.35+arc*(.54+sweep)+tip+tick*.82+trail;
        float white=arrow*.85+core*(.09+sweep*.55)+tip*.46;
        // The scoring line is continuous. A pulse steps along groups of
        // six traces outside it. Merge them into arcs before they alias.
        float slots=turn*112.;
        float cell=floor(slots);
        float gap=abs(fract(slots)-.5);
        float bar=1.-smoothstep(.33,.39+angular*24.,gap);
        float pulse=fract((cell+.5)/28.-clock*.55);
        float energy=paintBand(pulse*pulse*pulse*pulse,4.);
        float farView=smoothstep(.0,.004,angular);
        float bars=bar*step(.5,mod(cell,7.))*stroke(r-1.068,.016,aa);
        float spine=stroke(d,.010,aa);
        float key=step(5.5,mod(cell,7.))*bar*stroke(r-1.092,.041,aa);
        float line=spine*(1.3+.6*energy)+arrow*1.75+tip*.7;
        float segments=bars*(.48+1.4*energy)+key*.68+tick*.62+arc*.16;
        float halo=paintBand(glow*glow,6.)*.115;
        beam=mix(beam,line+mix(segments,arc*.65,farView)+halo,.84);
        white=mix(white,arrow*.91+spine*(.23+energy*.48)+(key*.34+bars*energy*.65)*(1.-farView),.67);
        // Two staggered rows make a chequered finish even when seen from behind.
        float check=mod(floor(turn*80.)+step(1.235,r),2.);
        white+=finish*stroke(r-1.235,.06,aa)*check*1.55;
        gl_FragColor=vec4(light*beam+vec3(.76,.94,1.)*white*level,1.);
    }
`;

const noPick=()=>{};
export class CourseGates {
    constructor(time=0){
        this.clock={value:time};
    }
    field=projection(false);
    preview=projection(true);
    create(name){
        const group=new THREE.Group();
        group.name=name;
        const uniforms={tint:{value:new THREE.Color()},fromTint:{value:new THREE.Color()},
            power:{value:0},fromPower:{value:0},finish:{value:0},clock:this.clock,changedAt:{value:0}};
        group.userData.uniforms=uniforms;
        const material=createFlightEffectMaterial({uniforms,vertexShader:vertex,fragmentShader:field,
            toneMapped:false,side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
        material.forceSinglePass=true;
        material.color=uniforms.tint.value;
        const mesh=new THREE.Mesh(this.field,material);
        mesh.raycast=noPick;
        group.add(mesh);
        return group;
    }
    setPreview(group,preview){
        group.children[0].geometry=preview?this.preview:this.field;
    }
    dispose(){
        this.field.dispose();
        this.preview.dispose();
    }
}

export function paintCourseGate(group,color,power,finish=false){
    const data=group.userData,u=data.uniforms;
    if(data.basePower!==power || data.color!==color || !group.visible){
        u.fromTint.value.copy(u.tint.value);
        u.fromPower.value=group.visible ? data.basePower??0 : 0;
        u.changedAt.value=u.clock.value;
        u.tint.value.setHex(color);
        data.color=color;
        data.basePower=power;
    }
    u.power.value=power;
    u.finish.value=finish?1:0;
}

// The pickup moves when the timer starts or resets. Counter that movement
// locally, so each projection keeps its world position and its own fade.
export function syncTimingGates(pair,index){
    const [first,second]=pair.children;
    first.position.z=-index*pair.userData.spacing;
    second.position.z=(1-index)*pair.userData.spacing;
    first.children[0].raycast=index===0?THREE.Mesh.prototype.raycast:noPick;
    second.children[0].raycast=index===1?THREE.Mesh.prototype.raycast:noPick;
    paintCourseGate(first,0x53e6c8,index===0?1:0);
    paintCourseGate(second,index===1?0x53e6c8:0xffd24a,index===1?1:.49);
    pair.userData.activeIndex=index;
}
