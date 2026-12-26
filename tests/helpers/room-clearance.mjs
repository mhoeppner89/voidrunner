import assert from 'node:assert/strict';
import {Box3,Triangle,Vector3} from 'three';

// Check the actual merged room triangles, including thin guard rails that
// don't contribute to the lighting volume. Bucket them by square metre.
export function clearance(geometry,limit=Infinity){
    const tri=new Triangle(),bounds=new Box3(),grid=new Map();
    const positions=geometry.attributes.position,indices=geometry.index.array;
    function read(i){
        tri.setFromAttributeAndIndices(positions,indices[i],indices[i+1],indices[i+2]);
    }
    for(let i=0;i<indices.length;i+=3){
        read(i);
        bounds.setFromPoints([tri.a,tri.b,tri.c]);
        if(bounds.min.y>27||bounds.max.y<.04)continue;
        for(let z=Math.max(-limit,Math.floor(bounds.min.z));z<=Math.min(limit,bounds.max.z);z++)
            for(let x=Math.max(-limit,Math.floor(bounds.min.x));x<=Math.min(limit,bounds.max.x);x++){
                const key=x+z*1000;
                if(!grid.has(key))grid.set(key,[]);
                grid.get(key).push(i);
            }
    }
    return (x,y,z,rx,height,rz,label)=>{
        bounds.min.set(x-rx,y,z-rz);
        bounds.max.set(x+rx,y+height,z+rz);
        for(let a=Math.floor(x-rx);a<=x+rx;a++)
            for(let b=Math.floor(z-rz);b<=z+rz;b++)
                for(const i of grid.get(a+b*1000)??[]){
                    read(i);
                    if(bounds.intersectsTriangle(tri))assert.fail(`${label} intersects scenery at ${x},${y},${z}`);
                }
    };
}

// Points in berth metres from the fitted GLBs. The swept corners of Blade's
// aft wings are well outside its half-span during yaw. Include the higher
// Andromeda nacelles, the Lancer's low tips and the Scrapper's forward claws.
export function checkBerthMotion(room,ship,clear,port){
    const point=ship.position.clone();
    const berth=ship.parent.parent;
    for(const inbound of [false,true])for(let i=0;i<=120;i++){
        const f=inbound?1-i/120:i/120;
        room.flight(f,inbound);
        berth.updateMatrix();
        assert.ok(berth.visible,port+' ship vanishes before the exterior cut at '+f);
        for(const [x,y,z] of [[5.93,1.14,5.91],[5.91,.74,5.95],[5.34,3.38,5.95],[5.95,.06,1.49],[5.91,.4,-1.05],[.21,1,-5.95]]){
            for(const sign of [-1,1]){
                point.set(x*sign,y,z).applyMatrix4(berth.matrix);
                clear(point.x,point.y-.075,point.z,.075,.15,.075,port+' '+(inbound?'arrival':'departure')+' '+i);
            }
        }
    }
    room.flight(0,false);
}

// Read the instance transforms consumed by the instanced crowd shader.
export function checkWalks(scene,view,clear,port){
    const batches=scene.children.map(m=>m.geometry?.attributes.iPose).filter(Boolean);
    const seated=scene.children.filter(m=>m.name==='helix-actor').map(m=>m.position);
    const walkers=batches.flatMap(b=>Array.from({length:b.count},()=>new Vector3()));
    for(let i=0;i<241&&walkers.length;i++){
        const t=i*.125;
        view.update(t);
        let n=0;
        for(const poses of batches)for(let j=0;j<poses.count;j++)walkers[n++].fromBufferAttribute(poses,j);
        for(const [j,p] of walkers.entries()){
            clear(p.x,p.y+.09,p.z,.29,1.7,.29,port+' pedestrian '+j+' at '+t);
            for(const q of seated)if(Math.abs(p.y-q.y)<1.76)
                assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.64,port+' pedestrian '+j+' walks into a customer at '+t);
            for(let k=j+1;k<walkers.length;k++){
                const q=walkers[k];
                if(Math.abs(p.y-q.y)<1.76)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.74,port+' pedestrians '+j+' and '+k+' at '+t);
            }
        }
    }
}

export function checkCustomers(scene,clear,port,room){
    const actors=scene.children.filter(m=>m.name==='helix-actor');
    for(const [i,{position:p}] of actors.entries()){
        clear(p.x,p.y+1.02,p.z,.19,.61,.19,port+' '+room+' actor '+i);
        for(let j=0;j<i;j++){
            const q=actors[j].position;
            assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.51,port+' '+room+' actors '+i+' and '+j);
        }
    }
}
