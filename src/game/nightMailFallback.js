// The first trip to a site can be offline, before the detailed models have
// entered the cache. Use the same physical placements and keep the gallery
// open. This mesh is built only on a close approach without the real art.
import { BoxGeometry, Color, Euler, Float32BufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { MAIL_HARDWARE } from './nightMailSites.js';
import { DISH_AT, DISH_LEAN, FOCUS, PETALS, RINGS, LOST, bowl, FRAMES } from './larkspurShape.js';

export function mailFallback(scene, solids, system) {
    const geometry=new BoxGeometry(), normals=geometry.attributes.normal, shades=[];
    for (let i=0;i<normals.count;i++) {
        const f=.55+normals.getX(i)*.18+normals.getY(i)*.35+normals.getZ(i)*.09;
        shades.push(f,f,f);
    }
    geometry.setAttribute('color',new Float32BufferAttribute(shades,3));
    const mesh=new InstancedMesh(geometry,new MeshBasicMaterial({vertexColors:true}),solids.length+112);
    mesh.name='Discovery silhouettes';
    mesh.raycast=()=>{};
    const matrix=new Matrix4(), orient=new Matrix4(), color=new Color(), pos=new Vector3(), up=new Vector3(0,1,0);
    const origin=new Vector3(), axis=new Vector3(), lights=[];
    let n=0;
    const block=(x,y,z,a,b,c,paint)=>{
        matrix.makeScale(a,b,c).setPosition(x,y,z).premultiply(orient);
        mesh.setMatrixAt(n,matrix);
        mesh.setColorAt(n++,color.setHex(paint));
    };
    for (const o of solids) if (o.systemId===system && o.box && !o.box.reflector) {
        const {hx,hy,hz}=o.box;
        // Inset the panels under the ribs, leaving the full bore clear.
        const wall=n<2, deck=n===2 || n===3;
        block(o.x,o.y,o.z,2*hx-(wall?2:0),2*hy-(deck?2:0),2*hz,
            wall || deck ? 0x8795a7 : n<12 ? 0xcac0a6 : n%3 ? 0x8190a3 : 0x48566a);
    }
    for (const o of MAIL_HARDWARE) {
        if (o.systemId!==system) continue;
        if (o.kind==='larkspur') {
            // Keep the two open ends, the lit threshold and each missing
            // petal readable even on a first visit with the network down.
            orient.makeTranslation(...o.position);
            const shell=0xeee1c4, ink=0x343b51, amber=0xffac37, violet=0x7569d7;
            for (const sign of [-1,1]) {
                for (const z of FRAMES) {
                    block(sign*56.75,0,z,1.5,80,5,ink);
                    block(0,sign*40.75,z,112,1.5,5,ink);
                    lights.push([n,'relay']);
                    block(sign*48,40.5,z,6,1,7,amber);
                }
                for (const end of [-1,1]) {
                    const z=end*111;
                    block(0,sign*49,z,114,17,1.2,shell);
                    block(0,sign*42,z+end,110,4,1.2,amber);
                    block(sign*64,0,z,15.5,109,1.2,shell);
                    block(sign*58,0,z+end,4,80,1.2,amber);
                    block(sign*67,0,z+end,4,46,1.2,ink);
                    for (const y of [-34,34]) block(sign*67,y,z+end,6,3,1.5,0xffdc92);
                }
                block(sign*75,0,0,1.5,11,205,violet);
            }
            block(212,14,-20,43,9,50,violet);
            block(114,-12,-93,27,26,3,ink);
            block(114,-12,-95,16,16,3,0x697793);
            block(-109,76,-47,59,16,19,ink);
            // The broad collision steps would read as a solid slab. Tilt
            // thin panels to the same parabola as the detailed reflector.
            const dish=new Matrix4().makeRotationFromEuler(new Euler(...DISH_LEAN))
                .setPosition(...DISH_AT).premultiply(orient);
            const turn=new Matrix4();
            orient.copy(dish);
            block(0,0,-9,34,32,28,violet);
            block(0,0,FOCUS/2,2,2,FOCUS,ink);
            block(3,-4,FOCUS-5,11,11,13,shell);
            for (let i=0;i<PETALS;i++) {
                const step=2*Math.PI/PETALS;
                const end=LOST.has(i+'/2') ? 67 : 90;
                orient.copy(dish).multiply(turn.makeRotationZ((i+.5)*step))
                    .multiply(turn.makeTranslation(end*.5,0,bowl(end)*.5-3))
                    .multiply(turn.makeRotationY(-Math.atan2(bowl(end),end)));
                block(0,0,0,Math.hypot(end,bowl(end)),3,4,ink);
                for (const [k,[a,b]] of RINGS.entries()) {
                    if (LOST.has(i+'/'+k)) continue;
                    const r=(a+b)*.5, dz=bowl(b)-bowl(a);
                    orient.copy(dish).multiply(turn.makeRotationZ((i+.5)*step))
                        .multiply(turn.makeTranslation(r,0,(bowl(a)+bowl(b))*.5))
                        .multiply(turn.makeRotationY(-Math.atan2(dz,b-a)));
                    block(0,0,0,Math.hypot(b-a,dz)-.5,r*step-.4,3,
                        k===0 && i%2===0 ? 0x655994 : (i+k)%3 ? 0xa2abb8 : 0x768394);
                }
            }
            continue;
        }
        orient.lookAt(axis.fromArray(o.axis),origin,up).setPosition(pos.fromArray(o.position));
        if (o.kind==='freighter') {
            block(0,0,0,8,7,85,0x8292a2);
            block(0,0,34,17,14,16,0xd8cdbb);
            block(0,2,42,12,4,1,0x4ab3c9);
            block(0,0,-34,19,17,18,0x555d6c);
            const coats=[0xa0523a,0x4d7b86,0xc29a4b,0x6c7d62,0x8b9298,0x38629a];
            for (let i=0;i<4;i++) for (let k=0;k<4;k++) {
                if (i===2 && k===0) continue;
                block(k===0||k===3?7.4:-7.4,k<2?5.6:-5.6,i*13.4-17.6,9.4,8.8,11.8,coats[(i*5+k*2+(k>>1))%6]);
            }
        } else {
            const r=o.radius;
            block(0,0,0,r,r,r*1.35,0x627586);
            block(0,0,-.55*r,1.15*r,1.15*r,.18*r,0xd6934d);
            block(0,0,.55*r,1.15*r,1.15*r,.18*r,0xd6934d);
            if(o.kind!=='wreckage'){
                lights.push([n,o.kind]);
                block(0,0,0,r*1.05,r*1.05,r*.16,0xfab368);
            }
        }
    }
    mesh.count=n;
    scene.add(mesh);
    let lampState=-1;
    return {
        system,
        update(q) {
            const state = (q.key ? 1 : 0) | (q.archive ? 2 : 0) | (q.clamps === 4 ? 4 : 0);
            if(state===lampState)return;
            lampState=state;
            for(const [index,kind] of lights){
                const on=kind==='pallet'?q.clamps===4:kind==='vault'?q.archive:q.key;
                mesh.setColorAt(index,color.setHex(on?0x64ffea:0xfab368));
            }
            mesh.instanceColor.needsUpdate=true;
        },
        dispose(){mesh.removeFromParent();mesh.dispose();mesh.material.dispose();geometry.dispose();}
    };
}
