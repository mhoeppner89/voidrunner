import * as THREE from '../../vendor/three.module.min.js';
import {reuseWebGLContext} from './renderWork.js';

// WebGL creation attributes are immutable. Never share a live canvas or
// return a depthless painted cockpit to a flight with a 3D interior.
const idleContexts = new Map(), flightKeys = new WeakMap();

// Camera-space effects and the nearest canopy surface share a depth buffer
// with station plating kilometres away. Prefer hardware depth testing. On
// WebGL2 devices without clip control, use Three's logarithmic depth encoding.
export function createFlightRenderer(powerPreference, {canvas, antialias = false, depth = false} = {}) {
    const key = !canvas && reuseWebGLContext() ? [powerPreference, antialias, depth].join('/') : undefined;
    const idle = idleContexts.get(key);
    if (idle) {
        idleContexts.delete(key);
        if (!idle.isContextLost()) canvas = idle.canvas;
    }
    canvas ??= document.createElement('canvas');
    const context = canvas.getContext('webgl2', {
        powerPreference, alpha:false, antialias, depth, stencil:false,
    });
    if (!context) throw Error('WebGL2 is unavailable for flight.');
    const reversedDepthBuffer = Boolean(context.getExtension('EXT_clip_control'));
    const renderer = new THREE.WebGLRenderer({canvas, context, reversedDepthBuffer,
        logarithmicDepthBuffer:!reversedDepthBuffer});
    if (key) flightKeys.set(renderer, key);
    if (reversedDepthBuffer) {
        // Three r179 sends the authored polygon offset directly to GL. Reverse
        // its sign in the flight context only. Cached GL state keeps this off
        // the per-draw path, and dock/preview contexts retain the authored sign.
        const polygonOffset = WebGL2RenderingContext.prototype.polygonOffset;
        context.polygonOffset = (factor, units) => renderer.state.buffers.depth.getReversed()
            ? polygonOffset.call(context, -factor, -units)
            : polygonOffset.call(context, factor, units);
        // Within a material batch, draw the nearest opaque surface first so
        // later fragments can fail the hardware depth test before shading.
        renderer.setOpaqueSort((a,b) => a.groupOrder-b.groupOrder
            || a.renderOrder-b.renderOrder || a.material.id-b.material.id || b.z-a.z || a.id-b.id);
        // Transparent panes still draw farthest first when Z decreases with distance.
        renderer.setTransparentSort((a,b) => a.groupOrder-b.groupOrder
            || a.renderOrder-b.renderOrder || a.z-b.z || a.id-b.id);
    }
    return renderer;
}

// A retiring flight can still have shader work pending when its successor
// starts. Only offer the canvas after all scene and Three listeners are gone.
export function disposeFlightRenderer(renderer) {
    const gl = renderer.getContext(), key = flightKeys.get(renderer);
    const park = key && !idleContexts.has(key) && !gl.isContextLost();
    flightKeys.delete(renderer);
    if (park) {
        renderer.setRenderTarget(null);
        renderer.setSize(1, 1, false);
        renderer.resetState();
        renderer.domElement.removeAttribute('style');
    }
    if (renderer.capabilities.reversedDepthBuffer) delete gl.polygonOffset;
    renderer.dispose();
    // Three r179 leaves the diagnostics array reachable from shared texture
    // listeners. Each program closes over the retired renderer.
    renderer.info.programs = [];
    renderer.domElement.remove();
    if (park && !gl.isContextLost()) idleContexts.set(key, gl);
    else if (!gl.isContextLost?.()) renderer.forceContextLoss?.();
}

// Put the depth operation in the shader source so material clones and custom
// onBeforeCompile hooks keep it. The hardware path compiles the original main.
export function createFlightEffectMaterial(options) {
    const material = new THREE.ShaderMaterial(options);
    const renameMain = '#ifdef USE_LOGDEPTHBUF\n#define main flightEffectMain\n#endif\n';
    material.vertexShader = '#include <logdepthbuf_pars_vertex>\n' + renameMain + material.vertexShader + `
#ifdef USE_LOGDEPTHBUF
#undef main
void main() {
    flightEffectMain();
    vFragDepth = 1.0 + gl_Position.w;
    vIsPerspective = float(projectionMatrix[2][3] == -1.0);
}
#endif`;
    material.fragmentShader = '#include <logdepthbuf_pars_fragment>\n' + renameMain + material.fragmentShader + `
#ifdef USE_LOGDEPTHBUF
#undef main
void main() {
    flightEffectMain();
    #include <logdepthbuf_fragment>
}
#endif`;
    return material;
}

// The surface inside a ray-traced volume can be nearer than the proxy mesh.
// The fragment shader supplies its positive camera-space depth in flightEyeDepth.
export function createFlightRayMaterial(options) {
    return new THREE.ShaderMaterial({...options,
        vertexShader:`varying vec2 depthProjection;
#define main flightRayMain
${options.vertexShader}
#undef main
void main() {
    flightRayMain();
    depthProjection = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
}`,
        fragmentShader:`#include <logdepthbuf_pars_fragment>
varying vec2 depthProjection;
float flightEyeDepth;
#define main flightRayMain
${options.fragmentShader}
#undef main
void main() {
    flightRayMain();
#ifdef USE_LOGDEPTHBUF
    gl_FragDepth = log2(1. + flightEyeDepth) * logDepthBufFC * .5;
#else
    gl_FragDepth = clamp(depthProjection.y / flightEyeDepth - depthProjection.x, 0., 1.);
#endif
}`,
    });
}

export function cockpitDepthMaterial(){
    // Clip-space near depth, independent of flight FOV and logarithmic
    // world depth. No colour, no shadows, never in the captured skies.
    return new THREE.ShaderMaterial({colorWrite:false,
        vertexShader:`void main(){
            gl_Position=vec4(position.xy,0.,1.);
            #ifdef USE_REVERSEDEPTHBUF
                gl_Position.z=1.;
            #else
                gl_Position.z=-1.;
            #endif
        }`,fragmentShader:'void main(){gl_FragColor=vec4(0.);}'});
}
