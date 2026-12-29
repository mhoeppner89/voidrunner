import assert from 'node:assert/strict';
import test from 'node:test';
import { createNewSave, hydrateSave, loadGame, saveGame, SAVE_KEY } from '../../src/game/save.js';
import { acceptMission, addMemberOffers, refreshMissionOffers } from '../../src/game/missions.js';
import { postedBoardsJSON, trackNewBoards } from '../../src/game/missionOfferRefresh.js';

const storage = new Map();
globalThis.window = {localStorage:{
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
}};
const write = save => {
    assert.equal(saveGame(save), true);
    return JSON.parse(storage.get(SAVE_KEY));
};

test('only unopened boards reuse JSON, and a live encounter always keeps its own terms', () => {
    let reads = 0;
    const plan = {premium:40};
    const table = {helix:[{get title() { reads++; return 'Quote "Ω"'; }, terms:{quantity:2}}],
        rook:[{nest:true, plan}], cairn:[{id:'one'}]};
    trackNewBoards(table);
    const checkpoint = () => JSON.parse(postedBoardsJSON(table));
    checkpoint();
    plan.premium = 70;
    assert.equal(checkpoint().rook[0].plan.premium, 70);
    assert.equal(reads, 1);
    const live = table.helix;
    live[0].terms.quantity++;
    live.unshift({title:'Last call'});
    assert.deepEqual(checkpoint().helix, [{title:'Last call'}, {title:'Quote "Ω"',terms:{quantity:3}}]);
    live[1].terms.quantity++;
    assert.equal(checkpoint().helix[1].terms.quantity, 4);
    assert.equal(reads, 3);
});

test('a single ordinary career document keeps edited, replaced, deleted and regenerated boards', () => {
    const save = createNewSave(718, {tutorial:true});
    const boards = save.world.offers;
    const cold = write(save);
    assert.deepEqual(write(save).world.offers, cold.world.offers);
    const job = boards.vesper[0];
    job.title = 'Ice "and" dust\n} , "world": { 🛰';
    boards.vesper.unshift({id:'extra', quantity:5});
    boards.helix = [{id:'replaced', extra:{kind:'edited'}}];
    delete boards.rook;
    const edited = write(save);
    assert.equal(edited.world.offers.vesper[1].title, job.title);
    assert.equal(edited.world.offers.vesper[0].quantity, 5);
    assert.equal(edited.world.offers.helix[0].extra.kind, 'edited');
    assert.ok(!('rook' in edited.world.offers));
    job.title = 'Updated again';
    assert.equal(write(save).world.offers.vesper[1].title, job.title);
    save.world.time += 155;
    refreshMissionOffers(save, true);
    const refreshed = write(save);
    assert.notEqual(refreshed.world.offers.helix[0].id, 'replaced');
    assert.deepEqual(refreshed.world.offers, JSON.parse(JSON.stringify(boards)));
    const restored = hydrateSave(refreshed);
    write(restored);
    restored.world.raceOffersDirty = restored.world.localContractOffersDirty = true;
    refreshMissionOffers(restored);
    addMemberOffers(restored, 'merchant');
    assert.deepEqual(write(restored).world.offers, JSON.parse(JSON.stringify(restored.world.offers)));
    delete refreshed.world.offers.helix;
    assert.ok(hydrateSave(refreshed).world.offers.helix.length > 0);
});

test('accepting a warrant clears other postings at its site and retains unrelated quotes', () => {
    const save = createNewSave(4242);
    save.player.credits = 1e6;
    const original = write(save);
    const offer = original.world.offers.helix.find(o => o.kind === 'bounty' && !o.membersOnly);
    assert.ok(offer);
    save.world.offers.rook = [{...offer, id:'other-job', origin:'rook'}];
    assert.ok(acceptMission(save,'helix',offer.id).ok);
    const saved = write(save);
    assert.ok(saved.activeMissions.some(m => m.id === offer.id));
    assert.equal(saved.world.offers.rook.length, 0);
    assert.deepEqual(saved.world.offers, JSON.parse(JSON.stringify(save.world.offers)));
});

test('resume reuses its own parsed document and import leaves the caller’s document untouched', () => {
    const stored = write(createNewSave(175));
    const raw = storage.get(SAVE_KEY);
    const imported = hydrateSave(stored);
    const resumed = loadGame();
    assert.deepEqual(resumed.world.offers, imported.world.offers);
    for (const save of [resumed, imported]) {
        save.world.offers.helix[0].title = 'Changed locally';
        save.player.position[0] += 100;
    }
    assert.deepEqual(stored, JSON.parse(raw));
    assert.equal(storage.get(SAVE_KEY), raw);
    assert.notEqual(loadGame().world.offers.helix[0].title, 'Changed locally');
});
