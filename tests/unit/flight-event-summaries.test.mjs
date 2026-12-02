import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DE_CATALOG } from '../../src/game/i18n-de.js';

// The menu-only methods keep long receipts in the console lane and history.
const dockOnly = new Set(['paySyndicateBerth', 'trade', 'sellAllCargo', 'acceptMission',
    'discardMission', 'acceptRace', 'repair', 'refill', 'applyOutfitting', 'buyEquipment',
    'buyShip', 'joinGuild', 'prepareDockedFlightRuntime', 'recoverPlayer']);
const menuMessages = ['No autosave was found.', 'Could not open Multiplayer.', 'Course set for {destination}.'];

// Read arguments across nested t() calls, objects, arrays and quoted commas.
function argumentsAt(source, start) {
    const args = [];
    let depth = 0, quote = '', from = start;
    for (let i = start; i < source.length; i++) {
        const c = source[i];
        if (quote) {
            if (c === '\\') i++;
            else if (c === quote) quote = '';
        } else if ('"\'`'.includes(c)) quote = c;
        else if ('([{'.includes(c)) depth++;
        else if (c === ')' && depth === 0) {
            args.push(source.slice(from, i).trim());
            return args;
        } else if (')]}'.includes(c)) depth--;
        else if (c === ',' && depth === 0) {
            args.push(source.slice(from, i).trim());
            from = i + 1;
        }
    }
    throw Error('Unclosed event call');
}
function sourceFiles(dir) {
    return readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? sourceFiles(path) : path.endsWith('.js') ? [path] : [];
    });
}
test('flight messages carry a complete English and German instrument label within 16 characters', () => {
    let checked = 0;
    for (const file of sourceFiles('src')) {
        const source = readFileSync(file, 'utf8');
        for (const call of source.matchAll(/\.(pushEvent|pushSensor|showToast)(?:\?\.)?\(/g)) {
            const args = argumentsAt(source, call.index + call[0].length);
            const at = file + ':' + (source.slice(0,call.index).match(/\n/g)?.length + 1);
            if (!args[3]) {
                const method = [...source.slice(0,call.index).matchAll(/^    (?:async )?(\w+)\([^\n]*\)\s*\{/gm)].at(-1)?.[1];
                if (file.endsWith('/game.js') && dockOnly.has(method)) continue;
                if (menuMessages.some(key => args[0].includes(key))) continue;
                const short = /^t\('([^']+)'\)$/.exec(args[0])?.[1];
                assert.ok(short && short.length <= 16 && DE_CATALOG[short]?.length <= 16, at + ' needs a summary');
            } else {
                assert.ok(!['null', 'undefined', "''", '""'].includes(args[3]), at);
                for (const [, key] of args[3].matchAll(/'([^']+)'/g)) {
                    // Ignore control values in conditional labels.
                    if (!DE_CATALOG[key] && /^[a-z-]+$/.test(key)) continue;
                    for (const label of [key, DE_CATALOG[key]]) {
                        assert.ok(label && label.replace(/\{\w+\}/g,'99').length <= 16, at + ' — ' + label);
                    }
                }
            }
            checked++;
        }
    }
    assert.ok(checked > 100);
});
