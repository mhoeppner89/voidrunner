// The host fixture stages the collision and firing poses. Lobby changes,
// flight controls, purchases and relaunches use the real UI.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {chromium, webkit, devices} from 'playwright';
import {createMultiplayerServer} from '../../tools/multiplayer/serve.mjs';

const hostProfile = process.env.VR_HOST_PROFILE ?? 'desktop';
const joinMethod = process.env.VR_JOIN_METHOD ?? 'digits';
const staticInvite = joinMethod === 'codes' || joinMethod === 'internet';
const mixedBots = process.env.VR_MIXED_BOTS === '1';
assert.ok(['desktop', 'iphone'].includes(hostProfile), 'Choose desktop or iphone for VR_HOST_PROFILE.');
assert.ok(['digits', 'room', 'codes', 'internet'].includes(joinMethod), 'Choose digits, room, codes or internet for VR_JOIN_METHOD.');
const guestProfile = hostProfile === 'iphone' ? 'android' : 'iphone';
const hostName = hostProfile === 'iphone' ? 'iPhone pilot' : 'Desktop pilot';
const guestName = guestProfile === 'android' ? 'Android pilot' : 'Phone pilot';
const variant = hostProfile === 'desktop' && joinMethod === 'digits' ? '' : '/' + hostProfile + '-' + joinMethod;
const out = 'output/multiplayer/gameplay' + variant + (mixedBots ? '/mixed-bots' : '');
await mkdir(out, {recursive:true});
const browsers = [];
const pages = [];
const errors = [];
const timeout = 90_000;
let server;
const action = (page, id) => page.locator(`[data-match-action="${id}"]`);
const field = (page, id) => page.locator(`[data-match-field="${id}"]`);
const setting = (page, id) => page.locator(`[data-match-setting="${id}"]`);
const screen = (page, id) => page.locator(`#multiplayer-panel[data-screen="${id}"]:not(.is-hidden)`);
const waitSetting = (page, key, value) => page.waitForFunction(([key, value]) =>
    document.querySelector(`[data-match-setting="${key}"]`)?.value === value, [key,value]);

async function newDevice(name, browser, settings) {
    // The no-service case mocks a failed POST. A controlling worker can hide
    // that request from Playwright's route interception in WebKit.
    const page = await browser.newPage({...settings, serviceWorkers:staticInvite ? 'block' : 'allow'});
    page.setDefaultTimeout(timeout);
    pages.push([name, page]);
    if (staticInvite) {
        // A static host serves the game assets, but has no room endpoint.
        await page.route('**/multiplayer', route => route.fulfill({status:405, contentType:'text/plain', body:'Method not allowed'}));
    }
    // Exercise the real offer, reply and data channels locally. Record the
    // requested STUN server without sending a packet to an external service.
    if (joinMethod === 'internet') await page.addInitScript(() => {
        window.serversRequested = [];
        window.RTCPeerConnection = class extends RTCPeerConnection {
            constructor(config) {
                window.serversRequested.push(config?.iceServers);
                super({...config, iceServers:[]});
            }
        };
    });
    page.on('pageerror', error => {
        errors.push(name + ': ' + error.message);
        console.error(name, error.stack);
    });
    page.on('console', message => {
        if (message.text().startsWith('Frame error')) errors.push(name + ': ' + message.text());
    });
    await page.addInitScript(() => {
        localStorage.setItem('voidrunner-lang', 'en');
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({language:'en', music:0, effects:0, vibration:false}));
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (Audio) Audio.prototype.resume = async function () { await this.suspend(); };
        window.deploymentFxLog = [];
        new MutationObserver(records => {
            for (const { target } of records) {
                const fx = target.dataset.hyperdriveFx;
                const life = window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.life;
                if (life && (fx === 'active' || fx === 'drop')) window.deploymentFxLog.push([life, fx]);
            }
        }).observe(document, {attributes:true, subtree:true, attributeFilter:['data-hyperdrive-fx']});
        // Persist the coverage across a normal reload by the service worker.
        const storage = Storage.prototype;
        const record = operation => sessionStorage.setItem('mp-save-writes',
            JSON.stringify([...JSON.parse(sessionStorage.getItem('mp-save-writes') || '[]'), operation]));
        for (const method of ['setItem', 'removeItem', 'clear']) {
            const original = storage[method];
            storage[method] = function (...args) {
                if (this === localStorage && (method === 'clear' || String(args[0]).startsWith('void-privateer-save-v1'))) record(method);
                return original.apply(this, args);
            };
        }
    });
    return page;
}

async function choosePaint(page, palette, pattern, expected) {
    await action(page, 'paint-open').click();
    await page.waitForFunction(() => document.querySelector('[data-repaint-preview] canvas')
        && !document.querySelector('[data-repaint-preview] .ship-preview-status'));
    const canvas = await page.locator('[data-repaint-preview] canvas').elementHandle();
    await page.locator(`[data-choice="color${palette}"]`).click();
    await page.locator(`[data-choice="layout${pattern}"]`).click();
    assert.ok(await canvas.evaluate(el => el.isConnected), 'Paint changes reuse the inspection canvas');
    await action(page, 'paint-apply').click();
    await page.locator(`tr.is-self [data-paint-id="${expected}"]`).waitFor();
    assert.equal(await page.locator('[data-repaint-preview] canvas').count(), 0);
}

async function flight(page, shipId, opponent) {
    await page.waitForFunction(([ship, opponent]) => {
        const runtime = window.__VOID_PRIVATEER__?.getRuntime();
        const deck = runtime?.ui.cockpitArtwork?.interior;
        return runtime?.arena?.multiplayer && runtime.save.player.shipId === ship && runtime.save.player.hull > 0 &&
            runtime.arena.multiplayer.me?.deployTicks === 0 &&
            runtime.ships.some(s => s.matchPilot && s.name === opponent) &&
            document.querySelector('#game-shell')?.dataset.cockpitPaint === ship &&
            deck?.id === 'opus' && deck.hull === ship && !!deck.mask &&
            !document.querySelector('#hud')?.classList.contains('is-hidden') &&
            document.querySelector('#hyperdrive-card')?.disabled === !runtime.arena.multiplayer.me.team &&
            /\d+:\d{2}/.test(document.querySelector('#screen-event-ticker .ticker-line')?.title);
    }, [shipId, opponent], {timeout:180_000});
    for (const display of ['own','radar','target']) assert.ok(await page.locator('.cockpit-screen-' + display).isVisible());
    assert.ok(await page.locator('#viewport canvas').isVisible());
    const appearance = await page.evaluate(opponent => {
        const rt = __VOID_PRIVATEER__.getRuntime();
        const ship = rt.ships.find(s => s.name === opponent);
        const pilot = rt.arena.multiplayer.controller.state.players.find(p => p.id === ship.id);
        return [pilot.paint, ship.livery?.pattern, ship.livery?.colors?.[0], rt.save.player.shipPaints?.[rt.save.player.shipId]?.pattern];
    }, opponent);
    assert.deepEqual(appearance, opponent === guestName
        ? [20, 'asymmetric', '#503e69', 'stripes'] : [8, 'stripes', '#a53532', 'asymmetric']);
}

async function deploymentFx(page, life) {
    await page.waitForFunction(life => ['active', 'drop'].every(fx =>
        window.deploymentFxLog.some(([seenLife, seenFx]) => fx === seenFx && life === seenLife)), life, {timeout:5000});
}

async function boxCenter(locator) {
    await locator.waitFor({state:'visible'});
    const {x, y, width, height} = await locator.boundingBox();
    return {x:x+width/2, y:y+height/2, width, height};
}

try {
    let base = process.env.VR_BASE_URL;
    if (!base) {
        server = await createMultiplayerServer();
        await new Promise((resolve,reject) => server.once('error',reject).listen(0, '127.0.0.1', resolve));
        base = 'http://127.0.0.1:' + server.address().port;
    }
    const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    const chrome = await chromium.launch({executablePath:existsSync(chromePath) ? chromePath : undefined,
        args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+(process.env.VR_ANGLE??'swiftshader'),'--enable-unsafe-swiftshader']});
    browsers.push(chrome);
    const safari = await webkit.launch();
    browsers.push(safari);
    const phone = devices['iPhone 13 landscape'];
    const host = hostProfile === 'iphone' ? await newDevice(hostProfile, safari, phone)
        : await newDevice(hostProfile, chrome, {viewport:{width:1100,height:640}});
    const guest = guestProfile === 'android' ? await newDevice(guestProfile, chrome, devices['Pixel 7 landscape'])
        : await newDevice(guestProfile, safari, phone);
    const gameUrl = new URL('game.html', base.endsWith('/') ? base : base + '/').href;
    await host.goto(gameUrl + '?multiplayer-test=1');
    await host.locator('[data-ui-command="multiplayer"]').click();
    await field(host, 'name').fill(hostName);
    await action(host, 'host').click();
    await screen(host, 'lobby').waitFor();
    assert.ok(await action(host, 'start').isDisabled());
    if (staticInvite) {
        await host.getByText('Invite a friend with a private link or a pair of codes.', {exact:true}).waitFor();
        if (joinMethod === 'internet') {
            await host.locator('details[data-match-details="internet"] > summary').click();
            await action(host, 'make-internet').click();
            const link = await host.locator('[data-match-copy="invite"]').inputValue();
            assert.ok(link.startsWith(gameUrl+'#invite=VR1.'));
            await guest.goto(link);
            await screen(guest, 'join').waitFor();
            assert.equal(guest.url(),gameUrl);
            assert.deepEqual(await guest.evaluate(()=>window.serversRequested),[]);
            assert.match(await guest.locator('.internet-note').innerText(),/Google STUN/);
            await field(guest, 'name').fill(guestName);
            await guest.screenshot({path:out+'/invite.jpg',scale:'css'});
        } else {
            await host.locator('details[data-match-details="manual"] > summary').click();
            await action(host, 'make-invite').click();
            const invite = await host.locator('[data-match-copy="invite"]').inputValue();
            assert.match(invite, /^VR1\./);
            await guest.goto(gameUrl);
            await guest.locator('[data-ui-command="multiplayer"]').click();
            await action(guest, 'show-join').click();
            await field(guest, 'name').fill(guestName);
            await field(guest, 'invite').fill(invite);
        }
        await action(guest, 'join-code').click();
        const reply = await guest.locator('[data-match-copy="reply"]').inputValue();
        if (joinMethod === 'internet') for (const page of [host,guest])
            assert.deepEqual(await page.evaluate(()=>window.serversRequested),[[{urls:'stun:stun.l.google.com:19302'}]]);
        assert.match(reply, /^VR1\./);
        await field(host, 'reply').fill(reply);
        await action(host, 'accept-reply').click();
    } else {
        const roomLink = host.locator('[data-match-copy="room"]');
        const original = await roomLink.inputValue();
        assert.match(original, /#room=[a-f0-9]{32}$/);
        // Close this fixture's room using the host's next authorized poll.
        // WebKit can hide a controlled page's POSTs from Playwright routes.
        await host.evaluate(() => {
            const originalFetch = window.fetch;
            window.fetch = async (url, init) => {
                if (new URL(url, location.href).pathname === '/multiplayer' && init?.method === 'POST') {
                    const body = JSON.parse(init.body);
                    if (body.action === 'poll') {
                        window.fetch = originalFetch;
                        const closed = await originalFetch(url, {...init, body:JSON.stringify({...body, action:'close'})});
                        window.expiredMatchRoom = closed.ok;
                    }
                }
                return originalFetch(url, init);
            };
        });
        await host.waitForFunction(previous => {
            const value = document.querySelector('[data-match-copy="room"]')?.value;
            return Boolean(value && value !== previous);
        }, original, {timeout:15_000});
        assert.ok(await host.evaluate(() => window.expiredMatchRoom), 'The host replaced its room link after HTTP 410');
        const url = await roomLink.inputValue();
        assert.match(url, /#room=[a-f0-9]{32}$/);
        const code = await host.locator('[data-match-room-code]').textContent();
        assert.match(code, /^[0-9]{4}$/);
        await action(host, 'qr').click();
        await host.locator('.match-qr svg').waitFor();
        await action(host, 'qr').click();
        if (joinMethod === 'room') {
            await guest.goto(url);
            await screen(guest, 'join').waitFor();
        } else {
            await guest.goto(gameUrl);
            await guest.locator('[data-ui-command="multiplayer"]').click();
            await action(guest, 'show-join').click();
            await field(guest, 'invite').fill(code.slice(0, 2) + ' ' + code.slice(2));
        }
        await field(guest, 'name').fill(guestName);
        if (joinMethod === 'digits') await field(guest, 'invite').press('Enter');
        else await action(guest, 'join-code').click();
        await action(host, 'approve').click();
    }
    await screen(guest, 'lobby').waitFor();
    await action(guest, 'toggle-ready').click();
    await host.locator('.match-meter', {hasText:'1/2 ready'}).waitFor();
    await guest.locator('[data-match-action="toggle-ready"][aria-pressed=true]').click();
    await host.locator('.match-meter', {hasText:'0/2 ready'}).waitFor();
    await host.getByText(guestName, {exact:true}).waitFor();
    await choosePaint(host, 2, 1, 8);
    await choosePaint(guest, 4, 3, 20);
    await host.locator('.match-table [data-paint-id="20"]').waitFor();
    await guest.locator('.match-table [data-paint-id="8"]').waitFor();
    assert.ok(await setting(guest, 'siteId').isDisabled());

    assert.equal(await host.locator('#multiplayer-panel select').count(), 0);
    await setting(host, 'siteId').click();
    assert.equal(await host.locator('[data-setting-value]').count(), 25);
    await screen(host,'lobby').locator('[data-ui-command="multiplayer-back"]').click();
    await setting(host, 'mode').click();
    await waitSetting(guest, 'mode', 'teams');
    await setting(host, 'friendlyFire').click();
    await waitSetting(guest, 'friendlyFire', 'true');
    assert.ok(await action(host, 'start').isDisabled(), 'Two pilots cannot start a 2v2');
    await setting(host, 'siteId').click();
    await host.locator('[data-setting-value="acheron-horizon"]').click();
    await waitSetting(guest, 'siteId', 'acheron-horizon');
    await setting(host, 'durationMinutes').click();
    await waitSetting(guest, 'durationMinutes', '10');
    await setting(host, 'mode').click();
    await waitSetting(guest, 'mode', 'blackbox');
    await setting(host,'mode').click();
    await waitSetting(guest, 'mode', 'ffa');
    await setting(host, 'siteId').click();
    await host.locator('[data-setting-value="verge-lanes"]').click();
    await waitSetting(guest, 'siteId', 'verge-lanes');
    await action(host, 'open-loadout').click();
    await screen(host, 'loadout').waitFor();
    assert.equal(await action(host, 'starter').count(), 3);
    await host.screenshot({path:out + '/' + hostProfile + '-starter-hulls.png'});
    await action(host, 'loadout-equipment').click();
    const gun = action(host, 'starter-gear').and(host.locator('[data-match-id="pulse-cannon"]'));
    await gun.click();
    await gun.and(host.locator('[aria-pressed="true"]')).waitFor();
    await action(host, 'confirm-loadout').click();
    await screen(host, 'lobby').waitFor();
    assert.ok(await action(host, 'start').isDisabled(), 'The guest has not confirmed a fit');

    await action(guest, 'open-loadout').click();
    await action(guest, 'starter').and(guest.locator('[data-match-id="scrapper"]')).click();
    await guest.locator('[data-match-action="starter"][data-match-id="scrapper"][aria-pressed="true"]').waitFor();
    await guest.screenshot({path:out + '/' + guestProfile + '-starter-hulls.png'});
    await action(guest, 'loadout-equipment').click();
    assert.ok(await guest.locator('.match-scroll').evaluate(scroll => {
        const viewport = scroll.getBoundingClientRect();
        return [...scroll.querySelectorAll('.match-gear-option, .match-fit-readout')].every(item => item.getBoundingClientRect().bottom <= viewport.bottom + 1);
    }), 'The starter options and stat readout fit in the landscape phone view');
    const initialPoints = await guest.locator('.match-loadout-score b').textContent();
    const module = action(guest, 'starter-gear').and(guest.locator('[data-match-id="capacitor-bank"]'));
    await module.click();
    await module.and(guest.locator('[aria-pressed="true"]')).waitFor();
    assert.notEqual(await guest.locator('.match-loadout-score b').textContent(), initialPoints);
    await guest.screenshot({path:out + '/' + guestProfile + '-starter-equipment.png'});
    await action(guest, 'confirm-loadout').click();
    const guestRow = host.locator('.match-table tbody tr').filter({hasText:guestName});
    await guestRow.getByText('Balor', {exact:true}).waitFor();
    await guestRow.getByText('Ready', {exact:true}).waitFor();
    const expectedScore = Number(await guestRow.locator('td').last().textContent());
    assert.ok(expectedScore > 0);
    await guest.screenshot({path:out + '/' + guestProfile + '-lobby.png'});
    console.log(hostProfile, 'host and', guestProfile, 'guest joined via', joinMethod, 'and replicated lobby settings.');

    await host.bringToFront();
    await action(host, 'start').click();
    await Promise.all([flight(host, 'wayfarer', guestName), flight(guest, 'scrapper', hostName)]);
    await Promise.all([deploymentFx(host, 1), deploymentFx(guest, 1)]);
    assert.equal(await host.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.player.outfitting.loadouts.wayfarer.guns[0]), 'pulse-cannon');
    assert.equal(await guest.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.player.outfitting.loadouts.scrapper.utility[0]), 'capacitor-bank');
    const worker = host.workers().find(worker => worker.url().includes('matchHostWorker.js'));
    assert.ok(worker, 'the host ran the module worker');
    const pilotDistance = () => worker.evaluate(() => {
        const {world} = matchAuthority;
        const [a, b] = world.actors();
        return Math.hypot(...a.position.map((value, index) => value - b.position[index]));
    });
    assert.ok(await pilotDistance() >= 650, 'Opening deployments start outside immediate weapon range');
    await Promise.all([host.screenshot({path:out + '/' + hostProfile + '-hud.png'}), guest.screenshot({path:out + '/' + guestProfile + '-hud.png'})]);
    const rotation = await host.evaluate(() => [...__VOID_PRIVATEER__.getRuntime().ships[0].rotation]);
    const stick = await boxCenter(guest.locator('[data-touch-stick]'));
    await guest.mouse.move(stick.x, stick.y);
    await guest.mouse.down();
    try {
        await guest.mouse.move(stick.x + stick.width * .3, stick.y - stick.height * .2);
        await host.waitForFunction(before => {
            const q = __VOID_PRIVATEER__.getRuntime().ships[0].rotation;
            return Math.abs(q.reduce((dot,n,i) => dot + n * before[i], 0)) < .999;
        }, rotation, {timeout:15_000});
    } finally { await guest.mouse.up(); }
    console.log('Both cockpits loaded. The phone stick turned its ship on the host.');

    // Wait for the stick release to reach the authority before resetting the
    // pose. A late steering packet would keep turning the staged shooter.
    const guestId = await guest.evaluate(() => __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.localId);
    await worker.evaluate(async id => {
        const deadline = performance.now() + 15000;
        while (true) {
            const held = matchAuthority.world.inputs.get(id)?.held;
            if (held?.pitch === 0 && held.yaw === 0) return;
            if (performance.now() > deadline) throw Error('Timed out waiting for stick release');
            await new Promise(resolve => setTimeout(resolve, 16));
        }
    }, guestId);
    // A real pilot goes dark beyond passive range but inside the sweep.
    // The guest must get a frozen echo, the host a bearing, neither a lock.
    await worker.evaluate(() => {
        const {world}=matchAuthority, [a,b]=world.actors();
        const {x,y,z}=world.center;
        for(const [actor,dz] of [[a,400],[b,-400]]){
            actor.position.splice(0,3,x,y,z+dz);
            actor.velocity.fill(0);
            actor.throttle=0;
        }
    });
    await host.keyboard.press('b');
    await guest.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().ships.length===0,null,{timeout:15000});
    await guest.keyboard.press('c');
    await Promise.all([
        guest.waitForFunction(()=>{
            const r=__VOID_PRIVATEER__.getRuntime();
            return r.save.world.pulseReadyAt>r.save.world.time && !r.save.player.currentTargetId &&
                !r.ships.length && r.radarContacts().some(c=>c.type==='echo');
        },null,{timeout:15000}),
        host.waitForFunction(()=>{
            const r=__VOID_PRIVATEER__.getRuntime();
            return r.save.player.transponder===false && r.radarContacts().some(c=>c.type==='intercept');
        },null,{timeout:15000}),
    ]);
    const until=await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.pulseReadyAt);
    await guest.keyboard.press('c');
    await host.keyboard.press('b');
    await guest.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().ships.length===1,null,{timeout:15000});
    assert.equal(await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.pulseReadyAt),until);
    console.log('The guest swept a dark pilot without a lock. Only the host received the bearing. Cooldown held.');
    const separated = await worker.evaluate(async () => {
        const [{ Vector3, Quaternion }, { shipVsShip }] = await Promise.all([
            import('../../../vendor/three.module.min.js'), import('../shipCollision.js'),
        ]);
        const {world} = matchAuthority;
        const [a, b] = world.actors();
        const { x, y, z } = world.center;
        a.position.splice(0, 3, x, y, z + 3);
        b.position.splice(0, 3, x, y, z);
        a.rotation.splice(0, 4, 0, 0, 0, 1);
        b.rotation.splice(0, 4, 0, 1, 0, 0);
        for (const actor of [a, b]) {
            actor.velocity.fill(0);
            actor.angularVelocity.fill(0);
            actor.throttle = 0;
        }
        const overlaps = () => shipVsShip(
            new Vector3(...a.position), new Quaternion(...a.rotation), a.variant, a.scale,
            new Vector3(...b.position), new Quaternion(...b.rotation), b.variant, b.scale, {},
        );
        const startedOverlapping = overlaps();
        for (let i = 0; i < 12; i++) world.step();
        if (!startedOverlapping || overlaps() || ![...a.position, ...b.position].every(Number.isFinite))
            throw Error('Overlapping multiplayer hulls did not separate with finite positions.');
        matchAuthority.publishWorld(true);
        return { host: a.position.slice(), guest: b.position.slice() };
    });
    await guest.waitForFunction(expected => {
        const {save, ships} = __VOID_PRIVATEER__.getRuntime();
        const close = (actual, want) => actual?.every((n, i) => Number.isFinite(n) && Math.abs(n - want[i]) < 1);
        return close(save.player.position, expected.guest) && close(ships[0]?.position, expected.host);
    }, separated);
    console.log('Overlapping Hestia and Balor hulls separated on the host and both positions reached the guest.');
    assert.equal(await host.evaluate(() => __VOID_PRIVATEER__.stageMultiplayerDuel()), true);
    await guest.waitForFunction(() => {
        const {save, ships} = __VOID_PRIVATEER__.getRuntime();
        const d = Math.hypot(...save.player.position.map((n,i) => n - ships[0].position[i]));
        return d > 50 && d < 180;
    });
    await guest.locator('.cockpit-screen-target').tap();
    await guest.waitForFunction(() => {
        const runtime = __VOID_PRIVATEER__.getRuntime();
        return runtime.save.player.currentTargetId === runtime.ships[0].id;
    });
    const shield = await host.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.player.shield);
    const fire = await boxCenter(guest.locator('#touch-fire'));
    await guest.mouse.move(fire.x, fire.y);
    await guest.mouse.down();
    try {
        await host.waitForFunction(shield => __VOID_PRIVATEER__.getRuntime().save.player.shield < shield, shield, {timeout:20_000});
        await screen(host, 'shop').waitFor({timeout:40_000});
    } finally { await guest.mouse.up(); }
    for (const page of [host, guest]) {
        const debris = await page.evaluate(() => {
            const {renderer} = __VOID_PRIVATEER__.getRuntime();
            const wreck = renderer.effects.find(effect => effect.combatWreck);
            const plates = renderer.effects.find(effect => effect.maxLife === 14 && effect.object.children[0]?.isInstancedMesh);
            return {
                sections: wreck?.sections.length ?? 0,
                attached: wreck?.object.parent === renderer.scene,
                plates: plates?.object.children[0].count ?? 0,
            };
        });
        assert.ok(debris.attached && debris.sections >= 5, `Destroyed hull must break up on both peers: ${JSON.stringify(debris)}`);
        assert.equal(debris.plates, 36);
    }
    const victimRow = host.locator('.match-table tbody tr').filter({hasText:hostName});
    assert.equal(await victimRow.locator('td').nth(3).innerText(), '1', 'Host death is recorded once');
    assert.equal(await guestRow.locator('td').nth(2).innerText(), '1', 'Guest gets the kill');
    assert.equal(Number(await guestRow.locator('td').last().innerText()), expectedScore);
    const bank = host.locator('.match-bank > b');
    assert.equal(Number((await bank.innerText()).replace(/\D/g, '')), 1000);
    assert.match(await host.locator('.impact-report').innerText(),/Last 8 s/);
    await host.screenshot({path:out + '/' + hostProfile + '-refit.png'});
    const weapons = host.locator('details[data-match-details="gear-gun"]');
    await weapons.locator('summary').click();
    assert.ok(await weapons.locator('.match-shop-row .match-gear-image').first().isVisible());
    await weapons.locator('summary').click();
    await host.locator('details[data-match-details="hulls"] > summary').click();
    await host.locator('[data-match-action="buy-hull"][data-match-id="speedster"]').click();
    await host.waitForFunction(() => document.querySelector('.match-bank > b')?.textContent.replace(/\D/g,'') === '0');
    await action(host, 'respawn').click();
    await flight(host, 'speedster', guestName);
    await deploymentFx(host, 2);
    await guest.waitForFunction(() => __VOID_PRIVATEER__.getRuntime().ships.some(s =>
        s.shipId === 'speedster' && s.hull === s.maxHull && s.life === 2));
    assert.ok(await pilotDistance() >= 650, 'The relaunch stays outside immediate range of the killer');
    console.log('Guest fire killed the host. Score, 1,000 credits, hull purchase and relaunch passed.');

    if (mixedBots && !staticInvite) {
        const seat = await guest.evaluate(() => {
            const c = __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            c.link.disconnect('host', 'Lost Wi-Fi');
            if(!document.querySelector('[data-rejoin-clock]')?.textContent.includes('Autopilot')) throw Error('Missing seat countdown');
            return c.localId;
        });
        await guest.waitForFunction(id => {
            const c = __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            return c.live && c.localId === id && !c.localPilot()?.away && c.localPilot().kills === 1;
        }, seat, {timeout:30000});
        await host.waitForFunction(id => {
            const c = __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            return c.seats.get(id)?.peer && c.seats.get(id).peer !== id && !c.state.players.find(p => p.id === id).away;
        }, seat, {timeout:10000});
        console.log('Reconnected on a new transport with the same pilot and kill.');
    }

    await guest.locator('[data-ui-command="pause"]').click();
    await screen(guest, 'score').waitFor();
    await screen(guest, 'score').locator('[data-ui-command="multiplayer-back"]').click();
    await host.evaluate(() => window.advanceTime(600_000));
    for (const page of [host, guest]) {
        const result = screen(page, 'ended');
        await result.waitFor();
        assert.equal(await result.locator('.match-result').innerText(), 'Winner · ' + guestName);
        await result.locator('.match-banner [data-paint-id="20"]').waitFor();
        const winnerRow = result.locator('tbody tr').filter({hasText:guestName});
        assert.equal(Number(await winnerRow.locator('td').last().innerText()), expectedScore);
        assert.equal(await page.evaluate(() => __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.result.reason), 'time');
    }
    await guest.screenshot({path:out + '/' + guestProfile + '-result.png'});
    await action(host, 'rematch').click();
    await Promise.all([screen(host, 'lobby').waitFor(), screen(guest, 'lobby').waitFor()]);
    assert.ok(await action(host, 'start').isDisabled(), 'A rematch requires fresh confirmation');
    await action(guest, 'open-loadout').click();
    await action(guest, 'loadout-equipment').click();
    assert.equal(await module.getAttribute('aria-pressed'), 'true', 'The chosen fit carries over as a preference');
    await action(guest, 'confirm-loadout').click();
    if (mixedBots) {
        await setting(host, 'mode').click();
        await waitSetting(guest, 'mode', 'teams');
        await action(host, 'fill-bots').click();
        await screen(guest, 'lobby').getByText('Latch', {exact:true}).waitFor();
        assert.equal(await screen(guest, 'lobby').locator('.match-table tbody tr').count(), 4);
        assert.ok(await action(host, 'start').isDisabled(), 'bots cannot bypass the human loadout gate');
        await action(host, 'open-loadout').click();
        await action(host, 'loadout-equipment').click();
        await action(host, 'confirm-loadout').click();
        await action(host, 'start').click();
        await Promise.all([flight(host, 'wayfarer', guestName), flight(guest, 'scrapper', hostName)]);
        for (const page of [host, guest]) await page.waitForFunction(() => {
            const ships = __VOID_PRIVATEER__.getRuntime()?.ships ?? [];
            const bots = ships.filter(ship => ship.id.startsWith('bot:'));
            return bots.length === 2 && bots.filter(bot => bot.hostile).length === 1
                && bots.some(bot => Math.hypot(...bot.velocity) > 1);
        });
        await guest.waitForFunction(() => {
            const rt = __VOID_PRIVATEER__.getRuntime();
            const ship = rt.ships.find(s => s.livery?.pattern === 'stripes');
            const mesh = ship && rt.renderer.shipMeshes.get(ship.id);
            return mesh?.userData.livery === 'custom' && mesh.children.filter(c => c.name === 'team-running-light').length === 2;
        }, null, {timeout:15000});
        await guest.screenshot({path:out + '/mixed-flight.png'});
        await host.evaluate(() => window.advanceTime(600_000));
        await Promise.all([screen(host, 'ended').waitFor(), screen(guest, 'ended').waitFor()]);
        const round = await host.evaluate(() => __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.round);
        for (const page of [host, guest]) {
            assert.equal(await page.locator('.match-scroll').evaluate(el => el.scrollHeight - el.clientHeight), 0);
        }
        await action(guest, 'again').click();
        await host.locator('.match-meter', {hasText:'1/2 ready'}).waitFor();
        await guest.locator('.match-message', {hasText:hostName}).waitFor();
        await action(host, 'again').click();
        for (const page of [host, guest]) await page.waitForFunction(previous => {
            const c = __VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.controller;
            return c?.live && c.state.round === previous + 1;
        }, round);
        await Promise.all([flight(host, 'wayfarer', guestName), flight(guest, 'scrapper', hostName)]);
        await host.evaluate(() => window.advanceTime(600_000));
        await Promise.all([screen(host, 'ended').waitFor(), screen(guest, 'ended').waitFor()]);
        await action(host, 'rematch').click();
        await Promise.all([screen(host, 'lobby').waitFor(), screen(guest, 'lobby').waitFor()]);
        console.log('Mixed 2v2 reached live flight with two humans and two bots, one on each team. Both humans saw results and rematched.');
    }
    await screen(host, 'lobby').locator('[data-ui-command="multiplayer-back"]').click();
    await screen(guest, 'disconnected').waitFor();
    await screen(guest, 'disconnected').locator('[data-ui-command="multiplayer-back"]').click();
    await guest.locator('[data-ui-command="multiplayer"]').waitFor({state:'visible'});
    for (const [name,page] of pages) {
        const career = await page.evaluate(() => ({
            save:localStorage.getItem('void-privateer-save-v1'),
            writes:JSON.parse(sessionStorage.getItem('mp-save-writes') || '[]'),
        }));
        assert.deepEqual(career, {save:null, writes:[]}, name + ' kept Career storage untouched');
    }
    assert.deepEqual(errors, []);
    console.log('Both pilots saw the timed result and returned to the lobby. Host departure disconnected the guest. Both Career saves remained untouched.');
} catch (error) {
    for (const [name,page] of pages) {
        if (page.isClosed()) continue;
        const status = await page.evaluate(() => {
            const panel = document.querySelector('#multiplayer-panel');
            const rt = window.__VOID_PRIVATEER__?.getRuntime();
            return {
                screen:panel?.dataset.screen, status:panel?.querySelector('[role=status]')?.textContent,
                load:document.querySelector('#loading-screen:not(.is-hidden)')?.innerText,
                focus:document.hasFocus(), hull:rt?.save.player.hull, shield:rt?.save.player.shield,
                ship:rt?.save.player.shipId, foes:rt?.ships.map(s => [s.shipId,s.hull,s.shield]), tick:rt?.save.world.time,
                q:rt?.save.player.rotation, velocity:rt?.save.player.velocity, input:rt?.arena.multiplayer.me?.targetId,
                energy:rt?.save.player.energy, shots:rt?.projectiles.length,
                deploymentFx:window.deploymentFxLog, frameErrorAt:rt?.frameErrorAt,
                ticker:document.querySelector('#screen-event-ticker .ticker-line')?.title,
            };
        }).catch(() => null);
        console.error(name, status);
        await page.screenshot({path:out + '/' + name + '-failure.png', timeout:6000}).catch(() => {});
    }
    throw error;
} finally {
    await Promise.all(browsers.map(browser => browser.close()));
    if (server) await new Promise(resolve => server.close(resolve));
}
