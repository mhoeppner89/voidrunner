// Vesper Colony as three complete three-dimensional rooms:
// the open-air desert spaceport concourse, the refinery veranda bar,
// and the pressure-dome exchange overlooking the open-pit mine.
import * as THREE from 'three';
import {Build,K,A,paint,tint,random,smooth} from './opusHelixKit.js';
import {P,pipe} from './opusHelixProps.js';
import {buildVesperConcourseSteps} from './vesperRoomsConcourse.js';
import {buildVesperBarSteps} from './vesperRoomsBar.js';
import {buildVesperMarketSteps} from './vesperRoomsMarket.js';

const {sin,cos,PI,abs,min,max}=Math,TAU=PI*2;

// Bespoke Vesper Colony material palette: sun-baked refinery cream, dusty
// terracotta sandstone, oxidized mining iron, copper piping, canvas shade sails,
// and raw mineral veins.
export const V=Object.freeze({
    // Desert geology — matte sandstone/ironstone (K.leather receives uFog aerial
    // perspective and avoids the dark space-asteroid soot curve of K.rock).
    sand:paint(0xb5663b,K.leather,.06,0,0,.38),
    sandLight:paint(0xcf8454,K.leather,.06,0,0,.32),
    sandDark:paint(0x7d3f24,K.leather,.05,0,0,.42),
    mesa:paint(0xa55230,K.leather,.06,0,0,.44),
    mesaShade:paint(0x6f3520,K.leather,.05,0,0,.46),
    mesaFar:paint(0xbe7b56,K.leather,.05,0,0,.24),
    pitRim:paint(0x9c4e2e,K.leather,.06,0,0,.40),
    pitBench:paint(0x793c24,K.leather,.05,0,0,.44),
    pitDeep:paint(0x462319,K.leather,.04,0,0,.45),
    // Colony architecture
    cream:paint(0xc7b398,K.metal,.28,0,0,.72),
    creamDark:paint(0x9b856d,K.metal,.26,0,0,.78),
    rustPlate:paint(0x8c4427,K.metal,.24,0,0,.88),
    rustTrim:paint(0xb65629,K.metal,.32,0,0,.75),
    iron:paint(0x3c3735,K.metal,.36,0,0,.68),
    ironDark:paint(0x211e1e,K.metal,.32,0,0,.55),
    ironLight:paint(0x5b544f,K.metal,.42,0,0,.65),
    steel:paint(0x9ea29e,K.brass,.54,0,0,.42),
    copper:paint(0xb56237,K.brass,.64,0,0,.52),
    brass:paint(0xb88642,K.brass,.68,0,0,.44),
    bronze:paint(0x7a4e2c,K.brass,.48,0,0,.58),
    timber:paint(0x5b351e,K.wood,.38,0,0,.55),
    timberDark:paint(0x351e12,K.wood,.42,0,0,.5),
    // Textiles & awnings
    sail:paint(0xd46f2b,K.cloth,.08,0,0,.55),
    sailSun:paint(0xe29244,K.cloth,.08,0,0,.45),
    sailShade:paint(0x9e4320,K.cloth,.06,0,0,.65),
    canvas:paint(0xcbb086,K.cloth,.08,0,0,.5),
    leather:paint(0x6d3b21,K.leather,.34,0,0,.5),
    // Industrial hazard & signage
    hazard:paint(0xde8f24,K.metal,.36,0,0,.82),
    padLine:paint(0xd6a658,K.metal,.32,0,0,.75),
    padWhite:paint(0xc5b7a0,K.metal,.3,0,0,.72),
    // Raw Vesper minerals
    oreBlue:paint(0x2a88e8,K.glass,.92,.55,0,.3),
    oreCobalt:paint(0x1f62c8,K.glass,.88,.32,0,.3),
    oreCopper:paint(0xd96422,K.brass,.62,.22,0,.4),
    oreGold:paint(0xe0b44a,K.brass,.76,.26,0,.35),
    // Lighting & emitters
    lampWarm:paint(0xffb85c,K.glow,.5,2.5),
    lampSoft:paint(0xff963c,K.glow,.5,1.55),
    lanternGlow:paint(0xffaa44,K.glow,.5,3.2,A.flame),
    beaconCyan:paint(0x5fd4ff,K.glow,.5,3.2),
    beaconTeal:paint(0x38dec8,K.glow,.5,2.6),
    beaconRed:paint(0xff4c28,K.glow,.5,3.8,A.beacon),
    winWarm:paint(0xffad52,K.glow,.4,1.35),
    winDim:paint(0xc66d2e,K.glow,.4,.6),
    winCool:paint(0x7acbff,K.glow,.4,1.15),
    domeGlass:paint(0x4a7ea2,K.glass,.92,.28),
    scrub:paint(0x6f5e41,K.cloth,.06,0,0,.7),
});

// ---- Daylight desert planet sky --------------------------------------------
// Matches Vesper's flight atmosphere (0xd78a54 dusty ochre limb haze) and
// planetTransit palette (dusty cerulean sky 0x6796b8, apricot haze 0xe3bd91,
// thin warm-cream high cloud veils 0xefe0c9) while keeping depthWrite:false.
export function addVesperSky(scene,look,{sunDir=[.52,.38,.18],horizonLift=0,hazeStrength=1}={}){
    const u=look.uniforms;
    u.uSun.value.set(...sunDir).normalize();
    // Place the sky's warm Helios scatter in the same right-hand quadrant as
    // the scene sunlight without sticking a false sun orb behind the centre mesa.
    const skySun=new THREE.Vector3(sunDir[0]*1.35,max(sunDir[1],.30),-.58).normalize();
    const mat=new THREE.ShaderMaterial({
        side:THREE.BackSide,
        depthWrite:false,
        uniforms:{
            ...u,
            uHorizonLift:{value:horizonLift},
            uHazeAmt:{value:hazeStrength},
            uSkySun:{value:skySun},
        },
        vertexShader:`
            varying vec3 vDir;
            void main(){
                vec4 w=modelMatrix*vec4(position,1.);
                vDir=normalize(position);
                gl_Position=projectionMatrix*viewMatrix*w;
            }`,
        fragmentShader:`
            uniform sampler2D tGrit;
            uniform vec3 uSkySun;
            uniform float uTime,uLite,uGain,uHorizonLift,uHazeAmt;
            uniform vec2 uRes;
            varying vec3 vDir;
            void main(){
                vec3 d=normalize(vDir);
                float el=d.y-uHorizonLift;
                // Dusty desert cerulean upper sky -> luminous pale sand transition
                // -> warm apricot-ochre horizon haze (coherent with flight & descent).
                vec3 zenith=vec3(.032,.135,.40);
                vec3 mid=vec3(.105,.31,.58);
                vec3 warmBand=vec3(.62,.56,.46);
                vec3 horizon=vec3(.90,.62,.36);
                vec3 ground=vec3(.36,.15,.07);
                vec3 c=mix(mid,zenith,smoothstep(.10,.54,el));
                float airy=exp(-max(el,0.)*3.0)*uHazeAmt;
                float hz=exp(-max(el,0.)*6.2)*uHazeAmt;
                c=mix(c,warmBand,clamp(airy*.40,0.,.52));
                c=mix(c,horizon,clamp(hz*.86,0.,.94));
                c=mix(ground,c,smoothstep(-.05,.018,el));

                // High, wind-sheared desert cirrus & warm sunlit dust veils.
                if(el>.01){
                    vec2 p=d.xz/(el+.30);
                    vec2 drift=vec2(uTime*.0022,-uTime*.0009);
                    vec2 streak=vec2(p.x*.065+p.y*.02,p.y*.15-p.x*.03)+drift;
                    float n1=texture(tGrit,streak+vec2(.14,.31)).a;
                    float n2=texture(tGrit,streak*2.4+vec2(.47,.19)+n1*.12).r;
                    float n3=texture(tGrit,p*.36-drift*.7).r;
                    float shape=n1*.50+n2*.35+n3*.15;
                    float band=smoothstep(.03,.12,el)*(1.-smoothstep(.30,.72,el));
                    float cloud=smoothstep(.51,.72,shape)*band;
                    float lit=smoothstep(.36,.72,texture(tGrit,streak+vec2(.14,.31)+uSkySun.xz*.018).a*.58+n2*.42);
                    vec3 cloudDark=vec3(.34,.42,.54);
                    vec3 cloudBright=vec3(1.24,1.10,.92);
                    vec3 cloudCol=mix(cloudDark,cloudBright,clamp(lit+.26*smoothstep(.05,.25,el),0.,1.));
                    cloudCol=mix(horizon*1.04,cloudCol,smoothstep(.02,.15,el));
                    c=mix(c,cloudCol,cloud*.68);
                }

                // Broad warm Helios solar scatter brightening the sunlit right sky.
                float sd=max(0.,dot(d,normalize(uSkySun)));
                c+=vec3(1.0,.76,.46)*(pow(sd,4.)*.14+pow(sd,18.)*.20);

                if(uLite>.5){
                    gl_FragColor=vec4(sqrt(min(c,vec3(4.))*.25),1.);
                    return;
                }
                vec2 s=gl_FragCoord.xy/uRes-.5;
                c*=uGain*(1.-dot(s,s)*.75);
                gl_FragColor=vec4(max(c*1.42,vec3(0.)),1.);
            }`
    });
    look.materials.push(mat);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(920,32,18),mat);
    dome.frustumCulled=false;
    dome.renderOrder=-10;
    dome.name='vesper-sky';
    scene.add(dome);
    return dome;
}

// ---- Real Three.js lights & desert env map for PBR hulls -------------------
export function addVesperHullLights(scene,{sunPos=[24,30,-16],sunPower=3.6,fillPower=1.75,target=null}={}){
    const sun=new THREE.DirectionalLight(0xffe0b2,sunPower);
    sun.position.set(...sunPos);
    if(target)sun.target=target;
    const bounce=new THREE.DirectionalLight(0xd98752,1.15);
    bounce.position.set(-sunPos[0]*.6,-8,-sunPos[2]*.5);
    if(target)bounce.target=target;
    const skyFill=new THREE.HemisphereLight(0x98bad8,0x82492a,fillPower);
    scene.add(sun,bounce,skyFill);

    // Warm dusty Vesper sky & iron-oxide ground reflection map for metallic hulls.
    const W=64,H=32,px=new Uint8Array(W*H*4);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const e=y/H,o=(x+y*W)*4;
        const sky=smooth(.44,.56,e);
        const hz=Math.exp(-Math.pow((e-.5)*5.2,2));
        const sunSpot=Math.exp(-(Math.pow((x/W-.62)*5,2)+Math.pow((e-.66)*6,2)));
        px[o]=min(255,Math.round(126*(1-sky)+72*sky+hz*118+sunSpot*135));
        px[o+1]=min(255,Math.round(68*(1-sky)+118*sky+hz*82+sunSpot*112));
        px[o+2]=min(255,Math.round(42*(1-sky)+168*sky+hz*46+sunSpot*68));
        px[o+3]=255;
    }
    const env=new THREE.DataTexture(px,W,H);
    env.mapping=THREE.EquirectangularReflectionMapping;
    env.colorSpace=THREE.SRGBColorSpace;
    env.magFilter=THREE.LinearFilter;
    env.needsUpdate=true;
    scene.environment=env;
    scene.environmentIntensity=1.08;
    scene.userData.vesperEnvironment=env;
    return ()=>{
        scene.environment=null;
        env.dispose();
    };
}

// ---- Reusable Vesper Colony architectural & prop primitives ----------------

// Billowing sun-faded desert shade sail suspended between 4 world corners.
export function shadeAwning(b,p0,p1,p2,p3,sag=.42,p=V.sail,posts=true,postBaseY=0){
    const lerp3=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
    b.ghost(()=>{
        b.sheet(12,8,(u,v)=>{
            const top=lerp3(p0,p1,u),bot=lerp3(p3,p2,u),q=lerp3(top,bot,v);
            const drop=sag*sin(PI*u)*sin(PI*v)+.09*sin(PI*u*3)*sin(PI*v);
            const edge=min(u,1-u,v,1-v);
            const col=edge<.08?V.sailShade:tint(p,.86+.26*sin(PI*u)*(.6+.4*v));
            return [q[0],q[1]-drop,q[2],col];
        },p,true,2);
        // Rope hems along all four edges.
        for(const [a,c] of [[p0,p1],[p1,p2],[p2,p3],[p3,p0]]){
            const mid=lerp3(a,c,.5);mid[1]-=sag*.22;
            b.tube([a,mid,c],.024,5,V.timberDark,undefined,1,4);
        }
        if(posts){
            for(const pt of [p0,p1,p2,p3]){
                if(pt[1]>postBaseY+.4){
                    b.rod([pt[0],postBaseY,pt[2]],[pt[0],pt[1]+.24,pt[2]],.065,V.iron,7);
                    b.ball(pt[0],pt[1]+.24,pt[2],.085,.085,.085,V.brass,6);
                }
            }
        }
    });
}

// Heavy industrial Vesper refinery silo & catwalk tower.
export function refineryTower(b,x,y,z,scale=1,{beacon=true,tower=false}={}){
    b.at(x,y,z,()=>{
        // Stepped steel base skirt
        b.lathe(0,0,0,[[2.7,0],[2.7,1.4],[2.35,1.8],[2.15,2.4],[2.15,12.2],[2.05,12.8],[1.65,13.6],[.95,14.1],[0,14.25]],20,V.cream);
        // Rust-red industrial bands & dome cap
        b.lathe(0,3.2,0,[[2.2,0],[2.2,1.15]],20,V.rustPlate);
        b.lathe(0,9.8,0,[[2.2,0],[2.2,1.05]],20,V.rustTrim);
        b.lathe(0,12.4,0,[[2.12,0],[1.72,1.25],[1.0,1.78],[0,1.92]],18,V.rustTrim);
        // Riveted collar rings & catwalk galleries
        for(const h of [2.6,6.8,11.2]){
            b.lathe(0,h,0,[[2.18,0],[2.72,.08],[2.72,.28],[2.18,.34]],20,V.iron);
            b.ghost(()=>{
                for(let i=0;i<12;i++){
                    const a=i*TAU/12,c=(i+1)*TAU/12;
                    b.rod([sin(a)*2.66,h+1.05,cos(a)*2.66],[sin(c)*2.66,h+1.05,cos(c)*2.66],.045,V.hazard,5);
                    b.box(sin(a)*2.66,h+.66,cos(a)*2.66,.07,.86,.07,V.ironLight,.01);
                }
            });
        }
        // Vertical copper & steel risers + ladders
        for(const a of [.45,1.25,-1.05]){
            const rx=sin(a)*2.36,rz=cos(a)*2.36;
            pipe(b,[[rx,.6,rz],[rx,12.0,rz],[sin(a)*1.7,13.1,cos(a)*1.7]],.14,a>0?V.copper:V.ironLight,2.4);
        }
        // Optional control cab / spire top
        if(tower){
            b.lathe(0,14.1,0,[[.95,0],[.95,1.8],[2.4,2.2],[2.55,2.6],[2.55,4.1],[2.85,4.45],[1.2,4.8],[.42,5.3],[.18,9.8],[0,10.2]],18,V.creamDark);
            b.lathe(0,16.8,0,[[2.58,0],[2.58,1.12]],18,V.winCool);
            for(let i=0;i<10;i++){const a=i*TAU/10;b.box(sin(a)*2.61,17.35,cos(a)*2.61,.16,1.22,.16,V.ironDark,.02);}
            b.ball(0,24.3,0,.22,.22,.22,V.beaconRed,8);
        }else if(beacon){
            b.rod([0,14.2,0],[0,17.8,0],.09,V.steel,6);
            b.ball(0,17.9,0,.18,.18,.18,V.beaconRed,8);
        }
    },0,0,0,scale);
}

// Geodesic Vesper pressure dome with ribbed shell, illuminated habitat rings,
// and optional glowing atmospheric spire (for distant & mid-ground colony vistas).
export function pressureDome(b,x,y,z,radius,spireHeight=0,{glowSpire=true,seed=1}={}){
    const r=random(seed*17+3);
    b.at(x,y,z,()=>{
        // Concrete/iron foundation collar
        b.lathe(0,0,0,[[radius*1.12,0],[radius*1.12,radius*.18],[radius*1.02,radius*.26],[radius*1.02,radius*.34]],24,V.iron);
        // Main pressure dome shell (pale dusty steel-glass panels)
        const prof=[];
        for(let i=0;i<=8;i++){
            const a=i/8*PI*.49;
            prof.push([cos(a)*radius,radius*.28+sin(a)*radius*.76]);
        }
        b.lathe(0,0,0,prof,20,V.creamDark);
        // Exterior structural ribs
        for(let i=0;i<10;i++){
            const a=i*TAU/10;
            const pts=[];
            for(let j=0;j<=6;j++){
                const e=j/6*PI*.48;
                pts.push([sin(a)*cos(e)*radius*1.03,radius*.28+sin(e)*radius*.78,cos(a)*cos(e)*radius*1.03]);
            }
            b.tube(pts,radius*.032,5,V.ironDark);
        }
        // Illuminated colony habitat windows around lower ring
        for(let i=0;i<16;i++){
            if(r()<.22)continue;
            const a=i*TAU/16;
            b.at(sin(a)*radius*1.03,radius*.24,cos(a)*radius*1.03,()=>
                b.box(0,0,0,radius*.22,radius*.11,radius*.05,i%3===0?V.winCool:V.winWarm,0),a);
        }
        // Entry airlock blister
        b.box(0,radius*.22,radius*1.08,radius*.48,radius*.42,radius*.38,V.ironLight,.08);
        b.box(0,radius*.24,radius*1.28,radius*.28,radius*.24,radius*.04,V.winWarm,0);
        if(spireHeight>0){
            b.lathe(0,radius*.96,0,[[radius*.28,0],[radius*.19,spireHeight*.28],[radius*.11,spireHeight*.75],[radius*.045,spireHeight],[0,spireHeight*1.04]],12,V.ironLight);
            for(const f of [.24,.50,.76]){
                const rw=radius*(.28-f*.18)+.22;
                b.lathe(0,radius*.96+spireHeight*f,0,[[rw,0],[rw,spireHeight*.032]],12,V.ironDark);
            }
            if(glowSpire){
                b.cyl(0,radius*.96+spireHeight*.80,0,radius*.052,spireHeight*.16,V.beaconCyan,10);
                b.rod([0,radius*.96+spireHeight*.96,0],[0,radius*.96+spireHeight*1.18,0],radius*.018,V.steel,6);
                b.ball(0,radius*.96+spireHeight*1.02,0,radius*.065,radius*.09,radius*.065,V.beaconCyan,8);
            }
        }
    });
}

// Stratified Monument-Valley-style flat-topped sandstone mesa with vertical
// fluted cliff buttresses, talus slopes, and layered sedimentary terraces.
export function desertMesa(b,x,y,z,rx,h,rz,seed=1,far=false){
    const r=random(seed*31+7),col=far?V.mesaFar:V.mesa,shade=far?tint(V.mesaFar,.84):V.mesaShade,shelf=far?tint(V.mesaFar,1.08):V.sandLight;
    b.at(x,y,z,()=>{
        // Stepped strata profile: wide talus -> vertical fluted wall -> shelf -> upper crown -> flat cap!
        const levels=[
            [0,1.52,.86],[.22,1.06,.94],[.26,1.00,1.04],[.58,.92,.96],
            [.62,.76,1.06],[.88,.72,.95],[.93,.58,1.04],[1.0,.02,1.02]
        ];
        const seg=22;
        b.sheet(seg,levels.length-1,(u,v)=>{
            const a=u*TAU,idx=Math.round(v*(levels.length-1)),[hf,tf,sf]=levels[idx];
            const lobe=1+.22*sin(a*3+seed)+.14*cos(a*5+seed*1.7);
            const flute=idx>=2&&idx<=5?1+.09*sin(a*12+seed*2)+.05*cos(a*19-seed):1;
            const rad=tf*lobe*flute;
            const c=idx<=1?shade:idx===3?tint(col,.88):idx===4||idx===6?shelf:col;
            return [sin(a)*rx*rad,h*hf,cos(a)*rz*rad,tint(c,sf+r(-.03,.03))];
        },col,false,4);
    });
}

// Heavy open-topped mining crate heaped with faceted cobalt, copper, or gold ore.
export function oreCrate(b,w,h,d,oreKind='blue',seed=1){
    const r=random(seed*41+9);
    const orePaint=oreKind==='copper'?V.oreCopper:oreKind==='gold'?V.oreGold:oreKind==='cobalt'?V.oreCobalt:V.oreBlue;
    const oreAccent=oreKind==='copper'?V.rustTrim:oreKind==='gold'?V.brass:V.beaconCyan;
    // Wooden/iron slatted crate shell
    b.box(0,h*.45,0,w,h*.9,d,V.timberDark,.02);
    for(const sx of [-1,1])for(const sz of [-1,1])b.box(sx*(w/2-.035),h*.5,sz*(d/2-.035),.08,h+.02,.08,V.iron,.012);
    for(const y of [.12,h*.5,h-.07]){
        for(const sz of [-1,1])b.box(0,y,sz*(d/2+.006),w-.06,.075,.028,V.ironLight,.006);
        for(const sx of [-1,1])b.box(sx*(w/2+.006),y,0,.028,.075,d-.06,V.ironLight,.006);
    }
    // Heaped faceted mineral chunks rising above the rim
    b.ghost(()=>{
        const cols=max(3,Math.round(w*4.4)),rows=max(3,Math.round(d*4.4));
        for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
            const u=(i+.5)/cols-.5,v=(j+.5)/rows-.5;
            const mound=max(0,1-(u*u*3.6+v*v*3.6));
            const cx=u*(w-.16)+r(-.03,.03),cz=v*(d-.16)+r(-.03,.03);
            const s=r(.085,.155)*min(w,d);
            const cy=h*.84+mound*h*.32+r(-.02,.04);
            b.at(cx,cy,cz,()=>b.box(0,0,0,s*r(.8,1.3),s*r(.7,1.45),s*r(.8,1.3),r()<.22?oreAccent:tint(orePaint,r(.78,1.24)),s*.16),r(0,3),r(0,3),r(0,3));
        }
    });
}

// Industrial brass/iron caged hanging lantern with warm flame/filament core.
export function cageLantern(b,x,y,z,hangTo=null,scale=1){
    b.ghost(()=>{
        if(hangTo!==null)b.rod([x,y+.24*scale,z],[x,hangTo,z],.009*scale,V.ironDark,5);
        b.at(x,y,z,()=>{
            b.lathe(0,.22,0,[[.11,0],[.15,-.03],[.12,-.06],[.06,-.07]],12,V.iron);
            b.lathe(0,0,0,[[.042,.01],[.056,.06],[.052,.15],[.036,.18]],10,V.lanternGlow);
            b.lathe(0,-.02,0,[[0,0],[.075,0],[.08,.02],[.06,.04]],12,V.brass);
            for(let i=0;i<4;i++){const a=i*TAU/4+.4;b.rod([sin(a)*.068,.01,cos(a)*.068],[sin(a)*.074,.18,cos(a)*.074],.006,V.ironDark,4);}
        },0,0,0,scale);
    });
}

// Squat wheeled Vesper desert utility rover/loader.
export function miningRover(look,parent){
    const root=new THREE.Group(),b=new Build(309);
    b.ghost(()=>{
        b.box(0,.34,0,.64,.24,.88,V.iron,.04);
        b.box(0,.56,-.06,.56,.28,.64,V.creamDark,.06);
        b.box(0,.58,-.06,.58,.08,.66,V.hazard,.02);
        b.box(0,.56,.29,.34,.14,.06,V.ironDark,.02);
        b.box(0,.56,.33,.22,.07,.02,V.beaconCyan);
        for(const sx of [-.36,.36])for(const sz of [-.28,.28]){
            b.at(sx,.17,sz,()=>b.lathe(0,-.065,0,[[0,0],[.17,0],[.17,.13],[0,.13]],12,V.ironDark),0,0,PI/2);
            b.at(sx,.17,sz,()=>b.lathe(0,-.07,0,[[0,0],[.08,0],[.08,.14],[0,.14]],8,V.brass),0,0,PI/2);
        }
        // Small sensor turret & amber beacon
        b.cyl(0,.70,-.14,.11,.14,V.ironLight,10);
        b.ball(0,.87,-.14,.05,.06,.05,V.beaconRed,6);
    });
    b.mesh(look.surface,root);
    parent?.add(root);
    return root;
}

// Distant red-desert plains, flat-topped monument mesas, and distant
// pressure-dome settlements with lit mining rings.
export function addDesertHorizon(b,{centerZ=-120,openPit=false,seed=71}={}){
    if(openPit){
        // Sunlit terraced plateau surrounding the colossal open-pit mine.
        // Rises gently behind the pit so the terraced canyon walls read boldly from the dome!
        const cx=6,cz=-58,rRim=45,rFar=360;
        b.sheet(44,3,(u,v)=>{
            const a=u*TAU,r=rRim+(rFar-rRim)*(v*v);
            const jag=1+.05*sin(a*5)*(1-v)+.03*cos(a*9)*(1-v);
            const backSlope=max(0,-cos(a))*6.8;
            const h=1.8+backSlope*(1-v*.45)+v*1.6+.8*sin(a*7+v*4)*v;
            // End the near rim below the overlook. The uncut plateau
            // would continue right through the exchange and its landing rack.
            const z=cz+cos(a)*r*jag*.76;
            return [cx+sin(a)*r*jag,h-4*smooth(-22,-13,z),Math.min(z,-13),v>.5?V.sandLight:V.sand];
        },V.sand,false,16);
    }else{
        // Wide dusty desert hardpan plane extending to the horizon
        b.quad([-420,-1.8,centerZ+120],[420,-1.8,centerZ+120],[420,-1.8,centerZ-360],[-420,-1.8,centerZ-360],V.sand,false,18,18);
    }

    // Iconic flat-topped Monument-Valley sandstone mesas across the horizon
    const mesas=[
        [28,-1.8,-178,19,36,15,1,false],
        [62,-1.8,-205,28,24,20,2,true],
        [-36,-1.8,-215,24,22,18,3,true],
        [108,-1.8,-228,36,30,24,4,true],
        [-84,-1.8,-195,32,27,22,5,true],
        [-148,-1.8,-245,46,34,28,6,true],
        [164,-1.8,-240,42,30,26,7,true],
        [-2,-1.8,-248,18,24,14,8,true],
    ];
    for(const m of mesas)desertMesa(b,...m);

    // Distant ridge silhouette
    const r=random(seed);
    for(let i=0;i<16;i++){
        const x=-260+i*35+r(-8,8),z=-290+r(-24,18),h=10+r(5,20),w=20+r(10,20);
        desertMesa(b,x,-2.2,z,w,h,w*.7,seed+i+20,true);
    }

    if(openPit){
        // Colossal 9-tier concentric open-pit strip mine right outside the pressure dome!
        const cx=6,cz=-58,rings=9;
        for(let k=0;k<rings;k++){
            const rOuter=45.5-k*4.4,rInner=rOuter-3.3;
            const yTop=2.6-k*2.35,yBot=yTop-2.15;
            const seg=44;
            const wallCol=k<2?V.pitRim:k<5?V.pitBench:V.pitDeep;
            const flatCol=k<2?V.sandLight:k<6?V.sand:V.mesaShade;
            // Steep benched sandstone rock face (angled so the far side catches full sunlight!)
            b.sheet(seg,1,(u,v)=>{
                const a=u*TAU;
                const jag=1+.045*sin(a*5+k)+.03*cos(a*9-k*2);
                const backLift=max(0,-cos(a))*(5.8-k*.55);
                const rad=(rOuter-(rOuter-rInner)*.22*v)*jag;
                return [cx+sin(a)*rad,yTop+backLift+(yBot-yTop)*v,cz+cos(a)*rad*.76,tint(wallCol,.86+.24*sin(a*3+k))];
            },wallCol,false,5);
            // Wide horizontal haul-road terrace
            b.sheet(seg,1,(u,v)=>{
                const a=u*TAU;
                const jag=1+.045*sin(a*5+k)+.03*cos(a*9-k*2);
                const backLift=max(0,-cos(a))*(5.8-k*.55);
                const rad=(rOuter*.97+(rInner-rOuter*.97)*v)*jag;
                return [cx+sin(a)*rad,yBot+backLift,cz+cos(a)*rad*.76];
            },flatCol,false,5);
            // Illuminated haul-road floodlights ringing each extraction bench!
            if(k%2===0&&k<7){
                for(let i=0;i<14;i++){
                    const a=PI*.68+i*PI*.64/13;
                    const rad=(rInner+.8)*(1+.04*sin(a*5+k));
                    const backLift=max(0,-cos(a))*(5.8-k*.55);
                    b.box(cx+sin(a)*rad,yBot+backLift+.42,cz+cos(a)*rad*.76,.46,.28,.46,i%3?V.lampWarm:V.beaconCyan,0);
                }
            }
        }
        // Deep dark sump at the bottom of the pit with blue drilling rigs
        b.lathe(cx,-18.5,cz,[[0,0],[7.2,0]],24,V.pitDeep);
        for(let i=0;i<6;i++){
            const a=i*TAU/6;
            b.box(cx+sin(a)*4.5,-17.8,cz+cos(a)*3.6,.7,.45,.7,V.beaconCyan,0);
        }
    }
}

// ---- Main entry point matching buildPort/buildBarSteps/buildMarketSteps ----
export function* buildSetSteps({scene,camera,room,people=[],ship=null,look,seats}){
    if(room==='bar')return yield* buildVesperBarSteps({scene,camera,people,look,seats});
    if(room==='market')return yield* buildVesperMarketSteps({scene,camera,people,look});
    return yield* buildVesperConcourseSteps({scene,camera,people,ship,look});
}
