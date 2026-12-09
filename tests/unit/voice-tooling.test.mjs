import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {adventureScript, extract, makeLine, preservePoolIds} from '../../tools/voice/extract-script.mjs';
import {author, readJson} from '../../tools/voice/common.mjs';
import {Ledger} from '../../tools/voice/client.mjs';

test('adventure nodes preserve bilingual wording, variants and stable keys across text edits', () => {
    const sample={rin:{nodes:{ready:{text:{en:'Hi {callsign}.',de:'Hallo {callsign}.'},
        noPrologue:{text:{en:'Press H on desktop.',de:'Drücke H am Computer.'}},
        choices:[{label:{en:'I am ready.',de:'Ich bin bereit.'},noPrologueLabel:'Not yet.'}]}}}};
    function collect() {
        const rows=[];
        adventureScript(sample,(...args)=>rows.push(makeLine(...args)));
        return rows;
    }
    const before=collect();
    assert.equal(before.length,2);
    assert.deepEqual(before[0].flags,['placeholder']);
    assert.deepEqual(before[1].flags,['device']);
    assert.equal(before[0].speaker,'rin');
    sample.rin.nodes.ready.text.en='Hello {callsign}.';
    const after=collect();
    assert.deepEqual(before.map(l=>l.id),after.map(l=>l.id));
    assert.notEqual(after[0].hash.en,before[0].hash.en);
    assert.equal(after[0].hash.de,before[0].hash.de);
    assert.deepEqual(after[1],before[1]);
    assert.ok(makeLine('tutorialRuntime','long','rin','Word '.repeat(45)).flags.includes('long-tutorial'));
    assert.ok(!makeLine('ui','token','rin','Open {ui.trade}.').flags.includes('placeholder'));
});

test('checked-in voice script matches authored cues and separates distress dialogue from UI narration', async () => {
    const {script}=await extract();
    assert.deepEqual(script,await readJson(join(author,'script.json')));
    assert.equal(new Set(script.lines.map(l=>l.id)).size,script.lines.length);
    assert.ok(script.lines.every(l=>l.text.de && l.text.en && ['radio','station'].includes(l.context)));
    assert.ok(script.lines.some(l=>l.speaker==='paul' && l.context==='radio' && l.register==='urgent'));
    assert.ok(script.lines.some(l=>l.text.en.includes('Our beacon has been here') && !l.text.en.includes('Both have papers')));
    assert.ok(script.lines.some(l=>l.text.en.startsWith('Your capacitor reads {charge}') && l.flags.includes('placeholder')));
});

test('daily quota survives restarts, resets at UTC midnight, and counts failed or released requests', t => {
    const dir=mkdtempSync(join(tmpdir(),'vr-voice-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    const file=join(dir,'requests.sqlite'), start=Date.parse('2026-04-04T23:59:58Z');
    let ledger=new Ledger(file,{cap:2});
    ledger.release(ledger.reserve(start)); ledger.close();
    ledger=new Ledger(file,{cap:2});
    t.after(()=>ledger.close());
    ledger.release(ledger.reserve(start+1));
    assert.throws(()=>ledger.reserve(start+1000),/daily/);
    assert.ok(ledger.reserve(start+2000));
});

test('separate clients share four slots and the batch ceiling, including across UTC days', t=>{
    const dir=mkdtempSync(join(tmpdir(),'vr-voice-'));
    const file=join(dir,'db'), options={cap:10,batch:'cast',batchCap:5};
    const a=new Ledger(file,options), b=new Ledger(file,options);
    t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true});});
    const ids=Array.from({length:4},()=>a.reserve(0));
    assert.equal(b.reserve(1),null);
    a.release(ids[0]);
    assert.ok(b.reserve(2));
    assert.throws(()=>a.reserve(86400000),/batch/);
    assert.throws(()=>new Ledger(file,{cap:NaN}),/daily cap/);
});

test('TTS retries are metered and only successful MP3 responses are accepted', async t=>{
    const {createClient} = await import('../../tools/voice/client.mjs');
    const {writeFileSync} = await import('node:fs');
    const dir=mkdtempSync(join(tmpdir(),'vr-voice-'));
    const keyFile=join(dir,'key'), file=join(dir,'requests.sqlite'), path=join(dir,'ref.mp3');
    const audio=Buffer.from('ID3test');
    writeFileSync(keyFile,'fixture'); writeFileSync(path,audio);
    const previous=process.env.OPENROUTER_KEY_FILE;
    process.env.OPENROUTER_KEY_FILE=keyFile;
    t.after(()=>{
        if(previous===undefined)delete process.env.OPENROUTER_KEY_FILE;else process.env.OPENROUTER_KEY_FILE=previous;
        rmSync(dir,{recursive:true,force:true});
    });
    const delays=[],statuses=[429,502,200,200,401];
    t.mock.method(globalThis,'fetch',async(url,request)=>{
        assert.equal(url,'https://openrouter.ai/api/v1/audio/speech');
        assert.equal(request.headers.Authorization,'Bearer fixture');
        const body=JSON.parse(request.body);
        assert.equal(body.input_references[0].text,'Reference.');
        assert.equal(body.input_references[0].input_audio.data,audio.toString('base64'));
        const status=statuses.shift();
        if(status===200 && statuses.length===2)return new Response(audio,{headers:{'content-type':'audio/mpeg'}});
        return new Response('{"error":"fixture"}',{status,headers:{'content-type':'application/json'}});
    });
    const client=await createClient({file,cap:5,wait:ms=>delays.push(ms)});
    try {
        const ref={path,text:'Reference.'};
        assert.deepEqual(await client.speech('Line.',ref),audio);
        assert.equal(delays.length,2);
        assert.ok(delays[1]>delays[0]);
        await assert.rejects(client.speech('Line.',ref),/non-MP3/);
        await assert.rejects(client.speech('Line.',ref),/401/);
        await assert.rejects(client.speech('Line.',ref),/daily/);
    } finally {client.close();}
});

test('adding or moving an unkeyed bark preserves existing IDs',()=>{
    const pool=values=>values.map((text,i)=>makeLine('game','testPool.'+i,'stock-wing',{en:text,de:text}));
    const original=pool(['First','Second']);
    const changed=preservePoolIds(pool(['Second','New','First']),original);
    assert.equal(changed[0].id,original[1].id);
    assert.equal(changed[2].id,original[0].id);
    assert.ok(!original.some(l=>l.id===changed[1].id));
    const edited=preservePoolIds(pool(['Second','New wording','First']),changed);
    assert.deepEqual(edited.map(l=>l.id),changed.map(l=>l.id));
});

test('editorial rules keep hardware in hints and resolve labels before hashing and speaking',async()=>{
    const {script:{lines}}=await extract();
    const get=id=>lines.find(l=>l.id===id);
    const fire=get('rin.adventuredialogues.combat.nodes.weapons.text');
    assert.doesNotMatch(fire.text.en+' '+fire.spoken.de,/Space on desktop|phone|Leertaste|Smartphone/i);
    assert.ok(lines.filter(l=>l.speaker==='wanderer').every(l=>l.silent&&l.reason));
    const hint=get('rin.tutorialruntime.onetask.defeat-raider');
    assert.ok(hint.silent);assert.match(hint.text.de,/Leertaste/);
    const trade=get('rin.adventuredialogues.rin.nodes.trade.text');
    assert.doesNotMatch(trade.text.de,/\{ui\./);assert.match(trade.text.de,/MARKTPLATZ/);
    assert.match(trade.spoken.de,/Marktplatz/);assert.ok(!trade.flags.includes('placeholder'));
    assert.ok(lines.some(l=>l.flags.includes('long-tutorial')&&!l.silent));
    const {spokenText}=await import('../../tools/voice/editorial.mjs');
    assert.equal(spokenText('400 km, 3.000 cr, XPDR, PDC, I, II, III, Mourning Line.','de'),'vierhundert Kilometer, dreitausend Credits, Transponder, P-D-C, eins, zwei, drei, Mourning Line.');
    assert.equal(spokenText('Thor, gegen dich liegt ein Haftbefehl vor.','de'),'Tor, gegen dich liegt ein Haftbefehl vor.');
    assert.equal(spokenText('Thor, weapons cold.','en'),'Thor, weapons cold.');
});
test('stock lines keep one performer per group and pilots keep a stable seeded voice',async()=>{
    const {voiceFor}=await import('../../src/game/shipVoices.js');
    assert.match(voiceFor({seed:4,faction:'pirates'}),/^pirate-novice-[ab]$/);
    const {stockVoicePools}=await import('../../src/game/shipVoices.js');
    const cast=await readJson(join(author,'casting.json'));
    for(const [group,voices] of Object.entries(stockVoicePools))
        assert.deepEqual(voices,Object.keys(cast).filter(v=>cast[v].groups?.includes(group)));
    for(const faction of ['alliance','concord'])
        assert.ok(stockVoicePools['stock-patrol-'+faction].includes(voiceFor({faction,role:'patrol',seed:22})));
    assert.equal(voiceFor({voiceGroup:'stock-kestrel',seed:4}),'civil-d');
    assert.match(voiceFor({voiceGroup:'stock-false-distress',seed:5}),/^pirate-/);
    const group='stock-pirate-ace',pools={[group]:['a','b']},pilot={seed:44,voiceGroup:group};
    assert.equal(voiceFor(pilot,pools),voiceFor({...pilot},pools));
    assert.deepEqual(new Set(Array.from({length:20},(_,seed)=>voiceFor({...pilot,seed},pools))),new Set(['a','b']));
    const entries=(await readJson(join(author,'script.json'))).lines.filter(l=>l.speaker===group&&!l.silent);
    for(const pool of Map.groupBy(entries,l=>l.text.de).values())assert.equal(new Set(pool.map(l=>l.voice)).size,1);
    assert.equal(new Set(entries.filter(l=>l.source.key.includes('ace.taunt.')).map(l=>l.voice)).size,2);
});
test('a voice requires the displayed wording and the selected speaker and cue',async()=>{
    const {findCue,voiceHash}=await import('../../src/game/voiceChannel.js');
    const hash=await voiceHash('Hallo!'),cue={speaker:'mara',hash,file:'de/mara/hello.mp3'},manifest={hello:cue};
    assert.equal(findCue(manifest,'mara',hash,'hello'),cue);
    assert.equal(findCue(manifest,'mara',await voiceHash('Hallo.'),'hello'),undefined);
    assert.equal(findCue(manifest,'rin',hash),undefined);
    assert.equal(findCue(manifest,'mara',hash,'elsewhere'),undefined);
    const distress={'stock-false-distress.signal':{speaker:'pirate-veteran-b',text:'Sendet Hilfe!',hash:'other'}};
    assert.equal(findCue(distress,'stock-false-distress',hash,undefined,'Echo: „Sendet Hilfe!“\n\nEin Kontakt blinkt.'),distress['stock-false-distress.signal']);
    assert.equal(findCue(distress,'stock-distress',hash,undefined,'Echo: „Sendet Hilfe!“'),undefined);
    assert.equal(findCue(distress,'pirate-veteran-a',hash,undefined,'Sendet Hilfe!'),undefined);
});

test('a late decode stays silent and a story line owns the voice channel',async()=>{
    const {VoiceChannel}=await import('../../src/game/voiceChannel.js');
    let started=0,stopped=0,release;
    const channel=new VoiceChannel({
        context:{state:'running'}, startSpeech(){started++;return {stop(){stopped++;},disconnect(){}};},endSpeech(){},
    });
    channel.available=()=>true;
    const text='Hallo',cue={speaker:'rin',hash:(await import('../../tools/voice/common.mjs')).digest(text),text,file:'rin.mp3'};
    channel.manifest=async()=>({rin:cue});
    channel.buffer=()=>new Promise(resolve=>{release=resolve;});
    const late=channel.play('rin',text);
    assert.equal(await late.done,false);
    release({});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(started,0);
    channel.buffer=async()=>({});
    const bark=channel.play('rin',text,{story:false});
    await new Promise(resolve=>setTimeout(resolve,10));
    const story=channel.play('rin',text);
    assert.equal(await bark.done,true);
    assert.equal(channel.play('rin',text,{story:false}),undefined);
    assert.equal(channel.current,story);
    channel.stop(story);
    assert.equal(stopped,1);
});

test('voice QA accepts directional name aliases, spaced compounds and close phonetic spellings',async()=>{
    const {matchTranscript,scriptVocabulary}=await import('../../tools/voice/transcript.mjs');
    const vocab=scriptVocabulary([{text:{en:'Visit Triskel.',de:'Auf Triskel verläuft die Schildleitung.'}}]);
    for (const [expected,heard] of [
        ['Mourning Line','Morningline'],['Wracks','Wrax'],['Concord','Concorde'],['Concord','Konkord'],
        ['Rin','Rinn'],['Rin','RIN'],['Rin','innen'],['Cairn Yard','Carnyard'],['Balor','Barlor'],
        ['Vesper','Vespa'],['P-D-C','PDCDC'],['Hangar','Hanger'],['Drohnen','Dronen'],['Backbord','Backboard'],
        ['Nachbrenner weg!','Nach Brennaweck'],['Trägerhangar','Trägerhanger'],['Reparaturdrohnen','Reparaturdronen'],
        ['Backbordkanone','Backboard-Kanone'],['Concord-Patrouillen','Konkordpatrouillen'],
        ['hier freizulegen','hier frei zu legen'],['zweitausend Kilometer','2.000 km'],['dreißig Kilometer','30km'],
        ['Triskel','Triskal'],['Schildleitung','Schiltleitung'],
    ]) assert.deepEqual(matchTranscript(expected,heard,'de',0.90,vocab).edits,[],expected+' / '+heard);
    assert.ok(matchTranscript('Wracks','Wrax','en',0.95,vocab).edits.length);
});

test('voice QA retains content words, negation, verb meaning and the minor-inflection gate',async()=>{
    const {matchTranscript,scriptVocabulary}=await import('../../tools/voice/transcript.mjs');
    const vocab=scriptVocabulary([{text:{de:'Öffne den Hangar.',en:'Open the Hangar.'}}]);
    for (const [expected,heard] of [
        ['Feuere nicht.','Feuere.'],['Feuer!','Automatische Stimme: Feuer!'],['Kein Signal.','Ein Signal.'],['Die Schilde halten nicht.','Die Schilde halten nichts.'],
        ['Flieg in den Hangar.','Flieg in den.'],['Rin meldet sich.','Du innen meldet sich.'],
        ['Flieg zur Mourning Line.','Flieg zur Morning.'],['Reparaturdrohnen','Dronen'],
        ['Er startet.','Er startete.'],['Er landet.','Er landete.'],['Ich gehe.','Ich stehe.'],
        ['Dann entert sie das Wrack.','Dann ändert sie das Wrack.'],['Ich flieg.','Ich fliegt.'],
    ]) assert.ok(matchTranscript(expected,heard,'de',0.99,vocab).edits.length,expected+' / '+heard);
    const match=similarity=>matchTranscript('Flieg zur Station.','Fliegt zur Station!','de',similarity,vocab);
    assert.equal(match(0.8499).edits.length,1);
    assert.deepEqual(match(0.85).edits,[]);
    assert.deepEqual(match(0.85).minor,[{expected:['flieg'],heard:['fliegt']}]);
});

test('short voice QA uses the raw score and a speaker or reference baseline only below two seconds',async()=>{
    const {addAnchor,actorBaseline,bestTake,judgeTake}=await import('../../tools/voice/production-qa.mjs');
    const anchors=new Map();
    for (const [id,score] of [['one',0.80],['two',0.86],['two',0.86]])
        addAnchor(anchors,'rin/de',{takeHash:id,speechSeconds:1.6,similarity:score});
    const baseline=actorBaseline(anchors,'rin/de');
    assert.ok(Math.abs(baseline-0.83)<1e-8);
    assert.equal(actorBaseline(anchors,'mara/de'),null);
    const take={n:1,transcript:'Feuer!',similarity:0.73,speechSeconds:1.99,paddedSimilarity:0.95,windowMedian:0.84};
    const options={text:'Feuer!',language:'de',baseline};
    assert.ok(judgeTake(take,options).passed);
    assert.equal(judgeTake({...take,similarity:0.7299},options).passed,false);
    assert.equal(judgeTake(take,{...options,baseline:null}).passed,false);
    assert.ok(judgeTake({...take,similarity:0.74},{...options,baseline:null}).passed);
    assert.equal(judgeTake({...take,speechSeconds:2},options).passed,false);
    assert.ok(judgeTake({...take,speechSeconds:2,similarity:0.8},options).passed);
    assert.equal(judgeTake(take,{...options,text:'Kein Feuer!'}).passed,false);
    const weak=judgeTake(take,options),strong=judgeTake({...take,n:2,similarity:0.79},options);
    assert.equal(bestTake([weak,strong]).n,2);
});
