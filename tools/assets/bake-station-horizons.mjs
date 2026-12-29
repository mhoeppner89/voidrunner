// Run after bake-station-fallbacks.mjs. The always-resident level is drawn
// below ~10 screen pixels, or during a network failure. Keep the actual
// connected pieces which make up the outline, even thin isolated yard rails.
// node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-station-horizons.mjs
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import * as THREE from 'three';
import {MeshoptSimplifier} from 'meshoptimizer';
import {LOCATIONS} from '../../src/game/data.js';
import {stationModelId} from '../../src/game/stationTemplates.js';
import {loadStationSystem} from '../../src/game/stationArchives.js';
import {prepareStationGeometry} from '../../src/game/stationLod.js';

await MeshoptSimplifier.ready;
const size=56, directions=23;
const scale=1.125;
const partKey=site=>stationModelId(site)+(site.assemblyHull?'/'+site.assemblyHull:'');

function parts(geometry,yard){
    const points=geometry.position,indices=geometry.index.array;
    const parents=Uint32Array.from({length:points.count},(_,i)=>i);
    function find(i){
        while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}
        return i;
    }
    for(let i=0;i<indices.length;i+=3){
        const root=find(indices[i]);
        parents[find(indices[i+1])]=root;
        parents[find(indices[i+2])]=root;
    }
    const surfaces=[],labels=new Uint32Array(indices.length/3);
    const groups=new Map();
    for(let i=0;i<indices.length;i+=3){
        const id=find(indices[i]);
        let group=groups.get(id);
        if(!group){
            group={id:surfaces.length,indices:[],pixels:[],offset:indices[i]};
            surfaces.push(group);groups.set(id,group);
        }
        labels[i/3]=group.id;
        group.indices.push(indices[i],indices[i+1],indices[i+2]);
    }
    // Project the unmodified model from a sphere of sight lines. Count only
    // exposed pixels. This also keeps light panels in front of larger walls.
    const view=new THREE.Matrix4(),v=new THREE.Vector3(),eye=new THREE.Vector3();
    const p=new Float32Array(points.count*3),depth=new Float32Array(size*size),mask=new Int32Array(depth.length);
    let total=0;
    for(let k=0;k<directions;k++){
        const y=(k+.5)*2/directions-1,r=Math.sqrt(1-y*y),a=k*2.39996323;
        eye.set(r*Math.cos(a),y,r*Math.sin(a));
        view.lookAt(eye,new THREE.Vector3(),new THREE.Vector3(0,1,0)).invert();
        for(let j=0;j<points.count;j++){
            v.fromBufferAttribute(points,j).applyMatrix4(view);
            p[j*3]=v.x*size/256+size/2-.5;p[j*3+1]=v.y*size/256+size/2-.5;p[j*3+2]=v.z;
        }
        mask.fill(-1);depth.fill(-Infinity);
        for(let i=0;i<indices.length;i+=3){
            const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
            const x=p[a],y=p[a+1],u=p[b]-x,v=p[b+1]-y,w=p[c]-x,h=p[c+1]-y;
            const det=u*h-v*w;
            if(Math.abs(det)<1e-8)continue;
            const x0=Math.max(0,Math.ceil(Math.min(x,p[b],p[c]))),x1=Math.min(size-1,Math.floor(Math.max(x,p[b],p[c])));
            const y0=Math.max(0,Math.ceil(Math.min(y,p[b+1],p[c+1]))),y1=Math.min(size-1,Math.floor(Math.max(y,p[b+1],p[c+1])));
            for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
                const l=((col-x)*h-(row-y)*w)/det,m=((row-y)*u-(col-x)*v)/det;
                if(l<0||m<0||l+m>1)continue;
                const z=l*p[b+2]+m*p[c+2]+(1-l-m)*p[a+2],cell=row*size+col;
                if(z>depth[cell]){depth[cell]=z;mask[cell]=labels[i/3];}
                const list=surfaces[labels[i/3]].pixels;
                list.push(cell+k*mask.length);
            }
        }
        for(const id of mask)if(id>=0){total++;surfaces[id].exposed=(surfaces[id].exposed??0)+1;}
    }
    const distances=new Uint8Array(mask.length*directions);
    const candidates=surfaces.filter(s=>s.exposed);
    for(const s of candidates)s.pixels=[...new Set(s.pixels)];
    const selection=[];
    let covered=0;
    while(selection.length<(yard?260:130)&&covered<total*.965){
        let best=null,high=0;
        for(const s of candidates){
            if(s.selected)continue;
            let newly=0;
            for(const i of s.pixels)newly+=1-distances[i];
            const score=(newly+.085*s.exposed)/(1+Math.min(s.indices.length,600)*.001);
            if(score>high){high=score;best=s;}
        }
        if(!best)break;
        best.selected=true;
        for(const i of best.pixels){covered+=1-distances[i];distances[i]=1;}
        selection.push(best);
    }
    return selection;
}

// Most open yards are built from long, very thin girders. Preserve the three
// edge vectors at 1/8-unit precision. Quantizing each corner independently
// at the hull scale can flatten an entire row of girders to zero thickness.
function boxEdges(p){
    const origin=p[0],others=p.slice(1).map(v=>v.clone().sub(origin)).sort((a,b)=>a.lengthSq()-b.lengthSq());
    const edges=[];
    for(const v of others){
        if(edges.every(e=>Math.abs(v.dot(e))<.035*(v.length()+e.length())))edges.push(v);
        if(edges.length===3)break;
    }
    if(edges.length<3)return;
    for(let i=1;i<8;i++){
        const point=new THREE.Vector3();
        for(let axis=0;axis<3;axis++)if(i&(1<<axis))point.add(edges[axis]);
        if(!others.some(v=>v.distanceToSquared(point)<.007))return;
    }
    return [origin,...edges];
}

function pack(geometry,selection,blocks){
    const data=[],coordinates=[],palettes=[];
    let vertexCount=0,indexCount=0;
    function encode(n,out=data){
        while(n>=128){out.push(128+(n&127));n>>>=7;}
        out.push(n);
    }
    for(const surface of selection){
        let vertex=0,part=-1;
        for(let i=0;i<blocks.length;i++){
            const bytes=blocks[i];
            if(!bytes)continue;
            vertex+=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true);
            if(vertex>surface.offset){part=i;break;}
        }
        let indices=new Uint32Array(surface.indices);
        const points=geometry.position.array;
        if(indices.length>36){
            const [simple]=MeshoptSimplifier.simplify(indices,points,3,36,2.1,['ErrorAbsolute','Sparse']);
            if(simple.length)indices=simple;
        }
        const [remap,count]=MeshoptSimplifier.compactMesh(indices);
        const vertices=count===8 && indices.length===36 ? [] : null;
        const packed=new Int8Array(count*3);
        for(let v=0;v<remap.length;v++){
            if(remap[v]===0xffffffff)continue;
            if(vertices)vertices[remap[v]]=new THREE.Vector3().fromArray(points,v*3);
            for(let axis=0;axis<3;axis++){
                const n=Math.round(points[v*3+axis]/scale);
                if(n>127||n<-128)throw Error('Bounds '+n);
                packed[remap[v]*3+axis]=n;
            }
        }
        if(!palettes.includes(part))palettes.push(part);
        data.push(palettes.indexOf(part));
        const box=vertices && boxEdges(vertices);
        if(box){
            vertexCount+=8;indexCount+=36;
            encode(0);
            for(const vector of box)for(const value of vector){
                const q=Math.round(value*8);
                encode(q<0?-2*q-1:2*q);
            }
            continue;
        }
        vertexCount+=count;indexCount+=indices.length;
        encode(count);encode(indices.length/3);
        // Keep the topology stream contiguous. Adjacent vertices on a rail
        // often share one or two coordinates. A signed byte delta wraps
        // exactly in the original 8-bit grid, even across a 255-unit jump.
        for(let axis=0;axis<3;axis++){
            let last=0;
            for(let i=axis;i<packed.length;i+=3){
                const delta=(packed[i]-last)<<24>>24;
                coordinates.push((delta<<1)^(delta>>31));
                last=packed[i];
            }
        }
        let last=0;
        for(const v of indices){
            const d=v-last;
            encode(d<0?-2*d-1:2*d);
            last=v;
        }
    }
    const header=[];
    for(const n of [vertexCount,indexCount,data.length])encode(n,header);
    return {palettes,mesh:Buffer.concat([Buffer.from(header),Buffer.from(data),Buffer.from(coordinates)]).toString('base64')};
}

const layouts={},paints={};
for(const site of Object.values(LOCATIONS)){
    if(site.kind!=='station')continue;
    const archive=await loadStationSystem(site.systemId),entry=archive.ports[site.id],key=partKey(site);
    if(!layouts[key]){
        const geometry=prepareStationGeometry(archive,site.id,0);
        const selected=parts(geometry,key.includes('shipyard'));
        layouts[key]=pack(geometry,selected,entry.parts.map(i=>i===null?null:archive.blocks[i]));
    }
    const {palettes}=layouts[key];
    paints[site.id]=entry.palettes.map(colors=>palettes.map(i=>colors[i]??0x8097aa));
}
const source='// Generated by tools/assets/bake-station-horizons.mjs from the flight archives.\n'+
    'export const horizonScale='+scale+';\nexport const horizonModels='+JSON.stringify(Object.fromEntries(Object.entries(layouts).map(([k,v])=>[k,v.mesh])),null,2)+';\n'+
    'export const horizonPaint='+JSON.stringify(paints)+';\n';
console.log(Object.keys(layouts).length,'layouts',source.length,'bytes',gzipSync(source).length,'compressed');
await writeFile(new URL('../../src/game/stationHorizons.generated.js',import.meta.url),source);
