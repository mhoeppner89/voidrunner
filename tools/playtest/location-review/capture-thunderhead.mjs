import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {clouds,strikes,strikeRadius,lifts,entry,contacts} from '../../../src/game/locations/thunderheadLayout.js';

const dir=resolve('output/thunderhead/blockout');
await mkdir(dir,{recursive:true});
const checkout=process.cwd();
process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--no-sandbox','--disable-gpu-sandbox','--disable-gpu','--enable-unsafe-swiftshader','--mute-audio']});
process.chdir(checkout);
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    page.setDefaultTimeout(150000);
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
        const {makeCamera}=await import('/tools/playtest/location-review/thunderhead.js');
        window.shot=await makeCamera(s);
    });
    for(const key of ['orbit','skim','canyon','cloud','strike','updraft']){
        await page.evaluate(key=>shot(key,key,key==='strike'?.94:0),key);
        await page.screenshot({path:resolve(dir,key+'.png')});console.log(key);
    }
    if(errors.length)throw Error(errors.join('\n'));
    const ellipse=(x,z,rx,rz,style)=>`<ellipse cx="${x}" cy="${z}" rx="${rx}" ry="${rz}" ${style}/>`;
    let map=clouds.map(([x,,z,rx,,rz])=>ellipse(x,z,rx,rz,'fill="#99899f" fill-opacity=".29" stroke="#ada2b6" stroke-width="5"')+
        ellipse(x,z,rx*.36,rz*.34,'fill="#d1bfd2"')).join('');
    for(const [x,,z] of strikes)map+=ellipse(x,z,strikeRadius,strikeRadius,'fill="#d18246" fill-opacity=".24" stroke="#ffb772" stroke-width="7" stroke-dasharray="20 12"');
    for(const [x,,z,r] of lifts)map+=ellipse(x,z,r,r,'fill="#6cc5bf" fill-opacity=".54" stroke="#98ece3" stroke-width="5"');
    map+=`<path d="M0 2170V970" stroke="#bce294" stroke-width="10" stroke-dasharray="38 15"/>`;
    for(const [x,,z] of [entry,...contacts])map+=`<path transform="translate(${x} ${z})" d="M0 -46L32 35L0 21L-32 35Z" fill="${z===entry[2]?'#c3ee9c':'#ffb188'}"/>`;
    await page.setContent(`<body style="margin:0;background:#171d29;color:#e5e3e5;font:17px system-ui;display:flex;align-items:center;height:100vh"><svg width="71%" height="100%" viewBox="-2080 -2100 4150 4450">${map}</svg><aside><h2>Thunderhead Deck</h2><p>Bellows · Torchline</p><p style="color:#ada2b6">Outer ellipse · cloud cover</p><p style="color:#d1bfd2">Solid oval · dense core</p><p style="color:#ffb772">Dashed circle · strike zone</p><p style="color:#98ece3">Teal circle · updraft</p><p style="color:#c3ee9c">Pilot · 1,200-unit approach</p><p style="color:#ffb188">Opening contacts</p><p>Top view · forward is up</p></aside></body>`);
    await page.screenshot({path:resolve(dir,'layout.png')});
}finally{await browser.close();}
