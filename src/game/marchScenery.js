import * as THREE from 'three';
import { hashString } from './random.js';
import { getTransferApproach } from './transferBerths.js';

const surfaceColors = {
    rocky: [0x343740, 0xb18e70], 'rocky-moon': [0x423e42, 0xa49c93],
    'ice-moon': [0x657886, 0xe5eee4], 'ice-planet': [0x647e85, 0xc3dfd9],
    ocean: [0x235477, 0x8a9a76], 'gas-giant': [0x835940, 0xd9c692],
    'ice-giant': [0x547387, 0xb9d0ce], comet: [0x504b49, 0xd6d4c3],
};
const localColors = {
    'thalassa:gale': [0x362f32, 0x8c7766], 'thalassa:eider': [0x8a634d, 0xe2cb9f],
    'crosswind:bale': [0x816454, 0xcbb99a], 'breakwater:palisade': [0x606664, 0xe3cda8],
    'dovetail:clinker': [0x373b44, 0x6c7277], 'siltbank:siltbank': [0x383637, 0x938579],
    'latchkey:warder': [0x69574d, 0xb59b78], 'horizon-drift:halcyon': [0x184e66, 0x809b71],
};
const rgb = n => [n >> 16, (n >> 8) & 255, n & 255];
const clamp01 = n => Math.min(1, Math.max(0,n));
const smooth = n => n * n * (3 - 2 * n);

// Sample the surface as a sphere in three dimensions. Craters remain round
// at the poles and neither the bands nor the land break at the UV seam.
function* reliefMap(location, width = 320) {
    const height=width/2, grid=new Uint8Array(32768);
    let state=hashString(location.id);
    for(let i=0;i<grid.length;i++){
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        grid[i]=state>>>24;
    }
    const sample=(x,y,z)=>grid[(x&31)+((y&31)<<5)+((z&31)<<10)]/255;
    const noise=(x,y,z)=>{
        const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
        const fx=smooth(x-ix),fy=smooth(y-iy),fz=smooth(z-iz);
        const row=(y,z)=>sample(ix,y,z)*(1-fx)+sample(ix+1,y,z)*fx;
        return (row(iy,iz)*(1-fy)+row(iy+1,iz)*fy)*(1-fz)
             + (row(iy,iz+1)*(1-fy)+row(iy+1,iz+1)*fy)*fz;
    };
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d'), pixels=context.createImageData(width,height);
    const kind=location.bodyKind, giant=kind==='gas-giant'||kind==='ice-giant';
    const [low,high]=(localColors[location.id]??surfaceColors[kind]??surfaceColors.rocky).map(rgb);
    const scars=[];
    if(!giant&&kind!=='ocean')for(let i=0;i<20;i++){
        const latitude=(grid[i*3]/255-.5)*Math.PI,longitude=grid[i*3+1]*Math.PI/128;
        const angularRadius=.04+grid[i*3+2]/1200;
        scars.push([Math.cos(latitude)*Math.cos(longitude),Math.sin(latitude),Math.cos(latitude)*Math.sin(longitude),1-Math.cos(angularRadius)]);
    }
    // The Black Mare lies under the two industrial approaches. Tideglass sits
    // on the rim of the dark polar hollow in Rimewall's ice.
    const basin=location.id==='siltbank:siltbank'?[.11,.94,.32,.18]:
        location.id==='thalassa:rimewall'?[.23,.97,.06,.044]:null;
    const sinLon=[],cosLon=[];
    for(let x=0;x<width;x++){sinLon[x]=Math.sin(x/width*2*Math.PI);cosLon[x]=Math.cos(x/width*2*Math.PI);}
    const cloudColor=[218,232,229];
    for(let y=0;y<height;y++){
        const v=y/(height-1), horizontal=Math.sin(v*Math.PI), py=Math.cos(v*Math.PI);
        for(let x=0;x<width;x++){
            const px=-horizontal*cosLon[x],pz=horizontal*sinLon[x];
            const broad=noise(px*3+8,py*3+1,pz*3+6);
            const mid=noise(px*9+broad,py*9+2,pz*9+3);
            const grain=noise(px*29+mid,py*29+broad,pz*29+1);
            let relief=broad*.49+mid*.35+grain*.16,cloud=0;
            if(giant){
                const warp=.42*(mid-.5)+.18*(broad-.5);
                const bands=Math.sin(v*64+warp*4+1.7*Math.sin(v*14));
                const fine=Math.sin(v*203+warp*8);
                relief=.49+.18*bands+.055*fine+.21*(mid-.5)+.13*(grain-.5);
                if(kind==='ice-giant')relief=.37+.55*relief+.12*horizontal;
            }else if(kind==='ocean'){
                relief=smooth(clamp01((relief-.53)*10));
                cloud=.82*smooth(clamp01((mid*.49+broad*.20+grain*.31-.59)*5.8));
            }else{
                for(const [cx,cy,cz,rad] of scars){
                    const d=(1-px*cx-py*cy-pz*cz)/rad;
                    if(d<1.5){
                        const floor=1-smooth(clamp01(d/.85)),rim=Math.max(0,1-Math.abs(d-.92)*3);
                        relief+=.24*rim-.28*floor;
                    }
                }
                if(location.id==='dovetail:clinker'){
                    const seam=.22*sinLon[x]+.10*cosLon[x]*sinLon[x]+.085*(mid-.5)+.035*(grain-.5);
                    cloud=.88*clamp01(1-Math.abs(py-seam)/(.029+.035*grain));
                }
                if(basin){
                    const d=(1-px*basin[0]-py*basin[1]-pz*basin[2])/basin[3];
                    relief+=.43*Math.max(0,1-Math.abs(d-.89)*4)-.48*(1-smooth(clamp01((d-.48)/.36)));
                }
            }
            const n=(y*width+x)*4,tone=clamp01(relief);
            for(let c=0;c<3;c++)pixels.data[n+c]=(low[c]+(high[c]-low[c])*tone)*(1-cloud)+cloudColor[c]*cloud;
            pixels.data[n+3]=255;
        }
        if((y&7)===7)yield;
    }
    context.putImageData(pixels,0,0);
    const map=new THREE.CanvasTexture(canvas);
    map.wrapS=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;
    return map;
}

export function createChartedBody(location) {
    const material = new THREE.MeshStandardMaterial({color:location.accent, roughness:location.bodyKind==='ocean'?.52:.95, fog:false});
    const body = new THREE.Mesh(new THREE.SphereGeometry(location.radius,64,40),material);
    body.name = location.name;
    return body;
}

export function* prepareChartedSurface(body,location,shouldCancel) {
    if(shouldCancel())return;
    const work=reliefMap(location);
    let step=work.next();
    while(!step.done){
        yield;
        if(shouldCancel())return;
        step=work.next();
    }
    body.material.map=step.value;
    body.material.color.setHex(0xffffff);
    body.material.needsUpdate=true;
}

export function createRingPlane(host, field) {
    const outer = field.ringOuterRadius ?? host.radius*2.2;
    const inner = host.radius*1.24, radialSteps=84;
    const geometry=new THREE.RingGeometry(inner,outer,128,radialSteps), colors=[];
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
        const u=(Math.hypot(p.getX(i),p.getY(i))-inner)/(outer-inner);
        const bright=.77+.11*Math.sin(u*46)+.09*Math.sin(u*123);
        const gap=u>.61&&u<.655?.20:1;
        colors.push(bright*gap,bright*.87*gap,bright*.7*gap);
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const ring=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.68,side:THREE.DoubleSide,depthWrite:false,fog:false}));
    // Keep the navigable arc in the ring plane.
    const spoke=new THREE.Vector3().fromArray(field.position).sub(new THREE.Vector3().fromArray(host.position)).normalize();
    const normal=new THREE.Vector3(0,1,0).addScaledVector(spoke,-spoke.y).normalize();
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    ring.name=field.name;ring.raycast=()=>{};
    return ring;
}

export function createCometTail(location,sunPosition) {
    const axis=new THREE.Vector3(...location.position).sub(new THREE.Vector3(...sunPosition)).normalize();
    const side=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(0,1,0)).normalize();
    const up=new THREE.Vector3().crossVectors(axis,side), point=new THREE.Vector3();
    const root=new THREE.Group(),r=location.radius;
    const glow=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
        vertexShader:`varying float uTail;varying vec3 vNormal;varying vec3 vView;
            void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;
              vNormal=normalMatrix*normal;uTail=uv.x;gl_Position=projectionMatrix*mv;}`,
        fragmentShader:`varying float uTail;varying vec3 vNormal;varying vec3 vView;
            void main(){float a=abs(dot(normalize(vNormal),normalize(vView)));
              gl_FragColor=vec4(mix(vec3(.72,.69,.58),vec3(.38,.52,.63),uTail),.09*a*pow(1.-uTail,1.35));}`,
    });
    // Nested dust shells give a soft core, with a wider, fainter outer tail.
    for(const width of [.27,.66,1]){
        const positions=[],uv=[],indices=[],rings=30,slices=12;
        for(let i=0;i<=rings;i++)for(let j=0;j<=slices;j++){
            const t=i/rings,angle=j/slices*2*Math.PI,spread=r*width*(.5+3.9*t);
            point.copy(axis).multiplyScalar(r*t*31).addScaledVector(side,r*5*t*t+spread*Math.cos(angle)).addScaledVector(up,spread*Math.sin(angle));
            positions.push(point.x,point.y,point.z);uv.push(t,j/slices);
            if(i<rings&&j<slices){
                const a=i*(slices+1)+j,b=a+slices+1;
                indices.push(a,b,a+1,b,b+1,a+1);
            }
        }
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
        const dust=new THREE.Mesh(geometry,glow);dust.raycast=()=>{};root.add(dust);
    }
    root.name='Dust tail';return root;
}

function paintedMetal(color) {return new THREE.MeshStandardMaterial({color,metalness:.55,roughness:.68,fog:false});}
function block(parent, material, size, position) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
    mesh.position.set(...position);parent.add(mesh);return mesh;
}

export function createSurfacePort(location, host) {
    const group=new THREE.Group(), root=new THREE.Group(), steel=paintedMetal(location.secondary??'#4b5156'), paint=paintedMetal(location.accent??'#e8ded0');
    const light=new THREE.MeshBasicMaterial({color:0xffd789,fog:false});
    const radial=new THREE.Vector3(...location.position).sub(new THREE.Vector3(...host.position));
    const altitude=radial.length()-host.radius;
    radial.normalize();
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),radial);
    root.position.copy(radial).multiplyScalar(2-altitude);
    group.add(root,createServiceBeacon());
    block(root,steel,[112,3,80],[0,-2,0]);
    for(const x of [-48,48])for(const z of [-31,31]){
        block(root,paint,[3,11,3],[x,4,z]);block(root,light,[4,1.8,4],[x,10,z]);
    }
    for(const x of [-24,24])block(root,paint,[25,5,2],[x,.4,-15]);
    block(root,paint,[18,12,16],[42,5,0]);block(root,steel,[13,5,14],[42,13,0]);
    return group;
}

export function createServiceBeacon() {
    const beacon=new THREE.Group(), metal=paintedMetal(0xa28c6b);
    block(beacon,metal,[6,14,6],[0,0,0]);
    const lamp=new THREE.Mesh(new THREE.OctahedronGeometry(4),new THREE.MeshBasicMaterial({color:0xffcd72,fog:false}));
    lamp.position.y=10;beacon.add(lamp);return beacon;
}

// Free-standing transfer rigs use flight units. The working face stops short
// of the moored hull's bow and the rear of the terminal holds the machinery.
export function createTransferFixtures(location) {
    const group=new THREE.Group();group.name='Exterior transfer berths';
    const steel=paintedMetal(0x495561),paint=paintedMetal(0xc6a367);
    const lights=new THREE.MeshBasicMaterial({color:0x8ee0de,fog:false});
    for(const type of location.berthClasses??[]){
        if(type==='pad' && location.kind!=='planet')continue;
        const berth=getTransferApproach(location,type);
        if(!berth)continue;
        const rig=new THREE.Group();rig.name=type+' transfer berth';
        rig.position.fromArray(berth.fixture).sub(new THREE.Vector3(...location.position));
        rig.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(...berth.outward));
        if(type==='pad'){
            block(rig,steel,[26,2,34],[0,-4,4]);
            for(const sign of [-1,1])block(rig,lights,[1,1,25],[sign*11,-2,4]);
            group.add(rig);continue;
        }
        const span=type==='capital'?95:type==='cargo'?70:type==='utility'?32:48;
        block(rig,steel,[span,5,20],[0,0,-10]);
        for(const sign of [-1,1]){
            const x=sign*span*.44;
            block(rig,paint,[4,type==='cargo'?22:12,5],[x,4,-5]);
            block(rig,lights,[4.6,2,5.6],[x,type==='cargo'?15:10,-5]);
            if(type==='tanker'){
                const tank=new THREE.Mesh(new THREE.CylinderGeometry(5.5,5.5,22,12),paint);
                tank.rotation.x=Math.PI/2;tank.position.set(x*.6,5,-14);rig.add(tank);
            }
        }
        if(type==='passenger')block(rig,paint,[span*.66,8,10],[0,6,-11]);
        if(type==='cargo'||type==='capital')block(rig,paint,[span*.9,3,3],[0,13,-7]);
        group.add(rig);
    }
    return group;
}
