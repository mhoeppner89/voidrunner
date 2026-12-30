import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';

const source=await readFile(new URL('../../sw.js',import.meta.url),'utf8');
function workerFixture(scope='https://example.test/voidrunner/',revisions={},stores=new Map(),core={},voices={}) {
 const handlers=new Map(),requests=[],modes=[];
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
 const claims=[];
 const self={navigator:{storage},location:new URL('sw.js',scope),clients:{claim:async()=>{claims.push(requests.length);}},skipWaiting:async()=>{},addEventListener:(name,fn)=>handlers.set(name,fn)};
 const script=source.replace('MEDIA_REVISIONS = {}','MEDIA_REVISIONS = '+JSON.stringify(revisions))
    .replace('VOICE_REVISIONS = {}','VOICE_REVISIONS = '+JSON.stringify(voices))
    .replace('CORE_REVISIONS = {}','CORE_REVISIONS = '+JSON.stringify(core));
 vm.runInNewContext(script,{self,URL,Request,Response,crypto:webcrypto,Promise,AbortController,AbortSignal,setTimeout,clearTimeout,caches:{open:async name=>cacheFor(name),keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)},fetch:async (request,options)=>{
  modes.push(options?.cache??request.cache);requests.push(key(request));if(hang)return new Promise(()=>{});if(!online)throw Error('offline');
  return networkResponse?.clone()??new Response('network asset',{headers:{'content-type':contentType}});
 }});
 const cacheName=source.match(/const CACHE = '([^']+)'/)[1];
 return {self,claims,handlers,requests,modes,storage,respondWith:r=>{networkResponse=r;},cache:cacheFor(cacheName),online:value=>{online=value;},hang:value=>{hang=value;},contentType:value=>{contentType=value;},async event(name){let task;handlers.get(name)({waitUntil:p=>{task=p;}});await task;},async fetch(path,mode='navigate',responseOnly=false,headers={}){
  let response;const tasks=[];handlers.get('fetch')({request:{url:key(path),method:'GET',mode,headers:new Headers(headers)},respondWith:p=>{response=p;},waitUntil:p=>tasks.push(p)});
  const result=await response;if(!responseOnly)await Promise.all(tasks);return result;
 }};
}

test('upgrading keeps visited media by published content and evicts changed or retired assets',async()=>{
 const stores=new Map(),hull='assets/models/ships/torsas.glb.gz',song='assets/audio/score/song.mp3',old='art/locations/old.webp';
 const first=workerFixture(undefined,{[hull]:'one',[song]:'two',[old]:'three'},stores);
 first.online(true);
 for(const path of [hull,song,old]) await first.fetch(path,'cors');
 const second=workerFixture(undefined,{[hull]:'one',[song]:'new'},stores);
 await second.event('activate');
 assert.equal(await (await second.fetch(hull,'cors')).text(),'network asset');
 assert.equal(second.requests.length,0,'unchanged hull works offline after the upgrade');
 assert.equal((await second.fetch(song,'cors')).ok,false,'superseded song cannot answer offline');
 assert.equal((await second.fetch(old,'cors')).ok,false);
 assert.equal(stores.get('wws-media-v1:/voidrunner/').size,1);
 second.online(true);
 second.respondWith(new Response('new song'));
 assert.equal(await (await second.fetch(song,'cors')).text(),'new song');
});

test('an update keeps heard dialogue by speaker and language and only reachable lazy chunks',async()=>{
 const stores=new Map(),base='https://example.test/voidrunner/';
 const voice='assets/audio/voice/',de=voice+'de/paul/charting.sos.mp3',en=voice+'en/paul/charting.sos.mp3';
 const other=voice+'de/rin/mining.mp3',long=voice+'de/paul/briefing.mp3',retired=voice+'en/outlaw/greeting.mp3';
 const chunk='src/game/market-ABCDEF01.js',old='src/game/chunk-12345678.js';
 const first=workerFixture(base,{[chunk]:null,[old]:null,[long]:'own'},stores,{},
    {'de/paul':'v1','en/paul':'en1','de/rin':'rin1','en/outlaw':'out'});
 first.online(true);
 for(const path of [de,en,other,long,retired,chunk,old]) await first.fetch(path,'cors');
 assert.equal(first.requests[0],base+de+'?asset=v1');
 assert.equal(first.requests[3],base+long+'?asset=own');
 assert.equal(first.requests[5],base+chunk);
 const second=workerFixture(base,{[chunk]:null,[long]:'own'},stores,{},
    {'de/paul':'v2','en/paul':'en1','de/rin':'rin1'});
 await second.event('activate');
 assert.equal(second.requests.length,0);
 for(const path of [en,other,long,chunk]) assert.equal(await (await second.fetch(path,'cors')).text(),'network asset');
 assert.equal(second.requests.length,0,'unchanged lines and modules work offline');
 assert.equal(stores.get('wws-media-v1:/voidrunner/').size,4);
 for(const path of [de,retired,old]) assert.equal((await second.fetch(path,'cors')).ok,false);
 second.online(true);
 second.respondWith(new Response('new dialogue'));
 assert.equal(await (await second.fetch(de,'cors')).text(),'new dialogue');
 assert.equal(second.requests.at(-1),base+de+'?asset=v2');
});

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
 const w=workerFixture();w.online(true);await w.event('install');
 assert.equal(w.requests.length,0,'A first visit claims the page before downloading the offline shell');
 await w.event('activate');w.online(false);
 assert.deepEqual(w.claims,[0]);
 for(const path of ['./art/locations/simplified/helix-hd-v1.webp','./art/locations/simplified/bar-helix-hd-v1.webp','./art/locations/simplified/market-helix-hd-v1.webp','./art/portraits/simplified/mara-vek-hd-v2.webp','./art/portraits/simplified/rin-vek-hd-v1.webp','./assets/models/ships/wayfarer.glb']){
  await access(new URL('../../'+path.slice(2),import.meta.url));assert.equal(await(await w.fetch(path,'no-cors')).text(),'network asset',path);
 }
});

test('an existing worker remains in control until its replacement has the complete shell',async()=>{
 const w=workerFixture();
 w.self.registration={active:{scriptURL:w.self.location.href}};
 await assert.rejects(w.event('install'),/offline/);
 assert.deepEqual(w.claims,[]);
 w.online(true);await w.event('install');
 const staged=w.requests.length;
 assert.ok(await w.cache.match('./index.html'));
 await w.event('activate');
 assert.deepEqual(w.claims,[staged]);
 assert.equal(w.requests.length,staged,'An upgrade never downloads its shell twice');
});

test('upgrades reuse only verified shell bytes and keep the live cache through rollback',async()=>{
 const stores=new Map(), previous=workerFixture(undefined,{},stores);
 const keep='./art/sky/pale-rings.webp', changed='./src/style.css', missing='./art/sky/wild-wild-space.webp';
 await previous.cache.put(keep,new Response('same artwork'));
 await previous.cache.put(changed,new Response('old css'));
 const name=[...stores.keys()][0];
 stores.set('voidrunner-old',stores.get(name));stores.delete(name);
 const revision=s=>createHash('sha256').update(s).digest('hex').slice(0,32);
 const w=workerFixture(undefined,{},stores,{[keep]:revision('same artwork'),[changed]:revision('new css'),[missing]:revision('lost')});
 w.self.registration={active:{scriptURL:w.self.location.href}};
 await assert.rejects(w.event('install'),/offline/);
 assert.equal(await (await previous.cache.match(changed)).text(),'old css');
 w.online(true);w.respondWith(new Response('new css'));await w.event('install');
 assert.equal(w.requests.some(url=>url.includes('pale-rings.webp')),false);
 assert.ok(w.requests.some(url=>url.includes('/src/style.css?release=')));
 assert.ok(w.requests.some(url=>url.includes('/art/sky/wild-wild-space.webp?release=')));
 assert.equal(await (await w.cache.match(keep)).text(),'same artwork');
 assert.equal(await (await w.cache.match(changed)).text(),'new css');
 assert.ok(stores.has('voidrunner-old'));await w.event('activate');
 assert.ok(!stores.has('voidrunner-old'));
});

test('a stale HTTP cache is bypassed before saving the first offline shell',async()=>{
 const revision=s=>createHash('sha256').update(s).digest('hex').slice(0,32);
 const w=workerFixture(undefined,{},new Map(),{
    './src/style.css':revision('updated css'),'./art/sky/pale-rings.webp':revision('network asset'),
 });
 w.online(true);await w.event('install');await w.event('activate');
 const requests=path=>w.requests.map((url,i)=>[url,w.modes[i]]).filter(([url])=>url.includes(path));
 assert.deepEqual(requests('style.css').map(pair=>pair[1]),['force-cache','reload']);
 assert.deepEqual(requests('pale-rings.webp').map(pair=>pair[1]),['force-cache']);
});

test('flight caches the prop modules and packed models on first use',async()=>{
 const w=workerFixture();w.online(true);await w.event('install');await w.event('activate');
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
 const w=workerFixture();w.online(true);w.contentType('text/html');await w.event('install');await w.event('activate');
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

test('first-visit immutable chunks reuse the HTTP cache while mutable code stays release-specific', async () => {
 const w=workerFixture();
 w.online(true);
 w.contentType('text/javascript');
 for(const path of ['./src/game/shipPreview-3B5DPA6J.js','./assets/models/shared/'+'b'.repeat(64)+'.webp']){
  await w.fetch(path,'cors');
  assert.equal(w.requests.at(-1),new URL(path,'https://example.test/voidrunner/').href);
  assert.equal(w.modes.at(-1),'force-cache');
  assert.ok(await w.cache.match(path));
 }
 await w.fetch('./src/game/gameUpdates.js','cors');
 assert.ok(new URL(w.requests.at(-1)).searchParams.has('release'));
 assert.equal(w.modes.at(-1),'no-cache');
});

test('an optional ship missing offline returns a temporary miss and can be loaded on reconnect',async()=>{
 const w=workerFixture(),file='./assets/models/ships/speedster.glb.gz';
 const offline=await w.fetch(file,'cors');
 assert.equal(offline.status,503);
 assert.equal(offline.headers.get('cache-control'),'no-store');
 w.online(true);
 assert.equal(await (await w.fetch(file,'cors')).text(),'network asset');
 w.online(false);
 assert.equal(await (await w.fetch(file,'cors')).text(),'network asset');
});

test('collision downloads and offline keys follow the exact revision in the active release',async()=>{
 const stores=new Map(),file='assets/collision/fleet.bin.gz';
 const first=workerFixture(undefined,{[file]:'fleet1'},stores);
 first.online(true);
 await first.fetch(file,'cors');
 assert.equal(new URL(first.requests[0]).searchParams.get('asset'),'fleet1');
 const same=workerFixture(undefined,{[file]:'fleet1'},stores);
 await same.event('activate');
 assert.equal((await same.fetch(file,'cors')).ok,true);
 assert.equal(same.requests.length,0);
 const next=workerFixture(undefined,{[file]:'fleet2'},stores);
 await next.event('activate');
 assert.equal((await next.fetch(file,'cors')).ok,false);
 next.online(true);
 assert.equal((await next.fetch(file,'cors')).ok,true);
 assert.equal(new URL(next.requests.at(-1)).searchParams.get('asset'),'fleet2');
});

test('first claim retains only cached, release-matching flight resources from this game',async()=>{
 const base='https://example.test/voidrunner/',file='assets/collision/fleet.bin.gz',changed='assets/collision/wrecks.bin.gz';
 const revision=createHash('sha256').update('network asset').digest('hex').slice(0,32);
 const w=workerFixture(base,{[file]:revision,[changed]:'different'});
 const code='src/game/chunk-ABC12345.js';
 w.online(true);
 let done;
 w.handlers.get('message')({data:{type:'retain-startup',urls:[
  base+file,base+file,base+changed,base+code,base+'src/main.js','https://other.invalid/'+code,
  'https://example.test/another/'+code,base+'assets/models/unknown.glb'
 ]},waitUntil:promise=>{done=promise;}});
 await done;
 assert.deepEqual(w.modes,['only-if-cached','only-if-cached','only-if-cached']);
 w.online(false);
 assert.equal(await (await w.fetch(file,'cors')).text(),'network asset');
 assert.equal(await (await w.fetch(code,'cors')).text(),'network asset');
 assert.equal(w.requests.length,3);
 assert.equal((await w.fetch(changed,'cors')).ok,false);
});

test('local source edits replace cached code and styles, including for the next offline visit',async()=>{
  for(const scope of ['http://127.0.0.1:4327/','http://localhost:4192/','http://[::1]:4192/']){
    const w=workerFixture(scope);
    for(const file of ['src/main.js','src/game/ui.js','src/style.css']){
      await w.cache.put(file,new Response('old'));
      w.online(true);
      w.respondWith(new Response('edited'));
      assert.equal(await (await w.fetch(file,'cors')).text(),'edited');
      assert.equal(w.modes.at(-1),'no-cache');
      w.online(false);
      assert.equal(await (await w.fetch(file,'cors')).text(),'edited');
    }
    await w.cache.put('vendor/three.module.min.js',new Response('vendor'));
    w.online(true);
    assert.equal(await (await w.fetch('vendor/three.module.min.js','cors')).text(),'vendor');
  }
});

test('release code stays cache-first on both Pages and a local packaged preview',async()=>{
  for(const w of [workerFixture(),workerFixture('http://127.0.0.1:4327/',{},new Map(),{'./src/style.css':'revision'})]){
    await w.cache.put('src/game/ui.js',new Response('release'));
    w.online(true);
    assert.equal(await (await w.fetch('src/game/ui.js','cors')).text(),'release');
    assert.equal(w.requests.length,0);
  }
});
