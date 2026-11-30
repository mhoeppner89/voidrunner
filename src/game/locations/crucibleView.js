import * as T from 'three';
import {crucibleRock} from './crucibleRock.js';
import {machinery,heads,DRILL,drillPose,west,east} from './crucibleLayout.js';

export function createCrucible(group,phone){
    const geometry=crucibleRock().geometry, positions=geometry.attributes.position;
    if(!geometry.attributes.color){
        const colors=[],c=new T.Color();
        for(let i=0;i<positions.count;i++){
            const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
            const band=Math.sin(y*.033+Math.sin(z*.004)*2+x*.005);
            c.setHex(band>.956?0xb47951:band>.5?0x716864:0x5c5859);
            colors.push(c.r,c.g,c.b);
        }
        geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    }
    const rock=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x241e1b}));
    group.add(rock);
    const cube=new T.BoxGeometry(),steel=new T.MeshLambertMaterial({color:0x707777,emissive:0x201c17,flatShading:true});
    const amber=new T.MeshBasicMaterial({color:0xffae47}), fittings=[];
    const machines=machinery.map(({position:p,size,drum},i)=>{
        const object=new T.Group();object.position.fromArray(p);group.add(object);
        const mesh=new T.Mesh(drum?new T.CylinderGeometry(.5,.5,1,10):cube,steel);
        mesh.scale.fromArray(size);object.add(mesh);
        const marks=drum?10:i<3?12:1;
        const batch=new T.InstancedMesh(cube,amber,marks),dummy=new T.Object3D();
        for(let j=0;j<marks;j++){
            if(drum){
                const a=j*2*Math.PI/marks;
                dummy.position.set(77*Math.sin(a),0,77*Math.cos(a));dummy.rotation.y=a;
                dummy.scale.set(10,95,5);
            }else{
                dummy.position.set(((j+.5)/marks-.5)*size[0],size[1]*.5+.5,0);
                dummy.scale.set(i<3?7:22,2,size[2]*.94);
            }
            dummy.updateMatrix();batch.setMatrixAt(j,dummy.matrix);
        }
        object.add(batch);return object;
    });
    for(let z=420;z<1450;z+=phone?160:80)for(const side of [-1,1])fittings.push([side*157,-76,z]);
    for(const chain of [west,east])for(const [x,y,z] of chain)fittings.push([x,y-78,z]);
    const lights=new T.InstancedMesh(cube,amber,fittings.length),matrix=new T.Matrix4();
    fittings.forEach(([x,y,z],i)=>lights.setMatrixAt(i,matrix.makeScale(9,4,36).setPosition(x,y,z)));
    group.add(lights);
    const lasers=heads.map(p=>{
        const face=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xff7139,transparent:true,opacity:.27,depthWrite:false}));
        const beam=new T.Group();beam.add(face);group.add(beam);
        const bands=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xffb56b}),5);
        for(let i=0;i<5;i++)bands.setMatrixAt(i,matrix.makeScale(1,.018,1.02).setPosition(0,i*.245-.49,0));
        beam.add(bands);
        const lamp=new T.Mesh(new T.IcosahedronGeometry(20),new T.MeshBasicMaterial());lamp.position.fromArray(p);group.add(lamp);
        return {beam,lamp,face,bands,pose:{}};
    });
    function update(time){
        for(let i=0;i<3;i++)machines[i].rotation.y=time*machinery[i].rate;
        for(let i=0;i<heads.length;i++){
            const {beam,lamp,face,bands,pose}=lasers[i],p=heads[i];
            const {phase,dx,dz,length}=drillPose(time,i,pose);
            const warning=phase<DRILL.warning;
            lamp.material.color.setHex(warning?(Math.sin(phase*18)>0?0xffffa1:0xff9a27):phase<6?0xffefe0:0x85482a);
            beam.visible=phase<DRILL.warning+DRILL.sweep;
            if(beam.visible){
                beam.scale.set(length,2*DRILL.halfHeight,warning?1:2*DRILL.halfWidth);
                beam.position.set(p[0]+length*.5*dx,p[1],p[2]+length*.5*dz);beam.rotation.y=-Math.atan2(dz,dx);
                face.visible=!warning;
                bands.material.color.setHex(warning?0xb87e37:0xffb56b);
            }
        }
    }
    update(0);return {update};
}
