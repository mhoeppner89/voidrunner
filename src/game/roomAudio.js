// Durations exclude the quarter-second of matching audio on each side of the
// loop. Keep the seam inside decoded audio, even on MP3 decoders with padding.
export const ROOM_LOOPS = {
    bar:46, lounge:39, den:40, canteen:41, concourse:45, atrium:38, outpost:38, refinery:39,
    market:44, shipyard:41, equipment:37, guild:37, repair:40, wind:41, rain:43, breeze:41,
};

export function dockSoundRoom(ui) {
    if (ui?.dockTerminal === 'bar') return ui.barPanel === 'guilds' ? 'guild' : 'bar';
    if (ui?.dockTerminal === 'market') {
        const point = ui.marketPoint;
        return point === 'shipyard' || point === 'equipment' || point === 'den' ? point : 'market';
    }
    return ui?.dockTerminal === 'services' ? 'repair' : 'concourse';
}

const PORTS = {
    helix:'freeport', rook:'military', 'league-yard':'military', 'gatehouse-twelve':'military',
    'argent-argent':'industrial', cinder:'industrial', cinderfall:'industrial', cairn:'industrial',
    nacre:'luxury', 'meridian-prime':'luxury', 'crownlight-city':'luxury', vesper:'industrial', 'boreal-boreal':'industrial', 'netloft-workshop':'industrial',
};
const TEMPLATES = {
    'generic-garrison':'military', 'generic-fortress':'military', 'generic-resort':'luxury',
    'generic-biosphere':'luxury', 'generic-refinery':'industrial', 'generic-shipyard':'industrial',
    'generic-gasworks':'industrial', 'generic-observatory':'remote', 'generic-data-relay':'remote',
    'generic-quarantine':'remote',
};
const WEATHER = {
    azure:'rain', vesper:'wind', 'tideglass-cooperative':'wind', 'netloft-workshop':'wind', 'crownlight-city':'rain',
    'siltbank-colony':'wind', 'boreal-boreal':'wind',
};
const HALL = {freeport:'concourse', military:'concourse', industrial:'refinery', pirate:'refinery', remote:'outpost', luxury:'atrium'};
const BAR = {freeport:'bar', military:'canteen', industrial:'canteen', pirate:'den', remote:'outpost', luxury:'lounge'};

// One continuous recording per room. Port character carries into the shops
// through the less frequent sounds heard through their doors.
const DETAILS = {
    concourse:['boots','door','jet','radio'], market:['crate','tug','keys','boots'],
    bar:['cap','glass','cards','laugh','chips'], den:['chips','creak','cap','laugh'],
    guild:['keys','door','boots'], equipment:['ratchet','tools','keys'],
    shipyard:['welder','jet','tools','crate'], repair:['wrench','ratchet','welder','tools'],
    rain:['gust','boots','door'], wind:['gust','creak','door'], breeze:['boots','door','jet'],
};
const DISTANT = {
    military:['boots','radio','door'], industrial:['wrench','crate','creak'], pirate:['laugh','creak','boots'],
    remote:['creak','door'], luxury:['keys','glass'], freeport:['boots','door'],
};
const SYNC = {bar:['cards','chips','glass'], market:['crate','jet'], concourse:['tug','crate','jet']};

export function roomProfile(location, room) {
    const {id, faction, kind, stationTemplate, portSize} = location;
    const style = faction === 'pirates' ? 'pirate' : PORTS[id] ?? TEMPLATES[stationTemplate] ??
        (portSize === 'outpost' ? 'remote' : 'freeport');
    const outside = room === 'concourse' && kind === 'planet';
    const bed = outside ? WEATHER[id] ?? 'breeze' : room === 'concourse' ? HALL[style] :
        room === 'bar' ? BAR[style] : room;
    const sync = id === 'helix' ? SYNC[room] : undefined;
    const local = outside ? DETAILS[bed] : style === 'remote' && room === 'bar' ? ['glass','cap','cards'] : DETAILS[room];
    const distant = outside ? [] : DISTANT[style];
    const gain = ({outpost:.14, guild:.18, equipment:.21, lounge:.23, den:.23, market:.24, repair:.20})[bed] ?? .26;
    return {bed, style, room, local, distant, sync, gain, gap:style === 'remote' ? 18 : style === 'military' ? 7 : 10};
}

const LEVEL = {glass:.24, chips:.25, cards:.23, tug:.24, jet:.19, tools:.12, radio:.055, laugh:.09, crate:.19};
const randomPan = () => Math.random() * 1.5 - .75;

export class RoomAudio {
    constructor(manager) {
        this.manager = manager;
        this.context = manager.context;
        this.bus = this.context.createGain();
        this.bus.connect(manager.ambienceBus);
        this.bedCache = new Map();
        this.clipCache = new Map();
    }

    async load(state, id) {
        const {signal} = state.controller;
        const isBed = Object.hasOwn(ROOM_LOOPS, id);
        const cache = isBed ? this.bedCache : this.clipCache;
        if (cache.has(id)) {
            const cached = cache.get(id);
            cache.delete(id);
            cache.set(id, cached);
            return signal.aborted ? undefined : cached;
        }
        try {
            const url = new URL('../../assets/audio/rooms/' + id + '.mp3', import.meta.url);
            const response = await fetch(url, {signal});
            if (!response.ok || signal.aborted) return;
            const bytes = await response.arrayBuffer();
            if (signal.aborted) return;
            const buffer = await this.manager.bank.decode(bytes, 24000);
            if (buffer && !signal.aborted) {
                cache.set(id, buffer);
                if (isBed) while (cache.size > 5) cache.delete(cache.keys().next().value);
            }
            if (!signal.aborted) return buffer;
        } catch { /* An unvisited room can be unavailable offline. */ }
    }

    async prepare(state) {
        const {bed, gain, sync, local, distant} = state.profile;
        const buffer = await this.load(state, bed);
        if (!buffer || this.current !== state) {
            if (this.current === state) state.failed = true;
            return;
        }
        const now = this.context.currentTime;
        const loop = this.context.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        loop.loopStart = .25;
        loop.loopEnd = .25 + ROOM_LOOPS[bed];
        loop.connect(state.output);
        state.output.gain.setTargetAtTime(gain, now, .24);
        loop.start(now, .25 + Math.random() * ROOM_LOOPS[bed]);
        state.loop = loop;
        // Prioritize visible events. Bound simultaneous decodes on phones.
        const queue = [...new Set([...(sync ?? []), ...local, ...distant])];
        const worker = async () => {
            while (queue.length && state === this.current) {
                const id = queue.shift();
                const clip = await this.load(state, id);
                if (clip && state === this.current) state.clips.set(id, clip);
            }
        };
        await Promise.all([worker(),worker()]);
    }

    enter(location, room) {
        this.leave();
        if (!location) return;
        const profile = roomProfile(location, room);
        const output = this.context.createGain();
        output.gain.value = 0;
        output.connect(this.bus);
        const state = this.current = {
            location, profile, output, controller:new AbortController(), clips:new Map(), voices:new Set(),
            next:this.context.currentTime + 3 + Math.random()*5,
        };
        state.ready = this.prepare(state);
    }

    leave(immediate = false) {
        if (immediate || this.manager.stationMode === false) {
            this.bedCache.clear();
            this.clipCache.clear();
        }
        const state = this.current;
        if (!state) return;
        this.current = undefined;
        state.controller.abort();
        state.clips.clear();
        const now = this.context.currentTime;
        const end = now + (immediate ? 0 : .72);
        state.output.gain.setTargetAtTime(0, now, .12);
        for (const voice of state.voices) voice.stop(end);
        if (state.loop) {
            // A third rapid change must not leave a stack of fading beds.
            this.fading?.stop();
            this.fading = state.loop;
            state.loop.onended = () => {
                if (this.fading === state.loop) this.fading = undefined;
                state.output.disconnect();
            };
            state.loop.stop(end);
        } else state.output.disconnect();
    }

    cue(id, pan = randomPan(), endPan = pan, level = 1) {
        const state = this.current, buffer = state?.clips.get(id);
        if (!buffer || state.voices.size >= 3 || state.talking) return;
        const ctx = this.context, source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        source.playbackRate.value = .96 + Math.random()*.08;
        gain.gain.value = (LEVEL[id] ?? .15) * level / state.profile.gain;
        source.connect(gain);
        if (ctx.createStereoPanner) {
            const node = ctx.createStereoPanner();
            node.pan.setValueAtTime(pan, ctx.currentTime);
            if (endPan !== pan) node.pan.linearRampToValueAtTime(endPan, ctx.currentTime + buffer.duration);
            gain.connect(node);
            node.connect(state.output);
        } else gain.connect(state.output);
        state.voices.add(source);
        source.onended = () => { state.voices.delete(source); source.disconnect(); };
        source.start(ctx.currentTime);
    }

    update(location, room, talking, scene) {
        if (!location || !this.manager.effectsVolume) {
            if (this.current) this.leave();
            this.enterAfter = undefined;
            return false;
        }
        if (!this.current && this.manager.networkHold?.()) return false;
        // A direct launch can pass through the opening concourse for only a
        // frame. Let the synthesized room tone cover that transition. The
        // recorded bed starts on a real visit, with no delay on room switches.
        if (!this.current && room === 'concourse' && !talking && this.manager.networkHold) {
            this.enterAfter ??= this.context.currentTime + .22;
            if (this.context.currentTime < this.enterAfter) return false;
        }
        this.enterAfter = undefined;
        if (location !== this.current?.location || room !== this.current.profile.room) this.enter(location, room);
        const state = this.current, now = this.context.currentTime;
        this.manager.setEngineTarget(this.bus.gain, talking ? .4 : 1, now, talking ? .07 : .24);
        state.talking = talking;
        const {local,distant,sync,gap} = state.profile;
        const live = sync && scene?.roomKey === room && scene.opus && !scene.motion.matches && !scene.suspended;
        if (live) this.follow(scene, state);
        else state.time = undefined;
        if (!state.loop) return false;
        if (now >= state.next) {
            state.next = now + gap * (.65 + Math.random());
            const background = distant.length && Math.random() < .32;
            const choices = background ? distant : local;
            const id = choices[Math.floor(Math.random()*choices.length)];
            if (id !== state.last && !(live && sync.includes(id))) {
                const pan = randomPan();
                this.cue(id, pan, ['boots','tug','jet'].includes(id) ? -pan : pan, background ? .48 : .86);
                state.last = id;
            }
        }
        return true;
    }

    follow(scene, state) {
        const t = scene.elapsed, before = state.time;
        state.time = t;
        if (before == null || before >= t || t - before > .5) return;
        // These are one-off actions on the renderer's clock, paused while
        // a panel covers the room. Never replay a missed action on return.
        if (scene.bar) {
            if (before < .85 && t >= .85) this.cue('cards', -.52);
            if (before < 2.98 && t >= 2.98) this.cue('chips', -.46);
            if (before < 5.32 && t >= 5.32) this.cue('cards', -.34);
            if (before < 7.72 && t >= 7.72) this.cue('cards', -.57);
            const sip = scene.room.rin?.sip;
            if (sip > .75) state.raised = true;
            if (state.raised && sip < .02) { state.raised = false; this.cue('glass', .39); }
        } else {
            const drop = scene.market ? 8.65 : 14.65;
            if (before < drop && t >= drop) this.cue('crate', -.65);
            if (!scene.market && before < 4.6 && t >= 4.6) this.cue('tug', -.9, .9);
            const pass = scene.flyby;
            if (pass && pass.at > before && pass.at <= t) {
                this.cue('jet', pass.pan, -pass.pan, .74);
            }
        }
    }

    dispose() {
        this.leave(true);
        this.bus.disconnect();
    }
}
