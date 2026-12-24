// Optional Android participant for the static-site match. USB serves only the
// page and DevTools. WebRTC still has to find a route across the real network.
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

const adb=(...args)=>execFileSync(process.env.ADB || 'adb',[
    ...(process.env.ADB_SERIAL?['-s',process.env.ADB_SERIAL]:[]),...args,
],{encoding:'utf8',timeout:15000}).trim();

export async function connectPixel(base){
    const origin=new URL(base);
    if(origin.protocol!=='http:' || origin.hostname!=='127.0.0.1' || !origin.port)
        throw Error('Use an isolated http://127.0.0.1:PORT/ test build for VR_PIXEL');
    const model=adb('shell','getprop','ro.product.model');
    if(!model.startsWith('Pixel '))throw Error('Select the Pixel with ADB_SERIAL');
    if(/deviceLocked=1/.test(adb('shell','dumpsys','trust').split('Enabled agents:')[0]))
        throw Error('Please unlock the Pixel');

    const cleanup=[];
    const interrupt=async()=>{await close();process.exit(1);};
    async function close(){
        process.off('SIGINT',interrupt);
        process.off('SIGTERM',interrupt);
        while(cleanup.length){
            try{await cleanup.pop()();}
            catch(error){console.error('Pixel cleanup failed',error.message);process.exitCode=1;}
        }
    }
    process.once('SIGINT',interrupt);
    process.once('SIGTERM',interrupt);
    try{
        for(const [ns,key,next] of [['system','accelerometer_rotation','0'],['system','user_rotation','1'],
            ['global','stay_on_while_plugged_in','7']]){
            const old=adb('shell','settings','get',ns,key);
            if(old===next)continue;
            cleanup.push(()=>adb('shell','settings',old==='null'?'delete':'put',ns,key,...(old==='null'?[]:[old])));
            adb('shell','settings','put',ns,key,next);
        }
        const port='tcp:'+origin.port;
        const cdpPort=adb('forward','tcp:0','localabstract:chrome_devtools_remote');
        cleanup.push(()=>adb('forward','--remove','tcp:'+cdpPort));
        adb('reverse','--no-rebind',port,port);
        cleanup.push(()=>adb('reverse','--remove',port));

        const url=new URL('favicon.svg?probe='+randomUUID(),base.endsWith('/')?base:base+'/').href;
        adb('shell','am','start','-a','android.intent.action.VIEW','-d',url,'com.android.chrome');
        const cdp='http://127.0.0.1:'+cdpPort;
        const list=async()=> (await fetch(cdp+'/json/list',{signal:AbortSignal.timeout(3000)})).json();
        let tab;
        for(let i=0;i<80 && !tab;i++){
            await delay(200);
            tab=(await list().catch(()=>[])).find(t=>t.url===url);
        }
        if(!tab)throw Error('Pixel Chrome did not open the test tab');
        cleanup.push(async()=>{
            if((await list()).some(t=>t.id===tab.id && t.url.startsWith(origin.origin+'/')))
                await fetch(cdp+'/json/close/'+tab.id);
        });
        const browser=await chromium.connectOverCDP(cdp,{timeout:15000});
        cleanup.push(()=>browser.close());
        const page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url()===url);
        if(!page)throw Error('Missing Pixel test tab');
        await page.bringToFront();
        const session=await page.context().newCDPSession(page);
        const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{
            type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}],
        });
        return {page,close,touch,model};
    }catch(error){await close();throw error;}
}
