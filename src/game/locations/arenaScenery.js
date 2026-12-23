import {metalwork} from './freightMetal.js';
import {vergeTraffic,freightWorks} from './freightScenery.js';
import * as T from '../../../vendor/three.module.min.js';
import { seededRandom } from '../random.js';
import { basinHeight } from './ternBasin.js';
import { rockSurfaceMaps } from '../asteroidSurface.js';
import { createShatteredArray } from './arrayScenery.js';

// Static steelwork shares two batches: sunlit metal and powered strips.
// Prepare the instance colours and matrices once, while the ready room is up.
function fittings(group) {
    const steel=[],lights=[];
    const position=new T.Vector3(),size=new T.Vector3(),rotation=new T.Quaternion();
    const matrix=new T.Matrix4(),local=new T.Vector3();
    function part(box) {
        rotation.setFromEuler(new T.Euler(...box.rotation));
        position.fromArray(box.position);
        return (xyz,dims,color,lit=false)=>{
            local.fromArray(xyz).applyQuaternion(rotation).add(position);
            matrix.compose(local,rotation,size.fromArray(dims));
            (lit?lights:steel).push([matrix.clone(),color]);
        };
    }
    function finish(map) {
        const cube=new T.BoxGeometry();
        for (const batch of [steel,lights]) {
            if (!batch.length) continue;
            const material=batch===steel
                ? new T.MeshStandardMaterial({roughness:.72,metalness:.27,fog:false,map:map??null})
                : new T.MeshBasicMaterial({fog:false});
            const mesh=new T.InstancedMesh(cube,material,batch.length);
            mesh.name=batch===steel?'plating':'beacons';
            const tint=new T.Color();
            batch.forEach(([pose,color],i)=>{
                mesh.setMatrixAt(i,pose);
                mesh.setColorAt(i,tint.setHex(color).multiplyScalar(batch===lights?3.7:1));
            });
            mesh.computeBoundingSphere();
            group.add(mesh);
        }
    }
    return {part,finish};
}

function repeatMap(name,data,n,format=T.RGBAFormat) {
    const map=new T.DataTexture(data,n,n,format);
    map.name=name;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=T.NearestFilter;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
    return map;
}

// Fine regolith, ejecta and impacts too small to change a flight path.
// Crater walls face the same sun as the peaks. No normal or shadow pass.
function lunarMap(sun) {
    const n=256, data=new Uint8Array(n*n), rng=seededRandom('tern-mare');
    for(let i=0;i<data.length;i++)data[i]=157+60*rng()+23*rng();
    for(let i=0;i<320;i++){
        const cx=Math.floor(n*rng()),cz=Math.floor(n*rng()),r=1+Math.pow(rng(),6)*15;
        const span=Math.ceil(1.94*r), width=.78+.44*rng(), age=.28+.64*rng();
        for(let j=-span;j<=span;j++)for(let k=-span;k<=span;k++){
            const u=k/r,v=j*width/r,d=Math.sqrt(u*u+v*v);
            if(d>1.75) continue;
            const slope=(sun.x*u+sun.z*v)/Math.max(d,.01);
            const rim=d<1 ? .72+Math.pow(d,3)*(.29+.78*slope)
                : 1+Math.max(0,1-(d-1)*3.1)*(.26-.65*slope);
            const at=((cz+j)&255)*n+((cx+k)&255);
            data[at]=Math.min(255,data[at]*(1+age*(rim-1)));
        }
    }
    return repeatMap('tern-impact-dust',data,n,T.RedFormat);
}

// Ground drawn from the actual vertex samples used by the collision tiles.
// The last six spans roll away into the existing moon, beyond the local relief.
function lunarSurface(layout) {
    const {cells,step,radius,sun,heights}=layout;
    const apron=7, count=cells+2*apron, stride=count+1, verts=stride*stride;
    const points=new Float32Array(3*verts),uv=new Float32Array(2*verts);
    const colors=new Float32Array(3*verts),faces=new Uint16Array(count*count*6);
    const axis=i=>step*(i-cells/2)+Math.sign(i-cells/2)*Math.max(0,-i,i-cells)**2*20;
    const normal=new T.Vector3(),light=new T.Color(),shadow=new T.Color(0x252e48);
    const rng=seededRandom('crater-strata');
    let index=0;
    for(let j=0;j<=count;j++)for(let i=0;i<=count;i++){
        const k=i+j*stride, ix=i-apron, iz=j-apron, x=axis(ix), z=axis(iz);
        const sphere=Math.sqrt(radius*radius-x*x-z*z)-radius;
        const edge=Math.max(-ix,-iz,ix-cells,iz-cells,0);
        const y=edge ? sphere+(edge===apron?-31:2) : heights[ix+iz*(cells+1)];
        points[3*k]=x;points[3*k+1]=y;points[3*k+2]=z;
        uv[2*k]=(x+.21*y)/837;uv[2*k+1]=(z+.13*y)/837;
        if(!edge && ix>0 && iz>0 && ix<cells && iz<cells) {
            const c=ix+iz*(cells+1);
            normal.set(heights[c-1]-heights[c+1],step*2,heights[c-cells-1]-heights[c+cells+1]).normalize();
        } else normal.set(x,y+radius,z).normalize();
        let shade=1;
        if(!edge)for(let t=step*.75;t<950;t+=step*.78) {
            const cover=basinHeight(layout,x+t*sun.x,z+t*sun.z)-y-t*sun.y;
            shade=Math.min(shade,Math.max(0,.82-cover/24));
            if(!shade)break;
        }
        const direct=Math.max(0,normal.dot(sun))*shade;
        const rock=Math.min(1,Math.max(0,(y-sphere-15)*.013));
        const layer=.87+.23*rng()+.115*Math.cos(.14*y-.012*z+.006*x);
        const dust=.86+.19*Math.cos(.012*x+.018*z)+.12*Math.sin(z*.038-x*.006);
        light.setRGB(.63+.04*rock,.63-.08*rock,.66-.20*rock)
            .multiplyScalar((.048+direct*.88)*layer*dust).add(shadow);
        light.toArray(colors,3*k);
        if(i===count||j===count)continue;
        faces[index++]=k;faces[index++]=k+stride;faces[index++]=k+1;
        faces[index++]=k+1;faces[index++]=k+stride;faces[index++]=k+stride+1;
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(points,3));
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    geometry.setIndex(new T.BufferAttribute(faces,1));
    const material=new T.MeshBasicMaterial({vertexColors:true,map:lunarMap(sun),fog:false});
    // Reuse Shardbelt's already resident fracture map. One extra read keeps
    // close walls crisp and breaks up the impact stamps across steep slopes.
    const detail=rockSurfaceMaps().detail;
    material.onBeforeCompile=shader=>{
        shader.uniforms.regolith={value:detail};
        shader.vertexShader=shader.vertexShader
            .replace('#include <common>','#include <common>\nvarying vec3 lunarPoint;')
            .replace('#include <begin_vertex>','#include <begin_vertex>\nlunarPoint=position;');
        shader.fragmentShader=shader.fragmentShader
            .replace('#include <common>','#include <common>\nvarying vec3 lunarPoint;uniform sampler2D regolith;')
            .replace('#include <map_fragment>',`
                vec2 ground=lunarPoint.xz;
                vec2 stoneUv=vec2(ground.x+.27*ground.y,ground.y-.22*ground.x+lunarPoint.y*.74);
                vec4 stone=texture2D(regolith,stoneUv/134.);
                float shelf=smoothstep(35.,160.,lunarPoint.y+dot(ground,ground)/10800.);
                float impact=texture2D(map,vMapUv+(stone.r-.5)*.011).r;
                float seam=1.-stone.a*(.22+.33*shelf);
                float chips=.86+stone.r*.29+(stone.g-stone.b)*.26;
                diffuseColor.rgb*=mix(impact,.82,shelf*.78)*seam*chips;`);
    };
    material.customProgramCacheKey=()=> 'tern-surface-1';
    const surface=new T.Mesh(geometry,material);
    surface.name='tern-regolith';
    return surface;
}

// Each radial rib sits on a seam of the physical reflector. Panel edges,
// fasteners and the outer retaining band cost one lookup, even on a low pass.
function reflectorPaint(segments,rings) {
    const n=256, data=new Uint8Array(n*n*4), rng=seededRandom('tern-reflector');
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const dx=x+.5-n/2,dy=y+.5-n/2,r=Math.hypot(dx,dy)/(n/2-1);
        const sector=(Math.atan2(dy,dx)/Math.PI+1)*segments/2;
        const u=(sector%1)-.5,v=r*rings%1-.5;
        const rib=(.5-Math.abs(u))*r,band=.5-Math.abs(v);
        let shade=172+40*Math.sin(13*Math.floor(sector)+Math.floor(r*rings))+29*rng();
        if(rib<.033||band<.036)shade=54;
        else if(rib<.06||band<.071)shade=237;
        if(Math.abs(Math.abs(u)-.32)<.038&&Math.abs(Math.abs(v)-.31)<.043)shade=32;
        if(r<.12||r>.94)shade=r>.96||r<.08?48:155;
        const k=(y*n+x)*4;
        data[k]=data[k+1]=data[k+2]=shade;
        data[k+3]=255;
    }
    return repeatMap('tern-receiver',data,n);
}

function addDish(group,box) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(box.vertices,3));
    geometry.setIndex(new T.BufferAttribute(box.indices,1));
    geometry.computeVertexNormals();
    const panel=new T.Color(),colors=[],uv=[];
    for(let i=0;i<box.segments;i++)for(let j=0;j<=box.rings;j++){
        const k=(i*(box.rings+1)+j)*3;
        uv.push(.5+box.vertices[k]/box.size[0],.5+box.vertices[k+2]/box.size[2]);
        panel.setHex(j===box.rings ? 0x7d6853 : j===0 ? 0x273b4d : (i%4===0 ? 0xc98d5d : 0xe9d9bc));
        colors.push(panel.r,panel.g,panel.b);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const dish=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.48,
        map:reflectorPaint(box.segments,box.rings),side:T.DoubleSide,flatShading:true,fog:false}));
    dish.name='tern-radio-reflector';
    dish.position.fromArray(box.position);
    dish.rotation.set(...box.rotation);
    group.add(dish);
}

function lunarStation(group,layout) {
    group.add(lunarSurface(layout));
    const kit=metalwork(group);
    for(const [index,box] of layout.boxes.entries()) {
        if(box.kind==='dish'){addDish(group,box);continue;}
        const rig=kit.child(...box.position,...box.rotation);
        if(box.kind==='fitting'){rig.box(0,0,0,...box.size,box.color,box.lit?-3:0);continue;}
        const [w,h]=box.size;
        const tower=rig.child(0,0,0,-Math.PI/2);
        tower.turn(8,[[-.5*h,.51*w,0x354153],[-.18*h,.51*w,0x677282,1],
            [-.14*h,.49*w,0xb95a22],[-.07*h,.49*w,0xc3b9a2],[-.03*h,.33*w,0x364355],
            [.29*h,.33*w,0x828995,1],[.35*h,.46*w,0xc46226],[.41*h,.46*w,0x232e3c],
            [.44*h,.46*w,index?0xff8024:0x5bdaff,-2.5],[.47*h,.38*w,0xdee2d4],[.5*h,.25*w,0x394857]]);
        for(let i=0;i<4;i++){
            const arm=tower.child(0,0,0,0,0,i*Math.PI/2);
            arm.box(.39*w,0,.105*h,.12*w,.14*w,.47*h,0x364253);
            const port=arm.child(.46*w,0,.25*h,0,Math.PI/2);
            port.panel(0,0,0,h*.064,w*.1,0xffac47,-2);
        }
    }
    kit.finish();
}

// Exposed hull ribs keep their rolled steel flanges and the remains of
// the cutting crews' markings. Repeated armour seams live in a single map.
function hullPlateMap() {
    const n=256, data=new Uint8Array(n*n*4), rng=seededRandom('keel-plate');
    for(let i=0;i<16;i++){
        const ox=64*(i%4),oy=64*Math.floor(i/4),paint=158+92*rng();
        const vent=i===5||i===11,patch=i===3||i===8;
        for(let y=0;y<64;y++)for(let x=0;x<64;x++){
            const k=((oy+y)*n+ox+x)*4;
            const edge=Math.min(x,y,63-x,63-y);
            let v=paint-35*rng();
            if(edge===0)v=31;
            else if(edge===1)v=x===1||y===1?238:67;
            else if(edge<5)v*=.8;
            else if(vent&&x>9&&x<54&&y>11&&y<53)v=y%5?37:161;
            else if(patch&&x>13&&x<52&&y>12&&y<46)v=(x===14||y===13)?255:v*.64;
            else if(i%3===0&&y>42&&y<49&&x>17&&x<47)v=x%8<3?187:62;
            if((x===5||x===58)&&y%16<3)v=32;
            const cut=(i===1||i===2||i===12)&&y>=10&&y<23&&x>4&&x<59;
            if(cut)v=(x+y)%18<8?29:240;
            data[k]=v;data[k+1]=cut?v*.62:v;data[k+2]=cut?v*.28:v;data[k+3]=255;
        }
    }
    return repeatMap('keel-plate',data,n);
}

function breakerScenery(group,layout) {
    const batch=fittings(group);
    const colors=[0x697f97,0xa7a297,0x995738];
    for(const [index,box] of layout.boxes.entries()) {
        const part=batch.part(box),[w,h,d]=box.size, paint=colors[box.paint];
        if(box.kind==='rib'){
            const tall=h>w;
            const beam=(x,y,z,a,b,c,color,lit=false)=>part(tall?[y,x,z]:[x,y,z],tall?[b,a,c]:[a,b,c],color,lit);
            const l=Math.max(w,h),t=Math.min(w,h);
            beam(0,0,0,l,t*.72,d*.8,0x2d3747);
            for(const sign of [-1,1]){
                beam(0,sign*t*.424,0,l,t*.15,d,paint);
                beam(0,0,sign*d*.395,l*.81,t*.24,3,paint);
                beam(l*.27,0,sign*d*.44,22,3,2,index%5?0xffab49:0x74f4ff,true);
            }
            for(const s of [-1,-.38,.47,1])beam((l*.5-5)*s,0,0,10,t*.99,d*.95,s===1?0xbe602c:paint);
        } else if (box.kind==='plate') {
            part([0,0,0],[w*.84,h,d],paint);
            // Cutting crew's stiffeners and the exposed amber service duct.
            if(h>w)for(const side of [-1,1]){
                part([0,0,side*d*.38],[w*.97,h*.97,7],0x384353);
                part([0,0,side*d*.34],[w*.94,h*.84,4],0xbe632b);
                part([0,side*h*.19,0],[w*.98,5,d*.73],0x394251);
            }
            for(const t of [-1,1]){
                part([0,t*(h*.5-9),0],[w,16,d],0x293449);
                part([0,t*h*.28,0],[w*.96,14,d],t===1?0xe1a059:0xad5025);
                part([0,0,t*(d*.5-9)],[w,Math.min(18,h*.21),12],0xf69b46,true);
            }
        } else if(box.kind==='scrap'){
            part([0,0,0],box.size,paint);
            part([0,h*.36,0],[w+1,5,d],0x384353);
        } else {
            part([0,0,0],[w*.97,h*.8,d],0x364459);
            for(const sign of [-1,1]){
                part([0,sign*h*.446,0],[w,h*.104,d],paint);
                part([sign*w*.47,0,0],[w*.064,h*.6,d*.96],paint);
            }
            if(d<145)continue;
            const n=Math.ceil(d/63);
            for(let i=0;i<n;i++) {
                const z=d*((i+.5)/n-.5);
                part([0,0,z],[w,h,9],i%3?paint:0xd47331);
                if(index%3)part([0,h*.5,z+14],[w*.42,1.5,9],i%3?0xffab4c:0x87edff,true);
                else for(const s of [-1,1])part([s*w*.49,0,z-13],[2,h*.33,12],0x84e8ff,true);
            }
        }
    }
    batch.finish(hullPlateMap());
}

// Merge the actual prism faces into a single draw. The pale seams follow the
// fracture planes, with different mineral colours in the two systems.
function iceField(group,layout) {
    const positions=[],colors=[],tint=new T.Color(),point=new T.Vector3(),q=new T.Quaternion();
    const rng=seededRandom(layout.id),dust=layout.stage==='strait';
    const palette=dust?[0x713731,0x563444,0xffaf66,0xbb6050]:[0x387187,0x538da3,0xe5fbff,0xb6ccd7];
    for(const box of layout.boxes) {
        q.setFromEuler(new T.Euler(...box.rotation));
        const base=rng()<.5?0:1, offset=new T.Vector3(...box.position);
        for(let i=0;i<box.indices.length;i+=3) {
            const face=Math.floor(i/6);
            const band=face>=14?3:face%7===2?2:face<7?base:1-base;
            tint.setHex(palette[band]).multiplyScalar(.7+rng()*.55);
            for(let k=0;k<3;k++) {
                point.fromArray(box.vertices,box.indices[i+k]*3).applyQuaternion(q).add(offset);
                positions.push(point.x,point.y,point.z);
                colors.push(tint.r,tint.g,tint.b);
            }
        }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.18,fog:false});
    material.onBeforeCompile=shader=>{
        shader.uniforms.fractures={value:rockSurfaceMaps().detail};
        shader.vertexShader='varying vec3 shardPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n shardPoint=position;');
        shader.fragmentShader='varying vec3 shardPoint; uniform sampler2D fractures;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            vec4 fleck=texture2D(fractures,(shardPoint.xy+shardPoint.z*vec2(.51,-.74))/156.);
            float crack=smoothstep(.35,.7,fleck.a);
            diffuseColor.rgb*=.55+.87*fleck.r+.58*(fleck.g-fleck.b);
            diffuseColor.rgb+=vec3(.26,.17,.12)*crack;`);
    };
    group.add(new T.Mesh(geometry,material));
}

export function createArenaScenery(layout) {
    if (layout.stage==='array') return createShatteredArray(layout);
    const group=new T.Group();
    group.name=(layout.id ?? layout.anchorId)+'-arena';
    if (layout.stage==='open') vergeTraffic(group);
    else if (layout.stage==='lane'||layout.stage==='shell'||layout.stage==='wheel') freightWorks(group,layout);
    else if (layout.stage==='basin') lunarStation(group,layout);
    else if (layout.stage==='comet'||layout.stage==='strait') iceField(group,layout);
    else if (layout.stage==='yard') breakerScenery(group,layout);
    else return;
    return group;
}
