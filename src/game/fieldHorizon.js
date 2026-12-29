import * as THREE from 'three';
import {fieldModels} from './fieldHorizons.generated.js';
import {sampleRank,screenCoverage} from './screenCoverage.js';
import {LOCATIONS} from './data.js';
import {GRAVEYARD_MODEL_WRECKS} from './graveyardLayout.js';
import {SHARDBELT_VISIBILITY_RANGE} from './asteroidTerrain.js';

function unpack(key){
    const [center,step,packed]=fieldModels[key],bytes=atob(packed);
    const count=bytes.charCodeAt(0)+(bytes.charCodeAt(1)<<8);
    const positions=new Float32Array(count*3),indices=[];
    const colors=key==='crown'?new Uint8Array(count*3):null;
    let offset=2;
    for(let i=0;i<positions.length;i+=3){
        for(let j=0;j<3;j++)positions[i+j]=center[j]+step[j]*(bytes.charCodeAt(offset++)-127.5);
        if(colors)for(let j=0;j<3;j++)colors[i+j]=bytes.charCodeAt(offset++);
    }
    let previous=0;
    while(offset<bytes.length){
        let n=0,shift=0,b;
        do{b=bytes.charCodeAt(offset++);n|=(b&127)<<shift;shift+=7;}while(b&128);
        previous+=(n>>>1)^-(n&1);
        indices.push(previous);
    }
    return {positions,indices,colors};
}

function createCrown(close){
    const {positions,indices,colors}=unpack('crown'),geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
    geometry.setIndex(indices);
    const material=new THREE.MeshStandardMaterial({color:new THREE.Color(.74,.79,.86),flatShading:true,
        vertexColors:true,side:THREE.DoubleSide,roughness:.92});
    screenCoverage(material,close);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='shardbelt-horizon';
    mesh.position.fromArray(LOCATIONS.shardbelt.position);
    mesh.raycast=()=>{};
    return mesh;
}

// All fourteen distant hulks share one draw. Keep the low vertices and the
// canonical index list immutable. Only a change of visible ships updates the
// short index buffer used for display, never collision or picking.
function createWreckField(configs = GRAVEYARD_MODEL_WRECKS){
    const wrecks=new Map(),vertices=[],slots=[],indices=[],models=new Map();
    const weight=new Float32Array(configs.length);
    const point=new THREE.Vector3(),rotation=new THREE.Quaternion();
    const origin=new THREE.Vector3(...LOCATIONS['mourning-line'].position);
    for(const config of configs){
        const key=config.modelKey??config.class;
        if(!models.has(key))models.set(key,unpack(key));
        const source=models.get(key);
        const first=vertices.length/3,start=indices.length,slot=wrecks.size;
        rotation.setFromEuler(new THREE.Euler(...config.rotation));
        let radius=0;
        for(let i=0;i<source.positions.length;i+=3){
            point.fromArray(source.positions,i).multiplyScalar(config.scale).applyQuaternion(rotation);
            radius=Math.max(radius,point.length());
            vertices.push(point.x+config.local[0],point.y+config.local[1],point.z+config.local[2]);
            slots.push(slot);
        }
        for(const v of source.indices)indices.push(first+v);
        const bounds=new THREE.Sphere(new THREE.Vector3(...config.local).add(origin),radius+1);
        wrecks.set(config.id,{slot,start,end:indices.length,bounds,close:{value:0},loaded:{value:0}});
    }
    const geometry=new THREE.BufferGeometry(),canonical=new Uint16Array(indices);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('wreckIndex',new THREE.Uint8BufferAttribute(slots,1));
    const buffer=new THREE.BufferAttribute(canonical.slice(),1).setUsage(THREE.DynamicDrawUsage);
    geometry.setIndex(buffer);
    const material=new THREE.MeshStandardMaterial({color:0x81796e,flatShading:true,side:THREE.DoubleSide,metalness:.27,roughness:.88});
    material.onBeforeCompile=shader=>{
        shader.uniforms.nearWreck={value:weight};
        shader.vertexShader=`attribute float wreckIndex;
            uniform float nearWreck[${weight.length}]; varying float closeShare;
        `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            closeShare=nearWreck[int(wreckIndex)];`);
        shader.fragmentShader='varying float closeShare;\n'+shader.fragmentShader.replace('void main() {',`void main() {
            if(closeShare>0.0){
                ${sampleRank}
                if(sampleRank<closeShare)discard;
            }`);
    };
    material.customProgramCacheKey=()=>'wreck-horizon-v1';
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='mourning-line-horizon';
    mesh.position.copy(origin);
    mesh.raycast=()=>{};
    let last=-1;
    function draw(frustum){
        let mask=0;
        for(const row of wrecks.values()){
            weight[row.slot]=row.close.value;
            if(row.close.value<1 && frustum.intersectsSphere(row.bounds))mask|=1<<row.slot;
        }
        if(mask===last)return;
        last=mask;
        let count=0;
        for(const row of wrecks.values()){
            if(!(mask&(1<<row.slot)))continue;
            for(let i=row.start;i<row.end;i++)buffer.array[count++]=canonical[i];
        }
        geometry.setDrawRange(0,count);
        mesh.visible=!!count;
        if(count){buffer.clearUpdateRanges();buffer.addUpdateRange(0,count);buffer.needsUpdate=true;}
    }
    return {mesh,wrecks,draw};
}

export class FieldHorizon{
    root=new THREE.Group();
    close={value:0};
    crown=createCrown(this.close);
    finishes=new WeakMap();
    constructor(terrain,looseRocks,wrecks){
        this.field=createWreckField(wrecks);
        this.root.name='field-horizons';
        this.root.add(this.crown,this.field.mesh);
        const materials=new Set(looseRocks.map(batch=>batch.mesh.material));
        materials.add(terrain.children[0].material);
        for(const material of materials)screenCoverage(material,undefined,this.close);
    }
    approachCrown(distanceSq){
        const range=SHARDBELT_VISIBILITY_RANGE;
        this.close.value=1-THREE.MathUtils.smoothstep(distanceSq,(range*.72)**2,range**2);
        this.crown.visible=this.close.value<1;
    }
    bind(wreck,collision){
        const row=this.field.wrecks.get(wreck.name);
        const lower=collision?row.loaded:undefined,upper=collision?row.close:row.loaded;
        const local=new Map();
        wreck.traverse(child=>{
            if(!child.isMesh)return;
            const base=child.material;
            const first=this.finishes.get(base);
            if(!first){
                this.finishes.set(base,{upper,compile:base.onBeforeCompile,key:base.customProgramCacheKey()});
                screenCoverage(base,lower,upper);
                return;
            }
            if(first.upper===upper)return;
            // Copies share geometry, textures and the linked program. Only a
            // draw at a different distance needs separate coverage uniforms.
            let finish=local.get(base);
            if(!finish){
                finish=base.clone();
                finish.onBeforeCompile=first.compile;
                finish.customProgramCacheKey=()=>first.key;
                screenCoverage(finish,lower,upper);
                base.addEventListener('dispose',()=>finish.dispose());
                local.set(base,finish);
            }
            child.wreckFinish={base,finish,upper,shared:first.upper};
        });
    }
    approachWreck(wreck,distanceSq,focalHeight,rangeShare,reveal){
        const row=this.field.wrecks.get(wreck.name);
        const pixels=row.bounds.radius*focalHeight/Math.max(1,Math.sqrt(distanceSq)-row.bounds.radius);
        row.close.value=rangeShare*THREE.MathUtils.smoothstep(pixels,8,19);
        row.loaded.value=wreck.userData.collisionWreck?0:row.close.value*reveal;
        wreck.visible=(wreck.userData.collisionWreck?row.close.value:row.loaded.value)>0;
    }
}
