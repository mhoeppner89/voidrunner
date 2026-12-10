import * as THREE from 'three';

// A colour-only framebuffer view of the existing, resolved HDR texture. The
// ring can read its depth texture without sampling an attached texture. This
// also works when Three rendered the opaque world into an MSAA renderbuffer.
export function ringColorAttachment(renderer, sceneTarget) {
    const gl = renderer.getContext();
    const framebuffer = gl.createFramebuffer();
    const target = new THREE.WebGLRenderTarget(sceneTarget.width, sceneTarget.height, {depthBuffer: false});
    renderer.setRenderTargetFramebuffer(target, framebuffer);
    renderer.setRenderTarget(target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D,
        renderer.properties.get(sceneTarget.texture).__webglTexture, 0);
    return {
        target,
        dispose() {
            gl.deleteFramebuffer(framebuffer);
            renderer.properties.remove(target);
            target.dispose();
        },
    };
}

export function createRingVolume(surface, radius) {
    const source = surface.material.uniforms;
    const inverseRotation = surface.quaternion.clone().invert();
    const inverseMatrix = new THREE.Matrix4().makeRotationFromQuaternion(inverseRotation);
    const center = source.uPlanetCenter.value;
    const localCamera = new THREE.Vector3();
    const axis = new THREE.Vector3(0,0,1).applyQuaternion(surface.quaternion);
    const uniforms = {
        ringMap: source.uRingMap, tint: source.uTint, localCamera: {value: localCamera},
        localSun: {value: source.uSunDirection.value.clone().applyQuaternion(inverseRotation)},
        sceneDepth: {value: null}, cameraNear: {value: .08}, cameraFar: {value: 2e6},
        planetRadius: {value: radius}, weight: {value: 1},
        viewToRing: {value: new THREE.Matrix4()}, projectionInverse: {value: new THREE.Matrix4()},
    };
    // Each ray is bounded by the slab, the outer cylinder, the analytic
    // planet silhouette and the nearest opaque surface. A face-on ray
    // integrates 1.1 * H of vertical density, matching the sheet opacity.
    const material = new THREE.ShaderMaterial({
        uniforms, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
        blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
        vertexShader: `
            uniform mat4 projectionInverse, viewToRing;
            varying vec2 uvScreen;
            varying vec3 ray;
            void main() {
                uvScreen = position.xy*.5+.5;
                vec4 projected = projectionInverse*vec4(position.xy,1.,1.);
                ray = mat3(viewToRing)*(projected.xyz/-projected.z);
                gl_Position = vec4(position.xy,0.,1.);
            }`,
        fragmentShader: `
            uniform sampler2D ringMap, sceneDepth;
            uniform vec3 localCamera, localSun, tint;
            uniform float cameraNear, cameraFar, planetRadius, weight;
            varying vec2 uvScreen;
            varying vec3 ray;
            const float H=.004, INNER=1.3, OUTER=2.74;
            void main(){
                vec3 origin=localCamera, direction=normalize(ray);
                float depth=texture2D(sceneDepth,uvScreen).r;
                #ifdef USE_REVERSEDEPTHBUF
                float distanceZ=cameraNear/(depth+(1.-depth)*cameraNear/cameraFar);
                #elif defined(USE_LOGDEPTHBUF)
                float distanceZ=exp2(depth*log2(1.+cameraFar))-1.;
                #else
                float farDepth=min(1.,depth+1./16777216.);
                float distanceZ=cameraNear/((1.-farDepth)+farDepth*(cameraNear/cameraFar));
                #endif
                float enter=0., leave=min(100.,distanceZ*length(ray)/planetRadius);
                if(abs(direction.z)<1e-6){
                    if(abs(origin.z)>=H)discard;
                }else{
                    float a=(-H-origin.z)/direction.z, b=(H-origin.z)/direction.z;
                    enter=max(enter,min(a,b));leave=min(leave,max(a,b));
                }
                float a=dot(direction.xy,direction.xy);
                float b=dot(origin.xy,direction.xy);
                float c=dot(origin.xy,origin.xy)-OUTER*OUTER;
                if(a<1e-6){
                    if(c>0.)discard;
                }else{
                    float discriminant=b*b-a*c;
                    if(discriminant<=0.)discard;
                    float root=sqrt(discriminant);
                    enter=max(enter,(-b-root)/a);leave=min(leave,(-b+root)/a);
                }
                vec3 impact=cross(origin,direction);
                float impact2=dot(impact,impact);
                if(dot(origin,origin)<1.)discard;
                if(impact2<1.){
                    float hit=-dot(origin,direction)-sqrt(1.-impact2);
                    if(hit>0.)leave=min(leave,hit);
                }
                if(leave<=enter)discard;
                float stepLength=(leave-enter)/16.;
                float light=0., transmission=1.;
                float bright=.62+.38*abs(localSun.z);
                for(int i=0;i<16;i++){
                    vec3 p=origin+direction*(enter+(float(i)+.5)*stepLength);
                    float t=(length(p.xy)-INNER)/(OUTER-INNER);
                    if(t<=0.||t>=1.)continue;
                    vec4 band=texture2D(ringMap,vec2(t,.5));
                    float edges=smoothstep(0.,.035,t)*(1.-smoothstep(.955,1.,t));
                    float vertical=1.-smoothstep(.1*H,H,abs(p.z));
                    float tau=-log(max(.001,1.-band.a*edges*.66));
                    float alpha=1.-exp(-tau*vertical*stepLength/(1.1*H));
                    float along=dot(p,localSun);
                    float perp=length(p-localSun*along);
                    float shadow=mix(.18,1.,smoothstep(.92,1.14,perp));
                    shadow=mix(shadow,1.,smoothstep(-.4,1.6,along));
                    light+=transmission*alpha*(.72+.5*band.r)*bright*shadow;
                    transmission*=1.-alpha;
                    if(transmission<.005)break;
                }
                float opacity=1.-transmission;
                if(opacity<.001)discard;
                gl_FragColor=vec4(tint*(light/opacity),1.-pow(transmission,weight));
            }`,
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
    mesh.frustumCulled=false;
    mesh.raycast=()=>{};
    return {
        mesh, localCamera, bounds: new THREE.Sphere(center.clone(),radius*2.741),
        // Height controls the handoff above the bands. Looking along the
        // plane, the 140-unit rim still spans several pixels from a radius
        // away. Fade over a longer radial approach from either side.
        nearWeight(position) {
            localCamera.copy(position).sub(center).applyQuaternion(inverseRotation).divideScalar(radius);
            const radial=Math.hypot(localCamera.x,localCamera.y);
            const gap=Math.max(0,1.3-radial,radial-2.74);
            const heightFade=THREE.MathUtils.smoothstep(Math.abs(localCamera.z),.06,.42);
            const radialFade=THREE.MathUtils.smoothstep(gap,.8,3.2);
            return (1-heightFade)*(1-radialFade);
        },
        intersectsFrustum(frustum) {
            for(const plane of frustum.planes){
                const distance=plane.distanceToPoint(center);
                if(distance>=0)continue;
                const axial=Math.min(1,Math.abs(plane.normal.dot(axis)));
                const radial=Math.sqrt(1-axial*axial);
                if(distance < -radius*(2.74*radial+.004*axial+.002))return false;
            }
            return true;
        },
        update(camera,target,weight) {
            uniforms.viewToRing.value.multiplyMatrices(inverseMatrix,camera.matrixWorld);
            uniforms.projectionInverse.value.copy(camera.projectionMatrixInverse);
            uniforms.cameraNear.value=camera.near;
            uniforms.cameraFar.value=camera.far;
            uniforms.sceneDepth.value=target.depthTexture;
            uniforms.weight.value=weight;
        },
    };
}
