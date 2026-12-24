import * as THREE from 'three';

// One seamless, mipmapped field per exterior view. Bake the octaves once
// instead of evaluating a noise pyramid for each cloud and each pixel.
export function transitNoise(){
 const size=256;
 const cells=new Float32Array(size*size),pixels=new Uint8Array(size*size*4);
 let seed=14781;
 for(let i=0;i<cells.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  cells[i]=seed/4294967296;
 }
 const lerp=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let density=0,ridges=0,weight=0;
  for(let n=4,w=1;n<=size;n*=2,w*=.65){
   const u=x*n/size,v=y*n/size,i=u|0,j=v|0;
   const a=j*size,b=((j+1)%n)*size,k=(i+1)%n;
   const h=lerp(lerp(cells[a+i],cells[a+k],u-i),lerp(cells[b+i],cells[b+k],u-i),v-j);
   density+=h*w;ridges+=Math.abs(2*h-1)*w;weight+=w;
  }
  const p=(y*size+x)*4;
  pixels[p]=255*density/weight;pixels[p+1]=255*ridges/weight;
  pixels[p+2]=255*cells[y*size+x];pixels[p+3]=255;
 }
 const tex=new THREE.DataTexture(pixels,size,size);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}

export const transitSkyGLSL=`
 uniform sampler2D uNoise;
 vec3 transitSky(vec2 p){
  vec2 field=vec2(p.x,p.y-.32*p.x-.15);
  float dust=texture2D(uNoise,field*vec2(.31,.6)).r;
  float mist=texture2D(uNoise,field*.93+dust*.17).r;
  float belt=exp(-abs(field.y+dust*.34-.17)*6.);
  vec3 sky=mix(vec3(.002,.003,.012),vec3(.009,.021,.063),dust);
  sky+=mix(vec3(.026,.13,.31),vec3(.19,.059,.12),smoothstep(.38,.67,dust))
       *belt*smoothstep(.22,.78,mist)*smoothstep(.18,.62,dust);
  vec2 grid=p*256.;
  vec2 star=texture2D(uNoise,(floor(grid)+.5)/256.).bg;
  float hot=smoothstep(.988,1.,star.x);
  float core=1.-smoothstep(.04,.44,length(fract(grid)-.5));
  return sky+mix(vec3(.52,.78,1.),vec3(1.,.79,.49),star.y*1.6)*core*hot*(.42+belt);
 }`;
