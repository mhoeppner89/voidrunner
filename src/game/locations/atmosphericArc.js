import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';

// Each segment carries its opposite endpoint. Extrude in screen space to keep
// the white channel resolvable at range, with a continuous violet corona.
export function atmosphericArc(segments){
    const positions=[],ends=[],sides=[],widths=[],indices=[];
    for(const [a,b,width] of segments){
        const n=sides.length;
        positions.push(...a,...a,...b,...b);ends.push(...b,...b,...a,...a);
        sides.push(-1,1,1,-1);widths.push(width,width,width,width);
        indices.push(n,n+1,n+2,n+2,n+1,n+3);
    }
    const geo=new T.BufferGeometry();
    for(const [name,array,size] of [['position',positions,3],['other',ends,3],['sideOfLine',sides,1],['width',widths,1]])
        geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
    geo.setIndex(indices);
    const mat=createFlightEffectMaterial({uniforms:{power:{value:0}},transparent:true,depthWrite:false,
        side:T.DoubleSide,blending:T.AdditiveBlending,
        vertexShader:`attribute vec3 other;attribute float sideOfLine,width;varying float across;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.),q=modelViewMatrix*vec4(other,1.);
            vec2 d=q.xy*p.z-p.xy*q.z;vec2 n=vec2(-d.y,d.x)*inversesqrt(max(.00001,dot(d,d)));
            p.xy+=sideOfLine*n*max(width,(-p.z)*.002);
            across=sideOfLine*(gl_VertexID%4<2?1.:-1.);gl_Position=projectionMatrix*p;}`,
        fragmentShader:`uniform float power;varying float across;
        void main(){float r=abs(across);float glow=1.-smoothstep(.0,1.,r);
            vec3 c=vec3(.55,.21,1.)*glow*glow+vec3(3.2,3.8,4.)*(1.-smoothstep(.09,.30,r));
            gl_FragColor=vec4(c,power);
            #include <colorspace_fragment>
        }`});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(geo,mat);mesh.raycast=()=>{};mesh.renderOrder=5;
    return mesh;
}
