import * as THREE from '../../vendor/three.module.min.js';
import {createRockMaterial} from './asteroidMaterials.js';
import {enhanceShardbeltMaterial, SHARDBELT_MARKERS, bakeMarkerWallGlow, createShardbeltMarkerMeshes} from './shardbeltDetails.js';
import {LOCATIONS,sunPositionForSystem} from './data.js';
import { SHARDBELT_FRAGMENTS, fragmentDistance, fragmentToWorld, worldToFragment, parentSkinDistance, parentRockDistance, rockNoise, stoneNoise } from './asteroidFieldLayout.js';
import { segmentMeshHit, terrainSweep, terrainRayHit } from './meshQueries.js';
import { prepareSurfaceMeshIndex } from './surfaceMeshCandidates.js';
import { yieldStartup } from './startupWork.js';

// Polygonize once on entering flight; all subsequent sessions reuse the same
// immutable geometry. Closed, volumetric fragments contain real open bores.
// Rendering uses ten meshes; collision divides those exact triangles into
// small surface tiles so the spatial grid never queries a field-sized sphere.
const STEP = 56, TILE = 168;
let cached, preparing, work, tileWork, preparingTiles, collisionTiles;
const corners = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tetrahedra = [[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
const edges = [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
// Angle-weighted normals avoid bias from the long, thin marching-tetrahedron
// triangles. Only real geometric creases split normal vertices; nearby broad
// surfaces stay continuous rather than acquiring a painted shading boundary.
function* smoothRockNormals(geometry,fragment) {
    const position=geometry.attributes.position,index=geometry.index.array;
    // Keep the winding plane before smoothing splits the corners. The
    // fractured parent fits inside 2,340 units, so an eighth-unit offset
    // and signed unit normals fit in eight bytes per face.
    const planes=new Int16Array(index.length/3*4);
    const faces=new Float32Array(index.length),weights=new Float32Array(index.length);
    // Link the corners backwards to visit them in the original summation
    // order, without a separate growable array for every vertex.
    const first=new Int32Array(position.count).fill(-1),adjacent=new Int32Array(index.length);
    for(let i=index.length-1;i>=0;i--){
        adjacent[i]=first[index[i]];
        first[index[i]]=i;
    }
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3(),normal=new THREE.Vector3();
    for(let t=0;t<index.length;t+=3){
        a.fromBufferAttribute(position,index[t]);b.fromBufferAttribute(position,index[t+1]);c.fromBufferAttribute(position,index[t+2]);
        normal.crossVectors(ab.copy(b).sub(a),ac.copy(c).sub(a)).normalize();normal.toArray(faces,t);
        const k=t/3*4;
        planes[k]=Math.round(normal.x*32767);planes[k+1]=Math.round(normal.y*32767);
        planes[k+2]=Math.round(normal.z*32767);planes[k+3]=Math.round(normal.dot(a)*8);
        weights[t]=ab.angleTo(ac);weights[t+1]=ab.copy(a).sub(b).angleTo(ac.copy(c).sub(b));weights[t+2]=Math.max(0,Math.PI-weights[t]-weights[t+1]);
        if(t%1536===1533)yield;
    }
    // At most one output per corner. Keep only the source id and normal
    // until the number of splits is known, then size the GPU buffers once.
    const sources=new Uint32Array(index.length),normals=new Float64Array(index.length*3);
    const indices=new Uint32Array(index.length),limit=Math.cos(70*Math.PI/180);
    let vertexCount=0;
    const smoothNormals=new Float32Array(position.count*3),sampled=new Uint8Array(position.count),fractureVertices=new Uint8Array(position.count);
    const smoothIndices=new Int32Array(position.count).fill(-1);
    const firstSplit=new Int32Array(position.count).fill(-1),nextSplit=new Int32Array(index.length);
    const local=new Float64Array(3);
    const onFracture=id=>{
        if(!fractureVertices[id]){
            worldToFragment(fragment,position.getX(id),position.getY(id),position.getZ(id),local);
            const x=local[0],y=local[1],z=local[2],rough=rockNoise(x,y,z)*.52;
            fractureVertices[id]=1;
            for(let i=0;i<fragment.planes.length;i++){
                const p=fragment.planes[i];
                if(x*p[0]+y*p[1]+z*p[2]-p[3]+34+rough>=-20){fractureVertices[id]=2;break;}
            }
        }
        return fractureVertices[id]===2;
    };
    const smoothNormal=id=>{
        if(!sampled[id]){
            worldToFragment(fragment,position.getX(id),position.getY(id),position.getZ(id),local);
            const x=local[0],y=local[1],z=local[2],h=2;
            const nx=fragmentDistance(fragment,x+h,y,z)-fragmentDistance(fragment,x-h,y,z),
                ny=fragmentDistance(fragment,x,y+h,z)-fragmentDistance(fragment,x,y-h,z),
                nz=fragmentDistance(fragment,x,y,z+h)-fragmentDistance(fragment,x,y,z-h);
            a.set(nx*fragment.c+nz*fragment.s,ny,-nx*fragment.s+nz*fragment.c).normalize();a.toArray(smoothNormals,id*3);sampled[id]=1;
        }
        normal.fromArray(smoothNormals,id*3);
    };
    for(let corner=0;corner<index.length;corner++){
        const id=index[corner],face=corner-corner%3;
        // Away from a fracture every corner uses the same gradient normal.
        // Reuse that output vertex directly; only a fracture can split it.
        let next=smoothIndices[id];
        if(next<0){
            if(onFracture(id)){
                normal.set(0,0,0);let crease=false;
                for(let other=first[id];other>=0;other=adjacent[other]){
                    const f=other-other%3;
                    if(faces[face]*faces[f]+faces[face+1]*faces[f+1]+faces[face+2]*faces[f+2]<limit){crease=true;continue;}
                    normal.x+=faces[f]*weights[other];normal.y+=faces[f+1]*weights[other];normal.z+=faces[f+2]*weights[other];
                }
                if(crease)normal.normalize();else smoothNormal(id);
                // Only compare the few normals already used by this vertex.
                // Retain the five-decimal crease rule without building keys.
                const x=Math.round(normal.x*1e5),y=Math.round(normal.y*1e5),z=Math.round(normal.z*1e5);
                for(next=firstSplit[id];next>=0;next=nextSplit[next]){
                    const k=next*3;
                    if(x===Math.round(normals[k]*1e5)&&y===Math.round(normals[k+1]*1e5)&&z===Math.round(normals[k+2]*1e5))break;
                }
            }else smoothNormal(id);
        }
        if(next<0){
            next=vertexCount++;
            if(fractureVertices[id]===2){nextSplit[next]=firstSplit[id];firstSplit[id]=next;}
            else smoothIndices[id]=next;
            sources[next]=id;
            normal.toArray(normals,next*3);
        }
        indices[corner]=next;
        if((corner&127)===127)yield;
    }
    for(const name of ['position','color','uv']){
        const attr=geometry.attributes[name];
        const out=new Float32Array(vertexCount*attr.itemSize);
        for(let i=0,k=0;i<vertexCount;i++){
            let j=sources[i]*attr.itemSize;
            out[k++]=attr.array[j++];out[k++]=attr.array[j++];
            if(attr.itemSize===3)out[k++]=attr.array[j];
        }
        geometry.setAttribute(name,new THREE.BufferAttribute(out,attr.itemSize));
    }
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals.subarray(0,vertexCount*3),3));
    geometry.setIndex(new THREE.BufferAttribute(vertexCount>65535?indices:new Uint16Array(indices),1));
    return planes;
}
function* buildAsteroidTerrain() {
    const fragments = [], collisionSources = [];
    // Every fragment samples the same parent asteroid on the same grid.
    // Compute those expensive noise/crater terms once, at full precision;
    // each fragment still applies its own fractures and passages below.
    const min = [-1512,-1120,-1792], max = [1512,1120,1792];
    const nx = Math.round((max[0]-min[0])/STEP)+1, ny = Math.round((max[1]-min[1])/STEP)+1, nz = Math.round((max[2]-min[2])/STEP)+1;
    const at = (x,y,z) => (z*ny+y)*nx+x, count=nx*ny*nz;
    const cornerOffsets = corners.map(c => at(c[0], c[1], c[2]));
    const cornerMasks = corners.map(c => c[0] + 2*c[1] + 4*c[2]);
    const values = new Float32Array(8);
    const points=corners.map(()=>[0,0,0]);
    const cuts=Array.from({length:4},()=>Object.assign([0,0,0],{edge:0}));
    const parentSamples=new Float64Array(count),roughSamples=new Float64Array(count);
    const owners=new Uint8Array(count),interior=new Float32Array(count);
    const bounds=SHARDBELT_FRAGMENTS.map(()=>({x0:nx,y0:ny,z0:nz,x1:0,y1:0,z1:0}));
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){
        for(let x=0;x<nx;x++){
            const i=at(x,y,z),px=min[0]+x*STEP,py=min[1]+y*STEP,pz=min[2]+z*STEP;
            const noise=rockNoise(px,py,pz);
            parentSamples[i]=parentRockDistance(px,py,pz,noise);roughSamples[i]=noise*.52;
            // A cut only removes rock. Each fracture plane is a Voronoi
            // bisector shifted inward by at least 8 units, so only the
            // closest seed can own a negative sample. Even an exact tie is
            // outside both pieces. Keep the original Float32 sign test.
            if(parentSamples[i]>=0)continue;
            let nearest=Infinity,owner=0;
            for(let j=0;j<SHARDBELT_FRAGMENTS.length;j++){
                const seed=SHARDBELT_FRAGMENTS[j].seed;
                const d=(px-seed[0])**2+(py-seed[1])**2+(pz-seed[2])**2;
                if(d<nearest){nearest=d;owner=j;}
            }
            interior[i]=fragmentDistance(SHARDBELT_FRAGMENTS[owner],px,py,pz,parentSamples[i],roughSamples[i]);
            if(interior[i]>=0)continue;
            owners[i]=owner+1;
            const b=bounds[owner];
            b.x0=Math.min(b.x0,x);b.y0=Math.min(b.y0,y);b.z0=Math.min(b.z0,z);
            b.x1=Math.max(b.x1,x);b.y1=Math.max(b.y1,y);b.z1=Math.max(b.z1,z);
        }
        if((y&3)===3)yield;
    }
    const samples=new Float32Array(count),sampledBy=new Uint8Array(count);
    const weldHeads=new Int32Array(32768);
    for (const [j,f] of SHARDBELT_FRAGMENTS.entries()) {
        const positions = [], colors = [], uv = [], indices = [], weldNext = [], edgeVertices = new Map();
        weldHeads.fill(-1);
        const owner=j+1,range=bounds[j],world=new Float64Array(3);
        const vertex = (p) => {
            // Adjacent tetrahedra interpolate the same lattice edge.
            const previous=edgeVertices.get(p.edge);
            if(previous!==undefined)return previous;
            const w = fragmentToWorld(f,p[0],p[1],p[2],world);
            // Different edges can meet at a lattice corner. A bucket only
            // narrows the search. Check all three rounded coordinates before
            // sharing a vertex, keeping the original millionth-unit weld.
            const x=Math.round(w[0]*1e6),y=Math.round(w[1]*1e6),z=Math.round(w[2]*1e6);
            const bucket=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&(weldHeads.length-1);
            for(let i=weldHeads[bucket];i>=0;i=weldNext[i]){
                const k=3*i;
                if(Math.round(positions[k]*1e6)===x && Math.round(positions[k+1]*1e6)===y && Math.round(positions[k+2]*1e6)===z){
                    edgeVertices.set(p.edge,i);
                    return i;
                }
            }
            const id = positions.length/3;
            weldNext.push(weldHeads[bucket]);weldHeads[bucket]=id;
            positions.push(w[0],w[1],w[2]);
            edgeVertices.set(p.edge,id);
            // Weathered charcoal crust, layered iron-basalt and warm ochre strata,
            // copper-iron ore veins and pale quartz seams. Shared source strata
            // align across broken fractures.
            const crust = THREE.MathUtils.smoothstep(parentSkinDistance(p[0],p[1],p[2]),-100,-12);
            const interior = 1 - crust;
            const broad=rockNoise(p[0]*.27+540,p[1]*.31,p[2]*.27-720)/44;
            const mottling=rockNoise(p[0]*1.8,p[1]*1.8+310,p[2]*1.8)/44;
            const bedCoord = p[1]*.0082 + p[0]*.0024 - p[2]*.0029 + mottling*.52;
            const bedWave = .5 + .5*Math.sin(bedCoord);
            const band=.5+.5*stoneNoise(p[0]*.006+19,p[1]*.009-54,p[2]*.006+83);
            const seam=stoneNoise(p[0]*.004+mottling*.35+71,p[1]*.007-23,p[2]*.004+46);
            const vein=(1-THREE.MathUtils.smoothstep(Math.abs(seam),.012,.052))*THREE.MathUtils.smoothstep(broad,-.25,.32)*(.42+interior*.58);
            const quartzNoise=stoneNoise(p[0]*.0055-39+mottling*.28,p[1]*.0042+61,p[2]*.0055-18);
            const quartz=(1-THREE.MathUtils.smoothstep(Math.abs(quartzNoise),.008,.032))*THREE.MathUtils.smoothstep(broad,-.1,.45)*(.3+interior*.7);
            const basalt=THREE.MathUtils.smoothstep(broad,-.35,.4);
            const ochreBed=THREE.MathUtils.smoothstep(bedWave,.58,.92)*interior*(1-basalt*.55);
            const dust=THREE.MathUtils.smoothstep(rockNoise(p[0]*.6-820,p[1]*.6+140,p[2]*.6)/44,.12,.65)*crust;
            const light=.26+band*.095+mottling*.038+bedWave*.035;
            colors.push(
                light*(1-crust*.47)*(1-basalt*.42)+ochreBed*.13+dust*.11+vein*.34+quartz*.18,
                light*.96*(1-crust*.41)*(1-basalt*.31)+ochreBed*.072+dust*.072+vein*.19+quartz*.19,
                light*.94*(1-crust*.31)*(1-basalt*.18)+ochreBed*.024+dust*.032+vein*.055+quartz*.21);
            uv.push((p[0]+p[2]*.37)/105,(p[1]+p[2]*.61)/105);
            return id;
        };
        const triangle = (a,b,c,inside) => {
            const abx=b[0]-a[0],aby=b[1]-a[1],abz=b[2]-a[2],acx=c[0]-a[0],acy=c[1]-a[1],acz=c[2]-a[2];
            const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
            if(Math.hypot(nx,ny,nz)<1e-10)return;
            if(nx*(inside[0]-a[0])+ny*(inside[1]-a[1])+nz*(inside[2]-a[2])>0){const swap=b;b=c;c=swap;}
            const ia=vertex(a),ib=vertex(b),ic=vertex(c); indices.push(ia,ib,ic);

        };
        // Only cells touching an interior point can contain a triangle.
        // Sample their exterior corners lazily, once per fragment. A point
        // inside a neighbour still needs this fragment's exact distance.
        for(let z=Math.max(0,range.z0-1);z<=range.z1&&z<nz-1;z++)for(let y=Math.max(0,range.y0-1);y<=range.y1&&y<ny-1;y++){
          for(let x=Math.max(0,range.x0-1);x<=range.x1&&x<nx-1;x++){
            const base=at(x,y,z),inside=owners[base]===owner;
            let corner=1;
            while(corner<8 && (owners[base+cornerOffsets[corner]]===owner)===inside)corner++;
            if(corner===8)continue;
            for(let i=0;i<8;i++){
                const slot=base+cornerOffsets[i];
                const p=points[i],c=corners[i];
                p[0]=min[0]+(x+c[0])*STEP;
                p[1]=min[1]+(y+c[1])*STEP;
                p[2]=min[2]+(z+c[2])*STEP;
                if(owners[slot]===owner){values[i]=interior[slot];continue;}
                if(sampledBy[slot]!==owner){
                    samples[slot]=fragmentDistance(f,p[0],p[1],p[2],parentSamples[slot],roughSamples[slot]);
                    sampledBy[slot]=owner;
                }
                values[i]=samples[slot];
            }
            for(const tet of tetrahedra){
                let count=0,centre;
                for(const i of tet)if(values[i]<0){centre??=points[i];count++;}
                if(count===0||count===4)continue;
                let cutCount=0;
                for(const [u,v] of edges){const a=tet[u],b=tet[v];if((values[a]<0)===(values[b]<0))continue;
                    const t=values[a]/(values[a]-values[b]),cut=cuts[cutCount++];
                    for(let k=0;k<3;k++)cut[k]=points[a][k]+(points[b][k]-points[a][k])*t;
                    cut.edge=(base+Math.min(cornerOffsets[a],cornerOffsets[b]))*8+(cornerMasks[a]^cornerMasks[b]);
                }
                if(cutCount===3)triangle(cuts[0],cuts[1],cuts[2],centre);
                else if(cutCount===4){
                    // Edge order around a 2-in/2-out tetrahedron is 0,1,3,2.
                    triangle(cuts[0],cuts[1],cuts[3],centre);triangle(cuts[0],cuts[3],cuts[2],centre);
                }
            }
          }
          if((y&3)===3)yield;
        }
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        geometry.setIndex(indices);
        collisionSources.push({positions:new Float64Array(positions),indices:geometry.index.array});
        const planes=yield* smoothRockNormals(geometry,f);geometry.computeBoundingSphere();
        fragments.push({id:f.id,geometry,planes,triangles:indices.length/3});
    }
    const markers = SHARDBELT_MARKERS;
    bakeMarkerWallGlow(fragments, markers);
    // The surface is visible well outside the collision field. Retain the
    // original doubles until the tile builder runs, so local offsets round
    // exactly as they did when triangles were emitted inline.
    tileWork = buildCollisionTiles(collisionSources);
    return {fragments, markers, get obstacles() { return finishCollisionTiles(); },
        triangles:fragments.reduce((sum,f)=>sum+f.triangles,0)};
}

function* buildCollisionTiles(sources) {
    const tiles = new Map(), origin=LOCATIONS.shardbelt.position;
    for (const {positions,indices} of sources) {
        for (let t=0;t<indices.length;t+=3) {
            const ia=indices[t], ib=indices[t+1], ic=indices[t+2];
            const tileCoord=axis=>Math.floor((positions[ia*3+axis]+positions[ib*3+axis]+positions[ic*3+axis])/3/TILE);
            const key=tileCoord(0)+':'+tileCoord(1)+':'+tileCoord(2);
            let tile=tiles.get(key);
            if(!tile){tile={triangles:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};tiles.set(key,tile);}
            for(let k=t;k<t+3;k++)for(let axis=0;axis<3;axis++){
                const v=positions[indices[k]*3+axis];tile.triangles.push(v);
                tile.min[axis]=Math.min(tile.min[axis],v);tile.max[axis]=Math.max(tile.max[axis],v);
            }
            if ((t & 1023) === 0) yield;
        }
    }
    sources.length=0;
    const obstacles=[];
    let tileCount=0;
    for(const [key,tile] of tiles){
        const center=tile.min.map((v,i)=>(v+tile.max[i])*.5),half=tile.max.map((v,i)=>(v-tile.min[i])*.5);
        const verts=new Float32Array(tile.triangles.length),indices=new Uint16Array(verts.length/3);
        let radius=0;
        for(let i=0;i<verts.length;i+=3){for(let j=0;j<3;j++)verts[i+j]=tile.triangles[i+j]-center[j];indices[i/3]=i/3;radius=Math.max(radius,Math.hypot(verts[i],verts[i+1],verts[i+2]));}
        prepareSurfaceMeshIndex(verts,indices);
        obstacles.push({id:`shardbelt-terrain:${key}`,x:origin[0]+center[0],y:origin[1]+center[1],z:origin[2]+center[2],
            radius,maxReach:radius,losRadius:radius,collisionRadius:radius,shape:'asteroid',terrain:true,surfaceOnly:true,minReach:0,
            meshVerts:verts,meshIndices:indices,box:{hx:half[0],hy:half[1],hz:half[2],qx:0,qy:0,qz:0,qw:1}});
        if((++tileCount&15)===0)yield;
    }
    return obstacles;
}

function advanceTiles() {
    const result=tileWork.next();
    if (result.done) {collisionTiles=result.value;tileWork=undefined;}
}
function finishCollisionTiles() {
    while (!collisionTiles) advanceTiles();
    return collisionTiles;
}

export function getAsteroidTerrain() {
    if(cached)return cached;
    work ??= buildAsteroidTerrain();
    let result;
    do result=work.next();while(!result.done);
    cached=result.value;work=undefined;return cached;
}

// The parent fragments and loose rocks share the same visibility boundary.
export const SHARDBELT_VISIBILITY_RANGE = 25000;
export function approachingAsteroidTerrain(systemId, position, destination, range = SHARDBELT_VISIBILITY_RANGE + 6000) {
    if (systemId !== LOCATIONS.shardbelt.systemId || !position) return false;
    const origin = LOCATIONS.shardbelt.position;
    let x = position[0]-origin[0], y = position[1]-origin[1], z = position[2]-origin[2];
    if (destination) {
        const dx = destination[0]-position[0], dy = destination[1]-position[1], dz = destination[2]-position[2];
        const lengthSq = dx*dx + dy*dy + dz*dz;
        const t = lengthSq ? Math.max(0, Math.min(1, -(x*dx+y*dy+z*dz)/lengthSq)) : 0;
        x += dx*t; y += dy*t; z += dz*t;
    }
    return x*x + y*y + z*z <= range**2;
}

export function warmAsteroidTerrain(systemId, position, destination) {
    if (collisionTiles || !approachingAsteroidTerrain(systemId,position,destination)) return;
    const near=approachingAsteroidTerrain(systemId,position,destination,SHARDBELT_COLLISION_WARMUP);
    if (!cached || (near && !preparingTiles)) void prepareAsteroidTerrain(2,near);
}

export const SHARDBELT_COLLISION_WARMUP = 9000;
export async function prepareAsteroidTerrain(sliceMs=8, includeCollisions=true) {
    const terrain=await prepareSurface(sliceMs);
    if (includeCollisions && !collisionTiles) {
        preparingTiles ??= (async()=>{
            let deadline=performance.now()+sliceMs;
            while (!collisionTiles) {
                advanceTiles();
                if (performance.now()>=deadline) {await yieldStartup();deadline=performance.now()+sliceMs;}
            }
        })().finally(()=>{preparingTiles=undefined;});
        await preparingTiles;
    }
    return terrain;
}

async function prepareSurface(sliceMs) {
    if(cached)return cached;
    if(preparing)return preparing;
    const task=(async()=>{
        work ??= buildAsteroidTerrain();
        let deadline=performance.now()+sliceMs;
        while(!cached){
            const result=work.next();
            if(result.done){cached=result.value;work=undefined;break;}
            if(performance.now()>=deadline){await yieldStartup();deadline=performance.now()+sliceMs;}
        }
        return cached;
    })();
    preparing=task;
    try{return await task;}finally{if(preparing===task)preparing=undefined;}
}

export function createAsteroidTerrain(defer = false) {
    const group=new THREE.Group();group.name='shardbelt-shattered-parent';
    group.position.fromArray(LOCATIONS.shardbelt.position);
    // Neutral-cool base preserves warm mineral seams while letting shader
    // shading drive cool tunnel shadows against warm Helios sunlight.
    const material=enhanceShardbeltMaterial(createRockMaterial({color:new THREE.Color(.74,.79,.86),vertexColors:true}));
    if (defer && !cached) {
        // Keep the actual terrain material in both shadow warmup passes
        // without allocating a distant field's surfaces and collision trees.
        const empty = new THREE.BufferGeometry();
        for (const [name, size] of [['position',3], ['normal',3], ['color',3], ['uv',2], ['aLampGlow',1]])
            empty.setAttribute(name, new THREE.Float32BufferAttribute([], size));
        empty.setIndex([]);
        const warmup = new THREE.Mesh(empty, material);
        warmup.castShadow = warmup.receiveShadow = true;
        group.add(warmup);
        group.userData.terrainWarmup = warmup;
    } else addTerrainMeshes(group, material);
    return group;
}

// The closed terrain uses FrontSide materials. Send only the potentially
// front-facing triangles to the pilot's camera. Keep the unmodified prefix
// for inspection, ray casts, other lights and moves outside the cached eye.
function terrainMesh({geometry:source,planes},material,budget) {
    const g=new THREE.BufferGeometry(),indices=source.index.array,count=indices.length;
    for (const [name,attribute] of Object.entries(source.attributes)) g.setAttribute(name,attribute);
    g.boundingSphere=source.boundingSphere.clone();
    // The orthographic Helios shadow pass draws back faces. Its direction is
    // fixed, so its list never needs another upload. Keep grazing faces too.
    const sun=budget.sun;
    const casts=i=>planes[i]*sun.x+planes[i+1]*sun.y+planes[i+2]*sun.z<=.01*32767;
    let casterCount=0;
    for(let i=0;i<planes.length;i+=4)if(casts(i))casterCount+=3;
    const buffer=new indices.constructor(count*2+casterCount);
    buffer.set(indices);
    for(let i=0,t=0,out=count*2;i<planes.length;i+=4,t+=3){
        if(!casts(i))continue;
        buffer[out++]=indices[t];buffer[out++]=indices[t+1];buffer[out++]=indices[t+2];
    }
    const index=new THREE.BufferAttribute(buffer,1).setUsage(THREE.DynamicDrawUsage);
    index.count=count;
    g.setIndex(index);g.setDrawRange(0,count);
    const mesh=new THREE.Mesh(g,material),eye=new THREE.Vector3(),last=new THREE.Vector3(Infinity,0,0);
    const inverse=new THREE.Matrix4(),span={start:count,count:0};
    mesh.userData.terrainShadowRange=(camera,range,frame,depth)=>{
        if(!camera.isOrthographicCamera || depth.side!==THREE.BackSide)return;
        eye.setFromMatrixColumn(camera.matrixWorld,2).transformDirection(inverse.copy(mesh.matrixWorld).invert());
        if(eye.dot(sun)>.999999){range.start=count*2;range.count=casterCount;}
    };
    let travel=0;
    mesh.userData.terrainDrawRange=(camera,range,frame)=>{
        if(!camera.isPerspectiveCamera || mesh.material.side!==THREE.FrontSide)return;
        eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
        if(eye.distanceToSquared(last)>travel*travel){
            // Stagger the ten fragments, including the first frame after a
            // jump. If another fragment took this frame, draw the full mesh.
            if(frame!==undefined && budget.frame===frame)return;
            budget.frame=frame;
            last.copy(eye);
            const distance=eye.length();
            travel=Math.max(84,distance*.05);
            // Extra clearance for quantization and near-silhouette faces.
            const margin=(travel+4+distance*.01)*32767;
            const x=eye.x,y=eye.y,z=eye.z;
            let out=count;
            for(let i=0,t=0;i<planes.length;i+=4,t+=3){
                if(planes[i]*x+planes[i+1]*y+planes[i+2]*z-planes[i+3]*(32767/8)<-margin)continue;
                buffer[out++]=indices[t];buffer[out++]=indices[t+1];buffer[out++]=indices[t+2];
            }
            span.count=out-count;
            if(span.count && span.count<count){
                index.clearUpdateRanges();index.updateRanges.push(span);index.needsUpdate=true;
            }
        }
        if(span.count<count){range.start=count;range.count=span.count;}
    };
    return mesh;
}

function addTerrainMeshes(group, material) {
    const terrain = getAsteroidTerrain();
    const budget={sun:new THREE.Vector3().fromArray(sunPositionForSystem('helios-verge')).normalize()};
    for (const fragment of terrain.fragments) {
        const mesh = terrainMesh(fragment,material,budget);
        mesh.name = fragment.id;
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
    }
    const anchorHost = group.children[0];
    if (anchorHost && terrain.markers?.length) {
        for (const detailMesh of createShardbeltMarkerMeshes(terrain.markers)) anchorHost.add(detailMesh);
    }
}

export function activateAsteroidTerrain(group) {
    const warmup = group?.userData.terrainWarmup;
    if (!warmup) return;
    group.remove(warmup);
    warmup.geometry.dispose();
    delete group.userData.terrainWarmup;
    addTerrainMeshes(group, warmup.material);
}

// A terrain tile's bounding sphere contains empty tunnel space. Navigation
// probes the visible surface instead, with five hull-width rays. Scratch is
// private to the pilot/session and reused after its first planning call.
export function terrainFlightDistance(obstacle, position, direction, reach, limit, scratch, forwardReach=0) {
    const ox=position.x-obstacle.x,oy=position.y-obstacle.y,oz=position.z-obstacle.z;
    const along=Math.max(0,Math.min(limit,-(ox*direction.x+oy*direction.y+oz*direction.z)));
    const dx=ox+direction.x*along,dy=oy+direction.y*along,dz=oz+direction.z*along;
    if(dx*dx+dy*dy+dz*dz>(obstacle.radius+reach)**2)return limit;
    let best=limit+forwardReach;
    // Keep the same subtract-and-clamp as five missed rays. Even a one-bit
    // difference here can change a pilot's choice between two equal paths.
    const box=obstacle.box;
    const sweep=obstacle.terrain && obstacle.surfaceOnly && obstacle.minReach===0 &&
        box?.qx===0 && box.qy===0 && box.qz===0 && obstacle.meshIndices && obstacle.meshVerts
        ? terrainSweep(obstacle,ox,oy,oz,direction,best,reach,scratch) : undefined;
    if(sweep && !sweep.count)
        return Math.min(limit,Math.max(0,best-forwardReach));
    scratch.terrainStart??=new THREE.Vector3();scratch.terrainEnd??=new THREE.Vector3();
    scratch.terrainSide??=new THREE.Vector3();scratch.terrainUp??=new THREE.Vector3();
    const side=scratch.terrainSide.set(direction.z,0,-direction.x).normalize();
    if(side.lengthSq()<.01)side.set(1,0,0);
    const up=scratch.terrainUp.crossVectors(direction,side).normalize();
    // Torn plates can pass between the axial rays near a hangar. Cover
    // the diagonals on the wreck mesh as well as its horizontal/vertical span.
    const rays=obstacle.shape==='wreck-mesh'?9:5;
    for(let i=0;i<rays;i++){
        const start=scratch.terrainStart.copy(position);
        if(i>=5){
            const offset=reach*Math.SQRT1_2;
            start.addScaledVector(side,i<7?offset:-offset).addScaledVector(up,i%2?offset:-offset);
        }else if(i>0)start.addScaledVector(i<3?side:up,i%2===0?-reach:reach);
        scratch.terrainEnd.copy(start).addScaledVector(direction,best);
        const hit=sweep ? terrainRayHit(start,scratch.terrainEnd,obstacle,sweep)
            : segmentMeshHit(start,scratch.terrainEnd,obstacle);
        if(hit!==undefined)best*=hit;
    }
    // Rays start at the hull centre. Reserve its forward reach as well as
    // the lateral offsets, so braking finishes before the nose hits the face.
    return Math.min(limit,Math.max(0,best-forwardReach));
}
