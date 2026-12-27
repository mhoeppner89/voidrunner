// The arm mounts provide the pilot's eye in each hand's local frame.
// Extract both surfaces here and transfer the final typed arrays only.
import {leftGlove,rightGlove} from './hestiaGloves.js';

self.onmessage=({data})=>{
    const buffers=[];
    const pair=data.map(({side,scale,eye})=>{
        const mesh=(side==='left'?leftGlove:rightGlove)(scale,eye);
        const attributes={};
        for(const [name,{array,itemSize,normalized}] of Object.entries(mesh.attributes)){
            attributes[name]={array,itemSize,normalized};
            buffers.push(array.buffer);
        }
        buffers.push(mesh.index.array.buffer);
        return {attributes,index:mesh.index.array};
    });
    self.postMessage(pair,buffers);
};
