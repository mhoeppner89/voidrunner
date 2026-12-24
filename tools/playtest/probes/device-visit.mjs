// FLIGHT_CHECK=1 VISIT=1 SCENES=open node tools/playtest/probes/device-scenes.mjs
// Measure the actual Helix rooms, including the first draw, repeat visits, and
// the transition to live career flight. Use the same isolated save as flight.
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {observeLaunch} from './device-launch.mjs';

async function visit(key,selector,delay) {
    const rt=__VOID_PRIVATEER__.getRuntime(), live=()=>rt.ui.helixRoom;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const at=()=>performance.now();
    const start=at(), begins=rt.ui.dockTerminal;
    const room=live();
    if(!room)throw Error('Missing 3D dock '+deviceProbe.lastError);
    const ready=room.rooms.has(key);
    const draws=[],gaps=[];
    const render=room.renderer.render;
    room.renderer.render=function(scene,...args){
        const t=at();
        const result=render.call(this,scene,...args);
        if(scene===room.stage) draws.push([t-start,at()-t,this.info.render.calls,this.info.render.triangles]);
        return result;
    };
    try{
        let last=start;
        if(selector){
            const button=[...document.querySelectorAll(selector)].find(e=>e.getClientRects().length);
            if(!button)throw Error('Missing destination '+selector+' in '+begins);
            const b=button.getBoundingClientRect();
            const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
            if(!button.contains(top))throw Error('Blocked '+selector+' by '+top?.outerHTML.slice(0,120));
            button.click();
        }
        let visible;
        do{
            await frame();
            const now=at();gaps.push(now-last);last=now;
            if(document.hidden||deviceProbe.frameError||room.renderer.getContext().isContextLost())
                throw Error('Interrupted visit '+key+' '+deviceProbe.frameError);
            if(!visible && live()?.roomKey===key && room.scene.classList.contains('helix-live'))visible=now;
            if(!visible&&now-start>10000)throw Error('Room never opened '+key+' from '+begins);
        }while(!visible||last-visible<delay);
        const info=room.renderer.info;
        return {key,ready,firstFrame:visible-start,longest:Math.max(...gaps),stalls:gaps.filter(d=>d>50),draws,
            size:[room.canvas.width,room.canvas.height],resources:{...info.memory,programs:info.programs.length},
            rooms:room.rooms.size,pending:room.pending.size,errors:deviceProbe.lastError};
    }finally{room.renderer.render=render;}
}

export async function runVisit({device,name,url,prepare,task,runDir,revision}){
    const file=join(runDir,name+'-visit');
    await prepare(device,name,'concourse',url);
    const report={name,revision,rooms:[]};
    const port='[data-ui-command="dock-concourse"]';
    for(const [key,selector,delay] of [
        ['concourse',null,4000],['bar','.concourse-pointer-bar'],['concourse',port],
        ['market','.concourse-pointer-market'],['concourse',port],['bar','.concourse-pointer-bar'],
        ['concourse',port],['market','.concourse-pointer-market'],['concourse',port]
    ]){
        const row=await task(device,visit,key,selector,delay??1150);
        console.log(name,key,'first',row.firstFrame,'worst',row.longest,'stalls',row.stalls.length,row.resources);
        if(report.rooms.length<4)await writeFile(file+'-'+key+'.png',await device.shot());
        report.rooms.push(row);
        await writeFile(file+'.json',JSON.stringify(report));
    }
    for(const point of ['equipment','shipyard']){
        await task(device,async point=>{
            const nav=document.querySelector('#dock-directory');
            if(!nav || nav.getClientRects().length)throw Error('Station directory starts open or missing');
            document.querySelector('.dock-directory-key').click();
            if(!nav.getClientRects().length)throw Error('Station directory failed to open');
            nav.querySelector('[data-dock-jump="market:'+point+'"]').click();
            const end=performance.now()+12000;
            const wait=ms=>new Promise(r=>setTimeout(r,ms));
            while(!document.querySelector('#market-point-content canvas')){
                if(performance.now()>end)throw Error('Preview missing '+point+' '+deviceProbe.lastError);
                await wait(100);
            }
            await wait(2200);
            if(document.querySelector('#dock-directory')?.getClientRects().length)throw Error('Directory stayed open');
        },point);
        await writeFile(file+'-'+point+'.png',await device.shot());
        await task(device,async()=>{
            document.querySelector('[data-ui-command="market-overview"]').click();
            const end=performance.now()+10000;
            while(!document.querySelector('.market-scene.helix-live')){
                if(performance.now()>end)throw Error('Market did not resume');
                await new Promise(r=>setTimeout(r,80));
            }
        });
        await task(device,visit,'concourse',port,600);
    }
    report.launch=await task(device,observeLaunch,false,true);
    console.log(name,'flight',report.launch.latency,'gaps',report.launch.gaps.length);
    await writeFile(file+'.json',JSON.stringify(report));
    await writeFile(file+'-departure.png',await device.shot());
}
