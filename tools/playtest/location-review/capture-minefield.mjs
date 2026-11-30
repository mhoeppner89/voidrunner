import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
const out=resolve('output/minefield/blockout');
await mkdir(out,{recursive:true});
process.chdir(tmpdir());
const browser=await chromium.launch({executablePath:process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--disable-gpu','--enable-unsafe-swiftshader']});
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    const errors=[];
    page.setDefaultTimeout(150000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error' && m.text().includes('Shader Error'))errors.push(m.text());});
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__,null,{timeout:150000});
    await page.evaluate(async()=>{
        await __VOID_PRIVATEER__.startArena('open','free-flight');
        const s=__VOID_PRIVATEER__.getRuntime();cancelAnimationFrame(s.frameId);
        s.audio.setVolumes(0,0);
        const {makeCamera}=await import('/tools/playtest/location-review/minefield.js');
        window.pose=await makeCamera(s);
    });
    for(const [name,from,to,steps] of [['approach','approach','intersection',0],['lane','lane','cross',45],['chain','chain','chain',187],['lure','lure','escape',138]]){
        if(process.env.VR_VIEWS && !process.env.VR_VIEWS.split(',').includes(name))continue;
        const result=await page.evaluate(async({from,to,steps})=>{
            const s=__VOID_PRIVATEER__.getRuntime();
            pose(from);await s.renderer.chartedSurfacesReady;
            await Promise.all(s.renderer.glbShipLoading.values());
            for(let i=1;i<=steps;i++){
                s.updateSimulation(1/60,{});
                // Follow the same eased path as the review player.
                const t=i/720;pose(from,to,t*t*(3-2*t),i===steps);
            }
            return {site:s.activeInstanceId,...s.minefield.stats};
        },{from,to,steps});
        console.log(name,result);
        await page.screenshot({path:resolve(out,name+'.png')});
    }
    const layout=await page.evaluate(async()=>{
        const {mines,fixtures}=await import('/src/game/locations/minefieldLayout.js');
        const {LOCATIONS}=await import('/src/game/data.js');
        const s=__VOID_PRIVATEER__.getRuntime(),c=LOCATIONS['wardline-minefield'].position;
        return {mines,fixtures,entries:s.arenaStage.entries.slice(0,4).map(e=>e.position.map((n,i)=>n-c[i]))};
    });
    const chart=await browser.newPage({viewport:{width:1000,height:780},deviceScaleFactor:1});
    await chart.setContent('<canvas width="1000" height="780" style="position:fixed;inset:0"></canvas>');
    await chart.evaluate(({mines,fixtures,entries})=>{
        const g=document.querySelector('canvas').getContext('2d');
        const x=n=>400+n*.174,z=n=>400+n*.174;
        g.fillStyle='#111d25';g.fillRect(0,0,1000,780);
        g.fillStyle='#142e32';g.fillRect(x(-116),z(-1940),232*.174,3880*.174);g.fillRect(x(-1280),z(-116),2560*.174,232*.174);
        g.fillStyle='#ef775d';for(const [a,,b] of mines){g.beginPath();g.arc(x(a),z(b),2.6,0,2*Math.PI);g.fill();}
        for(const f of fixtures){g.fillStyle=f.lit?'#8fdfb6':'#9a9e9a';const [a,,b]=f.local,[w,,h]=f.size;g.fillRect(x(a-w/2),z(b-h/2),Math.max(2,w*.174),Math.max(2,h*.174));}
        g.strokeStyle='#bdd7ef';g.setLineDash([6,4]);g.beginPath();g.moveTo(x(0),z(1990));g.lineTo(x(0),z(790));g.stroke();
        function marker(a,b,n,col){
            g.fillStyle=col;g.beginPath();g.arc(x(a),z(b),7,0,Math.PI*2);g.fill();
            g.fillStyle='#101d25';g.font='bold 10px sans-serif';g.textAlign='center';g.fillText(n,x(a),z(b)+3.5);g.textAlign='left';
        }
        marker(0,790,'P','#b7d9ed');entries.forEach(([a,,b],i)=>marker(a,b,i+1,'#f3c477'));
        g.fillStyle='#e7e5d6';g.font='bold 28px sans-serif';g.fillText('Wardline Minefield',40,45);
        g.font='16px sans-serif';g.fillStyle='#9fb7b8';g.fillText('Plan view · 240 mines · north is −Z',40,71);
        const notes=['P   Pilot drop','1   North sweep','2   North sweep, high','3   Cross lane','4   Above the pickets'];
        g.font='20px sans-serif';g.fillStyle='#edcf9f';notes.forEach((v,i)=>g.fillText(v,700,245+i*34));
        g.font='15px sans-serif';g.fillStyle='#9bdfbe';g.fillText('Green   Cleared lanes and lamps',700,470);
        g.fillStyle='#ee8c78';g.fillText('Red       Live tether clusters',700,498);
        g.fillStyle='#c2c3b9';g.fillText('Gray     Picket hulks and buoys',700,526);
        g.fillStyle='#b7d9ed';g.fillText('Dash    1,200-unit fly-in',700,554);
    },layout);
    await chart.screenshot({path:resolve(out,'layout.png')});
    if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
