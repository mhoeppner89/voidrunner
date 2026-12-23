import * as T from '../../../vendor/three.module.min.js';
import {seededRandom} from '../random.js';

// Four small, mipmapped plates. Keep the CPU pattern between waves, but let
// the renderer dispose of each site's GPU copy with the rest of the scenery.
let pixels;
function paint() {
    const data=new Uint8Array(256*256*4), random=seededRandom('verge-shipwright');
    function rect(x,y,w,h,shade) {
        for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++) {
            const i=(v*256+u)*4;
            const value=Math.max(0,Math.min(255,shade+random()*21-12));
            data[i]=data[i+1]=data[i+2]=value; data[i+3]=255;
        }
    }
    function plate(x,y,w,h,value) {
        rect(x,y,w,h,35);
        rect(x+1,y+1,w-2,h-2,95);
        rect(x+1,y+2,w-3,h-3,255);
        rect(x+2,y+2,w-4,h-4,value);
        for(const a of [x+4,x+w-6])for(const b of [y+4,y+h-6])rect(a,b,2,2,45);
    }
    // Uneven access panels and a recessed service channel.
    for(const x of [0,128]) {
        plate(x,0,80,40,208);plate(x+80,0,48,40,159);
        plate(x,40,32,88,182);plate(x+32,40,96,60,220);
        plate(x+32,100,60,28,173);plate(x+92,100,36,28,207);
        for(let i=0;i<6;i++)rect(x+9,60+i*6,14,4,50);
        rect(x+34,8,24,3,111);rect(x+54,11,4,8,111);
        for(let i=0;i<24;i++)rect(x+45+Math.floor(random()*62),46+Math.floor(random()*44),1+Math.floor(random()*9),1,242);
    }
    // Exhaust louvers and ceramic insulation.
    plate(164,44,87,52,61);
    for(let i=0;i<7;i++){
        rect(170,50+6*i,74,4,19);
        rect(171,53+6*i,73,2,176);
    }
    for(const x of [184,228])rect(x,47,3,45,115);
    plate(0,128,128,128,207);
    for(let y=136;y<248;y++)for(let x=6;x<122;x++)
        if(((x+y)&31)<15)rect(x,y,1,1,14);
    // Solar cells, silver collector rails and copper bus bars.
    rect(128,128,128,128,250);
    for(let i=0;i<4;i++)for(let j=0;j<8;j++){
        const x=130+i*31,y=130+j*15;
        rect(x,y,30,14,29);rect(x+1,y+1,28,12,120+random()*80);
        for(let k=0;k<6;k++)rect(x+3+4*k,y+1,1,12,71);
        rect(x+14,y+1,2,12,228);
    }
    return data;
}

export function freightPaint() {
    const map=new T.DataTexture(pixels??=paint(),256,256);
    map.name='freight-enamel';
    map.magFilter=T.NearestFilter;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
    return map;
}

// One indexed surface for sunlit steel and one for the lamp faces. Local
// coordinate frames are evaluated once, without a scene node per fitting.
export function metalwork(group) {
    const batch=()=>({position:[],uv:[],color:[],index:[]});
    const steel=batch(),glass=batch(),tint=new T.Color(),point=new T.Vector3();
    function frame(matrix=new T.Matrix4()) {
        function child(x,y,z,rx=0,ry=0,rz=0) {
            const local=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
            return frame(local.setPosition(x,y,z).premultiply(matrix));
        }
        // Counterclockwise polygon, convex and flat. Negative tile = lamp.
        function face(vertices,hex,tile=0) {
            const b=tile<0?glass:steel,start=b.position.length/3;
            // End caps use planar coordinates. A radial fan distorts the
            // louvers across the clipped corners of oblong housings.
            let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
            if(tile>=0&&vertices.length>4)for(const [x,y] of vertices){
                minX=Math.min(minX,x);maxX=Math.max(maxX,x);
                minY=Math.min(minY,y);maxY=Math.max(maxY,y);
            }
            tint.setHex(hex).multiplyScalar(tile<0?-tile:1);
            for(let i=0;i<vertices.length;i++) {
                point.fromArray(vertices[i]).applyMatrix4(matrix);
                b.position.push(point.x,point.y,point.z);
                b.color.push(tint.r,tint.g,tint.b);
                if(tile>=0){
                    const u=vertices.length===4?(i===1||i===2?1:0):(vertices[i][0]-minX)/(maxX-minX);
                    const v=vertices.length===4?(i<2?0:1):(vertices[i][1]-minY)/(maxY-minY);
                    b.uv.push(((tile&1)*128+2+124*u)/256,((tile>>1)*128+2+124*v)/256);
                }
                if(i>1)b.index.push(start,start+i-1,start+i);
            }
        }
        function panel(x,y,z,w,h,hex,tile=0) {
            const a=w/2,b=h/2;
            face([[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]],hex,tile);
        }
        function box(x,y,z,w,h,d,hex,tile=0,cut=0) {
            const a=w/2,b=h/2,c=Math.min(cut,a*.9,b*.9);
            const edge=c?[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
                :[[-a,-b],[a,-b],[a,b],[-a,b]];
            const end=t=>edge.map(([u,v])=>[x+u,y+v,z+t]);
            const lo=end(-d/2),hi=end(d/2);
            for(let i=0;i<edge.length;i++){
                const j=(i+1)%edge.length;
                face([lo[i],lo[j],hi[j],hi[i]],hex,tile);
            }
            face(hi,hex,tile);face(lo.reverse(),hex,tile);
        }
        // [axial position, radius, finish leading up to this section, tile].
        // Steps can return inside the barrel to form a recessed docking throat.
        function turn(n,profile) {
            let prev;
            for(const [z,r,color,tile=0] of profile){
                const ring=Array.from({length:n},(_,i)=>{
                    const a=(i+.5)*Math.PI*2/n;
                    return [r*Math.cos(a),r*Math.sin(a),z];
                });
                if(prev)for(let i=0;i<n;i++){
                    const j=(i+1)%n;
                    face([prev[i],prev[j],ring[j],ring[i]],color,tile);
                }
                else face([...ring].reverse(),color,tile);
                prev=ring;
            }
            face(prev,profile.at(-1)[2],profile.at(-1)[3]);
        }
        return {child,box,turn,panel};
    }
    function finish(){
        for(const b of [steel,glass]){
            if(!b.index.length)continue;
            const geometry=new T.BufferGeometry();
            for(const key of ['position','color','uv'])if(b[key].length)
                geometry.setAttribute(key,new T.Float32BufferAttribute(b[key],key==='uv'?2:3));
            geometry.setIndex(b.index);
            const options={vertexColors:true,fog:false};
            if(b===steel)geometry.computeVertexNormals();
            const material=b===steel
                ?new T.MeshStandardMaterial({...options,map:freightPaint(),roughness:.65,metalness:.31})
                :new T.MeshBasicMaterial(options);
            const mesh=new T.Mesh(geometry,material);
            mesh.name=b===steel?'plating':'beacons';
            group.add(mesh);
        }
    }
    return {...frame(),finish};
}
