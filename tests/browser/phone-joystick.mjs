import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const base=process.env.VR_BASE_URL??'http://127.0.0.1:4192',out='output/phone-joystick';await mkdir(out,{recursive:true});
for(const [name,engine,device] of [['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]}:{})});
 try{
  const context=await browser.newContext({...device,serviceWorkers:'block'});
  await context.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,steering:'tilt'}));window.motionPermissionsRequested=0;Object.defineProperty(window,'DeviceOrientationEvent',{configurable:true,value:class extends Event{static requestPermission(){window.motionPermissionsRequested++;return Promise.resolve('granted');}}});const A=window.AudioContext??window.webkitAudioContext;if(A)A.prototype.resume=async function(){await this.suspend();};});
  const page=await context.newPage();page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}/game.html?startup-probe=1`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
  await page.evaluate(()=>void __VOID_PRIVATEER__.newGame());await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
  await page.evaluate(async()=>{const r=__VOID_PRIVATEER__.getRuntime();r.audio.setVolumes(0,0);r.ui.hideStory();r.skipTutorial();await r.launch();});
  // Let the real departure ticks uncover the cockpit before freezing the test.
  await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().departureHandoff&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
  await page.evaluate(()=>cancelAnimationFrame(__VOID_PRIVATEER__.getRuntime().frameId));
  const stick=page.locator('[data-touch-stick]'),throttle=page.locator('[data-touch-throttle]');assert.ok(await stick.isVisible());assert.ok(await throttle.isVisible());
  const initial=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();window.dispatchEvent(new Event('deviceorientation'));return{settings:r.save.settings.steering,active:r.input.tiltActive,permission:window.motionPermissionsRequested};});
  assert.deepEqual(initial,{settings:'stick',active:false,permission:0});
  // The previous 130% targets are now the default. Only the gesture pads
  // need space between the touch surface and the edge of the display.
  await page.screenshot({path:out+'/'+name+'-default.png',scale:'css'});
  const keySizes=await page.evaluate(()=>{
    const ui=__VOID_PRIVATEER__.getRuntime().ui;
    return [1,1.3].map(scale=>{
      ui.setTouchScale(scale);ui.cockpitArtwork.relayout();
      return ['.touch-boost-right','#touch-fire','#touch-missile','#touch-launcher-cycle'].map(sel=>{
        const el=document.querySelector(sel),b=el.getBoundingClientRect();
        const hit=[5,b.width-5].every(dx=>[5,b.height-5].every(dy=>el.contains(document.elementFromPoint(b.x+dx,b.y+dy))));
        const style=getComputedStyle(el);
        const faceWidth=b.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
        const faceHeight=b.height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
        return {sel,width:b.width,height:b.height,inset:innerWidth-b.right,hit,faceWidth,faceHeight,clip:style.backgroundClip};
      });
    });
  });
  for(const [i,b] of keySizes[1].entries()){
    assert.ok(b.width>keySizes[0][i].width && b.height>=keySizes[0][i].height,JSON.stringify(keySizes));
    const base=keySizes[0][i],keyWidth=Math.min(78,page.viewportSize().width*.0925);
    assert.ok(Math.abs(base.width-(base.sel==='#touch-fire'?2*keyWidth+4:keyWidth))<.1 && base.height>=52,JSON.stringify(base));
    for(const size of [base,b]){
      assert.ok(size.hit,JSON.stringify(size));
      if(size.sel!=='#touch-launcher-cycle')assert.ok(Math.abs(size.inset)<1,JSON.stringify(size));
    }
    assert.ok(b.clip==='content-box' && b.width-b.faceWidth>=12,JSON.stringify(b));
    for(const dim of ['faceWidth','faceHeight'])assert.ok(Math.abs(b[dim]-keySizes[0][i][dim])<.1,JSON.stringify(keySizes));
  }
  const box=await stick.boundingBox(),screen=page.viewportSize();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=screen.width&&box.y+box.height<=screen.height,JSON.stringify(box));
  const x=box.x+box.width/2,y=box.y+box.height/2;
  const cdp=engine===chromium?await context.newCDPSession(page):undefined;
  if(cdp){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+box.width*.34,y:y-box.height*.28,id:1}]});}
  else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+box.width*.34,y-box.height*.28);}
  const steering=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),a=r.input.getActions(),before=[...r.save.player.rotation];for(let i=0;i<12;i++)r.updatePlayer(1/60,a);return {yaw:a.yaw,pitch:a.pitch,turned:before.some((v,i)=>Math.abs(v-r.save.player.rotation[i])>1e-5)};});assert.ok(steering.yaw>.3&&steering.pitch<-.3&&steering.turned,JSON.stringify(steering));
  await page.screenshot({path:`${out}/${name}-steering.png`});
  if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();
  // Drive the real throttle while the flight clock is frozen. Chrome gets
  // hardware-style touch events, WebKit uses its captured mouse pointer.
  const pad=await throttle.boundingBox(),fire=await page.locator('#touch-fire').boundingBox();
  const boost=await page.locator('.touch-boost-right').boundingBox();
  const monitor=await page.locator('.cockpit-screen-target').boundingBox();
  assert.ok(pad.x>=monitor.x+monitor.width && pad.width>64 && pad.y+pad.height<=screen.height,JSON.stringify({pad,monitor}));
  assert.ok(box.x<1 && Math.abs(screen.width-pad.x-pad.width)<1,JSON.stringify({box,pad,screen}));
  const corners=await page.evaluate(()=>[...document.querySelectorAll('[data-touch-stick],[data-touch-throttle]')].map(el=>{
    const b=el.getBoundingClientRect();
    return [b.left+2,b.right-2].every(x=>[b.top+2,innerHeight-2].every(y=>el.contains(document.elementFromPoint(x,y))));
  }));
  assert.deepEqual(corners,[true,true]);
  assert.ok(fire.y+fire.height<pad.y && boost.y>0);
  assert.equal(await page.locator('#touch-coast,.painted-throttle-rail').count(),0);
  await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime();
    document.querySelector('.flight-guide')?.remove();
    r.ui.showTouchGuide();
  });
  await page.screenshot({path:out+'/'+name+'-guide.png',scale:'css'});
  await page.evaluate(()=>document.querySelector('.flight-guide')?.remove());
  const tx=pad.x+pad.width/2,ty=pad.y+pad.height*.65;
  const gesture=async(x,y,ex,ey)=>{
    if(cdp){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:2}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ex,y:ey,id:2}]});
    }else{
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(ex,ey);
    }
    const result=await page.evaluate(()=>{
      const r=__VOID_PRIVATEER__.getRuntime(),a=r.input.getActions();
      r.handleActions(a);
      return {thrust:r.save.player.throttle,coast:r.coasting,fire:a.fire,boost:a.afterburner,missile:a.missile,yaw:a.yaw};
    });
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.mouse.up();
    return result;
  };
  const travel=Math.max(32,Math.min(70,pad.height*.5));
  // Start inside the strips that used to ignore the pilot's thumbs.
  const turn=await gesture(6,screen.height-7,38,screen.height-7);
  assert.ok(turn.yaw>.98 && !turn.fire,JSON.stringify(turn));
  await page.evaluate(()=>{__VOID_PRIVATEER__.getRuntime().save.player.throttle=0;});
  const accelerate=await gesture(screen.width-7,screen.height-7,screen.width-7,screen.height-8-Math.ceil(travel));
  assert.ok(accelerate.thrust===1 && !accelerate.coast && !accelerate.missile,JSON.stringify(accelerate));
  await page.evaluate(()=>{__VOID_PRIVATEER__.getRuntime().save.player.throttle=.25;});
  const mid=await gesture(tx,ty,tx,ty-travel*.5);
  assert.ok(Math.abs(mid.thrust-.75)<.025,JSON.stringify(mid));
  const full=await gesture(tx,ty,tx,fire.y+fire.height/2);
  assert.ok(full.thrust===1 && !full.fire && !full.boost && !full.missile,JSON.stringify(full));
  const center=pad.y+pad.height/2;
  const idle=await gesture(tx,center,tx,center+Math.ceil(travel));
  assert.ok(idle.thrust===0 && center+Math.ceil(travel)<=screen.height-39,JSON.stringify(idle));
  const restore=await gesture(tx,center,tx,center-Math.ceil(travel));
  assert.equal(restore.thrust,1);
  // Start in transparent padding, well outside the painted FIRE switch.
  const outer=await gesture(fire.x+5,fire.y+fire.height/2,fire.x+6,fire.y+fire.height/2);
  assert.ok(outer.fire && !outer.boost && !outer.missile,JSON.stringify(outer));
  const power=await gesture(boost.x+boost.width/2,fire.y+fire.height/2,boost.x+boost.width/2,boost.y+boost.height/2);
  assert.ok(power.fire && power.boost,JSON.stringify(power));
  for(const sign of [-1,1]){
    const coast=await gesture(tx,ty,tx+22*sign,ty);
    assert.ok(coast.coast && coast.thrust===0 && !coast.fire,JSON.stringify(coast));
    const resume=await gesture(tx,ty,tx,ty-35);
    assert.ok(!resume.coast && resume.thrust>0,JSON.stringify(resume));
  }
  await page.screenshot({path:out+'/'+name+'-glove.png',scale:'css'});
  // A fast missile tap may begin and end between two input samples.
  const key=await page.locator('#touch-missile').boundingBox();
  const mx=key.x+key.width/2,my=key.y+key.height/2;
  const sampleMissile=()=>page.evaluate(()=>{
    const input=__VOID_PRIVATEER__.getRuntime().input,a=input.getActions();
    return [a.touchMissile,a.missile,input.getActions().missile,a.fire];
  });
  await sampleMissile();
  for(const [tx,ty] of [[mx,my],[key.x+4,my],[screen.width-1,my],[mx,key.y+key.height+4],[mx,key.y-3]]){
    await page.touchscreen.tap(tx,ty);
    assert.deepEqual(await sampleMissile(),[true,true,false,false],name+' missile tap at '+[tx,ty]);
  }
  if(cdp){
    const gun={x:fire.x+fire.width/2,y:fire.y+fire.height/2,id:1};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gun]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gun,{x:mx,y:my,id:2}]});
    assert.deepEqual(await sampleMissile(),[true,true,false,true]);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.deepEqual(await sampleMissile(),[false,false,false,false]);
  }
  // The disabled single-rack selector is also the pilot's live ammo counter.
  const switches=await page.evaluate(async()=>{
    const u=__VOID_PRIVATEER__.getRuntime().ui;
    const missile=document.querySelector('#touch-missile'),rack=document.querySelector('#touch-launcher-cycle');
    const src=getComputedStyle(missile).backgroundImage.match(/^url\(["']?([^"']+)["']?\)$/)?.[1];
    if(!src)throw Error('Missing cockpit switch art');
    const image=new Image();image.src=src;await image.decode();
    const model=u.lastHud;
    u.lastHud={...model,launcher:{current:4,capacity:4,count:1,shortCode:'SKR'}};
    u.updateWeaponButtons('ship');
    const loaded=getComputedStyle(missile).backgroundPosition;
    u.lastHud.launcher.ready=true;u.updateWeaponButtons('ship');
    if(!missile.classList.contains('is-ready'))throw Error('Missing missile ready light');
    u.lastHud.launcher.ready=false;u.updateWeaponButtons('ship');
    if(missile.classList.contains('is-ready'))throw Error('Stale missile ready light');
    const readable=rack.disabled && getComputedStyle(rack).opacity==='1' && rack.querySelector('b').textContent==='4';
    u.lastHud.launcher.current=0;
    u.updateWeaponButtons('ship');
    const spent=getComputedStyle(missile).backgroundPosition!==loaded;
    u.updateWeaponButtons('asteroid','combat',{phase:'recalling',action:{ok:false}});
    const label=missile.querySelector('.touch-utility-label');
    const fits=label.offsetWidth>0 && label.offsetWidth<=missile.clientWidth;
    u.lastHud=model;u.updateWeaponButtons(model.target);
    return {readable,spent,fits};
  });
  assert.deepEqual(switches,{readable:true,spent:true,fits:true});
  const back=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),input=r.input;
    if(typeof window.CloseWatcher!=='function')return 'unsupported';
    const historySize=history.length;
    input.flightBack.requestClose();
    r.updateFrame(r.lastFrame);
    r.updateFrame(r.lastFrame);
    if(!r.ui.isModalOpen||input.flightBack||input.getActions().pause)throw Error('Back did not pause exactly once');
    r.ui.hidePause();
    r.updateFrame(r.lastFrame);
    if(!input.flightBack||history.length!==historySize)throw Error('Resume did not restore flight Back handling');
    return 'paused';
  });
  console.log(name,'browser close request:',back);
  if(cdp){
    // Browser bars and a camera cutout can leave little space beside the monitor.
    const inset=46;
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{right:inset}});
    await page.setViewportSize({width:740,height:247});
    await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      __VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork.relayout();
    });
    const boxes=await page.evaluate(()=>['[data-touch-throttle]','.touch-boost-right','#touch-fire','#touch-missile','#touch-launcher-cycle'].map(selector=>{
      const el=document.querySelector(selector),b=el.getBoundingClientRect();
      return {selector,top:b.top,right:innerWidth-b.right,width:b.width,bottom:b.bottom,
        hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};
    }));
    for(const b of boxes)assert.ok(b.hit && b.top>=0 && b.bottom<=247 && b.right>=inset && b.width>=44,JSON.stringify(b));
    assert.ok(boxes[0].top>boxes[3].bottom);
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});
    await page.setViewportSize(screen);
  }
  if(!process.env.VR_FAST){await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().persistSave());await page.reload();await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.resume);await page.evaluate(()=>void __VOID_PRIVATEER__.resume());await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
   assert.ok(await stick.isVisible(),'joystick remains visible after reloading an in-flight save');assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.settings.steering),'stick');}
  assert.deepEqual(errors,[]);
  console.log(name,'steering, relative thrust, bidirectional coasting and fire-to-boost passed',JSON.stringify(steering));
 }finally{await browser.close();}
}
