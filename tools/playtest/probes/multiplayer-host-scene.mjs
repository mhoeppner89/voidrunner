// Run from the game page or Safari Web Inspector. Uses the ordinary solo lobby.
export async function launchHostScene(seed = 718, site = 'shardbelt-heart') {
    const wait = async predicate => {
        const deadline = performance.now() + 180000;
        while (!predicate()) {
            if (performance.now() > deadline) throw Error('Timed out waiting for the host scene');
            await new Promise(resolve => setTimeout(resolve, 50));
        }
    };
    const click = selector => document.querySelector(selector).click();
    const action = name => click('[data-match-action="' + name + '"]');
    const select = (element, value) => {
        element.value = value;
        element.dispatchEvent(new Event('change', { bubbles: true }));
    };
    click('[data-ui-command="multiplayer"]');
    await wait(() => document.querySelector('[data-match-action="solo-bots"]'));
    const random = Math.random;
    try {
        Math.random = () => seed / 0x100000000;
        action('solo-bots');
    } finally { Math.random = random; }
    await wait(() => document.querySelector('[data-match-setting="siteId"]'));
    select(document.querySelector('[data-match-setting="siteId"]'), site);
    for (const id of ['latch','wisp']) {
        select(document.querySelector('[data-match-setting="bot-character"]'), id);
        action('add-bot');
        await wait(() => document.querySelector('[data-match-setting="bot-difficulty"][data-match-id="bot:' + id + '"]'));
    }
    await wait(() => document.querySelectorAll('[data-match-setting="bot-difficulty"]').length === 3);
    for (const id of ['brick', 'latch', 'wisp']) {
        const control = () => document.querySelector('[data-match-setting="bot-difficulty"][data-match-id="bot:' + id + '"]');
        select(control(), 'ace');
        await wait(() => control()?.value === 'ace');
    }
    action('start');
    await wait(() => document.querySelector('[data-match-action="loadout-equipment"]'));
    action('loadout-equipment');
    action('confirm-loadout');
    await wait(() => globalThis.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks === 0);
    const flight = __VOID_PRIVATEER__.getRuntime().arena.multiplayer;
    if (flight.controller.state.seed !== seed || flight.controller.state.players.filter(p => p.bot?.difficulty === 'ace').length !== 3)
        throw Error('Unexpected seed or roster');
}

export async function sampleHostFrames(seconds = 15, endTick = 0) {
    const session = __VOID_PRIVATEER__.getRuntime();
    const flight = session.arena.multiplayer;
    const frames = [], renders = [], renderWork = [], snapshotWork = [], longTasks = [];
    const snapshotToView = [], inputToView = [], inputToDraw = [], pendingDraw = [];
    const start = performance.now(), firstTick = flight.matchTick;
    let last = start, lastDraw = start;
    const original = session.syncRender;
    const updateSnapshot = flight.updateSnapshot;
    flight.updateSnapshot = function (...args) {
        const before = performance.now();
        const result = updateSnapshot.apply(this,args);
        const applied = performance.now();
        snapshotWork.push(applied-before);
        const packet = args[0].probe;
        if (packet) {
            snapshotToView.push(performance.timeOrigin+applied-packet.sent);
            for (const sent of packet.inputs) {
                inputToView.push(performance.timeOrigin+applied-sent);
                pendingDraw.push(sent);
            }
        }
        return result;
    };
    session.syncRender = function (...args) {
        const now = performance.now();
        renders.push(now - lastDraw);
        lastDraw = now;
        const result = original.apply(this,args);
        const drawn = performance.now();
        renderWork.push(drawn-now);
        for (const sent of pendingDraw) inputToDraw.push(performance.timeOrigin+drawn-sent);
        pendingDraw.length = 0;
        return result;
    };
    const observer = globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')
        ? new PerformanceObserver(list => longTasks.push(...list.getEntries().map(e => e.duration))) : null;
    observer?.observe({entryTypes: ['longtask']});
    try {
        await new Promise(resolve => {
            function frame() {
                const now = performance.now();
                frames.push(now - last);
                last = now;
                const sampling = endTick ? flight.matchTick < endTick && now - start < 120000 : now - start < seconds * 1000;
                if (sampling && flight.controller.screen === 'flight') requestAnimationFrame(frame);
                else resolve();
            }
            requestAnimationFrame(frame);
        });
    } finally {
        session.syncRender = original;
        flight.updateSnapshot = updateSnapshot;
        if (observer) longTasks.push(...observer.takeRecords().map(e => e.duration));
        observer?.disconnect();
    }
    return {frames: frames.slice(1), renders: renders.slice(1), longTasks: observer ? longTasks : null, renderWork, snapshotWork, snapshotToView, inputToView, inputToDraw,
        wallMs: last - start, firstTick, lastTick:flight.matchTick, ticks: flight.matchTick - firstTick, screen: flight.controller.screen};
}
