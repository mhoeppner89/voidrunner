import {observeView, orientationNoticeVisible, releaseViewObserver} from './canvasSizeCache.js';
import {FLEET_EQUIPMENT,equipmentHullId,droneDock} from './fleetEquipmentData.js';
import {applyFleetPaint,paintFighterAtlas} from './fleetPaint.js';
import {FIGHTER_PAINTS,fleetPaintPath,resolveFleetPaint} from './fleetPaintCatalog.js';
import {warmCustomPaint} from './customShipPaint.js';
import {pilotPaintDesign} from './paintDesign.js';
import {SHIP_MOUNT_ANCHORS} from './shipMounts.js';
import * as THREE from 'three';
import {t} from './i18n.js';
import { loadGlb,loadModelAtlas } from './glbLoader.js';
import { GLB_SHIP_CONFIG } from './shipModels.js';
import { FrameBudget } from './frameBudget.js';
import { DockRendererSlot, dockPowerPreference, prepareRenderScene } from './renderWork.js';
import { TURRET_LAYOUTS } from './turretLayouts.js';
import { createTurretModel, paintFrigateTurret } from './turretModels.js';
import {pixelRenderSize} from './retroDisplay.js';
import {createPixelResolveMaterial,createPixelSceneTarget,pixelTargetSamples,bindPixelResolve} from './pixelResolve.js';
import {finishDisplayHull} from './battleScars.js';

// A bounding sphere fits every turntable angle, including wide hulls on a
// narrow card. Keep a little margin for turrets and the perspective near side.
export const previewCameraDistance = (radius, fov, aspect) => {
    const verticalHalf = THREE.MathUtils.degToRad(fov * .5);
    const horizontalHalf = Math.atan(Math.tan(verticalHalf) * Math.max(aspect, .0001));
    return Math.max(radius, .01) * 1.08 / Math.sin(Math.min(verticalHalf, horizontalHalf));
};

const previewRenderer = new DockRendererSlot();

// Concourse and counter are mutually exclusive. Moving the detached canvas
// avoids creating and destroying a WebGL context on every phone menu change.
// The dock's lights, geometry and render targets stay with the dock.
function borrowDockRenderer(dock) {
    if (!dock?.paused || dock.disposed || dock.contextLost || !dock.model || dock.dockPreparing ||
        dock.transit || dock.transitPreparing || dock.host?.isConnected || dock.canvas.isConnected ||
        dock.renderer.getRenderTarget()) return;
    const {renderer,canvas}=dock;
    const {toneMapping,toneMappingExposure}=renderer;
    const shadows=renderer.shadowMap.enabled;
    const {className}=canvas, style=canvas.style.cssText, scale=canvas.dataset.pixelScale;
    canvas.style.cssText='';
    renderer.shadowMap.enabled=false;
    return {renderer, release() {
        renderer.setRenderTarget(null);
        renderer.toneMapping=toneMapping;
        renderer.toneMappingExposure=toneMappingExposure;
        renderer.shadowMap.enabled=shadows;
        canvas.className=className;
        canvas.style.cssText=style;
        if (scale === undefined) delete canvas.dataset.pixelScale;
        else canvas.dataset.pixelScale=scale;
        // ConcourseShip.attach restores the exact viewport and output size.
    }};
}

// A lightweight turntable renderer for the selected showroom hull. The old
// card grid created several small WebGL contexts; the broker now keeps one
// large preview alive and disposes it when the market re-renders or the player
// launches. The selected flight model is shown once it has loaded.
export class ShipPreview {
    constructor(container, variant, options={}, dock) {
        this.container = container;
        this.paintPreview = !!options.paintPreview;
        this.options=options;this.dirty=true;this.paintGeneration=0;
        this.variant = variant;
        this.disposed = false;
        this.visible = true;
        this.frameBudget = new FrameBudget();
        const touchDevice = this.touchDevice = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        this.motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
        this.turntable=!this.paintPreview||container.hasAttribute('data-repaint-preview');
        this.borrowed = touchDevice && borrowDockRenderer(dock);
        this.renderer = this.borrowed?.renderer ?? previewRenderer.acquire(() => new THREE.WebGLRenderer({
            antialias: false,
            alpha: true,
            powerPreference: dockPowerPreference(touchDevice ? 'low-power' : 'default'),
            depth: false,
            stencil: false,
        }));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = 1.18;
        this.renderer.setPixelRatio(1);
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.domElement.className = 'ship-preview-canvas';
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.renderer.domElement.style.imageRendering = 'pixelated';
        this.renderer.domElement.setAttribute('aria-hidden', 'true');
        container.appendChild(this.renderer.domElement);

        this.scene = new THREE.Scene();
        // The same linear-HDR resolve as spaceflight, preserving alpha over
        // the dock artwork. One bounded pixel grid, without blur or grading.
        this.pixelTarget=createPixelSceneTarget(1,1,touchDevice?0:pixelTargetSamples(this.renderer));
        this.pixelFinish=createPixelResolveMaterial({preserveAlpha:true});
        this.pixelQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.pixelFinish);
        this.pixelQuad.frustumCulled=false;this.pixelCamera=new THREE.Camera();this.pixelCamera.matrixWorldAutoUpdate=false;
        this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 1000);
        this.createLighting();
        this.scene.environment = this.borrowed
            ? (dock.inspectionEnvironment ??= this.createEnvironment()) : this.createEnvironment();

        this.status=document.createElement('div');
        this.status.className='ship-preview-status';this.status.setAttribute('role','status');
        this.status.textContent=t('Loading ship preview…');container.appendChild(this.status);
        this.pivot = new THREE.Group();
        this.scene.add(this.pivot);
        if(options.hangar) {
            this.rotateAfter = Infinity;
            this.pivot.rotation.set(-.12, equipmentHullId(variant)==='scrapper' ? -.68 : -.28, 0);
        }

        // Swap in the real hull once it loads; it carries the same baked yaw +
        // scale the flight scene uses, so the showroom matches the ship you fly.
        loadPreviewGlb(variant,options,this.renderer).then(async (glb) => {
            if (this.disposed) {
                if (glb)
                    disposeObject(glb);
                return;
            }
            if (!glb) {
                this.status.textContent=t('Ship preview unavailable');
                return;
            }
            glb.traverse(n=>{if(!n.isMesh)return;for(const m of Array.isArray(n.material)?n.material:[n.material]){
                for(const v of Object.values(m))if(v?.isTexture){v.magFilter=THREE.NearestFilter;v.minFilter=THREE.LinearMipmapLinearFilter;v.anisotropy=2;}
            }});
            finishDisplayHull(glb,this.options.damage);
            this.pivot.add(glb);
            if(this.touchDevice){
                await prepareRenderScene(this.renderer,this.scene,this.camera,this.pixelTarget,
                    {shouldCancel:()=>this.disposed});
                if(this.disposed)return;
            }
            this.model = glb;
            this.frameModel();
            this.status.remove();
            this.dirty=true;
            if(this.paintPreview)void this.setPaint(this.options.paint??'original');
        }).catch(error=>{
            console.warn('Ship preview could not be loaded.',error);
            if(!this.disposed)this.status.textContent=t('Ship preview unavailable');
        });

        this.resizeObserver = observeView(() => this.resize());
        this.resizeObserver.observe(container);
        if (typeof IntersectionObserver === 'function') {
            this.visibilityObserver = observeView(entries => {
                this.visible = entries.some(entry => entry.isIntersecting);
                this.frameBudget.reset();
            }, IntersectionObserver);
            this.visibilityObserver.observe(container);
        }
        this.resize();
        const canvas=this.renderer.domElement;canvas.style.touchAction='none';
        canvas.onpointerdown=e=>{if(!this.turntable||e.button!==0)return;canvas.setPointerCapture(e.pointerId);this.drag=[e.clientX,e.clientY];};
        const endDrag=()=>{
            if(this.drag && !options.hangar)this.rotateAfter=performance.now()+2000;
            this.drag=null;
            if(options.hangar)this.frameInspection();
        };
        canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=endDrag;
        canvas.onpointermove=e=>{if(!this.drag)return;if(options.hangar&&this.camera.zoom!==1){this.camera.zoom=1;this.camera.updateProjectionMatrix();}this.pivot.rotation.y+=(e.clientX-this.drag[0])*.009;this.pivot.rotation.x=THREE.MathUtils.clamp(this.pivot.rotation.x+(e.clientY-this.drag[1])*.008,-1.5,1.5);this.drag=[e.clientX,e.clientY];this.dirty=true;};
        this.rafId = requestAnimationFrame(this.tick);
    }
    createLighting() {
        if (this.options.hangar) {
            // Warm work lamps at screen left, blue light from the open bay.
            this.scene.add(new THREE.HemisphereLight(0xcde3ff,0x35435c,1.35));
            const work = new THREE.DirectionalLight(0xffdeb4,3.8);
            work.position.set(1.5,2.4,1.35);
            const port = new THREE.DirectionalLight(0x86caff,4.4);
            port.position.set(-2,.82,-.7);
            this.scene.add(work,port);
            return;
        }
        // Neutral inspection lights for the standalone repaint service.
        this.scene.add(new THREE.HemisphereLight(0xe8f2ff,0x465566,2.4));
        this.scene.add(new THREE.AmbientLight(0xffffff,1.0));
        const sun = new THREE.DirectionalLight(0xffffff,3.0);
        sun.position.set(-0.45, 0.18, 1.0).normalize();
        this.scene.add(sun);
        const rim = new THREE.DirectionalLight(0x66b9ff, 1.4);
        rim.position.set(0.58, -0.24, -0.78).normalize();
        this.scene.add(rim);
    }
    createEnvironment() {
        // A painterly horizon gradient so the glossy clearcoated hulls reflect
        // color instead of black. Kept simpler than the flight scene's IBL.
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const context = canvas.getContext('2d');
        const gradient = context.createLinearGradient(0, 0, 0, 128);
        gradient.addColorStop(0, '#9fbbd2');
        gradient.addColorStop(.5, '#556d83');
        gradient.addColorStop(1, '#172330');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 256, 128);
        const texture = new THREE.CanvasTexture(canvas);
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    }
    frameModel() {
        // Center the model on the pivot origin, then pull the camera back to a
        // 3/4 top-front showroom angle that fits the whole hull in frame.
        const rotation = this.pivot.quaternion.clone();
        this.pivot.quaternion.identity();
        const box = new THREE.Box3().setFromObject(this.pivot);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        this.model.position.sub(center);
        this.modelRadius = size.length() * 0.5;
        // Bound actual surfaces, not the empty corners of a fighter's box.
        // This fixed sphere fits every inspection angle without shrinking a
        // thin swept hull unnecessarily. Cache points for the review tool too.
        this.pivot.updateMatrixWorld(true);
        let count=0;
        this.pivot.traverse(n=>{if(n.isMesh)count+=n.geometry?.attributes.position?.count??0;});
        const points=new Float32Array(count*3),point=new THREE.Vector3();
        let radiusSq=0,offset=0;
        this.pivot.traverse(n=>{
            const p=n.geometry?.attributes.position;
            if(!n.isMesh||!p)return;
            for(let i=0;i<p.count;i++){
                point.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld).toArray(points,offset);
                offset+=3;
                radiusSq=Math.max(radiusSq,point.lengthSq());
            }
        });
        if(radiusSq>0)this.modelRadius=Math.sqrt(radiusSq);
        this.paintFitPositions=points;
        this.pivot.quaternion.copy(rotation);
        this.updateCameraFraming();
    }
    updateCameraFraming() {
        const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
        const distance = previewCameraDistance(this.modelRadius ?? 1, this.camera.fov, aspect);
        const azimuth = Math.PI/3,elevation = Math.PI/6;
        this.camera.position.set(
            distance * Math.cos(elevation) * Math.sin(azimuth),
            distance * Math.sin(elevation),
            -distance * Math.cos(elevation) * Math.cos(azimuth),
        );
        // The inspection camera changes only when framing the hull or resizing.
        this.camera.matrixWorldAutoUpdate = true;
        this.camera.lookAt(0, 0, 0);
        this.camera.updateMatrixWorld();
        this.camera.matrixWorldAutoUpdate = false;
        this.frameInspection();
    }
    // Fit the actual projected silhouette once when settling on an inspection
    // angle. While dragging, the enclosing sphere keeps every wingtip in frame.
    frameInspection() {
        const points=this.paintFitPositions;
        if(!this.options.hangar || !points?.length || this.drag)return;
        this.pivot.updateMatrixWorld(true);
        this.camera.zoom=1;
        this.camera.updateProjectionMatrix();
        const point=new THREE.Vector3();
        let extent=0;
        for(let i=0;i<points.length;i+=3){
            point.fromArray(points,i).applyMatrix4(this.pivot.matrixWorld).project(this.camera);
            extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y));
        }
        this.camera.zoom=.89/Math.max(.1,extent);
        this.camera.updateProjectionMatrix();
        this.dirty=true;
    }
    projectMount() {
        const pin=this.container.querySelector('.fit-pin');
        if(!pin || !this.model)return;
        const {group,index}=pin.dataset;
        const hullId=equipmentHullId(this.variant);
        // Use the same positions as the equipped model, even for empty sockets.
        const anchor=group==='turrets'?FLEET_EQUIPMENT[hullId]?.turrets[index]?.position:
            group==='droneBays'?droneDock(hullId,'pdc',Number(index))?.point:
            SHIP_MOUNT_ANCHORS[hullId]?.[group]?.[index];
        pin.hidden=!anchor;
        if(!anchor)return;
        const point=new THREE.Vector3(...anchor).add(this.model.position).applyMatrix4(this.pivot.matrixWorld).project(this.camera);
        pin.style.left=(point.x+1)*50+'%';
        pin.style.top=(1-point.y)*50+'%';
    }
    resize() {
        if (this.disposed)
            return;
        const width = Math.max(1, this.container.clientWidth);
        const height = Math.max(1, this.container.clientHeight);
        const scale=pixelRenderSize(window.innerWidth,window.innerHeight,this.touchDevice?720:960,this.touchDevice).scale;
        if(width===this.cssWidth&&height===this.cssHeight&&scale===this.pixelScale)return;
        this.cssWidth=width;this.cssHeight=height;this.pixelScale=scale;
        const w=Math.ceil(width/scale),h=Math.ceil(height/scale);
        this.renderer.setSize(w,h,false);this.pixelTarget.setSize(w,h);
        const canvas=this.renderer.domElement;
        canvas.style.width=this.touchDevice?'100%':`${w*scale}px`;
        canvas.style.height=this.touchDevice?'100%':`${h*scale}px`;
        canvas.dataset.pixelScale=String(scale);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.updateCameraFraming();
        this.dirty=true;
    }
    async setPaint(paint){
        this.options.paint=paint;
        const own=++this.paintGeneration;
        const hull=equipmentHullId(this.variant);
        if(pilotPaintDesign(paint,hull))await warmCustomPaint(hull);
        if(this.disposed||own!==this.paintGeneration||!this.model?.paintSources)return;
        applyFleetPaint(this.model,hull,{id:'player',faction:'player',livery:paint});
        finishDisplayHull(this.model,this.options.damage);
        this.dirty=true;
    }
    attach(container){
        if(this.container!==container){
            this.resizeObserver.unobserve(this.container);this.visibilityObserver?.unobserve(this.container);
            this.container=container;container.append(this.renderer.domElement);if(!this.model&&this.status)container.append(this.status);
            this.turntable=!this.paintPreview||container.hasAttribute('data-repaint-preview');
            this.dirty=true;
            this.drag=null;
            this.resizeObserver.observe(container);this.visibilityObserver?.observe(container);this.visible=true;
        }
        this.resize();
    }
    setMapOpen(open) {
        if (open === Boolean(this.mapOpen)) return;
        this.mapOpen = open;
        if (open) cancelAnimationFrame(this.rafId);
        else if (!this.disposed) {
            this.frameBudget.reset();
            this.rafId = requestAnimationFrame(this.tick);
        }
    }
    tick = (now) => {
        if (this.disposed)
            return;
        if (this.model && this.visible && !document.hidden && this.container.isConnected && !orientationNoticeVisible()) {
            const rotating=Boolean(this.model)&&this.turntable&&!this.comparing&&!this.motionQuery.matches&&!this.drag&&now>=(this.rotateAfter??0);
            if(this.dirty||rotating){const dt=this.frameBudget.take(now,30);if(dt!==null){
                if(rotating)this.pivot.rotation.y+=dt*.5;
                this.render();this.dirty=false;
            }}else this.frameBudget.reset();
        }else this.frameBudget.reset();
        this.rafId = requestAnimationFrame(this.tick);
    };
    render(){
        this.renderer.setRenderTarget(this.pixelTarget);
        this.renderer.render(this.scene,this.camera);
        if(this.options.hangar)this.projectMount();
        this.sceneDrawCalls=this.renderer.info.render.calls;
        bindPixelResolve(this.pixelFinish,this.pixelTarget.texture,this.pixelTarget,this.camera,this.renderer.toneMappingExposure);
        this.renderer.setRenderTarget(null);this.renderer.render(this.pixelQuad,this.pixelCamera);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        cancelAnimationFrame(this.rafId);
        releaseViewObserver(this.resizeObserver);
        releaseViewObserver(this.visibilityObserver);
        this.resizeObserver = this.visibilityObserver = undefined;
        disposeObject(this.pivot);
        if(!this.borrowed)this.scene.environment?.dispose?.();
        this.pixelTarget.dispose();this.pixelFinish.dispose();this.pixelQuad.geometry.dispose();
        const canvas=this.renderer.domElement;
        canvas.onpointerdown=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointermove=null;
        canvas.remove();
        if(this.borrowed)this.borrowed.release();
        else previewRenderer.release(this.renderer);
        this.status?.remove();
    }
}
// Load one GLB hull for the showroom, baking in the same per-variant yaw and
// world scale the flight scene applies. Each preview owns its copy, so cards
// can be disposed independently (variants never repeat in a dock's stock).
export const loadPreviewGlb = async (variant,options={},renderer) => {
 const config=GLB_SHIP_CONFIG[variant];if(!config)return null;
 const hullId=equipmentHullId(variant),hull=FLEET_EQUIPMENT[hullId];
 const entity={id:'player',faction:'player',livery:options.paint??'original'};
 const paint=resolveFleetPaint(hullId,entity);
 try {
  if(options.paintPreview||pilotPaintDesign(entity.livery,hullId))await warmCustomPaint(hullId);
  const alternate=FIGHTER_PAINTS[hullId]?null:fleetPaintPath(hullId,paint);
  const model=await loadGlb(alternate??config.path??`assets/models/ships/${config.file}`,undefined,{renderer});
  if(FIGHTER_PAINTS[hullId]){
   const rig=config.dorsal && await loadGlb('assets/models/turrets/'+config.dorsal+'.glb',undefined,{renderer});
   if(paint!=='original')await Promise.all([paintFighterAtlas(model,hullId,paint,loadModelAtlas),
    rig && paintFighterAtlas(rig,config.dorsal,paint,loadModelAtlas)]);
   if(rig)model.getObjectByName('mount_dorsal').add(rig);
  }
  model.rotation.y=config.yaw;model.scale.setScalar(config.scale*(config.baseScale??1));
  model.userData.paintHullRoot=true;
  const assembly=new THREE.Group();assembly.add(model);model.updateMatrixWorld(true);
  let armor;model.traverse(o=>{if(!armor&&o.material?.map&&!/glass|canopy|window/i.test(o.material.name))armor=o.material;});
  for(const [i,t]of (hull?.turrets??[]).entries()) {
   if(t.embedded||options.fit&&!options.fit.turrets?.[i])continue;
   const turret=createTurretModel(t.kind,t.size,t.pedestal??0,t.footprintScale??1);turret.name=`equipped-turret-${i}`;
   turret.position.fromArray(t.position);turret.quaternion.copy(equipmentRotation(t.normal));turret.scale.multiplyScalar(t.scale);
   if(hullId==='legionary'||hullId==='blade'&&Math.abs(t.normal[2])>.9)turret.userData.pitch.rotation.x=Math.PI/2;
   if(armor)paintFrigateTurret(turret,armor);assembly.add(turret);
  }
  applyFleetPaint(assembly,hullId,entity);
  // Only fitted, surviving stowed drones are shown on the owned ship.
  const bays=options.fit?.droneBays;
  if(bays)for(let bay=0;bay<bays.length;bay++)for(let slot=0;slot<bays[bay].unitIds.length;slot++) {
   const unit=options.fleet?.unitsById?.[bays[bay].unitIds[slot]];if(!unit||unit.hull<=0||unit.state!=='stowed')continue;
   const dock=droneDock(hullId,unit.type,bay,slot);if(!dock)continue;
   const drone=await loadGlb(`assets/models/drones/${unit.type==='mining'?'mining':'combat'}-drone.glb`);
   drone.scale.setScalar(1.15);drone.position.fromArray(dock.position);drone.quaternion.copy(equipmentRotation(dock.normal));
   if(unit.type==='repair')drone.traverse(o=>{if(o.isMesh)o.material.color.lerp(new THREE.Color(0x68ffb0),.25);});
   assembly.add(drone);
  }
  assembly.userData.livery=paint;return assembly;
 }catch(error){console.warn(`GLB hull ${variant} failed to load for the shipyard preview.`,error);return null;}
};
function equipmentRotation(normal) {
 const n=new THREE.Vector3(...normal).normalize(),z=new THREE.Vector3(0,0,1).addScaledVector(n,-n.z);
 if(z.lengthSq()<.01)z.set(1,0,0);z.normalize();const x=n.clone().cross(z).normalize();z.crossVectors(x,n);
 return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,n,z));
}
// Release the GPU resources (geometry, materials, textures) of one model
// subtree. Used both when a placeholder is swapped out and on final dispose.
export const disposeObject = (root) => {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    root.traverse((object) => {
        if(object.paintSources)for(const original of object.paintSources.values())for(const m of Array.isArray(original)?original:[original])if(m&&!m.userData.shared)materials.add(m);
        if (!(object instanceof THREE.Mesh) && !object.isPoints)
            return;
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry && !object.geometry.userData.shared) geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material])
            if (material && !material.userData.shared) materials.add(material);
    });
    for (const material of materials)
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    for (const geometry of geometries) geometry.dispose();
    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
};
