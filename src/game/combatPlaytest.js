import {scenes,createCombatStart,isolateCombat,stageCombat} from './combatScenes.js';

const groups = {
    'Board and port fights': ['bounty','sweep','nest','port'],
    'Field warrants and local encounters': ['hideout','local','authored','driftglass'],
    'Ambushes and working flights': ['raid','hyper','shakedown','gold','gate','claim','salvage','haul','pressure','trader'],
    'Patrols, guards and rivals': ['guard','security','backup','hunters','rival','relay'],
    'Distress and route calls': ['call'],
    'Convoys and capitals': ['capital'],
    'Prologue': ['tutorial'],
    'Chapter 1': ['story'],
};
const patterns = {screen:'Screen', 'mark-first':'Mark first', duel:'Lone duel', pack:'Pack', swarm:'Swarm', heavy:'Heavy escort'};
const labels = {
    bounty:'Intercept a wanted pilot', sweep:'Break up a pirate patrol', nest:'Clear a gate nest',
    portraid2:'Join the station defence', portraid3:'Join the station defence',
    port:'Defend the port', raid:'Repel a pirate raid', hyper:'Survive a hyperdrive interception',
    oldPlan1:'Legacy warrant, version 1', oldPlan2:'Legacy warrant, version 2',
    belt:'Shardbelt warrant', graveyard:'Mourning Line wrecks', rings:'Pale Rings warrant',
    crucible:'Crucible shaft warrant', drydock:'Drydock work lane', minefield:'Wardline minefield warrant',
    thunderhead:'Ambush over Thunderhead', deckWarrant:'Thunderhead warrant',
    veil:'Pirates in the Veil', veilWarrant:'Veil warrant', driftglass:'Fight for the manifest',
    shakedown:'Pirate shakedown', gold:'Demand for gold', gate:'Jump-point pirates',
    claim:'Contested mining claim', salvage:'Wreck salvage ambush', trader:'Protect a trader',
    beam:'Mining beam ambush', opportunist:'Cargo shakedown', sealed:'Sealed delivery ambush',
    fieldClaim:'Raid on a field contract', rookGuard:'Rookhaven guards', gateGuard:'Gatehouse Twelve guards',
    homeGuard:'Meridian Prime guards', security:'Provoke a security patrol', relay:'Provoke the relay patrol',
    backup:'Hold out for friendly backup', hunters:'Hostile faction hunters', rival:'A returning rival',
    convoy:'Defend the convoy', wreck:'Returning wreck raiders', trap:'Expose the decoy',
    power:'Protect a reactor transfer', disabled:'Protect a repair crew', debris:'Escort through the debris',
    jettison:'Recover jettisoned cargo', dispute:'Back the first claimant', skirmish:'Side with Concord',
    skirmish2:'Join the Concord fleet', skirmish3:'Join the Concord fleet',
    'skirmish-red':'Side with the Red Talons', recorder:'Read a trapped recorder', sighting:'Chase a reported pirate',
    drover:'Attack a Njord convoy', caravan:'Attack a Brigid convoy', ironjaw:'Face a Red Njord',
    'corvette-njord':'Duel a Red Njord', 'corvette-barrage':'Duel a Red Njord Barrage',
    barge:'Red Njord Barrage', rookery:'Red Brigid raid', siege:'Heimdall patrol',
    picket:'Tacita patrol', skidbladnir:'Skidbladnir carrier group',
    ash:'Face Ash Moth with Rin', rescue:'Rescue Paul', recorderRin:'Recover the black box with Rin',
    recorderPaul:'Recover the black box with Paul and Rin', redwake:'Redwake patrol',
    kestrel:'Escape Corne’s fleet', paul:'Ambush with Paul', courier:'Disable the courier',
};

function showList(params, error) {
    document.title = 'Voidrunner — Combat playtests';
    const page = document.createElement('main');
    page.style.cssText = 'height:100dvh;overflow:auto;touch-action:pan-y;background:#102133;color:white;padding:1rem 2rem;font:16px/1.6 system-ui;box-sizing:border-box';
    function line(tag, text, parent = page) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.append(node);
        return node;
    }
    line('h1', 'Career combat playtests');
    if (error) line('p', error);
    line('p', 'Starting a scene replaces the career save on this origin. Reload to restart. Normal damage applies.');
    line('p', 'Tier I · stock Hestia     /     Tier II · fitted Mercury     /     Tier III · fitted Artemis');
    for (const [heading, kinds] of Object.entries(groups)) {
        line('h2', heading);
        const list = line('ul', '');
        for (const scene of scenes.filter(d => kinds.includes(d.kind))) {
            const {id,kind,tier,entry} = scene;
            const url = new URL('game.html', location.href);
            url.searchParams.set('test', 'combat');
            url.searchParams.set('scene', id);
            if (params.has('seed')) url.searchParams.set('seed', params.get('seed'));
            const link = line('a', id, line('li', ''));
            link.href = url.href;
            link.style.color = '#8edaff';
            link.parentNode.append(' — ' + (entry?.title ?? patterns[scene.template] ?? labels[id] ?? labels[kind]) + ' · ' + 'I'.repeat(tier));
        }
    }
    document.body.replaceChildren(page);
}

export function combatPlaytest(params) {
    const id = params.get('scene');
    const scene = scenes.find(d => d.id === id);
    if (!scene) return showList(params, id && 'Unknown scene: ' + id);
    const seed = Number(params.get('seed') || 718);
    if (!Number.isSafeInteger(seed)) {
        params.delete('seed');
        return showList(params, 'Use an integer seed. The links below use the default seed 718.');
    }
    document.title = 'Voidrunner — ' + id + ' · ' + seed;
    const start = createCombatStart(scene, seed);
    return {
        save: start.save,
        prepare(session) {
            isolateCombat(session, start);
            // The scorecard creates a fresh session before it spawns the prologue cast.
            // Restoring an in-flight tutorial would spawn them before staging.
            session.restoreTutorialRuntime = () => {};
        },
        stage(session) {
            delete session.restoreTutorialRuntime;
            stageCombat(session, start);
            session.persistSave();
        },
    };
}
