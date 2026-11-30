import * as T from 'three';
import {dockParts,craneMotion,craneWarning} from './drydock.js';
import {lampsAt,beamLength,beamSlope,beamAcross,beamDown,platedBay} from './drydockLayout.js';
import {addYardLights} from './drydockLights.js';

const paintUrl=new URL('../../../assets/textures/locations/twinlift-yard.webp',import.meta.url);
const Z=new T.Vector3(0,0,1),identity=new T.Quaternion(),white=0xffffff;
const tubeOrientation=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);

// One draw per primitive and moving assembly. Project paint in local face
// coordinates so a hundred-metre girder keeps a readable seam spacing.
function workshop(parent,atlas,phone) {
    const batches=new Map(), glows=[];
    const pos=new T.Vector3(),size=new T.Vector3(),q=new T.Quaternion(),end=new T.Vector3();
    function add(shape,x,y,z,w,h,d,paint,tint=white,rotation=identity){
        if(!batches.has(shape))batches.set(shape,[]);
        batches.get(shape).push({matrix:new T.Matrix4().compose(pos.set(x,y,z),rotation,size.set(w,h,d)),paint,tint});
    }
    const box=(...args)=>add('box',...args);
    const drum=(...args)=>add('drum',...args);
    const bell=(...args)=>add('bell',...args);
    function rod(x,y,z,ex,ey,ez,w,h,paint,tint){
        end.set(ex-x,ey-y,ez-z);
        const length=end.length();q.setFromUnitVectors(Z,end.normalize());
        box((x+ex)/2,(y+ey)/2,(z+ez)/2,w,h,length,paint,tint,q);
    }
    function lamp(x,y,z,color,scale){glows.push({x,y,z,color,scale});}
    function finish(){
        const mat=new T.MeshLambertMaterial({map:atlas,fog:false});
        mat.onBeforeCompile=shader=>{
            shader.vertexShader='attribute float yardPaint; varying vec2 yardCell; varying vec2 yardRepeat;\n'+shader.vertexShader;
            shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
                yardCell=vec2(mod(yardPaint,4.0),3.0-floor(yardPaint*.25));
                vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
                vec2 face=abs(normal.x)>.7?dims.zy:abs(normal.y)>.7?dims.xz:dims.xy;
                yardRepeat=yardPaint==3.0||yardPaint==9.0||yardPaint==12.0||yardPaint==13.0?vec2(1.0):max(vec2(1.0),floor(face/64.0+.5));`);
            shader.fragmentShader='varying vec2 yardCell; varying vec2 yardRepeat;\n'+shader.fragmentShader;
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
                #ifdef USE_MAP
                  vec2 faceUV=vMapUv*yardRepeat;
                  vec2 painted=(yardCell+.012+fract(faceUV)*.976)*.25;
                  diffuseColor*=textureGrad(map,painted,dFdx(faceUV)*.244,dFdy(faceUV)*.244);
                #endif`);
        };
        for(const [shape,items] of batches){
            const geo=shape==='box'?new T.BoxGeometry():
                new T.CylinderGeometry(.5,shape==='bell'?.22:.5,1,phone?10:16,1,shape==='bell');
            geo.setAttribute('yardPaint',new T.InstancedBufferAttribute(new Float32Array(items.map(i=>i.paint)),1));
            const batch=new T.InstancedMesh(geo,mat,items.length);
            const color=new T.Color();
            items.forEach((v,i)=>{batch.setMatrixAt(i,v.matrix);batch.setColorAt(i,color.setHex(v.tint));});
            parent.add(batch);
        }
    }
    return {add,box,rod,drum,bell,lamp,glows,finish};
}

// The steel collider defines each section of the bow. Subdivide its faces
// into separate chamfered armour plates, all submitted in one painted mesh.
function platedBow(root,atlas){
    const points=[],uv=[],colors=[],scratch=new T.Vector3();
    function vertex(v,u,w,tile,tint){
        points.push(v.x,v.y,v.z);
        uv.push((tile%4+.012+.976*u)/4,(3-Math.floor(tile/4)+.012+.976*w)/4);
        colors.push(tint,tint,tint);
    }
    const clipped=[[.07,0],[.94,0],[1,.09],[1,.94],[.94,1],[.045,1],[0,.91],[0,.075]];
    for(const [belt,part] of dockParts.filter(p=>p.vertices).entries()){
        const v=[];
        for(let i=0;i<16;i++)v.push(new T.Vector3().fromArray(part.vertices,i*3).add(new T.Vector3(...part.p)));
        for(let f=0;f<8;f++){
            const k=(f+1)%8,a=v[f],b=v[k],c=v[8+k],d=v[8+f];
            const normal=new T.Vector3().crossVectors(d.clone().sub(a),b.clone().sub(a)).normalize();
            function surface(u,w,height){
                return scratch.copy(a).lerp(b,u).lerp(d.clone().lerp(c,u),w).addScaledVector(normal,height);
            }
            // Dark backing remains visible in the recessed joints.
            for(const [u,w] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])vertex(surface(u,w,0),u,w,0,.62);
            const across=f===0?4:f===4?3:2,along=belt===0?1:2;
            for(let x=0;x<across;x++)for(let z=0;z<along;z++){
                const number=belt===2&&(f===2||f===6)&&x===0&&z===1;
                const tile=number?9:f===0?(belt+x+z)%4===0?1:0:f===1||f===7?(belt+z)%3===0?15:1:
                    (f===2||f===6)&&x===1?((belt+z)%3===0?7:0):f===4?4:0;
                for(let j=1;j<clipped.length-1;j++)for(const corner of [clipped[0],clipped[j+1],clipped[j]]){
                    const [u,w]=corner;
                    const signedU=(f===2||f===6)?(f===2?w:1-w):u;
                    const signedV=(f===2||f===6)?(f===2?1-u:u):w;
                    vertex(surface((x+.015+.97*u)/across,(z+.015+.97*w)/along,1.25),signedU,signedV,tile,f>=3&&f<=5?.58:1);
                }
            }
        }
        // End caps include the recessed stern pressure bulkhead.
        for(const start of [0,8]){
            if(start===0&&belt!==0 || start===8&&!part.bulkhead)continue;
            for(let i=1;i<=6;i++)for(const j of (start===0?[0,i,i+1]:[0,i+1,i])){
                const p=v[start+j];vertex(p,.5+p.x/345,.5+p.y/165,start?7:0,start?.24:.8);
            }
        }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    root.add(new T.Mesh(geo,new T.MeshLambertMaterial({map:atlas,vertexColors:true,fog:false})));
}

function yardSteel(k,phone){
    for(const side of [-1,1]){
        const x=side*315;
        for(let bay=0;bay<7;bay++){
            const z=-770+bay*220;
            for(const y of [-190,-12,185]){
                // Double handrail on the outside edge, cable tray below its deck.
                const rx=x+side*13;
                k.rod(rx,y+16,z,rx,y+16,z+220,1.5,1.7,11);
                if(!phone)k.rod(rx,y+11,z,rx,y+11,z+220,1,1,4);
                for(let i=0;i<4;i++)k.box(rx,y+10,z+i*55,1.6,14,1.6,4);
                k.box(x-side*9,y-7,z+110,3.8,4,218,14);
                if(y!==185)k.lamp(x-side*12,y+6,z+38,0x7dc7ff,3);
            }
            // Paired chords and gusset shoes on the broad diagonal members.
            for(const y of [-190,-12]){
                k.rod(x+4,y,z,x+4,y+185,z+220,2,4,4);
                k.rod(x+4,y+185,z,x+4,y,z+220,2,4,4);
                for(const dz of [5,215])k.box(x+side*6,y+5,z+dz,2,19,21,4);
            }
            if(platedBay(side,bay)){
                const front=x+side*6;
                // The thick plate has lifting eyes and four recessed dogs.
                for(const dz of [36,184])for(const y of [23,137]){
                    k.box(front,y,z+dz,4,15,12,0);
                    k.box(front+side*2.7,y+1,z+dz,2,6,9,11);
                }
                k.box(front,113,z+110,1.5,6,115,2);
            }
            if(bay%2===0){
                const lx=x+side*8,lz=z+9;
                for(const dz of [-5,5])k.box(lx,0,lz+dz,2,385,2,11);
                for(let y=-181;y<190;y+=(phone?16:10))k.box(lx,y,lz,2,1.4,11,4);
            }
        }
    }
}

function hullOutfit(k,phone){
    const steel=0x9ca8b6,primer=0xa98c95;
    for(let i=0;i<8;i++){
        const z=-150+i*116,w=164-Math.max(i-4,0)*12;
        for(const s of [-1,1]){
            // Return flanges give each rib an I-section. Cold inspection lamps
            // graze just the inner lip, leaving the throat of the hull dark.
            k.rod(s*(w-8),-32,z-8,s*(w-8),44,z-8,3,7,5,primer);
            k.rod(s*(w-7),43,z-8,s*(w*.73-3),76,z-8,4,6,4,steel);
            k.rod(s*(w-7),-34,z-8,s*(w*.60-3),-75,z-8,3,6,4,steel);
            k.box(s*(w-9),32,z-9,3,4,11,10);
            k.lamp(s*(w-10),32,z-10,0x79c6f5,3);
            if(i<7){
                // Bundled black service hoses follow the outside of the frame,
                // draping between clamp shoes. They leave the central bore clear.
                const endWidth=164-Math.max(i+1-4,0)*12;
                for(let cable=0;cable<(phone?2:4);cable++){
                    const cy=12+cable*2.9;
                    for(let j=0;j<4;j++){
                        const t=j/4,next=(j+1)/4;
                        k.rod(s*(w+4+(endWidth-w)*t),cy-10*Math.sin(t*Math.PI),z+116*t,
                              s*(w+4+(endWidth-w)*next),cy-10*Math.sin(next*Math.PI),z+116*next,
                              2.2,2.2,14,cable===0?0xc2a06c:0x626e80);
                    }
                }
            }
        }
    }
    // Shallow bearing rings on the two unfinished side decks.
    for(const [x,z] of [[102,9],[-102,241]]){
        k.drum(x,4,z,58,4,58,4);k.drum(x,6.8,z,48,2,48,5);
        k.drum(x,8.3,z,39,1.6,39,7,0x525f69);
        for(let i=0;i<8;i++){
            const a=i*Math.PI/4;k.box(x+Math.cos(a)*25,8,z+Math.sin(a)*25,3,2,3,11);
        }
    }
    // Incomplete bridge fittings and forward rangefinder.
    for(const side of [-1,1]){
        k.box(side*43,133,-322,12,8,50,1);k.box(side*28,111,-337,10,26,38,0);
        k.rod(side*47,95,-283,side*27,127,-288,5,6,5);
        for(let i=0;i<5;i++)k.box(side*(8+8*i),139,-350.7,6,4,1.4,10);
        k.lamp(side*49,145,-323,side<0?0xff7458:0x7ddfc0,3.5);
    }
    k.box(0,149,-307,34,6,27,0);
    k.rod(-11,151,-307,-7,171,-307,3,3,4);
    k.rod(11,151,-307,7,171,-307,3,3,4);
    k.box(0,172,-307,23,4,7,1);
    // Engines shipped in open transport cages at the sternward plate stack.
    for(const side of [-1,1]){
        const x=-248+side*19,z=383,y=-128;
        k.box(x,y-2,z,36,3,64,12);
        k.bell(x,y+15,z,30,40,30,4,white,tubeOrientation);
        k.drum(x,y+15,z-16,15,10,15,14,white,tubeOrientation);
        k.drum(x,y+15,z+12,21,2,21,7,0x536070,tubeOrientation);
        for(const dx of [-16,16])for(const dz of [-30,30])k.box(x+dx,y+15,z+dz,2.5,32,2.5,11);
        for(const dx of [-16,16])k.box(x+dx,y+30,z,2.5,3,64,11);
        for(const dz of [-30,30])k.box(x,y+30,z+dz,35,3,2.5,11);
    }
    for(const s of [-1,1]){
        const x=s*260,z=s*365;
        // Tractor skids, twin engine exhausts, cabin visor and running lights.
        for(const dx of [-24,24]){
            k.drum(x+dx,16,z+38,13,10,13,4,white,tubeOrientation);
            k.lamp(x+dx,16,z+44,0x72d9ff,5);
            k.rod(x+dx,13,z-19,x+dx*1.35,7,z-36,4,5,11);
        }
        k.box(x,38,z-28,19,7,2,10);k.box(x,32,z+16,18,6,20,7);
        // A two-seat service pod is clamped alongside its tender.
        k.drum(x,6,z-18,18,14,18,11,white,tubeOrientation);
        k.box(x,8,z-26,12,5,4,10);k.lamp(x+6,10,z-25,0xabe7ff,2);
    }
}

function craneOutfit(k,z,s){
    for(const side of [-1,1]){
        const x=315*side;
        for(const dz of [-19,19]){
            k.drum(x,204,z+dz,18,40,18,4,white,new T.Quaternion().setFromAxisAngle(Z,Math.PI/2));
            k.rod(x,204,z+dz,x-side*14,252,z,6,6,11);
        }
        k.box(x-side*28,251,z-19,32,13,16,11);k.box(x-side*28,253,z-28,22,6,2,10);
        k.lamp(x,263,z-17,0xffb450,7);
    }
    for(let i=0;i<16;i++){
        const x=-315+i*39;
        k.rod(x,254,z-16,x+38,273,z-16,3,3,11);
        k.box(x,263,z-16,2,19,3,4);
    }
    k.box(0,275,z-14,635,2.4,3,4);
    const x=s*92;
    k.box(x,257,z-17,55,14,2,13);
    for(const dx of [-17,17])k.drum(x+dx,236,z,15,12,15,14,white,new T.Quaternion().setFromAxisAngle(Z,Math.PI/2));
    k.rod(x-22,152,z,x-40,143,z,3,3,11);k.rod(x+22,152,z,x+40,143,z,3,3,11);
}

export function createDockMesh(phone) {
    const root=new T.Group(),cranes=[new T.Group(),new T.Group()];
    root.add(...cranes);
    let paintLoaded;
    root.userData.paintReady=new Promise(done=>{paintLoaded=done;});
    const atlas=new T.TextureLoader().load(paintUrl.href,paintLoaded,undefined,()=>paintLoaded(false));
    atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
    const yard=workshop(root,atlas,phone);
    for(const crane of [-1,0,1]){
        const kit=crane<0?yard:workshop(cranes[crane],atlas,phone);
        for(const b of dockParts){
            if(b.vertices||b.crane!==crane)continue;
            const inRibs=crane<0 && Math.abs(b.p[0])<170 && b.p[1]<83 && b.p[2]>=-175;
            kit.box(...b.p,...b.size,b.paint,inRibs?0x778697:white,b.q);
        }
        if(crane<0){
            yardSteel(kit,phone);hullOutfit(kit,phone);
            for(const z of lampsAt)for(const side of [-1,1]){
                const x=side*315;
                for(let l=-1;l<=1;l++){
                    kit.box(x-side*20,247,z+l*6,2.5,8,4,11);
                    kit.lamp(x-side*22,247,z+l*6,0xffb655,6);
                }
            }
        }else craneOutfit(kit,crane?375:-390,crane?1:-1);
        kit.finish();
    }
    platedBow(root,atlas);
    const lights=addYardLights(root,cranes,yard.glows,phone);
    root.userData.poseDock=time=>{
        for(let i=0;i<2;i++){
            cranes[i].position.z=craneMotion(time,i);
            const beacon=lights.beacons[i];
            beacon.visible=craneWarning(time,i);
            beacon.rotation.y=time*6;
        }
        lights.animate(time);
    };
    root.userData.poseDock(0);
    return root;
}
