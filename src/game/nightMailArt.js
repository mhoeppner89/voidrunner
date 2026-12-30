// Loaded on an approach to a discovery. Reuse the hardware forge and its
// lighting, without downloading the multiplayer host, map or match rules.
import { DriftArt } from './multiplayer/driftArt.js';
import { MODELS, modelReady, buildModel } from './multiplayer/driftArtModels.js';
import { MAIL_HARDWARE } from './nightMailSites.js';

export async function createMailArt(session, system, current) {
    const view = session.renderer;
    const lab = system === 'crosswind';
    const models = lab ? { ...MODELS, larkspur: (await import('./larkspurArt.js')).LARKSPUR } : MODELS;
    if (!current() || !view.scene) return;
    // WebKit can run several zero-delay timers between paints. Pace the
    // large gallery slices against actual frames while the pilot flies.
    if (lab && !modelReady('larkspur')) {
        for (const _ of buildModel('larkspur', models.larkspur)) {
            await new Promise(requestAnimationFrame);
            if (!current()) return;
        }
    }
    const art = new DriftArt(view.scene, models);
    art.root.name = 'Night mail';
    const objects = MAIL_HARDWARE.filter(o => o.systemId === system).map(o => ({ ...o, state: 'idle', progress: 0 }));
    const visible = [];
    await art.prepare(view, objects.map(o => o.kind));
    if (!current()) { art.dispose(); return; }
    return {
        dispose() { art.dispose(); },
        update(s) {
            const { world } = s.save, q = world.nightMail, camera = view.camera.position;
            const hold = s.mailHold;
            visible.length = 0;
            for (const o of objects) {
                const [x,y,z] = o.position;
                const range = o.kind === 'larkspur' ? 45000 : 14000;
                const distanceSq=(camera.x-x)**2 + (camera.y-y)**2 + (camera.z-z)**2;
                if (distanceSq > range**2) continue;
                // Hot reloads, gate arrivals and proxy replacements inside
                // the visible scene must be solid on their very first draw.
                o.present = distanceSq < (range*.85)**2;
                const id = o.kind === 'larkspur' ? 'mail-lab' : o.id;
                const progress = hold?.id === id ? hold.progress : 0;
                o.state = progress ? 'working' : 'idle';
                o.progress = progress;
                if (o.kind === 'pallet') {
                    o.progress = q.clamps / 4;
                    if (q.clamps === 4) o.state = 'open';
                } else if (o.kind === 'vault' && q.archive) o.state = 'open';
                else if (o.kind === 'larkspur' && q.key) o.state = 'open';
                // The emergency feed only powers the receiver. The Drift
                // relay's long broadcast beam cannot cut through the roof.
                else if (o.kind === 'relay') { o.state = q.key ? 'idle' : 'closed'; o.progress = +q.key; }
                visible.push(o);
            }
            art.update(visible, camera, world.time);
        }
    };
}
