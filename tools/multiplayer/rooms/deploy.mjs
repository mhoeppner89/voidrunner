// Keep Cloudflare credentials in Wrangler. Only the public URL goes into Pages.
import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

async function deploy() {
    const cli = spawn('npx',['--yes','wrangler@4.177.0','deploy','-c','tools/multiplayer/rooms/wrangler.jsonc'],
        {stdio:['inherit','pipe','inherit'],env:{...process.env,NO_COLOR:'1'}});
    let log='';
    cli.stdout.on('data',data=>{ process.stdout.write(data); log+=data; });
    if (await new Promise(resolve=>cli.on('close',resolve)) !== 0) process.exit(1);
    return log.match(/https:\/\/wild-wild-space-rooms\.[a-z0-9-]+\.workers\.dev\b/)?.[0];
}

// First-time workers.dev certificates can lag behind a successful upload.
// Allow checking the same deployment again without publishing another version.
const origin=process.argv[2]==='--verify' ? process.argv[3] : await deploy();
if (!/^https:\/\/wild-wild-space-rooms\.[a-z0-9-]+\.workers\.dev$/.test(origin))
    throw Error('Could not find the deployed workers.dev URL. Check your Workers subdomain.');
const game='https://mhoeppner89.github.io';
for (let attempt=0;;attempt++) {
    try {
        const check=await fetch(origin+'/multiplayer',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
            headers:{Origin:game,'Content-Type':'application/json'},body:'{"action":"list"}'});
        if (!check.ok || check.headers.get('access-control-allow-origin')!==game || !Array.isArray((await check.json()).rooms))
            throw Error('Unexpected room service response (HTTP '+check.status+').');
        break;
    } catch (error) {
        if (attempt>=28) throw error;
        if (!attempt) console.log('Waiting for the room service to become available over HTTPS…');
        await delay(Math.min(30000,5000*(attempt+1)));
    }
}
await writeFile(new URL('./origin.json',import.meta.url),JSON.stringify({origin})+'\n');
console.log('Room service verified. Include tools/multiplayer/rooms/origin.json in the next Pages release.');
