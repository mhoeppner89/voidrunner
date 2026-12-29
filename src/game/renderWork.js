// Render-only work reduction. Explicit world-space queries still use Three's
// updateWorldMatrix(), including for hidden objects; gameplay is unaffected.
export const SHADER_WARMUP_TIMEOUT_MS = 8000;
const guardedRoots = new WeakSet();
const preparedPrograms = new WeakSet();
const appleCompileBatches = new WeakMap();

// All streamed scenes use the same WebGL command queue. Other stations and
// arriving ships can submit new links while an earlier scene is waiting.
async function awaitAppleCompileBatch(renderer, deadline) {
    const batch = appleCompileBatches.get(renderer) ?? {lastSubmission: 0};
    appleCompileBatches.set(renderer, batch);
    batch.lastSubmission = performance.now();
    renderer.getContext?.()?.flush?.();
    let remaining;
    while ((remaining = Math.min(deadline, batch.lastSubmission + 100) - performance.now()) > 0)
        await new Promise(resolve => setTimeout(resolve, remaining));
    return batch.lastSubmission + 100 <= deadline;
}

// iPadOS can identify itself as macOS, so platform alone is not enough here.
// Keep this as a small capability check instead of tying the render profile to
// a browser user-agent string: it also catches desktop-mode iPads reliably.
export const isAppleTouchDevice = (platform = typeof navigator !== 'undefined' ? navigator : undefined) => {
    if (!platform)
        return false;
    const identity = `${platform.platform ?? ''} ${platform.userAgent ?? ''}`;
    return /iPad|iPhone|iPod/i.test(identity)
        || (platform.platform === 'MacIntel' && Number(platform.maxTouchPoints) > 1);
};

// Keep every canvas used during a visit on the same GPU preference as flight
// on iOS. Switching to a low-power canvas stalled presentation for five
// seconds on iPhone 11, even for an already compiled room or ship preview.
export function dockPowerPreference(fallback = 'low-power', platform = globalThis.navigator) {
    return isAppleTouchDevice(platform) ? 'high-performance' : fallback;
}

// WebKit counts reachable canvases even after loseContext(). Desktop Safari
// and mobile WebKit on Mac can both report zero touch points. Keep this
// separate from device classification, which also controls image quality.
export function reuseWebGLContext(platform = globalThis.navigator) {
    const ua = platform?.userAgent ?? '';
    return isAppleTouchDevice(platform) ||
        (/AppleWebKit\//.test(ua) && !/Chrom(?:e|ium)\/|Android/.test(ua));
}

// Keep one empty dock renderer per configuration on WebKit. The caller
// still releases every scene resource.
export class DockRendererSlot {
    acquire(create) {
        const renderer = this.idle;
        this.idle = null;
        if (renderer && !renderer.getContext().isContextLost()) return renderer;
        renderer?.dispose();
        return create();
    }
    release(renderer) {
        const gl = renderer.getContext();
        if (reuseWebGLContext() && !this.idle && !gl.isContextLost()) {
            renderer.setRenderTarget(null);
            renderer.renderLists.dispose();
            renderer.setSize(1, 1, false);
            renderer.domElement.hidden = false;
            this.idle = renderer;
            return;
        }
        renderer.dispose();
        if (!gl.isContextLost()) renderer.forceContextLoss?.();
    }
}

const yieldRenderSetup = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));

// Static local transforms need no recomposition. World matrices still update
// normally if a parent moves, and explicit world-space queries keep working.
export function freezeStaticTransforms(root, dynamic = new Set()) {
    root.traverse(object => {
        if (dynamic.has(object)) return;
        if (object.matrixAutoUpdate) object.updateMatrix();
        object.matrixAutoUpdate = false;
    });
    return root;
}

// A hidden warmup draw queues GPU work; it is not necessarily finished when
// render() returns. Wait without blocking input/animation, behind the loading
// cover, instead of paying that queue at the next visible buffer upload.
export async function waitForRenderWork(renderer,{timeoutMs=SHADER_WARMUP_TIMEOUT_MS,shouldCancel=()=>false}={}) {
    const gl=renderer.getContext?.();
    if(!gl?.fenceSync||!gl.clientWaitSync)return true;
    if(shouldCancel())return false;
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!sync)return false;
    try{
        gl.flush();const deadline=performance.now()+timeoutMs;
        while(!shouldCancel()){
            const status=gl.clientWaitSync(sync,0,0);
            if(status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED)return true;
            if(status===gl.WAIT_FAILED||performance.now()>=deadline)return false;
            await new Promise(resolve=>setTimeout(resolve,10));
        }
        return false;
    }finally{gl.deleteSync(sync);}
}

// Submit each material and its real vertex/index buffers, including every
// multi-material group. One primitive and one instance are sufficient to
// create their GPU bindings during a hidden upload.
export function drawWarmupBuffers(renderer, scene, camera, {shadows=false}={}) {
    const draw = renderer.renderBufferDirect;
    if (!draw) return renderer.render(scene, camera);
    const target = renderer.getRenderTarget?.(), slice = {start: 0, count: 0};
    const depthStates=new Map();
    renderer.renderBufferDirect = function (view, passScene, geometry, material, object, group) {
        const shadowPass=shadows && passScene===null && material.isMeshDepthMaterial;
        // The shadow renderer reuses one depth material and swaps its maps and
        // face selection between casters. Exercise each exact depth program.
        if(shadowPass){
            const state=[material.side,material.map?.channel,material.alphaMap?.channel,material.alphaTest].join('/');
            if(depthStates.get(material)!==state){material.needsUpdate=true;depthStates.set(material,state);}
        }
        // Three may render a different camera/target while constructing an
        // environment map. Preserve those persistent auxiliary surfaces.
        if (!shadowPass && (view !== camera || passScene !== scene || renderer.getRenderTarget?.() !== target))
            return draw.call(renderer, view, passScene, geometry, material, object, group);
        slice.start = Math.max(geometry.drawRange.start, group?.start ?? 0);
        slice.count = group ? Math.max(0, Math.min(3, group.start + group.count - slice.start)) : 3;
        const count = object.count, instances = geometry.instanceCount;
        if (object.isInstancedMesh) object.count = Math.min(1, count);
        else if (geometry.isInstancedBufferGeometry) geometry.instanceCount = Math.min(1, instances);
        try { draw.call(renderer, view, passScene, geometry, material, object, slice); }
        finally {
            if (object.isInstancedMesh) object.count = count;
            else if (geometry.isInstancedBufferGeometry) geometry.instanceCount = instances;
        }
    };
    try { renderer.render(scene, camera); }
    finally { renderer.renderBufferDirect = draw; }
}

export function warmRenderBuffers(renderer,scene,camera,target,roots=[scene]) {
    if(!renderer.render)return;
    const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled,culled=[];
    try{
        for(const root of roots)root.traverse(object=>{if(object.isMesh||object.isPoints||object.isSprite||object.isLine){culled.push([object,object.frustumCulled]);object.frustumCulled=false;}});
        renderer.shadowMap.enabled=false;renderer.setRenderTarget(target);renderer.render(scene,camera);
    }finally{
        renderer.setRenderTarget(previous);renderer.shadowMap.enabled=shadows;
        for(const [object,value]of culled)object.frustumCulled=value;
    }
}

// Driver diagnostic queries synchronize with the GPU on first use. Keep
// those opt-in while playing; browser QA can turn them back on explicitly.
export function configureShaderDiagnostics(renderer) {
    renderer.debug.checkShaderErrors = new URLSearchParams(globalThis.location?.search ?? '').has('debug-shaders');
}

// A station and several arriving hulls may be preparing on the same GL
// context. Give their decoded images a single upload slot per refresh.
export class FrameTextureUploads {
    jobs = [];
    frame = null;
    constructor(frame = callback => requestAnimationFrame(callback)) { this.requestFrame = frame; }
    // Sample actual presented intervals. Brief queuing spikes decay quickly,
    // a sustained slowdown backs off speculative work. Never starve an arrival.
    pressure=0;
    observe(dt){
        if(!(dt>0 && dt<.25))return;
        const slow=dt>.041;
        this.pressure+=((slow?1:0)-this.pressure)*(1-Math.exp(-dt*(slow?3:.65)));
    }
    get sliceMs(){return 2.5-this.pressure*1.9;}
    // Let CPU preparation use a frame that has no large upload. A task
    // yield alone can run repeatedly before the browser paints on Android.
    nextFrame(cancel) {
        return this.enqueue(() => {},cancel);
    }
    enqueue(upload, cancel, held) {
        return new Promise((resolve,reject) => {
            this.jobs.push({upload,cancel,held,resolve,reject});
            this.schedule();
        });
    }
    clear() {
        for (const job of this.jobs) job.resolve(false);
        this.jobs.length = 0;
    }
    schedule() {
        if (this.frame !== null || !this.jobs.length) return;
        this.frame = this.requestFrame(() => {
            this.frame = null;
            let submitted = this.rest>0;
            if(submitted)this.rest--;
            for (let i=0; i<this.jobs.length;) {
                const job = this.jobs[i];
                if (job.cancel()) {
                    this.jobs.splice(i,1);
                    job.resolve(false);
                } else if (submitted || job.held?.()) {
                    i++;
                } else {
                    this.jobs.splice(i,1);
                    try { job.upload(); job.resolve(true); }
                    catch (error) { job.reject(error); }
                    submitted = true;
                    this.rest=this.pressure>.62?2:this.pressure>.28?1:0;
                }
            }
            this.schedule();
        });
    }
}

export function prepareSceneTextures(renderer, scene, shouldCancel = () => false, uploads, held) {
    const textures = new Set();
    scene.traverse(object => {
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            if (!material) continue;
            for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
            for (const uniform of Object.values(material.uniforms ?? {})) {
                const texture=uniform.value;
                if (texture?.isTexture && !texture.isRenderTargetTexture && !texture.isDepthTexture) textures.add(texture);
            }
        }
    });
    const pending = textures.values();
    function submit(texture, image) {
        if (uploads && (image?.width ?? 0) * (image?.height ?? 0) >= 256 * 256 &&
            (image?.close || image?.tagName === 'IMG') &&
            renderer.properties?.get(texture).__version !== texture.version)
            return uploads.enqueue(() => renderer.initTexture(texture), shouldCancel, held);
        renderer.initTexture?.(texture);
        return true;
    }
    function upload() {
        const deadline = performance.now() + (uploads?.sliceMs??3);
        for (const texture of pending) {
            if (shouldCancel()) return false;
            const image = texture.image;
            // Three skips incomplete images. A recovered map must reach the
            // upload queue before the warmup can declare those buffers ready.
            if (image?.complete === false && image.decode)
                return image.decode().then(() => !shouldCancel() && submit(texture, image))
                    .then(ready => ready && upload());
            const ready = submit(texture, image);
            if (ready !== true) return ready.then(done => done && upload());
            if (performance.now() >= deadline) return yieldRenderSetup().then(upload);
        }
        return !shouldCancel();
    }
    return upload();
}

// Prepare the exact render-target/lighting variant before its animation clock
// starts. Restore the target before awaiting the driver, so cancellation or a
// concurrently visible view cannot inherit a temporary framebuffer.
export async function prepareRenderScene(renderer, scene, camera, target, {timeoutMs = 2500, shouldCancel = () => false, lightingScene = scene, appleDriver = isAppleTouchDevice(), fieldShadowLight, uploads, holdUploads, retryLink = false, nextFrame} = {}) {
    const interrupted=()=>shouldCancel()||Boolean(globalThis.document?.hidden);
    if (interrupted()) return false;
    const uploaded = prepareSceneTextures(renderer, scene, interrupted, uploads, holdUploads);
    if ((uploaded !== true && !await uploaded) || interrupted()) return false;
    let programs = nextFrame && !fieldShadowLight
        ? await compileAcrossFrames(renderer, scene, camera, target, lightingScene, nextFrame, interrupted)
        : compileScenePrograms(renderer, scene, camera, target, lightingScene);
    if (!programs || interrupted()) return false;
    if (fieldShadowLight) {
        // A station can still be in sight when the Shardbelt shadow map turns
        // on or off. Link both variants before publishing the streamed model.
        const enabled = renderer.shadowMap.enabled, cast = fieldShadowLight.castShadow;
        try {
            renderer.shadowMap.enabled = fieldShadowLight.castShadow = !enabled;
            const alternate = compileScenePrograms(renderer, scene, camera, target, lightingScene);
            programs = [...new Set([...programs, ...alternate])];
        } finally {
            renderer.shadowMap.enabled = enabled;
            fieldShadowLight.castShadow = cast;
        }
    }
    const options={timeoutMs,shouldCancel,appleDriver};
    const ready=await prepareLinkedPrograms(renderer,programs,options);
    if(ready || !retryLink || interrupted())return ready;
    // A cold GPU queue can outlast the first deadline. A visible stand-in
    // buys one more wait on the same links, without reloading the model,
    // re-submitting its textures or blocking a launch or a jump.
    return prepareLinkedPrograms(renderer,programs,options);
}

// On a phone, submitting all exterior materials together can stall the
// takeoff animation on the other canvas, even with parallel shader linking.
// Compile a few at a time against the real lights, without reparenting or
// changing visibility on either scene. Restore the framebuffer at each yield.
async function compileAcrossFrames(renderer, root, camera, target, lights, nextFrame, cancelled) {
    const surfaces = [], links = new Set();
    root.traverse(node => {
        if (node.isMesh || node.isLine || node.isPoints || node.isSprite) surfaces.push(node);
    });
    let cursor = 0;
    const batch = {
        traverseVisible(visit) {
            if (root !== lights) root.traverseVisible(visit);
        },
        traverse(visit) {
            const end = performance.now() + 3;
            do { visit(surfaces[cursor++]); }
            while (cursor < surfaces.length && performance.now() < end);
        },
    };
    while (cursor < surfaces.length) {
        await nextFrame();
        if (cancelled()) return;
        const programs = compileScenePrograms(renderer, batch, camera, target, lights);
        for (const program of programs) links.add(program);
    }
    return [...links];
}

export function compileScenePrograms(renderer, scene, camera, target, lightingScene) {
    const previous = renderer.getRenderTarget();
    try {
        renderer.setRenderTarget(target);
        const materials = renderer.compile(scene, camera, lightingScene);
        // Other streamed scenes can be compiling at the same time. Waiting
        // for every program in the renderer makes an unrelated arrival hold
        // up this one, and getUniforms() can synchronize with the driver.
        // Include every variant of the materials just compiled (a material
        // may have several geometry/lighting programs), while retaining the
        // old fallback for renderers without Three's material properties.
        if (materials instanceof Set && renderer.properties?.get) {
            const relevant = new Set();
            let complete = true;
            for (const material of materials) {
                const state = renderer.properties.get(material);
                if (state?.programs instanceof Map) for (const program of state.programs.values()) relevant.add(program);
                else if (state?.currentProgram) relevant.add(state.currentProgram);
                else { complete = false; break; }
            }
            return complete ? [...relevant] : [...(renderer.info?.programs ?? [])];
        } else return [...(renderer.info?.programs ?? [])];
    } finally { renderer.setRenderTarget(previous); }
}

// Snapshot the actual programs, not each material's currentProgram. A material
// can switch shadow/geometry variants while another batch is still linking.
export async function prepareLinkedPrograms(renderer, programs, {timeoutMs = SHADER_WARMUP_TIMEOUT_MS, shouldCancel = () => false, appleDriver = isAppleTouchDevice()} = {}) {
    const deadline = performance.now() + timeoutMs;
    const interrupted = () => shouldCancel() || Boolean(globalThis.document?.hidden) || performance.now() >= deadline;
    if (interrupted()) return false;
    const parallel = renderer.extensions?.has?.('KHR_parallel_shader_compile');
    programs = programs.filter(program => !preparedPrograms.has(program));
    if (!programs.length) return !interrupted();
    if (parallel) {
        if (appleDriver) {
            // WebKit can synchronize even a fence behind a newly submitted link.
            if (!await awaitAppleCompileBatch(renderer, deadline)) return false;
        } else {
            renderer.getContext?.()?.flush?.();
            await yieldRenderSetup();
        }
    } else if (programs.length) {
        const ready = await waitForRenderWork(renderer, {timeoutMs, shouldCancel: interrupted});
        if (!ready || interrupted()) return false;
    }
    // Poll program readiness ourselves. Three's compileAsync keeps polling
    // disposed material properties after cancellation or a context reset.
    // A streamed material may lose its final owner while another stage links.
    const released = program => 'program' in program && !program.program;
    while (!interrupted()) {
        if (programs.every(program => released(program) || !program.isReady || program.isReady())) {
            let uniformDeadline = performance.now() + 3;
            for (const program of programs) {
                if (interrupted()) return false;
                if (released(program)) continue;
                program.getUniforms?.();
                if (parallel || program.program) preparedPrograms.add(program);
                if (performance.now() >= uniformDeadline) {
                    await yieldRenderSetup();
                    uniformDeadline = performance.now() + 3;
                }
            }
            return true;
        }
        if (performance.now() >= deadline) return false;
        await new Promise(resolve => setTimeout(resolve, 10));
    }
    return false;
}

// More hulls or stations can submit links during texture uploads or driver
// polling. Drain the new handles before a hidden draw touches their uniforms.
export async function finishSubmittedPrograms(renderer, shouldCancel, timeoutMs = SHADER_WARMUP_TIMEOUT_MS) {
    const deadline = performance.now() + timeoutMs;
    for (;;) {
        if (shouldCancel()) return false;
        const pending = renderer.info?.programs?.filter(p => p.program && !preparedPrograms.has(p));
        if (!pending?.length) return true;
        if (!await prepareLinkedPrograms(renderer, pending, {shouldCancel, timeoutMs: deadline-performance.now()})) return false;
    }
}

export function skipHiddenWorldMatrices(root) {
    if (guardedRoots.has(root)) return;
    guardedRoots.add(root);
    const update = root.updateMatrixWorld;
    root.updateMatrixWorld = function (force) {
        if (!this.visible) {
            // A parent can move while this branch is asleep. Force a complete
            // refresh when it returns, even when its local matrix is frozen.
            this.matrixWorldNeedsUpdate = true;
            return;
        }
        update.call(this, force);
    };
}

// One upload span per attribute and draw, instead of many tiny bufferSubData
// commands for interleaved static/moving instances. Include pending spans: a
// hidden mesh or lost context may not have consumed the previous frame yet.
export function markAttributeSpan(attribute, start, end) {
    if (!(end > start)) return;
    for (const range of attribute.updateRanges) {
        start = Math.min(start, range.start);
        end = Math.max(end, range.start + range.count);
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(start, end - start);
    attribute.needsUpdate = true;
}
