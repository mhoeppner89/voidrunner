import {cockpitDepthMaterial} from '../flightDepth.js';
import {runStartupWork} from '../startupWork.js';
import * as T from 'three';
import { controls } from './hestiaControls.js';
import { deckFinish } from './deckPaint.js';
import { CanopyGlass } from './canopyGlass.js';
import { applyFleetPaint } from '../fleetPaint.js';
import { restorePaintSources } from '../customShipPaint.js';

const designs = {
    astra: () => import('./hestiaAstra.js'),
    opus: () => import('./hestiaOpus.js'),
    carbon: () => import('./hestiaCarbon.js'),
};
const {clamp}=T.MathUtils;

// Fetch the selected cabin module while the worker is modelling the hands.
// The subsequent selection reuses the module, even on a cold launch.
export function loadShellModule(design,hull){
    return hull==='wayfarer'?designs[design]():import('./fleetDecks.js');
}

// The right wrist has a different rest pose on phones. Reuse its baked
// arrays only with matching mounts. Each flight owns its GPU buffers.
const glovePairs=new Map();
function buildPair(requests){
    return new Promise((resolve,reject)=>{
        const worker=new Worker(new URL('./hestiaGloveWorker.js',import.meta.url),{type:'module',name:'Hestia gloves'});
        const timer=setTimeout(()=>finish(),8000);
        function finish(data){
            clearTimeout(timer);
            worker.terminate();
            if(data)resolve(data);
            else reject(new Error('Glove worker unavailable'));
        }
        worker.onmessage=e=>finish(e.data);
        worker.onerror=e=>{e.preventDefault();finish();};
        worker.onmessageerror=()=>finish();
        worker.postMessage(requests);
    });
}
export async function prepareControls(touch){
    if(typeof Worker==='undefined')return controls(touch);
    const requests=[],surfaces=[];
    const rigs=controls(touch,(side,scale,eye)=>{
        requests.push({side,scale,eye});
        const geometry=new T.BufferGeometry();
        surfaces.push(geometry);
        return geometry;
    });
    try{
        if(!glovePairs.has(touch))glovePairs.set(touch,buildPair(requests));
        const pair=await glovePairs.get(touch);
        for(const [i,{attributes,index}] of pair.entries()){
            const geometry=surfaces[i];
            for(const [name,a] of Object.entries(attributes))
                geometry.setAttribute(name,new T.BufferAttribute(a.array,a.itemSize,a.normalized));
            geometry.setIndex(new T.BufferAttribute(index,1));
        }
        return rigs;
    }catch{
        // Some embedded browsers prohibit module workers.
        glovePairs.delete(touch);
        release(rigs.root);
        return controls(touch);
    }
}

// Use the actual MPR-7 forward section. The ship is authored nose along +X,
// with the glass a separate primitive. Don't duplicate the hull's texture or
// alter the original geometry used by traffic, collisions and wrecks.
function foredeck(model,twins=false){
    let source;
    model.traverse(o=>{
        if(o.isMesh && (!source || o.geometry.attributes.position.count>source.geometry.attributes.position.count))source=o;
    });
    if(!source)return;
    const g=source.geometry,p=g.attributes.position,index=g.index;
    const indices=[];
    for(let i=0;i<(index?.count??p.count);i+=3){
        const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
        if(twins){
            // Morrigan faces native +Z. Only the two outboard booms
            // ahead of the cab can be seen through the side windows.
            if(Math.min(p.getZ(a),p.getZ(b),p.getZ(c))<.4 ||
                Math.min(Math.abs(p.getX(a)),Math.abs(p.getX(b)),Math.abs(p.getX(c)))<.27)continue;
        }else if(Math.min(p.getX(a),p.getX(b),p.getX(c))<.875 || Math.max(p.getY(a),p.getY(b),p.getY(c))>.05)continue;
        indices.push(a,b,c);
    }
    if(!indices.length)return;
    // Keep only vertices used by the visible triangles. Copy the original
    // attribute words (including normalized colours) without sharing buffers
    // whose lifetime belongs to a separately streamed exterior.
    const geom=new T.BufferGeometry(),remap=new Int32Array(p.count).fill(-1),used=[];
    for(let i=0;i<indices.length;i++){
        const source=indices[i];
        if(remap[source]<0)remap[source]=used.push(source)-1;
        indices[i]=remap[source];
    }
    for(const key of ['position','normal','uv','color']){
        const attr=g.attributes[key];
        if(!attr)continue;
        const {array,itemSize,normalized}=attr;
        const stride=attr.isInterleavedBufferAttribute?attr.data.stride:itemSize;
        const start=attr.isInterleavedBufferAttribute?attr.offset:0;
        const data=new array.constructor(used.length*itemSize);
        for(let i=0;i<used.length;i++){
            const offset=start+used[i]*stride;
            for(let c=0;c<itemSize;c++)data[i*itemSize+c]=array[offset+c];
        }
        geom.setAttribute(key,new T.BufferAttribute(data,itemSize,normalized));
    }
    geom.setIndex(indices);
    const mat=new T.MeshStandardMaterial({color:source.material.color,map:source.material.map,vertexColors:!!geom.attributes.color,
        side:T.FrontSide,roughness:.7,metalness:.1});
    // The paint masks are keyed by the original GLB material name.
    mat.name=source.material.name;
    const bow=new T.Mesh(geom,mat);
    if(twins){
        bow.name='Morrigan • forward booms';
        bow.rotation.y=Math.PI;
        // Adapt the horizontal projection to the two side lights. Keep
        // the approved gap in front of the centre pod free for targeting.
        bow.scale.set(2.04*6800,6800,6800);
        bow.position.set(0,.015*6800,.18*6800);
        return bow;
    }
    bow.name='MPR-7 • exterior hull';
    bow.rotation.y=Math.PI/2;
    bow.scale.setScalar(12600);
    // The exported nose ends at a flat cut. Seat it below the windscreen
    // rail, which already carries its own seal and fasteners.
    bow.position.set(0,-.066*12600,.774*12600);
    return bow;
}

function release(group){
    if(group.paintSources)restorePaintSources(group);
    const materials=new Set();
    group.traverse(o=>{
        if(!o.isMesh)return;
        o.geometry.dispose();
        for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
    });
    for(const m of materials){
        m.userData.patina?.dispose();
        if(group.isGroup)m.map?.dispose();
        m.dispose();
    }
}

export class HestiaFlight {
    scene=new T.Scene();
    // Fixed seat. Every depth shares the 900-unit focal length used by
    // the canopy, monitor faces and control mounts, including during boost.
    eye=new T.PerspectiveCamera(360/Math.PI*Math.atan(425/900),1851/850,90,8000);

    key=new T.DirectionalLight(0xffdfbe,2.2);
    fill=new T.DirectionalLight(0x87ceff,.65);
    cabin=new T.HemisphereLight(0xe4edff,0xa0abc4,1.55);
    wash=new T.DirectionalLight(0x89d7ff,0);
    pulse=new T.DirectionalLight(0xff9644,0);
    sourceColor=new T.Color();
    systems={};
    washTint=new T.Color();
    washDirection=new T.Vector3(0,0,-5);
    washLevel=0;
    pulseTint=new T.Color();
    pulseDirection=new T.Vector3(0,0,-1);
    pulseLevel=0;
    shells=new Map();
    glass=new CanopyGlass();

    constructor(view,rigs=controls(view.touchDevice||view.isIOS)){
        this.view=view;
        this.rigs=rigs;
        this.fill.position.set(-.6,.6,.4);
        this.scene.add(this.rigs.root,this.key,this.cabin,this.fill,this.wash,this.pulse,this.glass.mesh);

    }
    async select(id,hull='wayfarer'){
        if(id!=='paint'&&(!Object.hasOwn(designs,id)||(id!=='opus'&&hull!=='wayfarer')))
            throw Error('Unknown interior '+id+' for '+hull);
        const request=this.request={id,hull};
        this.pending=id;
        if(hull!==this.hull){
            // Keep the comparison designs for the current seat only. A
            // trip through the shipyard must not pin sixteen GPU shells.
            this.hide();
            if(this.bow){this.scene.remove(this.bow);release(this.bow);this.bow=undefined;}
            if(this.current)this.scene.remove(this.current);
            for(const shell of this.shells.values())release(shell);
            this.shells.clear();
            this.paintState=undefined;
            this.id=this.current=this.mask=undefined;
            this.hull=hull;
        }
        if(id==='paint'){
            this.hide();
            if(this.current)this.scene.remove(this.current);
            this.current=undefined;
            this.glass.fit();
            this.id=id;
            return;
        }
        if(id===this.id)return;
        if(!this.shells.has(id)){
            const module=await loadShellModule(id,hull);
            if(this.disposed||request!==this.request)return;
            const variant = hull==='wayfarer' ? undefined : hull;
            const shell = module.createShellSteps
                ? await runStartupWork(module.createShellSteps(variant), this.view.touchDevice || this.view.isIOS ? 5 : 10)
                : module.createShell(variant);
            if (this.disposed || request!==this.request) {
                release(shell);
                return;
            }
            this.shells.set(id,shell);
        }
        if(this.current)this.scene.remove(this.current);
        this.current=this.shells.get(id);
        this.rigs.mountStick(this.current.userData.stickPivot);
        this.scene.add(this.current);
        this.glass.fit(this.current.userData.canopy);
        this.id=id;
        this.mask=undefined;
        this.maskPending=false;
    }
    syncPaint(player){
        const paint=player.shipPaints?.[this.hull]??'original';
        const last=this.paintState,colors=paint.colors;
        // The match and the shipyard can replace the livery independently
        // of a hull change. A late GLB arrival also needs its first coat.
        if(last&&last.shell===this.current&&last.bow===this.bow&&last.paint===paint&&
            last.pattern===paint.pattern&&last.a===colors?.[0]&&last.b===colors?.[1]&&last.c===colors?.[2])return;
        const finish=this.id==='opus'?deckFinish(this.hull,paint):null;
        this.current.userData.setPaint?.(finish);
        if(this.bow&&(finish||this.bow.paintSources)){
            applyFleetPaint(this.bow,this.hull,{id:'player',faction:'player',livery:finish?paint:'original'});
        }
        this.paintState={shell:this.current,bow:this.bow,paint,pattern:paint.pattern,a:colors?.[0],b:colors?.[1],c:colors?.[2]};
    }
    hide(){
        if(this.art?.interior===this){
            delete this.art.root.dataset.interior;
            this.art.interior=undefined;
            this.art.damage.setModel(undefined);
            if(this.art.alpha)this.art.damage.setAlpha(this.art.alpha);
            this.art.invalidate();
        }
        this.art=undefined;
        this.nextSample=undefined;
        this.pulseLevel=this.pulse.intensity=this.wash.intensity=0;
    }
    flash(kind,x,y,strength){
        const level=clamp(strength*2.7,0,3);
        if(level<this.pulseLevel)return;
        this.pulseDirection.set(x,y,-1);
        this.pulseTint.setHex(kind==='blast'?0xff9545:0x50caff);
        this.pulseLevel=level;
    }
    // FlightLighting samples at discrete bearings and brightness levels for
    // the painted HUD. Blend the contributions before driving one cabin light
    // so two equally bright sources cannot flip its colour or direction.
    sampleWash(field){
        const {bounce,traffic,blast}=field.sampleCockpit(this.view);
        const total=bounce.level+traffic.level+blast.level;
        this.washLevel=Math.max(bounce.level,traffic.level,blast.level)*.17;
        if(!total)return;
        const tint=this.washTint,dir=this.washDirection;
        tint.setRGB(0,0,0);
        dir.set(0,0,-5);
        for(let i=0;i<3;i++){
            const light=i===0?bounce:i===1?traffic:blast;
            if(!light.level)continue;
            const weight=light.level/total;
            dir.x+=light.x*weight;
            dir.y+=light.y*weight;
            tint.add(this.sourceColor.set(light.color).multiplyScalar(weight));
        }
    }
    updateLighting(t){
        const v=this.view,field=v.flightLighting,first=this.nextSample===undefined;
        const day=field?.starlit?field.daylight:.05;
        const blend=first?1:1-Math.exp(-t*10);
        this.cabin.intensity+=(1.27+.68*day-this.cabin.intensity)*blend;
        this.key.position.copy(field?.sun??v.sunDirection).transformDirection(v.camera.matrixWorldInverse);
        this.key.intensity+=(2.3*day-this.key.intensity)*blend;
        const {wash,pulse}=this;
        this.glass.update(v,this.eye,day,t);
        if(v.reducedHyperdriveMotion||!field){
            this.pulseLevel=wash.intensity=pulse.intensity=0;
            this.nextSample=undefined;
            return;
        }
        if(first||v.skyTime>=this.nextSample){
            this.sampleWash(field);
            this.nextSample=v.skyTime+.05;
        }
        wash.intensity+=(this.washLevel-wash.intensity)*blend;
        wash.color.lerp(this.washTint,blend);
        wash.position.lerp(this.washDirection,blend);
        // Keep a quick attack for a shield hit and a softer tail. A new hit
        // changes the existing reflection without flashing the whole panel.
        const attack=1-Math.exp(-t*32);
        pulse.intensity+=(this.pulseLevel-pulse.intensity)*attack;
        pulse.color.lerp(this.pulseTint,attack);
        pulse.position.lerp(this.pulseDirection,attack);
        this.pulseLevel*=Math.exp(-t*8);
    }
    // Emergency illumination bounces up from below the panels. The sun
    // and the external weapon flashes still light the roof independently.
    setEmergencyLight(stage){
        if(stage===this.lightStage)return;
        this.lightStage=stage;
        this.cabin.groundColor.setHex(stage===4?0xff4728:stage===3?0xe37750:0xa0abc4);
        this.fill.color.setHex(stage===4?0xff8054:stage===3?0xe0b097:0x87ceff);
    }
    updateSystems(session,art,t){
        const sys=this.systems;
        sys.xpdr=art.broadcasting!==false;
        sys.drive=!!session.autopilot;
        // Outgoing seeker lock and incoming lock warning are independent.
        sys.armed=session.rackProgress>=1;
        sys.threat=!!art.lockState&&art.lockState!=='off';
        sys.radio=!!session.ui.commsMessage;
        sys.quiet=!!this.view.reducedHyperdriveMotion;
        sys.damage=Number(art.root?.dataset.damageStage)||0;
        this.setEmergencyLight(sys.damage);
        const steady=sys.quiet||this.view.reducedDamageEffects;
        const period=sys.damage===4?1.2:2;
        sys.caution=sys.damage<2?1:steady||session.save.world.time%period<period*.62?2:0;
        const age=session.save.world.time-session.lastPlayerGunAt;
        sys.shot=age>=0&&age<.12?1-age/.12:0;
        sys.firing=!session.save.player.raceReturn&&(art.triggerHeld||sys.shot>0);
        this.current.userData.updatePanel(sys,t,this.key.position,this.key.intensity/2.3,sys.quiet);
        return sys;
    }
    // Project the windscreen once when a design changes. Readback is asynchronous
    // and only 371 x 170, matching the existing HUD hit tests.
    sampleMask(renderer){
        const target=new T.WebGLRenderTarget(371,170);
        const pixels=new Uint8Array(371*170*4),shell=this.current;
        const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
        const request=this.maskPending={generation:this.view.contextGeneration};
        const current=()=>!this.disposed && !this.view.contextLost && request.generation===this.view.contextGeneration &&
            this.current===shell && this.maskPending===request;
        const install=()=>{
            // A late read from before the modelled bow arrived must never
            // replace the finished glass silhouette.
            if(!current())return;
            const mask=this.mask=new Uint8Array(371*170);
            for(let y=0;y<170;y++)for(let x=0;x<371;x++)mask[y*371+x]=pixels[((169-y)*371+x)*4+3];
            this.art?.damage.setAlpha(mask);
            this.fitBlocker(mask);
        };
        renderer.setRenderTarget(target);
        renderer.setClearColor(0,0);
        try{
            renderer.render(this.scene,this.eye);
            return renderer.readRenderTargetPixelsAsync(target,0,0,371,170,pixels).then(install,()=>{
                if(!current())return;
                // There is no painted alpha map in 3D mode. If an async
                // fence fails on a live context, read the small target once.
                try{renderer.readRenderTargetPixels(target,0,0,371,170,pixels);}
                catch(error){console.warn('Cockpit mask unavailable',error);return;}
                install();
            }).finally(()=>target.dispose());
        }finally{
            renderer.setClearColor(old,alpha);
            renderer.setRenderTarget(null);
        }
    }
    // The three monitors are opaque and fixed in the seat projection. Trim
    // to the current hull's alpha, leaving a margin for bloom and pixel resolve.
    // Arms and side controls are outside this rectangle.
    fitBlocker(mask){
        const view=this.view;
        let y=169;
        outer: for(;y>=115;y--)for(let x=85;x<=285;x++)if(mask[y*371+x]<254)break outer;
        this.coverMask=y<155?mask:null;
        if(!this.coverMask)return;
        if(!view.cockpitBlocker){
            const mesh=view.cockpitBlocker=new T.Mesh(new T.PlaneGeometry(1,1),cockpitDepthMaterial());
            mesh.renderOrder=-1e8;
            mesh.frustumCulled=mesh.visible=false;
            mesh.raycast=()=>undefined;
            view.scene.add(mesh);
        }
        const top=1-(y+7)/85,geometry=view.cockpitBlocker.geometry;
        const pos=geometry.attributes.position;
        for(let i=0;i<4;i++)pos.setXY(i,i%2?.51:-.51,i<2?top:-1);
        pos.needsUpdate=true;
    }
    canCover(session){
        const art=session.ui.cockpitArtwork;
        return !!(this.coverMask && this.coverMask===this.mask && this.current && this.art===art &&
            art?.active && art.shipId===this.hull && !session.save.player.dockedAt && this.view.cockpit.visible);
    }
    bindArtwork(art) {
        if (!this.current || !art?.active || art.shipId!==this.hull ||
            (this.art===art && art.interior===this && art.root.dataset.interior===this.id)) return false;
        this.art=art;
        art.interior=this;
        art.root.dataset.interior=this.id;
        art.damage.setModel(this.current.userData.damageModel);
        art.invalidate();
        if (this.mask) art.damage.setAlpha(this.mask);
        return true;
    }
    draw(session,dt){
        const v=this.view,art=session.ui.cockpitArtwork,p=session.save.player;
        if(!this.current||!art?.active||art.shipId!==this.hull||p.dockedAt||!v.cockpit.visible||v.contextLost){
            this.hide();return;
        }
        if(!this.bow && (this.hull==='wayfarer'||this.hull==='demon')){
            const variant=this.hull==='wayfarer'?'kestrel':'demon';
            const template=v.glbShipModels.get(variant);
            if(template){
                this.bow=foredeck(template,variant==='demon');
                if(this.bow){this.scene.add(this.bow);this.maskPending=false;}
            }else v.ensureGlbShipModel(variant);
        }
        this.syncPaint(p);
        // A newly attached seat has not yet been through the HUD layout.
        if (this.bindArtwork(art)) art.relayout();
        const t=Math.min(.08,dt||0);
        this.updateLighting(t);
        const systems=this.current.userData.updatePanel?this.updateSystems(session,art,t):undefined;
        if(!systems)this.setEmergencyLight(0);
        this.rigs.update(t,art.pose,p.throttle,session.afterburning,systems);
        const renderer=v.renderer;
        if(!this.maskPending||this.maskPending.generation!==v.contextGeneration)this.sampleMask(renderer);
        // The flight scene has already resolved HDR, depth and gate distortion.
        // Reuse the output buffer with a fresh depth range for the interior.
        const auto=renderer.autoClear,reset=renderer.info.autoReset;
        renderer.info.autoReset=false;
        renderer.autoClear=false;
        try{
            renderer.clearDepth();
            renderer.render(this.scene,this.eye);
        }finally{renderer.autoClear=auto;renderer.info.autoReset=reset;}
    }
    dispose(){
        this.disposed=true;
        this.paintState=undefined;
        const mesh=this.view.cockpitBlocker;
        if(mesh){
            mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
            this.view.cockpitBlocker=undefined;
        }
        this.hide();
        for(const shell of this.shells.values())release(shell);
        this.shells.clear();
        this.glass.dispose();
        release(this.rigs.root);
        if(this.bow)release(this.bow);
        this.current=this.bow=undefined;
        this.scene.clear();
    }
}
