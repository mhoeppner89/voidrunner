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
 vm.runInNewContext(source,{self,URL,Response,Blob,Promise,AbortController,setTimeout,clearTimeout,caches:{open:async name=>cacheFor(name),keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)},fetch:async (request,options)=>{
  requests.push(key(request));if(hang)return new Promise(()=>{});if(!online)throw Error('offline');
  if(typeof networkResponse==='function')return networkResponse(request,options);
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

test('hull downloads trim optional art and an old client cannot overwrite the release response',async()=>{
 const w=workerFixture(), file='./assets/models/ships/torsas.glb.gz', optional='./art/locations/optional-room.webp';
 await w.cache.put(optional,new Response('optional'));
 w.storage.estimate=async()=>({usage:95,quota:100});
 w.online(true);w.respondWith(new Response('current release'));
 assert.equal(await (await w.fetch(file,'cors')).text(),'current release');
 assert.equal(await w.cache.match(optional),undefined);
 const writes=[];
 w.handlers.get('message')({ports:[],data:{type:'cache-hull',url:file,blob:new Blob(['previous release'])},waitUntil:promise=>writes.push(promise)});
 await Promise.all(writes);
 assert.equal(await (await w.cache.match(file)).text(),'current release');
});

test('a promoted background hull uses one transfer and caches the validated whole body after trimming',async()=>{
 const w=workerFixture(),file='./assets/models/ships/torsas.glb.gz',optional='./art/locations/old-room.webp';
 const requests=[],block=128*1024,total=2*block+9,data=Uint8Array.from({length:total},(_,i)=>i%251);
 let sentFirst,allowFirst;
 const started=new Promise(resolve=>{sentFirst=resolve;});
 const gate=new Promise(resolve=>{allowFirst=resolve;});
 w.online(true);w.storage.estimate=async()=>({usage:95,quota:100});
 await w.cache.put(optional,new Response('old room'));
 w.respondWith(async (_request,opts)=>{
  const range=opts.headers.Range;
  requests.push([range,opts.priority,opts.headers['If-Range']]);
  const start=range===`bytes=0-${block-1}`?0:block;
  if(!start){sentFirst();await gate;}
  const end=start?total:block;
  return new Response(data.subarray(start,end),{status:206,headers:{etag:'"hull"','content-range':`bytes ${start}-${end-1}/${total}`}});
 });
 const load=w.fetch(file,'cors',false,{'X-Voidrunner-Hull-Prefetch':'1'});
 await started;
 assert.equal(await w.cache.match(file),undefined);
 const high=w.fetch(file,'cors');
 await new Promise(resolve=>setTimeout(resolve,0));
 allowFirst();
 const responses=await Promise.all([load,high]);
 for(const r of responses)assert.deepEqual(new Uint8Array(await r.arrayBuffer()),data);
 assert.deepEqual(requests,[[`bytes=0-${block-1}`,'low',undefined],[`bytes=${block}-`,'high','"hull"']]);
 assert.equal(await w.cache.match(optional),undefined);
 w.online(false);
 assert.deepEqual(new Uint8Array(await (await w.fetch(file,'cors')).arrayBuffer()),data);
 assert.equal(w.requests.length,2);
});

test('a 416 partway through a hull retries the whole file and discards the obsolete prefix',async()=>{
 const w=workerFixture(),file='./assets/models/ships/lancer.glb.gz',ranges=[];
 w.online(true);
 w.respondWith((_request,opts)=>{
  const range=opts.headers?.Range;
  ranges.push(range??null);
  if(ranges.length===1)return new Response('old',{status:206,headers:{'content-range':'bytes 0-2/9',etag:'"old"'}});
  if(range)return new Response(null,{status:416,headers:{'content-range':'bytes */2'}});
  return new Response('ok',{headers:{vary:'Range'}});
 });
 assert.equal(await (await w.fetch(file,'cors',false,{'X-Voidrunner-Hull-Prefetch':'1'})).text(),'ok');
 assert.deepEqual(ranges,['bytes=0-131071','bytes=3-131074',null]);
 w.online(false);
 assert.equal(await (await w.fetch(file,'cors')).text(),'ok');
});
