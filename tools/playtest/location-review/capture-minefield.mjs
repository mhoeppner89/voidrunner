import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
const before=resolve('output/minefield/blockout');
const out=resolve(process.env.VR_OUTPUT_DIR??'output/minefield/art');
await mkdir(out,{recursive:true});
process.chdir(tmpdir());
const browser=await chromium.launch({executablePath:process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--use-gl=angle','--use-angle=metal']});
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
    for(const [name,from,to,steps] of [['approach','approach','intersection',0],['lane','lane','cross',45],['drift','drift','drift',36],['ambush','ambush','ambush',92],['chain','chain','chain',187],['lure','lure','escape',138],['casing','casing','casing',0],['hulk','hulk','hulk',0],['buoy','buoy','buoy',0],['ring','ring','ring',97],['ripple','ripple','ripple',189]]){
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
        const {mines,fixtures,lanes,drifters,driftStart}=await import('/src/game/locations/minefieldLayout.js');
        const {LOCATIONS}=await import('/src/game/data.js');
        const s=__VOID_PRIVATEER__.getRuntime(),c=LOCATIONS['wardline-minefield'].position;
        return {mines,fixtures,lanes,drifters,driftStart,entries:s.arenaStage.entries.slice(0,4).map(e=>e.position.map((n,i)=>n-c[i]))};
    });
    const chart=await browser.newPage({viewport:{width:1000,height:780},deviceScaleFactor:1});
    await chart.setContent('<canvas width="1000" height="780" style="position:fixed;inset:0"></canvas>');
    await chart.evaluate(({mines,fixtures,lanes,drifters,driftStart,entries})=>{
        const g=document.querySelector('canvas').getContext('2d');
        const x=n=>350+n*.174,z=n=>411+n*.174;
        g.fillStyle='#111d25';g.fillRect(0,0,1000,780);
        for(const lane of lanes){
            g.beginPath();lane.forEach(([a,,b],i)=>i?g.lineTo(x(a),z(b)):g.moveTo(x(a),z(b)));
            g.lineWidth=26;g.strokeStyle='#23433e';g.lineJoin='round';g.stroke();
        }
        g.lineWidth=1;
        const tint=h=>h>115?'#ffbf95':h< -115?'#ad657a':'#ee806e';
        for(const [a,h,b] of mines.slice(0,driftStart)){g.fillStyle=tint(h);g.beginPath();g.arc(x(a),z(b),2.6,0,2*Math.PI);g.fill();}
        for(const [a,,b,dx,dz] of drifters){
            g.strokeStyle='#7edee4';g.lineWidth=2;g.beginPath();g.moveTo(x(a-dx),z(b-dz));g.lineTo(x(a+dx),z(b+dz));g.stroke();
            g.beginPath();g.arc(x(a),z(b),4,0,2*Math.PI);g.stroke();
        }
        for(const f of fixtures){g.fillStyle=f.lit?'#8fdfb6':'#9a9e9a';const [a,,b]=f.local,[w,,h]=f.size;g.fillRect(x(a-w/2),z(b-h/2),Math.max(2,w*.174),Math.max(2,h*.174));}
        g.strokeStyle='#bdd7ef';g.setLineDash([6,4]);g.beginPath();g.moveTo(x(0),z(1990));g.lineTo(x(0),z(790));g.stroke();
        function marker(a,b,n,col){
            g.fillStyle=col;g.beginPath();g.arc(x(a),z(b),7,0,Math.PI*2);g.fill();
            g.fillStyle='#101d25';g.font='bold 10px sans-serif';g.textAlign='center';g.fillText(n,x(a),z(b)+3.5);g.textAlign='left';
        }
        marker(0,790,'P','#b7d9ed');entries.forEach(([a,,b],i)=>marker(a,b,i+1,'#f3c477'));
        g.fillStyle='#e7e5d6';g.font='bold 28px sans-serif';g.fillText('Wardline Minefield',40,45);
        g.font='16px sans-serif';g.fillStyle='#9fb7b8';g.fillText('Plan view · '+mines.length+' mines · north is −Z',40,71);
        const notes=['P   Pilot drop','1   Sweep fork','2   High sweep exit','3   Picket spur','4   Over the inner belt'];
        g.font='18px sans-serif';g.fillStyle='#edcf9f';notes.forEach((v,i)=>g.fillText(v,660,142+i*29));
        g.font='15px sans-serif';g.fillStyle='#9bdfbe';g.fillText('Green   Survey lamps and marked lanes',660,330);
        g.fillStyle='#ee8c78';g.fillText('Coral     Tethered clusters',660,355);
        g.fillStyle='#7edee4';g.fillText('Cyan     Loose casings and drift paths',660,380);
        g.fillStyle='#c2c3b9';g.fillText('Gray     Picket hulks and buoys',660,405);
        g.fillStyle='#b7d9ed';g.fillText('Dash    1,200-unit fly-in',660,430);
        const ys=mines.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys);
        g.font='bold 17px sans-serif';g.fillStyle='#eedac2';g.fillText('Elevation across the belts',660,517);
        g.font='14px sans-serif';g.fillStyle='#a5bbc4';g.fillText(Math.round(hi-lo)+' units from lowest to highest casing',660,542);
        g.setLineDash([]);g.strokeStyle='#36505e';g.beginPath();g.moveTo(655,635);g.lineTo(962,635);g.stroke();
        for(const [a,h] of mines){g.fillStyle=tint(h);g.fillRect(811+a*.106,635-h*.18,3,3);}
    },layout);
    await chart.screenshot({path:resolve(out,'layout.png')});
    if(out!==before && !process.env.VR_VIEWS && existsSync(resolve(before,'ripple.png'))){
        const compare=await browser.newPage({viewport:{width:1440,height:480},deviceScaleFactor:1});
        const cards=[];
        for(const [id,title] of [['approach','Approach'],['casing','Mine casing'],['hulk','Picket Nine'],['buoy','Survey buoy'],['ring','Arming radius'],['ripple','Chain ripple']]){
            const pair=await Promise.all([before,out].map(async dir=>'data:image/png;base64,'+(await readFile(resolve(dir,id+'.png'))).toString('base64')));
            cards.push('<section><h2>'+title+'</h2>'+pair.map(src=>'<img src="'+src+'">').join('')+'</section>');
        }
        await compare.setContent('<style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#111c23;color:#f1eee5;font:18px system-ui}header,section{display:grid;grid-template-columns:1fr 1fr;gap:7px 12px}header{font-weight:bold;font-size:23px}h2{grid-column:span 2;font-size:16px;margin:12px 0 0;color:#a8c0c5}img{width:100%;height:220px;object-fit:cover;object-position:50% 40%}</style><header><span>Approved block-out</span><span>Wardline art pass</span></header>'+cards.join(''));
        await compare.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
        await compare.screenshot({path:resolve(out,'comparison.png'),fullPage:true});
    }
    if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
