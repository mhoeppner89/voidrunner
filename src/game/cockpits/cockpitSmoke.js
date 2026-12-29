import * as THREE from 'three';
import {WIDTH,HEIGHT,FOCAL,rng,clamp,mix,V} from './flightDeckKit.js';

// Smoke from the torn harnesses. Every leak is a pressurised jet at the tear
// that breaks into puffs, loses speed and follows the cabin draught outboard.
// The puffs live in the cockpit's own space, so posts and gloves hide them and
// the HUD, reticle and instruments always stay in front. All leaks share one
// instanced draw and a single noise tile. Alpha is never written: the canopy
// silhouette is sampled from that channel.
const PUFFS=64,pressure=[0,0,.58,.78,1];
let billow;
function addGrainLayer(height,n,knots,cells,gain){
    const ease=t=>t*t*(3-2*t);
    for(let y=0;y<n;y++){
        const v=y*cells/n,j=Math.floor(v),t=ease(v-j);
        const row=j*cells,next=(j+1)%cells*cells;
        for(let x=0;x<n;x++){
            const u=x*cells/n,i=Math.floor(u),s=ease(u-i),right=(i+1)%cells;
            height[y*n+x]+=gain*mix(mix(knots[row+i],knots[row+right],s),
                mix(knots[next+i],knots[next+right],s),t);
        }
    }
}
function* smokeGrainSteps(){
    if(billow)return billow;
    // Tiling height field in blue, its slope in red and green.
    const n=128,height=new Float32Array(n*n),random=rng(774);
    for(const [cells,gain] of [[4,.46],[8,.27],[16,.15],[32,.08],[64,.04]]){
        const knots=Float32Array.from({length:cells*cells},random);
        addGrainLayer(height,n,knots,cells,gain);
        yield;
    }
    return billow??=grainTexture(height,n);
}
function grainTexture(height,n){
    const data=new Uint8Array(n*n*4);
    const slope=d=>Math.round(clamp(.5+d*2.4)*255);
    for(let y=0;y<n;y++){
        const row=y*n,up=(y+2)%n*n,down=(y+n-2)%n*n;
        for(let x=0;x<n;x++){
            const i=(row+x)*4;
            data[i]=slope(height[row+(x+2)%n]-height[row+(x+n-2)%n]);
            data[i+1]=slope(height[up+x]-height[down+x]);
            data[i+2]=Math.round(clamp((height[row+x]-.22)*1.8)*255);
            data[i+3]=255;
        }
    }
    const texture=new THREE.DataTexture(data,n,n);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.magFilter=THREE.LinearFilter;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    texture.needsUpdate=true;
    return texture;
}

const smokeVertex=`
attribute vec4 place,form,look;
varying vec2 corner,turn;
varying vec4 trace;
varying float heat,jet;
void main(){
    corner=position.xy;
    turn=vec2(cos(form.z),sin(form.z));
    trace=vec4(form.xy,look.xy);
    heat=look.z;jet=look.w;
    // A jet hangs from its nozzle, a puff from its centre.
    vec2 p=vec2(corner.x,corner.y+jet)*vec2(place.w,place.w*form.w);
    vec4 eye=modelViewMatrix*vec4(place.xyz,1.);
    eye.xy+=vec2(turn.x*p.x-turn.y*p.y,turn.y*p.x+turn.x*p.y);
    gl_Position=projectionMatrix*eye;
}`;
const smokeFragment=`
uniform sampler2D grain;
uniform vec4 screen;
uniform vec3 sun;
uniform float day,alarm;
varying vec2 corner,turn;
varying vec4 trace;
varying float heat,jet;
float bayer(vec2 c){
    c=mod(c,4.);
    vec2 a=mod(c,2.),b=floor(c*.5);
    return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.)+.5)/16.;
}
void main(){
    // One screen grid for all layers keeps the pixels square and still
    // while the smoke moves through them.
    vec2 cell=floor(gl_FragCoord.xy/screen.z),snap=(cell+.5)*screen.z-gl_FragCoord.xy;
    vec2 p=corner+dFdx(corner)*snap.x+dFdy(corner)*snap.y;
    float age=trace.z,young=mix(1.-age,1.,jet),along=p.y*.5+.5;
    vec2 q=mix(p*.19,vec2(p.x*.13,p.y*.21-age),jet)+trace.xy;
    vec4 broad=texture2D(grain,q*.57+vec2(.04,-.07)*age);
    q+=(broad.xy-.5)*.17;
    vec4 fine=texture2D(grain,q*1.45);
    float ragged=(fine.z-.5)*1.1+(broad.z-.5)*1.05;
    float across=p.x/max(.01,mix(.12,.8,along));
    float body=mix(1.-dot(p,p),(1.-across*across)*smoothstep(0.,.035,along)*(1.-smoothstep(.42,1.,along)),jet);
    float wear=mix(.62*age*age,0.,jet);
    float cover=smoothstep(.02,mix(.42,.8,age*(1.-jet)),body*mix(1.08,1.4,jet)+ragged-wear)*smoothstep(0.,.3,body);
    // Never fog the reticle, even during a surge.
    vec2 aim=(gl_FragCoord.xy/screen.xy-vec2(.5,.56))/vec2(.19,.29);
    float a=cover*trace.w*smoothstep(.8,1.5,length(aim));
    if(a<.02)discard;
    vec2 slope=p*vec2(.65,mix(.65,.1,jet))-(fine.xy-.5)*2.6-(broad.xy-.5)*1.4;
    vec3 n=normalize(vec3(turn.x*slope.x-turn.y*slope.y,turn.y*slope.x+turn.x*slope.y,.62));
    float lit=clamp(dot(n,sun)*.7+.3,0.,1.),sky=.5+.5*n.y;
    float tier=(bayer(cell)-.5)/9.;
    float shade=(.1+.36*sky+day*.8*lit*lit)*mix(1.,.76,cover*young);
    shade=floor((shade+tier)*9.+.5)/9.;
    vec3 soot=mix(vec3(.2,.19,.205),vec3(.56,.62,.7),smoothstep(0.,.8,age*(1.-jet)+.08));
    vec3 colour=soot*(.24+shade);
    float under=clamp(.55-n.y*.6,0.,1.);
    colour+=vec3(.8,.29,.08)*heat*(.35+.65*under)*(.45+.55*fine.z);
    colour+=vec3(.13,.025,.02)*alarm*under;
    a=min(1.,floor((a+tier)*9.+.5)/9.);
    gl_FragColor=vec4(colour*a,a);
}`;

export function* harnessSmokeSteps(vents){
    // Texture clones share the generated Source, but each cockpit owns its
    // renderer listeners. Uniform textures aren't released by Material.dispose.
    const grain=(yield* smokeGrainSteps()).clone();
    const geometry=new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    geometry.setIndex([0,1,2,0,2,3]);
    const buffers=['place','form','look'].map(name=>{
        const a=new THREE.InstancedBufferAttribute(new Float32Array((PUFFS+vents.length)*4),4);
        a.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute(name,a);
        return a;
    });
    geometry.instanceCount=0;
    const uniforms={grain:{value:grain},screen:{value:new THREE.Vector4(WIDTH,HEIGHT,3,0)},
        sun:{value:V(0,.5,.8)},day:{value:0},alarm:{value:0}};
    const material=new THREE.ShaderMaterial({uniforms,vertexShader:smokeVertex,fragmentShader:smokeFragment,
        transparent:true,depthWrite:false,toneMapped:false,blending:THREE.CustomBlending,
        blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
    material.addEventListener('dispose',()=>grain.dispose());
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='hestia-smoke';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.renderOrder=2;
    mesh.onBeforeRender=renderer=>{
        const target=renderer.getRenderTarget(),{x,y}=target?size.set(target.width,target.height):renderer.getDrawingBufferSize(size);
        uniforms.screen.value.set(x,y,Math.max(1,Math.round(y/300)),0);
        material.uniformsNeedUpdate=true;
    };
    // The first empty draw links the program with the rest of the interior.
    // After that a clean cockpit spends nothing on it.
    mesh.onAfterRender=()=>{mesh.visible=geometry.instanceCount>0;};
    const size=new THREE.Vector2(),random=rng(4711);
    const puffs=Array.from({length:PUFFS},()=>({position:V(0,0,0),velocity:V(0,0,0)}));
    const leaks=vents.map((vent,i)=>{
        // The cabin air returns through the upper corners of the side
        // glass, away from the sight line. Roof leaks blow down instead.
        // The posts rake towards the pilot, so every plume travels on the
        // near side of them, still in line with its tear.
        const {x,y,stage}=vent,position=vent.position.clone().multiplyScalar(-600/vent.position.z);
        const scale=-position.z/FOCAL,lane=.5+Math.sign(x-.5)*.365;
        const draught=V((lane-x)*WIDTH,-((y>.34?.1:y+.2)-y)*HEIGHT,0).setLength(57*scale);
        const jet=draught.clone().add(V(0,0,20)).setLength(122*scale);
        return {position,stage,size:vent.size*scale,draught,jet,
            flow:0,surge:0,next:0,due:0,phase:i*2.399,scroll:0,u:random(),v:random()};
    });
    let live=0,level=0,time=0,fresh=false;

    const spread=()=>(random()-.5)*26;
    function emit(leak,force){
        if(live===PUFFS)return;
        const p=puffs[live++];
        p.leak=leak;
        p.age=0;p.life=(3.3+random()*1.5)*(.7+.3*leak.flow);
        p.velocity.copy(leak.jet).multiplyScalar(.7+.35*force);
        p.velocity.x+=spread();p.velocity.y+=spread();p.velocity.z+=spread()*.4;
        // Start inside the jet, where its cone already covers the new puff.
        p.position.copy(leak.position).addScaledVector(leak.jet,.13);
        p.radius=leak.size*(.8+.25*random());
        p.growth=leak.size*(4.6+random()*2.8)*(.6+.4*leak.flow);
        p.density=(.5+.5*leak.flow)*(.8+.2*random());
        p.angle=random()*6.283;p.spin=(random()-.5)*.7;
        p.u=random();p.v=random();p.phase=random()*6.283;
    }
    function step(dt){
        time+=dt;
        for(const leak of leaks){
            const target=level>=leak.stage?pressure[level]:0;
            leak.flow+=(target-leak.flow)*(1-Math.exp(-dt*(target<leak.flow?5:1.5)));
            if(!target&&leak.flow<.02){leak.flow=leak.surge=0;continue;}
            // Two slow unrelated swings and irregular bursts of pressure.
            if((leak.next-=dt)<0){leak.next=1.6+random()*4.4;leak.surge=.35+.65*random();}
            leak.surge*=Math.exp(-dt*2.1);
            leak.force=.76+.17*Math.sin(time*1.93+leak.phase)*Math.sin(time*.71+2*leak.phase)+.5*leak.surge;
            leak.scroll+=dt*(.55+.35*leak.force);
            if(target&&(leak.due-=dt*(2.1+1.4*leak.flow)*leak.force)<0){
                leak.due=.72+.56*random();
                emit(leak,leak.force);
            }
        }
        // Compact in birth order. Layers never swap, so nothing flickers.
        const drag=1-Math.exp(-dt*2.3),haste=level?1:4;
        let kept=0;
        for(let i=0;i<live;i++){
            const p=puffs[i],{position,velocity,leak}=p;
            p.age+=dt*haste/p.life;
            if(p.age>=1)continue;
            const a=time*.83+p.phase,curl=30*p.age;
            velocity.x+=(leak.draught.x*(1-.35*p.age)+curl*Math.sin(a+position.y*.017)-velocity.x)*drag;
            velocity.y+=(leak.draught.y*(1-.35*p.age)+curl*.6*Math.cos(a*.77+position.x*.021)-velocity.y)*drag;
            velocity.z+=(12-velocity.z)*drag;
            position.addScaledVector(velocity,dt);
            p.angle+=p.spin*dt*(1-.6*p.age);
            puffs[i]=puffs[kept];puffs[kept++]=p;
        }
        live=kept;
    }
    const [place,form,look]=buffers.map(b=>b.array);
    const hasFlow=leak=>leak.flow>0;
    function put(index,position,radius,u,v,angle,stretch,age,density,heat,jet){
        const i=index*4;
        place[i]=position.x;place[i+1]=position.y;place[i+2]=position.z;place[i+3]=radius;
        form[i]=u;form[i+1]=v;form[i+2]=angle;form[i+3]=stretch;
        look[i]=age;look[i+1]=density;look[i+2]=heat;look[i+3]=jet;
    }
    function write(){
        for(let n=0;n<live;n++){
            const p=puffs[n],age=p.age,fade=clamp(age*9)*(1-age*age);
            put(n,p.position,p.radius+p.growth*Math.pow(age,.62),p.u,p.v,p.angle,1,age,p.density*fade,
                p.leak.flow*.34*Math.exp(-age*15),0);
        }
        let count=live;
        for(const leak of leaks)if(leak.flow){
            const {jet,force}=leak;
            put(count++,leak.position,leak.size*(1+.5*leak.flow),leak.u,leak.v,Math.atan2(-jet.x,jet.y)+.09*Math.sin(time*1.31+leak.phase),
                2+.55*force,leak.scroll,clamp(.1+leak.flow*force*1.5),leak.flow*(.2+.16*force),1);
        }
        geometry.instanceCount=count;
        mesh.visible=count>0;
        if(count)for(const b of buffers){b.clearUpdateRanges();b.addUpdateRange(0,count*4);b.needsUpdate=true;}
    }
    return {
        mesh,
        get count(){return live;},
        /** Hull stage, or 0 to stop the leaks and let the last wisps thin out. */
        setLevel(next){
            if(!pressure[next])next=0;
            fresh||=next!==level;
            level=next;
        },
        /** Drop everything at once, for reduced effects and when leaving a hull. */
        clear(){
            live=level=0;fresh=false;
            for(const leak of leaks)leak.flow=leak.surge=leak.next=leak.due=0;
            uniforms.alarm.value=0;
            geometry.instanceCount=0;
            mesh.visible=false;
        },
        update(dt,sun,day){
            if(!level&&!live&&!leaks.some(hasFlow))return;
            // A held view has no clock. Show the settled state there.
            if(!dt&&fresh)for(let i=0;i<100;i++)step(1/30);
            else if(!dt)return;
            else step(dt);
            fresh=false;
            uniforms.sun.value.copy(sun).normalize();
            uniforms.day.value=day;
            uniforms.alarm.value+=((level===4?1:0)-uniforms.alarm.value)*(dt?1-Math.exp(-dt*3):1);
            write();
        },
    };
}
