import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {applyCustomShipPaint,customPaintFrames,restorePaintSources} from '../../src/game/customShipPaint.js';
import {applyFleetPaint} from '../../src/game/fleetPaint.js';
import {SHIPS} from '../../src/game/data.js';
import {PAINT_LAYOUTS,PAINT_PATTERNS,paintPatternsForHull,normalizePaintDesign,samePaint,editablePaint,pilotPaintDesign,piratePortrait} from '../../src/game/paintDesign.js';
import {paintEntry} from '../../src/game/multiplayer/matchPaintView.js';
import {SHIP_PAINT_MASKS} from '../../src/game/shipPaintMaskCatalog.js';
import {resolveFleetPaint,fleetPaintPath} from '../../src/game/fleetPaintCatalog.js';
const design={pattern:'stripes',colors:['#FF2211','#121aBC','#abcdef']};
test('paint warm-up shares pixels while each material releases its own uniform textures',()=>{
 function painted(){
  const source=new THREE.MeshStandardMaterial({name:Object.keys(SHIP_PAINT_MASKS.wayfarer.surfaces)[0],map:new THREE.Texture()});
  const body=new THREE.Mesh(new THREE.BoxGeometry(),source),root=new THREE.Group();
  root.add(body);
  assert.ok(applyCustomShipPaint(root,'wayfarer',design,{loadMasks:false}));
  function compile(){
   const shader={uniforms:{},vertexShader:'',fragmentShader:''};
   body.material.onBeforeCompile(shader);
   const {cpSurface,cpAtlas}=shader.uniforms;
   assert.equal(cpSurface.value,cpAtlas.value);
   return cpSurface.value;
  }
  const mask=compile();
  assert.equal(compile(),mask);
  return {mask,dispose(){
   restorePaintSources(root);
   body.geometry.dispose();source.map.dispose();source.dispose();
  }};
 }
 const a=painted(),b=painted(),released=[];
 assert.notEqual(a.mask,b.mask);
 assert.equal(a.mask.source,b.mask.source);
 for(const [id,p] of [a,b].entries())p.mask.addEventListener('dispose',()=>released.push(id));
 a.dispose();assert.deepEqual(released,[0]);
 b.dispose();assert.deepEqual(released,[0,1]);
});
test('every playable hull has four distinct authored plans and side profiles',()=>{
 assert.equal(PAINT_PATTERNS.length,4);
 for(const id of Object.keys(SHIPS).filter(id=>!SHIPS[id].npcOnly)){
  const styles=paintPatternsForHull(id);assert.equal(styles.length,4);assert.equal(new Set(styles.map(p=>JSON.stringify(p.top))).size,4);
  assert.equal(new Set(styles.map(p=>p.id)).size,styles.length);
  for(const p of styles){assert.ok(p.name&&p.top.length&&(p.port.length||p.starboard.length));for(const view of [p.top,p.port,p.starboard])for(const shape of view){assert.ok([1,2].includes(shape.color));assert.ok(shape.points.every(v=>v.length===2&&v.every(Number.isFinite)));}}
  const masks=SHIP_PAINT_MASKS[id];assert.ok(masks&&Object.keys(masks.surfaces).length);assert.equal(masks.tileSize,192);
  for(const file of [masks.patterns,...Object.values(masks.surfaces)])assert.ok(fs.existsSync(`assets/paint/${file}`));
 }
});
test('paint values are validated, copied and canonicalized before charging or saving',()=>{
 const normalized=normalizePaintDesign(design,'wayfarer');assert.deepEqual(normalized,{pattern:'stripes',colors:['#ff2211','#121abc','#abcdef']});
 assert.notEqual(normalized.colors,design.colors);assert.ok(samePaint(normalized,normalizePaintDesign(design,'wayfarer')));
 for(const bad of [null,[],{},'stripes',{...design,pattern:'missing'},{...design,colors:['red','blue','green']},{...design,colors:['#ff0000','#121212']},{...design,colors:['#ff0000','#121212','#112233;bad']}])assert.equal(normalizePaintDesign(bad,'wayfarer'),null);
 assert.equal(normalizePaintDesign(design,'concord-carrier'),null);
 assert.equal(resolveFleetPaint('wayfarer',{livery:design}),'custom');assert.equal(fleetPaintPath('scrapper','custom'),null);
});
test('paint coordinates agree in a direct flight hull and a yawed preview assembly',()=>{
 const flight=new THREE.Group();flight.userData.paintHullRoot=true;flight.rotation.y=Math.PI/2;flight.scale.setScalar(3);
 const body=new THREE.Mesh(new THREE.BoxGeometry(4,1,2));flight.add(body);
 const preview=new THREE.Group(),copy=flight.clone(true);preview.add(copy);preview.rotation.x=.3;preview.position.set(13,2,8);
 const other=copy.children[0],a=customPaintFrames(flight,'wayfarer').get(body),b=customPaintFrames(preview,'wayfarer').get(other);
 for(const vertex of [[2,0,0],[0,0,1],[-1,.4,-1]]){
  const pa=new THREE.Vector3(...vertex).applyMatrix4(a),pb=new THREE.Vector3(...vertex).applyMatrix4(b);assert.ok(pa.distanceTo(pb)<1e-6);
 }
 assert.ok(new THREE.Vector3(2,0,0).applyMatrix4(a).distanceTo(new THREE.Vector3(0,0,1))<1e-6);
});
test('custom paint preserves source geometry, glass and PBR maps and restores the exact factory material',()=>{
 const root=new THREE.Group(),map=new THREE.Texture(),normalMap=new THREE.Texture(),source=new THREE.MeshStandardMaterial({map,normalMap,roughness:.63,metalness:.38});source.name='Wayfarer Concord authored PBR';
 const geometry=new THREE.BoxGeometry(4,1,2),body=new THREE.Mesh(geometry,source),glass=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({name:'VR_Canopy_wayfarer'})),originalGlass=glass.material;root.add(body,glass);
 applyFleetPaint(root,'wayfarer',{id:'player',livery:design});const painted=body.material;
 assert.notEqual(painted,source);assert.equal(body.geometry,geometry);assert.equal(glass.material,originalGlass);assert.equal(painted.normalMap,normalMap);assert.equal(painted.roughness,.63);assert.equal(painted.metalness,.38);
 applyFleetPaint(root,'wayfarer',{id:'player',livery:{pattern:'blocks',colors:['#222222','#bbbbbb','#ff8800']}});assert.equal(body.material,painted);
 applyFleetPaint(root,'wayfarer',{id:'player',livery:'original'});assert.equal(body.material,source);assert.equal(glass.material,originalGlass);assert.equal(root.userData.livery,'original');
 geometry.dispose();source.dispose();originalGlass.dispose();map.dispose();normalMap.dispose();
});

test('Morrigan and Balor factory finishes are civilian for pilots and keep pirate markings on NPCs',()=>{
 for(const [hull,colors] of [['demon',['#e4dfcd','#246970','#f3ac4b']],['scrapper',['#52657c','#c7cfca','#fa8136']]]){
  const factory={pattern:'panels',colors};
  const draft=editablePaint('original',hull);
  assert.deepEqual(draft,factory);
  assert.ok(samePaint(undefined,draft,hull),'matching the factory swatches is free');
  draft.colors[0]='#000000';
  assert.ok(!samePaint('original',draft,hull));
  assert.deepEqual(pilotPaintDesign(undefined,hull),factory,'editing cannot mutate factory colors');
  const root=new THREE.Group(),source=new THREE.MeshStandardMaterial({map:new THREE.Texture()});
  source.name=Object.keys(SHIP_PAINT_MASKS[hull].surfaces)[0];
  const body=new THREE.Mesh(new THREE.BoxGeometry(2,1,4),source);
  root.add(body);
  const player={id:'player',faction:'player'},rival={id:'rival',matchPilot:true,faction:'pirates',livery:'original'};
  for(const pilot of [player,rival]){
   assert.equal(applyFleetPaint(root,hull,pilot),'original');
   assert.deepEqual(root.userData.paintDesign,factory);
   const painted=body.material;
   assert.notEqual(painted,source);
   applyFleetPaint(root,hull,{...pilot,livery:draft});
   assert.deepEqual(root.userData.paintDesign,draft);
   applyFleetPaint(root,hull,{...pilot,livery:'original'});
   assert.equal(body.material,painted,'same shader and maps when switching back');
   assert.deepEqual(root.userData.paintDesign,factory);
  }
  for(const npc of [{id:'pirate',faction:'pirates',livery:'original'},{...rival,livery:undefined},{...rival,matchBot:true}]){
   applyFleetPaint(root,hull,npc);
   assert.equal(root.userData.paintDesign,undefined);
   assert.equal(body.material,source);
  }
  body.geometry.dispose();source.map.dispose();source.dispose();
 }
});

test('the lobby shows the installed finish and hostile contacts keep separate portraits',()=>{
 for(const hull of ['demon','scrapper']){
  const swatch=paintEntry(0,hull);
  for(const color of pilotPaintDesign('original',hull).colors)assert.ok(swatch.includes(color));
  assert.ok(paintEntry(3,hull).includes('#a53532'),'the selected Ember paint wins');
  const icon=id=>fs.readFileSync('art/dock/hulls/'+id+'.webp');
  assert.notDeepEqual(icon(hull),icon(piratePortrait(hull)));
 }
 assert.equal(piratePortrait('wayfarer'),'wayfarer');
});

test('all four original pattern IDs remain valid on every hull with colors intact',()=>{
 for(const hull of Object.keys(PAINT_LAYOUTS))for(const choice of PAINT_PATTERNS){
  const result=normalizePaintDesign({pattern:choice.id,colors:design.colors},hull);assert.equal(result.pattern,choice.id);assert.deepEqual(result.colors,['#ff2211','#121abc','#abcdef']);
 }
});
test('Scrapper paint runs along the actual +Z nose without changing faction frames',()=>{
 const root=new THREE.Group();root.userData.paintHullRoot=true;const body=new THREE.Mesh(new THREE.BoxGeometry(2,1,4));root.add(body);
 const frame=customPaintFrames(root,'scrapper').get(body);assert.ok(new THREE.Vector3(0,0,2).applyMatrix4(frame).distanceTo(new THREE.Vector3(0,0,1))<1e-6);body.geometry.dispose();body.material.dispose();
});
test('projection normals preserve shallow camber on a physically thin wing',()=>{
 const root=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(2,.1,10));root.userData.paintHullRoot=true;root.add(body);
 const frames=customPaintFrames(root,'demon'),shallow=new THREE.Vector3(.1,.99,0).normalize(),facing=shallow.clone().applyMatrix3(frames.normals.get(body)).normalize();assert.ok(facing.distanceTo(shallow)<1e-6);body.geometry.dispose();body.material.dispose();
});
