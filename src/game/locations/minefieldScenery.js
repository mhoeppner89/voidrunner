import * as T from 'three';
import {loadGlb} from '../glbLoader.js';
import {seededRandom} from '../random.js';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {fixtures,mines,curtains,lanes} from './minefieldLayout.js';
import {metalAssembly} from './minefieldMetal.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const TAU=Math.PI*2;
// Fixed steelwork shares the Wardline key and a cool sky fill. Bake the
// diffuse term once; its direction is constant across the surveyed volume.
function litSteel(geometry,map){
    const normals=geometry.attributes.normal,colors=geometry.attributes.color;
    for(let i=0;i<normals.count;i++){
        const nx=normals.getX(i),ny=normals.getY(i),nz=normals.getZ(i);
        const sun=Math.max(0,-.562*nx+.265*ny+.810*nz);
        const sky=.22+.12*ny,edge=Math.max(0,.68*nx+.45*ny-.57*nz);
        colors.setXYZ(i,colors.getX(i)*(sky+sun*1.52+edge*.21),
            colors.getY(i)*(sky*1.14+sun*1.28+edge*.31),colors.getZ(i)*(sky*1.5+sun*1.03+edge*.42));
    }
    return new T.MeshBasicMaterial({map:map??null,vertexColors:true,side:T.DoubleSide});
}
// The final fixture uses the preceding segment for its transverse axis. Keep
// its port/starboard ordering along the direction of travel.
function laneBank(lane,i,side){
    const a=lane[i],b=lane[i+1]??lane[i-1];
    const dx=b[0]-a[0],dz=b[2]-a[2],offset=75*side*(i+1<lane.length?1:-1)/Math.hypot(dx,dz);
    return v(a[0]+dz*offset,a[1]+9,a[2]-dx*offset);
}
// Keep the guide wire below a pilot on the survey plane. Its two receding
// sides then describe the width of the lane even when viewed straight along it.
function guidePoint(a,b,t){
    const p=a.clone().lerp(b,t);
    p.y-=36+10*Math.sin(Math.PI*t);
    return p;
}
// Camera-facing cable strips keep a fractional-pixel strand stable on the
// phone render target. The outer pixel carries proportional coverage. Long
// spans are clipped to the near plane before computing the projected tangent.
function cableMesh(starts,ends,radii){
    const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
    // Pack the distance where a strand disappears alongside its first endpoint.
    geometry.setAttribute('startAndReach',new T.InstancedBufferAttribute(new Float32Array(starts),4));
    geometry.setAttribute('end',new T.InstancedBufferAttribute(new Float32Array(ends),3));
    geometry.setAttribute('radius',new T.InstancedBufferAttribute(new Float32Array(radii),1));
    geometry.instanceCount=radii.length;
    const viewport=new T.Vector4(),height={value:500};
    const material=createFlightEffectMaterial({uniforms:{height},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
        vertexShader:`attribute vec4 startAndReach;attribute vec3 end;attribute float radius;uniform float height;
        varying float edge,coverage,relativeDepth;
        void main(){
            vec3 a=(modelViewMatrix*vec4(startAndReach.xyz,1.)).xyz,b=(modelViewMatrix*vec4(end,1.)).xyz;
            if(min(a.z,b.z)>-1. || max(a.z,b.z)<-startAndReach.w){gl_Position=vec4(2.,2.,2.,1.);return;}
            if(a.z> -1.)a=mix(a,b,(-1.-a.z)/(b.z-a.z));
            if(b.z> -1.)b=mix(b,a,(-1.-b.z)/(a.z-b.z));
            vec2 delta=b.xy/(-b.z)-a.xy/(-a.z);
            vec2 perpendicular=vec2(-delta.y,delta.x)/max(.000001,length(delta));
            vec3 p=mix(a,b,position.y*.5+.5);
            relativeDepth=-p.z/startAndReach.w;
            float pixel=-2.*p.z/(height*projectionMatrix[1][1]);
            float width=max(radius,1.05*pixel);
            coverage=min(1.,radius/width);edge=position.x;
            p.xy+=perpendicular*edge*width;
            gl_Position=projectionMatrix*vec4(p,1.);
        }`,
        fragmentShader:`varying float edge,coverage,relativeDepth;
        void main(){
            float haze=smoothstep(.20,1.,relativeDepth);
            float a=(1.-smoothstep(.20,1.,abs(edge)))*coverage*(1.-haze);
            float strand=.50+.50*max(0.,1.-abs(edge+.23)*1.6);
            vec3 color=mix(vec3(.19,.22,.24)*strand,vec3(.028,.039,.056),haze);
            gl_FragColor=vec4(color,a*.84);
        }`});
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.raycast=()=>{};
    mesh.onBeforeRender=renderer=>{height.value=renderer.getCurrentViewport(viewport).w;};
    return mesh;
}
function rigging(group,phone){
    const starts=[],ends=[],radii=[],steel=metalAssembly({lightRig:phone}),deck=0x65727a,brass=0xb48c55;
    const cable=(a,b,radius=1.2,reach=1540)=>{starts.push(a.x,a.y,a.z,reach);ends.push(b.x,b.y,b.z);radii.push(radius);};
    const mast=(x,y,z,r,h)=>{
        const foot=v(x,y-h,z),head=v(x,y,z);
        steel.rod(foot,head,r*.58,r*.35,deck,6);
        steel.rod(v(x,y-h*.78,z),v(x,y-h*.67,z),r,r,brass,8);
        steel.rod(v(x,y-2,z),head,r*1.35,r*.95,0x535b5c,8);
    };
    // Slack lies across the raked string. Each span returns to the clamp
    // at its end, including the two shorter leads to the ballast weights.
    function slackSpan(a,b,bow){
        const length=a.distanceTo(b),slack=length*.062;
        const segments=length<50?2:4;
        let last=a;
        for(let i=1;i<=segments;i++){
            const t=i/segments;
            const next=a.clone().lerp(b,t).addScaledVector(bow,4*t*(1-t)*slack);
            cable(last,next,.72,660);
            last=next;
        }
    }
    function ballast(end,direction,side){
        const at=n=>end.clone().addScaledVector(direction,n*side);
        steel.rod(end,at(2.4),1.25,1.8,brass,6,true);
        steel.rod(at(2.4),at(6),1.8,4.2,deck,6,true);
        steel.rod(at(6),at(10.6),4.2,3.8,0x535e65,6,true);
        steel.rod(at(10.6),at(12.2),3.8,3.15,0x9d804e,6);
    }
    const clampOffset=v(-8.9,0,1.3);
    for(const {strings,step} of curtains){
        const direction=v(...step).normalize();
        for(const {first,count} of strings){
            const head=v(...mines[first]).add(clampOffset).addScaledVector(direction,-37);
            const foot=v(...mines[first+count-1]).add(clampOffset).addScaledVector(direction,37);
            const bow=v(-1,-.28,.34*Math.sin(first*.7));
            bow.addScaledVector(direction,-bow.dot(direction)).normalize();
            let last=head;
            for(let i=first;i<first+count;i++){
                const mount=v(...mines[i]).add(clampOffset);
                slackSpan(last,mount,bow);
                steel.rod(mount.clone().addScaledVector(direction,-1.7),mount.clone().addScaledVector(direction,1.7),1.18,1.18,brass,6);
                steel.rod(mount,mount.clone().add(v(1.7,0,0)),.95,.8,deck,5);
                last=mount;
            }
            slackSpan(last,foot,bow);
            ballast(head,direction,-1);
            ballast(foot,direction,1);
        }
    }
    // Paired skeletal lantern towers. Their lenses sit on the survey fixtures.
    for(const f of fixtures){
        const [x,y,z]=f.local;
        if(f.size[1]===37){
            mast(x,y+17,z,3.8,37);
            steel.rod(v(x-14,y+11,z),v(x+14,y+16,z),2,1.3,brass);
        }
        if(!f.lit)continue;
        mast(x,y-6,z,6,34);
        for(const [dy,r0,r1,h,c] of [[-18,3.8,7.3,4,deck],[-12,7,5,3.2,brass],[-5,10.8,9.5,2,deck],[-2.8,7.6,7.6,6.1,0x126448],[-.6,7.95,7.95,.5,0x71d2a6],[3.6,10.1,6.8,2.5,0xb4bbae]]){
            steel.rod(v(x,y+dy,z),v(x,y+dy+h,z),r0,r1,c,12);
        }
        for(let k=0;k<4;k++){
            const dx=Math.cos(k*TAU/4),dz=Math.sin(k*TAU/4);
            steel.rod(v(x+dx*9.3,y-3,z+dz*9.3),v(x+dx*8.6,y+4,z+dz*8.6),.68,.64,0x414951,5);
            steel.rod(v(x+dx*3.2,y-37,z+dz*3.2),v(x+dx*6.8,y-18,z+dz*6.8),.9,1.25,brass,5);
        }
    }
    for(const lane of lanes)for(const side of [-1,1])for(let i=1;i<lane.length;i++){
        const a=laneBank(lane,i-1,side),b=laneBank(lane,i,side);
        let previous=guidePoint(a,b,0);
        for(let k=1;k<=4;k++){
            const mid=guidePoint(a,b,k/4);
            cable(previous,mid,.52);previous=mid;
            if(k<4)steel.rod(mid.clone().add(v(0,-1.7,0)),mid.clone().add(v(0,.15,0)),.72,1.15,deck,6);
        }
    }
    // Rail-mounted derricks survive above the broken deployment deck. Open
    // triangular bracing and a suspended spreader give the hulk a scale cue.
    const crane=(x,y,z,reach)=>{
        const local=(dx,dy,dz)=>v(x+dx,y+dy,z+dz);
        const heel=local(0,0,0),tip=local(reach,143,18),crown=local(16,123,0);
        for(const side of [-1,1]){
            const foot=local(-28,0,side*27),top=local(16,123,side*11);
            steel.rod(foot,top,4,2.4,deck,6);
            steel.rod(heel,top,3.8,2.1,brass,6);
            steel.rod(top,tip,3,1.9,deck,6);
            for(let i=0;i<5;i++){
                const t=i/5,n=(i+1)/5;
                steel.rod(foot.clone().lerp(top,t),heel.clone().lerp(top,n),1.6,1.6,brass,5);
            }
        }
        steel.rod(heel,tip,4.2,2.5,0x899093,6);
        cable(crown,local(reach*.56,102,12));cable(tip,local(reach,38,18));
        steel.rod(local(reach-14,38,18),local(reach+14,38,18),1.8,1.8,brass,5);
    };
    crane(-1050,364,-2310,148);crane(-876,344,-2338,116);
    const hardware=steel.geometry();
    const structure=new T.Mesh(hardware,litSteel(hardware));
    structure.raycast=()=>{};group.add(structure);
    group.add(cableMesh(starts,ends,radii));
    return structure.material;
}

function approachLights(group,clock){
    const centers=[],phases=[],sizes=[];
    for(const lane of lanes)for(let i=0;i<lane.length;i++){
        for(const side of [-1,1]){
            const a=laneBank(lane,i,side);
            centers.push(a.x,a.y,a.z);
            phases.push(i*.145);sizes.push(1);
            if(i+1===lane.length)continue;
            const b=laneBank(lane,i+1,side);
            for(let k=1;k<=3;k++){
                const point=guidePoint(a,b,k/4);
                centers.push(point.x,point.y,point.z);
                phases.push((i+k/4)*.145);sizes.push(.46);
            }
        }
    }
    const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
    geo.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(centers),3));
    geo.setAttribute('phase',new T.InstancedBufferAttribute(new Float32Array(phases),1));geo.setAttribute('lampSize',new T.InstancedBufferAttribute(new Float32Array(sizes),1));geo.instanceCount=phases.length;
    const mat=createFlightEffectMaterial({uniforms:{time:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`attribute vec3 site;attribute float phase,lampSize;uniform float time;varying vec2 p;varying float lamp;
        void main(){lamp=pow(max(0.,cos((time*.68-phase)*6.283)),7.);
            vec4 view=modelViewMatrix*vec4(site,1.);float reach=clamp(-view.z*.021,17.,42.);
            p=position.xy; view.xy+=p*reach*lampSize*(1.+.38*lamp);gl_Position=projectionMatrix*view;}`,
        fragmentShader:`varying vec2 p;varying float lamp;
        void main(){float r=dot(p,p);float core=exp(-dot(p*vec2(.72,1.4),p*vec2(.72,1.4))*31.);float ray=exp(-abs(p.y)*47.-abs(p.x)*4.);
            float a=(exp(-r*8.)*.30+ray*.56+core)*(.93+lamp*1.32);
            gl_FragColor=vec4(mix(vec3(.032,1.14,.42),vec3(1.33,1.85,1.52),core*(.32+.68*lamp)),a);}`});
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.raycast=()=>{};group.add(mesh);
}

function atmosphere(group,phone){
    const rng=seededRandom('Wardline suspended metal dust');
    const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,
        depthWrite:false,side:T.DoubleSide,fog:false,forceSinglePass:true});
    // Each wisp has its own distance and intensity, but the same optical map.
    const positions=[],colors=[],uv=[],indices=[];
    const sheet=(x,y,z,w,h,roll,brightness)=>{
        const geom=new T.PlaneGeometry(w,h).rotateZ(roll).translate(x,y,z),offset=positions.length/3;
        positions.push(...geom.attributes.position.array);uv.push(...geom.attributes.uv.array);
        for(let i=0;i<4;i++)colors.push(brightness,brightness,brightness);
        indices.push(...geom.index.array.map(i=>i+offset));geom.dispose();
    };
    sheet(-350,580,-6460,17500,4900,-.17,.85);
    sheet(-860,155,-1020,2200,240,-.36,.16);sheet(760,40,-1310,1640,180,-.37,.16);
    const geometry=new T.BufferGeometry();
    for(const [name,arr,size] of [['position',positions,3],['uv',uv,2],['color',colors,3]])
        geometry.setAttribute(name,new T.Float32BufferAttribute(arr,size));
    geometry.setIndex(indices);
    const cirrus=new T.Mesh(geometry,material);cirrus.visible=false;cirrus.raycast=()=>{};group.add(cirrus);
    const dust=[];
    for(let i=0;i<(phone?140:380);i++)dust.push((rng()-.5)*2950,(rng()-.5)*730,(rng()-.5)*3500);
    const points=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3)),
        new T.PointsMaterial({color:0xc2b7a0,size:1.55,opacity:.42,transparent:true,depthWrite:false}));
    points.raycast=()=>{};group.add(points);
    let retired=false;material.addEventListener('dispose',()=>{retired=true;});
    return new T.TextureLoader().loadAsync(new URL('../../../assets/textures/locations/wardline-cirrus.webp',import.meta.url).href).then(map=>{
        if(retired){map.dispose();return false;}
        map.colorSpace=T.SRGBColorSpace;
        material.map=map;material.needsUpdate=true;cirrus.visible=true;
        return true;
    }).catch(()=>false);
}

export function dressField(group,clock,phone){
    const frame=rigging(group,phone);approachLights(group,clock);
    if(typeof document==='undefined')return true;
    const sky=atmosphere(group,phone);
    let retired=false;frame.addEventListener('dispose',()=>{retired=true;});
    const wreck=loadGlb(new URL('../../../assets/models/locations/wardline-pickets.glb',import.meta.url).href).then(model=>{
        model.traverse(o=>{
            if(!o.isMesh)return;
            o.raycast=()=>{};
            o.castShadow=false;
            const original=o.material;
            if(retired){o.geometry.dispose();original.map?.dispose();}
            else o.material=litSteel(o.geometry,original.map);
            original.dispose();
        });
        if(retired)return false;
        // Both views contain the same four wrecks. Keep high-resolution
        // plating for a close flight past any one of them.
        const detailed=model.getObjectByName('Wardline picket hulks');
        const distant=model.getObjectByName('Outer picket silhouettes');
        const lod=new T.LOD(),eye=new T.Vector3();
        lod.add(detailed,distant);lod.raycast=()=>{};
        lod.update=camera=>{
            camera.getWorldPosition(eye);lod.worldToLocal(eye);
            const {x,y,z}=eye;
            const margin=detailed.visible?1.12:1;
            detailed.visible=(x+690)**2+(y-250)**2+(z+2400)**2<(1800*margin)**2
                || (x-455)**2+(y-56)**2+(z+500)**2<(380*margin)**2
                || (x+440)**2+(y+35)**2+(z-900)**2<(380*margin)**2
                || (x+850)**2+(y-105)**2+(z+1140)**2<(380*margin)**2;
            distant.visible=!detailed.visible;
        };
        group.add(lod);return true;
    }).catch(()=>false);
    return Promise.all([sky,wreck]).then(results=>results.every(Boolean));
}
