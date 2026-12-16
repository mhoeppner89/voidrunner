import {REVIEW_FIGHTER_PAINTS,fighterPaintMaps} from '../review-fighter-paints.mjs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(resolve('output/pirate-fighters-v3/.tools/package.json'));
const {NodeIO}=require('@gltf-transform/core');
const {KHRMaterialsEmissiveStrength}=require('@gltf-transform/extensions');
const {dedup,getBounds,prune}=require('@gltf-transform/functions');
const validator=require('gltf-validator');
const io=new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]);
const digest=data=>createHash('sha256').update(data).digest('hex');
const path='authoring/manifest.json',manifest=JSON.parse(await readFile(path));
const all={};
for(const id of [...Object.keys(REVIEW_FIGHTER_PAINTS),'reaver-dorsal']){
 const turret=id==='reaver-dorsal',hull=turret?'reaver':id;
 const doc=await io.read(resolve('output/pirate-fighters-v3/.work/'+id+'-raw.glb')),root=doc.getRoot();
 for(const m of root.listMaterials()){
  m.setDoubleSided(false);
  assert(m.getNormalTexture()&&m.getBaseColorTexture()&&m.getMetallicRoughnessTexture()&&m.getEmissiveTexture());
  m.setOcclusionTexture(m.getMetallicRoughnessTexture());
 }
 await doc.transform(dedup({propertyTypes:['Accessor','Texture']}),prune({propertyTypes:['Accessor']}));
 const scene=root.listScenes()[0],box=getBounds(scene);
 const size=box.max.map((v,i)=>+(v-box.min[i]).toFixed(5)),anchors={};
 let triangles=0;
 for(const n of root.listNodes()){
  if(!n.getMesh()){
   const [x,y,z]=n.getWorldTranslation(),position=[-x,y,-z].map(x=>+x.toFixed(5));
   const extras=n.getExtras();assert(position.every((v,i)=>Math.abs(v-extras.flightPosition[i])<.0001));
   anchors[n.getName()]={...extras,flightPosition:position};
  }else for(const p of n.getMesh().listPrimitives()){
   assert(p.getAttribute('TANGENT'));triangles+=p.getIndices().getCount()/3;
  }
 }
 const count=s=>Object.keys(anchors).filter(n=>n.includes(s)).length;
 if(turret){
  const node=name=>root.listNodes().find(n=>n.getName()===name);
  assert.equal(node('pitch').getParentNode(),node('yaw'));
  assert.equal(node('yaw').getParentNode(),node('base'));
 }else{
 assert.equal(count('launcher'),2);
 assert.equal(count('_exhaust'),{maul:4,jackal:2,reaver:4,longshot:3}[id]);
 assert.equal(count('mount_'),id==='reaver'?3:0);
 }
 assert(triangles<5000);
 const bytes=await io.writeBinary(doc);
 const {issues}=await validator.validateBytes(bytes);
 if(issues.numErrors+issues.numWarnings)console.log(issues.messages.slice(0,4));
 assert.equal(issues.numErrors,0);
 assert.equal(issues.numWarnings,0);
 const source='authoring/models/'+hull+'/'+hull+'-v3.blend',runtime='assets/models/'+(turret?'turrets':'ships')+'/'+id+'.glb';
 const maps={};
 for(const paint of REVIEW_FIGHTER_PAINTS[hull].paints.slice(1)){
  maps[paint.id]=[];
  for(const path of Object.values(fighterPaintMaps(id,paint.id))){
   const file=await readFile(path);
   maps[paint.id].push({path,bytes:file.length,sha256:digest(file)});
  }
 }
 const validation={id,triangles,bytes:bytes.length,size,flightSize:size.map(n=>+(1.6*n).toFixed(5)),yaw:Math.PI,scale:1,flightScale:1.6,anchors,issues};
 all[id]={...validation,maps};
 await writeFile('authoring/models/'+hull+'/v3/'+id+'/validation.json',JSON.stringify(all[id],null,2)+'\n');
 await writeFile(runtime,bytes);
 const entry={id,runtime,liveries:maps,runtimeSha256:digest(bytes),source,sourceSha256:digest(await readFile(source))};
 const prior=manifest.models.find(m=>m.id===id);if(prior)Object.assign(prior,entry);else manifest.models.push(entry);
 console.log(id,triangles,bytes.length,validation.flightSize,issues.numWarnings);
}
await writeFile(path,JSON.stringify(manifest,null,2)+'\n');

await writeFile('output/pirate-fighters-v3/validation.json',JSON.stringify(all,null,2)+'\n');
