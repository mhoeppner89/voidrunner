import {createFlightEffectMaterial} from './flightDepth.js';
import * as THREE from 'three';
import { hashString } from './random.js';
import { LOCATIONS, sunPositionForSystem } from './data.js';
import { PORTRAIT_REPEAT, PORTRAIT_SIZE, hasPortrait, paintPortrait, packPortraitDetail } from './planetPortraits.js';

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
    'parallax:aster':[0x667485,0xbac3bc],
    'parallax:skein':[0x8a8078,0xddd0ad], 'sidereal:merit':[0x5e7a86,0xc3c5aa],
    'longwatch:cusp':[0x4c4750,0xa79b92], 'tripoint:confluence':[0x64646c,0xc0ae92],
    'triskel:petrel':[0x66848f,0xd6e2df], 'triskel:brim':[0x402d2d,0xcf714b],
    'lazaret:hemlock':[0x756257,0xcaad83], 'wardstone:hail':[0x64727c,0xc2d0cb],
    'verdant:trellis':[0x4c6469,0xbbd4d6], 'morrow:morrow':[0x626475,0xc4a17d],
    'vireo:vireo':[0x225472,0x92a97c], 'lumen:lumen':[0x163b63,0x648b76],
    'harrowbank:range':[0x8f8c88,0xe3dfcd],
    'braidwater:cistern':[0x334f87,0x88b8ca], 'watchfire:beacon':[0x37353d,0x94827d],
    'unmoored:pilgrim':[0x131824,0x303744], 'unmoored:hearth':[0x393d43,0x756d69],
    'argent:brand':[0x30252a,0xd2582d], 'anvil:callus':[0x544845,0xc7b29b],
    'bulwark:ward':[0x455d6b,0xd1cbad], 'keelworks:tenon':[0x25252b,0xb0a79b],
    'spindle:fallow':[0x775c4e,0xd9bd8b], 'wardline:brindle':[0x1b4354,0x707c68],
    'wardline:vigil':[0x2b272b,0x795046], 'serein:serein':[0x806456,0xd2b294],
    'latchkey:keytail':[0x172137,0x829398],
    'ash-register:cauter':[0x342f36,0xbc603c], 'crownlight:crownlight':[0x20516c,0xa8ac7a],
    'crownlight:porcelain':[0x7b7771,0xe7ddd0],
    'thalassa:gale': [0x362f32, 0x8c7766], 'thalassa:eider': [0x8a634d, 0xe2cb9f],
    'breakwater:palisade': [0x606664, 0xe3cda8],
    'dovetail:clinker': [0x373b44, 0x6c7277], 'siltbank:siltbank': [0x383637, 0x938579],
    'latchkey:warder': [0x69574d, 0xb59b78], 'horizon-drift:halcyon': [0x184e66, 0x809b71],
};
const rgb = n => [n >> 16, (n >> 8) & 255, n & 255];
const clamp01 = n => Math.min(1, Math.max(0,n));
const smooth = n => n * n * (3 - 2 * n);

function* portraitMap(location) {
    const own=localColors[location.id],[low,high]=own??surfaceColors[location.bodyKind]??surfaceColors['gas-giant'];
    const metadata={};
    const pixels=yield* paintPortrait(location,low,high,sunPositionForSystem(location.systemId),!own,metadata);
    yield* packPortraitDetail(pixels,location);
    // Keep the baked pixels directly instead of duplicating them in an
    // ImageData and a 2D canvas before the texture upload.
    const map=new THREE.DataTexture(new Uint8Array(pixels.buffer),PORTRAIT_SIZE,PORTRAIT_SIZE);
    map.userData.portraitDetail=true;
    if(metadata.jet)map.userData.jet=metadata.jet;
    map.flipY=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
    map.wrapS=THREE.RepeatWrapping;map.repeat.x=PORTRAIT_REPEAT;
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    return map;
}

// Smaller worlds. Sample the surface as a sphere in three dimensions. Craters remain round
// at the poles and neither the bands nor the land break at the UV seam.
function* reliefMap(location, width = location.bodyKind==='comet'?640:448) {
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
    const pixels=new Uint8ClampedArray(width*height*4), heights=new Float32Array(width*height);
    const kind=location.bodyKind;
    const [low,high]=(localColors[location.id]??surfaceColors[kind]??surfaceColors.rocky).map(rgb);
    const comet=kind==='comet';
    const ice=kind==='ice-planet'||kind==='ice-moon';
    // Unnamed highlands take their mineral colour from the survey seed.
    if(!localColors[location.id]){
        const warm=(grid[500]/255-.5)*43;
        high[0]+=warm; high[2]-=warm; low[0]+=warm*.52; low[2]-=warm*.52;
    }
    const archipelago=location.id==='crownlight:crownlight';
    const port=archipelago&&LOCATIONS[location.surfaceLandingPortIds[0]].surfaceNormal;
    const ocean=kind==='ocean'||kind==='temperate'&&location.id!=='serein:serein';
    const scar=location.id==='anvil:callus'||location.id==='crownlight:porcelain';
    const salt=location.id==='serein:serein';
    const basalt=['ash-register:cauter','argent:brand','ember-drift:ferrum','coppercut:vitria','triskel:brim'].includes(location.id);
    const iceCap=location.id==='wardline:brindle';
    const dusk=location.id==='morrow:morrow', glacier=location.id==='verdant:trellis';
    const range=location.id==='harrowbank:range';
    const plankton=location.id==='lumen:lumen';
    const fractures=location.id==='boreal:boreal'||location.id==='triskel:petrel';
    const dustFront=location.id==='lazaret:hemlock', polar=location.id==='tripoint:confluence';
    const saltFlat=location.id==='saltvault:saltern';
    const stripe=location.id==='hushstep:hush';
    const scars=[];
    const craterCount=comet?20:ice?34:55+grid[400]%49;
    if(!ocean)for(let i=0;i<craterCount;i++){
        const latitude=(grid[i*3]/255-.5)*Math.PI,longitude=grid[i*3+1]*Math.PI/128;
        const angularRadius=i<20?.04+grid[i*3+2]/1200:.022+.058*(grid[i*3+2]/255)**2;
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
    const cloudColor=plankton?[101,182,212]:[218,232,229];
    for(let y=0;y<height;y++){
        const v=y/(height-1), horizontal=Math.sin(v*Math.PI), py=Math.cos(v*Math.PI);
        // Discard entire latitude rows outside each bowl before sampling.
        const rowScars=scars.filter(([cx,cy,cz,rad])=>py*cy+horizontal*Math.hypot(cx,cz)>1-1.5*rad);
        for(let x=0;x<width;x++){
            const px=-horizontal*cosLon[x],pz=horizontal*sinLon[x];
            const broad=noise(px*3+8,py*3+1,pz*3+6);
            const mid=noise(px*9+broad,py*9+2,pz*9+3);
            const grain=noise(px*29+mid,py*29+broad,pz*29+1);
            const grit=noise(px*62+grain,py*62+mid,pz*62+grain);
            const ridge=1-Math.abs(grain*2-1);
            let relief=broad*.49+mid*.35+grain*.16,cloud=0,mask=0;
            let elevation=0;
            if(ocean){
                if(archipelago){
                    // Twist the volcanic chain in three dimensions. Rotating
                    // each octave keeps bays from following the noise grid.
                    const u=.8*px+.6*pz, v=.6*px-.8*pz;
                    const a=.8*py+.6*v, b=.6*py-.8*v;
                    const shelf=noise(8*u+mid,8*a+broad,8*b+grain*.4);
                    const coves=noise(21*a+1.6*shelf,21*b+mid,21*u+1.2*broad);
                    const belt=Math.abs(py-.38*Math.sin(x/width*4*Math.PI)+.20*(broad-.5));
                    const islands=.45*shelf+.26*coves+.17*mid+.12*grit-.451-.68*belt;
                    // Keep the landing site on a headland.
                    const cape=.13-48*(1-px*port[0]-py*port[1]-pz*port[2]);
                    relief=clamp01(.39+3.45*Math.max(cape,islands));
                    mask=relief;
                }else{
                    const shelf=noise(12*(.8*px+.6*pz)+mid,12*(.8*py+.6*px)+grain,12*(.6*py-.8*pz)+broad);
                    relief+=.19*(shelf-.5)+.055*(grit-.5);
                    mask=clamp01(.5+2.9*(relief-.578));
                    relief=smooth(clamp01((relief-.53)*10));
                }
                if(plankton){
                    const flat=.48*Math.sin(x/width*4*Math.PI)+.10*(mid-.5);
                    cloud=.77*clamp01(1-Math.abs(py-flat)/.05)*(.5+.5*grain);
                }
                if(iceCap)cloud=Math.max(cloud,smooth(clamp01((Math.abs(py)-.74+.06*(mid-.5))*17)));
                elevation=relief*(.15+.38*ridge+.22*grit)+cloud*.1;
            }else{
                for(const [cx,cy,cz,rad] of rowScars){
                    const d=(1-px*cx-py*cy-pz*cz)/rad;
                    if(d<1.5){
                        const floor=1-smooth(clamp01(d/.85)),rim=Math.max(0,1-Math.abs(d-.92)*3);
                        const peak=rad>.006?.14*clamp01(1-d*18):0;
                        relief+=.24*rim-.28*floor+peak;
                    }
                }
                if(ice){
                    const line=Math.abs(mid-.5+.13*(grain-.5)+.035*(grit-.5));
                    const fault=clamp01(1-line*31), lip=clamp01(1-Math.abs(line-.048)*44);
                    relief+=.13*lip-.45*fault;
                }
                if(comet){
                    const pits=noise(px*74+mid,py*74+grain,pz*74);
                    const frost=grain*.35+pits*.23+mid*.28+broad*.14;
                    const rift=Math.abs(py-.27*px+.23*pz+.35*mid+.15*grain);
                    relief=clamp01((relief-.5)*2.1+.19+(pits-.5)*.51);
                    relief*=smooth(clamp01(rift*11));
                    cloud=.87*smooth(clamp01((frost-.55)*7.5))+.1*grain;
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
                    relief+=.11-.52*clamp01(1-Math.min(seam,fork*1.7)/.06);
                }
                if(dustFront)relief+=.25*Math.sin(pz*27+px*3+.5*mid)*smooth(clamp01(py+.2));
                if(polar)cloud=smooth(clamp01((Math.abs(py)-.68+.09*(mid-.5))*12));
                if(glacier){
                    const fault=.15+.45*px+.12*(broad-.5);
                    cloud=.86*clamp01((.32-Math.abs(pz-fault))*9)*clamp01((py-.09)*4);
                }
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
                    const vein=clamp01(1-Math.abs(mid*.66+broad*.34+.09*(grain-.5)+.04*(grit-.5)-.55)*39);
                    mask=vein*sunFace*(.5+.5*grit);
                    relief=.10+.72*molten*sunFace+.21*(grain-.5)+.38*mask;
                }
                if(basin){
                    const d=(1-px*basin[0]-py*basin[1]-pz*basin[2])/basin[3];
                    if(scar)relief+=.21*(1-smooth(clamp01(d/.75)))+.18*Math.max(0,Math.cos(d*19))*(1-smooth(clamp01(d)));
                    relief+=.43*Math.max(0,1-Math.abs(d-.89)*4)-.48*(1-smooth(clamp01((d-.48)/.36)));
                }
                const uplift=clamp01((mid-.28)*2.8);
                if(!comet)relief+=(grit-.5)*.11+uplift*(ridge-.6)*.14;
                elevation=relief+uplift*(ridge*.18+grit*.12)+cloud*.08;
                if(!basalt)mask=comet?cloud:clamp01(relief+.22*cloud);
            }
            const n=(y*width+x)*4,tone=clamp01(relief);
            const shelf=ocean?4*tone*(1-tone):0;
            for(let c=0;c<3;c++){
                const base=low[c]+(high[c]-low[c])*tone+shelf*(c===0?-8:35);
                pixels[n+c]=base*(1-cloud)+cloudColor[c]*cloud;
            }
            pixels[n+3]=255*mask;
            heights[n/4]=elevation;
        }
        if((y&3)===3)yield;
    }
    // Project the system's light onto the local east/north axes. East-west
    // texel spacing shrinks toward the poles. The first and last rows are
    // single points and must never carry a longitude-dependent gradient.
    const sun=new THREE.Vector3(...sunPositionForSystem(location.systemId)).normalize();
    // On starless Hearth use a weak, oblique fill for the relief alone.
    if(!sun.lengthSq())sun.set(.34,.22,-.28);
    for(let y=1;y<height-1;y++){
        const angle=y*Math.PI/(height-1), h=Math.sin(angle), py=Math.cos(angle);
        const strength=Math.min(1,h*6)*(ocean?.78:1.04);
        for(let x=0;x<width;x++){
            const i=y*width+x;
            const east=sun.x*sinLon[x]+sun.z*cosLon[x];
            const north=(sun.x*cosLon[x]-sun.z*sinLon[x])*py+sun.y*h;
            const dx=heights[x===width-1?i+1-width:i+1]-heights[x?i-1:i+width-1];
            const dy=heights[i+width]-heights[i-width];
            const slope=dy*north-dx*east/Math.max(.24,h);
            const light=1+strength*Math.max(-.49,Math.min(.4,slope));
            for(let c=0;c<3;c++)pixels[i*4+c]*=light;
        }
        if((y&15)===15)yield;
    }
    const map=new THREE.DataTexture(new Uint8Array(pixels.buffer),width,height);
    map.userData.terrain=ocean?'water':basalt?'lava':ice||comet?'ice':'rock';
    map.flipY=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;map.anisotropy=2;map.needsUpdate=true;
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

// Keep a partially painted surface when a pilot crosses the gate early.
// The approach never allocates a mesh or uploads a texture to the GPU.
export class ChartedSurface {
    constructor(location) {
        this.work=hasPortrait(location)?portraitMap(location):reliefMap(location);
    }
    *prepare(cancelled) {
        while(this.work && !cancelled()) {
            const step=this.work.next();
            if(step.done) {
                this.map=step.value;
                this.work=undefined;
                return;
            }
            yield;
        }
    }
    attach(body) {
        if(!this.map)return false;
        body.material.map=this.map;
        body.material.color.setHex(0xffffff);
        body.material.needsUpdate=true;
        return true;
    }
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
