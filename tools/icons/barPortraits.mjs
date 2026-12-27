// Bake conversation portraits from the same dressed models as the bar. No
// additional scene, idle pose, shader or geometry is needed on a phone.
// Run against the checkout served by tools/maintenance/serve.py.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const out=process.env.VR_OUTPUT_DIR || 'art/portraits/regulars';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-gl=angle','--use-angle='+ (process.env.VR_ANGLE||'swiftshader')]});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(-600))});
 const url=(process.env.VR_BASE_URL||'http://127.0.0.1:4192')+'/portraits.html';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script>'}));
 await page.goto(url);
 const images=await page.evaluate(async()=>{
  const THREE=await import('three');
  const {Look}=await import('/src/game/opusHelixKit.js');
  const {CAST,regularId}=await import('/src/game/barRegulars.js');
  const {regulars,barFigure}=await import('/src/game/barCustomers.js');
  const w=174,h=258,renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(w,h);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(26,w/h,.05,12);
  const look=new Look();
  look.light({min:[-1,0,-1],max:[1,2.4,1],cell:.07},[],[
   {p:[-.62,1.96,.6],r:2,i:.9,soft:.35},{p:[.6,1.66,-.28],r:1.55,i:1.8,cool:1,soft:.34},
   {p:[-.44,1.95,-.35],r:1.44,i:1.33,soft:.32},{p:[.32,1.2,.65],r:2,i:.32,soft:.4,cool:1}
  ],{bounce:.1,ambient:[.014,.055]});
  look.uniforms.uRes.value.set(w,h);
  look.uniforms.uHaze.value=0;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'),all={};
  for(const [i,key] of CAST.entries()){
   const id=regularId(key),person=regulars.find(p=>p.id===id);
   const actor=barFigure(look,{...person},{detail:1,move:f=>{
    f.left.reach(.21,.89,.16);f.right.reach(-.22,.91,.16);
   }});
   if(!i){
    // Bake to sRGB with a shoulder for the metal, bright collars and hair.
    const shader=look.people, end=shader.fragmentShader.lastIndexOf('gl_FragColor=');
    if(end<0)throw Error('Missing room shader output');
    shader.fragmentShader=shader.fragmentShader.slice(0,end)+`
    c=max(c,vec3(0.));
    vec3 fill=vec3(.003,.007,.018);
    c=pow((c+fill)/(c+vec3(.88)),vec3(.50));
    c=mix(c,vec3(dot(c,vec3(.21,.72,.07))),.07);
    gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
   }
   scene.add(actor.root);
   const yaw=[.68,-.58,.82,-.77,.91,-.69][i];
   actor.root.rotation.y=yaw;
   actor.update(1.7,false);actor.neck.rotation.set(.035,-.44*yaw,.026,'YXZ');
   const eye=actor.head.getWorldPosition(new THREE.Vector3());
   camera.position.set(eye.x,eye.y-.022,eye.z+1.58);
   camera.lookAt(eye.x-.032*Math.sign(yaw),eye.y-.127,eye.z);
   renderer.render(scene,camera);
   const gradient=ctx.createRadialGradient(90,122,1,100,155,177);
   gradient.addColorStop(0,'#274867');gradient.addColorStop(1,'#050d21');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
   // Offset windows, deck plating, and a strip of running lights behind the pilot.
   const warm=i%2,side=warm?1:-1;
   ctx.save();ctx.translate(warm?0:w,0);ctx.scale(side,1);
   const accent=['#ffad60','#63dfef','#ffb46b','#bcdfff','#ee7b49','#ffcf80'][i];
   ctx.fillStyle='#061220';ctx.fillRect(0,0,w,40);ctx.fillRect(0,122,w,h);
   for(const x of [18,51,127,148]){
    ctx.fillStyle='#101e2b';ctx.fillRect(x-4,0,10,h);ctx.fillStyle='#345469';ctx.fillRect(x-4,0,2,122);
   }
   ctx.shadowBlur=6;ctx.shadowColor='#69d9ff';ctx.fillStyle='#adf1ff';ctx.fillRect(2,34,w-6,2);
   ctx.shadowColor=accent;ctx.fillStyle=accent;ctx.fillRect(0,125,w,2);
   for(let j=0;j<20;j++){
    ctx.fillStyle=j%4===0?accent:'#377795';
    const x=(j*89+17*i)%w,y=138+((j*13)%7)*6;
    ctx.fillRect(x,y,5+j%6,2);
   }
   ctx.restore();ctx.drawImage(renderer.domElement,0,0);
   // Subtle value steps and edge ink, matching the flight renderer.
   const img=ctx.getImageData(0,0,w,h),src=img.data.slice(),dst=img.data;
   for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const r=(x+y*w)*4;
    const edge=Math.max(src[r+5],src[r-3],src[r+4*w+1],src[r-4*w+1])-src[r+1];
    const ink=edge>52?.68:edge>38?.91:1;
    const bias=((x&1)^(y&1))?2:-2;
    for(let k=0;k<3;k++)dst[r+k]=Math.round((src[r+k]*ink+bias)/8)*8;
   }
   ctx.putImageData(img,0,0);
   all[id]=canvas.toDataURL('image/webp',.94).split(',')[1];
   scene.remove(actor.root);
   actor.root.traverse(o=>o.geometry?.dispose());
  }
  look.dispose();renderer.dispose();
  return all;
 });
 for(const [id,data] of Object.entries(images))await writeFile(out+'/'+id+'.webp',Buffer.from(data,'base64'));
}finally{await browser.close()}
