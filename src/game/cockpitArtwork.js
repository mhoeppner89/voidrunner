// Shared, static cockpit frame and anchored three-pose pilot rig.
import {STARTER_COCKPIT,getCockpitDefinition,cockpitLayout,cockpitApertureClip} from './cockpitDefinitions.js';
export {STARTER_COCKPIT,hasPaintedCockpit,paintedCockpitAssets} from './cockpitDefinitions.js';
import {getLanguage, t} from './i18n.js';
import {CockpitDamageView} from './cockpitDamageView.js';
const HOLD_MS = 300;
const LOCK_LABELS = {
    off: 'Missile lock warning clear', acquiring: 'Enemy acquiring missile lock',
    locked: 'Enemy missile lock', missile: 'Missile tracking your ship',
};
const NS='http://www.w3.org/2000/svg';
let clipSequence=0;
const svg=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;};
const SCREENS={own:'.cockpit-screen-own',radar:'.cockpit-screen-radar',target:'.cockpit-screen-target'};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export class PaintedCockpit {
    active=false;dirty=true;placed=new Map();pose={x:0,y:0};engaged={};frameIndex=-1;angle=NaN;
    constructor(root,{touch,toggleTransponder}={}){this.root=root;this.touchOverride=touch;this.toggleTransponder=toggleTransponder;this.alphaResources=new Map();}
    remember(el,properties){
        if(!el)return;
        let previous=this.placed.get(el);if(!previous){previous=new Map();this.placed.set(el,previous);}
        for(const key of properties)if(!previous.has(key))previous.set(key,[el.style.getPropertyValue(key),el.style.getPropertyPriority(key)]);
    }
    style(el,values){this.remember(el,Object.keys(values));for(const [key,value]of Object.entries(values))el.style.setProperty(key,value);}
    ensureDom(){
        if(this.frame?.isConnected)return;
        const instruments=this.root.querySelector('.cockpit-instruments');
        this.frame=new Image();this.frame.className='painted-cockpit-frame';this.frame.alt='';this.frame.draggable=false;this.frame.setAttribute('aria-hidden','true');
        this.forwardHull=new Image();this.forwardHull.className='painted-cockpit-forward-hull';this.forwardHull.alt='';this.forwardHull.draggable=false;this.forwardHull.setAttribute('aria-hidden','true');this.forwardHull.hidden=true;
        this.sunWash=document.createElement('canvas');
        this.flashWash=document.createElement('canvas');
        for(const layer of [this.sunWash,this.flashWash]){
            layer.className='cockpit-wash';
            layer.width=742;layer.height=340;
            layer.setAttribute('aria-hidden','true');
        }
        instruments.prepend(this.forwardHull,this.frame,this.sunWash,this.flashWash);
        this.damage=new CockpitDamageView(instruments,this.frame,this.forwardHull);
        this.lamp = document.createElement('span');
        this.lamp.className = 'painted-lock dash-face';
        this.lamp.setAttribute('role', 'img');
        this.lamp.innerHTML = '<b><span>LOCK</span><span class="missile-legend">MSL</span></b>';
        this.switch = document.createElement('button');
        this.switch.type = 'button';
        this.switch.className = 'painted-xpdr';
        this.switch.innerHTML = '<span class="dash-face"><b>XPDR</b></span>';
        this.switch.style.setProperty('--hold-time', HOLD_MS + 'ms');
        instruments.append(this.lamp, this.switch);
        this.bindSwitch();
        this.setHardware('off', true, true, true);
        this.damageHullMask=svg('image',{class:'canopy-hull-mask',width:1000,height:1000,preserveAspectRatio:'none',filter:'url(#canopy-opaque)'});
        this.root.querySelector('#canopy-damage-mask')?.append(this.damageHullMask);
        this.clipId=`painted-apertures-${++clipSequence}`;
        const definitions=svg('svg',{'aria-hidden':'true',width:0,height:0});
        definitions.style.position='absolute';definitions.style.pointerEvents='none';
        const clip=svg('clipPath',{id:this.clipId,clipPathUnits:'objectBoundingBox'});
        this.aperturePath=svg('path',{'clip-rule':'evenodd','fill-rule':'evenodd'});
        clip.append(this.aperturePath);definitions.append(clip);instruments.prepend(definitions);
        this.handLayer=document.createElement('div');this.handLayer.className='painted-hand-layer';instruments.append(this.handLayer);
        this.mount=svg('svg',{class:'painted-stick-mount','aria-hidden':'true',preserveAspectRatio:'none'});this.handLayer.append(this.mount);
        // WebKit fetches even hidden SVG images. Set both URLs in ensurePainting.
        this.mountImage=svg('image',{preserveAspectRatio:'none'});this.mount.append(this.mountImage);
        this.hand=svg('svg',{class:'painted-pilot-hand',viewBox:'0 0 320 240','aria-hidden':'true'});this.handLayer.append(this.hand);
        this.rig=svg('g',{class:'painted-hand-rig'});this.hand.append(this.rig);
        this.poseLayer=svg('g',{class:'painted-hand-pose'});this.rig.append(this.poseLayer);
        this.crop=svg('svg',{overflow:'hidden',preserveAspectRatio:'none',width:724,height:724});this.poseLayer.append(this.crop);
        this.handImage=svg('image',{preserveAspectRatio:'none'});this.crop.append(this.handImage);
    }
    bindSwitch() {
        const button = this.switch;
        const inside = event => {
            const b = this.hold?.bounds;
            return b && event.clientX >= b.left && event.clientX < b.right
                && event.clientY >= b.top && event.clientY < b.bottom;
        };
        button.addEventListener('pointerdown', event => {
            if (this.hold || event.button !== 0 || button.disabled) return;
            event.preventDefault();
            this.hold = {id:event.pointerId, start:event.timeStamp, bounds:button.getBoundingClientRect()};
            if (!inside(event)) { this.endHold(); return; }
            button.setPointerCapture(event.pointerId);
            button.classList.add('holding');
        });
        button.addEventListener('pointermove', event => {
            if (this.hold?.id !== event.pointerId || this.hold.cancelled || inside(event)) return;
            // Keep capture until release. Otherwise the monitor under a sliding
            // thumb would receive the pointerup and open its menu or hyperdrive.
            this.cancelHold();
        });
        button.addEventListener('pointerup', event => {
            event.preventDefault();
            event.stopPropagation();
            if (this.hold?.id !== event.pointerId) return;
            const flip = !this.hold.cancelled && inside(event) && event.timeStamp - this.hold.start >= HOLD_MS;
            this.endHold();
            if (flip) this.toggleTransponder?.();
        });
        for (const type of ['pointercancel','lostpointercapture']) button.addEventListener(type, event => {
            if (this.hold?.id === event.pointerId) this.endHold();
        });
        button.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            // Let the button generate its native click, and keep Space out of flight input.
            event.stopPropagation();
            if (event.repeat) event.preventDefault();
        });
        button.addEventListener('click', event => {
            event.stopPropagation();
            // Native keyboard and assistive-technology activation.
            if (event.detail === 0 && !button.disabled) this.toggleTransponder?.();
        });
        button.addEventListener('contextmenu', event => event.preventDefault());
        window.addEventListener('blur', () => this.endHold());
    }
    cancelHold() {
        this.hold.cancelled = true;
        this.switch.classList.remove('holding');
    }
    endHold() {
        if (!this.hold) return;
        const {id} = this.hold;
        this.hold = undefined;
        this.switch.classList.remove('holding');
        if (this.switch.hasPointerCapture(id)) this.switch.releasePointerCapture(id);
    }
    setHardware(state, broadcasting, showSwitch, enabled) {
        if (!this.active || !this.lamp) return;
        const language = getLanguage(), translated = this.hardwareLanguage !== language;
        this.hardwareLanguage = language;
        if (this.lockState !== state || translated) {
            this.lockState = state;
            this.lamp.dataset.state = state;
            this.lamp.setAttribute('aria-label', t(LOCK_LABELS[state]));
        }
        if (this.broadcasting !== broadcasting || translated) {
            this.broadcasting = broadcasting;
            this.switch.setAttribute('aria-pressed', String(broadcasting));
            this.switch.setAttribute('aria-label', t('Transponder. Hold and release to switch.'));
        }
        if (this.switch.hidden === showSwitch) this.switch.hidden = !showSwitch;
        const disabled = !showSwitch || !enabled;
        if (this.switch.disabled !== disabled) this.switch.disabled = disabled;
        if (disabled) this.endHold();
    }
    ensurePainting(){
        const shell=this.pendingPainting;
        if(!shell||!this.active)return this.ready;
        this.pendingPainting=undefined;
        this.root.querySelector('.canopy-art-mask')?.setAttribute('href',shell);
        this.frame.src=shell;
        const hull=this.definition.forwardHull;this.forwardHull.hidden=!hull;
        if(hull){this.forwardHull.src=hull;this.damageHullMask.setAttribute('href',hull);this.damageHullMask.style.display='';}
        else{this.forwardHull.removeAttribute('src');this.damageHullMask.removeAttribute('href');this.damageHullMask.style.display='none';}
        this.mountImage.setAttribute('href',this.definition.stickBase.path);
        for(const [key,value]of Object.entries({href:this.definition.hand,width:this.definition.strip.width,height:this.definition.strip.height}))this.handImage.setAttribute(key,value);
        const generation=++this.assetGeneration;
        const definition=this.definition;
        this.ready=Promise.all([
            this.frame.decode(),this.alphaResource(shell,371,170),
            this.alphaResource(definition.hand,543,181),
            this.alphaResource(definition.stickBase.path,543,181),
            ...(hull?[this.forwardHull.decode(),this.alphaResource(hull,371,170)]:[]),
        ]).then(([,frameAlpha,handAlpha,baseAlpha,,hullAlpha])=>{
            if(generation!==this.assetGeneration)return;
            // Merge once on load. HUD hit tests use the cached union, never a
            // canvas readback or image decode in the flight loop.
            this.hullAlpha=hullAlpha;this.alpha=frameAlpha;
            if(hullAlpha){this.alpha=new Uint8Array(frameAlpha.length);for(let i=0;i<this.alpha.length;i++)this.alpha[i]=Math.max(frameAlpha[i],hullAlpha[i]);}
            this.handAlpha=handAlpha;this.baseAlpha=baseAlpha;this.dirty=true;
            // Cracks stop at the frame and at any exterior armour layer.
            if(!this.interior?.current?.userData.damageModel)this.damage.setAlpha(this.interior?.mask??this.alpha);
            this.prepareLightMask();
        }).catch(error=>{if(generation!==this.assetGeneration)return;this.loadError=String(error);console.error('Cockpit artwork could not load',error);});
        return this.ready;
    }
    // Cache the metal highlights once per painting. The original, full-size
    // alpha cuts out the canopy and glass even on thin diagonal supports.
    prepareLightMask(){
        const mask=this.lightMask??=document.createElement('canvas');
        mask.width=this.sunWash.width;mask.height=this.sunWash.height;
        const ctx=mask.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(this.frame,0,0,mask.width,mask.height);
        const image=ctx.getImageData(0,0,mask.width,mask.height),p=image.data;
        for(let i=0;i<p.length;i+=4){
            // Amber and cyan telltales are lamps, even in a planetary shadow.
            if(p[i+1]>105 && (p[i]>175 && p[i]>1.6*p[i+2] || p[i+2]>175 && p[i+2]>1.7*p[i])){
                p[i+3]=0;
                continue;
            }
            const luma=(p[i]+2*p[i+1]+p[i+2])/1020;
            p[i+3]*=Math.min(1,.17+1.65*luma);
        }
        ctx.putImageData(image,0,0);
        for(const layer of [this.sunWash,this.flashWash]){
            layer.style.maskImage=`url("${this.frame.src}")`;
            layer.style.clipPath=this.frame.style.clipPath;
        }
        this.sunWash.getContext('2d').clearRect(0,0,this.sunWash.width,this.sunWash.height);
        this.sunWash.style.opacity='1';
        this.sunLevel=undefined;
        this.localWashes=[{},{},{}];
        this.lightReady=true;
    }
    washGradient(ctx,x,y,radius,color,opacity){
        const {width:w,height:h}=ctx.canvas;
        const gradient=ctx.createRadialGradient(x*w,y*h,0,x*w,y*h,radius*w);
        gradient.addColorStop(0,color);
        gradient.addColorStop(1,'transparent');
        ctx.globalAlpha=opacity;
        ctx.fillStyle=gradient;
        ctx.fillRect(0,0,w,h);
        ctx.globalAlpha=1;
    }
    maskWash(ctx){
        ctx.globalCompositeOperation='destination-in';
        ctx.drawImage(this.lightMask,0,0);
    }
    paintWash(layer,x,y,radius,color,opacity=1){
        const ctx=layer.getContext('2d');
        ctx.globalCompositeOperation='copy';
        this.washGradient(ctx,x,y,radius,color,opacity);
        this.maskWash(ctx);
    }
    updateWash(slot,source){
        const state=this.localWashes[slot],level=source?.level??0;
        if(level===state.level && (!level ||
            (state.x===source.x && state.y===source.y && state.color===source.color)))return false;
        state.level=level;
        if(level){
            state.x=source.x;
            state.y=source.y;
            state.color=source.color;
        }
        return true;
    }
    flashLight(kind,x=0,y=0,strength=1){
        if(this.interior)return this.interior.flash(kind,x,y,strength);
        if(!this.active||!this.lightReady||this.root.dataset.reducedDamage==='true')return;
        const blast=kind==='blast',jump=kind==='jump';
        const cx=jump?.5:.5+.37*x,cy=jump?.12:blast?.72-.2*y:.47-.32*y;
        this.paintWash(this.flashWash,cx,cy,jump?.72:blast?.60:.42,blast?'#ffad50':jump?'#71dfff':'#54baff');
        this.lightPulse?.cancel();
        const peak=clamp(strength,0,1)*(jump?.58:.93);
        this.lightPulse=this.flashWash.animate([{opacity:peak},{opacity:peak*.56,offset:.29},{opacity:0}],
            {duration:jump?680:blast?520:300,easing:'ease-out'});
    }
    // Changing CSS opacity on the masked canvas stalls mobile WebKit. Keep
    // the layer stable and paint intensity into the same gradient as bearing.
    sunlight(view,enabled){
        if(this.interior)return;
        if(!this.active||!this.lightReady)return;
        const dir=view.sunDirection,m=view.camera?.matrixWorldInverse?.elements;
        const facing=enabled&&m&&dir ? -(m[2]*dir.x+m[6]*dir.y+m[10]*dir.z) : 0;
        const local=view.flightLighting && !view.reducedHyperdriveMotion && this.root.dataset.reducedDamage!=='true'
            ? view.flightLighting.sampleCockpit(view):undefined;
        const day=local?.daylight??1;
        const level=Math.round(clamp((facing-.54)*2.2,0,1)*12*day);
        const shade=Math.round((1-day)*16);
        const x=level?Math.round((m[0]*dir.x+m[4]*dir.y+m[8]*dir.z)*9):0;
        const y=level?Math.round((m[1]*dir.x+m[5]*dir.y+m[9]*dir.z)*9):0;
        let changed=this.updateWash(0,local?.bounce);
        changed=this.updateWash(1,local?.traffic)||changed;
        changed=this.updateWash(2,local?.blast)||changed;
        if(!changed && level===this.sunLevel && shade===this.shade && this.sunX===x && this.sunY===y && this.sunSystem===view.systemId)return;
        this.sunX=x;this.sunY=y;this.sunSystem=view.systemId;
        this.sunLevel=level;this.shade=shade;
        // A single composite and the existing metal mask keep glass, HUD
        // text and instrument apertures clear, even under several sources.
        const layer=this.sunWash,ctx=layer.getContext('2d');
        ctx.clearRect(0,0,layer.width,layer.height);
        ctx.globalCompositeOperation='source-over';
        if(shade){
            ctx.fillStyle='#020b24';
            ctx.globalAlpha=shade*.047;
            ctx.fillRect(0,0,layer.width,layer.height);
            ctx.globalAlpha=1;
        }
        if(level)this.washGradient(ctx,.5+x*.067,.21-y*.065,.56,view.sunLight.color.getStyle(),level*.028);
        for(let i=0;i<3;i++){
            const light=this.localWashes[i];
            if(light.level)this.washGradient(ctx,.5+light.x*.0625,.53-light.y*.059,
                i===0?.73:.51,light.color,light.level*(i===0?.036:.047));
        }
        if(shade||level||this.localWashes.some(light=>light.level))this.maskWash(ctx);
    }
    alphaResource(path,width,height){
        const key=`${path}:${width}:${height}`;
        if(this.alphaResources.has(key))return this.alphaResources.get(key);
        const source=new Image();source.src=path;
        // Shared hand/base maps survive hull switches. All decoding/readback
        // happens once per resource, never while animating a pose.
        const pending=source.decode().then(()=>{
            const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,width,height);
            const pixels=ctx.getImageData(0,0,width,height).data,alpha=new Uint8Array(width*height);
            for(let i=0;i<alpha.length;i++)alpha[i]=pixels[i*4+3];return alpha;
        }).catch(error=>{this.alphaResources.delete(key);throw error;});
        this.alphaResources.set(key,pending);return pending;
    }
    activate(shipId,{review=false,shell,deferPaint=false}={}){
        if(this.active&&this.shipId===shipId)return;
        const definition=getCockpitDefinition(shipId,{review});
        if(!definition||!(shell??definition.shell))throw new Error(`Cockpit is not approved for flight: ${shipId}`);
        if(this.active)this.deactivate();
        this.definition=definition;this.shipId=shipId;this.active=true;this.root.dataset.cockpitPaint=shipId;
        this.ensureDom();this.assetGeneration??=0;this.loadError=undefined;this.alpha=this.handAlpha=this.baseAlpha=this.hullAlpha=undefined;
        this.aperturePath.setAttribute('d',cockpitApertureClip(definition));
        this.frame.style.clipPath=definition.apertureClip?`url(#${this.clipId})`:'none';
        this.pendingPainting=shell??definition.shell;
        if(deferPaint){
            // The mesh supplies the canopy mask, lighting and hands. Keep
            // their painted equivalents cold until an actual fallback.
            this.ready=undefined;
            this.frame.removeAttribute('src');
            this.forwardHull.removeAttribute('src');
            this.mountImage.removeAttribute('href');
            this.handImage.removeAttribute('href');
            this.damageHullMask.removeAttribute('href');
            this.root.querySelector('.canopy-art-mask')?.removeAttribute('href');
            for(const layer of [this.sunWash,this.flashWash])layer.style.maskImage='';
        }else this.ensurePainting();
        this.style(this.root,{'--cockpit-shift-x':'0px','--cockpit-shift-y':'0px','--cockpit-roll':'0deg','--cockpit-zoom':'1'});
        this.root.querySelector('.canopy-aperture')?.setAttribute('points','0,0 1000,0 1000,1000 0,1000');
        const stick=this.root.querySelector('[data-touch-stick]');this.oldOrigin=stick.dataset.origin;stick.dataset.origin='touch';
        this.damage.activate(definition.id,definition);
        this.frameIndex=-1;this.angle=NaN;this.pose.x=this.pose.y=0;this.invalidate();
    }
    deactivate(){
        if(!this.active)return;this.interior?.hide();this.endHold();this.active=false;delete this.root.dataset.cockpitPaint;delete this.root.dataset.cockpitTouch;
        this.assetGeneration++;
        this.pendingPainting=undefined;
        for(const [el,values]of this.placed)for(const [key,[value,priority]]of values){if(value)el.style.setProperty(key,value,priority);else el.style.removeProperty(key);}this.placed.clear();
        const stick=this.root.querySelector('[data-touch-stick]');if(this.oldOrigin===undefined)delete stick.dataset.origin;else stick.dataset.origin=this.oldOrigin;
        for(const el of this.root.querySelectorAll('.touch-right,[data-touch-throttle]'))el.inert=false;
        for(const key of Object.keys(this.engaged))this.root.querySelector(key)?.classList.remove('is-engaged');this.engaged={};
        this.forwardHull.hidden=true;this.damageHullMask.style.display='none';this.damage.deactivate();
        this.lightPulse?.cancel();this.lightReady=false;
        this.sunSystem=this.sunLevel=undefined;
        this.sunWash.style.opacity='0';
        this.layout=undefined;this.dirty=true;
    }
    setRoofLegends(legends){
        if(this.roofLegends===legends)return;
        this.roofLegends=legends;
        this.roofPrint?.remove();
        if(!legends?.length)return;
        // All the mounts fit in the upper quarter of the fixed cockpit.
        // Let the browser rasterize the ink at the device pixel density.
        const sheet=this.roofPrint=svg('svg',{class:'roof-print',viewBox:'0 0 1851 212.5',
            preserveAspectRatio:'none','aria-hidden':'true','fill-rule':'evenodd'});
        for(const {text,transform,advance,letters} of legends){
            const plate=svg('g',{transform,'data-legend':text});
            letters.forEach((d,i)=>plate.append(svg('path',{d,transform:`translate(${i*advance} 0)`})));
            sheet.append(plate);
        }
        this.frame.after(sheet);
    }
    invalidate(){this.dirty=true;}
    relayout(){
        if(!this.active)return false;
        const hud=this.root.querySelector('#hud'),origin=hud.getBoundingClientRect();if(origin.width<2||origin.height<2)return false;
        const W=hud.clientWidth,H=hud.clientHeight,sx=origin.width/W,sy=origin.height/H;
        const rect=selector=>{const r=this.root.querySelector(selector).getBoundingClientRect();return {x:(r.x-origin.x)/sx,y:(r.y-origin.y)/sy,width:r.width/sx,height:r.height/sy,bottom:(r.bottom-origin.y)/sy,right:(r.right-origin.x)/sx};};
        const stick=this.root.querySelector('[data-touch-stick]');this.remember(stick,['width','height','translate']);
        for(const k of ['width','height','translate'])stick.style.removeProperty(k);
        const baseline=rect('[data-touch-stick]'),corners=rect('.hud-corner-buttons');
        // All modelled display cassettes share the same manufactured glass.
        // Painted frames keep their individually measured cut-outs.
        const layout=this.interior?STARTER_COCKPIT:this.definition;
        const {monitors,hardware:paintedHardware,hyper,stickSize,stickTranslate,bleed}=cockpitLayout(layout,W,H,{jumpHeight:rect('#hyperdrive-card').height,baseline,corners});
        const hardware=this.interior?.current?.userData.layoutHardware?.(W,H)??paintedHardware;
        this.setRoofLegends(hardware.legends);
        // On short viewports the bottom of the sight can land on the drive
        // legend. Limit both sides equally without moving the firing centre.
        this.style(this.root,{'--sight-clearance':Math.max(44,2*hyper.y-H-12)+'px'});
        const place = (el, r) => this.style(el, {left:r.x+'px', top:r.y+'px', width:r.width+'px', height:r.height+'px'});
        if (this.hold && (W !== this.layout?.width || H !== this.layout?.height
            || origin.left !== this.layout?.left || origin.top !== this.layout?.top)) this.cancelHold();
        place(this.lamp, hardware.lock);
        this.style(this.lamp, {transform:hardware.lock.transform??''});
        place(this.switch, hardware.hit);
        this.style(this.switch.firstElementChild, {left:(hardware.xpdr.x-hardware.hit.x)+'px',
            bottom:(hardware.hit.y+hardware.hit.height-hardware.xpdr.y-hardware.xpdr.height)+'px',
            transform:hardware.xpdr.transform??'',
            width:hardware.xpdr.width+'px', height:hardware.xpdr.height+'px'});
        for(const [id,q]of Object.entries(monitors)){
            const inset=layout.screenInsets?.[id],px=(inset?.x??0)/layout.width*W,py=(inset?.y??0)/layout.height*H;
            const bottom=(inset?.bottom??inset?.y??0)/layout.height*H;
            // Compact content can opt into its physical monitor's query units,
            // rather than inheriting viewport-sized cargo text on phones.
            if(this.definition.screenInsets?.[id]?.container && !inset?.container){
                this.style(this.root.querySelector(SCREENS[id]),{'container-type':''});
                if(id==='target')this.style(this.root.querySelector('#screen-target-readout'),{'font-size':''});
            }
            if(inset?.container){
                this.style(this.root.querySelector(SCREENS[id]),{'container-type':'size'});
                if(id==='target')this.style(this.root.querySelector('#screen-target-readout'),{'font-size':'clamp(9px, 7cqw, 14px)'});
            }
            this.style(this.root.querySelector(SCREENS[id]),{transform:hardware.screens?.[id]??'',left:`${q.x-bleed}px`,top:`${q.y-bleed}px`,width:`${q.width+bleed*2}px`,height:`${q.height+bleed*2}px`,padding:`${bleed+py}px ${bleed+px}px ${bleed+bottom}px`,'min-height':'0','min-width':'0'});
        }
        this.style(this.root.querySelector('#hyperdrive-card'),{left:`${hyper.x}px`,top:`${hyper.y}px`,bottom:'auto',width:`${hyper.width}px`,transform:'none',translate:'none'});
        const touch=this.touchOverride?.()??(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches);this.root.dataset.cockpitTouch=String(touch);
        // Fill the touch area from the safe edge to the original inner edge.
        // The hand and its socket stay centred on the physical stick.
        const offset=touch?0:Math.max(0,stickTranslate);
        const activeWidth=Math.max(58,stickSize+stickTranslate-offset);
        this.style(stick,{width:`${activeWidth}px`,height:`${stickSize}px`,translate:`${offset}px 0`});
        for(const el of this.root.querySelectorAll('.touch-right,[data-touch-throttle]'))el.inert=!touch;
        this.style(this.root,{'--painted-top':`${corners.y}px`,'--painted-top-height':`${corners.height}px`});
        const wing=rect('#hud-wing-tactics'),rightLimit=wing.width?wing.x-12:W-84;
        this.style(this.root,{
            '--painted-comms-max':`${Math.max(120,2*Math.min(W/2-corners.right-12,rightLimit-W/2))}px`,
            '--objective-left':`${corners.right+8}px`,
            '--radio-inset':`${wing.width?W-rightLimit:0}px`,
        });
        this.style(this.root,{'--throttle-clearance':Math.max(0,W-monitors.target.x-monitors.target.width-bleed-4)+'px'});
        const area=rect('[data-touch-stick]'),vw=stickSize*.92,vh=vw*.75;
        const hand={x:baseline.x+stickTranslate+stickSize*.5-vw*.5+(this.definition.handOffsetX??0)/this.definition.width*W,y:H-vh*.96,width:vw,height:vh};
        const handTop=Math.max(0,Math.floor(hand.y-6)),handWidth=Math.ceil(monitors.own.x),handHeight=H-handTop;
        Object.assign(this.handLayer.style,{left:'0px',top:`${handTop}px`,width:`${handWidth}px`,height:`${handHeight}px`});
        Object.assign(this.hand.style,{left:`${hand.x}px`,top:`${hand.y-handTop}px`,width:`${vw}px`,height:`${vh}px`});
        const cx=hand.x+vw*175/320,cy=hand.y+vh*190/240,base=this.definition.stickBase;
        const baseScale=vw/320*base.renderWidth/base.bounds.width;
        const mount={x:cx-(base.socket[0]-base.bounds.x)*baseScale,y:cy-(base.socket[1]-base.bounds.y)*baseScale,width:base.bounds.width*baseScale,height:base.bounds.height*baseScale,scale:baseScale};
        this.mount.setAttribute('viewBox',`0 ${handTop} ${handWidth} ${handHeight}`);
        for(const [key,value]of Object.entries({x:cx-base.socket[0]*baseScale,y:cy-base.socket[1]*baseScale,width:base.width*baseScale,height:base.height*baseScale}))this.mountImage.setAttribute(key,value);
        const blockers=[...Object.values(monitors).map(q=>({x:q.x-bleed,y:q.y-bleed,width:q.width+bleed*2,height:q.height+bleed*2})),hyper];
        if(touch)for(const sel of ['#touch-fire','#touch-missile','#touch-launcher-cycle','.touch-boost-right','#touch-device'])blockers.push(rect(sel));
        const bankInset=touch?W-rect('.touch-right').x+44:0;
        this.layout={bankInset,width:W,height:H,left:origin.left,top:origin.top,monitors,hardware,hyper,hand,mount,stick:area,touch,blockers};
        this.dirty=false;return true;
    }
    showPose(yaw,pitch){
        const index=pitch<-.33?0:pitch>.33?2:1;
        if(index!==this.frameIndex){this.frameIndex=index;const f=this.definition.strip.frames[index],s=this.definition.strip.renderWidth/this.definition.strip.frameWidth;
            this.crop.setAttribute('width',this.definition.strip.frameWidth);this.crop.setAttribute('height',this.definition.strip.height);this.crop.setAttribute('viewBox',`${f.x} 0 ${this.definition.strip.frameWidth} ${this.definition.strip.height}`);this.poseLayer.setAttribute('transform',`translate(${175-f.pivot[0]*s} ${190-f.pivot[1]*s}) scale(${s})`);this.rig.dataset.pitchPose=String(index);}
        const angle=Math.round(clamp(yaw,-1,1)*22)/2;if(angle!==this.angle){this.angle=angle;this.cos=Math.cos(angle*Math.PI/180);this.sin=Math.sin(angle*Math.PI/180);this.rig.setAttribute('transform',`rotate(${angle} 175 190)`);}
    }
    update(dt,actions={}){
        if(!this.active)return;if(this.dirty&&!this.relayout())return;
        const yaw=actions.yaw||0,pitch=actions.pitch||0;
        if(this.interior){
            // The physical stick already eases towards the pilot's input.
            // A second pass here made the glove trail the player's thumb.
            if(dt>0){this.pose.x=yaw;this.pose.y=pitch;this.triggerHeld=!!actions.fire;}
        }else{
            const a=1-Math.exp(-16*clamp(dt||0,0,.1));
            this.pose.x+=(yaw-this.pose.x)*a;
            this.pose.y+=(pitch-this.pose.y)*a;
            this.showPose(this.pose.x,this.pose.y);
        }
        this.setEngaged('#touch-fire',Boolean(actions.fire));this.setEngaged('.touch-boost-right',Boolean(actions.afterburner));
        // The renderer publishes the hull stage on the shell; the damage view
        // only draws when that stage, its cracks or the layout change.
        this.damage.update(Number(this.root.dataset.damageStage)||0,this.root.dataset.reducedDamage==='true',this.layout.width,this.layout.height,performance.now());
    }
    // A hull hit in ship-local axes: sparks on that side and its next crack.
    damageHit(x,y,z,strength){if(this.active)this.damage.hit(x,y,z,strength);}
    setEngaged(selector,on){if(this.engaged[selector]===on)return;this.engaged[selector]=on;this.root.querySelector(selector)?.classList.toggle('is-engaged',on);}
    pointVisible(x,y){
        const L=this.layout;if(!L)return true;x-=L.left;y-=L.top;
        if(x<0||y<0||x>=L.width||y>=L.height)return true;
        for(const b of L.blockers)if(x>=b.x&&x<=b.x+b.width&&y>=b.y&&y<=b.y+b.height)return false;
        if(this.interior?.mask)return this.interior.mask[Math.floor(y/L.height*170)*371+Math.floor(x/L.width*371)]<40;
        const m=L.mount;
        if(this.baseAlpha&&x>=m.x&&x<m.x+m.width&&y>=m.y&&y<m.y+m.height){
            const b=this.definition.stickBase.bounds,bx=(x-m.x)/m.scale+b.x,by=(y-m.y)/m.scale+b.y;
            if(this.baseAlpha[Math.floor(by/4)*543+Math.floor(bx/4)]>=40)return false;
        }
        if(this.handAlpha&&this.frameIndex>=0&&x<L.monitors.own.x&&y>L.height*.55){
            const dx=(x-L.hand.x)/L.hand.width*320-175,dy=(y-L.hand.y)/L.hand.height*240-190;
            const f=this.definition.strip.frames[this.frameIndex],s=this.definition.strip.renderWidth/this.definition.strip.frameWidth;
            const hx=(dx*this.cos+dy*this.sin)/s+f.pivot[0],hy=(-dx*this.sin+dy*this.cos)/s+f.pivot[1];
            if(hx>=0&&hx<this.definition.strip.frameWidth&&hy>=0&&hy<this.definition.strip.height&&this.handAlpha[Math.floor(hy/4)*543+f.x/4+Math.floor(hx/4)]>=40)return false;
        }
        if(!this.alpha)return true;
        return this.alpha[Math.floor(y/L.height*170)*371+Math.floor(x/L.width*371)]<40;
    }
}
