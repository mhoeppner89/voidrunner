// The apron crowd is drawn in four instanced batches. Merge the head into
// each batch once, welding distant features on an 8 mm grid. No separate
// scene nodes, face textures, morph targets or extra draws per pedestrian.
import {K,paint,tint} from '../../opusHelixKit.js';

export function crowdHead(b,cast,kind,skin,hair){
    const {index,source}=cast;
    const {xyz,normals,eyes}=cast.heads[['man','gage','suki','amos'][kind]];
    const cells=new Map(),vertices=[];
    const cy=1.625;
    for(const k of source){
        const i=k*3,x=xyz[i],y=xyz[i+1],z=xyz[i+2];
        if(y<-.119){vertices.push(-1);continue;}
        const key=(Math.round(x*125)*64+Math.round(y*125))*64+Math.round(z*125);
        let id=cells.get(key);
        if(id===undefined){
            const shade=y<-.077?.78:y<-.049&&y>-.069&&z>.068&&Math.abs(x)<.027?.63:1;
            id=b.v(x,y+cy,z+.006,normals[i],normals[i+1],normals[i+2],0,0,tint(skin,shade));
            cells.set(key,id);
        }
        vertices.push(id);
    }
    for(let i=0;i<index.length;i+=3){
        const a=vertices[index[i]],d=vertices[index[i+1]],c=vertices[index[i+2]];
        if(a>=0&&d>=0&&c>=0&&a!==d&&a!==c&&d!==c)b.addFace(a,d,c);
    }
    for(const j of [0,4]){
        const [x,y,z,r]=eyes.subarray(j,j+4);
        b.ball(x,cy+y,z+.006,r,r,r,paint(0x39211f,K.skin),7);
        b.at(x,cy+y+.014,z+r+.005,()=>b.box(0,0,0,.037,.006,.007,hair,.002),Math.sign(x)*.32);
    }
}
