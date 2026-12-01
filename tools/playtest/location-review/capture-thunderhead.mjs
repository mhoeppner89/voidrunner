import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {clouds,cells,cellPosition,setCurtain,strikeRadius,lifts,entry,contacts,reinforcements,canyonRoutes} from '../../../src/game/locations/thunderheadLayout.js';

const dir=resolve('output/thunderhead', process.env.VR_CAPTURE_PHASE ?? 'after');
await mkdir(dir,{recursive:true});
const checkout=process.cwd();
const chrome=process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// A short launcher working directory also works with deep macOS worktree paths.
process.chdir(process.env.TMPDIR??'/tmp');
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,
    args:['--no-sandbox','--disable-gpu-sandbox','--disable-gpu','--enable-unsafe-swiftshader','--mute-audio']});
process.chdir(checkout);
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    page.setDefaultTimeout(150000);
    if(!process.argv.includes('--layout-only'))await captureFlightViews(page);
    const ellipse=(x,z,rx,rz,style)=>`<ellipse cx="${x}" cy="${z}" rx="${rx}" ry="${rz}" ${style}/>`;
    let map=clouds.map(([x,,z,rx,,rz])=>ellipse(x,z,rx,rz,'fill="#99899f" fill-opacity=".29" stroke="#ada2b6" stroke-width="5"')+
        ellipse(x,z,rx*.36,rz*.34,'fill="#d1bfd2"')).join('');
    for(const shape of cells){
        const [x,,z]=cellPosition(shape,0,[0,0,0]),next=cellPosition(shape,18,[0,0,0]);
        const curtain=setCurtain(shape,0,[]);
        map+=ellipse(x,z,curtain[3],curtain[5],'fill="#ac9ab1" fill-opacity=".29" stroke="#99899f" stroke-width="4"');
        map+=ellipse(x,z,shape[2],shape[3],'fill="#8564bb" fill-opacity=".08" stroke="#ad8bd7" stroke-width="5" stroke-dasharray="20 17"');
        map+=`<path d="M${x} ${z} L${next[0]} ${next[2]}" stroke="#ab8ad1" stroke-width="6" marker-end="url(#arrow)"/>`;
    }
    const route=(path,color)=>`<path d="${path}" fill="none" stroke="${color}" stroke-width="7" stroke-dasharray="18 10"/>`;
    const routePath=points=>points.map(([x,,z],i)=>(i?'L':'M')+x+' '+z).join(' ');
    map+=route(routePath([entry,contacts[0]]),'#f0c99a');
    for(const path of canyonRoutes)map+=route(routePath(path),'#81c9c4');
    for(const [x,,z,r] of lifts)map+=ellipse(x,z,r,r,'fill="#6cc5bf" fill-opacity=".38" stroke="#98ece3" stroke-width="5"');
    map+=ellipse(-413,475,strikeRadius,strikeRadius,'fill="#f3a05f" fill-opacity=".23" stroke="#f3a05f" stroke-width="6"');
    map+=route('M0 2160V960','#afd686');
    const pin=([x,,z],color)=>`<path transform="translate(${x} ${z})" d="M0 -34L23 24L0 15L-23 24Z" fill="${color}" stroke="#292731" stroke-width="4"/>`;
    map+=pin(entry,'#c3ee9c');
    for(const point of reinforcements)map+=pin(point,'#be9a97');
    for(const point of contacts)map+=pin(point,'#ffb188');
    const label=(x,z,title)=>`<text x="${x}" y="${z}" fill="#f3e7d6" font-family="system-ui" font-size="55" paint-order="stroke" stroke="#252231" stroke-width="9">${title}</text>`;
    map+=label(232,-346,'Battery')+label(-680,235,'West cut')+label(270,60,'East cut')+label(63,1020,'Pilot entry')+label(-560,-95,'Undercut');
    await page.setContent(`<body style="margin:0;background:#171d29;color:#e5e3e5;font:17px system-ui;display:flex;align-items:center;height:100vh"><svg width="68%" height="100%" viewBox="-1550 -1360 3200 3590"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#ab8ad1"/></marker></defs>${map}</svg><aside><h2>Thunderhead Deck</h2><p>Bellows · Torchline</p><p style="color:#ada2b6">Light banks · cloud cover</p><p style="color:#d1bfd2">Solid ovals · dense cores</p><p style="color:#ad8bd7">Drifting cells · arrows show 18 s</p><p style="color:#f3a05f">Orange circle · one warned strike</p><p style="color:#98ece3">Teal · canyon routes and updrafts</p><p style="color:#f0c99a">Tan · exposed mortar lane</p><p style="color:#ffb188">Orange ships · battery and screens</p><p style="color:#be9a97">Grey ships · reinforcement entries</p><p style="color:#c3ee9c">Green · 1,200-unit fly-in</p><p>Top view · forward is up</p></aside></body>`);
    await page.screenshot({path:resolve(dir,'layout.png')});
}finally{await browser.close();}

async function captureFlightViews(page){
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/shader error|WebGLProgram/i.test(m.text()))errors.push(m.text());});
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena);
    page.on('console',m=>{if(m.text().startsWith('Deck capture'))console.log(m.text());});
    await page.evaluate(async()=>{
        const {GameSession}=await import('/src/game/game.js');
        // Render the chosen site directly. The title system's shader warmup
        // does not contribute to any of these stills.
        GameSession.prototype.prepareFlightScene=async function(){this.flightPrepared=true;};
        const api=window.__VOID_PRIVATEER__;
        await api.startArena('open','free-flight');
        const s=api.getRuntime();console.log('Deck capture: started');
        cancelAnimationFrame(s.frameId);s.clearTransientSpace();s.audio.setVolumes(0,0);
        s.setupArena({site:'thunderhead-deck',environment:'asteroid-field',scenario:'free-flight',testMode:'review'},false);
        if(s.activeInstanceId!=='thunderhead-deck'||!s.renderer.thunderhead)throw Error('Missing deck');
        console.log('Deck capture: staged');await s.renderer.chartedSurfacesReady;await s.ui.cockpitArtwork?.ready;
        if(!await s.renderer.thunderhead.paintReady)throw Error('Cloud paint failed to load');
        const {makeCamera}=await import('/tools/playtest/location-review/thunderhead.js');
        window.shot=await makeCamera(s);
    });
    const frames={orbit:['orbit'],skim:['skim'],canyon:['canyon'],cloud:['cloud'],updraft:['updraft'],saddle:['saddle'],tunnel:['tunnel'],
        crossing:['cloud','exit',.55],warning:['strike','strike',1.85/2.7],strike:['strike','strike',2.014/2.7],
        restrike:['strike','strike',2.124/2.7],afterimage:['strike','strike',2.36/2.7]};
    for(const [key,args] of Object.entries(frames)){
        await page.evaluate(args=>shot(...args),args);
        await page.screenshot({path:resolve(dir,key+'.png')});console.log(key);
    }
    if(errors.length)throw Error(errors.join('\n'));
}
