import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {adventureScript, extract, makeLine, preservePoolIds} from '../../tools/voice/extract-script.mjs';
import {author, readJson, root} from '../../tools/voice/common.mjs';
import {createClient, Ledger} from '../../tools/voice/client.mjs';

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
    assert.ok(script.lines.some(l=>l.text.en.startsWith('{energy} from your capacitor') && l.flags.includes('placeholder')));
});

test('new radio roles keep English Sound takes and use locked German OpenRouter references',async()=>{
    const {lines}=await readJson(join(author,'script.json'));
    const radio=lines.filter(l=>l.speaker.startsWith('intercept-') || l.speaker.startsWith('approach-'));
    const {reference}=await import('../../tools/voice/references.mjs');
    assert.equal(radio.length,14);
    for(const line of radio){
        assert.deepEqual(line.provider,{en:'sound',de:'openrouter'});
        const ref=await reference(line.speaker+'-de',line.register);
        assert.equal(ref.language,'de');
        assert.equal(ref.speaker,line.speaker);
    }
    const echo=radio.find(l=>l.speaker==='intercept-echo');
    assert.equal(echo.text.de.match(/\[Husten\]/g).length,2);
    assert.doesNotMatch(echo.spoken.de,/Husten/);
    assert.match(echo.spoken.de,/Platz sieben.*Platz neun/);
});

test('required dialogue ships the correct actor, exact script and an audio file in both languages', async()=>{
    const {lines}=await readJson(join(author,'script.json'));
    // These are pre-existing, individually reviewed QA holds. A text change
    // invalidates its exception. New lines must ship with both performances.
    const held=await readJson(join(author,'held.json'));
    const {voiceManifest:en}=await import('../../src/game/voiceManifest-en.js');
    const {voiceManifest:de}=await import('../../src/game/voiceManifest.js');
    const errors=[];
    for(const [lang,manifest] of Object.entries({en,de})){
        for(const line of lines){
            if(line.silent || line.reuseOnly)continue;
            const cue=manifest[line.id], label=lang+' '+line.id;
            if(!cue){
                if(!line.hash[lang] || held[lang][line.id]!==line.hash[lang])errors.push('Missing recording '+label);
                continue;
            }
            if(cue.hash!==line.hash[lang] || cue.text!==line.text[lang] ||
                cue.speaker!==(line.voice??line.speaker) || cue.context!==line.context)
                errors.push('Stale recording '+label);
            if(!cue.file.startsWith('assets/audio/voice/'+lang+'/') || !(cue.duration>0)
                || !statSync(join(root,cue.file),{throwIfNoEntry:false})?.size)
                errors.push('Missing audio '+label);
        }
    }
    assert.deepEqual(errors,[]);
});

test('regulars speak their own lines in both languages, including priced offers and off-ship calls', async t=>{
    const {CAST,regularId,whereIs,note}=await import('../../src/game/barRegulars.js');
    const {regularConversation}=await import('../../src/game/barTales.js');
    const {createNewSave}=await import('../../src/game/save.js');
    const {getLanguage,setLanguage}=await import('../../src/game/i18n.js');
    const initial=getLanguage();
    t.after(()=>setLanguage(initial));
    const {lines}=await readJson(join(author,'script.json'));
    const cast=await readJson(join(author,'casting.json'));
    const actors=new Set(CAST.map(regularId));
    const own=lines.filter(l=>actors.has(l.speaker));
    for(const key of CAST){
        const speaker=regularId(key),actor=cast[speaker];
        assert.equal(own.find(l=>l.id===actor.auditionCue)?.spoken.de,actor.audition);
        assert.ok(actor.pick);
        assert.ok(own.some(l=>l.speaker===speaker && l.id.includes('.greeting.')));
    }
    for(const language of ['en','de']){
        setLanguage(language);
        const save=createNewSave(42,{tutorial:false});
        for(const key of CAST){
            const nodes=regularConversation(save,key,whereIs(save,key)).nodes;
            const texts=new Set(own.filter(l=>l.speaker===regularId(key) && l.context==='station').map(l=>l.text[language]));
            for(const [id,node] of Object.entries(nodes)){
                if(id.startsWith('talk-'))continue; // Each story excludes its subjects.
                assert.equal(texts.has(node.text[language]),!node.silent,key+' '+id+' '+language);
            }
            assert.ok(nodes.start.choices.every(c=>!texts.has(c.label[language])));
        }
        note(save,'pump-sold');
        const offer=regularConversation(save,'suki','azure').nodes.offer;
        const cut=own.find(l=>l.id==='regular-suki.bartales.nodes.offer.cut');
        assert.equal(cut.text[language],offer.text[language]);
        assert.doesNotMatch(cut.spoken[language],/\d|\bcr\b/i);
        const part=own.find(l=>l.id==='regular-suki.bartales.nodes.part');
        assert.ok(part.text[language].includes(part.spoken[language]));
        assert.match(part.spoken[language],/^(That’s|Die ist)/);
    }
    assert.ok(!own.some(l=>l.id.endsWith('nodes.paper') || l.id.endsWith('kit.bartales.nodes.talk-azure-sick')));
    assert.match(own.find(l=>l.id==='regular-suki.bartales.nodes.start').spoken.en,/and I’ve started/);
    assert.match(own.find(l=>l.id==='regular-pearl.bartales.nodes.start').spoken.en,/and I pass/);
    const calls=lines.filter(l=>l.source.file==='src/game/barFlight.js');
    assert.equal(new Set(calls.map(l=>l.source.key)).size,14);
    assert.ok(calls.every(l=>l.context==='radio'));
    assert.ok(calls.some(l=>l.id==='regular-cass.barflight.lines.bypass' && l.register==='urgent'));
    assert.ok(calls.some(l=>l.id==='regular-suki.barflight.lines.hello' && l.register==='calm'));
});

test('each Squadron Run wing voice has the exact bilingual radio calls',async()=>{
    const {SQUAD_RADIO}=await import('../../src/game/squadRadio.js');
    const {stockVoicePools}=await import('../../src/game/shipVoices.js');
    const {DE_CATALOG}=await import('../../src/game/i18n-de.js');
    const {lines}=await readJson(join(author,'script.json'));
    assert.ok(lines.some(l=>l.id==='stock-range.arenasweep.updatearenasweep.runradio.0' && l.silent));
    for (const warning of ['fighter','hunters','group'])
        assert.ok(lines.some(l=>l.id==='stock-range.arenabattle.warning.'+warning));
    const calls=lines.filter(l=>l.source.file==='src/game/squadRadio.js');
    assert.equal(calls.length,Object.keys(SQUAD_RADIO).length*stockVoicePools['stock-wing'].length);
    for(const [key,text] of Object.entries(SQUAD_RADIO))for(const actor of stockVoicePools['stock-wing']){
        const line=calls.find(l=>l.speaker===actor && l.source.key==='SQUAD_RADIO.'+key);
        assert.deepEqual(line.text,text);
        assert.equal(DE_CATALOG[text.en],text.de);
        assert.equal(line.context,'radio');
        assert.equal(line.register,'urgent');
        assert.ok(!line.silent);
    }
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

const keyUrl='https://openrouter.ai/api/v1/key';
const quotaResponse=remaining=>Response.json({data:{label:'private-account',
    free_model_daily_requests:{used:1000-remaining,limit:1000,remaining}}});

function mockVoice(t,quota) {
    t.mock.property(process,'env',{OPENROUTER_API_KEY:'fixture-secret'});
    const calls={checks:0,posts:0,logs:[]};
    t.mock.method(console,'log',(...args)=>calls.logs.push(args));
    t.mock.method(globalThis,'fetch',async(url,request)=>{
        assert.equal(request.headers.Authorization,'Bearer fixture-secret');
        if(url===keyUrl){
            assert.equal(request.method,'GET');
            assert.ok(request.signal);
            return quota(++calls.checks);
        }
        assert.equal(url,'https://openrouter.ai/api/v1/audio/speech');
        calls.posts++;
        return new Response('ID3test',{headers:{'content-type':'audio/mpeg'}});
    });
    return calls;
}

function seededLedger(t,count,options={}) {
    const ledger=new Ledger(':memory:',options);
    t.after(()=>ledger.close());
    ledger.db.prepare(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO requests(day,batch,lease) SELECT ?, '', 0 FROM n`).run(count,new Date().toISOString().slice(0,10));
    return ledger;
}

test('OpenRouter allows speech past 900 UTC attempts and keeps ten requests in reserve',async t=>{
    const calls=mockVoice(t,()=>quotaResponse(11));
    const ledger=seededLedger(t,900);
    const client=await createClient({ledger});
    assert.equal(await client.full(),false);
    await client.speech('Last available take');
    assert.equal(ledger.used(),901);
    assert.equal(await client.full(),true);
    await assert.rejects(client.speech('Over quota'),/OpenRouter.*cap reached/);
    assert.equal(calls.posts,1);
    assert.equal(calls.checks,1);
    assert.equal(calls.logs.length,1);
    assert.match(JSON.stringify(calls.logs),/OpenRouter/);
    assert.doesNotMatch(JSON.stringify(calls.logs),/private-account|fixture-secret/);
});

test('concurrent requests share one refresh after 25 reservations',async t=>{
    const calls=mockVoice(t,n=>quotaResponse(n===1?333:10));
    const client=await createClient({file:':memory:'});
    t.after(()=>client.close());
    for(let i=0;i<25;i++)await client.speech('Take');
    assert.equal(calls.checks,1);
    await Promise.all(Array.from({length:4},()=>assert.rejects(client.speech('Over quota'),/OpenRouter/)));
    assert.equal(calls.checks,2);
    assert.equal(calls.posts,25);
});

test('a second connection counts live leases and reservations made during its key check',async t=>{
    const pending=Promise.withResolvers();
    const calls=mockVoice(t,n=>n===1?quotaResponse(12):pending.promise);
    const dir=mkdtempSync(join(tmpdir(),'vr-voice-')), file=join(dir,'requests.sqlite');
    const a=new Ledger(file), b=new Ledger(file);
    t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true});});
    const first=await createClient({ledger:a});
    const id=a.reserve();
    const opening=createClient({ledger:b});
    a.release(id);
    await first.speech('Second reservation');
    pending.resolve(quotaResponse(12));
    const second=await opening;
    assert.equal(await second.full(),true);
    await assert.rejects(first.speech('Over quota'),/OpenRouter/);
    assert.equal(calls.posts,1);
});

test('failed, timed out or missing key counters fall back to 900 UTC attempts without leaking details',async t=>{
    const calls=mockVoice(t,n=>{
        if(n===1)return new Response('private-account',{status:503});
        if(n===2)throw new DOMException('private-account','TimeoutError');
        return Response.json({data:{label:'private-account'}});
    });
    for(let i=0;i<3;i++){
        const ledger=seededLedger(t,899,{cap:1000});
        const client=await createClient({ledger});
        await client.speech('Last fallback take');
        assert.equal(await client.full(),true);
        await assert.rejects(client.speech('Over quota'),/UTC daily/);
    }
    assert.equal(calls.posts,3);
    assert.equal(calls.logs.length,3);
    for(const log of calls.logs)assert.match(log.join(' '),/900.*fallback/);
    assert.doesNotMatch(JSON.stringify(calls.logs),/private-account|fixture-secret/);
});

test('explicit UTC and batch caps still limit remote allowance',async t=>{
    const calls=mockVoice(t,()=>quotaResponse(333));
    process.env.VOICE_DAILY_CAP='1000';
    const daily=await createClient({ledger:seededLedger(t,999)});
    await daily.speech('Last UTC attempt');
    await assert.rejects(daily.speech('Over quota'),/UTC daily/);
    process.env.VOICE_BATCH='phase';
    process.env.VOICE_BATCH_CAP='1';
    const batch=await createClient({file:':memory:'});
    t.after(()=>batch.close());
    await batch.speech('Last batch attempt');
    assert.equal(await batch.full(),true);
    await assert.rejects(batch.speech('Over quota'),/batch/);
    assert.equal(calls.posts,2);
});

test('TTS retries are metered and only successful MP3 responses are accepted', async t=>{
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
        if(url===keyUrl)return quotaResponse(333);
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
    assert.ok(get('wanderer.tutorialruntime.onetask.talk-paul')?.silent);
    assert.ok(get('paul.tutorialruntime.tutorialflightguidance.incoming')?.spoken.de);
    assert.ok(!get('rin.tutorialruntime.tutorialflightguidance.incoming'));
    assert.equal(get('rin.tutorialruntime.onetask.defeat-raider'),undefined);
    assert.deepEqual(get('rin.tutorialruntime.tutorialflightguidance.deploy').spoken,{en:'Deploy your miners.',de:'Starte die Abbaudrohnen.'});
    const guidance=lines.filter(l=>/^(oneTask|tutorialFlightGuidance|flightLesson)\./.test(l.source.key));
    assert.equal(new Set(guidance.map(l=>l.source.key)).size,25);
    const throttle=get('wanderer.tutorialcampaign.flightlesson.thrust.hint');
    assert.equal(throttle.silent,true);
    assert.match(throttle.text.en,/right glove/);
    assert.match(throttle.text.de,/rechten Handschuh/);
    assert.equal(guidance.filter(l=>!l.silent).length,18);
    const companion=lines.filter(l=>l.source.file==='src/game/companionRadio.js');
    assert.equal(companion.length,18);
    for(const l of [...companion,...guidance]){
        if(l.silent)continue;
        for(const text of Object.values(l.spoken))assert.doesNotMatch(text,/\b(tap|click|swipe|button|press|key|tippe|klick|wisch|taste|knopf|drück)\w*/i);
    }
    assert.deepEqual(guidance.filter(l=>l.source.key==='tutorialFlightGuidance.select-raider').map(l=>l.speaker),['rin']);
    assert.equal(get('rin.adventuredialogues.combat.nodes.targeting.text'),undefined);
    assert.equal(get('rin.tutorialruntime.announceminingreserve.showpilotline.0').spoken.en,'Another one!');
    for(const l of guidance.filter(l=>!l.silent)){
        for(const lang of ['en','de'])assert.doesNotMatch(l.spoken[lang],/[{}]/);
    }
    assert.ok(get('mara.localcontracts.mara-bell-1.answer').spoken.de);
    const trade=get('rin.adventuredialogues.rin.nodes.trade.text');
    assert.doesNotMatch(trade.text.de,/\{ui\./);assert.match(trade.text.de,/MARKTPLATZ/);
    assert.match(trade.spoken.de,/Marktplatz/);assert.ok(!trade.flags.includes('placeholder'));
    assert.ok(lines.some(l=>l.flags.includes('long-tutorial')&&!l.silent));
    const {spokenText}=await import('../../tools/voice/editorial.mjs');
    assert.equal(spokenText('400 km, 3.000 cr, XPDR, PDC, I, II, III, Mourning Line.','de'),'vierhundert Kilometer, dreitausend Credits, Transponder, P-D-C, eins, zwei, drei, Mourning Line.');
    assert.equal(spokenText('Thor, gegen dich liegt ein Haftbefehl vor.','de'),'Tor, gegen dich liegt ein Haftbefehl vor.');
    assert.equal(spokenText('Thor, weapons cold.','en'),'Thor, weapons cold.');
});
test('removing a broadcast keeps the remaining announcer on the same take',async()=>{
    const {splitStock}=await import('../../tools/voice/editorial.mjs');
    const groups=['stock-local-radio'],cast={first:{groups},second:{groups}};
    const cue=id=>({id,speaker:groups[0],source:{file:'src/game/tutorialRadio.js',key:id},
        text:{de:id},spoken:{en:id,de:id}});
    const original=[cue('a'),cue('b')];
    splitStock(original,cast);
    const remaining=[cue('b')];
    splitStock(remaining,cast,original);
    assert.equal(remaining[0].voice,'second');
});

test('stock casting keeps the temperament draw stable across ranks and preserves the distress actors',async()=>{
    const {voiceFor,pirateVoicePools,stockVoicePools}=await import('../../src/game/shipVoices.js');
    const cast=await readJson(join(author,'casting.json'));
    for(const [group,voices] of Object.entries(stockVoicePools))
        assert.deepEqual(voices,Object.keys(cast).filter(v=>cast[v].groups?.includes(group)));
    for(const [temperament,voices] of Object.entries(pirateVoicePools)){
        const heard=new Set();
        for(let seed=0;seed<30;seed++){
            const pilot={seed,faction:'pirates',pilot:{tier:'novice',temperament}};
            const actor=voiceFor(pilot);
            heard.add(actor);
            for(const tier of ['veteran','ace'])assert.equal(voiceFor({...pilot,pilot:{tier,temperament}}),actor);
        }
        assert.deepEqual(heard,new Set(voices));
    }
    for(const faction of ['alliance','concord'])
        assert.ok(stockVoicePools['stock-patrol-'+faction].includes(voiceFor({faction,role:'patrol',seed:22})));
    assert.equal(voiceFor({voiceGroup:'stock-kestrel',seed:4}),'civil-d');
    const distress=Object.entries((await import('../../src/game/voiceManifest.js')).voiceManifest)
        .filter(([id])=>id.startsWith('stock-false-distress.'));
    assert.deepEqual(new Set(distress.map(([,c])=>c.speaker)),new Set(stockVoicePools['stock-false-distress']));
});

test('each actor owns every bark its temperament can say, including shared and ace lines',async()=>{
    const {pirateVoicePools}=await import('../../src/game/shipVoices.js');
    const {SKIRMISH_THANKS}=await import('../../src/game/routeRadio.js');
    const {PILOT_LINES}=await import('../../src/game/pilots.js');
    const {declaration,literal}=await import('../../tools/voice/source.mjs');
    const {GUILD_RANK_NAMES}=await import('../../src/game/data.js');
    const {lines}=await readJson(join(author,'script.json'));
    const game=name=>literal(declaration('game',name));
    const flatten=pool=>typeof pool==='string'?[pool]:Object.values(pool).flatMap(flatten);
    const shared=['MUG_DEMAND_LINES','MUG_EMPTY_LINES','MUG_SCARE_LINES','OPPORTUNITY_DEMAND_LINES',
        'OPPORTUNITY_EMPTY_LINES','SALVAGE_DEMAND_LINES','SEARCH_LOST_HOSTILE_LINES'].flatMap(game);
    shared.push(...game('GOLD_DEMAND_LINES').map(t=>t.replace('{seconds}',game('MUG_STANDOFF_SECONDS'))));
    const {tail,saved,...combat}=game('TACTICAL_LINES');
    for (const text of [...tail,...saved]) {
        const speakers=lines.filter(l=>l.text.en===text).map(l=>l.speaker);
        assert.deepEqual(new Set(speakers),new Set(['rin','paul','stock-wing']));
    }
    const {DEED_LINES}=await import('../../src/game/worldDeeds.js');
    shared.push(...flatten(combat),...flatten(PILOT_LINES.ace),...flatten(DEED_LINES.pirate),
        'Nothing worth the wait. Fly on, spacer.');
    for(const [type,actors] of Object.entries(pirateVoicePools)){
        const own=[...shared,...game('PIRATE_CHASE_LINES')[type],...flatten(PILOT_LINES[type])];
        if(type==='steady')own.push(SKIRMISH_THANKS.pirates);
        const expected=new Set(own.flatMap(t=>t.includes('{rank}')?GUILD_RANK_NAMES.bounty.map(r=>t.replace('{rank}',r)):t));
        for(const actor of actors){
            const rows=lines.filter(l=>l.speaker===actor && !l.source.key.startsWith('MEMORY_LINES.'));
            const spoken=new Set(expected);
            if(type==='aggressive'){
                const calls=literal(declaration('barFlight','LINES'));
                spoken.add(calls.alone.en);
                spoken.add(calls.schedule.en);
            }
            if(actor==='pirate-veteran-b'){
                const {STORY_LINES}=await import('../../src/game/storyCampaign.js');
                spoken.add(STORY_LINES.demand.text.en);
                spoken.add(STORY_LINES.cleanup.text.en);
            }
            assert.deepEqual(new Set(rows.map(l=>l.text.en)),spoken,actor);
            for(const l of rows){
                assert.equal(!!l.silent,l.text.en.includes('{demand}'),l.id);
                if(l.recordingId?.de){
                    const primary=lines.find(other=>other.id===l.recordingId.de);
                    assert.ok(primary.speaker===actor && primary.spoken.de===l.spoken.de && !primary.reuseOnly,l.id);
                }
            }
        }
    }
});

test('each rival has one guaranteed reading for every outcome and system; existing alternatives cost no requests',async()=>{
    const {rivalVoices,rivalReading,pirateVoicePools}=await import('../../src/game/shipVoices.js');
    const {MEMORY_LINES}=await import('../../src/game/careerMemory.js');
    const {SYSTEMS}=await import('../../src/game/galaxy.js');
    const {piratePriority}=await import('../../tools/voice/production-order.mjs');
    const {eligible}=await import('../../tools/voice/cast-references.mjs');
    const {lines}=await readJson(join(author,'script.json'));
    const common=lines.find(l=>l.source.key==='PILOT_LINES.aggressive.contact.2');
    for(const [temperament,actor] of Object.entries(rivalVoices)){
        assert.ok(pirateVoicePools[temperament].includes(actor));
        for(const event of ['killed-player','fled','player-ran','drive','guns','escape','death']){
            const templates=MEMORY_LINES[event];
            const systems=templates[0].includes('{system}')?Object.values(SYSTEMS).map(s=>s.name):[undefined];
            for(const system of systems){
                const pool=lines.filter(l=>l.speaker===actor && l.source.key.startsWith('MEMORY_LINES.'+event+'.') && l.system===system);
                assert.deepEqual(new Set(pool.map(l=>l.text.en)),new Set(templates.map(t=>t.replace('{system}',system))));
                const required=pool.filter(eligible);
                assert.equal(required.length,1);
                assert.equal(required[0].text.en,templates[rivalReading(actor,event,system)].replace('{system}',system));
                if(system)assert.ok(piratePriority(required[0])>piratePriority(common));
            }
        }
    }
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
    const english={'stock-distress.signal':{speaker:'civil-a',text:'Send help!',hash:'other'}};
    assert.equal(findCue(english,'civil-a',null,undefined,'Echo: “Send help!”'),english['stock-distress.signal']);
    assert.equal(findCue(english,'civil-a',null,undefined,'Echo: “Send help.”'),undefined);
});

test('docking warms the greeting and active tutorial without downloading later stories', async t=>{
    const {VoiceChannel}=await import('../../src/game/voiceChannel.js');
    const channel=new VoiceChannel({context:{},voiceVolume:1});
    t.after(()=>channel.dispose());
    const station=(speaker,text)=>({speaker,text,context:'station'});
    channel.index=Promise.resolve({
        'rin.storycampaign.mum':station('rin','Later'),
        'rin.data.rin-vek.lines.0':station('rin','Hello'),
        'rin.radio':{speaker:'rin',context:'radio',text:'Hello'},
        'mara.data.mara-vek.lines.0':station('mara','Hello'),
        'mara.adventuredialogues.mara.nodes.welcome.text':station('mara','Welcome'),
        'mara.adventuredialogues.debrief.nodes.return.text':station('mara','Debrief'),
    });
    const loaded=[];
    channel.buffer=async cue=>loaded.push(cue.text);
    await channel.station([{person:'rin-vek',text:'Hello'},{person:'mara-vek',scene:'mara'}]);
    assert.deepEqual(loaded,['Hello','Welcome']);
    await channel.station([{person:'rin',text:'Later'}]);
    assert.deepEqual(loaded,['Hello','Welcome','Later']);
});

test('a rival plays its greeting and upgrades as one exact, same-actor transmission',async t=>{
    const {VoiceChannel}=await import('../../src/game/voiceChannel.js');
    const actor='pirate-veteran-b';
    const clips=[['fled.0.system-test','Meridian!'],['drive.0','Neuer Antrieb.'],['guns.2','Bessere Waffen.']];
    const manifest=Object.fromEntries(clips.map(([id,text],i)=>[
        actor+'.careermemory.memory_lines.'+id,{speaker:actor,text,file:String(i),context:'radio'},
    ]));
    const rendered=[];
    let started;
    const playing=new Promise(resolve=>{started=resolve;});
    const channel=new VoiceChannel({
        context:{state:'running',createBuffer(channels,length){
            const samples=new Float32Array(length);
            return {samples,copyToChannel(part,channel,offset){samples.set(part,offset);}};
        }},
        startSpeech(buffer){rendered.push([...buffer.samples]);started(true);return {stop(){},disconnect(){}};},endSpeech(){},
    });
    t.after(()=>channel.dispose());
    channel.available=()=>true;
    channel.manifest=async()=>manifest;
    channel.buffer=async cue=>({length:1,sampleRate:24000,getChannelData:()=>Float32Array.of(Number(cue.file))});
    const full=clips.map(([,text])=>text).join(' ');
    const ticket=channel.play(actor,full,{story:false});
    assert.ok(await Promise.race([playing,ticket.done]));
    channel.stop(ticket);
    assert.deepEqual(rendered,[[0,1,2]]);
    for(const text of [full+'!',full.replace(' Neuer','  Neuer'),full.replace('Neuer Antrieb.','Unbekannt.')])
        assert.equal(await channel.play(actor,text).done,false);
    assert.equal(await channel.play('pirate-veteran-a',full).done,false);
});

test('a late decode stays silent and a story line owns the voice channel',async t=>{
    const {VoiceChannel}=await import('../../src/game/voiceChannel.js');
    let started=0,stopped=0,release;
    const channel=new VoiceChannel({
        context:{state:'running'}, startSpeech(){started++;return {stop(){stopped++;},disconnect(){}};},endSpeech(){},
    });
    t.after(()=>channel.dispose());
    channel.available=()=>true;
    const text='Hallo',cue={speaker:'rin',hash:(await import('../../tools/voice/common.mjs')).digest(text),text,file:'rin.mp3'};
    channel.manifest=async()=>({rin:cue});
    channel.buffer=()=>new Promise(resolve=>{release=resolve;});
    const late=channel.play('rin',text,{story:false});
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
        ['Backbordkanone','Backboard-Kanone'],['Concord-Patrouillen','Konkordpatrouillen'],['Navrechner','Nafrechner'],
        ['hier freizulegen','hier frei zu legen'],['zweitausend Kilometer','2.000 km'],['dreißig Kilometer','30km'],
        ['Triskel','Triskal'],['Schildleitung','Schiltleitung'],
    ]) assert.deepEqual(matchTranscript(expected,heard,'de',0.90,vocab).edits,[],expected+' / '+heard);
    assert.ok(matchTranscript('Wracks','Wrax','en',0.95,vocab).edits.length);
});

test('voice QA aligns complete phrase aliases in both directions, including shared end words',async()=>{
    const {matchTranscript}=await import('../../tools/voice/transcript.mjs');
    for(const [a,b] of [
        ['eleven forty','1140'],['eleven forty','one thousand one hundred forty'],
        ['eleven forty','eleven hundred forty'],["Ada Vek’s","out of Vex's"],["Cargo's",'Car goes'],
    ])for(const [expected,heard] of [[a,b],[b,a]]){
        const result=matchTranscript('Say '+expected+' again.','Say '+heard+' again.','en',0.9);
        assert.deepEqual(result.edits,[],expected+' / '+heard);
        assert.deepEqual(result.matches.map(m=>m.type),['alias']);
    }
    for(const [expected,heard] of [
        ['eleven forty','one thousand forty'],['eleven forty','1141'],["Ada Vek's","out of not Vex's"],
        ["Cargo's not here",'Car goes here'],["Cargo's here",'Car goes nowhere here'],['vex','Vek'],
    ])assert.ok(matchTranscript(expected,heard,'en',0.99).edits.length,expected+' / '+heard);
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

test('cross-language QA uses the same ceiling on short and long English takes',async()=>{
    const {similarityOptions,judgeTake}=await import('../../tools/voice/production-qa.mjs');
    const take={transcript:'Fire!',similarity:0.65,speechSeconds:1.9,paddedSimilarity:0.95,windowMedian:0.91};
    const options={text:'Fire!',language:'en',...similarityOptions({language:'de'},'en')};
    assert.equal(judgeTake(take,options).passed,true);
    assert.equal(judgeTake({...take,speechSeconds:2},options).passed,true);
    assert.equal(judgeTake({...take,similarity:0.649},options).passed,false);
    assert.deepEqual(similarityOptions({language:'en'},'en'),{threshold:0.8});
    assert.deepEqual(similarityOptions({language:'de'},'de'),{threshold:0.8});
});

test('an ordinary line gets one retake before it waits for the listener',async()=>{
    const {takesSettled}=await import('../../tools/voice/production-qa.mjs');
    const misheard=(n,heard)=>({n,passed:false,edits:[{expected:['vermasselt'],heard:[heard]}]});
    const timbre=n=>({n,passed:false,edits:[]});
    const line={flags:[]};
    assert.equal(takesSettled([misheard(1,'vermuzzelt')],line),false);
    assert.ok(takesSettled([misheard(1,'vermuzzelt'),misheard(2,'vermasselte')],line));
    assert.ok(takesSettled([timbre(1),timbre(2)],line));
    assert.equal(takesSettled([misheard(1,'x'),misheard(2,'y')],{flags:['long-tutorial']}),false);
    assert.ok(takesSettled([timbre(1),timbre(2),timbre(3)],{flags:['long-tutorial']}));
});

test('a directed alternative only appends to two held takes with a matching script and no decision',async()=>{
    const {canRetakeHeld}=await import('../../tools/voice/production-qa.mjs');
    const held={hash:'same',attempts:[{n:1,passed:false},{n:2,passed:false}]};
    const line={flags:[]};
    assert.ok(canRetakeHeld(held,line,'same'));
    assert.ok(!canRetakeHeld(undefined,line,'same'));
    assert.ok(!canRetakeHeld(held,line,'changed'));
    assert.ok(!canRetakeHeld(held,line,'same',{take:1}));
    assert.ok(!canRetakeHeld(held,{flags:['long-tutorial']},'same'));
    const directed={...held,attempts:[...held.attempts,{n:3,passed:false,origin:'Directed alternative'}]};
    assert.ok(canRetakeHeld(held,line,'same',null,true));
    assert.ok(canRetakeHeld(directed,line,'same',null,true));
    assert.ok(!canRetakeHeld(directed,line,'same'));
    assert.ok(!canRetakeHeld(directed,line,'same',{take:1},true));
    directed.attempts[2].origin='Natural alternative';
    assert.ok(!canRetakeHeld(directed,line,'same',null,true));
    for (const patch of [
        {audioHash:'accepted'}, {listenerApproved:true},
        {attempts:[held.attempts[0]]}, {attempts:[...held.attempts,{n:3,passed:false}]},
        {attempts:[held.attempts[0],{n:2,passed:true}]},
    ]) assert.ok(!canRetakeHeld({...held,...patch},line,'same'));
});

test('retired radio slots never enter runtime pools and surviving recordings retain their source indices',async()=>{
    const {PILOT_CUES,PILOT_LINES}=await import('../../src/game/pilots.js');
    const {lines}=await readJson(join(author,'script.json'));
    const kept={
        timid:{contact:[1,3],proximity:[1],pressed:[],distress:[0,2,5]},
        aggressive:{contact:[2,3],proximity:[1],threat:[0,2],gloat:[0,2],pressed:[0,3]},
        flamboyant:{contact:[0,3],proximity:[1],taunt:[0,2,4],gloat:[0,3],pressed:[0,2]},
        ace:{taunt:[0,1],gloat:[1,2]},
    };
    for(const [type,events] of Object.entries(kept))for(const [event,slots] of Object.entries(events)){
        const key='PILOT_LINES.'+type+'.'+event+'.';
        const rows=lines.filter(l=>l.source.key.startsWith(key));
        assert.deepEqual(new Set(rows.map(l=>l.source.key)),new Set(slots.map(i=>key+i)));
        assert.deepEqual(PILOT_LINES[type][event],slots.map(i=>PILOT_CUES[type][event][i]));
        for(const row of rows){
            assert.equal(row.id,row.speaker+'.pilots.'+row.source.key.toLowerCase());
            assert.equal(row.text.en,PILOT_CUES[type][event][Number(row.source.key.split('.').at(-1))]);
        }
    }
});

test('startup hold cancels unused concourse voice warmups on immediate launch and decodes speech at 24 kHz',async t=>{
    const {VoiceChannel}=await import('../../src/game/voiceChannel.js');
    const fetch=globalThis.fetch;
    let fetches=0,manifestLoads=0,decodedRates=[];
    globalThis.fetch=async()=>{fetches+=1;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};};
    t.after(()=>{globalThis.fetch=fetch;});
    let hold=true;
    const audio={
        context:{state:'running'},voiceVolume:1,stationMode:true,
        networkHold:()=>hold,networkQuiet:()=>false,
        bank:{decode:async(_,rate)=>{decodedRates.push(rate);return {length:24000,sampleRate:rate};}},
    };
    const channel=new VoiceChannel(audio);
    t.after(()=>channel.dispose());
    const realManifest=channel.manifest.bind(channel);
    channel.manifest=async()=>{manifestLoads+=1;return realManifest();};
    const concourse=channel.station([{person:'mara-vek',text:'Willkommen'}]);
    channel.pilot('announcer-b');
    channel.pilot('concord-b');
    await new Promise(resolve=>setTimeout(resolve,50));
    assert.equal(manifestLoads,0,'startup veil holds voice manifest imports');
    audio.stationMode=false;
    hold=false;
    await concourse;
    assert.equal(manifestLoads,0,'launching from the concourse skips station voice manifest and greeting downloads');
    assert.equal(fetches,0);
    const buf=await channel.buffer({file:'assets/audio/voice/de/mara/test.mp3'});
    assert.deepEqual(decodedRates,[24000]);
    assert.equal(buf.sampleRate,24000);
});
