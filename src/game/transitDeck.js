import * as THREE from 'three';

// Packed plating, recesses and work lights. Surfaces on the older station
// models often have only a solid colour, or UVs mapped to a single texel.
function panelAtlas(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 let seed=293;
 const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 function rect(x,y,w,h,tone,light=0){
  ctx.fillStyle='rgb('+tone+','+light+',0)';
  ctx.fillRect(x,y,w,h);
 }
 rect(0,0,512,512,32);
 for(let y=0;y<512;y+=64)for(let x=0;x<512;){
  const w=Math.min(512-x,random()<.55?64:128),base=147+Math.floor(random()*57);
  rect(x+1,y+1,w-2,62,99);
  rect(x+2,y+2,w-4,60,235);
  rect(x+3,y+3,w-5,59,base);
  for(const a of [x+6,x+w-7])for(const b of [y+6,y+56])rect(a,b,2,2,59);
  for(let k=0;k<46;k++)rect(x+4+Math.floor(random()*(w-17)),y+4+Math.floor(random()*53),3+Math.floor(random()*8),1,base+(random()-.5)*47);
  // Hatch hinges, serial bars and small stamped corner markings.
  if((x/64+3*y/64)%5===0){
   for(let j=0;j<4;j++)rect(x+10+4*j,y+48,2,7,67);
   rect(x+10,y+45,16,1,226);
   for(const h of [9,40]){
    rect(x+w-4,y+h,4,13,55);rect(x+w-4,y+h,2,12,199);
   }
  }
  if(random()<.28){
   rect(x+12,y+11,34,16,96);rect(x+13,y+12,32,14,39);
   for(let j=14;j<44;j+=4)rect(x+j,y+13,2,12,134);
  }
  if(random()<.48){
   rect(x+w-30,y+46,20,6,66);rect(x+w-29,y+47,18,3,118);
   if(random()<.35)rect(x+w-27,y+47,7,2,186,225);
  }
  if(w>64){
   rect(x+54,y+9,52,25,base-31);rect(x+55,y+10,50,23,base+7);
   rect(x+60,y+14,21,2,base-67);rect(x+60,y+18,11,1,base-55);
  }
  x+=w;
 }
 const atlas=new THREE.CanvasTexture(canvas);
 atlas.wrapS=atlas.wrapT=THREE.RepeatWrapping;atlas.anisotropy=2;
 return atlas;
}

const deckShader=`
 vec3 bay=vec3(dot(vPanelPos-uPad,uRight),vPanelPos.y-uPad.y,dot(vPanelPos-uPad,uOut));
 vec3 n=abs(cross(dFdx(bay),dFdy(bay)));
 bool flatDeck=n.y>max(n.x,n.z);
 vec2 tile=flatDeck?bay.xz:(n.x>n.z?bay.zy:bay.xy);
 vec2 panel=texture2D(uPlating,tile*.35).rg;
 float inside=1.-smoothstep(1.7,5.,bay.z);
 float lane=abs(bay.x);
 outgoingLight*=mix(vec3(.83,.88,.94),vec3(.37,.48,.65),inside)*(.12+panel.r*1.13);
 outgoingLight+=vec3(.75,.49,.21)*panel.g;
 // The recessed apron has a cooler ceiling and a row of shielded
 // floods along its edges. Keep that spill inside the actual bay.
 float height=bay.y-.25;
 float spill=1./(1.+.42*lane*lane+height*height*.88+.20*bay.z*bay.z);
 float pool=smoothstep(.03,.81,spill)*(.38+panel.r);
 outgoingLight+=uPortColor*pool*.18;
 if(!flatDeck){
  float band=fract(tile.x*.51+.5)-.5;
  float cone=max(0.,1.-abs(band)*3.2);
  outgoingLight+=uPortColor*cone*cone*spill*.26;
 }
 // Longitudinal lamps run down the actual berth, never across its walls.
 if(flatDeck && abs(bay.y)<.22 && bay.z>-.85){
  float track=abs(lane-uLane);
  float aa=clamp(fwidth(track),.001,.05);
  float chase=fract(bay.z*1.8-uTime*1.75);
  float beacon=(1.-smoothstep(.015,.021+aa,track))*step(.54,chase);
  float sweep=pow(max(0.,1.-fract(bay.z*.42-uTime*.8)),3.);
  vec3 guide=mix(vec3(.04,.64,1.),vec3(.32,1.,.86),sweep);
  outgoingLight+=guide*(beacon*(1.4+3.*sweep)+.16*exp(-track*14.)*(.25+sweep));
  float stripe=abs(lane-uLane-.065);
  float paint=1.-smoothstep(.007,.012+aa,stripe);
  outgoingLight=mix(outgoingLight,vec3(.84,.39,.066),paint*.55);
  float hatch=step(.49,fract((bay.z-lane)*7.))*step(uLane+.10,lane)*step(lane,uLane+.17)*step(bay.z,.37);
  outgoingLight=mix(outgoingLight,vec3(.95,.48,.1),hatch*.57);
  // Reflected engine light follows the nozzles, not the camera. The
  // dark joints in the plate attenuate it more than the plate centres.
  float along=(bay.z-uShipZ)/uLane;
  float jet=along-uExhaust.x;
  vec2 lens=vec2(bay.x/uLane,jet);
  float reflection=max(0.,1.-dot(lens,lens*vec2(2.4,.62)));
  outgoingLight+=vec3(.18,.58,1.)*reflection*reflection*uExhaust.y*panel.r;
  vec2 shadow=vec2(bay.x/(uLane*.54),along/.86);
  outgoingLight*=1.-.86*exp(-dot(shadow,shadow)*1.6);
 }`;

export class TransitDeck {
 constructor(pad,out,right){
  this.uniforms={uPad:{value:pad},uOut:{value:out},uRight:{value:right},
   uPortColor:{value:new THREE.Color()},uExhaust:{value:new THREE.Vector2()},
   uLane:{value:1},uShipZ:{value:0},uTime:{value:0},uPlating:{value:panelAtlas()}};
  this.installed=new WeakSet();
 }
 apply(material){
  if(this.installed.has(material)||!material.isMeshStandardMaterial||material.transparent||
     material.emissive?.getHex()||material.name.startsWith('VR_Canopy_'))return;
  this.installed.add(material);
  const old=material.onBeforeCompile,key=material.customProgramCacheKey(),uniforms=this.uniforms;
  material.onBeforeCompile=function(shader,renderer){
   old.call(this,shader,renderer);
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='varying vec3 vPanelPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n vPanelPos=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader=`varying vec3 vPanelPos;
    uniform vec3 uPad,uOut,uRight,uPortColor;
    uniform vec2 uExhaust;
    uniform float uLane,uShipZ,uTime;
    uniform sampler2D uPlating;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',deckShader+'\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=>key+'-transit-deck';
 }
 dispose(){this.uniforms.uPlating.value.dispose();}
}
