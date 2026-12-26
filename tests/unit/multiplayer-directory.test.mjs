import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Directory,networkPrefix} from '../../tools/multiplayer/rooms/directory.mjs';

function fixture(t) {
    const db=new DatabaseSync(':memory:');
    t.after(()=>db.close());
    const directory=new Directory((sql,...values)=>db.prepare(sql).all(...values));
    const run=(action,body={},network='home',now=0)=>structuredClone(directory.run({...body,action},network,now));
    const listing={name:'Helix',listed:true,seats:3};
    const owner=run('create',listing);
    return {directory,run,owner,listing,host:{...owner,...listing}};
}

test('discovery only lists live, visible rooms on the same network and never includes credentials',t=>{
    const {run,owner,host,directory}=fixture(t);
    const listed={rooms:[{id:owner.room,name:'Helix',seats:3}]};
    assert.deepEqual(run('list'),listed);
    assert.deepEqual(run('list',{},'other').rooms,[]);
    assert.deepEqual(run('list',{},'home',20000).rooms,[]);
    run('poll',{...host,seats:0});
    assert.deepEqual(run('list').rooms,[]);
    assert.throws(()=>run('join',{code:owner.code}),{status:409});
    run('poll',{...host,listed:false});
    assert.deepEqual(run('list').rooms,[]);
    const remote=run('join',{code:owner.code,name:'Rin'},'other');
    assert.equal(run('poll',{...host,listed:false}).requests[0].name,'Rin');
    run('finish',remote);
    run('poll',host,'other',5000);
    assert.deepEqual(run('list',{},'other',5100),listed);
    assert.deepEqual(run('list',{},'home',5100).rooms,[]);
    assert.equal(directory.prune(96000),false);
    assert.throws(()=>run('poll',host,'home',96000),{status:410});
});

test('host approval gates WebRTC, guest secrets are isolated, cleanup is final',t=>{
    const {run,owner,host}=fixture(t);
    const guest=run('join',{room:owner.room,name:'Rin'});
    const other=run('join',{code:owner.code,name:'Paul'});
    assert.throws(()=>run('read',{...guest,key:other.key}),{status:403});
    assert.throws(()=>run('approve',guest),{status:403});
    assert.throws(()=>run('offer',{...guest,offer:'VR1.test'}),{status:403});
    assert.deepEqual(run('poll',host).offers,[]);
    assert.equal(run('read',guest).approved,false);
    run('decline',{...owner,id:other.id});
    assert.match(run('read',other).error,/declined/);
    run('approve',{...owner,id:guest.id});
    assert.equal(run('read',guest).approved,true);
    run('offer',{...guest,offer:'VR1.hi'});
    assert.deepEqual(run('poll',host).offers,[{id:guest.id,name:'Rin',offer:'VR1.hi'}]);
    run('answer',{...owner,id:guest.id,answer:'VR1.ok'});
    assert.deepEqual(run('read',guest),{answer:'VR1.ok'});
    run('finish',guest);
    assert.throws(()=>run('read',guest),{status:403});
    run('close',owner);
    assert.deepEqual(run('list').rooms,[]);
    assert.throws(()=>run('poll',host),{status:410});
});

test('expired and cancelled requests disappear, codes are rate-limited per network',t=>{
    const {run,owner,host}=fixture(t);
    const guest=run('join',{code:owner.code});
    run('finish',guest);
    assert.deepEqual(run('poll',host).requests,[]);
    run('join',{code:owner.code});
    assert.deepEqual(run('poll',host,'home',61000).requests,[]);
    const code=owner.code==='1111'?'1112':'1111';
    for (let i=0;i<20;i++) assert.throws(()=>run('join',{code},'elsewhere',62000),{status:404});
    assert.throws(()=>run('join',{code:owner.code},'elsewhere',63000),{status:429});
    assert.ok(run('join',{code:owner.code},'home',63000).id);
});

test('IPv6 device addresses in one /64 share a hint, separate prefixes do not',()=>{
    assert.equal(networkPrefix('2001:0db8::1'),networkPrefix('2001:db8:0:0:1234:abcd:0:2'));
    assert.notEqual(networkPrefix('2001:db8:0:1::1'),networkPrefix('2001:db8::1'));
    assert.notEqual(networkPrefix('192.0.2.1'),networkPrefix('192.0.2.2'));
    assert.equal(networkPrefix(null),'');
});

test('two approvals cannot reserve the same final seat and starting closes it',t=>{
    const {run,host}=fixture(t);
    run('poll',{...host,seats:1});
    const a=run('join',{code:host.code}), b=run('join',{code:host.code});
    run('approve',{...host,id:a.id});
    assert.throws(()=>run('approve',{...host,id:b.id}),{status:409});
    run('poll',{...host,seats:0});
    for (const guest of [a,b]) assert.match(run('read',guest).error,/reserved/);
    assert.throws(()=>run('offer',{...a,offer:'VR1.test'}),{status:403});
});

test('a host can approve seven simultaneous requests and reserve the last seat only once', t => {
    const { run, host } = fixture(t);
    const open = { ...host, seats:7 };
    run('poll',open);
    assert.equal(run('list').rooms[0].seats,7);
    const requests = Array.from({length:8}, () => run('join',{code:host.code}));
    for (const guest of requests.slice(0,7)) run('approve',{...host,id:guest.id});
    assert.throws(() => run('approve',{...host,id:requests[7].id}), {status:409});
    run('poll',{...host,seats:0});
    assert.deepEqual(run('list').rooms,[]);
});
