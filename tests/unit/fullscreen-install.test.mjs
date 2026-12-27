import test from 'node:test';
import assert from 'node:assert/strict';
import {displayMode, installIphoneViewport} from '../../src/game/displayMode.js';
import {describeCareerImport, exportCareerFile, parseCareerFile, restoreCareerFile} from '../../src/game/careerFile.js';
import {SAVE_KEY, SETTINGS_KEY, DRONE_MIGRATION_BACKUP_KEY, INVENTORY_MIGRATION_BACKUP_KEY, createNewSave} from '../../src/game/save.js';
import {ARENA_RECORD_KEY, ARENA_RUN_KEY} from '../../src/game/arenaRun.js';
import {LANGUAGE_KEY, INSTALL_REMINDER_KEY, landingPreviewKey, TURRET_TEST_KEY, DRONE_TEST_KEY, REGULARS_TEST_KEY} from '../../src/game/storageKeys.js';

function device(platform, points, display = 'browser') {
    return {
        navigator: {platform, maxTouchPoints: points},
        document: {documentElement: {requestFullscreen() {}}},
        matchMedia: query => ({matches: query === `(display-mode: ${display})`}),
    };
}

test('fullscreen detection distinguishes iPhone, desktop-mode iPad, Android and desktop', () => {
    const phone = device('iPhone', 5);
    delete phone.document.documentElement.requestFullscreen;
    assert.deepEqual(displayMode(phone), {native:false, standalone:false, iosBrowser:true, canElementFullscreen:false});
    assert.ok(displayMode(device('MacIntel', 5)).iosBrowser);
    for (const other of [device('MacIntel', 0), device('Linux armv8l', 5)]) {
        assert.deepEqual(displayMode(other), {native:false, standalone:false, iosBrowser:false, canElementFullscreen:true});
        other.document.fullscreenEnabled = false;
        assert.equal(displayMode(other).canElementFullscreen, false);
        other.document.documentElement.webkitRequestFullscreen = () => {};
        assert.equal(displayMode(other).canElementFullscreen, true);
    }
});

test('native, installed launch modes and temporarily fullscreen tabs remain distinct', () => {
    const apple = device('iPhone', 5);
    apple.navigator.standalone = true;
    assert.ok(displayMode(apple).standalone);
    assert.equal(displayMode(apple).iosBrowser, false);
    apple.navigator.standalone = false;
    apple.VoidrunnerNative = {postMessage() {}};
    assert.ok(displayMode(apple).native);
    assert.equal(displayMode(apple).iosBrowser, false);
    for (const mode of ['standalone', 'fullscreen']) assert.ok(displayMode(device('Linux', 5, mode)).standalone);
    const tab = device('Linux', 5, 'fullscreen');
    tab.document.fullscreenElement = tab.document.documentElement;
    assert.equal(displayMode(tab).standalone, false);
});

test('a short iPhone Home Screen viewport recovers once and always restores cover', () => {
    const cover = 'width=device-width, initial-scale=1, viewport-fit=cover';
    const meta = {content:cover};
    const pending = new Set();
    const tick = () => {
        const callbacks = [...pending];
        pending.clear();
        for (const callback of callbacks) callback();
    };
    const phone = Object.assign(new EventTarget(), {
        navigator:{platform:'iPhone', standalone:true},
        document:Object.assign(new EventTarget(), {
            documentElement:{classList:{add() {}}, getBoundingClientRect:() => ({height:414})},
            querySelector:() => meta,
        }),
        innerWidth:896, outerWidth:896, innerHeight:366, outerHeight:414,
        visualViewport:{height:366, scale:1},
        setTimeout:fn => { pending.add(fn); return fn; },
        clearTimeout:fn => pending.delete(fn),
    });
    installIphoneViewport(phone);
    phone.dispatchEvent(new Event('pageshow'));
    assert.equal(pending.size, 1);
    tick();
    assert.match(meta.content, /viewport-fit=contain/);
    phone.dispatchEvent(new Event('resize'));
    assert.equal(meta.content, cover);
    assert.equal(pending.size, 0);

    phone.dispatchEvent(new Event('orientationchange'));
    tick();
    assert.match(meta.content, /viewport-fit=contain/);
    tick(); // WebKit can skip the resize notification.
    assert.equal(meta.content, cover);
    assert.equal(pending.size, 0);

    for (const height of [210, 414]) {
        phone.visualViewport.height = height;
        if (height === 414) phone.innerHeight = height;
        phone.document.dispatchEvent(new Event('visibilitychange'));
        tick();
        assert.equal(meta.content, cover, 'leave keyboard and correct viewports alone');
    }
});

function localStore(pairs = []) {
    const map = new Map(pairs);
    return {getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key)};
}

test('career file round trip includes owned slots, raw language and nested controller settings', () => {
    const career = JSON.stringify(createNewSave(42));
    const pairs = [[SAVE_KEY, career], [SETTINGS_KEY, '{"controllerBindings":{"flight":{"fire":17}}}'],
        [LANGUAGE_KEY, 'en'], [ARENA_RECORD_KEY, '{"best":405}'], [ARENA_RUN_KEY, '{"phase":"ready"}'],
        [DRONE_MIGRATION_BACKUP_KEY, career], [INVENTORY_MIGRATION_BACKUP_KEY, career], [INSTALL_REMINDER_KEY, '321'],
        [TURRET_TEST_KEY, career], [DRONE_TEST_KEY, career], [REGULARS_TEST_KEY, career], [landingPreviewKey('helix'), career]];
    const input = localStore([...pairs, ['other-app', 'do not copy']]);
    const entries = parseCareerFile(exportCareerFile(input));
    assert.deepEqual(new Map(entries), new Map(pairs));
    const output = localStore([[SAVE_KEY, 'old']]);
    assert.deepEqual(describeCareerImport(output, entries).replaced, ['Career save']);
    restoreCareerFile(output, entries);
    for (const [key, raw] of pairs) assert.equal(output.getItem(key), raw);
    assert.equal(output.getItem('other-app'), null);
});

test('career files reject malformed, empty, unsupported and foreign records before writing', () => {
    const file = (entries, props = {}) => JSON.stringify({format:'voidrunner-career', version:1, entries, ...props});
    for (const input of ['broken', 'null', file({}), file([]), file({[SETTINGS_KEY]:'{'}, {version:2}),
        file({[SETTINGS_KEY]:'{}'}, {format:'other'}), file({[LANGUAGE_KEY]:'invalid'}),
        file({[SAVE_KEY]:'{}'}), file({[SETTINGS_KEY]:'null'}), file({[SETTINGS_KEY]:'{}', [ARENA_RUN_KEY]:'broken'}),
        file({foreign:'{}'}), file({['__proto__']:'{}'})]) assert.throws(() => parseCareerFile(input));
    assert.equal(exportCareerFile(localStore()), null);
});

test('failed restores roll back changes and new slots and preserve unrelated data', () => {
    const storage = localStore([[SETTINGS_KEY, '{}'], ['other', 'before']]);
    const put = storage.setItem;
    storage.setItem = (key, value) => {
        if (key === ARENA_RECORD_KEY) throw Error('quota');
        put(key, value);
    };
    assert.throws(() => restoreCareerFile(storage, [[SETTINGS_KEY, '{"music":0}'], [LANGUAGE_KEY, 'de'], [ARENA_RECORD_KEY, '{}']]));
    assert.equal(storage.getItem(SETTINGS_KEY), '{}');
    assert.equal(storage.getItem(LANGUAGE_KEY), null);
    assert.equal(storage.getItem('other'), 'before');
});
