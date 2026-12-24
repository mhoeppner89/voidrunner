import * as THREE from 'three';
import {transitNoise,transitSkyGLSL} from './transitSky.js';
import {LOCATIONS} from './data.js';
import {hashString} from './random.js';
import {applySpaceLighting} from './spaceLighting.js';

// An exterior camera shot, not a second flight simulation. It borrows the
// already-loaded painted hull and dock renderer; all scenery is procedural.
export const PLANET_TRANSIT_DURATION = {entry:4000,exit:3500};
export function planetTransitPalette(id){
 const palettes={
  vesper:{sky:0x6796b8,haze:0xe3bd91,land:0xa67149,sea:0x584a3b,cloud:0xefe0c9,water:0,seed:3},
  azure:{sky:0x569aba,haze:0xb4e2de,land:0x719675,sea:0x1d627d,cloud:0xe5f0e9,water:1,seed:11},
  'meridian-prime':{sky:0x689cb5,haze:0xc6d9cc,land:0x7f9673,sea:0x345c6d,cloud:0xe7e5d4,water:1,seed:19},
  boreal:{sky:0x638ba8,haze:0xc2dbe5,land:0xb6c4c7,sea:0x3c657c,cloud:0xe9edf0,water:1,seed:29},
 };
 if(palettes[id])return palettes[id];
 const location=LOCATIONS[id],host=LOCATIONS[location?.surfaceHostId]??location;
 const icy=host?.bodyKind?.startsWith('ice'),ocean=host?.bodyKind==='ocean';
 const base=palettes[location?.visual?.sourceLocationId]??(icy?palettes.boreal:ocean?palettes.azure:palettes.vesper);
 return {...base,land:host?.secondary?new THREE.Color(host.secondary).getHex():base.land,
     sky:icy?0x7893a1:base.sky,water:ocean?1:0,seed:37+hashString(id)%65521};
}
const ease=t=>t*t*(3-2*t);
export function planetTransitPose(direction,t){
 const q=ease(THREE.MathUtils.clamp(t,0,1));
 return direction==='entry'
  ? {altitude:1-q,x:.5-q*.9,y:.35-q*.65,z:-q*1.5,yaw:-.26+q*.46,pitch:-.08-.13*Math.sin(q*Math.PI),roll:Math.sin(q*Math.PI)*-.42+.1,scale:1,thrust:.76-.43*q,fade:Math.min(1,t/.08,(1-t)/.1)}
  : {altitude:q,x:-.7+q*2,y:-.25+q*2.4,z:-q*20,yaw:-.18+.16*q,pitch:.29-q*.21,roll:Math.sin(q*Math.PI)*.32-.09,scale:1,thrust:1.16-q*.42,fade:Math.min(1,t/.08,(1-t)/.1)};
}
const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
function uniforms(p,surface){return {uNoise:{value:transitNoise()},uSurface:{value:surface??null},uHasSurface:{value:surface?.image?1:0},uAspect:{value:1},uDeparture:{value:0},uPlanetCenter:{value:new THREE.Vector2()},uPlanetRadius:{value:1},uAltitude:{value:1},uTravel:{value:0},uSeed:{value:p.seed},uSky:{value:new THREE.Color(p.sky)},uHaze:{value:new THREE.Color(p.haze)},uLand:{value:new THREE.Color(p.land)},uSea:{value:new THREE.Color(p.sea)},uCloud:{value:new THREE.Color(p.cloud)},uWater:{value:p.water}};}
export class PlanetTransit {
 constructor(pivot,environment,id,direction,surface){
  this.direction=direction;this.duration=PLANET_TRANSIT_DURATION[direction];this.palette=planetTransitPalette(id);
  this.scene=new THREE.Scene();this.scene.environment=environment;this.scene.add(pivot);
  this.camera=new THREE.PerspectiveCamera(36,1,.1,160);
  // A fixed planet behind the outbound flight path, in cinematic world units.
  // Project it through the actual tracking camera so it recedes behind the tail.
  this.departurePlanet=new THREE.Vector3(0,-10,14);this.departureRadius=12;this.planetPoint=new THREE.Vector3();
  this.look=new THREE.Vector3();this.uniforms=uniforms(this.palette,surface);
  this.geometry=new THREE.PlaneGeometry(2,2);
  this.background=new THREE.ShaderMaterial({uniforms:this.uniforms,vertexShader:vertex,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
   varying vec2 vUv;uniform float uAspect,uAltitude,uTravel,uSeed,uWater,uHasSurface,uDeparture,uPlanetRadius;uniform vec2 uPlanetCenter;uniform sampler2D uSurface;uniform vec3 uSky,uHaze,uLand,uSea,uCloud;
   ${transitSkyGLSL}
   void main(){
    vec2 p=(vUv-.5)*vec2(uAspect,1.);
    float low=1.-uAltitude,air=low*low;
    vec2 sun=p-vec2(-uAspect*.30,.253-.1*low);
    float r=length(sun);
    vec3 solar=mix(vec3(1.,.72,.38),uHaze,.35);
    vec3 col=transitSky(p+vec2(uTravel*.07,.04*low));
    // The descent banks into the sun. The curved limb climbs through the
    // shot while the ascent uses the projection of the fixed globe.
    float radius=uDeparture>.5?uPlanetRadius:mix(1.32,7.,air);
    float top=mix(-.11,.29,low);
    vec2 center=uDeparture>.5?uPlanetCenter:vec2(.19+radius*(.21-.36*low),-radius+top);
    vec2 d=p-center;
    float edge=radius-length(d);
    vec3 normal=vec3(d/radius,sqrt(max(0.,1.-dot(d,d)/(radius*radius))));
    float day=dot(normal,normalize(vec3(-.84,.62,.28)));
    float light=smoothstep(-.18,.52,day);
    float rim=exp(-abs(edge)*mix(49.,13.,low));
    vec3 sky=mix(uSky*vec3(.18,.36,.72),uHaze,1.-smoothstep(-.1,.62,p.y));
    col=mix(col,sky,air*low*.97);
    // Finest detail is supplied by the actual flight texture. Sample the
    // same periodic field for eroded ridges, sunward slopes and cloud shade.
    if(edge>0.){
     vec2 globe=uDeparture>.5
      ? vec2(atan(normal.x,normal.z)/6.2831853+.5+uTravel*.023,asin(clamp(normal.y,-1.,1.))/3.14159265+.5)
      : vec2(atan(normal.x,normal.y)/6.2831853+.5+uTravel*.05,asin(clamp(normal.z,-1.,1.))/3.14159265+.4);
     vec2 uv=globe*vec2(4.,2.)+fract(uSeed*vec2(.079,.131));
     vec2 broad=texture2D(uNoise,uv).rg;
     vec2 terrain=uv*3.5+broad*.34;
     vec2 rock=texture2D(uNoise,terrain).rg;
     float ridge=texture2D(uNoise,terrain*4.).g;
     float relief=texture2D(uNoise,terrain+vec2(.008,-.006)).g-rock.g;
     vec3 land=mix(uLand*.58,uLand*1.48,smoothstep(.22,.74,broad.r));
     vec3 ground=mix(land,mix(uSea,land,smoothstep(.46,.51,broad.r)),uWater);
     if(uHasSurface>.5)ground=texture2D(uSurface,globe).rgb;
     ground*=clamp(.65+rock.g*.87+ridge*.42+relief*2.7,.28,1.52);
     vec2 wind=uv*vec2(1.7,3.8)+vec2(.1*uTravel,.3)+broad*.45;
     vec2 storm=texture2D(uNoise,wind).rg;
     float drift=texture2D(uNoise,wind*3.6+storm*.48).r;
     float cloud=smoothstep(.54,.77,storm.r*.72+.28*drift+.08*rock.r)*mix(.52,.98,uWater);
     float shade=smoothstep(.52,.69,texture2D(uNoise,wind+vec2(-.024,.018)).r);
     ground*=1.-.44*shade;
     ground=mix(ground,uCloud*(.52+drift)*1.3,cloud);
     ground*=mix(vec3(.032,.049,.105),vec3(.96,.88,.81)*(.52+.63*max(day,0.)),light);
     float limb=pow(1.-normal.z,3.);
     ground=mix(ground,uHaze*(.23+light*.67),.038+limb*.46+.22*air);
     col=mix(col,ground,smoothstep(0.,.003,edge));
    }
    vec3 arc=mix(uSky,vec3(.22,.56,1.),.43);
    col+=(arc*rim*.83+vec3(.6,.9,1.)*exp(-abs(edge)*270.))*(.23+light*.89);
    float visible=1.-smoothstep(-.008,.02,edge);
    float glint=exp(-abs(sun.y)*310.-abs(sun.x)*6.);
    col+=solar*(.075*exp(-r*4.)+visible*(exp(-r*18.)*1.45+glint*.92+(1.-smoothstep(.017,.021,r))*4.));
   gl_FragColor=vec4(col,1.);
   }`});
  const background=new THREE.Mesh(this.geometry,this.background);background.frustumCulled=false;background.renderOrder=-100;this.scene.add(background);
  this.clouds=new THREE.ShaderMaterial({uniforms:this.uniforms,vertexShader:vertex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
   varying vec2 vUv;uniform float uAspect,uAltitude,uTravel,uSeed,uDeparture;uniform vec3 uCloud;
   uniform sampler2D uNoise;
   void main(){
    vec2 p=(vUv-.5)*vec2(uAspect,1.);
    float air=1.-smoothstep(.08,.67,uAltitude);
    vec2 wind=p*vec2(.48,1.2)+vec2(-.62,.24)*uTravel+fract(uSeed*.341);
    vec2 body=texture2D(uNoise,wind).rg;
    float fine=texture2D(uNoise,wind*4.+body*.6).r;
    float vapor=texture2D(uNoise,wind*vec2(2.,11.)+vec2(-uTravel,.1)).r;
    float banks=smoothstep(.4,.72,.68*body.r+.21*fine+.11*vapor);
    float gap=smoothstep(.08,.38,abs(p.y+.15*p.x)+abs(p.x)*.21);
    float veil=air*banks*(.12+gap*.78);
    vec3 lit=mix(vec3(.19,.29,.46),uCloud*1.48,smoothstep(.25,.72,fine*.6+body.r*.4));
    gl_FragColor=vec4(lit,veil);
   }`});
  const foreground=new THREE.Mesh(this.geometry,this.clouds);foreground.frustumCulled=false;foreground.renderOrder=100;this.scene.add(foreground);
  const p=this.palette;
  this.hemi=new THREE.HemisphereLight(p.sky,p.land,2.1);this.scene.add(this.hemi);
  this.key=new THREE.DirectionalLight(0xffe4c1,3.8);this.key.position.set(-6,7,-3);this.scene.add(this.key);
  this.atmosphereFill=new THREE.DirectionalLight(p.haze,1.1);this.atmosphereFill.position.set(5,-1,5);this.scene.add(this.atmosphereFill);
  this.fill=new THREE.AmbientLight();this.rim=new THREE.DirectionalLight();this.scene.add(this.fill,this.rim);
  this.engineLight=new THREE.PointLight(0x61bfff,2.5,10,2);this.engineLight.position.set(0,.3,2.4);this.scene.add(this.engineLight);
  this.update(0);
 }
 configure(pivot,environment,id,direction,surface){
  this.scene.add(pivot);this.scene.environment=environment;this.direction=direction;this.duration=PLANET_TRANSIT_DURATION[direction];
  const p=this.palette=planetTransitPalette(id),u=this.uniforms;
  u.uSurface.value=surface??null;u.uHasSurface.value=surface?.image?1:0;u.uWater.value=p.water;u.uSeed.value=p.seed;
  for(const [name,key]of [['uSky','sky'],['uHaze','haze'],['uLand','land'],['uSea','sea'],['uCloud','cloud']])u[name].value.setHex(p[key]);
  applySpaceLighting(this,LOCATIONS[id]?.systemId);this.scene.environmentIntensity=1;
  this.spaceSky??=new THREE.Color();this.spaceGround??=new THREE.Color();this.spaceKey??=new THREE.Color();
  this.spaceSky.copy(this.hemi.color);this.spaceGround.copy(this.hemi.groundColor);this.spaceKey.copy(this.key.color);
  this.spaceHemiIntensity=this.hemi.intensity;this.spaceKeyIntensity=this.key.intensity;this.spaceRimIntensity=this.rim.intensity;this.spaceFillIntensity=this.fill.intensity;
  this.atmosphereFill.color.setHex(p.haze);this.update(0);
 }
 resize(aspect){this.camera.aspect=aspect;this.camera.zoom=Math.min(1,aspect/1.35);this.camera.updateProjectionMatrix();this.uniforms.uAspect.value=aspect;}
 update(t){
  this.progress=t;const pose=planetTransitPose(this.direction,t),q=ease(t);
  const outbound=this.direction==='exit',u=this.uniforms;
  u.uAltitude.value=pose.altitude;u.uTravel.value=t;u.uDeparture.value=outbound?1:0;
  if(outbound){
   // Front-quarter tracking shot: the nose heads into clear space while the
   // fixed planet stays aft. Arrival retains its rear-quarter descent camera.
   this.camera.position.set(pose.x+7.5+q*2,pose.y+2.7+q*1.6,pose.z-7.6-q*3.7);
   this.look.set(pose.x+.46,pose.y+.48,pose.z+.55);
  }else{
   this.camera.position.set(4.4+q*3.2,3.2-q*1.4,9.5-q*5.2);
   this.look.set(pose.x-.34,pose.y+.56,-.52-q*1.24);
  }
  this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
  if(outbound){
   this.planetPoint.copy(this.departurePlanet).project(this.camera);
   u.uPlanetCenter.value.set(this.planetPoint.x*this.camera.aspect*.5,this.planetPoint.y*.5);
   this.planetPoint.copy(this.departurePlanet).applyMatrix4(this.camera.matrixWorldInverse);
   const depth=-this.planetPoint.z,r=this.departureRadius;
   u.uPlanetRadius.value=r*this.camera.zoom/(2*Math.tan(THREE.MathUtils.degToRad(this.camera.fov*.5))*Math.sqrt(Math.max(1,depth*depth-r*r)));
  }
  const atmosphere=1-pose.altitude;
  if(this.spaceKey){
   this.hemi.color.setHex(this.palette.sky).lerp(this.spaceSky,pose.altitude);this.hemi.groundColor.setHex(this.palette.land).lerp(this.spaceGround,pose.altitude);
   this.hemi.intensity=THREE.MathUtils.lerp(this.spaceHemiIntensity,2.1,atmosphere);
   this.key.color.setHex(0xffe4c1).lerp(this.spaceKey,pose.altitude);this.key.intensity=THREE.MathUtils.lerp(this.spaceKeyIntensity,3.8,atmosphere);
   this.fill.intensity=this.spaceFillIntensity;this.rim.intensity=this.spaceRimIntensity;
  }
  this.atmosphereFill.intensity=1.7*atmosphere;
  this.engineLight.position.set(pose.x,pose.y+.3,pose.z+2.4);
  return pose;
 }
 release(){this.scene.environment=null;this.uniforms.uSurface.value=null;this.uniforms.uHasSurface.value=0;}
 dispose(){this.release();this.uniforms.uNoise.value.dispose();this.geometry.dispose();this.background.dispose();this.clouds.dispose();}
}
