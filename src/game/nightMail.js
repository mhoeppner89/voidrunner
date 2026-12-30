import { Vector3 } from 'three';
import { LOCATIONS } from './data.js';
import { tutorialGateOpen } from './tutorialCampaign.js';
import { independentFlight, logFlight } from './pilotLog.js';
import { recordSortieCredit } from './careerMetrics.js';
import { SURVEY_JUMP_MIN_DISTANCE } from './tutorialRuntime.js';
import { explorationText as tr } from './explorationData.js';
import { combatWreckNode } from './careerLoot.js';
import { FlightInteraction } from './flightInteraction.js';
import { CONTROLLER_BUTTON_LABELS } from './controllerBindings.js';
import { spendEnergy } from './combatResources.js';
import { MAIL_LIST, MAIL_SITES, mailObstacles } from './nightMailSites.js';
import { canPlotMail, mailJournal } from './nightMailLog.js';
import { mailFallback } from './nightMailFallback.js';

const eye = new Vector3(), point = new Vector3();
const cargoId = 'wreck-pipit-freight';
const systems = ['helios-verge', 'crosswind'];
const costs = { lab: 20, pallet: 10, safe: 0 };
const byId = id => id?.startsWith?.('mail-') ? MAIL_LIST.find(site => site.id === id) : undefined;
const inReach = (a,b,r) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2 <= r*r;
const enabled = s => !s.arena && !s.save.arena && !s.squad && !s.activeRace && !s.save.player.raceReturn &&
    tutorialGateOpen(s.save) && independentFlight(s.save);
const inFlight = s => enabled(s) && !s.save.player.dockedAt && s.save.player.hull > 0 && !s.galaxyJump && !s.playerDocking;
const finished = (q, key) => key === 'pallet' ? q.clamps === 4 : key === 'pipit' ? q.recorder : key === 'lab' ? q.key : q.archive;
const port = id => id === 'cairn' || id === 'rook' ? id : null;

export function normalizeMail(world) {
    const raw = world.nightMail ?? {};
    const seen = MAIL_LIST.filter(o => Array.isArray(raw.seen) && raw.seen.includes(o.key)).map(o => o.key);
    const q = world.nightMail = {
        seen, key: raw.key === true, recorder: raw.recorder === true, archive: raw.archive === true && raw.key === true,
        clamps: world.combatWrecks?.[cargoId] ? 4 : Math.min(4, Math.max(0, Math.floor(Number(raw.clamps) || 0))),
    };
    for (const site of MAIL_LIST) if (finished(q, site.key) && !seen.includes(site.key)) seen.push(site.key);
    if (q.archive && q.recorder) {
        q.filed = port(raw.filed);
        if (q.filed) q.filedAt = Math.max(0, Math.min(world.time, Number(raw.filedAt) || 0));
        q.destination = !q.filed ? port(raw.destination) : null;
    }
    if (canPlotMail(q, byId(raw.course)) && byId(raw.course).systemId === world.plannedSystemId) q.course = raw.course;
    return q;
}

function waypoint(site, q) {
    const name = tr(q.seen.includes(site.key) || site.key === 'lab' || site.key === 'safe' ? site.label : site.signal);
    return { kind: 'waypoint', id: site.id, name, shortName: name, position: site.position, mail: site.key,
        radius: 0, systemId: site.systemId, destinationId: site.anchor,
        surfaceArrival: site.surfaceArrival, surfaceNormal: site.surfaceNormal };
}

function clear(s, site, detecting = false) {
    eye.fromArray(s.save.player.position);
    point.fromArray(site.position);
    if (s.planetBlocksSignal?.(eye,point)) return false;
    // A radar return from the outside of the building is enough to chart
    // the site. Linking to the equipment requires sight of the relay itself.
    if (detecting && site.key === 'lab') {
        const d = eye.distanceTo(point);
        if (d <= 310) return true;
        point.lerp(eye, 310 / d);
    }
    return !s.lineBlocked(eye,point,site.id);
}

// The monitor has room for 16 characters. Report the event there and
// keep the complete evidence in the journal and the recent events list.
function log(s, message, cue, record = true) {
    s.ui?.pushEvent?.(tr(message), 'info', 4600, tr(cue));
    if (record) s.persistSave();
}

function inspect(s, site) {
    const { nightMail: q } = s.save.world;
    if (!q.seen.includes(site.key)) q.seen.push(site.key);
    if (site.key === 'pipit' && !q.recorder && inReach(s.save.player.position, site.position, site.reach)) {
        q.recorder = true;
        s.audio.play('scan',.7);
        log(s, q.key
            ? ['Pipit · Funkprotokoll entschlüsselt. Siehe Logbuch.', 'Pipit · Radio log decoded. See journal.']
            : ['Pipit · Rekorder kopiert. Schlüssel auf Larkspur. Siehe Logbuch.', 'Pipit · Recorder copied. Key at Larkspur. See journal.'],
            ['REKORDER KOPIERT', 'RECORDER COPIED']);
        return true;
    }
    return false;
}

function openPallet(s) {
    const { player, world } = s.save, site = MAIL_SITES.pallet;
    const q = world.nightMail;
    q.clamps = 4;
    world.combatWrecks ??= {};
    // Free one real container on the near side. The ordinary tractor, cargo
    // capacity, spill and checkpoint rules own it from this point onwards.
    const delta = point.fromArray(player.position).sub(eye.fromArray(site.position));
    if (delta.lengthSq() < 1) delta.set(0, 0, 1);
    const wreck = world.combatWrecks[cargoId] = {
        id: cargoId, position: delta.setLength(22).add(eye).toArray(), radius: 3, velocity: [0,0,0],
        name: tr(['Pipit · Ersatzteile', 'Pipit · Spares']), systemId: site.systemId, instanceId: 'open',
        scanned: true, sensorRange: 800, collectAfter: world.time + .6,
        contents: [{ id: 'pipit-spares', kind: 'cargo', commodity: 'electronics', quantity: 3 }]
    };
    const node = combatWreckNode(wreck);
    s.wreckNodes.push(node);
    s.renderer?.addCombatLootNode?.(node);
    if (player.currentTargetId === site.id) s.applyTarget({ kind: 'wreck', id: cargoId, position: node.position, name: node.name });
    log(s, ['Klammern gelöst. Elektronik treibt frei.', 'Clamps released. Electronics adrift.'],
        ['FRACHT GELÖST', 'CARGO RELEASED']);
}

// Only return a verb while its physical preconditions hold. A blocked or
// completed operation never silently falls back to a jump on the same press.
function operation(s, site) {
    const q = s.save.world.nightMail, p = s.save.player, k = site.key;
    if (finished(q,k)) return { info: k === 'lab' ? tr(['Relais online · Logbuch', 'Relay online · journal'])
        : k === 'pallet' ? tr(['Klammern offen', 'Clamps open']) : tr(['Kopie im Logbuch', 'Copied · see journal']) };
    if (!inReach(p.position, site.position, site.reach)) {
        if (k === 'lab') return { info: tr(['In den Gang · bis auf 85 km', 'Enter gallery · within 85 km']) };
        if (k === 'safe') return { info: tr(['Dachöffnung · bis auf 78 km', 'Roof breach · within 78 km']) };
        if (k === 'pallet') return { info: tr(['Klammern abschießen oder auf 80 km nähern', 'Shoot clamps or close to 80 km']) };
        return { info: tr(['Für Kopie auf 145 km nähern', 'Close to 145 km to copy']) };
    }
    if (!clear(s,site)) return { info: tr(['Sichtlinie blockiert', 'Line of sight blocked']) };
    if (k === 'pipit') return { info: tr(['Rekorder wird kopiert', 'Copying recorder']) };
    if (k === 'safe' && !q.key) return { info: tr(['Schlüssel von Larkspur holen', 'Get key at Larkspur']) };
    if (p.energy < costs[k]) return { info: tr(['Energie fehlt · ', 'Need energy · ']) + costs[k] };
    const button = s.input?.gamepadBindings?.autopilot;
    const key = s.input?.usingGamepad ? CONTROLLER_BUTTON_LABELS[button]?.split(' / ')[0] : s.renderer?.touchDevice ? '' : 'J';
    const hold = key ? tr([key + ' HALTEN', 'HOLD ' + key]) : tr(['HALTEN','HOLD']);
    if (k === 'lab') return { verb: 'power', label: hold, info: tr(['Relais speisen · 20 Energie', 'Power relay · 20 energy']) };
    if (k === 'pallet') return { verb: 'release', label: hold, info: tr(['Lösen · 10 Energie', 'Release · 10 energy']) };
    return { verb: 'read', label: (key ? key + ' · ' : '') + tr(['ÖFFNEN','OPEN']), info: tr(['Archiv entschlüsseln', 'Decrypt archive']) };
}

function execute(s, site) {
    const q = s.save.world.nightMail;
    if (!spendEnergy(s.save.player, costs[site.key])) return;
    if (!q.seen.includes(site.key)) q.seen.push(site.key);
    s.audio.play('scan',.7);
    if (site.key === 'pallet') return openPallet(s);
    if (site.key === 'lab') {
        q.key = true;
        log(s, q.recorder
            ? ['Larkspur online. Rekorder entschlüsselt. Siehe Logbuch.', 'Larkspur online. Recorder decoded. See journal.']
            : ['Schlüssel kopiert. Zwei Adressen im Logbuch.', 'Key copied. Two addresses in the journal.'],
            ['RELAIS ONLINE', 'RELAY ONLINE']);
    } else if (site.key === 'safe') {
        q.archive = true;
        log(s, q.recorder
            ? ['46 Nachrichten gefunden. Im Logbuch Empfänger wählen.', '46 messages found. Choose a recipient in the journal.']
            : ['46 Nachrichten gefunden. Vergleiche sie mit dem Funkprotokoll der Pipit.', '46 messages found. Check Pipit’s radio log.'],
            ['46 NACHRICHTEN', '46 MESSAGES']);
    }
}

export const NightMailMethods = {
    initNightMail() {
        if (this.arena || this.save.arena || this.squad) return;
        // Regular saves deliberately discard transient combat locks. A
        // discovered hardware bearing is durable and has its own validator.
        const {player,world} = this.save;
        const lock = world.nightMail?.lock;
        normalizeMail(world);
        if (!player.dockedAt && !player.currentTargetId && lock && this.mailWaypoint(lock)) player.currentTargetId = lock;
        this.mailSolids = mailObstacles();
        this.mailHold = new FlightInteraction();
    },
    mailJournal() {
        return enabled(this) ? mailJournal(this.save.world.nightMail, this.save.player.dockedAt, this.save.world.time) : [];
    },
    updateNightMail(pulse = false) {
        const { player:p, world:w } = this.save;
        if (!w.nightMail || !systems.includes(p.systemId) || !pulse && this.nextMailSweep > w.time) return;
        this.nextMailSweep = w.time + .2;
        if (!inFlight(this) || this.autopilot) return;
        const q = w.nightMail;
        let found;
        for (const site of MAIL_LIST) {
            if (site.systemId !== p.systemId) continue;
            const known = q.seen.includes(site.key);
            if (known && (site.key !== 'pipit' || q.recorder)) continue;
            const distance = known ? site.reach : site.detect * (pulse ? 2 : 1);
            if (!inReach(p.position,site.position,distance) || !clear(this,site,true)) continue;
            if (inspect(this,site)) return;
            if (!known) found ??= site;
        }
        // One entry per sweep. No forced lock and no interruption to combat.
        if (found) log(this, tr(found.label) + tr([' · Koordinaten im Logbuch', ' · Coordinates logged']),
            ['NEU IM LOGBUCH', 'JOURNAL UPDATED']);
    },
    cutMailClamp(obstacle) {
        const q = this.save.world.nightMail;
        if (!q || obstacle?.id !== MAIL_SITES.pallet.id || q.clamps >= 4 || !inFlight(this)) return;
        if (!q.seen.includes('pallet')) q.seen.push('pallet');
        if (++q.clamps === 4) openPallet(this);
    },
    mailWaypoint(id = this.save.player.currentTargetId) {
        const site = byId(id), q = this.save.world.nightMail;
        if (site && site.systemId === this.save.player.systemId && canPlotMail(q, site) && enabled(this)) return waypoint(site,q);
    },
    selectMail(id) {
        const target = this.mailWaypoint(id);
        if (!target || !inFlight(this)) return false;
        if (this.autopilot && this.hyperdriveDestination()?.id !== id) this.disengageHyperdrive();
        this.changeNavTarget(target.destinationId);
        this.save.world.plannedSystemId = this.save.world.plannedDestinationId = null;
        delete this.save.world.nightMail.course;
        this.applyTarget(target);
        this.ui.hideShipMenu?.();
        this.warmMailArt(target.position);
        return true;
    },
    mailJournalAction(id) {
        const { world:w, player:p } = this.save, q = w.nightMail;
        if (!q || !enabled(this) || (!p.dockedAt && !inFlight(this))) return false;
        const site = byId(id);
        if (p.dockedAt && site) return false;
        if (site && canPlotMail(q,site)) {
            if (site.systemId === p.systemId) return this.selectMail(id);
            if (!this.plotSystemRoute(site.systemId)) return false;
            q.course = id;
            this.ui.hideShipMenu?.();
            return true;
        }
        const dest = id === 'mail-cairn' ? 'cairn' : id === 'mail-rook' ? 'rook' : null;
        if (!dest || !q.archive || !q.recorder || q.filed) return false;
        // A pilot can read the files for the first time in port, or be towed
        // there. Only a deliberate handover at this desk can settle them.
        if (p.dockedAt) {
            if (dest !== p.dockedAt) return false;
            q.destination = dest;
            if (!this.settleMail(dest)) return false;
            this.persistSave();
            this.ui.showShipMenu?.();
            this.showMailReceipt(dest);
            return true;
        }
        if (LOCATIONS[dest].systemId === p.systemId) {
            this.selectTarget('location', dest);
            if (p.currentTargetId !== dest) return false;
        } else if (!this.plotSystemRoute(LOCATIONS[dest].systemId, dest)) return false;
        q.destination = dest;
        delete q.course;
        this.ui.hideShipMenu?.();
        log(this, dest === 'rook' ? ['Übergabe in Rookhaven · Öffentlich', 'Rookhaven handover · Public record']
            : ['Übergabe in Cairn · Vertraulich', 'Cairn handover · Private delivery'],
            dest === 'rook' ? ['AKTE · ROOKHAVEN', 'ROOKHAVEN · FILE'] : ['PRIVAT · CAIRN', 'PRIVATE · CAIRN']);
        return true;
    },
    settleMail(locationId) {
        const { player:p, world:w } = this.save, q = w.nightMail;
        if (!q?.destination || q.destination !== locationId || p.dockedAt !== locationId || !q.archive ||
            !q.recorder || q.filed || !enabled(this)) return false;
        q.filed = locationId;
        q.filedAt = w.time;
        q.destination = null;
        delete q.course;
        const faction = locationId === 'rook' ? 'concord' : 'independents';
        p.reputation[faction] = Math.min(100, p.reputation[faction] + 4);
        p.credits += 6800;
        recordSortieCredit(this.save,6800,'missions');
        logFlight(this.save,'mail',{id:'night-mail',port:locationId});
        return true;
    },
    showMailReceipt(locationId) {
        log(this, locationId === 'rook'
            ? ['Rookhaven · Protokoll veröffentlicht · 6.800 cr erhalten', 'Rookhaven · Record published · 6,800 cr received']
            : ['Cairn · 46 Nachrichten zur Zustellung übergeben · 6.800 cr erhalten', 'Cairn · 46 messages accepted for delivery · 6,800 cr received'],
            ['6.800 CR BEZAHLT', '6,800 CR PAID'], false);
    },
    // Keep an ordinary location as the atlas anchor across gates. Reacquire
    // the discovered coordinates only on the final hop of this plotted route.
    arriveMailCourse(plannedSystemId) {
        const { player:p, world:w } = this.save;
        const id = w.nightMail?.course;
        if (!id || plannedSystemId !== p.systemId) return;
        delete w.nightMail.course;
        if (this.mailWaypoint(id)) p.currentTargetId = id;
    },
    mailContacts(emit, chart = false) {
        const { player:p, world:w } = this.save, q = w.nightMail;
        if (!q?.seen.length || !enabled(this)) return;
        for (const site of MAIL_LIST) {
            if (site.systemId !== p.systemId) continue;
            const selected = site.id === p.currentTargetId;
            if (!selected && (!q.seen.includes(site.key) || finished(q,site.key) ||
                !chart && !inReach(p.position,site.position,site.detect * 2))) continue;
            emit(site, selected);
        }
    },
    pickMail(x,y) {
        if (!this.save.world.nightMail || !inFlight(this)) return false;
        const r = this.renderer, rect = r.renderer.domElement.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        const px = (x - rect.left) * r.viewportWidth / rect.width;
        const py = (y - rect.top) * r.viewportHeight / rect.height;
        let best = Infinity, hit;
        for (const site of MAIL_LIST) {
            const p = this.save.player;
            if (site.systemId !== p.systemId || !inReach(p.position,site.position,site.detect*2) ||
                finished(this.save.world.nightMail,site.key)) continue;
            const screen = r.projectToScreen(site.position);
            if (!screen.visible) continue;
            const distance = Math.hypot(screen.x-px,screen.y-py);
            if (distance < best && distance <= 24 && clear(this,site,true)) {
                hit = site;
                best = distance;
            }
        }
        if (!hit) return false;
        if (!this.save.world.nightMail.seen.includes(hit.key) && !inspect(this,hit)) this.persistSave();
        return this.selectMail(hit.id);
    },
    mailHud(target, distance) {
        const site = MAIL_SITES[target.mail], hold = this.mailHold;
        if (this.autopilot || distance > SURVEY_JUMP_MIN_DISTANCE) {
            hold.show();
            return { info: this.autopilot ? tr(['Anflug', 'Approaching']) : tr(['Hyperantrieb aktivieren','Engage hyperdrive']) };
        }
        const op = operation(this,site);
        hold.show(site.id, op.verb, Boolean(costs[site.key]));
        op.plate = op.label || (finished(this.save.world.nightMail,site.key) ? tr(['ERFASST','LOGGED'])
            : inReach(this.save.player.position,site.position,site.reach) ? tr(['GESPERRT','LOCKED']) : tr(['ANFLUG','APPROACH']));
        op.progress = hold.progress;
        return op;
    },
    handleMailPress(actions, now = performance.now()) {
        const hold = this.mailHold;
        if (!hold || !actions.autopilot && hold.started === undefined) return false;
        const p = this.save.player, site = byId(p.currentTargetId);
        const local = site && !this.autopilot && inReach(p.position,site.position,SURVEY_JUMP_MIN_DISTANCE);
        // Consume a stale edge if a target was changed, the ship crossed the
        // range boundary or the monitor has yet to show a different verb.
        const stale = Boolean(hold.id || hold.started !== undefined);
        if (!local || !inFlight(this) || !this.mailWaypoint()) {
            hold.cancel();
            return stale;
        }
        const op = operation(this,site);
        if (hold.update(actions.autopilot, actions.autopilotHeld, now, site.id, op.verb)) {
            hold.show();
            execute(this,site);
        }
        return true;
    },
    warmMailArt(position) {
        const r = this.renderer;
        if (!this.mailSolids || !r?.scene || !position || this.arena || this.squad) return;
        const system = this.save.player.systemId;
        if ((this.mailArtSystem && this.mailArtSystem !== system) ||
            (this.mailStandIn && this.mailStandIn.system !== system)) this.releaseMailArt();
        if (this.mailArtSystem || !systems.includes(system)) return;
        const near = system === 'crosswind' ? inReach(position,MAIL_SITES.lab.position,57000)
            : inReach(position,MAIL_SITES.pipit.position,30000);
        if (!near || this.mailRetryAt > this.save.world.time) return;
        this.mailArtSystem = system;
        const ticket = this.mailArtTicket = {};
        const current = () => this.mailArtTicket === ticket && this.renderer === r;
        this.mailArtReady = import('./nightMailArt.js')
            .then(m => current() && m.createMailArt(this,system,current))
            .then(art => {
                if (current()) this.mailArt = art;
                else art?.dispose?.();
            })
            .catch(error => {
                if (!current()) return;
                this.mailArtSystem = undefined;
                this.mailRetryAt = this.save.world.time + 5;
                console.warn('Could not load discovery scenery',error);
            });
    },
    syncMailArt() {
        if (!this.mailSolids) return;
        const p = this.save.player;
        if (this.mailArtSystem !== p.systemId) this.warmMailArt(p.position);
        if (this.mailArt) {
            if (this.mailStandIn) {
                this.mailStandIn.dispose();
                this.mailStandIn = undefined;
            }
            this.mailArt.update(this);
            return;
        }
        // Physical collision starts before a cold asset request can finish.
        // Never let the pilot run into invisible walls when offline.
        if (!this.renderer?.scene?.isScene || !this.save.world.nightMail) return;
        const close = p.systemId === 'crosswind' ? inReach(p.position,MAIL_SITES.lab.position,18000)
            : p.systemId === 'helios-verge' && inReach(p.position,MAIL_SITES.pipit.position,14500);
        if (close) {
            this.mailStandIn ??= mailFallback(this.renderer.scene,this.mailSolids,p.systemId);
            this.mailStandIn.update(this.save.world.nightMail);
        } else if (this.mailStandIn) {
            this.mailStandIn.dispose();
            this.mailStandIn = undefined;
        }
    },
    releaseMailArt() {
        this.mailStandIn?.dispose();
        this.mailStandIn = undefined;
        this.mailArt?.dispose();
        this.mailArt = this.mailArtSystem = this.mailArtTicket = this.mailArtReady = undefined;
    }
};
