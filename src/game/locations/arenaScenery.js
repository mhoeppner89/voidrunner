import * as T from '../../../vendor/three.module.min.js';
import { seededRandom } from '../random.js';
import { basinHeight } from './ternBasin.js';
import { rockSurfaceMaps } from '../asteroidSurface.js';
import { createShatteredArray } from './arrayScenery.js';

// Static steelwork shares two batches: sunlit metal and powered strips.
// Prepare the instance colours and matrices once, while the ready room is up.
function fittings(group) {
    const steel=[],lights=[];
    const position=new T.Vector3(),size=new T.Vector3(),rotation=new T.Quaternion(),offset=new T.Quaternion();
    const matrix=new T.Matrix4(),local=new T.Vector3();
    function part(box) {
        rotation.setFromEuler(new T.Euler(...box.rotation));
        position.fromArray(box.position);
        return (xyz,dims,color,lit=false,tilt=0)=>{
            local.fromArray(xyz).applyQuaternion(rotation).add(position);
            offset.setFromAxisAngle(axis,tilt).premultiply(rotation);
            matrix.compose(local,offset,size.fromArray(dims));
            (lit?lights:steel).push([matrix.clone(),color]);
        };
    }
    const axis=new T.Vector3(0,0,1);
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

function addDish(group,box) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(box.vertices,3));
    geometry.setIndex(new T.BufferAttribute(box.indices,1));
    geometry.computeVertexNormals();
    const panel=new T.Color(),colors=[];
    for(let i=0;i<box.segments;i++)for(let j=0;j<=box.rings;j++){
        panel.setHex(j===box.rings ? 0x533926 : j===0 ? 0x273b4d : (i%4===0 ? 0xc98d5d : 0xe9d9bc));
        colors.push(panel.r,panel.g,panel.b);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const dish=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.48,
        side:T.DoubleSide,flatShading:true,fog:false}));
    dish.name='tern-radio-reflector';
    dish.position.fromArray(box.position);
    dish.rotation.set(...box.rotation);
    group.add(dish);
}

function lunarStation(group,layout) {
    group.add(lunarSurface(layout));
    const batch=fittings(group);
    for(const [index,box] of layout.boxes.entries()) {
        if(box.kind==='dish'){addDish(group,box);continue;}
        if(box.kind==='fitting'){batch.part(box)([0,0,0],box.size,box.color,box.lit);continue;}
        const piece=batch.part(box), [w,h]=box.size;
        piece([0,-h*.23,0],[w,h*.54,w],0x526071);
        piece([0,h*.22,0],[w*.67,h*.48,w*.67],0x8e8782);
        for(let k=0;k<6;k++){
            const s=k>2?.76:1.04;
            piece([0,h*(k*.146-.32),0],[w*s,3,w*s],k%2?0xa64a24:0xb6b9b9);
        }
        piece([0,h*.453,0],[w*.87,5,w*.87],index?0xff8024:0x5bdaff,true);
        if (!index)piece([0,h*.5+2,0],[w*.42,9,w*.42],0x304051);
        piece([0,h*.485,0],[w*.56,h*.03,w*.56],0x1e2b3c);
        for (const side of [-1,1]) {
            piece([side*w*.32,-h*.16,w*.505],[w*.11,h*.52,1],0x283544);
            piece([side*w*.32,h*.27,w*.34],[w*.07,h*.11,1],0xffc15a,true);
        }
    }
    batch.finish();
}

// Exposed hull ribs keep their rolled steel flanges and the remains of
// the cutting crews' markings. Repeated armour seams live in a single map.
function hullPlateMap() {
    const n=128, data=new Uint8Array(n*n*4), rng=seededRandom('keel-plate');
    for(let i=0;i<16;i++){
        const ox=32*(i%4),oy=32*Math.floor(i/4),paint=183+64*rng();
        const vent=rng()<.24, repair=rng()>.62;
        for(let y=0;y<32;y++)for(let x=0;x<32;x++){
            const k=((oy+y)*n+ox+x)*4;
            let v=paint-28*rng();
            if(x===0||y===0)v=86;
            else if(x===1||y===1)v=242;
            else if(x===30||y===30)v*=.74;
            else if(vent&&x>6&&x<26&&y>9&&y<20)v=y%3?77:141;
            else if(repair&&x>8&&x<24&&y>11&&y<23)v*=.81;
            if((x===3||x===28)&&(y===3||y===28))v=75;
            data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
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

function prisonWheel(group,layout) {
    const batch=fittings(group);
    for(const [index,box] of layout.boxes.entries()) {
        const part=batch.part(box),[w,h,d]=box.size;
        if(box.kind==='cell'){
            part([0,0,0],[w,h,d*.84],0x38435b);
            for(const sign of [-1,1]){
                const z=sign*d*.46;
                part([0,0,z],[w*.93,h*.93,14],index%4?0x97a4ad:0xbf501d);
                part([0,0,z+sign*7],[82,103,3],0x242439);
                for(let j=0;j<6;j++){
                    const y=-40+16*j;
                    part([0,y,z+sign*9],[64,5,2],(index+j)%5?0xff932d:0x9fe0fa,true);
                }
                part([sign*60,0,0],[4,133,18],0xe05a2a);
                part([sign*62,0,0],[3,86,5],0xff200b,true);
            }
        } else {
            part([0,0,0],box.size,0x4b5565);
            for(const sign of [-1,1]){
                part([0,sign*h*.44,0],[w,6,d],0xd79857);
                part([sign*w*.5,0,0],[3,8,d*.87],0xff5020,true);
                part([0,0,sign*d*.46],[w*.97,h*.97,d*.08],0xad3f17);
            }
        }
    }
    batch.finish(hullPlateMap());
}

// The transfer wheel and the two strings of approach lights are outside the
// duel. Their spacing narrows towards the freight pier beyond the pilot's right.
function vergeTraffic(group) {
    const batch=fittings(group);
    const wheel=batch.part({position:[3210,491,-6670],rotation:[.1,-1.23,.32]});
    for(let i=0;i<24;i++) {
        const a=i*Math.PI/12, x=Math.cos(a), y=Math.sin(a);
        wheel([x*745,y*745,0],[96,202,165],i%3?0x889da7:0xcc712c,false,a);
        wheel([x*755,y*755,88],[24,155,8],i%3?0x71d2ed:0xff9a3c,true,a);
        if(i%4===0) {
            wheel([x*395,y*395,0],[685,38,53],0x75889b,false,a);
            wheel([x*815,y*815,-48],[133,116,290],0x48576c,false,a);
        }
    }
    wheel([0,0,180],[240,232,1400],0x65768b);
    for(let i=0;i<5;i++) {
        wheel([0,0,i*240-420],[325,320,93],0xb0aaa2);
        wheel([0,0,i*240-366],[298,298,23],0xffb054,true);
    }
    wheel([0,0,894],[177,167,34],0x253847);
    for(const side of [-1,1]) {
        wheel([side*515,0,-445],[850,45,63],0xe9a456);
        for(let i=0;i<4;i++)wheel([side*(388+i*149),0,-445],[134,411,20],0x34537a);
        for(let i=0;i<8;i++) {
            const t=i/8, x=side*1520*(1-t)+t*3020;
            const light=batch.part({position:[x,-335+680*t,-2320-4320*t],rotation:[0,0,.24]});
            light([0,0,0],[25,84,29],0x718496);
            light([0,38,0],[34,20,37],side<0?0xffad43:0x42cdda,true);
            light([0,-31,0],[16,12,34],0xff7329,true);
        }
    }
    batch.finish();
}

// Keep the navigation towers and abandoned lifting gear inside the same
// oriented boxes used for steering, sight and hull impacts.
function freightWorks(group,layout) {
    const batch=fittings(group);
    for(const box of layout.boxes) {
        const part=batch.part(box), [w,h,d]=box.size;
        if(layout.stage==='lane'){
            const side=box.side;
            part([0,0,0],[17,h-2,23],0x1b2537);
            for(const sign of [-1,1]){
                part([sign*10,0,0],[4,172,26],0x52667c);
                part([0,sign*76,0],[w,32,d-.6],0x794019);
                part([0,sign*94,0],[23,7,30],0x273446);
                part([0,sign*88,0],[w,3,d],0xff8421,true);
                part([0,sign*50,0],[26,13,31],0x374766);
                part([-side*13,sign*25,0],[2.5,26,8],0x2fbacc,true);
                for(const y of [65,70,75])part([0,sign*y,0],[w,y===65?4:2,d],0x252a32);
                part([-side*12,sign*25,0],[4,41,20],0x183243);
            }
            for(let j=-1;j<=1;j++){
                part([0,j*26,13],[13,3,3],0xda8429,true,side*.54);
                part([0,j*26-7,13],[13,3,3],0xda8429,true,-side*.54);
            }
        } else {
            for(const sign of [-1,1]) {
                part([0,0,sign*d*.32],[w*.54,h*.84,d*.12],0x925332);
                part([sign*w*.21,0,0],[w*.09,h*.79,d*.62],0x4a3941);
            }
            for(let i=-3;i<=3;i++){
                part([0,i*h*.112,0],[w*.62,h*.029,d*.8],0xd09b64);
                part([w*.32,i*h*.112,0],[2,h*.009,d*.4],0xe57529,true);
            }
            part([0,h*.27,0],[w-.4,h*.18,d-.4],0xab6137);
            part([0,h*.3,0],[w,h*.046,d],0x2d2330);
            for(let i=-2;i<=2;i++)part([w*.5-.4,h*.3,i*d*.175],[1.5,4,5],0xffae38,true);
            part([0,-h*.35,0],[w*.92,h*.17,d*.95],0x554650);
            part([0,0,0],[5,h,5],0xc48e70);
            for(const sign of [-1,1])part([0,sign*(h*.5-4),0],[10,8,10],0xff6713,true);
        }
    }
    batch.finish(hullPlateMap());
}

export function createArenaScenery(layout) {
    if (layout.stage==='array') return createShatteredArray(layout);
    const group=new T.Group();
    group.name=(layout.id ?? layout.anchorId)+'-arena';
    if (layout.stage==='open') vergeTraffic(group);
    else if (layout.stage==='lane'||layout.stage==='shell') freightWorks(group,layout);
    else if (layout.stage==='basin') lunarStation(group,layout);
    else if (layout.stage==='comet'||layout.stage==='strait') iceField(group,layout);
    else if (layout.stage==='wheel') prisonWheel(group,layout);
    else if (layout.stage==='yard') breakerScenery(group,layout);
    else return;
    return group;
}
