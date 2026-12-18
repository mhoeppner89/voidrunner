import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../../sw.js',import.meta.url),'utf8');
function workerFixture(scope='https://example.test/voidrunner/') {
 const handlers=new Map(),stores=new Map(),requests=[];
 let online=false,contentType='image/webp',hang=false,networkResponse;
 const storage={};
 const key=input=>new URL(typeof input==='string'?input:input.url,scope).href;
 const cacheFor=name=>{
  if(!stores.has(name))stores.set(name,new Map());
  const store=stores.get(name);
  return {
   match:async request=>{
    const entry=store.get(key(request));if(!entry)return;
    const vary=entry.response.headers.get('vary');
    if(vary&&vary.split(',').some(name=>entry.request.headers.get(name.trim())!==(request.headers?.get(name.trim())??null)))return;
    return entry.response.clone();
   },
   put:async(request,response)=>store.set(key(request),{request:new Request(key(request),{headers:request.headers}),response:response.clone()}),
   keys:async()=>[...store.values()].map(entry=>entry.request),
   delete:async request=>store.delete(key(request)),
  };
 };
 const self={navigator:{storage},location:new URL('sw.js',scope),clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(name,fn)=>handlers.set(name,fn)};
 vm.runInNewContext(source,{self,URL,Response,Promise,AbortController,setTimeout,clearTimeout,caches:{open:async name=>cacheFor(name),keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)},fetch:async request=>{
  requests.push(key(request));if(hang)return new Promise(()=>{});if(!online)throw Error('offline');
  return networkResponse?.clone()??new Response('network asset',{headers:{'content-type':contentType}});
 }});
 const cacheName=source.match(/const CACHE = '([^']+)'/)[1];
 return {handlers,requests,storage,respondWith:r=>{networkResponse=r;},cache:cacheFor(cacheName),online:value=>{online=value;},hang:value=>{hang=value;},contentType:value=>{contentType=value;},async event(name){let task;handlers.get(name)({waitUntil:p=>{task=p;}});await task;},async fetch(path,mode='navigate',responseOnly=false,headers={}){
  let response;const tasks=[];handlers.get('fetch')({request:{url:key(path),method:'GET',mode,headers:new Headers(headers)},respondWith:p=>{response=p;},waitUntil:p=>tasks.push(p)});
  const result=await response;if(!responseOnly)await Promise.all(tasks);return result;
 }};
}

test('a stalled network request falls back to the cached flight module',async()=>{
 const w=workerFixture();await w.cache.put('./src/game/game.js',new Response('cached flight module'));w.hang(true);
 const response=await w.fetch('./src/game/game.js','cors',true);assert.equal(await response.text(),'cached flight module');
});

test('offline fallback serves the shell only at actual game entries, including scoped deployment',async()=>{
 const w=workerFixture();await w.cache.put('./index.html',new Response('<main>cached game</main>',{headers:{'content-type':'text/html'}}));
 for(const entry of ['./','./index.html?revision=old','./game.html?revision=current'])assert.match(await(await w.fetch(entry)).text(),/cached game/);
 for(const path of ['./output/report/index.html','./output/report/','./other/game.html']){
  const response=await w.fetch(path);assert.equal(response.status,503);const html=await response.text();assert.match(html,/Page unavailable offline/);assert.doesNotMatch(html,/cached game/);
 }
});

test('an offline report uses its own cached HTML without substituting the game',async()=>{
 const w=workerFixture();await w.cache.put('./index.html',new Response('game'));await w.cache.put('./output/report/index.html',new Response('actual report'));
 assert.equal(await(await w.fetch('./output/report/index.html')).text(),'actual report');
});

test('a cached HTML error under an art URL is bypassed and repaired online',async()=>{
 const w=workerFixture(),url='./art/portraits/simplified/rin-vek-hd-v1.webp';await w.cache.put(url,new Response('<html>wrong fallback</html>',{headers:{'content-type':'text/html; charset=utf-8'}}));w.online(true);
 assert.equal(await(await w.fetch(url,'no-cors')).text(),'network asset');assert.equal(w.requests.length,1);
 assert.equal(await(await w.fetch(url,'no-cors')).text(),'network asset');assert.equal(w.requests.length,1,'valid artwork remains cached');
});

test('install saves the opening room, portraits and the opening 3D hull rather than only JavaScript',async()=>{
 const w=workerFixture();w.online(true);await w.event('install');w.online(false);
 for(const path of ['./art/locations/simplified/helix-hd-v1.webp','./art/locations/simplified/bar-helix-hd-v1.webp','./art/locations/simplified/market-helix-hd-v1.webp','./art/portraits/simplified/mara-vek-hd-v2.webp','./art/portraits/simplified/rin-vek-hd-v1.webp','./assets/models/ships/wayfarer.glb']){
  await access(new URL('../../'+path.slice(2),import.meta.url));assert.equal(await(await w.fetch(path,'no-cors')).text(),'network asset',path);
 }
});

test('flight caches the prop modules and packed models on first use',async()=>{
 const w=workerFixture();w.online(true);await w.event('install');
 for (const path of ['./src/game/beacons.js','./src/game/beaconLayout.js','./assets/models/props/beacons.glb.gz',
    './src/game/transferModels.js','./src/game/transferMounts.js','./src/game/transferFlight.js','./assets/models/props/transfer-berths.glb.gz',
    './assets/models/ships/lighter.glb.gz','./src/game/civilianColliders/lighter.js',
    './src/game/cargoProps.js','./assets/models/props/cargo-salvage.glb.gz']) {
  assert.equal(await w.cache.match(path), undefined);
  w.online(true);await w.fetch(path,'cors');w.online(false);
  assert.equal(await (await w.fetch(path,'cors')).text(),'network asset');
 }
});

test('an HTML fallback cannot poison precached opening artwork during install',async()=>{
 const w=workerFixture();w.online(true);w.contentType('text/html');await w.event('install');
 assert.equal(await w.cache.match('./art/portraits/simplified/rin-vek-hd-v1.webp'),undefined);
 w.contentType('image/webp');assert.equal(await(await w.fetch('./art/portraits/simplified/rin-vek-hd-v1.webp','no-cors')).text(),'network asset');
});

test('the worker grants one background wreck transfer and reuses the cached response', async()=>{
 const w=workerFixture(),file='assets/models/wrecks/concord-carrier-wreck-v4.glb.gz';
 w.online(true);
 const fill=()=>{
  let result,work;
  const port={postMessage(value){result=value;},close(){}};
  w.handlers.get('message')({data:{type:'cache-wreck',file},ports:[port],waitUntil(task){work=task;}});
  return Promise.resolve(work).then(()=>result);
 };
 assert.deepEqual(await Promise.all([fill(),fill()]),[true,false]);
 assert.equal(await fill(),true);
 assert.equal(w.requests.length,1);
 assert.ok(await w.cache.match(file));
});

test('a complete hull response to Range survives offline Vary matching under the ordinary URL',async()=>{
 const w=workerFixture(), file='./assets/models/ships/torsas.glb.gz';
 w.online(true);
 w.respondWith(new Response('full hull',{headers:{vary:'Range'}}));
 assert.equal(await (await w.fetch(file,'cors',false,{Range:'bytes=0-127'})).text(),'full hull');
 w.online(false);
 assert.equal(await (await w.fetch(file,'cors')).text(),'full hull');
 assert.equal(await (await w.fetch(file,'cors',false,{Range:'bytes=128-255'})).text(),'full hull');
 assert.equal(w.requests.length,1);
});

test('partial and unsatisfiable hull responses never enter the release cache',async()=>{
 const w=workerFixture(), file='./assets/models/ships/lancer.glb.gz';
 w.online(true);
 for(const status of [206,416]){
  w.respondWith(new Response('partial',{status,headers:{'content-range':status===206?'bytes 128-134/256':'bytes */128'}}));
  assert.equal((await w.fetch(file,'cors',false,{Range:'bytes=128-134'})).status,status);
  assert.equal(await w.cache.match(file),undefined);
 }
});

test('an ordinary hull fetch trims optional art before keeping the complete response',async()=>{
 const w=workerFixture(), file='./assets/models/ships/torsas.glb.gz', optional='./art/locations/optional-room.webp';
 await w.cache.put(optional,new Response('optional'));
 w.storage.estimate=async()=>({usage:95,quota:100});
 w.online(true);w.respondWith(new Response('current release'));
 assert.equal(await (await w.fetch(file,'cors')).text(),'current release');
 assert.equal(await w.cache.match(optional),undefined);
 assert.equal(await (await w.cache.match(file)).text(),'current release');
});
