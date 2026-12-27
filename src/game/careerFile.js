import { DOCK_LOCATION_IDS, LOCATIONS } from './data.js';
import {
    CAREER_KEY, SETTINGS_KEY, ARENA_RUN_KEY, ARENA_RECORD_KEY, LANGUAGE_KEY, INSTALL_REMINDER_KEY,
    PROBE_LANGUAGE_KEY, TURRET_TEST_KEY, DRONE_TEST_KEY, REGULARS_TEST_KEY, landingPreviewKey, inventoryBackupKey, droneBackupKey,
} from './storageKeys.js';

export const CAREER_FILENAME = 'voidrunner-career.json';
const format = 'voidrunner-career';
const slots = new Map([
    [SETTINGS_KEY, 'Settings and controller bindings'], [ARENA_RUN_KEY, 'Arena run'],
    [ARENA_RECORD_KEY, 'Arena records'], [LANGUAGE_KEY, 'Language'], [INSTALL_REMINDER_KEY, 'Install reminder'],
    [PROBE_LANGUAGE_KEY, 'Preview language'],
]);
const previewKeys = [TURRET_TEST_KEY, DRONE_TEST_KEY, REGULARS_TEST_KEY,
    ...DOCK_LOCATION_IDS.filter(id => LOCATIONS[id].kind === 'station').map(landingPreviewKey)];
for (const key of [CAREER_KEY, ...previewKeys]) {
    slots.set(key, key === CAREER_KEY ? 'Career save' : 'Preview saves');
    slots.set(inventoryBackupKey(key), 'Migration backups');
    slots.set(droneBackupKey(key), 'Migration backups');
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const invalid = () => new Error('Invalid Voidrunner career file.');

function validateValue(key, raw) {
    if (!slots.has(key) || typeof raw !== 'string') throw invalid();
    if (key === LANGUAGE_KEY || key === PROBE_LANGUAGE_KEY) {
        if (!['en', 'de'].includes(raw)) throw invalid();
        return;
    }
    const value = JSON.parse(raw);
    if (key === INSTALL_REMINDER_KEY) {
        if (!Number.isSafeInteger(value) || value < 0) throw invalid();
    } else {
        if (!record(value)) throw invalid();
        if (key === CAREER_KEY && (!record(value.player) || !record(value.world))) throw invalid();
    }
}

export function exportCareerFile(storage) {
    const entries = {};
    for (const key of slots.keys()) {
        const raw = storage.getItem(key);
        if (raw === null) continue;
        validateValue(key, raw);
        entries[key] = raw;
    }
    if (!Object.keys(entries).length) return null;
    return JSON.stringify({format, version: 1, entries}, null, 2);
}

export function parseCareerFile(text) {
    const file = JSON.parse(text);
    if (file?.format !== format || file.version !== 1 || !record(file.entries)) throw invalid();
    const entries = Object.entries(file.entries);
    if (!entries.length) throw invalid();
    for (const [key, raw] of entries) validateValue(key, raw);
    return entries;
}

export function describeCareerImport(storage, entries) {
    const added = new Set(), replaced = new Set();
    for (const [key] of entries) {
        (storage.getItem(key) === null ? added : replaced).add(slots.get(key));
    }
    return {added: [...added], replaced: [...replaced]};
}

export function restoreCareerFile(storage, entries) {
    const previous = [];
    try {
        for (const [key, raw] of entries) {
            const old = storage.getItem(key);
            storage.setItem(key, raw);
            previous.push([key, old]);
        }
    } catch (error) {
        // Undo successful writes in reverse order, including a partial quota failure.
        for (const [key, old] of previous.reverse()) {
            if (old === null) storage.removeItem(key);
            else storage.setItem(key, old);
        }
        throw error;
    }
}
