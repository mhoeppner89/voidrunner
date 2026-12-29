// Talk only to the probe tab. Browser-wide Playwright attachment can wait
// forever on unrelated Android tabs discarded under memory pressure.
export async function connectPixelTab(cdp,url,cleanup,wake,waitFor){
    const target=await waitFor(async()=>{
        const list=await (await fetch(cdp+'/json/list',{signal:AbortSignal.timeout(5000)})).json();
        return list.find(t=>t.type==='page'&&t.url===url);
    },'Pixel test tab');
    const ws=new WebSocket(target.webSocketDebuggerUrl);
    const pending=new Map();
    let serial=0;
    function fail(){
        for(const job of pending.values())job.reject(Error('Pixel session closed'));
        pending.clear();
    }
    cleanup.push(async()=>{
        ws.close();
        const tabs=await (await fetch(cdp+'/json/list')).json();
        if(tabs.some(t=>t.id===target.id&&t.url.startsWith(url)))await fetch(cdp+'/json/close/'+target.id);
    });
    ws.onclose=fail;
    ws.onmessage=({data})=>{
        const {id,error,result,method}=JSON.parse(data);
        if(method==='Inspector.targetCrashed')return fail();
        const job=pending.get(id);
        if(!job)return;
        pending.delete(id);
        if(error)job.reject(Error(error.message));else job.resolve(result);
    };
    await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=()=>reject(Error('Pixel tab connection failed'));});
    async function send(method,params={}){
        const id=++serial;
        let timer;
        try{
            return await new Promise((resolve,reject)=>{
                pending.set(id,{resolve,reject});
                timer=setTimeout(()=>reject(Error('Pixel session timed out: '+method)),30000);
                ws.send(JSON.stringify({id,method,params}));
            });
        }finally{clearTimeout(timer);pending.delete(id);}
    }
    async function evaluate(fn,...args){
        const {result,exceptionDetails}=await send('Runtime.evaluate',{
            expression:'('+fn+')(...'+JSON.stringify(args)+')',returnByValue:true,awaitPromise:true});
        if(exceptionDetails)throw Error(exceptionDetails.exception?.description??exceptionDetails.text);
        return result.value;
    }
    await send('Page.bringToFront');
    await send('Network.enable');
    await send('Network.setCacheDisabled',{cacheDisabled:true});
    await send('Network.setBypassServiceWorker',{bypass:true});
    return {wake,eval:evaluate,async go(next){
        await evaluate(()=>{window.leavingProbePage=true;});
        const result=await send('Page.navigate',{url:next});
        if(result.errorText)throw Error(result.errorText);
        await waitFor(()=>evaluate(u=>!window.leavingProbePage&&location.href===u&&
            document.readyState!=='loading'&&!!window.deviceProbe,next).catch(e=>{
            if(!/context|navigat/i.test(e.message))throw e;return false;
        }),'Android navigation');
        if(process.env.FULL_PIXEL==='1'){
            // A navigation leaves the previous document's fullscreen session.
            // Enter again with user activation and wait for Chrome's bars to exit.
            const {exceptionDetails}=await send('Runtime.evaluate',{
                expression:'document.documentElement.requestFullscreen()',userGesture:true,awaitPromise:true});
            if(exceptionDetails)throw Error('Pixel fullscreen: '+(exceptionDetails.exception?.description??exceptionDetails.text));
            await waitFor(()=>evaluate(()=>!!document.fullscreenElement && !document.hidden &&
                innerWidth>innerHeight && Math.abs(innerHeight-Math.min(screen.width,screen.height))<=1),
                'landscape Pixel fullscreen',5000);
        }
    },shot:async()=>Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64')};
}
