import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {acceptMission,generateMissionOffers,warrantReward} from '../../src/game/missions.js';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {bountyGrade,bountyTemplate,closeEscorts,restoreWarrant,warrantPlan} from '../../src/game/warrantPlan.js';
import {LOCATIONS} from '../../src/game/data.js';
import {seededRandom} from '../../src/game/random.js';

const weights = {screen:35,'mark-first':20,duel:10,pack:15,swarm:15,heavy:15};
const share = (n,total,expected) => assert.ok(Math.abs(n / total - expected) < .04, n+'/'+total+' expected '+expected);

test('public postings follow regional mark grades and template weights with one ace at most', () => {
    const save = createNewSave(42,{tutorial:false});
    const counts = [null,...[1,2,3].map(() => ({total:0,novice:0,veteran:0,ace:0,lancer:0}))];
    for (let seed=1;seed<=1200;seed++) {
        save.world.seed=seed;
        for (const port of ['helix','rivet-yard','blackglass']) {
            for (const m of generateMissionOffers(port,save,7,0)) {
                if (!m.plan || m.factionPatrol || m.nest || m.membersOnly) continue;
                const {tier,slots,groups,template,version}=m.plan, c=counts[tier];
                assert.equal(version,5);
                assert.ok(Object.hasOwn(weights,template));
                c.total++;
                c[m.pilot.tier]++;
                c[template]=(c[template]??0)+1;
                if (m.hullId==='lancer') {
                    assert.equal(tier,3);
                    assert.equal(m.pilot.tier,'ace');
                    c.lancer++;
                }
                assert.equal(slots[0].grade,m.pilot.tier);
                assert.equal(slots[0].hullId,m.hullId);
                assert.ok(slots.filter(h=>h.grade==='ace').length<=1);
                if (slots.slice(1).some(h=>h.grade==='ace')) {
                    assert.equal(tier,3);
                    assert.equal(template,'screen');
                }
                assert.deepEqual(groups.flat().sort((a,b)=>a-b),slots.map((_,i)=>i));
                assert.ok(groups.every((g,i)=>g.length>=1 && g.length<=(i?3:4)));
                assert.equal(m.escortCount,groups.find(g=>g.includes(0)).length-1);
                for (const group of groups) for (const i of group) assert.equal(slots[i].scout,!group.includes(0));
                if (template==='duel') {
                    assert.equal(slots.length,1);
                    assert.notEqual(m.pilot.tier,'novice');
                }
                if (template==='swarm') assert.equal(m.pilot.tier,'veteran');
                if (template==='pack') assert.equal(groups[0].length,4);
            }
        }
    }
    for (const tier of [1,2,3]) {
        const c=counts[tier];
        assert.ok(c.total>1000);
        share(c.novice,c.total,[0,.4,.15,.05][tier]);
        share(c.veteran,c.total,[0,.55,.65,.6][tier]);
        share(c.ace,c.total,[0,.05,.2,.35][tier]);
        for (const [name,w] of Object.entries(weights)) {
            if (tier===1 && w===15) assert.equal(c[name],undefined);
            else share(c[name],c.total,w/(tier===1?65:110));
        }
    }
    share(counts[3].lancer,counts[3].ace,.4);
});

test('rank moves novice probability to ace first, with a fifteen point cap and independent guild odds', () => {
    for (const tier of [1,2,3]) for (const rank of [1,3,5,8]) {
        const rng=seededRandom(321), n=10000;
        const count={novice:0,veteran:0,ace:0};
        let guildAces=0;
        for (let i=0;i<n;i++) {
            const template=bountyTemplate(i,'mark',tier), roll=rng();
            count[bountyGrade(tier,template,rank,false,roll)]++;
            const guild=bountyGrade(tier,template,rank,true,roll);
            assert.notEqual(guild,'novice');
            if (guild==='ace') guildAces++;
        }
        const bonus=Math.min(.15,.03*rank);
        share(count.novice,n,Math.max(0,[0,.4,.15,.05][tier]-bonus));
        share(count.ace,n,[0,.05,.2,.35][tier]+bonus);
        share(guildAces,n,.5);
    }
});

test('every formation keeps its posted price, close escort count and roster through acceptance and reload', () => {
    const save=createNewSave(4242,{tutorial:false});
    const seen=new Set(), port='blackglass';
    save.player.credits=1e6;
    for (let cycle=0;cycle<150 && seen.size<6;cycle++) {
        save.world.time=cycle*150;
        for (const job of generateMissionOffers(port,save,7,cycle)) {
            if (job.plan?.tier!==3 || job.factionPatrol || seen.has(job.plan.template)
                || LOCATIONS[job.warrantDestination].systemId!==LOCATIONS[port].systemId) continue;
            const {plan,escortCount,reward,deposit,complication,deadline}=job;
            seen.add(plan.template);
            assert.equal(escortCount,closeEscorts(plan));
            const fee=warrantReward(port,job.warrantDestination,job.pilot.tier,job.hullId,escortCount,0,save.world);
            assert.equal(reward,fee-Math.round(.6*fee)+plan.premium);
            assert.equal(deposit,Math.round(reward*.05));
            const copy=structuredClone(save);
            copy.world.offers[port]=[structuredClone(job)];
            copy.player.guildRank.bounty=3;
            const posted=hydrateSave(copy);
            assert.ok(acceptMission(posted,port,job.id).ok);
            const active=hydrateSave(structuredClone(posted)).activeMissions[0];
            for (const [key,value] of Object.entries({plan,escortCount,reward,deposit,complication,deadline}))
                assert.deepEqual(active[key],value,key);
            assert.equal(restoreWarrant({...job,escortCount:escortCount+1},save.world.seed,0),false);
        }
    }
    assert.equal(seen.size,6);
});

test('patrols, nests and port raids retain their group sizes and reserve ace for the leader', () => {
    for (const tier of [1,2,3]) for (const kind of ['bounty','nest','raid']) for (const grade of ['ace','veteran']) {
        const job={kind,id:'fixture',factionPatrol:kind!=='nest',pilot:{tier:grade,temperament:'steady'},hullId:'demon'};
        for (let seed=0;seed<20;seed++) {
            const plan=warrantPlan(job,seed,tier);
            assert.deepEqual(plan.groups.map(g=>g.length),[null,[2,2],[3,3],[3,3,3]][tier]);
            assert.ok(plan.slots.slice(1).every(s=>s.grade!=='ace'));
            assert.equal(plan.groups.at(-1)[0],0);
            if (kind==='nest') assert.ok(plan.slots.every(s=>!s.scout));
        }
    }
});

test('legacy plans match serialized rosters, seeds and prices through version 4', () => {
    for (const [version,original,expected] of [
        [1,false,'1d09e287064eb9b1a464abed4550ce1c4fd772540c304a36e8f90447ed19a2d6'],
        [2,false,'7329b8242f9f8db0a9ec95d3730cd5455bb106da5433f158315a8cbb1311fabe'],
        [3,true,'efb2c66b80845ab0bffa2dfceaec3e3b21bb33326d4e8abb5ad380ecfc1d421a'],
        [3,false,'02021323d9a01bb45a12a4a0ab47d39e000c1c764625d33f6b529ffd46643fb6'],
        [4,false,'35dbb1068d4ff15039e49cfd405f03bb17e08966c7b673774b94980f0dadbc5c'],
    ]) {
        const hash=createHash('sha256');
        for (const tier of [1,2,3]) for (const grade of ['novice','veteran','ace']) for (const kind of ['bounty','patrol','nest','raid']) {
            const nest=kind==='nest';
            const job={kind,id:'fixture',pilot:{tier:grade,temperament:'steady'},postedDanger:.2,hullId:'scrapper',
                factionPatrol:kind==='patrol',escortCount:version===3?(nest?[0,3,5,8][tier]:tier===1?1:2):nest?tier+2:1};
            hash.update(JSON.stringify(warrantPlan(job,42,tier,version,original)));
        }
        assert.equal(hash.digest('hex'),expected);
    }
});
