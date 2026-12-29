import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createDriftHangar } from '../../src/game/multiplayer/driftHangar.js';
import { driftPaintPortrait, driftShopView } from '../../src/game/multiplayer/driftShopView.js';

const html = value => String(value ?? '').replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const view = (hangar, driftTab) => driftShopView({ hangar, driftTab, paint: 0 },
    { html, literal: html, hardware: () => '', back: label => label });
const buttons = markup => [...markup.matchAll(/<button[^>]*data-match-action="drift-trade"[^>]*>/g)].map(([tag]) => tag);
const button = (markup, id) => buttons(markup).find(tag => tag.includes(`data-match-id="${id}"`));

test('ship cards show stock over need and only sell a complete build', () => {
    const h = { ...createDriftHangar(), credits: 950, cargo: { circuits: 3 } };
    const short = view(h, 'ships').body;
    assert.match(short, /Avionics<\/em><b>2\/2/);
    assert.match(short, /Reactor Core<\/em><b>0\/1/);
    assert.match(button(short, 'scrapper'), /disabled/);
    const ready = view({ ...h, cargo: { circuits: 3, core: 1 } }, 'ships').body;
    assert.doesNotMatch(button(ready, 'scrapper'), /disabled/);
    assert.match(button(ready, 'speedster'), /disabled/);
});

test('the raid tool, livery and spare sale only offer trades the hangar accepts', () => {
    const h = { ...createDriftHangar(), cargo: { cells: 5 }, boxes: 2 };
    const gear = view(h, 'gear').body;
    assert.match(button(gear, 'decoy'), /data-type="tool"/);
    const fitted = view({ ...h, tools: { decoy: 1 }, tool: 'decoy' }, 'gear').body;
    assert.equal(button(fitted, 'decoy'), undefined);
    assert.ok(buttons(fitted).some(tag => tag.includes('data-type="tool"') && !tag.includes('data-match-id')));
    assert.equal(button(view(h, 'ships').body, 'recorder'), undefined);
    assert.match(button(view({ ...h, boxes: 3 }, 'ships').body, 'recorder'), /data-type="paint"/);
    assert.match(view(h, 'cargo').footer, /data-type="sellSpares"/);
    assert.doesNotMatch(view({ ...h, cargo: { cells: 2 } }, 'cargo').footer, /sellSpares/);
});

test('the chart names only places the pilot has found', () => {
    const { body } = view({ ...createDriftHangar(), intel: ['northwest', 'E'] }, 'chart');
    assert.equal(body.match(/data-known="true"/g).length, 2);
    assert.equal(body.match(/data-known="false"/g).length, 11);
    assert.match(body, /Northwest frigates/);
    assert.doesNotMatch(body, /Battleship|Emergency exit D/);
});

test('every Drift hull ships a portrait in the exclusive livery', () => {
    for (const id of ['wayfarer', 'scrapper', 'speedster']) {
        const [, src] = driftPaintPortrait(id).match(/src="\.\/([^"]+)"/);
        assert.ok(readFileSync(new URL('../../' + src, import.meta.url)).length > 1000);
    }
    assert.equal(driftPaintPortrait('constructor'), '');
});
