import * as THREE from 'three';

// Short-range occlusion makes the depth of the recesses visible without paint.
// Depth and normals are from an independent pass through exactly the same camera.
export function studio(renderer,scene){
    const color=new THREE.WebGLRenderTarget(1,1,{samples:4});
    const surface=new THREE.WebGLRenderTarget(1,1);
    surface.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    const normals=new THREE.MeshNormalMaterial({flatShading:true});
    const screen=new THREE.Scene();
    const eye=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const uniforms={
        base:{value:color.texture},depth:{value:surface.depthTexture},normals:{value:surface.texture},
        inv:{value:new THREE.Matrix4()},pixel:{value:new THREE.Vector2()}
    };
    screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        uniforms,
        vertexShader:`varying vec2 tex;
        void main(){ tex=uv; gl_Position=vec4(position,1.); }`,
        fragmentShader:`varying vec2 tex;
        uniform sampler2D base,depth,normals;
        uniform mat4 inv;
        uniform vec2 pixel;
        vec3 positionAt(vec2 tc){
            vec4 r=inv*vec4(vec3(tc,texture2D(depth,tc).x)*2.-1.,1.);
            return r.xyz/r.w;
        }
        void main(){
            vec3 c=texture2D(base,tex).rgb;
            if(texture2D(depth,tex).r<.99999){
                vec3 p=positionAt(tex);
                vec3 n=normalize(texture2D(normals,tex).xyz*2.-1.);
                float sum=0.;
                for(int i=0;i<48;i++){
                    float a=float(i)*2.39996323;
                    float r=1.6+37.*pow((float(i)+.5)/48.,1.62);
                    vec3 d=positionAt(tex+round(vec2(cos(a),sin(a))*r)*pixel)-p;
                    float l=length(d);
                    sum+=max(0.,dot(n,d)/max(l,.0005)-.08)*(1.-smoothstep(.15,.83,l));
                }
                c*=exp(-4.4*sum/48.);
            }
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
        }`
    })));
    return camera=>{
        const {width:w,height:h}=renderer.domElement;
        surface.setSize(w,h);color.setSize(w,h);
        uniforms.pixel.value.set(1/w,1/h);
        uniforms.inv.value.copy(camera.projectionMatrixInverse);
        renderer.setRenderTarget(color);renderer.render(scene,camera);
        scene.overrideMaterial=normals;
        renderer.setRenderTarget(surface);renderer.render(scene,camera);
        scene.overrideMaterial=null;
        renderer.setRenderTarget(null);renderer.render(screen,eye);
    };
}
