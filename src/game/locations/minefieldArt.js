import * as T from 'three';
import {mines,fixtures} from './minefieldLayout.js';

// Combine the painted facets once. One batch draws every casing, spike and
// tether. The second draws the signal caps with phase and rate per instance.
function casing(phone){
    const positions=[],colors=[],tint=new T.Color();
    const piece=(shape,color)=>{
        const mesh=shape.index?shape.toNonIndexed():shape;
        positions.push(...mesh.attributes.position.array);
        tint.setHex(color);
        for(let i=0;i<mesh.attributes.position.count;i++)colors.push(tint.r,tint.g,tint.b);
        shape.dispose();if(mesh!==shape)mesh.dispose();
    };
    piece(new T.IcosahedronGeometry(8,phone?0:1),0x526372);
    piece(new T.CylinderGeometry(8.35,8.35,2.4,8),0xd98b48);
    for(let i=0;i<6;i++){
        const spike=new T.ConeGeometry(1.7,7,phone?3:5).translate(0,8.7,0);
        if(i<4)spike.rotateZ(Math.PI/2).rotateY(i*Math.PI/2);
        else spike.rotateZ(i===4?.65:2.72);
        piece(spike,0xb7b8ac);
    }
    piece(new T.CylinderGeometry(.48,.65,20,3).translate(0,-16,0),0xaab4b1);
    piece(new T.OctahedronGeometry(3).translate(0,-27,0),0xa58c6c);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo;
}
export function createMinefieldArt(group,phone){
    const transform=new T.Object3D(),color=new T.Color();
    const body=new T.InstancedMesh(casing(phone),new T.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:.18}),mines.length);
    const clock={value:0},glow=new T.MeshBasicMaterial({color:0xffffff});
    glow.onBeforeCompile=shader=>{
        shader.uniforms.wardTime=clock;
        shader.vertexShader='attribute float wardRate; varying float wardPulse; uniform float wardTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nwardPulse = smoothstep(-0.15,0.65,sin(wardTime * wardRate + float(gl_InstanceID)*0.9));');
        shader.fragmentShader='varying float wardPulse;\n'+shader.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(0.39,0.025,0.012),vec3(2.4,0.21,0.035),wardPulse);');
    };
    const cap=new T.OctahedronGeometry(1).scale(5.5,4.2,5.5).translate(0,7.8,0);
    const rates=new T.InstancedBufferAttribute(new Float32Array(mines.length).fill(2.7),1);
    cap.setAttribute('wardRate',rates);
    const lamps=new T.InstancedMesh(cap,glow,mines.length);
    const setMine=(i,spent,armed,x=mines[i][0],y=mines[i][1],z=mines[i][2])=>{
        transform.position.set(x,y,z);transform.scale.setScalar(spent?0:1);
        transform.rotation.set(.13*Math.sin(i),i*1.7,.15*Math.cos(i));
        transform.updateMatrix();
        body.setMatrixAt(i,transform.matrix);lamps.setMatrixAt(i,transform.matrix);
        body.instanceMatrix.needsUpdate=lamps.instanceMatrix.needsUpdate=true;
        const rate=armed?21:Math.fround(2.7);
        if(rates.getX(i)!==rate){rates.setX(i,rate);rates.needsUpdate=true;}
    };
    for(let i=0;i<mines.length;i++)setMine(i,false,false);
    group.add(body,lamps);
    transform.rotation.set(0,0,0);
    for(const lit of [false,true]){
        const pieces=fixtures.filter(f=>Boolean(f.lit)===lit);
        const batch=new T.InstancedMesh(new T.BoxGeometry(),lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.86}),pieces.length);
        pieces.forEach((f,i)=>{
            transform.position.fromArray(f.local);transform.scale.fromArray(f.size);transform.updateMatrix();
            batch.setMatrixAt(i,transform.matrix);batch.setColorAt(i,color.setHex(f.color));
        });
        group.add(batch);
    }
    return {setMine,clock};
}
