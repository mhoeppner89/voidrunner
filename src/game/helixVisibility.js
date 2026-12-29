// Fixed room cameras move inside a small volume. Compile the static parts
// once for the real eye and its reflection. Keep the original indices for
// inspection cameras, wider lenses and poses outside the compiled bounds.
import * as T from 'three';

const inverse=new T.Matrix4(),localEye=new T.Vector3(),eye=new T.Vector3();
const rotation=new T.Quaternion(),scale=new T.Vector3();
function cameraInMesh(mesh,camera,out){
    return out.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
}

// The camera can move by 'travel' and turn through 'angle'. A side plane
// can move no further at a vertex than travel + angle * distance. Reject
// only triangles for which all three vertices fail the same plane.
function outside(positions,origin,camera,travel,angle,reflection){
    const planes=new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).planes;
    const codes=new Uint8Array(positions.length/3);
    for(let i=0,j=0;i<positions.length;i+=3,j++){
        const x=positions[i],y=reflection?-positions[i+1]:positions[i+1],z=positions[i+2];
        const dx=x-origin.x,dy=y-origin.y,dz=z-origin.z;
        const margin=travel+angle*Math.sqrt(dx*dx+dy*dy+dz*dz);
        let mask=reflection&&y>.002?16:0;
        for(let k=0;k<4;k++){
            const {normal:n,constant}=planes[k];
            if(n.x*x+n.y*y+n.z*z+constant < -margin)mask|=1<<k;
        }
        codes[j]=mask;
    }
    return codes;
}

function markFaces(geometry,origin,radius,codes,faces,bit){
    const p=geometry.attributes.position.array,index=geometry.index.array;
    const moving=geometry.userData.expressionVertices;
    let count=0;
    for(let i=0;i<index.length;i+=3){
        const a=index[i],b=index[i+1],c=index[i+2];
        if(codes&&(codes[a]&codes[b]&codes[c]))continue;
        // Test the actual winding, including bevels and double-sided folds.
        const j=a*3,k=b*3,l=c*3,x=p[j],y=p[j+1],z=p[j+2];
        const ux=p[k]-x,uy=p[k+1]-y,uz=p[k+2]-z;
        const vx=p[l]-x,vy=p[l+1]-y,vz=p[l+2]-z;
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
        const dot=nx*(origin.x-x)+ny*(origin.y-y)+nz*(origin.z-z);
        if(dot<0&&dot*dot>radius*radius*(nx*nx+ny*ny+nz*nz)&&
            !(moving&&(moving[a]|moving[b]|moving[c])))continue;
        faces[i/3]|=bit;
        count+=3;
    }
    return count;
}

// A 16-bit list with an odd number of triangles ends halfway through
// a word. Keep the next draw aligned for Metal without changing its
// triangle order or the indices returned for the original mesh.
function nextDraw(index,end){
    return index.BYTES_PER_ELEMENT===2 && end%2 ? end+3 : end;
}

function packViews(full,faces,front,back,reflectedCount){
    const packed=new full.constructor(nextDraw(full,back+reflectedCount));
    packed.set(full);
    for(let i=0,j=0;i<faces.length;i++,j+=3){
        if(faces[i]&1){packed[front++]=full[j];packed[front++]=full[j+1];packed[front++]=full[j+2];}
        if(faces[i]&2){packed[back++]=full[j];packed[back++]=full[j+1];packed[back++]=full[j+2];}
    }
    return packed;
}

// The bar and market can be prepared while another room is on screen.
// Give their idle scheduler a chance to pause between the large passes.
export function* roomViewSteps(scene,camera,mirror,travel){
    scene.updateMatrixWorld(true);camera.updateMatrixWorld();
    const start=camera.position.clone(),turn=camera.quaternion.clone();
    const angle=.06,fx=camera.projectionMatrix.elements[0],fy=camera.projectionMatrix.elements[5];
    const reflected=start.clone();reflected.y*=-1;
    const meshes=[];
    scene.traverse(mesh=>{
        const set=mesh.name==='architecture';
        const g=mesh.geometry;
        if(!set&&(!mesh.material?.defines?.PERSON||!g?.index||g.isInstancedBufferGeometry||
            (!g.userData.expressionVertices&&g.attributes.position.usage!==T.StaticDrawUsage)||g.index.count<3000))return;
        meshes.push(mesh);
    });
    for(const mesh of meshes){
        const set=mesh.name==='architecture',g=mesh.geometry;
        const full=g.index.array,count=full.length;
        const main=start.clone(),under=reflected.clone();
        if(!set){
            inverse.copy(mesh.matrixWorld).invert();
            main.applyMatrix4(inverse);under.applyMatrix4(inverse);
        }
        // A turning head can leave this cone. The exact local-eye check
        // below then selects the original mesh for that draw.
        const radius=set?travel:travel+main.length()*(g.userData.expressionVertices ? .32 : .18);
        // A byte per triangle replaces two temporary copies of the entire
        // index buffer. Preserve the original winding and order in both views.
        const faces=new Uint8Array(count/3);
        const codes=side=>set?outside(g.attributes.position.array,start,camera,travel,angle,side):null;
        const mainCodes=codes(false);
        if(set)yield;
        const split=markFaces(g,main,radius,mainCodes,faces,1);
        if(set)yield;
        const underCodes=codes(true);
        if(set)yield;
        const reflectedCount=markFaces(g,under,radius,underCodes,faces,2);
        if(set)yield;
        const front=nextDraw(full,count),back=nextDraw(full,front+split);
        g.setIndex(new T.BufferAttribute(packViews(full,faces,front,back,reflectedCount),1));
        mesh.onBeforeRender=(renderer,stage,view)=>{
            const flipped=view===mirror.camera;
            let ok=(flipped?mirror.sourceCamera:view)===camera;
            if(set){
                camera.matrixWorld.decompose(eye,rotation,scale);
                const e=camera.projectionMatrix.elements;
                ok=ok&&start.distanceToSquared(eye)<=travel*travel&&turn.angleTo(rotation)<=angle&&
                    e[0]>=fx&&e[5]>=fy&&!e[8]&&!e[9];
            }else{
                ok=ok&&cameraInMesh(mesh,view,localEye).distanceToSquared(flipped?under:main)<=radius*radius;
            }
            if(!ok)g.setDrawRange(0,count);
            else if(flipped)g.setDrawRange(back,reflectedCount);
            else g.setDrawRange(front,split);
        };
        g.setDrawRange(0,count);
        yield;
    }
}
