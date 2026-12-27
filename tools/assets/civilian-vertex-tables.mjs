import {CIVILIAN_FLIGHT_MODELS} from '../../src/game/civilianFlightModels.js';
import {expandVertexTable} from '../../src/game/vertexTable.js';
import {deflateRawSync} from 'node:zlib';

const models=new Set(Object.keys(CIVILIAN_FLIGHT_MODELS).map(id=>'ships/'+id+'.glb'));

// Only tightly packed attributes with a dedicated view are candidates. Never
// change topology or merge vertices across a material or UV boundary.
export function civilianStreams(name,scene) {
    if(!models.has(name))return;
    const streams=new Map();
    for(const mesh of scene.meshes)for(const primitive of mesh.primitives){
        for(const [kind,id] of Object.entries(primitive.attributes)){
            if(!['POSITION','NORMAL','TEXCOORD_0','TANGENT'].includes(kind))continue;
            const a=scene.accessors[id],view=scene.bufferViews[a.bufferView];
            const width={VEC2:8,VEC3:12,VEC4:16}[a.type];
            if(a.componentType!==5126 || a.byteOffset || view.byteLength!==width*a.count ||
               view.byteLength<8192 || (view.byteStride && view.byteStride!==width))continue;
            streams.set(a.bufferView,{kind,width,count:a.count});
        }
    }
    return streams;
}

export class CivilianTables {
    frequencies=new Map([['NORMAL',new Map()],['TANGENT',new Map()]]);
    common=new Map();

    count(streams,views){
        for(const [i,{kind,width}] of streams){
            const usage=this.frequencies.get(kind);
            if(!usage)continue;
            const seen=new Set(),bytes=views[i];
            for(let j=0;j<bytes.length;j+=width)seen.add(bytes.toString('latin1',j,j+width));
            for(const word of seen)usage.set(word,(usage.get(word)??0)+1);
        }
    }
    finish(){
        const parts=[Buffer.from('VRG1')];
        let offset=4;
        for(const [kind,usage] of this.frequencies){
            const words=[...usage.keys()].filter(w=>usage.get(w)>=3)
                .sort((a,b)=>usage.get(b)-usage.get(a)||(a<b?-1:a>b?1:0)).slice(0,512);
            if(!words.length)continue;
            const bytes=Buffer.from(words.join(''),'latin1');
            this.common.set(kind,{offset,indices:new Map(words.map((w,i)=>[w,i]))});
            offset+=bytes.length;
            parts.push(bytes);
        }
        this.frequencies.clear();
        this.bytes=Buffer.concat(parts);
        return this.bytes;
    }
    pack({kind,width,count},bytes,standard) {
        const shared=this.common.get(kind),indices=new Map(shared?.indices);
        const commonCount=indices.size,local=[];
        const refs=Buffer.alloc(count*2);
        let previous=0;
        for(let i=0;i<count;i++){
            const word=bytes.toString('latin1',i*width,(i+1)*width);
            let id=indices.get(word);
            if(id===undefined){
                if(indices.size>=65536)return;
                id=indices.size;
                indices.set(word,id);
                local.push(word);
            }
            const delta=id-previous;
            refs[i]=delta;
            refs[i+count]=delta>>8;
            previous=id;
        }
        const data=Buffer.from(local.join(''),'latin1'),encoded=Buffer.alloc(refs.length+data.length);
        refs.copy(encoded);
        let p=refs.length;
        for(let lane=0;lane<width;lane++)
            for(let j=lane;j<data.length;j+=width)encoded[p++]=data[j];
        if(deflateRawSync(encoded).length+256>=deflateRawSync(standard).length)return;
        const table={byteOffset:0,byteStride:width,commonCount,commonOffset:shared?.offset??0,localCount:local.length};
        if(!bytes.equals(expandVertexTable(encoded,table,count,this.bytes)))throw Error('Vertex table mismatch');
        return {encoded,table};
    }
}
