import {CanvasTexture,SRGBColorSpace,TextureLoader} from '../../../vendor/three.module.min.js';

// WebGL texture storage has fixed dimensions. Swap the small offline primer
// for a separate texture when the full-size image has decoded.
export function loadLocationPaint(owner,url,primer,apply){
    let current=new CanvasTexture(primer),retired=false;
    current.colorSpace=SRGBColorSpace;
    apply(current);
    owner.addEventListener('dispose',()=>{
        retired=true;current.dispose();
    });
    return new Promise(resolve=>{
        new TextureLoader().load(url.href,map=>{
            if(retired){map.dispose();resolve(false);return;}
            map.colorSpace=SRGBColorSpace;
            apply(map);
            current.dispose();
            current=map;
            resolve(true);
        },undefined,()=>resolve(false));
    });
}
