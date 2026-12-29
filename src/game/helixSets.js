import * as T from 'three';
import {studioMaterial,group,part,actor,tumbler,ink,rubber,steel,alloy,brass,copper,hide,gold,cyan} from './helixModels.js';


const palettes=[0x235c52,0x753922,0x2a4668,0x54283a];
const tau=2*Math.PI;
function bottle(p,x,z,h,index) {
    const c=palettes[index%4],r=h*.138;
    p.rings(x,0,z,[[0,r*.85],[3,r],[h*.6,r],[h*.77,r*.4],[h*.98,r*.4]],c,.85);
    p.cyl(x,h*.17,z,r*1.03,h*.33,index%2?0xd4b383:0x263346);
    p.cyl(x,h*.19,z,r*1.05,2,brass,.7);
    p.cyl(x,h*.45,z,r*1.05,2,brass,.7);
    p.cyl(x,h*.92,z,r*.52,h*.08,brass,.8);
    p.box(x-r*.48,h*.56,z+r*.88,1.8,h*.17,1.6,0xffd294,2);
    p.box(x,h*.33,z+r*1.02,r,.09*h,1,index%2?hide:gold);
}

function counter(stage,mat) {
    const counter=group(stage,188,99,-227);
    counter.rotation.y=-.12;
    counter.scale.setScalar(.32);
    const bench=part(counter,mat,p=>{
        p.box(0,-118,0,990,200,215,ink);
        p.box(0,-22,0,1000,25,240,brass,.7);
        p.box(0,-10,0,1006,18,246,0x382022,.4);
        p.box(0,-1,0,1000,2,236,0x633e31,-1);
        for(const z of [-108,-55,0,55,108])p.box(0,0,z,998,1,1.5,hide);
        p.box(0,1,112,1000,3,7,brass,1);
        p.box(0,-14,123,1000,3,3,0xa87334,2);
        p.box(0,-41,112,986,8,7,0xcc8c46,2);
        for(let i=0;i<5;i++){
            const x=-396+198*i;
            p.box(x,-128,108,186,148,8,hide);
            p.box(x,-128,114,170,134,5,0x603622);
            p.box(x,-128,118,156,117,6,0x281e25);
            for(let j=-4;j<=4;j++)p.box(x+j*16,-128,122,6,105,4,0x4e3025);
            p.box(x,-77,122,146,3,8,copper,.8);
            for(const side of [-1,1]){
                p.box(x+side*86,-103,126,9,110,7,rubber);
                p.box(x+side*86,-61,131,5,6,2,brass,.8);
                p.box(x+side*65,-86,125,4,4,2,brass,.8);
            }
            for(const k of [-1,1])p.box(x+90*k,-126,119,4,142,8,brass,.7);
        }
        // Brass drip rail and recessed work mat.
        p.box(-220,1,9,420,1.5,123,0x24202a);
        for(let i=0;i<44;i++)p.box(-422+i*9.4,2,9,1.5,1.5,110,0x454451,.6);
        for(let i=0;i<36;i++){
            const x=-465+27*i;
            p.box(x,-27,121,5,4,3,copper);
            p.box(x,-38,119,2,7,3,hide);
        }
        // Wear on the rolled brass lip, bevels and narrow metal piping.
        for(let i=0;i<65;i++)p.box(Math.sin(i*37)*480,2,104+Math.cos(i)*8,3+i%15,1,1,0x895639,.2);
        for(const z of [-114,113])p.box(0,2,z,997,1.6,1.8,0xffd692,.6);
        for(const x of [-488,-471,467,487])p.box(x,1,0,3,1.5,222,brass,.8);
        for(const z of [-54,72])p.box(-220,2,z,428,3,4,brass,.8);
    });
    const still=part(counter,mat,p=>{
        for(let i=0;i<5;i++)bottle(p,i*39, i%2?7:-30, [100,81,127,99,87][i],i);
        p.box(80,9,46,228,18,6,brass,.7);
        p.box(80,34,46,228,4,4,copper,.75);
        for(const x of [-32,192])p.cyl(x,0,46,4,43,brass,.8);
    });
    const glass=part(counter,mat,p=>{
        p.cyl(0,0,0,6,.45,hide);tumbler(p,0,.4,0);
    });
    glass.scale.setScalar(3.2);
    const lamp=part(counter,mat,p=>{
        p.cyl(0,0,0,23,5,ink);p.cyl(0,5,0,20,3,brass,.8);
        p.cyl(0,8,0,11,14,ink);p.cyl(0,22,0,22,6,brass,.7);
        p.cyl(0,28,0,17,34,0xffba57,2);p.cyl(0,31,0,17.4,23,0xffedb5,2);
        for(let i=0;i<5;i++)p.cyl(Math.sin(i*tau/5)*17,27,Math.cos(i*tau/5)*17,1.5,36,copper,.6,6);
        p.cyl(0,62,0,22,5,brass,.8);p.cyl(0,67,0,15,4,ink);
    });
    const light=glow(counter,0xffac41,146,146);
    const pool=glow(counter,0xff9f3b,260,44);
    const badge=part(counter,mat,p=>{
        p.box(0,0,0,108,76,6,ink,.5);
        p.box(0,0,4,100,68,6,brass,.6);
        p.box(0,0,8,96,63,4,rubber);
        // Helix crest, repeated on the back of the till.
        for(const k of [-1,1]){
            p.strip([-19*k,-19,11],[19*k,19,11],5,brass,.85);
            p.strip([k*18,-19,11],[k*18,19,11],4,gold,.5);
            for(let i=0;i<3;i++)p.box(k*(25+3*i),10-i*7,11,15-i*3,2,1,brass);
        }
        p.box(0,0,12,8,8,2,gold,2);
    });
    const register=part(counter,mat,p=>{
        p.box(0,4,0,80,8,46,ink);
        p.box(0,18,0,24,28,21,brass,.8);
        p.box(0,32,0,92,53,12,steel,.6);
        p.box(0,32,7,87,48,5,ink);
        p.box(0,32,10,75,37,2,0x0d2937);
        for(let i=0;i<4;i++)p.box(-29+i*6,27+i*2,12,4,6+4*i,1,0x468f94,2);
        p.box(11,42,12,34,2,1,cyan,2);
        for(let i=0;i<3;i++)p.box(8,33-i*5,12,30-i*4,2,1,0x588798,2);
    });
    register.rotation.y=-.28;
    bench.scale.y=1.48;
    still.position.set(65,0,-12);
    badge.position.set(-191,-168,139);
    register.position.set(-90,2,-20);
    lamp.position.set(0,0,53);
    light.position.set(0,45,80);
    pool.position.set(0,12,100);
    glass.position.set(-360,3,24);
}

// All light spots and contact shadows share a single tiny falloff texture.
let halo;
export function disposeHalo(){halo?.dispose();halo=undefined;}
function glow(parent,color,w,h,opacity=.43) {
    if(!halo){
        const pixels=new Uint8Array(32*32*4);
        for(let i=0;i<1024;i++){
            const r=Math.hypot((i%32-15.5)/16,(Math.floor(i/32)-15.5)/16);
            pixels.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**3)],i*4);
        }
        halo=new T.DataTexture(pixels,32,32);
        halo.magFilter=T.LinearFilter;halo.needsUpdate=true;
    }
    const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,
        blending:color?T.AdditiveBlending:T.NormalBlending}));
    sprite.scale.set(w,h,1);
    parent.add(sprite);
    return sprite;
}

function cargoTug(stage,mat) {
    const tug=group(stage);
    part(tug,mat,p=>{
        for(const x of [-40,40])for(const z of [-61,65]){
            p.box(x,17,z,16,34,37,ink);
            p.box(x,20,z,18,10,20,steel);
        }
        p.box(0,28,0,94,23,177,rubber);
        p.box(0,37,0,99,11,179,brass,.3);
        p.box(0,46,0,96,10,175,steel);
        p.box(0,59,65,86,24,46,0xd18c26,.4);
        p.box(0,56,89,51,13,3,ink);
        for(let i=0;i<5;i++)p.box(i*9-18,56,91,2,12,2,alloy);
        for(const k of [-1,1]){
            p.box(k*35,57,89,12,8,4,0xfff0cc,2);
            p.box(k*48,35,0,4,5,68,0xffb449,2);
            p.box(k*43,70,-22,6,72,8,ink);
        }
        for(const z of [-56,7]){
            p.box(0,75,z,78,50,59,0x394857,.4);
            p.box(0,98,z,79,6,60,alloy);
            for(const k of [-1,1]){
                p.box(k*28,76,z,6,56,63,brass,.4);
                p.box(k*39,75,z,4,38,44,ink);
            }
            p.box(0,74,z+30,22,12,2,alloy);
        }
        p.cyl(-39,63,58,2,42,ink);
        p.cyl(-39,105,58,4,7,gold,2);
    });
    const beacon=glow(tug,0xff9a32,55,55);
    beacon.position.set(-39,109,66);
    for(const k of [-1,1])glow(tug,0xffc079,43,24).position.set(k*35,57,98);
    const shadow=glow(tug,0,245,65,.93);shadow.position.set(0,2,-30);
    return {tug,beacon};
}

// The Crown beyond the glazing. One draw for the broken fragments, one
// for the stars. A narrow, backlit planetary limb gives the rocks depth.
function exterior(scene,mat,bar) {
    let seed=8123;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    scene.background=new T.Color(0x0b162f);
    const sky=group(scene,0,bar?169:5,bar?250:16);
    const points=[];
    for(let i=0;i<1450;i++)points.push(13000*(random()-.5),6600*(random()-.5),-5500);
    const stars=new T.BufferGeometry();
    stars.setAttribute('position',new T.Float32BufferAttribute(points,3));
    sky.add(new T.Points(stars,new T.PointsMaterial({color:0xbad8ff,size:1.35,sizeAttenuation:false})));
    const side=bar?-1:1;
    const globe=new T.Mesh(new T.SphereGeometry(1100,64,48),new T.ShaderMaterial({
        vertexShader:`
            varying vec3 vN,vP;
            void main(){
                vN=normal; vP=(modelViewMatrix*vec4(position,1.)).xyz;
                gl_Position=projectionMatrix*vec4(vP,1.);
            }`,
        fragmentShader:`
            varying vec3 vN,vP;
            void main(){
                vec3 n=normalize(vN);
                float edge=1.-abs(dot(n,normalize(-vP)));
                float lit=smoothstep(-.4,.84,dot(n,vec3(.35,.8,-.52)));
                float l=n.y-.26*n.x+.018*sin(19.*n.x+6.*n.y)+.006*sin(45.*n.z);
                float bands=sin(l*70.)*.08+sin(l*123.+4.*n.z)*.07+sin(l*320.)*.04;
                vec3 c=mix(vec3(.019,.046,.13),vec3(.04,.40,.73)+bands,lit);
                c+=vec3(.23,.82,1.)*pow(edge,4.)*(.44+lit);
                c+=vec3(.83,.91,1.)*pow(edge,17.);
                gl_FragColor=vec4(c,1.);
            }`
    }));
    globe.position.set(side*1780,-355,-3950);
    sky.add(globe);
    const sunX=side*1240;
    for(const [w,h,c,a] of [[2100,1800,0x437eff,.35],[750,680,0xf0915a,.55],[2100,32,0xc0eaff,.65],[290,290,0xffce84,.95],[95,95,0xfffdfa,1]])
        glow(sky,c,w,h,a).position.set(sunX,696,-3240);
    part(sky,mat,p=>{
        for(let i=0;i<215;i++){
            const x=random()*5100-2550;
            const y=115+side*x*.20+(random()+random()-1)*480;
            const z=-1900-random()*600;
            const r=3+Math.pow(random(),5)*75;
            const rock=new T.IcosahedronGeometry(r,i%7?0:1);
            const pos=rock.attributes.position;
            const v=j=>{
                const a=pos.getX(j),b=pos.getY(j),c=pos.getZ(j);
                const f=.86+.19*Math.sin(43*a+b*2.7+c*.91);
                return [x+a*f*1.22,y+(b+.26*a)*f,z+c*f];
            };
            for(let j=0;j<pos.count;j+=3)p.tri(v(j),v(j+1),v(j+2),j%4?0x383443:0x544e57);
            rock.dispose();
        }
    });
    const shuttle=part(sky,mat,p=>{
        p.box(0,0,0,94,15,23,alloy);
        p.box(15,9,0,35,6,16,steel);
        for(let i=0;i<5;i++)p.box(i*13-30,0,12,8,7,2,brass);
        p.box(37,4,12,15,4,1,cyan,2);
        p.box(-49,0,0,7,12,21,0xffaf63,2);
    });
    glow(shuttle,0xf77a32,130,38).position.set(-53,0,17);
    return t=>shuttle.position.set((t*42+830)%3600-1800,31+Math.sin(t*.2)*24,-1460);
}

// Furniture, shutters and steelwork share baked-in colour and a few local
// light pools. No depth prepass, shadow maps or reflection render targets.
function metalwork(bar){
    const material=studioMaterial();
    material.vertexShader='varying vec3 world;\n'+material.vertexShader.replace('vLocal=position;', 'world=(modelMatrix*vec4(position,1.)).xyz;vLocal=world;');
    material.fragmentShader='varying vec3 world;\n'+material.fragmentShader.replace('if(vShine>1.5)',`
        vec3 p=world*${bar?'0.01':'1.'};
        float pool=${bar?'length((p-vec3(1.59,1.66,-4.24))*vec3(.67,1.,1.))':'length((p-vec3(-7.,3.,-4.))*vec3(.34,.55,.42))'};
        float cold=${bar?'length(p-vec3(-3.2,1.85,-6.2))':'length((p-vec3(5.,3.,-6.))*.19)'};
        c*=vec3(.41,.44,.55)+vec3(1.6,.76,.19)*exp(-pool)+vec3(.42,.93,1.52)*exp(-cold);
        float scratch=fract(sin(dot(floor(p.xz*vec2(8.,135.)+p.y*45.),vec2(12.,17.)))*934.);
        c*=.93+scratch*.14;
        if(vShine>1.5)
    `);
    return material;
}

function deck(scene,bar){
    const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShaderMaterial({
        defines:bar?{LOUNGE:1}:{},
        vertexShader:`varying vec2 p;
        void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz*${bar?'0.01':'1.'};gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader:`varying vec2 p;
        float hash(vec2 q){return fract(sin(dot(q,vec2(7.43,35.65)))*2637.85);}
        void main(){
            vec2 tile=p*vec2(.55,.93);
            tile.x+=.5*mod(floor(tile.y),2.);
            vec2 f=abs(fract(tile)-.5);
            float brushed=hash(floor(p*vec2(5.,97.)));
            float grain=hash(floor(p*155.));
            vec3 c=vec3(.16,.19,.25)*(.6+.25*hash(floor(tile))+.12*grain);
            float x=p.x+(brushed-.5)*.59;
            float amber=exp(-abs(x+${bar?'1.':'7.'})*.48);
            float cool=exp(-abs(x - ${bar?'-3.':'5.'})*.38);
            c+=(vec3(.66,.27,.09)*amber+vec3(.09,.48,.68)*cool)*(.16+.27*brushed+.13*grain);
            #ifdef LOUNGE
            // The dark aisle picks up the backlit windows and pendant lamps.
            // Break each highlight into short streaks across the brushed tile.
            float wet=.18+.5*brushed+.32*grain;
            float b=exp(-abs(x+3.45)*2.)+.5*exp(-abs(x+1.35)*5.);
            float a=exp(-abs(x-.42)*3.)+exp(-abs(x-2.1)*2.);
            c*=vec3(.39,.43,.58);
            c+=wet*(vec3(.11,.29,.45)*b+vec3(.55,.20,.045)*a);
            c*=.43+.56*smoothstep(-7.3,-4.9,p.y);
            c*=.55+.45*smoothstep(.35,1.25,abs(p.y+2.25));
            c*=1.-.6*smoothstep(-1.3,1.25,p.y);
            #endif
            float seam=max(f.x,f.y);
            c*=1.-.65*smoothstep(.486,.499,seam);
            c+=.048*step(.48,seam)*step(seam,.486);
            gl_FragColor=vec4(c,1.);
        }`
    }));
    floor.rotation.x=-Math.PI/2;
    if(bar)floor.scale.setScalar(100);
    scene.add(floor);
}

// Raised neon tube lettering in the same narrow industrial alphabet on
// both decks. Coordinates are in a 4 by 6 signwriter's grid.
const glyphs={
    H:['0006','4046','0343'],E:['40000646','0333'],L:['000646'],I:['0040','2026','0646'],
    X:['0046','4006'],B:['0006','003041423303','3344453606'],A:['060110304146','0343'],
    R:['06003041423303','2346'],M:['0600234046'],T:['0040','2026'],K:['0006','400346'],
    '0':['011030414536160501','0531'],'7':['004016'],'2':['0110304142040646']
};
function sign(p,text,x,y,z,size,color){
    for(let i=0;i<text.length;i++)for(const path of glyphs[text[i]]){
        const point=j=>[x+(i*6-3*text.length+1+Number(path[j]))*size,y+(3-Number(path[j+1]))*size,z];
        for(let j=2;j<path.length;j+=2){
            const a=point(j-2),b=point(j);
            p.strip(a,b,1.42*size,ink);
            a[2]+=size*.18;b[2]+=size*.18;
            p.strip(a,b,.72*size,color,2);
        }
    }
}

function placeActor(stage,mat,id,x,z,yaw,scale=1){
    const figure=actor(stage,mat,id);
    figure.root.position.set(x,0,z);
    figure.root.rotation.y=yaw;
    figure.root.scale.setScalar(scale);
    // A shadow must lie on the deck even when the camera moves sideways.
    const shade=new T.Mesh(new T.PlaneGeometry(128,87),new T.MeshBasicMaterial({
        map:halo,color:0,transparent:true,opacity:.88,depthWrite:false
    }));
    shade.rotation.x=-Math.PI/2;
    shade.position.set(-5,.58,0);
    figure.root.add(shade);
    if(scale>.5){
        const cast=new T.Mesh(new T.PlaneGeometry(72,187),shade.material);
        cast.rotation.set(-Math.PI/2,0,-.52);
        cast.position.set(22,.54,54);
        figure.root.add(cast);
    }
    return figure;
}

function lounge({scene,people},mat,metal,anchors,costume){
    counter(scene,mat);
    booths(scene,mat);
    part(scene,metal,p=>{
        // Structural glazing looks onto the Crown between heavy ribs.
        p.box(0,377,-329,2400,28,1310,steel);
        p.box(0,34,-817,2250,68,34,ink);
        for(let i=-6;i<=0;i++){
            const x=i*144;
            p.box(x,26,-770,141,52,54,0x682f29);
            p.box(x,64,-792,141,99,18,0x542a2a);
            for(let j=-3;j<=3;j++)p.box(x+j*18,78,-781,15,68,9,0x763633);
            p.box(x,113,-786,144,3,24,brass,.65);
            p.box(x,19,-739,133,2,2,0xec8336,2);
        }
        p.box(0,64,-794,2250,9,23,steel,.7);
        p.box(0,72,-792,2250,3,7,cyan,2);
        for(let i=-5;i<=0;i++){
            const x=i*222;
            p.box(x,211,-792,16,335,33,ink);
            p.box(x-7,211,-773,4,324,9,steel,.7);
            p.strip([x,354,-758],[x+65,301,-758],21,steel);
            p.strip([x,346,-757],[x+65,294,-757],2,brass);
            p.box(x,339,-780,223,13,16,rubber);
            p.box(x,331,-769,178,2,3,0x70b6dc,2);
        }
        // Wrapped brass mezzanine, pressure conduits and liquor racks.
        p.box(406,173,-490,858,382,42,0x422933);
        for(let k=0;k<6;k++){
            const x=45+k*125;
            p.box(x,148,-464,119,252,11,ink);
            p.box(x,142,-457,105,212,7,0x6a3726,.4);
            p.box(x-62,170,-435,13,355,41,rubber);
            p.box(x-63,170,-411,4,315,5,brass,.8);
            for(let j=0;j<4;j++){
                const y=70+j*43;
                p.box(x,y,-432,110,7,44,hide);
                p.box(x,y-1,-409,109,3,4,brass,.7);
                p.box(x,y+5,-441,108,4,3,0xff9641,2);
                p.box(x,y+34,-445,103,2,4,0xb45630,2);
                for(let l=0;l<7;l++){
                    const h=16+12*Math.abs(Math.sin(k*6+j*35+l*21));
                    const bx=x-44+l*14;
                    const c=palettes[(l+2*j+k)%4];
                    p.rings(bx,y+4,-425,[[0,5],[.6*h,5],[.72*h,2],[h,2]],c,.82,6);
                    p.box(bx,y+h+3,-425,5,3,5,brass);
                    p.box(bx,y+11,-420,7,6,1,l%3?0xe1b078:steel,.5);
                    p.box(bx-3,y+17,-420,1,7,1,0xe9aa5c,2);
                }
            }
        }
        for(const y of [236,245,304,313,339])p.box(350,y,-428,730,6,26,brass,.6);
        p.box(144,275,-422,262,53,24,ink);
        sign(p,'HELIX',144,270,-407,5.15,0xffb05c);
        for(const x of [-21,309,642]){
            p.box(x,173,-421,24,354,56,steel,.8);
            for(let j=0;j<11;j++)p.box(x,20+j*29,-390,27,6,9,brass,.85);
            p.box(x,163,-384,3,268,4,0xffaa50,2);
        }
        for(let i=0;i<6;i++){
            const z=34-i*146;
            p.box(0,350,z,1940,26,26,rubber);
            p.box(0,334,z,1940,8,28,brass,.6);
            p.box(-166,327,z,222,2,9,0xffd297,2);
        }
        for(const [x,y,z] of [[-241,288,-490],[-510,284,-648],[217,245,-328],[18,267,-367],[-102,302,-353]]){
            p.cyl(x,y,z,1.5,364-y,ink);
            p.cyl(x,y-9,z,5,12,brass,.6);
            p.rings(x,y-25,z,[[0,23],[6,22],[16,8]],0x793f2a,.9,16);
            p.cyl(x,y-27,z,23,2,gold,2);
            p.orb(x,y-28,z,10,6,10,0xfff2c8,2);
            glow(scene,0xff892e,159,115,.54).position.set(x,y-31,z+18);
        }
        // Curved stools on pedestals, lounge tables, skirting and booths.
        for(const x of [-626,-361,-91]){
            p.cyl(x,1,-639,34,6,ink);
            p.cyl(x,6,-639,7,83,brass,.7);
            p.cyl(x,88,-639,63,7,hide,0,24);
            p.cyl(x,91,-639,64,2,brass,.7,24);
            p.cyl(x,95,-639,10,4,steel);
            p.cyl(x,99,-639,8,18,gold,2);
            tumbler(p,x-19,95,-625);
            glow(scene,0xff7c28,129,95).position.set(x,107,-626);
        }
        for(const [x,z] of [[77,-146],[184,-138],[286,-125],[-146,-327],[-415,-608],[-300,-623],[-76,-585],[-572,-608]]){
            p.cyl(x,2,z,24,4,ink);p.cyl(x,5,z,6,53,steel,1);
            p.cyl(x,21,z,23,3,brass,.8);
            p.cyl(x,57,z,23,6,brass,.6);
            p.rings(x,63,z,[[0,24],[9,25],[13,21]],0x863734,.2);
        }
    });
    glow(scene,0xff7c29,352,99,.29).position.set(144,275,-393);
    for(const x of [50,175,300])glow(scene,0xff6515,182,242,.12).position.set(x,134,-405);
    const slots={'rin-vek':[-146,-327,.75],'mara-vek':[127,-296,-.32],
        crew:[-425,-474,.84],'stock-traffic':[304,-277,-.92],'lane-patron':[1,-401,.46]};
    // The alternate set has no card table. Keep its four possible visiting
    // regulars in separate gaps along the aisle, clear of the service cast.
    const aisle=[[-275,-414,.94],[-78,-435,-.88],[131,-72,-1.15],[213,-45,-1.53]];
    let visitor=0;
    const cast=people.map(id=>{
        const f=placeActor(scene,costume,id,...(slots[id]??aisle[visitor++]??slots['lane-patron']));
        anchors[id]=group(f.root,0,id==='rin-vek'?173:184,id==='rin-vek'?14:4);
        return f;
    });
    const extras=[placeActor(scene,costume,'pilot',-313,-700,-1.62,.94),
        placeActor(scene,costume,'worker',-432,-685,1.76,.92),
        placeActor(scene,costume,'pilot',-685,-637,1.36,.94)];
    anchors.missions=group(scene,-417,349,-427);
    anchors.guilds=group(scene,418,349,-427);
    anchors.message=group(scene,0,349,-427);
    return (t,hover)=>{
        cast.forEach((f,i)=>f.pose(t+i*1.3,people[i]===hover));
        extras.forEach((f,i)=>f.pose(t*.82+i*3));
    };
}
function hangar({scene,ship},mat,metal,anchors,costume){
    const warm=0xffbd62,blue=0x75eaff;
    scene.add(new T.HemisphereLight(0xffefd5,0x829cdb,1.56));
    const key=new T.DirectionalLight(0xffd69f,2.38);
    key.position.set(-6,10,5);scene.add(key);
    const rim=new T.DirectionalLight(0x64ceff,3.8);
    rim.position.set(1,3,-7);scene.add(rim);
    const pad=group(scene,5.25,0,-1.7);
    if(ship){
        pad.add(ship);
        const size=new T.Box3().setFromObject(ship).getSize(new T.Vector3());
        ship.scale.setScalar(10.2/Math.max(size.x,size.y,size.z));
        ship.rotation.y=2.37;
        ship.position.y=.79+size.y*ship.scale.y*.5;
        anchors.ship=ship;
    }
    part(pad,metal,p=>{
        p.cyl(0,.01,0,6.53,.28,ink,0,64);
        p.cyl(0,.29,0,6.41,.08,steel,.6,64);
        p.cyl(0,.37,0,6.18,.06,0x242c38,0,64);
        p.cyl(0,.43,0,5.83,.04,0x4e5e72,.4,64);
        for(let i=0;i<64;i++){
            const a=i*tau/64;
            const pt=(r,y,d)=>[r*Math.sin(a+d),y,r*Math.cos(a+d)];
            for(const [r,w,y,c,s] of [[6.51,.1,.3,i%4?brass:blue,i%4?.5:2],[6.02,.087,.445,i%8?warm:ink,2],[5.3,.04,.48,alloy,0],[4.7,.12,.48,i%4?steel:brass,.6]]){
                p.quad(pt(r,y,0),pt(r+w,y,0),pt(r+w,y,.087),pt(r,y,.087),c,s);
            }
            p.quad(pt(6.54,.12,0),pt(6.54,.22,0),pt(6.54,.22,.076),pt(6.54,.12,.076),i%4?steel:blue,i%4?0:2);
            if(!(i%8)){
                const [x,,z]=pt(6.4,0,0);
                p.box(x,.45,z,.34,.28,.34,rubber);
                p.box(x,.61,z,.24,.05,.24,blue,2);
                glow(pad,blue,1.5,.85,.58).position.set(x,.67,z);
            }
        }
    });
    const shadow=glow(pad,0,12,8,.95);
    shadow.position.set(0,.5,0);
    // Lay the occlusion on the deck itself so its edge stays on the pad.
    const shade=new T.Mesh(new T.PlaneGeometry(12,9),new T.MeshBasicMaterial({
        map:shadow.material.map,transparent:true,opacity:.94,color:0,depthWrite:false
    }));
    shadow.removeFromParent();shadow.material.dispose();
    shade.rotation.x=-Math.PI/2;shade.position.y=.49;pad.add(shade);
    const parked=ship?.position.y;
    anchors.den=group(scene,-5,.92,4.92);
    part(scene,metal,p=>{
        // Twin rails run back through the pressure curtain, with alternating
        // floodlights, inspection recesses and travelling crane tracks.
        for(const x of [-16,-2.2,12.7]){
            for(const d of [-.22,.22])p.box(x+d,.02,-3,.081,.036,45,alloy,.7);
            for(let i=0;i<30;i++)p.box(x,.025,11-i, .29,.04,.53,i%4?brass:warm,i%4?0:2);
        }
        for(const x of [-13,-9,-5,-1,3,7,11,15]){
            p.box(x,12.8,-4,3.95,.7,56,steel,.6);
            for(const d of [-1.6,1.6])p.box(x+d,12.21,-4,.24,.63,56,ink);
            for(let i=0;i<10;i++)p.box(x,12.41,12-5*i,1.62,.12,3.65,rubber);
        }
        for(let i=0;i<5;i++){
            const z=-4-i*5.2;
            p.box(0,11.67,z,55,.65,.85,rubber);
            p.box(0,11.25,z,55,.22,1,steel,.7);
            for(let x=-22;x<23;x+=4){
                p.strip([x,10.36,z],[x+2,11.35,z],.18,alloy);
                p.strip([x+2,11.35,z],[x+4,10.36,z],.18,steel);
                p.box(x,10.28,z,4,.21,.6,ink);
                p.box(x,10.14,z,2.4,.08,.54,i%2?blue:warm,2);
            }
            for(const x of [-20,18]){
                p.box(x,5,z,1.3,11,1.15,steel,.8);
                p.strip([x,6,z+.6],[x*.75,10.4,z+.6],1.2,rubber);
                for(let j=0;j<14;j++)p.box(x,1+j*.68,z+.62,1.6,.15,.17,brass);
            }
        }
        for(const x of [.3,16]){
            p.box(x,5.6,-21,1.55,11.2,1.8,steel,.6);
            p.box(x,5.6,-20,.8,11.2,.3,ink);
            for(let i=0;i<7;i++)p.box(x,1.3+i*1.35,-19.8,.22,.86,.14,blue,2);
        }
        p.box(8,.74,-21,20,1.5,.45,rubber);
        p.box(8,1.52,-21,20,.07,.45,blue,2);
        p.box(-10,6,-21,20,12,1.5,rubber);
        // Long overhead gantry, maintenance hoist and suspended cables.
        p.box(3,8.95,-7,26,.77,1.03,0xb7722b,.45);
        for(const y of [8.52,9.37])p.box(3,y,-7,26,.14,1.2,steel,.5);
        for(let i=0;i<29;i++)p.strip([-9+i*.88,8.57,-6.46],[-8.5+i*.88,9.3,-6.46],.37,rubber);
        p.box(10.5,8.81,-7,2.95,1.47,1.84,brass,.6);
        p.box(10.5,8.81,-6,2.58,1.16,.19,ink);
        sign(p,'07',10.5,8.82,-5.88,.14,warm);
        for(const x of [9.9,11.1]){
            p.cyl(x,6.32,-7,.038,2,ink);
            p.box(x,8.04,-6.47,.38,.07,.36,warm,2);
        }
        p.box(10.5,6.29,-7,1.72,.34,.6,brass);
        p.box(10.5,5.95,-7,.29,.45,.4,steel);
    });
    for(const [name,x,z,yaw,accent] of [['bar',-10.8,-1,.96,warm],['market',-7.98,-9.6,.4,blue],['services',-1.6,-14,.18,warm]]){
        const stall=group(scene,x,0,z);
        stall.rotation.y=yaw;
        anchors[name]=group(stall,0,2.88,1.3);
        part(stall,metal,p=>{
            const bar=name==='bar',market=name==='market';
            p.box(0,4.91,-2.3,7.8,10,4,bar?0x624039:market?0x315866:0x414559,.75);
            // Sills, cabling, inspection plates, louvers and structural seams.
            for(const k of [-1,1]){
                p.box(k*3.77,4.75,-.12,.15,9.5,.51,steel,.6);
                for(let j=0;j<7;j++){
                    p.box(k*3.75,.44+j*1.24,.15,.25,.13,.14,brass);
                    p.box(k*3.33,1+j*.68,1.055,.15,.052,.045,alloy);
                }
                for(let j=0;j<3;j++){
                    const x=k*(3.28+j*.23);
                    p.cyl(x,6.51,.27,.078,3.72,j%2?steel:brass,.8,6);
                }
                p.box(k*2.88,5.46,.75,.66,.72,.44,ink);
                for(let j=0;j<5;j++)p.box(k*2.88,5.18+j*.13,.995,.57,.046,.09,alloy);
            }
            if(bar){
                p.box(0,5.77,.35,5.24,.96,.59,rubber);
                sign(p,'HELIX',0,5.74,.71,.12,0xffdb9c);
                for(let j=0;j<11;j++){
                    const x=(j-5)*.546;
                    p.box(x,3.86,1.07,.544,.15,1.57,j%2?0xa6542c:0x88503a);
                    p.box(x,3.74,1.84,.531,.22,.07,j%2?brass:hide);
                }
            }else if(market){
                for(let j=-2;j<=2;j++){
                    p.box(j*1.14,5.57,.57,1.07,.79,.37,steel);
                    p.box(j*1.14,5.57,.78,.96,.67,.1,rubber);
                    for(let i=0;i<5;i++)p.box(j*1.14-.34+.16*i,5.48+.08*Math.sin(i+j),.87,.09,.2+.16*Math.sin(i+j),.07,i%3?blue:brass,2);
                }
            }else{
                for(let j=0;j<14;j++)p.strip([-2.7+j*.39,5.13,.53],[-2.34+j*.39,5.7,.53],.21,brass);
            }
            p.box(0,2.34,-.16,6.46,4.68,.46,ink);
            p.box(0,2.08,.12,5.49,3.86,.13,name==='market'?0x133758:0x663024);
            for(const k of [-1,1]){
                p.box(k*3.35,3.29,.22,.59,6.59,1.31,rubber);
                p.box(k*3.48,3.35,.96,.1,6.7,.15,brass,.7);
                p.box(k*2.85,2.08,.68,.11,3.75,.51,accent,2);
                for(let j=0;j<9;j++)p.box(k*3.19,.47+j*.71,.86,.53,.18,.3,steel,.65);
                for(let i=0;i<5;i++){
                    p.box(k*1.95,.85+i*.53,.22,1.54,.09,.19,steel);
                    for(let j=0;j<5;j++)p.box(k*(1.38+j*.25),1+i*.53,.29,.18,.24,.14,(i+j)%3?brass:alloy);
                }
            }
            p.box(0,4.5,.34,6.02,.97,.94,ink);
            p.box(0,3.99,.53,6.21,.08,1.56,accent,2);
            sign(p,name==='bar'?'BAR':name==='market'?'MARKET':'H2',0,4.53,.87,.123,accent);
            for(let i=0;i<4;i++){
                p.box(0,5.21+i*.28,0,6.4,.12,.22,steel,.4);
                p.box(0,7.1+i*.47,.11,6.3,.38,.43,ink);
                for(let j=0;j<12;j++)p.box(-2.87+j*.52,7.1+i*.47,.37,.37,.18,.08,(i*7+j)%5?0x4b7388:accent,2);
            }
            p.box(0,1.35,.91,4.14,.27,.87,brass,.7);
            p.box(0,.65,.86,4,1.27,.74,rubber);
            p.box(0,1.16,1.25,4,.06,.12,accent,2);
            p.box(0,.03,1.55,6,.05,1,steel,.55);
        });
        glow(stall,accent,7,2.43,.34).position.set(0,3.87,1.45);
        glow(stall,accent,5.4,1,.29).position.set(0,.15,1.9);
        placeActor(stall,costume,'pilot',-.36,.51,-.1,.011);
    }
    // Freight stacks break up the pedestrian lane and frame the near edge.
    for(const [x,z,n] of [[-10.8,4,2],[-8.75,4.6,1],[-4.8,-7,1],[12,3,1],[14,2,2],[1,-11,2],[3,-12,1],[-4,-13,1]]){
        const stack=group(scene,x,0,z);
        stack.rotation.y=.33*Math.sin(x);
        part(stack,metal,p=>{
            for(let j=0;j<n;j++){
                const y=.76+j*1.55;
                p.box(0,y,0,1.8,1.51,1.63,rubber);
                p.box(0,y,0,1.85,1.29,1.67,j?0x744128:0x44597a);
                for(let i=0;i<8;i++)p.box(-.71+i*.2,y,.86,.06,1.25,.04,ink);
                for(const k of [-1,1])p.box(k*.67,y,0,.13,1.54,1.83,brass,.5);
                for(const k of [-1,1]){
                    p.box(k*.89,y,0,.115,1.38,1.12,steel);
                    for(let i=0;i<5;i++)p.box(k*.96,y,.21*i-.43,.07,1.19,.095,ink);
                    for(const b of [-1,1])p.box(0,y+k*.665,b*.85,1.88,.092,.078,alloy);
                    p.box(k*.67,y,.94,.18,.21,.08,steel);
                }
                p.box(-.35,y+.18,.93,.46,.32,.021,alloy);
                for(let i=0;i<3;i++)p.box(-.37,y+.26-i*.08,.949,.34-i*.07,.04,.01,ink);
                p.box(.31,y+.34,.93,.27,.06,.024,cyan,2);
            }
        });
    }
    const tech=placeActor(scene,costume,'worker',1,5.25,1,.0097);
    const mechanic=placeActor(scene,costume,'crew',-4.98,2.8,1.12,.011);
    const {tug,beacon}=cargoTug(scene,mat);
    tug.scale.setScalar(.015);tug.rotation.y=-.04;
    const animate=t=>{
        if(ship)ship.position.y=parked+Math.sin(t*1.8)*.045;
        const path=(t*1.9+10)%29;
        tug.position.set(-3.31,0,path-16);
        beacon.material.opacity=.26+.63*Math.max(0,Math.sin(t*5))**6;
        tech.root.position.x=5.1-4.9*Math.cos(t*.31);
        tech.root.rotation.y=1.57*Math.tanh(Math.sin(t*.31)*7);
        tech.pose(t,false,(1-Math.cos(t*.31))*23);
        mechanic.pose(.73*t);
    };
    // Lift, turn in the cradle and accelerate out through the opening under
    // the crane. The same curve is traversed backwards for an arrival.
    animate.flight=f=>{
        if(!ship)return;
        const lift=T.MathUtils.smoothstep(f,0,.49);
        const run=Math.max(0,(f-.43)/.57);
        ship.position.y+=(5.06-parked)*lift;
        ship.rotation.y=2.37*(1-T.MathUtils.smoothstep(f,.08,.56));
        ship.position.z=-124*run**3;
        shade.material.opacity=.94*(1-lift*.91);
    };
    return animate;
}
export function createHelix(params){
    const {scene,camera,room}=params;
    const bar=room==='bar',anchors={};
    const mat=studioMaterial(),metal=metalwork(bar),costume=studioMaterial({costume:true});
    const fly=exterior(scene,mat,bar);
    deck(scene,bar);
    const animate=(bar?lounge:hangar)(params,mat,metal,anchors,costume);
    camera.position.set(0,bar?171:5.4,bar?273:16);
    camera.rotation.order='YXZ';
    camera.rotation.x=bar?-.066:-.128;
    return {
        anchors,
        resize(aspect){
            camera.fov=2*Math.atan(Math.max(bar?.406:.408,.745/aspect))*180/Math.PI;
            camera.updateProjectionMatrix();
        },
        update(t,hover,pan){
            camera.position.x=pan*(bar?31:1.04);
            camera.rotation.y=pan*.045;
            fly(t);animate(t,hover);
        },
        flight:animate.flight,
        dispose:disposeHalo
    };
}

// A booth at the near end of the lounge frames the patrons on the
// opposite side of the aisle. Glasses and the table lamp are full meshes.
function booths(scene,mat){
    const table=group(scene,-158,0,-13);
    part(table,mat,p=>{
        p.cyl(0,1,0,49,6,ink);
        p.cyl(0,7,0,12,65,steel,1);
        p.cyl(0,67,0,71,7,hide,.3,36);
        p.cyl(0,74,0,73,4,brass,.7,36);
        p.cyl(0,78,0,72,3,0x522d26,.14,36);
        p.cyl(0,81,0,64,1,0x271f2a,.2,36);
        p.cyl(0,82,0,62,1,0x532e2a,.35,36);
        for(const [x,z] of [[22,-22],[34,21],[-20,18]]){
            p.cyl(x,83,z,7,.6,ink);tumbler(p,x,84,z);
        }
        // Brass-jacketed table light.
        p.cyl(-15,83,-24,8,2,brass,.7);
        p.cyl(-15,85,-24,4,16,ink);
        p.rings(-15,101,-24,[[0,14],[1,15],[11,8]],0xffb451,2);
        p.cyl(-15,101,-24,15,1.4,0xffefac,2);
        p.cyl(-15,112,-24,9,2,brass,.55);
        for(let i=0;i<5;i++){
            const x=5+i*4;
            p.box(x,83.5+i*.15,7,6,.45,10,alloy);
            p.box(x,83.8+i*.15,5,4,.1,3,i%2?hide:brass);
        }
    });
    glow(table,0xff892c,131,105,.68).position.set(-15,101,-11);
    for(const side of [-1,1]){
        const seat=group(scene,side*241,-13,97);
        seat.rotation.y=side*-.56;
        part(seat,mat,p=>{
            p.box(0,51,0,219,100,26,rubber);
            p.box(0,75,0,213,74,27,0x60262a);
            for(let i=-6;i<=6;i++){
                p.rings(i*15,33,12,[[0,7,3],[8,8,5],[75,8,5],[80,6,4]],0x793231,.12,8);
                p.box(i*15,97,17,1.6,1.6,1,brass,.7);
            }
            p.box(0,114,0,221,5,31,0x30202a);
            p.box(0,117,0,221,1.4,32,0x714124,.44);
            for(const k of [-1,1]){
                p.box(k*108,58,1,9,118,36,ink);
                p.box(k*108,107,1,10,7,37,brass,.7);
                p.box(k*108,64,20,2,67,1,0xf5a955,2);
            }
        });
    }
    part(scene,mat,p=>{
        // A ribbed copper manifold and a stock of small casks finish
        // the end of the counter beyond the till.
        for(let i=0;i<3;i++){
            const x=405+i*80;
            p.rings(x,4,-217,[[0,28],[16,34],[166,34],[183,25],[192,9]],0x844227,.74,20);
            for(const y of [15,25,78,148,164])p.cyl(x,y,-217,35,5,brass,.8,20);
            p.cyl(x,194,-217,8,172,brass,.6);
            p.box(x,108,-182,18,40,4,ink);p.box(x,108,-179,5,33,2,cyan,2);
            for(let j=0;j<5;j++)p.box(x+6,92+j*7,-179,4,1,1,alloy);
        }
        // Layered ceiling trusses, scalloped awning and low running lights.
        for(let j=0;j<24;j++){
            const x=-940+j*80;
            p.box(x,360,-294,78,9,1270,0x1e2331);
            p.box(x-38,352,-294,3,6,1270,steel,.6);
            p.box(x,317,-249,79,20,28,ink);
            p.box(x,310,-233,74,2,3,brass,.7);
            for(let i=-3;i<=3;i++)p.box(x+i*9,319,-233,4,9,3,0x404453);
        }
        for(const x of [-679,636]){
            p.box(x,176,-425,51,353,61,rubber);
            p.strip([x,206,-388],[x*.75,322,-388],26,steel);
            p.strip([x,201,-387],[x*.75,317,-387],2,brass);
        }
        for(const z of [-75,-261,-465]){
            p.box(0,325,z,2100,21,32,ink);
            for(const y of [315,334])p.box(0,y,z,2000,3,37,steel,.7);
            for(const x of [-460,0,460]){
                p.box(x,312,z,298,2,8,0xffcb81,2);
                glow(scene,0xff8114,369,62,.3).position.set(x,310,z+7);
            }
        }
        // A warm foot rail around the bar, with evenly spaced brackets.
        p.box(181,19,-158,313,3,3,brass,.7);
        for(const x of [30,107,181,255,330])p.box(x,16,-175,3,4,38,copper,.75);
    });
}
