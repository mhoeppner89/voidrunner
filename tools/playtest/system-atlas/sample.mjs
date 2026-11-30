// Each observer gets a fresh non-tutorial career. Reuse only the WebGL assets.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile, rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {SYSTEM_IDS} from '../../../src/game/galaxy.js';

const ids = process.env.SYSTEMS?.split(',') ?? SYSTEM_IDS;
if (ids.some(id => !SYSTEM_IDS.includes(id))) throw Error('Unknown SYSTEMS entry');
const output = fileURLToPath(new URL('../../../output/system-atlas/', import.meta.url));
await mkdir(output, {recursive:true});
const url = process.env.VR_BASE_URL || 'http://127.0.0.1:4173';
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (existsSync('/Users/mhoeppner/Desktop/Voidrunner')) process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
const browser = await chromium.launch({executablePath:existsSync(chrome) ? chrome : undefined,
    args:['--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});
const seconds = 300, seed = 718;
const results = {};
const queue = [...ids];
async function worker() {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.goto(url + '/game.html?startup-probe=1');
    await page.waitForFunction(() => window.__VOID_PRIVATEER__?.newGame);
    await page.evaluate(async () => {
        await __VOID_PRIVATEER__.newGame();
        const original = __VOID_PRIVATEER__.getRuntime();
        cancelAnimationFrame(original.frameId);
        await original.initializeFlightRuntime();
        const {ui,renderer} = original;
        const {GameSession} = await import('/src/game/game.js');
        const {createNewSave} = await import('/src/game/save.js');
        const {LOCATIONS, DEFAULT_DOCK_LOCATION_BY_SYSTEM,DEFAULT_NAV_LOCATION_BY_SYSTEM,spawnClearance} = await import('/src/game/data.js');
        const {getTransferApproach} = await import('/src/game/transferBerths.js');
        const {loadCivilianCollider} = await import('/src/game/shipCollision.js');
        const {MARCH_HULLS} = await import('/src/game/marchTrafficData.js');
        await Promise.all(Object.entries(MARCH_HULLS).filter(([,h])=>h.asset).map(([id])=>loadCivilianCollider(id)));
        class Survey extends GameSession {
            *buildFlightRuntime() {
                this.renderer = renderer;
                for (const key of ['asteroids','graveyard','wreckNodes','regionalFields']) renderer[key] = this[key];
                renderer.driftingAsteroids = renderer.driftingDebris = undefined;
                renderer.setSystem(this.save.player.systemId);
            }
            // Keep a stationary observer present through hostile encounters.
            damagePlayer() {}
            autoDockCheck() {}
            persistSave() {}
        }
        window.sampleTraffic = ({id,site,seconds,seed}) => {
            const save = createNewSave(seed,{tutorial:false});
            const dock = DEFAULT_DOCK_LOCATION_BY_SYSTEM[id], port = LOCATIONS[dock];
            const approach = getTransferApproach(port,'cargo',30);
            const position = site === 'centre' ? [0,0,0] : approach
                ? approach.position.map((v,i)=>v+approach.outward[i]*350)
                : port.position.map((v,i)=>v+(i===1?spawnClearance(port)+350:0));
            Object.assign(save.player,{systemId:id,lastDockedAt:dock,dockedAt:undefined,
                navTargetId:DEFAULT_NAV_LOCATION_BY_SYSTEM[id],position:[...position],velocity:[0,0,0],throttle:0});
            save.settings.effects = save.settings.music = 0;
            const r = new Survey(save,ui,()=>{});
            cancelAnimationFrame(r.frameId);
            const range = r.playerStats().radarRange, seen = new Set(), timeline = [];
            const actions = {};
            for (let second=1; second<=seconds; second++) {
                for (let tick=0; tick<60; tick++) {
                    r.updateSimulation(1/60,actions);
                    save.player.position.splice(0,3,...position);
                    save.player.velocity.fill(0);
                }
                const types = {};
                let near = 0;
                for (const s of r.ships) if (s.hull > 0) {
                    const type = s.variant || s.role;
                    types[type] = (types[type] || 0) + 1;
                    if (Math.hypot(...s.position.map((v,i)=>v-position[i])) <= range) {near++; seen.add(s.id);}
                }
                timeline.push({near,types});
            }
            const dispose = renderer.dispose;
            renderer.dispose = ()=>{};
            try {r.dispose();} finally {renderer.dispose=dispose;}
            return {position,range,distinct:seen.size,mean:timeline.reduce((n,s)=>n+s.near,0)/seconds,timeline};
        };
    });
    let id;
    while ((id = queue.shift())) {
        const entry = {};
        for (const site of ['port','centre']) entry[site] = await page.evaluate(args=>window.sampleTraffic(args),{id,site,seconds,seed});
        results[id] = entry;
        console.log(id,entry.port.mean.toFixed(2),entry.centre.mean.toFixed(2));
    }
    await page.close();
}
try {
    await Promise.all(Array.from({length:Math.min(ids.length,Number(process.env.WORKERS || 2))},worker));
    const file = output+'traffic.json';
    const previous = ids.length < SYSTEM_IDS.length && existsSync(file) ? JSON.parse(await readFile(file)) : {};
    const tmp = file+'.'+process.pid;
    await writeFile(tmp,JSON.stringify({seed,seconds,systems:{...previous.systems,...results}}));
    await rename(tmp,file);
} finally {await browser.close();}
