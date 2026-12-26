// One ordered mask for opaque handovers. The rank is stable at flight pixel
// resolution and exactly one tier owns each sample, including on phone GPUs.
export const sampleRank=/* glsl */`
    vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
    vec2 q = mod(p, 2.0);
    float low = 2.0 * mod(q.x + q.y, 2.0) + q.y;
    vec2 hi = floor(p * 0.5);
    float rank = 4.0 * low + 2.0 * mod(hi.x + hi.y, 2.0) + hi.y;
    float sampleRank = (rank + 0.5) / 16.0;
`;
const empty={value:0},solid={value:1};
export function screenCoverage(material,lower=empty,upper=solid){
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        shader.uniforms.lodLower=lower;
        shader.uniforms.lodUpper=upper;
        shader.fragmentShader='uniform float lodLower, lodUpper;\n'+shader.fragmentShader.replace('void main() {',`void main() {
            if (lodLower > 0.0 || lodUpper < 1.0) {
                ${sampleRank}
                if (sampleRank < lodLower || sampleRank >= lodUpper) discard;
            }`);
    };
    material.customProgramCacheKey=()=>key+'/screen-coverage';
}
