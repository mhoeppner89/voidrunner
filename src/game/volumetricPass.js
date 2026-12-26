import * as THREE from 'three';
import {compileScenePrograms,prepareLinkedPrograms} from './renderWork.js';
import {finishStartupWork} from './startupWork.js';

// Participating media (storm clouds, the Veil nebula) are ray-marched in one
// full-screen pass at reduced resolution and blended into the scene between
// the opaque geometry and the transparent effects.
//
// A sentinel quad is the first transparent object three.js draws (render
// order -0.5, after the sky layers). When it is reached, the opaque scene is
// complete: its onBeforeRender copies the scene depth, marches the active
// volume into a small target against that depth and then draws itself as the
// depth-aware upsample. Hulls inside gas are covered per pixel by exactly the
// gas in front of them, and bolts, explosions and lightning still draw on top.
//
// A provider supplies `glsl` defining
//   vec4 marchVolume(vec3 ro, vec3 rd, float tMax, float jitter)
// returning premultiplied in-scattered light (rgb) and transmittance (a),
// plus optional `uniforms`, `defines` and `update(camera)`. It may set the
// global `volumeDistance` to the transmittance-weighted distance of the gas.
//
// The march jitter changes every frame and a temporal pass accumulates the
// frames: each texel is reprojected into the previous frame at its gas
// distance and the history is clamped to the current neighbourhood, so
// lightning, moving hulls and disocclusions never ghost.
const SHARED = `
uniform highp sampler2D tDepth;
uniform vec2 uNearFar;
float viewDepth(float d){
 #ifdef USE_REVERSEDEPTHBUF
 return uNearFar.x/(d+(1.-d)*uNearFar.x/uNearFar.y);
 #elif defined(USE_LOGDEPTHBUF)
 return exp2(d*log2(1.+uNearFar.y))-1.;
 #else
 return uNearFar.x/((1.-d)+d*uNearFar.x/uNearFar.y);
 #endif
}
bool skyDepth(float d){
 #ifdef USE_REVERSEDEPTHBUF
 return d<=0.;
 #else
 return d>=.9999999;
 #endif
}
// Linear view depth at a screen position; the far sky counts as unbounded.
float sceneDepth(vec2 uv){
 float d=texture(tDepth,uv).r;
 return skyDepth(d)?1e9:viewDepth(d);
}`;

const quadVertex = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class VolumetricPass {
    constructor(renderer, {scale = .5} = {}) {
        this.renderer = renderer;
        this.scale = scale;
        // Weight of the reprojected history in each frame.
        this.blend = .85;
        this.provider = null;
        this.expectedTarget = null;
        this.frame = 0;
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.composite = new THREE.ShaderMaterial({
            uniforms: {tGas: {value: null}, tDepth: {value: null}, uNearFar: {value: new THREE.Vector2(.1, 1e6)},
                uLow: {value: new THREE.Vector2(1, 1)}, uEnabled: {value: 0}},
            vertexShader: quadVertex,
            fragmentShader: `
            uniform sampler2D tGas;
            uniform vec2 uLow;
            uniform float uEnabled;
            varying vec2 vUv;
            ${SHARED}
            void main(){
             if(uEnabled<.5)discard;
             // Joint bilateral upsample: each of the four nearest march
             // texels counts by its bilinear weight and by how closely the
             // depth it marched against matches this pixel's depth.
             float centre=sceneDepth(vUv);
             vec2 base=floor(vUv*uLow-.5),f=vUv*uLow-.5-base;
             vec4 sum=vec4(0.);float total=0.;
             for(int j=0;j<2;j++)for(int i=0;i<2;i++){
              vec2 uv=(base+vec2(i,j)+.5)/uLow;
              float d=sceneDepth(uv);
              float w=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y);
              float ratio=abs(d-centre)/max(min(d,centre),1.);
              w*=1./(1e-3+ratio*ratio*400.);
              sum+=texture(tGas,uv)*w;total+=w;
             }
             vec4 gas=total>0.?sum/total:texture(tGas,vUv);
             // Premultiplied: scene * transmittance + in-scattered light.
             gl_FragColor=vec4(max(gas.rgb,vec3(0.)),clamp(gas.a,0.,1.));
            }`,
            transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
            blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
            blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
            blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
        });
        this.composite.forceSinglePass = true;
        this.sentinel = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.composite);
        this.sentinel.name = 'volumetric-composite';
        this.sentinel.frustumCulled = false;
        this.sentinel.renderOrder = -.5;
        this.sentinel.visible = false;
        this.sentinel.raycast = () => {};
        this.sentinel.onBeforeRender = (renderer, scene, camera) => this.run(camera);
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
        this.quad.frustumCulled = false;
        this.invProjection = new THREE.Matrix4();
        this.previousViewProjection = new THREE.Matrix4();
        this.reproject = new THREE.Matrix4();
        this.historyValid = false;
        this.history = [];
        this.resolve = new THREE.ShaderMaterial({
            glslVersion: THREE.GLSL3,
            uniforms: {tCurrent: {value: null}, tDistance: {value: null}, tHistory: {value: null},
                uReproject: {value: this.reproject}, uInvProjection: {value: this.invProjection},
                uCameraWorld: {value: new THREE.Matrix4()}, uPhase: {value: new THREE.Vector2()},
                uBlend: {value: 0}},
            vertexShader: quadVertex,
            fragmentShader: `
            precision highp float;
            uniform sampler2D tCurrent,tDistance,tHistory;
            uniform mat4 uReproject,uInvProjection,uCameraWorld;
            uniform vec2 uPhase;
            uniform float uBlend;
            in vec2 vUv;
            layout(location=0) out highp vec4 resolved;
            void main(){
             vec2 sampleUv=vUv;
             vec2 texel=1./vec2(textureSize(tCurrent,0));
             bool fresh=true;
             bool interleaved=uPhase.x>=0.;
             if(interleaved){
              // Packed texel i measured half-resolution pixel 2*i+phase.
              vec2 pixel=floor(gl_FragCoord.xy);
              sampleUv=((pixel-uPhase)*.5+.5)*texel;
              fresh=all(equal(mod(pixel,2.),uPhase));
             }
             vec4 current=texture(tCurrent,sampleUv);
             vec4 lo=current,hi=current;
             for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
              if(i==0&&j==0)continue;
              vec4 s=texture(tCurrent,sampleUv+vec2(i,j)*texel);
              lo=min(lo,s);hi=max(hi,s);
             }
             resolved=current;
             if(uBlend<=0.)return;
             // The gas point this texel shows, relative to the current eye.
             vec4 view=uInvProjection*vec4(vUv*2.-1.,1.,1.);
             vec3 rd=normalize(mat3(uCameraWorld)*normalize(view.xyz/view.w));
             vec4 clip=uReproject*vec4(rd*texture(tDistance,sampleUv).r,1.);
             if(clip.w<=0.)return;
             vec2 previous=clip.xy/clip.w*.5+.5;
             if(any(lessThan(previous,vec2(0.)))||any(greaterThan(previous,vec2(1.))))return;
             vec4 history=texture(tHistory,previous);
             if(interleaved){
              // A skipped ray already has a measured value at its reprojected
              // position. Only replace it when local radiance has changed.
              vec4 margin=(hi-lo)*.5+vec4(.003);
              history=clamp(history,lo-margin,hi+margin);
              float motion=length((previous-vUv)*vec2(textureSize(tHistory,0)));
              float weight=mix(.75,.35,smoothstep(.1,1.5,motion));
              resolved=fresh?mix(current,history,weight):history;
             }else resolved=mix(current,clamp(history,lo,hi),uBlend);
            }`,
            depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
        });
    }
    // Warm without changing the visible provider, its history or its depth.
    // An early crossing can drain the same generator synchronously.
    async warmProvider(provider,target,stale,lighting) {
        if (provider.ready || provider.bake || stale()) return;
        const work = provider.bake = provider.prepareSteps(this.renderer);
        const stopped = () => stale() || provider.bake !== work;
        try {
            provider.material ??= this.marchMaterial(provider);
            const stage = new THREE.Scene();
            for (const material of [provider.material, this.resolve])
                stage.add(new THREE.Mesh(this.quad.geometry, material));
            const programs = compileScenePrograms(this.renderer, stage, this.camera, target, stage);
            programs.push(...compileScenePrograms(this.renderer, this.sentinel, this.camera, target, lighting));
            await prepareLinkedPrograms(this.renderer, programs, {shouldCancel: stopped});
            while (!stopped()) {
                const {done, value} = work.next();
                if (done) break;
                if (value) {
                    const {quad, camera, target} = value;
                    const links = compileScenePrograms(this.renderer, quad, camera, target, stage);
                    await prepareLinkedPrograms(this.renderer, links, {shouldCancel: stopped});
                }
                await new Promise(requestAnimationFrame);
            }
        } finally {
            if (provider.bake === work) {
                work.return();
                provider.bake = null;
            }
        }
    }
    // The active volume, or null. Materials are built once per provider.
    setProvider(provider) {
        if (provider === this.provider) return;
        this.provider = provider;
        this.historyValid = false;
        this.sentinel.visible = Boolean(provider);
        if (!provider) return;
        // Bakes happen here, outside any scene render.
        if (provider.prepareSteps && !provider.ready) {
            finishStartupWork(provider.bake ?? provider.prepareSteps(this.renderer));
            provider.bake = null;
        }
        provider.material ??= this.marchMaterial(provider);
    }
    marchMaterial(provider) {
        const material = new THREE.ShaderMaterial({
            glslVersion: THREE.GLSL3,
            defines: {...(provider.defines ?? {}), ...(provider.interleaved ? {INTERLEAVED: 1} : {})},
            uniforms: {
                tDepth: {value: null}, uNearFar: {value: new THREE.Vector2()},
                uInvProjection: {value: this.invProjection}, uCameraWorld: {value: new THREE.Matrix4()},
                uEye: {value: new THREE.Vector3()}, uLow: {value: new THREE.Vector2(1, 1)}, uFrame: {value: 0}, uPhase: {value: new THREE.Vector2()},
                ...(provider.uniforms ?? {}),
            },
            vertexShader: quadVertex,
            fragmentShader: `
            precision highp float;
            precision highp sampler3D;
            uniform mat4 uInvProjection,uCameraWorld;
            uniform vec3 uEye;
            uniform vec2 uLow;
            uniform float uFrame;
            uniform vec2 uPhase;
            in vec2 vUv;
            layout(location=0) out highp vec4 gasLight;
            layout(location=1) out highp vec4 gasDistance;
            float volumeDistance=-1.;
            ${SHARED}
            ${provider.glsl}
            void main(){
             vec2 uv=vUv;
             #ifdef INTERLEAVED
              uv=(min(2.*floor(gl_FragCoord.xy)+uPhase,uLow-1.)+.5)/uLow;
             #endif
             vec4 view=uInvProjection*vec4(uv*2.-1.,1.,1.);
             vec3 dirView=normalize(view.xyz/view.w);
             vec3 rd=normalize(mat3(uCameraWorld)*dirView);
             // The depth buffer stores distance along the view axis.
             float tMax=sceneDepth(uv)/max(-dirView.z,1e-4);
             // Interleaved gradient noise spreads the first sample; it moves
             // every frame so the temporal pass averages the strides.
             float sequence=uFrame;
             #ifdef INTERLEAVED
              sequence=floor(uFrame*.25);
             #endif
             vec2 px=floor(uv*uLow)+5.588238*mod(sequence,64.);
             float jitter=fract(52.9829189*fract(dot(px,vec2(.06711056,.00583715))));
             gasLight=marchVolume(uEye,rd,tMax,jitter);
             // One bad sample would otherwise spread through the history.
             if(any(isnan(gasLight))||any(isinf(gasLight)))gasLight=vec4(0.,0.,0.,1.);
             gasDistance=vec4(volumeDistance>0.?volumeDistance:min(tMax,4e4),0.,0.,1.);
            }`,
            depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
        });
        material.forceSinglePass = true;
        return material;
    }
    // Called before the scene render that should receive the volume.
    prepare(target) {
        this.expectedTarget = target;
        this.composite.uniforms.uEnabled.value = 0;
    }
    ensureTargets(width, height, depthType) {
        if (!this.depthCopy || this.depthCopy.width !== width || this.depthCopy.height !== height
            || this.depthCopy.depthTexture.type !== depthType) {
            this.depthCopy?.dispose();
            this.depthCopy = new THREE.WebGLRenderTarget(width, height, {
                depthBuffer: true, stencilBuffer: false, type: THREE.UnsignedByteType,
                depthTexture: new THREE.DepthTexture(width, height, depthType),
            });
            this.depthCopy.depthTexture.minFilter = this.depthCopy.depthTexture.magFilter = THREE.NearestFilter;
            // Three unbinds the framebuffer when allocating a depth texture.
            // Restore the actual scene (also its MSAA attachment) before the
            // first depth copy, including the first draw after a resize.
            const scene = this.renderer.getRenderTarget();
            this.renderer.initRenderTarget(this.depthCopy);
            this.renderer.setRenderTarget(scene);
        }
        const scale = this.provider?.marchScale ?? this.scale;
        const w = Math.max(2, Math.round(width * scale)), h = Math.max(2, Math.round(height * scale));
        const stride = this.provider?.interleaved ? 2 : 1;
        const marchWidth = Math.ceil(w / stride), marchHeight = Math.ceil(h / stride);
        if (!this.gasTarget || this.gasTarget.width !== marchWidth || this.gasTarget.height !== marchHeight
            || this.history[0].width !== w || this.history[0].height !== h) {
            this.gasTarget?.dispose();
            for (const target of this.history) target.dispose();
            const options = {type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false,
                minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.LinearSRGBColorSpace};
            this.gasTarget = new THREE.WebGLRenderTarget(marchWidth, marchHeight, {...options, count: 2});
            this.gasTarget.textures[1].minFilter = this.gasTarget.textures[1].magFilter = THREE.NearestFilter;
            this.history = [new THREE.WebGLRenderTarget(w, h, options), new THREE.WebGLRenderTarget(w, h, options)];
            this.historyValid = false;
        }
    }
    // Copy the finished opaque depth of the bound scene target. It cannot be
    // sampled while it is attached, and a multisampled target has no texture
    // until three resolves it after the whole scene.
    copyDepth(target) {
        const gl = this.renderer.getContext(), state = this.renderer.state;
        const source = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
        const destination = this.renderer.properties.get(this.depthCopy).__webglFramebuffer;
        state.bindFramebuffer(gl.READ_FRAMEBUFFER, source);
        state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, destination);
        gl.blitFramebuffer(0, 0, target.width, target.height, 0, 0, target.width, target.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, source);
    }
    run(camera) {
        const renderer = this.renderer, target = renderer.getRenderTarget(), provider = this.provider;
        this.composite.uniforms.uEnabled.value = 0;
        if (!provider || !target || target !== this.expectedTarget || !target.depthTexture || provider.ready === false) return;
        this.ensureTargets(target.width, target.height, target.depthTexture.type);
        this.copyDepth(target);
        provider.update?.(camera, renderer);
        const u = provider.material.uniforms;
        u.tDepth.value = this.depthCopy.depthTexture;
        u.uNearFar.value.set(camera.near, camera.far);
        this.invProjection.copy(camera.projectionMatrixInverse);
        u.uCameraWorld.value.copy(camera.matrixWorld);
        u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
        u.uLow.value.set(this.history[0].width, this.history[0].height);
        u.uFrame.value = this.frame = (this.frame + 1) % 1024;
        u.uPhase.value.set(provider.interleaved ? this.frame & 1 : -1, (this.frame >> 1) & 1);
        // Previous view-projection, re-centred on the current eye.
        const eye = u.uEye.value;
        this.reproject.makeTranslation(eye.x, eye.y, eye.z).premultiply(this.previousViewProjection);
        const [read, write] = this.frame & 1 ? this.history : [this.history[1], this.history[0]];
        const r = this.resolve.uniforms;
        r.tCurrent.value = this.gasTarget.textures[0];
        r.tDistance.value = this.gasTarget.textures[1];
        r.tHistory.value = read.texture;
        r.uCameraWorld.value.copy(camera.matrixWorld);
        r.uPhase.value.copy(u.uPhase.value);
        r.uBlend.value = this.historyValid ? this.blend : 0;
        const autoClear = renderer.autoClear;
        renderer.autoClear = false;
        try {
            this.quad.material = provider.material;
            renderer.setRenderTarget(this.gasTarget);
            renderer.render(this.quad, this.camera);
            this.quad.material = this.resolve;
            renderer.setRenderTarget(write);
            renderer.render(this.quad, this.camera);
        } finally {
            renderer.setRenderTarget(target);
            renderer.autoClear = autoClear;
        }
        this.previousViewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        this.historyValid = true;
        const c = this.composite.uniforms;
        c.tGas.value = write.texture;
        c.tDepth.value = this.depthCopy.depthTexture;
        c.uNearFar.value.set(camera.near, camera.far);
        c.uLow.value.copy(u.uLow.value);
        c.uEnabled.value = 1;
    }
    dispose() {
        this.depthCopy?.dispose();
        this.gasTarget?.dispose();
        for (const target of this.history) target.dispose();
        this.resolve.dispose();
        this.composite.dispose();
        this.sentinel.removeFromParent();
        this.sentinel.geometry.dispose();
        this.quad.geometry.dispose();
    }
}
