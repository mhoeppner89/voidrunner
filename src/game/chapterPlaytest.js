import {LOCATIONS} from './data.js';
import {normalizeDroneFleet} from './droneData.js';
import {normalizeEquipmentInventory} from './equipmentInventory.js';
import {refreshMissionOffers} from './missions.js';
import {createOutfittingState, projectLegacyWeaponId} from './outfitting.js';
import {storyReadiness} from './playerStrength.js';
import {playtestList} from './playtestList.js';
import {createNewSave} from './save.js';
import {getEffectiveShipStats} from './shipStats.js';
import {storyStepPort} from './storyRuntime.js';
import {fillLauncherMagazines} from './weapons.js';

export const chapterBeats = [
    {step:0, label:'Mara’s call', description:'Wait about ten seconds in quiet flight near Helix.'},
    {step:1, label:'The Helix bar', description:'Talk to Mara or Rin and listen to the recording.'},
    {step:2, label:'Gatehouse Twelve', description:'Ask Tamsin Orl for the relay log.'},
    {step:3, label:'The old relay buoy', description:'Stay in range for the read. Concord intervenes after ten seconds.'},
    {step:4, label:'Four minutes', description:'Take the header back to Tamsin at Gatehouse Twelve.'},
    {step:5, label:'The flagship', description:'Escape Corne’s fleet in the Mourning Line.'},
    {step:6, label:'The frigate wreck', description:'Meet Paul, hear what he recorded and let his drones repair your hull.'},
    {step:6, part:'raid', label:'The ambush', description:'Answer the demand for the copy and fight two pairs alongside Paul.'},
    {step:6, part:'escort', label:'Cairn Yard', description:'Protect Paul from two weaker flights as his drive fails.'},
    {step:6, part:'pickup', label:'Paul’s wreck', description:'Recover his survey log after the last attacker is gone.'},
    {step:7, label:'Back at Helix', description:'Talk to Mara at Helix.'},
    {step:7, part:'briefed', label:'The replacement clerk', description:'Ask about Tamsin at Gatehouse Twelve.'},
    {step:7, part:'tag', label:'Tamsin’s note', description:'Stay by the old relay buoy for five seconds to open Tamsin’s maintenance tag.'},
    {step:8, label:'Breakwater Jump Point', description:'Destroy the marked cargo bay before the courier jumps. Collect the key and escape or fight the escort.'},
    {step:9, label:'Rin and Mara', description:'Compare the records and the evidence at the Helix bar.'},
    {step:10, label:'Departing Helix', description:'Listen for Mother Ione’s off-band transmission.'},
];
const ships = {loki:'speedster', balor:'scrapper', hestia:'wayfarer', mercury:'talon'};
const choices = {
    loggedByConcord:'Concord logged you at the buoy',
    copySurrendered:'Copy handed over in the ambush',
    paulDead:'Paul died',
    invulnerable:'Invulnerable',
};
const actions = {
    previous:['Previous beat','PageUp'], restart:['Restart this beat','Home'],
    next:['Next beat','PageDown'], list:['Back to the scene list','End'],
};

export function chapterOptions(params) {
    const options = {seed:Number(params.get('seed') || 718), ship:params.get('ship')};
    if (!Object.hasOwn(ships, options.ship)) options.ship = 'loki';
    for (const key of Object.keys(choices))
        options[key] = params.has(key) ? params.get(key)==='1' : key==='loggedByConcord';
    return options;
}

export function chapterParams(options, beat) {
    const params = new URLSearchParams({test:'chapter1', ship:options.ship, seed:options.seed});
    for (const key of Object.keys(choices)) params.set(key, options[key] ? '1' : '0');
    if (beat) params.set('step', beat.step);
    if (beat?.part) params.set('part', beat.part);
    return params;
}

export function chapterBeat(params) {
    return chapterBeats.find(beat => String(beat.step)===params.get('step') && (beat.part ?? null)===params.get('part'));
}

export function navigateBeat(beat, action) {
    if (action==='list') return null;
    const index = chapterBeats.indexOf(beat);
    return chapterBeats[index + ({previous:-1, restart:0, next:1})[action]];
}

export function createChapterStart(beat, options) {
    const save = createNewSave(options.seed, {tutorial:false});
    const p = save.player, shipId = ships[options.ship];
    const start = {...options, part:beat.part, briefed:beat.step===7 && !!beat.part, tag:beat.part==='tag'};
    const port = storyStepPort(beat.step, start);
    Object.assign(p, {shipId, ownedShips:[shipId], outfitting:createOutfittingState([shipId]),
        inventory:undefined, equipment:[], credits:0,
        dockedAt:port, lastDockedAt:port, systemId:LOCATIONS[port].systemId, position:[...LOCATIONS[port].position],
        navTargetId:port});
    const fit = p.outfitting.loadouts[shipId];
    const fitted = options.ship==='loki' || options.ship==='balor';
    if (fitted) fit.fireGroups.activeGroup = 'ALL';
    if (options.ship==='balor') fit.utility[0] = 'sustained-reactor';
    p.weaponId = projectLegacyWeaponId(p);
    p.droneFleet = normalizeDroneFleet(undefined, p.outfitting.loadouts, {grantInitial:true, activeShipId:shipId});
    normalizeEquipmentInventory(p);
    fillLauncherMagazines(p);
    const stats = getEffectiveShipStats(p);
    Object.assign(p, {hull:stats.hull, shield:stats.shield, energy:stats.energyCapacity});
    // A bare Loki already costs 50,000. Keep its two common pulses and seeker rack.
    p.credits = fitted ? Math.max(1000, 2*(50000-storyReadiness(p))) : 5000;
    return {
        save,
        async start(session) {
            await session.startStoryStep(beat.step, start);
            if (save.story.ch1.paulDead) refreshMissionOffers(save);
            session.persistSave();
        },
    };
}

function showList(options, error) {
    document.title = 'Voidrunner — The Last Call';
    const {page, line} = playtestList();
    line('h1', 'Chapter 1 · The Last Call');
    line('p', 'Starting a beat replaces the career save on this origin. Reload to resume the checkpoint.');
    if (error) line('p', error);
    const settings = line('div', '');
    settings.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px';
    const ship = line('select', '', line('label', 'Ship ', settings));
    ship.name = 'ship';
    for (const [id,label] of Object.entries({loki:'Loki · tier I',balor:'Balor · tier I',hestia:'Stock Hestia',mercury:'Stock Mercury'}))
        line('option', label, ship).value = id;
    ship.value = options.ship;
    const seed = line('input', '', line('label', 'Seed ', settings));
    seed.type = 'number';
    seed.name = 'seed';
    seed.required = true;
    seed.value = options.seed;
    seed.style.width = '8em';
    for (const control of [ship,seed]) control.style.cssText += ';font:inherit;color:#102133;background:white;padding:4px 8px';
    const flags = {};
    for (const [key,label] of Object.entries(choices)) {
        const row = line('label', '', settings);
        const box = flags[key] = line('input', '', row);
        box.type = 'checkbox';
        box.name = key;
        box.checked = options[key];
        row.append(' ' + label);
    }
    line('p', 'Choices apply only after the event. Later starts assume you collected the chits and key.');
    line('p', 'Pause in flight or open Options at the dock. Home restarts · Page Up goes back · Page Down skips ahead · End returns here.');
    const list = line('ol', '');
    const links = chapterBeats.map(beat => {
        const row = line('li', '', list);
        row.style.paddingBlock = '5px';
        const link = line('a', beat.label, row);
        link.style.color = '#8edaff';
        row.append(' — ' + beat.description);
        return link;
    });
    function update() {
        options.ship = ship.value;
        options.seed = seed.valueAsNumber;
        for (const [key,box] of Object.entries(flags)) options[key] = box.checked;
        const valid = Number.isSafeInteger(options.seed);
        seed.setCustomValidity(valid ? '' : 'Use a whole number for the seed.');
        for (const [index,link] of links.entries()) {
            if (valid) link.href = '?' + chapterParams(options, chapterBeats[index]);
            else link.removeAttribute('href');
        }
        if (valid) history.replaceState(null, '', '?' + chapterParams(options));
    }
    settings.addEventListener('input', update);
    seed.addEventListener('change', () => seed.reportValidity());
    update();
    document.body.replaceChildren(page);
}

function chapterControls(beat, options) {
    const button = action => {
        const [label,key] = actions[action];
        const disabled = navigateBeat(beat, action)===undefined ? 'disabled' : '';
        return `<button class="sx-btn sx-btn-secondary" data-ui-command="chapter-test" data-beat-action="${action}" ${disabled}>${label}<small>${key}</small></button>`;
    };
    function navigate(action) {
        const target = navigateBeat(beat, action);
        if (target===undefined) return;
        // A deliberate jump always starts fresh, including a same-URL restart.
        history.replaceState(null, '', '?' + chapterParams(options, target));
        location.reload();
    }
    function keydown(event) {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            event.target.matches?.('input,select,textarea,[contenteditable]')) return;
        const action = Object.keys(actions).find(id => actions[id][1]===event.code);
        if (!action) return;
        event.preventDefault();
        navigate(action);
    }
    return {
        invulnerable:options.invulnerable, navigate, restart:button('restart'),
        controls:`<section class="pause-actions chapter-test" aria-label="Chapter test">
            <strong>Chapter test · ${chapterBeats.indexOf(beat)+1}</strong>${Object.keys(actions).map(button).join('')}
        </section>`,
        attach(ui) {
            ui.chapterTest = this;
            window.addEventListener('keydown', keydown);
            this.dispose = () => {
                window.removeEventListener('keydown', keydown);
                delete ui.chapterTest;
                history.replaceState(null, '', location.pathname);
            };
        },
    };
}

export function chapterPlaytest(params, cachedSave) {
    const options = chapterOptions(params);
    if (!Number.isSafeInteger(options.seed)) return showList({...options,seed:718}, 'Invalid seed. Using 718.');
    const beat = chapterBeat(params);
    if (!beat) return showList(options, params.has('step') && 'Unknown chapter beat.');
    document.title = 'Voidrunner — ' + beat.label + ' · ' + options.seed;
    // The marker belongs to this history entry, never to the career. A different
    // career on the same origin must not silently acquire the test controls.
    const checkpoint = history.state?.chapterCareer;
    if (checkpoint && cachedSave?.createdAt!==checkpoint)
        return showList(options, 'The career save has changed. Choose a new start.');
    const fresh = !checkpoint && createChapterStart(beat, options);
    const controls = chapterControls(beat, options);
    return {
        save: fresh ? fresh.save : cachedSave,
        prepare(session) { session.chapterTest = controls; },
        stage(session) { controls.attach(session.ui); },
        async start(session) {
            if (fresh) await fresh.start(session);
            history.replaceState({chapterCareer:session.save.createdAt}, '');
        },
    };
}
