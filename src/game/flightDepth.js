import * as THREE from 'three';

// Camera-space effects and the nearest canopy surface share a depth buffer
// with station plating kilometres away. Prefer hardware depth testing. On
// WebGL2 devices without clip control, use Three's logarithmic depth encoding.
export function createFlightRenderer(powerPreference, {canvas = document.createElement('canvas'), antialias = false, depth = false} = {}) {
    const context = canvas.getContext('webgl2', {
        powerPreference, alpha:false, antialias, depth, stencil:false,
    });
    if (!context) throw Error('WebGL2 is unavailable for flight.');
    const reversedDepthBuffer = Boolean(context.getExtension('EXT_clip_control'));
    if (!reversedDepthBuffer) installLogarithmicEffectDepth();
    const renderer = new THREE.WebGLRenderer({canvas, context, reversedDepthBuffer,
        logarithmicDepthBuffer:!reversedDepthBuffer});
    if (reversedDepthBuffer) {
        // Transparent panes still draw farthest first when Z decreases with distance.
        renderer.setTransparentSort((a,b) => a.groupOrder-b.groupOrder
            || a.renderOrder-b.renderOrder || a.z-b.z || a.id-b.id);
    }
    return renderer;
}

let installed = false;
function installLogarithmicEffectDepth() {
    if (installed) return;
    installed = true;
    const compile = THREE.ShaderMaterial.prototype.onBeforeCompile;
    THREE.ShaderMaterial.prototype.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        if (!renderer?.capabilities.logarithmicDepthBuffer || (!this.depthTest && !this.depthWrite)) return;
        // Built-in materials include Three's depth chunks already. Custom
        // effects supply their own main(), sometimes with early returns.
        if (shader.vertexShader.includes('logdepthbuf_vertex')) return;
        shader.vertexShader = '#include <logdepthbuf_pars_vertex>\n' +
            shader.vertexShader.replace(/void\s+main\s*\(/, 'void flightVertex(') + `
            void main() {
                flightVertex();
                vFragDepth = 1.0 + gl_Position.w;
                vIsPerspective = float(projectionMatrix[2][3] == -1.0);
            }`;
        shader.fragmentShader = '#include <logdepthbuf_pars_fragment>\n' +
            shader.fragmentShader.replace(/void\s+main\s*\(/, 'void flightFragment(') + `
            void main() {
                flightFragment();
                #include <logdepthbuf_fragment>
            }`;
    };
}
