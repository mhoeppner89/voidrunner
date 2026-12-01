import * as T from 'three';
import {loadGlb} from '../glbLoader.js';
import {fieldModelURL} from '../modelDelivery.js';
import {seededRandom} from '../random.js';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {fixtures,mines,moorings,driftStart,lanes} from './minefieldLayout.js';
import {metalAssembly} from './minefieldMetal.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const TAU=Math.PI*2;
function rigging(group){
    const lines=[],steel=metalAssembly(),deck=0x65727a,brass=0xb48c55;
    const cable=(a,b)=>lines.push(a.x,a.y,a.z,b.x,b.y,b.z);
    const mast=(x,y,z,r,h)=>{
        const foot=v(x,y-h,z),head=v(x,y,z);
        steel.rod(foot,head,r*.58,r*.35,deck,6);
        steel.rod(v(x,y-h*.78,z),v(x,y-h*.67,z),r,r,brass,8);
        steel.rod(v(x,y-2,z),head,r*1.35,r*.95,0x535b5c,8);
    };
    function moor(x,y,z,first,count){
        mast(x,y,z,3.8,22);
        for(let i=first;i<first+count;i++){
            const [mx,my,mz]=mines[i];
            const tip=v(mx,my-13,mz),mid=v((x+mx)*.5,(y+my)*.5-12,(z+mz)*.5);
            cable(v(x,y,z),mid);cable(mid,tip);
        }
    }
    for(const a of moorings)moor(a.x,a.y,a.z,a.first,a.count);
    moor(-121,31,297,driftStart-2,2);
    // Paired skeletal lantern towers. Their lenses sit on the survey fixtures.
    for(const f of fixtures){
        const [x,y,z]=f.local;
        if(f.size[1]===37){
            mast(x,y+17,z,3.8,37);
            steel.rod(v(x-14,y+11,z),v(x+14,y+16,z),2,1.3,brass);
        }
        if(!f.lit)continue;
        mast(x,y-4,z,3.1,18);
        for(const [dy,r0,r1,h,c] of [[-8,2,4,3,deck],[-5,4,2.4,2.3,brass],[-2.8,5.5,5,.9,deck],[1.6,5.15,3.7,1.2,0xa69976]]){
            steel.rod(v(x,y+dy,z),v(x,y+dy+h,z),r0,r1,c,12);
        }
        for(let k=0;k<4;k++){
            const dx=Math.cos(k*TAU/4),dz=Math.sin(k*TAU/4);
            steel.rod(v(x+dx*4.8,y-2,z+dz*4.8),v(x+dx*4,y+2,z+dz*4),.49,.4,0x414951,5);
            steel.rod(v(x+dx*1.9,y-20,z+dz*1.9),v(x+dx*4.3,y-9,z+dz*4.3),.52,.68,brass,5);
        }
    }
    const structure=new T.Mesh(steel.geometry(),new T.MeshLambertMaterial({vertexColors:true}));
    structure.raycast=()=>{};group.add(structure);
    const cables=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),
        new T.LineBasicMaterial({color:0x78858b,transparent:true,opacity:.46,depthWrite:false}));
    cables.raycast=()=>{};group.add(cables);
}

function approachLights(group,clock){
    const centers=[],phases=[];
    for(const lane of lanes)for(let i=0;i<lane.length;i++){
        const a=lane[i],b=lane[i+1]??lane[i-1],len=Math.hypot(b[0]-a[0],b[2]-a[2]);
        for(const side of [-1,1]){
            centers.push(a[0]+side*75*(b[2]-a[2])/len,a[1]+5,a[2]-side*75*(b[0]-a[0])/len);
            phases.push(i*.145);
        }
    }
    const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
    geo.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(centers),3));
    geo.setAttribute('phase',new T.InstancedBufferAttribute(new Float32Array(phases),1));geo.instanceCount=phases.length;
    const mat=createFlightEffectMaterial({uniforms:{time:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`attribute vec3 site;attribute float phase;uniform float time;varying vec2 p;varying float lamp;
        void main(){lamp=pow(max(0.,cos((time*.59-phase)*6.283)),10.);
            vec4 view=modelViewMatrix*vec4(site,1.);float reach=clamp(-view.z*.012,9.,24.);
            p=position.xy; view.xy+=p*reach*(1.+.5*lamp);gl_Position=projectionMatrix*view;}`,
        fragmentShader:`varying vec2 p;varying float lamp;
        void main(){float r=dot(p,p);float core=exp(-r*95.);float ray=exp(-abs(p.y)*47.-abs(p.x)*4.);
            float a=(exp(-r*6.)*.37+ray*.39+core)*(.67+lamp*.7);
            gl_FragColor=vec4(mix(vec3(.12,.81,.56),vec3(.69,1.,.88),core),a);}`});
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.raycast=()=>{};group.add(mesh);
}

function atmosphere(group,phone){
    const rng=seededRandom('Wardline suspended metal dust');
    const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,blending:T.AdditiveBlending,
        depthWrite:false,side:T.DoubleSide,fog:false});
    // A broad, inclined sheet behind the wreck, with two wisps at field depth.
    const add=(x,y,z,w,h,roll,mat)=>{
        const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);plane.position.set(x,y,z);
        plane.rotation.z=roll;plane.raycast=()=>{};group.add(plane);
    };
    add(-350,580,-6460,17500,4900,-.17,material);
    const haze=material.clone();haze.opacity=.16;
    add(-860,155,-1020,2200,240,-.36,haze);add(760,40,-1310,1640,180,-.37,haze);
    const dust=[];
    for(let i=0;i<(phone?140:380);i++)dust.push((rng()-.5)*2950,(rng()-.5)*730,(rng()-.5)*3500);
    const points=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3)),
        new T.PointsMaterial({color:0xc2b7a0,size:1.55,opacity:.42,transparent:true,depthWrite:false}));
    points.raycast=()=>{};group.add(points);
    let retired=false;material.addEventListener('dispose',()=>{retired=true;});
    return new T.TextureLoader().loadAsync(new URL('../../../assets/textures/locations/wardline-cirrus.webp',import.meta.url).href).then(map=>{
        if(retired){map.dispose();return false;}
        map.colorSpace=T.SRGBColorSpace;
        material.map=haze.map=map;material.needsUpdate=haze.needsUpdate=true;
        return true;
    }).catch(()=>false);
}

export function dressField(group,clock,phone){
    rigging(group);approachLights(group,clock);
    if(typeof document==='undefined')return true;
    const sky=atmosphere(group,phone);
    let retired=false;group.children.at(-1).material.addEventListener('dispose',()=>{retired=true;});
    const wreck=loadGlb(fieldModelURL(new URL('../../../assets/models/wrecks/wardline-pickets.glb',import.meta.url).href)).then(model=>{
        model.traverse(o=>{
            if(!o.isMesh)return;
            o.raycast=()=>{};
            if(retired){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}
        });
        if(retired)return false;
        group.add(model);return true;
    }).catch(()=>false);
    return Promise.all([sky,wreck]).then(results=>results.every(Boolean));
}
