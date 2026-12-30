import * as T from 'three';
import {tint} from '../opusHelixKit.js';

// One connected surface per hand, fitted offline. Left/right hands share
// geometry data. Only the two flexing fingers get updated during a deal.
export function readHands(take){
    const [count,length,...digits]=take(7);
    const index=Uint16Array.from(take(length)),shade=take(count);
    const poses={};
    for(const name of ['rest','relax','curl','point','glass','cards','tablet']){
        const xyz=Float32Array.from(take(count*3),v=>v*.00001);
        const g=new T.BufferGeometry();
        g.setIndex(new T.BufferAttribute(index,1));
        g.setAttribute('position',new T.BufferAttribute(xyz,3));
        g.computeVertexNormals();
        poses[name]={xyz,n:g.attributes.normal.array};
    }
    const last=count-digits[4],ring=last-digits[3];
    return (b,side,{skin,glove,tipless},name,ranges)=>{
        const {xyz,n}=poses[name],start=b.count;
        const palette=[skin,{...tint(skin,1.16),b:skin.b*1.35,s:.41},
            {...skin,g:skin.g*.86,b:skin.b*.89}];
        const seam=glove&&tint(glove,.7);
        for(let i=0;i<count;i++){
            const k=i*3,h=poses.rest.xyz[k+1];
            const bare=!glove||tipless&&h>(i<digits[0]?.065:.103);
            const c=bare?palette[shade[i]]:shade[i]===2?seam:glove;
            b.v(xyz[k]*side,xyz[k+1],xyz[k+2],n[k]*side,n[k+1],n[k+2],xyz[k],xyz[k+1],c);
        }
        for(let i=0;i<index.length;i+=3){
            const a=start+index[i],c=start+index[i+1],d=start+index[i+2];
            if(side>0)b.addFace(a,c,d);
            else b.addFace(a,d,c);
        }
        if(ranges)ranges.push([start+ring,start+last],[start+last,start+count]);
    };
}
