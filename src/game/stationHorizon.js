import * as THREE from 'three';
import {stationModelId} from './stationTemplates.js';
import {stationFinishIndex} from './stationDressing.js';
import {createFlightEffectMaterial} from './flightDepth.js';
import {horizonModels,horizonScale,horizonPaint} from './stationHorizons.generated.js';

const boxIndices=[0,1,3,3,2,0,4,6,7,7,5,4,0,4,5,5,1,0,2,3,7,7,6,2,0,2,6,6,4,0,1,5,7,7,3,1];

// At system scale, a real dock can fit between adjacent pixel centres.
// Integrate its unresolved running lights into a small, soft point. One
// buffer covers the system and stays unchanged until the next transfer.
export class StationLights extends THREE.Points{
    constructor(capacity){
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*capacity),3));
        geometry.setAttribute('lamp',new THREE.BufferAttribute(new Float32Array(4*capacity),4));
        geometry.setDrawRange(0,0);
        const material=createFlightEffectMaterial({
            uniforms:{drawHeight:{value:1}},
            transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
            vertexShader:`
                attribute vec4 lamp;
                uniform float drawHeight;
                varying vec4 light;
                void main(){
                    vec3 p=(modelViewMatrix*vec4(position,1.)).xyz;
                    float diameter=lamp.w*projectionMatrix[1][1]*drawHeight/max(1.,-p.z);
                    light=vec4(mix(vec3(1.,.96,.89),lamp.rgb,.56),.48*(1.-smoothstep(1.5,5.,diameter)));
                    // Keep the near face on its sightline and behind any
                    // intervening planet, ship, gate or foreground rock.
                    p*=1.-min(.5,lamp.w/max(1.,length(p)));
                    gl_Position=projectionMatrix*vec4(p,1.);
                    gl_PointSize=4.;
                }`,
            fragmentShader:`
                varying vec4 light;
                void main(){
                    vec2 offset=4.*(gl_PointCoord-.5);
                    gl_FragColor=vec4(light.rgb,light.a*exp(-1.6*dot(offset,offset)));
                    #include <colorspace_fragment>
                }`,
        });
        super(geometry,material);
        this.name='distant-port-lights';
        this.frustumCulled=false;
    }
    raycast(){}
    setPorts(ports){
        const {position,lamp}=this.geometry.attributes;
        const tint=new THREE.Color();
        for(let i=0;i<ports.length;i++){
            const {center,radius,accent}=ports[i];
            position.setXYZ(i,center.x,center.y,center.z);
            tint.set(accent);
            lamp.setXYZW(i,tint.r,tint.g,tint.b,radius);
        }
        position.needsUpdate=lamp.needsUpdate=true;
        this.geometry.setDrawRange(0,ports.length);
        this.visible=ports.length>0;
    }
}

// This level travels with the flight code. Decode only the handful of layouts
// in the current system, before the first frame or a single network response.
export function fillStationHorizon(geometry,site,seed){
    const layout=stationModelId(site)+(site.assemblyHull?'/'+site.assemblyHull:'');
    const data=atob(horizonModels[layout]);
    const palette=horizonPaint[site.id][stationFinishIndex(site.id,seed)].map(hex=>new THREE.Color(hex));
    let offset=0;
    function next(){
        let n=0,shift=0,b;
        do{b=data.charCodeAt(offset++);n|=(b&127)<<shift;shift+=7;}while(b&128);
        return n;
    }
    function signed(){
        const n=next();
        return (n>>>1)^-(n&1);
    }
    const vertexCount=next(),indexCount=next(),topologyBytes=next();
    const positions=new Float32Array(vertexCount*3),colors=new Uint8Array(vertexCount*3);
    const indices=vertexCount>65535?new Uint32Array(indexCount):new Uint16Array(indexCount);
    const edges=new Float32Array(12),end=offset+topologyBytes;
    let coord=end,base=0,index=0;
    while(offset<end){
        const color=palette[data.charCodeAt(offset++)],count=next();
        let vertex=base/3;
        const r=Math.round(color.r*255),g=Math.round(color.g*255),b=Math.round(color.b*255);
        for(let i=base,n=base+3*(count||8);i<n;i+=3){
            colors[i]=r;colors[i+1]=g;colors[i+2]=b;
        }
        if(!count){
            for(let i=0;i<12;i++)edges[i]=signed()*.125;
            for(let v=0;v<8;v++){
                for(let j=0;j<3;j++)positions[base++]=edges[j]+(v&1?edges[3+j]:0)+(v&2?edges[6+j]:0)+(v&4?edges[9+j]:0);
            }
            for(const i of boxIndices)indices[index++]=vertex+i;
            continue;
        }
        const triangles=next();
        // Each surface starts three independent signed-byte delta runs.
        // Wrap on the same grid the station baker used before scaling.
        for(let axis=0;axis<3;axis++){
            let value=0;
            for(let i=0;i<count;i++){
                const delta=data.charCodeAt(coord++);
                value=(value+((delta>>>1)^-(delta&1)))<<24>>24;
                positions[base+3*i+axis]=value*horizonScale;
            }
        }
        base+=3*count;
        for(let i=0;i<triangles*3;i++){
            vertex+=signed();
            indices[index++]=vertex;
        }
    }
    if(offset!==end||coord!==data.length||base!==positions.length||index!==indexCount)
        throw Error('Invalid distant station mesh for '+layout);
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
    geometry.setIndex(new THREE.BufferAttribute(indices,1));
    geometry.computeBoundingSphere();
}
