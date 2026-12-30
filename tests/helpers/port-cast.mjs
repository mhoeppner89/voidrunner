import {readFileSync} from 'node:fs';
import {TextureLoader,Texture} from 'three';

// Node has no image decoder. Read the actual meshes and check each texture
// path but leave image decoding to the browser.
export async function withCastAssets(load){
    const fetch=globalThis.fetch,loadAsync=TextureLoader.prototype.loadAsync;
    try{
        globalThis.fetch=async url=>new Response(readFileSync(url));
        TextureLoader.prototype.loadAsync=async url=>{
            readFileSync(new URL(url));
            return new Texture();
        };
        return await load();
    }finally{
        globalThis.fetch=fetch;
        TextureLoader.prototype.loadAsync=loadAsync;
    }
}
