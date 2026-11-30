import * as T from 'three';
import {crucibleRock} from './crucibleRock.js';
import {machinery,heads,beamPhase,beamAngle,west,east} from './crucibleLayout.js';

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
        const beam=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xff6332}));group.add(beam);
        const lamp=new T.Mesh(new T.IcosahedronGeometry(20),new T.MeshBasicMaterial());lamp.position.fromArray(p);group.add(lamp);
        return {beam,lamp};
    });
    function update(time){
        for(let i=0;i<3;i++)machines[i].rotation.y=time*machinery[i].rate;
        for(let i=0;i<heads.length;i++){
            const phase=beamPhase(time,i),angle=beamAngle(phase),dx=(i?-1:1)*Math.cos(angle),dz=Math.sin(angle);
            const {beam,lamp}=lasers[i],p=heads[i];
            lamp.material.color.setHex(phase<2?(Math.sin(phase*18)>0?0xffffa1:0xff9a27):phase<5?0xffefe0:0x85482a);
            beam.visible=phase<5;
            if(beam.visible){
                beam.scale.set(750,phase<2?1:6,phase<2?1:6);
                beam.position.set(p[0]+375*dx,p[1],p[2]+375*dz);beam.rotation.y=-Math.atan2(dz,dx);
                beam.material.color.setHex(phase<2?0xb87e37:0xff6435);
            }
        }
    }
    update(0);return {update};
}
