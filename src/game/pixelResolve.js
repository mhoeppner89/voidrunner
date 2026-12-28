import * as THREE from 'three';
import './illustratedLighting.js';
// Filter inputs must be finite before interpolation/downsampling. One invalid
// HDR texel can otherwise poison a whole rectangular glow footprint.
export const FINITE_COLOUR_GLSL=`vec3 finiteColour(vec3 c){return vec3(
 c.r>=0.?min(c.r,65504.):0.,c.g>=0.?min(c.g,65504.):0.,c.b>=0.?min(c.b,65504.):0.);}`;
export const VIEW_DISTANCE_GLSL=`
  float viewDistance(float d){
   #ifdef USE_REVERSEDEPTHBUF
   return uNearFar.x/(d+(1.-d)*uNearFar.x/uNearFar.y);
   #elif defined(USE_LOGDEPTHBUF)
   return exp2(d*log2(1.+uNearFar.y))-1.;
   #else
   return uNearFar.x/((1.-d)+d*uNearFar.x/uNearFar.y);
   #endif
  }`;
export const NEUTRAL_TONE_GLSL=`
  vec3 neutralToneMapping(vec3 color){
   float startCompression=.76,desaturation=.15;
   color*=uExposure;
   float x=min(color.r,min(color.g,color.b));
   // Preserve the lift in the deepest shadows, then ease into the midtones.
   // A hard switch at .08 dropped .02875 and traced contours across planets.
   float toe=min(x,.08);
   float offset=mix(toe*(1.-6.25*toe),.01125,smoothstep(.03,.13,x));
   color+=offset;
   float peak=max(color.r,max(color.g,color.b));
   if(peak<startCompression)return color;
   float d=1.-startCompression,newPeak=1.-d*d/(peak+d-startCompression);
   color*=newPeak/peak;
   float g=1.-1./(desaturation*(peak-newPeak)+1.);
   return mix(color,vec3(newPeak),g);
  }
`;
// Minify real scene detail before the final pixel output. Depth prevents
// distant scenery from smearing nearby hulls; the sky keeps its sharp stars.
export function createPixelResolveMaterial({preserveAlpha=false,shadowBloom=false,warpLens}={}){
 return new THREE.ShaderMaterial({
  defines:{...(preserveAlpha?{PRESERVE_SCENE_ALPHA:1}:{}),...(shadowBloom?{SHADOW_BLOOM:1}:{})},
  uniforms:{...warpLens?.uniforms,tScene:{value:null},tDepth:{value:null},tBloom:{value:null},uStrength:{value:0},uShadowCone:{value:new THREE.Vector4(0,0,0,2)},uViewSlopes:{value:new THREE.Vector4()},uExposure:{value:1.18},uFade:{value:1},uResolution:{value:new THREE.Vector2(1,1)},uNearFar:{value:new THREE.Vector2(.5,1e8)}},
  vertexShader:warpLens?.vertexShader??'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  uniform sampler2D tScene,tDepth,tBloom;
  uniform float uStrength,uExposure,uFade;
  uniform vec2 uResolution,uNearFar;
  varying vec2 vUv;
  ${warpLens?'varying vec3 shift, light;':''}
  #ifdef SHADOW_BLOOM
  uniform vec4 uShadowCone,uViewSlopes;
  float bloomCoverage(vec3 surface){
   if(uShadowCone.w>1.)return 1.;
   vec3 ray=vec3((vUv*2.-1.+uViewSlopes.zw)*uViewSlopes.xy,-1.);
   float axial=dot(ray,uShadowCone.xyz);
   bool inside=uShadowCone.w<0. || (axial>0. && axial*axial>=uShadowCone.w*dot(ray,ray));
   return inside?smoothstep(.0001,.04,max(surface.r,max(surface.g,surface.b))):1.;
  }
  #endif
  ${FINITE_COLOUR_GLSL}
  ${VIEW_DISTANCE_GLSL}
  bool isSky(float d){
   #ifdef USE_REVERSEDEPTHBUF
   return d<=0.;
   #else
   return d>=.9999999;
   #endif
  }
  vec3 sceneSample(vec2 uv,vec3 centre,float distance){
   float d=texture2D(tDepth,uv).r;
   float keep=step(distance*.85,viewDistance(d));
   return mix(centre,finiteColour(texture2D(tScene,uv).rgb),keep);
  }
  vec3 filteredScene(float depth){
   vec3 centre=finiteColour(texture2D(tScene,vUv).rgb);
   if(isSky(depth))return centre;
   float distance=viewDistance(depth),softness=smoothstep(20000.,80000.,distance);
   if(softness<.001)return centre;
   vec2 offset=vec2(.75)/uResolution;
   vec3 neighbours=sceneSample(vUv+vec2(offset.x,0.),centre,distance)+sceneSample(vUv-vec2(offset.x,0.),centre,distance)
    +sceneSample(vUv+vec2(0.,offset.y),centre,distance)+sceneSample(vUv-vec2(0.,offset.y),centre,distance);
   return mix(centre,centre*.5+neighbours*.125,softness);
  }
  // Use the depth texture already produced by the scene pass. Only geometry
  // edges are inked, so surface textures, sky, cockpit and HUD stay clean.
  float illustratedInk(float depth){
   if(isSky(depth))return 0.;
   float c=viewDistance(depth);
   vec2 t=1./uResolution;
   float l=viewDistance(texture2D(tDepth,vUv-vec2(t.x,0.)).r);
   float r=viewDistance(texture2D(tDepth,vUv+vec2(t.x,0.)).r);
   float a=viewDistance(texture2D(tDepth,vUv-vec2(0.,t.y)).r);
   float b=viewDistance(texture2D(tDepth,vUv+vec2(0.,t.y)).r);
   float depthScale=max(c,1.);
   float edge=smoothstep(.035,.17,max(max(l-c,r-c),max(a-c,b-c))/depthScale);
   float bend=max(abs(l+r-2.*c),abs(a+b-2.*c))/depthScale;
   float crease=smoothstep(.025,.12,bend)*.12;
   float fade=1.-.88*smoothstep(2400.,12000.,c);
   #ifdef HELIX_ROOM
   // Keep the outside silhouette intact. A full ink line between a
   // hand and a sleeve can cover the entire hand at concourse scale.
   return max(edge,crease)*mix(.34,.74,smoothstep(.12,.48,bend));
   #else
   // Stronger hull contours at dogfight distances, gentler on the horizon.
   return max(edge,crease)*fade*mix(.76,.65,smoothstep(120.,320.,c));
   #endif
  }
  ${NEUTRAL_TONE_GLSL}
  vec3 sRGBTransferOETF(vec3 color){return mix(color*12.92,1.055*pow(max(color,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),color));}
  void main(){
   float depth=texture2D(tDepth,vUv).r;
   vec3 colour=filteredScene(depth);
   #ifdef PRESERVE_SCENE_ALPHA
   float alpha=texture2D(tScene,vUv).a;
   colour/=max(alpha,.001);
   #endif
   if(uStrength>0.){
    float strength=uStrength;
    #ifdef SHADOW_BLOOM
    strength*=bloomCoverage(colour);
    #endif
    colour+=finiteColour(texture2D(tBloom,vUv).rgb)*strength;
   }
   ${warpLens?'colour=finiteColour(colour*shift+light);':''}
   colour=sRGBTransferOETF(neutralToneMapping(colour));
   colour*=1.-illustratedInk(depth);
   #ifdef PRESERVE_SCENE_ALPHA
   gl_FragColor=vec4(colour*alpha*uFade,alpha);
   #else
   gl_FragColor=vec4(colour*uFade,1.);
   #endif
  }`,
  depthTest:false,depthWrite:false,toneMapped:false,
 });
}
export function pixelTargetSamples(renderer){
 const gl=renderer?.getContext?.();
 if(!gl?.getInternalformatParameter)return 0;
 const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
 // Do not silently promote a 2x budget to 4x HDR colour/depth resolves.
 if(!counts?.includes(2))return 0;
 const depthFormat=renderer.capabilities?.reversedDepthBuffer?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24;
 const depthCounts=gl.getInternalformatParameter(gl.RENDERBUFFER,depthFormat,gl.SAMPLES);
 return depthCounts?.includes(2)?2:0;
}
export function createPixelSceneTarget(width,height,samples=0,reversedDepth=false){
 const target=new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,stencilBuffer:false,colorSpace:THREE.LinearSRGBColorSpace,samples});
 target.depthTexture=new THREE.DepthTexture(width,height,reversedDepth?THREE.FloatType:THREE.UnsignedIntType);
 return target;
}
export function bindPixelResolve(material,texture,target,camera,exposure){
 const u=material.uniforms;u.tScene.value=texture;u.tDepth.value=target.depthTexture;
 u.uResolution.value.set(target.width,target.height);u.uNearFar.value.set(camera.near,camera.far);u.uExposure.value=exposure;
}
