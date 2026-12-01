import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {loadLocationPaint} from './locationPaint.js';
import {seededRandom} from '../random.js';
import {clouds,cells,lifts} from './thunderheadLayout.js';
import {createStormEffects} from './thunderheadStorm.js';

function primer(atlas){
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d');
    if(!atlas){g.fillStyle='#be9d97';g.fillRect(0,0,64,64);return c;}
    for(let i=0;i<4;i++){
        const x=i%2*32,y=(i>>1)*32,fill=g.createRadialGradient(x+19,y+13,1,x+16,y+16,16);
        fill.addColorStop(0,'#ffdea9');fill.addColorStop(.58,'#997c84');fill.addColorStop(1,'#4c435600');
        g.fillStyle=fill;g.fillRect(x,y,32,32);
    }
    return c;
}

export function createThunderhead(group,phone,sunPosition){
    const rng=seededRandom('Bellows convection');
    const sun=new T.Vector3(...sunPosition).sub(group.position);
    sun.y=0;sun.normalize();sun.y=.17;sun.normalize();
    const centres=[],offsets=[],uv=[],styles=[],indices=[],cards=[];
    // Conservative eight-sided outlines of the four baked alpha masks avoid
    // shading their empty borders when a large bank fills the windshield.
    const outlines=[
        [[.95,.58],[.63,.91],[.32,.91],[.05,.64],[.05,.38],[.30,.13],[.70,.13],[.95,.38]],
        [[.95,.53],[.67,.81],[.37,.81],[.07,.51],[.07,.39],[.27,.20],[.73,.20],[.95,.43]],
        [[.99,.59],[.83,.75],[.17,.75],[.05,.63],[.05,.20],[.27,0],[.90,0],[.99,.08]],
        [[.89,.48],[.77,.61],[.21,.61],[.05,.44],[.05,.35],[.18,.23],[.77,.23],[.89,.35]],
    ];
    const fan=[0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7];
    function puff(x,y,z,w,h,kind,strength,cell=-1){
        const id=cards.length,n=id*8;
        cards.push({x,y,z,cell,id,distance:0});
        for(const [u,v] of outlines[kind]){
            centres.push(x,y,z);offsets.push((u-.5)*w,(v-.5)*h);
            uv.push(u,v);styles.push(kind,strength,cell);
        }
        for(const k of fan)indices.push(n+k);
    }
    for(let i=0;i<30;i++){
        const a=i*2.39996,r=3300+rng()*4400;
        puff(Math.cos(a)*r,-120+rng()*240,Math.sin(a)*r,1900+rng()*2200,750+rng()*1650,i%3,.9);
    }
    for(const [x,y,z,rx,ry,rz] of clouds){
        puff(x,y-ry*.25,z,rx*2.9,ry*2.25,1,1);
        for(let i=0;i<(phone?3:4);i++){
            const a=i*2.4+rng(),w=.66+rng()*.36;
            puff(x+rx*Math.cos(a)*.56,y+ry*(.23+rng()*.24),z+rz*Math.sin(a)*.55,rx*1.85*w,ry*2.15*w,i%2,1);
        }
        // Thin fragments below the shelf sit at flight height. Their changing
        // angular velocity during a pass gives a scale to the larger towers.
        for(let i=0;i<5;i++){
            const a=rng()*6.28;
            puff(x+rx*Math.cos(a)*rng(),y+ry*(rng()-.48),z+rz*Math.sin(a)*rng(),80+rng()*170,35+rng()*78,3,.68);
        }
    }
    for(const [x,y,z,r] of lifts)for(let i=0;i<8;i++){
        const a=i*1.9;
        puff(x+r*.86*Math.cos(a),y-205+i*75,z+r*.86*Math.sin(a),130,58,3,.62);
    }
    for(let i=0;i<cells.length;i++)puff(0,0,0,cells[i][2]*2.05,740,2,.91,i);
    const geo=new T.BufferGeometry();
    for(const [key,data,size] of [['position',centres,3],['offset',offsets,2],['uv',uv,2],['style',styles,3]])
        geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
    geo.setIndex(indices);geo.index.setUsage(T.DynamicDrawUsage);
    const lights=cells.map(()=>new T.Vector4()),rain=cells.map(()=>new T.Vector3());
    const mat=createFlightEffectMaterial({transparent:true,depthWrite:false,uniforms:{
        stamp:{value:null},lights:{value:lights},rain:{value:rain},sun:{value:sun},time:{value:0},inside:{value:0}},
        vertexShader:`attribute vec2 offset;attribute vec3 style;
        uniform vec4 lights[3];uniform vec3 rain[3],sun;uniform float time,inside;
        varying vec2 tex;varying vec4 tint;varying float fog;
        void main(){vec3 c=position;float str=style.y;int cell=int(style.z);
            if(cell>=0){c=rain[cell];str*=step(-5000.,c.y);}
            if(style.x>2.5){c.x+=12.*sin(.23*time+c.y);c.y+=7.*sin(.37*time+c.z);}
            vec4 p=modelViewMatrix*vec4(c,1.);
            float illumination=0.;for(int i=0;i<3;i++){illumination+=lights[i].w*max(0.,1.-distance(lights[i].xyz,c)/800.);}
            vec3 sunlight=mat3(viewMatrix)*sun;
            tex=(vec2(mod(style.x,2.),1.-floor(style.x*.5))+vec2(uv.x,uv.y))*.5;
            float depth=-p.z;
            fog=smoothstep(600.,9000.,depth)*.69;
            float face=.74+.16*sunlight.z+.23*sunlight.x*(uv.x-.5);
            if(cell>=0)face*=.40+.40*smoothstep(.43,.88,uv.y);
            tint=vec4(vec3(face*(1.-inside*.22))+illumination*vec3(.85,.70,1.5),
                str*smoothstep(4.,style.x>2.5?38.:125.,depth));
            p.xy+=offset;gl_Position=projectionMatrix*p;}`,
        fragmentShader:`uniform sampler2D stamp;varying vec2 tex;varying vec4 tint;varying float fog;
        void main(){vec4 c=texture2D(stamp,tex);if(c.a<.012)discard;
            gl_FragColor=vec4(mix(c.rgb*tint.rgb,vec3(.46,.29,.26),fog),c.a*tint.a);
            #include <colorspace_fragment>
        }`});
    const bank=new T.Mesh(geo,mat);bank.frustumCulled=false;group.add(bank);
    const floor=new T.PlaneGeometry(23000,23000,phone?36:64,phone?36:64);floor.rotateX(-Math.PI/2);
    const colors=[],haze=new T.Color(0xd0a899),key=new T.Color();
    for(let i=0;i<floor.attributes.position.count;i++){
        const x=floor.attributes.position.getX(i),z=floor.attributes.position.getZ(i),r=Math.hypot(x,z);
        const wave=Math.sin(z*.0037+1.6*Math.sin(x*.0014))*.62+Math.sin(z*.006-x*.002)*.38;
        floor.attributes.position.setY(i,-345-r*r/62000+65*wave);
        key.setRGB(.75+wave*.10,.69+wave*.09,.75+wave*.06).lerp(haze,T.MathUtils.smoothstep(r,1500,10500));
        colors.push(key.r,key.g,key.b);
    }
    floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const deck=new T.Mesh(floor,new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,depthWrite:false,side:T.DoubleSide}));
    deck.material.forceSinglePass=true;
    deck.renderOrder=-3;
    deck.material.onBeforeCompile=shader=>{
        shader.vertexShader='varying float deckDistance;\n'+shader.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\n deckDistance=length(mvPosition.xyz);');
        shader.fragmentShader='varying float deckDistance;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
            'diffuseColor.a*=1.-smoothstep(6400.,10800.,deckDistance); outgoingLight=mix(outgoingLight,vec3(.49,.31,.27),smoothstep(2200.,9400.,deckDistance)*.98);\n #include <opaque_fragment>');
    };
    group.add(deck);
    const sky=new T.Mesh(new T.SphereGeometry(16000,36,22),createFlightEffectMaterial({
        side:T.BackSide,depthWrite:true,uniforms:{sun:{value:sun},alt:{value:0}},
        vertexShader:`varying vec3 dir,skyColor;uniform vec3 sun;uniform float alt;
        void main(){dir=normalize(position);float h=exp(-3.2*abs(dir.y+.05));float s=max(0.,dot(dir,sun));
            skyColor=mix(vec3(.066,.103,.19)*(1.-alt*.47),vec3(.51,.32,.28),h)
                +vec3(.80,.41,.13)*pow(s,9.)+vec3(1.,.72,.39)*pow(s,140.);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 dir,skyColor;uniform vec3 sun;
        void main(){float disc=smoothstep(.9989,.9995,dot(normalize(dir),sun));
            gl_FragColor=vec4(skyColor+vec3(3.,2.8,2.1)*disc,1.);
            #include <colorspace_fragment>
        }`}));
    sky.renderOrder=-5;group.add(sky);
    const flash=new T.Mesh(new T.PlaneGeometry(2,2),createFlightEffectMaterial({
        transparent:true,depthTest:false,depthWrite:false,uniforms:{amount:{value:0}},
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:'uniform float amount;void main(){gl_FragColor=vec4(.91,.82,1.,amount);}'
    }));
    flash.frustumCulled=false;flash.visible=false;group.add(flash);
    flash.renderOrder=4;
    const storm=createStormEffects(group,rng,cells);
    for(const mesh of [deck,sky,flash,bank])mesh.raycast=()=>{};
    const paintReady=Promise.all([
        loadLocationPaint(mat,new URL('../../../assets/textures/locations/thunderhead-atlas.webp',import.meta.url),primer(true),map=>{mat.uniforms.stamp.value=map;}),
        loadLocationPaint(deck.material,new URL('../../../assets/textures/locations/thunderhead-sea.webp',import.meta.url),primer(false),map=>{
            map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(9,9);deck.material.map=map;
        }),
    ]).then(results=>results.every(Boolean));
    // Bellows' surface and its scattering shell are replaced by the local
    // deck inside the sky dome. Drawing the distant globe into opaque depth
    // would ink its limb across the near clouds in the pixel resolve.
    let planet,submerged=false;
    function setLocalSky(active){
        planet??=group.parent?.getObjectByName('generic-location-torchline:bellows');
        if(!planet || active===submerged)return;
        for(const child of planet.children){
            if(child.geometry?.type==='SphereGeometry' && child.material)child.material.visible=!active;
        }
        submerged=active;
    }
    geo.addEventListener('dispose',()=>setLocalSky(false));
    const eye=new T.Vector3(),sortedEye=new T.Vector3(Infinity,0,0);
    let weather,sortAt=-Infinity;
    // Insertion sort reuses the previous order and needs no temporary array.
    return {paintReady,updateView(camera){
        eye.copy(camera).sub(group.position);
        const distance=eye.length();
        sky.visible=distance<12800;
        setLocalSky(sky.visible);
        sky.material.uniforms.alt.value=T.MathUtils.smoothstep(eye.y,120,3500);
        bank.visible=distance<32000;
        const now=weather?.elapsed??0;
        if(bank.visible && (sortedEye.distanceToSquared(eye)>24**2||Math.abs(now-sortAt)>1)){
            // Sort the batched quads themselves. Sorting their single draw call
            // lets distant banks paint over the interior during a crossing.
            for(const card of cards){
                const p=rain[card.cell];
                card.distance=(eye.x-(p?.x??card.x))**2+(eye.y-(p?.y??card.y))**2+(eye.z-(p?.z??card.z))**2;
            }
            for(let i=1;i<cards.length;i++){
                const next=cards[i];let j=i;
                while(j>0 && cards[j-1].distance<next.distance){cards[j]=cards[j-1];j--;}
                cards[j]=next;
            }
            for(let i=0;i<cards.length;i++){
                const n=cards[i].id*8,j=i*fan.length;
                for(let k=0;k<fan.length;k++)geo.index.array[j+k]=n+fan[k];
            }
            geo.index.needsUpdate=true;sortedEye.copy(eye);sortAt=now;
        }
        const amount=storm(weather,lights,eye,group.position);
        flash.visible=amount>.003;flash.material.uniforms.amount.value=amount;
    },setWeather(state,density){
        weather=state;mat.uniforms.inside.value=density;mat.uniforms.time.value=state?.elapsed??0;
        for(let i=0;i<rain.length;i++){
            if(state)rain[i].fromArray(state.cells[i].centre);
            else rain[i].set(0,-9000,0);
        }
    }};
}
