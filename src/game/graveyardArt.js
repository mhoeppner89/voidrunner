import {stabilizeMaterialNormals} from './materialNormals.js';
import * as THREE from 'three';
import {seededRandom} from './random.js';
import {wreckSectionDelta} from './missionWorldData.js';
import {WRECK_LAMPS,WRECK_LAMP_GLSL,wreckLampPhase,wreckLampUniform,wreckTime} from './wreckDressing.js';

// One repeating 512² plating sheet for the entire field. No per-wreck texture
// uploads, lights or animated shaders; the old atlas supplies only fine wear.
export function createGraveyardPlating() {
    const size=512, pixels=new Uint8Array(size*size*4), random=seededRandom('mourning-plating');
    // Store broad, smoothly varying damage in the unused alpha channel.
    // One shared upload supplies both plating and soot, without a noise shader.
    const noise=Array.from({length:256},()=>random()),smooth=v=>v*v*(3-2*v);
    const field=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy),at=(a,b)=>noise[((b+16)%16)*16+(a+16)%16];return (at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;};
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
        const col=Math.floor(x/128), row=Math.floor(y/128), xx=x%128, yy=y%128;
        let value=184+((col*7+row*13)%23)+(random()-.5)*11;
        if(xx<2||yy<2)value=48;
        else if(xx===3||yy===3)value=225;
        const panel=(col+row*3)%5;
        if(panel===1&&xx>29&&xx<101&&yy>38&&yy<89) value=yy%8<3?42:87;
        if(panel===2&&xx>24&&xx<104&&yy>27&&yy<99) {
            if(xx<27||xx>100||yy<30||yy>95)value=65;
            else value-=13;
        }
        if((xx-9)**2+(yy-9)**2<5||(xx-118)**2+(yy-118)**2<5)value=56;
        // Tiny serial plates, shallow scratches and flaked paint, at a scale
        // below the readable panel boundaries rather than a noisy full atlas.
        if(xx>13&&xx<35&&yy>107&&yy<112)value=72;
        if(yy>18&&yy<21&&xx>72&&xx<111)value=yy===19?98:210;
        if(random()<.008)value*=.63;
        const i=(y*size+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=value;pixels[i+3]=Math.round(field(x/32,y/32)*255);
    }
    const texture=new THREE.DataTexture(pixels,size,size);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;
    return texture;
}

// Loose machinery and frames carry the same plating at a fixed size in metres,
// however far an instance is stretched. The sheet arrives with the first wreck.
export function finishGraveyardMachinery(material,plating,box) {
    const boxed={value:box?1:0};
    material.onBeforeCompile=shader=>{
        shader.uniforms.gyPlating=plating;shader.uniforms.gmBox=boxed;
        shader.vertexShader='varying vec3 gmMetres;varying vec3 gmNormal;varying vec3 gmHalf;varying float gmSeed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            gmHalf=vec3(1.);gmSeed=0.;
            #ifdef USE_INSTANCING
                gmHalf=.5*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
                gmSeed=fract(dot(instanceMatrix[3].xyz,vec3(.0137,.0219,.0173)));
            #endif
            gmMetres=position*2.*gmHalf;gmNormal=normal;`);
        shader.fragmentShader='uniform sampler2D gyPlating;uniform float gmBox;varying vec3 gmMetres;varying vec3 gmNormal;varying vec3 gmHalf;varying float gmSeed;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            vec3 gn=abs(gmNormal);
            bool top=gn.y>gn.x&&gn.y>gn.z,end=!top&&gn.x>gn.z;
            vec2 guv=top?gmMetres.xz:(end?gmMetres.zy:gmMetres.xy),span=top?gmHalf.xz:(end?gmHalf.zy:gmHalf.xy);
            float sheet=texture2D(gyPlating,guv/58.+gmSeed).r;
            float fine=texture2D(gyPlating,guv/31.+gmSeed*3.).r;
            // Broad stains. The sheet's own soot channel would read as gravel.
            float stain=texture2D(gyPlating,guv/310.+gmSeed*5.).a;
            // Pressed ribs between a heavier frame, filtered before they alias.
            vec2 inset=span-abs(guv);
            float edge=min(inset.x,inset.y),width=min(span.x,span.y),frame=gmBox*(1.-smoothstep(.10,.13,edge/width));
            float wave=abs(fract(guv.x/9.)-.5)*2.,blur=clamp(fwidth(guv.x)/4.5,0.,1.);
            float rib=mix(mix(.62,1.12,smoothstep(.28,.42,wave)),.95,max(blur,1.-gmBox));
            vec3 steel=mix(vec3(.052,.078,.105),vec3(.095,.095,.088),step(.62,gmSeed));
            vec3 paint=mix(steel*rib,vec3(.115,.15,.18),frame);
            float band=gmBox*step(abs(guv.y/span.y-.56),.035)*(1.-frame);
            paint=mix(paint,vec3(.31,.20,.055),band*.7*step(.3,stain));
            float worn=gmBox*(1.-smoothstep(.0,.035,edge/width))*smoothstep(.3,.6,stain);
            paint=mix(paint,vec3(.34,.37,.38),worn*.6);
            paint=mix(paint,vec3(.05,.045,.04),smoothstep(.5,.85,stain)*.75);
            diffuseColor.rgb=diffuse*paint*(.4+sheet*.95)*mix(1.,clamp(fine/.47,.3,1.35),.45);
        `);
    };
    material.customProgramCacheKey=()=>'graveyard-machinery-1';
    return material;
}

// Prepare the six shared source scenes, then clone their geometry/materials
// for the fourteen casualties. Each shader frame stays in authored model space
// so plate scale and paint continue across the disconnected hull sections.
export function prepareGraveyardModel(root,plating,file) {
    root.updateMatrixWorld(true);
    const inverse=root.matrixWorld.clone().invert(), bounds=new THREE.Box3().setFromObject(root);
    const size=bounds.getSize(new THREE.Vector3()), centre=bounds.getCenter(new THREE.Vector3());
    const normalization=new THREE.Matrix4().makeTranslation(-centre.x,-centre.y,-centre.z);
    const length=Math.max(size.x,size.y,size.z);
    const cuts=root.children.some(m=>/Frigate/.test(m.name))?[-.06,-.06]:[-.44,.56];
    const fractureX=new THREE.Vector2(...cuts.map(x=>(x-centre.x)/length));
    normalization.premultiply(new THREE.Matrix4().makeScale(1/length,1/length,1/length));
    const lamps={value:wreckLampUniform(file,centre,length)};
    root.traverse(mesh=>{
        if(!mesh.isMesh)return;
        if(/hot conduit/i.test(mesh.name)||/^COLLISION /i.test(mesh.name)){mesh.visible=false;return;}
        const frame=normalization.clone().multiply(inverse).multiply(mesh.matrixWorld);
        const sectionBounds=new THREE.Box3().setFromObject(mesh);
        const cutX=new THREE.Vector2((sectionBounds.min.x-centre.x)/length,(sectionBounds.max.x-centre.x)/length);
        const prepare=original=>{
            if(!original?.isMeshStandardMaterial)return original;
            const material=original.clone();
            material.userData.graveyardSource=original.uuid;
            material.emissive.set(0);material.emissiveMap=null;material.emissiveIntensity=0;
            material.transparent=false;material.opacity=1;material.alphaTest=0;material.depthWrite=true;
            material.side=THREE.DoubleSide;material.roughness=.88;material.metalness=.25;
            if(/canopy|glaz|engine cores|navigation|recessed graphite/i.test(material.name)){material.color.set(0x15232d);material.map=null;material.roughness=.65;return material;}
            if(/torn structural alloy/i.test(material.name)){material.map=null;material.color.set(0x62717b);material.roughness=.72;material.metalness=.62;return material;}
            const interior=/charred|torn hull/i.test(material.name);
            if(interior)material.map=null;
            material.color.set(0xffffff);
            material.userData.graveyardBatch={source:original.uuid,frame,cutX};
            material.onBeforeCompile=shader=>{
                shader.uniforms.gyFractureX={value:fractureX};shader.uniforms.gyInterior={value:interior?1:0};shader.uniforms.gyPlating={value:plating};shader.uniforms.gyFrame={value:frame};shader.uniforms.gyCutX={value:cutX};
                shader.uniforms.gyLamps=lamps;shader.uniforms.wreckTime=wreckTime;
                shader.vertexShader='uniform mat4 gyFrame; varying vec3 gyPosition; varying vec3 gyNormal;\n'+shader.vertexShader;
                shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
                    gyPosition=(gyFrame*vec4(position,1.)).xyz;
                    gyNormal=normalize(mat3(gyFrame)*normal);`);
                shader.fragmentShader=`uniform vec4 gyLamps[${WRECK_LAMPS}];uniform float wreckTime;${WRECK_LAMP_GLSL}\n`+'uniform float gyInterior; uniform sampler2D gyPlating; uniform vec2 gyCutX; uniform vec2 gyFractureX; varying vec3 gyPosition; varying vec3 gyNormal;\n'+shader.fragmentShader;
                shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
                    vec3 gn=abs(normalize(gyNormal));
                    vec2 guv=gn.y>gn.x&&gn.y>gn.z?gyPosition.xz:(gn.z>gn.x?gyPosition.xy:gyPosition.zy);
                    float plating=texture2D(gyPlating,guv*8.).r;
                    // Service hatches and seams a few metres wide, inside the main panels.
                    float fine=texture2D(gyPlating,guv*31.+vec2(.37,.11)).r;
                    plating*=mix(1.,clamp(fine/.47,.3,1.3),.5);
                    vec3 pale=vec3(.57,.64,.68), navy=vec3(.055,.105,.15), brass=vec3(.42,.31,.135);
                    float shoulder=smoothstep(.10,.12,abs(gyPosition.z))*(1.-smoothstep(.20,.22,abs(gyPosition.z)));
                    float belly=1.-smoothstep(-.08,-.04,gyPosition.y);
                    float deck=1.-smoothstep(.035,.055,abs(gyPosition.z));
                    shoulder=max(shoulder,deck*.8);
                    vec3 paint=mix(pale,navy,max(shoulder,belly));
                    float stripe=1.-smoothstep(.009,.014,abs(gyPosition.x+.23));
                    paint=mix(paint,brass,stripe*.8);
                    float fineWear=1.;
                    #ifdef USE_MAP
                        fineWear=.84+.25*dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
                    #endif
                    float cutEdge=1.-smoothstep(.003,.025,min(abs(gyPosition.x-gyCutX.x),abs(gyPosition.x-gyCutX.y)));
                    float impact=1.-smoothstep(.025,.105,length((gyPosition-vec3(.13,.015,-.105))*vec3(1.,1.6,1.)));
                    float noise=texture2D(gyPlating,guv*1.7+vec2(.13,.41)).a;
                    float breakDistance=min(abs(gyPosition.x-gyFractureX.x),abs(gyPosition.x-gyFractureX.y));
                    float breakBand=1.-smoothstep(.008,.064,breakDistance+.032*(noise-.5));
                    float blast=1.-smoothstep(.035,.15,length((gyPosition-vec3(-.08,.015,.11))*vec3(1.,1.3,1.)));
                    float soot=max(max(cutEdge*smoothstep(.30,.7,gn.x),impact*.76),max(breakBand*(.45+.55*noise),blast*noise*.85));
                    vec3 heatStain=mix(vec3(.095,.075,.055),vec3(.025,.033,.038),smoothstep(.25,.7,soot));
                    paint=mix(paint,heatStain,soot*.96);
                    paint=mix(paint,vec3(.105,.14,.16),gyInterior);
                    // Burnt-through bulkheads at the breaks, with the frames still
                    // standing across them and a bare metal lip.
                    float burn=noise*breakBand,hole=smoothstep(.50,.53,burn)*(1.-gyInterior),lip=smoothstep(.45,.49,burn)*(1.-hole)*(1.-gyInterior);
                    float rib=step(.80,fract(gyPosition.x*95.))+step(.86,fract((guv.y+guv.x*.02)*60.));
                    paint=mix(paint,vec3(.33,.31,.28),lip*.7);
                    paint=mix(paint,mix(vec3(.012,.015,.018),vec3(.15,.155,.155),min(rib,1.)),hole);
                    float backFace=gl_FrontFacing?1.:mix(.42,.8,gyInterior);
                    diffuseColor.rgb=diffuse*paint*(.35+plating*.90)*fineWear*backFace;
                `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
                    // The last emergency lamps wash the plating around them.
                    vec3 lampNormal=normalize(gyNormal)*(gl_FrontFacing?1.:-1.);
                    float wash=0.;
                    ${Array.from({length:WRECK_LAMPS},(_,i)=>`{
                        vec3 ray=gyLamps[${i}].xyz-gyPosition;float d2=dot(ray,ray)/max(gyLamps[${i}].w*gyLamps[${i}].w,1e-9);
                        if(d2<9.)wash+=wreckLamp(wreckTime,${wreckLampPhase(i).toFixed(3)})*(1.-d2/9.)/(1.+d2*2.4)*(.3+.7*max(dot(lampNormal,normalize(ray)),0.));
                    }`).join('')}
                    totalEmissiveRadiance+=WRECK_AMBER*wash*(.07+diffuseColor.rgb*2.6);
                `);
            };
            material.customProgramCacheKey=()=> 'graveyard-plating-4';
            return material;
        };
        mesh.material=Array.isArray(mesh.material)?mesh.material.map(prepare):prepare(mesh.material);
        for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])stabilizeMaterialNormals(material);
    });
    return root;
}

// Assemble the exact collision triangles in wreck-local space. This preserves the
// open flight deck, torn plates and gaps used by salvage and navigation queries.
export function createCollisionWreck(config, center, colliders, plating) {
    const root = new THREE.Group();
    const origin = new THREE.Vector3(...center).add(new THREE.Vector3(...config.local));
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...config.rotation));
    const inverse = rotation.clone().invert(), section = new THREE.Quaternion();
    const point = new THREE.Vector3(), offset = new THREE.Vector3();
    const positions = [], indices = [];
    for (const collider of colliders) {
        if (collider.modelWreckId !== config.id) continue;
        section.fromArray(collider.quaternion);
        offset.fromArray(collider.position).sub(origin);
        const start = positions.length / 3;
        for (let i = 0; i < collider.meshVerts.length; i += 3) {
            point.fromArray(collider.meshVerts, i).applyQuaternion(section).add(offset)
                .applyQuaternion(inverse).multiplyScalar(1 / config.scale);
            positions.push(point.x, point.y, point.z);
        }
        for (const index of collider.meshIndices) indices.push(start + index);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const blank = new THREE.MeshStandardMaterial({flatShading:true});
    root.add(new THREE.Mesh(geometry, blank));
    prepareGraveyardModel(root, plating);
    blank.dispose();
    root.children[0].material.color.setScalar(0.68);
    root.name = config.id;
    root.position.copy(origin);
    root.quaternion.copy(rotation);
    root.scale.setScalar(config.scale);
    root.userData.collisionWreck = true;
    return root;
}

export function arrangeGraveyardModel(source,config) {
    const wreck=source.clone(true);
    for(const section of [...wreck.children]) {
        const delta=wreckSectionDelta(config,section.name);
        if(!delta)continue;
        const group=new THREE.Group();group.name=`${section.name} arrangement`;
        group.position.set(...delta.position);group.rotation.set(...delta.rotation);
        wreck.add(group);group.add(section);
    }
    wreck.name=config.id;wreck.rotation.set(...config.rotation);wreck.scale.setScalar(config.scale);
    return wreck;
}

// Keep every triangle, UV and authored damage sample, but submit nearby static
// sections with the same finish together. Damage coordinates are baked before
// applying the broken section's transform, so paint and torn edges do not move.
// Merge each finish within a single hull. Culling still separates casualties.
function* graveyardBatchBuild(wreck) {
    if(wreck.userData.graveyardBatched)return wreck;
    wreck.updateMatrixWorld(true);
    const inverse=wreck.matrixWorld.clone().invert(),bounds=new THREE.Box3();
    const meshes=[],matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    wreck.traverse(mesh=>{
        if(!mesh.isMesh||!mesh.visible||Array.isArray(mesh.material)||mesh.geometry.morphAttributes.position)return;
        let visible=true;for(let p=mesh.parent;p&&p!==wreck;p=p.parent)visible&&=p.visible;
        if(!visible)return;
        mesh.geometry.computeBoundingBox();
        matrix.multiplyMatrices(inverse,mesh.matrixWorld);
        const box=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
        bounds.union(box);
        meshes.push({mesh,center:box.getCenter(new THREE.Vector3())});
    });
    const size=bounds.getSize(point);
    const axis=size.x>=size.y&&size.x>=size.z?'x':size.y>=size.z?'y':'z';
    // Neighbouring sections occupy consecutive indices. Offscreen ends can
    // be dropped without splitting a material into several draw calls.
    meshes.sort((a,b)=>a.center[axis]-b.center[axis]);
    const groups=new Map();
    for(const {mesh} of meshes){
        const material=mesh.material,data=material.userData.graveyardBatch;
        matrix.multiplyMatrices(inverse,mesh.matrixWorld);
        // Unmodified dark glazing and structural alloy can share only their
        // original material object; the painted variants retain source IDs.
        const key=data?.source??material.userData.graveyardSource??material.uuid;
        const group=groups.get(key)??{material,parts:[],meshes:[]};groups.set(key,group);
        const geometry=mesh.geometry.clone();
        if(data){
            const positions=geometry.attributes.position,normals=geometry.attributes.normal;
            const local=new Float32Array(positions.count*3),normal=new Float32Array(positions.count*3),cuts=new Float32Array(positions.count*2);
            const direction=new THREE.Vector3(),linear=new THREE.Matrix3().setFromMatrix4(data.frame);
            for(let i=0;i<positions.count;i++){
                point.fromBufferAttribute(positions,i).applyMatrix4(data.frame).toArray(local,i*3);
                direction.fromBufferAttribute(normals,i).applyMatrix3(linear).normalize().toArray(normal,i*3);
                cuts[i*2]=data.cutX.x;cuts[i*2+1]=data.cutX.y;
                if(i%1024===1023)yield;
            }
            geometry.setAttribute('gyLocalPosition',new THREE.BufferAttribute(local,3));
            geometry.setAttribute('gyLocalNormal',new THREE.BufferAttribute(normal,3));
            geometry.setAttribute('gyCutBounds',new THREE.BufferAttribute(cuts,2));
        }
        geometry.applyMatrix4(matrix);group.parts.push(geometry);group.meshes.push(mesh);yield;
    }
    for(const {material,parts,meshes:originals}of groups.values()){
        if(parts.length<2){parts[0]?.dispose();continue;}
        // Loader attributes are packed arrays. Preserve index winding, normal
        // and tangent data rather than rebuilding or simplifying the surface.
        const names=Object.keys(parts[0].attributes);
        if(parts.some(p=>Object.keys(p.attributes).length!==names.length||names.some(n=>p.attributes[n]?.itemSize!==parts[0].attributes[n].itemSize))){for(const p of parts)p.dispose();continue;}
        const geometry=new THREE.BufferGeometry(),count=parts.reduce((n,p)=>n+p.attributes.position.count,0);
        for(const name of names){
            const first=parts[0].attributes[name],array=new first.array.constructor(count*first.itemSize);let offset=0;
            for(const part of parts){array.set(part.attributes[name].array,offset);offset+=part.attributes[name].array.length;}
            geometry.setAttribute(name,new THREE.BufferAttribute(array,first.itemSize,first.normalized));
        }
        const indices=[],sections=[];let offset=0;
        for(let n=0;n<parts.length;n++){
            const part=parts[n],startIndex=indices.length;
            if(part.index)for(const index of part.index.array)indices.push(index+offset);
            else for(let i=0;i<part.attributes.position.count;i++)indices.push(i+offset);
            // Keep the original box and transform: re-boxing after each
            // rotation inflates the bounds of long, oblique hull sections.
            const box=originals[n].geometry.boundingBox;
            matrix.multiplyMatrices(inverse,originals[n].matrixWorld);
            sections.push({name:originals[n].name,source:originals[n].uuid,start:offset,
                count:part.attributes.position.count,startIndex,endIndex:indices.length,
                min:box.min.toArray(),max:box.max.toArray(),matrix:matrix.toArray()});
            offset+=part.attributes.position.count;part.dispose();yield;
        }
        geometry.setIndex(indices);geometry.computeBoundingBox();geometry.computeBoundingSphere();
        let finish=material;
        if(material.userData.graveyardBatch){
            finish=material.clone();const compile=material.onBeforeCompile;
            finish.onBeforeCompile=(shader,renderer)=>{
                compile.call(material,shader,renderer);
                shader.vertexShader=shader.vertexShader.replace('uniform mat4 gyFrame;','attribute vec3 gyLocalPosition;attribute vec3 gyLocalNormal;attribute vec2 gyCutBounds;varying vec2 gyCutX;')
                    .replace('gyPosition=(gyFrame*vec4(position,1.)).xyz;','gyPosition=gyLocalPosition;')
                    .replace('gyNormal=normalize(mat3(gyFrame)*normal);','gyNormal=gyLocalNormal;gyCutX=gyCutBounds;');
                shader.fragmentShader=shader.fragmentShader.replace('uniform vec2 gyCutX;','varying vec2 gyCutX;');
            };
            finish.customProgramCacheKey=()=> 'graveyard-plating-batched-v2';
        }
        const mesh=new THREE.Mesh(geometry,finish);mesh.name='Batched wreck sections';mesh.userData.graveyardSections=sections;
        mesh.castShadow=originals[0].castShadow;mesh.receiveShadow=originals[0].receiveShadow;
        wreck.add(mesh);for(const original of originals)original.removeFromParent();
    }
    wreck.userData.graveyardBatched=true;return wreck;
}
export function batchGraveyardModel(wreck){const build=graveyardBatchBuild(wreck);let next;do{next=build.next();}while(!next.done);return next.value;}
export async function batchGraveyardModelAsync(wreck,{shouldCancel=()=>false,budgetMs=3}={}){
    const build=graveyardBatchBuild(wreck);let deadline=performance.now()+budgetMs;
    while(!shouldCancel()){
        const next=build.next();if(next.done)return next.value;
        if(performance.now()>=deadline){await(globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)));deadline=performance.now()+budgetMs;}
    }
    build.return();return null;
}

// Install after final world placement. Cloned casualties share index/vertex
// buffers, but each placement has its own immutable world-space bounds.
export function clipWreckSections(wreck, flightCamera) {
    const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
    let lastFrame=-1;
    wreck.updateWorldMatrix(true,true);
    wreck.traverse(mesh => {
        const sections=mesh.userData.graveyardSections;
        if(!sections)return;
        const transform=new THREE.Matrix4();
        const boxes=sections.map(({min,max,matrix})=>new THREE.Box3(
            new THREE.Vector3(...min),new THREE.Vector3(...max)).applyMatrix4(
                transform.fromArray(matrix).premultiply(mesh.matrixWorld)));
        mesh.userData.graveyardDrawRange=(renderer,camera,range)=>{
            if(camera!==flightCamera)return;
            // Direct scene renders (warmup and inspection) can change the
            // camera between game frames. Use the matrices of this draw.
            const frame=renderer.info.render.frame;
            if(frame!==lastFrame){
                projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
                frustum.setFromProjectionMatrix(projection,camera.coordinateSystem,camera.reversedDepth);
                lastFrame=frame;
            }
            let first=0,last=boxes.length-1;
            while(first<=last&&!frustum.intersectsBox(boxes[first]))first++;
            while(last>first&&!frustum.intersectsBox(boxes[last]))last--;
            const start=sections[first]?.startIndex??0;
            range.start=start;
            range.count=first<=last?sections[last].endIndex-start:0;
        };
    });
}

// Keep the canonical geometry available to every camera and every raycaster.
// Three intersects a draw group with geometry.drawRange in renderBufferDirect.
// Scope our private group to that draw, including throws and re-entrant draws.
export function installWreckDrawRanges(renderer, flightCamera) {
    const draw = renderer.renderBufferDirect;
    const range = {start:0, count:Infinity};
    renderer.renderBufferDirect = function(camera, scene, geometry, material, mesh, group) {
        const paint=mesh.wreckFinish;
        if(paint && material===paint.base && paint.upper.value!==paint.shared.value)material=paint.finish;
        const clip = mesh.userData.graveyardDrawRange;
        if (!clip || camera !== flightCamera || group)
            return draw.call(this, camera, scene, geometry, material, mesh, group);
        const {start, count} = range;
        try {
            clip(this, camera, range);
            return draw.call(this, camera, scene, geometry, material, mesh, range);
        } finally {
            range.start = start;
            range.count = count;
        }
    };
}
