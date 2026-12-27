// Check the projected edges of the model's three display openings. Reading
// these values must never trigger a cockpit layout update.
export function assertArenaGlass() {
    const session = __VOID_PRIVATEER__.getRuntime();
    const kit = session.ui.cockpitArtwork, deck = kit.interior;
    if (!kit.layout || kit.shipId !== session.save.player.shipId || deck?.id !== 'opus' || deck.hull !== kit.shipId)
        throw Error('3D cockpit missing for ' + session.save.player.shipId);
    const hud = document.querySelector('#hud'), frame = hud.getBoundingClientRect();
    const width = hud.clientWidth, height = hud.clientHeight;
    const sx = width / 1851, sy = height / 850, bleed = Math.max(1.5, 3 * Math.max(sx, sy));
    const {screens} = deck.current.userData.layoutHardware(width, height);
    const glass = {own:[416,625,734,809], radar:[800,627,1070,809], target:[1135,625,1439,809]};
    for (const [id, [x0,y0,x1,y1]] of Object.entries(glass)) {
        const screen = document.querySelector('.cockpit-screen-' + id);
        const box = screen.getBoundingClientRect(), style = getComputedStyle(screen);
        const plane = new DOMMatrix(screens[id]);
        const cx = (x0 + x1) * sx / 2, cy = (y0 + y1) * sy / 2;
        const xs = [], ys = [];
        for (const x of [x0 * sx - bleed, x1 * sx + bleed]) {
            for (const y of [y0 * sy - bleed, y1 * sy + bleed]) {
                const p = plane.transformPoint({x:x-cx, y:y-cy});
                xs.push(frame.left + (cx + p.x / p.w) * frame.width / width);
                ys.push(frame.top + (cy + p.y / p.w) * frame.height / height);
            }
        }
        const drift = [box.left - Math.min(...xs), box.top - Math.min(...ys),
            box.right - Math.max(...xs), box.bottom - Math.max(...ys)];
        const padding = [style.paddingLeft, style.paddingTop, style.paddingRight, style.paddingBottom];
        if (drift.some(v => !Number.isFinite(v) || Math.abs(v) > 1) || style.overflow !== 'hidden'
            || padding.some(value => parseFloat(value) < bleed - 1)) {
            throw Error(`${kit.shipId} ${id} glass misplaced at level ${session.save.arenaRun.wave + 1}: ${drift}, padding ${padding}`);
        }
    }
    return kit.shipId;
}

// Fly each level through the normal preparation UI and animation frame.
// Complete combat immediately after checking its glass so this only tests transitions.
export async function checkArenaTransitions(page) {
    await page.evaluate(async () => {
        const {newArenaRun, writeArenaRun} = await import('/src/game/arenaRun.js');
        writeArenaRun(newArenaRun(false, 718));
        await __VOID_PRIVATEER__.startArenaRun(true);
    });
    const hulls = [];
    for (let level = 1; level <= 25; level++) {
        await page.evaluate(() => {
            const s = __VOID_PRIVATEER__.getRuntime(), r = s.save.arenaRun;
            const click = action => {
                const el = document.querySelector('#arena-panel [data-run-action="' + action + '"]:not(:disabled)');
                if (el) el.click();
                return Boolean(el);
            };
            for (let i = 0; i < 8 && r.phase === 'prepare'; i++) {
                if (click('hull') || click('wingman')) continue;
                if (click('reward')) { click('accept'); continue; }
                document.querySelector('#arena-panel [data-ui-command="run-launch"]')?.click();
            }
            if (r.phase !== 'combat') throw Error('Could not launch level ' + (r.wave + 1));
        });
        await page.evaluate(async () => {
            const s = __VOID_PRIVATEER__.getRuntime();
            await s.arenaWavePreparation;
            await s.renderer.interiorLoading;
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        const id = await page.evaluate(assertArenaGlass);
        if (hulls.at(-1) !== id) hulls.push(id);
        await page.evaluate(() => {
            const s = __VOID_PRIVATEER__.getRuntime();
            s.tickArenaRun(3);
            s.runBattle.outcome = 'success';
            for (const enemy of s.ships) if (enemy.arenaRunEnemy) enemy.hull = 0;
            s.tickArenaRun(.01);
            s.save.world.time += 3;
            s.tickArenaRun(3);
        });
    }
    if (hulls.length !== 3) throw Error('Expected three Arena hull picks, got ' + hulls.join(', '));
    return hulls;
}
