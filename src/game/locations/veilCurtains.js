import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {halfHeight,sheets} from './veil.js';
import {atmosphericArc} from './atmosphericArc.js';
import {loadLocationPaint} from './locationPaint.js';

function curtain(sheet,index,phone,paint){
    const xyz=[],uv=[],indices=[];
    const segments=phone?14:24,rows=5;
    for(let i=0;i<sheet.spans.length;i++){
        const span=sheet.spans[i],{a,b}=span;
        for(let j=i?1:0;j<=segments;j++){
            const t=j/segments,u=(i+t)/sheet.spans.length;
            for(let k=0;k<rows;k++){
                const v=k/(rows-1),height=v*2-1;
                // The live electrical crease stays on the authored span.
                // The upper and lower lobes roll out of its plane.
                const fold=Math.sin(Math.PI*t)*((12+height*14)*Math.sin(13*u+index+height)
                    +7*Math.sin(29*u-index+height*3));
                const n=uv.length/2;
                xyz.push(a[0]+t*(b[0]-a[0])+span.uz*fold,a[1]+t*(b[1]-a[1])+height*halfHeight,
                    a[2]+t*(b[2]-a[2])-span.ux*fold);
                uv.push(u,v);
                if(n>=rows && k>0)indices.push(n-rows-1,n-rows,n,n-rows-1,n,n-1);
            }
        }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    const mat=createFlightEffectMaterial({uniforms:{paint,time:{value:0},charge:{value:0},warning:{value:0},flash:{value:0},seed:{value:index*.271}},
        transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
        vertexShader:`varying vec4 flow;varying vec3 excitation;
        uniform float time,warning,seed;
        void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            float u=uv.x*1.73+seed;
            vec3 tangent=normalize(normalMatrix*cross(normal,vec3(0.,1.,0.)));
            float parallax=dot(normalize(-p.xyz),tangent);
            flow=vec4(u+.006*sin(time*.45+u*5.),uv.y,
                u*.83+.37+parallax*.073,uv.y+.048*sin(u*11.+time*.27));
            float wave=.5+.5*cos(u*21.-time*(2.5+warning*3.));
            excitation=vec3(smoothstep(0.,.09,min(uv.x,1.-uv.x)),wave,length(p.xyz));
            gl_Position=projectionMatrix*p;}`,
        fragmentShader:`varying vec4 flow;varying vec3 excitation;
        uniform sampler2D paint;uniform float charge,warning,flash;
        void main(){
            vec3 front=texture2D(paint,flow.xy).rgb,rear=texture2D(paint,flow.zw).rgb;
            float pulse=smoothstep(.35,.91,excitation.y+.12*rear.g);
            vec3 gas=vec3(.035,.43,.45)*front.r+vec3(.21,.055,.34)*rear.r*.72;
            gas+=vec3(.24,.09,.43)*front.g;
            gas*=.28+charge*.43+warning*(.63+1.6*pulse);
            float trace=front.b*(.07+.44*charge+.39*warning+2.55*warning*pulse+flash*5.);
            vec3 lit=gas+vec3(.47,.95,1.45)*trace+vec3(.63,.68,1.)*flash*(front.r+.43*rear.g);
            gl_FragColor=vec4(lit,excitation.x*smoothstep(3.,43.,excitation.z));
            #include <colorspace_fragment>
        }`});
    mat.forceSinglePass=true;return new T.Mesh(geo,mat);
}

// Local Y is the normalized source-to-hull axis; the transverse jitter and
// channel widths are in world units, independent of the discharge length.
function fork(index){
    const trunk=[],segments=[];
    for(let i=0;i<=17;i++){
        const t=i/17,offset=Math.sin(t*Math.PI);
        const point=[offset*(4*Math.sin(i*2.7+index)+2*Math.cos(i*.9)),t,offset*4*Math.cos(i*2.2)];
        if(i)segments.push([trunk[i-1],point,2.1-.55*t]);
        trunk.push(point);
    }
    for(const i of [3,6,9,12]){
        const [x,y,z]=trunk[i],s=i%2?1:-1;
        const tip=[x+7*s,y+.07,z+5],branch=[x+4*s,y+.03,z+2];
        segments.push([trunk[i],branch,1.1],[branch,tip,.89],[tip,[x+13*s,y+.15,z+7],.65],
            [tip,[x+7*s,y+.12,z+11],.48]);
    }
    return atmosphericArc(segments);
}

export function createVeilCurtains(root,phone){
    const paint={value:null};
    const arcs=sheets.map((sheet,i)=>{
        const mesh=curtain(sheet,i,phone,paint),link=fork(i);
        link.visible=false;root.add(mesh,link);return {mesh,link};
    });
    const primer=document.createElement('canvas');primer.width=primer.height=32;
    const g=primer.getContext('2d'),gradient=g.createLinearGradient(0,0,0,32);
    gradient.addColorStop(0,'black');gradient.addColorStop(.49,'#985560');
    gradient.addColorStop(.50,'#ffffff');gradient.addColorStop(1,'black');
    g.fillStyle=gradient;g.fillRect(0,0,32,32);
    const ready=loadLocationPaint(arcs[0].mesh.material,new URL('../../../assets/textures/locations/veil-filaments.webp',import.meta.url),primer,map=>{
        map.colorSpace=T.NoColorSpace;map.wrapS=T.RepeatWrapping;paint.value=map;
    });
    const up=new T.Vector3(0,1,0),jump=new T.Vector3();
    return {ready,update(time,states,p,litPoint){
        let strongest=0;
        for(let i=0;i<arcs.length;i++){
            const {mesh,link}=arcs[i],state=states?.[i],u=mesh.material.uniforms;
            const remaining=Math.max(0,(state?.flashUntil??0)-time);
            const tail=remaining/.46,flash=Math.min(1,tail**3);
            u.charge.value=state?.charge??sheets[i].initial;u.time.value=time%1024;
            u.warning.value=state?.warningUntil?Math.max(.16,1-(state.warningUntil-time)/2):0;
            u.flash.value=flash;
            link.visible=remaining>0 && state.linked;
            if(link.visible){
                link.position.fromArray(state.source);
                jump.fromArray(state.hit).sub(link.position);link.scale.y=jump.length();
                link.quaternion.setFromUnitVectors(up,jump.normalize());
                link.material.uniforms.power.value=tail*(1.9+.75*Math.cos(remaining*64));
            }
            if(flash>0){
                const point=link.visible?state.hit:sheets[i].points[1];
                jump.fromArray(point);
                const weight=flash/(1+p.distanceToSquared(jump)/1200**2);
                if(weight>strongest){strongest=weight;litPoint.copy(jump);}
            }
        }
        return strongest;
    }};
}
