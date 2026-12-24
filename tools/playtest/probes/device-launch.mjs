// Runs in the page on both physical phones. File sizes identify the original
// compressed maps in the release manifest without hashing pixels on device.
export function trackLaunchImages() {
    const meta = new WeakMap(), decodes = [];
    const lifecycle = window.deviceProbe.launchLifecycle = [];
    for (const kind of ['webglcontextlost','webglcontextrestored','visibilitychange']) {
        document.addEventListener(kind,e=>lifecycle.push({kind,at:performance.now(),canvas:e.target.id,hidden:document.hidden}),true);
    }
    for (const level of ['warn','error']) {
        const log=console[level];
        console[level]=function(message,...args) {
            if (/warm-up|context|hull|station|shader|preparation|timed out/i.test(String(message)))
                lifecycle.push({kind:level,at:performance.now(),message:String(message),detail:String(args[0]??'')});
            return log.call(this,message,...args);
        };
    }
    window.deviceProbe.launchImages = meta;
    window.deviceProbe.launchDecodes = decodes;
    // Transferred images bypass the window's createImageBitmap.
    if (window.Worker) {
        const workers = new WeakMap(), post = Worker.prototype.postMessage;
        Worker.prototype.postMessage = function(data,...rest) {
            if (data?.blob instanceof Blob && Number.isInteger(data.id)) {
                let pending = workers.get(this);
                if (!pending) {
                    workers.set(this,pending=new Map());
                    this.addEventListener('message',({data:{id,image}}) => {
                        const job = pending.get(id);
                        pending.delete(id);
                        if (!job || !image) return;
                        meta.set(image,job.size);
                        decodes.push({...job,end:performance.now(),width:image.width,height:image.height,worker:true});
                    });
                }
                pending.set(data.id,{start:performance.now(),size:data.blob.size});
            }
            return post.call(this,data,...rest);
        };
    }
    if (!window.createImageBitmap) return;
    const decode = window.createImageBitmap;
    window.createImageBitmap = async function(source, ...options) {
        const start = performance.now();
        const image = await decode.call(window, source, ...options);
        if (source instanceof Blob) {
            meta.set(image, source.size);
            decodes.push({start, end:performance.now(), size:source.size, width:image.width, height:image.height});
        }
        return image;
    };
}

export async function observeLaunch(detailed = false, fromBerth = false) {
    const rt = __VOID_PRIVATEER__.getRuntime(), world = rt.renderer;
    const port = rt.save.player.dockedAt;
    if (port!=='helix') throw Error('Expected to start at Helix, got '+port);
    const renderer = world.renderer, gl = renderer.getContext();
    const submits = [], calls = [], stations = [], callbacks = [], restore = [];
    let visible, raf, texture;
    const at = () => performance.now();
    const observe = (object, key, wrapper) => {
        if (!object?.[key]) return;
        const descriptor = Object.getOwnPropertyDescriptor(object, key);
        object[key] = wrapper(object[key]);
        restore.push(() => descriptor ? Object.defineProperty(object,key,descriptor) : delete object[key]);
    };
    const time = (object, key, details, label = key) => observe(object, key, original => function(...args) {
        const start = at();
        try { return original.apply(this,args); }
        finally {
            const end = at();
            if (end-start >= 3) calls.push({key:label,start,end,detail:details?.(args)});
        }
    });
    observe(renderer,'initTexture',original => function(value) {
        const previous = texture;
        texture = value;
        try { return original.call(this,value); }
        finally { texture = previous; }
    });
    for (const key of ['texSubImage2D','texImage2D','texStorage2D','generateMipmap']) time(gl,key,args => {
        const image = texture?.image ?? args.at(-1);
        return {width:image?.width, height:image?.height, size:deviceProbe.launchImages?.get(image),
            source:image?.currentSrc || image?.src || texture?.name, type:image?.constructor?.name};
    });
    for (const key of ['compileShader','linkProgram','getProgramParameter','getUniformLocation','bufferData','clientWaitSync','checkFramebufferStatus'])
        time(gl,key,key==='bufferData' ? args=>args[1]?.byteLength : undefined);
    if (detailed) {
        for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','bindFramebuffer','bufferSubData'])
            time(gl,key);
        time(renderer,'render',args => args[0]===world.scene ? 'world' : 'fullscreen', 'three.render');
        for (const key of ['updateWorldVisuals','updateCombatLootNodes','updateMissionMarker','renderPixelScene'])
            time(world,key);
        for (const root of world.locationMeshes.values()) root.traverse(node => {
            if(node.userData.stationDrawRange) time(node.userData,'stationDrawRange');
        });
        if(world.wreckFactory) time(world.wreckFactory,'step');
        time(world,'uploadTrafficBufferSlice');
    }
    for (const key of ['prepareSceneBuffers','prepareGlbShip','prepareCombatWarmup','syncShips','prepareTrafficWarmup','render'])
        time(world,key);
    for (const key of ['updateSimulation','syncRender','buildHudModel','launch']) time(rt,key);
    observe(world,'render',original => function(...args) {
        const start=at(), result=original.apply(this,args);
        if (!rt.save.player.dockedAt) submits.push({start,end:at()});
        return result;
    });
    observe(world,'ensureStationModels',original => function(system,id) {
        if (!this.stationModelLoads?.has(id)) stations.push({at:at(),id,stack:new Error().stack});
        return original.call(this,system,id);
    });
    const check = () => {
        callbacks.push(at());
        if (!visible && submits.length && document.querySelector('#loading-screen')?.classList.contains('is-hidden') &&
            rt.ui.planetTransitOverlay?.dataset.awaitingFlight!=='true') visible=at();
        raf=requestAnimationFrame(check);
    };
    const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
    try {
        raf=requestAnimationFrame(check);
        await pause(600);
        const snapshot=()=>({loaded:[...world.glbShipModels.keys()],pending:[...world.glbShipLoading.keys()].filter(k=>!world.glbShipModels.has(k)),
            localStation:world.stationColliders?.has('helix'),programs:renderer.info.programs.length,
            contextGeneration:world.contextGeneration??0,contextLost:world.contextLost,unlinked:[...(world.unlinkedShipModels?.keys()??[])],
            powerMode:rt.save.settings.powerMode, forecast:[...(world.forecastVariants??[])]});
        const before=snapshot(),command=at();
        performance.mark('voidrunner-launch-command');
        if (fromBerth) {
            const ship=document.querySelector('.helix-live .concourse-hover-ship');
            if (!ship || ship.disabled) throw Error('Helix ship unavailable');
            ship.click();
        } else if (!await rt.launch()) throw Error('Helix launch refused');
        while (!visible && at()-command<30000) await pause(25);
        if (!visible) throw Error('Cockpit never appeared');
        await pause(Math.max(0,visible+10080-at()));
        while (submits.at(-1).end < visible+10000 && at()-visible<15000) await pause(25);
        if (submits.at(-1).end < visible+10000) throw Error('Missing end of flight window');
        if (document.hidden || deviceProbe.wasHidden || deviceProbe.frameError) throw Error('Interrupted flight capture');
        const gaps=[];
        // Include the interval from uncovering the staged frame to the next draw.
        let previous=visible;
        for (const {end} of submits) {
            if (end<visible) continue;
            if (previous>=visible+10000) break;
            if (end-previous>50) gaps.push({from:previous,to:end,ms:end-previous});
            previous=end;
        }
        return {command,visible,latency:visible-command,gaps,submits,callbacks,calls,stations,before,after:snapshot(),
            decodes:deviceProbe.launchDecodes,lifecycle:deviceProbe.launchLifecycle,viewport:[innerWidth,innerHeight],canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight],
            dock:port,serviceWorker:!!navigator.serviceWorker?.controller};
    } finally { cancelAnimationFrame(raf); for(const reset of restore.reverse()) reset(); }
}

// Exercise the actual GLB decoder and compare its GL upload to an HTML image.
// Different top/bottom rows, partial alpha and intermediate RGB catch flips,
// unwanted premultiplication and colour conversion. Run after the timed flight.
export async function checkModelImage() {
    const {decodeModelImage}=await import('/src/game/glbLoader.js');
    const data=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAG0lEQVR4nGM4YzwzVPC3538G7qCn/9POGK8CAEogCJJ6T+EVAAAAAElFTkSuQmCC'),c=>c.charCodeAt(0));
    const blob=new Blob([data],{type:'image/png'}), url=URL.createObjectURL(blob);
    const html=new Image();
    const canvas=document.createElement('canvas'), gl=canvas.getContext('webgl2');
    let bitmap;
    try {
        html.src=url; await html.decode();
        bitmap=await decodeModelImage(blob);
        const frame=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
        const read=(image,format,flipY)=>{
            const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flipY);
            gl.texImage2D(gl.TEXTURE_2D,0,format,gl.RGBA,gl.UNSIGNED_BYTE,image);
            gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
            if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete image fixture');
            const pixels=new Uint8Array(16);gl.readPixels(0,0,2,2,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            gl.deleteTexture(texture);return [...pixels];
        };
        const expected=[204,51,153,85,17,251,73,255,11,82,229,255,102,204,51,170];
        const rows=[];
        for (const flipY of [false,true]) {
            if (flipY) { bitmap.close?.(); bitmap=await decodeModelImage(blob,true); }
            const pixels=flipY?[...expected.slice(8),...expected.slice(0,8)]:expected;
            for(const format of [gl.RGBA8,gl.SRGB8_ALPHA8]){
                const reference=read(html,format,flipY),actual=read(bitmap,format,flipY);
                const error=Math.max(...actual.map((n,i)=>Math.max(Math.abs(n-reference[i]),Math.abs(n-pixels[i]))));
                rows.push({format,flipY,reference,actual,error});
            }
        }
        return {source:bitmap.constructor.name,rows,pass:rows.every(r=>r.error<=1)};
    } finally { URL.revokeObjectURL(url);bitmap?.close?.();gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
}

export async function restoreDockContext() {
    const world=__VOID_PRIVATEER__.getRuntime().renderer, canvas=world.renderer.domElement;
    const extension=world.renderer.getContext().getExtension('WEBGL_lose_context');
    if(!extension)throw Error('Context-loss fixture unavailable');
    await new Promise(resolve=>{
        canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>extension.restoreContext(),50),{once:true});
        canvas.addEventListener('webglcontextrestored',resolve,{once:true});extension.loseContext();
    });
}
