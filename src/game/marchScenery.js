import {createFlightEffectMaterial} from './flightDepth.js';
import * as THREE from 'three';
import { hashString } from './random.js';
import { getTransferApproach } from './transferBerths.js';

const surfaceColors = {
    rocky: [0x343740, 0xb18e70], 'rocky-moon': [0x423e42, 0xa49c93],
    'ice-moon': [0x657886, 0xe5eee4], 'ice-planet': [0x647e85, 0xc3dfd9],
    temperate: [0x254d63, 0x97a57c], 'dwarf-planet': [0x5f6770,0xbabfb5],
    ocean: [0x235477, 0x8a9a76], 'gas-giant': [0x835940, 0xd9c692],
    'ice-giant': [0x547387, 0xb9d0ce], comet: [0x504b49, 0xd6d4c3],
};
const localColors = {
    'redwake:carmine':[0x523f41,0xa47a69], 'ember-drift:ferrum':[0x332b2d,0xcd6843],
    'slatefall:gable':[0x655b56,0xa7998b], 'coppercut:vitria':[0x474347,0x916453],
    'coppercut:garnet':[0x75534b,0xc99677], 'torchline:bellows':[0x564d55,0xddc9ad],
    'ringflame:crucible':[0x76564d,0xb99883], 'saltvault:saltern':[0x898073,0xe6dfc8],
    'ironlock:gaol':[0x6c4540,0xb27159], 'sable-cut:pike':[0x36383c,0x797470],
    'hushstep:hush':[0x423e43,0x948780], 'hushstep:anchor':[0x25262c,0x585358],
    'pale-ring:cantle':[0x4f697e,0xbac4b7], 'boreal:boreal':[0x44778f,0xd5e9ec],
    'farwatch:cowl':[0x383b42,0x787976], 'parallax:aster':[0x667485,0xbac3bc],
    'parallax:skein':[0x8a8078,0xddd0ad], 'sidereal:merit':[0x5e7a86,0xc3c5aa],
    'longwatch:cusp':[0x4c4750,0xa79b92], 'tripoint:confluence':[0x64646c,0xc0ae92],
    'triskel:petrel':[0x66848f,0xd6e2df], 'triskel:brim':[0x402d2d,0xcf714b],
    'lazaret:hemlock':[0x756257,0xcaad83], 'wardstone:hail':[0x64727c,0xc2d0cb],
    'verdant:trellis':[0x4c6469,0xbbd4d6], 'morrow:morrow':[0x626475,0xc4a17d],
    'vireo:vireo':[0x225472,0x92a97c], 'lumen:lumen':[0x163b63,0x648b76],
    'keelward:hinge':[0x6a6769,0xc9b89f], 'harrowbank:range':[0x8f8c88,0xe3dfcd],
    'braidwater:cistern':[0x334f87,0x88b8ca], 'watchfire:beacon':[0x37353d,0x94827d],
    'unmoored:pilgrim':[0x131824,0x303744], 'unmoored:hearth':[0x393d43,0x756d69],
    'argent:brand':[0x30252a,0xd2582d], 'anvil:callus':[0x544845,0xc7b29b],
    'bulwark:ward':[0x455d6b,0xd1cbad], 'keelworks:tenon':[0x25252b,0xb0a79b],
    'spindle:fallow':[0x775c4e,0xd9bd8b], 'wardline:brindle':[0x1b4354,0x707c68],
    'wardline:vigil':[0x2b272b,0x795046], 'serein:serein':[0x806456,0xd2b294],
    'ash-register:cauter':[0x342f36,0xbc603c], 'crownlight:crownlight':[0x20516c,0xa8ac7a],
    'crownlight:porcelain':[0x7b7771,0xe7ddd0],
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
    const kind=location.bodyKind, giant=kind==='gas-giant'||kind==='ice-giant'||kind==='rogue-giant';
    const [low,high]=(localColors[location.id]??surfaceColors[kind]??surfaceColors.rocky).map(rgb);
    const archipelago=location.id==='crownlight:crownlight';
    const ocean=kind==='ocean'||kind==='temperate'&&location.id!=='serein:serein';
    const scar=location.id==='anvil:callus'||location.id==='crownlight:porcelain';
    const salt=location.id==='serein:serein';
    const basalt=['ash-register:cauter','argent:brand','ember-drift:ferrum','coppercut:vitria','triskel:brim'].includes(location.id);
    const aurora=location.id==='bulwark:ward', iceCap=location.id==='wardline:brindle';
    const dusk=location.id==='morrow:morrow', glacier=location.id==='verdant:trellis';
    const range=location.id==='harrowbank:range', pinnedStorm=location.id==='vireo:vireo';
    const plankton=location.id==='lumen:lumen', whitePoles=location.id==='keelward:hinge';
    const fractures=location.id==='boreal:boreal'||location.id==='triskel:petrel';
    const dustFront=location.id==='lazaret:hemlock', polar=location.id==='tripoint:confluence';
    const bellows=location.id==='torchline:bellows', saltFlat=location.id==='saltvault:saltern';
    const stripe=location.id==='hushstep:hush';
    const scars=[];
    if(!giant&&!ocean)for(let i=0;i<20;i++){
        const latitude=(grid[i*3]/255-.5)*Math.PI,longitude=grid[i*3+1]*Math.PI/128;
        const angularRadius=.04+grid[i*3+2]/1200;
        scars.push([Math.cos(latitude)*Math.cos(longitude),Math.sin(latitude),Math.cos(latitude)*Math.sin(longitude),1-Math.cos(angularRadius)]);
    }
    if(range) for(let n=-3;n<=3;n++){
        const a=n*.12+.38;
        scars.push([Math.sin(a)*.74,Math.cos(a),Math.sin(a)*.67,.0016+.0006*(n%2)]);
    }
    // The Black Mare lies under the two industrial approaches. Tideglass sits
    // on the rim of the dark polar hollow in Rimewall's ice.
    const basin=location.id==='siltbank:siltbank'?[.11,.94,.32,.18]:
        location.id==='thalassa:rimewall'?[.23,.97,.06,.044]:
        location.id==='anvil:callus'?[.13,.95,.28,.051]:
        location.id==='crownlight:porcelain'?[.59,.72,.36,.085]:null;
    const sinLon=[],cosLon=[];
    for(let x=0;x<width;x++){sinLon[x]=Math.sin(x/width*2*Math.PI);cosLon[x]=Math.cos(x/width*2*Math.PI);}
    const cloudColor=aurora?[107,225,173]:plankton?[101,182,212]:[218,232,229];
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
                if(bellows){
                    const crest=Math.abs(py-.16*Math.sin(px*6+.46*Math.sin(pz*8))-.16*(mid-.5));
                    cloud=.79*clamp01(1-crest/.085);
                }
                if(aurora){
                    const curtain=Math.abs(py)-.89-.045*Math.sin(x/width*6*Math.PI+mid);
                    cloud=.8*clamp01(1-Math.abs(curtain)/.038);
                }
            }else if(ocean){
                if(archipelago){
                    const belt=Math.abs(py-.38*Math.sin(x/width*4*Math.PI));
                    relief=smooth(clamp01((mid*.55+grain*.45-.40-belt*.65)*8));
                }else relief=smooth(clamp01((relief-.53)*10));
                cloud=.82*smooth(clamp01((mid*.49+broad*.20+grain*.31-.59)*5.8));
                if(pinnedStorm){
                    const eye=Math.hypot(px-.37,pz-.26)+.06*(grain-.5);
                    if(py>0)cloud=Math.max(cloud*smooth(clamp01((eye-.10)/.05)),.88*clamp01(1-Math.abs(eye-.19)/.09));
                }
                if(plankton){
                    const flat=.48*Math.sin(x/width*4*Math.PI)+.10*(mid-.5);
                    cloud=Math.max(cloud*.50,.60*clamp01(1-Math.abs(py-flat)/.05)*(.5+.5*grain));
                }
                if(iceCap)cloud=Math.max(cloud,smooth(clamp01((Math.abs(py)-.74+.06*(mid-.5))*17)));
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
                if(saltFlat){
                    const seabed=clamp01((py+.76*px-.10)*4);
                    const cracks=Math.min(Math.abs(Math.sin(px*31+mid*2)),Math.abs(Math.sin((pz*.72+py*.45)*29+broad)));
                    cloud=.82*seabed*smooth(clamp01(cracks*4));
                }
                if(stripe)cloud=.76*clamp01(1-Math.abs(py-.31*px-.12*Math.sin(pz*4)-.1*(mid-.5))/.078);
                if(fractures){
                    const seam=Math.abs(pz-.31*px-.3*Math.sin(px*6)-.22*(mid-.5));
                    const fork=Math.abs(pz+.42*px+.2*Math.sin(px*8)+.11*(mid-.5));
                    relief+=.37-.52*clamp01(1-Math.min(seam,fork*1.7)/.06);
                }
                if(dustFront)relief+=.25*Math.sin(pz*27+px*3+.5*mid)*smooth(clamp01(py+.2));
                if(polar)cloud=smooth(clamp01((Math.abs(py)-.68+.09*(mid-.5))*12));
                if(glacier){
                    const fault=.15+.45*px+.12*(broad-.5);
                    cloud=.86*clamp01((.32-Math.abs(pz-fault))*9)*clamp01((py-.09)*4);
                }
                if(whitePoles)cloud=.9*smooth(clamp01((Math.abs(py)-.78+.08*(mid-.5))*13));
                if(dusk){
                    const day=px*.70-pz*.71;
                    relief+=.14*clamp01((day+.12)*4);
                    cloud=.68*smooth(clamp01((-day+.12*(mid-.5))*3));
                }
                if(salt){
                    const distance=(1-(px*.19+py*.98+pz*.055))/.066;
                    cloud=Math.max(cloud,.96*(1-smooth(clamp01((distance-.74-.12*(mid-.5))/.26))));
                }
                if(basalt){
                    const molten=smooth(clamp01((mid*.7+broad*.3-.44)*7));
                    const sunFace=(location.id==='argent:brand'||location.id==='ember-drift:ferrum')?clamp01(.48+px*.46+pz*.34):1;
                    relief=.16+.8*molten*sunFace+.12*(grain-.5);
                }
                if(basin){
                    const d=(1-px*basin[0]-py*basin[1]-pz*basin[2])/basin[3];
                    if(scar)relief+=.21*(1-smooth(clamp01(d/.75)))+.18*Math.max(0,Math.cos(d*19))*(1-smooth(clamp01(d)));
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

// Backlit ice sheets bend along Petrel's fracture. They are optical dust,
// so targeting and avoidance still see the actual ice moon underneath.
function petrelPlumes(radius) {
    const group=new THREE.Group();
    const normal=new THREE.Vector3(.20,.96,.17).normalize();
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
    group.position.copy(normal).multiplyScalar(radius*.991);
    const material=createFlightEffectMaterial({
        transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
        vertexShader:'varying vec2 plumeUv; void main(){plumeUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 plumeUv;
            void main(){float u=plumeUv.x,v=plumeUv.y;
                float strand=.50+.50*pow(abs(sin(u*37.+v*1.6)),2.);
                float a=.48*strand*sin(u*3.14159)*(1.-smoothstep(.1,1.,v));
                gl_FragColor=vec4(.59,.82,.94,a);}`,
    });
    for(let sheet=0;sheet<3;sheet++){
        const geo=new THREE.PlaneGeometry(1,1,32,6),p=geo.attributes.position,uv=geo.attributes.uv;
        for(let i=0;i<p.count;i++){
            const u=uv.getX(i),v=uv.getY(i),line=u-.5;
            p.setXYZ(i,(line*.37+.11*(sheet-1))*radius,
                radius*(v*(.12+.16*Math.sin(u*Math.PI))-.018*line*line),
                radius*(.05*Math.sin(u*5+sheet)+.05*sheet+.09*v*v));
        }
        geo.computeBoundingSphere();
        const ice=new THREE.Mesh(geo,material);ice.raycast=()=>{};group.add(ice);
    }
    group.name='Petrel ice curtains';return group;
}
export function createChartedBody(location) {
    const material = new THREE.MeshStandardMaterial({color:location.accent, roughness:location.bodyKind==='ocean'?.52:.95, fog:false});
    const body = new THREE.Mesh(new THREE.SphereGeometry(location.radius,64,40),material);
    if(location.id==='triskel:petrel')body.add(petrelPlumes(location.radius));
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

export function createRingPlane(host, field, sunPosition) {
    const outer = field.ringOuterRadius ?? host.radius*2.2;
    const inner = host.radius*1.24, radialSteps=84;
    const geometry=new THREE.RingGeometry(inner,outer,128,radialSteps), colors=[];
    const p=geometry.attributes.position;
    const spoke=new THREE.Vector3().fromArray(field.position).sub(new THREE.Vector3().fromArray(host.position)).normalize();
    const normal=new THREE.Vector3(0,1,0).addScaledVector(spoke,-spoke.y).normalize();
    const orientation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    const sunward=sunPosition&&new THREE.Vector3(...sunPosition).sub(new THREE.Vector3(...host.position)).normalize();
    const shadow=sunward&&(host.id==='ringflame:crucible'||host.id==='pale-ring:cantle');
    const point=new THREE.Vector3(), red=host.id==='ringflame:crucible';
    for(let i=0;i<p.count;i++){
        const u=(Math.hypot(p.getX(i),p.getY(i))-inner)/(outer-inner);
        const bright=.77+.11*Math.sin(u*46)+.09*Math.sin(u*123);
        const gap=field.id==='braidwater:the-braids'
            ? (.49+.39*Math.cos(u*2*Math.PI)) : u>.61&&u<.655?.20:1;
        let illuminated=bright*gap;
        if(shadow){
            point.fromBufferAttribute(p,i).applyQuaternion(orientation);
            const along=point.dot(sunward);
            if(along<0){
                const across=Math.sqrt(Math.max(0,point.lengthSq()-along*along))/host.radius;
                illuminated*=.23+.77*smooth(clamp01((across-.88)/.22));
            }
        }
        colors.push(illuminated,illuminated*(red?.66:.87),illuminated*(red?.49:.7));
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const ring=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.68,side:THREE.DoubleSide,depthWrite:false,fog:false}));
    // Keep the navigable arc in the ring plane.
    ring.quaternion.copy(orientation);
    ring.name=field.name;ring.raycast=()=>{};
    return ring;
}

export function createCometTail(location,sunPosition) {
    const axis=new THREE.Vector3(...location.position).sub(new THREE.Vector3(...sunPosition)).normalize();
    const side=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(0,1,0)).normalize();
    const up=new THREE.Vector3().crossVectors(axis,side), point=new THREE.Vector3();
    const root=new THREE.Group(),r=location.radius;
    const glow=createFlightEffectMaterial({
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

export function createServiceBeacon(relay=false) {
    if(relay){
        const body=new THREE.Group(),shell=paintedMetal(0x303943),rim=paintedMetal(0x997957);
        block(body,shell,[5,8,5],[0,0,0]);
        for(const y of [-3,3])block(body,rim,[5.4,.4,5.4],[0,y,0]);
        const dish=new THREE.Mesh(new THREE.CylinderGeometry(4,1,1.8,12),shell);
        dish.position.y=5;body.add(dish);
        block(body,rim,[.28,3,.28],[0,6,0]);
        block(body,new THREE.MeshBasicMaterial({color:0xb15b28}),[.8,.7,.8],[0,7.5,0]);
        return body;
    }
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

// The flight collider has already consumed the authored boxes. Batch each
// berth separately so a bay on the far side still gets its own frustum test.
export function batchTransferFixtures(model) {
    const fixtures=model.getObjectByName('Exterior transfer berths');
    if(!fixtures)return;
    for(const berth of fixtures.children){
        const paints=new Map();
        for(const mesh of berth.children){
            if(mesh.geometry?.type!=='BoxGeometry')continue;
            const parts=paints.get(mesh.material)??[];
            parts.push(mesh);paints.set(mesh.material,parts);
        }
        for(const [paint,parts] of paints){
            if(parts.length<2)continue;
            const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(),paint,parts.length);
            batch.name=berth.name+' fittings';
            const matrix=new THREE.Matrix4(),size=new THREE.Vector3();
            for(let i=0;i<parts.length;i++){
                const mesh=parts[i],box=mesh.geometry.parameters;
                mesh.updateMatrix();
                matrix.copy(mesh.matrix).scale(size.set(box.width,box.height,box.depth));
                batch.setMatrixAt(i,matrix);berth.remove(mesh);mesh.geometry.dispose();
            }
            batch.computeBoundingSphere();berth.add(batch);
        }
    }
}
