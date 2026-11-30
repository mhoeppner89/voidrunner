import * as T from 'three';

export function createVeilBeacon(){
    const root=new T.Group();
    root.name='Sidereal research relay';root.rotation.set(.14,-.24,-.20);
    const metal=new T.MeshStandardMaterial({roughness:.72,metalness:.31});
    const box=new T.BoxGeometry(1,1,1),drum=new T.CylinderGeometry(1,1,1,12),rod=new T.CylinderGeometry(1,1,1,6);
    const batches=new Map(),pose=new T.Object3D(),delta=new T.Vector3(),up=new T.Vector3(0,1,0);
    const steel=0x828d92,rough=0x3b4147,ivory=0xc9c0a3,gold=0xad733c,carbon=0x303139;
    function put(shape,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
        pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(rx,ry,rz);
        record(shape,color);
    }
    function record(shape,color){
        pose.updateMatrix();
        if(!batches.has(shape))batches.set(shape,[]);
        batches.get(shape).push({matrix:pose.matrix.clone(),color:new T.Color(color)});
    }
    function strut(a,b,r,color=steel){
        delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);pose.scale.set(r,delta.length(),r);
        pose.quaternion.setFromUnitVectors(up,delta.normalize());
        pose.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);record(rod,color);
    }
    // A pressure can with interleaved bands, peeling thermal blankets and
    // exposed plumbing on the side where its equipment panels tore away.
    put(drum,rough,0,0,0,3.8,9,3.8);
    for(const y of [-4.6,-3.9,-1.7,1.2,3.9,4.6])put(drum,y===1.2?gold:steel,0,y,0,4,.30,4);
    for(let i=0;i<10;i++){
        const a=i*Math.PI/6,dx=Math.sin(a),dz=Math.cos(a);
        for(let j=0;j<3;j++){
            if(i===2 && j===1 || i===3 && j===2)continue;
            put(box,(i+j)%4===0?gold:(i+j)%3===0?0x9ca5a3:ivory,3.83*dx,j*2.7-2.7,3.83*dz,1.87,2.4,.15,0,a);
            put(box,rough,3.95*dx,j*2.7-1.98,3.95*dz,1.47,.15,.13,0,a);
        }
    }
    for(const dx of [-1.4,-.7,0,.7,1.4])strut([dx,-3,-4.05],[dx,3.5,-4.05],.17,gold);
    put(drum,carbon,0,-5.1,0,2.7,.8,2.7);put(drum,gold,0,-5.8,0,2.1,.9,2.1);
    // One long photovoltaic wing, one sheared at the second hinge.
    for(const sign of [-1,1]){
        const count=sign<0?6:3;
        for(let i=0;i<count;i++){
            const start=3.6+3.05*i,end=start+3.05,mid=(start+end)/2;
            const y=-.9+(sign>0?.16*i:0);
            for(const z of [-1.1,1.1]){
                strut([sign*start,y,z],[sign*end,y,z],.14,steel);
                strut([sign*start,y,z],[sign*end,y,-z],.095,gold);
            }
            strut([sign*end,y,-1.1],[sign*end,y,1.1],.13,steel);
            if(i===0)continue;
            const tilt=sign<0?.29:-.62;
            for(const side of [-1,1]){
                if(sign>0 && i===2 && side===1)continue;
                const z=side*3.13;
                put(box,steel,sign*mid,y+.02-z*Math.sin(tilt),z*Math.cos(tilt),2.93,.19,4.05,tilt);
                for(let row=0;row<3;row++)for(let col=0;col<2;col++){
                    if(sign<0 && i===5 && col===1 && row===0)continue;
                    const zz=z+(row-1)*1.25;
                    put(box,(i+row)%3===0?0x486076:0x293f5d,sign*mid+(col-.5)*1.31,y+.16-zz*Math.sin(tilt),zz*Math.cos(tilt),1.20,.12,1.16,tilt);
                }
            }
        }
        if(sign>0){strut([12.5,-.4,-.9],[16.4,.6,-1.8],.12);strut([12.5,-.4,1.1],[15.4,-1.6,1.8],.085,gold);}
    }
    // Concave segmented antenna. Missing petals reveal the ribs and feed.
    const dish=new T.Group();dish.position.set(-.6,5.2,.3);dish.rotation.set(.96,.24,-.18,'YXZ');
    root.add(dish);
    const vertices=[],colors=[];
    function dishPoint(r,a){return [r*Math.cos(a),r*r*.069,r*Math.sin(a)];}
    for(let petal=0;petal<15;petal++){
        if(petal===2||petal===3||petal===9)continue;
        const a=petal*Math.PI*2/15+.014,b=(petal+1)*Math.PI*2/15-.014;
        const tint=new T.Color(petal%4===0?0x988a72:petal%3===0?0xa9afb0:0xc2bca8);
        for(let j=0;j<3;j++){
            const r=.48+j*1.61,R=r+1.57;
            const p=dishPoint(r,a),q=dishPoint(r,b),s=dishPoint(R,a),t=dishPoint(R,b);
            for(const v of [p,s,q,q,s,t]){vertices.push(...v);colors.push(tint.r,tint.g,tint.b);}
        }
    }
    const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    dish.add(new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.65,metalness:.37,vertexColors:true})));
    dish.updateMatrix();
    function dishWorld(r,a,y){
        const p=new T.Vector3(r*Math.cos(a),y,r*Math.sin(a)).applyMatrix4(dish.matrix);return p.toArray();
    }
    for(let i=0;i<15;i++){
        const a=i*2*Math.PI/15,R=i===3?3.7:5.5;
        strut(dishWorld(.2,a,-.16),dishWorld(2.6,a,.31),.075,rough);
        strut(dishWorld(2.6,a,.31),dishWorld(R,a,R*R*.069),.075,rough);
        if(i%5===0)strut(dishWorld(R,a,R*R*.069),dishWorld(0,0,5.3),.085,carbon);
    }
    const feed=dishWorld(0,0,5.3);put(box,gold,...feed,.9,.6,1.1);
    for(const x of [-2.4,2.4]){
        strut([x,-4,0],[x*1.6,-11.3,.5],.15,ivory);
        strut([x*1.6,-11.3,.5],[x*1.84,-15,.8],.065,steel);
    }
    strut([-3.4,-9.6,.4],[3.4,-8.7,.4],.11,gold);
    for(const [shape,parts] of batches){
        const mesh=new T.InstancedMesh(shape,metal,parts.length);
        parts.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
        mesh.computeBoundingSphere();root.add(mesh);
    }
    const label=document.createElement('canvas');label.width=256;label.height=96;
    const ctx=label.getContext('2d');ctx.fillStyle='#aa9e7f';ctx.fillRect(0,0,256,96);
    ctx.fillStyle='#253039';ctx.font='bold 53px monospace';ctx.fillText('PS / 09',10,59);
    ctx.fillRect(14,72,172,4);ctx.fillStyle='#a65f29';ctx.fillRect(202,11,30,74);
    const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;
    const plate=new T.Mesh(new T.PlaneGeometry(3.35,1.18),new T.MeshStandardMaterial({map,roughness:.94}));
    plate.position.set(0,.14,4.08);root.add(plate);
    const lamp=new T.MeshBasicMaterial({color:0xffba57});
    for(const [x,y,z] of [[-2.4,3.87,3.34],[2.65,-4.12,2.94],[-21.5,-1,1.1]]){
        const bulb=new T.Mesh(new T.SphereGeometry(.27,8,6),lamp);bulb.position.set(x,y,z);root.add(bulb);
    }
    return {root,blink(time){
        const phase=time%4.8;
        const glow=.09+.91*Math.max(Math.exp(-phase*7),phase>.42?Math.exp(-(phase-.42)*8):0);
        lamp.color.setRGB(1,.51,.12).multiplyScalar(.20+2.8*glow);return glow;
    }};
}
