// Frozen material-only flight views. Serve the same probe against both builds.
import * as THREE from 'three';
import {SpaceRenderer, isAppleTouchDevice} from '../../../src/game/render.js';
import {FrameTextureUploads} from '../../../src/game/renderWork.js';
import {LOCATIONS} from '../../../src/game/data.js';
import {generateRegionalAsteroidField} from '../../../src/game/worldData.js';
import {SPACE_EXPOSURE} from '../../../src/game/spaceLighting.js';

export async function capture(name) {
    const width=667, height=375;
    const r=new SpaceRenderer(null,41,[],[],[],'high','helios-verge',new Map(),[],true);
    r.renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
    const renderer=r.renderer;
    renderer.setSize(width,height);
    renderer.setClearColor(0x101621);
    renderer.toneMapping=THREE.NeutralToneMapping;
    renderer.toneMappingExposure=SPACE_EXPOSURE;
    document.body.replaceChildren(renderer.domElement);
    r.isIOS=isAppleTouchDevice();
    if(r.isIOS) r.textureUploads=new FrameTextureUploads();
    const camera=r.camera;
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    const focal=height*camera.projectionMatrix.elements[5];
    r.createEnvironmentMap();
    // Resolve the shared flight environment before counting surface images.
    const warm=new THREE.Mesh(new THREE.SphereGeometry(1),new THREE.MeshStandardMaterial());
    r.scene.add(warm);
    renderer.render(r.scene,camera);
    warm.removeFromParent();
    warm.geometry.dispose();warm.material.dispose();
    const gl=renderer.getContext();
    // Count actual level-zero pixel submissions and storage. All material
    // images in these scenes upload as RGBA8 or SRGB8_ALPHA8.
    const live=new Map(),storage=new Map(),uploads=[];
    let peak=0;
    const sum=()=>Array.from(live.values()).reduce((a,b)=>a+b,0);
    for(const method of ['texStorage2D','texSubImage2D','deleteTexture']){
        const original=gl[method].bind(gl);
        gl[method]=(...args)=>{
            const [target,level]=args;
            if(method==='deleteTexture'){live.delete(target);storage.delete(target);}
            else if(target===gl.TEXTURE_2D){
                const texture=gl.getParameter(gl.TEXTURE_BINDING_2D);
                if(method==='texStorage2D'){
                    let [,levels,format,w,h]=args;
                    levels=Math.floor(levels); // WebGL converts the supplied level count to GLsizei.
                    const entry={w,h,levels,format,bytes:0};
                    while(levels--){entry.bytes+=w*h*4;w=Math.max(1,w>>1);h=Math.max(1,h>>1);}
                    storage.set(texture,entry);
                } else if(!level && storage.has(texture)){
                    const entry=storage.get(texture);
                    live.set(texture,entry.bytes);
                    peak=Math.max(peak,sum());
                    uploads.push({w:entry.w,h:entry.h,bytes:entry.w*entry.h*4});
                }
            }
            return original(...args);
        };
    }
    const group=new THREE.Group();
    r.scene.add(group);
    r.scene.add(new THREE.HemisphereLight(0xffe6c6,0x444769,1.3));
    const key=new THREE.DirectionalLight(0xffddbe,4);
    key.position.set(-1,.37,.31);
    r.scene.add(key,new THREE.AmbientLight(0x819dca,.6));
    let detail, surface, subject = group;
    if(name.startsWith('azure') || name.startsWith('blackglass')) {
        const [id,view]=name.split('-'), radius=LOCATIONS[id].radius*(id==='blackglass'?.82:1);
        r.systemId=LOCATIONS[id].systemId;
        const material=new THREE.MeshStandardMaterial();
        await r.applyWorldSurface(material,id);
        const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,id==='azure'?192:64,id==='azure'?128:40), material);
        group.add(mesh);
        camera.position.set(0,.09,1).normalize().multiplyScalar(radius*(view==='orbit'?5.4:1.28));
        if(view==='orbit')camera.lookAt(0,0,0);
        else camera.lookAt(-radius*.30,radius*.18,radius*.92);
        surface=r.authoredSurfaces?.get(id);
        surface?.approach(radius*focal/Math.max(1,camera.position.length()-radius));
        await surface?.closeLoad;
    } else if(name==='foundry') {
        const id='foundry-lanes', location=LOCATIONS[id];
        const nodes=generateRegionalAsteroidField(41,id);
        r.regionalFields.set(id,nodes);
        r.createRegionalAsteroidField(group,id,location,new THREE.Color(location.accent),new THREE.Color(location.secondary));
        const node=nodes[0], target=new THREE.Vector3(...node.position).sub(new THREE.Vector3(...location.position));
        camera.position.copy(target).addScaledVector(new THREE.Vector3(-.65,.24,.8),node.radius*1.55);
        camera.lookAt(target);
    } else if(name==='salvage'){
        r.wreckNodes=['electronics','scrap'].map((salvage,i)=>({
            salvage, id:String(i),shape:i+1,radius:2,remaining:1,position:[i?2:-2,0,0],rotation:[.3,.6,.25],
        }));
        r.instanceRoots.set('mourning-line',group);
        camera.position.set(.4,1.7,7.3);
        camera.lookAt(0,0,0);
        r.createWreckNodes();
    } else {
        const id=name==='carrier'?'unmoored-assembly':'rook';
        r.systemId=LOCATIONS[id].systemId;
        r.scene.add(r.locationRoot);
        r.createGenericLocation(id);
        const root=r.locationMeshes.get(id);
        await r.ensureStationModels(r.systemId,id);
        const lod=root.stationLod, model=lod.full;
        if(!model)throw Error('Carrier failed to stream');
        lod.coverage.value=1;lod.far.visible=false;model.visible=true;
        model.updateWorldMatrix(true,true);
        const target=name==='carrier'?model:model.getObjectByName('berthed-lancer');
        const box=new THREE.Box3();
        if(name==='carrier'){
            target.traverse(node=>{
                if(node.material?.name!=='Unmoored smoke gray armor')return;
                node.geometry.computeBoundingBox();
                box.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
            });
        } else box.setFromObject(target);
        if(box.isEmpty())throw Error('Missing close-up subject: '+name);
        const center=box.getCenter(new THREE.Vector3()), size=box.getSize(new THREE.Vector3()).length();
        camera.position.copy(center).addScaledVector(new THREE.Vector3(.48,.33,.32),size*.86);
        camera.lookAt(center);
        detail=lod.surfaceDetail;
        detail?.update(camera.position,focal,r);
        if(detail)await Promise.all([...detail.entries.values()].map(e=>e.pending));
        if(detail && ![...detail.entries.values()].some(e=>e.texture)) throw Error('Camera did not activate detail on '+id);
        subject=target;
    }
    renderer.render(r.scene,camera);
    gl.finish();
    const times=[];
    let previous;
    for(let i=0;i<32;i++){
        const stamp=await new Promise(resolve=>requestAnimationFrame(resolve));
        renderer.render(r.scene,camera);
        if(i>1) times.push(stamp-previous);
        previous=stamp;
    }
    times.sort((a,b)=>a-b);
    const snapshot={resident:sum(),peak,uploads,medianFrameMs:times[15],p95FrameMs:times[28],ios:r.isIOS,
        detail:detail?[...detail.entries.values()].map(e=>({file:e.spec.file,loaded:!!e.texture})):undefined,
        materials:[]};
    const textures=new Set();
    subject.traverse(mesh=>{
        for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
            if(!m || textures.has(m))continue;
            textures.add(m);
            if(!m.isMeshStandardMaterial)continue;
            snapshot.materials.push({name:m.name,normal:m.normalMap?.image?.width,bump:m.bumpMap?.image?.width,
                rough:m.roughnessMap?.image?.width,roughness:m.roughness,metalness:m.metalness});
        }
    });
    if(detail){
        detail.retire();
        snapshot.afterRetirement=sum();
    }
    if(surface){surface.release();snapshot.afterRetirement=sum();}
    return snapshot;
}
