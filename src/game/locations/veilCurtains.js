import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {halfHeight,sheets} from './veil.js';

function curtain(sheet,index,phone){
    const xyz=[],uv=[],indices=[];
    const segments=phone?14:24;
    for(let i=0;i<sheet.spans.length;i++){
        const span=sheet.spans[i],{a,b}=span;
        for(let j=i?1:0;j<=segments;j++){
            const t=j/segments,u=(i+t)/sheet.spans.length;
            const fold=(9*Math.sin(10*u+index)+5*Math.sin(19*u-index))*Math.sin(Math.PI*t);
            for(let edge=0;edge<2;edge++){
                xyz.push(a[0]+t*(b[0]-a[0])+span.uz*fold,a[1]+t*(b[1]-a[1])+(edge*2-1)*halfHeight,
                    a[2]+t*(b[2]-a[2])-span.ux*fold);
                uv.push(u,edge);
            }
            const n=uv.length/2-2;
            if(n)indices.push(n-2,n-1,n,n,n-1,n+1);
        }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
    const mat=createFlightEffectMaterial({uniforms:{time:{value:0},charge:{value:0},warning:{value:0},flash:{value:0},seed:{value:index*1.41}},
        transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
        vertexShader:`varying vec2 tex;varying float distanceToEye;
        void main(){tex=uv;vec4 p=modelViewMatrix*vec4(position,1.);distanceToEye=length(p.xyz);gl_Position=projectionMatrix*p;}`,
        fragmentShader:`varying vec2 tex;varying float distanceToEye;uniform float time,charge,warning,flash,seed;
        float trace(float y,float curve,float width){
            return 1.-smoothstep(width,width+max(.001,fwidth(y-curve)),abs(y-curve));
        }
        void main(){
            float u=tex.x, y=tex.y-.5, phase=time*.27+seed;
            float taper=pow(max(0.,sin(3.14159*u)),.55);
            float pin=abs(sin(6.28318*u));
            float spine=pin*(.065*sin(11.*u+seed)+.025*sin(34.*u-phase));
            float v=y-spine;
            float folds=.5+.5*sin(u*49.+1.8*sin(u*15.-phase)+v*1.7);
            float height=(.12+.21*folds)*taper+.006;
            float gauze=exp(-abs(v-.018)*3.1/height);
            float rays=.4+.6*pow(.5+.5*sin(u*282.+3.4*sin(u*33.+v*3.-phase)),3.);
            float crease=exp(-abs(v)*150.)*(.46+.54*folds);
            float curl=pin*(.018*sin(u*84.-phase)+.011*sin(u*157.+phase)+.005*sin(u*300.+phase*.7));
            float core=trace(v,curl,.0017+.0018*warning);
            float echo=trace(v,.047*pin*sin(24.*u+phase)+curl*.55,.0017);
            float crackle=smoothstep(.89-.64*charge-.16*warning,1.,.5+.5*sin(18.*u-2.*phase+sin(31.*u)));
            float spark=echo*crackle*charge;
            float energy=.25+.65*charge+1.65*warning+3.*flash;
            float veil=gauze*(.3+.7*rays)*(.23+.35*folds);
            vec3 color=mix(vec3(.045,.28,.40),vec3(.22,.11,.44),folds);
            color=color*veil+vec3(.10,.56,.73)*crease*.64+vec3(.44,.84,.99)*(core*(.14+.59*charge)+spark);
            color+=vec3(.25,.68,.78)*gauze*warning+vec3(.50,.75,1.)*gauze*flash;
            gl_FragColor=vec4(color*energy, (.26+.74*taper)*smoothstep(8.,65.,distanceToEye));
            #include <colorspace_fragment>
        }`});
    mat.forceSinglePass=true;
    return new T.Mesh(geo,mat);
}

// The axis from node to ship has unit length along Y. Kinks, branch lengths
// perpendicular to the axis and core thickness are expressed in flight units.
function forkGeometry(index){
    const xyz=[],rings=[],indices=[],widths=[];
    function trace(points,baseWidth){
        const first=xyz.length/3;
        for(let i=0;i<points.length;i++){
            const [x,y,z]=points[i];
            for(let j=0;j<5;j++){
                const angle=j*Math.PI*.4;
                xyz.push(x,y,z);rings.push(Math.cos(angle),Math.sin(angle));
                widths.push(baseWidth*(1-.82*i/(points.length-1)));
                if(i+1<points.length){
                    const a=first+i*5+j,b=first+i*5+(j+1)%5;
                    indices.push(a,a+5,b,b,a+5,b+5);
                }
            }
        }
    }
    const spine=[];
    for(let i=0;i<=15;i++){
        const t=i/15,offset=Math.sin(t*Math.PI);
        spine.push([offset*(4*Math.sin(i*2.7+index)+2*Math.cos(i*.9)),t,offset*4*Math.cos(i*2.2)]);
    }
    trace(spine,1.08);
    for(const i of [3,6,9,12]){
        const [x,y,z]=spine[i],side=i%2?1:-1;
        trace([[x,y,z],[x+5*side,y+.04,z+3],[x+4*side,y+.06,z+6],[x+12*side,y+.11,z+5],[x+16*side,y+.14,z+9]],.55);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('radial',new T.Float32BufferAttribute(rings,2));
    geo.setAttribute('thickness',new T.Float32BufferAttribute(widths,1));geo.setIndex(indices);return geo;
}
function boltLayer(geo,halo){
    const mat=createFlightEffectMaterial({uniforms:{strength:{value:0},width:{value:halo?4.8:1}},
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
        vertexShader:`attribute vec2 radial;attribute float thickness;uniform float width;
            void main(){vec3 p=position;p.xz+=radial*thickness*width;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader:`uniform float strength;
            void main(){
                gl_FragColor=vec4(`+(halo?'vec3(.12,.46,.91),.22':'vec3(.83,.97,1.),1.')+`*strength);
                #include <colorspace_fragment>
            }`});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;return mesh;
}

export function createVeilCurtains(root,phone){
    const arcs=sheets.map((sheet,i)=>{
        const mesh=curtain(sheet,i,phone);root.add(mesh);
        const link=new T.Group(),geo=forkGeometry(i);
        const halo=boltLayer(geo,true),core=boltLayer(geo,false);
        link.add(halo,core);link.visible=false;root.add(link);
        return {mesh,link,halo,core};
    });
    const up=new T.Vector3(0,1,0),jump=new T.Vector3();
    return (time,states,p,litPoint)=>{
        let strongest=0;
        for(let i=0;i<arcs.length;i++){
            const {mesh,link,halo,core}=arcs[i],state=states?.[i],u=mesh.material.uniforms;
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
                halo.material.uniforms.strength.value=tail*.95;
                core.material.uniforms.strength.value=Math.min(1,tail*1.45);
            }
            if(flash>0){
                const point=link.visible?state.hit:sheets[i].points[1];
                jump.fromArray(point);
                const weight=flash/(1+p.distanceToSquared(jump)/1200**2);
                if(weight>strongest){strongest=weight;litPoint.copy(jump);}
            }
        }
        return strongest;
    };
}
