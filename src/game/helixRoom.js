// One renderer for all Helix rooms. Keep the existing DOM controls and project
// their hit areas from the same world transforms that draw the set.
import * as T from 'three';
import {flightRenderSize,isAppleTouchDevice} from './render.js';
import {createPixelSceneTarget,createPixelResolveMaterial,bindPixelResolve,pixelTargetSamples} from './pixelResolve.js';
import {SPACE_EXPOSURE} from './spaceLighting.js';
import {HelixTraffic} from './helixTraffic.js';

const selectors={
    commodities:'.market-pointer-commodities',equipment:'.market-pointer-equipment',shipyard:'.market-pointer-shipyard',
    ship:'.concourse-hover-ship',den:'.concourse-pointer-den, .market-pointer-den',bar:'.concourse-pointer-bar',market:'.concourse-pointer-market',
    services:'.concourse-pointer-services',missions:'.bar-pointer-missions',guilds:'.bar-pointer-guilds',
    message:'[data-ui-command="bar-message"],.bar-memory'
};
const clamp=T.MathUtils.clamp;
export class HelixRoom {
    constructor(){
        this.renderer=new T.WebGLRenderer({antialias:false,powerPreference:'low-power',stencil:false});
        this.renderer.info.autoReset=false;
        this.traffic=new HelixTraffic();
        // Keep jobs and deliveries where the pilot left them until launch.
        this.roomTimes=new Map();
        this.roomLights=new Map();
        this.canvas=this.renderer.domElement;
        this.canvas.className='helix-stage';
        this.canvas.setAttribute('aria-hidden','true');
        this.point=new T.Vector3();
        this.resize=new ResizeObserver(()=>this.fit());
        this.motion=matchMedia('(prefers-reduced-motion: reduce)');
        this.motion.addEventListener('change',this.redraw);
        this.canvas.addEventListener('webglcontextlost',this.lost);
        this.canvas.addEventListener('webglcontextrestored',this.redraw);
    }
    lost=()=>{
        this.scene?.classList.remove('helix-live');
        this.backdrop?.classList.remove('helix-inactive');
        this.canvas.hidden=true;
        if(this.view){this.view.helixScene=false;this.view.resume();}
    };
    redraw=()=>{
        if(!this.scene || !this.room || this.renderer.getContext().isContextLost())return;
        this.canvas.hidden=false;
        if(this.view)this.view.helixScene=true;
        this.scene.classList.add('helix-live');
        this.backdrop?.classList.add('helix-inactive');
        this.fit();
    };
    move=event=>{
        const r=this.scene.getBoundingClientRect();
        this.aim=clamp(2*(event.clientX-r.left)/r.width-1,-1,1);
    };
    rest=()=>{this.aim=0;};
    async mount(scene,view){
        this.unmount();
        this.scene=scene;
        this.backdrop=scene.closest('#dock-screen').querySelector('.dock-backdrop');
        const isBar=scene.classList.contains('bar-scene');
        const people=[...scene.querySelectorAll('[data-person-id]')].map(e=>e.dataset.personId);
        const isMarket=scene.classList.contains('market-scene');
        const opus=isMarket||new URLSearchParams(location.search).get('helix')!=='astra';
        const [sets,market]=await Promise.all([
            opus?import('./opusHelix.js'):import('./helixSets.js'),
            isMarket?import('./opusHelixMarket.js'):null
        ]);
        if(this.scene!==scene || !scene.isConnected)return;
        this.stage=new T.Scene();
        this.camera=new T.PerspectiveCamera(45,scene.clientWidth/(scene.clientHeight||1),.1,10000);
        if(!isBar&&!isMarket&&view?.model){
            this.view=view;
            this.ship=new T.Group();
            this.hull=view.model.clone(true);
            this.ship.add(this.hull);
            const size=new T.Box3().setFromObject(this.hull).getSize(new T.Vector3());
            this.length=Math.max(size.x,size.y,size.z);
            this.origin=this.hull.position.clone();
        }
        const build=opus?sets.createOpusHelix:sets.createHelix;
        this.room=build({scene:this.stage,camera:this.camera,room:isBar?'bar':isMarket?'market':'concourse',
            buildMarket:market?.buildMarket,
            people,ship:this.ship??null,THREE:T,roomLights:this.roomLights});
        this.roomKey=isBar?'bar':isMarket?'market':'concourse';
        this.elapsed=this.roomTimes.get(this.roomKey)??0;
        this.opus=opus;
        this.bar=isBar;
        this.market=isMarket;
        this.presentation=view?.flightPresentation;
        if(opus){
            if(!this.target){
                const hdr=this.renderer.extensions.has('EXT_color_buffer_float');
                this.target=createPixelSceneTarget(1,1,hdr?pixelTargetSamples(this.renderer):0);
                if(!hdr)this.target.texture.type=T.UnsignedByteType;
                this.resolve=new T.Mesh(new T.PlaneGeometry(2,2),createPixelResolveMaterial());
                this.resolve.material.defines.HELIX_ROOM=1;
                this.resolveCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
            }
            this.traffic.mount(this.stage,isBar,this.renderer,()=>{
                if(this.motion.matches)this.redraw();
            },isMarket);
        }
        this.controls=[];
        if(!isBar&&!isMarket)this.room.anchors.den??=this.room.anchors.market;
        for(const [id,anchor] of Object.entries(this.room.anchors)){
            const person=people.includes(id);
            const selector=person?'[data-person-id="'+id+'"]':selectors[id];
            if(!anchor||!selector)continue;
            for(const el of scene.querySelectorAll(selector)){
                if(person||isMarket&&id!=='den'){
                    const hit=document.createElement('span');
                    hit.className='helix-body';
                    hit.setAttribute('aria-hidden','true');
                    el.append(hit);
                }
                // A second row below the visiting pilots keeps the silhouettes
                // clear when all five contacts are at the bar together.
                const below=person&&people.length>3&&(id==='lane-patron'||id==='stock-traffic');
                el.classList.toggle('helix-below',below);
                const row=below?'visitors':person?'contacts':isBar?'board':id==='den'?'den':'port';
                this.controls.push({id,anchor:id==='ship'&&this.ship?this.ship:anchor,el,person,row,below});
            }
        }
        this.rows=['contacts','board','port','den','visitors'].map(row=>this.controls.filter(c=>c.row===row));
        this.contacts=this.controls.filter(c=>c.person);
        scene.prepend(this.canvas);
        scene.addEventListener('pointermove',this.move);
        scene.addEventListener('pointerleave',this.rest);
        this.resize.observe(scene);
        this.redraw();
    }
    fit(){
        const scene=this.scene;
        if(!scene||!this.room||!scene.clientHeight||!scene.clientWidth)return;
        const h=this.h=scene.clientHeight,w=this.w=scene.clientWidth;
        // Keep one coherent pixel grid for the room, the ship and the cast.
        // Leave the native-resolution labels outside the framebuffer.
        if(this.opus){
            const {qualityMode='auto',qualityScale=1}=this.presentation??{};
            const {width,height}=flightRenderSize(w,h,qualityMode,qualityScale,
                matchMedia('(pointer:coarse)').matches||isAppleTouchDevice());
            this.renderer.setSize(width,height,false);
            this.target.setSize(width,height);
            bindPixelResolve(this.resolve.material,this.target.texture,this.target,this.camera,SPACE_EXPOSURE);
        }else{
            const ratio=Math.min(1,(h<470?672:864)/w,454/h);
            this.renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
        }
        this.camera.aspect=w/h;
        this.room.resize?.(w/h);
        this.camera.updateProjectionMatrix();
        if(this.market){
            scene.style.setProperty('--stall-width',Math.round(.21*w)+'px');
            scene.style.setProperty('--stall-height',Math.round(.29*h)+'px');
        }
        for(const c of this.controls){
            if(c.id==='ship'){
                c.el.style.width=Math.round(Math.min(w*.31,h*.49))+'px';
                c.el.style.height=Math.round(h*.32)+'px';
            }
            if(c.person){
                c.el.style.setProperty('--tag-size',h<470?'14px':'17px');
                c.targetWidth=Math.max(44,h*.138);
                c.span=undefined;
            }
            c.half=Math.ceil(c.el.offsetWidth/2)+4;
            c.height=c.el.offsetHeight;
            c.y=undefined;
        }
        this.interval=h<470?1000/15:1000/20;
        this.last=0;this.suspended=false;
        cancelAnimationFrame(this.frame);
        this.draw(performance.now());
    }
    project(){
        const {point,w,h,camera}=this;
        for(const c of this.controls){
            point.setFromMatrixPosition(c.anchor.matrixWorld).project(camera);
            c.left=c.projectedX=Math.round((point.x+1)*w*.5);
            c.head=Math.round((1-point.y)*h*.5);
            c.top=Math.round(clamp(c.id==='den'&&!this.market ? .81*h : c.head,
                c.height*(c.person?1:.5)+4,h-c.height*.5-4));
            if(c.below)c.top=Math.min(h-c.height-5,c.head+Math.round(.28*h));
        }
        // Keep translated labels apart on narrow displays. The transparent
        // body targets stay on the models when a long label shifts sideways.
        for(const row of this.rows){
            row.sort((a,b)=>a.left-b.left);
            // Fit only the labels that collide. Center each group on the
            // mean of its projected anchors instead of pushing everyone right.
            for(let i=0;i<row.length;){
                let j=i, width=0, sum=0, start=0;
                do{
                    const c=row[j++];
                    sum+=c.projectedX-width-c.half;
                    width+=c.half*2;
                    start=clamp(Math.round(sum/(j-i)),0,Math.max(0,w-width));
                }while(j<row.length && start+width>row[j].projectedX-row[j].half);
                if(i && start<row[i-1].left+row[i-1].half){
                    // When a group grows backwards, re-pack the prefix once.
                    let edge=start;
                    for(let k=i-1;k>=0;k--){
                        const c=row[k];
                        c.left=Math.min(c.left,edge-c.half);
                        edge=c.left-c.half;
                    }
                    if(edge<0){
                        for(let k=0;k<i;k++)row[k].left-=edge;
                        start-=edge;
                    }
                }
                for(;i<j;i++){
                    row[i].left=start+row[i].half;
                    start+=row[i].half*2;
                }
            }
        }
        // Calls can be attached to a terminal at counter height. Keep the
        // text above the patrons so it cannot hide or intercept their faces.
        const [contacts,board]=this.rows;
        for(const b of board)for(const person of contacts){
            if(Math.abs(b.left-person.left)>=b.half+person.half)continue;
            const ceiling=person.top-person.height-b.height*.5-5;
            b.top=Math.max(Math.ceil(b.height*.5)+4,Math.min(b.top,Math.floor(ceiling)));
        }
        for(const c of this.controls){
            const x=c.left,y=c.top;
            // Divide the gap between adjacent heads at its midpoint. This
            // also works when a distant actor stands beside a nearer one.
            if(c.person){
                let span=c.targetWidth;
                for(const other of this.contacts)if(other!==c)
                    span=Math.min(span,Math.max(1,Math.abs(c.projectedX-other.projectedX)-1));
                if(span!==c.span){
                    c.span=span;
                    c.el.style.setProperty('--body',span+'px');
                }
                const reach=c.below?y-c.head:Math.min(h-y-2,h*.37);
                if(c.reach!==reach){
                    c.reach=reach;
                    c.el.style.setProperty('--reach',reach+'px');
                }
            }
            const offset=c.projectedX-x;
            if(c.person&&offset!==c.offset){
                c.offset=offset;
                c.el.style.setProperty('--contact-offset',offset+'px');
            }
            if(c.x!==x){c.x=x;c.el.style.left=x+'px';}
            if(c.y!==y){
                c.y=y;c.el.style.top=y+'px';
            }
        }
    }
    draw=now=>{
        if(!this.scene?.isConnected||!this.room)return;
        if(!this.motion.matches)this.frame=requestAnimationFrame(this.draw);
        if(this.canvas.hidden || now-this.last<this.interval-1 && this.last)return;
        if(this.last&&(this.view?.transit||this.scene.closest('.is-hidden')||
            document.querySelector('#adventure-panel:not(.is-hidden),#map-panel:not(.is-hidden),#pause-panel:not(.is-hidden)'))){
            this.suspended=true;return;
        }
        if(this.last&&!this.suspended)this.elapsed+=Math.min(.15,(now-this.last)/1000);
        this.suspended=false;this.last=now;
        const hover=this.market?this.scene.querySelector('[data-market-point]:is(:hover,:focus-visible)')?.dataset.marketPoint
            :this.scene.querySelector('[data-person-id]:is(:hover,:focus-visible)')?.dataset.personId;
        this.pan+=(this.aim-this.pan)*.14;
        this.room.update?.(this.elapsed,hover,this.motion.matches?0:this.pan);
        if(this.hull){
            const {phase,elapsed,waitingArrival}=this.view;
            const departure=phase==='takeoff'||this.scene.classList.contains('is-launching');
            const f=this.motion.matches?0:waitingArrival?1:phase==='landing'?1-Math.min(1,elapsed/2600):
                departure?(phase==='takeoff'?Math.min(1,elapsed/1650):1):0;
            this.hull.position.copy(this.origin);
            if(this.room.flight)this.room.flight(f);
            else{
                this.hull.position.y+=this.length*(.48*Math.sin(f*1.57)+f*f);
                this.hull.visible=f<.98;
            }
        }
        this.renderer.info.reset();
        if(this.opus){
            this.traffic.update(this.elapsed,this.bar,this.room.display);
            this.renderer.setRenderTarget(this.target);
        }
        this.renderer.render(this.stage,this.camera);
        if(this.opus){
            this.renderer.setRenderTarget(null);
            this.renderer.render(this.resolve,this.resolveCamera);
        }
        this.project();
    };
    unmount(){
        cancelAnimationFrame(this.frame);
        this.resize.disconnect();
        this.scene?.removeEventListener('pointermove',this.move);
        this.scene?.removeEventListener('pointerleave',this.rest);
        this.scene?.classList.remove('helix-live');
        this.backdrop?.classList.remove('helix-inactive');
        this.canvas.remove();
        for(const c of this.controls??[])if(c.person||this.market)c.el.querySelector('.helix-body')?.remove();
        if(this.view)this.view.helixScene=false;
        // The hull shares geometry and paint with the exterior cinematic.
        this.ship?.removeFromParent();
        this.traffic.unmount();
        this.room?.dispose?.();
        const resources=new Set();
        this.stage?.traverse(node=>{
            if(node.geometry&&!node.isSprite)resources.add(node.geometry);
            if(node.material)for(const m of [].concat(node.material))resources.add(m);
        });
        for(const r of resources)r.dispose();
        this.backdrop=this.stage=this.camera=this.scene=this.room=this.view=this.ship=this.hull=this.contacts=this.rows=this.controls=null;
        if(this.roomKey)this.roomTimes.set(this.roomKey,this.elapsed);
        this.roomKey=null;
        this.elapsed=this.last=this.pan=this.aim=0;
    }
    dispose(){
        this.unmount();
        this.motion.removeEventListener('change',this.redraw);
        this.canvas.removeEventListener('webglcontextlost',this.lost);
        this.canvas.removeEventListener('webglcontextrestored',this.redraw);
        this.traffic.dispose();
        for(const volume of this.roomLights.values()){
            volume.warm.dispose();volume.cool.dispose();
        }
        this.roomLights.clear();
        this.target?.dispose();
        this.resolve?.geometry.dispose();
        this.resolve?.material.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
    }
}
