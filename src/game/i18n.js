// A saved language overrides the browser's preferred languages.
//
// Mechanism: translation keys ARE the canonical English source strings, so
// the EN catalog is implicit (a missing English entry renders the key itself)
// and German is a purely additive catalog (i18n-de.js). `t(text, params)`
// resolves the current language, substitutes `{param}` placeholders, and
// falls back key → English when a German entry is missing — so the game stays
// playable while translation is in progress.
//
// Proper nouns are deliberately NOT translated: station names (Helix, Rook,
// Vesper, Azure), ship models (Wayfarer, Talon …), person names and
// callsigns, zone names (Shattered Crown, Mourning Line) and company names
// (Kestrel Freight …) stay English. Descriptive names (factions, guilds,
// commodity and equipment names) DO translate.
//
// The chosen language persists to localStorage ('voidrunner-lang') so it
// works even before a save exists, and mirrors into save.settings.language
// once a career is running. Language changes always reload the page — the HUD
// and title shell are built once, so a reload guarantees every surface
// renders in the same language.
let germanCatalog;
import {UI_TERMS} from './interfaceTerms.js';

export const SUPPORTED_LANGUAGES = ['de', 'en'];
export const DEFAULT_LANGUAGE = 'de';
import { LANGUAGE_KEY, SETTINGS_KEY } from './storageKeys.js';

let currentLanguage = DEFAULT_LANGUAGE;

// Resolve the persisted choice at module scope so every module-scope t()
// call (comms pools, option lists, dialog lines) resolves in the boot
// language. Guarded for headless probe scripts that import these modules
// outside a browser.
const readStoredLanguage = () => {
    try {
        if (typeof localStorage === 'undefined')
            return undefined;
        const stored = localStorage.getItem(LANGUAGE_KEY) ?? JSON.parse(localStorage.getItem(SETTINGS_KEY))?.language;
        return SUPPORTED_LANGUAGES.includes(stored) ? stored : undefined;
    }
    catch {
        return undefined;
    }
};
// Prefer the pilot's explicit choice, then the first supported browser
// language. A headless tool without browser preferences keeps the DE catalog.
function browserLanguage() {
    if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
    const nav = window.navigator;
    for (const tag of nav?.languages?.length ? nav.languages : [nav?.language]) {
        const code = tag?.split('-')[0].toLowerCase();
        if (SUPPORTED_LANGUAGES.includes(code)) return code;
    }
    return nav?.language ? 'en' : DEFAULT_LANGUAGE;
}
currentLanguage = readStoredLanguage() ?? browserLanguage();

const normalizeLanguage = value => SUPPORTED_LANGUAGES.includes(value) ? value : DEFAULT_LANGUAGE;

export async function prepareLanguage(language) {
    if (normalizeLanguage(language) === 'de' && !germanCatalog)
        germanCatalog = (await import('./i18n-de.js')).DE_CATALOG;
}
// Headless tools can switch language synchronously within one process.
if (currentLanguage === 'de' || typeof window === 'undefined' || globalThis.process?.versions?.node)
    await prepareLanguage('de');
if (typeof document !== 'undefined')
    document.documentElement.lang = currentLanguage;

export const getLanguage = () => currentLanguage;

const languageListeners = new Set();
export function onLanguageChange(listener) {
    languageListeners.add(listener);
    return () => languageListeners.delete(listener);
}

export const setLanguage = (language) => {
    const next = normalizeLanguage(language);
    if (next !== currentLanguage) {
        currentLanguage = next;
        for (const listener of languageListeners) listener(next);
    }
    try {
        if (typeof localStorage !== 'undefined')
            localStorage.setItem(LANGUAGE_KEY, next);
        if (typeof document !== 'undefined')
            document.documentElement.lang = next;
    }
    catch {
        // Storage may be unavailable (private mode, headless probes).
    }
    return next;
};

export const interfaceText = (text, language=currentLanguage) => typeof text==='string'&&text.includes('{ui.')
    ? text.replace(/\{ui\.([a-zA-Z]+)\}/g,(token,key)=>UI_TERMS[key]?(language==='de'?germanCatalog?.[UI_TERMS[key]]??UI_TERMS[key]:UI_TERMS[key]):token)
    : text;

export const translate = (text, params) => {
    // Older saves can carry authored briefing strings with the former name.
    if(typeof text==='string'&&(text.includes('Shardbelt')||text.includes('SHARDBELT')))text=text.replace(/\bShardbelt\b/g,'Shattered Crown').replace(/\bSHARDBELT\b/g,'SHATTERED CROWN');
    let out = text;
    if (currentLanguage === 'de' && typeof text === 'string') {
        const translation = germanCatalog?.[text];
        if (translation !== undefined && translation !== null)
            out = translation;
    }
    if (params && typeof out === 'string') {
        for (const key of Object.keys(params))
            out = out.split(`{${key}}`).join(String(params[key]));
    }
    return interfaceText(out);
};
export const t = translate;
