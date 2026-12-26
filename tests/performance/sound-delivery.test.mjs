import assert from 'node:assert/strict';
import {cp, mkdir, mkdtemp, readFile, rm} from 'node:fs/promises';
import {test} from 'node:test';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {packSoundEffects} from '../../tools/assets/pack-sound-effects.mjs';

test('the shipping banks deliver each UI and flight recording intact in one read per pack',async t=>{
    await mkdir('output',{recursive:true});
    const root=await mkdtemp('output/sound-delivery-');
    t.after(()=>rm(root,{recursive:true,force:true}));
    for (const file of ['src/game/soundBank.js','src/game/soundBankManifest.js','src/game/musicInstruments.js','assets/audio/fx'])
        await cp(file,join(root,file),{recursive:true});
    const parts=await packSoundEffects(root);
    const {SOUNDS,SoundBank,ESSENTIAL_FLIGHT_IDS}=await import(pathToFileURL(resolve(root,'src/game/soundBank.js')));
    const requests=new Set();
    t.mock.method(globalThis,'fetch',async url=>{
        const path=url.pathname.split('/assets/audio/')[1];
        if(requests.has(path)) throw Error('Repeated read of '+path);
        requests.add(path);
        return new Response(await readFile(join(path.startsWith('banks/')?root:'.','assets/audio',path)));
    });
    const bank=new SoundBank({sampleRate:44100,decodeAudioData:data=>Buffer.from(data)});
    await Promise.all([bank.load('ui'),bank.loadEssentialFlight()]);
    assert.deepEqual([...bank.failed],[]);
    let clips=0;
    for (const [id,sound] of Object.entries(SOUNDS)) {
        const count=sound.group==='ui'?sound.files.length:ESSENTIAL_FLIGHT_IDS.includes(id)?1:0;
        for(let i=0;i<count;i++) {
            assert.deepEqual(bank.slots(id)[i],await readFile(join('assets/audio',sound.files[i])));
            clips++;
        }
    }
    assert.ok(Object.keys(parts).length>=65);
    assert.ok(requests.size<clips/2,`${requests.size} requests for ${clips} recordings`);
    assert.equal(bank.packs.size,0,'release packed bytes after handing out the last slice');
    await bank.loadSite('thunderhead-deck');
    assert.ok(bank.has('storm-crackle') && bank.has('thunderclap'));
    assert.ok(!bank.has('drill-klaxon'));
    await bank.loadSite('coppercut:crucible');
    assert.ok(bank.has('drill-klaxon'));
});
