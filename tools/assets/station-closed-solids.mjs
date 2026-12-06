// Prove which source triangles enclose an opaque solid. Preserve every
// other face, including open ducts, glazing and material boundaries.
export function closedStationSolids(geometry) {
    const position=geometry.attributes.position,index=geometry.index;
    const points=[],weld=new Map(),vertices=new Uint32Array(position.count);
    for(let i=0;i<vertices.length;i++){
        const point=[position.getX(i),position.getY(i),position.getZ(i)],key=point.join(',');
        if(!weld.has(key)){weld.set(key,points.length);points.push(point);}
        vertices[i]=weld.get(key);
    }
    const count=(index?.count??position.count)/3;
    const parents=Uint32Array.from({length:count},(_,i)=>i),edges=new Map(),invalid=new Set(),faces=[];
    function root(i){
        while(parents[i]!==i)i=parents[i]=parents[parents[i]];
        return i;
    }
    for(let i=0;i<count;i++){
        const face=[0,1,2].map(n=>vertices[index?index.getX(3*i+n):3*i+n]);faces.push(face);
        for(let e=0;e<3;e++){
            const a=face[e],b=face[(e+1)%3],key=Math.min(a,b)*points.length+Math.max(a,b);
            const edge=edges.get(key);
            if(!edge){edges.set(key,{a,b,i,opposite:-1,count:1});continue;}
            parents[root(i)]=root(edge.i);
            edge.count++;
            edge.opposite=i;
            if(edge.a===a || edge.b===b || edge.count!==2)invalid.add(i);
        }
    }
    for(const edge of edges.values())if(edge.count!==2)invalid.add(edge.i);
    const blocked=new Set([...invalid].map(root)),solids=new Map();
    for(let i=0;i<count;i++){
        const id=root(i);
        if(blocked.has(id))continue;
        if(!solids.has(id))solids.set(id,[]);
        solids.get(id).push(i);
    }
    const labels=new Uint16Array(count);
    let label=0;
    for(const solid of solids.values()){
        const verts=[...new Set(solid.flatMap(i=>faces[i]))].map(i=>points[i]);
        const center=[0,0,0];
        for(const v of verts)for(let k=0;k<3;k++)center[k]+=v[k]/verts.length;
        // Project the closed shell onto the unit sphere from an interior
        // witness. Consistent outward triangles and one full turn of solid
        // angle certify a single surface on every radial line. This admits
        // recessed and bevelled panels as well as plain boxes.
        const unit=new Map(verts.map(v=>{
            const x=v[0]-center[0],y=v[1]-center[1],z=v[2]-center[2],r=Math.hypot(x,y,z);
            return [v,[x/r,y/r,z/r]];
        }));
        let angle=0;
        const outward=solid.every(i=>{
            const [a,b,c]=faces[i].map(n=>unit.get(points[n]));
            const det=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
            if(!(det>1e-12))return false;
            const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
            angle+=2*Math.atan2(det,1+dot(a,b)+dot(b,c)+dot(c,a));
            return true;
        });
        if(outward && Math.abs(angle-4*Math.PI)<1e-7){
            if(++label>65535)throw Error('Station primitive has too many closed solids');
            for(const i of solid)labels[i]=label;
        }
    }
    // Closed triangles have exactly one neighbour on each edge. Encode
    // relative triangle IDs only for these solids, in source draw order.
    const neighbors=[];
    for(let i=0;i<count;i++){
        if(!labels[i])continue;
        const face=faces[i];
        for(let e=0;e<3;e++){
            const a=face[e],b=face[(e+1)%3];
            const edge=edges.get(Math.min(a,b)*points.length+Math.max(a,b));
            neighbors.push((edge.i===i?edge.opposite:edge.i)-i);
        }
    }
    return {labels,neighbors};
}
