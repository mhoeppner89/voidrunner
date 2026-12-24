import * as THREE from 'three';

// The preview assembly already faces -Z. Convert every authored port once
// before parenting the assembly to the animated pivot. One draw per ship.
export function createTransitExhaust(ports, length){
 if(!ports.length)return;
 const positions=[],uv=[],indices=[];
 for(const port of ports){
  const pos=port.getWorldPosition(new THREE.Vector3()),i=positions.length/3;
  for(let j=0;j<4;j++)positions.push(pos.x,pos.y,pos.z);
  uv.push(-1,0,1,0,-1,1,1,1);
  indices.push(i,i+1,i+2,i+1,i+3,i+2);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);
 const material=new THREE.ShaderMaterial({
  transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
  uniforms:{uPower:{value:0},uLength:{value:length},uClock:{value:0}},
  vertexShader:`
   uniform float uLength,uPower,uClock;
   varying vec2 lane;
   void main(){
    lane=uv;
    vec4 root=modelViewMatrix*vec4(position,1.);
    vec3 aft=modelViewMatrix[2].xyz;
    vec3 side=normalize(vec3(aft.y,-aft.x,0.)+vec3(.00001,0.,0.));
    float reach=uLength*(.046+.32*uPower)*(1.+.035*sin(uClock*57.+position.y*12.));
    root.xyz+=aft*(uv.y*reach-.007*uLength)+side*(uv.x*uLength*length(aft)*.055);
    gl_Position=projectionMatrix*root;
   }`,
  fragmentShader:`
   uniform float uPower;
   varying vec2 lane;
   void main(){
    float fall=1.-lane.y;
    float width=abs(lane.x)/(.19+.81*fall);
    float core=exp(-width*width*9.)*fall;
    float rim=exp(-width*width*3.)*fall;
    vec3 jet=vec3(.045,.44,1.8)*rim+vec3(.48,1.25,1.8)*core*core;
    gl_FragColor=vec4(jet,min(1.,uPower*1.35));
   }`
 });
 material.forceSinglePass=true;
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='Dock drive jets';mesh.frustumCulled=false;mesh.visible=false;
 return {
  mesh,
  set(power,time){
   mesh.visible=power>.11;
   material.uniforms.uPower.value=power;
   material.uniforms.uClock.value=time;
  },
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}
 };
}
