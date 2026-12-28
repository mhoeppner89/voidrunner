import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyFile,mkdir,mkdtemp,readFile,rm,symlink} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {atomic,author,digest,readApprovals,readJson,root,run,writeJson} from '../../tools/voice/common.mjs';
import {productionOrder,englishProductionOrder} from '../../tools/voice/cast-references.mjs';
import {getLanguage,setLanguage} from '../../src/game/i18n.js';

test('English production finishes the story and bar cast before the stock actors',async()=>{
    const cast=await readJson(join(author,'casting.json')),order=englishProductionOrder(cast);
    const story=['rin','mara','paul','tamsin-orl','vey-corne','relay-clerk','ada-vek','aron-vek',
        'concord-flagship','courier-captain','mother-ione','ash-moth','sera','ira-venn','juno-reed'];
    assert.deepEqual(order.slice(0,story.length),story);
    const stock=productionOrder(cast).filter(v=>cast[v].groups);
    assert.deepEqual(order.slice(-stock.length),stock);
    assert.deepEqual(order.toSorted(),Object.keys(cast).sort());
});

test('legacy German approvals survive migration and keep a separate English decision',async t=>{
    const dir=await scratch(t),path=join(dir,'approvals.json');
    const {de,en}=await readJson(join(author,'approvals.json'));
    assert.ok(Object.keys(de).length);
    for(const [language,entries] of Object.entries({de,en}))
        assert.ok(Object.values(entries).every(entry=>entry.language===language));
    await writeJson(path,de);
    const migrated=await readApprovals(path);
    assert.deepEqual(migrated,{de,en:{}});
    const id=Object.keys(de)[0];
    migrated.en[id]={...de[id],language:'en',takeHash:digest('English')};
    await writeJson(path,migrated);
    assert.deepEqual(await readApprovals(path),{de,en:{[id]:migrated.en[id]}});
});

async function scratch(t){
    const output=join(root,'output');
    await mkdir(output,{recursive:true});
    const dir=await mkdtemp(join(output,'voice-test-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    return dir;
}

// Run only the offline commands, with cached masters and QA measurements.
// Their paths are relative to common.mjs, so the real production tree stays isolated.
async function fixture(t){
    const dir=await scratch(t);
    const path=(...parts)=>join(dir,...parts);
    const scripts=['common','cast-references','references','production-qa','qa','recheck','approve','package','review-index'];
    for(const file of [...scripts.map(name=>'tools/voice/'+name+'.mjs'),'tools/playtest/voice-review/pending.html','src/game/voiceChannel.js']){
        await mkdir(dirname(path(file)),{recursive:true});
        await copyFile(join(root,file),path(file));
    }
    for(const file of ['tools/voice/transcript.mjs','src/game/i18n.js'])await symlink(join(root,file),path(file));
    const author=path('authoring/voice'),output=path('output/voice');
    const line={id:'rin.test',speaker:'rin',context:'station',register:'calm',flags:[],text:{en:'Hello!',de:'Hallo!'}};
    line.spoken=line.text;
    line.hash={en:digest(line.text.en),de:digest(line.text.de)};
    const alias={...line,id:'rin.alias',recordingId:{en:line.id}};
    await writeJson(join(author,'casting.json'),{rin:{name:'Rin'}});
    await writeJson(join(author,'legacy-picks.json'),{'test-actor':digest('original audition')});
    await writeJson(join(author,'script.json'),{lines:[line,alias]});
    for(const lang of ['de','en']){
        const english=lang==='en',ref=english?'rin-calm':'rin-de-calm';
        await atomic(path('src/game',english?'voiceManifest-en.js':'voiceManifest.js'),'export const voiceManifest = {};');
        await atomic(join(author,'refs',ref+'.mp3'),ref);
        await writeJson(join(author,'refs',ref+'.json'),{sha256:digest(ref),text:'Stimme',language:'de'});
        const folder=join(output,'lines','rin',lang),hash=digest(lang),file='assets/audio/voice/'+lang+'/rin/test.mp3';
        const attempts=[];
        for(const n of [1,2]){
            const bytes=lang+n;
            await atomic(join(folder,hash+'.take-'+n+'.mp3'),bytes);
            attempts.push({n,takeHash:digest(bytes),transcript:line.spoken[lang],similarity:n===1?0.68:0.50,speechSeconds:3,edits:[]});
        }
        await writeJson(join(folder,line.id+'.json'),{hash,attempts,displayHash:line.hash[lang],spoken:line.spoken[lang],reference:digest(ref)});
        await atomic(path(file),'master '+lang);
        await writeJson(join(output,english?'delivery-en.json':'delivery.json'),{
            [line.id]:{file,master:2,input:digest(lang+'1'),sha256:digest('master '+lang),duration:3},
        });
    }
    const cli=(name,...args)=>run(process.execPath,[path('tools/voice',name+'.mjs'),...args],{cwd:dir});
    return {path,author,output,line,cli};
}

test('a directed retake uses unchanged QA and only appends once to the requested held language', async t=>{
    const {path,cli,line,output}=await fixture(t);
    for (const script of ['generate','production-order']) {
        const file='tools/voice/'+script+'.mjs';
        await copyFile(join(root,file),path(file));
    }
    // Keep this test offline. The real scorer should reject this take even
    // though its voice matches the reference.
    await atomic(path('tools/voice/client.mjs'),`
        export const model='offline';
        export const createClient=async()=>({speech:async input=>Buffer.from(input),close(){}});
    `);
    await atomic(path('tools/voice/qa.mjs'),`
        export const qaWorker=()=>({close(){},check:async ({references:[ref]})=>({
            transcript:'Falsch!',scores:{[ref]:0.97},speechSeconds:3,edits:[]
        })});
    `);
    const dir=join(output,'lines','rin','de'),stem=join(dir,line.id);
    const before=await readJson(stem+'.json');
    const hash=digest(JSON.stringify([line.hash.de,line.spoken.de,before.reference,'Stimme','calm','offline',0.8]));
    for (const attempt of before.attempts) {
        const suffix='.take-'+attempt.n+'.mp3';
        await copyFile(join(dir,before.hash+suffix),join(dir,hash+suffix));
        attempt.passed=false;
    }
    await writeJson(stem+'.json',{...before,hash});
    const other=join(output,'lines','rin','en',line.id+'.json');
    const priorEnglish=await readFile(other,'utf8');
    const args=['--language','de','--cue',line.id,'--retake-held'];
    await assert.rejects(cli('generate','--retake-held'),/individual --cue/);
    await assert.rejects(cli('generate',...args,'--threshold','0.2'),/standard threshold/);
    await cli('generate',...args);
    await cli('generate',...args);
    const result=await readJson(stem+'.json');
    assert.equal(result.audioHash,undefined);
    assert.equal(result.attempts.length,3);
    assert.equal(result.attempts[2].passed,false);
    assert.equal(result.attempts[2].minimum,0.8);
    assert.equal(result.attempts[2].transcript,'Falsch!');
    await assert.rejects(cli('generate','--natural'),/only with --retake-held/);
    await cli('generate',...args,'--natural');
    await cli('generate',...args,'--natural');
    const natural=await readJson(stem+'.json');
    assert.deepEqual(natural.attempts.slice(0,3),result.attempts);
    assert.equal(natural.attempts.length,4);
    assert.equal(natural.attempts[3].origin,'Natural alternative');
    assert.equal(natural.attempts[3].minimum,0.8);
    assert.equal(natural.attempts[3].passed,false);
    assert.equal(natural.audioHash,undefined);
    assert.equal(await readFile(other,'utf8'),priorEnglish);
    for (const a of before.attempts) {
        assert.equal(digest(await readFile(join(dir,hash+'.take-'+a.n+'.mp3'))),a.takeHash);
    }
});

test('nightly reference steps preserve both locked composites until the audition changes',async t=>{
    const {path,author,output,line}=await fixture(t);
    const {lockGermanCast,germanRegisters}=await import(pathToFileURL(path('tools/voice/cast-references.mjs')));
    const speaker='test-actor',actor={pick:'take-1.mp3'},dir=join(output,'auditions',speaker);
    const entry={file:actor.pick,text:'Hallo!',register:'calm'};
    await writeJson(join(dir,'index.json'),[entry]);
    async function audition(bytes){
        await atomic(join(dir,actor.pick),bytes);
        await writeJson(join(dir,actor.pick+'.json'),{...entry,sha256:digest(bytes)});
    }
    await audition('original audition');
    const files=new Map();
    for(const slot of ['calm','de-calm']){
        const stem=join(author,'refs',speaker+'-'+slot),audio='hand-built '+slot;
        const meta={speaker,take:'old-name.mp3',chosenCandidate:'two excerpts',text:'Hallo! Weiter!',
            inputHash:'old script',sha256:digest(audio),register:'calm'};
        if(slot==='de-calm')meta.pickSha256=digest('original audition');
        files.set(stem+'.mp3',audio);
        files.set(stem+'.json',JSON.stringify(meta));
    }
    for(const [file,bytes] of files)await atomic(file,bytes);
    const services={speech:()=>assert.fail('unexpected synthesis'),check:()=>assert.fail('unexpected QA')};
    for(const step of [lockGermanCast,germanRegisters])await step(speaker,actor,[line],services);
    for(const [file,bytes] of files)assert.equal(await readFile(file,'utf8'),bytes);

    // A replacement may reuse the filename. Reject it locally before the
    // first write or any synthesis for another register.
    await audition('new short audition');
    services.check=job=>{
        assert.deepEqual(job,{path:join(dir,actor.pick),referenceOnly:true});
        return {hasReferenceWindow:false};
    };
    await assert.rejects(lockGermanCast(speaker,actor,[line,{...line,register:'urgent'}],services),
        /Production reference needs two seconds of speech: .*test-actor-calm/);
    for(const [file,bytes] of files)assert.equal(await readFile(file,'utf8'),bytes);
});

test('recheck, approval, delivery, aliases and stale cleanup stay within the selected language',async t=>{
    const {path,author,output,line,cli}=await fixture(t);
    const approvals=join(author,'approvals.json'),en=join(output,'lines/rin/en/rin.test.json');
    await cli('recheck');
    await cli('recheck','--language','en');
    assert.equal((await readJson(en)).selectedTake,1); // German reference, English threshold
    assert.equal((await readJson(join(output,'generation-review-rin-de.json'))).length,1);
    await cli('approve','--all');
    const german=await readFile(path('src/game/voiceManifest.js'),'utf8');
    assert.match(german,/Hallo!/);
    assert.doesNotMatch(german,/rin.alias/);
    const state=await readJson(en);
    state.attempts[0].similarity=0.60;
    await writeJson(en,state);
    await cli('recheck','--language','en');
    await cli('review-index');
    const page=await readFile(join(output,'at-hand.html'),'utf8');
    const held=JSON.parse(page.match(/id="held">(.+?)<\/script>/)[1]);
    assert.deepEqual(held.map(c=>[c.language,c.text]),[['en','Hello!']]);
    assert.match(held[0].takes[0].file,/lines\/rin\/en\//);
    await cli('approve','--language','en','rin.test=1');
    const {de,en:english}=await readJson(approvals);
    assert.equal(de[line.id].takeHash,digest('de1'));
    assert.equal(english[line.id].takeHash,digest('en1'));
    await cli('recheck','--language','en');
    assert.equal((await readJson(en)).audioHash,digest('en1'));
    const {voiceManifest:manifest}=await import(pathToFileURL(path('src/game/voiceManifest-en.js')));
    assert.equal(manifest[line.id].hash,line.hash.en);
    assert.equal(manifest[line.id].text,line.text.en);
    assert.equal(manifest['rin.alias'].file,'assets/audio/voice/en/rin/test.mp3');
    const listening=await readJson(join(output,'listening.json'));
    assert.deepEqual(listening.rin.production.map(c=>c.language),['de','en']);
    await writeJson(en,{...await readJson(en),displayHash:line.hash.de});
    await cli('package','--language','en');
    assert.doesNotMatch(await readFile(path('src/game/voiceManifest-en.js'),'utf8'),/rin.test/);
    await assert.rejects(readFile(path(manifest[line.id].file)),{code:'ENOENT'});
    assert.equal(await readFile(path('src/game/voiceManifest.js'),'utf8'),german);
    assert.equal(await readFile(path('assets/audio/voice/de/rin/test.mp3'),'utf8'),'master de');
    await assert.rejects(cli('package','--language','fr'),/Select en or de/);
});

test('a scene delivery leaves other recordings of the same performer untouched',async t=>{
    const {path,cli,line,output}=await fixture(t);
    const file=path('src/game/voiceManifest-en.js');
    const other={speaker:'rin',file:'assets/audio/voice/en/rin/other.mp3',text:'Goodbye.'};
    await atomic(file,'export const voiceManifest = '+JSON.stringify({'rin.other':other})+';');
    await atomic(path(other.file),'prior take');
    const delivery=join(output,'delivery-en.json');
    await writeJson(delivery,{...await readJson(delivery),'rin.other':other});
    await cli('recheck','--language','en');
    await assert.rejects(cli('package','--language','en','missing.id'),/Unknown/);
    await cli('package','--language','en',line.id);
    const {voiceManifest:manifest}=await import(pathToFileURL(file));
    assert.deepEqual(manifest['rin.other'],other);
    assert.equal(manifest[line.id].text,'Hello!');
    assert.equal(manifest['rin.alias'],undefined);
    assert.equal(await readFile(path(other.file),'utf8'),'prior take');
    assert.deepEqual((await readJson(delivery))['rin.other'],other);
});

test('the channel loads only the active language, cancels speech on a switch and rejects stale text',async t=>{
    const {path,cli,line}=await fixture(t);
    await cli('recheck','--language','en');
    await cli('recheck');
    await cli('approve','--all');
    await cli('package');
    const {VoiceChannel}=await import(pathToFileURL(path('src/game/voiceChannel.js')));
    const original=getLanguage(),starts=[],stops=[];
    let started=Promise.withResolvers();
    const audio={context:{state:'running'},voiceVolume:1,endSpeech(){},
        startSpeech(file){starts.push(file);started.resolve();return {stop(){stops.push(file);},disconnect(){}};}};
    const channel=new VoiceChannel(audio);
    t.after(()=>{channel.dispose();setLanguage(original);});
    assert.equal(channel.index,undefined);
    for(const lang of ['de','en']){
        setLanguage(lang);
        assert.equal(channel.available(),true);
        audio.voiceVolume=0;
        assert.equal(channel.available(),false);
        audio.voiceVolume=1;
        const cue=(await channel.manifest())[line.id];
        assert.equal(cue.text,line.text[lang]);
        assert.equal(cue.file,'assets/audio/voice/'+lang+'/rin/test.mp3');
    }
    channel.buffer=async cue=>cue.file;
    assert.equal(await channel.play('rin',line.text.de,{id:line.id}).done,false);
    assert.equal(await channel.play('rin','Hello.',{id:line.id}).done,false);
    assert.equal(await channel.play('rin','Hello!',{id:'rin.absent'}).done,false);
    const english=channel.play('rin','Hello!',{id:line.id});
    await Promise.race([started.promise,english.done]);
    channel.stop(english);
    assert.deepEqual(starts,['assets/audio/voice/en/rin/test.mp3']);
    const decoding=Promise.withResolvers(),pending=Promise.withResolvers();
    channel.buffer=cue=>{decoding.resolve(cue.file);return pending.promise;};
    const late=channel.play('rin','Hello!');
    assert.equal(await decoding.promise,'assets/audio/voice/en/rin/test.mp3');
    setLanguage('de');
    pending.resolve('late');
    assert.equal(await late.done,false);
    assert.equal(channel.barkTexts,undefined);
    started=Promise.withResolvers();
    channel.buffer=async cue=>cue.file;
    const active=channel.play('rin','Hallo!');
    await Promise.race([started.promise,active.done]);
    setLanguage('en');
    assert.equal(await active.done,true);
    assert.deepEqual(starts,['assets/audio/voice/en/rin/test.mp3','assets/audio/voice/de/rin/test.mp3']);
    assert.deepEqual(stops,starts);
    channel.dispose();
    assert.equal(channel.available(),false);
});
