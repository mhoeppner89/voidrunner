import * as T from 'three';
import {loadLocationPaint} from './locationPaint.js';
import {markAttributeSpan} from '../renderWork.js';
import {seededRandom} from '../random.js';
import {mines,fixtures} from './minefieldLayout.js';

// All metal fittings and the lamp lens share the casing's index buffer.
// Preserve the sphere UVs. Other parts read a white swatch under vertex paint.
function casing(phone){
    const positions=[],normals=[],colors=[],uv=[],indices=[],lens=[];
    const tint=new T.Color(),up=new T.Vector3(0,1,0);
    function piece(shape,colour,{paint=false,lamp=false}={}){
        const {position,normal,uv:coords}=shape.attributes;
        const offset=positions.length/3;
        tint.setHex(colour);
        positions.push(...position.array);normals.push(...normal.array);
        for(let i=0;i<position.count;i++){
            uv.push(paint?coords.getX(i):.985,paint?coords.getY(i):.975);
            colors.push(tint.r,tint.g,tint.b);lens.push(lamp?1:0);
        }
        for(const i of shape.index.array)indices.push(offset+i);
        shape.dispose();
    }
    const sides=phone?10:12;
    piece(new T.SphereGeometry(8,sides,6),0xffffff,{paint:true});
    piece(new T.CylinderGeometry(8.15,8.15,.85,sides,1,true),0x554d40);
    piece(new T.CylinderGeometry(8.18,8.18,.18,sides,1,true).translate(0,.35,0),0xb3a38b);
    // Opposed banks of contact horns have corroded collars and bare metal tips.
    for(let i=0;i<8;i++){
        const a=i*Math.PI/4,axis=new T.Vector3(Math.cos(a),i%2 ? .46 : -.38,Math.sin(a)).normalize();
        const q=new T.Quaternion().setFromUnitVectors(up,axis);
        piece(new T.CylinderGeometry(1.0,1.65,1.9,5,1,true).translate(0,7.85,0).applyQuaternion(q),0x82715b);
        piece(new T.ConeGeometry(.94,4.9,5,1,true).translate(0,11.1,0).applyQuaternion(q),0xb3afa1);
    }
    piece(new T.CylinderGeometry(2.6,3.2,1.4,8,1,true).translate(0,7.6,0),0x4c4941);
    piece(new T.SphereGeometry(1,8,2,0,Math.PI*2,0,Math.PI/2).scale(2.28,1.6,2.28).translate(0,8.55,0),0xffffff,{lamp:true});
    piece(new T.CylinderGeometry(2.0,1.35,2.8,6,1,true).translate(0,-8,0),0x65594c);
    piece(new T.CylinderGeometry(.42,.55,8,4,1,true).rotateZ(.15).translate(.6,-13,0),0x928779);
    piece(new T.CylinderGeometry(.32,.23,4,3,1,true).rotateZ(-.35).translate(.55,-18.7,0),0x8c8173);
    const geo=new T.BufferGeometry();
    for(const [name,values,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2],['signalLens',lens,1]])
        geo.setAttribute(name,new T.Float32BufferAttribute(values,size));
    geo.setIndex(indices);return geo;
}

function mineMaterial(clock){
    const mat=new T.MeshBasicMaterial({vertexColors:true,color:0xffffff});
    if(typeof document!=='undefined'){
        const primer=document.createElement('canvas');primer.width=primer.height=32;
        const g=primer.getContext('2d');g.fillStyle='#748065';g.fillRect(0,0,32,32);
        g.fillStyle='white';g.fillRect(30,0,2,2);
        mat.userData.paintReady=loadLocationPaint(mat,
            new URL('../../../assets/textures/locations/wardline-casing.webp',import.meta.url),primer,map=>{mat.map=map;});
    }
    mat.onBeforeCompile=shader=>{
        shader.uniforms.wardTime=clock;
        shader.vertexShader='uniform float wardTime; attribute float wardRate,signalLens;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
            float phase=float(gl_InstanceID)*.91;
            float key=max(0.,dot(mat3(instanceMatrix)*normal,vec3(-.48,.76,.44)));
            vColor.rgb*=mix(vec3(.86,.91,1.),vec3(1.06,1.02,.92),.5+.5*cos(phase))*(.46+.58*key);
            if(signalLens>.5){
                float pulse=.5+.5*sin(wardTime*wardRate+phase);
                vColor.rgb=mix(vec3(.21,.006,.003),vec3(1.45,.055,.012),pulse*pulse);
            }`);
    };
    return mat;
}

export function createMinefieldArt(group,phone){
    const transform=new T.Object3D(),color=new T.Color(),clock={value:0};
    const body=new T.InstancedMesh(casing(phone),mineMaterial(clock),mines.length);
    const idle=Math.fround(1.5);
    const rates=new T.InstancedBufferAttribute(new Float32Array(mines.length).fill(idle),1);
    body.geometry.setAttribute('wardRate',rates);
    const setMine=(i,spent,armed,x=mines[i][0],y=mines[i][1],z=mines[i][2])=>{
        transform.position.set(x,y,z);transform.scale.setScalar(spent?0:1);
        transform.rotation.set(.13*Math.sin(i),i*1.7,.15*Math.cos(i));
        transform.updateMatrix();body.setMatrixAt(i,transform.matrix);
        markAttributeSpan(body.instanceMatrix,i*16,(i+1)*16);
        const rate=armed?21:idle;
        if(rates.getX(i)!==rate){rates.setX(i,rate);rates.needsUpdate=true;}
    };
    for(let i=0;i<mines.length;i++)setMine(i,false,false);
    group.add(body);
    const fittings=[...fixtures];
    const add=(local,size,color,roll=0)=>fittings.push({local,size,color,roll});
    // Dead warning spars keep their old crossarms, torn reflectors and counterweights.
    for(const f of fixtures.filter(f=>f.size[1]===37)){
        const [x,y,z]=f.local;
        add([x,y-12,z],[13,13,12],0x625e4f,.12);
        add([x+7,y+6,z],[14,2,4],0xa58250,-.65);
        add([x-9,y+8,z],[12,7,3],0x8d7854,.23);
    }
    const rng=seededRandom('Wardline edge fragments');
    for(let i=0;i<16;i++){
        const x=(i%2?1:-1)*(1410+rng()*230),y=rng()*500-250,z=rng()*3020-1510;
        add([x,y,z],[8+rng()*24,2,9+rng()*22],i%3?0x686763:0x805b49,rng()*3);
    }
    for(const lit of [false,true]){
        const pieces=fittings.filter(f=>Boolean(f.lit)===lit);
        const batch=new T.InstancedMesh(new T.BoxGeometry(),lit?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),pieces.length);
        pieces.forEach((f,i)=>{
            transform.rotation.set(0,0,f.roll??0);
            transform.position.fromArray(f.local);transform.scale.fromArray(f.size);transform.updateMatrix();
            batch.setMatrixAt(i,transform.matrix);batch.setColorAt(i,color.setHex(f.color));
        });
        group.add(batch);
    }
    const flecks=[];
    for(let i=0;i<(phone?120:260);i++)flecks.push((rng()-.5)*2850,(rng()-.5)*700,(rng()-.5)*3350);
    const dust=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(flecks,3));
    const glitter=new T.Points(dust,new T.PointsMaterial({color:0x9b9d92,size:1.55,opacity:.38,transparent:true,depthWrite:false}));
    glitter.raycast=()=>{};group.add(glitter);
    return {setMine,clock,paintReady:body.material.userData.paintReady};
}
