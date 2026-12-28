// One renderer for the three rooms of the active port. Keep the existing DOM controls and project
// their hit areas from the same world transforms that draw the set.
import * as T from 'three';
import {flightRenderSize,isAppleTouchDevice} from './render.js';
import {createPixelSceneTarget,createPixelResolveMaterial,bindPixelResolve,pixelTargetSamples} from './pixelResolve.js';
import {configureShaderDiagnostics,DockRendererSlot,prepareRenderScene} from './renderWork.js';
import {SPACE_EXPOSURE} from './spaceLighting.js';
import {carryScars} from './battleScars.js';
import {HelixTraffic,displayHull} from './helixTraffic.js';
import {loadPortBuilder} from './portRooms.js';
import {limitModelPrefetch} from './modelDelivery.js';

async function loadSets(port){
    if(port==='helix')return import('./opusHelix.js');
    const [{buildRoom},buildSetSteps]=await Promise.all([import('./dockRoom.js'),loadPortBuilder(port)]);
    return {roomSteps:params=>buildRoom(params,buildSetSteps)};
}

const selectors={
    commodities:'.market-pointer-commodities',equipment:'.market-pointer-equipment',shipyard:'.market-pointer-shipyard',
    ship:'.concourse-hover-ship',den:'.concourse-pointer-den, .market-pointer-den',bar:'.concourse-pointer-bar',market:'.concourse-pointer-market',
    services:'.concourse-pointer-services',missions:'.bar-pointer-missions',guilds:'.bar-pointer-guilds',
    keepsake:'[data-ui-command="keepsake"]',message:'[data-ui-command="bar-message"]'
};
const clamp=T.MathUtils.clamp;
const roomRenderer=new DockRendererSlot();
export class HelixRoom {
    constructor(port='helix',visit=0,barLevel,worldSeed,life){
        this.life=life;
        this.worldSeed=worldSeed;
        this.visit=visit;
        this.barLevel=barLevel;
        this.port=port;
        this.renderer=roomRenderer.acquire(()=>new T.WebGLRenderer({antialias:false,powerPreference:'low-power',stencil:false}));
        configureShaderDiagnostics(this.renderer);
        this.renderer.info.autoReset=false;
        this.traffic=new HelixTraffic();
        this.soundPoint=new T.Vector3();
        // Keep jobs and deliveries where the pilot left them until launch.
        this.rooms=new Map();
        this.pending=new Map();
        this.roomTimes=new Map();
        this.roomLights=new Map();
        this.roomTextures=new Map();
        this.canvas=this.renderer.domElement;
        this.canvas.className='helix-stage';
        this.canvas.setAttribute('aria-hidden','true');
        this.point=new T.Vector3();
        this.resize=new ResizeObserver(()=>{
            // The first notification follows the synchronous fit in mount.
            if(this.scene && (this.scene.clientWidth!==this.w || this.scene.clientHeight!==this.h))this.fit();
        });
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
    // Seek the active lane, for the light that must know where a route ends.
    passTraffic=t=>this.traffic.update(t,this.bar,this.room.display);
    // One resident set per destination, sharing the renderer and HDR target.
    // Keep no detached UI or input listeners in these entries.
    *createRoom(key,aspect,people,model,opus,sets,market){
        const stage=new T.Scene(),camera=new T.PerspectiveCamera(45,aspect,.1,10000);
        const ship=model?new T.Group():null,hull=model?displayHull(model):null;
        let length,origin;
        if(ship){
            // The pad copy shares paint, but needs its own camera-to-hull transform.
            carryScars(model,hull);
            ship.add(hull);
            const size=new T.Box3().setFromObject(hull).getSize(new T.Vector3());
            length=Math.max(size.x,size.y,size.z);
            origin=hull.position.clone();
        }
        const params={port:this.port,scene:stage,camera,room:key,marketSteps:market?.buildMarketSteps,
            people,ship,THREE:T,roomLights:this.roomLights,roomTextures:this.roomTextures,
            visit:this.visit,barLevel:this.barLevel,worldSeed:this.worldSeed,life:this.life};
        const room=opus?yield* sets.roomSteps(params):sets.createHelix(params);
        const lane=opus&&(this.port==='helix'||room.traffic)
            ?this.traffic.createLane(stage,key==='bar',key==='market',room.traffic,this.port,this.life):null;
        const entry={stage,camera,room,model,ship,hull,origin,length,lane,opus,people:people.join(',')};
        this.rooms.set(key,entry);
        return entry;
    }
    // Prepare the two neighbouring rooms in short slices. Only the active
    // room gets a frame loop. A click can take over a partial build at once.
    warmNeighbours(guests){
        if(!this.opus||this.warming)return;
        this.warming=true;
        const queue=(key,people,market)=>{
            if(this.disposed||this.rooms.has(key)||this.loading===key)return;
            const steps=this.createRoom(key,this.w/this.h,people,null,true,this.builders,market);
            this.pending.set(key,{people:people.join(','),steps});
            this.scheduleBuild();
        };
        queue('bar',guests());
        const connection=navigator.connection;
        if(!connection?.saveData&&!['slow-2g','2g'].includes(connection?.effectiveType)){
            if(this.port==='helix')import('./opusHelixMarket.js').then(m=>queue('market',[],m),()=>{});
            else queue('market',[]);
        }
    }
    inTransit(){
        return this.view && (this.view.transit || this.view.waitingArrival || this.view.phase!=='idle' ||
            this.scene.classList.contains('is-launching') || this.scene.classList.contains('is-arriving'));
    }
    async prepareNeighbour(key,entry){
        const {stage,camera}=entry;
        const shouldCancel=()=>this.disposed || this.rooms.get(key)!==entry || this.stage===stage ||
            this.renderer.getContext().isContextLost() || this.inTransit();
        if(shouldCancel())return;
        if(entry.lane){
            this.traffic.populateFromActiveLane(entry.lane);
            // Keep the room ready, but do not spend a metered connection
            // on a sale hull until its market actually opens.
            if (!limitModelPrefetch())
                await this.traffic.prepareDisplay(entry.lane,this.renderer);
            if(shouldCancel())return;
            this.traffic.update(0,key==='bar',entry.room.display,entry.lane);
        }
        // Submit textures and wait for links away from the first tap. The
        // mirror and geometry also need a real draw, without the screen resolve.
        if(!await prepareRenderScene(this.renderer,stage,camera,this.target,{shouldCancel}))return;
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(shouldCancel() || document.hidden)return;
        const old=this.renderer.getRenderTarget();
        try{
            this.renderer.setRenderTarget(this.target);
            this.renderer.render(stage,camera);
        }finally{this.renderer.setRenderTarget(old);}
    }
    scheduleBuild(){
        if(!this.pending.size||this.disposed||this.cancelBuild)return;
        const run=deadline=>{
            this.cancelBuild=null;
            if(this.disposed||this.renderer.getContext().isContextLost())return;
            if(this.inTransit() || document.hidden){
                const timer=setTimeout(()=>{this.cancelBuild=null;this.scheduleBuild();},200);
                this.cancelBuild=()=>clearTimeout(timer);
                return;
            }
            const end=performance.now()+Math.min(5,deadline?.timeRemaining()??5);
            const key=this.pending.keys().next().value;
            const job=this.pending.get(key);
            if(!job)return;
            try{
                do {
                    const result=job.steps.next();
                    if(result.done){
                        this.pending.delete(key);
                        this.prepareNeighbour(key,result.value).catch(error=>console.warn('Helix warmup failed',error));
                        break;
                    }
                }while(performance.now()<end);
            }catch(error){
                this.pending.delete(key);
                console.warn('Could not prepare Helix room',error);
            }
            this.scheduleBuild();
        };
        if(window.requestIdleCallback){
            const ticket=requestIdleCallback(run,{timeout:100});
            this.cancelBuild=()=>cancelIdleCallback(ticket);
        }else{
            const ticket=setTimeout(run,12);
            this.cancelBuild=()=>clearTimeout(ticket);
        }
    }
    releaseRoom(entry){
        // The hull and traffic share materials with their respective owners.
        entry.ship?.removeFromParent();
        entry.lane?.removeFromParent();
        entry.room.dispose?.();
        const resources=new Set();
        entry.stage.traverse(node=>{
            if(node.geometry&&!node.isSprite)resources.add(node.geometry);
            if(node.material)for(const m of [].concat(node.material))resources.add(m);
        });
        for(const r of resources)r.dispose();
    }
    async mount(scene,view){
        this.unmount();
        this.scene=scene;
        this.backdrop=scene.closest('#dock-screen').querySelector('.dock-backdrop');
        const isBar=scene.classList.contains('bar-scene');
        const people=[...scene.querySelectorAll('[data-person-id]')].map(e=>e.dataset.personId);
        const isMarket=scene.classList.contains('market-scene');
        const opus=this.port!=='helix'||isMarket||new URLSearchParams(location.search).get('helix')!=='astra';
        const key=isBar?'bar':isMarket?'market':'concourse';
        const model=key==='concourse'?view?.model:null;
        let entry=this.rooms.get(key);
        if(entry&&(entry.model!==model||entry.opus!==opus||entry.people!==people.join(','))){
            this.rooms.delete(key);
            this.releaseRoom(entry);
            entry=null;
        }
        if(!entry){
            const pending=this.pending.get(key);
            this.pending.delete(key);
            let steps=opus&&pending?.people===people.join(',')?pending.steps:null;
            if(!steps){
                this.loading=key;
                const [sets,market]=await Promise.all([
                    opus?loadSets(this.port):import('./helixSets.js'),
                    isMarket&&this.port==='helix'?import('./opusHelixMarket.js'):null
                ]);
                if(this.scene!==scene || !scene.isConnected)return;
                if(opus)this.builders=sets;
                steps=this.createRoom(key,scene.clientWidth/(scene.clientHeight||1),people,model,opus,sets,market);
            }
            let result;
            do {result=steps.next();} while(!result.done);
            entry=result.value;
        }
        if(entry.lane){
            await this.traffic.activate(entry.lane,this.renderer);
            if(this.scene!==scene||!scene.isConnected)return;
        }
        this.stage=entry.stage;this.camera=entry.camera;this.room=entry.room;
        this.ship=entry.ship;this.hull=entry.hull;this.origin=entry.origin;this.length=entry.length;
        if(model)this.view=view;
        this.roomKey=key;
        this.elapsed=this.roomTimes.get(key)??0;
        this.opus=opus;
        this.bar=isBar;
        this.market=isMarket;
        this.presentation=view?.flightPresentation;
        if(opus&&!this.target){
            const hdr=this.renderer.extensions.has('EXT_color_buffer_float');
            this.target=createPixelSceneTarget(1,1,hdr?pixelTargetSamples(this.renderer):0);
            if(!hdr)this.target.texture.type=T.UnsignedByteType;
            this.resolve=new T.Mesh(new T.PlaneGeometry(2,2),createPixelResolveMaterial());
            this.resolve.material.defines.HELIX_ROOM=1;
            this.resolveCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
        }
        this.controls=[];
        const prop=isBar && !!this.room.anchors.keepsake;
        if(isBar&&!prop)this.room.anchors.keepsake=this.room.anchors.message;
        if(!isBar)this.room.anchors.den??=isMarket?this.room.anchors.equipment:this.room.anchors.market;
        for(const [id,anchor] of Object.entries(this.room.anchors)){
            const contact=people.includes(id);
            const person=contact||id==='keepsake' && !!scene.querySelector('[data-keepsake-person]');
            const selector=contact?'[data-person-id="'+id+'"]':selectors[id];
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
                const below=person&&people.length>3&&(id==='lane-patron'||id==='stock-traffic'||id.startsWith('regular-'));
                el.classList.toggle('helix-below',below);
                const souvenir=id==='keepsake'&&prop&&!person;
                el.classList.toggle('on-prop',souvenir);
                const row=below?'visitors':person?'contacts':souvenir?'prop':isBar?'board':id==='den'?'den':'port';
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
            if(this.canvas.width!==width||this.canvas.height!==height)this.renderer.setSize(width,height,false);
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
        }
        // Batch the dimensions so laying out one label doesn't invalidate the next.
        for(const c of this.controls){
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
            c.top=Math.round(clamp(c.id==='den' ? .81*h : c.head,
                c.height*(c.person?1:.5)+4,h-c.height*.5-4));
            // The object has its own marker on the counter. Only floating
            // message labels need to be lifted above the entire row of heads.
            if(c.row==='prop')c.left=clamp(c.left,c.half,w-c.half);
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
        const moving=this.view?.phase==='takeoff'||this.view?.phase==='landing';
        const interval=moving?1000/30:this.interval;
        if(this.canvas.hidden || now-this.last<interval-1 && this.last)return;
        if(this.last&&(this.view?.transit||this.scene.closest('.is-hidden')||
            document.querySelector('#adventure-panel:not(.is-hidden),#map-panel:not(.is-hidden),#pause-panel:not(.is-hidden),#port-wire[open]'))){
            this.suspended=true;this.last=now;return;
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
            if(this.room.flight)this.room.flight(f,waitingArrival||phase==='landing');
            else{
                this.hull.position.y+=this.length*(.48*Math.sin(f*1.57)+f*f);
                this.hull.visible=f<.98;
            }
        }
        this.renderer.info.reset();
        if(this.opus){
            if(this.traffic.lane){
                const loading=document.getElementById('loading-screen');
                this.traffic.admitTraffic(this.camera,this.view?.waitingArrival||
                    (loading&&!loading.classList.contains('is-hidden')));
                this.traffic.update(this.elapsed,this.bar,this.room.display);
            }
            this.room.wash?.(this.traffic.lane,this.passTraffic);
            this.renderer.setRenderTarget(this.target);
        }
        this.renderer.render(this.stage,this.camera);
        if(this.opus){
            this.renderer.setRenderTarget(null);
            this.renderer.render(this.resolve,this.resolveCamera);
        }
        // Trigger only on a loaded ship crossing the window, never while
        // preparing another room behind the scenes or wrapping a flight path.
        if(this.opus&&!this.bar&&this.traffic.lane){
            for(const craft of this.traffic.lane.children){
                if(!craft.visible||!craft.children.length||craft===this.traffic.lane.showroom)continue;
                const point=this.soundPoint.setFromMatrixPosition(craft.matrixWorld).project(this.camera);
                const x=point.x, last=craft.userData.screenX;
                if(Math.abs(x)<.1&&Math.abs(point.y)<1&&Math.abs(point.z)<1&&last*x<=0&&Math.abs(last-x)<.12)
                    this.flyby={at:this.elapsed,pan:x>last?-.42:.42};
                craft.userData.screenX=x;
            }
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
        this.traffic.lane=null;
        this.backdrop=this.stage=this.camera=this.scene=this.room=this.view=this.ship=this.hull=this.contacts=this.rows=this.controls=null;
        if(this.roomKey)this.roomTimes.set(this.roomKey,this.elapsed);
        this.flyby=undefined;
        this.roomKey=this.loading=null;
        this.elapsed=this.last=this.pan=this.aim=0;
    }
    dispose(){
        if(this.disposed)return;
        this.disposed=true;
        this.cancelBuild?.();
        this.pending.clear();
        this.unmount();
        this.motion.removeEventListener('change',this.redraw);
        this.canvas.removeEventListener('webglcontextlost',this.lost);
        this.canvas.removeEventListener('webglcontextrestored',this.redraw);
        for(const entry of this.rooms.values())this.releaseRoom(entry);
        this.rooms.clear();
        this.traffic.dispose();
        for(const {warm,cool,opening} of this.roomLights.values()){
            warm.dispose();cool.dispose();opening?.texture?.dispose();
        }
        this.roomLights.clear();
        for(const texture of this.roomTextures.values())texture.dispose();
        this.roomTextures.clear();
        this.target?.dispose();
        this.resolve?.geometry.dispose();
        this.resolve?.material.dispose();
        roomRenderer.release(this.renderer);
    }
}
