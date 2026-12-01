import * as T from 'three';

// Bake fittings into one indexed mesh. The white corner of the plate atlas
// carries vertex-painted steel, enamel, brass and the lamp glass.
export function metalAssembly({lightRig=false}={}){
    const pos=[],norm=[],uv=[],rgb=[],lens=[],idx=[];
    const tint=new T.Color(),up=new T.Vector3(0,1,0),quat=new T.Quaternion();
    function part(g,hex,paint=false,signal=0){
        const {position:p,normal:n,uv:t}=g.attributes,offset=pos.length/3;
        tint.setHex(hex);
        for(let i=0;i<p.count;i++){
            pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));
            uv.push(paint?t.getX(i):.985,paint?t.getY(i):.975);
            rgb.push(tint.r,tint.g,tint.b);lens.push(signal);
        }
        for(const i of g.index.array)idx.push(i+offset);
        g.dispose();
    }
    function rod(a,b,r0,r1,hex,sides=8,openEnds=false){
        const axis=new T.Vector3().subVectors(b,a);
        // Enclosed pipe ends and round bevels are subpixel on the distant rig.
        const narrow=lightRig&&Math.max(r0,r1)<2.5;
        const g=new T.CylinderGeometry(r1,r0,axis.length(),lightRig?Math.min(sides,narrow?4:6):sides,1,narrow||openEnds);
        quat.setFromUnitVectors(up,axis.normalize());
        part(g.applyQuaternion(quat).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2),hex);
    }
    function geometry(){
        const g=new T.BufferGeometry();
        for(const [name,arr,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',rgb,3],['signalLens',lens,1]])
            g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
        g.setIndex(idx);return g;
    }
    return {part,rod,geometry};
}

export function contactMine(){
    const {part,rod,geometry}=metalAssembly(),v=(x,y,z)=>new T.Vector3(x,y,z);
    const ring=(radius,tube,y,metal)=>part(new T.TorusGeometry(radius,tube,5,40).rotateX(Math.PI/2).translate(0,y,0),metal);
    part(new T.SphereGeometry(7.84,36,22),0x383e40);
    // Eight pressed gores on each hemisphere. Keep the stencil registered
    // across each shell and leave the recessed substrate visible at the welds.
    for(let i=0;i<8;i++)for(let j=0;j<2;j++){
        const phi=i*Math.PI/4+.013,theta=j*Math.PI/2+.033;
        const g=new T.SphereGeometry(8,5,8,phi,Math.PI/4-.026,theta,Math.PI/2-.066);
        const uv=g.attributes.uv;
        for(let n=0;n<uv.count;n++)uv.setXY(n,(i+uv.getX(n))/8,(1-j+uv.getY(n))/2);
        part(g,0xffffff,true);
    }
    ring(8,.32,0,0x4c3b30);ring(8.06,.105,.27,0xd7b88c);
    // Galvanic contact pistols with a flanged gland, insulated neck and crush cap.
    for(let i=0;i<10;i++){
        const a=i*Math.PI/5+.1,axis=v(Math.cos(a),i%2?.62:-.48,Math.sin(a)).normalize();
        const at=r=>axis.clone().multiplyScalar(r);
        rod(at(7.58),at(8.24),1.87,1.66,0x382f2a,10);
        rod(at(8.24),at(8.9),1.47,1.25,0xad8750,8);
        rod(at(8.9),at(12.05),.75,.46,0x94a2a3);
        rod(at(11.9),at(12.75),.7,.58,0xb7aa86);
    }
    const a=v(0,.18,1).normalize(),at=r=>a.clone().multiplyScalar(r);
    rod(at(7.1),at(8.15),2.65,2.38,0x262b30,20);
    const bezel=new T.TorusGeometry(1.59,.48,7,24).rotateX(-.18);
    part(bezel.translate(0,1.47,8.05),0xb2996a);
    part(new T.SphereGeometry(1,20,10).scale(1.45,1.42,.34).translate(0,1.48,7.99),0x224b57);
    for(const [r0,r1,y,h,col] of [[3,2.25,7.65,1.1,0x404446],[2.3,2.3,8.34,.38,0xad9b77],[1.6,1.5,8.95,1.1,0xfef1da]]){
        part(new T.CylinderGeometry(r1,r0,h,16).translate(0,y,0),col,false,y>8.5?1:0);
    }
    ring(1.62,.17,9.52,0x493f37);
    part(new T.CylinderGeometry(2.2,1.3,2.4,10).translate(0,-8,0),0x827361);
    for(let i=0;i<4;i++)part(new T.TorusGeometry(.8,.22,4,10).scale(1,1.5,1).rotateY(i*Math.PI/2).translate(0,-9.6-i*1.63,0),0x998c79);
    return geometry();
}
