// glTF UVs use the stored row order. Keep straight alpha and the authored
// channel values, including linear roughness and normal maps.
self.onmessage = async ({data:{id,blob,flipY}}) => {
    try {
        const image = await createImageBitmap(blob, {
            imageOrientation:flipY?'flipY':'none', premultiplyAlpha:'none', colorSpaceConversion:'none',
        });
        self.postMessage({id,image}, [image]);
    } catch {
        self.postMessage({id});
    }
};
