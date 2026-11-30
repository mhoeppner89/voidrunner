import * as T from 'three';

import { t } from '../i18n.js';
import { DRYDOCK, dockLight, platedBay, lampsAt, beamLength, beamSlope, beamAcross, beamDown } from './drydockLayout.js';

const steel=0x73848c, dark=0x455660, armor=0xc4cbd0, trim=0x879ba6, ochre=0xc49655;
const parts=[];
function box(p,size,color,tilt=[0,0,0],crane=-1) {
    parts.push({p,size,color,q:new T.Quaternion().setFromEuler(new T.Euler(...tilt)),crane});
}
function beam(a,b,width,depth,color) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);
    parts.push({p:start.lerp(end,.5).toArray(),size:[width,depth,dir.length()],color,
        q:new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir.normalize()),crane:-1});
}

// Three working galleries on each side. Alternating braces leave open bays
// both across the ship and between the upper and lower galleries.
for(const x of [-315,315]){
    for(let i=0;i<8;i++){
        const z=-770+i*220;
        box([x,0,z],[12,402,17],steel);
        if(i===7)break;
        for(const y of [-190,-12,185])box([x,y,z+110],[28,12,220],trim);
        // Full-height diagonal bracing is legible through the open bays.
        for (const y of [-190,-12]) {
            beam([x,y,z],[x,y+185,z+220],6,11,steel);
            beam([x,y+185,z],[x,y,z+220],6,11,steel);
            box([x,y+93,z+110],[8,7,220],dark);
        }
        if (platedBay(Math.sign(x),i)) box([x,80,z+110],[10,152,183],armor);
    }
}
for(const z of [-770,-330,330,770]){
    for(const x of [-158,158])box([x,-194,z],[316,18,24],dark);
    for(const side of [-1,1]) {
        beam([315*side,-185,z],[160*side,-74,z],18,19,steel);
        box([side*315,219,z],[10,56,10],dark);
        box([side*315,249,z],[38,12,14],0xffe6bc);
    }
}

// Faceted Concord prow. Each armor belt tapers between two octagonal
// stations. Its broad shoulders narrow into a blunt, low armoured nose.
const prowProfiles=[[-682,28,21],[-620,70,37],[-475,138,63],[-300,168,79],[-189,167,76]];
for(let i=1;i<prowProfiles.length;i++){
    const [z0,w0,h0]=prowProfiles[i-1],[z1,w1,h1]=prowProfiles[i];
    const vertices=[],indices=[];
    for(const [z,w,h] of [[z0,w0,h0],[z1,w1,h1]]){
        for(const [x,y] of [[-.68,1],[.68,1],[1,.36],[1,-.28],[.61,-1],[-.61,-1],[-1,-.28],[-1,.36]])
            vertices.push(x*w,y*h,z-(z0+z1)/2);
    }
    for(let j=0;j<8;j++){
        const k=(j+1)%8;
        indices.push(j,k,j+8,k,k+8,j+8);
        if(j>=1&&j<=6)indices.push(0,j+1,j,8,j+8,j+9);
    }
    // Clockwise station outline seen from the stern.
    for(let j=0;j<indices.length;j+=3)[indices[j+1],indices[j+2]]=[indices[j+2],indices[j+1]];
    parts.push({p:[0,0,(z1+z0)/2],size:[2*Math.max(w0,w1),2*Math.max(h0,h1),z1-z0],
        color:i%2?armor:trim,q:new T.Quaternion(),crane:-1,vertices,indices,bulkhead:i===prowProfiles.length-1});
}
box([0,85,-322],[128,23,145],dark);
box([0,112,-310],[67,40,78],trim);
box([0,138,-327],[96,18,46],armor);
box([0,139,-351],[68,6,3],0x819fa9);

// Open stern, hollow transverse ribs and offset unfinished deck plates.
for(let i=0;i<8;i++){
    const z=-150+i*116,w=164-Math.max(i-4,0)*12,h=81;
    for(const s of [-1,1]){
        beam([s*w,-33,z],[s*w,45,z],16,19,dark);
        beam([s*w,45,z],[s*w*.73,h,z],18,18,armor);
        beam([s*w,-33,z],[s*w*.60,-h,z],20,20,trim);
        if(i<5||s===-1)beam([s*w*.73,h,z],[s*18,h,z],14,17,steel);
    }
    box([0,-h,z],[w*1.25,18,22],0x38434c);
    if(i===1||i===3||i===6){
        const s=i===3?-1:1;
        box([s*101,-2,z+43],[85,12,99],trim);
    }
    if(i<7)for(const s of [-1,1])box([s*62,-78,z+58],[20,19,116],dark);
}
for(const s of [-1,1]){
    box([s*112,-48,619],[30,35,135],steel);
    box([s*112,-48,688],[39,42,16],dark);
    const x=s*260,z=s*365;
    box([x,20,z],[45,22,73],ochre);
    box([x,36,z-13],[23,14,28],trim);
    for(const flank of [-1,1])box([x+flank*25,16,z+6],[14,14,63],dark);
    for(let i=0;i<4;i++)box([s*248,-165+i*8,-z+i*2],[85,6,108],i%2?steel:trim);
}

// Each bridge runs in its own half of the dock. Its trolley carries a plate
// through the upper crossing lane. Amber beacons precede each departure.
for(let c=0;c<2;c++){
    const z=c?375:-390,s=c?1:-1;
    const add=(p,size,color)=>box(p,size,color,[0,0,0],c);
    for(const x of [-315,315]){
        add([x,201,z],[51,22,64],dark);
        add([x,233,z],[23,62,28],ochre);
    }
    add([0,263,z],[649,23,29],ochre);
    add([s*92,245,z],[61,18,42],dark);
    for(const dx of [-20,20])add([s*92+dx,197,z],[4,91,5],trim);
    add([s*92,141,z],[107,24,17],armor);
}

export function craneMotion(time,index){
    const cycle=(time+index*17)%64;
    const u=Math.max(0,Math.min(1,((cycle%32)-2)/30));
    return (cycle<32?1:-1)*96*(2*u*u*(3-2*u)-1);
}
export const craneWarning=(time,index)=>(time+index*17)%32<2;

export function createDockState(origin) {
    const moving=[[],[]];
    const obstacles=parts.map((part,index)=>{
        const [hx,hy,hz]=part.size.map(n=>n/2),reach=Math.hypot(hx,hy,hz);
        const {x:qx,y:qy,z:qz,w:qw}=part.q;
        const o={id:DRYDOCK+'-'+index,x:origin[0]+part.p[0],y:origin[1]+part.p[1],z:origin[2]+part.p[2],
            radius:reach,collisionRadius:reach,losRadius:reach+(part.crane>=0?6:0),maxReach:reach,
            shape:'box',box:{hx,hy,hz,qx,qy,qz,qw}};
        if(part.vertices)Object.assign(o,{shape:'wreck-mesh',meshVerts:part.vertices,meshIndices:part.indices,minReach:0});
        if(part.crane>=0){
            o.baseZ=o.z;o.moving=true;o.deltaZ=0;o.z+=craneMotion(0,part.crane);
            moving[part.crane].push(o);
        }
        return o;
    });
    return {origin,obstacles,moving,time:0,warnings:[false,false],lightCheckAt:0,light:0,approachingLight:false,forecast:new T.Vector3()};
}
export function advanceDock(session,dt){
    const dock=session.drydock;
    dock.time+=dt;
    for(let i=0;i<2;i++){
        const shift=craneMotion(dock.time,i),warning=craneWarning(dock.time,i);
        for(const o of dock.moving[i]){
            const old=o.z;
            o.z=o.baseZ+shift;o.deltaZ=o.z-old;
            // Keep the centre index exact at cell boundaries. The sweep index
            // has six units of slack for the intervening half-second refresh.
            if(Math.floor(old/session.obstacleCellSize)!==Math.floor(o.z/session.obstacleCellSize))
                session.obstacleGridBuiltAt=-Infinity;
        }
        if(warning&&!dock.warnings[i])session.audio?.play?.('yard-crane');
        dock.warnings[i]=warning;
    }
    if (!session.arena?.observer && dock.time>=dock.lightCheckAt) {
        dock.lightCheckAt=dock.time+.1;
        const {position,velocity}=session.save.player, light=dockLight(session,position);
        let approaching=false;
        if (!light && Math.hypot(...velocity)>1) {
            for(let ahead=.25;ahead<=2;ahead+=.25){
                for(let axis=0;axis<3;axis++)dock.forecast.setComponent(axis,position[axis]+velocity[axis]*ahead);
                if(dockLight(session,dock.forecast)>0){approaching=true;break;}
            }
        }
        if(approaching && !dock.approachingLight){
            session.audio?.play?.('yard-floodlight');
            session.setOwnMonitorStatus(t('FLOODLIGHT AHEAD'),1500);
        }
        if(light && light!==dock.light)session.setOwnMonitorStatus(light>0?t('FLOODLIT · EXPOSED'):t('HULL SHADOW'),1600);
        dock.light=light;
        dock.approachingLight=approaching;
    }
    session.renderer.locationMeshes?.get(DRYDOCK)?.userData.poseDock?.(dock.time);
}

export function createDockMesh(phone) {
    const root=new T.Group(),cube=new T.BoxGeometry(),material=new T.MeshLambertMaterial({fog:false});
    const cranes=[new T.Group(),new T.Group()],lamps=[];
    root.add(...cranes);
    for(const crane of [-1,0,1]){
        const parent=crane<0?root:cranes[crane];
        const boxes=parts.filter(p=>p.crane===crane&&!p.vertices);
        const batch=new T.InstancedMesh(cube,material,boxes.length);
        const m=new T.Matrix4(),p=new T.Vector3(),scale=new T.Vector3(),color=new T.Color();
        boxes.forEach((b,i)=>{
            batch.setMatrixAt(i,m.compose(p.fromArray(b.p),b.q,scale.fromArray(b.size)));
            color.setHex(b.color);
            // The unfinished hull has no work lights below its upper skin.
            if(crane<0 && Math.abs(b.p[0])<170 && b.p[1]<83 && b.p[2]>=-175)color.multiplyScalar(.20);
            batch.setColorAt(i,color);
        });
        parent.add(batch);
    }
    for(const b of parts.filter(p=>p.vertices)){
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(b.vertices,3));geometry.setIndex(b.indices);
        const flat=geometry.toNonIndexed();flat.computeVertexNormals();geometry.dispose();
        // Shade the last exposed bulkhead at the dark end of the rib corridor.
        const inward=b.bulkhead;
        if(inward){
            const normals=flat.getAttribute('normal'),paint=[];
            for(let i=0;i<normals.count;i++){
                const value=normals.getZ(i)>.99 ? .12 : 1;
                paint.push(value,value,value);
            }
            flat.setAttribute('color',new T.Float32BufferAttribute(paint,3));
        }
        const mesh=new T.Mesh(flat,new T.MeshLambertMaterial({color:b.color,vertexColors:inward,fog:false}));
        mesh.position.fromArray(b.p);root.add(mesh);
    }
    for(let i=0;i<2;i++){
        const lamp=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xffae38}));
        lamp.scale.set(74,7,30);lamp.position.set(i?92:-92,279,i?375:-390);
        cranes[i].add(lamp);lamps.push(lamp);
    }
    const weld=new T.BufferGeometry(),points=[];
    for(let i=0;i<(phone?6:18);i++){
        const j=i%3;points.push((j===1?-1:1)*(160+i%4),44+i%5,(-150+j*232)+i%6);
    }
    weld.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const sparks=new T.Points(weld,new T.PointsMaterial({color:0xb6efff,size:3.5}));
    root.add(sparks);
    // The light volume and the sensor share the lamp axis, length and aperture.
    const cone=new T.ConeGeometry(beamLength*beamSlope,beamLength,phone?10:20,1,true);
    cone.translate(0,-beamLength/2,0);
    const volume=new T.InstancedMesh(cone,new T.MeshBasicMaterial({color:0xffd989,transparent:true,
        opacity:.085,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),lampsAt.length*2);
    const lampPose=new T.Object3D(),axis=new T.Vector3(),down=new T.Vector3(0,-1,0);
    let lampIndex=0;
    for(const z of lampsAt)for(const side of [-1,1]){
        lampPose.position.set(side*315,249,z);
        lampPose.quaternion.setFromUnitVectors(down,axis.set(-side*beamAcross,-beamDown,0));
        lampPose.updateMatrix();
        volume.setMatrixAt(lampIndex++,lampPose.matrix);
    }
    volume.raycast=()=>{};
    root.add(volume);
    root.userData.poseDock=time=>{
        for(let i=0;i<2;i++){
            cranes[i].position.z=craneMotion(time,i);
            lamps[i].visible=craneWarning(time,i)&&Math.floor(time*6)%2===0;
        }
        sparks.visible=Math.sin(time*29)+Math.sin(time*17)>.1;
    };
    root.userData.poseDock(0);
    return root;
}

// Two loose pallets fixed to the site. Issued once per career so collecting
// or partly emptying one survives leaving the field and reloading the save.
export function dockSalvage(origin){
    return [[-222,-135,340,'scrap',3],[54,25,216,'machinery',1]].map(([x,y,z,commodity,quantity],i)=>{
        const id='wreck-twinlift-pallet-'+i;
        return {id,name:i?'Unclaimed actuator pallet':'Recovered hull offcuts',radius:4,
            position:[origin[0]+x,origin[1]+y,origin[2]+z],systemId:'keelworks',instanceId:DRYDOCK,sensorRange:650,
            contents:[{id:id+'-cargo',kind:'cargo',commodity,quantity}]};
    });
}
